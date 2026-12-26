// Vibe-build: optionele lokale kluis (vault) voor de héle IndexedDB.
// WebCrypto AES-256-GCM, sleutel via PBKDF2-SHA256 (600.000 iteraties), sleutel blijft alleen in het geheugen.
// Recordnaam wordt als additional authenticated data meegesleuteld.
// Vereist dat backup.js (b64encode/b64decode/BACKUP_ROUNDS/backupKey) vóór dit bestand is geladen.
const VIBE_VAULT_FORMAT='vibe-vault-v1';
function vibeIsEnvelope(v){return !!v&&v.format===VIBE_VAULT_FORMAT&&typeof v.iv==='string'&&typeof v.data==='string'}
async function vibeSeal(key,recordName,value){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const aad=new TextEncoder().encode(VIBE_VAULT_FORMAT+':'+recordName);
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,new TextEncoder().encode(JSON.stringify(value)));
  return {format:VIBE_VAULT_FORMAT,iv:b64encode(iv),data:b64encode(new Uint8Array(data))};
}
async function vibeOpen(key,recordName,envelope){
  if(!vibeIsEnvelope(envelope))throw Error('Geen versleuteld record');
  const iv=b64decode(envelope.iv);
  if(iv.length!==12)throw Error('Ongeldige IV');
  const aad=new TextEncoder().encode(VIBE_VAULT_FORMAT+':'+recordName);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,b64decode(envelope.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function vibeNewVault(password){
  if(typeof password!=='string'||password.length<12)throw Error('Kies minstens 12 tekens');
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const key=await backupKey(password,salt,BACKUP_ROUNDS);
  return {config:{format:VIBE_VAULT_FORMAT,salt:b64encode(salt),iterations:BACKUP_ROUNDS},key};
}
async function vibeVaultKey(password,config){
  if(!config||config.format!==VIBE_VAULT_FORMAT||config.iterations!==BACKUP_ROUNDS)throw Error('Kluisconfig ongeldig');
  const salt=b64decode(config.salt);
  if(salt.length!==16)throw Error('Ongeldige salt');
  return backupKey(password,salt,config.iterations);
}
