const CACHE='risk-shell-7c8284c69853';
const ASSETS=["/assets/index-3422100200d4.js","/assets/index-DZwGaznp.css","/favicon.svg","/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/source.svg","/index.html","/manifest.webmanifest","/team-logo.png"];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('risk-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')||url.pathname==='/health')return;
  if(request.mode==='navigate'){event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const local=await cache.match('/index.html');
    try {
      const live=await fetch(request,{signal:AbortSignal.timeout(8000)});
      return live.status>=500 && local ? local : live;
    } catch {
      return local || new Response('تعذر فتح الخريطة. تحقق من الاتصال ثم أعد المحاولة.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
    }
  })());return}
  if(ASSETS.includes(url.pathname))event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
});
