/* ORIA 3.1 — Caricature & portrait artistique (commun PRO et EASY).
   Deux modes clairement distincts :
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
const easy=EDITION==='easy';

let photo=null;        // HTMLImageElement de la photo d'origine
let photoData='';      // data URL réduite (pour l'IA)
let style=store.get('caricStyle','graphite'),fmt=store.get('caricFmt','portrait'),mode=store.get('caricMode','local');
let level=store.get('caricLevel','moyen'),intensity=+store.get('caricInt',55)||55;
let result=null;       // {blob,url,kind:'local'|'ai',style}
let busy=false;

const $c=s=>document.querySelector(s);
const styleOf=id=>CARIC_STYLES.find(s=>s.id===id)||CARIC_STYLES[0];
const agnesEng=()=>(typeof IMG_ENGINES!=='undefined'?IMG_ENGINES:[]).find(e=>e.pid==='agnes')||null;
const aiReady=()=>typeof KEYS!=='undefined'&&KEYS.length>0;
function curIntensity(){return easy?(LEVELS.find(l=>l[0]===level)||LEVELS[1])[2]:intensity}

/* ---------- Interface ---------- */
function renderModes(){
  seg($c('#caricMode'),[['local','Sur mon appareil'],['ai','Caricature IA']],mode,v=>{mode=v;store.set('caricMode',v);renderAll()});
}
function renderStyles(){
  const box=$c('#caricStyles');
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
  const lab=mode==='local'?'Intensité de l\'effet':'Intensité de la caricature';
  if(easy){box.innerHTML=`<label class="l">${lab}</label><div class="seg" id="caricLv"></div>`;
    seg($c('#caricLv'),LEVELS.map(l=>[l[0],l[1]]),level,v=>{level=v;store.set('caricLevel',v)});}
  else{box.innerHTML=`<label class="l" for="caricRange">${lab} : <b id="caricIntLab">${intensity}</b> %</label><input type="range" id="caricRange" min="0" max="100" step="5" value="${intensity}">`;
    $c('#caricRange').oninput=e=>{intensity=+e.target.value;store.set('caricInt',intensity);$c('#caricIntLab').textContent=intensity}}
}
function renderInfo(){
  const s=styleOf(style),el=$c('#caricInfo'),go=$c('#caricGo');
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
  }catch(err){toast((mode==='ai'?'La caricature IA n\'a pas pu être créée : ':'Le portrait n\'a pas pu être créé : ')+(err&&err.message||err),1);if(typeof log==='function')log('Caricature',err&&err.message)}
  finally{busy=false;btn.disabled=false;$c('#caricStatus').innerHTML='';renderInfo()}
};
function resultSrc(){if(result.blob){const u=URL.createObjectURL(result.blob);liveURLs.add(u);return u}return result.url}
function showResult(){
  const box=$c('#caricOut');box.hidden=false;
  const fr=FORMATS.find(f=>f[0]===fmt)||FORMATS[0];const before=cropTo(photo,fr[3],1000);
  const after=resultSrc();
  $c('#caricKind').innerHTML=result.kind==='ai'?`<span class="tag f-trial">${ic('sparkles')} Caricature IA · Agnès</span>`:`<span class="tag f-local">${ic('palette')} Filtre artistique local (pas une caricature IA)</span>`;
  const cmp=$c('#caricCmp');cmp.style.aspectRatio=before.width+'/'+before.height;
  cmp.innerHTML=`<img class="ca" src="${safeUrl(after)}" alt="Après : ${esc(result.title)}"><div class="cb" style="width:50%"><img alt="Avant : photo d'origine"></div><input type="range" min="0" max="100" value="50" aria-label="Comparer avant et après" class="cr"><span class="cl l">Avant</span><span class="cl r">Après</span>`;
  cmp.querySelector('.cb img').src=before.toDataURL('image/jpeg',.85);
  const bw=cmp.querySelector('.cb');cmp.querySelector('.cr').oninput=e=>bw.style.width=e.target.value+'%';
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
window.caricApplyLocal=applyLocal;window.caricCropTo=cropTo;window.CARIC_STYLES=CARIC_STYLES; // utilisés par les tests
})();
