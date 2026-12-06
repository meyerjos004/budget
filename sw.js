// KING_BUDGET2 service worker: app shell offline, network first for everything else
const V='b2-21'; const SHELL=['./','index.html','app.css?v=21','core.js?v=21','ui.js?v=21','pages.js?v=21','invest.js?v=21','app.js?v=21','icons.json?v=21','icon-180.png','icon-192.png','icon.svg'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return; e.respondWith(fetch(e.request).then(r=>{ const cp=r.clone(); caches.open(V).then(c=>c.put(e.request,cp)); return r; }).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html')))); });
