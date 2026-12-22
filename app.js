/* ORIA PRO / ORIA EASY 3.0 — moteur commun (PWA 100 % côté navigateur). Ancien nom : Djo AI.
   Aucune clé API n'est écrite dans ce fichier : l'utilisateur saisit la sienne dans Réglages.
   Sources des modèles : documentation officielle wiki.agnes-ai.com (llms-full.txt, vérifiée le 21/12/2026) :
   Agnes 3.0 Flash, Agnes Image 2.5 Flash, Agnes Video 2.5 / 2.5 Flash / 3.0 Preview, page Tarifs. */
"use strict";
const APP_VERSION='3.0.1';

/* ================= CONFIG ================= */
const API='https://apihub.agnes-ai.com/v1';
const POLL='https://apihub.agnes-ai.com/agnesapi';

// Modèles de conversation. auto:true = utilisable en secours automatique (gratuit ou très peu cher).
const TXT_MODELS=[
  {id:'agnes-3.0-flash',label:'Agnes 3.0 Flash (recommandé, gratuit temporairement)',auto:true},
  {id:'agnes-3.0-pro',label:'Agnes 3.0 Pro (payant au jeton)'},
  {id:'agnes-2.5-pro',label:'Agnes 2.5 Pro (payant au jeton)'},
  {id:'agnes-2.5-flash',label:'Agnes 2.5 Flash (ancien, tarif inconnu)',legacy:true}
];
// Modèles d'image
const IMG_MODELS=[
  {id:'agnes-image-2.5-flash',label:'Agnes Image 2.5 Flash (recommandé)'},
  {id:'agnes-image-2.1-flash',label:'Agnes Image 2.1 Flash'},
  {id:'agnes-image-2.0-flash',label:'Agnes Image 2.0 Flash (rapide)'}
];
// [valeur API, libellé, prix public $/image, réservé au mode expert]
const IMG_SIZES=[['1K','1K',0.010,false],['2K','2K',0.018,false],['3K','3K',0.021,true],['4K','4K',0.024,true]];
const IMG_RATIOS_MAIN=[['9:16','📱 Portrait'],['1:1','⬜ Carré'],['16:9','🖥️ Paysage']];
const IMG_RATIOS_X=[['3:4','Portrait 3:4'],['2:3','Portrait 2:3'],['4:3','Paysage 4:3'],['3:2','Paysage 3:2'],['21:9','Cinéma 21:9']];
const IMG_REF_MAX=4,IMG_REF_FREE=3,IMG_REF_PRICE=0.003;

// Modèles vidéo : identifiants officiels uniquement.
// price = tarif public en $ par seconde de vidéo produite (peut être offert selon ton compte/ta formule).
const VIDEO_MODELS={
  'agnes-video-v2.0':{
    name:'Ancien modèle v2.0',desc:'agnes-video-v2.0 · retiré de la documentation actuelle',
    kind:'v2',i2v:true,last:false,
    ratios:[['9:16','📱 Vertical'],['16:9','🖥️ Horizontal'],['1:1','⬜ Carré']],
    // num_frames documentés (règle 8n+1), 24 images/s
    durations:[[3,81],[5,121],[7,161],[10,241]],defDur:5,
    res:{'480p':{'9:16':[480,832],'16:9':[832,480],'1:1':[640,640]},'720p':{'9:16':[704,1280],'16:9':[1280,704],'1:1':[960,960]}},
    resList:['480p','720p'],defRes:'480p',
    price:()=>null,legacy:true,priceNote:'⚠️ Ce modèle n\'apparaît plus dans la documentation officielle actuelle d\'Agnès : il peut cesser de fonctionner. Son tarif est inconnu : il peut être facturé.'
  },
  'agnes-video-2.5-flash':{
    name:'Rapide 720p',desc:'agnes-video-2.5-flash · texte ou image → vidéo · gratuit actuellement',
    kind:'v25',i2v:true,last:true,
    ratios:[['9:16','📱 Vertical'],['16:9','🖥️ Horizontal'],['1:1','⬜ Carré'],['3:4','3:4'],['4:3','4:3'],['21:9','21:9']],
    durations:[[4],[5],[6],[8],[10],[12]],defDur:5,
    resList:['720P'],defRes:'720P',
    price:()=>0.025,trial:()=>0,priceNote:'Offre d\'essai Agnès : 0 $ par seconde pour une durée limitée (tarif public 0,025 $/s).'
  },
  'agnes-video-2.5':{
    name:'Haute qualité',desc:'agnes-video-2.5 · texte ou image → vidéo, jusqu\'à 2K',
    kind:'v25',i2v:true,last:true,
    ratios:[['9:16','📱 Vertical'],['16:9','🖥️ Horizontal'],['1:1','⬜ Carré'],['3:4','3:4'],['4:3','4:3'],['21:9','21:9']],
    durations:[[4],[5],[6],[8],[10],[12]],defDur:5,
    resList:['720P','1080P','1K','2K'],defRes:'720P',
    price:r=>({'720P':0.025,'1080P':0.04,'1K':0.04,'2K':0.055})[r]||0.055
  },
  'agnes-video-3.0-preview':{
    name:'Cinéma 1080p (aperçu)',desc:'agnes-video-3.0-preview · texte → vidéo uniquement',
    kind:'v30',i2v:false,last:false,
    // Valeurs officiellement confirmées uniquement (exemple de la doc : 5 s, 16:9, 1080P)
    ratios:[['16:9','🖥️ Horizontal']],
    durations:[[5]],defDur:5,
    resList:['1080P'],defRes:'1080P',
    price:()=>0.08,priceNote:'Modèle en aperçu, payant (0,08 $/s), accès prioritaire via l\'Agent Plan. Seuls 5 s, 16:9 et 1080P sont confirmés par la documentation. La création peut être longue.'
  }
};
const VIDEO_ORDER=['agnes-video-2.5-flash','agnes-video-2.5','agnes-video-3.0-preview','agnes-video-v2.0'];
// Modèles vidéo d'autres fournisseurs (fal.ai, MiniMax), affichés seulement si le fournisseur est configuré.
Object.entries(EXT_VIDEO).forEach(([id,m])=>{VIDEO_MODELS[id]=m;VIDEO_ORDER.push(id)});
const vidProv=m=>m.prov||'agnes';
const vidAvail=id=>{const m=VIDEO_MODELS[id];return vidProv(m)==='agnes'||usable(vidProv(m))};
// Prix actuel (offre d'essai) si différent du tarif public
const vidNowPrice=(m,res)=>m.trial?m.trial(res):m.price(res);
// Trois états clairement distincts : gratuit temporairement / payant (tarif connu) / tarif inconnu
const priceState=m=>m.trial?'trial':(m.price(m.defRes)==null?'unknown':'paid');
const IMG_TRIAL_FREE=true; // page Tarifs : toutes les images sont actuellement à 0 $

/* ================= OUTILS ================= */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// URL sûre pour un attribut src (http(s), data:image|video|audio, blob:)
const safeUrl=u=>{u=String(u||'');return /^(https?:|blob:|data:(image|video|audio)\/)/i.test(u)?esc(u):''};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Édition : <html data-edition="easy"> pour ORIA EASY, sinon ORIA PRO.
const EDITION=document.documentElement.dataset.edition==='easy'?'easy':'pro';
const BRAND=EDITION==='easy'?'ORIA EASY':'ORIA PRO';
// Espaces de stockage : PRO garde le préfixe « vs_ » et la base « voanh-studio » (données Djo AI 1.0 à 3.0 conservées, rien n'est renommé) ;
// EASY a ses propres espaces, indépendants (même origine : ce n'est pas une barrière de sécurité, voir le rapport).
const NS=EDITION==='easy'?'oe_':'vs_';
const DBNAME=EDITION==='easy'?'oria-easy':'voanh-studio';
const store={get(k,d){try{const v=localStorage.getItem(NS+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(NS+k,JSON.stringify(v));return true}catch(e){return false}},del(k){try{localStorage.removeItem(NS+k)}catch(e){}}};
const money=v=>v<=0?'0 $':v<0.001?'< 0,001 $':v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:3})+' $';
const fmtBytes=b=>b<1024?b+' o':b<1048576?(b/1024).toFixed(0)+' Ko':b<1073741824?(b/1048576).toFixed(1).replace('.',',')+' Mo':(b/1073741824).toFixed(2).replace('.',',')+' Go';
const fmtDate=t=>new Date(t).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});

let KEYS=store.get('keys',[]),keyIdx=0;
PCFG=(()=>{const v=store.get('prov',{});return v&&typeof v==='object'?v:{}})();
if(!Array.isArray(KEYS))KEYS=[];

function redact(s){s=String(s);for(const k of (typeof allSecrets==='function'?allSecrets():KEYS))if(k&&k.length>6)s=s.split(k).join('••••');return s.replace(/Bearer\s+[\w\-.]+/gi,'Bearer ••••')}
function log(...a){const line='['+new Date().toLocaleTimeString('fr-FR')+'] '+redact(a.join(' '));const el=$('#log');if(el)el.textContent=(line+'\n'+el.textContent).slice(0,8000);console.log(line)}
let tT;function toast(m,err){const t=$('#toast');t.textContent=m;t.className='toast on'+(err?' err':'');clearTimeout(tT);tT=setTimeout(()=>t.className='toast',err?5200:3200)}

// Empreinte non réversible d'une clé (pour savoir quelle clé a créé une vidéo, sans stocker la clé une 2e fois)
function keyFp(k){let h=2166136261;for(let i=0;i<k.length;i++){h^=k.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)+'-'+k.length}
function keyByFp(fp){return KEYS.find(k=>keyFp(k)===fp)||null}

/* ================= MESSAGES D'ERREUR COMPRÉHENSIBLES ================= */
class ApiError extends Error{constructor(msg,status,raw){super(msg);this.status=status;this.raw=raw}}
function friendly(status,raw){
  const r=redact(String(raw||'')).slice(0,160);
  const M={
    400:'Agnès a refusé la demande : un réglage (format, durée, résolution ou image) n\'est pas accepté par ce modèle.',
    401:'Clé API refusée. Vérifie ta clé dans ⚙️ Réglages (sans espace en trop).',
    402:'Crédit ou quota insuffisant sur ton compte Agnès.',
    403:'Ce modèle n\'est pas activé pour ta clé API (droits du compte).',
    404:'Modèle ou adresse introuvable chez Agnès.',
    408:'Le service a mis trop de temps à répondre.',
    409:'Une demande identique est déjà en cours.',
    413:'Image trop lourde : essaie avec une photo plus petite.',
    415:'Format de fichier non pris en charge (utilise JPG, PNG ou WEBP).',
    422:'Réglage refusé : valeur hors des limites du modèle (taille, durée, image illisible…).',
    429:'Trop de demandes en même temps : attends une minute avant de réessayer.'
  };
  let m=M[status]||(status>=500?'Le service Agnès est momentanément indisponible. Réessaie plus tard.':'Erreur inattendue (code '+status+').');
  if(r&&[400,404,422].includes(status))m+=' Détail : '+r;
  return m;
}
const NET_MSG='Pas de connexion internet ou service Agnès injoignable.';

