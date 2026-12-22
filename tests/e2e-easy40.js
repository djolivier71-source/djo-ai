/* ORIA EASY 4.0 — Portrait Studio intégré : tests (Chromium, serveur local wrangler pages dev).
   Usage : node tests/e2e-easy40.js http://127.0.0.1:8790 [dossier-captures] */
const {chromium}=require('playwright');const BASE=process.argv[2]||'http://127.0.0.1:8790';const OUT=process.argv[3]||'.';
const FIX=__dirname+'/fixtures/portrait-test.jpg';let ok=0,ko=0;const t=(c,m)=>{if(c){ok++;console.log('  ✓ '+m)}else{ko++;console.log('  ✗ '+m)}};
(async()=>{const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();const errs=[],ext=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>{const u=r.url();if(!u.startsWith(BASE)&&!u.startsWith('data:')&&!u.startsWith('blob:'))ext.push(u)});
 console.log('Accueil EASY');
 await p.goto(BASE+'/easy/');await p.evaluate(()=>{localStorage.setItem('oe_test_conserve','oui')});await p.reload();await p.waitForTimeout(1500);
 const no=await p.$('#sNo');if(no&&await no.isVisible())await no.click();await p.waitForTimeout(300);
 t(await p.isVisible('a.estudio'),'carte Portrait Studio visible');
 t((await p.textContent('.ed')).includes('EASY 4.1'),'badge EASY 4.1');
 for(const m of ['chat','image','video','caric','gallery'])t(!!(await p.$(`[data-emod=${m}]`)),'module en ligne conservé : '+m);
 await p.screenshot({path:OUT+'/easy40-accueil.png'});
 console.log('Studio');
 await p.click('a.estudio');await p.waitForURL(/\/easy\/studio\/$/);await p.waitForTimeout(1500);
 t(await p.isVisible('.easy-back'),'bouton retour ORIA EASY');
 await p.waitForFunction(()=>/Prêt hors ligne/.test(document.querySelector('#offlineBanner').textContent),null,{timeout:20000}).then(()=>t(true,'« Prêt hors ligne » confirmé par le service worker')).catch(async()=>t(false,'prêt hors ligne : '+await p.textContent('#offlineBanner')));
 t(await p.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length===1),'un seul service worker (celui d\'EASY)');
 console.log('Mode avion');
 await ctx.setOffline(true);await p.reload();await p.waitForTimeout(1500);
 t(await p.isVisible('#preview'),'Studio rouvert hors connexion');
 await p.setInputFiles('#photoFile',FIX);await p.waitForTimeout(1500);
 t((await p.textContent('#fileName')).includes('portrait-test'),'photo importée hors connexion');
 const cards=await p.$$('#simpleCards > *');t(cards.length>=6,'rendus simples : '+cards.length);await cards[4].click();await p.waitForTimeout(800);
 const px=await p.evaluate(()=>{const c=document.querySelector('#preview');const d=c.getContext('2d').getImageData(c.width/2,c.height/3,1,1).data;return [...d].slice(0,3).join(',')});t(px!=='0,0,0','aperçu rendu ('+px+')');
 await p.click('#modeExpert');await p.waitForTimeout(400);t(await p.isVisible('.inspector'),'mode Expert disponible');
 await p.click('[data-page=presets]');await p.waitForTimeout(800);const nP=await p.$$eval('#presets button, #presets .preset, #presets article',x=>x.length);t(nP>0,'collections affichées : '+nP);
 await p.click('[data-page=studio]');await p.click('#modeSimple');await p.click('#exportTop');await p.waitForTimeout(2500);
 await p.click('[data-page=gallery]');await p.waitForTimeout(1200);const g=await p.textContent('#gallery');t(/[1-9]\d* portrait/.test(g),'export enregistré dans Mes portraits : '+(g.match(/\d+ portraits? enregistr\S+/)||'?'));
 await p.click('[data-page=identity]');await p.waitForTimeout(500);t(await p.isVisible('#identity'),'photo d\'identité disponible');
 await p.screenshot({path:OUT+'/easy40-studio-avion.png'});
 await p.click('.easy-back');await p.waitForTimeout(1500);t(await p.isVisible('a.estudio'),'retour à EASY hors connexion');
 t(await p.evaluate(()=>localStorage.getItem('oe_test_conserve'))==='oui','données EASY conservées');
 await ctx.setOffline(false);
 console.log('Responsive');
 for(const [w,h] of [[360,740],[768,1024],[1440,900]]){await p.setViewportSize({width:w,height:h});await p.goto(BASE+'/easy/studio/');await p.waitForTimeout(800);
  const sw=await p.evaluate(()=>document.documentElement.scrollWidth);t(sw<=w+1,`Studio ${w}px sans débordement (${sw})`);if(w===768)await p.screenshot({path:OUT+'/easy40-studio-tablette.png'})}
 console.log('ORIA PRO inchangé');
 await p.goto(BASE+'/');await p.waitForTimeout(1500);
 if(/\/easy\/$/.test(p.url()))t(true,'site du pack EASY : la racine redirige vers /easy/ (PRO absent)');
 else{t(!(await p.$('a.estudio')),'pas de Portrait Studio dans PRO');t((await p.textContent('.ed')).includes('PRO 3.2'),'PRO 3.2 (moteur commun)')}
 t(ext.length===0,'aucune requête vers une autre origine '+ext.slice(0,3).join(', '));t(errs.length===0,'aucune erreur JavaScript '+errs.slice(0,3).join(' | '));
 console.log(`\n${ok} réussis, ${ko} échoués`);await b.close();process.exit(ko?1:0)})();
