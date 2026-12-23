const V='mv-v1';
const SHELL=['./','index.html','app.js','logo.svg','manifest.webmanifest','icons/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=='mv-img').map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET') return;
  if(u.hostname==='mir-vkusa.ru'&&u.pathname.startsWith('/upload/')){ // фото товаров: из кэша, потом из сети
    e.respondWith(caches.open('mv-img').then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{c.put(e.request,n.clone());return n;}))));return;}
  if(u.origin!==location.origin) return;
  if(u.pathname.endsWith('.json')){ // каталог: сначала сеть, без сети из кэша
    e.respondWith(fetch(e.request).then(n=>{caches.open(V).then(c=>c.put(e.request,n.clone()));return n;}).catch(()=>caches.match(e.request)));return;}
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
