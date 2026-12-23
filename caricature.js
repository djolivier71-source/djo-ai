/* ORIA FUN STUDIO — module 2 : CARICATURES ARTISTIQUES IA (commun PRO et EASY). Fotor n'est plus intégré.
   Moteurs, au choix de l'utilisateur, chacun avec SA propre clé (jamais de clé dans le code) :
   - Replicate (comme FunnyFy) : google/nano-banana (ressemblance, plusieurs photos), black-forest-labs/flux-kontext-pro,
     black-forest-labs/flux-dev-lora + nos LoRA caricature (TheAwakenOne/caricature, den123/Caricature-flux), la méthode
     du workflow local DJ.O V4 : traits exagérés sur l'appareil, puis image-à-image avec le LoRA.
     L'API Replicate refuse les appels directs depuis un navigateur (pas de CORS) : passage par la passerelle personnelle.
   - Google Gemini (fournisseur déjà intégré) : gemini-2.5-flash-image, appel direct.
   - fal.ai (déjà intégré) : fal-ai/nano-banana/edit.
   - Agnès Image (déjà intégré).
   - Sans IA : exagération des traits + filtre artistique, sur l'appareil, gratuit et hors connexion.
   Coût estimé affiché AVANT chaque création, confirmation obligatoire, une seule requête de création :
   jamais de relance payante automatique (seul le suivi de la tâche, gratuit, est répété). */
