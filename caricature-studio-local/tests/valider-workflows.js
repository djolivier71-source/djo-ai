/* Validation des workflows DJ.O dans un vrai ComfyUI (interface + serveur), sans génération réelle.
   Usage : node valider-workflows.js http://127.0.0.1:8188 dossier-workflows dossier-captures */
const {chromium} = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.argv[2] || 'http://127.0.0.1:8188'; const DIR = process.argv[3]; const OUT = process.argv[4] || '.';
let ok = 0, ko = 0; const t = (c, m) => { if (c) { ok++; console.log('  ✓ ' + m) } else { ko++; console.log('  ✗ ' + m) } };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 1900, height: 1250}});
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE); await p.waitForFunction(() => window.app && window.app.graph && window.LiteGraph, null, {timeout: 60000});
  await p.waitForTimeout(2500);
  for (const f of fs.readdirSync(DIR).filter(x => x.endsWith('.json'))) {
    console.log('\n== ' + f);
    const wf = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    const types = [...new Set(wf.nodes.map(n => n.type))];
    const absents = await p.evaluate(ts => ts.filter(x => !LiteGraph.registered_node_types[x]), types);
    t(absents.length === 0, 'tous les types de nodes existent (' + types.length + ')' + (absents.length ? ' — absents : ' + absents : ''));
    await p.evaluate(async w => { await window.app.loadGraphData(w, true, true, 'test'); }, wf); await p.waitForTimeout(1500);
    const n = await p.evaluate(() => window.app.graph._nodes.length); t(n === wf.nodes.length, 'chargé dans l\'interface : ' + n + ' nodes');
    const r = await p.evaluate(async () => { const x = await window.app.graphToPrompt(); return x.output; });
    const id = typ => Object.keys(r).find(k => r[k].class_type === typ);
    const reg = id('DJOCaricatureCouleur') || id('DJOCaricatureNoirBlanc'); const ks = r[id('KSampler')];
    t(reg && Object.keys(r).length === wf.nodes.length - 1, 'prompt API : ' + Object.keys(r).length + ' nodes (la note est exclue)');
    t(JSON.stringify(ks.inputs.steps) === JSON.stringify([reg, 3]) && JSON.stringify(ks.inputs.denoise) === JSON.stringify([reg, 4]), 'KSampler : étapes et denoise pilotés par les RÉGLAGES');
    const ap = r[id('ApplyPulidFlux')];
    t(JSON.stringify(ap.inputs.weight) === JSON.stringify([reg, 6]) && JSON.stringify(ap.inputs.end_at) === JSON.stringify([reg, 7]) && ap.inputs.start_at === 0, 'PuLID : poids et fin pilotés, début 0');
    t(Array.isArray(ap.inputs.model) && r[ap.inputs.model[0]].class_type === 'LoraLoaderModelOnly', 'chaîne modèle : FLUX → LoRA → PuLID → KSampler');
    const lo = r[id('LoraLoaderModelOnly')]; t(JSON.stringify(lo.inputs.strength_model) === JSON.stringify([reg, 5]), 'force du LoRA pilotée par les RÉGLAGES');
    const te = r[id('CLIPTextEncode')]; t(JSON.stringify(te.inputs.text) === JSON.stringify([reg, 0]), 'consigne artistique automatique');
    const sc = r[id('ImageScale')]; t(JSON.stringify(sc.inputs.width) === JSON.stringify([reg, 1]) && JSON.stringify(sc.inputs.height) === JSON.stringify([reg, 2]), 'taille pilotée par le profil');
    t(r[id('DJOEnregistrerCaricature')] && r[id('DJOAgrandirImpression')], 'agrandissement + enregistrement PNG/JPEG présents');
    const ex = r[id('DJOExagererVisage')];
    t(ex && JSON.stringify(sc.inputs.image) === JSON.stringify([id('DJOExagererVisage'), 0]) && JSON.stringify(ex.inputs.force_traits) === JSON.stringify([reg, 12]) && JSON.stringify(ex.inputs.grosse_tete) === JSON.stringify([reg, 13]), 'photo exagérée (V1.4) → cadrage → dessin, forces pilotées par les RÉGLAGES');
    t(JSON.stringify(ap.inputs.image) === JSON.stringify([id('LoadImage'), 0]), 'PuLID reçoit la photo d\'origine (identité non déformée)');
    // Validation serveur (types, connexions, noms de fichiers) : la file est vidée juste après
    const res = await p.evaluate(async o => { const q = await fetch('/prompt', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({prompt: o, client_id: 'djo-test'})}); return {s: q.status, j: await q.json()} }, r);
    t(res.s === 200 && res.j.prompt_id && Object.keys(res.j.node_errors || {}).length === 0, 'validation du serveur ComfyUI : ' + (res.s === 200 ? 'acceptée' : JSON.stringify(res.j).slice(0, 400)));
    await p.evaluate(async () => { await fetch('/interrupt', {method: 'POST'}); await fetch('/queue', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({clear: true})}) });
    await p.waitForTimeout(800);
    await p.evaluate(() => { window.app.canvas.ds.scale = 0.62; window.app.canvas.ds.offset = [20, 30]; window.app.graph.setDirtyCanvas(true, true) });
    await p.waitForTimeout(800); await p.screenshot({path: path.join(OUT, f.replace('.json', '.png'))});
  }
  t(errs.length === 0, 'aucune erreur JavaScript ' + errs.slice(0, 2).join(' | '));
  await b.close(); console.log(`\n${ok}/${ok + ko} vérifications réussies`); process.exit(ko ? 1 : 0);
})();
