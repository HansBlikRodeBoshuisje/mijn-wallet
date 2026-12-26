// Vibe-build: pure helpers voor datums, archief, sortering en kleur. Geen DOM, geen netwerk, geen transmissie.
const VIBE_MONTHS={januari:'01',februari:'02',maart:'03',april:'04',mei:'05',juni:'06',juli:'07',augustus:'08',september:'09',oktober:'10',november:'11',december:'12'};
function vibeToday(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function vibeValidDay(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T12:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===s}
function vibeAddDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function vibeParseDay(s){
  if(typeof s!=='string')return '';
  let m=s.trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if(m){const v=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');return vibeValidDay(v)?v:''}
  m=s.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if(m){const v=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');return vibeValidDay(v)?v:''}
  m=s.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/);
  if(m&&VIBE_MONTHS[m[2]]){const v=m[3]+'-'+VIBE_MONTHS[m[2]]+'-'+m[1].padStart(2,'0');return vibeValidDay(v)?v:''}
  return '';
}
// Conservatief: alleen expliciet gelabelde datums worden voorgesteld.
function vibeInferDates(text){
  const out={};
  if(typeof text!=='string')return out;
  const grab=re=>{const m=text.match(re);return m?vibeParseDay(m[1]):''};
  let d=grab(/(?:geldig\s+vanaf|valid\s+from|ingangsdatum)\s*[:\-]?\s*([^\n]{3,20})/i);if(d)out.validFrom=d;
  d=grab(/(?:geldig\s+(?:tot(?:\s+en\s+met)?|t\/m)|verloopt|vervaldatum|valid\s+until|expiry|expiration)\s*[:\-]?\s*([^\n]{3,20})/i);if(d)out.validUntil=d;
  d=grab(/(?:evenement(?:datum)?|reisdatum|datum\s+event|event\s+date|departure)\s*[:\-]?\s*([^\n]{3,20})/i);if(d)out.eventDate=d;
  return out;
}
// Effectieve archiefstatus: handmatig gearchiveerd, óf automatisch na een bevestigde einddatum (met handmatige override).
function vibeArchived(c,today){
  today=today||vibeToday();
  if(c.archived)return true;
  if(c.archiveOverride)return false;
  return c.datesConfirmed===true&&vibeValidDay(c.validUntil)&&c.validUntil<today;
}
function vibeUpcoming(c,today,windowDays){
  today=today||vibeToday();windowDays=windowDays||14;
  if(vibeArchived(c,today))return false;
  if(!vibeValidDay(c.eventDate))return false;
  return c.eventDate>=today&&c.eventDate<=vibeAddDays(today,windowDays);
}
function vibeCompare(list,mode,archived,today){
  today=today||vibeToday();
  return list.slice().sort((a,b)=>{
    if(!archived){
      const au=vibeUpcoming(a,today),bu=vibeUpcoming(b,today);
      if(au!==bu)return bu-au;
      if(au&&bu&&a.eventDate!==b.eventDate)return a.eventDate<b.eventDate?-1:1;
    }
    if(mode==='name')return a.name.localeCompare(b.name,'nl',{sensitivity:'base'});
    const k=mode==='used'?'lastUsed':'updatedAt';
    return (Date.parse(b[k]||'')||0)-(Date.parse(a[k]||'')||0)||list.indexOf(b)-list.indexOf(a);
  });
}
function vibeLuminance(hex){const n=parseInt(hex.slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;return (0.2126*r+0.7152*g+0.0722*b)/255}
// Gemiddelde kleur van RGBA-bytes, bijgestuurd voor leesbaar contrast met witte tekst.
function vibeDominantColor(rgba){
  let r=0,g=0,b=0,n=0;
  for(let i=0;i+3<rgba.length;i+=16){if(rgba[i+3]<128)continue;r+=rgba[i];g+=rgba[i+1];b+=rgba[i+2];n++}
  if(!n)return '';
  r=Math.round(r/n);g=Math.round(g/n);b=Math.round(b/n);
  let hex='#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
  const lum=vibeLuminance(hex);
  if(lum>0.82){const f=0.55;r=Math.round(r*f);g=Math.round(g*f);b=Math.round(b*f)}
  else if(lum<0.18){const f=2.2;r=Math.min(255,Math.round(r*f));g=Math.min(255,Math.round(g*f));b=Math.min(255,Math.round(b*f))}
  return '#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function vibeDominantFromCanvas(can){
  if(!can||!can.width||!can.height)return '';
  const s=document.createElement('canvas');s.width=48;s.height=48;
  const c=s.getContext('2d',{willReadFrequently:true});c.drawImage(can,0,0,48,48);
  return vibeDominantColor(c.getImageData(0,0,48,48).data);
}
