// Lancement : depuis la racine du dépôt
//   python3 -m http.server 8765 --bind 127.0.0.1   (dans un autre terminal)
//   node tests/e2e-v3.js
// Prérequis : Playwright + Chromium. L'API Agnès est entièrement simulée : aucune requête réelle, aucun coût.
// Tests Djo AI 3.0 Color Edition — partie A : non-régression des fonctions 2.0 (API Agnès SIMULÉE),
// partie B : nouveaux fournisseurs simulés (Groq, Gemini, OpenRouter, Mistral, fal.ai, MiniMax, passerelle).
// Aucune requête ne sort vers Internet, aucune génération réelle, aucun coût.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765/';
process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'djo-ai-captures');
fs.mkdirSync(OUT, { recursive: true });
const PNG = fs.readFileSync(path.join(process.env.REPO, 'icon-192.png'));
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };

function mockState() { return { posts: { chat: 0, img: 0, vid: 0 }, polls: 0, vidBodies: [], imgBodies: [], vidMode: 'ok', imgMode: 'ok', pollMode: 'fast', external: [] }; }

async function setup(context, S) {
  await context.route('**/*', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'apihub.agnes-ai.com') {
      if (u.pathname === '/v1/chat/completions') {
        S.posts.chat++;
        const body = JSON.parse(req.postData() || '{}');
        S.chatModel = body.model;
        const sys = (body.messages && body.messages[0] && body.messages[0].content) || '';
        let txt = 'Bonjour ! Réponse **simulée**.';
        if (/compositeur/.test(sys)) txt = JSON.stringify({ title: 'Test Song', bpm: 100, root: 52, scale: 'minor', chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], melodyA: [{ s: 0, n: 72, d: 2 }, { s: 4, n: 74, d: 2 }, { s: 8, n: 76, d: 4 }, { s: 16, n: 72, d: 2 }, { s: 24, n: 69, d: 4 }], melodyB: [], bass: 'x.....x...x.....', kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', lead: 'triangle', pad: 'sine', drums: true, swing: 0 });
        if (body.stream) {
          const sse = txt.split(' ').map((w, i) => 'data: ' + JSON.stringify({ choices: [{ delta: { content: (i ? ' ' : '') + w } }] }) + '\n\n').join('') + 'data: [DONE]\n\n';
          return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: sse });
        }
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: txt } }] }) });
      }
      if (u.pathname === '/v1/images/generations') {
        S.posts.img++; S.imgBodies.push(JSON.parse(req.postData()));
        if (S.imgMode === 'err500') return route.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":{"message":"boom"}}' });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: [{ url: 'https://cdn.mock.test/img' + S.posts.img + '.png' }] }) });
      }
      if (u.pathname === '/v1/videos') {
        S.posts.vid++; S.vidBodies.push(JSON.parse(req.postData()));
        if (S.vidMode === 'neterr') return route.abort('connectionreset');
        if (S.vidMode === 'err400') return route.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":{"message":"size must be one of 720P"}}' });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ video_id: 'vid_' + S.posts.vid, status: 'queued' }) });
      }
      if (u.pathname === '/agnesapi') {
        S.polls++; S.lastPollAuth = req.headers()['authorization'];
        const done = S.pollMode === 'fast' || (S.pollMode === 'slow' && S.polls > 1000);
        const p = done ? { status: 'completed', progress: 100, metadata: { url: 'https://cdn.mock.test/video.mp4' } } : { status: 'processing', progress: 0.4 };
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(p) });
      }
      return route.fulfill({ status: 404, body: 'not found' });
    }
    if (u.hostname === 'cdn.mock.test') {
      if (u.pathname.endsWith('.mp4')) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'access-control-allow-origin': '*' }, body: Buffer.alloc(2048, 1) });
      return route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG });
    }
    S.external.push(req.url());
    return route.abort();
  });
}

