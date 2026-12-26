// Vibe-build 4.4: regressietests voor de eigen modules vibe-util.js, vibe-lock.js en vibe-pdf.js.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
function element(){return {attrs:{},children:[],classList:{add(){}},setAttribute(k,v){this.attrs[k]=String(v)},append(v){this.children.push(v)},namespaceURI:'http://www.w3.org/2000/svg'}}
const ctx=vm.createContext({document:{createElementNS:element},crypto:crypto.webcrypto,TextEncoder,TextDecoder,btoa,atob,Uint8Array,Blob});
for(const p of ['vendor/qr.js','barcode.js','backup.js','vibe-lock.js','vibe-util.js','vibe-pdf.js'])vm.runInContext(fs.readFileSync(p,'utf8'),ctx,{filename:p});
const {vibeParseDay,vibeValidDay,vibeAddDays,vibeInferDates,vibeArchived,vibeUpcoming,vibeCompare,vibeLuminance,vibeDominantColor,vibeSeal,vibeOpen,vibeNewVault,vibeVaultKey,vibeIsEnvelope,vibePdfFromJpegs,vibeDrawCode,VIBE_VAULT_FORMAT}=ctx;

test('vibeParseDay: ISO, dd-mm-jjjj en tekstuele maand; ongeldig geeft leeg',()=>{
  assert.equal(vibeParseDay('2027-01-12'),'2027-01-12');
  assert.equal(vibeParseDay('12-01-2027'),'2027-01-12');
  assert.equal(vibeParseDay('5 maart 2027'),'2027-03-05');
  assert.equal(vibeParseDay('31 februari 2027'),'');
  assert.equal(vibeParseDay('geen datum'),'');
  assert.equal(vibeParseDay(''),'');
  assert.equal(vibeValidDay('2027-02-29'),false);
  assert.equal(vibeValidDay('2028-02-29'),true);
  assert.equal(vibeAddDays('2026-12-26',14),'2027-01-09');
});

test('vibeInferDates: alleen expliciet gelabelde datums worden overgenomen',()=>{
  const t='Geldig vanaf: 1 januari 2027\nVerloopt: 31-12-2027\nEvenementdatum: 5 maart 2027\nZaal 4, rij 12';
  const d=vibeInferDates(t);
  assert.equal(d.validFrom,'2027-01-01');
  assert.equal(d.validUntil,'2027-12-31');
  assert.equal(d.eventDate,'2027-03-05');
  assert.deepEqual(vibeInferDates('Zaterdag 12 maart 2027 in zaal 4'),{});
  assert.deepEqual(vibeInferDates(42),{});
});

test('vibeArchived: handmatig, automatisch na bevestigde einddatum, override wint',()=>{
  const today='2026-12-26';
  assert.equal(vibeArchived({archived:true},today),true);
  assert.equal(vibeArchived({datesConfirmed:true,validUntil:'2026-12-25'},today),true);
  assert.equal(vibeArchived({datesConfirmed:true,validUntil:'2026-12-26'},today),false);
  assert.equal(vibeArchived({datesConfirmed:true,validUntil:'2027-01-05'},today),false);
  assert.equal(vibeArchived({datesConfirmed:true,validUntil:'2026-12-25',archiveOverride:true},today),false);
  assert.equal(vibeArchived({datesConfirmed:false,validUntil:'2026-12-25'},today),false);
  assert.equal(vibeArchived({},today),false);
});

test('vibeUpcoming: alleen niet-gearchiveerde kaarten met eventdatum binnen 14 dagen',()=>{
  const today='2026-12-26';
  assert.equal(vibeUpcoming({eventDate:'2027-01-05'},today),true);
  assert.equal(vibeUpcoming({eventDate:'2027-01-09'},today),true);
  assert.equal(vibeUpcoming({eventDate:'2027-01-10'},today),false);
  assert.equal(vibeUpcoming({eventDate:'2026-12-25'},today),false);
  assert.equal(vibeUpcoming({eventDate:'2027-01-05',datesConfirmed:true,validUntil:'2026-12-25'},today),false);
  assert.equal(vibeUpcoming({eventDate:'geen datum'},today),false);
});

