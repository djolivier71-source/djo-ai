// Djo AI 3.0 — partie B : fournisseurs IA SIMULÉS (aucune requête réelle, aucun coût).
// Appelé par tests/e2e-v3.js. Les clés ci-dessous sont factices (contiennent « TEST »).
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const K = {
  groq: 'gsk_TESTgroq0000000000000000001', gemini: 'AIzaTESTgemini00000000000000000002', openrouter: 'sk-or-v1-TESTopenrouter000000003',
  mistral: 'TESTmistral000000000000004', fal: 'TESTfal-0000-0000:000000005', minimax: 'TESTminimax00000000000006',
  nvidia: 'nvapi-TESTnvidia000000000007', gwtok: 'TESTgatewaytoken0000008', groq2: 'gsk_TESTgroqNEW000000000000009', agnes: 'sk-agnes-TEST000000000010'
};
// Clés autorisées par hôte : toute autre clé vue dans une requête = fuite.
const ALLOWED = {
  'api.groq.com': [K.groq, K.groq2], 'generativelanguage.googleapis.com': [K.gemini], 'openrouter.ai': [K.openrouter],
  'api.mistral.ai': [K.mistral], 'queue.fal.run': [K.fal], 'api.minimax.io': [K.minimax], 'gw.mock.test': [K.nvidia, K.gwtok],
  'apihub.agnes-ai.com': [K.agnes], 'cdn.mock.test': [], 'integrate.api.nvidia.com': []
};
const ALLK = Object.values(K);
const cors = { 'access-control-allow-origin': '*' };
const json = (route, status, obj, extra = {}) => route.fulfill({ status, contentType: 'application/json', headers: { ...cors, ...extra }, body: JSON.stringify(obj) });
const sse = (route, txt, usage) => route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: txt.split(' ').map((w, i) => 'data: ' + JSON.stringify({ choices: [{ delta: { content: (i ? ' ' : '') + w } }] }) + '\n\n').join('') + (usage ? 'data: ' + JSON.stringify({ choices: [], usage }) + '\n\n' : '') + 'data: [DONE]\n\n' });

