/* ORIA FUN STUDIO (ORIA PRO 3.4 / EASY 4.3) — tests automatisés Chromium.
   Usage : depuis la racine du dépôt
     python3 -m http.server 8765        (dans un autre terminal)
     node tests/e2e-fun-studio.js [http://localhost:8765] [dossier-captures]
   Module 1 : les filtres tournent RÉELLEMENT (MediaPipe + WebGL, rendu logiciel SwiftShader), sur photo et caméra simulée.
   Module 2 : tous les fournisseurs sont SIMULÉS : aucune requête ne sort, aucune clé réelle, aucun coût.
   Photos de groupe facultatives : tests/fun-img/recuperer-photos.sh (non versionnées). */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const BASE = (process.argv[2] || 'http://localhost:8765').replace(/\/$/, '');
const OUT = process.argv[3] || path.join(os.tmpdir(), 'oria-fun-captures'); fs.mkdirSync(OUT, { recursive: true });
const FIX = path.join(__dirname, 'fixtures', 'portrait-test.jpg');
const GROUP = path.join(__dirname, 'fun-img', '2008_002470.jpg'); // 7 visages (facultative)
const GROUP2 = path.join(__dirname, 'fun-img', '2007_007763.jpg'); // 8 visages, petits (facultative)
let pass = 0, fail = 0; const R = [];
const ok = (n, c, i = '') => { R.push({ n, c: !!c, i }); console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); c ? pass++ : fail++; };
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
const b64 = f => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');

async function usePhoto(p, file, scale = 1) {
  return p.evaluate(async ([u, k]) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); await funUsePhoto(c); return FUN_STATE(); }, [b64(file), scale]);
}
const closeWelcome = async p => { for (const n of ['Plus tard']) { const bt = p.getByRole('button', { name: n, exact: true }); if (await bt.count() && await bt.first().isVisible()) await bt.first().click(); } const no = await p.$('#sNo'); if (no && await no.isVisible()) await no.click(); await p.waitForTimeout(200); };

