/*
  ORIA 3.0 — PASSERELLE PERSONNELLE SÉCURISÉE (Cloudflare Worker)                       version 2
  ------------------------------------------------------------------------------------------------
  À déployer SOI-MÊME, sur SON propre compte Cloudflare (offre gratuite Workers). ORIA ne déploie rien.

  Rôle : NVIDIA NIM, Cloudflare Workers AI et Z.AI refusent les appels faits directement depuis un
  navigateur (CORS). La passerelle relaie la demande vers CE fournisseur uniquement, sans rien garder.

  Garanties de ce code (vérifiées par outils/passerelle/test-passerelle.mjs) :
  - PAS de proxy ouvert : 6 destinations fixes (dont Replicate et ses fichiers résultats, ORIA FUN STUDIO), chemins validés par expressions strictes, méthodes,
    taille et type de contenu contrôlés, aucune redirection suivie, aucun paramètre d'URL accepté.
  - AUTHENTIFICATION PAR UTILISATEUR : chaque personne a son propre jeton. La passerelle ne stocke que
    l'empreinte SHA-256 des jetons (secret USER_TOKENS). Révoquer quelqu'un = retirer sa ligne.
  - AUCUN SECRET ADMINISTRATEUR dans l'application : les jetons sont saisis par chaque utilisateur.
    La clé du fournisseur (NVIDIA, Cloudflare, Z.AI) reste celle de l'utilisateur ; elle transite
    dans l'en-tête Authorization vers CE fournisseur seulement. Elle n'est jamais enregistrée.
  - LIMITATION DE DÉBIT par utilisateur (mémoire de l'instance + liaison Rate Limiting si configurée).
  - INTERRUPTEUR D'URGENCE : variable DISABLED = "1" → tout est refusé (503).
  - AUCUN JOURNAL : ce code n'écrit rien dans la console ; n'active pas « Workers Logs » si tu veux
    qu'aucune trace des requêtes ne soit conservée par Cloudflare.
  - CORS : seules les origines de ALLOWED_ORIGINS sont acceptées (un programme hors navigateur peut
    imiter une origine : c'est le jeton qui protège réellement).

  Variables (Cloudflare > Worker > Paramètres > Variables et secrets) :
    USER_TOKENS     (Secret) : {"olivier":"<empreinte sha256>","marie":"<empreinte>"}  (outils/passerelle/creer-jeton.mjs)
    ALLOWED_ORIGINS (Texte)  : https://djolivier71-source.github.io   (plusieurs : séparées par des virgules)
    RATE_PER_MIN    (Texte, facultatif) : 30   — requêtes par minute et par utilisateur
    DISABLED        (Texte, facultatif) : 1 pour couper la passerelle
*/
const ROUTES = {
  nvidia: { host: 'integrate.api.nvidia.com', rules: [
    { m: 'POST', re: /^\/v1\/chat\/completions$/ },
    { m: 'GET',  re: /^\/v1\/models$/ } ] },
  cloudflare: { host: 'api.cloudflare.com', rules: [
    { m: 'GET',  re: /^\/client\/v4\/user\/tokens\/verify$/ },
    { m: 'POST', re: /^\/client\/v4\/accounts\/[a-f0-9]{32}\/ai\/v1\/chat\/completions$/ },
    { m: 'POST', re: /^\/client\/v4\/accounts\/[a-f0-9]{32}\/ai\/run\/@cf\/[a-z0-9][a-z0-9._-]{0,60}\/[a-z0-9][a-z0-9._-]{0,80}$/ } ] },
  zai: { host: 'api.z.ai', rules: [
    { m: 'POST', re: /^\/api\/(coding\/)?paas\/v4\/chat\/completions$/ },
    { m: 'GET',  re: /^\/api\/(coding\/)?paas\/v4\/models$/ } ] },
  fal: { host: 'queue.fal.run', big: true, rules: [
    { m: 'POST', re: /^\/fal-ai\/[a-z0-9][a-z0-9._-]{0,60}(\/[a-z0-9][a-z0-9._-]{0,60}){0,4}$/ },
    { m: 'GET',  re: /^\/fal-ai\/[a-z0-9][a-z0-9._-]{0,60}(\/[a-z0-9][a-z0-9._-]{0,60}){0,3}\/requests\/[a-f0-9-]{8,64}(\/status)?$/ } ] },
  // ORIA FUN STUDIO : caricatures IA via Replicate (création de prédiction, suivi, compte, annulation)
  replicate: { host: 'api.replicate.com', big: true, rules: [
    { m: 'POST', re: /^\/v1\/models\/(google|black-forest-labs|qwen|bytedance)\/[a-z0-9][a-z0-9._-]{0,60}\/predictions$/ },
    { m: 'GET',  re: /^\/v1\/predictions\/[a-z0-9]{10,40}$/ },
    { m: 'POST', re: /^\/v1\/predictions\/[a-z0-9]{10,40}\/cancel$/ },
    { m: 'GET',  re: /^\/v1\/account$/ } ] },
  // Téléchargement des images produites par Replicate (GET seulement, AUCUNE clé transmise)
  'replicate-files': { host: 'replicate.delivery', noAuth: true, rules: [
    { m: 'GET',  re: /^\/[a-z0-9]{2,12}\/[A-Za-z0-9_-]{8,80}(\/[A-Za-z0-9_-]{8,80})?\/[A-Za-z0-9._-]{1,80}\.(png|jpe?g|webp)$/ } ] }
};
const MAX_BODY = 2 * 1024 * 1024, MAX_BODY_BIG = 12 * 1024 * 1024;
const RESP_HEADERS = ['content-type', 'cache-control', 'retry-after', 'x-ratelimit-remaining-requests', 'x-ratelimit-limit-requests', 'x-ratelimit-reset-requests'];
const hits = new Map(); // limitation de débit en mémoire (par instance)

