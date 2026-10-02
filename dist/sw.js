const CACHE='risk-shell-76067fe03eb4';
const ASSETS=["/favicon.svg", "/manifest.webmanifest", "/index.html", "/icons/source.svg", "/icons/icon-512.png", "/icons/maskable-512.png", "/icons/icon-192.png", "/assets/index-BqXqZ4Fb.css", "/assets/index-CS-tA8q2.js"];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')||url.pathname==='/health')return;
  if(request.mode==='navigate'){event.respondWith(fetch(request).catch(()=>caches.match('/index.html')));return}
  if(ASSETS.includes(url.pathname))event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
});
