// Service worker: la app funciona sin internet. plan.json siempre se intenta bajar fresco.
const V="plan-leire-v12";
const CORE=["./","index.html","app.js","plan.json","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET")return;
 const u=new URL(r.url);
 const fonts=u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com";
 if(u.origin!==location.origin&&!fonts)return;
 // Red primero (para recibir cambios del plan y de la app), caché si no hay conexión
 e.respondWith(fetch(r).then(res=>{if(res&&(res.ok||res.type==="opaque")){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==="navigate"?caches.match("index.html"):undefined))));
});