async function sha256hex(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function safeEqual(a, b) {
  a = String(a || ''); b = String(b || ''); let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
async function whoIs(token, env) {
  if (!token || token.length < 32 || token.length > 200) return null;
  let users; try { users = JSON.parse(env.USER_TOKENS || '{}'); } catch (e) { return null; }
  const h = await sha256hex(token); let found = null;
  for (const [user, hash] of Object.entries(users)) if (safeEqual(h, String(hash).toLowerCase())) found = user; // on parcourt tout (temps constant)
  return found;
}
function memLimit(user, perMin) {
  const now = Date.now(), w = (hits.get(user) || []).filter(t => now - t < 60000);
  if (w.length >= perMin) { hits.set(user, w); return false; }
  w.push(now); hits.set(user, w);
  if (hits.size > 500) for (const [k, v] of hits) if (!v.some(t => now - t < 60000)) hits.delete(k);
  return true;
}

export default {
  async fetch(request, env) {
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const origin = request.headers.get('Origin') || '';
    const okOrigin = allowed.includes(origin);
    const cors = okOrigin ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Oria-Gateway, X-Djo-Gateway',
      'Access-Control-Expose-Headers': 'retry-after, x-ratelimit-remaining-requests, x-ratelimit-limit-requests',
      'Access-Control-Max-Age': '86400', 'Vary': 'Origin' } : { 'Vary': 'Origin' };
    const base = { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
    const deny = (status, code, msg, extra = {}) => new Response(JSON.stringify({ error: { code, message: msg } }), { status, headers: { ...base, ...extra } });

    if (request.method === 'OPTIONS') return new Response(null, { status: okOrigin ? 204 : 403, headers: cors });
    if (String(env.DISABLED || '') === '1') return deny(503, 'disabled', 'Passerelle temporairement désactivée par son propriétaire.');
    if (!allowed.length) return deny(500, 'config', 'Passerelle mal configurée : ALLOWED_ORIGINS absent.');
    if (!okOrigin) return deny(403, 'origin', 'Origine non autorisée par la passerelle.');
    const user = await whoIs(request.headers.get('X-Oria-Gateway') || request.headers.get('X-Djo-Gateway'), env);
    if (!user) return deny(401, 'token', 'Jeton de passerelle absent ou invalide.');

    const perMin = Math.max(1, Math.min(600, parseInt(env.RATE_PER_MIN || '30', 10) || 30));
    if (!memLimit(user, perMin)) return deny(429, 'rate', 'Trop de requêtes : réessaie dans une minute.', { 'Retry-After': '60' });
    if (env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === 'function') {
      try { const r = await env.RATE_LIMITER.limit({ key: user }); if (r && r.success === false) return deny(429, 'rate', 'Trop de requêtes : réessaie dans une minute.', { 'Retry-After': '60' }); } catch (e) { /* liaison absente : la limite en mémoire s'applique */ }
    }

    const url = new URL(request.url);
    if (url.search) return deny(400, 'query', 'Paramètres d\'URL non autorisés.');
    if (/%2e|%2f|%5c|\\|\/\/|\.\./i.test(url.pathname)) return deny(404, 'path', 'Destination non autorisée.');
    const parts = url.pathname.split('/');
    const route = Object.prototype.hasOwnProperty.call(ROUTES, parts[1]) ? ROUTES[parts[1]] : null;
    const path = '/' + parts.slice(2).join('/');
    const rule = route && route.rules.find(r => r.m === request.method && r.re.test(path));
    if (!route) return deny(404, 'path', 'Destination non autorisée.');
    if (!route.rules.some(r => r.re.test(path))) return deny(404, 'path', 'Destination non autorisée.');
    if (!rule) return deny(405, 'method', 'Méthode non autorisée pour cette destination.');

    const auth = route.noAuth ? '' : (request.headers.get('Authorization') || '');
    if (!route.noAuth && !/^(Bearer|Key) [A-Za-z0-9._:\-]{16,400}$/.test(auth)) return deny(400, 'auth', 'Clé du fournisseur absente ou mal formée.');
    let body;
    if (request.method === 'POST') {
      if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return deny(415, 'type', 'Contenu JSON attendu.');
      const max = route.big ? MAX_BODY_BIG : MAX_BODY;
      const len = parseInt(request.headers.get('Content-Length') || '0', 10);
      if (len > max) return deny(413, 'size', 'Requête trop volumineuse.');
      body = await request.arrayBuffer();
      if (body.byteLength > max) return deny(413, 'size', 'Requête trop volumineuse.');
      try { const j = JSON.parse(new TextDecoder().decode(body)); if (!j || typeof j !== 'object' || Array.isArray(j)) throw 0; } catch (e) { return deny(400, 'json', 'JSON invalide.'); }
    }

    const headers = new Headers({ Accept: route.noAuth ? 'image/*' : request.headers.get('Accept') === 'text/event-stream' ? 'text/event-stream' : 'application/json' });
    if (auth) headers.set('Authorization', auth);
    if (body) headers.set('Content-Type', 'application/json');
    let up;
    try { up = await fetch('https://' + route.host + path, { method: request.method, headers, body, redirect: 'manual' }); }
    catch (e) { return deny(502, 'upstream', 'Le fournisseur ne répond pas.'); }
    if (up.status >= 300 && up.status < 400) return deny(502, 'redirect', 'Redirection refusée par la passerelle.');
    const out = new Headers();
    for (const h of RESP_HEADERS) { const v = up.headers.get(h); if (v) out.set(h, v); }
    for (const [k, v] of Object.entries(cors)) out.set(k, v);
    out.set('X-Content-Type-Options', 'nosniff'); out.set('Referrer-Policy', 'no-referrer');
    return new Response(up.body, { status: up.status, headers: out });
  }
};
