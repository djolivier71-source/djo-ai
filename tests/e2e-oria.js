// Tests ORIA PRO 3.0 / ORIA EASY 3.0 — éditions, isolation, sécurité des clés, assistant EASY,
// documents, protection des dépenses, caches PWA, responsive, manifestes et icônes, absence de secrets.
// Lancement (depuis la racine) :  python3 -m http.server 8765 --bind 127.0.0.1   puis   node tests/e2e-oria.js
// TOUTES les réponses des fournisseurs sont SIMULÉES : aucune requête ne sort, aucune génération, aucun coût.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const BASE = process.env.BASE || 'http://localhost:8765/';
const REPO = path.join(__dirname, '..');
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'oria-captures');
fs.mkdirSync(OUT, { recursive: true });
const FIX = path.join(__dirname, 'fixtures');
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info && !cond ? ' — ' + info : '')); };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' };
const FAKE = { openrouter: 'sk-or-v1-FAUSSECLEDETEST0000000000000000000000000000000000000000', groq: 'gsk_FAUSSECLEDETEST00000000000000000000000000000000000', agnes: 'sk-FAUSSEAGNES0000000000000001', agnes2: 'sk-FAUSSEAGNES0000000000000002' };

function mockRoutes(context, R) {
  return context.route('**/*', async route => {
    const req = route.request(); const u = new URL(req.url()); const h = u.hostname;
    if (h === 'localhost') return route.continue();
    let body = ''; try { body = req.postData() || ''; } catch (e) { body = '[binaire]'; }
    R.reqs.push({ host: h, path: u.pathname, method: req.method(), body });
    const json = (s, o) => route.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(o) });
    if (/chat\/completions$/.test(u.pathname)) {
      const b = JSON.parse(body || '{}'); R.chat.push(b);
      const hasImg = JSON.stringify(b.messages || []).includes('image_url');
      const txt = hasImg ? 'TEXTE RECONNU SIMULE page scannee' : 'Réponse simulée (' + b.model + ')';
      if (b.stream) return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: txt } }] }) + '\n\ndata: [DONE]\n\n' });
      return json(200, { choices: [{ message: { content: txt } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
    }
    if (h === 'openrouter.ai' && u.pathname === '/api/v1/key') return json(R.keyStatus || 200, R.keyStatus ? { error: { message: 'clé refusée' } } : { data: { usage: 0, usage_daily: 0, limit_remaining: null, is_free_tier: true } });
    if (h === 'openrouter.ai' && u.pathname === '/api/v1/models') return json(200, { data: [{ id: 'google/gemma-4-31b-it:free', pricing: { prompt: '0', completion: '0' } }] });
    if (h === 'api.groq.com' && /\/models$/.test(u.pathname)) return json(200, { data: [{ id: 'openai/gpt-oss-20b' }] });
    R.external.push(req.url());
    return route.abort();
  });
}
async function newCtx(browser, opts = {}) {
  const R = { reqs: [], chat: [], external: [] };
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true, ...opts });
  await mockRoutes(context, R);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
  return { context, page, R, errors };
}
const sheetOn = p => p.waitForSelector('#sheet.on', { timeout: 8000 });
async function answer(p, yes = true) { await sheetOn(p); const t = (await p.textContent('#sTitle')) + ' | ' + (await p.$eval('#sBody', e => e.innerText)); await p.click(yes ? '#sYes' : '#sNo'); await p.waitForTimeout(250); return t; }
const dump = p => p.evaluate(async () => {
  const ls = JSON.stringify(localStorage); const out = [ls];
  for (const name of ['oria-keystore', 'oria-keystore-easy', 'voanh-studio', 'oria-easy']) {
    out.push(await new Promise(res => { const r = indexedDB.open(name); r.onsuccess = () => { const d = r.result; const stores = [...d.objectStoreNames]; if (!stores.length) { d.close(); return res(''); } const t = d.transaction(stores); const acc = []; stores.forEach(s => { const q = t.objectStore(s).getAll(); q.onsuccess = () => acc.push(JSON.stringify(q.result, (k, v) => v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? '[octets]' : (typeof CryptoKey !== 'undefined' && v instanceof CryptoKey) ? '[CryptoKey ' + v.extractable + ']' : v)); }); t.oncomplete = () => { d.close(); res(acc.join('')); }; }; r.onerror = () => res(''); }));
  }
  return out.join('\n');
});
async function seedLegacy(page) {
  await page.goto(BASE + 'manifest.webmanifest');
  await page.evaluate(async FAKE => {
    localStorage.clear();
    localStorage.setItem('vs_keys', JSON.stringify([FAKE.agnes, FAKE.agnes2]));
    localStorage.setItem('vs_chats', JSON.stringify([{ id: '1', title: 'Ancienne conversation', msgs: [{ role: 'user', content: 'Salut' }, { role: 'assistant', content: 'Bonjour !' }] }]));
    localStorage.setItem('vs_chatCur', JSON.stringify('1'));
    await new Promise(res => { indexedDB.deleteDatabase('voanh-studio').onsuccess = () => { const r = indexedDB.open('voanh-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' }); r.onsuccess = () => { const t = r.result.transaction('items', 'readwrite'); t.objectStore('items').put({ id: 'old1', type: 'music', prompt: 'ancien morceau', title: 'Ancien morceau', created: 1700000000000, blob: new Blob([new Uint8Array(64)], { type: 'audio/wav' }) }); t.oncomplete = () => { r.result.close(); res(); }; }; }; });
  }, FAKE);
}
function pngSize(f) { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }

