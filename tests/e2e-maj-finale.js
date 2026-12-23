// ORIA PRO 3.4 / ORIA EASY 4.3 — essai de MISE À JOUR depuis les versions en ligne (PRO 3.1 / EASY 4.0, commit b7981a9).
// 1. La version en ligne est servie à une adresse, on y enregistre des données (clés, coffre chiffré, passerelle,
//    conversations, créations, favoris, préférences).
// 2. La NOUVELLE version est servie à la MÊME adresse (comme une publication sur oria-pro.pages.dev), la page est rechargée.
// 3. On vérifie que tout est retrouvé sans rien ressaisir, puis la fiche Replicate (reprise de la passerelle, test
//    sans génération, passerelle ancienne → message clair) et les fiches des 13 fournisseurs.
// Toutes les réponses des fournisseurs sont SIMULÉES : aucune requête ne sort, aucune génération, aucun coût.
// Lancement : node tests/e2e-maj-finale.js   (prépare lui-même les deux serveurs sur le port 8790)
const { chromium } = require('playwright');
const { spawn, execSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const REPO = path.join(__dirname, '..');
const PORT = 8790, BASE = `http://localhost:${PORT}`;
const OUT = process.argv[2] || path.join(os.tmpdir(), 'oria-maj-finale'); fs.mkdirSync(OUT, { recursive: true });
const OLD = path.join(os.tmpdir(), 'oria-version-en-ligne-b7981a9');
const R = []; let pass = 0, fail = 0;
const ok = (n, c, i = '') => { R.push({ n, ok: !!c, i }); c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FAKE = { agnes: 'sk-FAUSSEAGNESMAJ0000000000001', groq: 'gsk_' + 'g'.repeat(40), nvidia: 'nvapi-' + 'n'.repeat(40), cf: 'C'.repeat(40), gwtok: 'oria_gw_' + 'T'.repeat(43), rep: 'r8_' + 'r'.repeat(37) };
const GW = 'https://passerelle.mock.test';

let srv = null;
async function serve(dir) {
  if (srv) { srv.kill(); await sleep(400); }
  srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: dir, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { const r = await fetch(BASE + '/'); if (r.ok) return; } catch (e) {} await sleep(150); }
  throw new Error('serveur indisponible');
}
async function closeWelcome(p) { for (let i = 0; i < 4; i++) { const b = await p.$('#sNo'); if (b && await b.isVisible()) { await b.click(); await sleep(250); } else break; } }

async function edition(ed) {
  const tag = ed ? 'EASY' : 'PRO', url = BASE + '/' + ed;
  await serve(OLD);
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const ext = [], errs = [];
  let gwMode = 'old';
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return route.continue();
    if (u.origin === GW) {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST' } });
      const ah = route.request().headers();
      ext.push(u.pathname + ' ' + (ah['x-oria-gateway'] === FAKE.gwtok ? 'jeton-ok' : 'jeton-absent') + ' ' + (ah.authorization === 'Bearer ' + FAKE.rep ? 'cle-ok' : ''));
      if (u.pathname === '/replicate/v1/account') return gwMode === 'old'
        ? route.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: 'Destination non autorisée.' }) })
        : route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ type: 'user', username: 'test' }) });
      return route.fulfill({ status: 404, body: '' });
    }
    ext.push('EXTERNE ' + u.href); return route.fulfill({ status: 404, body: '' });
  });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));

  // ---------- 1. Version en ligne : on enregistre des données ----------
  await p.goto(url); await sleep(1500); await closeWelcome(p);
  const oldVer = await p.evaluate(() => typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?');
  const before = await p.evaluate(async ([F, GW, ed]) => {
    if (!KEYS.includes(F.agnes)) KEYS.push(F.agnes); await saveKeys();
    PCFG.groq = { key: F.groq, plan: 'free', saved: Date.now() };
    PCFG.nvidia = { key: F.nvidia, gw: GW, gwtok: F.gwtok, saved: Date.now() };
    PCFG.cloudflare = { account: 'a'.repeat(32), key: F.cf, plan: 'free', gw: GW, gwtok: F.gwtok, saved: Date.now() };
    await saveProvCfg();
    CHATS.unshift({ id: 'conv-maj', title: 'Conversation à garder', msgs: [{ role: 'user', content: 'Bonjour ORIA' }, { role: 'assistant', content: 'Bonjour !' }], created: Date.now() }); saveChats();
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32; cv.getContext('2d').fillRect(0, 0, 16, 16);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const it = await save('image', blob, 'Création à garder', { title: 'Création à garder' }); it.fav = true; await dbPut(it);
    store.set('homeFavs', ['video', 'chat', 'caric']); store.set('userName', 'Testeur'); store.set('budget', 7); store.set('lang', 'fr');
    setRoute({ mode: ed ? 'free' : 'auto' });
    const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
    return { ls, vault: store.get('vault', null) && store.get('vault').mode, secrets: allSecrets().sort(), items: (await dbAll()).length };
  }, [FAKE, GW, ed]);
  ok(`${tag} : version en ligne ${oldVer} remplie (coffre « ${before.vault} », ${before.secrets.length} secrets, ${before.items} création)`, /^3\.1/.test(oldVer) && before.vault === 'device' && before.secrets.length >= 6 && before.items >= 1);
  const plainInStorage = Object.values(before.ls).some(v => v.includes(FAKE.groq) || v.includes(FAKE.gwtok));
  ok(`${tag} : avant la mise à jour, aucune clé en clair dans le stockage (coffre chiffré)`, !plainInStorage);

  // ---------- 2. Publication de la nouvelle version à la même adresse ----------
  await serve(REPO);
  await p.reload(); await sleep(1800); await closeWelcome(p);
  const after = await p.evaluate(async () => {
    const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
    const items = await dbAll();
    return { ver: APP_VERSION, ls, vault: store.get('vault', null) && store.get('vault').mode, locked: Vault.locked(), secrets: allSecrets().sort(),
      groq: hasCreds('groq'), nvidia: usable('nvidia'), cf: usable('cloudflare'), agnes: KEYS.length, gw: pcfg('nvidia').gw, chats: CHATS.map(c => c.title),
      items: items.length, fav: items.filter(i => i.fav).map(i => i.title), favs: store.get('homeFavs'), name: store.get('userName'), budget: store.get('budget'), route: routeCfg().mode };
  });
  ok(`${tag} : nouvelle version chargée à la même adresse (${after.ver})`, after.ver === '3.4.2');
  ok(`${tag} : clés API retrouvées sans ressaisie (coffre chiffré relu, mêmes secrets)`, after.vault === 'device' && !after.locked && JSON.stringify(after.secrets) === JSON.stringify(before.secrets), after.secrets.length + ' secrets');
  ok(`${tag} : fournisseurs configurés retrouvés (Agnès, Groq, NVIDIA, Cloudflare) avec adresse et jeton de passerelle`, after.agnes === 1 && after.groq && after.nvidia && after.cf && after.gw === GW);
  ok(`${tag} : conversations et historique retrouvés`, after.chats.includes('Conversation à garder'));
  ok(`${tag} : galerie, créations et favoris retrouvés`, after.items === before.items && after.fav.includes('Création à garder'));
  ok(`${tag} : préférences retrouvées (accueil, prénom, budget, mode de coût)`, JSON.stringify(after.favs) === '["video","chat","caric"]' && after.name === 'Testeur' && after.budget === 7 && after.route === (ed ? 'free' : 'auto'));
  const lost = Object.keys(before.ls).filter(k => !(k in after.ls));
  const changed = Object.keys(before.ls).filter(k => k in after.ls && after.ls[k] !== before.ls[k] && !/provTest|usage|lastSeen|chatCur/.test(k));
  ok(`${tag} : aucune donnée effacée par la mise à jour (${Object.keys(before.ls).length} entrées conservées)`, lost.length === 0, lost.join(','));
  ok(`${tag} : aucun identifiant de stockage modifié`, changed.length === 0, changed.join(','));

  // ---------- 3. Mes fournisseurs API ----------
  if (ed) { await p.evaluate(() => go('home')); await sleep(200); ok('EASY : bouton « Mes fournisseurs API » visible à l\'accueil', await p.isVisible('.eprov')); await p.click('.eprov'); }
  else await p.evaluate(() => go('providers'));
  await sleep(400);
  const L = await p.evaluate(() => [...document.querySelectorAll('#provList .pcard')].map(c => c.dataset.pid));
  ok(`${tag} : les 13 fournisseurs listés`, L.length === 13 && ['agnes', 'groq', 'gemini', 'openrouter', 'nvidia', 'cloudflare', 'zai', 'hf', 'mistral', 'cerebras', 'fal', 'minimax', 'replicate'].every(x => L.includes(x)), L.join(','));
  const cards = await p.evaluate(async () => { const out = {};
    for (const pr of PROVIDERS) { const c = document.querySelector(`.pcard[data-pid="${pr.id}"]`); if (!c.classList.contains('open')) { c.querySelector('[data-pa="toggle"]').click(); await new Promise(r => setTimeout(r, 40)); }
      const cc = document.querySelector(`.pcard[data-pid="${pr.id}"]`); const links = [...cc.querySelectorAll('a[href^="http"]')];
      out[pr.id] = { status: cc.querySelector('.pname small').innerText, logo: !!cc.querySelector('.plogo'), caps: cc.querySelectorAll('.caps .chip').length,
        key: (cc.querySelector('.plinks a.btn') || {}).href || '', price: links.some(a => /Tarifs/.test(a.innerText)), steps: cc.querySelectorAll('.psteps li').length,
        blank: links.every(a => a.target === '_blank' && /noopener/.test(a.rel)), field: !!cc.querySelector('input[type=password]') || pr.multiKey, eye: !!cc.querySelector('[data-eye]') || pr.multiKey,
        save: /Enregistrer et tester/.test(cc.innerText) || pr.multiKey || !!cc.querySelector('[data-pa="edit"]') };
      cc.querySelector('[data-pa="toggle"]').click(); await new Promise(r => setTimeout(r, 30)); }
    return out; });
  const bad = Object.entries(cards).filter(([k, c]) => !(c.logo && c.caps >= 1 && /^https:\/\//.test(c.key) && c.price && c.steps >= 3 && c.blank && c.field && c.eye && c.save && /Non configuré|Configuré|Connecté|Erreur|Passerelle|Dernier/.test(c.status)));
  ok(`${tag} : chaque fiche a logo, statut, fonctions, tarif, « Créer ma clé API », lien des tarifs, étapes, champ masqué, œil, enregistrer et tester`, bad.length === 0, bad.map(b => b[0] + ':' + JSON.stringify(b[1])).join(' | '));
  ok(`${tag} : « Créer ma clé API » ouvre la page des clés (et non l'accueil du site)`, /console\.groq\.com\/keys$/.test(cards.groq.key) && /aistudio\.google\.com\/apikey$/.test(cards.gemini.key) && /openrouter\.ai\/settings\/keys$/.test(cards.openrouter.key) && /api-tokens$/.test(cards.replicate.key) && /api-keys/.test(cards.mistral.key) && /settings\/api-keys$/.test(cards.nvidia.key));

  // Replicate : la passerelle déjà configurée est reprise, la clé fournisseur reste distincte du jeton de passerelle
  await p.evaluate(() => { const c = document.querySelector('.pcard[data-pid="replicate"] [data-pa="toggle"]'); c.click(); });
  await sleep(200);
  const rp = await p.evaluate(() => { const c = document.querySelector('.pcard[data-pid="replicate"]'); return { txt: c.innerText, gw: (c.querySelector('[data-f="gw"]') || {}).value, tok: (c.querySelector('[data-f="gwtok"]') || {}).value }; });
  ok(`${tag} : Replicate reprend la passerelle déjà configurée (adresse et jeton), sans ressaisie`, rp.gw === GW && rp.tok === FAKE.gwtok && /déjà configurée pour/.test(rp.txt));
  ok(`${tag} : la fiche explique la différence entre clé API du fournisseur et jeton personnel de la passerelle`, /Deux choses différentes/.test(rp.txt) && /jeton personnel de la passerelle/.test(rp.txt));
  await p.fill('.pcard[data-pid="replicate"] [data-f="key"]', FAKE.rep);
  await p.click('.pcard[data-pid="replicate"] [data-pa="save"]');
  await sleep(1200);
  const t1 = await p.evaluate(() => store.get('provTest', {}).replicate || {});
  ok(`${tag} : passerelle installée avant la 3.4 → message clair « mise à jour de la passerelle, jeton inchangé »`, t1.ok === false && /doit être mise à jour/.test(t1.msg) && /restent les mêmes/.test(t1.msg), t1.msg);
  gwMode = 'new';
  await p.evaluate(() => doTest('replicate')); await sleep(1200);
  const t2 = await p.evaluate(() => ({ t: store.get('provTest', {}).replicate || {}, st: provStatus('replicate').txt, nv: pcfg('nvidia').gwtok === pcfg('replicate').gwtok }));
  const acc = ext.filter(x => x.startsWith('/replicate/v1/account'));
  ok(`${tag} : passerelle mise à jour → Replicate « Connecté », même jeton de passerelle, clé jamais envoyée ailleurs`, t2.t.ok === true && /Connecté/.test(t2.st) && t2.nv && acc.length >= 2 && acc.every(x => /jeton-ok cle-ok/.test(x)), t2.st);
  ok(`${tag} : test de connexion sans génération (lecture du compte uniquement)`, ext.filter(x => /predictions/.test(x)).length === 0);
  ok(`${tag} : aucune requête externe hors passerelle simulée`, !ext.some(x => x.startsWith('EXTERNE')), ext.filter(x => x.startsWith('EXTERNE')).slice(0, 3).join(' | '));
  ok(`${tag} : aucune erreur JavaScript`, errs.length === 0, errs.slice(0, 2).join(' | '));
  await p.screenshot({ path: path.join(OUT, `maj-${tag}.png`), fullPage: false });
  await b.close();
}

(async () => {
  fs.rmSync(OLD, { recursive: true, force: true }); fs.mkdirSync(OLD, { recursive: true });
  execSync(`git -C "${REPO}" archive b7981a9 | tar -x -C "${OLD}"`);
  try { await edition(''); await edition('easy/'); } finally { if (srv) srv.kill(); }
  console.log(`\n${pass}/${pass + fail} tests de mise à jour réussis`);
  fs.writeFileSync(path.join(OUT, 'resultats-maj-finale.json'), JSON.stringify(R, null, 1)); process.exit(fail ? 1 : 0);
})();
