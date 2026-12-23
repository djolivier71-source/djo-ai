// Banc d'essai LOCAL de la passerelle ORIA (Node 18+). Aucun appel réseau réel : fetch est simulé.
// Usage : node outils/passerelle/test-passerelle.mjs
import { createHash } from 'node:crypto';
import worker from './worker.js';
const ORIGIN = 'https://djolivier71-source.github.io';
const TOK = 'oria_gw_' + 'A'.repeat(43), TOK2 = 'oria_gw_' + 'B'.repeat(43);
const h = s => createHash('sha256').update(s).digest('hex');
const env = { USER_TOKENS: JSON.stringify({ olivier: h(TOK), marie: h(TOK2) }), ALLOWED_ORIGINS: ORIGIN, RATE_PER_MIN: '1000' };
const calls = [];
globalThis.fetch = async (url, init) => { calls.push({ url, init }); if (url.includes('redirect')) return new Response(null, { status: 302, headers: { location: 'https://evil.test' } }); return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json', 'set-cookie': 'x=1', 'x-ratelimit-remaining-requests': '9' } }); };
let pass = 0, fail = 0;
const ok = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); c ? pass++ : fail++; };
const KEY = 'Bearer nvapi-' + 'x'.repeat(30);
const req = (path, { method = 'POST', tok = TOK, origin = ORIGIN, body = '{"model":"m","messages":[]}', auth = KEY, ct = 'application/json', hdr = {} } = {}) => {
  const headers = { Origin: origin, Authorization: auth, 'Content-Type': ct, ...hdr }; if (tok) headers['X-Oria-Gateway'] = tok; if (!origin) delete headers.Origin; if (!auth) delete headers.Authorization;
  return worker.fetch(new Request('https://gw.example.workers.dev' + path, { method, headers, body: method === 'POST' ? body : undefined }), env);
};
const ACC = 'a'.repeat(32);
let r;
r = await req('/nvidia/v1/chat/completions'); ok('Jeton valide + chemin autorisé → relayé', r.status === 200 && calls.at(-1).url === 'https://integrate.api.nvidia.com/v1/chat/completions');
ok('Seuls Authorization/Content-Type/Accept sont transmis', [...calls.at(-1).init.headers.keys()].sort().join() === 'accept,authorization,content-type');
ok('En-têtes de réponse filtrés (pas de cookie)', !r.headers.get('set-cookie') && r.headers.get('x-ratelimit-remaining-requests') === '9' && r.headers.get('access-control-allow-origin') === ORIGIN);
r = await req('/nvidia/v1/chat/completions', { tok: null }); ok('Sans jeton → 401', r.status === 401);
r = await req('/nvidia/v1/chat/completions', { tok: 'oria_gw_' + 'C'.repeat(43) }); ok('Jeton inconnu → 401', r.status === 401);
r = await req('/nvidia/v1/chat/completions', { tok: null, hdr: { 'X-Djo-Gateway': TOK2 } }); ok('Ancien en-tête X-Djo-Gateway accepté (compatibilité)', r.status === 200);
r = await req('/nvidia/v1/chat/completions', { origin: 'https://evil.example' }); ok('Origine non autorisée → 403, sans en-tête CORS', r.status === 403 && !r.headers.get('access-control-allow-origin'));
r = await worker.fetch(new Request('https://gw/nvidia/v1/models', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), env); ok('Pré-vol CORS autorisé', r.status === 204 && /X-Oria-Gateway/.test(r.headers.get('access-control-allow-headers')));
const n0 = calls.length;
for (const p of ['/nvidia/v2/anything', '/evil/v1/chat/completions', '/nvidia/v1/chat/completions/../../x', '/nvidia/v1/%2e%2e/models', '/nvidia//v1/models', '/cloudflare/client/v4/accounts/' + ACC + '/workers/scripts', '/cloudflare/client/v4/accounts/ZZZ/ai/v1/chat/completions', '/zai/api/paas/v4/files', '/fal/other/x', '/__proto__/x', '/constructor/x'])
  { r = await req(p); if (r.status !== 404) { ok('Destination refusée : ' + p, false, String(r.status)); } }