/* ================= NAVIGATION ================= */
function go(v){document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));document.querySelectorAll('nav button').forEach(b=>{const on=b.dataset.v===v;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false')});document.body.dataset.mod=v;if(v==='gallery')renderGallery();if(v==='settings')renderStorage();if(v==='providers')renderProviders();if(v==='home')renderHome();if(v==='voice')renderVoice();store.set('lastView',v);window.scrollTo(0,0)}
$('#nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.v)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){e.preventDefault();go(b.dataset.go)}});

function seg(el,opts,val,cb){el.innerHTML=opts.map(o=>`<button type="button" data-k="${esc(o[0])}" class="${o[0]===val?'on':''}">${esc(o[1])}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(!b)return;el.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));cb(b.dataset.k)}}
function chips(el,opts,val,cb,multi){el.innerHTML=opts.map(o=>`<button type="button" class="chip ${o[0]===val?'on':''}" data-k="${esc(o[0])}">${esc(o[1])}</button>`).join('');el.onclick=e=>{const b=e.target.closest('.chip');if(!b)return;const was=b.classList.contains('on');el.querySelectorAll('.chip').forEach(x=>x.classList.remove('on'));if(!was||!multi)b.classList.add('on');cb(b.classList.contains('on')?b.dataset.k:'')}}

/* ================= FEUILLE DE CONFIRMATION ================= */
let sheetRes=null;
function sheet({title,html,yes='Confirmer',no='Annuler',danger=false,remember=null,yesOnly=false}){
  return new Promise(res=>{
    if(remember&&store.get(remember,false))return res(true);
    if(sheetRes)sheetRes(false);
    sheetRes=res;
    $('#sTitle').textContent=title;$('#sBody').innerHTML=html;
    $('#sYes').textContent=yes;$('#sYes').classList.toggle('danger',danger);$('#sYes').hidden=false;
    $('#sNo').textContent=no;$('#sNo').hidden=!!yesOnly;
    $('#sRemember').hidden=!remember;$('#sRememberIn').checked=false;
    if(remember)$('#sRememberTxt').textContent='Ne plus demander pour ce type de création';
    $('#sheet').classList.add('on');setTimeout(()=>$('#sYes').focus(),30);
    $('#sYes').onclick=()=>{if(remember&&$('#sRememberIn').checked)store.set(remember,true);closeSheet(true)};
    $('#sNo').onclick=()=>closeSheet(false);
  });
}
function closeSheet(v){$('#sheet').classList.remove('on');const r=sheetRes;sheetRes=null;if(r)r(v)}
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#sheet').classList.contains('on'))closeSheet(false);else if($('#modal').classList.contains('on'))closeM()}});
const confirmBox=(title,html,opts={})=>sheet({title,html,...opts});

/* ================= API ================= */
function nextKey(){if(!KEYS.length)throw new ApiError('Ajoute ta clé Agnès dans ⚙️ Réglages',0);const k=KEYS[keyIdx%KEYS.length];keyIdx++;return k}
// Un seul envoi, jamais de nouvel essai automatique (évite toute double facturation).
async function apiOnce(path,body,key,signal){
  let r;
  try{r=await fetch(API+path,{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)})}
  catch(e){if(e.name==='AbortError')throw e;const er=new ApiError(NET_MSG,0);er.network=true;throw er}
  const txt=await r.text();let d;try{d=JSON.parse(txt)}catch(e){d={raw:txt}}
  if(!r.ok){const m=(d.error&&(d.error.message||d.error))||d.message||d.detail||d.raw||'';const raw=typeof m==='string'?m:JSON.stringify(m);log('HTTP',r.status,path,raw.slice(0,300));throw new ApiError(friendly(r.status,raw),r.status,raw)}
  return d;
}
function chatModelOrder(){let pref=store.get('chatModel','agnes-3.0-flash');if(!TXT_MODELS.find(m=>m.id===pref))pref='agnes-3.0-flash';const ids=TXT_MODELS.filter(m=>m.auto).map(m=>m.id);return [pref,...ids.filter(i=>i!==pref)]}
// Petites tâches texte (améliorer un prompt, composer une musique) : sélecteur intelligent, mode gratuit respecté.
async function chat(system,user,{temperature=.8,max_tokens=1200}={}){
  const r=await smartChat([{role:'system',content:system},{role:'user',content:user}],{temperature,max_tokens});
  return r.text;
}
function imgPrice(size){const s=IMG_SIZES.find(x=>x[0]===size);return s?s[2]:0.024}
function imgCost(n,size,nrefs){return n*(imgPrice(size)+Math.max(0,nrefs-IMG_REF_FREE)*IMG_REF_PRICE)}
// Génération d'image : un seul envoi (payant au tarif public).
async function genImage(prompt,ratio,refs,opt={}){
  const model=opt.model||store.get('imgModel','agnes-image-2.5-flash');
  const body={model,prompt,n:1,size:opt.size||'1K',ratio,extra_body:{response_format:'url'}};
  if(refs&&refs.length)body.extra_body.image=refs.slice(0,IMG_REF_MAX);
  const d=await apiOnce('/images/generations',body,nextKey());
  const it=d.data&&d.data[0];
  const u=it&&(it.url||(it.b64_json&&'data:image/png;base64,'+it.b64_json));
  if(!u)throw new ApiError('L\'image n\'est pas arrivée dans la réponse d\'Agnès.',0);
  return u;
}
function parseJSON(t){t=String(t).replace(/```json|```/g,'').trim();const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<0)throw new Error('JSON introuvable');return JSON.parse(t.slice(a,b+1))}

/* ================= FICHIERS / GALERIE (IndexedDB d'origine « voanh-studio ») ================= */
let DB=null;
function db(){return new Promise((res,rej)=>{if(DB)return res(DB);try{const r=indexedDB.open(DBNAME,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('items'))r.result.createObjectStore('items',{keyPath:'id'})};r.onsuccess=()=>{DB=r.result;res(DB)};r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function dbPut(it){const d=await db();await new Promise((r,j)=>{const t=d.transaction('items','readwrite');t.objectStore('items').put(it);t.oncomplete=r;t.onerror=()=>j(t.error);t.onabort=()=>j(t.error)})}
async function dbAll(){try{const d=await db();return await new Promise((r,j)=>{const q=d.transaction('items').objectStore('items').getAll();q.onsuccess=()=>r(q.result||[]);q.onerror=()=>j(q.error)})}catch(e){log('Galerie',e.message);return []}}
async function dbDel(id){try{const d=await db();await new Promise(r=>{const t=d.transaction('items','readwrite');t.objectStore('items').delete(id);t.oncomplete=r;t.onerror=r})}catch(e){}}
async function dbClear(){try{const d=await db();await new Promise(r=>{const t=d.transaction('items','readwrite');t.objectStore('items').clear();t.oncomplete=r;t.onerror=r})}catch(e){}}
async function toBlob(u){try{const r=await fetch(u);if(!r.ok)throw 0;return await r.blob()}catch(e){return null}}
function blobToDataURL(b){return new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}
async function save(type,src,prompt,extra={}){
  const blob=src instanceof Blob?src:await toBlob(src);
  const it={id:Date.now()+'_'+Math.random().toString(36).slice(2,7),type,prompt,created:Date.now(),blob:blob||null,url:blob?null:src,...extra};
  // Adresse publique d'origine (utile pour animer l'image avec les modèles vidéo 2.5)
  if(typeof src==='string'&&/^https:/.test(src))it.srcUrl=src;
  try{await dbPut(it)}catch(e){log('Galerie',e.message);toast('Stockage plein : la création n\'a pas pu être gardée dans la Galerie. Télécharge-la.',1)}
  return it;
}
// Les adresses temporaires (blob:) sont libérées quand on change de vue pour éviter de saturer la mémoire.
const liveURLs=new Set();
function itemSrc(it){if(it.blob){const u=URL.createObjectURL(it.blob);liveURLs.add(u);return u}return it.url}
function freeURLs(){liveURLs.forEach(u=>URL.revokeObjectURL(u));liveURLs.clear()}
function extOf(it){if(it.type==='music')return '.wav';if(it.type==='audio')return (it.blob&&/wav/.test(it.blob.type))?'.wav':'.mp3';if(it.type==='doc')return '.md';const t=(it.blob&&it.blob.type)||'';if(it.type==='video')return t.includes('webm')?'.webm':'.mp4';return t.includes('png')?'.png':t.includes('webp')?'.webp':'.jpg'}
function download(src,name){const a=document.createElement('a');a.href=src;a.download=name;a.rel='noopener';a.target='_blank';document.body.appendChild(a);a.click();a.remove()}
async function downloadAny(u,name){const b=u instanceof Blob?u:await toBlob(u);if(b){const x=URL.createObjectURL(b);download(x,name);setTimeout(()=>URL.revokeObjectURL(x),30000)}else download(u,name)}
async function shareAny(u,name,type){try{const b=u instanceof Blob?u:await toBlob(u);if(b){const f=new File([b],name,{type:b.type||type});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:BRAND});return}}}catch(e){if(e&&e.name==='AbortError')return}downloadAny(u,name)}

/* ================= CLÉS ================= */
function renderKeys(){
  $('#keyList').innerHTML=KEYS.map((k,i)=>`<div class="keyrow"><span>🔑 ${esc(k.slice(0,4))}••••${esc(k.slice(-4))}</span><button class="mini" data-i="${i}" type="button">Retirer</button></div>`).join('')||'<p class="hint" style="margin:0 0 8px">Aucune clé pour l\'instant.</p>';
  const np=PROVIDERS.filter(p=>hasCreds(p.id)).length;$('#keydot').classList.toggle('on',np>0);$('#keydot span').textContent=Vault.locked()?'🔒 Verrouillé':np?np+' fournisseur'+(np>1?'s':''):'Aucun fournisseur';
}
$('#keyList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(!await confirmBox('Retirer cette clé ?','<p>La clé sera retirée de cet appareil. Les vidéos en cours créées avec elle ne pourront plus être suivies.</p>',{yes:'Retirer',danger:true}))return;
  KEYS.splice(+b.dataset.i,1);saveKeys();renderKeys()};
$('#keyAdd').onclick=()=>{const v=$('#keyIn').value.trim();if(!v)return;v.split(/[\s,;]+/).filter(Boolean).forEach(k=>{if(!KEYS.includes(k))KEYS.push(k)});saveKeys();$('#keyIn').value='';renderKeys();renderChat();toast('Clé ajoutée ✓')};
$('#keyTest').onclick=async()=>{const b=$('#keyTest');const old=b.textContent;b.disabled=true;b.textContent='Test…';const r=await testProvider('agnes');toast(r.ok?r.msg:r.msg,!r.ok);b.disabled=false;b.textContent=old;if(typeof renderProviders==='function'&&$('#v-providers').classList.contains('on'))renderProviders()};
$('#keydot').onclick=()=>go('providers');

/* ================= MODE EXPERT ================= */
function setExpert(on){document.body.classList.toggle('expert',!!on);store.set('expert',!!on)}
$('#expertTgl').checked=store.get('expert',false);setExpert($('#expertTgl').checked);
$('#expertTgl').onchange=e=>{setExpert(e.target.checked);renderImgOpts();renderVideoOpts();if(typeof renderVoice==='function')renderVoice();toast(e.target.checked?'Mode expert activé':'Mode simple')};
$('#imgModel').innerHTML=IMG_MODELS.map(m=>`<option value="${m.id}">${esc(m.label)}</option>`).join('');
$('#imgModel').value=store.get('imgModel','agnes-image-2.5-flash');
$('#imgModel').onchange=e=>store.set('imgModel',e.target.value);

/* ================= IMAGES ================= */
const STYLES=[['','Libre'],['photo','📷 Photo réaliste'],['cine','🎞️ Cinéma'],['anime','🌸 Anime'],['cartoon','🧸 3D cartoon'],['aqua','🖌️ Aquarelle'],['huile','🖼️ Peinture à l\'huile'],['neon','🌃 Néon cyberpunk'],['pixel','👾 Pixel art'],['croquis','✏️ Croquis'],['fantasy','🐉 Fantasy']];
const STYLE_TXT={photo:'photorealistic, natural light, 50mm lens, highly detailed, sharp focus',cine:'cinematic film still, anamorphic lens, dramatic lighting, color graded, shallow depth of field',anime:'anime illustration, vibrant colors, clean line art, studio anime style',cartoon:'3D animated movie style, soft global illumination, expressive characters, octane render',aqua:'delicate watercolor painting, soft washes, paper texture',huile:'oil painting, visible brush strokes, rich textures, classical composition',neon:'cyberpunk, neon lights, rainy night, reflections, purple and cyan glow',pixel:'pixel art, 16-bit retro game style, crisp pixels',croquis:'pencil sketch, graphite, hand-drawn lines, paper',fantasy:'epic fantasy concept art, magical atmosphere, highly detailed'};
let imgStyle='',imgRatio=store.get('imgRatio','9:16'),imgSize=store.get('imgSize','1K'),imgRefs=[];
chips($('#imgStyles'),STYLES,'',v=>imgStyle=v);
function renderImgOpts(){
  const expert=document.body.classList.contains('expert');
  if(!expert&&!IMG_RATIOS_MAIN.find(r=>r[0]===imgRatio))imgRatio='9:16';
  if(!expert&&IMG_SIZES.find(s=>s[0]===imgSize&&s[3]))imgSize='1K';
  seg($('#imgRatio'),IMG_RATIOS_MAIN,imgRatio,v=>{imgRatio=v;store.set('imgRatio',v);$('#imgRatioX').querySelectorAll('.chip').forEach(c=>c.classList.remove('on'));updImgCost()});
  chips($('#imgRatioX'),IMG_RATIOS_X,imgRatio,v=>{imgRatio=v||'9:16';store.set('imgRatio',imgRatio);$('#imgRatio').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===imgRatio));updImgCost()});
  seg($('#imgSize'),IMG_SIZES.filter(s=>expert||!s[3]).map(s=>[s[0],s[1]]),imgSize,v=>{imgSize=v;store.set('imgSize',v);updImgCost()});
  renderImgEngine();updImgCost();
}
function updImgCost(){const n=+$('#imgN').value;const el=$('#imgCost');const eng=curImgEngine();
  if(!eng){el.className='costbar';el.innerHTML='<span>⚠️ Aucun moteur d\'image disponible</span><span class="v">—</span>';return}
  const ci=imgCostInfo(eng,n,imgSize,imgRefs.length);
  el.className='costbar'+(isFreeNow(ci.st)?' free':'');el.innerHTML=`<span>💰 ${esc(ci.txt)}</span><span class="v">${esc(ci.v)}</span>`}
$('#imgN').oninput=e=>{$('#imgNLab').textContent=e.target.value;updImgCost()};

async function fileToSmallDataURL(file,max=1280){
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error('Image illisible'));i.src=url});
    const s=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.88);
  }finally{URL.revokeObjectURL(url)}
}
function renderRefs(){$('#imgRefs').innerHTML=imgRefs.map((r,i)=>`<div><img src="${safeUrl(r)}" alt=""><button data-i="${i}" type="button" aria-label="Retirer">✕</button></div>`).join('');updImgCost()}
$('#imgRefIn').onchange=async e=>{for(const f of [...e.target.files]){if(imgRefs.length>=IMG_REF_MAX){toast('4 images de référence au maximum');break}try{imgRefs.push(await fileToSmallDataURL(f))}catch(err){toast(err.message,1)}}e.target.value='';renderRefs()};
$('#imgRefs').onclick=e=>{const b=e.target.closest('button');if(b){imgRefs.splice(+b.dataset.i,1);renderRefs()}};

async function busy(btn,label,fn){const old=btn.innerHTML;btn.disabled=true;btn.innerHTML='<span class="spin" style="width:18px;height:18px;margin:0;border-width:2px"></span> '+esc(label);try{return await fn()}catch(e){toast(e.message,1);log(e.message)}finally{btn.disabled=false;btn.innerHTML=old}}

$('#imgEnhance').onclick=e=>busy(e.currentTarget,'…',async()=>{const p=$('#imgPrompt').value.trim();if(!p)throw new Error('Écris d\'abord une idée');
  $('#imgPrompt').value=await chat('Tu es un expert en prompts pour générateur d\'images. Réécris l\'idée de l\'utilisateur en un prompt riche (sujet, décor, lumière, cadrage, ambiance, détails). 60 mots max. Réponds uniquement par le prompt, dans la langue de l\'utilisateur.',p,{temperature:.7,max_tokens:250})});
const IDEAS=['un renard en armure de samouraï dans une forêt de bambous sous la pluie','une ville flottante au-dessus des nuages au coucher du soleil','un café parisien en 2080 avec des robots serveurs','une baleine qui nage dans le ciel étoilé au-dessus d\'un village','portrait d\'une danseuse de flamenco faite de flammes','un jardin japonais sur la Lune avec la Terre au loin','un vieux pêcheur vietnamien au lever du jour sur la baie d\'Halong'];
$('#imgIdea').onclick=()=>{$('#imgPrompt').value=IDEAS[Math.floor(Math.random()*IDEAS.length)]};

// Moteur d'image : choisi en mode expert, sinon automatique (gratuit d'abord, jamais payant en mode gratuit).
function imgEnginesAvail(){return IMG_ENGINES.filter(e=>e.pid==='agnes'?KEYS.length>0:usable(e.pid))}
function curImgEngine(){
  let list=imgEnginesAvail();const id=store.get('imgEngine','auto');
  const free=routeCfg().mode==='free';
  if(id!=='auto'){const e=list.find(x=>x.id===id);if(e&&(!free||isFreeNow(imgEngineState(e))))return e}
  if(free)list=list.filter(e=>isFreeNow(imgEngineState(e)));
  const order=routeCfg().order;
  list.sort((x,y)=>(isFreeNow(imgEngineState(x))?0:1)-(isFreeNow(imgEngineState(y))?0:1)||order.indexOf(x.pid)-order.indexOf(y.pid));
  return list[0]||null;
}
function imgCostInfo(eng,n,size,nrefs,ratio){
  const st=imgEngineState(eng);
  if(eng.pid==='agnes'){const c=imgCost(n,size,nrefs);return IMG_TRIAL_FREE?{st,now:0,txt:'Gratuit temporairement (offre Agnès). Tarif payant normal ≈ '+money(c),v:'0 $ (temporaire)'}:{st:'paid',now:c,txt:'Payant (tarif public)',v:'≈ '+money(c)}}
  const c=imgEngineCost(eng,ratio||imgRatio,n);
  if(st==='free')return {st,now:0,txt:eng.note+' (selon ton compte déclaré gratuit). Tarif au-delà ≈ '+money(c),v:'0 $'};
  if(st==='unknown')return {st,now:c,txt:'Tarif lié à ton type de compte, non indiqué. Prix public ≈ '+money(c),v:'≈ '+money(c)+' ?'};
  return {st,now:c,txt:'Payant chez '+PROV[eng.pid].name+' : '+eng.note,v:'≈ '+money(c)};
}
async function confirmImages(n,size,nrefs,what,eng){
  eng=eng||curImgEngine();
  if(!eng){toast(routeCfg().mode==='free'?'Mode gratuit : aucun moteur d\'image gratuit configuré.':'Aucun moteur d\'image configuré.',1);return false}
  const ci=imgCostInfo(eng,n,size,nrefs);
  if(routeCfg().mode==='free'&&!isFreeNow(ci.st)){toast('Mode « Gratuit uniquement » : '+eng.label+' est payant. Change de mode dans Mes fournisseurs IA.',1);return false}
  if(!await budgetGate(ci.now,'Cette création'))return false;
  return confirmBox('Confirmer la création',`<p>${esc(what)}</p><p><b>${n} image${n>1?'s':''}</b> · ${esc(eng.label)}${eng.pid==='agnes'?' · résolution '+esc(size):''}${nrefs&&eng.pid==='agnes'?' · '+nrefs+' image(s) de référence':''}</p>${nrefs&&eng.pid!=='agnes'?'<p class="hint" style="color:var(--warn)">⚠️ Les images de référence ne sont utilisées qu\'avec Agnès : elles seront ignorées par ce moteur.</p>':''}<div class="costbar${isFreeNow(ci.st)?' free':''}"><span>💰 ${esc(ci.txt)}</span><span class="v">${esc(ci.v)}</span></div><p class="hint">Aucune nouvelle tentative automatique ne sera faite. Les offres gratuites peuvent s'arrêter à tout moment.</p>`,{yes:isFreeNow(ci.st)?'Créer':'Créer (payant)'});
}
function trackImage(eng,ratio,n,ok,err){const ci=imgCostInfo(eng,n,imgSize,0,ratio);track(eng.pid,eng.id,{ok,err,usd:ok?ci.now||0:0,kind:'image'});genLog({kind:'image',prov:eng.pid,model:eng.id,usd:ok?ci.now||0:0,status:ok?'ok':'échec',err:err?String(redact(err)).slice(0,120):''})}
function renderImgEngine(){
  const sel=$('#imgEngine');if(!sel)return;const av=imgEnginesAvail();const cur=store.get('imgEngine','auto');
  sel.innerHTML='<option value="auto">Automatique ('+(routeCfg().mode==='free'?'gratuit uniquement':'gratuit d\'abord')+')</option>'+IMG_ENGINES.map(e=>{const ok=av.includes(e);return `<option value="${esc(e.id)}"${ok?'':' disabled'}>${esc(e.label)} — ${esc(ok?FREE_TXT[imgEngineState(e)]:'non configuré')}</option>`}).join('');
  sel.value=av.find(e=>e.id===cur)?cur:'auto';
  const e=curImgEngine();$('#imgEngineNow').textContent=e?'Moteur utilisé : '+e.label+' · '+FREE_TXT[imgEngineState(e)]:'Aucun moteur d\'image disponible avec tes réglages.';
  $('#imgAgnesOpts').classList.toggle('na',!!e&&e.pid!=='agnes');
}
function resCard(kind,src,prompt,item,via){
  const d=document.createElement('div');d.className='res';
  d.innerHTML=(kind==='image'?`<img src="${safeUrl(src)}" alt="">`:`<video src="${safeUrl(src)}" controls playsinline loop></video>`)+(via?`<div class="via">${esc(via)}</div>`:'')+`<div class="acts"><button class="mini" data-a="dl" type="button">${ic('download')} Garder</button><button class="mini" data-a="share" type="button" aria-label="Partager">${ic('share')}</button>${kind==='image'?'<button class="mini" data-a="anim" type="button">'+ic('film')+' Animer</button><button class="mini" data-a="var" type="button" aria-label="Variante">'+ic('refresh')+'</button>':''}</div>`;
  d.onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;const name='oria-'+Date.now()+(item?extOf(item):(kind==='image'?'.jpg':'.mp4'));
    if(a==='dl')downloadAny(item&&item.blob||src,name);
    if(a==='share')shareAny(item&&item.blob||src,name,kind==='image'?'image/png':'video/mp4');
    if(a==='anim')useAsFrame(item&&item.blob||src,item&&item.srcUrl);
    if(a==='var'){$('#imgPrompt').value=prompt;go('image');$('#imgGo').click()}};
  return d;
}
let imgBusy=false;
$('#imgGo').onclick=async()=>{
  if(imgBusy)return;
  const p=$('#imgPrompt').value.trim();if(!p)return toast('Décris ton image',1);
  const eng=curImgEngine();if(!eng){if(routeCfg().mode==='free'&&imgEnginesAvail().length)return toast('Mode « Gratuit uniquement » : tes moteurs d\'image configurés sont payants. Change de mode dans Mes fournisseurs IA.',1);toast('Aucun moteur d\'image disponible : configure un fournisseur.',1);return go('providers')}
  const n=+$('#imgN').value;
  imgBusy=true;
  try{
    if(!await confirmImages(n,imgSize,imgRefs.length,'Créer '+(n>1?n+' images':'une image')+' avec '+eng.label+'.',eng))return;
    const full=p+(imgStyle?', '+STYLE_TXT[imgStyle]:'');
    const out=$('#imgOut');const btn=$('#imgGo');btn.disabled=true;
    const ratio=imgRatio,size=imgSize,refs=imgRefs.slice();
    const slots=[];for(let i=0;i<n;i++){const s=document.createElement('div');s.className='res';s.innerHTML='<div class="ph" style="aspect-ratio:'+ratio.replace(':','/')+'"><div><div class="spin"></div>Création…</div></div>';out.prepend(s);slots.push(s)}
    await Promise.all(slots.map(async(s,i)=>{
      await sleep(i*900);
      try{const r=await genImageWith(eng,full,ratio,refs);trackImage(eng,ratio,1,true);const it=await save('image',r.url,p,{ratio,size,prov:eng.pid,model:eng.id});s.replaceWith(resCard('image',itemSrc(it),p,it,eng.label))}
      catch(e){trackImage(eng,ratio,1,false,e.message);s.innerHTML='<div class="ph">⚠️ '+esc(e.message)+'</div>'}
    }));
    btn.disabled=false;
  }finally{imgBusy=false}
};

/* ================= VIDÉO ================= */
// Migration : l'ancien réglage « Formule » (Gratuite = v2.0, Payante = 2.5 Flash) est remplacé par
// agnes-video-2.5-flash, documenté et gratuit actuellement (v2.0 n'est plus dans la doc officielle).
let vidModel=store.get('vidModel',null);
if(!vidModel||!VIDEO_MODELS[vidModel]||!vidAvail(vidModel)){vidModel='agnes-video-2.5-flash';store.set('vidModel',vidModel)}
let vidRatio=store.get('vidRatio','9:16'),vidDur=null,vidRes=null,vidFrame=null,vidFrameUrl=null,vidLast=null,vidCam='';
const CAMS=[['','Auto'],['slow dolly-in, camera slowly pushes forward','Travelling avant'],['slow dolly-out revealing the scene','Travelling arrière'],['smooth orbit around the subject','Tour autour'],['drone aerial shot rising up','Drone'],['handheld camera, documentary feel','Caméra à l\'épaule'],['static locked-off shot','Plan fixe'],['slow motion','Ralenti']];
chips($('#vidCam'),CAMS,'',v=>vidCam=v);
const vm=()=>VIDEO_MODELS[vidModel];
const isExpert=()=>document.body.classList.contains('expert');

function renderVideoModels(){
  const hidden=VIDEO_ORDER.filter(id=>!vidAvail(id)).length;
  $('#vidModels').innerHTML=VIDEO_ORDER.filter(vidAvail).map(id=>{const m=VIDEO_MODELS[id];const pr=m.resList.map(r=>m.price(r));const lo=Math.min(...pr),hi=Math.max(...pr);
    const st=priceState(m);
    const pz=st==='trial'?'<b style="color:var(--ok)">Gratuit</b>temporairement':st==='unknown'?'<b style="color:var(--warn)">Tarif</b>inconnu':'Payant<br>'+(lo===hi?money(lo):money(lo)+' à '+money(hi))+'/s';
    return `<button type="button" class="mcard ${id===vidModel?'on':''}" data-id="${id}" aria-pressed="${id===vidModel}"><div><b>${esc(m.name)}</b><small>${esc(m.desc)}</small></div><div class="price">${pz}</div></button>`}).join('')+(hidden?`<p class="hint">${hidden} modèle(s) de fal.ai ou MiniMax s'afficheront quand tu auras configuré ces fournisseurs. <button class="mini" data-go="providers" type="button">Configurer</button></p>`:'');
}
$('#vidModels').onclick=e=>{const b=e.target.closest('.mcard');if(!b)return;vidModel=b.dataset.id;store.set('vidModel',vidModel);renderVideoModels();renderVideoOpts()};

function renderVideoOpts(){
  const m=vm();
  const rs=isExpert()?m.ratios:m.ratios.slice(0,3);
  if(!rs.find(r=>r[0]===vidRatio))vidRatio=rs[0][0];
  seg($('#vidRatio'),rs,vidRatio,v=>{vidRatio=v;store.set('vidRatio',v);updVidCost()});
  if(!m.durations.find(d=>d[0]===vidDur))vidDur=m.defDur;
  chips($('#vidDur'),m.durations.map(d=>[String(d[0]),(m.kind==='v2'?'≈ ':'')+d[0]+' s']),String(vidDur),v=>{vidDur=+v||m.defDur;updVidCost()});
  if(!m.resList.includes(vidRes))vidRes=m.defRes;
  chips($('#vidRes'),m.resList.map(r=>[r,r+(m.resList.length>1&&m.price(r)!=null?' · '+money(m.price(r))+'/s':'')]),vidRes,v=>{vidRes=v||m.defRes;updVidCost()});
  // Image de départ : seulement si le modèle sait animer une image
  $('#vidDrop').style.opacity=m.i2v?'':'.45';$('#vidImgIn').disabled=!m.i2v;$('#vidMakeFrame').disabled=!m.i2v;
  if(vidProv(m)!=='agnes')$('#vidImgNote').textContent=m.i2v?(m.kind==='mm'?'Photo de l\'appareil acceptée par MiniMax (format documenté). Le format de la vidéo suit alors celui de la photo.':'Photo envoyée à fal.ai en data URI : accepté en pratique, non garanti par la page du modèle.'):'';
  else $('#vidImgNote').textContent=m.i2v?'Conforme à la documentation : une image créée dans ORIA (Images ou « Créer l\'image de départ »), puis « Animer ». Une photo du téléphone est un essai non garanti : Agnès ne documente pas cet envoi.':'⚠️ Ce modèle ne fait que texte → vidéo : l\'image de départ sera ignorée.';
  $('#vidLastWrap').classList.toggle('na',!m.last);
  $('#vidModelInfo').textContent=m.priceNote||'Payant : tarif public de la documentation Agnès.';
  $('#vidRes').closest('.vres')&&($('#vidRes').closest('.vres').style.display=m.resList.length>1||isExpert()?'':'none');
  updVidCost();
}
function vidCostText(m,res,dur){
  const st=priceState(m);
  if(st==='unknown')return {state:st,now:null,list:null,txt:'Tarif inconnu (non documenté par Agnès) : peut être facturé',v:'Tarif inconnu'};
  const list=m.price(res)*dur;
  if(st==='trial')return {state:st,now:0,list,txt:`Gratuit temporairement (offre d'essai Agnès). Tarif payant normal : ${dur} s × ${money(m.price(res))} = ${money(list)}`,v:'0 $ (temporaire)'};
  return {state:st,now:list,list,txt:`Payant : ${dur} s × ${money(m.price(res))}`,v:'≈ '+money(list)};
}
function updVidCost(){const c=vidCostText(vm(),vidRes,vidDur);const el=$('#vidCost');el.className='costbar'+(c.state==='trial'?' free':'');el.innerHTML=`<span>💰 ${esc(c.txt)}</span><span class="v"${c.state==='unknown'?' style="color:var(--warn)"':''}>${esc(c.v)}</span>`}

function setFrame(data,url){vidFrame=data;vidFrameUrl=url&&/^https:/.test(url)?url:null;showFrame()}
function showFrame(){$('#vidThumb').innerHTML=vidFrame?`<div><img src="${safeUrl(vidFrame)}" alt=""><button type="button" aria-label="Retirer">✕</button></div>`:'';$('#vidDropTxt').textContent=vidFrame?'Image de départ choisie ✓ (toucher pour changer)':'Choisir une photo, ou « Animer » depuis Images / Galerie'}
function showLast(){$('#vidLastThumb').innerHTML=vidLast?`<div><img src="${safeUrl(vidLast)}" alt=""><button type="button" aria-label="Retirer">✕</button></div>`:'';$('#vidLastTxt').textContent=vidLast?'Image de fin choisie ✓':'Choisir l\'image de fin'}
$('#vidThumb').onclick=e=>{if(e.target.closest('button'))setFrame(null,null)};
$('#vidLastThumb').onclick=e=>{if(e.target.closest('button')){vidLast=null;showLast()}};
$('#vidImgIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f){try{setFrame(await fileToSmallDataURL(f,1280),null)}catch(err){toast(err.message,1)}}};
$('#vidLastIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f){try{vidLast=await fileToSmallDataURL(f,1280);showLast()}catch(err){toast(err.message,1)}}};
async function useAsFrame(src,url){
  let data=null;try{const b=src instanceof Blob?src:await toBlob(src);data=b?await fileToSmallDataURL(b,1280):src}catch(e){data=typeof src==='string'?src:null}
  if(!url&&typeof src==='string'&&/^https:/.test(src))url=src;
  setFrame(data,url);
  if(!vm().i2v){vidModel='agnes-video-2.5-flash';store.set('vidModel',vidModel);renderVideoModels();renderVideoOpts();toast('Modèle « Rapide 720p » choisi : il sait animer une image 🎬')}
  else toast('Image prête à être animée 🎬');
  go('video');
}
$('#vidMakeFrame').onclick=e=>busy(e.currentTarget,'Création de l\'image…',async()=>{
  const p=$('#vidPrompt').value.trim();if(!p)throw new Error('Décris d\'abord la scène');
  const eng=curImgEngine();if(!eng)throw new Error('Aucun moteur d\'image disponible : configure un fournisseur.');
  if(!await confirmImages(1,'1K',0,'Créer l\'image de départ de la vidéo.',eng))return;
  const r=await genImageWith(eng,p+', cinematic film still, first frame',vidRatio,[]);trackImage(eng,vidRatio,1,true);const u=r.url;const it=await save('image',u,p,{prov:eng.pid,model:eng.id});
  setFrame(it.blob?await fileToSmallDataURL(it.blob,1280):u,u);toast('Image de départ créée ✓');
});
$('#vidEnhance').onclick=e=>busy(e.currentTarget,'…',async()=>{const p=$('#vidPrompt').value.trim();if(!p)throw new Error('Écris d\'abord une idée');
  $('#vidPrompt').value=await chat('Tu es réalisateur. Transforme l\'idée en description d\'UN plan vidéo de '+vidDur+' secondes : sujet, action précise, mouvement de caméra, lumière, ambiance. 50 mots max, une seule phrase fluide, dans la langue de l\'utilisateur. Réponds uniquement par la description.',p,{temperature:.7,max_tokens:220})});

/* ---- Corps de requête selon la documentation de chaque modèle ---- */
function buildVideoBody(model,prompt,o){
  const m=VIDEO_MODELS[model];
  if(m.kind==='v2'){
    const [w,h]=(m.res[o.res]||m.res[m.defRes])[o.ratio]||m.res[m.defRes]['9:16'];
    const frames=(m.durations.find(d=>d[0]===o.dur)||m.durations[1])[1];
    const b={model,prompt,width:w,height:h,num_frames:frames,frame_rate:24};
    if(o.frame)b.image=o.frame;
    return b;
  }
  const b={model,prompt,seconds:String(o.dur),size:o.res,aspect_ratio:o.ratio};
  // La doc demande une adresse publique : on l'utilise quand l'image vient d'Agnès, sinon l'image en data URI.
  if(m.kind==='v25'&&o.frame){b.mode='keyframe';b.first_frame=o.frameUrl||o.frame;if(o.last)b.last_frame=o.last}
  else b.mode='text';
  return b;
}
function videoIds(d){
  const id=d.video_id||(d.data&&d.data.video_id)||d.id||d.task_id||(d.data&&(d.data.id||d.data.task_id));
  if(!id)return [];
  const ids=[String(id)];
  if(/^video_/.test(id)){try{const dec=atob(String(id).slice(6));const mm=dec.match(/video_id:([\w\-]+)/);if(mm&&mm[1]!==id)ids.push(mm[1])}catch(e){}}
  return ids;
}
function findVideoUrl(d){
  if(!d||typeof d!=='object')return null;
  const c=[d.metadata&&d.metadata.url,d.metadata&&d.metadata.video_url,d.output&&d.output.url,d.output&&d.output.video_url,d.data&&d.data.url,d.data&&d.data.video_url,d.url,d.video_url,d.result&&d.result.url,d.result&&d.result.video_url];
  if(Array.isArray(d.output)&&d.output[0])c.push(d.output[0].url||d.output[0]);
  return c.find(x=>typeof x==='string'&&/^https?:|^data:video/.test(x))||null;
}
const DONE=['completed','succeeded','done','success','finished','ready'];
const FAIL=['failed','error','cancelled','canceled','rejected','expired'];

/* ---- Travaux vidéo persistants (reprise après fermeture de l'app) ---- */
let JOBS=store.get('vjobs',[]);if(!Array.isArray(JOBS))JOBS=[];
function saveJobs(){JOBS=JOBS.slice(0,30);store.set('vjobs',JOBS)}
const jobById=id=>JOBS.find(j=>j.id===id);
const polling=new Set(),stopReq=new Set();
const JOB_LIVE=['queued','processing'];
const ST_TXT={submitting:'Envoi de la demande…',queued:'En file d\'attente',processing:'Création en cours',downloading:'Téléchargement de la vidéo…',saved:'Vidéo prête ✓',failed:'Échec',unknown:'Statut inconnu',paused:'Suivi arrêté',timeout:'Suivi interrompu (délai local)',nokey:'Clé manquante'};

let vidSubmitting=false;
$('#vidGo').onclick=async()=>{
  if(vidSubmitting)return;
  const m=vm(),model=vidModel;
  const p=$('#vidPrompt').value.trim();
  const frame=m.i2v?vidFrame:null;
  if(!p&&!frame)return toast(m.i2v?'Décris la vidéo ou choisis une image':'Ce modèle a besoin d\'une description',1);
  const pv=vidProv(m);
  if(pv==='agnes'?!KEYS.length:!usable(pv)){toast('Configure d\'abord '+PROV[pv].name+' dans Mes fournisseurs IA',1);return go('providers')}
  if(Vault.locked()){toast('Déverrouille tes clés d\'abord',1);return unlockFlow()}
  const o={ratio:vidRatio,dur:vidDur,res:vidRes,frame,frameUrl:frame?vidFrameUrl:null,last:(m.last&&isExpert()&&frame)?vidLast:null};
  const cc=vidCostText(m,o.res,o.dur),cost=cc.now;
  // Photo de l'appareil (data URI) : non documenté par Agnès → essai explicite, jamais présenté comme garanti
  const localImg=!!frame&&pv!=='minimax'&&(m.kind==='v2'||!o.frameUrl||!!o.last);
  if(routeCfg().mode==='free'&&cc.state!=='trial'){toast('Mode « Gratuit uniquement » : ce modèle vidéo est '+(cc.state==='unknown'?'à tarif inconnu':'payant')+'. Change de mode dans Mes fournisseurs IA pour l\'utiliser.',1);return}
  if(!await budgetGate(cost||0,'Cette vidéo'))return;
  const live=JOBS.filter(j=>['submitting',...JOB_LIVE].includes(j.status)).length;
  vidSubmitting=true;const btn=$('#vidGo');btn.disabled=true;
  try{
    const ok=await confirmBox('Confirmer la création de la vidéo',
      `<p><b>${esc(m.name)}</b> <span class="badge">${esc(m.model||model)}</span> <span class="badge">${esc(PROV[pv].name)}</span></p>
       <p>${o.dur} s · ${esc(o.res)} · format ${esc(o.ratio)} · ${frame?'image → vidéo':'texte → vidéo'}${o.last?' + image de fin':''}</p>
       <div class="costbar${cc.state==='trial'?' free':''}"><span>💰 ${esc(cc.txt)}</span><span class="v"${cc.state==='unknown'?' style="color:var(--warn)"':''}>${esc(cc.v)}</span></div>
       ${localImg?(pv==='fal'?'<p class="hint" style="color:var(--warn)">⚠️ <b>Essai non garanti</b> : la photo est envoyée en data URI, non documenté sur la page du modèle fal.ai.</p>':'<p class="hint" style="color:var(--warn)">⚠️ <b>Essai non garanti</b> : une photo de ton appareil n\'est pas un envoi documenté par Agnès (la documentation demande une adresse publique). Elle peut être refusée ou mal interprétée. Méthode conforme : crée l\'image dans ORIA puis « Animer ».</p>'):''}
       ${m.legacy?'<p class="hint" style="color:var(--warn)">⚠️ Modèle retiré de la documentation actuelle.</p>':''}
       <p class="hint">${esc(PROV[pv].name)} peut facturer la vidéo dès l'envoi. Elle ne sera <b>jamais relancée automatiquement</b>. Le suivi de progression, lui, est gratuit.</p>
       ${live?`<p class="hint" style="color:var(--warn)">⚠️ ${live} vidéo(s) déjà en cours : ta formule limite le nombre de vidéos par minute.</p>`:''}`,
      {yes:localImg?'Essayer quand même (non garanti)':(cc.state==='paid'?'Lancer (payant)':cc.state==='unknown'?'Lancer (tarif inconnu)':'Lancer la vidéo')});
    if(!ok)return;
    const key=pv==='agnes'?nextKey():pcfg(pv).key;
    const full=(p||'subtle natural motion, cinematic')+(vidCam?', '+vidCam:'');
    const job={id:'job_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),model,prov:pv,prompt:p,full,ratio:o.ratio,dur:o.dur,res:o.res,hasImage:!!frame,cost,keyFp:keyFp(key),status:'submitting',created:Date.now(),ids:[],progress:0};
    JOBS.unshift(job);saveJobs();renderJob(job);
    let d;
    try{
      if(pv==='agnes')d=await apiOnce('/videos',buildVideoBody(model,full,o),key);
      else{const x=await extVideoSubmit(m,full,o,key);Object.assign(job,x);d={__ext:true}}
    }
    catch(e){
      track(pv,m.model||model,{ok:false,err:e.message,kind:'video'});genLog({kind:'video',prov:pv,model:m.model||model,status:e.network?'inconnu':'échec',err:String(redact(e.message)).slice(0,120)});
      if(e.network){job.status='unknown';job.error='La connexion a été coupée pendant l\'envoi : impossible de savoir si '+PROV[pv].name+' a reçu la demande. Vérifie ta console '+PROV[pv].name+' avant de relancer, pour ne pas payer deux fois.'}
      else{job.status='failed';job.error=e.message;job.http=e.status}
      saveJobs();renderJob(job);return;
    }
    if(!d.__ext)job.ids=videoIds(d);
    track(pv,m.model||model,{usd:cost||0,kind:'video'});genLog({kind:'video',prov:pv,model:m.model||model,usd:cost||0,status:'envoyée',ids:job.ids});
    const direct=d.__ext?null:findVideoUrl(d);
    if(direct){job.url=direct;job.status='downloading';saveJobs();renderJob(job);await finalizeJob(job);return}
    if(!job.ids||!job.ids.length){job.status='unknown';job.error=PROV[pv].name+' a répondu sans identifiant de tâche. La génération a peut-être démarré : vérifie ta console avant de relancer.';log('Réponse vidéo sans id',JSON.stringify(d).slice(0,300));saveJobs();renderJob(job);return}
    job.status='queued';saveJobs();renderJob(job);log('Vidéo lancée',model,job.ids.join(' / '));
    toast('Vidéo lancée 🎬 Tu peux quitter l\'app, le suivi reprendra.');
    pollJob(job);
  }finally{vidSubmitting=false;btn.disabled=false}
};

async function pollJob(job){
  if(polling.has(job.id)||!job.ids||!job.ids.length)return;
  const pv=job.prov||'agnes';
  const key=pv==='agnes'?keyByFp(job.keyFp):(pcfg(pv).key&&keyFp(pcfg(pv).key)===job.keyFp?pcfg(pv).key:null);
  if(!key){job.status='nokey';job.error=Vault.locked()?'Tes clés sont verrouillées : déverrouille-les pour reprendre le suivi.':'La clé '+PROV[pv].name+' qui a créé cette vidéo n\'est plus enregistrée. Rajoute-la pour reprendre le suivi.';saveJobs();renderJob(job);return}
  polling.add(job.id);stopReq.delete(job.id);
  if(!JOB_LIVE.includes(job.status))job.status='queued';
  job.error='';saveJobs();renderJob(job);
  const t0=Date.now();let i=0,fails=0;
  try{
    const maxMin=(VIDEO_MODELS[job.model]||{}).kind==='v30'?60:30;
    while(Date.now()-t0<maxMin*60*1000){
      await sleep(i===0?2500:7000);
      if(!jobById(job.id))return;
      if(stopReq.has(job.id)){stopReq.delete(job.id);job.status='paused';job.error='';saveJobs();renderJob(job);return}
      if(pv!=='agnes'){
        let x;try{x=await extVideoCheck(job,key);fails=0;job.note=''}
        catch(e){if(e.network){fails++;job.note='Connexion perdue, le suivi continue…';renderJob(job);await sleep(Math.min(30000,3000*fails));continue}
          if(e.status===429){job.note='Le fournisseur demande de patienter…';renderJob(job);await sleep(15000);continue}
          if(e.status===401||e.status===403){job.status='failed';job.error=e.message;break}
          log('Suivi',pv,e.message);continue}
        i++;
        if(x.s==='done'){job.url=x.url;job.status='downloading';saveJobs();renderJob(job);await finalizeJob(job);return}
        if(x.s==='fail'){job.status='failed';job.error=x.err;break}
        job.server=x.server;job.status='processing';saveJobs();renderJob(job);continue;
      }
      const vid=job.ids[i%job.ids.length];i++;
      let r;
      try{r=await fetch(POLL+'?video_id='+encodeURIComponent(vid)+'&model_name='+encodeURIComponent(job.model),{headers:{Authorization:'Bearer '+key}})}
      catch(e){fails++;job.note='Connexion perdue, le suivi continue…';renderJob(job);await sleep(Math.min(30000,3000*fails));continue}
      if(r.status===429){job.note='Agnès demande de patienter…';renderJob(job);await sleep(15000);continue}
      const p=await r.json().catch(()=>({}));
      if(r.status===401||r.status===403){job.status='failed';job.error=friendly(r.status);break}
      if(!r.ok){log('Suivi',r.status,JSON.stringify(p).slice(0,200));continue}
      fails=0;job.note='';
      const s=String(p.status||p.state||(p.data&&(p.data.status||p.data.state))||'').toLowerCase();
      let pr=Number(p.progress??(p.data&&p.data.progress)??0)||0;if(pr>0&&pr<=1)pr*=100;
      job.server=s;job.progress=Math.max(job.progress||0,Math.min(100,pr));
      if(DONE.includes(s)){
        const u=findVideoUrl(p)||findVideoUrl(p.data);
        if(u){job.url=u;job.status='downloading';saveJobs();renderJob(job);await finalizeJob(job);return}
        job.status='failed';job.error='Vidéo terminée mais lien introuvable dans la réponse d\'Agnès.';log('Réponse terminée sans lien',JSON.stringify(p).slice(0,300));break;
      }
      if(FAIL.includes(s)){const er=(p.error&&(p.error.message||p.error))||p.message||p.fail_reason||(p.data&&(p.data.error||p.data.fail_reason))||'La génération a échoué côté Agnès.';job.status='failed';job.error=String(typeof er==='string'?er:JSON.stringify(er)).slice(0,240);break}
      job.status='processing';saveJobs();renderJob(job);
    }
    if(JOB_LIVE.includes(job.status)){job.status='timeout';job.error='Toujours en cours après '+maxMin+' minutes de suivi. La vidéo n\'est pas annulée : reprends le suivi (gratuit) plus tard.'}
    saveJobs();renderJob(job);
  }finally{polling.delete(job.id)}
}
async function finalizeJob(job){
  const it=await save('video',job.url,job.prompt||job.full,{model:(VIDEO_MODELS[job.model]||{}).model||job.model,prov:job.prov||'agnes',ratio:job.ratio,dur:job.dur});
  job.status='saved';job.itemId=it.id;job.linkOnly=!it.blob;saveJobs();renderJob(job,it);
  toast(it.blob?'Vidéo prête et enregistrée dans la Galerie 🎬':'Vidéo prête. ⚠️ Gardée sous forme de lien temporaire : télécharge-la vite.',!it.blob);
}
async function dbGet(id){try{const d=await db();return await new Promise(r=>{const q=d.transaction('items').objectStore('items').get(id);q.onsuccess=()=>r(q.result||null);q.onerror=()=>r(null)})}catch(e){return null}}

function renderJob(job,item){
  const box=$('#vidJobs');let el=box.querySelector(`[data-job="${job.id}"]`);
  if(!el){el=document.createElement('div');el.dataset.job=job.id;box.prepend(el)}
  const m=VIDEO_MODELS[job.model]||{name:job.model};
  const live=JOB_LIVE.includes(job.status)||job.status==='submitting'||job.status==='downloading';
  el.className='job'+(job.status==='failed'||job.status==='nokey'?' err':job.status==='unknown'?' unknown':'');
  const head=`<div class="jh"><b>${esc((PROV[job.prov||'agnes']||{}).name||'')} · ${esc(m.name)} · ${job.dur} s · ${esc(job.res)} · ${esc(job.ratio)}</b><span class="badge">${job.cost==null?'tarif inconnu':job.cost===0?'0 $':'≈ '+money(job.cost)}</span></div><div class="jp">${esc(job.prompt||'(image animée)')} · ${fmtDate(job.created)}</div>`;
  let body='',acts='';
  if(live){
    const pct=job.status==='submitting'?3:job.status==='downloading'?100:Math.max(6,job.progress||Math.min(90,((Date.now()-job.created)/1000)/3));
    body=`<div class="st"><span class="spin" style="width:16px;height:16px;border-width:2px;display:inline-block;vertical-align:middle;margin:0 6px 0 0"></span>${esc(ST_TXT[job.status])}${job.server&&job.status==='processing'?' ('+esc(job.server)+')':''}${job.progress?' · '+Math.round(job.progress)+' %':''}</div><div class="prog"><b style="width:${pct}%"></b></div>${job.note?`<div class="hint">${esc(job.note)}</div>`:''}<div class="hint">En général 1 à 5 minutes. Tu peux fermer l'app : le suivi reprendra à la prochaine ouverture.</div>`;
    if(JOB_LIVE.includes(job.status))acts=`<button class="mini" data-a="stop" type="button">⏸ Arrêter le suivi</button>`;
  }else if(job.status==='saved'){
    body=`<div class="res mt" data-slot></div>${job.linkOnly?'<div class="hint" style="color:var(--warn)">⚠️ Lien temporaire fourni par Agnès : télécharge la vidéo pour la garder.</div>':''}`;
    acts=`<button class="mini" data-a="dl" type="button">${ic('download')} Télécharger</button><button class="mini" data-a="share" type="button">${ic('share')} Partager</button><button class="mini" data-a="gal" type="button">${ic('gallery')} Galerie</button><button class="mini" data-a="hide" type="button">✕ Retirer de la liste</button>`;
  }else{
    body=`<div class="st">⚠️ <b>${esc(ST_TXT[job.status]||job.status)}</b></div><div class="hint" style="color:var(--txt)">${esc(job.error||'')}</div>`;
    const canResume=job.ids&&job.ids.length&&['paused','timeout','nokey'].includes(job.status);
    acts=(canResume?`<button class="mini" data-a="resume" type="button">▶ Reprendre le suivi (gratuit)</button>`:'')+(job.status==='failed'||job.status==='unknown'?`<button class="mini" data-a="edit" type="button">${ic('edit')} Reprendre les réglages</button>`:'')+`<button class="mini" data-a="hide" type="button">✕ Retirer</button>`;
  }
  el.innerHTML=head+body+(acts?`<div class="acts">${acts}</div>`:'');
  if(job.status==='saved'){
    const slot=el.querySelector('[data-slot]');
    (async()=>{const it=item||await dbGet(job.itemId);const src=it?itemSrc(it):job.url;if(src)slot.innerHTML=`<video src="${safeUrl(src)}" controls playsinline loop preload="metadata"></video>`;el._item=it})();
  }
  el.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
    if(a==='stop'){if(await confirmBox('Arrêter le suivi ?','<p>La vidéo continue d\'être créée chez le fournisseur (et peut être facturée). Tu pourras reprendre le suivi plus tard, gratuitement.</p>',{yes:'Arrêter le suivi'})){stopReq.add(job.id);job.note='Arrêt du suivi…';renderJob(job)}}
    if(a==='resume')pollJob(job);
    if(a==='hide'){JOBS=JOBS.filter(j=>j.id!==job.id);saveJobs();el.remove()}
    if(a==='edit'){vidModel=VIDEO_MODELS[job.model]?job.model:vidModel;store.set('vidModel',vidModel);vidRatio=job.ratio;vidDur=job.dur;vidRes=job.res;$('#vidPrompt').value=job.prompt||'';renderVideoModels();renderVideoOpts();window.scrollTo(0,0);toast(job.hasImage?'Réglages repris : remets l\'image de départ, vérifie, puis « Créer la vidéo ».':'Réglages repris : vérifie puis appuie sur « Créer la vidéo ».')}
    const it=el._item;const name='oria-'+job.id+'.mp4';
    if(a==='dl')downloadAny(it&&it.blob||job.url,name);
    if(a==='share')shareAny(it&&it.blob||job.url,name,'video/mp4');
    if(a==='gal'){galF='video';go('gallery')}
  };
}
function restoreJobs(){
  JOBS.forEach(j=>{if(j.status==='submitting'){j.status='unknown';j.error='L\'app a été fermée pendant l\'envoi : impossible de savoir si le fournisseur a reçu la demande. Vérifie ta console avant de relancer.'}});
  saveJobs();
  const shown=[...JOBS].filter((j,i)=>j.status!=='saved'||i<5).reverse();
  shown.forEach(j=>renderJob(j));
  JOBS.forEach(j=>{if(JOB_LIVE.includes(j.status))pollJob(j);else if(j.status==='downloading'&&j.url)finalizeJob(j)});
}
function resumeLive(){JOBS.forEach(j=>{if(JOB_LIVE.includes(j.status)&&!polling.has(j.id))pollJob(j)})}
window.addEventListener('online',resumeLive);

/* ================= MUSIQUE : composition IA + synthé (moteur d'origine conservé) ================= */
const MOODS=[['','Libre'],['epique','⚔️ Épique'],['chill','🌙 Chill lo-fi'],['joyeux','☀️ Joyeux'],['triste','🌧️ Mélancolique'],['tension','😰 Suspense'],['dance','🪩 Électro dance'],['reve','✨ Rêveur'],['asie','🏯 Asiatique']];
let musMood='';chips($('#musMood'),MOODS,'',v=>musMood=v);
$('#musDur').oninput=e=>$('#musDurLab').textContent=e.target.value+' s';

const SCALES={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10],pentatonic:[0,2,4,7,9],minor_pentatonic:[0,3,5,7,10],harmonic_minor:[0,2,3,5,7,8,11]};
const COMPOSE_SYS=`Tu es compositeur. Tu écris une boucle musicale sous forme de JSON strict, sans aucun texte autour.
Schéma :
{"title":"titre court","bpm":60-170,"root":48-60 (note MIDI de la tonique),"scale":"major|minor|dorian|pentatonic|minor_pentatonic|harmonic_minor",
"chords":[4 accords, un par mesure, chacun = liste de 3 ou 4 notes MIDI entre 48 et 72],
"melodyA":[{"s":début en doubles-croches 0-63,"n":note MIDI 60-88,"d":durée en doubles-croches 1-8}, ... 12 à 28 notes sur 4 mesures],
"melodyB":[même format, variation ou refrain, 12 à 28 notes],
"bass":"16 caractères x ou . (rythme de basse sur une mesure)",
"kick":"16 caractères x ou .","snare":"16 caractères","hat":"16 caractères",
"lead":"sine|triangle|square|sawtooth","pad":"sine|triangle|sawtooth","drums":true|false,"swing":0-0.3}
Les notes de mélodie doivent appartenir à la gamme et aller avec les accords. Mélodie chantante, avec des silences.`;

function clampInt(v,a,b,d){v=Math.round(Number(v));return isFinite(v)?Math.max(a,Math.min(b,v)):d}
function patt(s,d){s=String(s||'').replace(/[^x.X]/g,'');return s.length>=16?s.slice(0,16).toLowerCase():d}
function validateSong(j){
  const S={};S.title=String(j.title||'Sans titre').slice(0,60);S.bpm=clampInt(j.bpm,55,175,100);S.root=clampInt(j.root,40,64,57);
  S.scale=SCALES[j.scale]?j.scale:'minor';
  S.chords=(Array.isArray(j.chords)?j.chords:[]).slice(0,8).map(c=>(Array.isArray(c)?c:[]).map(n=>clampInt(n,36,84,60)).slice(0,5)).filter(c=>c.length>=2);
  const mel=m=>(Array.isArray(m)?m:[]).map(x=>({s:clampInt(x.s,0,63,0),n:clampInt(x.n,48,96,72),d:clampInt(x.d,1,16,2)})).sort((a,b)=>a.s-b.s);
  S.melodyA=mel(j.melodyA);S.melodyB=mel(j.melodyB);
  S.bass=patt(j.bass,'x.....x...x.....');S.kick=patt(j.kick,'x.......x.......');S.snare=patt(j.snare,'....x.......x...');S.hat=patt(j.hat,'x.x.x.x.x.x.x.x.');
  S.lead=['sine','triangle','square','sawtooth'].includes(j.lead)?j.lead:'triangle';S.pad=['sine','triangle','sawtooth'].includes(j.pad)?j.pad:'sawtooth';
  S.drums=j.drums!==false;S.swing=Math.max(0,Math.min(.3,Number(j.swing)||0));
  if(S.chords.length<2||S.melodyA.length<4)throw new Error('Composition incomplète');
  if(S.melodyB.length<4)S.melodyB=S.melodyA.map(x=>({...x}));
  return S;
}
function localCompose(text,mood){
  const r=(()=>{let h=0;for(const c of text+mood+Date.now())h=(h*31+c.charCodeAt(0))|0;return()=>{h^=h<<13;h^=h>>17;h^=h<<5;return((h>>>0)%10000)/10000}})();
  const P={epique:['harmonic_minor',96,'sawtooth','square'],chill:['dorian',78,'triangle','sine'],joyeux:['major',122,'sawtooth','square'],triste:['minor',70,'sine','triangle'],tension:['harmonic_minor',110,'sawtooth','sawtooth'],dance:['minor',124,'sawtooth','square'],reve:['major',84,'sine','triangle'],asie:['pentatonic',90,'triangle','triangle']}[mood]||['minor',100,'sawtooth','triangle'];
  const scale=SCALES[P[0]],root=48+Math.floor(r()*8);
  const degs=[[0,5,3,4],[0,3,5,4],[5,3,0,4],[0,4,5,3],[0,6,5,4]][Math.floor(r()*5)];
  const deg=(d,o=0)=>{const L=scale.length;return root+o*12+scale[((d%L)+L)%L]+12*Math.floor(d/L)};
  const chords=degs.map(d=>[deg(d,1),deg(d+2,1),deg(d+4,1)]);
  const mk=()=>{const m=[];let cur=Math.floor(r()*5);for(let s=0;s<64;){const d=[2,2,4,1,3,6][Math.floor(r()*6)];if(r()<.78){cur=Math.max(0,Math.min(scale.length*2,cur+Math.floor(r()*5)-2));m.push({s,n:deg(cur,2),d})}s+=d}return m};
  return validateSong({title:'Improvisation '+(MOODS.find(m=>m[0]===mood)||['',''])[1].replace(/^\S+\s/,''),bpm:P[1]+Math.floor(r()*10-5),root,scale:P[0],chords,melodyA:mk(),melodyB:mk(),bass:mood==='dance'?'x...x...x...x...':'x.....x...x.....',kick:mood==='dance'?'x...x...x...x...':(mood==='chill'?'x......x..x.....':'x.......x.......'),snare:'....x.......x...',hat:mood==='dance'?'..x...x...x...x.':'x.x.x.x.x.x.x.x.',lead:P[3],pad:P[2],drums:!['reve','triste'].includes(mood),swing:mood==='chill'?.18:0});
}

const mtof=n=>440*Math.pow(2,(n-69)/12);
function noiseBuf(ctx,sec){const b=ctx.createBuffer(1,ctx.sampleRate*sec,ctx.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
function impulse(ctx,sec=2.6,decay=3){const L=ctx.sampleRate*sec,b=ctx.createBuffer(2,L,ctx.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/L,decay)}return b}

async function renderSong(S,seconds){
  const sr=44100,bar=60/S.bpm*4,st=bar/16;
  const loopBars=4;let loops=Math.max(2,Math.round(seconds/(bar*loopBars)));
  // structure : intro(1) + corps + outro(1)
  const plan=[];plan.push('intro');for(let i=0;i<loops-2;i++)plan.push(i%2?'B':'A');if(loops>=3&&plan.length>1)plan[plan.length-1]=plan.length%2?'A':'B';plan.push('outro');
  const total=plan.length*loopBars*bar+3;
  const ctx=new OfflineAudioContext(2,Math.ceil(total*sr),sr);
  const master=ctx.createDynamicsCompressor();master.threshold.value=-14;master.ratio.value=4;master.connect(ctx.destination);
  const out=ctx.createGain();out.gain.value=.8;out.connect(master);
  const rev=ctx.createConvolver();rev.buffer=impulse(ctx);const revG=ctx.createGain();revG.gain.value=.28;rev.connect(revG);revG.connect(out);
  const nb=noiseBuf(ctx,1);
  const sw=i=>(i%2?S.swing*st:0);

  function tone(freq,t,dur,{wave='sine',vol=.2,a=.01,r=.2,cut=8000,pan=0,send=.3,det=0}){
    const o=ctx.createOscillator();o.type=wave;o.frequency.value=freq;o.detune.value=det;
    const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cut;f.Q.value=.7;
    const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+a);g.gain.setValueAtTime(vol,t+Math.max(a,dur));g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(a,dur)+r);
    const p=ctx.createStereoPanner?ctx.createStereoPanner():null;
    o.connect(f);f.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(out);if(send){const s=ctx.createGain();s.gain.value=send;p.connect(s);s.connect(rev)}}else{g.connect(out);if(send)g.connect(rev)}
    o.start(t);o.stop(t+dur+r+.05);
  }
  function kick(t){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.13);g.gain.setValueAtTime(.95,t);g.gain.exponentialRampToValueAtTime(.001,t+.42);o.connect(g);g.connect(out);o.start(t);o.stop(t+.45)}
  function snare(t){const n=ctx.createBufferSource();n.buffer=nb;const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=1500;const g=ctx.createGain();g.gain.setValueAtTime(.38,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);n.connect(f);f.connect(g);g.connect(out);const s=ctx.createGain();s.gain.value=.25;g.connect(s);s.connect(rev);n.start(t);n.stop(t+.22);tone(190,t,.03,{wave:'triangle',vol:.22,a:.001,r:.08,send:0})}
  function hat(t,open){const n=ctx.createBufferSource();n.buffer=nb;const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=7500;const g=ctx.createGain();const L=open?.22:.05;g.gain.setValueAtTime(.13,t);g.gain.exponentialRampToValueAtTime(.001,t+L);n.connect(f);f.connect(g);g.connect(out);n.start(t);n.stop(t+L+.02)}

  let t0=.15;
  plan.forEach((sec,si)=>{
    const mel=sec==='B'?S.melodyB:S.melodyA;
    const lastSec=si===plan.length-1;
    for(let b=0;b<loopBars;b++){
      const tb=t0+b*bar;const ch=S.chords[b%S.chords.length];
      // pad
      const padVol=sec==='intro'||sec==='outro'?.07:.05;
      ch.forEach((n,k)=>{tone(mtof(n),tb,bar*.98,{wave:S.pad,vol:padVol/ch.length*2,a:.25,r:.6,cut:sec==='intro'?900+b*350:1800,pan:(k-1)*.35,send:.55,det:-6});tone(mtof(n),tb,bar*.98,{wave:S.pad,vol:padVol/ch.length*1.4,a:.3,r:.6,cut:1600,pan:(1-k)*.35,send:.5,det:7})});
      if(sec==='outro'&&b===loopBars-1){ch.forEach(n=>tone(mtof(n),tb+bar,2.2,{wave:'sine',vol:.06,a:.05,r:1.8,send:.6}))}
      if(sec!=='intro'&&!(sec==='outro'&&b>=2)){
        // basse
        const bn=Math.min(...ch);let bnote=bn;while(bnote>45)bnote-=12;
        for(let i=0;i<16;i++)if(S.bass[i]==='x'){let len=1;while(i+len<16&&S.bass[i+len]==='.'&&len<4)len++;tone(mtof(bnote),tb+i*st+sw(i),len*st*.9,{wave:'sawtooth',vol:.17,a:.005,r:.08,cut:520,send:0})}
        // batterie
        if(S.drums)for(let i=0;i<16;i++){const t=tb+i*st+sw(i);if(S.kick[i]==='x')kick(t);if(S.snare[i]==='x')snare(t);if(S.hat[i]==='x')hat(t,i===14&&b===3)}
      }else if(sec==='intro'&&S.drums&&b>=2){for(let i=0;i<16;i++)if(S.hat[i]==='x')hat(tb+i*st+sw(i))}
    }
    // mélodie
    if(sec==='A'||sec==='B'||(sec==='outro'&&plan.length<=2)){
      mel.forEach(x=>{const t=t0+x.s*st+sw(x.s);const d=x.d*st*.92;tone(mtof(x.n),t,d,{wave:S.lead,vol:S.lead==='square'||S.lead==='sawtooth'?.07:.12,a:.012,r:.18,cut:S.lead==='sawtooth'?3200:6000,pan:.12,send:.38});if(sec==='B')tone(mtof(x.n+12),t,d,{wave:'sine',vol:.035,a:.02,r:.2,pan:-.2,send:.5})});
    }
    t0+=loopBars*bar;
  });
  return await ctx.startRendering();
}
function toWav(buf){
  const ch=buf.numberOfChannels,len=buf.length,sr=buf.sampleRate;const ab=new ArrayBuffer(44+len*ch*2);const v=new DataView(ab);
  const w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  w(0,'RIFF');v.setUint32(4,36+len*ch*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,sr,true);v.setUint32(28,sr*ch*2,true);v.setUint16(32,ch*2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,len*ch*2,true);
  let peak=0;const data=[];for(let c=0;c<ch;c++){data.push(buf.getChannelData(c));for(let i=0;i<len;i+=7)peak=Math.max(peak,Math.abs(data[c][i]))}const g=peak>.98?.98/peak:1;
  let o=44;for(let i=0;i<len;i++)for(let c=0;c<ch;c++){const s=Math.max(-1,Math.min(1,data[c][i]*g));v.setInt16(o,s<0?s*0x8000:s*0x7fff,true);o+=2}
  return new Blob([ab],{type:'audio/wav'});
}
function drawWave(cv,buf){
  const dpr=window.devicePixelRatio||1;cv.width=cv.clientWidth*dpr;cv.height=cv.clientHeight*dpr;const x=cv.getContext('2d');const d=buf.getChannelData(0);const W=cv.width,H=cv.height,step=Math.ceil(d.length/W);
  const gr=x.createLinearGradient(0,0,W,0);gr.addColorStop(0,'#ff5c8a');gr.addColorStop(1,'#7c5cff');x.fillStyle=gr;
  for(let i=0;i<W;i+=2){let m=0;for(let j=0;j<step;j+=16)m=Math.max(m,Math.abs(d[i*step+j]||0));const h=Math.max(1,m*H*.9);x.fillRect(i,(H-h)/2,1.5,h)}
}

function musicCard(it,buf){
  const src=itemSrc(it);const box=document.createElement('div');box.className='card';
  box.innerHTML=`${it.cover?`<img src="${safeUrl(it.cover)}" alt="" style="width:100%;border-radius:12px;margin-bottom:10px">`:''}<div class="ttl">🎵 ${esc(it.title||'Morceau')}</div><div class="hint">${esc(it.info||'')}</div><canvas class="wave mt"></canvas><div class="player"><button class="play" type="button" aria-label="Lecture">▶</button><audio src="${safeUrl(src)}" preload="auto" style="display:none"></audio><div style="flex:1"><div class="prog"><b></b></div><div class="hint tm">0:00</div></div></div><div class="row mt" style="gap:8px;flex-wrap:wrap"><button class="mini" data-a="dl" type="button">${ic('download')} Télécharger (.wav)</button><button class="mini" data-a="share" type="button">${ic('share')} Partager</button><button class="mini" data-a="again" type="button">${ic('refresh')} Autre version</button></div>`;
  const au=box.querySelector('audio'),pl=box.querySelector('.play'),pb=box.querySelector('.prog b'),tm=box.querySelector('.tm');
  const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  pl.onclick=()=>{if(au.paused){document.querySelectorAll('audio').forEach(a=>{if(a!==au)a.pause()});au.play().catch(e=>toast('Lecture impossible : '+e.message,1))}else au.pause()};
  au.onplay=()=>pl.textContent='⏸';au.onpause=()=>pl.textContent='▶';au.onended=()=>pl.textContent='▶';
  au.ontimeupdate=()=>{pb.style.width=(au.currentTime/(au.duration||1)*100)+'%';tm.textContent=fmt(au.currentTime)+' / '+fmt(au.duration||0)};
  box.querySelector('.prog').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();au.currentTime=(e.clientX-r.left)/r.width*(au.duration||0)};
  box.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const name=(it.title||'musique').replace(/[^\w\-]+/g,'_')+'.wav';
    if(b.dataset.a==='dl')downloadAny(it.blob||src,name);if(b.dataset.a==='share')shareAny(it.blob||src,name,'audio/wav');if(b.dataset.a==='again'){closeM();$('#musPrompt').value=it.prompt||'';go('music');$('#musGo').click()}};
  setTimeout(async()=>{try{let b=buf;if(!b&&it.blob){const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();b=await ac.decodeAudioData(await it.blob.arrayBuffer());ac.close&&ac.close()}if(b)drawWave(box.querySelector('canvas'),b)}catch(e){}},50);
  return box;
}
let musBusy=false;
$('#musGo').onclick=async()=>{
  if(musBusy)return;
  const p=$('#musPrompt').value.trim(),mood=musMood,dur=+$('#musDur').value;
  if(!p&&!mood)return toast('Décris ta musique ou choisis une ambiance',1);
  const coverEng=curImgEngine();const wantCover=$('#musCover').checked&&!!coverEng;
  musBusy=true;
  try{
    if(wantCover&&!await confirmImages(1,'1K',0,'La pochette du morceau est une image créée par IA.',coverEng))return;
    const btn=$('#musGo');btn.disabled=true;
    const box=document.createElement('div');box.className='card';box.innerHTML='<div class="ph" style="aspect-ratio:auto;padding:22px"><div><div class="spin"></div><div class="st">L\'IA compose…</div></div></div>';$('#musOut').prepend(box);
    const st=m=>{const e=box.querySelector('.st');if(e)e.textContent=m};
    let S,src='IA Agnès';
    try{
      if(!PROVIDERS.some(p=>usable(p.id)))throw new Error('aucun fournisseur');
      const moodTxt=mood?(' Ambiance : '+MOODS.find(m=>m[0]===mood)[1]+'.'):'';
      const raw=await chat(COMPOSE_SYS,'Compose : '+(p||'un morceau')+'.'+moodTxt,{temperature:.9,max_tokens:2200});
      S=validateSong(parseJSON(raw));
    }catch(e){log('Composition IA indisponible ('+e.message+'), composition locale');S=localCompose(p,mood);src='compositeur intégré';if(anyProvider())toast('IA indisponible, composition locale utilisée')}
    try{
      st('Enregistrement des instruments… ('+S.bpm+' BPM)');
      const coverP=wantCover?genImageWith(coverEng,'album cover art, '+(p||S.title)+(mood?', '+mood:'')+', artistic, no text','1:1',[]).then(r=>{trackImage(coverEng,'1:1',1,true);return r.url}).catch(e=>{trackImage(coverEng,'1:1',1,false,e.message);log('Pochette',e.message);return null}):Promise.resolve(null);
      const buf=await renderSong(S,dur);
      st('Finalisation…');
      const wav=toWav(buf);let cover=await coverP;
      if(cover&&!cover.startsWith('data:')){const cb=await toBlob(cover);cover=cb?await blobToDataURL(cb):null}
      const info=`${S.bpm} BPM · ${S.scale.replace('_',' ')} · ${Math.round(buf.duration)} s · ${src}`;
      const it=await save('music',wav,p||mood,{title:S.title,info,cover:cover||null});
      box.replaceWith(musicCard(it,buf));toast('Morceau prêt 🎵');
    }catch(e){box.innerHTML='<div class="ph" style="aspect-ratio:auto">⚠️ La musique n\'a pas pu être créée : '+esc(e.message)+'</div>';log(e.stack||e.message)}
    btn.disabled=false;
  }finally{musBusy=false}
};

