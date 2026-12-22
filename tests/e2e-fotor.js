/* ORIA 3.2 / EASY 4.1 — Caricature artiste Fotor : tests avec API Fotor SIMULÉE (aucun appel réel, aucun token).
   Lancement (depuis la racine) : python3 -m http.server 8765 --bind 127.0.0.1   puis   node tests/e2e-fotor.js [dossier-captures] */
const {chromium}=require('playwright');const BASE=process.env.BASE||'http://127.0.0.1:8765/';const OUT=process.argv[2]||'.';
const FIX=__dirname+'/fixtures/portrait-test.jpg';const fs=require('fs');const IMG=fs.readFileSync(FIX);
let ok=0,ko=0;const t=(c,m)=>{if(c){ok++;console.log('  ✓ '+m)}else{ko++;console.log('  ✗ '+m)}};
const KEY='fotor-cle-factice-de-test-0123456789';

async function run(b,edition){
  console.log('\n== '+edition.toUpperCase());
  const ctx=await b.newContext({viewport:{width:390,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const S={remaining:50,total:50,posts:[],polls:0,mode:'ok',auth:[],external:[]};
  await p.route('https://api-b.fotor.com/**',async r=>{const u=new URL(r.request().url());S.auth.push(r.request().headers()['authorization']||'');
    const cors={'access-control-allow-origin':'*'};
    if(u.pathname==='/v1/credits')return r.fulfill({headers:cors,json:{code:'000',msg:'success',data:{businessId:'',total:S.total,remaining:S.remaining}}});
    if(u.pathname.startsWith('/v1/aiart/imagegeneration/')){S.posts.push({model:u.pathname.split('/').pop(),body:JSON.parse(r.request().postData())});S.polls=0;
      return r.fulfill({headers:cors,json:{code:'000',msg:'success',data:{taskId:'task'+S.posts.length}}})}
    if(u.pathname.startsWith('/v1/aiart/tasks/')){S.polls++;
      if(S.mode==='fail')return r.fulfill({headers:cors,json:{code:'000',data:{taskId:'x',status:2,msg:'test'}}});
      if(S.polls<2)return r.fulfill({headers:cors,json:{code:'000',data:{taskId:'x',status:0}}});
      S.remaining-=S.posts[S.posts.length-1].model==='gemini-2.5-flash-image'?5:15;
      return r.fulfill({headers:cors,json:{code:'000',data:{taskId:'x',status:1,resultUrl:'https://resultat-fotor.test/caricature.jpg'}}})}
    r.fulfill({status:404,headers:cors,body:'{}'})});
  await p.route('https://resultat-fotor.test/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*','content-type':'image/jpeg'},body:IMG}));
  p.on('request',r=>{const u=r.url();if(!/^(http:\/\/127\.0\.0\.1|data:|blob:|https:\/\/api-b\.fotor\.com|https:\/\/resultat-fotor\.test)/.test(u))S.external.push(u)});
  await p.goto(BASE+(edition==='easy'?'easy/':'')+'?v=caric');await p.waitForTimeout(1200);
  const no=await p.$('#sNo');if(no&&await no.isVisible()){await no.click();await p.waitForTimeout(300)}
  await p.evaluate(()=>{if(typeof openModule==='function')openModule('caric');else go('caric')});await p.waitForTimeout(400);
  t(await p.isVisible('#v-caric'),'module Caricature ouvert');
  t((await p.textContent('#caricMode')).includes('Caricature artiste'),'mode « Caricature artiste » proposé (avec IA Agnès et Filtres photo)');
  const nS=await p.$$eval('#caricStyles [data-fst]',x=>x.map(e=>e.textContent.trim()));t(nS.length===11,'11 styles Fotor : '+nS.map(s=>s.split(/\s{2,}/)[0]).join(', ').slice(0,200));
  t(await p.$$eval('#caricStyles [data-fst] svg',x=>x.length)===11,'aperçu visuel pour chaque style');
  t((await p.textContent('#caricInt')).match(/Légère.*Prononcée.*Extrême/s)!==null,'3 niveaux : Légère, Prononcée, Extrême');
  t(await p.isVisible('#fotorKeyIn'),'sans clé : champ « Ta clé API Fotor »');t(await p.$eval('#caricGo',b=>b.disabled),'sans clé : bouton Créer désactivé');
  await p.fill('#fotorKeyIn',KEY);await p.click('#fotorKeySave');await p.waitForTimeout(1200);
  t(await p.isVisible('#caricFQ'),'clé enregistrée : choix de qualité affiché');
  const ls=await p.evaluate(()=>JSON.stringify(localStorage));t(!ls.includes(KEY),'la clé n\'est pas en clair dans le stockage (coffre chiffré)');
  t(S.auth.some(a=>a==='Bearer '+KEY),'clé envoyée à Fotor seulement en « Authorization: Bearer »');
  await p.setInputFiles('#caricFile',FIX);await p.waitForTimeout(800);
  // 1) Annulation : aucune création envoyée
  await p.click('[data-fst=montmartre]');await p.click('#caricGo');await p.waitForSelector('#sheet.on',{timeout:8000});
  const txt=await p.textContent('#sheet');t(/15 tokens/.test(txt)&&/Il t'en reste\s*50/.test(txt),'confirmation : coût 15 tokens et solde 50 affichés');
  await p.click('#sNo');await p.waitForTimeout(500);t(S.posts.length===0,'annulation : aucune création envoyée');
  // 2) Création A4, Montmartre, Prononcée
  await p.click('#caricGo');await p.waitForSelector('#sheet.on');await p.click('#sYes');
  await p.waitForSelector('#caricOut:not([hidden])',{timeout:30000});await p.waitForTimeout(800);
  const P=S.posts[0];t(S.posts.length===1,'une seule création envoyée');
  t(P&&P.model==='gemini-3-pro-image-preview'&&P.body.width===1792&&P.body.height===2400,'A4 : Gemini 3 Pro Image 1792 × 2400 (3:4)');
  t(P&&/Montmartre/.test(P.body.content[0].text)&&/STRONG caricature/.test(P.body.content[0].text)&&!/flattering\./.test(P.body.content[0].text.split('STRONG')[0]),'consigne : style Montmartre + exagération prononcée');
  t(P&&P.body.content[1].type==='image_url'&&/^data:image\/jpeg;base64,/.test(P.body.content[1].url),'photo envoyée en base64 (data URI)');
  t((await p.textContent('#caricKind')).includes('Fotor'),'résultat marqué « Caricature artiste · Fotor »');
  await p.waitForFunction(()=>/A4 : \d+ ppp/.test(document.querySelector('#caricRes').textContent),null,{timeout:5000}).then(()=>t(true,'résolution d\'impression A4/A3 affichée')).catch(()=>t(false,'résolution d\'impression'));
  const g=await p.evaluate(async()=>(await dbAll()).filter(i=>i.caric==='fotor').length);t(g===1,'caricature gardée dans les créations');
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:8000}).catch(()=>null),p.click('[data-ca=png]')]);t(dl&&/\.png$/.test(dl.suggestedFilename()),'export PNG : '+(dl&&dl.suggestedFilename()));
  await p.screenshot({path:OUT+'/fotor-'+edition+'-resultat.png',fullPage:true});
  // 3) Solde insuffisant : bloqué avant envoi
  S.remaining=3;await p.click('[data-ca=again]');await p.click('#caricGo');await p.waitForTimeout(1200);t(S.posts.length===1&&!(await p.isVisible('#sheet.on')),'solde insuffisant : rien n\'est envoyé');
  // 4) Essai rapide + Couple et famille avec 2 photos en plus + Extrême
  S.remaining=50;await p.click('#caricFQ button:nth-child(1)');await p.click('[data-fst=famille]');await p.setInputFiles('#caricMore',[FIX,FIX]);await p.waitForTimeout(800);
  await p.click('#caricFLv button:nth-child(3)');await p.click('#caricGo');await p.waitForSelector('#sheet.on');await p.click('#sYes');
  await p.waitForFunction(n=>document.querySelector('#caricOut')&&!document.querySelector('#caricOut').hidden,null,{timeout:30000});await p.waitForTimeout(1500);
  const F=S.posts[1];t(F&&F.model==='gemini-2.5-flash-image'&&F.body.width===864,'essai rapide : Gemini 2.5 Flash Image 864 × 1184 (5 tokens)');
  t(F&&F.body.content.filter(c=>c.type==='image_url').length===3&&/3 reference photos/.test(F.body.content[0].text),'couple et famille : 3 photos envoyées ensemble');
  t(F&&/EXTREME/.test(F.body.content[0].text),'exagération extrême transmise');
  // 5) Échec Fotor : message, aucune relance
  S.mode='fail';await p.click('[data-ca=again]');await p.click('[data-fst=graphite]');await p.click('#caricGo');await p.waitForSelector('#sheet.on');await p.click('#sYes');await p.waitForTimeout(6000);
  t(S.posts.length===3,'échec : une seule demande, jamais relancée automatiquement ('+S.posts.length+' au total)');
  // 6) Double clic
  S.mode='ok';await p.click('#caricGo');await p.waitForSelector('#sheet.on');await p.dblclick('#sYes').catch(()=>{});await p.waitForTimeout(500);await p.click('#caricGo').catch(()=>{});await p.waitForTimeout(6000);
  t(S.posts.length===4,'double clic : une seule création ('+S.posts.length+' au total)');
  // 7) Autres modes toujours là
  if(await p.isVisible('#sheet.on'))await p.click('#sNo');
  const vis=await p.isVisible('#v-caric');if(!vis){await p.evaluate(()=>{if(typeof openModule==='function')openModule('caric');else go('caric')})}
  await p.click('#caricMode button:nth-child(3)');await p.waitForTimeout(300);t(await p.$$eval('#caricStyles [data-st]',x=>x.length)===9,'mode « Filtres photo » conservé');
  await p.click('#caricMode button:nth-child(2)');await p.waitForTimeout(300);t((await p.textContent('#caricInfo')).includes('Agnès'),'mode « IA Agnès » conservé');
  await p.click('#caricMode button:nth-child(1)');
  t(S.external.length===0,'aucune autre adresse externe contactée '+S.external.slice(0,2).join(' '));
  t(errs.length===0,'aucune erreur JavaScript '+errs.slice(0,2).join(' | '));
  await p.setViewportSize({width:360,height:780});await p.waitForTimeout(300);t(await p.evaluate(()=>document.documentElement.scrollWidth)<=361,'360 px sans débordement');
  await p.screenshot({path:OUT+'/fotor-'+edition+'-mobile.png'});
  await ctx.close();
}
(async()=>{const b=await chromium.launch();try{await run(b,'pro');await run(b,'easy')}finally{await b.close()}
  console.log(`\n${ok}/${ok+ko} tests Fotor réussis`);process.exit(ko?1:0)})();