ok('Destinations hors liste toutes refusées (404) sans appel sortant', calls.length === n0);
r = await req('/nvidia/v1/models?url=https://evil.test', { method: 'GET' }); ok('Paramètres d\'URL refusés (400)', r.status === 400);
r = await req('/nvidia/v1/models', { method: 'POST' }); ok('Mauvaise méthode → 405', r.status === 405);
r = await req('/nvidia/v1/models', { method: 'GET' }); ok('GET /v1/models autorisé', r.status === 200);
r = await req('/nvidia/v1/chat/completions', { ct: 'text/plain' }); ok('Contenu non JSON → 415', r.status === 415);
r = await req('/nvidia/v1/chat/completions', { body: 'pas du json' }); ok('JSON invalide → 400', r.status === 400);
r = await req('/nvidia/v1/chat/completions', { body: JSON.stringify({ p: 'x'.repeat(2.1 * 1024 * 1024) }) }); ok('Corps trop gros → 413', r.status === 413);
r = await req('/nvidia/v1/chat/completions', { auth: null }); ok('Clé fournisseur absente → 400', r.status === 400);
r = await req('/cloudflare/client/v4/accounts/' + ACC + '/ai/run/@cf/black-forest-labs/flux-1-schnell', { auth: 'Bearer ' + 'c'.repeat(40) }); ok('Cloudflare Workers AI (run/@cf) autorisé', r.status === 200 && calls.at(-1).url.startsWith('https://api.cloudflare.com/client/v4/accounts/'));
r = await req('/cloudflare/client/v4/user/tokens/verify', { method: 'GET', auth: 'Bearer ' + 'c'.repeat(40) }); ok('Cloudflare : vérification du jeton autorisée', r.status === 200);
r = await req('/zai/api/coding/paas/v4/chat/completions'); ok('Z.AI Coding Plan autorisé', r.status === 200 && calls.at(-1).url === 'https://api.z.ai/api/coding/paas/v4/chat/completions');
r = await req('/fal/fal-ai/kling-video/requests/0123abcd-0000-1111-2222-333344445555/status', { method: 'GET', auth: 'Key ' + 'f'.repeat(40) }); ok('fal.ai : suivi de tâche autorisé', r.status === 200);
const cRed = calls.length; r = await req('/zai/api/paas/v4/models', { method: 'GET' });
globalThis.fetch = async () => new Response(null, { status: 302, headers: { location: 'https://evil.test' } });
r = await req('/zai/api/paas/v4/models', { method: 'GET', tok: TOK2 }); ok('Redirection du fournisseur refusée (502)', r.status === 502);
globalThis.fetch = async () => new Response('{}', { status: 200 });
let last; for (let i = 0; i < 6; i++) last = await worker.fetch(new Request('https://gw/nvidia/v1/models', { method: 'GET', headers: { Origin: ORIGIN, 'X-Oria-Gateway': TOK, Authorization: KEY } }), { ...env, RATE_PER_MIN: '5' });
ok('Limitation de débit par utilisateur → 429 + Retry-After', last.status === 429 && last.headers.get('retry-after') === '60');
r = await worker.fetch(new Request('https://gw/nvidia/v1/models', { method: 'GET', headers: { Origin: ORIGIN, 'X-Oria-Gateway': TOK, Authorization: KEY } }), { ...env, DISABLED: '1' }); ok('Interrupteur d\'urgence → 503', r.status === 503);
r = await worker.fetch(new Request('https://gw/nvidia/v1/models', { method: 'GET', headers: { Origin: ORIGIN, 'X-Oria-Gateway': TOK, Authorization: KEY } }), { USER_TOKENS: env.USER_TOKENS }); ok('ALLOWED_ORIGINS absent → refus (pas d\'ouverture par défaut)', r.status === 500);
let limited = false; r = await worker.fetch(new Request('https://gw/nvidia/v1/models', { method: 'GET', headers: { Origin: ORIGIN, 'X-Oria-Gateway': TOK2, Authorization: KEY } }), { ...env, RATE_PER_MIN: '100', RATE_LIMITER: { limit: async () => { limited = true; return { success: false }; } } }); ok('Liaison Rate Limiting Cloudflare respectée si présente', limited && r.status === 429);
// ORIA FUN STUDIO : Replicate
globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }); };
const RK = 'Bearer r8_' + 'z'.repeat(37), PID = 'q7x2m9k4hdrgc0cqz8vbw1f3ta';
r = await req('/replicate/v1/models/google/nano-banana/predictions', { auth: RK, body: '{"input":{"prompt":"x"}}' }); ok('Replicate : création de prédiction autorisée', r.status === 200 && calls.at(-1).url === 'https://api.replicate.com/v1/models/google/nano-banana/predictions');
r = await req('/replicate/v1/models/black-forest-labs/flux-dev-lora/predictions', { auth: RK, body: '{"input":{"prompt":"x"}}' }); ok('Replicate : FLUX + LoRA autorisé', r.status === 200);
r = await req('/replicate/v1/predictions/' + PID, { method: 'GET', auth: RK }); ok('Replicate : suivi GET autorisé', r.status === 200 && calls.at(-1).url.endsWith('/v1/predictions/' + PID));
r = await req('/replicate/v1/account', { method: 'GET', auth: RK }); ok('Replicate : test de clé (compte) autorisé', r.status === 200);
const n1 = calls.length;
for (const p of ['/replicate/v1/models/evil-owner/model/predictions', '/replicate/v1/predictions', '/replicate/v1/trainings', '/replicate/v1/deployments/a/b/predictions', '/replicate/v1/files'])
  { r = await req(p, { auth: RK, body: '{"input":{}}' }); if (r.status !== 404) ok('Replicate refusé : ' + p, false, String(r.status)); }
