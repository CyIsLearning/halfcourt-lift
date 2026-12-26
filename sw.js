// Only the installable application files are cached. No workout state is stored.
const cacheName='halfcourt-static-v5';
const base=self.registration.scope;
const page=new URL('./',base).href;
const manifest=new URL('manifest.webmanifest',base).href;
const assets=['icon-180.png','icon-192.png','icon-512.png'].map(n=>new URL(n,base).href);
const allowed=new Set([page,manifest,...assets]);
async function valid(url,response){
 if(!response.ok || response.redirected || response.headers.get('cf-mitigated')==='challenge')return false;
 const type=response.headers.get('content-type')||'';
 if(url===page){
  if(!type.includes('text/html'))return false;
  const markup=await response.clone().text();
  return markup.includes('<meta name="application-name" content="半场力量">')&&markup.includes('id="showSync"')&&markup.includes('id="levels"')&&markup.includes('id="actor"')&&markup.includes('id="goFocus"')&&markup.includes('id="openLibrary"');
 }
 if(url===manifest){
  try{return (await response.clone().json()).display==='standalone'}catch{return false}
 }
 return type.startsWith('image/png');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 const installAsset=async(url)=>{
  const response=await fetch(url,{cache:'reload'});
  if(!await valid(url,response))throw new Error('App file unavailable');
  await cache.put(url,response)
 };
 await installAsset(page);
 await Promise.all([manifest,...assets].map(installAsset));
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('halfcourt-static-')&&k!==cacheName)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);url.search='';url.hash='';
 const key=url.href===new URL('index.html',base).href?page:url.href;
 if(!allowed.has(key))return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName);
  const saved=await cache.match(key);
  if(saved)return saved;
  const response=await fetch(req);
  if(req.url===key&&await valid(key,response))await cache.put(key,response.clone());
  return response;
 })());
});
