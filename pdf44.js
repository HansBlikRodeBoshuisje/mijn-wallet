// Small local PDF writer. Pages are self-contained JPEGs; no runtime network dependency.
function pdfFromJpegs(pages){
 if(!pages.length)throw Error('Geen uitvoerbare pagina’s');
 const enc=new TextEncoder(),chunks=[],offsets=[0];let size=0;
 const push=x=>{let b=typeof x==='string'?enc.encode(x):x;chunks.push(b);size+=b.length};
 const obj=(n,body)=>{offsets[n]=size;push(n+' 0 obj\n');for(let x of body)push(x);push('\nendobj\n')};
 push('%PDF-1.4\n%');push(new Uint8Array([0xe2,0xe3,0xcf,0xd3,10]));
 obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 obj(2,['<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>']);
 pages.forEach(({bytes,width,height},i)=>{if(!(width>0&&height>0&&bytes?.length))throw Error('Ongeldige PDF-pagina');let n=3+i*3;
  obj(n,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>']);
  obj(n+1,['<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n',bytes,'\nendstream']);
  const cmds='q\n595 0 0 842 0 0 cm\n/Im Do\nQ\n';obj(n+2,['<< /Length '+enc.encode(cmds).length+' >>\nstream\n',cmds,'endstream']);
 });
 let start=size;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');return new Blob(chunks,{type:'application/pdf'});
}
function pdfPagePlan(c,ps){if(!ps.length)return [{image:'',number:c.number||'',kind:c.kind||'none'}];return ps.map((p,i)=>{let own=p.number&&p.kind!=='none'&&(ps.length===1||p.codeVerified);let main=ps.length===1&&i===0&&!own&&c.number;return {image:p.image||'',number:own?p.number:main?c.number:'',kind:own?p.kind:main?c.kind:'none',unconfirmed:Boolean(p.number&&p.kind!=='none'&&!own)}})}
async function drawCardPdf(c,ps){
 let data=[];for(const [i,p] of pdfPagePlan(c,ps).entries()){
   const canvas=document.createElement('canvas');canvas.width=1654;canvas.height=2339;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#142f2b';ctx.font='bold 52px system-ui';ctx.fillText(c.name,100,125,1454);ctx.font='30px system-ui';ctx.fillText(c.category+' · '+(i+1)+' / '+Math.max(ps.length,1),100,185,1454);if(c.validUntil)ctx.fillText('Geldig t/m '+c.validUntil,100,230,1454);
   let pos=290;
   if(p.number){if(p.kind!=='none'){const svg=makeCode(p.number,p.kind);if(svg){svg.setAttribute('xmlns','http://www.w3.org/2000/svg');const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));await img.decode();let ratio=Math.min(1350/img.naturalWidth,620/img.naturalHeight);let w=Math.floor(img.naturalWidth*ratio),h=Math.floor(img.naturalHeight*ratio);ctx.imageSmoothingEnabled=false;ctx.drawImage(img,(canvas.width-w)/2,pos,w,h);ctx.imageSmoothingEnabled=true;pos+=h+35}}ctx.fillStyle='#000';ctx.font='28px system-ui';ctx.fillText(p.number,100,pos+34,1454);pos+=90}
   if(p.unconfirmed){ctx.font='30px system-ui';ctx.fillText('Digitale code niet bevestigd – gebruik originele afbeelding.',100,pos+38,1454);pos+=80}
   if(p.image){let im=new Image();im.src=p.image;await im.decode();let maxH=canvas.height-pos-120,r=Math.min(1450/im.naturalWidth,maxH/im.naturalHeight);let w=im.naturalWidth*r,h=im.naturalHeight*r;ctx.drawImage(im,(canvas.width-w)/2,pos,w,h)}
   let bytes=b64decode(canvas.toDataURL('image/jpeg',.97).split(',')[1]);data.push({bytes,width:canvas.width,height:canvas.height});
 }return pdfFromJpegs(data);
}
