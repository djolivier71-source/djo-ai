/*
  Djo AI 3.0 — PASSERELLE PERSONNELLE (modèle de Cloudflare Worker)
  ------------------------------------------------------------------
  À déployer SOI-MÊME, sur SON propre compte Cloudflare. Ce fichier n'est déployé nulle part par Djo AI.

  Pourquoi ? NVIDIA NIM, Cloudflare Workers AI et Z.AI (conversation) refusent les appels faits
  directement depuis un navigateur (règle CORS, testée le 22/12/2026). La passerelle relaie la demande
  vers CE fournisseur uniquement.

  Sécurité :
  - Ce n'est PAS un proxy ouvert : seuls 4 fournisseurs et certains chemins sont autorisés.
  - Chaque appel doit porter ton jeton de passerelle (en-tête X-Djo-Gateway). Sans lui : refus 401.
  - Les navigateurs ne sont acceptés que depuis l'adresse de ton application (ALLOWED_ORIGINS).
    Attention : un programme hors navigateur peut imiter cette adresse ; c'est le jeton qui protège vraiment.
  - Ta clé du fournisseur reste dans l'application : elle transite par la passerelle (en-tête Authorization)
    vers le fournisseur concerné, et n'est ni enregistrée ni journalisée ici.
  - Aucun cookie n'est transmis, aucun corps de réponse n'est conservé.

  Déploiement (résumé, détails dans le guide des fournisseurs) :
  1. Cloudflare > Workers & Pages > Créer > Worker > « Hello World » > Déployer, puis « Modifier le code ».
  2. Remplace tout le code par ce fichier, puis Déployer.
  3. Paramètres > Variables et secrets :
       - GATEWAY_TOKEN   (type « Secret ») : une longue phrase secrète inventée par toi (32 caractères ou plus).
       - ALLOWED_ORIGINS (type « Texte »)  : https://djolivier71-source.github.io
  4. Dans Djo AI > Mes fournisseurs IA > (NVIDIA, Cloudflare ou Z.AI) > Passerelle personnelle :
       adresse = https://<nom-du-worker>.<ton-sous-domaine>.workers.dev , jeton = GATEWAY_TOKEN.
  Vérifie les limites et le prix de l'offre Workers sur la page officielle de Cloudflare avant de l'utiliser.
*/
const ROUTES = {
  nvidia:     { host: 'integrate.api.nvidia.com', prefixes: ['/v1/'] },
  cloudflare: { host: 'api.cloudflare.com',       prefixes: ['/client/v4/accounts/', '/client/v4/user/tokens/verify'] },
  zai:        { host: 'api.z.ai',                 prefixes: ['/api/paas/v4/', '/api/coding/paas/v4/'] },
  fal:        { host: 'queue.fal.run',            prefixes: ['/'] }
};

function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const allowed = String(env.ALLOWED_ORIGINS || 'https://djolivier71-source.github.io').split(',').map(s => s.trim()).filter(Boolean);
    const origin = request.headers.get('Origin') || '';
    const okOrigin = allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Djo-Gateway',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    };
    const deny = (status, msg) => new Response(JSON.stringify({ error: { message: msg } }), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: okOrigin ? 204 : 403, headers: cors });
    if (!okOrigin) return deny(403, 'Origine non autorisée par la passerelle.');
    if (!env.GATEWAY_TOKEN || String(env.GATEWAY_TOKEN).length < 24) return deny(500, 'Passerelle mal configurée : GATEWAY_TOKEN absent ou trop court.');
    if (!safeEqual(request.headers.get('X-Djo-Gateway'), env.GATEWAY_TOKEN)) return deny(401, 'Jeton de passerelle invalide.');
    if (request.method !== 'GET' && request.method !== 'POST') return deny(405, 'Méthode non autorisée.');

    const url = new URL(request.url);
    const parts = url.pathname.split('/');
    const route = ROUTES[parts[1]];
    const path = '/' + parts.slice(2).join('/');
    if (!route || !route.prefixes.some(p => path.startsWith(p)) || path.includes('..')) return deny(404, 'Destination non autorisée.');

    const headers = new Headers();
    for (const h of ['authorization', 'content-type', 'accept']) { const v = request.headers.get(h); if (v) headers.set(h, v); }
    const upstream = await fetch('https://' + route.host + path + url.search, {
      method: request.method, headers, body: request.method === 'POST' ? request.body : undefined, redirect: 'manual'
    });
    const out = new Headers();
    for (const h of ['content-type', 'cache-control', 'x-ratelimit-remaining-requests', 'x-ratelimit-limit-requests']) { const v = upstream.headers.get(h); if (v) out.set(h, v); }
    for (const [k, v] of Object.entries(cors)) out.set(k, v);
    out.set('Access-Control-Expose-Headers', 'x-ratelimit-remaining-requests, x-ratelimit-limit-requests');
    return new Response(upstream.body, { status: upstream.status, headers: out });
  }
};