/* ================= GALERIE ================= */
let galF='all';
async function renderGallery(){
  freeURLs();
  seg($('#galFilter'),[['all','Tout'],['fav','★ Favoris'],['image','Images'],['video','Vidéos'],['music','Musiques'],['audio','Voix'],['doc','Documents']],galF,v=>{galF=v;renderGallery()});
  const items=(await dbAll()).sort((a,b)=>b.created-a.created);
  const cnt={image:0,video:0,music:0,audio:0,doc:0};items.forEach(i=>cnt[i.type]=(cnt[i.type]||0)+1);
  $('#galInfo').textContent=`${cnt.image} image${cnt.image>1?'s':''} · ${cnt.video} vidéo${cnt.video>1?'s':''} · ${cnt.music} musique${cnt.music>1?'s':''}`+(cnt.audio?` · ${cnt.audio} voix`:'')+(cnt.doc?` · ${cnt.doc} document${cnt.doc>1?'s':''}`:'');
  const q=($('#galSearch')&&$('#galSearch').value||'').trim().toLowerCase();
  const all=items.filter(i=>(galF==='all'||(galF==='fav'?i.fav:i.type===galF))&&(!q||((i.prompt||'')+' '+(i.title||'')+' '+(i.prov||'')).toLowerCase().includes(q)));
  const g=$('#gal');
  if(!all.length){g.innerHTML='<div class="empty" style="grid-column:1/-1">'+(q||galF!=='all'?'Aucun résultat.':'Rien encore ici.<br>Crée ta première image, vidéo ou musique !')+'</div>';return}
  g.innerHTML='';
  all.forEach(it=>{const d=document.createElement('div');const src=itemSrc(it);
    if(it.type==='image')d.innerHTML=`<img src="${safeUrl(src)}" loading="lazy" alt="">`;
    else if(it.type==='video')d.innerHTML=`<video src="${safeUrl(src)}" muted playsinline preload="metadata"></video><span class="bad">🎬${it.blob?'':' lien'}</span>`;
    else if(it.type==='audio'){d.classList.add('mus');d.innerHTML=`<div>🎙️<br>${esc((it.prompt||'Voix').slice(0,40))}</div>`}
    else if(it.type==='doc'){d.classList.add('mus','doc');d.innerHTML=`<div>📄<br>${esc((it.title||'Document').slice(0,40))}</div>`}
    else{d.classList.add('mus');d.innerHTML=it.cover?`<img src="${safeUrl(it.cover)}" alt=""><span class="bad">🎵</span>`:`<div>🎵<br>${esc(it.title||'Musique')}</div>`}
    d.insertAdjacentHTML('beforeend','<button class="dlb" type="button" aria-label="Télécharger">'+ic('download')+'</button><button class="favb'+(it.fav?' on':'')+'" type="button" aria-label="Favori" aria-pressed="'+(!!it.fav)+'">'+(it.fav?'★':'☆')+'</button>');
    d.classList.add('gi');
    d.onclick=async e=>{if(e.target.closest('.dlb')){e.stopPropagation();downloadAny(it.blob||src,'oria-'+it.id+extOf(it));return}
      if(e.target.closest('.favb')){e.stopPropagation();it.fav=!it.fav;await dbPut(it);renderGallery();return}openItem(it,src)};
    g.appendChild(d)});
}
function openItem(it,src){
  $('#mTitle').textContent=it.type==='image'?'Image':it.type==='video'?'Vidéo':it.type==='audio'?'Voix':it.type==='doc'?(it.title||'Document'):(it.title||'Musique');
  const mb=$('#mBody');mb.innerHTML='';
  if(it.type==='image')mb.innerHTML=`<img src="${safeUrl(src)}" alt="">`;
  else if(it.type==='video')mb.innerHTML=`<video src="${safeUrl(src)}" controls autoplay playsinline loop></video>`;
  else if(it.type==='audio')mb.innerHTML=`<audio src="${safeUrl(src)}" controls style="width:100%"></audio>`;
  else if(it.type==='doc'){mb.innerHTML='<div class="docview"></div>';(async()=>{const t=it.blob?await it.blob.text():'';mb.querySelector('.docview').innerHTML=md(t)})()}
  else{const c=musicCard(it);c.style.width='100%';mb.appendChild(c)}
  $('#mPrompt').textContent=(it.prompt||'')+(it.created?' — '+fmtDate(it.created):'')+(it.prov&&PROV[it.prov]?' — '+PROV[it.prov].name+(it.model?' · '+it.model:''):'')+(it.type==='video'&&!it.blob?' — ⚠️ lien temporaire':'');
  const ext=extOf(it);
  $('#mActs').innerHTML=`<button class="mini" data-a="dl" type="button">${ic('download')} Télécharger</button><button class="mini" data-a="share" type="button">${ic('share')} Partager</button>${it.type==='image'?'<button class="mini" data-a="anim" type="button">'+ic('film')+' Animer</button>':''}<button class="mini" data-a="fav" type="button">${it.fav?'★ Retirer des favoris':'☆ Favori'}</button>${['image','video','music'].includes(it.type)?'<button class="mini" data-a="reuse" type="button">'+ic('edit')+' Réutiliser le texte</button>':''}<button class="mini" data-a="del" type="button" style="color:var(--err)">${ic('trash')} Supprimer</button>`;
  $('#mActs').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;const s=it.blob||src;
    if(a==='dl')downloadAny(s,'oria-'+it.id+ext);
    if(a==='share')shareAny(s,'oria-'+it.id+ext,it.blob&&it.blob.type);
    if(a==='anim'){closeM();useAsFrame(s,it.srcUrl)}
    if(a==='fav'){it.fav=!it.fav;await dbPut(it);b.textContent=it.fav?'★ Retirer des favoris':'☆ Favori';renderGallery()}
    if(a==='reuse'){closeM();const v=it.type==='image'?'image':it.type==='video'?'video':'music';$({image:'#imgPrompt',video:'#vidPrompt',music:'#musPrompt'}[v]).value=it.prompt||'';go(v)}
    if(a==='del'){const what=it.type==='image'?'cette image':it.type==='video'?'cette vidéo':'cette musique';
      if(!await confirmBox('Supprimer '+(it.type==='audio'?'cet audio':it.type==='doc'?'ce document':what)+' ?','<p>Elle sera effacée définitivement de cet appareil.</p>',{yes:'Supprimer',danger:true}))return;
      await dbDel(it.id);closeM();renderGallery();toast('Supprimé')}};
  $('#modal').classList.add('on');
}
function closeM(){$('#modal').classList.remove('on');$('#mBody').querySelectorAll('video,audio').forEach(v=>v.pause())}
$('#mClose').onclick=closeM;

