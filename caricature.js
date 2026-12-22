/* ORIA 3.2 — Caricature & portrait artistique (commun PRO et EASY).
   Trois modes clairement distincts :
   - « Caricature artiste » (par défaut) : FOTOR OpenAPI, avec la clé Fotor de CHAQUE utilisateur.
     POST https://api-b.fotor.com/v1/aiart/imagegeneration/{modèle} (photo en data URI base64, usage documenté
     « For Serverless Clients »), puis GET /v1/aiart/tasks/{taskId}. Même format que le SDK officiel fotor-ai/fotor-sdk (MIT).
     Solde lu gratuitement (GET /v1/credits) et coût en tokens affiché AVANT chaque création ; une seule requête,
     jamais relancée automatiquement.
   - « Sur mon appareil » : FILTRES ARTISTIQUES locaux (Canvas 2D), sans clé, sans envoi, hors connexion.
     Ce ne sont PAS des caricatures : aucun trait du visage n'est déformé (pas de détection de visage locale fiable).
   - « Caricature IA » : Agnès Image (/v1/images/generations avec la photo dans extra_body.image, en data URI,
     usage documenté par Agnès). Un seul fournisseur, jamais d'envoi automatique ailleurs, confirmation et tarif avant envoi. */
'use strict';
(function(){
if(!document.getElementById('v-caric'))return;

const CARIC_STYLES=[
  {id:'graphite',name:'Crayon graphite',ic:'edit',local:true,
   ai:'a realistic graphite pencil drawing on white paper, fine hatching, soft shading, visible pencil strokes'},
  {id:'aquarelle',name:'Aquarelle',ic:'palette',local:true,
   ai:'a delicate watercolor painting, soft washes, pigment blooms, white paper showing through, loose brushwork'},
  {id:'huile',name:'Peinture à l\'huile',ic:'sparkles',local:true,localName:'Peinture stylisée',
   ai:'a classical oil painting on canvas, rich impasto brushstrokes, warm glazing, museum portrait lighting'},
  {id:'couleur',name:'Crayons de couleur',ic:'edit',local:true,
   ai:'a colored pencil drawing, layered pencil strokes, textured paper, vivid but soft colors'},
  {id:'encre',name:'Encre de Chine',ic:'doc',local:true,
   ai:'a black India ink drawing, bold brush and pen lines, cross-hatching, high contrast black on white'},
  {id:'3d',name:'Caricature 3D',ic:'user',local:false,
   ai:'a polished 3D cartoon caricature render, big expressive head, smooth stylized materials, studio lighting, Pixar-like quality'},
  {id:'popart',name:'Pop Art',ic:'zap',local:true,
   ai:'a bold pop art portrait, flat saturated colors, thick black outlines, halftone dots, comic book style'},
  {id:'fusain',name:'Fusain',ic:'edit',local:true,
   ai:'an expressive charcoal drawing, deep smudged blacks, rough paper grain, dramatic contrast'},
  {id:'montmartre',name:'Caricature Montmartre',ic:'palette',local:false,
   ai:'a classic Montmartre street-artist caricature, quick confident marker and pastel lines on cream paper, big head on small body, playful and flattering'}
];
const LEVELS=[['leger','Léger',25],['moyen','Moyen',55],['prononce','Prononcé',85]];
const FORMATS=[['portrait','Portrait','3:4',3/4],['carre','Carré','1:1',1],['paysage','Paysage','4:3',4/3]];
const MAXPX=1400;

/* ---------- Fotor : styles, intensités, qualités ---------- */
const FOTOR_STYLES=[
  {id:'feutre',name:'Feutres',sub:'Dessin aux marqueurs',bg:'#f2b33d',ink:'#2a1a10',fill:'#f6c9a8',hair:'#7a4a24',
   p:'hand-drawn caricature illustration made with alcohol markers and a fine black ink liner: bold confident outlines, flat vivid marker colours with visible marker streaks, solid warm mustard-yellow background'},
  {id:'crayons',name:'Crayons de couleur',sub:'Doux et coloré',bg:'#f4efe2',ink:'#8a5a3c',fill:'#f7cdb5',hair:'#e8c15a',
   p:'colored pencil caricature drawing on cream textured drawing paper: layered soft coloured-pencil strokes, rosy cheeks, gentle hatching, visible paper grain, plain paper background'},
  {id:'graphite',name:'Crayon graphite',sub:'Noir et blanc',bg:'#f1f1ef',ink:'#222',fill:'#fafafa',hair:'#555',mono:true,
   p:'black and white graphite pencil caricature on white drawing paper: precise contour lines, fine cross-hatching and stippling, smudged shading, classic editorial caricature drawing'},
  {id:'montmartre',name:'Montmartre',sub:'Caricaturiste de rue',bg:'#efe3c8',ink:'#3a2a1a',fill:'#f3d2b3',hair:'#5a3a22',
   p:'traditional Montmartre street-artist caricature as drawn on Place du Tertre in Paris: quick confident charcoal and conté crayon lines with light touches of pastel colour on cream paper, big head on a small loosely sketched body, unfinished sketchy edges, artist sketchbook feel'},
  {id:'humour',name:'Humoristique',sub:'Traits très exagérés',bg:'#eadfcf',ink:'#3b2618',fill:'#e9b48c',hair:'#4a2c18',
   p:'humorous painted caricature by a professional caricature artist: polished realistic digital painting, huge expressive toothy grin, strongly exaggerated jaw, chin, nose and smile, soft studio lighting, plain warm beige background'},
  {id:'3d',name:'3D grosse tête',sub:'Petit corps',bg:'#3aa6dd',ink:'#1b3550',fill:'#f2b48f',hair:'#7a4a24',
   p:'3D cartoon caricature character render: oversized head on a small body, big expressive eyes, glossy stylized skin and materials, Pixar-quality 3D animation look, soft studio lighting, plain vivid blue background, upper body visible'},
  {id:'famille',name:'Couple et famille',sub:'Plusieurs personnes',bg:'#f4efe2',ink:'#6a4a34',fill:'#f6c9a8',hair:'#c99a3a',multi:true,
   p:'colored pencil caricature of ALL the people from the reference photo(s) together in one picture, side by side like a couple or family portrait, every person keeping his or her own likeness, cream paper background'},
  {id:'aquarelle',name:'Aquarelle',sub:'Lavis et encre',bg:'#fbfbf7',ink:'#1d1d2b',fill:'#f7b58a',hair:'#3b6fd6',
   p:'watercolor and ink caricature: loose vibrant watercolor washes (warm orange skin tones, splashes of blue, violet and teal), pigment blooms and small paint splatters, expressive black ink linework, white cold-press watercolor paper'},
  {id:'huile',name:'Peinture à l\'huile',sub:'Toile et pinceau',bg:'#5b3b26',ink:'#2a160a',fill:'#d99a6c',hair:'#2a160a',
   p:'oil painting caricature on canvas: rich visible impasto brushstrokes, warm glazes, classical museum portrait lighting, painterly textures'},
  {id:'vintage',name:'Vintage',sub:'Sépia rétro',bg:'#8a7660',ink:'#2b2118',fill:'#d8c7ad',hair:'#efe6d6',mono:true,
   p:'vintage sepia caricature: big head with huge eyes, retro 1950s glamour styling, monochrome brown and cream tones, soft vignette, old photograph paper texture'},
  {id:'popart',name:'Pop art BD',sub:'Bande dessinée',bg:'#ffd200',ink:'#111',fill:'#f4a46a',hair:'#111',pop:true,
   p:'pop art comic book caricature: thick black outlines, Ben-Day halftone dots, bright primary colours, comic explosion burst background'}
];
const FOTOR_LEVELS=[
  ['legere','Légère','LIGHT caricature exaggeration: head about 1.3 times normal size, the most distinctive features gently emphasised (about 20 percent), charming and flattering.'],
  ['prononcee','Prononcée','STRONG caricature exaggeration: big head about twice the normal size on a small body, the most distinctive features (nose, chin, smile, eyebrows, ears, hairline) enlarged by about 50 percent, broad humorous expression.'],
  ['extreme','Extrême','EXTREME caricature exaggeration: enormous head about three times normal size on a tiny body, wildly exaggerated distinctive features, rubbery comic proportions, very funny but still kind.']
];
// Coûts et tailles : tableaux de la documentation Fotor « Image Generation API » (consultée le 22/12/2026)
const FOTOR_Q=[
  {id:'rapide',name:'Essai rapide',model:'gemini-2.5-flash-image',tokens:5,res:'1K',sizes:{'3:4':[864,1184],'1:1':[1024,1024],'4:3':[1184,864]},use:'écran, essais'},
  {id:'a4',name:'Haute qualité A4',model:'gemini-3-pro-image-preview',tokens:15,res:'2K',sizes:{'3:4':[1792,2400],'1:1':[2048,2048],'4:3':[2400,1792]},use:'impression A4'},
  {id:'a3',name:'Impression A3',model:'gemini-3-pro-image-preview',tokens:30,res:'4K',sizes:{'3:4':[3584,4800],'1:1':[4096,4096],'4:3':[4800,3584]},use:'impression A3 et A4'}
];
const FOTOR_BASE='https://api-b.fotor.com';
const easy=EDITION==='easy';

let photo=null;        // HTMLImageElement de la photo d'origine
let photoData='';      // data URL réduite (pour l'IA)
let style=store.get('caricStyle','graphite'),fmt=store.get('caricFmt','portrait'),mode=store.get('caricMode','fotor');
let fStyle=store.get('fotorStyle','montmartre'),fLevel=store.get('fotorLevel','prononcee'),fQ=store.get('fotorQ','a4');
let morePhotos=[];     // photos supplémentaires (style Couple et famille), data URL réduites
let fotorBal=null;     // dernier solde lu {remaining,total,t}
let level=store.get('caricLevel','moyen'),intensity=+store.get('caricInt',55)||55;
let result=null;       // {blob,url,kind:'local'|'ai',style}
let busy=false;

const $c=s=>document.querySelector(s);
const styleOf=id=>CARIC_STYLES.find(s=>s.id===id)||CARIC_STYLES[0];
const agnesEng=()=>(typeof IMG_ENGINES!=='undefined'?IMG_ENGINES:[]).find(e=>e.pid==='agnes')||null;
const aiReady=()=>typeof KEYS!=='undefined'&&KEYS.length>0;
function curIntensity(){return easy?(LEVELS.find(l=>l[0]===level)||LEVELS[1])[2]:intensity}

/* ---------- Fotor : client (navigateur, CORS ouvert par Fotor) ---------- */
const fStyleOf=id=>FOTOR_STYLES.find(s=>s.id===id)||FOTOR_STYLES[0];
const fQOf=id=>FOTOR_Q.find(q=>q.id===id)||FOTOR_Q[1];
const fotorKey=()=>typeof pcfg==='function'?(pcfg('fotor').key||''):'';
const fotorReady=()=>!!fotorKey();
function fotorErr(status,msg){
  const m=String(msg||'');
  if(status===401||status===403)return 'Clé Fotor refusée. Vérifie-la (developers.fotor.com → Settings → API Key Management).';
  if(status===402||/token|credit|balance|insufficient/i.test(m))return 'Tokens Fotor insuffisants : recharge ton compte Fotor. Rien n\'a été facturé.';
  if(status===429)return 'Fotor reçoit trop de demandes : réessaie dans une minute.';
  if(status>=500)return 'Fotor est momentanément indisponible (erreur '+status+'). Réessaie plus tard.';
  return 'Fotor a refusé la demande'+(m?' : '+(typeof redact==='function'?redact(m):m).slice(0,160):'.');
}
async function fotorFetch(path,{method='GET',body,ms=30000}={}){
  const key=fotorKey();if(!key)throw new Error('Ajoute d\'abord ta clé API Fotor.');
  const h={Accept:'application/json',Authorization:'Bearer '+key};if(body)h['Content-Type']='application/json';
  const r=await fetchT(FOTOR_BASE+path,{method,headers:h,body:body?JSON.stringify(body):undefined},ms);
  const txt=await r.text();let d;try{d=JSON.parse(txt)}catch(e){d={msg:txt}}
  if(!r.ok)throw new Error(fotorErr(r.status,d.msg||d.error||txt));
  if(d.code!=null&&d.code!=='000')throw new Error(fotorErr(0,d.msg||('code '+d.code)));
  return d.data;
}
async function fotorCredits(){const d=await fotorFetch('/v1/credits',{ms:20000});fotorBal={remaining:+d.remaining,total:+d.total,t:Date.now()};return fotorBal}
function fotorPrompt(st,lv,nPhotos){
  const L=(FOTOR_LEVELS.find(l=>l[0]===lv)||FOTOR_LEVELS[1])[2];
  const who=st.multi?(nPhotos>1?'the people shown in the '+nPhotos+' reference photos':'all the people in the reference photo'):'the person in the reference photo';
  return `Create a ${st.p}, depicting ${who}. ${L} Keep ${st.multi?'every person':'the person'} instantly recognizable: same eye shape and colour, same hairstyle and hair colour, same facial hair, same glasses if any, same skin tone, same age and same clothing. It must look like a real hand-made artwork by a professional caricature artist, not a photo and not a photo filter. Single image, no text, no signature, no watermark, no frame.`;
}
// Aperçu visuel du style (dessin vectoriel indicatif) ou, s'il existe, ta propre dernière caricature dans ce style
function styleThumb(st){
  const own=(store.get('fotorThumbs',{})||{})[st.id];
  if(own&&/^data:image\/jpeg;base64,/.test(own))return `<img src="${own}" alt="" aria-hidden="true">`;
  const dots=st.pop?'<defs><pattern id="pd" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.3" fill="#e11"/></pattern></defs><rect width="120" height="150" fill="url(#pd)" opacity=".5"/>':'';
  const hatch=st.mono?'<g stroke="'+st.ink+'" stroke-width=".6" opacity=".35"><path d="M38 86l14-14M42 92l16-16M80 74l10-10M84 82l12-12"/></g>':'';
  return `<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false"><rect width="120" height="150" fill="${st.bg}"/>${dots}
<path d="M46 118q14-8 28 0l8 32H38z" fill="${st.mono?'#ddd':'#5b7bd5'}" stroke="${st.ink}" stroke-width="2"/>
<ellipse cx="60" cy="66" rx="38" ry="44" fill="${st.fill}" stroke="${st.ink}" stroke-width="2.4"/>
<path d="M22 58q4-38 38-40 36 2 38 40-10-20-38-20-28 0-38 20z" fill="${st.hair}" stroke="${st.ink}" stroke-width="2"/>
<ellipse cx="46" cy="62" rx="7" ry="8" fill="#fff" stroke="${st.ink}" stroke-width="1.6"/><ellipse cx="74" cy="62" rx="7" ry="8" fill="#fff" stroke="${st.ink}" stroke-width="1.6"/>
<circle cx="47" cy="63" r="3" fill="${st.ink}"/><circle cx="73" cy="63" r="3" fill="${st.ink}"/>
<path d="M58 66q-6 14 2 18 8 2 6-4" fill="none" stroke="${st.ink}" stroke-width="2"/>
<path d="M38 88q22 26 44 0z" fill="#fff" stroke="${st.ink}" stroke-width="2.2"/><path d="M44 90h32" stroke="${st.ink}" stroke-width="1"/>${hatch}
${st.multi?`<ellipse cx="100" cy="96" rx="16" ry="19" fill="${st.fill}" stroke="${st.ink}" stroke-width="1.8"/><path d="M92 102q8 8 16 0" fill="none" stroke="${st.ink}" stroke-width="1.6"/><circle cx="95" cy="92" r="2" fill="${st.ink}"/><circle cx="105" cy="92" r="2" fill="${st.ink}"/>`:''}</svg>`;
}
function saveThumb(id,blob){ // petite miniature (≈ 10 Ko) de ta propre caricature, pour l'aperçu du style
  if(!blob)return;const u=URL.createObjectURL(blob);const im=new Image();
  im.onload=()=>{try{const cv=cropTo(im,4/5,200);const t=store.get('fotorThumbs',{})||{};t[id]=cv.toDataURL('image/jpeg',.72);store.set('fotorThumbs',t)}catch(e){}URL.revokeObjectURL(u)};
  im.onerror=()=>URL.revokeObjectURL(u);im.src=u;
}
function printInfo(w,h){ // résolution obtenue sur A4 / A3 (portrait ou paysage selon l'image)
  const land=w>h,[a,b]=land?[h,w]:[w,h];
  const dpi=(pw,ph)=>Math.round(Math.min(a/pw,b/ph));const a4=dpi(8.27,11.69),a3=dpi(11.69,16.54);
  const q=d=>d>=280?'excellent':d>=200?'très bon':d>=150?'correct':'faible';
  return `${w} × ${h} px · A4 : ${a4} ppp (${q(a4)}) · A3 : ${a3} ppp (${q(a3)})`;
}

/* ---------- Interface ---------- */
function renderModes(){
  seg($c('#caricMode'),[['fotor','Caricature artiste'],['ai','IA Agnès'],['local','Filtres photo']],mode,v=>{mode=v;store.set('caricMode',v);renderAll()});
}
function renderStyles(){
  const box=$c('#caricStyles');
  if(mode==='fotor'){
    box.innerHTML=FOTOR_STYLES.map(s=>`<button type="button" class="cst fst${s.id===fStyle?' on':''}" data-fst="${s.id}" aria-pressed="${s.id===fStyle}">
      <span class="cth">${styleThumb(s)}</span><b>${esc(s.name)}</b><small>${esc(s.sub)}</small></button>`).join('');
    return;
  }
  box.innerHTML=CARIC_STYLES.map(s=>{const off=mode==='local'&&!s.local;
    return `<button type="button" class="cst${s.id===style?' on':''}${off?' off':''}" data-st="${s.id}" aria-pressed="${s.id===style}"${off?' aria-disabled="true"':''}>
      <span class="cth" data-th="${s.id}">${ic(s.ic)}</span><b>${esc(mode==='local'&&s.localName?s.localName:s.name)}</b>
      <small>${off?'Nécessite le mode IA':mode==='local'?'Filtre sur l\'appareil':'IA · Agnès'}</small></button>`}).join('');
  if(photo&&mode==='local')thumbs();
}
let thumbJob=0;
async function thumbs(){
  const job=++thumbJob;const src=cropTo(photo,1,180);
  for(const s of CARIC_STYLES){if(!s.local)continue;await new Promise(r=>setTimeout(r,0));if(job!==thumbJob)return;
    const cv=document.createElement('canvas');cv.width=src.width;cv.height=src.height;
    try{applyLocal(s.id,src,cv,60,true)}catch(e){continue}
    const el=document.querySelector(`[data-th="${s.id}"]`);if(el){el.innerHTML='';cv.setAttribute('aria-hidden','true');el.appendChild(cv)}}
}
function renderIntensity(){
  const box=$c('#caricInt');
  if(mode==='fotor'){box.innerHTML=`<label class="l">Niveau d'exagération</label><div class="seg" id="caricFLv"></div>`;
    seg($c('#caricFLv'),FOTOR_LEVELS.map(l=>[l[0],l[1]]),fLevel,v=>{fLevel=v;store.set('fotorLevel',v)});return}
  const lab=mode==='local'?'Intensité de l\'effet':'Intensité de la caricature';
  if(easy){box.innerHTML=`<label class="l">${lab}</label><div class="seg" id="caricLv"></div>`;
    seg($c('#caricLv'),LEVELS.map(l=>[l[0],l[1]]),level,v=>{level=v;store.set('caricLevel',v)});}
  else{box.innerHTML=`<label class="l" for="caricRange">${lab} : <b id="caricIntLab">${intensity}</b> %</label><input type="range" id="caricRange" min="0" max="100" step="5" value="${intensity}">`;
    $c('#caricRange').oninput=e=>{intensity=+e.target.value;store.set('caricInt',intensity);$c('#caricIntLab').textContent=intensity}}
}
function renderFotorPanel(){
  const box=$c('#caricFotor');if(!box)return;
  if(mode!=='fotor'){box.innerHTML='';return}
  if(!fotorReady()){
    box.innerHTML=`<div class="fkey mt"><label class="l" for="fotorKeyIn">${ic('key')} Ta clé API Fotor</label>
      <div class="row" style="gap:8px;flex-wrap:wrap"><input type="password" id="fotorKeyIn" autocomplete="off" spellcheck="false" placeholder="Colle ta clé Fotor" style="flex:1;min-width:200px">
      <button class="btn sm" type="button" id="fotorKeySave">${ic('check')} Enregistrer et vérifier</button></div>
      <p class="hint">Chaque personne utilise <b>sa propre clé</b>, enregistrée seulement sur cet appareil${typeof Vault!=='undefined'?' (chiffrée)':''}. Pour l'obtenir : <a href="https://developers.fotor.com/" target="_blank" rel="noopener">developers.fotor.com</a> → créer un compte développeur (50 tokens offerts) → Settings → API Key Management. La vérification lit seulement ton solde : elle ne consomme aucun token.</p></div>`;
    $c('#fotorKeySave').onclick=async()=>{const v=$c('#fotorKeyIn').value.trim();
      if(v.length<8||/\s/.test(v))return toast('Cette clé semble incomplète (pas d\'espace, au moins 8 caractères).',1);
      if(typeof Vault!=='undefined'&&Vault.locked()){toast('Déverrouille tes clés d\'abord',1);return unlockFlow()}
      PCFG.fotor=Object.assign(PCFG.fotor||{},{key:v});await saveProvCfg();
      try{const b=await fotorCredits();toast('Clé Fotor enregistrée · '+b.remaining+' tokens disponibles.');const st=store.get('provTest',{});st.fotor={ok:true,msg:'Clé valide · '+b.remaining+' tokens restants sur '+b.total,t:Date.now()};store.set('provTest',st)}
      catch(e){toast('Clé enregistrée, mais la vérification a échoué : '+e.message,1)}
      renderAll()};
    return;
  }
  const q=fQOf(fQ);const bal=fotorBal?`<b>${fotorBal.remaining}</b> tokens disponibles`:'solde non lu';
  box.innerHTML=`<label class="l mt">Qualité</label><div class="seg" id="caricFQ"></div>
    <p class="hint">${esc(q.name)} : <b>${q.tokens} tokens Fotor</b> par caricature · ${esc(q.res)} · ${esc(q.use)} · modèle ${esc(q.model)}.<br>
    ${ic('wallet')} <span id="fotorBalTxt">${bal}</span> <button class="mini" type="button" id="fotorBalBtn">Lire mon solde (gratuit)</button> <button class="mini" type="button" id="fotorKeyDel">Changer de clé</button></p>
    <div id="caricMoreBox" ${fStyleOf(fStyle).multi?'':'hidden'}><label class="mini cpick" for="caricMore">${ic('users')} Ajouter d'autres photos (jusqu'à 3)</label>
      <span class="hint" id="caricMoreTxt">${morePhotos.length?morePhotos.length+' photo(s) en plus':'Une photo de groupe suffit, ou ajoute une photo par personne.'}</span>
      ${morePhotos.length?'<button class="mini" type="button" id="caricMoreClr">Retirer</button>':''}</div>`;
  seg($c('#caricFQ'),FOTOR_Q.map(x=>[x.id,x.name]),fQ,v=>{fQ=v;store.set('fotorQ',v);renderFotorPanel();renderInfo()});
  $c('#fotorBalBtn').onclick=async()=>{const t=$c('#fotorBalTxt');t.textContent='lecture…';try{const b=await fotorCredits();t.innerHTML=`<b>${b.remaining}</b> tokens disponibles (sur ${b.total})`}catch(e){t.textContent=e.message}};
  $c('#fotorKeyDel').onclick=async()=>{if(!await confirmBox('Changer de clé Fotor ?','<p>La clé Fotor sera retirée de cet appareil. Tes caricatures restent dans tes créations.</p>',{yes:'Retirer la clé',danger:true}))return;
    if(PCFG.fotor)delete PCFG.fotor.key;await saveProvCfg();fotorBal=null;renderAll()};
  const clr=$c('#caricMoreClr');if(clr)clr.onclick=()=>{morePhotos=[];renderFotorPanel()};
}
function renderInfo(){
  renderFotorPanel();
  const s=styleOf(style),el=$c('#caricInfo'),go=$c('#caricGo');
  if(mode==='fotor'){
    const q=fQOf(fQ);
    el.innerHTML=fotorReady()?`<b>Caricature artiste par Fotor</b> : une véritable illustration dessinée ou peinte par l'IA, pas un filtre. Ta photo est envoyée à Fotor seulement, après confirmation. <span class="tag f-paid">${q.tokens} tokens Fotor</span>`
      :`<b>Caricature artiste par Fotor</b> : ajoute ta clé API Fotor ci-dessous pour commencer. Les autres modes restent disponibles.`;
    go.disabled=!fotorReady();go.innerHTML=ic('sparkles')+' Créer ma caricature';$c('#caricLocalOnly').hidden=true;return;
  }
  if(mode==='local'){
    el.innerHTML=s.local?`<b>Filtre artistique sur ton appareil</b> : gratuit, sans clé, sans envoi de la photo, fonctionne hors connexion. <span class="hint">C'est un rendu « ${esc(s.localName||s.name)} », pas une caricature : les traits du visage ne sont pas déformés.</span>`
      :`<b>« ${esc(s.name)} » nécessite le mode IA.</b> Ce style ne peut pas être produit fidèlement sur l'appareil : il n'est pas simulé.`;
    go.disabled=!s.local;go.innerHTML=ic('palette')+' Créer mon portrait';
  }else{
    const e=agnesEng();
    if(!aiReady()||!e){el.innerHTML=`<b>Caricature IA indisponible</b> : elle utilise Agnès AI (Agnès Image), qui n'est pas configuré. `+(easy?'Ajoute-le dans <b>Mes réglages</b>.':'Ajoute une clé Agnès dans <b>Mes fournisseurs IA</b>.')+' Les filtres « Sur mon appareil » restent utilisables sans clé.';go.disabled=true}
    else{const ci=imgCostInfo(e,1,'1K',1,ratioOf());
      el.innerHTML=`<b>Caricature IA par Agnès Image</b> (un seul fournisseur, jamais d'envoi automatique ailleurs). Ta photo est envoyée à Agnès AI après confirmation.<br><span class="tag ${ci.st==='trial'?'f-trial':'f-paid'}">${esc(FREE_TXT[ci.st]||ci.st)}</span> <span class="hint">${esc(ci.txt||'')}</span>`;go.disabled=false}
    go.innerHTML=ic('sparkles')+' Créer ma caricature';
  }
  $c('#caricLocalOnly').hidden=mode!=='ai';
}
function ratioOf(){return (FORMATS.find(f=>f[0]===fmt)||FORMATS[0])[2]}
function renderAll(){renderModes();renderStyles();renderIntensity();renderInfo()}

$c('#caricStyles').addEventListener('click',e=>{const b=e.target.closest('[data-fst]');if(!b)return;
  fStyle=b.dataset.fst;store.set('fotorStyle',fStyle);
  document.querySelectorAll('#caricStyles .fst').forEach(x=>{const on=x.dataset.fst===fStyle;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});
  const mb=$c('#caricMoreBox');if(mb)mb.hidden=!fStyleOf(fStyle).multi});
$c('#caricStyles').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;
  if(b.classList.contains('off')){toast('Ce style nécessite le mode « Caricature IA ».',1);return}
  style=b.dataset.st;store.set('caricStyle',style);
  document.querySelectorAll('#caricStyles .cst').forEach(x=>{const on=x.dataset.st===style;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});renderInfo()};
seg($c('#caricFmt'),FORMATS.map(f=>[f[0],f[1]]),fmt,v=>{fmt=v;store.set('caricFmt',v);showOrig();renderInfo()});

/* ---------- Photo ---------- */
async function loadPhoto(file){
  if(!file)return;
  if(!/^image\//.test(file.type)){toast('Choisis une photo (JPG, PNG, WebP ou HEIC selon l\'appareil).',1);return}
  if(file.size>25*1024*1024){toast('Photo trop lourde (25 Mo maximum).',1);return}
  const url=URL.createObjectURL(file);
  try{const im=new Image();im.decoding='async';im.src=url;await im.decode();
    const k=Math.min(1,MAXPX/Math.max(im.naturalWidth,im.naturalHeight));
    const cv=document.createElement('canvas');cv.width=Math.round(im.naturalWidth*k);cv.height=Math.round(im.naturalHeight*k);
    cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
    photo=cv;photoData=await fileToSmallDataURL(file,1280);
    result=null;showOrig();$c('#caricOut').hidden=true;renderStyles();
  }catch(e){toast('Cette photo ne peut pas être lue par le navigateur.',1)}
  finally{URL.revokeObjectURL(url)}
}
$c('#caricFile').onchange=e=>{loadPhoto(e.target.files[0]);e.target.value=''};
$c('#caricMore').onchange=async e=>{const fs=[...e.target.files].filter(f=>/^image\//.test(f.type)).slice(0,3-morePhotos.length);e.target.value='';
  for(const f of fs){try{morePhotos.push(await fileToSmallDataURL(f,1024))}catch(x){toast('Une photo n\'a pas pu être lue.',1)}}renderFotorPanel()};
$c('#caricCam').onchange=e=>{loadPhoto(e.target.files[0]);e.target.value=''};
function showOrig(){
  const box=$c('#caricOrig');
  if(!photo){box.innerHTML=`<div class="ph">${ic('camera')}<span>Aucune photo pour l'instant</span></div>`;return}
  const cv=cropTo(photo,(FORMATS.find(f=>f[0]===fmt)||FORMATS[0])[3],600);cv.className='corig';cv.setAttribute('role','img');cv.setAttribute('aria-label','Photo d\'origine (cadrage '+fmt+')');
  box.innerHTML='';box.appendChild(cv);
}
// Recadrage centré au format voulu, plus grand côté = max
function cropTo(src,ratio,max){
  let sw=src.width,sh=src.height;
  if(sw/sh>ratio)sw=Math.round(sh*ratio);else sh=Math.round(sw/ratio);
  const sx=Math.round((src.width-sw)/2),sy=Math.round((src.height-sh)/2);
  const k=Math.min(1,max/Math.max(sw,sh));const cv=document.createElement('canvas');
  cv.width=Math.max(1,Math.round(sw*k));cv.height=Math.max(1,Math.round(sh*k));
  const x=cv.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,sx,sy,sw,sh,0,0,cv.width,cv.height);return cv;
}

/* ---------- Filtres locaux (Canvas 2D, sans dépendance) ---------- */
function lum(d,n){const g=new Float32Array(n);for(let i=0,j=0;i<n;i++,j+=4)g[i]=.299*d[j]+.587*d[j+1]+.114*d[j+2];return g}
function boxBlur(a,w,h,r){ // flou séparable, 3 passes ≈ gaussien
  r=Math.max(1,Math.round(r));let s=a,t=new Float32Array(a.length);
  for(let pass=0;pass<3;pass++){
    for(let y=0;y<h;y++){let acc=0;const o=y*w;for(let x=-r;x<=r;x++)acc+=s[o+Math.min(w-1,Math.max(0,x))];
      for(let x=0;x<w;x++){t[o+x]=acc/(2*r+1);acc+=s[o+Math.min(w-1,x+r+1)]-s[o+Math.max(0,x-r)]}}
    const u=new Float32Array(a.length);
    for(let x=0;x<w;x++){let acc=0;for(let y=-r;y<=r;y++)acc+=t[Math.min(h-1,Math.max(0,y))*w+x];
      for(let y=0;y<h;y++){u[y*w+x]=acc/(2*r+1);acc+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}
    s=u;
  }
  return s;
}
function blurRGB(d,w,h,r){const n=w*h,o=[0,1,2].map(c=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=d[i*4+c];return boxBlur(a,w,h,r)});return o}
function sobel(g,w,h){const e=new Float32Array(w*h);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
  const gx=-g[i-w-1]-2*g[i-1]-g[i+w-1]+g[i-w+1]+2*g[i+1]+g[i+w+1],gy=-g[i-w-1]-2*g[i-w]-g[i-w+1]+g[i+w-1]+2*g[i+w]+g[i+w+1];e[i]=Math.hypot(gx,gy)}return e}
function noise(seed){let h=seed|0||1;return()=>{h^=h<<13;h^=h>>17;h^=h<<5;return ((h>>>0)%1000)/1000}}
function sketch(g,w,h,r){const inv=new Float32Array(g.length);for(let i=0;i<g.length;i++)inv[i]=255-g[i];const b=boxBlur(inv,w,h,r);
  const o=new Float32Array(g.length);for(let i=0;i<g.length;i++){const den=255-b[i];o[i]=den<=0?255:Math.min(255,g[i]*255/den)}return o}
// Kuwahara (rendu « peinture ») avec images intégrales : O(1) par pixel
function kuwahara(d,w,h,r){
  const W=w+1,n=W*(h+1),S=[0,1,2].map(()=>new Float64Array(n)),Q=new Float64Array(n);
  for(let y=0;y<h;y++){const rs=[0,0,0];let rq=0;for(let x=0;x<w;x++){const j=(y*w+x)*4;const l=.299*d[j]+.587*d[j+1]+.114*d[j+2];
    for(let c=0;c<3;c++){rs[c]+=d[j+c];S[c][(y+1)*W+x+1]=S[c][y*W+x+1]+rs[c]}rq+=l*l;Q[(y+1)*W+x+1]=Q[y*W+x+1]+rq}}
  const L=new Float64Array(n);{for(let y=0;y<h;y++){let rl=0;for(let x=0;x<w;x++){const j=(y*w+x)*4;rl+=.299*d[j]+.587*d[j+1]+.114*d[j+2];L[(y+1)*W+x+1]=L[y*W+x+1]+rl}}}
  const sum=(A,x0,y0,x1,y1)=>A[(y1+1)*W+x1+1]-A[y0*W+x1+1]-A[(y1+1)*W+x0]+A[y0*W+x0];
  const out=new Uint8ClampedArray(d.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let best=1e18,bi=null;
    for(const [ax,ay] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const x0=Math.max(0,x+ax*r),y0=Math.max(0,y+ay*r),x1=Math.min(w-1,x+(ax+1)*r),y1=Math.min(h-1,y+(ay+1)*r);
      const cnt=(x1-x0+1)*(y1-y0+1),m=sum(L,x0,y0,x1,y1)/cnt,v=sum(Q,x0,y0,x1,y1)/cnt-m*m;if(v<best){best=v;bi=[x0,y0,x1,y1,cnt]}}
    const j=(y*w+x)*4;for(let c=0;c<3;c++)out[j+c]=sum(S[c],bi[0],bi[1],bi[2],bi[3])/bi[4];out[j+3]=255}
  return out;
}
function applyLocal(id,src,dst,amt,fast){
  const w=src.width,h=src.height,n=w*h;dst.width=w;dst.height=h;
  const sx=src.getContext('2d').getImageData(0,0,w,h),d=sx.data;const a=Math.max(0,Math.min(100,amt))/100;
  const out=new ImageData(w,h),o=out.data;const sc=Math.max(w,h)/1000;const rnd=noise(w*7+h);
  const g=lum(d,n);
  const put=(i,r,gg,b)=>{o[i*4]=r;o[i*4+1]=gg;o[i*4+2]=b;o[i*4+3]=255};
  if(id==='graphite'||id==='fusain'||id==='couleur'){
    const sk=sketch(g,w,h,(id==='fusain'?6:3.5)*Math.max(.4,sc));
    const k=id==='fusain'?1.2+1.6*a:1+1.2*a; // contraste
    const bl=id==='couleur'?blurRGB(d,w,h,2*Math.max(.5,sc)):null;
    for(let i=0;i<n;i++){let v=255-(255-sk[i])*k;const gr=(rnd()-.5)*(id==='fusain'?38:16);
      if(id==='fusain')v=v*(.55+.45*v/255)-25*a*(1-g[i]/255);
      v=Math.max(0,Math.min(255,v+gr));
      if(id==='couleur'){const t=.25+.5*a,tint=c=>Math.min(255,v*(1-t)+(v/255)*bl[c][i]*t+ (255-v)*0);put(i,tint(0),tint(1),tint(2))}
      else if(id==='fusain')put(i,v*.96,v*.95,v*.93);else put(i,v*.97,v*.97,v)}
  }else if(id==='encre'){
    const b=boxBlur(g,w,h,1.2*Math.max(.5,sc)),e=sobel(b,w,h);const th=110-60*a;
    const t=boxBlur(g,w,h,2*Math.max(.5,sc));
    for(let i=0;i<n;i++){let v=e[i]>th?0:255;if(t[i]<60+60*a)v=0;else if(t[i]<110+40*a&&((i%w+Math.floor(i/w))%Math.max(3,Math.round(5*sc)))===0)v=0;put(i,v*.98,v*.98,v*.96+8)}
  }else if(id==='popart'){
    const b=boxBlur(g,w,h,1.5*Math.max(.5,sc)),e=sobel(b,w,h);const P=[[20,20,60],[230,30,110],[255,200,0],[0,200,220],[255,250,240]];
    const lv=4,dot=Math.max(4,Math.round(7*sc));
    for(let i=0;i<n;i++){const x=i%w,y=(i/w)|0;let q=Math.min(lv-1,Math.floor(b[i]/256*lv));
      const cx=(x%dot)-dot/2,cy=(y%dot)-dot/2;if(q===2&&cx*cx+cy*cy<(dot*dot)*.12*a)q=1;
      let c=P[q+1>P.length-1?P.length-1:q+1];if(q===0)c=P[0];if(e[i]>150-60*a)c=[10,10,10];put(i,c[0],c[1],c[2])}
  }else if(id==='aquarelle'){
    const r=(fast?2:3)*Math.max(.5,sc);const k=kuwahara(d,w,h,Math.max(2,Math.round(r)));
    const kb=blurRGB(k,w,h,1.5*Math.max(.5,sc));const e=sobel(boxBlur(g,w,h,2*Math.max(.5,sc)),w,h);const lv=5+Math.round(6*(1-a));
    const paper=boxBlur(Float32Array.from({length:n},()=>rnd()*255),w,h,1);
    for(let i=0;i<n;i++){const ed=Math.min(1,e[i]/500)*(.25+.35*a);const m=(kb[0][i]+kb[1][i]+kb[2][i])/3;
      for(let c=0;c<3;c++){let v=kb[c][i];v=m+(v-m)*(1.25+.3*a);v=Math.round(v/255*lv)/lv*255;v=v+(255-v)*(.3+.25*a);v+=(paper[i]-128)*.12;v*=1-ed;o[i*4+c]=v}o[i*4+3]=255}
  }else if(id==='huile'){
    const r=Math.max(2,Math.round((fast?2.5:3+4*a)*Math.max(.5,sc)));const k=kuwahara(d,w,h,r);
    const e=sobel(lum(k,n),w,h);
    for(let i=0;i<n;i++){const sh=Math.min(30,e[i]/25)*(.3+.5*a);for(let c=0;c<3;c++){let v=k[i*4+c];v=(v-128)*(1+.25*a)+128+sh*.4;o[i*4+c]=v}o[i*4+3]=255}
  }else throw new Error('Style non disponible sur l\'appareil');
  dst.getContext('2d').putImageData(out,0,0);
}

/* ---------- Création ---------- */
$c('#caricGo').onclick=async()=>{
  if(busy)return;
  if(!photo){toast('Ajoute d\'abord une photo.',1);return}
  const s=styleOf(style);busy=true;const btn=$c('#caricGo');btn.disabled=true;
  const fr=FORMATS.find(f=>f[0]===fmt)||FORMATS[0];
  try{
    if(mode==='fotor'){await fotorGo(fr);return}
    if(mode==='local'){
      if(!s.local){toast('Ce style nécessite le mode IA.',1);return}
      $c('#caricStatus').innerHTML='<div class="spin"></div> Création sur ton appareil…';
      await new Promise(r=>setTimeout(r,30));
      const src=cropTo(photo,fr[3],MAXPX),cv=document.createElement('canvas');
      applyLocal(s.id,src,cv,curIntensity(),false);
      const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
      result={blob,kind:'local',style:s,title:(s.localName||s.name)+' (filtre local)'};
      const it=await save('image',blob,'Filtre local : '+(s.localName||s.name),{title:result.title,caric:'local',style:s.id,info:'Filtre artistique sur l\'appareil, sans IA'});
      result.it=it;showResult();toast('Portrait prêt, gardé dans tes créations.');
    }else{
      const e=agnesEng();if(!aiReady()||!e){toast('Caricature IA : configure d\'abord Agnès AI.',1);return}
      if(typeof Vault!=='undefined'&&Vault.locked()){toast('Déverrouille tes clés d\'abord',1);return unlockFlow()}
      const lv=curIntensity();
      const ex=lv<35?'subtle, gentle exaggeration of the most distinctive features':lv<70?'moderate, clearly visible exaggeration of the most distinctive facial features':'strong, bold exaggeration of the most distinctive facial features (head size, smile, eyebrows, nose), still clearly recognizable';
      const prompt=`Turn the person in the reference photo into ${s.ai}. Caricature intensity: ${ex}. Keep the person's identity, likeness, skin tone, hairstyle, glasses and clothing recognizable. Keep it kind and flattering, no text, no watermark, single subject, clean background.`;
      if(!await confirmImages(1,'1K',1,'Créer une caricature « '+s.name+' » à partir de ta photo. La photo est envoyée à Agnès AI (et à aucun autre fournisseur).',e))return;
      $c('#caricStatus').innerHTML='<div class="spin"></div> Agnès crée ta caricature… (jusqu\'à 2 minutes, ne relance pas)';
      const url=await genImage(prompt,fr[2],[photoData],{size:'1K'}); // une seule tentative, jamais relancée automatiquement
      const it=await save('image',url,'Caricature IA : '+s.name,{title:'Caricature '+s.name,caric:'ai',style:s.id,info:'Caricature IA · Agnès Image'});
      result={blob:it.blob||null,url:it.blob?null:url,kind:'ai',style:s,title:'Caricature '+s.name,it};
      showResult();toast('Caricature prête, gardée dans tes créations.');
    }
  }catch(err){toast((mode==='fotor'?'La caricature Fotor n\'a pas pu être créée : ':mode==='ai'?'La caricature IA n\'a pas pu être créée : ':'Le portrait n\'a pas pu être créé : ')+(err&&err.message||err),1);if(typeof log==='function')log('Caricature',err&&err.message)}
  finally{busy=false;btn.disabled=false;$c('#caricStatus').innerHTML='';renderInfo()}
};
async function fotorGo(fr){
  if(!fotorReady()){toast('Ajoute d\'abord ta clé API Fotor.',1);return}
  if(typeof Vault!=='undefined'&&Vault.locked()){toast('Déverrouille tes clés d\'abord',1);return unlockFlow()}
  const st=fStyleOf(fStyle),q=fQOf(fQ),ratio=fr[2],[w,h]=q.sizes[ratio]||q.sizes['3:4'];
  const imgs=[cropTo(photo,fr[3],1280).toDataURL('image/jpeg',.9)].concat(st.multi?morePhotos:[]);
  $c('#caricStatus').innerHTML='<div class="spin"></div> Lecture de ton solde Fotor (gratuit)…';
  let bal=null;try{bal=await fotorCredits()}catch(e){toast(e.message,1);return}
  if(bal.remaining<q.tokens){toast(`Il te reste ${bal.remaining} tokens Fotor : il en faut ${q.tokens}. Recharge ton compte Fotor ou choisis « Essai rapide ». Rien n'a été envoyé.`,1);return}
  $c('#caricStatus').innerHTML='';
  const lvName=(FOTOR_LEVELS.find(l=>l[0]===fLevel)||FOTOR_LEVELS[1])[1];
  const ok=await confirmBox('Créer la caricature avec Fotor ?',`<p><b>${esc(st.name)}</b> · exagération <b>${esc(lvName)}</b> · ${esc(q.name)} (${w} × ${h} px).</p>
    <p>Coût : <b>${q.tokens} tokens Fotor</b>. Il t'en reste <b>${bal.remaining}</b> (il t'en restera ${bal.remaining-q.tokens}).</p>
    <p class="hint">Les tokens offerts à l'inscription sont gratuits ; au-delà, les recharges Fotor sont payantes (prix sur fotor.com). Un échec n'est pas facturé selon Fotor. ${imgs.length>1?imgs.length+' photos sont envoyées':'Ta photo est envoyée'} à Fotor uniquement. Une seule demande, jamais relancée automatiquement.</p>`,{yes:'Créer ('+q.tokens+' tokens)',no:'Annuler'});
  if(!ok)return;
  const prompt=fotorPrompt(st,fLevel,imgs.length);
  const content=[{type:'text',text:prompt}].concat(imgs.map(u=>({type:'image_url',url:u})));
  const status=t=>$c('#caricStatus').innerHTML='<div class="spin"></div> '+t;
  status('Envoi à Fotor…');
  const taskId=(await fotorFetch('/v1/aiart/imagegeneration/'+encodeURIComponent(q.model),{method:'POST',body:{width:w,height:h,content,quality:'medium'},ms:60000})||{}).taskId;
  if(!taskId)throw new Error('Fotor n\'a pas renvoyé de numéro de tâche.');
  store.set('fotorLastTask',{id:taskId,t:Date.now(),style:st.id});
  const t0=Date.now();let fails=0,res=null;
  while(Date.now()-t0<15*60*1000){ // suivi seulement (gratuit) : la création n'est jamais renvoyée
    await new Promise(r=>setTimeout(r,3000));
    status(`Fotor dessine ta caricature… ${Math.round((Date.now()-t0)/1000)} s (souvent 20 à 90 s, ne relance pas)`);
    let d;try{d=await fotorFetch('/v1/aiart/tasks/'+encodeURIComponent(taskId),{ms:20000});fails=0}catch(e){if(++fails>=10)throw new Error('Suivi impossible ('+e.message+'). La caricature apparaîtra peut-être dans ton compte Fotor.');continue}
    if(d.status===1&&d.resultUrl){res=d;break}
    if(d.status===2)throw new Error(d.hasHsfw?'Fotor a refusé l\'image (contenu jugé sensible).':'Fotor n\'a pas pu créer l\'image'+(d.msg?' : '+d.msg:'')+'. Selon Fotor, un échec n\'est pas facturé.');
  }
  if(!res)throw new Error('Pas de résultat après 15 minutes. Rien n\'a été relancé.');
  store.del('fotorLastTask');
  status('Téléchargement de la caricature…');
  let blob=null;try{const r=await fetchT(res.resultUrl,{},120000);if(r.ok)blob=await r.blob()}catch(e){}
  const title='Caricature '+st.name+' ('+lvName+')';
  const it=await save('image',blob||res.resultUrl,'Caricature Fotor : '+st.name,{title,caric:'fotor',style:st.id,info:'Caricature artiste · Fotor · '+q.model+' · '+q.tokens+' tokens'});
  if(blob)saveThumb(st.id,blob);
  fotorBal=bal.remaining-q.tokens>=0?{remaining:bal.remaining-q.tokens,total:bal.total,t:Date.now()}:null;
  result={blob:it.blob||blob||null,url:(it.blob||blob)?null:res.resultUrl,srcUrl:res.resultUrl,kind:'fotor',style:{id:st.id,name:st.name},title,it};
  showResult();toast('Caricature prête, gardée dans tes créations.');
}
function resultSrc(){if(result.blob){const u=URL.createObjectURL(result.blob);liveURLs.add(u);return u}return result.url}
function showResult(){
  const box=$c('#caricOut');box.hidden=false;
  const fr=FORMATS.find(f=>f[0]===fmt)||FORMATS[0];const before=cropTo(photo,fr[3],1000);
  const after=resultSrc();
  $c('#caricKind').innerHTML=result.kind==='fotor'?`<span class="tag f-paid">${ic('sparkles')} Caricature artiste · Fotor</span> <span class="hint" id="caricRes"></span>`:result.kind==='ai'?`<span class="tag f-trial">${ic('sparkles')} Caricature IA · Agnès</span>`:`<span class="tag f-local">${ic('palette')} Filtre artistique local (pas une caricature IA)</span>`;
  const cmp=$c('#caricCmp');cmp.style.aspectRatio=before.width+'/'+before.height;
  cmp.innerHTML=`<img class="ca" src="${safeUrl(after)}" alt="Après : ${esc(result.title)}"><div class="cb" style="width:50%"><img alt="Avant : photo d'origine"></div><input type="range" min="0" max="100" value="50" aria-label="Comparer avant et après" class="cr"><span class="cl l">Avant</span><span class="cl r">Après</span>`;
  cmp.querySelector('.cb img').src=before.toDataURL('image/jpeg',.85);
  const bw=cmp.querySelector('.cb');cmp.querySelector('.cr').oninput=e=>bw.style.width=e.target.value+'%';
  const ai=cmp.querySelector('.ca');ai.onload=()=>{cmp.style.aspectRatio=ai.naturalWidth+'/'+ai.naturalHeight;const r=$c('#caricRes');if(r)r.textContent=printInfo(ai.naturalWidth,ai.naturalHeight)};
  box.scrollIntoView({behavior:'smooth',block:'start'});
}
async function exportAs(type){
  if(!result)return;
  const src=result.blob||await toBlob(result.url);if(!src){toast('Image indisponible : ouvre-la depuis tes créations.',1);return null}
  if(src.type===type)return src;
  const u=URL.createObjectURL(src);try{const im=new Image();im.src=u;await im.decode();const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;
    const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.drawImage(im,0,0);
    return await new Promise(r=>cv.toBlob(r,type,.92))}finally{URL.revokeObjectURL(u)}
}
const fname=ext=>'ORIA-'+(result.style.id)+'-'+new Date().toISOString().slice(0,10)+ext;
$c('#caricOut').onclick=async e=>{const b=e.target.closest('[data-ca]');if(!b||!result)return;const a=b.dataset.ca;
  if(a==='jpg'||a==='png'){const bl=await exportAs(a==='jpg'?'image/jpeg':'image/png');if(bl)downloadAny(bl,fname('.'+a))}
  if(a==='share'){const bl=await exportAs('image/jpeg');if(!bl)return;const f=new File([bl],fname('.jpg'),{type:'image/jpeg'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:BRAND})}catch(x){}}else{downloadAny(bl,fname('.jpg'));toast('Partage non disponible ici : l\'image a été téléchargée.')}}
  if(a==='again'){result=null;$c('#caricOut').hidden=true;window.scrollTo({top:0,behavior:'smooth'})}
  if(a==='new'){result=null;photo=null;photoData='';$c('#caricOut').hidden=true;showOrig();renderStyles();window.scrollTo({top:0,behavior:'smooth'})}
};

renderAll();showOrig();
window.FOTOR_STYLES=FOTOR_STYLES;window.fotorPrompt=fotorPrompt;window.caricApplyLocal=applyLocal;window.caricCropTo=cropTo;window.CARIC_STYLES=CARIC_STYLES; // utilisés par les tests
})();
