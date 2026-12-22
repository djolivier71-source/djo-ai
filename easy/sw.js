/* ORIA EASY — service worker propre à /easy/ (portée distincte d'ORIA PRO).
   Met en cache la page EASY et le moteur commun (../). Ne touche qu'à ses propres caches.
   Ne met JAMAIS en cache les appels aux fournisseurs IA (autres origines). */
const APP='oria-easy', BUILD='3.1.0';
const SCOPE=self.registration.scope;              // …/easy/
const ROOT=new URL('../',SCOPE).href;             // moteur commun
const CACHE=APP+'-'+BUILD+'@'+SCOPE;
const SHELL=['./','manifest.webmanifest','favicon.ico','favicon.png','logo-160.webp','logo-320.webp','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png','apple-touch-icon.png',
  '../styles.css','../easy.css','../icons.js','../providers.js','../app.js','../ui3.js','../docs.js','../caricature.js','../easy.js'];
const ENGINE=['styles.css','easy.css','icons.js','providers.js','app.js','ui3.js','docs.js','caricature.js','easy.js'].map(f=>ROOT+f);
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&k.endsWith('@'+SCOPE)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='recache')caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{})});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);if(url.origin!==self.location.origin)return;
  const href=url.href.split('#')[0].split('?')[0];
  const mine=url.href.startsWith(SCOPE)||ENGINE.includes(href)||href.startsWith(ROOT+'vendor/');
  if(!mine)return;
  e.respondWith(fetch(req).then(res=>{if(res&&res.ok&&res.type==='basic'&&!res.redirected){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{})}return res})
    .catch(()=>caches.match(req,{cacheName:CACHE,ignoreSearch:true}).then(r=>r||(req.mode==='navigate'?caches.match(SCOPE,{cacheName:CACHE}):Response.error()))));
});