/* ================= ENTRETIEN ET STOCKAGE ================= */
async function renderStorage(){
  const el=$('#storInfo');
  const items=await dbAll();const by={image:0,video:0,music:0};
  items.forEach(i=>{by[i.type]=(by[i.type]||0)+((i.blob&&i.blob.size)||0)+((i.cover&&i.cover.length)||0)});
  let ls=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);ls+=(k.length+(localStorage.getItem(k)||'').length)*2}}catch(e){}
  let est=null;try{if(navigator.storage&&navigator.storage.estimate)est=await navigator.storage.estimate()}catch(e){}
  let persisted=null;try{if(navigator.storage&&navigator.storage.persisted)persisted=await navigator.storage.persisted()}catch(e){}
  el.innerHTML=`<div class="r"><span>${ic('image')} Images (${items.filter(i=>i.type==='image').length})</span><span>${fmtBytes(by.image)}</span></div>
  <div class="r"><span>🎬 Vidéos (${items.filter(i=>i.type==='video').length})</span><span>${fmtBytes(by.video)}</span></div>
  <div class="r"><span>🎵 Musiques (${items.filter(i=>i.type==='music').length})</span><span>${fmtBytes(by.music)}</span></div>
  <div class="r"><span>💬 Conversations et réglages</span><span>${fmtBytes(ls)}</span></div>
  ${est&&est.usage!=null?`<div class="r"><span><b>Total utilisé par l'app</b></span><span>${fmtBytes(est.usage)}${est.quota?' sur '+fmtBytes(est.quota):''}</span></div>`:''}
  ${persisted===false?'<div class="hint">Le navigateur peut effacer les données si l\'appareil manque de place : télécharge tes créations importantes.</div>':''}`;
}
$('#cacheClear').onclick=async()=>{
  if(!await confirmBox('Nettoyer le cache ?','<p>Supprime les fichiers temporaires de l\'application, le journal technique et les vidéos terminées de la liste de suivi.</p><p><b>Conservés :</b> galerie, conversations, prénom et clés API.</p>',{yes:'Nettoyer'}))return;
  let n=0;
  try{if('caches' in window){for(const k of await caches.keys()){if((k.startsWith('djo-ai')||k.startsWith('oria-'+EDITION))){await caches.delete(k);n++}}}}catch(e){}
  try{sessionStorage.clear()}catch(e){}
  JOBS=JOBS.filter(j=>j.status!=='saved'&&j.status!=='failed');saveJobs();
  document.querySelectorAll('#vidJobs [data-job]').forEach(el=>{if(!jobById(el.dataset.job))el.remove()});
  freeURLs();$('#log').textContent='';
  try{if(navigator.serviceWorker&&navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage('recache')}catch(e){}
  renderStorage();toast('Cache nettoyé ✓ ('+n+' cache'+(n>1?'s':'')+' vidé'+(n>1?'s':'')+')');
};
$('#histClear').onclick=async()=>{
  const n=CHATS.filter(c=>c.msgs.length).length;
  if(!await confirmBox('Supprimer l\'historique ?',`<p>Les <b>${n} conversation${n>1?'s':''}</b> du Chat seront effacées définitivement.</p><p class="hint">Astuce : utilise « Exporter » dans le Chat avant, pour garder une copie.</p>`,{yes:'Tout supprimer',danger:true}))return;
  CHATS=[];CUR=null;saveChats();renderChat();renderStorage();toast('Historique supprimé');
};
$('#galClear').onclick=async()=>{
  const n=(await dbAll()).length;
  if(!n)return toast('La galerie est déjà vide');
  if(!await confirmBox('Vider toute la galerie ?',`<p><b>${n} création${n>1?'s':''}</b> (images, vidéos, musiques) seront effacées définitivement de cet appareil.</p>`,{yes:'Tout effacer',danger:true}))return;
  await dbClear();freeURLs();renderStorage();toast('Galerie vidée');
};

/* ================= DICTÉE VOCALE ================= */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,recBtn=null;
function stopMic(){if(rec){try{rec.stop()}catch(e){}}}
document.addEventListener('click',e=>{
  const b=e.target.closest('.mic');if(!b)return;
  if(!SR){toast('Dictée non disponible sur ce navigateur : utilise le micro 🎤 du clavier',1);return}
  if(rec&&recBtn===b){stopMic();return}
  stopMic();
  const ta=$(b.dataset.mic);const base=ta.value.trim();
  const r=new SR();r.lang='fr-FR';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  const compact=!!b.dataset.compact;
  rec=r;recBtn=b;b.classList.add('on');b.textContent=compact?'⏺':'⏺ J\'écoute… (stop)';
  let finalTxt='';
  r.onresult=ev=>{let interim='';for(let i=ev.resultIndex;i<ev.results.length;i++){const t=ev.results[i][0].transcript;if(ev.results[i].isFinal)finalTxt+=t;else interim+=t}
    ta.value=(base?base+' ':'')+(finalTxt+interim).trim()};
  r.onerror=ev=>{const m={'not-allowed':'Autorise le micro pour ce site dans les réglages du navigateur','service-not-allowed':'Autorise le micro pour ce site dans les réglages du navigateur','no-speech':'Je n\'ai rien entendu, réessaie','audio-capture':'Aucun micro trouvé','network':'Dictée : pas de connexion internet'}[ev.error]||('Dictée : '+ev.error);toast(m,1);log('Dictée',ev.error)};
  r.onend=()=>{b.classList.remove('on');b.textContent=compact?'🎤':'🎤 Dicter';if(rec===r){rec=null;recBtn=null}
    if(b.dataset.mic==='#chatIn'&&finalTxt.trim()&&$('#chatVoice').checked)sendChat()};
  try{r.start()}catch(err){toast('Dictée impossible : '+err.message,1);r.onend()}
});

/* ================= CHAT ================= */
const CHAT_SYS_BASE="Tu es ORIA, __WHO__ Tu tutoies l'utilisateur. Tu réponds en français (sauf si on te parle dans une autre langue). RÈGLE ESSENTIELLE : ne pose JAMAIS de questions pour clarifier une demande, ne demande pas de précisions, de plateforme, de style ou de détails. Fais immédiatement ce qu'on te demande, en choisissant toi-même les options les plus pertinentes et créatives. Si on te demande un prompt (image, vidéo, musique), donne directement le prompt prêt à copier, sans explication autour, éventuellement suivi d'une variante courte. Réponses courtes et utiles, va droit au but. Utilise des listes et du **gras** seulement si ça aide la lecture.";
const IMG_PROMPT_SYS="Tu transformes la demande de l'utilisateur en UN prompt riche pour un générateur d'images : sujet, décor, action, lumière, cadrage, ambiance, style, détails. 70 mots maximum, une seule phrase fluide, sans guillemets, sans explication. Si un style est demandé, respecte-le. Réponds uniquement par le prompt.";
const IMG_INTENT=/\b(cr[ée]e[sr]?|g[ée]n[èe]re[rs]?|fai[st]|faire|dessine[rs]?|montre[sr]?|imagine[sr]?|produi[st]|r[ée]alise[sr]?|draw|make|create|generate)\b[^.?!]{0,40}\b(image|images|photo|photos|dessin|illustration|logo|affiche|poster|portrait|picture|wallpaper|fond d'[ée]cran)\b/i;
const PROMPT_ONLY=/\bprompt\b/i;
// Prénom : les utilisateurs déjà installés (clé ou conversations existantes) gardent « Olivier »
if(store.get('userName',null)===null){store.set('userName',(EDITION==='pro'&&(KEYS.length||store.get('chats',[]).length))?'Olivier':'')}
function userName(){return String(store.get('userName','')||'').trim()}
function chatSys(){const n=userName();return CHAT_SYS_BASE.replace('__WHO__',n?("l'assistant IA personnel "+(/^[aeiouyhàâäéèêëîïôöûü]/i.test(n)?"d'":"de ")+n+"."):"un assistant IA personnel.")}
let CHATS=store.get('chats',[]),CUR=store.get('chatCur',null),chatImg=null,chatAbort=null;
if(!Array.isArray(CHATS))CHATS=[];
function saveChats(){try{localStorage.setItem(NS+'chats',JSON.stringify(CHATS));store.set('chatCur',CUR)}catch(e){
  // stockage plein : on retire les photos des anciens messages (le texte est conservé)
  CHATS.forEach(c=>c.msgs.forEach(m=>{delete m.img}));try{localStorage.setItem(NS+'chats',JSON.stringify(CHATS));toast('Stockage presque plein : les photos des anciennes conversations ont été retirées (le texte est gardé).',1)}catch(e2){log('Stockage chat plein');toast('Stockage plein : supprime d\'anciennes conversations.',1)}}}
function newChatObj(){return {id:Date.now()+'',title:'Nouvelle conversation',msgs:[],created:Date.now()}}
function curChat(){let c=CHATS.find(x=>x.id===CUR);if(!c){c=CHATS[0];if(!c){c=newChatObj();CHATS.unshift(c)}CUR=c.id;saveChats()}return c}
function renderSel(){$('#chatSel').innerHTML=CHATS.map(c=>`<option value="${esc(c.id)}" ${c.id===CUR?'selected':''}>${esc(c.title)}</option>`).join('')}
function md(t){
  t=esc(t);
  const blocks=[];t=t.replace(/```[\w-]*\n?([\s\S]*?)```/g,(m,c)=>{blocks.push('<pre><code>'+c.replace(/\n$/,'')+'</code></pre>');return '\u0000'+(blocks.length-1)+'\u0000'});
  t=t.replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<i>$2</i>');
  const out=[];let list=null;
  for(const line of t.split('\n')){
    const ul=line.match(/^\s*[-•*]\s+(.*)/),ol=line.match(/^\s*\d+[.)]\s+(.*)/),h=line.match(/^#{1,4}\s+(.*)/);
    if(ul||ol){const tag=ul?'ul':'ol';if(!list||list.tag!==tag){if(list)out.push('</'+list.tag+'>');list={tag};out.push('<'+tag+'>')}out.push('<li>'+(ul||ol)[1]+'</li>');continue}
    if(list){out.push('</'+list.tag+'>');list=null}
    const bq=line.match(/^\s*&gt;\s?(.*)/);
    if(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line))out.push('<hr style="border:0;border-top:1px solid var(--line);margin:10px 0">');
    else if(bq)out.push('<p style="border-left:3px solid var(--acc2);padding-left:10px;color:var(--txt)">'+bq[1]+'</p>');
    else if(h)out.push('<h4>'+h[1]+'</h4>');else if(line.trim()==='')out.push('');else out.push('<p>'+line+'</p>');
  }
  if(list)out.push('</'+list.tag+'>');
  return out.join('').replace(/\u0000(\d+)\u0000/g,(m,i)=>blocks[i]);
}
function plain(t){return String(t).replace(/```[\s\S]*?```/g,' ').replace(/[*#`>_]/g,'').replace(/\s+/g,' ').trim()}
function speak(t,btn){
  if(!('speechSynthesis' in window)){toast('Lecture vocale non disponible',1);return}
  if(speechSynthesis.speaking){speechSynthesis.cancel();if(btn)return}
  const u=new SpeechSynthesisUtterance(plain(t));u.lang='fr-FR';u.rate=1.02;
  const v=speechSynthesis.getVoices().find(v=>/^fr/i.test(v.lang));if(v)u.voice=v;
  speechSynthesis.speak(u);
}
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Copié ✓')}catch(e){const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(e2){}ta.remove();toast(ok?'Copié ✓':'Copie impossible sur ce navigateur',!ok)}}
function msgEl(m){
  const d=document.createElement('div');d.className='msg '+(m.role==='user'?'u':'a');
  if(m.role==='user'){d.innerHTML=(m.img?`<img class="att" src="${safeUrl(m.img)}" alt="">`:'')+esc(m.content)}
  else if(m.genImg){d.innerHTML=`<img class="att" src="${safeUrl(m.genImg)}" alt="" style="max-width:100%;width:280px;cursor:pointer"><div class="body">${md(m.content)}</div>${m.via?`<div class="via">${esc(m.via)}</div>`:''}<div class="macts"><button data-a="anim" type="button">${ic('film')} Animer</button><button data-a="dl" type="button">${ic('download')} Télécharger</button><button data-a="again" type="button">${ic('refresh')} Une autre</button></div>`;
    d.querySelector('img').onclick=()=>{$('#mTitle').textContent='Image';$('#mBody').innerHTML=`<img src="${safeUrl(m.genImg)}" alt="">`;$('#mPrompt').textContent=m.prompt||'';$('#mActs').innerHTML='';$('#modal').classList.add('on')};
    d.querySelector('.macts').onclick=e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.a==='anim')useAsFrame(m.genImg,m.url);
      if(b.dataset.a==='dl')downloadAny(m.genImg,'oria-'+Date.now()+'.jpg');
      if(b.dataset.a==='again'){$('#chatIn').value=m.ask||('Crée une autre image : '+(m.prompt||''));sendChat()}}}
  else{d.innerHTML=`<div class="body">${md(m.content)}</div>${m.via?`<div class="via">${esc(m.via)}</div>`:''}<div class="macts"><button data-a="copy" type="button">${ic('copy')} Copier</button><button data-a="read" type="button">${ic('volume')} Lire</button><button data-a="img" type="button">${ic('image')} En image</button></div>`;
    d.querySelector('.macts').onclick=e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.a==='copy')copyText(m.content);
      if(b.dataset.a==='read')speak(m.content,b);
      if(b.dataset.a==='img'){$('#imgPrompt').value=plain(m.content).slice(0,600);go('image');toast('Texte envoyé dans Images 🎨')}}}
  return d;
}
function renderChat(){
  const c=curChat();renderSel();const log=$('#chatLog');log.innerHTML='';
  if(!c.msgs.length){log.innerHTML=`<div class="welcome"><div class="big">💬</div><div style="font-weight:700;color:var(--txt);font-size:18px">Bonjour${userName()?' '+esc(userName()):''}, je t'écoute !</div>${anyProvider()?'':'<div style="color:var(--warn);margin-top:6px">👉 Commence par configurer un fournisseur IA : <button class="mini" data-go="providers" type="button">Mes fournisseurs IA</button></div>'}<div>Pose une question, envoie une photo ou appuie sur 🎤 pour parler.</div><div class="sugg">
    <button type="button">✍️ Écris-moi un texte pour présenter ma micro-entreprise</button><button type="button">🎬 Donne-moi 5 idées de courts-métrages IA originaux</button><button type="button">🎵 Écris les paroles d'une chanson sur l'été, pour Suno</button><button type="button">🖼️ Crée une image d'un dragon rouge au-dessus de Paris la nuit</button></div></div>`;
    log.querySelectorAll('.sugg button').forEach(b=>b.onclick=()=>{$('#chatIn').value=b.textContent.replace(/^\S+\s/,'');sendChat()});return}
  c.msgs.forEach(m=>log.appendChild(msgEl(m)));
  setTimeout(()=>window.scrollTo(0,document.body.scrollHeight),30);
}
function anyProvider(){return PROVIDERS.some(p=>hasCreds(p.id))}
async function runChatImage(text,refImg){
  const eng=curImgEngine();
  if(!eng)throw new ApiError(routeCfg().mode==='free'?'Mode gratuit : aucun moteur d\'image gratuit configuré (Agnès ou Cloudflare).':'Aucun moteur d\'image configuré.',0);
  if(!await confirmImages(1,'1K',refImg?1:0,'Le Chat va créer une image à partir de ta demande.',eng))return null;
  let prompt=text;
  try{prompt=await chat(IMG_PROMPT_SYS,text,{temperature:.8,max_tokens:250})}catch(e){}
  const ratio=/portrait|vertical|story|t[ée]l[ée]phone|fond d'[ée]cran/i.test(text)?'9:16':/paysage|horizontal|banni[èe]re|youtube|16[:/]9/i.test(text)?'16:9':'1:1';
  const r=await genImageWith(eng,prompt,ratio,refImg?[refImg]:[]);
  trackImage(eng,ratio,1,true);
  const it=await save('image',r.url,prompt,{prov:eng.pid,model:eng.id});
  return {it,url:r.url,prompt,eng};
}
async function sendChat(){
  if(chatAbort){chatAbort.abort();return}
  const ta=$('#chatIn');const text=ta.value.trim();if(!text&&!chatImg)return;
  if(!anyProvider()){toast('Ajoute d\'abord un fournisseur IA (clé API)',1);return go('providers')}
  if(Vault.locked()){toast('Déverrouille tes clés d\'abord',1);return unlockFlow()}
  if(rec)stopMic();
  const c=curChat();
  const wantsImg=IMG_INTENT.test(text)&&!PROMPT_ONLY.test(text);
  const um={role:'user',content:text||'Que vois-tu sur cette image ?'};if(chatImg)um.img=chatImg;
  c.msgs.push(um);if(c.title==='Nouvelle conversation')c.title=um.content.slice(0,40)+(um.content.length>40?'…':'');
  c.updated=Date.now();
  ta.value='';ta.style.height='';chatImg=null;$('#chatThumb').innerHTML='';saveChats();renderChat();
  const log=$('#chatLog');const bubble=document.createElement('div');bubble.className='msg a';bubble.innerHTML='<div class="typing"><span></span><span></span><span></span></div>';log.appendChild(bubble);window.scrollTo(0,document.body.scrollHeight);
  if(wantsImg){
    const send=$('#chatSend');send.disabled=true;
    bubble.innerHTML='<div class="typing"><span></span><span></span><span></span></div> 🎨 Je crée ton image…';
    try{
      const r=await runChatImage(um.content,um.img);
      if(!r){c.msgs.push({role:'assistant',content:'Création d\'image annulée.'});saveChats()}
      else{let thumb=r.url;try{if(r.it.blob)thumb=await fileToSmallDataURL(r.it.blob,768)}catch(e){}
        c.msgs.push({role:'assistant',content:'Voilà ton image 🎨 (elle est aussi dans ta Galerie)',genImg:thumb,url:/^https:/.test(r.url)?r.url:undefined,prompt:r.prompt,ask:um.content,via:r.eng.label});saveChats();
        if($('#chatVoice').checked)speak('Voilà ton image.')}
    }catch(e){c.msgs.push({role:'assistant',content:'⚠️ Je n\'ai pas pu créer l\'image : '+e.message});saveChats()}
    send.disabled=false;renderChat();return;
  }
  const hist=c.msgs.slice(-20).map((m,i,arr)=>{if(m.genImg)return{role:'assistant',content:'[Image créée avec le prompt : '+(m.prompt||'')+']'};if(m.img&&i===arr.length-1)return{role:m.role,content:[{type:'text',text:m.content},{type:'image_url',image_url:{url:m.img}}]};return{role:m.role,content:m.content}});
  const send=$('#chatSend');chatAbort=new AbortController();send.textContent='■';send.title='Arrêter';
  let got='',via='',note='';
  const show=()=>{bubble.innerHTML='<div class="body">'+(got?md(got):'<div class="typing"><span></span><span></span><span></span></div>')+'</div>'+(via?`<div class="via">${esc(via)}${note?' · '+esc(note):''}</div>`:'')};
  try{
    const r=await smartChat([{role:'system',content:chatSys()},...hist],{signal:chatAbort.signal,
      onRoute:rt=>{via=routeLabel(rt)+' · '+FREE_TXT[rt.st];show()},
      onSwitch:(a,b,err)=>{note=a.p.name+' indisponible, bascule automatique (gratuit)';toast(a.p.name+' indisponible → '+b.p.name+' (gratuit)')},
      onDelta:full=>{got=full;show();if(window.innerHeight+window.scrollY>document.body.scrollHeight-260)window.scrollTo(0,document.body.scrollHeight)}});
    got=r.text;
    c.msgs.push({role:'assistant',content:got,via:via+(note?' · '+note:'')+(r.usd?' · ≈ '+money(r.usd)+(r.estimated?' (estimé)':''):'')});saveChats();
    if($('#chatVoice').checked)speak(got);
  }catch(e){
    if(e.name==='AbortError'&&got){c.msgs.push({role:'assistant',content:got+' …',via});saveChats()}
    else if(e.name!=='AbortError'){bubble.innerHTML='⚠️ '+esc(e.message)+(/fournisseur|Mode/.test(e.message)?' <button class="mini" data-go="providers" type="button">Mes fournisseurs IA</button>':'');chatAbort=null;send.innerHTML=ic('send');send.title='Envoyer';return}
  }
  chatAbort=null;send.innerHTML=ic('send');send.title='Envoyer';renderChat();
}
// Export et copie
function chatToMarkdown(c){
  const lines=['# '+c.title,'',`_Exporté depuis '+BRAND+' le ${new Date().toLocaleString('fr-FR')}_`,''];
  c.msgs.forEach(m=>{lines.push(m.role==='user'?'**'+(userName()||'Moi')+' :**':'**ORIA :**');lines.push('');lines.push(m.content||'');if(m.genImg)lines.push('','_(image créée — prompt : '+(m.prompt||'')+')_');lines.push('')});
  return lines.join('\n');
}
function chatToText(c){return c.msgs.map(m=>(m.role==='user'?(userName()||'Moi'):'ORIA')+' : '+(m.content||'')).join('\n\n')}
function saveText(text,name,type){const b=new Blob([text],{type});downloadAny(b,name)}
const fileSafe=s=>String(s||'conversation').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w\-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40)||'document';
$('#chatCopyAll').onclick=()=>{const c=curChat();if(!c.msgs.length)return toast('Conversation vide');copyText(chatToText(c))};
$('#chatExport').onclick=async()=>{
  const c=curChat();
  const ok=await sheet({title:'Exporter',html:`<p>Exporter « ${esc(c.title)} » :</p><div class="mlist"><button class="btn ghost" data-x="md" type="button">📝 Cette conversation (.md, lisible partout)</button><button class="btn ghost" data-x="txt" type="button">📄 Cette conversation (.txt)</button><button class="btn ghost" data-x="all" type="button">${ic('save')} Toutes les conversations (.json, sauvegarde)</button></div>`,yes:'Fermer',yesOnly:true});
  void ok;
};
$('#sBody').addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b)return;const c=curChat();
  if(b.dataset.x==='md')saveText(chatToMarkdown(c),'oria-'+fileSafe(c.title)+'.md','text/markdown');
  if(b.dataset.x==='txt')saveText(chatToText(c),'oria-'+fileSafe(c.title)+'.txt','text/plain');
  if(b.dataset.x==='all')saveText(JSON.stringify({app:BRAND,version:APP_VERSION,exported:new Date().toISOString(),conversations:CHATS},null,1),'oria-conversations.json','application/json');
  closeSheet(true);toast('Export prêt ⬇️')});