test('vibeCompare: komend evenement eerst, dan naam/laatst gebruikt, archief zonder upcoming',()=>{
  const today='2026-12-26';
  const a={name:'B',eventDate:'2027-01-05',updatedAt:'2026-12-01T00:00:00Z'};
  const b={name:'A',updatedAt:'2026-12-20T00:00:00Z'};
  const c={name:'C',eventDate:'2027-01-03',updatedAt:'2026-12-02T00:00:00Z'};
  const act=vibeCompare([a,b,c],'name',false,today).map(x=>x.name);
  assert.deepEqual(act,['C','B','A']);
  const arch=vibeCompare([a,b],'name',true,today).map(x=>x.name);
  assert.deepEqual(arch,['A','B']);
  const used=vibeCompare([{name:'X',lastUsed:'2026-12-20T00:00:00Z'},{name:'Y',lastUsed:'2026-12-24T00:00:00Z'}],'used',false,today).map(x=>x.name);
  assert.deepEqual(used,['Y','X']);
});

test('vibeDominantColor: geldige hex en contrast-bijsturing',()=>{
  const wit=new Uint8Array(4*10);for(let i=0;i<wit.length;i+=4)wit.set([255,255,255,255],i);
  const c=vibeDominantColor(wit);
  assert.match(c,/^#[0-9a-f]{6}$/);
  assert.ok(vibeLuminance(c)<0.82);
  assert.equal(vibeDominantColor(new Uint8Array(0)),'');
});

test('kluis: seal/open roundtrip, verkeerd wachtwoord faalt, AAD-recordnaam mismatch faalt',async()=>{
  const pw='test-wachtwoord-123';
  const v=await vibeNewVault(pw);
  assert.equal(v.config.format,VIBE_VAULT_FORMAT);
  const sealed=await vibeSeal(v.key,'cards',[{id:'1',name:'Test'}]);
  assert.ok(vibeIsEnvelope(sealed));
  assert.equal(JSON.stringify(sealed).includes('Test'),false);
  assert.deepEqual(await vibeOpen(v.key,'cards',sealed),[{id:'1',name:'Test'}]);
  await assert.rejects(vibeOpen(v.key,'andere-record',sealed));
  const wrong=await vibeVaultKey('ander-wachtwoord-456',v.config);
  await assert.rejects(vibeOpen(wrong,'cards',sealed));
  const k2=await vibeVaultKey(pw,v.config);
  assert.deepEqual(await vibeOpen(k2,'cards',sealed),[{id:'1',name:'Test'}]);
  await assert.rejects(vibeNewVault('kort'));
  await assert.rejects(vibeVaultKey(pw,{format:VIBE_VAULT_FORMAT,salt:v.config.salt,iterations:1000}));
});

test('vibePdfFromJpegs: geldige PDF-structuur met DCTDecode-pagina en correcte xref',async()=>{
  const jpeg=new Uint8Array([0xff,0xd8,0xff,0xe0,1,2,3,0xff,0xd9]);
  const blob=vibePdfFromJpegs([{bytes:jpeg,width:1240,height:1754},{bytes:jpeg,width:1240,height:1754}]);
  assert.equal(blob.type,'application/pdf');
  const buf=Buffer.from(await blob.arrayBuffer());
  const s=buf.toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4\n'));
  assert.ok(s.includes('/Filter /DCTDecode'));
  assert.ok(s.includes('/Count 2'));
  assert.ok(s.trimEnd().endsWith('%%EOF'));
  const m=s.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(m);
  assert.equal(s.slice(Number(m[1]),Number(m[1])+4),'xref');
  // xref-offsets moeten naar de juiste objectheaders wijzen
  const xref=s.slice(Number(m[1]));
  const lines=xref.split('\n').slice(2,2+9);
  assert.equal(lines[0].trim(),'0000000000 65535 f');
  for(let i=1;i<lines.length;i++){
    const off=Number(lines[i].slice(0,10));
    assert.equal(s.slice(off,off+String(i).length+6),i+' 0 obj');
  }
  assert.throws(()=>vibePdfFromJpegs([]));
  assert.throws(()=>vibePdfFromJpegs([{bytes:new Uint8Array(0),width:10,height:10}]));
});

test('vibeDrawCode: QR en lineaire code tekenen zonder DOM-fouten',()=>{
  const calls=[];
  const ctx2={fillStyle:'',fillRect:(...a)=>calls.push(a),drawImage:()=>{}};
  const qr=vibeDrawCode(ctx2,'12345','qr',0,0,200,200);
  assert.ok(qr.w>0&&qr.h>0&&calls.length>10);
  const lin=vibeDrawCode(ctx2,'5901234123457','ean13',0,0,300,100);
  assert.ok(lin.w>0&&lin.h>0);
  assert.deepEqual(vibeDrawCode(ctx2,'','none',0,0,100,100),{w:0,h:0});
  assert.throws(()=>vibeDrawCode(ctx2,'ongeldig','ean13',0,0,300,100));
});
