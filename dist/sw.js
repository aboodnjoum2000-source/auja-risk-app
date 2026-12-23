const CACHE='risk-shell-d78c502a8223';
const ASSETS=["/assets/index-BU90hJ_6.js","/assets/index-CT8riXSx.css","/auja-20261222.jpg","/favicon.svg","/icons/icon-192.png","/icons/icon-512.png","/icons/maskable-512.png","/icons/prcs-192.png","/icons/prcs-512.png","/icons/prcs-maskable.png","/icons/source.svg","/index.html","/manifest.webmanifest","/prcs.png","/team-logo.png"];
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
