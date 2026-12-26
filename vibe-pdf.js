// Vibe-build: minimale lokale PDF-schrijver. Elke pagina is één JPEG-afbeelding (DCTDecode);
// titel, datums, code en foto worden van tevoren op een canvas getekend. Geen netwerk, geen externe lib.
function vibePdfFromJpegs(pages){
  if(!pages.length)throw Error('Geen pagina’s');
  const enc=new TextEncoder(),chunks=[],offsets=[0];let size=0;
  const push=x=>{const b=(typeof x==='string')?enc.encode(x):x;chunks.push(b);size+=b.length};
  const obj=(n,parts)=>{offsets[n]=size;push(n+' 0 obj\n');for(const p of parts)push(p);push('\nendobj\n')};
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2,['<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>']);
  pages.forEach((pg,i)=>{
    const n=3+i*3;
    if(!(pg.bytes&&pg.bytes.length&&pg.width>0&&pg.height>0))throw Error('Ongeldige PDF-pagina');
    obj(n,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>']);
    obj(n+1,['<< /Type /XObject /Subtype /Image /Width '+pg.width+' /Height '+pg.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+pg.bytes.length+' >>\nstream\n',pg.bytes,'\nendstream']);
    const cmd='q\n595 0 0 842 0 0 cm\n/Im Do\nQ\n';
    obj(n+2,['<< /Length '+enc.encode(cmd).length+' >>\nstream\n',cmd,'endstream']);
  });
  const start=size;
  push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
// Tekent een barcode/QR rechthoekig op een 2D-context. Geeft {w,h} terug. Vereist barcode.js (bitsFor) en vendor/qr.js (QRCode).
function vibeDrawCode(ctx,number,kind,x,y,maxW,maxH){
  if(!number||kind==='none')return {w:0,h:0};
  if(kind==='qr'){
    const q=new QRCode(-1,0);q.addData(number);q.make();
    const n=q.getModuleCount(),m=Math.min(maxW,maxH)/(n+8),w=(n+8)*m;
    ctx.fillStyle='#fff';ctx.fillRect(x,y,w,w);
    ctx.fillStyle='#000';
    for(let yy=0;yy<n;yy++)for(let xx=0;xx<n;xx++)if(q.isDark(yy,xx))ctx.fillRect(x+(xx+4)*m,y+(yy+4)*m,m,m);
    return {w:w,h:w};
  }
  const bits=bitsFor(number,kind);
  const barW=Math.max(1,Math.floor(maxW/(bits.length+24)));
  const w=(bits.length+24)*barW,h=Math.min(maxH,110);
  ctx.fillStyle='#fff';ctx.fillRect(x,y,w,h+20);
  ctx.fillStyle='#000';
  for(let i=0;i<bits.length;i++)if(bits[i]==='1')ctx.fillRect(x+(i+12)*barW,y+3,barW,h);
  return {w:w,h:h+20};
}
// Bouwt een PDF (Blob) voor één kaart. pages = legacyPages(card).
async function vibeCardPdf(card,pages){
  const plan=pages.length
    ?pages.map(p=>({image:p.image||'',number:p.number||'',kind:p.kind||'none',verified:!!p.codeVerified}))
    :[{image:'',number:card.number||'',kind:card.kind||'none',verified:true}];
  const out=[];
  for(const [i,p] of plan.entries()){
    const W=1240,H=1754,can=document.createElement('canvas');can.width=W;can.height=H;
    const ctx=can.getContext('2d');
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#142f2b';ctx.font='bold 54px system-ui, sans-serif';
    ctx.fillText(String(card.name||'Kaart').slice(0,60),80,110);
    ctx.font='30px system-ui, sans-serif';
    let meta=card.category||'';
    if(card.validFrom||card.validUntil)meta+=' · geldig '+(card.validFrom?card.validFrom+' t/m ':'')+(card.validUntil||'');
    if(card.eventDate)meta+=' · evenement/reis '+card.eventDate;
    if(plan.length>1)meta+=' · pagina '+(i+1)+'/'+plan.length;
    ctx.fillText(meta.slice(0,95),80,165);
    let y=215;
    if(p.number){
      const r=vibeDrawCode(ctx,p.number,p.kind,80,y,1080,430);
      y+=r.h+30;
      ctx.fillStyle='#000';ctx.font='30px system-ui, sans-serif';
      ctx.fillText('Code: '+p.number.slice(0,80),80,y);y+=60;
      if(!p.verified&&p.kind!=='none'){ctx.fillStyle='#9c3026';ctx.fillText('Let op: deze digitale code is niet bevestigd.',80,y);y+=50}
    }
    if(p.image){
      const im=new Image();im.src=p.image;await im.decode();
      const sc=Math.min(1080/im.naturalWidth,(H-y-80)/im.naturalHeight);
      const w=im.naturalWidth*sc,h=im.naturalHeight*sc;
      ctx.drawImage(im,(W-w)/2,y,w,h);
    }
    const jpeg=b64decode(can.toDataURL('image/jpeg',0.95).split(',')[1]);
    out.push({bytes:jpeg,width:W,height:H});
  }
  return vibePdfFromJpegs(out);
}
