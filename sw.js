/* ORIA PRO — service worker : installation et ouverture hors connexion.
   Ne met JAMAIS en cache les appels aux fournisseurs IA ni les fichiers générés (autres origines).
   Le nom du cache contient la portée : il ne touche pas aux caches des autres applications
   publiées sur la même origine (ORIA EASY, autres sites du même compte GitHub Pages). */
const APP='oria-pro', BUILD='3.4.2';
const SCOPE=self.registration.scope;
const CACHE=APP+'-'+BUILD+'@'+SCOPE;
const LEGACY=['djo-ai-v2.0.0','djo-ai-v3.0.0']; // anciens caches Djo AI de cette adresse
const SHELL=['./','styles.css','icons.js','providers.js','app.js','ui3.js','docs.js','caric-canon.js','caric-warp.js','caricature.js','fun-mesh.js','fun-assets.js','fun-plus.js','fun.js','manifest.webmanifest','favicon.ico','favicon.png','logo-160.webp','logo-320.webp','icon-192.png','icon-512.png','icon-maskable-192.png','icon-maskable-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k!==CACHE&&k.endsWith('@'+SCOPE))||LEGACY.includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='recache')caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{});
  if(e.data&&(e.data.t==='oria-fun-check'||e.data.t==='oria-fun-cache')&&e.ports&&e.ports[0]){ // ORIA FUN STUDIO : fichiers des filtres (≈ 18 Mo) en cache ?
    const fs=(e.data.files||[]).filter(u=>typeof u==='string'&&u.startsWith(self.location.origin+'/')).slice(0,20);
    const chk=c=>Promise.all(fs.map(u=>c.match(u,{ignoreSearch:true}))).then(r=>r.length>0&&r.every(Boolean));
    caches.open(CACHE).then(c=>(e.data.t==='oria-fun-cache'?c.addAll(fs).catch(()=>{}):Promise.resolve()).then(()=>chk(c))).then(ok=>e.ports[0].postMessage({ready:ok})).catch(()=>e.ports[0].postMessage({ready:false}));
  }
});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);if(url.origin!==self.location.origin)return;
  if(!url.href.startsWith(SCOPE)||url.href.startsWith(SCOPE+'easy/'))return; // ne sert que sa propre application (pas ORIA EASY)
  e.respondWith(fetch(req).then(res=>{if(res&&res.ok&&res.type==='basic'&&!res.redirected){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{})}return res})
    .catch(()=>caches.match(req,{cacheName:CACHE,ignoreSearch:req.mode==='navigate'}).then(r=>r||(req.mode==='navigate'?caches.match(SCOPE,{cacheName:CACHE}):Response.error()))));
  // Cloudflare Pages redirige index.html vers « / » : le repli hors connexion utilise la page « ./ » (jamais une réponse redirigée).
});
