const V='mv-v2';
const SHELL=['./','index.html','app.js','logo.svg','manifest.webmanifest','icons/icon-192.png','vendor/qrcode.js',
 'fonts/montserrat-cyrillic-400.woff2','fonts/montserrat-cyrillic-600.woff2','fonts/montserrat-cyrillic-700.woff2','fonts/oswald-cyrillic-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).catch(()=>{}));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=='mv-img').map(k=>caches.delete(k)))));self.clients.claim();});
const netFirst=req=>fetch(req).then(n=>{if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(req,c));}return n;}).catch(()=>caches.match(req,{ignoreSearch:true}));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET') return;
  if(u.hostname==='mir-vkusa.ru'&&u.pathname.startsWith('/upload/')){ // фото товаров: из кэша, потом из сети
    e.respondWith(caches.open('mv-img').then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{c.put(e.request,n.clone());return n;}))));return;}
  if(u.origin!==location.origin) return;
  if(u.pathname.includes('/fonts/')){ e.respondWith(caches.match(e.request).then(r=>r||netFirst(e.request))); return; }
  e.respondWith(netFirst(e.request)); // приложение и данные: свежее из сети, без сети из кэша
});