async function deleteChat(id){
  const c=CHATS.find(x=>x.id===id);if(!c)return false;
  if(c.msgs.length&&!await confirmBox('Supprimer cette conversation ?',`<p>« ${esc(c.title)} » (${c.msgs.length} message${c.msgs.length>1?'s':''}) sera effacée définitivement.</p>`,{yes:'Supprimer',danger:true}))return false;
  CHATS=CHATS.filter(x=>x.id!==id);if(CUR===id)CUR=CHATS[0]?CHATS[0].id:null;saveChats();renderChat();toast('Conversation supprimée');return true;
}
$('#chatDel').onclick=()=>deleteChat(curChat().id);
function listHtml(){return CHATS.length?`<div class="clist">${CHATS.map(c=>`<div class="citem ${c.id===CUR?'on':''}" data-id="${esc(c.id)}"><div class="ct" data-o="1"><b>${esc(c.title)}</b><small>${c.msgs.length} message${c.msgs.length>1?'s':''}${c.updated||c.created?' · '+fmtDate(c.updated||c.created):''}</small></div><button class="mini" data-d="1" type="button" aria-label="Supprimer" style="color:var(--err)">${ic('trash')}</button></div>`).join('')}</div>`:'<p class="hint">Aucune conversation.</p>'}
$('#chatList').onclick=()=>{sheet({title:'Conversations',html:listHtml(),yes:'Fermer',yesOnly:true})};
$('#sBody').addEventListener('click',async e=>{const it=e.target.closest('.citem');if(!it)return;const id=it.dataset.id;
  if(e.target.closest('[data-d]')){closeSheet(false);await deleteChat(id);if(CHATS.length)$('#chatList').click();return}
  if(e.target.closest('[data-o]')){CUR=id;saveChats();renderChat();closeSheet(true)}});