async function seedLegacy(page) {
  // Données au format de la version 1 (préfixe vs_, IndexedDB « voanh-studio »)
  await page.goto(BASE + 'manifest.webmanifest');
  await page.evaluate(async () => {
    localStorage.clear();
    localStorage.setItem('vs_keys', JSON.stringify(['sk-test-AAAA1111BBBB2222', 'sk-entreprise-CCCC3333']));
    localStorage.setItem('vs_plan', JSON.stringify('paid'));
    localStorage.setItem('vs_chatVoice', 'false');
    localStorage.setItem('vs_chats', JSON.stringify([
      { id: '1700000000001', title: 'Idées de vidéos', msgs: [{ role: 'user', content: 'Donne-moi 3 idées' }, { role: 'assistant', content: '1. Un dragon\n2. Une ville\n3. Un robot' }] },
      { id: '1700000000002', title: 'Recette', msgs: [{ role: 'user', content: 'Une recette de crêpes' }, { role: 'assistant', content: '**Crêpes** : farine, œufs, lait.' }] }]));
    localStorage.setItem('vs_chatCur', JSON.stringify('1700000000001'));
    await new Promise((res, rej) => {
      indexedDB.deleteDatabase('voanh-studio').onsuccess = () => {
        const r = indexedDB.open('voanh-studio', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' });
        r.onsuccess = () => {
          const c = document.createElement('canvas'); c.width = c.height = 8;
          c.toBlob(b => {
            const t = r.result.transaction('items', 'readwrite'); const s = t.objectStore('items');
            s.put({ id: '1_old_img', type: 'image', prompt: 'ancienne image', created: 1700000000000, blob: b, url: null });
            s.put({ id: '2_old_vid', type: 'video', prompt: 'ancienne vidéo', created: 1700000001000, blob: null, url: 'https://cdn.mock.test/old.mp4' });
            s.put({ id: '3_old_mus', type: 'music', prompt: 'chill', created: 1700000002000, blob: new Blob([new Uint8Array(100)], { type: 'audio/wav' }), url: null, title: 'Vieux morceau', info: '90 BPM' });
            t.oncomplete = () => { r.result.close(); res(); };
          });
        };
        r.onerror = rej;
      };
    });
  });
}

async function confirmSheet(page, yes = true) {
  await page.waitForSelector('#sheet.on', { timeout: 5000 });
  const html = await page.$eval('#sBody', e => e.innerText);
  await page.click(yes ? '#sYes' : '#sNo');
  await page.waitForSelector('#sheet:not(.on)', { state: 'attached' });
  return html;
}

(async () => {
  const browser = await chromium.launch();
  const S = mockState();
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true });
  await setup(context, S);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push('console: ' + m.text()); });

  // ===== 1. Préservation des données existantes =====
  await seedLegacy(page);
  await page.goto(BASE + 'index.html');
  await page.waitForTimeout(800);
  ok('Clés existantes conservées (Agnès, 2 clés)', /1 fournisseur/.test(await page.textContent('#keydot span')) && (await page.evaluate(() => JSON.parse(localStorage.getItem('vs_keys')).length)) === 2, await page.textContent('#keydot span'));
  ok('3.0 : l\'accueil s\'ouvre par défaut, sans assistant pour un utilisateur existant', await page.isVisible('#v-home.on') && !(await page.isVisible('#sTitle >> text=Bienvenue')));
  // ORIA : clés héritées en clair → proposition (non imposée) de les protéger. Ici « Plus tard » : rien ne change.
  await page.waitForSelector('#sheet.on', { timeout: 5000 });
  ok('ORIA · Migration : protection des clés héritées proposée avec confirmation', /Protéger/.test(await page.textContent('#sTitle')) && /en clair/.test(await page.textContent('#sBody')));
  await page.click('#sNo'); await page.waitForTimeout(300);
  ok('ORIA · « Plus tard » : clés héritées laissées intactes (aucune suppression sans confirmation)', (await page.evaluate(() => JSON.parse(localStorage.getItem('vs_keys')).length)) === 2);
  ok('3.0 : mode « Gratuit uniquement » appliqué par défaut après la mise à jour', (await page.evaluate(() => routeCfg().mode)) === 'free');
  const sel = await page.$$eval('#chatSel option', o => o.map(x => x.textContent));
  ok('Conversations existantes conservées', sel.includes('Idées de vidéos') && sel.includes('Recette'), sel.join(' | '));
  ok('Messages de la conversation affichés', (await page.textContent('#chatLog')).includes('Un dragon'));
  ok('Prénom « Olivier » conservé pour un utilisateur existant', (await page.evaluate(() => localStorage.getItem('vs_userName'))) === '"Olivier"');
  ok('Ancien réglage « Payante » migré vers agnes-video-2.5-flash', (await page.evaluate(() => localStorage.getItem('vs_vidModel'))) === '"agnes-video-2.5-flash"');
  await page.click('nav [data-v=gallery]'); await page.waitForTimeout(500);
  ok('Galerie existante conservée (3 éléments)', (await page.$$('#gal .gi')).length === 3, await page.textContent('#galInfo'));
  ok('Aucune clé API dans les fichiers distribués', !['app.js', 'providers.js', 'ui3.js', 'index.html', 'sw.js', 'styles.css', 'manifest.webmanifest'].some(f => /(sk-|Bearer\s+)[A-Za-z0-9_\-]{12,}/.test(fs.readFileSync(path.join(process.env.REPO, f), 'utf8'))));

  // ===== 2. Vidéo 2.5 Flash : annulation puis confirmation =====
  await page.click('nav [data-v=video]');
  await page.fill('#vidPrompt', 'un chat qui court sur la plage');
  await page.click('#vidGo');
  const txt = await confirmSheet(page, false);
  ok('Confirmation vidéo affiche le coût estimé', /0,125 \$/.test(txt), txt.replace(/\n/g, ' ').slice(0, 160));
  ok('Annuler n\'envoie aucune requête vidéo', S.posts.vid === 0);
  await page.click('#vidGo'); await confirmSheet(page, true);
  await page.waitForSelector('[data-job] video', { timeout: 20000 });
  const b0 = S.vidBodies[0];
  ok('Requête 2.5 Flash conforme (seconds "5", 720P, 9:16, mode text)', b0 && b0.model === 'agnes-video-2.5-flash' && b0.seconds === '5' && b0.size === '720P' && b0.aspect_ratio === '9:16' && b0.mode === 'text', JSON.stringify(b0));
  ok('Une seule requête de création vidéo', S.posts.vid === 1);
  ok('Suivi effectué avec la clé ayant créé la vidéo', S.lastPollAuth === 'Bearer sk-test-AAAA1111BBBB2222' || S.lastPollAuth === 'Bearer sk-entreprise-CCCC3333');
  const vids = await page.evaluate(() => new Promise(r => { const q = indexedDB.open('voanh-studio', 1); q.onsuccess = () => { const g = q.result.transaction('items').objectStore('items').getAll(); g.onsuccess = () => r(g.result.filter(i => i.type === 'video' && i.blob).length) } }));
  ok('Vidéo téléchargée et sauvegardée dans la galerie', vids === 1);

  // ===== 3. Image → vidéo avec v2.0 =====
  await page.click('.mcard[data-id="agnes-video-v2.0"]');
  await page.setInputFiles('#vidImgIn', path.join(process.env.REPO, 'icon-512.png'));
  await page.waitForSelector('#vidThumb img');
  await page.click('#vidRatio [data-k="16:9"]');
  await page.click('#vidDur [data-k="10"]');
  const bFree = S.posts.vid;
  await page.click('#vidGo'); await page.waitForTimeout(400);
  ok('Mode gratuit : vidéo à tarif inconnu bloquée, aucune requête', S.posts.vid === bFree && !(await page.isVisible('#sheet.on')) && /Gratuit uniquement/.test(await page.textContent('#toast')), await page.textContent('#toast'));
  await page.evaluate(() => { setRoute({ mode: 'auto' }); renderVideoOpts(); });
  ok('v2.0 : tarif inconnu clairement affiché', /Tarif inconnu/.test(await page.textContent('#vidCost')) && /inconnu/.test(await page.textContent('.mcard[data-id="agnes-video-v2.0"]')));
  await page.click('#vidGo'); const tV2 = await confirmSheet(page, true);
  ok('Photo de l\'appareil : essai non garanti signalé avant l\'envoi', /Essai non garanti/.test(tV2));
  await page.waitForFunction(() => document.querySelectorAll('[data-job] video').length >= 2, null, { timeout: 20000 });
  const b1 = S.vidBodies[1];
  ok('Requête v2.0 conforme (832x480, 241 images, 24 i/s, image)', b1 && b1.width === 832 && b1.height === 480 && b1.num_frames === 241 && b1.frame_rate === 24 && /^data:image\/jpeg/.test(b1.image || ''), JSON.stringify({ ...b1, image: (b1.image || '').slice(0, 20) }));

  // ===== 4. 3.0 Preview : texte uniquement =====
  await page.click('.mcard[data-id="agnes-video-3.0-preview"]');
  ok('3.0 Preview : image de départ désactivée', await page.$eval('#vidImgIn', e => e.disabled));
  ok('3.0 Preview : uniquement 5 s et 16:9 (valeurs confirmées)', (await page.$$('#vidDur .chip')).length === 1 && (await page.$$('#vidRatio button')).length === 1 && (await page.$$('#vidRes .chip')).length === 1);
  ok('3.0 Preview : affiché comme payant', /Payant/.test(await page.textContent('#vidCost')));
  await page.click('#vidDur [data-k="5"]');
  await page.click('#vidGo'); const t30 = await confirmSheet(page, false);
  ok('3.0 Preview : coût 5 s × 0,08 $ = 0,40 $', /0,40 \$/.test(t30), t30.replace(/\n/g, ' ').slice(0, 120));
  await page.click('#vidGo'); await confirmSheet(page, true);
  await page.waitForFunction(() => document.querySelectorAll('[data-job] video').length >= 3, null, { timeout: 20000 });
  const b2 = S.vidBodies[2];
  ok('Requête 3.0 conforme (1080P, mode text, sans image)', b2 && b2.size === '1080P' && b2.mode === 'text' && !b2.first_frame && !b2.image && b2.seconds === '5', JSON.stringify(b2));

  // ===== 5. Coupure réseau pendant l'envoi : pas de relance =====
  await page.click('.mcard[data-id="agnes-video-2.5-flash"]');
  S.vidMode = 'neterr'; const before = S.posts.vid;
  await page.click('#vidGo'); await confirmSheet(page, true);
  await page.waitForSelector('.job.unknown', { timeout: 8000 });
  await page.waitForTimeout(4000);
  ok('Coupure réseau : statut inconnu, aucune relance automatique', S.posts.vid === before + 1, 'POST=' + (S.posts.vid - before));

  // ===== 6. Erreur 400 : message clair, pas de relance =====
  S.vidMode = 'err400'; const b400 = S.posts.vid;
  await page.click('#vidGo'); await confirmSheet(page, true);
  await page.waitForSelector('.job.err', { timeout: 8000 });
  const errTxt = await page.textContent('.job.err');
  ok('Erreur 400 : message en français, une seule tentative', /refusé/.test(errTxt) && S.posts.vid === b400 + 1, errTxt.slice(0, 120));

  // ===== 7. Reprise d'une génération interrompue (fermeture de l'app) =====
  S.vidMode = 'ok'; S.pollMode = 'slow'; const bRes = S.vidPostsBefore = S.posts.vid;
  await page.click('#vidGo'); await confirmSheet(page, true);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('vs_vjobs')).some(j => j.status === 'processing'), null, { timeout: 15000 });
  await page.reload(); await page.waitForTimeout(500);
  const pollsBefore = S.polls;
  S.pollMode = 'fast';
  await page.click('nav [data-v=video]');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('vs_vjobs')).filter(j => j.status === 'saved').length >= 4, null, { timeout: 20000 });
  ok('Reprise après rechargement : suivi relancé, vidéo récupérée', S.polls > pollsBefore);
  ok('Reprise : aucune nouvelle création facturable', S.posts.vid === bRes + 1, 'POST=' + (S.posts.vid - bRes));

  // ===== 8. Images =====
  await page.click('nav [data-v=image]');
  await page.fill('#imgPrompt', 'un phare sous la tempête');
  await page.click('#imgRatio [data-k="16:9"]');
  await page.click('#imgSize [data-k="2K"]');
  await page.$eval('#imgN', e => { e.value = 2; e.dispatchEvent(new Event('input')) });
  await page.click('#imgGo');
  const ti = await confirmSheet(page, true);
  ok('Confirmation image avec coût (2 × 2K = 0,036 $)', /0,036 \$/.test(ti), ti.replace(/\n/g, ' ').slice(0, 140));
  await page.waitForFunction(() => document.querySelectorAll('#imgOut .res img').length === 2, null, { timeout: 10000 });
  const ib = S.imgBodies[S.imgBodies.length - 1];
  ok('Requête image conforme (2.5 Flash, 2K, 16:9)', S.posts.img === 2 && ib.model === 'agnes-image-2.5-flash' && ib.size === '2K' && ib.ratio === '16:9', JSON.stringify(ib));
  S.imgMode = 'err500'; const bi = S.posts.img;
  await page.$eval('#imgN', e => { e.value = 1; e.dispatchEvent(new Event('input')) });
  await page.click('#imgGo'); await confirmSheet(page, true);
  await page.waitForSelector('#imgOut .ph:has-text("indisponible")', { timeout: 8000 });
  ok('Erreur image 500 : une seule tentative, message clair', S.posts.img === bi + 1);
  S.imgMode = 'ok';
  // bouton Animer
  await page.click('#imgOut .res [data-a=anim]');
  await page.waitForSelector('#v-video.on #vidThumb img');
  ok('Bouton « Animer » envoie l\'image vers la Vidéo', true);
  S.pollMode = 'fast';
  await page.click('#vidGo'); const tAnim = await confirmSheet(page, true);
  await page.waitForFunction(n => JSON.parse(localStorage.getItem('vs_vjobs')).filter(j => j.status === 'saved').length >= n, 5, { timeout: 20000 });
  const bA = S.vidBodies[S.vidBodies.length - 1];
  ok('Image créée par Agnès animée via son adresse publique (first_frame URL, mode keyframe)', bA.mode === 'keyframe' && /^https:\/\/cdn\.mock\.test\//.test(bA.first_frame || ''), JSON.stringify(bA).slice(0, 200));
  ok('Gratuité temporaire 2.5 Flash affichée avec le tarif payant normal', /Gratuit temporairement/.test(tAnim) && /0,025/.test(tAnim));

  // ===== 9. Chat =====
  await page.click('nav [data-v=chat]');
  await page.click('#chatNew');
  await page.fill('#chatIn', 'Salut, ça va ?');
  await page.click('#chatSend');
  await page.waitForFunction(() => document.querySelector('#chatLog').innerText.includes('simulée'), null, { timeout: 8000 });
  ok('Chat : réponse en streaming affichée', true);
  ok('Chat : modèle documenté agnes-3.0-flash utilisé', S.chatModel === 'agnes-3.0-flash', S.chatModel);
  ok('Chat : nouvelle conversation créée (3 au total)', (await page.$$('#chatSel option')).length === 3);
  const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('#chatExport'); await page.click('[data-x=md]'); })()]);
  const mdTxt = fs.readFileSync(await dl.path(), 'utf8');
  ok('Chat : export Markdown', /Salut, ça va/.test(mdTxt) && /simulée/.test(mdTxt), dl.suggestedFilename());
  const [dlj] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('#chatExport'); await page.click('[data-x=all]'); })()]);
  const jsTxt = fs.readFileSync(await dlj.path(), 'utf8');
  ok('Exports : aucune clé API dans la sauvegarde JSON ni le Markdown', !/AAAA1111BBBB2222|CCCC3333/.test(jsTxt + mdTxt) && /conversations/.test(jsTxt));
  await page.click('#chatDel'); await confirmSheet(page, true);
  ok('Chat : suppression individuelle avec confirmation', (await page.$$('#chatSel option')).length === 2);
  await page.click('#chatList'); await page.waitForSelector('.citem');
  ok('Chat : liste des conversations', (await page.$$('.citem')).length === 2);
  await page.click('#sYes');

  // ===== 10. Musique (composition simulée + synthèse locale) =====
  await page.click('nav [data-v=music]');
  await page.fill('#musPrompt', 'ambiance calme');
  await page.$eval('#musDur', e => { e.value = 20; e.dispatchEvent(new Event('input')) });
  await page.click('#musGo');
  await page.waitForSelector('#musOut .play', { timeout: 30000 });
  ok('Musique : morceau composé et enregistré (.wav)', (await page.textContent('#musOut')).includes('Test Song'));

  // ===== 11. Galerie : suppression avec confirmation, téléchargement =====
  await page.click('nav [data-v=gallery]'); await page.waitForTimeout(400);
  const nGal = (await page.$$('#gal .gi')).length;
  await page.click('#galFilter [data-k=music]'); await page.waitForTimeout(200);
  ok('Galerie : filtre Musiques', (await page.$$('#gal .gi')).length === 2);
  await page.click('#galFilter [data-k=all]'); await page.waitForTimeout(200);
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#gal .gi .dlb')]);
  ok('Galerie : téléchargement individuel', !!dl2.suggestedFilename(), dl2.suggestedFilename());
  await page.click('#gal .gi'); await page.click('#mActs [data-a=del]'); await confirmSheet(page, false);
  ok('Galerie : annuler la suppression conserve l\'élément', (await page.$$('#gal .gi')).length === nGal);
  await page.click('#mActs [data-a=del]'); await confirmSheet(page, true); await page.waitForTimeout(300);
  ok('Galerie : suppression confirmée', (await page.$$('#gal .gi')).length === nGal - 1);

  // ===== 12. Entretien =====
  await page.click('#hdrSettings'); await page.waitForTimeout(400);
  ok('Affichage de l\'espace de stockage', /Images/.test(await page.textContent('#storInfo')));
  await page.click('#cacheClear'); await confirmSheet(page, true); await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ k: JSON.parse(localStorage.getItem('vs_keys')).length, c: JSON.parse(localStorage.getItem('vs_chats')).length }));
  await page.click('nav [data-v=gallery]'); await page.waitForTimeout(300);
  ok('Nettoyage du cache : clés, conversations et créations conservées', after.k === 2 && after.c === 2 && (await page.$$('#gal .gi')).length === nGal - 1, JSON.stringify(after));
  // mode expert
  await page.click('#hdrSettings');
  await page.click('label.sw:has(#expertTgl)');
  ok('Mode expert : journal technique visible', await page.isVisible('#log'));
  const logTxt = await page.textContent('#log');
  ok('Le journal ne contient aucune clé', !/AAAA1111BBBB2222|CCCC3333/.test(logTxt));
  await page.click('label.sw:has(#expertTgl)');

  ok('Aucune requête externe non simulée', S.external.length === 0, S.external.join(', '));
  ok('Aucune erreur JavaScript', errors.length === 0, errors.join(' | ').slice(0, 400));

  // ===== 12 bis. Retour à la version précédente (v1) avec les mêmes données =====
  const v1dir = path.join(process.env.REPO, 'tests', '.v1');
  fs.mkdirSync(v1dir, { recursive: true });
  fs.writeFileSync(path.join(v1dir, 'index.html'), require('child_process').execSync('git -C "' + process.env.REPO + '" show 53c6be7:index.html'));
  const pv1 = await context.newPage(); const v1err = [];
  pv1.on('pageerror', e => v1err.push(e.message));
  await pv1.goto(BASE + 'tests/.v1/index.html'); await pv1.waitForTimeout(600);
  const v1chats = await pv1.$$eval('#chatSel option', o => o.length);
  await pv1.click('nav [data-v=gallery]'); await pv1.waitForTimeout(500);
  const v1gal = (await pv1.$$('#gal .gi')).length;
  ok('Retour à la v1 : elle relit les conversations, clés et créations faites avec la v2', v1chats === 2 && v1gal === nGal - 1 && (await pv1.textContent('#keydot span')) === '2 clés' && !v1err.length, `conv=${v1chats} galerie=${v1gal} err=${v1err.join('|')}`);
  await pv1.close(); fs.rmSync(v1dir, { recursive: true, force: true });

  // ===== 13. Dimensions d'écran =====
  const sizes = [['android-360x780', 360, 780], ['fold-ferme-344x882', 344, 882], ['fold-ouvert-673x841', 673, 841], ['fold-ouvert-paysage-884x1104', 884, 1104], ['iphone-390x844', 390, 844], ['ipad-820x1180', 820, 1180], ['desktop-1440x900', 1440, 900]];
  const p2 = await context.newPage();
  await p2.goto(BASE + 'index.html'); await p2.waitForTimeout(500);
  for (const [name, w, h] of sizes) {
    await p2.setViewportSize({ width: w, height: h });
    let worst = '';
    for (const v of ['home', 'chat', 'image', 'video', 'music', 'gallery', 'settings', 'providers', 'voice', 'docs']) {
      await p2.evaluate(v => go(v), v); await p2.waitForTimeout(250);
      const ov = await p2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const small = await p2.evaluate(() => [...document.querySelectorAll('.view.on button, nav button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 34 && !b.closest('.thumbs'); }).map(b => b.textContent.trim().slice(0, 15)));
      if (ov > 0) worst += ` ${v}:débordement ${ov}px`;
      if (small.length) worst += ` ${v}:petits boutons[${small.join(',')}]`;
      if (['home', 'video', 'gallery', 'providers'].includes(v)) await p2.screenshot({ path: path.join(OUT, `${name}-${v}.png`) });
    }
    ok('Écran ' + name + ' : pas de débordement, boutons ≥ 34 px', !worst, worst.trim());
  }
  await browser.close();

  // ===== 14. Service worker + manifeste (installabilité, hors connexion) =====
  const b2r = await chromium.launch();
  const c2 = await b2r.newContext();
  await c2.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  const p3 = await c2.newPage();
  await p3.goto(BASE + 'index.html');
  const swOk = await p3.evaluate(async () => { const reg = await navigator.serviceWorker.ready; return !!reg.active; });
  ok('Service worker actif', swOk);
  await p3.reload(); await p3.waitForTimeout(500);
  await c2.setOffline(true);
  await p3.reload(); await p3.waitForTimeout(800);
  ok('Ouverture hors connexion', /ORIA PRO/.test(await p3.textContent('h1')));
  ok('Cache ORIA PRO : nom limité à sa portée et fichiers du moteur en cache', await p3.evaluate(async () => { const k = await caches.keys(); return k.some(x => x.startsWith('oria-pro-3.0.1@') && x.endsWith(location.origin + '/')) && !!(await caches.match('providers.js')) && !!(await caches.match('ui3.js')) && !!(await caches.match('docs.js')); }));

  await b2r.close().catch(() => {});
  await require('./e2e-v3-fournisseurs.js')({ chromium, BASE, ok, PNG, OUT });
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
  const fails = results.filter(r => !r.pass);
  console.log(`\n${results.length - fails.length}/${results.length} tests réussis`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
