// ORIA PRO 3.4 / ORIA EASY 4.3 — affichage sur les formats d'appareils demandés (ÉMULATION Chromium : tailles d'écran,
// densité, tactile, agent utilisateur). Ce n'est PAS un essai sur un vrai appareil : Safari (iPhone, iPad) n'est pas testé ici.
// Pour chaque appareil : accueil, Mes fournisseurs API (fiche ouverte), ORIA FUN STUDIO, Caricatures IA ;
// vérifie l'absence de débordement horizontal, des boutons assez grands et l'absence d'erreur JavaScript.
// Lancement : python3 -m http.server 8765  puis  node tests/e2e-appareils-finale.js [BASE] [dossier des captures]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const BASE = (process.argv[2] || 'http://localhost:8765').replace(/\/$/, '');
const OUT = process.argv[3] || path.join(os.tmpdir(), 'oria-appareils'); fs.mkdirSync(OUT, { recursive: true });
const DEV = [
  ['Windows (ordinateur 1366×768)', { viewport: { width: 1366, height: 768 } }],
  ['Windows (grand écran 1920×1080)', { viewport: { width: 1920, height: 1080 } }],
  ['Android (Pixel 7)', devices['Pixel 7']],
  ['Android (Galaxy S9+)', devices['Galaxy S9+']],
  ['Samsung Galaxy Z Fold 6 (fermé)', devices['Galaxy Z Fold 6 Cover']],
  ['Samsung Galaxy Z Fold 6 (ouvert)', devices['Galaxy Z Fold 6']],
  ['Tablette Android (Galaxy Tab S9)', devices['Galaxy Tab S9']],
  ['iPhone 15 (format)', devices['iPhone 15']],
  ['iPad Pro 11 (format)', devices['iPad Pro 11']],
  ['iPad Mini (format)', devices['iPad Mini']]
];
let pass = 0, fail = 0; const R = [];
const ok = (n, c, i = '') => { R.push({ n, ok: !!c, i }); c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (i && !c ? ' — ' + i : '')); };
async function closeWelcome(p) { for (let i = 0; i < 4; i++) { const b = await p.$('#sNo'); if (b && await b.isVisible()) { await b.click(); await p.waitForTimeout(250); } else break; } }
const check = p => p.evaluate(() => {
  const v = document.querySelector('.view.on') || document.body; const W = document.documentElement.clientWidth;
  const over = [...v.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 2 && getComputedStyle(e).position !== 'fixed' && !e.closest('.chips,.funcats,.seg,.tabs,[style*="overflow"]'); }).map(e => e.tagName + '.' + e.className).slice(0, 3);
  const small = [...v.querySelectorAll('button,a.btn,a.mini')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 30 && e.offsetParent; }).map(e => (e.innerText || e.getAttribute('aria-label') || '').slice(0, 20)).slice(0, 3);
  return { over, small, sw: document.documentElement.scrollWidth, W };
});

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, d] of DEV) for (const ed of ['', 'easy/']) {
    const tag = (ed ? 'EASY' : 'PRO') + ' · ' + name;
    const ctx = await b.newContext({ ...d }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname === 'localhost' ? r.continue() : r.fulfill({ status: 404, body: '' }); });
    await p.goto(BASE + '/' + ed); await p.waitForTimeout(1200); await closeWelcome(p);
    const res = {};
    res.home = await check(p);
    await p.evaluate(() => go('providers')); await p.waitForTimeout(300);
    await p.evaluate(() => { const c = document.querySelector('.pcard[data-pid="cloudflare"] [data-pa="toggle"]'); if (c) c.click(); }); await p.waitForTimeout(250);
    res.prov = await check(p);
    const slug = (ed ? 'easy-' : 'pro-') + name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase();
    await p.screenshot({ path: path.join(OUT, slug + '-fournisseurs.png') });
    await p.evaluate(() => go('fun')); await p.waitForTimeout(300); res.fun = await check(p);
    await p.evaluate(() => go('caric')); await p.waitForTimeout(300); res.caric = await check(p);
    const over = Object.entries(res).filter(([k, v]) => v.over.length || v.sw > v.W + 2).map(([k, v]) => k + ':' + v.over.join(',') + ' sw' + v.sw + '/' + v.W);
    ok(`${tag} : aucun débordement horizontal (accueil, fournisseurs, Fun, Caricatures)`, over.length === 0, over.join(' | '));
    const small = Object.entries(res).filter(([k, v]) => v.small.length).map(([k, v]) => k + ':' + v.small.join(','));
    ok(`${tag} : boutons d'au moins 30 px de haut`, small.length === 0, small.join(' | '));
    ok(`${tag} : aucune erreur JavaScript`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(`\n${pass}/${pass + fail} tests d'affichage réussis`);
  fs.writeFileSync(path.join(OUT, 'resultats-appareils.json'), JSON.stringify(R, null, 1)); process.exit(fail ? 1 : 0);
})();