$('#chatSend').onclick=sendChat;
$('#chatIn').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&window.matchMedia('(pointer:fine)').matches){e.preventDefault();sendChat()}});
$('#chatIn').addEventListener('input',e=>{const t=e.target;t.style.height='auto';t.style.height=Math.min(140,t.scrollHeight)+'px'});
$('#chatImg').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{chatImg=await fileToSmallDataURL(f,1024);$('#chatThumb').innerHTML=`<div><img src="${safeUrl(chatImg)}" alt=""><button type="button" aria-label="Retirer">✕</button></div>`}catch(err){toast(err.message,1)}};
$('#chatThumb').onclick=e=>{if(e.target.closest('button')){chatImg=null;$('#chatThumb').innerHTML=''}};
$('#chatSel').onchange=e=>{CUR=e.target.value;saveChats();renderChat()};
$('#chatNew').onclick=()=>{const c=CHATS.find(x=>x.id===CUR);if(c&&!c.msgs.length){renderChat();return $('#chatIn').focus()}const n=newChatObj();CHATS.unshift(n);CUR=n.id;saveChats();renderChat();$('#chatIn').focus()};
$('#chatVoice').checked=store.get('chatVoice',false);$('#chatVoice').onchange=e=>{store.set('chatVoice',e.target.checked);if(!e.target.checked&&'speechSynthesis' in window)speechSynthesis.cancel();else toast('Mode vocal : appuie sur 🎤, parle, la réponse sera lue à voix haute')};
if('speechSynthesis' in window)speechSynthesis.getVoices();
$('#userName').value=userName();
$('#userName').addEventListener('input',e=>{store.set('userName',e.target.value.trim());renderChat()});

/* ================= INSTALLATION (PWA) ================= */
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('#installBtn').hidden=false});
$('#installBtn').onclick=async()=>{if(!installEvt)return;installEvt.prompt();try{await installEvt.userChoice}catch(e){}installEvt=null;$('#installBtn').hidden=true};
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(e=>log('Service worker',e.message)));
}
// Protège la galerie contre l'effacement automatique du navigateur (si possible)
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().then(p=>log('Stockage persistant',p?'oui':'non'))}catch(e){}

/* ================= DÉMARRAGE : voir ui3.js (bootV3) ================= */