(async () => {
  const browser = await chromium.launch();

  // ================= 1. Manifestes, icônes, identités PWA =================
  const mPro = JSON.parse(fs.readFileSync(path.join(REPO, 'manifest.webmanifest')));
  const mEasy = JSON.parse(fs.readFileSync(path.join(REPO, 'easy', 'manifest.webmanifest')));
  const idPro = new URL(mPro.id, BASE + 'manifest.webmanifest').href, idEasy = new URL(mEasy.id, BASE + 'easy/manifest.webmanifest').href;
  ok('Manifestes : noms ORIA PRO et ORIA EASY', mPro.name === 'ORIA PRO' && mEasy.name === 'ORIA EASY');
  ok('Manifestes : identités d\'installation distinctes (id calculé)', idPro !== idEasy && idPro === BASE && idEasy === BASE + 'easy/', idPro + ' / ' + idEasy);
  ok('Manifestes : PRO garde l\'identité de Djo AI (id « ./ » à la racine) → mise à jour sans réinstallation', mPro.id === './' && mPro.start_url === './' && mPro.scope === './');
  ok('Manifestes : portée EASY limitée à /easy/ (n\'écrase pas PRO)', new URL(mEasy.scope, BASE + 'easy/manifest.webmanifest').href === BASE + 'easy/');
  for (const [dir, m] of [['', mPro], ['easy/', mEasy]]) {
    const bad = m.icons.filter(ic => { const f = path.join(REPO, dir, ic.src); if (!fs.existsSync(f)) return true; const [w, h] = pngSize(f); return ic.sizes !== w + 'x' + h; });
    ok(`Icônes ${m.name} : fichiers présents aux bonnes dimensions (any + maskable 192/512)`, !bad.length && m.icons.filter(i => i.purpose === 'maskable').length === 2, bad.map(b => b.src).join());
    const at = path.join(REPO, dir, 'apple-touch-icon.png');
    ok(`Icônes ${m.name} : Apple Touch 180×180 opaque`, fs.existsSync(at) && pngSize(at).join() === '180,180' && fs.readFileSync(at)[25] === 2);
    const ico = fs.readFileSync(path.join(REPO, dir, 'favicon.ico'));
    ok(`Icônes ${m.name} : favicon.ico multi-résolution`, ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) >= 4, 'images=' + ico.readUInt16LE(4));
    ok(`Raccourcis ${m.name} : ${m.name==='ORIA EASY'?'5 raccourcis (Portrait Studio + 4 modules)':'4 raccourcis vers les modules'}`, m.name==='ORIA EASY' ? (m.shortcuts||[]).length===5 && m.shortcuts[0].url==='./studio/' && m.shortcuts.slice(1).every(s => /^\.\/\?v=/.test(s.url)) : (m.shortcuts || []).length === 4 && m.shortcuts.every(s => /^\.\/\?v=/.test(s.url)));
  }
  ok('Logos : originaux fournis conservés à l\'identique (WebP) + PNG HD', ['oria-pro-original.webp', 'oria-easy-original.webp', 'oria-pro-hd.png', 'oria-easy-hd.png'].every(f => fs.existsSync(path.join(REPO, 'logos', f))));
  ok('Moteur commun : aucun doublon du code dans easy/', !['app.js', 'providers.js', 'ui3.js', 'docs.js', 'styles.css'].some(f => fs.existsSync(path.join(REPO, 'easy', f))));
  for (const pg of ['index.html', 'easy/index.html']) {
    const html = fs.readFileSync(path.join(REPO, pg), 'utf8');
    const csp = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
    ok(`Sécurité ${pg} : CSP stricte (script-src 'self' + WebAssembly seul, object-src 'none', base-uri, form-action)`, /script-src 'self'( 'wasm-unsafe-eval')?;/.test(csp) && !/script-src[^;]*'unsafe-(eval|inline|hashes)'/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'self'/.test(csp) && /form-action 'none'/.test(csp));
    ok(`Sécurité ${pg} : aucun script en ligne ni script externe`, !/<script>(?!\s*<\/script>)|<script(?![^>]*src=)[^>]*>\s*\S/.test(html) && !/<script[^>]+src="https?:/.test(html));
  }

  // ================= 2. Migration Djo AI → ORIA PRO (clés, créations, conversations) =================
  {
    const { context, page, R, errors } = await newCtx(browser);
    await seedLegacy(page);
    await page.goto(BASE);
    await sheetOn(page);
    ok('Migration : titre ORIA PRO et logo affichés', (await page.title()) === 'ORIA PRO' && await page.isVisible('header .brand img'));
    const t = await answer(page, true);
    ok('Migration : protection des clés proposée, avec avertissement sur les anciennes versions', /Protéger/.test(t) && /Djo AI 1\.0 et 2\.0/.test(t));
    await page.waitForTimeout(600);
    let d = await dump(page);
    ok('Migration : clés chiffrées au repos (plus aucune clé en clair)', !d.includes(FAKE.agnes) && !d.includes(FAKE.agnes2) && /mode\\?":\\?"device/.test(d));
    ok('Migration : clé de chiffrement non exportable', /\[CryptoKey false\]/.test(d));
    await page.reload(); await page.waitForTimeout(900);
    ok('Migration : clés toujours utilisables après rechargement (déchiffrées en mémoire)', await page.evaluate(() => KEYS.length === 2 && !Vault.locked()));
    ok('Migration : anciennes conversations conservées', (await page.textContent('#chatSel')).includes('Ancienne conversation'));
    ok('Migration : anciennes créations conservées et visibles sur l\'accueil', await page.isVisible('#homeRecent .rc') && (await page.textContent('#homeRecent')).includes('Ancien morceau'));
    ok('Migration : réglages sous le même préfixe (vs_) et même base (voanh-studio)', await page.evaluate(() => NS === 'vs_' && DBNAME === 'voanh-studio' && EDITION === 'pro'));
    ok('PRO : nombre de fournisseurs opérationnels affiché', /opérationnel/.test(await page.textContent('#homeStatus')), await page.textContent('#homeStatus'));
    ok('PRO : bouton Réglages dans l\'en-tête', await page.isVisible('#hdrSettings'));
    ok('PRO : icônes graphiques (SVG) dans la navigation et les modules, sans emoji', await page.evaluate(() => document.querySelectorAll('nav svg.ic').length >= 7 && document.querySelectorAll('#homeFav .tile svg.ic').length >= 4 && !/[\u{1F300}-\u{1FAFF}]/u.test(document.querySelector('nav').textContent)));
    // Verrou par code : la phrase n'est jamais enregistrée
    await page.click('#hdrSettings'); await page.click('#vOn'); await sheetOn(page);
    const PASS = 'Phrase-Secrete-De-Test-42';
    await page.fill('#vp1', PASS); await page.fill('#vp2', PASS); await page.click('#sYes'); await page.waitForTimeout(1800);
    d = await dump(page);
    ok('Verrou par code : la phrase secrète n\'est enregistrée nulle part', !d.includes(PASS) && /mode\\?":\\?"pass/.test(d) && /it\\?":600000/.test(d));
    ok('Verrou par code : options « Verrouiller maintenant » et verrouillage automatique', await page.isVisible('#vLockNow') && await page.isVisible('#vAuto'));
    await page.click('#vLockNow'); await page.waitForTimeout(200);
    ok('Verrouiller maintenant : clés effacées de la mémoire', await page.evaluate(() => Vault.locked() && KEYS.length === 0));
    await page.reload(); await sheetOn(page);
    await page.fill('#vpu', 'mauvais'); await page.click('#sYes'); await page.waitForTimeout(1500);
    ok('Déverrouillage : mauvais code refusé', await page.evaluate(() => Vault.locked()));
    await sheetOn(page); await page.fill('#vpu', PASS); await page.click('#sYes'); await page.waitForTimeout(1500);
    ok('Déverrouillage : bon code → clés disponibles', await page.evaluate(() => !Vault.locked() && KEYS.length === 2));
    ok('Migration : aucune requête externe non simulée, aucune erreur', !R.external.length && !errors.length, R.external.concat(errors).join(' | '));
    await context.close();
  }

  // ================= 3. ORIA EASY : isolation, champs vides, assistant 6 étapes =================
  {
    const { context, page, R, errors } = await newCtx(browser);
    await seedLegacy(page); // données PRO présentes sur la même origine
    await page.goto(BASE + 'easy/');
    await sheetOn(page);
    ok('EASY : titre ORIA EASY', (await page.title()) === 'ORIA EASY');
    ok('EASY : nouvel utilisateur = champs API vides (aucune clé PRO reprise)', await page.evaluate(() => KEYS.length === 0 && Object.keys(PCFG).length === 0 && NS === 'oe_' && DBNAME === 'oria-easy'));
    ok('EASY : conversations et prénom de PRO non visibles', !(await page.textContent('#chatSel')).includes('Ancienne conversation') && (await page.evaluate(() => userName())) === '');
    // Étape 1
    ok('Assistant étape 1 : prénom demandé', /Bienvenue dans ORIA EASY/.test(await page.textContent('#sTitle')) && await page.isVisible('#ezName'));
    await page.fill('#ezName', 'Marie'); await page.click('#sYes'); await page.waitForTimeout(250);
    // Étape 2
    let t = (await page.textContent('#sTitle')) + (await page.textContent('#sBody'));
    ok('Assistant étape 2 : OpenRouter proposé (gratuit sous quota, limites réelles affichées)', /OpenRouter/.test(t) && /gratuit sous quota/i.test(t) && /50 requêtes\/jour/.test(t) && /pas « gratuit pour tout »/.test(t));
    await page.click('#ezOther'); await page.waitForTimeout(250);
    ok('Assistant : choix d\'un autre service possible (4 propositions)', (await page.$$('input[name=ezp]')).length === 4);
    await page.click('#sNo'); await page.waitForTimeout(250);
    await page.click('#sYes'); await page.waitForTimeout(250);
    // Étape 3
    t = await page.$eval('#sBody', e => e.innerHTML);
    ok('Assistant étape 3 : explication pour créer son accès + lien officiel + aide d\'un proche', /Create Key/.test(t) && /openrouter\.ai\/settings\/keys/.test(t) && /aide d'un proche/.test(t) && /personnel/.test(t));
    await page.click('#sYes'); await page.waitForTimeout(250);
    // Étape 4
    ok('Assistant étape 4 : « Code d\'accès personnel » dans un champ masqué, aide « clé API »', (await page.getAttribute('#ezKey', 'type')) === 'password' && /clé API/.test(await page.textContent('#sBody')));
    await page.fill('#ezKey', 'trop-court'); await page.click('#sYes'); await page.waitForTimeout(300);
    ok('Assistant : code incomplet refusé avec un message simple', /incomplet/.test(await page.textContent('#toast')));
    await sheetOn(page); await page.fill('#ezKey', FAKE.openrouter); await page.click('#sYes');
    // Étape 5 + 6
    await page.waitForFunction(() => /prêt/.test(document.querySelector('#sTitle').textContent), null, { timeout: 8000 });
    ok('Assistant étape 5 : test de connexion sans génération (clé + liste des modèles, aucun appel de chat)', R.reqs.some(r => r.path === '/api/v1/key') && R.chat.length === 0);
    const fin = await page.$eval('#sBody', e => e.innerText);
    ok('Assistant étape 6 : seules les fonctions réellement disponibles sont confirmées', /Poser une question/.test(fin.split('Pas encore activé')[0]) && /Créer une image/.test(fin.split('Pas encore activé')[1] || '') && /Créer une vidéo/.test(fin.split('Pas encore activé')[1] || ''), fin.slice(0, 300));
    await page.click('#sYes'); await page.waitForTimeout(400);
    let d = await dump(page);
    ok('EASY : code chiffré au repos dès l\'enregistrement (coffre EASY séparé)', !d.includes(FAKE.openrouter) && await page.evaluate(() => KS_DB() === 'oria-keystore-easy' && Vault.mode() === 'device'));
    ok('EASY : données PRO intactes (clés héritées, conversations)', await page.evaluate(FAKE => JSON.parse(localStorage.getItem('vs_keys')).includes(FAKE.agnes) && localStorage.getItem('vs_chats').includes('Ancienne'), FAKE));
    ok('EASY : accueil à 5 grandes entrées + outils secondaires', (await page.$$('.ebig .eb')).length === 5 && (await page.$$('.esec button')).length === 4);
    ok('EASY : prénom utilisé sur l\'accueil', /Marie/.test(await page.textContent('#homeHello')));
    ok('EASY : 1 fournisseur opérationnel affiché', /1 opérationnel/.test(await page.textContent('#homeStatus')), await page.textContent('#homeStatus'));
    // Question en mode gratuit, choix automatique
    await page.click('[data-emod=chat]'); await page.fill('#chatIn', 'Bonjour'); await page.click('#chatSend');
    await page.waitForFunction(() => /Réponse simulée/.test(document.querySelector('#chatLog').textContent), null, { timeout: 8000 });
    ok('EASY : question traitée par un modèle gratuit choisi automatiquement', /:free/.test(R.chat.at(-1).model));
    // Pas de paramètres avancés par défaut
    await page.click('[data-v=image]');
    ok('EASY : pas de paramètres avancés visibles (nombre, résolution, moteur, mode expert)', !(await page.isVisible('#imgN')) && !(await page.isVisible('#imgEngine')) && !(await page.isVisible('#expertTgl')));
    await page.click('[data-v=video]'); await page.waitForTimeout(200);
    ok('EASY : vidéo sans service vidéo → guide d\'activation simple', /active d'abord un service vidéo/.test(await page.textContent('#vidEasyInfo')) && !(await page.isVisible('#vidModels')));
    // Mes réglages
    await page.click('#hdrSettings'); await page.waitForTimeout(200);
    ok('EASY : « Mes réglages » avec services, assistant, aide d\'un proche et configuration avancée', /Mes réglages/.test(await page.textContent('#v-settings h2')) && await page.isVisible('#eAdd') && await page.isVisible('#eHelp') && await page.isVisible('#eAdv') && /vérifié/.test(await page.textContent('#easyServices')));
    await page.click('#eHelp'); t = await answer(page, false);
    ok('EASY : « Configurer avec l\'aide d\'un proche » rappelle de ne jamais partager son code', /propre code/.test(t) && /Ne demande pas/.test(t));
    await page.evaluate(() => toast('Erreur 401 : clé invalide', 1));
    ok('EASY : messages d\'erreur simplifiés', /code d'accès est refusé/.test(await page.textContent('#toast')));
    ok('EASY : aucune requête externe non simulée, aucune erreur', !R.external.length && !errors.length, R.external.concat(errors).join(' | '));
    await page.screenshot({ path: path.join(OUT, 'oria-easy-reglages.png') });
    await context.close();
  }

  // ================= 4. Protection des dépenses (mode gratuit strict) =================
  {
    const { context, page } = await newCtx(browser);
    await page.goto(BASE + 'manifest.webmanifest'); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('vs_wizardDone', 'true'); });
    await page.goto(BASE); await page.waitForTimeout(700);
    const r = await page.evaluate(async () => {
      PCFG.mistral = { key: 'k-mistral-test-000000000000' }; PCFG.groq = { key: 'gsk_test000000000000000000', plan: 'free' }; PCFG.cerebras = { key: 'csk-test0000000000000000' };
      await saveProvCfg(); renderAllAfterKeys();
      const c1 = candidates('chat').map(c => c.pid + ':' + c.st);
      setRoute({ acceptAccount: true }); const c2 = candidates('chat').map(c => c.pid + ':' + c.st);
      setRoute({ acceptAccount: false });
      let err = ''; try { await smartChat([{ role: 'user', content: 'x' }]); } catch (e) { err = e.message; }
      return { c1, c2, err, unk: PROVIDERS.flatMap(p => (p.models.chat || []).filter(m => effFree(p.id, m) === 'unknown').map(m => p.id)), cere: effFree('cerebras', PROV.cerebras.models.chat[0]) };
    });
    ok('Dépenses : mode gratuit par défaut, payant (Mistral), crédit d\'essai (Cerebras) et compte non vérifié (Groq) exclus', !r.c1.length && /Gratuit uniquement/.test(r.err), r.c1.join());
    ok('Dépenses : « gratuit selon ton compte » utilisable seulement après acceptation explicite', r.c2.some(x => x.startsWith('groq:account')) && !r.c2.some(x => /mistral|cerebras/.test(x)));
    ok('Dépenses : Cerebras classé « crédit d\'essai, puis payant »', r.cere === 'credit');
    await page.evaluate(() => { setRoute({ mode: 'auto' }); });
    await page.evaluate(() => { smartChat([{ role: 'user', content: 'x' }]).catch(() => {}); });
    const t = await answer(page, false);
    ok('Dépenses : en mode Automatique, confirmation avec coût estimé avant tout modèle payant', /payant|Crédit d'essai|facturé/i.test(t) && /\$/.test(t), t.slice(0, 160));
    await context.close();
  }

  // ================= 5. Documents : lecture locale réelle =================
  {
    const { context, page, R, errors } = await newCtx(browser);
    await page.goto(BASE + 'manifest.webmanifest'); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('vs_wizardDone', 'true'); });
    await page.goto(BASE); await page.waitForTimeout(700);
    await page.evaluate(() => openModule('docs'));
    const load = async f => { const n0 = R.reqs.length; await page.setInputFiles('#docIn', path.join(FIX, f)); await page.waitForFunction(() => !/Lecture locale/.test(document.querySelector('#docInfo').textContent), null, { timeout: 15000 }); return { txt: await page.inputValue('#docArea'), info: await page.textContent('#docInfo'), sent: R.reqs.length - n0 }; };
    let x = await load('oria-test.pdf');
    ok('Documents : PDF lu localement (2 pages, texte exact)', /budget annuel est de 4200 euros/.test(x.txt) && /Page deux du rapport/.test(x.txt) && /2 pages/.test(x.info), x.info);
    ok('Documents : extraction PDF sans aucun envoi réseau', x.sent === 0);
    x = await load('oria-test.docx');
    ok('Documents : DOCX lu localement (paragraphes, gras, tableau)', /Réunion du lundi : décision validée/.test(x.txt) && /Case A/.test(x.txt) && x.sent === 0, x.txt);
    x = await load('oria-test.odt');
    ok('Documents : ODT lu localement', /Titre ODT ORIA/.test(x.txt) && /Texte du document ODT/.test(x.txt));
    x = await load('oria-test.csv'); ok('Documents : CSV lu', /Alice;Lyon/.test(x.txt));
    x = await load('oria-test.md'); ok('Documents : Markdown lu', /\*\*important\*\*/.test(x.txt));
    x = await load('ancien.doc'); ok('Documents : format non pris en charge annoncé clairement (pas de lecture simulée)', /non pris en charge/.test(x.info) && !x.txt);
    await page.evaluate(() => { const f = new File([new Uint8Array(6 * 1048576)], 'gros.txt', { type: 'text/plain' }); const dt = new DataTransfer(); dt.items.add(f); const i = document.querySelector('#docIn'); i.files = dt.files; i.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(400);
    ok('Documents : taille maximale vérifiée et annoncée', /trop lourd/.test(await page.textContent('#docInfo')) && /5,0 Mo/.test(await page.textContent('#docInfo')));
    x = await load('oria-scan.pdf');
    ok('Documents : PDF scanné détecté (pas de texte), lecture par IA proposée', /scanné/.test(x.info) && await page.isVisible('#docOcr'));
    await page.click('#docOcr'); await page.waitForTimeout(300);
    ok('Documents : sans modèle vision disponible, message clair et rien n\'est envoyé', /vision/.test(await page.textContent('#toast')) && R.chat.length === 0);
    await page.evaluate(async k => { PCFG.openrouter = { key: k }; await saveProvCfg(); renderAllAfterKeys(); }, FAKE.openrouter);
    await page.click('#docOcr');
    const t = await answer(page, true);
    ok('Documents : envoi de l\'image au fournisseur annoncé avant la reconnaissance', /image/.test(t) && /OpenRouter/.test(t) && /confidentiel/.test(t));
    await page.waitForFunction(() => /TEXTE RECONNU/.test(document.querySelector('#docArea').value), null, { timeout: 10000 });
    ok('Documents : reconnaissance (OCR par IA vision) après accord uniquement', R.chat.length === 1 && JSON.stringify(R.chat[0].messages).includes('image_url'));
    await page.click('#docExtract');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#docOut [data-a=txt]')]);
    ok('Documents : texte extrait enregistrable (.txt)', /\.txt$/.test(dl.suggestedFilename()));
    await page.click('#docAct [data-k=reform]'); await page.click('#docGo');
    const t2 = await answer(page, true);
    await page.waitForSelector('#docOut [data-a=save]', { timeout: 8000 });
    ok('Documents : action « Reformuler » disponible, envoi distant annoncé', /service distant/.test(t2) && /Reformuler/.test(await page.textContent('#docOut')));
    ok('Documents : pdf.js chargé depuis l\'application (aucune ressource externe)', !R.reqs.some(r => /pdf/.test(r.host + r.path)) && !R.external.length && !errors.length, R.external.concat(errors).join(' | '));
    await context.close();
  }

  // ================= 6. Service workers et caches séparés =================
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
    const p = await context.newPage();
    await p.goto(BASE + 'manifest.webmanifest');
    await p.evaluate(async () => { await caches.open('djo-ai-v3.0.0'); await caches.open('autre-application-cache'); });
    await p.goto(BASE); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800);
    const p2 = await context.newPage(); await p2.goto(BASE + 'easy/'); await p2.evaluate(() => navigator.serviceWorker.ready); await p2.waitForTimeout(800);
    const info = await p2.evaluate(async () => ({ keys: await caches.keys(), scopes: (await navigator.serviceWorker.getRegistrations()).map(r => r.scope), ctl: navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL }));
    ok('PWA : deux service workers à portées distinctes', info.scopes.includes(BASE) && info.scopes.includes(BASE + 'easy/'), info.scopes.join());
    ok('PWA : caches séparés ORIA PRO et ORIA EASY', info.keys.includes('oria-pro-3.4.0@' + BASE) && info.keys.includes('oria-easy-4.3.0@' + BASE + 'easy/'), info.keys.join());
    ok('PWA : ancien cache Djo AI supprimé, cache d\'une autre application conservé', !info.keys.includes('djo-ai-v3.0.0') && info.keys.includes('autre-application-cache'));
    await p2.reload(); await p2.waitForTimeout(600);
    ok('PWA : page EASY contrôlée par son propre service worker', /\/easy\/sw\.js$/.test(await p2.evaluate(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL)));
    await context.setOffline(true);
    await p2.reload(); await p2.waitForTimeout(800);
    ok('PWA : ORIA EASY s\'ouvre hors connexion (moteur commun en cache)', (await p2.title()) === 'ORIA EASY' && await p2.isVisible('.ebig'));
    await p.reload(); await p.waitForTimeout(800);
    ok('PWA : ORIA PRO s\'ouvre hors connexion', (await p.title()) === 'ORIA PRO' && await p.isVisible('#homeFav'));
    await context.close();
  }

  // ================= 7. Responsive (Chromium uniquement) =================
  {
    const sizes = [['telephone', 360, 780], ['fold-ferme', 344, 882], ['fold-ouvert', 884, 1104], ['tablette', 800, 1280], ['chromebook', 1366, 768], ['ordinateur', 1920, 1080], ['iphone-se', 375, 667], ['ipad-paysage', 1180, 820]];
    const { context, page } = await newCtx(browser);
    await page.goto(BASE + 'manifest.webmanifest'); await page.evaluate(() => { localStorage.setItem('vs_wizardDone', 'true'); localStorage.setItem('oe_wizardDone', 'true'); });
    const bad = [];
    for (const [n, w, h] of sizes) for (const u of ['', 'easy/']) {
      await page.setViewportSize({ width: w, height: h }); await page.goto(BASE + u); await page.waitForTimeout(400);
      const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, nav: !!document.querySelector('nav').getBoundingClientRect().height, hdr: document.querySelector('header .brand img').getBoundingClientRect().width }));
      if (r.over > 1 || !r.nav || r.hdr < 40) bad.push(n + (u ? ' EASY' : ' PRO') + ' ' + JSON.stringify(r));
      if (['fold-ferme', 'tablette', 'ordinateur'].includes(n)) await page.screenshot({ path: path.join(OUT, `oria-${u ? 'easy' : 'pro'}-${n}.png`) });
    }
    ok('Responsive : 8 formats × 2 éditions sans débordement horizontal, logo ≥ 40 px, navigation visible', !bad.length, bad.join(' | '));
    await context.close();
  }

  // ================= 8. Aucun secret dans les fichiers distribués =================
  {
    const files = execSync('git ls-files -co --exclude-standard', { cwd: REPO }).toString().split('\n').filter(f => f && !f.startsWith('tests/') && /\.(js|mjs|html|css|json|webmanifest|md|toml|txt|sh|py)$/.test(f) && !f.startsWith('vendor/'));
    const pat = /(sk-or-v1-[A-Za-z0-9]{20,}|gsk_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|nvapi-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{24,}|oria_gw_[A-Za-z0-9_-]{30,}|Bearer\s+[A-Za-z0-9._-]{24,})/;
    const hits = files.filter(f => fs.existsSync(path.join(REPO, f)) && pat.test(fs.readFileSync(path.join(REPO, f), 'utf8')));
    ok(`Secrets : aucune clé ni jeton dans les ${files.length} fichiers distribués`, !hits.length, hits.join());
    const src = ['app.js', 'providers.js', 'ui3.js', 'docs.js', 'easy.js'].map(f => fs.readFileSync(path.join(REPO, f), 'utf8')).join('\n');
    ok('Journaux : les messages techniques passent par redact() et le journal n\'enregistre pas les clés', /function redact/.test(src) && !/log\([^)]*\.key\b/.test(src));
    ok('Exports : la liste des réglages exportés exclut clés et jetons', /CFG_KEYS=\[[^\]]*\]/.test(src) && !/CFG_KEYS=\[[^\]]*'(key|gwtok|keys)'/.test(src));
  }

  await browser.close();
  const n = results.filter(r => r.pass).length;
  console.log(`\n${n}/${results.length} tests ORIA réussis`);
  fs.writeFileSync(path.join(OUT, 'resultats-oria.json'), JSON.stringify(results, null, 2));
  process.exit(n === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
