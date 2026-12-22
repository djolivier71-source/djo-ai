/* Djo AI — service worker : permet l'installation et l'ouverture hors connexion.
   Il ne met JAMAIS en cache les appels aux fournisseurs IA ni les fichiers générés. */
const VERSION='djo-ai-v3.0.0';
const SHELL=['./','index.html','styles.css','providers.js','app.js','ui3.js','manifest.webmanifest','favicon.png','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{
  if(e.data==='recache')caches.open(VERSION).then(c=>c.addAll(SHELL)).catch(()=>{});
});
// Réseau d'abord (pour recevoir les mises à jour), cache en secours hors connexion.
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return; // API Agnès, vidéos, images : jamais interceptés
  e.respondWith(
    fetch(req).then(res=>{
      if(res&&res.ok&&res.type==='basic'){const copy=res.clone();caches.open(VERSION).then(c=>c.put(req,copy)).catch(()=>{})}
      return res;
    }).catch(()=>caches.match(req).then(r=>r||(req.mode==='navigate'?caches.match('index.html'):Response.error())))
  );
});