'use strict';
(function(){
if(!document.getElementById('v-caric'))return;
const me=document.currentScript||[...document.scripts].find(s=>/caricature\.js(\?|$)/.test(s.src));
const ROOT=new URL('.',me?me.src:location.href).href,MPBASE=ROOT+'vendor/mediapipe/';
const PRICES_DATE='22/12/2026';

/* ---------- Styles (aperçus : dessins vectoriels originaux, ou ta propre dernière caricature dans ce style) ---------- */
const STYLES=[
  {id:'humour',name:'Humoristique couleur',sub:'Traits très exagérés',bg:'#eadfcf',ink:'#3b2618',fill:'#e9b48c',hair:'#4a2c18',exag:true,lora:'c',local:'huile',
   p:'humorous full-colour caricature painted by a professional caricature artist: polished digital painting, strongly exaggerated distinctive features, big expressive smile, soft studio lighting, plain warm background'},
  {id:'montmartre',name:'Montmartre',sub:'Caricaturiste de rue',bg:'#efe3c8',ink:'#3a2a1a',fill:'#f3d2b3',hair:'#5a3a22',exag:true,lora:'c',local:'fusain',
   p:'traditional Montmartre street-artist caricature as drawn on Place du Tertre in Paris: quick confident charcoal and conté crayon lines with light touches of pastel colour on cream paper, big head on a small loosely sketched body, unfinished sketchy edges'},
  {id:'graphite',name:'Crayon graphite',sub:'Noir et blanc',bg:'#f1f1ef',ink:'#222',fill:'#fafafa',hair:'#555',mono:true,exag:true,lora:'nb',local:'graphite',
   p:'black and white graphite pencil caricature on white drawing paper: precise contour lines, fine cross-hatching, smudged shading, classic caricature drawing'},
  {id:'presse',name:'Dessin de presse',sub:'Encre et lavis',bg:'#fbf8f0',ink:'#111',fill:'#fbe3cf',hair:'#222',exag:true,lora:'nb',local:'encre',
   p:'editorial newspaper cartoon caricature: bold black ink pen lines, cross-hatching, light grey ink wash, satirical press drawing style, white paper'},
  {id:'aquarelle',name:'Aquarelle',sub:'Lavis et encre',bg:'#fbfbf7',ink:'#1d1d2b',fill:'#f7b58a',hair:'#3b6fd6',exag:true,lora:'c',local:'aquarelle',
   p:'watercolor and ink caricature: loose vibrant watercolor washes, pigment blooms, small paint splatters, expressive black ink linework, white watercolor paper'},
  {id:'huile',name:'Peinture à l\'huile',sub:'Toile et pinceau',bg:'#5b3b26',ink:'#2a160a',fill:'#d99a6c',hair:'#2a160a',exag:true,lora:'c',local:'huile',
   p:'oil painting caricature on canvas: rich visible impasto brushstrokes, warm glazes, classical museum portrait lighting, painterly textures'},
  {id:'crayons',name:'Crayons de couleur',sub:'Doux et coloré',bg:'#f4efe2',ink:'#8a5a3c',fill:'#f7cdb5',hair:'#e8c15a',exag:true,lora:'c',local:'couleur',
   p:'colored pencil caricature drawing on cream textured paper: layered soft coloured-pencil strokes, rosy cheeks, gentle hatching, visible paper grain'},
  {id:'3d',name:'Caricature 3D',sub:'Style animation',bg:'#3aa6dd',ink:'#1b3550',fill:'#f2b48f',hair:'#7a4a24',exag:true,lora:'c',local:null,
   p:'3D cartoon caricature character render: big expressive eyes, glossy stylized skin and materials, high-end 3D animation movie look, soft studio lighting, plain vivid background'},
  {id:'grossetete',name:'Grosse tête, petit corps',sub:'Corps entier',bg:'#ffd8a8',ink:'#3b2618',fill:'#f2b48f',hair:'#4a2c18',exag:true,lora:'c',local:'couleur',body:true,
   p:'big-head caricature: an enormous head on a tiny cartoon body, full body visible, funny pose, bright colourful illustration, plain background'},
  {id:'famille',name:'Couple ou famille',sub:'Plusieurs personnes',bg:'#f4efe2',ink:'#6a4a34',fill:'#f6c9a8',hair:'#c99a3a',multi:true,exag:false,lora:null,local:null,
   p:'colourful caricature of ALL the people from the reference photo(s) together in one picture, side by side like a couple or family portrait, every person keeping his or her own likeness, cream paper background'}
];
/* ---------- Transformations réalistes sur photo (IA) : coiffures, âge, animaux, Noël ----------
   Remplacent les coiffures, vieillissements, animaux et accessoires dessinés du studio Fun (jugés peu réalistes).
   L'IA retouche la photo elle-même : même personne, même pose, même décor, rendu photographique. */
const REAL=[
  {id:'t-chauve',e:'👨‍🦲',name:'Crâne chauve',sub:'Coiffure',p:'make the person completely bald: a natural smooth bald scalp with realistic skin texture, natural light reflection on the head, no hair on top of the head, eyebrows and facial hair unchanged'},
  {id:'t-afro',e:'🧑🏾‍🦱',name:'Coupe afro',sub:'Coiffure',p:'give the person a big, voluminous, round natural afro hairstyle with realistic tight curls, in the person\'s own natural hair colour, the hair fits the head naturally'},
  {id:'t-punk',e:'🤘',name:'Crête punk',sub:'Coiffure',p:'give the person a tall spiky punk mohawk hairstyle dyed bright pink and green, shaved sides, realistic hair strands'},
  {id:'t-arcenciel',e:'🌈',name:'Cheveux arc-en-ciel',sub:'Coiffure',p:'dye the person\'s own hair in vivid rainbow colours (red, orange, yellow, green, blue, purple) while keeping exactly the same haircut, realistic dyed hair'},
  {id:'t-longs',e:'👱',name:'Cheveux longs blonds',sub:'Coiffure',p:'give the person long, wavy, shiny blond hair falling over the shoulders, realistic hair'},
  {id:'t-savant',e:'🧪',name:'Savant fou',sub:'Coiffure',p:'give the person wild, electrified, messy white Einstein-like hair sticking out in every direction, realistic hair'},
  {id:'t-papi',e:'👴',name:'Papi / mamie (80 ans)',sub:'Vieillissement',age:true,p:'age the person to about 80 years old: realistic deep wrinkles, age spots, sagging skin, white or grey thinning hair, white eyebrows, keep the same identity so friends and family still recognise the person'},
  {id:'t-60',e:'🧓',name:'Dans 20 ans',sub:'Vieillissement',age:true,p:'age the person by about 20 years: realistic natural wrinkles, greying hair, slightly older skin, keep the same identity'},
  {id:'t-bebe',e:'👶',name:'En bébé',sub:'Rajeunissement',age:true,p:'turn the person into a cute toddler of about 2 years old with the same recognisable facial traits, eye colour and hair colour, chubby cheeks, baby skin, keep the same clothing colours and background'},
  {id:'t-ado',e:'🧒',name:'À 15 ans',sub:'Rajeunissement',age:true,p:'make the person look like a teenager of about 15 years old, same recognisable traits, eye colour and hair colour, youthful skin'},
  {id:'t-chien',e:'🐶',name:'Oreilles et truffe de chien',sub:'Animal',p:'add realistic furry floppy brown dog ears on top of the head and a realistic wet black dog nose on the person\'s nose, real fur, like a high-end photo special effect'},
  {id:'t-chat',e:'🐱',name:'Oreilles et moustaches de chat',sub:'Animal',p:'add realistic furry pointed cat ears on top of the head and subtle real cat whiskers on the cheeks, real fur, like a high-end photo special effect'},
  {id:'t-lapin',e:'🐰',name:'Oreilles de lapin',sub:'Animal',p:'add tall realistic furry white rabbit ears with pink inner ears on top of the head, real fur, like a high-end photo special effect'},
  {id:'t-noel',e:'🎅',name:'Père Noël',sub:'Noël',p:'turn the person into Santa Claus: a real red velvet Santa hat with white fur trim, a full fluffy white beard and moustache, rosy cheeks, red Santa coat, festive warm light'},
  {id:'t-lutin',e:'🧝',name:'Lutin de Noël',sub:'Noël',p:'turn the person into a Christmas elf: pointy elf ears, a green and red elf hat with a bell, green elf outfit, festive warm light'}
];
const RLEV={legere:'Keep the change subtle and natural.',prononcee:'Make the change clear and obvious.',extreme:'Make the change very strong and funny, but still photorealistic.'};
REAL.forEach(r=>STYLES.push(Object.assign({real:true,exag:false,lora:null,local:null},r)));
const LEVELS=[
  ['legere','Légère','LIGHT caricature exaggeration: head about 1.3 times normal size, the most distinctive features gently emphasised, charming and flattering.',{exag:'legere',ps:.7,ls:.85}],
  ['prononcee','Prononcée','STRONG caricature exaggeration: big head about twice the normal size, the most distinctive features of this particular face clearly enlarged, broad humorous expression.',{exag:'prononcee',ps:.76,ls:.95}],
  ['extreme','Extrême','EXTREME caricature exaggeration: enormous head on a tiny body, wildly exaggerated distinctive features, rubbery comic proportions, very funny but still kind.',{exag:'extreme',ps:.82,ls:1.05}]
];
const FORMATS=[['portrait','Portrait','3:4',3/4],['carre','Carré','1:1',1],['paysage','Paysage','4:3',4/3]];
const LORA={c:{url:'https://huggingface.co/TheAwakenOne/caricature/resolve/main/caricature.safetensors',trig:'CCTUR3 caricature',name:'TheAwakenOne/caricature'},
  nb:{url:'https://huggingface.co/den123/Caricature-flux/resolve/main/caricature-flux.safetensors',trig:'Caricature',name:'den123/Caricature-flux'}};

/* ---------- Moteurs (tarifs publics constatés le 22/12/2026, peuvent changer : toujours présentés comme estimations) ---------- */
const ENGINES=[
  {id:'rep-nano',pid:'replicate',name:'Replicate · Nano Banana',model:'google/nano-banana',usd:0.039,multi:4,like:3,
   note:'Très bonne ressemblance, accepte plusieurs photos (couple, famille).'},
  {id:'rep-lora',pid:'replicate',name:'Replicate · FLUX + LoRA DJ.O',model:'black-forest-labs/flux-dev-lora',usd:0.032,multi:1,like:2,lora:true,
   note:'Méthode de ton workflow local V4 : tes traits sont exagérés sur l\'appareil, puis FLUX redessine avec nos LoRA caricature (sans PuLID : ressemblance un peu moins forte qu\'en local).'},
  {id:'rep-kontext',pid:'replicate',name:'Replicate · FLUX Kontext Pro',model:'black-forest-labs/flux-kontext-pro',usd:0.04,multi:1,like:3,
   note:'Transformation fidèle d\'une seule photo.'},
  {id:'gemini',pid:'gemini',name:'Google Gemini · Image',model:'gemini-2.5-flash-image',usd:0.039,multi:3,like:3,
   note:'Même modèle que Nano Banana, directement chez Google avec ta clé Gemini (facturation Google requise : la génération d\'images n\'est pas dans le niveau gratuit).'},
  {id:'fal-nano',pid:'fal',name:'fal.ai · Nano Banana',model:'fal-ai/nano-banana/edit',usd:0.039,multi:4,like:3,
   note:'Même modèle, via ton compte fal.ai.'},
  {id:'agnes',pid:'agnes',name:'Agnès Image',model:'Agnès Image',usd:null,multi:3,like:2,
   note:'Fournisseur d\'origine d\'ORIA.'},
  {id:'local',pid:null,name:'Sans IA, sur l\'appareil',model:'exagération des traits + filtre',usd:0,multi:1,like:3,
   note:'Gratuit, privé, hors connexion : tes traits sont exagérés puis un filtre artistique est appliqué. Ce n\'est pas un dessin d\'artiste.'}
];
const easy=typeof EDITION!=='undefined'&&EDITION==='easy';
const $c=s=>document.querySelector(s);
const st=(k,d)=>store.get(k,d),sv=(k,v)=>store.set(k,v);
let photo=null,morePhotos=[],result=null,busy=false;
let style=st('cStyle','humour'),level=st('cLevel','prononcee'),fmt=st('caricFmt','portrait'),engine=st('cEngine','rep-nano'),exag=st('cExag',true);
if(!STYLES.find(s=>s.id===style))style='humour';if(!ENGINES.find(e=>e.id===engine))engine='rep-nano';
const styleOf=id=>STYLES.find(s=>s.id===id)||STYLES[0],engOf=id=>ENGINES.find(e=>e.id===id)||ENGINES[0],lvOf=id=>LEVELS.find(l=>l[0]===id)||LEVELS[1];
const money=v=>v==null?'gratuit temporairement':v===0?'gratuit':'≈ '+v.toFixed(3).replace('.',',')+' $';

function engReady(e){
  if(e.id==='local')return {ok:true};
  if(e.pid==='agnes')return (typeof KEYS!=='undefined'&&KEYS.length)?{ok:true}:{ok:false,why:'clé Agnès à ajouter'};
  if(!hasCreds(e.pid))return {ok:false,why:'clé '+PROV[e.pid].name+' à ajouter'};
  if(!reachable(e.pid))return {ok:false,why:'passerelle personnelle requise'};
  return {ok:true};
}
function engCost(e,n){if(e.id==='local')return 0;if(e.pid==='agnes')return (typeof IMG_TRIAL_FREE!=='undefined'&&IMG_TRIAL_FREE)?null:(typeof imgCost==='function'?imgCost(1,'1K',n):null);return e.usd}
function engState(e){if(e.id==='local')return 'free';if(e.pid==='agnes')return (typeof IMG_TRIAL_FREE!=='undefined'&&IMG_TRIAL_FREE)?'trial':'paid';return 'paid'}
function styleOk(s,e){if(s.real)return e.id!=='local'&&!e.lora;if(e.id==='local')return !!s.local;if(s.multi)return e.multi>1;if(e.lora)return !!s.lora;return true}

/* ---------- Prompt ---------- */
function prompt(s,lv,e,n){
  if(s.real){const who=n>1?'every person in the photos':'the person (or every person, if there are several people) in this photo';
    return `Edit this photo: ${s.p.replace(/the person/g,who)}. ${RLEV[lv]||RLEV.prononcee} Keep everything else exactly the same: same face identity and facial features${s.age?' (apart from the age change)':''}, same expression, same pose, same clothing${/Santa|elf/.test(s.p)?' (apart from the costume)':''}, same background, same lighting and same framing. The result must look like a real, natural, high-quality photograph, not a drawing, not a cartoon, not a painting. No text, no watermark.`}
  const L=lvOf(lv)[2];
  if(e.lora){const l=LORA[s.lora];return `${l.trig} portrait of the person in the photo, ${s.p}, ${L} keep the exaggerated face shape and proportions of the reference photo, the person stays instantly recognizable: same eye colour, same hairline, same hair and beard colour, same glasses if any, same skin tone, same apparent age, hand-drawn illustration, not a photograph, no text.`}
  const who=s.multi?(n>1?'the people shown in the '+n+' reference photos':'all the people in the reference photo'):'the person in the reference photo';
  return `Create a ${s.p}, depicting ${who}. ${L}${exagOn(s,e)?' The reference photo already shows the facial features slightly exaggerated: keep these proportions.':''} Keep ${s.multi?'every person':'the person'} instantly recognizable: same eye shape and colour, same hairstyle and hair colour (including grey hair or baldness), same facial hair, same glasses if any, same skin tone, same age and same clothing. It must look like a real hand-made artwork by a professional caricature artist, not a photo and not a photo filter. Single image, no text, no signature, no watermark, no frame.`;
}
const exagOn=(s,e)=>!!(exag&&s.exag&&!s.multi&&(e.id!=='local'));

/* Aperçu vectoriel du style, ou ta propre dernière caricature dans ce style */
function styleThumb(s){
  const own=(st('caricThumbs',{})||{})[s.id];
  if(own&&/^data:image\/jpeg;base64,/.test(own))return `<img src="${own}" alt="" aria-hidden="true">`;
  const hatch=s.mono?'<g stroke="'+s.ink+'" stroke-width=".6" opacity=".35"><path d="M38 86l14-14M42 92l16-16M80 74l10-10M84 82l12-12"/></g>':'';
  const body=s.body?`<path d="M50 112h20l6 30H44z" fill="#5b7bd5" stroke="${s.ink}" stroke-width="2"/><path d="M50 142l-4 8M70 142l4 8" stroke="${s.ink}" stroke-width="3"/>`:`<path d="M46 118q14-8 28 0l8 32H38z" fill="${s.mono?'#ddd':'#5b7bd5'}" stroke="${s.ink}" stroke-width="2"/>`;
  const sc=s.body?'translate(60 60) scale(1.05) translate(-60 -70)':'';
  return `<svg viewBox="0 0 120 150" aria-hidden="true" focusable="false"><rect width="120" height="150" fill="${s.bg}"/>${body}<g transform="${sc}">
<ellipse cx="60" cy="66" rx="38" ry="44" fill="${s.fill}" stroke="${s.ink}" stroke-width="2.4"/>
<path d="M22 58q4-38 38-40 36 2 38 40-10-20-38-20-28 0-38 20z" fill="${s.hair}" stroke="${s.ink}" stroke-width="2"/>
<ellipse cx="46" cy="62" rx="7" ry="8" fill="#fff" stroke="${s.ink}" stroke-width="1.6"/><ellipse cx="74" cy="62" rx="7" ry="8" fill="#fff" stroke="${s.ink}" stroke-width="1.6"/>
<circle cx="47" cy="63" r="3" fill="${s.ink}"/><circle cx="73" cy="63" r="3" fill="${s.ink}"/>
<path d="M58 66q-6 14 2 18 8 2 6-4" fill="none" stroke="${s.ink}" stroke-width="2"/>
<path d="M38 88q22 26 44 0z" fill="#fff" stroke="${s.ink}" stroke-width="2.2"/>${hatch}</g>
${s.multi?`<ellipse cx="100" cy="96" rx="16" ry="19" fill="${s.fill}" stroke="${s.ink}" stroke-width="1.8"/><path d="M92 102q8 8 16 0" fill="none" stroke="${s.ink}" stroke-width="1.6"/><circle cx="95" cy="92" r="2" fill="${s.ink}"/><circle cx="105" cy="92" r="2" fill="${s.ink}"/>`:''}</svg>`;
}
function saveThumb(id,blob){
  if(!blob)return;const u=URL.createObjectURL(blob);const im=new Image();
  im.onload=()=>{try{const cv=cropTo(im,4/5,200);const t=st('caricThumbs',{})||{};t[id]=cv.toDataURL('image/jpeg',.72);sv('caricThumbs',t)}catch(e){}URL.revokeObjectURL(u)};
  im.onerror=()=>URL.revokeObjectURL(u);im.src=u;
}
function printInfo(w,h){const land=w>h,[a,b]=land?[h,w]:[w,h];const dpi=(pw,ph)=>Math.round(Math.min(a/pw,b/ph));const a4=dpi(8.27,11.69);const q=d=>d>=280?'excellent':d>=200?'très bon':d>=150?'correct':'faible';return `${w} × ${h} px · impression A4 : ${a4} ppp (${q(a4)})`}

/* ---------- Interface ---------- */
function renderStyles(){
  const e=engOf(engine);
  const tile=s=>{const off=!styleOk(s,e);return `<button type="button" class="cst fst${s.real?' creal':''}${s.id===style?' on':''}${off?' off':''}" data-st="${s.id}" aria-pressed="${s.id===style}"${off?' aria-disabled="true"':''}>
    <span class="cth">${s.real?`<span class="cemo" aria-hidden="true">${s.e}</span>`:styleThumb(s)}</span><b>${esc(s.name)}</b><small>${off?(e.id==='local'||e.lora?'Nécessite Nano Banana, Kontext, Gemini ou Agnès':s.multi?'Moteur multi-photos':'Autre moteur'):esc(s.sub)}</small></button>`};
  $c('#caricStyles').innerHTML=`<p class="cgrp">Caricatures dessinées ou peintes</p>`+STYLES.filter(s=>!s.real).map(tile).join('')+`<p class="cgrp" id="caricRealHd">${ic('sparkles')} Transformations réalistes de ta photo <small>coiffure, âge, animal, Noël : l'IA retouche ta vraie photo (rendu photo, pas un dessin). Fonctionne aussi avec plusieurs personnes sur la photo.</small></p>`+STYLES.filter(s=>s.real).map(tile).join('');
  const mb=$c('#caricMoreBox');if(mb)mb.hidden=!styleOf(style).multi;
}
function renderLevel(){
  const s=styleOf(style),e=engOf(engine);
  $c('#caricInt').innerHTML=`<label class="l">${s.real?'Intensité de la transformation':'Niveau d\'exagération'}</label><div class="seg" id="caricLv"></div>
    ${s.exag&&!s.multi&&e.id!=='local'?`<label class="toggle mt"><span style="font-size:13.5px">Exagérer mes traits sur l'appareil avant l'IA <small class="hint">(méthode DJ.O Studio V4 : plus drôle et plus ressemblant)</small></span><span class="sw"><input type="checkbox" id="caricExag" ${exag?'checked':''}><i></i></span></label>`:''}`;
  seg($c('#caricLv'),LEVELS.map(l=>[l[0],l[1]]),level,v=>{level=v;sv('cLevel',v)});
  const x=$c('#caricExag');if(x)x.onchange=()=>{exag=x.checked;sv('cExag',exag)};
}
function renderEngines(){
  const box=$c('#caricEngines');
  box.innerHTML=ENGINES.map(e=>{const r=engReady(e);const c=engCost(e,1);
    return `<button type="button" class="ceng${e.id===engine?' on':''}" data-eng="${e.id}" aria-pressed="${e.id===engine}">
      <span class="cet"><b>${esc(e.name)}</b><small>${esc(e.model)}</small></span>
      <span class="cep ${e.id==='local'?'free':c==null?'trial':''}">${esc(money(c))}<small>${e.id==='local'?'':' / image'}</small></span>
      <span class="ces ${r.ok?'ok':'warn'}">${r.ok?ic('check')+' Prêt':ic('key')+' '+esc(r.why)}</span></button>`}).join('');
  const e=engOf(engine),r=engReady(e);
  const help=!r.ok&&e.pid?(e.pid==='replicate'?`<p class="hint">${ic('info')} <b>Replicate</b> : crée ta clé sur <a href="https://replicate.com/account/api-tokens" target="_blank" rel="noopener">replicate.com</a> (paiement à l'usage). Replicate n'accepte pas les appels directs depuis une application web : il faut aussi ta <b>passerelle personnelle</b> (guide fourni). Tout se règle dans <button class="mini" type="button" data-go="providers">${easy?'Mes réglages → Configuration avancée':'Mes fournisseurs IA'}</button></p>`
    :`<p class="hint">${ic('info')} Ajoute ta clé ${esc(e.pid==='agnes'?'Agnès':PROV[e.pid].name)} dans <button class="mini" type="button" data-go="providers">${easy?'Mes réglages → Configuration avancée':'Mes fournisseurs IA'}</button>.</p>`):'';
  $c('#caricEngInfo').innerHTML=`<p class="hint">${esc(e.note)}${e.id!=='local'&&e.pid!=='agnes'?` Coût estimé ${esc(money(e.usd))} par caricature (tarif public constaté le ${PRICES_DATE}, facturé par ${esc(PROV[e.pid].name)} sur TON compte, peut changer).`:''}</p>${help}`;
}
function renderInfo(){
  const s=styleOf(style),e=engOf(engine),r=engReady(e),go=$c('#caricGo');
  go.disabled=!r.ok||!styleOk(s,e);
  go.innerHTML=ic(e.id==='local'?'palette':'sparkles')+(e.id==='local'?' Créer sur mon appareil (gratuit)':' Créer ma caricature');
}
function ratioOf(){return (FORMATS.find(f=>f[0]===fmt)||FORMATS[0])}
function renderAll(){renderEngines();renderStyles();renderLevel();renderInfo()}
$c('#caricStyles').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;
  if(b.classList.contains('off')){toast(engOf(engine).id==='local'?'Ce style nécessite un moteur IA.':styleOf(b.dataset.st).multi?'Choisis un moteur qui accepte plusieurs photos (Nano Banana, Gemini, Agnès).':'Ce style n\'est pas disponible avec ce moteur.',1);return}
  style=b.dataset.st;sv('cStyle',style);renderStyles();renderLevel();renderInfo()};
$c('#caricEngines').onclick=e=>{const b=e.target.closest('[data-eng]');if(!b)return;engine=b.dataset.eng;sv('cEngine',engine);
  if(!styleOk(styleOf(style),engOf(engine))){const f=STYLES.find(s=>styleOk(s,engOf(engine)));if(f){style=f.id;sv('cStyle',style)}}renderAll()};
seg($c('#caricFmt'),FORMATS.map(f=>[f[0],f[1]]),fmt,v=>{fmt=v;sv('caricFmt',v);showOrig()});

/* ---------- Photo ---------- */
async function readImg(file,max){const url=URL.createObjectURL(file);try{const im=new Image();im.decoding='async';im.src=url;await im.decode();
  const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const cv=document.createElement('canvas');cv.width=Math.round(im.naturalWidth*k);cv.height=Math.round(im.naturalHeight*k);
  cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);return cv}finally{URL.revokeObjectURL(url)}}