module.exports = async function ({ chromium, BASE, ok, PNG, OUT }) {
  const R = { reqs: [], status: {}, mmPoll: 'run', mmPosts: 0, falPosts: 0, external: [] };
  const browser = await chromium.launch();
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true });
  await context.route('**/*', async (route) => {
    const req = route.request(); const u = new URL(req.url()); const h = u.hostname;
    if (h === 'localhost') return route.continue();
    const hd = req.headers();
    let body = ''; try { body = req.postData() || ''; } catch (e) { body = '[binaire]'; }
    const rec = { host: h, path: u.pathname, method: req.method(), auth: hd['authorization'] || '', gw: hd['x-oria-gateway'] || hd['x-djo-gateway'] || '', body, url: req.url() };
    R.reqs.push(rec);
    const forced = R.status[h];
    const isChat = /chat\/completions$/.test(u.pathname);
    if (forced && isChat) {
      if (forced === 'abort') return route.abort('connectionreset');
      return json(route, forced, { error: { message: 'erreur simulée ' + forced } });
    }
    if (isChat) {
      const b = JSON.parse(body || '{}');
      const who = { 'api.groq.com': 'Groq', 'generativelanguage.googleapis.com': 'Gemini', 'openrouter.ai': 'OpenRouter', 'api.mistral.ai': 'Mistral', 'gw.mock.test': 'NVIDIA', 'api.minimax.io': 'MiniMax', 'apihub.agnes-ai.com': 'Agnès' }[h] || h;
      const txt = 'Réponse simulée de ' + who + ' (' + b.model + ')';
      return b.stream ? sse(route, txt, { prompt_tokens: 100, completion_tokens: 50 }) : json(route, 200, { choices: [{ message: { content: txt } }], usage: { prompt_tokens: 100, completion_tokens: 50 } });
    }
    if (h === 'api.groq.com' && u.pathname === '/openai/v1/models') return json(route, 200, { data: [{ id: 'openai/gpt-oss-20b' }, { id: 'openai/gpt-oss-120b' }] }, { 'x-ratelimit-remaining-requests': '99', 'x-ratelimit-limit-requests': '100', 'access-control-expose-headers': 'x-ratelimit-remaining-requests, x-ratelimit-limit-requests' });
    if (h === 'api.groq.com' && u.pathname === '/openai/v1/audio/transcriptions') return json(route, 200, { text: 'Bonjour, ceci est une transcription simulée.' });
    if (h === 'api.groq.com' && u.pathname === '/hang') { await new Promise(r => setTimeout(r, 2500)); return json(route, 200, {}); }
    if (h === 'generativelanguage.googleapis.com' && /\/models$/.test(u.pathname)) return json(route, 200, { data: [{ id: 'models/gemini-3.6-flash' }] });
    if (h === 'openrouter.ai' && u.pathname === '/api/v1/key') return json(route, 200, { data: { usage: 0.5, usage_daily: 0.01, limit_remaining: null, is_free_tier: true } });
    if (h === 'openrouter.ai' && u.pathname === '/api/v1/models') return json(route, 200, { data: [{ id: 'google/gemma-4-31b-it:free', pricing: { prompt: '0', completion: '0' } }, { id: 'openai/gpt-x', pricing: { prompt: '0.000001', completion: '0.000002' } }] });
    if (h === 'queue.fal.run') {
      if (req.method() === 'POST') { R.falPosts++; return json(route, 200, { request_id: 'falreq1', status_url: 'https://queue.fal.run/fal-ai/flux/requests/falreq1/status', response_url: 'https://queue.fal.run/fal-ai/flux/requests/falreq1' }); }
      if (/\/status$/.test(u.pathname)) return json(route, 200, { status: 'COMPLETED' });
      return json(route, 200, { images: [{ url: 'https://cdn.mock.test/fal.png' }] });
    }
    if (h === 'api.minimax.io') {
      if (u.pathname === '/v1/t2a_v2') return json(route, 200, { data: { audio: 'fffb9000'.repeat(64) }, base_resp: { status_code: 0, status_msg: 'success' } });
      if (u.pathname === '/v2/video_generation') { R.mmPosts++; R.mmBody = JSON.parse(body); return json(route, 200, { task_id: 'mmtask' + R.mmPosts, base_resp: { status_code: 0 } }); }
      if (u.pathname.startsWith('/v2/query/video_generation/')) { R.mmPolls = (R.mmPolls || 0) + 1; return json(route, 200, R.mmPoll === 'done' ? { task: { status: 'succeeded', content: { url: 'https://cdn.mock.test/mm.mp4' } } } : { task: { status: 'running' } }); }
    }
    if (h === 'cdn.mock.test') {
      if (u.pathname.endsWith('.mp4')) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: cors, body: Buffer.alloc(2048, 1) });
      return route.fulfill({ status: 200, contentType: 'image/png', headers: cors, body: PNG });
    }
    R.external.push(req.url());
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push('console: ' + m.text()); });
  const sheetOn = () => page.waitForSelector('#sheet.on', { timeout: 6000 });
  const answer = async (yes = true) => { await sheetOn(); const t = await page.$eval('#sBody', e => e.innerText); const ti = await page.textContent('#sTitle'); await page.click(yes ? '#sYes' : '#sNo'); await page.waitForTimeout(150); return ti + ' | ' + t; };
  const count = (host, re) => R.reqs.filter(r => r.host === host && (!re || re.test(r.path))).length;
  const go = v => page.evaluate(v => go(v), v);
  const lastMsg = () => page.$eval('#chatLog', e => { const m = [...e.querySelectorAll('.msg.a')].pop(); return m ? m.innerText : ''; });
  async function chatSend(text, opt = {}) {
    await go('chat'); await page.fill('#chatIn', text); await page.click('#chatSend');
    if (opt.sheet) return;
    await page.waitForFunction(() => !window.chatAbort, null, { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelector('#chatSend').textContent !== '■', null, { timeout: 15000 });
    await page.waitForTimeout(150);
    return lastMsg();
  }

  // ===== B1. Première ouverture : assistant, aucune clé =====
  await page.goto(BASE + 'manifest.webmanifest');
  await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('voanh-studio'); });
  await page.goto(BASE + 'index.html');
  await sheetOn();
  ok('B · Première ouverture : assistant de configuration affiché', /Bienvenue/.test(await page.textContent('#sTitle')));
  await page.fill('#wzName', 'Paul'); await page.click('#sYes');
  await sheetOn();
  await page.click('input[name=wz][value=groq]'); await page.click('#sYes'); await page.waitForTimeout(400);
  ok('B · Assistant : ouvre la fiche Groq dans « Mes fournisseurs IA »', await page.isVisible('#v-providers.on') && await page.isVisible('.pcard.open[data-pid=groq]'));
  ok('B · Livré sans clé : aucun fournisseur configuré', /Aucun fournisseur/.test(await page.textContent('#keydot span')));
  ok('B · Prénom enregistré par l\'assistant', (await page.evaluate(() => store.get('userName'))) === 'Paul');
  await page.screenshot({ path: path.join(OUT, 'v3-fournisseurs-vide.png') });

  // ===== B2. Création d'une configuration Groq via l'interface =====
  const gc = '.pcard[data-pid=groq] ';
  await page.fill(gc + 'input[data-f=key]', K.groq);
  await page.click(gc + '[data-eye]');
  ok('B · Afficher/masquer la clé', (await page.getAttribute(gc + 'input[data-f=key]', 'type')) === 'text');
  await page.click(gc + '[data-pa=save]'); await page.waitForTimeout(200);
  ok('B · Enregistrement refusé tant que « compte gratuit ou payant ? » est sans réponse', /Réponds à la question/.test(await page.textContent('#toast')) && !(await page.evaluate(() => hasCreds('groq'))));
  await page.check(gc + 'input[name=plan-groq][value=free]');
  const tq = await page.textContent(gc + '[data-pa=save]'); // 3.4 : « Enregistrer et tester la connexion » (test sans génération, sans question)
  await page.click(gc + '[data-pa=save]');
  await page.waitForFunction(() => (store.get('provTest', {}).groq || {}).ok === true, null, { timeout: 8000 });
  await page.waitForTimeout(200);
  const gReq = R.reqs.find(r => r.host === 'api.groq.com' && r.path === '/openai/v1/models');
  ok('B · « Enregistrer et tester la connexion » : liste des modèles Groq, sans génération', /Enregistrer et tester la connexion/.test(tq) && gReq && gReq.auth === 'Bearer ' + K.groq && count('api.groq.com', /chat/) === 0);
  ok('B · Statut « Connecté (testé) » affiché', /Connecté \(testé\)/.test(await page.textContent('.pcard[data-pid=groq] .phead')));
  ok('B · Clé masquée après enregistrement (4 derniers caractères seulement)', await page.$eval(gc + 'input[data-f=key]', e => e.disabled && e.value === '' && /0001/.test(e.placeholder) && !e.placeholder.includes('gsk_TEST')));
  // Cloudflare : Account ID obligatoire et validé
  await page.click('.pcard[data-pid=cloudflare] .phead');
  await page.fill('.pcard[data-pid=cloudflare] input[data-f=account]', 'pas-un-id');
  await page.fill('.pcard[data-pid=cloudflare] input[data-f=key]', 'TESTcloudflare000000');
  await page.check('.pcard[data-pid=cloudflare] input[name=plan-cloudflare][value=free]');
  await page.click('.pcard[data-pid=cloudflare] [data-pa=save]'); await page.waitForTimeout(150);
  ok('B · Cloudflare : deux champs (Account ID + jeton), Account ID vérifié', /Account ID/.test(await page.textContent('#toast')) && !(await page.evaluate(() => hasCreds('cloudflare'))));
  // Une même clé ne peut pas servir à deux fournisseurs
  await page.click('.pcard[data-pid=mistral] .phead');
  await page.fill('.pcard[data-pid=mistral] input[data-f=key]', K.groq);
  await page.click('.pcard[data-pid=mistral] [data-pa=save]'); await page.waitForTimeout(150);
  ok('B · Une clé déjà utilisée pour un autre fournisseur est refusée', /déjà enregistrée pour Groq/.test(await page.textContent('#toast')));
  // Z.AI : type de clé
  ok('B · Z.AI : choix clé standard / Coding Plan proposé', await page.evaluate(() => PROV.zai.fields.some(f => f.k === 'keytype')));

  // Autres fournisseurs (configurés par script pour gagner du temps)
  await page.evaluate(K => {
    PCFG.gemini = { key: K.gemini, plan: 'free' }; PCFG.openrouter = { key: K.openrouter }; PCFG.mistral = { key: K.mistral };
    PCFG.fal = { key: K.fal }; PCFG.minimax = { key: K.minimax }; PCFG.nvidia = { key: K.nvidia, gw: 'https://gw.mock.test', gwtok: K.gwtok };
    return saveProvCfg().then(() => renderAllAfterKeys());
  }, K);

  // ===== B3. Chat en mode gratuit =====
  // ORIA : « gratuit selon ton compte » (Groq, Gemini) n'est PAS compté gratuit tant que l'utilisateur ne l'a pas accepté.
  let m = await chatSend('Bonjour');
  ok('ORIA · Mode gratuit strict : offres liées au compte non utilisées par défaut (OpenRouter :free choisi)', /OpenRouter/.test(m) && !/Groq/.test(m) && await page.evaluate(() => candidates('chat').every(c => c.st === 'free' || c.st === 'trial')), m.replace(/\n/g, ' ').slice(0, 120));
  ok('ORIA · Statut Groq déclaré gratuit = « Gratuit selon ton compte (non garanti) »', await page.evaluate(() => effFree('groq', PROV.groq.models.chat[0]) === 'account' && /non garanti/.test(FREE_TXT.account)));
  await page.evaluate(() => setRoute({ acceptAccount: true }));
  m = await chatSend('Bonjour');
  ok('B · Chat en mode gratuit : Groq utilisé, fournisseur et modèle affichés', /Réponse simulée de Groq/.test(m) && /Groq · GPT-OSS 20B/.test(m) && /Gratuit/.test(m), m.replace(/\n/g, ' ').slice(0, 160));
  ok('B · Mode gratuit : aucun modèle payant parmi les candidats', await page.evaluate(() => candidates('chat').every(c => isFreeNow(c.st)) && !candidates('chat').some(c => c.pid === 'mistral' || c.pid === 'nvidia')));

  // ===== B4. Erreurs et bascule =====
  R.status['api.groq.com'] = 429; let g0 = count('api.groq.com', /chat/), ge0 = count('generativelanguage.googleapis.com', /chat/);
  m = await chatSend('Encore');
  ok('B · 429 chez Groq : un seul essai Groq, bascule gratuite vers Gemini signalée', count('api.groq.com', /chat/) === g0 + 1 && count('generativelanguage.googleapis.com', /chat/) === ge0 + 1 && /Gemini/.test(m), m.replace(/\n/g, ' ').slice(0, 200));
  R.status['generativelanguage.googleapis.com'] = 401; R.status['openrouter.ai'] = 402;
  g0 = count('api.groq.com', /chat/); const or0 = count('openrouter.ai', /chat/);
  m = await chatSend('Test erreurs');
  ok('B · Tous en échec (429/401/402) : message clair, un seul essai par fournisseur', /Crédit insuffisant chez OpenRouter|refusée|indisponible/.test(m) && count('api.groq.com', /chat/) === g0 + 1 && count('openrouter.ai', /chat/) === or0 + 1, m.replace(/\n/g, ' ').slice(0, 200));
  await page.evaluate(() => setRoute({ autoFreeFallback: false }));
  R.status['api.groq.com'] = 500; delete R.status['generativelanguage.googleapis.com']; const geB = count('generativelanguage.googleapis.com', /chat/);
  await chatSend('Avec confirmation', { sheet: true });
  const tFb = await answer(false);
  await page.waitForFunction(() => document.querySelector('#chatSend').textContent !== '■', null, { timeout: 8000 });
  ok('B · Bascule automatique désactivée : l\'app propose un autre fournisseur et n\'envoie rien sans accord', /Fournisseur indisponible/.test(tFb) && /indisponible \(erreur 500\)/.test(tFb) && count('generativelanguage.googleapis.com', /chat/) === geB, tFb.slice(0, 160));
  await page.evaluate(() => setRoute({ autoFreeFallback: true }));
  R.status = {};
  const codes = await page.evaluate(() => [400, 401, 402, 403, 404, 413, 429, 500, 503].map(c => provErr(PROV.groq, c, '')));
  ok('B · Messages d\'erreur en français pour 400/401/402/403/404/413/429/500/503', codes.every(t => t.length > 25 && /Groq/.test(t)) && /refusée ou expirée/.test(codes[1]) && /Crédit insuffisant/.test(codes[2]) && /Accès refusé/.test(codes[3]) && /momentanément indisponible/.test(codes[7]), codes[6]);
  const tmo = await page.evaluate(() => fetchT('https://api.groq.com/hang', {}, 400).then(() => 'ok', e => e.message));
  ok('B · Délai dépassé : message clair, rien n\'est relancé', /Délai dépassé/.test(tmo) && count('api.groq.com', /hang/) === 1, tmo);
  const net = await page.evaluate(() => fetchT('https://injoignable.mock.test/x', {}, 4000).then(() => 'ok', e => e.message));
  ok('B · Fournisseur injoignable : message clair', /Pas de connexion internet ou service injoignable/.test(net), net);

  // ===== B5. Modèle payant : confirmation obligatoire =====
  await page.evaluate(() => setRoute({ mode: 'provider', provider: 'mistral' }));
  await chatSend('Payant ?', { sheet: true });
  const tPaid = await answer(false);
  await page.waitForFunction(() => document.querySelector('#chatSend').textContent !== '■', null, { timeout: 8000 });
  ok('B · Modèle payant (Mistral) : confirmation avec tarif, annulation = aucune requête', /Modèle payant/.test(tPaid) && /0,15 \$/.test(tPaid) && count('api.mistral.ai') === 0, tPaid.slice(0, 200));
  await chatSend('Payant oui', { sheet: true }); await answer(true);
  await page.waitForFunction(() => document.querySelector('#chatSend').textContent !== '■', null, { timeout: 8000 }); await page.waitForTimeout(150);
  m = await lastMsg();
  ok('B · Modèle payant confirmé : un seul envoi, coût estimé affiché', count('api.mistral.ai', /chat/) === 1 && /Mistral/.test(m) && /\$/.test(m), m.replace(/\n/g, ' ').slice(0, 200));
  // Passerelle personnelle NVIDIA
  await page.evaluate(() => setRoute({ mode: 'provider', provider: 'nvidia' }));
  await chatSend('Via passerelle', { sheet: true });
  const tNv = await answer(true);
  await page.waitForFunction(() => document.querySelector('#chatSend').textContent !== '■', null, { timeout: 8000 });
  const nvReq = R.reqs.find(r => r.host === 'gw.mock.test');
  ok('B · NVIDIA : tarif non confirmé signalé avant envoi', /Tarif non confirmé/.test(tNv));
  ok('B · NVIDIA via passerelle : adresse /nvidia/v1/…, jeton de passerelle et clé NVIDIA, jamais d\'appel direct', nvReq && nvReq.path === '/nvidia/v1/chat/completions' && nvReq.gw === K.gwtok && nvReq.auth === 'Bearer ' + K.nvidia && count('integrate.api.nvidia.com') === 0);
  ok('B · NVIDIA sans passerelle : signalé « Passerelle requise » et non utilisé', await page.evaluate(() => { const c = PCFG.nvidia; PCFG.nvidia = { key: c.key }; const r = !reachable('nvidia') && provStatus('nvidia').txt === 'Passerelle requise'; PCFG.nvidia = c; return r; }));
  await page.evaluate(() => setRoute({ mode: 'free' }));

  // ===== B6. Double envoi =====
  const gD = count('api.groq.com', /chat/);
  await go('chat'); await page.fill('#chatIn', 'Double'); await page.dblclick('#chatSend'); await page.waitForTimeout(800);
  ok('B · Double clic sur Envoyer : une seule requête', count('api.groq.com', /chat/) === gD + 1, 'requêtes=' + (count('api.groq.com', /chat/) - gD));

  // ===== B7. Image fal.ai =====
  await page.evaluate(() => { store.set('imgEngine', 'fal-ai/flux/schnell'); renderImgOpts(); });
  await go('image'); await page.fill('#imgPrompt', 'un phare'); await page.click('#imgGo'); await page.waitForTimeout(300);
  ok('B · Mode gratuit : moteur d\'image payant (fal) jamais utilisé en silence', R.falPosts === 0 && !(await page.isVisible('#sheet.on')));
  await page.evaluate(() => { setRoute({ mode: 'auto' }); store.set('imgEngine', 'fal-ai/flux/schnell'); renderImgOpts(); });
  await page.click('#imgGo'); const tFal = await answer(true);
  await page.click('#imgGo').catch(() => {}); await page.waitForTimeout(200);
  if (await page.isVisible('#sheet.on')) await page.click('#sNo');
  await page.waitForSelector('#imgOut .res img', { timeout: 15000 });
  const falReq = R.reqs.find(r => r.host === 'queue.fal.run' && r.method === 'POST');
  ok('B · fal.ai : coût affiché, une seule soumission, authentification « Key »', /0,003/.test(tFal) && R.falPosts === 1 && falReq.auth === 'Key ' + K.fal, tFal.replace(/\n/g, ' ').slice(0, 160));
  ok('B · fal.ai : image récupérée, fournisseur affiché', /fal\.ai/.test(await page.textContent('#imgOut')));

  // ===== B8. Vidéo MiniMax (tâche asynchrone, reprise) =====
  await go('video');
  ok('B · Vidéo : modèles MiniMax et Kling (fal) proposés quand configurés', await page.isVisible('.mcard[data-id="mm:MiniMax-H3-Lite"]') && await page.isVisible('.mcard[data-id="fal:kling-v3-pro"]'));
  await page.click('.mcard[data-id="mm:MiniMax-H3-Lite"]');
  await page.fill('#vidPrompt', 'des vagues');
  await page.evaluate(() => setRoute({ mode: 'free' }));
  await page.click('#vidGo'); await page.waitForTimeout(300);
  ok('B · Mode gratuit : vidéo MiniMax bloquée', R.mmPosts === 0 && !(await page.isVisible('#sheet.on')));
  await page.evaluate(() => { setRoute({ mode: 'auto' }); renderVideoOpts(); });
  await page.click('#vidGo'); const tMm0 = await answer(false);
  ok('B · MiniMax : coût estimé (5 s × 0,04 $ = 0,20 $), annulation sans requête', /0,20 \$/.test(tMm0) && R.mmPosts === 0, tMm0.replace(/\n/g, ' ').slice(0, 200));
  await page.click('#vidGo'); await answer(true);
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem('vs_vjobs') || '[]')).some(j => j.prov === 'minimax' && j.ids && j.ids[0] === 'mmtask1'), null, { timeout: 10000 });
  ok('B · MiniMax : requête conforme (modèle, texte, 768P, 5 s, ratio)', R.mmBody && R.mmBody.model === 'MiniMax-H3-Lite' && R.mmBody.resolution === '768P' && R.mmBody.duration === 5 && R.mmBody.content[0].type === 'text' && /^\d+:\d+$/.test(R.mmBody.ratio), JSON.stringify(R.mmBody).slice(0, 200));
  ok('B · Identifiant de tâche et fournisseur conservés', true);
  await page.reload(); await page.waitForTimeout(600);
  R.mmPoll = 'done';
  await go('video');
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem('vs_vjobs') || '[]')).some(j => j.prov === 'minimax' && j.status === 'saved'), null, { timeout: 25000 });
  ok('B · MiniMax : reprise après rechargement, vidéo récupérée, aucune nouvelle soumission', R.mmPosts === 1 && R.mmPolls >= 1);

  // ===== B9. Voix (MiniMax) et transcription (Groq) =====
  await go('voice');
  await page.selectOption('#ttsEngine', 'minimax:speech-2.8-turbo');
  await page.fill('#ttsText', 'Bonjour à toute la famille');
  await page.evaluate(() => setRoute({ mode: 'free' }));
  await page.click('#ttsGo'); await page.waitForTimeout(200);
  ok('B · Voix MiniMax payante bloquée en mode gratuit', count('api.minimax.io', /t2a/) === 0 && /Gratuit uniquement/.test(await page.textContent('#toast')));
  await page.evaluate(() => setRoute({ mode: 'auto' }));
  await page.click('#ttsGo'); const tTts = await answer(true);
  await page.waitForSelector('#ttsOut audio', { timeout: 8000 });
  ok('B · Voix MiniMax : coût confirmé, audio créé et gardé (voix française)', /≈ 0,00/.test(tTts) && count('api.minimax.io', /t2a/) === 1 && JSON.parse(R.reqs.find(r => /t2a/.test(r.path)).body).voice_setting.voice_id.startsWith('French'), tTts.slice(0, 160));
  await page.setInputFiles('#sttIn', { name: 'test.wav', mimeType: 'audio/wav', buffer: Buffer.alloc(1024, 0) });
  await page.click('#sttGo');
  await page.waitForSelector('#sttOut .docview', { timeout: 8000 });
  ok('B · Transcription Groq Whisper (gratuit déclaré)', /transcription simulée/.test(await page.textContent('#sttOut')));

  // ===== B10. Documents =====
  await page.click('#sttOut [data-a=doc]');
  await page.click('#docAct [data-k=sum]');
  await page.evaluate(() => setRoute({ mode: 'free' }));
  await page.click('#docGo');
  const tDoc = await answer(true);
  ok('ORIA · Documents : envoi à un service distant annoncé et confirmé avant l\'action IA', /service distant/.test(tDoc) && /Groq/.test(tDoc), tDoc.slice(0, 120));
  await page.waitForSelector('#docOut [data-a=save]', { timeout: 10000 });
  ok('B · Documents : résumé par le sélecteur (gratuit), fournisseur affiché', /Réponse simulée de Groq/.test(await page.textContent('#docOut')) && /Groq/.test(await page.textContent('#docOut .via')));
  await page.click('#docOut [data-a=save]'); await page.waitForTimeout(300);
  const [dlDoc] = await Promise.all([page.waitForEvent('download'), page.click('#docOut [data-a=md]')]);
  ok('B · Documents : export .md et enregistrement dans la galerie', /\.md$/.test(dlDoc.suggestedFilename()), dlDoc.suggestedFilename());

  // ===== B11. Galerie v3 =====
  await go('gallery'); await page.waitForTimeout(400);
  const types = await page.evaluate(() => new Promise(r => { const q = indexedDB.open('voanh-studio', 1); q.onsuccess = () => { const g = q.result.transaction('items').objectStore('items').getAll(); g.onsuccess = () => r(g.result.map(i => i.type + ':' + (i.prov || ''))); }; }));
  ok('B · Galerie : image fal, vidéo MiniMax, voix et document enregistrés avec leur fournisseur', ['image:fal', 'video:minimax', 'audio:minimax', 'doc:groq'].every(t => types.includes(t)), types.join(','));
  await page.click('#galFilter [data-k=audio]'); await page.waitForTimeout(200);
  ok('B · Galerie : filtre Voix', (await page.$$('#gal .gi')).length === 1);
  await page.click('#galFilter [data-k=all]'); await page.fill('#galSearch', 'phare'); await page.waitForTimeout(300);
  { const gi = await page.$$eval('#gal .gi', e => e.map(x => x.textContent.slice(0, 60))); ok('B · Galerie : recherche', gi.length === 1, JSON.stringify(gi)); }
  await page.fill('#galSearch', ''); await page.waitForTimeout(200);
  await page.click('#gal .gi .favb'); await page.click('#galFilter [data-k=fav]'); await page.waitForTimeout(200);
  ok('B · Galerie : favoris', (await page.$$('#gal .gi')).length === 1);
  await page.click('#galFilter [data-k=all]');
  await page.screenshot({ path: path.join(OUT, 'v3-galerie.png') });

  // ===== B12. Tableau de bord =====
  await page.evaluate(() => testProvider('openrouter'));
  await go('providers'); await page.click('#provTabs [data-k=dash]'); await page.waitForTimeout(200);
  const dash = await page.textContent('#provDash');
  ok('B · Tableau de bord : « Information non disponible » quand le fournisseur ne donne pas de quota', /Information non disponible/.test(dash));
  ok('B · Tableau de bord : usage réel OpenRouter et en-têtes Groq affichés', /Usage du jour/.test(dash) && /99 \/ 100/.test(dash));
  ok('B · Tableau de bord : dernière erreur, consommation estimée, historique des générations', /erreur simulée|Crédit insuffisant|refusée/.test(dash) && /estimé ce mois/.test(dash) && /vidéo/.test(dash));
  await page.screenshot({ path: path.join(OUT, 'v3-tableau-de-bord.png'), fullPage: false });
  await page.click('#provTabs [data-k=order]');
  await page.click('#provOrder [data-o=down][data-i="0"]');
  ok('B · Ordre de priorité modifiable', (await page.evaluate(() => routeCfg().order[1])) === 'agnes');
  await page.click('#provTabs [data-k=list]');

  // ===== B13. Modifier puis supprimer =====
  const openCard = async pid => { if (!(await page.isVisible(`.pcard.open[data-pid=${pid}]`))) await page.click(`.pcard[data-pid=${pid}] .phead`); };
  await openCard('groq');
  await page.click('.pcard[data-pid=groq] [data-pa=edit]');
  await page.fill('.pcard[data-pid=groq] input[data-f=key]', K.groq2);
  await page.click('.pcard[data-pid=groq] [data-pa=save]'); await page.waitForTimeout(500);
  ok('B · Modification d\'une clé', (await page.evaluate(() => PCFG.groq.key)) === K.groq2 && (await page.evaluate(() => PCFG.groq.plan)) === 'free');
  await openCard('mistral');
  await page.click('.pcard[data-pid=mistral] [data-pa=del]'); await answer(false);
  ok('B · Suppression annulée : clé conservée', await page.evaluate(() => hasCreds('mistral')));
  await page.click('.pcard[data-pid=mistral] [data-pa=del]'); await answer(true);
  ok('B · Suppression confirmée : clé effacée de l\'appareil', !(await page.evaluate(() => hasCreds('mistral'))) && !(await page.evaluate(() => JSON.stringify(localStorage)).then(s => s.includes(K.mistral))));

  // ===== B14. Export des réglages sans clé =====
  await go('settings');
  const [dlc] = await Promise.all([page.waitForEvent('download'), page.click('#exportCfg')]);
  const cfgTxt = fs.readFileSync(await dlc.path(), 'utf8');
  ok('B · Export des réglages : aucune clé, aucun jeton', !ALLK.some(k => cfgTxt.includes(k)) && /"route"/.test(cfgTxt));

  // ===== B15. Thèmes, animations, langue =====
  for (const t of ['light', 'dark', 'flashy']) {
    await page.click(`#themeSeg [data-k=${t}]`);
    await go('home'); await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, `v3-accueil-${t}.png`) });
    await go('settings');
  }
  ok('B · Thèmes Flashy / Clair / Sombre', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'flashy');
  const contrast = await page.evaluate(() => { const L = c => { const [r, g, b] = c.match(/\d+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; }; document.documentElement.dataset.theme = 'light'; const cs = getComputedStyle(document.body); const t = L(cs.color), bg = L('rgb(246,244,255)'); document.documentElement.dataset.theme = 'flashy'; return (Math.max(t, bg) + .05) / (Math.min(t, bg) + .05); });
  ok('B · Thème clair : contraste du texte ≥ 4,5:1 (WCAG AA)', contrast >= 4.5, contrast.toFixed(1) + ':1');
  await page.click('label.sw:has(#animTgl)');
  ok('B · Animations désactivables', await page.evaluate(() => document.documentElement.classList.contains('noanim')));
  await page.click('label.sw:has(#animTgl)');
  await page.selectOption('#langSel', 'en'); await go('home'); await page.waitForTimeout(200);
  ok('B · Option anglais (interface principale)', /Home/.test(await page.textContent('nav')) && /My favourite modules/.test(await page.textContent('#v-home')));
  await go('settings'); await page.selectOption('#langSel', 'fr');
  // Accueil personnalisable
  await go('home'); await page.click('#homeEdit'); await page.click('#homeAll .tile[data-mod=voice]'); await page.click('#homeEdit');
  ok('B · Accueil : modules favoris personnalisables', (await page.evaluate(() => store.get('homeFavs'))).includes('voice') && await page.isVisible('#homeFav .tile[data-mod=voice]'));

  // ===== B16. Retour à la version 2.0 avec les données de la 3.0 =====
  await page.evaluate(k => { KEYS.push(k); saveKeys(); }, K.agnes);
  const repo = path.join(__dirname, '..');
  const v2dir = path.join(repo, 'tests', '.v2'); fs.mkdirSync(v2dir, { recursive: true });
  for (const f of ['index.html', 'app.js', 'styles.css']) fs.writeFileSync(path.join(v2dir, f), execSync(`git -C "${repo}" show c6dc4f7:${f}`));
  const pv2 = await context.newPage(); const v2err = []; pv2.on('pageerror', e => v2err.push(e.message));
  await pv2.goto(BASE + 'tests/.v2/index.html'); await pv2.waitForTimeout(700);
  await pv2.click('nav [data-v=gallery]'); await pv2.waitForTimeout(500);
  const v2gal = (await pv2.$$('#gal .gi')).length;
  const v3gal = types.length;
  // ORIA : les clés sont chiffrées par défaut → l'ancienne 2.0 ne les lit plus (à ressaisir, procédure documentée) ; le reste est relu.
  ok('ORIA · Retour à la 2.0 : clés protégées non lisibles par l\'ancienne version (aucune clé en clair)', !/1 clé/.test(await pv2.textContent('#keydot span')) && !(await pv2.evaluate(() => JSON.stringify(localStorage))).includes('sk-'));
  ok('B · Retour à la 2.0 : conversations et galerie relues sans erreur', v2gal >= v3gal - 0 && !v2err.length && (await pv2.$$('#chatSel option')).length >= 1, `galerie v2=${v2gal} v3=${v3gal} erreurs=${v2err.join(';').slice(0, 120)}`);
  await pv2.close(); fs.rmSync(v2dir, { recursive: true, force: true });
  await page.evaluate(() => { KEYS.length = 0; saveKeys(); });

  // ===== B17. Verrou des clés (chiffrement local) =====
  await go('settings'); await page.click('#vOn');
  await sheetOn(); await page.fill('#vp1', 'motdepasse-test'); await page.fill('#vp2', 'motdepasse-test'); await page.click('#sYes'); await page.waitForTimeout(1500);
  const lsLocked = await page.evaluate(() => JSON.stringify(localStorage));
  ok('B · Verrou activé : plus aucune clé en clair dans le stockage', !ALLK.some(k => lsLocked.includes(k)) && /vs_vault/.test(lsLocked));
  await page.reload(); await sheetOn();
  await page.fill('#vpu', 'mauvais-code'); await page.click('#sYes'); await page.waitForTimeout(1500);
  ok('B · Mauvais code : refusé, clés toujours verrouillées', await page.evaluate(() => Vault.locked()));
  await sheetOn(); await page.fill('#vpu', 'motdepasse-test'); await page.click('#sYes'); await page.waitForTimeout(1500);
  ok('B · Bon code : clés déverrouillées en mémoire', await page.evaluate(() => !Vault.locked() && PCFG.groq.key) === K.groq2);
  await go('settings'); await page.click('#vOff'); await answer(true); await page.waitForTimeout(300);
  ok('ORIA · Code retiré : clés toujours chiffrées par l\'appareil et utilisables après rechargement', await page.reload().then(() => page.waitForTimeout(500)).then(() => page.evaluate(() => hasCreds('groq') && Vault.mode() === 'device')));

  // ===== B18. Isolation des clés : chaque clé ne part que vers son fournisseur =====
  const leaks = [];
  for (const r of R.reqs) {
    const allowed = ALLOWED[r.host] || [];
    const blob = r.auth + ' ' + r.gw + ' ' + r.url + ' ' + r.body;
    for (const k of ALLK) if (blob.includes(k) && !allowed.includes(k)) leaks.push(r.host + ' ← ' + k.slice(0, 12));
  }
  ok('B · Isolation : aucune clé envoyée à un autre fournisseur (' + R.reqs.length + ' requêtes contrôlées)', !leaks.length, leaks.join(', '));
  ok('B · Aucune requête hors simulation', !R.external.filter(u => !u.includes('injoignable.mock.test')).length, R.external.join(', '));
  const logTxt = await page.evaluate(() => (typeof LOG !== 'undefined' ? JSON.stringify(LOG) : '') + document.querySelector('#log').textContent);
  ok('B · Journal technique sans clé', !ALLK.some(k => logTxt.includes(k)));

  // ===== B19. Réinitialisation avec confirmation =====
  await go('settings'); await page.click('#resetAll'); await sheetOn(); await page.fill('#rsTxt', 'non'); await page.click('#sYes'); await page.waitForTimeout(200);
  ok('B · Réinitialisation : refusée sans le mot EFFACER', await page.evaluate(() => hasCreds('groq')));
  const nItems = types.length;
  await page.click('#resetAll'); await sheetOn(); await page.fill('#rsTxt', 'EFFACER'); await page.click('#sYes'); await page.waitForTimeout(1500);
  const after = await page.evaluate(() => new Promise(r => { const q = indexedDB.open('voanh-studio', 1); q.onsuccess = () => { const g = q.result.transaction('items').objectStore('items').count(); g.onsuccess = () => r({ ls: Object.keys(localStorage).filter(k => k.startsWith('vs_') && k !== 'vs_wizardDone'), n: g.result }); }; }));
  const st2 = await page.evaluate(() => ({ any: PROVIDERS.some(p => hasCreds(p.id)), mode: routeCfg().mode, name: store.get('userName'), ls: JSON.stringify(localStorage) }));
  ok('B · Réinitialisation : clés et réglages effacés, galerie conservée (non cochée)', after.n >= nItems && !st2.any && st2.mode === 'free' && st2.name === '' && !ALLK.some(k => st2.ls.includes(k)) && !after.ls.some(k => /prov|keys|vault/.test(k)), JSON.stringify(after) + ' ' + st2.name);

  ok('B · Aucune erreur JavaScript (partie fournisseurs)', !errors.length, errors.join(' | ').slice(0, 400));

  // ===== B20. Grand écran : captures =====
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.evaluate(() => { localStorage.setItem('vs_wizardDone', 'true'); });
  await page.reload(); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'v3-accueil-ordinateur.png') });
  await browser.close();

  // ===== B21. Recherche de secrets dans les fichiers publiés =====
  const files = execSync(`git -C "${repo}" ls-files -co --exclude-standard`).toString().split('\n').filter(f => f && !f.startsWith('tests/') && fs.existsSync(path.join(repo, f)) && !/\.(png|jpg|zip|ico)$/.test(f));
  const PAT = /(gsk_[A-Za-z0-9]{20,}|sk-or-v1-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_\-]{30,}|nvapi-[A-Za-z0-9_\-]{20,}|hf_[A-Za-z0-9]{25,}|sk-[A-Za-z0-9]{24,}|csk-[A-Za-z0-9]{20,})/;
  const hits = files.filter(f => PAT.test(fs.readFileSync(path.join(repo, f), 'utf8')));
  ok('B · Aucun secret dans les ' + files.length + ' fichiers publiés (hors tests, clés factices)', !hits.length, hits.join(', '));
};
