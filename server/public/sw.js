const CACHE='logicx-shell-v54';
const FILES=['/','/manifest.webmanifest?v=54','/icon.svg?v=54','/icon-192.png?v=54','/icon-512.png?v=54','/app.js?v=53'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await Promise.all(FILES.map(async url=>{
  try{const response=await fetch(url,{cache:'reload'});if(response.ok)await cache.put(url,response)}catch{}
 }));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 const url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/'))return;
 event.respondWith((async()=>{
  try{
   const response=await fetch(request);
   if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy)).catch(()=>{})}
   return response;
  }catch{
   const cached=await caches.match(request);
   if(cached)return cached;
   if(request.mode==='navigate'){
    const home=await caches.match('/');
    if(home)return home;
   }
   return new Response('LogicX ist gerade nicht erreichbar. Bitte prüfe die Internetverbindung und lade die Seite erneut.',{
    status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
   });
  }
 })());
});