async function loadPhoto(file){
  if(!file)return;
  if(!/^image\//.test(file.type)){toast('Choisis une photo (JPG, PNG, WebP ou HEIC selon l\'appareil).',1);return}
  if(file.size>25*1024*1024){toast('Photo trop lourde (25 Mo maximum).',1);return}
  try{photo=await readImg(file,1600);result=null;showOrig();$c('#caricOut').hidden=true}catch(e){toast('Cette photo ne peut pas être lue par le navigateur.',1)}
}
$c('#caricFile').onchange=e=>{loadPhoto(e.target.files[0]);e.target.value=''};
$c('#caricCam').onchange=e=>{loadPhoto(e.target.files[0]);e.target.value=''};
$c('#caricMore').onchange=async e=>{const fs=[...e.target.files].filter(f=>/^image\//.test(f.type)).slice(0,3-morePhotos.length);e.target.value='';
  for(const f of fs){try{morePhotos.push(await readImg(f,1024))}catch(x){toast('Une photo n\'a pas pu être lue.',1)}}showMore()};
function showMore(){const t=$c('#caricMoreTxt');if(t)t.textContent=morePhotos.length?morePhotos.length+' photo(s) en plus':'Une photo de groupe suffit, ou ajoute une photo par personne (jusqu\'à 3 de plus).';const c=$c('#caricMoreClr');if(c)c.hidden=!morePhotos.length}
$c('#caricMoreClr').onclick=()=>{morePhotos=[];showMore()};
function showOrig(){
  const box=$c('#caricOrig');
  if(!photo){box.innerHTML=`<div class="ph">${ic('camera')}<span>Aucune photo pour l'instant</span></div>`;return}
  const cv=cropTo(photo,ratioOf()[3],600);cv.className='corig';cv.setAttribute('role','img');cv.setAttribute('aria-label','Photo d\'origine (cadrage '+fmt+')');
  box.innerHTML='';box.appendChild(cv);
}
window.caricUsePhoto=c=>{photo=c;result=null;showOrig();$c('#caricOut').hidden=true}; // tests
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
    const gs=boxBlur(g,w,h,Math.max(1,1.1*sc));const sk=sketch(gs,w,h,(id==='fusain'?6:3.5)*Math.max(.4,sc));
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
    for(let i=0;i<n;i++){let v=e[i]>th?0:255;if(t[i]<28+30*a)v=0;else if(t[i]<95+35*a&&((i%w+Math.floor(i/w))%Math.max(3,Math.round(5*sc)))===0)v=0;put(i,v*.98,v*.98,v*.96+8)}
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


/* ---------- Exagération des traits sur l'appareil (méthode DJ.O Studio V4) ---------- */
async function exaggerate(cv,lv){
  if(!window.OriaWarp)throw new Error('Module d\'exagération indisponible.');
  const r=await window.OriaWarp.caricaturer(cv,lvOf(lv)[3].exag,MPBASE);return r.canvas;
}
const jpegURL=(cv,max,q)=>cropTo(cv,cv.width/cv.height,max).toDataURL('image/jpeg',q||.88);

/* ---------- Appels aux moteurs : UNE seule requête de création, puis suivi gratuit ---------- */
const status=t=>{$c('#caricStatus').innerHTML=t?'<div class="spin"></div> '+t:''};
async function repCall(path,{method='GET',body,ms=60000}={}){return provJSON(PROV.replicate,PROV.replicate.base+path,{method,key:pcfg('replicate').key,body,ms})}
async function replicateRun(model,input){
  const d=await repCall('/v1/models/'+model+'/predictions',{method:'POST',body:{input},ms:90000});
  if(!d||!d.id)throw new ApiError('Replicate n\'a pas renvoyé de numéro de tâche.',0);
  sv('caricLastJob',{pid:'replicate',id:d.id,t:Date.now(),style,model});
  return replicateWait(d);
}
async function replicateWait(d){
  const t0=Date.now();let fails=0;
  while(!['succeeded','failed','canceled'].includes(d.status)){
    if(Date.now()-t0>10*60*1000){const e=new ApiError('Toujours en cours chez Replicate après 10 minutes. Rien n\'a été relancé : tu pourras récupérer le résultat plus tard (bouton « Récupérer ma dernière caricature »).',0);e.pending=true;throw e}
    await new Promise(r=>setTimeout(r,2500));
    status(`Replicate dessine ta caricature… ${Math.round((Date.now()-t0)/1000)} s (souvent 10 à 60 s, ne relance pas)`);
    try{d=await repCall('/v1/predictions/'+encodeURIComponent(d.id),{ms:30000});fails=0}catch(e){if(e.status&&e.status<500&&e.status!==429)throw e;if(++fails>=12)throw new ApiError('Suivi impossible ('+e.message+'). Le résultat restera récupérable depuis ton compte Replicate.',0);}
  }
  sv('caricLastJob',null);
  if(d.status!=='succeeded')throw new ApiError(d.status==='canceled'?'Création annulée.':'Replicate n\'a pas pu créer l\'image'+(d.error?' : '+String(d.error).slice(0,180):'')+'. Selon Replicate, une prédiction échouée n\'est pas facturée.',0);
  const out=Array.isArray(d.output)?d.output[0]:d.output;
  if(!out||typeof out!=='string')throw new ApiError('Replicate n\'a pas renvoyé d\'image.',0);
  return out;
}
// Téléchargement du résultat : directement, sinon par la passerelle (route « replicate-files », sans clé transmise)
async function fetchResult(url){
  try{const r=await fetchT(url,{},90000);if(r.ok)return await r.blob()}catch(e){}
  const c=pcfg('replicate');
  if(/^https:\/\/replicate\.delivery\//.test(url)&&c.gw){try{const u=new URL(url);const r=await fetchT(c.gw.replace(/\/+$/,'')+'/replicate-files'+u.pathname,{headers:c.gwtok?{'X-Oria-Gateway':c.gwtok}:{}},90000);if(r.ok)return await r.blob()}catch(e){}}
  return null;
}
async function geminiRun(text,imgs,ratio){
  const key=pcfg('gemini').key;
  const parts=[{text}].concat(imgs.map(u=>({inline_data:{mime_type:'image/jpeg',data:u.split(',')[1]}})));
  const r=await fetchT('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent',{method:'POST',
    headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:{responseModalities:['IMAGE'],imageConfig:{aspectRatio:ratio}}})},180000);
  const txt=await r.text();let d;try{d=JSON.parse(txt)}catch(e){d={}}
  if(!r.ok)throw new ApiError(provErr(PROV.gemini,r.status,(d.error&&d.error.message)||txt),r.status);
  const ps=(d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts)||[];
  const im=ps.find(p=>p.inlineData||p.inline_data);
  if(!im){const why=d.candidates&&d.candidates[0]&&d.candidates[0].finishReason;throw new ApiError('Gemini n\'a pas renvoyé d\'image'+(why?' (motif : '+why+')':'')+'. Rien n\'a été relancé.',0)}
  const x=im.inlineData||im.inline_data;
  const bin=atob(x.data);const u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
  return new Blob([u8],{type:x.mimeType||x.mime_type||'image/png'});
}

/* ---------- Création ---------- */
$c('#caricGo').onclick=async()=>{
  if(busy)return;
  if(!photo){toast('Ajoute d\'abord une photo.',1);return}
  const s=styleOf(style),e=engOf(engine),fr=ratioOf(),lvName=lvOf(level)[1];
  if(!styleOk(s,e)){toast('Ce style n\'est pas disponible avec ce moteur.',1);return}
  const r0=engReady(e);if(!r0.ok){toast(e.name+' : '+r0.why+'.',1);return}
  if(e.pid&&typeof Vault!=='undefined'&&Vault.locked()){toast('Déverrouille tes clés d\'abord',1);return unlockFlow()}
  busy=true;const btn=$c('#caricGo');btn.disabled=true;
  try{
    // 1. Préparation sur l'appareil (gratuite)
    let base=cropTo(photo,fr[3],1280);
    if(e.id==='local'||exagOn(s,e)||e.lora){
      status('Exagération de tes traits sur ton appareil…');await new Promise(r=>setTimeout(r,30));
      try{base=await exaggerate(base,level)}catch(x){toast('Traits non exagérés ('+(navigator.onLine?x.message:'module de détection pas encore téléchargé sur cet appareil')+') : la création continue sans cette étape.',1)}
    }
    if(e.id==='local'){
      status('Filtre artistique…');await new Promise(r=>setTimeout(r,30));
      const cv=document.createElement('canvas');applyLocal(s.local,base,cv,{legere:45,prononcee:65,extreme:85}[level],false);
      const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
      const title=s.name+' (sur l\'appareil, '+lvName+')';
      const it=await save('image',blob,'Caricature sur l\'appareil : '+s.name,{title,caric:'local',style:s.id,info:'Traits exagérés + filtre artistique, sur l\'appareil, sans IA'});
      result={blob,kind:'local',style:s,title,it,eng:e};showResult();toast('Caricature prête, gardée dans tes créations.');return;
    }
    // 2. Coût et confirmation AVANT tout envoi
    const imgs=[jpegURL(base,1024,.88)].concat(s.multi?morePhotos.map(c=>jpegURL(c,1024,.85)):[]);
    const cost=engCost(e,imgs.length),stt=engState(e);
    if(routeCfg().mode==='free'&&stt==='paid'){toast('Mode « Gratuit uniquement » : '+e.name+' est payant. Change de mode dans '+(easy?'Mes réglages':'Mes fournisseurs IA')+' (ou choisis « Sans IA, sur l\'appareil »).',1);return}
    if(cost&&typeof budgetGate==='function'&&!await budgetGate(cost,'Cette caricature'))return;
    const pname=e.pid==='agnes'?'Agnès AI':PROV[e.pid].name;
    const ok=await confirmBox(s.real?'Transformer ta photo ?':'Créer la caricature ?',`<p><b>${esc(s.name)}</b> · ${s.real?'intensité':'exagération'} <b>${esc(lvName)}</b> · ${esc(fr[1].toLowerCase())}</p>
      <p>${esc(e.name)} <small class="hint">(${esc(e.model)}${e.lora?' + LoRA '+esc(LORA[s.lora].name):''})</small></p>
      <div class="costbar${stt==='paid'?'':' free'}"><span>💰 Coût estimé : <b>${esc(money(cost))}</b>${cost?' pour 1 image':''}</span></div>
      <p class="hint">${stt==='paid'?`Facturé par ${esc(pname)} sur <b>ton</b> compte, au tarif public constaté le ${PRICES_DATE} (il peut changer). `:''}${imgs.length>1?imgs.length+' photos sont envoyées':'Ta photo est envoyée'} à ${esc(pname)} uniquement${e.pid==='replicate'?' (via ta passerelle personnelle)':''}. <b>Une seule demande</b>, jamais relancée automatiquement.</p>`,{yes:'Créer'});
    if(!ok)return;
    // 3. Envoi unique
    const P=prompt(s,level,e,imgs.length),ratio=fr[2],L=lvOf(level)[3];
    let blob=null,url=null;status('Envoi à '+pname+'…');
    if(e.pid==='replicate'){
      let input;
      if(e.id==='rep-nano')input={prompt:P,image_input:imgs,aspect_ratio:ratio,output_format:'jpg'};
      else if(e.id==='rep-kontext')input={prompt:P,input_image:imgs[0],aspect_ratio:ratio,output_format:'jpg',safety_tolerance:2};
      else input={prompt:P,image:imgs[0],prompt_strength:L.ps,lora_weights:LORA[s.lora].url,lora_scale:L.ls,num_outputs:1,num_inference_steps:28,guidance:3.5,output_format:'jpg',output_quality:95,megapixels:'1'};
      url=await replicateRun(e.model,input);status('Téléchargement de la caricature…');blob=await fetchResult(url);
    }else if(e.pid==='gemini'){blob=await geminiRun(P,imgs,ratio)}
    else if(e.pid==='fal'){
      const d=await falRun(e.model,{prompt:P,image_urls:imgs,num_images:1,output_format:'jpeg',aspect_ratio:ratio},{onStatus:(x,q)=>status('fal.ai dessine ta caricature… '+(q?'(file d\'attente : '+q+') ':'')+'ne relance pas')});
      url=d.images&&d.images[0]&&d.images[0].url;if(!url)throw new ApiError('fal.ai n\'a pas renvoyé d\'image.',0);blob=await fetchResult(url);
    }else if(e.pid==='agnes'){status('Agnès crée ta caricature… (jusqu\'à 2 minutes, ne relance pas)');url=await genImage(P,ratio,imgs,{size:'1K'})}
    track(e.pid,e.model,{usd:cost||0,kind:'image'});if(typeof genLog==='function')genLog({kind:'image',prov:e.pid,model:e.model,usd:cost||0,status:'ok'});
    const title=(s.real?'':'Caricature ')+s.name+' ('+lvName+')';
    const it=await save('image',blob||url,(s.real?'Transformation IA : ':'Caricature IA : ')+s.name,{title,caric:e.id,style:s.id,info:(s.real?'Transformation réaliste IA · ':'Caricature IA · ')+e.name+(e.lora?' + LoRA '+LORA[s.lora].name:'')});
    if(blob)saveThumb(s.id,blob);
    result={blob:it.blob||blob||null,url:(it.blob||blob)?null:url,kind:'ai',style:s,title,it,eng:e};
    showResult();toast((s.real?'Photo transformée':'Caricature prête')+', gardée dans tes créations.');
  }catch(err){
    if(e.pid)track(e.pid,e.model,{ok:false,err:err&&err.message,kind:'image'});
    toast('La caricature n\'a pas pu être créée : '+(err&&err.message||err),1);if(typeof log==='function')log('Caricature',err&&err.message);
  }finally{busy=false;btn.disabled=false;status('');renderInfo();renderResume()}
};

/* Récupérer la dernière création Replicate restée en cours (suivi gratuit, aucune nouvelle création) */
function renderResume(){
  const j=st('caricLastJob',null),box=$c('#caricResume');if(!box)return;
  const fresh=j&&j.id&&Date.now()-j.t<24*3600e3&&hasCreds('replicate')&&reachable('replicate');
  box.innerHTML=fresh?`<p class="hint">${ic('info')} Une caricature Replicate n'a pas été récupérée. <button class="mini" type="button" id="caricResumeBtn">${ic('download')} Récupérer ma dernière caricature (gratuit)</button> <button class="mini" type="button" id="caricResumeX">Oublier</button></p>`:'';
  if(!fresh)return;
  $c('#caricResumeX').onclick=()=>{sv('caricLastJob',null);renderResume()};
  $c('#caricResumeBtn').onclick=async()=>{if(busy)return;busy=true;try{status('Lecture de la tâche chez Replicate…');const d=await repCall('/v1/predictions/'+encodeURIComponent(j.id),{ms:30000});
    const url=await replicateWait(d);const blob=await fetchResult(url);const s=styleOf(j.style);const title='Caricature '+s.name;
    const it=await save('image',blob||url,'Caricature IA : '+s.name,{title,caric:'replicate',style:s.id,info:'Caricature IA · Replicate · '+j.model});
    result={blob:it.blob||blob||null,url:(it.blob||blob)?null:url,kind:'ai',style:s,title,it,eng:ENGINES[0]};if(!photo)photo=null;showResult();toast('Caricature récupérée.')}
    catch(e){toast(e.message,1)}finally{busy=false;status('');renderResume()}};
}

function resultSrc(){if(result.blob){const u=URL.createObjectURL(result.blob);liveURLs.add(u);return u}return result.url}
function showResult(){
  const box=$c('#caricOut');box.hidden=false;
  const after=resultSrc();
  $c('#caricKind').innerHTML=result.kind==='ai'?`<span class="tag f-paid">${ic('sparkles')} Caricature IA · ${esc(result.eng?result.eng.name:'')}</span> <span class="hint" id="caricRes"></span>`:`<span class="tag f-local">${ic('palette')} Sur l'appareil, sans IA</span> <span class="hint" id="caricRes"></span>`;
  const cmp=$c('#caricCmp');
  if(!photo){cmp.innerHTML=`<img class="ca" src="${safeUrl(after)}" alt="${esc(result.title)}">`;return}
  const before=cropTo(photo,ratioOf()[3],1000);cmp.style.aspectRatio=before.width+'/'+before.height;
  cmp.innerHTML=`<img class="ca" src="${safeUrl(after)}" alt="Après : ${esc(result.title)}"><div class="cb" style="width:50%"><img alt="Avant : photo d'origine"></div><input type="range" min="0" max="100" value="50" aria-label="Comparer avant et après" class="cr"><span class="cl l">Avant</span><span class="cl r">Après</span>`;
  cmp.querySelector('.cb img').src=before.toDataURL('image/jpeg',.85);
  const bw=cmp.querySelector('.cb');cmp.querySelector('.cr').oninput=ev=>bw.style.width=ev.target.value+'%';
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
const fname=ext=>'ORIA-caricature-'+(result.style.id)+'-'+new Date().toISOString().slice(0,10)+ext;
$c('#caricOut').onclick=async ev=>{const b=ev.target.closest('[data-ca]');if(!b||!result)return;const a=b.dataset.ca;
  if(a==='jpg'||a==='png'){const bl=await exportAs(a==='jpg'?'image/jpeg':'image/png');if(bl)downloadAny(bl,fname('.'+a))}
  if(a==='share'){const bl=await exportAs('image/jpeg');if(!bl)return;const f=new File([bl],fname('.jpg'),{type:'image/jpeg'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:BRAND})}catch(x){}}else{downloadAny(bl,fname('.jpg'));toast('Partage non disponible ici : l\'image a été téléchargée.')}}
  if(a==='again'){result=null;$c('#caricOut').hidden=true;window.scrollTo({top:0,behavior:'smooth'})}
  if(a==='new'){result=null;photo=null;morePhotos=[];showMore();$c('#caricOut').hidden=true;showOrig();window.scrollTo({top:0,behavior:'smooth'})}
};
// Les clés peuvent changer ailleurs (Mes fournisseurs IA) : on rafraîchit l'état en revenant sur la vue
new MutationObserver(()=>{if($c('#v-caric').classList.contains('on')){renderAll();renderResume()}}).observe($c('#v-caric'),{attributes:true,attributeFilter:['class']});

renderAll();showOrig();showMore();renderResume();
// Utilisés par les tests (aucune clé exposée)
window.caricPickReal=()=>{const e=engOf(engine);if(!styleOk(STYLES.find(s=>s.real),e)){const ok=ENGINES.find(x=>x.id!=='local'&&!x.lora&&engReady(x).ok)||ENGINES[0];engine=ok.id;sv('cEngine',engine)}
  if(!styleOf(style).real){style=STYLES.find(s=>s.real).id;sv('cStyle',style)}renderAll();const h=$c('#caricRealHd');if(h)h.scrollIntoView({behavior:'smooth',block:'start'})};
window.CARIC={STYLES,REAL,ENGINES,LEVELS,prompt,engCost,styleOk,applyLocal,cropTo};window.caricApplyLocal=applyLocal;window.caricCropTo=cropTo;
})();