ok('Replicate : propriétaires, entraînements, déploiements et fichiers hors liste refusés sans appel sortant', calls.length === n1);
r = await req('/replicate-files/xezq/AbCdEfGh12345678/out-0.jpg', { method: 'GET', auth: null }); ok('Fichier résultat Replicate : GET sans clé autorisé', r.status === 200 && calls.at(-1).url === 'https://replicate.delivery/xezq/AbCdEfGh12345678/out-0.jpg');
ok('Fichier résultat : aucune clé transmise à replicate.delivery', !calls.at(-1).init.headers.has('authorization'));
r = await req('/replicate-files/xezq/AbCdEfGh12345678/out-0.jpg', { method: 'GET', auth: RK }); ok('Fichier résultat : clé fournie quand même → non transmise', !calls.at(-1).init.headers.has('authorization'));
r = await req('/replicate-files/xezq/AbCdEfGh12345678/out-0.jpg', { auth: null, body: '{}' }); ok('Fichier résultat : POST refusé (405)', r.status === 405);
r = await req('/replicate-files/xezq/AbCdEfGh12345678/page.html', { method: 'GET', auth: null }); ok('Fichier résultat : extension non image refusée (404)', r.status === 404);
r = await req('/replicate-files/xezq/AbCdEfGh12345678/out-0.jpg', { method: 'GET', auth: null, tok: null }); ok('Fichier résultat : jeton de passerelle toujours exigé', r.status === 401);
const src = (await import('node:fs')).readFileSync(new URL('./worker.js', import.meta.url), 'utf8');
ok('Aucun console.log ni secret dans le code de la passerelle', !/console\.(log|info|warn|error)/.test(src) && !/oria_gw_[A-Za-z0-9_-]{20,}/.test(src));
console.log(`\n${pass}/${pass + fail} tests de passerelle réussis`); process.exit(fail ? 1 : 0);
