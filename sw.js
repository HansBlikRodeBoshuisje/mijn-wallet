importScripts('./offline-assets.js');
const {version,files}=self.WALLET_OFFLINE;
const prefix='mijn-wallet-offline:'+self.registration.scope+':';
const cacheName=prefix+version;
const urls=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(cacheName);
  try {await c.addAll([...urls].map(url=>new Request(url,{cache:'reload'})));} catch(err){await caches.delete(cacheName);throw err}
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(!u.href.startsWith(self.registration.scope))return;
  const canonical=new URL(u.pathname,u.origin).href;
  if(!urls.has(canonical)&&e.request.mode!=='navigate')return;
  e.respondWith((async()=>{
    const c=await caches.open(cacheName);
    const hit=await c.match(canonical);
    if(hit)return hit;
    if(e.request.mode==='navigate'){
      const fallback=await c.match(new URL('index.html',self.registration.scope).href);
      if(fallback)return fallback;
    }
    return fetch(e.request);
  })());
});
self.addEventListener('message',e=>{
  if(e.data==='wallet-clean-old'){e.waitUntil((async()=>{
    const c=await caches.open(cacheName);
    if(!(await Promise.all([...urls].map(u=>c.match(u)))).every(Boolean))return;
    for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);
  })());return;}
  if(e.data!=='wallet-offline-check'||!e.ports[0])return;
  e.waitUntil((async()=>{
    const c=await caches.open(cacheName);
    const checks=await Promise.all([...urls].map(async url=>!!(await c.match(url))));
    e.ports[0].postMessage({version,ready:checks.every(Boolean),count:checks.filter(Boolean).length,total:checks.length});
  })());
});
