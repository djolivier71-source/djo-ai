// Tests ORIA PRO 3.1 / ORIA EASY 3.1 — retrait de la musique, module Caricature (local et IA simulée),
// détection d'intention du Chat, conservation des données, hors connexion, PWA, affichage mobile et ordinateur.
// Lancement (depuis la racine) :  python3 -m http.server 8765 --bind 127.0.0.1   puis   node tests/e2e-oria31.js
// TOUTES les réponses des fournisseurs sont SIMULÉES : aucune requête ne sort, aucune génération réelle, aucun coût.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765/';
const REPO = path.join(__dirname, '..');
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'oria31-captures');
fs.mkdirSync(OUT, { recursive: true });
const PHOTO = path.join(__dirname, 'fixtures', 'portrait-test.jpg');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const FAKE_AGNES = 'sk-FAUSSEAGNES31000000000000001';
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info && !cond ? ' — ' + info : '')); };
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

async function newCtx(browser, opts = {}, sw = false) {
  const S = { img: [], chat: [], external: [] };
  const context = await browser.newContext({ serviceWorkers: sw ? 'allow' : 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true, ...opts });
  await context.route('**/*', async route => {
    const req = route.request(); const u = new URL(req.url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'apihub.agnes-ai.com' && u.pathname === '/v1/images/generations') {
      S.img.push(JSON.parse(req.postData() || '{}'));
      return route.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ data: [{ url: 'https://cdn.mock.test/caric' + S.img.length + '.png' }] }) });
    }
    if (u.hostname === 'apihub.agnes-ai.com' && u.pathname === '/v1/chat/completions') {
      const b = JSON.parse(req.postData() || '{}'); S.chat.push(b);
      const txt = 'Réponse simulée en texte.';
      if (b.stream) return route.fulfill({ status: 200, headers: { ...H, 'content-type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: txt } }] }) + '\n\ndata: [DONE]\n\n' });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ choices: [{ message: { content: txt } }] }) });
    }
    if (u.hostname === 'cdn.mock.test') return route.fulfill({ status: 200, contentType: 'image/png', headers: H, body: PNG });
    S.external.push(req.url());
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::|TensorFlow Lite XNNPACK/.test(m.text())) errors.push(m.text()); });
  return { context, page, S, errors };
}
async function closeSheets(p) { for (let i = 0; i < 4; i++) { const n = await p.$('#sheet.on #sNo'); if (!n) break; await n.click(); await p.waitForTimeout(250); } }
async function open(p, url) { await p.goto(url); await p.waitForTimeout(700); await closeSheets(p); }
async function addAgnes(p) { await p.evaluate(async k => { KEYS.push(k); await saveKeys(); }, FAKE_AGNES); }
async function answer(p, yes) { await p.waitForSelector('#sheet.on', { timeout: 8000 }); const t = await p.$eval('#sheet', e => e.innerText); await p.click(yes ? '#sYes' : '#sNo'); await p.waitForTimeout(250); return t; }