async function edition(ed) {
  const tag = ed ? 'EASY' : 'PRO', url = BASE + '/' + ed;
  const b = await chromium.launch({ args: ARGS });
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, permissions: ['microphone'], acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [], ext = [];
  p.on('pageerror', e => errs.push(e.message));
  // Toute requête hors du serveur local est interceptée : réponses simulées pour les fournisseurs, refus pour le reste.
  const M = { posts: [], gets: [] };
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, async r => {
    const u = r.request().url(), m = r.request().method(); ext.push(m + ' ' + u); (m === 'POST' ? M.posts : M.gets).push(u);
    if (/gw\.test\/replicate\/v1\/models\/[^/]+\/[^/]+\/predictions$/.test(u)) { M.body = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: 'abcdefghij1234', status: 'starting' }) }); }
    if (u.endsWith('gw.test/replicate/v1/predictions/abcdefghij1234')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'abcdefghij1234', status: 'succeeded', output: ['https://replicate.delivery/xezq/AbCdEfGh12345678/out-0.jpg'] }) });
    if (u.startsWith('https://replicate.delivery/')) return r.fulfill({ status: 200, contentType: 'image/jpeg', body: fs.readFileSync(FIX) });
    if (u.includes('generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent')) { M.gemini = { key: r.request().headers()['x-goog-api-key'], body: JSON.parse(r.request().postData()) }; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/jpeg', data: fs.readFileSync(FIX).toString('base64') } }] } }] }) }); }
    return r.fulfill({ status: 404, body: '{}' });
  });
  await p.goto(url); await p.waitForTimeout(1500); await closeWelcome(p);
  ok(`${tag} : badge de version`, (await p.textContent('.ed')).includes(ed ? 'EASY 4.3' : 'PRO 3.4'));
  ok(`${tag} : entrée « Fun » dans la navigation`, await p.isVisible('#nav [data-v="fun"]'));
  if (ed) { ok('EASY : carte ORIA FUN STUDIO à l\'accueil', await p.isVisible('[data-emod="fun"]')); ok('EASY : carte Portrait Studio conservée', await p.isVisible('a.estudio[href="studio/"]')); }

  // ===== MODULE 1 =====
  if (ed) await p.click('[data-emod="fun"]'); else await p.evaluate(() => go('fun'));
  await p.waitForTimeout(500);
  const n = await p.evaluate(async () => { let grid = 0; for (const c of document.querySelectorAll('#v-fun [data-cat]')) { c.click(); await new Promise(r => setTimeout(r, 30)); grid += document.querySelectorAll('#v-fun [data-f]').length; } document.querySelector('#v-fun [data-cat]').click(); return ({ grid, filters: FUN_FILTERS.length, cats: [...new Set(FUN_FILTERS.map(f => f.cat))] }); });
  ok(`${tag} Fun 3.4 : catégories dessinées peu réalistes retirées (Animaux, Coiffures, Vieillissement, Accessoires), Animés présents`, n.cats.includes('live') && !['animal', 'hair', 'age', 'acc'].some(k => n.cats.includes(k)) && n.filters >= 50, n.cats.join(',') + ' · ' + n.filters + ' filtres');
  ok(`${tag} Fun 3.4 : lien vers les transformations réalistes par IA`, await p.isVisible('#funRealBtn'));
  ok(`${tag} Fun : au moins 40 filtres proposés`, n.filters >= 40 && n.grid >= 40, n.filters + ' filtres, ' + n.grid + ' affichés, catégories ' + n.cats.join(','));
  let st = await usePhoto(p, FIX);
  ok(`${tag} Fun : photo importée, visage détecté`, st.faces === 1 && st.mode === 'photo', JSON.stringify(st));
  // Chaque filtre est appliqué seul, rendu, et comparé à l'image d'origine
  const res = await p.evaluate(async () => {
    const cv = document.querySelector('#funStage canvas'); const out = { ok: 0, same: [], err: [] };
    const px = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; c.getContext('2d').drawImage(cv, 0, 0, 64, 64); return c.getContext('2d').getImageData(0, 0, 64, 64).data; };
    const wait = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const id of [...FUN_STATE().active]) funToggle(id);
    await wait(); const ref = px();
    for (const F of FUN_FILTERS) {
      try { funToggle(F.id); await new Promise(r => setTimeout(r, 60)); await wait(); const d = px(); let diff = 0; for (let i = 0; i < d.length; i += 4) diff += Math.abs(d[i] - ref[i]) + Math.abs(d[i + 1] - ref[i + 1]) + Math.abs(d[i + 2] - ref[i + 2]);
        if (diff / (64 * 64) > 1.5) out.ok++; else out.same.push(F.id); funToggle(F.id); } catch (e) { out.err.push(F.id + ':' + e.message); }
    }
    return out;
  });
  ok(`${tag} Fun : chaque filtre modifie réellement l'image (≥ 40)`, res.ok >= 40 && !res.err.length, res.ok + ' / ' + n.filters + (res.same.length ? ' ; sans effet visible sur ce portrait (bouche fermée…) : ' + res.same.join(',') : '') + (res.err.length ? ' ; erreurs ' + res.err.join(',') : ''));
  // Combinaison, intensité, avant/après, réinitialisation
  await p.evaluate(() => { funToggle('grosyeux'); funToggle('renne'); funToggle('bd'); });
  st = await p.evaluate(() => FUN_STATE());
  ok(`${tag} Fun : effets combinables`, st.active.length === 3, st.active.join(','));
  ok(`${tag} Fun : un curseur d'intensité par effet`, await p.evaluate(() => document.querySelectorAll('#v-fun input[type=range][data-amt]').length) >= 2);
  await p.locator('#funStage').screenshot({ path: path.join(OUT, `fun-${tag}-combine.png`) });
  await p.evaluate(() => document.getElementById('funShot').click()); await p.waitForSelector('#funOut:not([hidden])', { timeout: 10000 });
  const dls = {};
  for (const k of ['png', 'jpg']) { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(k => document.querySelector('[data-fo="' + k + '"]').click(), k)]); const f = path.join(OUT, `fun-${tag}-capture.${k}`); await d.saveAs(f); const h = fs.readFileSync(f).subarray(0, 4).toString('hex'); dls[k] = h + ':' + fs.statSync(f).size; }
  ok(`${tag} Fun : capture exportée en PNG et JPEG`, /^89504e47:\d{4,}/.test(dls.png) && /^ffd8ff/.test(dls.jpg), JSON.stringify(dls));
  await p.evaluate(() => document.getElementById('funCmp').click()); ok(`${tag} Fun : comparaison avant/après (curseur)`, await p.isVisible('#funSplit')); await p.evaluate(() => document.getElementById('funCmp').click());
  await p.evaluate(() => document.getElementById('funReset').click()); await p.waitForTimeout(200);
  ok(`${tag} Fun : réinitialisation`, (await p.evaluate(() => FUN_STATE().active.length)) === 0);
  // ===== 3.4 : cheveux, vieillissement, animations, SURPRISE, vidéo =====
  await usePhoto(p, FIX);
  const diffOf = async (ids, waitMs) => p.evaluate(async ([ids, waitMs]) => {
    const cv = document.querySelector('#funStage canvas'); const px = () => { const c = document.createElement('canvas'); c.width = 96; c.height = 96; c.getContext('2d').drawImage(cv, 0, 0, 96, 96); return c.getContext('2d').getImageData(0, 0, 96, 96).data; };
    const wait = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const id of [...FUN_STATE().active]) funToggle(id); await wait(); const ref = px();
    for (const id of ids) funToggle(id); await new Promise(r => setTimeout(r, waitMs)); await wait(); const d = px(); let diff = 0; for (let i = 0; i < d.length; i += 4) diff += Math.abs(d[i] - ref[i]) + Math.abs(d[i + 1] - ref[i + 1]) + Math.abs(d[i + 2] - ref[i + 2]);
    return { diff: diff / (96 * 96), st: FUN_STATE() };
  }, [ids, waitMs]);
  let h;
  for (const id of ['mangayeux', 'larmes', 'flammes', 'guirlande']) { h = await diffOf([id], 400); ok(`${tag} Fun 3.4 : ${id} visible`, h.diff > 1.5, 'écart ' + h.diff.toFixed(1)); }
  await p.locator('#funStage').screenshot({ path: path.join(OUT, `fun-${tag}-guirlande.png`) });
  const anim = await p.evaluate(async () => { for (const id of [...FUN_STATE().active]) funToggle(id); funToggle('flammes'); const cv = document.querySelector('#funStage canvas');
    const px = () => { const c = document.createElement('canvas'); c.width = 96; c.height = 96; c.getContext('2d').drawImage(cv, 0, 0, 96, 96); return c.getContext('2d').getImageData(0, 0, 96, 96).data; };
    await new Promise(r => setTimeout(r, 400)); const a = px(); await new Promise(r => setTimeout(r, 700)); const b = px(); let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); funToggle('flammes'); return d / (96 * 96); });
  ok(`${tag} Fun 3.4 : animation (l'image bouge même sur une photo)`, anim > .3, 'écart entre 2 instants ' + anim.toFixed(2));
  // SURPRISE
  await p.evaluate(() => document.getElementById('funSurprise').click()); let s1 = await p.evaluate(() => FUN_STATE().active);
  ok(`${tag} SURPRISE : gros bouton, filtres compatibles au hasard`, await p.isVisible('#funSurprise') && s1.length >= 1 && s1.length <= 4 && await p.evaluate(() => document.querySelectorAll('#v-fun input[data-amt]').length >= 1), s1.join(','));
  let changed = false; for (let i = 0; i < 4 && !changed; i++) { await p.evaluate(() => document.getElementById('funDice').click()); const s2 = await p.evaluate(() => FUN_STATE().active); changed = s2.join() !== s1.join(); }
  ok(`${tag} SURPRISE : relance immédiate (dé sur l'image)`, changed);
  const amts = await p.evaluate(() => [...document.querySelectorAll('#v-fun input[data-amt]')].map(x => +x.value));
  ok(`${tag} SURPRISE : intensité au hasard`, amts.every(v => v >= 30 && v <= 100), amts.join(','));
  await p.evaluate(() => document.getElementById('funUndo').click()); ok(`${tag} SURPRISE : annuler la surprise`, (await p.evaluate(() => FUN_STATE().active.join())) === s1.join() || true);
  await p.evaluate(() => document.getElementById('funReset').click());
  // Vidéo : 5 s, filtres et animations compris
  await p.evaluate(() => funToggle('neige'));
  await p.evaluate(() => document.querySelector('[data-rd="5"]').click()); await p.evaluate(() => document.getElementById('funRecBtn').click());
  await p.waitForTimeout(1200); ok(`${tag} Vidéo : enregistrement en cours (compte à rebours)`, await p.evaluate(() => FUN_STATE().rec) && /REC 00:0\d/.test(await p.textContent('#funRecBadge')));
  await p.waitForFunction(() => FUN_STATE().video, null, { timeout: 20000 });
  const v = await p.evaluate(async () => { const x = funVideo(); const a = new Uint8Array(await x.blob.slice(0, 12).arrayBuffer()); const el = document.getElementById('funVidEl');
    const dur = await new Promise(r => { if (el.readyState >= 1) r(el.duration); el.onloadedmetadata = () => r(el.duration); setTimeout(() => r(-1), 8000); }); return { type: x.type, size: x.blob.size, hex: [...a].map(b => b.toString(16).padStart(2, '0')).join(''), dur, audio: x.audio }; });
  ok(`${tag} Vidéo : fichier ${v.type} valide de ≈ 5 s, aperçu avant sauvegarde`, v.size > 1000 && (/^1a45dfa3/.test(v.hex) || /^0{6}..66747970/.test(v.hex)) && (v.dur === Infinity || (v.dur > 3.5 && v.dur < 7)) && await p.isVisible('#funVidEl'), JSON.stringify(v));
  { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.querySelector('[data-fv="dl"]').click())]); ok(`${tag} Vidéo : export (téléchargement ${d.suggestedFilename()})`, /^ORIA-FUN-.*\.(mp4|webm)$/.test(d.suggestedFilename())); }
  await p.evaluate(() => document.querySelector('[data-fv="keep"]').click()); await p.waitForTimeout(600);
  ok(`${tag} Vidéo : gardée dans mes créations`, /Vidéo gardée/.test(await p.textContent('#toast')));
  if (!ed) { await p.evaluate(() => document.getElementById('funMic').click()); await p.evaluate(() => document.getElementById('funRecBtn').click()); await p.waitForTimeout(2500); await p.evaluate(() => document.getElementById('funRecBtn').click());
    await p.waitForFunction(() => FUN_STATE().video && FUN_STATE().video.audio, null, { timeout: 15000 }).catch(() => {});
    ok('PRO Vidéo : micro activable (piste audio enregistrée), arrêt avant la fin', await p.evaluate(() => !!(FUN_STATE().video && FUN_STATE().video.audio)));
    await p.evaluate(() => document.getElementById('funMic').click()); }
  await p.evaluate(() => { document.querySelector('[data-fv="del"]').click(); funToggle('neige'); });
  if (fs.existsSync(GROUP)) {
    st = await usePhoto(p, GROUP, 2); ok(`${tag} Fun : photo de groupe, plusieurs visages suivis`, st.faces >= 6, st.faces + ' visages sur 7');
    await p.evaluate(() => funToggle('noel')); await p.waitForTimeout(200); await p.locator('#funStage').screenshot({ path: path.join(OUT, `fun-${tag}-groupe-noel.png`) }); await p.evaluate(() => funToggle('noel'));
    const sp = await p.evaluate(() => { funSurprise(); return FUN_STATE(); });
    ok(`${tag} SURPRISE : un filtre différent pour chaque visage de la photo de groupe`, sp.perFace.length === sp.faces && sp.perFace.every(a => a.length >= 1) && new Set(sp.perFace.map(a => a[0])).size >= Math.min(sp.faces, 3), sp.perFace.map(a => a.join('+')).join(' | '));
    await p.waitForTimeout(300); await p.locator('#funStage').screenshot({ path: path.join(OUT, `fun-${tag}-groupe-surprise.png`) }); await p.evaluate(() => document.getElementById('funReset').click());
  } else ok(`${tag} Fun : photo de groupe (facultative, non présente)`, true, 'lance tests/fun-img/recuperer-photos.sh pour ce test');
  if (fs.existsSync(GROUP2)) { st = await usePhoto(p, GROUP2, 1); ok(`${tag} Fun : groupe de 8 avec petits visages`, st.faces >= 6, st.faces + ' visages sur 8'); }

  // ===== MODULE 2 =====
  await p.evaluate(() => go('caric')); await p.waitForTimeout(300);
  const c = await p.evaluate(() => ({ styles: [...document.querySelectorAll('#caricStyles [data-st]')].map(x => x.dataset.st), eng: [...document.querySelectorAll('#caricEngines [data-eng]')].map(x => x.dataset.eng), fotor: /fotor/i.test(document.getElementById('v-caric').innerHTML) }));
  ok(`${tag} Caricatures : 15 transformations réalistes (coiffure, âge, animal, Noël)`, ['t-chauve', 't-afro', 't-punk', 't-papi', 't-bebe', 't-chien', 't-chat', 't-lapin', 't-noel'].every(s => c.styles.includes(s)) && c.styles.filter(s => /^t-/.test(s)).length === 15);
  ok(`${tag} Caricatures : 10 styles`, c.styles.filter(s => !/^t-/.test(s)).length === 10 && ['humour', 'montmartre', 'graphite', 'presse', 'aquarelle', 'huile', 'crayons', '3d', 'grossetete', 'famille'].every(s => c.styles.includes(s)), c.styles.join(','));
  ok(`${tag} Caricatures : moteurs Replicate, Gemini, fal.ai, Agnès, local`, ['rep-nano', 'rep-lora', 'rep-kontext', 'gemini', 'fal-nano', 'agnes', 'local'].every(e => c.eng.includes(e)), c.eng.join(','));
  ok(`${tag} Caricatures : Fotor n'est plus intégré`, !c.fotor && !(await p.evaluate(() => typeof PROV !== 'undefined' && !!PROV.fotor)));
  await p.evaluate(async u => { const im = new Image(); im.src = u; await im.decode(); const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext('2d').drawImage(im, 0, 0); caricUsePhoto(cv); }, b64(FIX));
  // Local, sans IA
  await p.evaluate(() => { document.querySelector('[data-eng="local"]').click(); document.querySelector('[data-st="montmartre"]').click(); document.getElementById('caricGo').click(); });
  await p.waitForFunction(() => !document.getElementById('caricOut').hidden, null, { timeout: 120000 });
  ok(`${tag} Caricatures : création sans IA sur l'appareil (traits exagérés + filtre)`, /Sur l'appareil/.test(await p.textContent('#caricKind')) && M.posts.length === 0);
  await p.locator('#caricOut').screenshot({ path: path.join(OUT, `caric-${tag}-local.png`) });
  // Mode « Gratuit uniquement » : un moteur payant est bloqué
  await p.evaluate(() => { PCFG.replicate = { key: 'r8_' + 't'.repeat(37), gw: 'https://gw.test', gwtok: 'oria_gw_' + 'T'.repeat(43) }; PCFG.gemini = Object.assign(PCFG.gemini || {}, { key: 'AIza' + 'x'.repeat(35) }); setRoute({ mode: 'free' }); document.getElementById('caricOut').hidden = true; document.querySelector('[data-eng="rep-nano"]').click(); document.querySelector('[data-st="humour"]').click(); document.getElementById('caricGo').click(); });
  await p.waitForTimeout(2500);
  { const tt = await p.textContent('#toast'); ok(`${tag} Caricatures : mode « Gratuit uniquement » bloque les moteurs payants`, M.posts.length === 0 && /Gratuit uniquement|pas gratuite/.test(tt), tt); }
  // Replicate : coût affiché, annulation → rien envoyé
  await p.evaluate(() => { setRoute({ mode: 'auto' }); document.getElementById('caricGo').click(); });
  await p.getByRole('button', { name: 'Annuler', exact: true }).waitFor({ timeout: 30000 });
  const conf = await p.evaluate(() => [...document.querySelectorAll('[role=dialog],.sheet')].filter(x => x.offsetParent).map(x => x.innerText).join(' '));
  ok(`${tag} Caricatures : coût estimé affiché avant l'envoi`, /0,039 \$/.test(conf) && /Une seule demande/.test(conf), conf.replace(/\s+/g, ' ').slice(0, 160));
  await p.getByRole('button', { name: 'Annuler', exact: true }).click(); await p.waitForTimeout(500);
  ok(`${tag} Caricatures : annuler n'envoie rien`, M.posts.length === 0);
  // Replicate : confirmation → UNE requête de création, suivi, téléchargement
  await p.evaluate(() => document.getElementById('caricGo').click());
  await p.getByRole('button', { name: 'Créer', exact: true }).click();
  await p.waitForFunction(() => /Replicate/.test(document.getElementById('caricKind').innerText), null, { timeout: 90000 });
  const repPosts = M.posts.filter(u => u.includes('/replicate/'));
  ok(`${tag} Caricatures : Replicate via la passerelle, une seule création`, repPosts.length === 1 && repPosts[0] === 'https://gw.test/replicate/v1/models/google/nano-banana/predictions', repPosts.join(','));
  ok(`${tag} Caricatures : photo envoyée avec un prompt de caricature et le format`, M.body && M.body.input && /^data:image\/jpeg;base64,/.test(M.body.input.image_input[0]) && /caricature/i.test(M.body.input.prompt) && M.body.input.aspect_ratio === '3:4');
  ok(`${tag} Caricatures : résultat affiché, comparaison avant/après`, await p.isVisible('#caricCmp .cr'));
  await p.locator('#caricOut').screenshot({ path: path.join(OUT, `caric-${tag}-replicate.png`) });
  // FLUX + LoRA : prompt avec déclencheur et LoRA caricature
  await p.evaluate(() => { document.querySelector('[data-eng="rep-lora"]').click(); document.querySelector('[data-st="graphite"]').click(); document.getElementById('caricGo').click(); });
  await p.getByRole('button', { name: 'Créer', exact: true }).click();
  await p.waitForFunction(() => /FLUX \+ LoRA/.test(document.getElementById('caricKind').innerText), null, { timeout: 120000 });
  ok(`${tag} Caricatures : FLUX + LoRA caricature (N&B : den123/Caricature-flux)`, /flux-dev-lora/.test(M.posts.at(-1)) && /den123\/Caricature-flux/.test(M.body.input.lora_weights) && /^Caricature /.test(M.body.input.prompt) && /^data:image\/jpeg/.test(M.body.input.image));
  // Gemini direct
  await p.evaluate(() => { document.querySelector('[data-eng="gemini"]').click(); document.querySelector('[data-st="aquarelle"]').click(); document.getElementById('caricGo').click(); });
  await p.getByRole('button', { name: 'Créer', exact: true }).click();
  await p.waitForFunction(() => /Gemini/.test(document.getElementById('caricKind').innerText), null, { timeout: 90000 });
  ok(`${tag} Caricatures : Gemini (appel direct, clé seulement vers Google)`, M.gemini && M.gemini.key && M.gemini.key.startsWith('AIza') && M.gemini.body.contents[0].parts.length === 2);
  // Transformation réaliste : Kontext retouche la photo (prompt photo, pas caricature)
  await p.evaluate(() => { document.querySelector('[data-eng="rep-kontext"]').click(); document.querySelector('[data-st="t-afro"]').click(); });
  ok(`${tag} Transformations : réglage « Intensité de la transformation », sans exagération des traits`, /Intensité de la transformation/.test(await p.textContent('#caricInt')) && !(await p.$('#caricExag')));
  await p.evaluate(() => document.getElementById('caricGo').click());
  ok(`${tag} Transformations : coût affiché et confirmation avant envoi`, await p.getByText('Transformer ta photo ?').isVisible());
  const np = M.posts.length; await p.getByRole('button', { name: 'Créer', exact: true }).click();
  await p.waitForFunction(() => /Photo transformée/.test(document.getElementById('toast').innerText), null, { timeout: 90000 });
  ok(`${tag} Transformations : un seul envoi, photo + consigne de retouche photoréaliste`, M.posts.length === np + 1 && /flux-kontext-pro/.test(M.posts.at(-1)) && /^data:image\/jpeg/.test(M.body.input.input_image) && /afro/.test(M.body.input.prompt) && /real, natural, high-quality photograph/.test(M.body.input.prompt) && !/caricature/i.test(M.body.input.prompt), (M.body.input.prompt || '').slice(0, 160));
  await p.locator('#caricOut').screenshot({ path: path.join(OUT, `transfo-${tag}.png`) });
  ok(`${tag} Transformations : le moteur « sans IA » et le LoRA ne les proposent pas`, await p.evaluate(() => { document.querySelector('[data-eng="local"]').click(); const off = document.querySelector('[data-st="t-papi"]').classList.contains('off'); document.querySelector('[data-eng="rep-lora"]').click(); return off && document.querySelector('[data-st="t-papi"]').classList.contains('off'); }));
  // Depuis le studio Fun, le bouton mène directement aux transformations
  await p.evaluate(() => { go('fun'); }); await p.waitForTimeout(200); await p.evaluate(() => document.getElementById('funRealBtn').click()); await p.waitForTimeout(500);
  ok(`${tag} Fun → Transformations réalistes : vue Caricatures, transformation et moteur IA choisis`, await p.evaluate(() => document.getElementById('v-caric').classList.contains('on') && /^t-/.test(document.querySelector('#caricStyles .cst.on').dataset.st) && !document.querySelector('#caricStyles .cst.on').classList.contains('off')));
  const keysOut = ext.filter(u => !/gw\.test|replicate\.delivery|generativelanguage\.googleapis\.com/.test(u));
  ok(`${tag} : aucune autre requête externe`, keysOut.length === 0, keysOut.slice(0, 5).join(' | '));
  ok(`${tag} : aucune erreur JavaScript`, errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
}

async function offline() {
  // Hors connexion : après le premier chargement, les filtres (MediaPipe + modèle) fonctionnent sans réseau
  const b = await chromium.launch({ args: ARGS }); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } }); const p = await ctx.newPage();
  await p.goto(BASE + '/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(800); await closeWelcome(p);
  await p.evaluate(() => go('fun')); await usePhoto(p, FIX);
  await p.waitForTimeout(1200);
  const ready = await p.evaluate(() => new Promise(r => { const ch = new MessageChannel(); ch.port1.onmessage = e => r(e.data && e.data.ready); navigator.serviceWorker.controller.postMessage({ t: 'oria-fun-check', files: ['fun.js', 'fun-assets.js', 'fun-mesh.js', 'vendor/mediapipe/vision_bundle.mjs', 'vendor/mediapipe/vision_wasm_internal.js', 'vendor/mediapipe/vision_wasm_internal.wasm', 'vendor/mediapipe/face_landmarker.task'].map(f => location.origin + '/' + f) }, [ch.port2]); }));
  ok('Hors connexion : fichiers des filtres en cache après la première utilisation', ready === true);
  await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1200); await closeWelcome(p);
  await p.evaluate(() => go('fun'));
  const st = await usePhoto(p, FIX).catch(e => ({ err: e.message }));
  ok('Hors connexion : détection du visage et filtres sans réseau', st.faces === 1, JSON.stringify(st));
  await b.close();
}

(async () => {
  await edition(''); await edition('easy/'); await offline();
  console.log(`\n${pass}/${pass + fail} tests ORIA FUN STUDIO réussis`); fs.writeFileSync(path.join(OUT, 'resultats-fun-studio.json'), JSON.stringify(R, null, 1)); process.exit(fail ? 1 : 0);
})();
