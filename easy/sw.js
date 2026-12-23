/* ORIA EASY 4.3 — service worker (inclut Portrait Studio, 100 % local, dans studio/) propre à /easy/ (portée distincte d'ORIA PRO).
   Met en cache la page EASY et le moteur commun (../). Ne touche qu'à ses propres caches.
   Ne met JAMAIS en cache les appels aux fournisseurs IA (autres origines). */
const APP='oria-easy', BUILD='4.3.2';
const SCOPE=self.registration.scope;              // …/easy/
const ROOT=new URL('../',SCOPE).href;             // moteur commun
const CACHE=APP+'-'+BUILD+'@'+SCOPE;
const SHELL=['./','manifest.webmanifest','favicon.ico','favicon.png','logo-160.webp','logo-320.webp','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png','apple-touch-icon.png',
  'studio/','studio/style.css','studio/demo-data.js','studio/presets.js','studio/effects.js','studio/simple.js','studio/gallery.js','studio/app.js','studio/mobile.js','studio/oria-studio-logo.png',
  '../styles.css','../easy.css','../icons.js','../providers.js','../app.js','../ui3.js','../docs.js','../caric-canon.js','../caric-warp.js','../caricature.js','../easy.js','../fun-mesh.js','../fun-assets.js','../fun-plus.js','../fun.js'];
const ENGINE=['styles.css','easy.css','icons.js','providers.js','app.js','ui3.js','docs.js','caric-canon.js','caric-warp.js','caricature.js','easy.js','fun-mesh.js','fun-assets.js','fun-plus.js','fun.js'].map(f=>ROOT+f);
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&k.endsWith('@'+SCOPE)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{
  if(e.data==='recache')caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{});
  // Portrait Studio : « prêt hors ligne » seulement si TOUS ses fichiers sont en cache
  if(e.data==='oria-offline-check'&&e.ports&&e.ports[0])caches.open(CACHE).then(c=>Promise.all(SHELL.map(u=>c.match(new URL(u,SCOPE).href))))
    .then(r=>e.ports[0].postMessage({ready:r.every(Boolean)})).catch(()=>e.ports[0].postMessage({ready:false}));
  if(e.data&&(e.data.t==='oria-fun-check'||e.data.t==='oria-fun-cache')&&e.ports&&e.ports[0]){ // ORIA FUN STUDIO : fichiers des filtres (≈ 18 Mo) en cache ?
    const fs=(e.data.files||[]).filter(u=>typeof u==='string'&&u.startsWith(self.location.origin+'/')).slice(0,20);
    const chk=c=>Promise.all(fs.map(u=>c.match(u,{ignoreSearch:true}))).then(r=>r.length>0&&r.every(Boolean));
    caches.open(CACHE).then(c=>(e.data.t==='oria-fun-cache'?c.addAll(fs).catch(()=>{}):Promise.resolve()).then(()=>chk(c))).then(ok=>e.ports[0].postMessage({ready:ok})).catch(()=>e.ports[0].postMessage({ready:false}));
  }
});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);if(url.origin!==self.location.origin)return;
  const href=url.href.split('#')[0].split('?')[0];
  const mine=url.href.startsWith(SCOPE)||ENGINE.includes(href)||href.startsWith(ROOT+'vendor/');
  if(!mine)return;
  e.respondWith(fetch(req).then(res=>{if(res&&res.ok&&res.type==='basic'&&!res.redirected){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{})}return res})
    .catch(()=>caches.match(req,{cacheName:CACHE,ignoreSearch:true}).then(r=>r||(req.mode==='navigate'?caches.match(SCOPE,{cacheName:CACHE}):Response.error()))));
});