(async () => {
  const browser = await chromium.launch();

  // ===== 1. Statique : musique retirée, caricature présente, redirections =====
  const idx = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8'), eidx = fs.readFileSync(path.join(REPO, 'easy/index.html'), 'utf8');
  const app = fs.readFileSync(path.join(REPO, 'app.js'), 'utf8');
  ok('Statique : moteur de synthèse musicale supprimé (renderSong, toWav, compositeur)', !/renderSong|function toWav|COMPOSE_SYS|localCompose|OfflineAudioContext/.test(app));
  ok('Statique : plus de vue ni de bouton Musique dans PRO et EASY', !/id="v-music"|data-v="music"|data-emod="music"|musGo/.test(idx + eidx));
  ok('Statique : module Caricature chargé par PRO et EASY', idx.includes('<script src="caricature.js"></script>') && eidx.includes('<script src="../caricature.js"></script>') && /id="v-caric"/.test(eidx));
  const red = fs.readFileSync(path.join(REPO, '_redirects'), 'utf8');
  ok('Statique : redirections Cloudflare des anciennes adresses /pro/ vers la racine', /^\/pro\/\*\s+\/:splat\s+301/m.test(red) && /^\/pro\s+\/\s+301/m.test(red) && fs.existsSync(path.join(REPO, '404.html')));
  for (const f of ['manifest.webmanifest', 'easy/manifest.webmanifest']) {
    const m = JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'));
    ok('Manifeste ' + f + ' : plus de raccourci Musique, icônes présentes', !JSON.stringify(m).includes('music') && m.icons.every(i => fs.existsSync(path.join(REPO, path.dirname(f), i.src))) && m.id === './' && m.scope === './');
  }
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8'), esw = fs.readFileSync(path.join(REPO, 'easy/sw.js'), 'utf8');
  ok('Service workers : PRO 3.4.1, EASY 4.3.1, caricature.js mis en cache (hors connexion)', /BUILD='3\.4\.1'/.test(sw) && /BUILD='4\.3\.1'/.test(esw) && sw.includes("'caricature.js'") && esw.includes("'../caricature.js'"));

  // ===== 2. Détection d'intention (fonction réelle extraite d'app.js) =====
  const a = app.indexOf('const IMG_NOUN='), b = app.indexOf('const IMG_INTENT={');
  const imageIntent = new Function(app.slice(a, b) + ';return imageIntent')();
  const CASES = [
    ["Présente-toi en français et explique-moi en cinq lignes ce que tu peux faire pour m'aider à créer des images, des vidéos et de la musique.", 'no'],
    ["Crée une image d'un chat roux sur un toit", 'yes'], ['Dessine-moi un portrait de pirate', 'yes'], ['Génère une illustration de dragon', 'yes'],
    ['Je voudrais une image de plage tropicale', 'yes'], ["Peux-tu créer une image d'un robot qui jardine ?", 'yes'], ['make an image of a red car', 'yes'],
    ['Tu peux créer une image ?', 'maybe'], ['Comment créer une belle image avec l\'IA ?', 'no'], ["Qu'est-ce qu'une caricature ?", 'no'],
    ["Ne crée pas d'image, explique juste la perspective", 'no'], ['Sans image, donne-moi des idées de portrait', 'no'],
    ['Écris un prompt pour une image de forêt', 'no'], ["Explique-moi l'aquarelle puis crée une image de paysage en aquarelle", 'maybe'],
    ["Crée une image de chat. Ensuite explique comment tu l'as faite", 'maybe'], ['Quelle est la différence entre une photo et une image vectorielle ?', 'no'],
    ["J'ai pris une photo hier, elle est floue, pourquoi ?", 'no'], ['Peux-tu me dire si cette image est belle ?', 'no'], ['Crée un poème sur les images', 'no'],
    ['Je veux une vidéo de chat', 'no'], ['Résume ce texte sur la photographie', 'no'], ['Fais-moi une caricature de mon chef', 'yes']];
  const bad = CASES.filter(([t, e]) => imageIntent(t) !== e).map(([t, e]) => e + '≠' + imageIntent(t) + ' : ' + t);
  ok(`Intention : ${CASES.length} phrases (questions, négations, intentions multiples, vraies demandes) bien classées`, !bad.length, bad.join(' | '));

  // ===== 3. PRO : chat, la phrase du test réel ne génère plus d'image =====
  {
    const { context, page, S, errors } = await newCtx(browser);
    await open(page, BASE); await addAgnes(page);
    await page.evaluate(() => go('chat'));
    await page.fill('#chatIn', "Présente-toi en français et explique-moi en cinq lignes ce que tu peux faire pour m'aider à créer des images, des vidéos et de la musique.");
    await page.click('#chatSend'); await page.waitForTimeout(1200);
    ok('Chat PRO : la phrase de présentation reste une conversation (aucune génération d\'image)', S.img.length === 0 && S.chat.length === 1 && !(await page.isVisible('#sheet.on')), `img=${S.img.length} chat=${S.chat.length}`);
    const sys = (S.chat[0] && S.chat[0].messages[0].content) || '';
    ok('Chat : consigne système sans création musicale', /ne crée pas de musique/.test(sys));
    await page.fill('#chatIn', 'Tu peux créer une image ?'); await page.click('#chatSend');
    const t = await answer(page, false); await page.waitForTimeout(800);
    ok('Chat : demande ambiguë → confirmation, « Non » = réponse écrite sans génération', /Créer une image \?/.test(t) && S.img.length === 0 && S.chat.length === 2);
    await page.fill('#chatIn', 'Ne crée pas d\'image, explique juste la perspective'); await page.click('#chatSend'); await page.waitForTimeout(800);
    ok('Chat : demande négative → aucune génération, aucune confirmation', S.img.length === 0 && S.chat.length === 3);
    await page.fill('#chatIn', "Crée une image d'un phare dans la tempête"); await page.click('#chatSend');
    await answer(page, true); await page.waitForTimeout(1500);
    ok('Chat : vraie demande → confirmation de coût puis UNE génération simulée', S.img.length === 1);
    ok('Chat PRO : aucune erreur JavaScript, aucune requête hors simulation', !errors.length && !S.external.length, errors.concat(S.external).join(' | '));
    await context.close();
  }

  // ===== 4. Caricature PRO et EASY : import, presets, filtres locaux, export, galerie =====
  for (const [ed, url] of [['PRO', BASE], ['EASY', BASE + 'easy/']]) {
    const { context, page, S, errors } = await newCtx(browser);
    await open(page, url);
    ok(`${ed} : module Musique absent, Caricature présente dans la navigation`, !(await page.$('#v-music')) && await page.isVisible('nav [data-v=caric]'));
    if (ed === 'EASY') ok('EASY : grand bouton « Caricature et portrait » à l\'accueil', await page.isVisible('.eb[data-emod=caric]'));
    else ok('PRO : tuile Caricature à l\'accueil (favoris par défaut)', await page.isVisible('#homeFav [data-mod=caric], #homeAll [data-mod=caric]'));
    await page.click(ed === 'EASY' ? '.eb[data-emod=caric]' : 'nav [data-v=caric]'); await page.waitForTimeout(300);
    // ORIA FUN STUDIO (3.3 / 4.2) : 10 styles, choix du moteur, Fotor retiré
    ok(`${ed} : 3.3 — Caricatures IA : 10 styles, moteur Replicate proposé par défaut, sans clé : bouton désactivé`,
      (await page.$$('#caricStyles .cst:not(.creal)')).length === 10 && (await page.$$('#caricStyles .cst.creal')).length === 15 && (await page.getAttribute('[data-eng="rep-nano"]', 'aria-pressed')) === 'true' && await page.$eval('#caricGo', b => b.disabled));
    await page.click('[data-eng=local]'); await page.waitForTimeout(200);
    ok(`${ed} : moteur « Sans IA, sur l'appareil » : 8 styles, Caricature 3D et Couple/famille marqués « nécessite l'IA »`,
      JSON.stringify(await page.$$eval('#caricStyles .cst.off:not(.creal)', x => x.map(e => e.dataset.st))) === '["3d","famille"]' && (await page.$$('#caricStyles .cst.creal.off')).length === 15 && !(await page.$eval('#caricGo', b => b.disabled)));
    ok(`${ed} : exagération en 3 niveaux (Légère, Prononcée, Extrême)`, (await page.$$eval('#caricLv button', x => x.map(e => e.textContent).join())) === 'Légère,Prononcée,Extrême');
    ok(`${ed} : import et prise de photo (caméra) proposés`, !!(await page.$('#caricFile[accept="image/*"]')) && !!(await page.$('#caricCam[capture]')));
    await page.setInputFiles('#caricFile', PHOTO); await page.waitForTimeout(1500);
    ok(`${ed} : aperçu de la photo d'origine et aperçus visuels des 10 styles`, !!(await page.$('#caricOrig canvas')) && (await page.$$('#caricStyles .cth svg, #caricStyles .cth img')).length === 10);
    await page.click('[data-st="3d"]', { force: true }); await page.waitForTimeout(200);
    ok(`${ed} : style IA refusé sans IA (pas de faux résultat)`, (await page.getAttribute('[data-st="3d"]', 'aria-pressed')) === 'false');
    const made = [];
    for (const st of ['graphite', 'aquarelle', 'huile', 'crayons', 'presse', 'humour', 'montmartre']) {
      await page.click(`[data-st="${st}"]`); await page.click('#caricGo');
      await page.waitForSelector('#caricOut:not([hidden])', { timeout: 90000 }); await page.waitForFunction(() => !document.querySelector('#caricGo').disabled, null, { timeout: 90000 });
      made.push(st);
    }
    ok(`${ed} : 7 styles sans IA produisent une image (traits exagérés + filtre), sans aucune requête réseau`, made.length === 7 && S.img.length === 0 && !S.external.length);
    ok(`${ed} : résultat local étiqueté « Sur l'appareil, sans IA »`, /Sur l'appareil, sans IA/.test(await page.textContent('#caricKind')));
    ok(`${ed} : comparaison avant/après avec curseur`, !!(await page.$('#caricCmp .ca')) && !!(await page.$('#caricCmp .cb img')) && !!(await page.$('#caricCmp .cr')));
    const [d1] = await Promise.all([page.waitForEvent('download'), page.click('[data-ca=jpg]')]);
    const [d2] = await Promise.all([page.waitForEvent('download'), page.click('[data-ca=png]')]);
    const h1 = fs.readFileSync(await d1.path()).slice(0, 3).toString('hex'), h2 = fs.readFileSync(await d2.path()).slice(0, 4).toString('hex');
    ok(`${ed} : export JPG et PNG (vrais formats)`, h1 === 'ffd8ff' && h2 === '89504e47' && /\.jpg$/.test(d1.suggestedFilename()) && /\.png$/.test(d2.suggestedFilename()), h1 + ' ' + h2);
    const gal = await page.evaluate(async () => (await dbAll()).filter(i => i.caric === 'local').length);
    ok(`${ed} : enregistrement dans la galerie`, gal === 7, 'n=' + gal);
    await page.click('[data-ca=again]'); ok(`${ed} : bouton « Autre style »`, await page.isHidden('#caricOut'));
    // Agnès sans clé : bloqué proprement
    await page.click('[data-eng=agnes]'); await page.waitForTimeout(200);
    ok(`${ed} : Caricature IA Agnès sans clé → indisponible, aucun envoi`, (await page.isDisabled('#caricGo')) && /clé Agnès/.test(await page.textContent('[data-eng=agnes]')));
    // Agnès avec clé (simulée)
    await addAgnes(page); await page.click('[data-eng=local]'); await page.click('[data-eng=agnes]'); await page.waitForTimeout(200);
    ok(`${ed} : statut tarifaire affiché avant génération (Agnès, gratuit temporairement)`, /gratuit temporairement/.test(await page.textContent('[data-eng=agnes]')));
    await page.click('[data-st="montmartre"]'); await page.click('#caricGo');
    const t1 = await answer(page, false);
    ok(`${ed} : confirmation obligatoire (photo envoyée à Agnès seulement) ; annuler = aucun envoi`, /Agnès/.test(t1) && /uniquement/.test(t1) && S.img.length === 0, t1.slice(0, 200));
    await page.click('#caricGo'); await answer(page, true);
    await page.waitForSelector('#caricOut:not([hidden])', { timeout: 60000 });
    const body = S.img[0] || {};
    ok(`${ed} : caricature IA simulée — UNE requête, photo en data URI dans extra_body.image, prompt intégré au style`,
      S.img.length === 1 && Array.isArray(body.extra_body && body.extra_body.image) && /^data:image\/jpeg;base64,/.test(body.extra_body.image[0]) && /Montmartre/.test(body.prompt) && /recognizable/.test(body.prompt) && body.ratio === '3:4', JSON.stringify({ n: S.img.length, ratio: body.ratio }));
    ok(`${ed} : résultat IA étiqueté « Caricature IA · Agnès » et gardé dans la galerie`, /Caricature IA/.test(await page.textContent('#caricKind')) && (await page.evaluate(async () => (await dbAll()).filter(i => i.caric === 'agnes').length)) === 1);
    await page.click('#caricGo'); await page.click('#caricGo').catch(() => {}); await answer(page, false); await page.waitForTimeout(300);
    ok(`${ed} : double clic ou annulation → aucune requête en double`, S.img.length === 1);
    ok(`${ed} : aucune erreur JavaScript, aucune requête hors simulation`, !errors.length && !S.external.length, errors.concat(S.external).join(' | '));
    await page.screenshot({ path: path.join(OUT, `caric-${ed}-mobile.png`) });
    await context.close();
  }

  // ===== 5. Conservation des données 3.0 → 3.1 (clés chiffrées, conversations, galerie, réglages, anciens morceaux) =====
  {
    const { context, page, errors } = await newCtx(browser);
    await open(page, BASE); await addAgnes(page);
    await page.evaluate(async () => {
      store.set('chats', [{ id: 'c1', title: 'Conversation 3.0', msgs: [{ role: 'user', content: 'bonjour' }], updated: 1 }]);
      store.set('theme', 'dark'); store.set('homeFavs', ['chat', 'music', 'image']);
      await dbPut({ id: 'old_mus', type: 'music', prompt: 'chill', created: 1700000000000, blob: new Blob([new Uint8Array(64)], { type: 'audio/wav' }), title: 'Vieux morceau' });
      await dbPut({ id: 'old_img', type: 'image', prompt: 'ancienne image', created: 1700000000001, blob: new Blob([new Uint8Array(64)], { type: 'image/png' }) });
    });
    const before = await page.evaluate(() => ({ vault: localStorage.getItem('vs_vault'), keys: KEYS.length }));
    await page.reload(); await page.waitForTimeout(900); await closeSheets(page);
    const after = await page.evaluate(async () => ({ vault: localStorage.getItem('vs_vault'), keys: KEYS.length, chats: store.get('chats', []).length, theme: store.get('theme'), favs: homeFavs(), items: (await dbAll()).map(i => i.id).sort().join() }));
    ok('Données : coffre chiffré et clé conservés après mise à jour', !!before.vault && after.vault === before.vault && after.keys === 1);
    ok('Données : conversations, thème sombre et galerie conservés', after.chats === 1 && after.theme === 'dark' && after.items === 'old_img,old_mus');
    ok('Données : favori « music » migré vers « caric » sans perte des autres', JSON.stringify(after.favs) === '["chat","caric","image"]', JSON.stringify(after.favs));
    await page.evaluate(() => go('gallery')); await page.waitForTimeout(500);
    ok('Galerie : ancien morceau toujours présent et lisible (filtre affiché seulement s\'il en existe)', await page.isVisible('#galFilter [data-k=music]') && /anciennes/.test(await page.textContent('#galInfo')));
    await page.evaluate(async () => { const it = (await dbAll()).find(i => i.id === 'old_mus'); openItem(it, itemSrc(it)); }); await page.waitForTimeout(300);
    ok('Galerie : lecteur audio des anciens morceaux conservé', !!(await page.$('#mBody audio')) && !(await page.$('#mBody [data-a=again]')));
    ok('Ancienne adresse ?v=music → ouvre la Caricature', await (async () => { await page.goto(BASE + '?v=music'); await page.waitForTimeout(800); await closeSheets(page); return page.isVisible('#v-caric.on'); })());
    ok('Données : aucune erreur JavaScript', !errors.length, errors.join(' | '));
    await context.close();
  }

  // ===== 6. Hors connexion : la caricature locale fonctionne sans réseau après mise en cache =====
  for (const [ed, url] of [['PRO', BASE], ['EASY', BASE + 'easy/']]) {
    const { context, page } = await newCtx(browser, {}, true);
    await open(page, url); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {});
    await page.reload(); await page.waitForTimeout(800);
    await context.setOffline(true);
    await page.reload(); await page.waitForTimeout(1000); await closeSheets(page);
    await page.evaluate(() => openModule('caric')); await page.setInputFiles('#caricFile', PHOTO); await page.waitForTimeout(1200);
    await page.click('[data-eng=local]'); await page.click('[data-st="presse"]'); await page.click('#caricGo');
    const done = await page.waitForSelector('#caricOut:not([hidden])', { timeout: 15000 }).then(() => true).catch(() => false);
    ok(`${ed} hors connexion : application rechargée depuis le cache et filtre local appliqué`, done);
    await page.goto(url + '?v=caric').catch(() => {}); await page.waitForTimeout(900);
    ok(`${ed} hors connexion : adresse avec paramètre (raccourci ?v=caric) servie depuis le cache`, (await page.$('#v-caric')) !== null && (await page.title()).startsWith('ORIA'));
    await context.close();
  }

  // ===== 7. Affichage mobile, tablette et ordinateur =====
  {
    const { context, page } = await newCtx(browser);
    await open(page, BASE);
    let worst = '';
    for (const [w, h] of [[360, 740], [768, 1024], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      for (const [u, v] of [[BASE, 'caric'], [BASE + 'easy/', 'caric'], [BASE + 'easy/', 'home']]) {
        if (page.url() !== u) await open(page, u);
        await page.evaluate(v => go(v), v); await page.waitForTimeout(250);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (ov > 0) worst += ` ${w}px ${u} ${v}: débordement ${ov}px`;
      }
      await page.screenshot({ path: path.join(OUT, `caric-${w}.png`) });
    }
    ok('Affichage : aucun débordement horizontal (360, 768, 1440 px) sur Caricature et accueil EASY', !worst, worst);
    await context.close();
  }

  await browser.close();
  const n = results.filter(r => r.pass).length;
  console.log(`\n${n}/${results.length} tests ORIA 3.1 réussis`);
  fs.writeFileSync(path.join(OUT, 'resultats-3.1.json'), JSON.stringify(results, null, 1));
  process.exit(n === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
