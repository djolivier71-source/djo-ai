"use strict";
// ORIA Portrait Studio 2.3 — module ORIA PHOTO SCOLAIRE + ORIA Décors Studio PRO (interface).
// Principes : traitement 100 % local, aucun envoi, aucune reconnaissance faciale ; les originaux sont conservés
// dans le navigateur (IndexedDB) et ne sont jamais réécrits : seules des copies sont exportées.
(()=>{
const $=id=>document.getElementById(id);
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v===undefined||v===null||v===false)continue;if(k==="class")e.className=v;else if(k==="text")e.textContent=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?"":v)}for(const c of kids.flat())if(c!==null&&c!==undefined&&c!==false)e.append(c.nodeType?c:document.createTextNode(String(c)));return e};
const say=m=>{if(typeof toast==="function")toast(m)};
const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));const g=c.getContext;c.getContext=(t,o)=>g.call(c,t,{willReadFrequently:true,...(o||{})});return c};
const LS="school22";
// ---------- Stockage local : IndexedDB pour les originaux, masques et décors importés ----------
const DB_NAME="oria-photo-scolaire";let dbp=null;
function db(){if(!dbp)dbp=new Promise((res,rej)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{for(const s of ["originals","masks","decors"])if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s)};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});return dbp}
async function idb(store,mode,fn){const d=await db();return new Promise((res,rej)=>{const t=d.transaction(store,mode),s=t.objectStore(store);let out;const q=fn(s);if(q)q.onsuccess=()=>{out=q.result};t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error)})}
const put=(store,k,v)=>idb(store,"readwrite",s=>s.put(v,k)),get=(store,k)=>idb(store,"readonly",s=>s.get(k)),del=(store,k)=>idb(store,"readwrite",s=>s.delete(k)),clear=store=>idb(store,"readwrite",s=>s.clear());

let P=storage.get(LS,null);
if(!P||typeof P!=="object"||!Array.isArray(P.photos))P={meta:{school:"",classe:"",year:"",place:""},photos:[],current:null,tab:"portrait",customDecors:[],sheet:{format:"A4",landscape:false,per:4,fit:"contain",band:true,selection:"all"}};
const save=()=>storage.set(LS,P);
const cur=()=>P.photos.find(p=>p.id===P.current)||null;
const KIND_LABEL={portrait:"Portrait",classe:"Photo de classe"};
const TABS=[["portrait","Portrait individuel"],["classe","Photo de classe"],["neige","Classe de neige"],["serie","Traitement en série"],["tri","Tri & contrôle"],["impression","Impression"],["album","Album PDF"],["decors","Décors Studio PRO"]];
const history=new Map(),redo=new Map();const bitmaps=new Map();
let view="after",split=50,busy=false,autoEngine=null;

async function original(p){if(bitmaps.has(p.id))return bitmaps.get(p.id);const rec=await get("originals",p.id);if(!rec)throw Error("Original introuvable : "+p.name);const bmp=await createImageBitmap(rec.blob);bitmaps.set(p.id,bmp);return bmp}

// Rectangle de recadrage dans l'original. Photo de classe : jamais de recadrage (aucun élève coupé).
function cropRect(p,W,H){
 const c=p.crop||{};if(p.kind==="classe"||!c.ratio||c.ratio==="orig")return {x:0,y:0,w:W,h:H};
 const [a,b]=c.ratio.split(":").map(Number),target=a/b;let w=W,h=W/target;if(h>H){h=H;w=H*target}
 const z=Math.max(1,Math.min(3,c.zoom||1));w/=z;h/=z;
 const x=(W-w)*(c.cx??.5),y=(H-h)*(c.cy??.5);return {x,y,w,h};
}
function rotated(bmp,rot){if(!rot)return bmp;const sw=rot%180?bmp.height:bmp.width,sh=rot%180?bmp.width:bmp.height,c=canvas(sw,sh),x=c.getContext("2d");x.translate(sw/2,sh/2);x.rotate(rot*Math.PI/180);x.drawImage(bmp,-bmp.width/2,-bmp.height/2);return c}
// Rendu : max = taille maximale (aperçu) ou 0 (pleine définition). Renvoie {canvas, before}.
async function render(p,max=1100,{withBefore=false}={}){
 const src=rotated(await original(p),p.rot||0),W=src.width,H=src.height,r=cropRect(p,W,H);
 const k=max?Math.min(1,max/Math.max(r.w,r.h)):1,w=Math.round(r.w*k),h=Math.round(r.h*k);
 const c=canvas(w,h),ctx=c.getContext("2d");ctx.drawImage(src,r.x,r.y,r.w,r.h,0,0,w,h);
 let before=null;if(withBefore){before=canvas(w,h);before.getContext("2d").drawImage(c,0,0)}
 const im=ctx.getImageData(0,0,w,h);let out=schoolProcess(im,p.settings||{});
 if(p.decor)out=await applyDecor(p,out,{src,r,w,h});
 ctx.putImageData(new ImageData(out.data,out.width,out.height),0,0);
 return {canvas:c,before};
}
const photoCache=new Map();
function isPhotoDecor(id){return typeof ORIA_PHOTO_DECORS!=="undefined"&&ORIA_PHOTO_DECORS.some(d=>d.id===id)}
function photoDecor(id){if(photoCache.has(id))return photoCache.get(id);const pr=(async()=>{const r=await fetch("decors/"+id+".jpg");if(!r.ok)throw Error("Décor photo introuvable ("+id+")");return createImageBitmap(await r.blob())})();photoCache.set(id,pr);pr.catch(()=>photoCache.delete(id));return pr}
// Décor à la taille w×h. D = réglages du décor (perspective : zoom, horizon, cadrage).
async function decorCanvas(id,w,h,D={}){
 const persp={zoom:D.zoom||1,shiftX:D.shiftX||0,shiftY:D.shiftY||0};
 if(id.startsWith("c")||isPhotoDecor(id)){let bmp;if(id.startsWith("c")){const rec=await get("decors",id);if(!rec)throw Error("Décor importé introuvable.");bmp=await createImageBitmap(rec.blob)}else bmp=await photoDecor(id);
  const c=canvas(w,h),r=schoolDecorRect(bmp.width,bmp.height,w,h,persp),x=c.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(bmp,r.x,r.y,r.w,r.h,0,0,w,h);return c}
 return oriaDrawDecor(id,canvas(1,1),w,h);
}
// Réglages du décor à l'échelle du rendu (le flou suit la définition : aperçu et export identiques).
const decorAdj=(D,w,h)=>({blur:(D?.blur||0)*Math.max(w,h)/1100,brightness:D?.brightness||0,dof:D?.dof||0,temperature:D?.temperature||0});
// Masque (1 = élève à conserver) stocké à l'échelle de travail de l'original tourné.
async function maskFor(p,W,H,r,w,h){
 const rec=await get("masks",p.id);if(!rec)return null;
 const mc=canvas(rec.w,rec.h),mx=mc.getContext("2d"),id=mx.createImageData(rec.w,rec.h);for(let i=0;i<rec.data.length;i++){id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=255;id.data[i*4+3]=rec.data[i]}mx.putImageData(id,0,0);
 const sx=rec.w/W,sy=rec.h/H,c=canvas(w,h),cx=c.getContext("2d");cx.drawImage(mc,r.x*sx,r.y*sy,r.w*sx,r.h*sy,0,0,w,h);
 const d=cx.getImageData(0,0,w,h).data,m=new Float32Array(w*h);for(let i=0;i<m.length;i++)m[i]=d[i*4+3]/255;return m;
}
async function applyDecor(p,im,{src,r,w,h}){
 const dc=await decorCanvas(p.decor.id,w,h,p.decor),dd=dc.getContext("2d").getImageData(0,0,w,h),bg=schoolDecorAdjust(dd,decorAdj(p.decor,w,h));
 const mask=await maskFor(p,src.width,src.height,r,w,h);
 if(mask)return schoolComposite(im,bg,schoolFeather(mask,w,h,2),{light:(p.decor.light||0)/100});
 // Sans détourage : cadre décoratif. La photo entière est conservée, réduite uniformément (proportions intactes).
 const c=canvas(w,h),x=c.getContext("2d");x.putImageData(new ImageData(bg.data,w,h),0,0);
 const k=.84,pw=w*k,ph=h*k,px=(w-pw)/2,py=(h-ph)/2,b=Math.max(2,w*.012);
 x.fillStyle="#fff";x.shadowColor="rgba(0,0,0,.35)";x.shadowBlur=w*.02;x.fillRect(px-b,py-b,pw+2*b,ph+2*b);x.shadowBlur=0;
 const t=canvas(im.width,im.height);t.getContext("2d").putImageData(new ImageData(im.data,im.width,im.height),0,0);x.drawImage(t,px,py,pw,ph);
 const o=x.getImageData(0,0,w,h);return {width:w,height:h,data:o.data};
}

// ---------- Import ----------
async function importFiles(files,kind,{sd=false,preset=null,quiet=false,activity=""}={}){
 let n=0,raw=0,skipped=0;const errors=[];const st=$("scStatus");
 for(const f of files){
  const isCr2=/\.cr2$/i.test(f.name);if(!isCr2&&!/^image\//.test(f.type)){skipped++;continue}
  try{
   const id="ph"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);let blob=f,meta=null,orient=1;
   const head=new Uint8Array(await f.slice(0,Math.min(f.size,isCr2?f.size:262144)).arrayBuffer());
   if(isCr2){const pv=mediaCr2Preview(head);blob=new File([pv.jpeg],f.name.replace(/\.cr2$/i,"")+"_apercu.jpg",{type:"image/jpeg"});meta={date:pv.date,model:pv.model};orient=pv.orientation;raw++}
   else meta=mediaExif(head);
   const rec={blob,name:f.name,type:blob.type,size:f.size,added:new Date().toISOString()};if(isCr2)rec.raw=f;
   await put("originals",id,rec);
   const rot={3:180,6:90,8:270}[isCr2?orient:1]||0;
   P.photos.push({id,name:f.name.slice(0,80),kind,settings:preset?{...preset}:{...(P.tab==="neige"?SNOW_PRESET:{})},snowLevel:P.tab==="neige"?100:undefined,crop:{ratio:"orig",zoom:1,cx:.5,cy:.5},rot,decor:null,label:"",day:mediaDayKey(meta?.date,f.lastModified),taken:meta?.date||null,camera:meta?.model||"",activity,raw:isCr2||undefined,sd:sd||undefined});P.current=id;n++;
   if(st&&files.length>3&&n%5===0)st.textContent="Import "+n+"/"+files.length+"…";
  }catch(e){errors.push(f.name+" : "+e.message)}
 }
 save();refresh();
 const msg=n?n+" photo(s) importée(s)"+(raw?" dont "+raw+" RAW CR2 (aperçu JPEG pleine définition intégré ; le CR2 d’origine est conservé)":"")+". Les originaux sont conservés tels quels"+(sd?" ; la carte SD n’est pas modifiée":"")+".":"Aucune image reconnue.";
 if(!quiet)say(msg+(errors.length?" "+errors.length+" fichier(s) illisible(s).":""));if(errors.length&&st)st.textContent="Illisibles : "+errors.slice(0,3).join(" · ");
 return {n,raw,errors,skipped};
}

// ---------- Historique (annuler / rétablir) ----------
function snapshot(p){return JSON.stringify({settings:p.settings,crop:p.crop,rot:p.rot,decor:p.decor,snowLevel:p.snowLevel})}
// Préréglage neige mis à l'échelle (0 à 150 %).
function snowSettings(level){const k=level/100,o={};for(const [key,v] of Object.entries(SNOW_PRESET))o[key]=typeof v==="number"?(key==="sharpen"||key==="denoise"?Math.round(v*Math.min(1,k)):Math.round(v*k*100)/100):(k>0?v:false);return o}
function pushHistory(p){const h=history.get(p.id)||[];const s=snapshot(p);if(h[h.length-1]!==s){h.push(s);if(h.length>60)h.shift()}history.set(p.id,h);redo.set(p.id,[])}
function restoreSnap(p,s){Object.assign(p,JSON.parse(s));save();refreshControls();draw()}
function undo(){const p=cur();if(!p)return;const h=history.get(p.id)||[];if(!h.length)return say("Rien à annuler.");(redo.get(p.id)||redo.set(p.id,[]).get(p.id)).push(snapshot(p));restoreSnap(p,h.pop())}
function redoIt(){const p=cur();if(!p)return;const r=redo.get(p.id)||[];if(!r.length)return say("Rien à rétablir.");(history.get(p.id)||history.set(p.id,[]).get(p.id)).push(snapshot(p));restoreSnap(p,r.pop())}

// ---------- Interface ----------
const SLIDERS=[["exposure","Exposition",-2,2,.05,"EV"],["temperature","Balance des blancs (température)",-100,100,1,""],["tint","Teinte (vert ↔ magenta)",-100,100,1,""],["contrast","Contraste",-50,50,1,""],["shadows","Ombres débouchées",0,100,1,""],["highlights","Hautes lumières récupérées",0,100,1,""],["saturation","Saturation",-50,50,1,""],["denoise","Réduction du bruit",0,3,1,""],["sharpen","Netteté",0,3,1,""]];
function build(){
 const root=$("schoolRoot");if(!root)return;root.replaceChildren();
 const meta=el("div",{class:"card school-meta"},
  el("div",{class:"school-meta-grid"},...[["school","École"],["classe","Classe"],["year","Année scolaire"],["place","Lieu"]].map(([k,l])=>el("label",{},l,el("input",{id:"sc_"+k,maxlength:"60",value:P.meta[k]||"",oninput:e=>{P.meta[k]=e.target.value;save()}})))),
  el("div",{class:"actions"},el("button",{class:"primary",type:"button",id:"scImport",onclick:()=>$("scFile").click()},"Importer des photos"),el("input",{id:"scFile",type:"file",accept:"image/*,.cr2,.CR2",multiple:true,hidden:true,onchange:e=>{const f=[...e.target.files];e.target.value="";importFiles(f,P.tab==="classe"?"classe":"portrait")}}),
   el("button",{class:"secondary",type:"button",id:"scSdImport",title:"Choisis le dossier DCIM de la carte SD : toutes les photos JPEG et CR2 sont importées (copies), la carte n’est jamais modifiée.",onclick:()=>$("scSdFile").click()},"Importer une carte SD (dossier)"),el("input",{id:"scSdFile",type:"file",webkitdirectory:true,multiple:true,hidden:true,onchange:e=>{const f=[...e.target.files].filter(x=>/\.(jpe?g|png|cr2)$/i.test(x.name));e.target.value="";importFiles(f,P.tab==="classe"?"classe":"portrait",{sd:true})}}),
   el("button",{class:"secondary",type:"button",id:"scBackup",onclick:backupProject},"Sauvegarder le projet (clé USB / disque)"),el("button",{class:"secondary",type:"button",id:"scRestoreBtn",onclick:()=>$("scRestoreFile").click()},"Restaurer une sauvegarde"),el("input",{id:"scRestoreFile",type:"file",accept:".zip,application/zip",hidden:true,onchange:e=>{const f=e.target.files[0];e.target.value="";if(f)restoreProject(f)}}),
   el("button",{class:"secondary",type:"button",id:"scErase",onclick:eraseProject},"Effacer les données du projet")),
  el("p",{class:"small muted"},"🔒 Traitement local · aucun envoi · aucune reconnaissance faciale · originaux conservés, seules des copies sont exportées. Les retouches sont globales : visages, âge, origine et morphologie ne sont jamais modifiés."));
 const tabs=el("div",{class:"school-tabs",role:"tablist"},...TABS.map(([k,l])=>el("button",{type:"button",role:"tab","data-stab":k,onclick:()=>{P.tab=k;save();refresh()}},l)));
 const layout=el("div",{class:"school-layout"},
  el("div",{class:"card school-strip"},el("h3",{},"Photos du projet"),el("div",{id:"scThumbs",class:"school-thumbs"})),
  el("div",{class:"card school-stage"},el("div",{class:"school-viewbar"},el("div",{class:"toggle"},el("button",{type:"button",id:"scBefore",onclick:()=>{view="before";draw()}},"Avant"),el("button",{type:"button",id:"scSplit",onclick:()=>{view="split";draw()}},"Avant | Après"),el("button",{type:"button",id:"scAfter",onclick:()=>{view="after";draw()}},"Après")),
    el("input",{type:"range",id:"scSplitPos",min:"5",max:"95",value:String(split),"aria-label":"Position de la comparaison",oninput:e=>{split=+e.target.value;if(view==="split")paint()}})),
   el("div",{class:"school-canvas-wrap",id:"scWrap"},el("canvas",{id:"scCanvas"}),el("p",{id:"scEmpty",class:"empty-photo"},"Importe une ou plusieurs photos pour commencer.")),
   el("p",{id:"scStatus",class:"small muted","aria-live":"polite"})),
  el("div",{class:"card school-panel",id:"scPanel"}));
 root.append(meta,tabs,layout);
 bindMaskPainting();
}
function refresh(){
 for(const b of document.querySelectorAll("[data-stab]")){const on=b.dataset.stab===P.tab;b.classList.toggle("selected",on);b.setAttribute("aria-selected",String(on))}
 renderThumbs();renderPanel();draw();
}
async function renderThumbs(){
 const box=$("scThumbs");if(!box)return;box.replaceChildren();
 for(const p of visiblePhotos()){const b=el("button",{type:"button",class:"school-thumb"+(p.qc?.flagSharp||p.qc?.dup?" flagged":"")+(p.id===P.current?" selected":""),title:p.name,onclick:async()=>{if(maskMode)await toggleMask(cur());P.current=p.id;save();refresh()}},el("img",{alt:p.name}),el("span",{},(p.kind==="classe"?"👥 ":"👤 ")+p.name));box.append(b);
  original(p).then(bmp=>{const c=canvas(120,120*bmp.height/bmp.width);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);b.querySelector("img").src=c.toDataURL("image/jpeg",.7)}).catch(()=>{b.classList.add("missing")})}
 if(!P.photos.length)box.append(el("p",{class:"small muted"},"Aucune photo."));
}
function slider(p,[key,label,min,max,step,unit]){
 const v=(p?.settings?.[key])??0;
 const o=el("output",{},String(v));
 return el("label",{class:"control"},el("span",{class:"range-label"},label,o),el("input",{type:"range",min,max,step,value:String(v),"data-sc":key,disabled:!p,
  onpointerdown:()=>p&&pushHistory(p),onkeydown:()=>p&&pushHistory(p),
  oninput:e=>{p.settings={...p.settings,[key]:+e.target.value};o.textContent=e.target.value+(unit?" "+unit:"");save();schedule()}}));
}
function renderPanel(){
 const box=$("scPanel");if(!box)return;box.replaceChildren();const p=cur();
 const tab=P.tab;
 if(tab==="portrait"||tab==="classe"||tab==="neige"){
  box.append(el("h3",{},tab==="classe"?"Photo de classe":tab==="neige"?"Classe de neige":"Portrait individuel"));
  if(tab==="classe")box.append(el("p",{class:"notice"},"Photo de groupe : aucun recadrage (aucun élève coupé), aucun élève ajouté ni retiré. Les retouches sont globales et identiques pour tous."));
  if(tab==="neige")box.append(el("p",{class:"notice"},"Neige : hautes lumières récupérées pour garder la texture de la neige, visages débouchés à contre-jour, dominante bleue neutralisée."),el("button",{type:"button",class:"secondary",disabled:!p,id:"scSnowPreset",onclick:()=>{pushHistory(p);p.snowLevel=p.snowLevel??100;p.settings=snowSettings(p.snowLevel);save();renderPanel();draw()}},"❄ Appliquer le préréglage neige"),
   el("label",{class:"control"},el("span",{class:"range-label"},"Intensité de la correction neige",el("output",{id:"scSnowOut"},(p?.snowLevel??100)+" %")),el("input",{type:"range",id:"scSnowLevel",min:"0",max:"150",step:"5",value:String(p?.snowLevel??100),disabled:!p,onpointerdown:()=>p&&pushHistory(p),oninput:e=>{p.snowLevel=+e.target.value;p.settings=snowSettings(p.snowLevel);$("scSnowOut").textContent=p.snowLevel+" %";save();schedule()},onchange:()=>renderPanel()})));
  if(p){box.append(el("label",{},"Type de photo",el("select",{id:"scKind",onchange:e=>{pushHistory(p);p.kind=e.target.value;save();refresh()}},...Object.entries(KIND_LABEL).map(([k,l])=>el("option",{value:k,selected:p.kind===k},l)))))}
  if(p&&p.kind!=="classe"){
   const c=p.crop||{};box.append(el("div",{class:"group-title"},"RECADRAGE"),
    el("label",{},"Format",el("select",{id:"scRatio",onchange:e=>{pushHistory(p);p.crop={...c,ratio:e.target.value};save();renderPanel();draw()}},...[["orig","Original"],["4:5","4:5 portrait"],["3:4","3:4"],["2:3","2:3 (10×15)"],["5:7","5:7 (13×18)"],["1:1","Carré"],["3:2","3:2 paysage"]].map(([v,l])=>el("option",{value:v,selected:(c.ratio||"orig")===v},l)))),
    ...(c.ratio&&c.ratio!=="orig"?[["zoom","Zoom",1,3,.01],["cx","Position horizontale",0,1,.01],["cy","Position verticale",0,1,.01]].map(([k,l,a,b,s])=>el("label",{class:"control"},l,el("input",{type:"range",min:a,max:b,step:s,value:String(c[k]??(k==="zoom"?1:.5)),onpointerdown:()=>pushHistory(p),oninput:e=>{p.crop={...p.crop,[k]:+e.target.value};save();schedule()}}))):[]));
  }
  if(p)box.append(el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",onclick:()=>{pushHistory(p);p.rot=((p.rot||0)+270)%360;save();draw()}},"↺ 90°"),el("button",{type:"button",class:"secondary",onclick:()=>{pushHistory(p);p.rot=((p.rot||0)+90)%360;save();draw()}},"↻ 90°")));
  box.append(el("div",{class:"group-title"},"RETOUCHES CLASSIQUES (LOCALES)"),...SLIDERS.map(s=>slider(p,s)),
   el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",disabled:!p,id:"scAutoWB",onclick:async()=>{pushHistory(p);const {canvas:c}=await render({...p,settings:{},decor:null},600);const wb=schoolAutoWhite(c.getContext("2d").getImageData(0,0,c.width,c.height));p.settings={...p.settings,...wb};save();renderPanel();draw()}},"Balance auto"),
    el("button",{type:"button",class:"secondary",disabled:!p,id:"scUndo",onclick:undo},"Annuler"),el("button",{type:"button",class:"secondary",disabled:!p,onclick:redoIt},"Rétablir"),
    el("button",{type:"button",class:"secondary",disabled:!p,id:"scResetPhoto",onclick:()=>{pushHistory(p);p.settings={};p.crop={ratio:"orig",zoom:1,cx:.5,cy:.5};p.rot=0;save();renderPanel();draw()}},"↺ Réinitialiser cette photo")),
   el("div",{class:"group-title"},"EXPORT (COPIE)"),
   el("div",{class:"actions"},el("button",{type:"button",class:"primary",disabled:!p,id:"scExportJpg",onclick:()=>exportOne(p,"jpg")},"Exporter JPG"),el("button",{type:"button",class:"secondary",disabled:!p,id:"scExportPng",onclick:()=>exportOne(p,"png")},"Exporter PNG")),
   el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",disabled:!p||!window.oriaFx,id:"scToFx",onclick:async()=>{const {canvas:c}=await render(p,0);window.oriaFx.load(c,{name:p.name,from:"Photo scolaire"});go("effets")}},"Ouvrir une copie dans Météo & Filtres")),
   el("details",{class:"school-ai"},el("summary",{},"IA locale facultative"),el("p",{class:"small muted"},"Pour une photo abîmée uniquement. L’IA peut modifier des détails du visage : pour les photos scolaires réelles, les retouches classiques ci-dessus sont recommandées. Utilise tes workflows ComfyUI locaux existants (page Restaurer)."),
    el("button",{type:"button",class:"secondary",disabled:!p||!window.oriaV2?.loadRestore,onclick:async()=>{const {canvas:c}=await render(p,0);c.toBlob(b=>{window.oriaV2.loadRestore(new File([b],"copie-scolaire.png",{type:"image/png"}));go("restore")},"image/png")}},"Envoyer une copie vers Restaurer")));
 }else if(tab==="serie"){
  box.append(el("h3",{},"Traitement en série"),el("p",{class:"small muted"},P.photos.length+" photo(s). Les réglages sont appliqués à des copies ; les originaux restent intacts."),
   el("label",{},"Photo de référence (couleurs et lumière à suivre)",el("select",{id:"scRef"},...P.photos.map(x=>el("option",{value:x.id,selected:x.id===P.current},x.name)))),
   el("label",{class:"control"},"Force de l’harmonisation",el("input",{type:"range",id:"scHarmStrength",min:"0",max:"100",value:"70"})),
   el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"scHarmonize",disabled:P.photos.length<2,onclick:harmonize},"Harmoniser les couleurs de la série"),
    el("button",{type:"button",class:"secondary",id:"scCopyAll",disabled:!p||P.photos.length<2,onclick:()=>{for(const x of P.photos)if(x!==p){pushHistory(x);x.settings={...p.settings,harmonize:x.settings?.harmonize||null}}save();say("Réglages de « "+p.name+" » appliqués à toute la série.");draw()}},"Copier les réglages de la photo affichée à toute la série"),
    el("button",{type:"button",class:"secondary",id:"scUnharm",onclick:()=>{for(const x of P.photos){pushHistory(x);if(x.settings)x.settings={...x.settings,harmonize:null}}save();draw().then(()=>{$("scStatus").textContent="Harmonisation retirée."})}},"Retirer l’harmonisation")),
   el("div",{class:"group-title"},"EXPORT DE LA SÉRIE"),
   el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"scExportZipJpg",disabled:!P.photos.length,onclick:()=>exportSeries("jpg")},"Tout exporter (ZIP JPG)"),el("button",{type:"button",class:"secondary",id:"scExportZipPng",disabled:!P.photos.length,onclick:()=>exportSeries("png")},"Tout exporter (ZIP PNG)")));
 }else if(tab==="tri"){renderTri(box,p);
 }else if(tab==="album"){renderAlbum(box,p);
 }else if(tab==="impression"){
  const S=P.sheet;
  box.append(el("h3",{},"Impression 300 dpi"),
   el("label",{},"Format",el("select",{id:"scFormat",onchange:e=>{S.format=e.target.value;save();renderPanel();drawSheet()}},...Object.entries(PRINT_FORMATS).map(([k,f])=>el("option",{value:k,selected:S.format===k},f.label)))),
   el("label",{},"Orientation",el("select",{id:"scOrient",onchange:e=>{S.landscape=e.target.value==="l";save();renderPanel();drawSheet()}},el("option",{value:"p",selected:!S.landscape},"Portrait"),el("option",{value:"l",selected:S.landscape},"Paysage"))),
   el("label",{},"Photos par planche",el("select",{id:"scPer",onchange:e=>{S.per=+e.target.value;save();renderPanel();drawSheet()}},...Object.keys(SHEET_LAYOUTS).map(n=>el("option",{value:n,selected:S.per===+n},n)))),
   el("label",{},"Contenu",el("select",{id:"scSel",onchange:e=>{S.selection=e.target.value;save();drawSheet()}},el("option",{value:"all",selected:S.selection==="all"},"Toutes les photos (une case chacune)"),el("option",{value:"current",selected:S.selection==="current"},"La photo affichée, répétée"))),
   el("label",{},"Remplissage des cases",el("select",{id:"scFit",onchange:e=>{S.fit=e.target.value;save();drawSheet()}},el("option",{value:"contain",selected:S.fit!=="cover"},"Photo entière (recommandé)"),el("option",{value:"cover",selected:S.fit==="cover"},"Remplir la case (portraits seulement)"))),
   el("label",{class:"check"},el("input",{type:"checkbox",id:"scBand",checked:S.band!==false,onchange:e=>{S.band=e.target.checked;save();drawSheet()}}),"Bandeau école · classe · année · lieu"),
   el("p",{class:"small muted",id:"scSheetInfo"}),
   el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"scSheetJpg",onclick:()=>exportSheet("jpg")},"Exporter la planche JPG"),el("button",{type:"button",class:"secondary",id:"scSheetPng",onclick:()=>exportSheet("png")},"PNG"),el("button",{type:"button",class:"secondary",id:"scPrint",onclick:printSheet},"Imprimer…")),
   el("p",{class:"small muted"},"Les photos de classe sont toujours placées entières, sans déformation. Planche générée à 300 dpi (densité inscrite dans le fichier)."));
  const sz=schoolPrintSize(S.format,S.landscape);$("scSheetInfo")||0;box.querySelector("#scSheetInfo").textContent=sz.w+" × "+sz.h+" px à 300 dpi.";
 }else if(tab==="decors"){
  renderDecorPanel(box,p);
 }
}
function refreshControls(){renderPanel()}
let timer=null;function schedule(){clearTimeout(timer);timer=setTimeout(draw,120)}
// ---------- Dessin de l'aperçu ----------
let lastAfter=null,lastBefore=null;
async function draw(){
 const p=cur(),cv=$("scCanvas");if(!cv)return;if(maskMode&&P.tab!=="decors"){await saveMask();maskMode=false;maskOverlay=null;maskEdit=null}$("scEmpty").hidden=!!p&&P.tab!=="impression"||P.tab==="impression"&&P.photos.length>0;
 for(const [id,v] of [["scBefore","before"],["scSplit","split"],["scAfter","after"]])$(id)?.classList.toggle("selected",view===v);
 if(P.tab==="impression")return drawSheet();
 if(P.tab==="decors"&&P.compose)return drawComposition();
 if(!p){cv.width=cv.height=1;return}
 try{const t=performance.now();const {canvas:a,before}=await render(p,$("scWrap")?.classList.contains("zoom100")?0:1100,{withBefore:true});lastAfter=a;lastBefore=before;paint();$("scStatus").textContent=p.name+" · "+a.width+" × "+a.height+" (aperçu) · "+Math.round(performance.now()-t)+" ms"+(p.decor?" · décor : "+decorName(p.decor.id)+(p.decor.masked?"":" (cadre, sans détourage)"):"")}catch(e){$("scStatus").textContent="Erreur : "+e.message}
}
function paint(){
 const cv=$("scCanvas");if(!lastAfter)return;cv.width=lastAfter.width;cv.height=lastAfter.height;const x=cv.getContext("2d");
 if(view==="before")x.drawImage(lastBefore,0,0);else x.drawImage(lastAfter,0,0);
 if(view==="split"){const sx=Math.round(cv.width*split/100);x.drawImage(lastBefore,0,0,sx,cv.height,0,0,sx,cv.height);x.fillStyle="#ff3cac";x.fillRect(sx-1,0,3,cv.height);x.font="bold "+Math.max(12,cv.width/40)+"px sans-serif";x.fillStyle="#fff";x.fillText("AVANT",10,cv.height-12);x.fillText("APRÈS",cv.width-80,cv.height-12)}
 if(P.tab==="decors"&&maskMode&&maskOverlay)x.drawImage(maskOverlay,0,0,cv.width,cv.height);
}
// ---------- Export ----------
async function blobOf(c,ext){const q=ext==="png"?"image/png":"image/jpeg";const b=await new Promise(r=>c.toBlob(r,q,.95));const bytes=new Uint8Array(await b.arrayBuffer());return ext==="png"?pngWithDpi(bytes,300):jpegWithDpi(bytes,300)}
function download(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type}));const a=el("a",{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
async function exportOne(p,ext){if(busy)return;busy=true;try{$("scStatus").textContent="Export en pleine définition…";const {canvas:c}=await render(p,0);const bytes=await blobOf(c,ext);const name=schoolExportName(P.meta,P.photos.indexOf(p)+1,ext);download(bytes,name,ext==="png"?"image/png":"image/jpeg");window.oriaSchoolLastExport={name,bytes:bytes.length,w:c.width,h:c.height};$("scStatus").textContent="Copie exportée : "+name+" ("+c.width+" × "+c.height+"). L’original n’est pas modifié."}catch(e){say("Export impossible : "+e.message)}finally{busy=false}}
async function exportSeries(ext){if(busy)return;busy=true;try{const files=[];let i=0;for(const p of P.photos){i++;$("scStatus").textContent="Export "+i+"/"+P.photos.length+"…";const {canvas:c}=await render(p,0);files.push({name:schoolExportName(P.meta,i,ext),data:await blobOf(c,ext)})}
 const zip=window.oriaV2?.makeZip?window.oriaV2.makeZip(files):null;if(!zip)throw Error("Compression indisponible.");const name=schoolExportName(P.meta,0,"zip").replace("_000_","_serie_");download(new Uint8Array(await zip.arrayBuffer()),name,"application/zip");window.oriaSchoolLastExport={name,count:files.length};$("scStatus").textContent=files.length+" copie(s) exportée(s) dans "+name+"."}catch(e){say("Export impossible : "+e.message)}finally{busy=false}}
async function harmonize(){try{await harmonizeRun()}catch(e){$("scStatus").textContent="Erreur d’harmonisation : "+e.message}}
async function harmonizeRun(){
 const ref=P.photos.find(x=>x.id===$("scRef").value);if(!ref)return;const strength=+$("scHarmStrength").value/100;
 $("scStatus").textContent="Harmonisation…";const rc=(await render({...ref,decor:null,settings:{...ref.settings,harmonize:null}},500)).canvas;const rs=schoolStats(rc.getContext("2d").getImageData(0,0,rc.width,rc.height));
 let n=0;for(const x of P.photos){if(x===ref)continue;pushHistory(x);const c=(await render({...x,decor:null,settings:{...x.settings,harmonize:null}},500)).canvas;const st=schoolStats(c.getContext("2d").getImageData(0,0,c.width,c.height));x.settings={...x.settings,harmonize:schoolHarmonizeParams(st,rs,strength)};n++}
 save();await draw();$("scStatus").textContent=n+" photo(s) harmonisée(s) sur « "+ref.name+" ». Les visages et les formes ne sont pas modifiés (gains de couleur globaux).";
}
// ---------- Planches ----------
async function buildSheet(scale=1){
 const S=P.sheet,sz=schoolPrintSize(S.format,S.landscape),w=Math.round(sz.w*scale),h=Math.round(sz.h*scale);
 const L=schoolSheetLayout(S.per,w,h,{dpi:300*scale,band:S.band!==false&&!!schoolCaption(P.meta)});
 const c=canvas(w,h),x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);
 const list=S.selection==="current"&&cur()?Array(S.per).fill(cur()):P.photos.slice(0,S.per);
 for(let i=0;i<L.cells.length&&i<list.length;i++){const cell=L.cells[i],p=list[i];const {canvas:img}=await render(p,Math.max(cell.w,cell.h)*1.05);const mode=p.kind==="classe"?"contain":S.fit;const f=schoolFit(img.width,img.height,cell.w,cell.h,mode);x.save();x.beginPath();x.rect(cell.x,cell.y,cell.w,cell.h);x.clip();x.drawImage(img,cell.x+f.x,cell.y+f.y,f.w,f.h);x.restore();if(p.label){x.fillStyle="#222";x.font=Math.round(cell.h*.045)+"px sans-serif";x.textAlign="center";x.fillText(p.label,cell.x+cell.w/2,cell.y+cell.h-cell.h*.02)}}
 if(L.band){x.fillStyle="#1d2340";x.fillRect(L.band.x,L.band.y,L.band.w,L.band.h*.8);x.fillStyle="#fff";x.font="bold "+Math.round(L.band.h*.42)+"px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(schoolCaption(P.meta),w/2,L.band.y+L.band.h*.4)}
 return c;
}
async function drawSheet(){const cv=$("scCanvas");if(!cv)return;if(!P.photos.length){cv.width=cv.height=1;return}try{const c=await buildSheet(.25);cv.width=c.width;cv.height=c.height;cv.getContext("2d").drawImage(c,0,0);$("scStatus").textContent="Aperçu de la planche (réduit). L’export est en pleine définition 300 dpi."}catch(e){$("scStatus").textContent="Erreur : "+e.message}}
async function exportSheet(ext){if(busy||!P.photos.length)return;busy=true;try{$("scStatus").textContent="Création de la planche 300 dpi…";const c=await buildSheet(1);const bytes=await blobOf(c,ext);const name=schoolExportName(P.meta,0,ext).replace("_000_","_planche-"+P.sheet.format+"_");download(bytes,name,ext==="png"?"image/png":"image/jpeg");window.oriaSchoolLastExport={name,w:c.width,h:c.height,bytes:bytes.length};$("scStatus").textContent="Planche exportée : "+name+" ("+c.width+" × "+c.height+" px, 300 dpi)."}catch(e){say("Planche impossible : "+e.message)}finally{busy=false}}
async function printSheet(){if(!P.photos.length)return;const c=await buildSheet(1),f=PRINT_FORMATS[P.sheet.format],mm=P.sheet.landscape?[f.mm[1],f.mm[0]]:f.mm;const url=c.toDataURL("image/jpeg",.95);const fr=el("iframe",{style:"position:fixed;width:0;height:0;border:0;right:0;bottom:0"});document.body.append(fr);const d=fr.contentDocument;d.open();d.write('<!doctype html><title>Impression</title><style>@page{size:'+mm[0]+'mm '+mm[1]+'mm;margin:0}html,body{margin:0}img{width:'+mm[0]+'mm;height:'+mm[1]+'mm;display:block}</style><img src="'+url+'">');d.close();setTimeout(()=>{fr.contentWindow.focus();fr.contentWindow.print();setTimeout(()=>fr.remove(),60000)},400)}

// ---------- Effacement du projet ----------
async function eraseProject(){
 if(!confirm("Effacer toutes les données de ce projet Photo scolaire (copies des originaux importées dans l’application, réglages, masques, décors importés) ?\n\nTes fichiers d’origine sur ton disque ne sont pas touchés. Les autres modules (Studio, Mes portraits, favoris) ne sont pas touchés."))return;
 for(const s of ["originals","masks","decors"])await clear(s);bitmaps.clear();history.clear();redo.clear();
 P={meta:{school:"",classe:"",year:"",place:""},photos:[],current:null,tab:P.tab,customDecors:[],sheet:P.sheet};save();build();refresh();say("Données du projet effacées.");
}

// ======================= ORIA Décors Créatifs =======================
let decorFilter="Toutes",maskMode=false,maskOverlay=null,brush={size:40,keep:true};
const decorName=id=>isPhotoDecor(id)?ORIA_PHOTO_DECORS.find(d=>d.id===id).name:id.startsWith("c")?(P.customDecors.find(d=>d.id===id)?.name||"décor importé"):(ORIA_DECORS.find(d=>d.id===id)?.name||id);
const thumbCache=new Map();
function decorThumb(id){if(isPhotoDecor(id))return "decors/vignettes/"+id+".jpg";if(thumbCache.has(id))return thumbCache.get(id);const c=oriaDrawDecor(id,canvas(1,1),96,120);const u=c.toDataURL("image/jpeg",.8);thumbCache.set(id,u);return u}
function renderDecorPanel(box,p){
 const hasPhoto=typeof ORIA_PHOTO_DECORS!=="undefined";
 const photoCols=hasPhoto?ORIA_PHOTO_DECOR_COLLECTIONS:[],ILLU="Illustrations 2.2";
 const cols=["Toutes",...photoCols,ILLU,"Mes décors"];
 const grid=el("div",{class:"decor-grid",id:"scDecorGrid"});
 const item=(d,thumb,title)=>el("button",{type:"button",class:"decor-item"+(p?.decor?.id===d.id?" selected":""),"data-decor":d.id,title,onclick:()=>chooseDecor(d.id)},el("img",{src:thumb,alt:"",loading:"lazy"}),el("span",{},d.name));
 if(hasPhoto&&decorFilter!=="Mes décors"&&decorFilter!==ILLU)for(const d of ORIA_PHOTO_DECORS)if(decorFilter==="Toutes"||d.collection===decorFilter)grid.append(item(d,decorThumb(d.id),d.name+" · "+d.collection+(d.kind==="photo"?" · photo HD (CC0)":" · fond peint généré")));
 if(decorFilter==="Toutes"||decorFilter==="Mes décors")for(const d of P.customDecors)grid.append(item(d,d.thumb,d.name+" · importé"));
 if(decorFilter===ILLU)for(const d of ORIA_DECORS)grid.append(item(d,decorThumb(d.id),d.name+" · "+d.collection+" · illustration"));
 const D=p?.decor||{};const nPhoto=hasPhoto?ORIA_PHOTO_DECORS.filter(d=>d.kind==="photo").length:0,nStudio=hasPhoto?ORIA_PHOTO_DECORS.length-nPhoto:0;
 // Sections repliables : l'état ouvert / fermé choisi est mémorisé (il ne change pas quand le panneau se redessine).
 const fs=storage.get("schoolFold23",{})||{};
 const sec=(title,open,...kids)=>{const d=el("details",{class:"fold",open:(fs[title]??open)?true:null},el("summary",{},title),...kids);d.addEventListener("toggle",()=>{const v=storage.get("schoolFold23",{})||{};v[title]=d.open;storage.set("schoolFold23",v)});return d};
 const sl=([k,l,a,b,st,def])=>el("label",{class:"control"},el("span",{class:"range-label"},l,el("output",{},String(D[k]??def))),el("input",{type:"range",min:String(a),max:String(b),step:String(st),value:String(D[k]??def),disabled:!p?.decor,"data-dec":k,onpointerdown:()=>pushHistory(p),oninput:e=>{p.decor={...p.decor,[k]:+e.target.value};e.target.previousElementSibling.lastChild.textContent=e.target.value;save();schedule()}}));
 const cpu=window.oriaCutout,cpuOk=cpu&&cpu.supported();
 box.append(el("h3",{},"ORIA Décors Studio PRO"),
  el("p",{class:"small muted"},nPhoto+" décors photographiques HD (licence CC0, usage professionnel) · "+nStudio+" fonds de studio peints · "+ORIA_DECORS.length+" illustrations 2.2"+(P.customDecors.length?" · "+P.customDecors.length+" importé(s)":"")+". Tout est stocké sur l’ordinateur."),
  el("div",{class:"chips"},...cols.map(c=>el("button",{type:"button",class:c===decorFilter?"selected":"",onclick:()=>{decorFilter=c;renderPanel()}},c))),grid,
  el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",id:"scDecorImport",onclick:()=>$("scDecorFile").click()},"Importer un décor"),el("input",{type:"file",id:"scDecorFile",accept:"image/*",hidden:true,onchange:e=>{const f=e.target.files[0];e.target.value="";if(f)importDecor(f)}}),
   el("button",{type:"button",class:"secondary",disabled:!p?.decor,id:"scDecorRemove",onclick:()=>{pushHistory(p);p.decor=null;save();renderPanel();draw()}},"Retirer le décor")),
  sec("DÉTOURAGE",true,
   el("p",{class:"small",id:"scMaskState"},p?(D.masked?"✅ Détourage enregistré pour cette photo (modifiable au pinceau).":"Pas de détourage : le décor sert de cadre autour de la photo entière (ce n’est pas un détourage)."):"Choisis une photo."),
   el("div",{class:"engine-box"},el("strong",{},"Moteur ORIA CPU (sans ComfyUI, sans carte graphique)"),
    el("p",{class:"small muted",id:"scCpuInfo"},cpuOk?"MODNet · ONNX Runtime · 100 % local. Rapide ≈ 3 s, Précis ≈ 6 à 10 s selon l’ordinateur.":"Indisponible : "+(cpu?cpu.why():"module absent")),
    el("div",{class:"actions compact"},el("button",{type:"button",class:"primary",disabled:!p||!cpuOk,id:"scCpuFast",onclick:()=>autoCutCpu(p,"rapide")},"Détourage auto — Rapide"),el("button",{type:"button",class:"secondary",disabled:!p||!cpuOk,id:"scCpuPrecise",onclick:()=>autoCutCpu(p,"precis")},"Détourage auto — Précis")),
    el("div",{class:"progress",hidden:true,id:"scCutProgress"},el("div",{class:"bar",id:"scCutBar"}),el("span",{id:"scCutText"})),
    p&&p.kind==="classe"?el("p",{class:"small notice"},"Photo de groupe : le moteur peut oublier un élève ou une partie d’élève. Vérifie chacun et corrige au pinceau ; aucun élève n’est ajouté ni retiré."):null),
   renderComfyEngine(p),
   el("div",{class:"actions compact"},el("button",{type:"button",class:maskMode?"primary":"secondary",disabled:!p,id:"scMaskMode",onclick:()=>toggleMask(p)},maskMode?"Terminer le détourage":"Détourage manuel (pinceau)"),
    el("button",{type:"button",class:"secondary",disabled:!p,id:"scEdgeSelect",title:"Aide : suppose un fond assez uni ; à vérifier et corriger au pinceau",onclick:()=>edgeSelect(p)},"Pré-sélection fond uni"),
    el("button",{type:"button",class:"secondary",disabled:!p||!D.masked,id:"scMaskClear",onclick:()=>clearMask(p)},"Effacer le masque")),
   maskMode?el("div",{class:"mask-tools"},el("div",{class:"toggle"},el("button",{type:"button",class:brush.keep?"selected":"",onclick:()=>{brush.keep=true;renderPanel()}},"Garder (élève)"),el("button",{type:"button",class:brush.keep?"":"selected",onclick:()=>{brush.keep=false;renderPanel()}},"Retirer (fond)")),el("label",{class:"control"},"Taille du pinceau",el("input",{type:"range",min:"4",max:"160",value:String(brush.size),oninput:e=>brush.size=+e.target.value})),el("p",{class:"small muted"},"Peins sur l’aperçu. Rouge = fond remplacé. Le masque n’altère jamais la photo : il indique seulement où montrer le décor.")):null),
  sec("RÉGLAGES DU DÉCOR",!!p?.decor,
   ...[["blur","Flou de l’arrière-plan",0,30,1,0],["dof","Profondeur de champ (flou progressif)",0,30,1,0],["zoom","Perspective : rapprocher le décor",1,2,.05,1],["shiftY","Hauteur d’horizon",-1,1,.05,0],["shiftX","Cadrage horizontal",-1,1,.05,0],["temperature","Température du décor",-50,50,1,0],["brightness","Luminosité du décor",-50,50,1,0],["light","Harmonisation sujet / fond",0,100,1,30]].map(sl),
   el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",disabled:!p?.decor,id:"scDecorReset",onclick:()=>{pushHistory(p);p.decor={...p.decor,blur:0,dof:0,zoom:1,shiftX:0,shiftY:0,temperature:0,brightness:0,light:30};save();renderPanel();draw()}},"↺ Réglages du décor"),
    el("button",{type:"button",class:"secondary",disabled:!p?.decor||P.photos.length<2,id:"scDecorAll",onclick:()=>{for(const x of P.photos){if(x===p)continue;pushHistory(x);x.decor={...p.decor,masked:!!x.decor?.masked}}save();say("Décor « "+decorName(p.decor.id)+" » appliqué à toute la série. Les photos sans détourage reçoivent un cadre (photo entière).")}},"Appliquer ce décor à toute la série"))),
  sec("COMPOSITIONS DE CLASSE",false,
   el("p",{class:"small muted"},"Les photos sont placées entières, à proportions identiques. Aucun élève n’est ajouté, retiré ou modifié."),
   el("label",{},"Composition",el("select",{id:"scCompose",onchange:e=>{P.compose=e.target.value||null;save();draw()}},el("option",{value:""},"— Aperçu de la photo —"),el("option",{value:"classe",selected:P.compose==="classe"},"Photo de classe encadrée sur le décor"),el("option",{value:"mosaique",selected:P.compose==="mosaique"},"Mosaïque des portraits individuels"))),
   el("label",{},"Format d’export",el("select",{id:"scComposeFormat"},...Object.entries(PRINT_FORMATS).map(([k,f])=>el("option",{value:k,selected:k==="A4"},f.label)))),
   el("label",{class:"check"},el("input",{type:"checkbox",id:"scComposeLandscape",checked:true}),"Paysage"),
   p?el("label",{},"Prénom sous le portrait (facultatif)",el("input",{id:"scLabel",maxlength:"40",value:p.label||"",oninput:e=>{p.label=e.target.value;save();if(P.compose)schedule()}})):null,
   el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"scComposeExport",disabled:!P.photos.length,onclick:()=>exportComposition("jpg")},"Exporter en HD (300 dpi)"),el("button",{type:"button",class:"secondary",onclick:()=>exportComposition("png")},"PNG"))),
  el("div",{class:"actions"},el("button",{type:"button",class:"primary",disabled:!p,id:"scDecorExport",onclick:()=>exportOne(p,"jpg")},"Exporter la photo avec décor (JPG)"),el("button",{type:"button",class:"secondary",disabled:!p||!window.oriaFx,onclick:async()=>{const {canvas:c}=await render(p,0);window.oriaFx.load(c,{name:p.name,from:"Décors Studio PRO"});go("effets")}},"Ajouter météo / filtres")),
  el("p",{class:"small muted"},"Une photo avec décor est une composition créative : ne la présente pas comme une photo documentaire."));
}
async function chooseDecor(id){const p=cur();if(!p)return say("Choisis d’abord une photo.");pushHistory(p);const masked=!!(await get("masks",p.id));p.decor={blur:0,brightness:0,light:30,dof:0,zoom:1,shiftX:0,shiftY:0,temperature:0,...(p.decor||{}),id,masked};save();renderPanel();draw()}
async function importDecor(f){const id="c"+Date.now().toString(36);await put("decors",id,{blob:f,name:f.name});const bmp=await createImageBitmap(f),c=canvas(96,120),fit=schoolFit(bmp.width,bmp.height,96,120,"cover");c.getContext("2d").drawImage(bmp,fit.x,fit.y,fit.w,fit.h);P.customDecors.push({id,name:f.name.slice(0,40),thumb:c.toDataURL("image/jpeg",.8)});save();decorFilter="Mes décors";renderPanel();say("Décor importé (stocké localement).")}
// --- Masque manuel : édité sur l'original tourné, à 1000 px max.
let maskEdit=null;// {p,w,h,data:Uint8ClampedArray,W,H,r}
async function loadMaskEdit(p){const src=rotated(await original(p),p.rot||0),W=src.width,H=src.height,k=Math.min(1,1000/Math.max(W,H)),w=Math.round(W*k),h=Math.round(H*k);const rec=await get("masks",p.id);const data=rec&&rec.w===w&&rec.h===h?new Uint8ClampedArray(rec.data):new Uint8ClampedArray(w*h).fill(255);maskEdit={p,w,h,W,H,data,r:cropRect(p,W,H),img:src};return maskEdit}
function overlayFromMask(){const m=maskEdit;if(!m)return null;const full=canvas(m.w,m.h),x=full.getContext("2d"),id=x.createImageData(m.w,m.h);for(let i=0;i<m.data.length;i++){if(m.data[i]<128){id.data[i*4]=255;id.data[i*4+1]=40;id.data[i*4+2]=90;id.data[i*4+3]=120}}x.putImageData(id,0,0);const s=m.w/m.W,o=canvas(Math.round(m.r.w*s),Math.round(m.r.h*s));o.getContext("2d").drawImage(full,m.r.x*s,m.r.y*s,m.r.w*s,m.r.h*s,0,0,o.width,o.height);return o}
async function toggleMask(p){if(maskMode){await saveMask();maskMode=false;maskOverlay=null;maskEdit=null;renderPanel();draw();return}view="after";P.compose=null;maskMode=true;await loadMaskEdit(p);maskOverlay=overlayFromMask();renderPanel();paint()}
async function saveMask(){const m=maskEdit;if(!m)return;const any=m.data.some(v=>v<128);if(any){await put("masks",m.p.id,{w:m.w,h:m.h,data:m.data});if(m.p.decor)m.p.decor={...m.p.decor,masked:true}}else{await del("masks",m.p.id);if(m.p.decor)m.p.decor={...m.p.decor,masked:false}}save();say(any?"Détourage manuel enregistré.":"Masque vide : aucun détourage.")}
async function clearMask(p){if(!confirm("Effacer le masque de détourage de cette photo ?"))return;await del("masks",p.id);if(p.decor)p.decor={...p.decor,masked:false};maskEdit=null;if(maskMode){await loadMaskEdit(p);maskOverlay=overlayFromMask()}save();renderPanel();draw()}
async function edgeSelect(p){const m=maskEdit&&maskEdit.p===p?maskEdit:await loadMaskEdit(p);const c=canvas(m.w,m.h);c.getContext("2d").drawImage(m.img,0,0,m.w,m.h);const mask=schoolEdgeSelect(c.getContext("2d").getImageData(0,0,m.w,m.h),26);for(let i=0;i<mask.length;i++)m.data[i]=mask[i]>.5?255:0;if(!maskMode){maskMode=true}maskOverlay=overlayFromMask();renderPanel();paint();say("Pré-sélection par couleurs voisines depuis les bords. Vérifie et corrige au pinceau : ce n’est pas un détourage automatique.")}
function bindMaskPainting(){const cv=$("scCanvas");if(!cv)return;let down=false;
 const at=e=>{const b=cv.getBoundingClientRect(),m=maskEdit;if(!m)return null;const u=(e.clientX-b.left)/b.width,v=(e.clientY-b.top)/b.height;const s=m.w/m.W;return [(m.r.x+u*m.r.w)*s,(m.r.y+v*m.r.h)*s,b.width/(m.r.w*s)]};
 const dab=e=>{const q=at(e);if(!q)return;const [x,y,scale]=q,m=maskEdit,rr=brush.size/scale/2,v=brush.keep?255:0;for(let yy=Math.max(0,Math.floor(y-rr));yy<Math.min(m.h,y+rr);yy++)for(let xx=Math.max(0,Math.floor(x-rr));xx<Math.min(m.w,x+rr);xx++)if((xx-x)**2+(yy-y)**2<=rr*rr)m.data[yy*m.w+xx]=v;maskOverlay=overlayFromMask();paint()};
 cv.addEventListener("pointerdown",e=>{if(!maskMode||P.tab!=="decors")return;down=true;cv.setPointerCapture?.(e.pointerId);dab(e)});cv.addEventListener("pointermove",e=>{if(down)dab(e)});cv.addEventListener("pointerup",()=>{down=false});cv.addEventListener("pointercancel",()=>{down=false});
}
// --- Détourage automatique (2.3)
// 1) Moteur ORIA CPU (cutout.js) : toujours local, sans ComfyUI.
// 2) Moteur ComfyUI : seulement si un nœud LOCAL compatible est installé. Les nœuds « API » / partenaires (services
//    en ligne payants) sont exclus. Un moteur détecté n'est déclaré opérationnel qu'après un test réel réussi.
const AUTO_RE=/rembg|remove.?background|removebg|background.?remov|birefnet|inspyrenet|rmbg|transparent.?background/i;
const isApi=v=>v?.api_node===true||/^(api|partner)/i.test(String(v?.category||""));
function comboOptions(spec){if(Array.isArray(spec[0]))return spec[0];if(spec[0]==="COMBO")return spec[1]?.options||[];return null}
// Valeur d'une entrée simple : la valeur par défaut déclarée par le nœud (si elle fait partie de la liste), sinon la première option.
function simpleValue(spec){const o=comboOptions(spec);if(o){if(!o.length)return undefined;const d=spec[1]?.default;return d!==undefined&&o.includes(d)?d:o[0]}if(spec[1]&&"default" in spec[1])return spec[1].default;return undefined}
// Licences connues des modèles proposés par « easy imageRemBg » (ComfyUI-Easy-Use), d'après leurs pages officielles.
const REM_INFO={"RMBG-2.0":"Bria RMBG 2.0 — licence NON commerciale, accès restreint : téléchargement refusé sans compte","RMBG-1.4":"Bria RMBG 1.4 — licence NON commerciale (usage professionnel à vérifier avec Bria)","Inspyrenet":"InSPyReNet (transparent-background) — licence MIT","BEN2":"BEN2 — licence MIT d’après sa page de modèle"};
function planEngine(info){
 const why=[];
 for(const [name,v] of Object.entries(info)){
  if(!AUTO_RE.test(name)||isApi(v))continue;
  const req=v.input?.required||{},opt=v.input?.optional||{},outs=v.output||[];if(!Object.values(req).some(t=>t[0]==="IMAGE")||!outs.some(t=>t==="IMAGE"||t==="MASK"))continue;
  const nodes={},inputs={};let ok=true,id=10;const choices=[];
  for(const [k,spec] of Object.entries(req)){
   if(spec[0]==="IMAGE"){inputs[k]=["1",0];continue}
   const o=comboOptions(spec);
   if(o&&/mode|model/i.test(k)&&o.length>1)choices.push({key:k,options:o.slice(),def:simpleValue(spec)});
   if(o&&/image_output/i.test(k)&&o.includes("Hide")){inputs[k]="Hide";continue}
   const val=simpleValue(spec);if(val!==undefined){inputs[k]=val;continue}
   const loader=Object.entries(info).find(([ln,lv])=>!isApi(lv)&&(lv.output||[]).includes(spec[0])&&Object.values(lv.input?.required||{}).every(sp=>simpleValue(sp)!==undefined));
   if(!loader){ok=false;const cand=Object.entries(info).find(([ln,lv])=>!isApi(lv)&&(lv.output||[]).includes(spec[0]));why.push(name+(cand?" (aucun modèle installé pour "+cand[0]+")":" (entrée "+k+" non disponible)"));break}
   const lid=String(id++),li={};for(const [lk,ls] of Object.entries(loader[1].input?.required||{}))li[lk]=simpleValue(ls);nodes[lid]={class_type:loader[0],inputs:li};inputs[k]=[lid,(loader[1].output||[]).indexOf(spec[0])];
  }
  if(opt.add_background&&comboOptions(opt.add_background)?.includes("none"))inputs.add_background="none";
  if(ok)return {node:name,inputs,nodes,choices,imgIdx:outs.indexOf("IMAGE"),maskIdx:outs.indexOf("MASK")};
 }
 return {none:true,why};
}
const ENGINE_LS="schoolEngine23";
const engineSaved=()=>storage.get(ENGINE_LS,{})||{};
function engineKey(){return autoEngine?autoEngine.node+"|"+JSON.stringify(engineInputs()):""}
function engineInputs(){const E=autoEngine,sv=engineSaved(),inp={...E.inputs};for(const c of E.choices||[]){const v=sv.choice?.[E.node+"."+c.key];if(v&&c.options.includes(v))inp[c.key]=v}return inp}
function engineVerified(){return !!engineSaved().verified?.[engineKey()]}
async function detectEngine(){
 if(window.ORIA_EDITION?.id==="nomade"){autoEngine=false;engineWhy=["ORIA NOMADE fonctionne sans ComfyUI : le moteur ORIA CPU fait le détourage"];return}
 if(!window.oriaComfy?.getObjectInfo){autoEngine=false;engineWhy=["ComfyUI non disponible dans cette édition"];return}
 try{const info=await window.oriaComfy.getObjectInfo();const plan=planEngine(info);autoEngine=plan.none?false:plan;engineWhy=plan.none?plan.why:[]}catch{autoEngine=false;engineWhy=["ComfyUI injoignable"]}
 if(P.tab==="decors")renderPanel();
}
let engineWhy=[],comfyBusy=false;
function renderComfyEngine(p){
 if(autoEngine===null)return el("p",{class:"small muted",id:"scAutoInfo"},"Moteur ComfyUI : vérification…");
 if(!autoEngine&&window.ORIA_EDITION?.id==="nomade")return el("p",{class:"small muted",id:"scAutoInfo"},"ComfyUI n’est pas nécessaire dans ORIA NOMADE : le moteur ORIA CPU ci-dessus fait le détourage sur ce PC.");
 if(!autoEngine)return el("details",{class:"engine-box"},el("summary",{class:"small",id:"scAutoInfo"},"Moteur ComfyUI indisponible : aucun moteur local compatible et prêt"),el("p",{class:"small muted"},(engineWhy.length?engineWhy.join(" ; ")+". ":"")+"Rien n’est téléchargé, aucun service en ligne n’est utilisé. Le moteur ORIA CPU ci-dessus suffit."));
 const E=autoEngine,inp=engineInputs(),ver=engineVerified();
 return el("div",{class:"engine-box"},el("strong",{},"Moteur ComfyUI : "+E.node),
  el("p",{class:"small "+(ver?"ok":"muted"),id:"scAutoInfo"},ver?"✅ Testé avec succès sur cet ordinateur (réglage actuel).":"Nœud détecté, pas encore vérifié : lance « Tester le moteur » (le nœud peut exister sans que son modèle soit installé)."),
  ...(E.choices||[]).map(c=>el("label",{},"Modèle ("+c.key+")",el("select",{id:"scComfyChoice","data-key":c.key,onchange:e=>{const sv=engineSaved();sv.choice={...(sv.choice||{}),[E.node+"."+c.key]:e.target.value};storage.set(ENGINE_LS,sv);renderPanel()}},...c.options.map(o=>el("option",{value:o,selected:inp[c.key]===o},o+(REM_INFO[o]?" — "+REM_INFO[o].split(" — ")[1]:"")))))),
  ...(E.choices||[]).map(c=>REM_INFO[inp[c.key]]?el("p",{class:"small muted"},REM_INFO[inp[c.key]]+". Si le modèle n’est pas déjà dans ComfyUI/models/rembg, ComfyUI essaiera de le télécharger lui-même : ORIA ne télécharge rien."):null),
  el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",disabled:comfyBusy,id:"scEngineTest",onclick:engineTest},"Tester le moteur"),el("button",{type:"button",class:ver?"secondary":"ghost",disabled:!p||comfyBusy,id:"scAutoCut",title:ver?"":"Moteur non vérifié : le résultat sera contrôlé",onclick:()=>autoCut(p)},"Détourer avec ComfyUI")));
}
// Erreurs ComfyUI → messages compréhensibles.
function parseComfyError(x){
 const msgs=x?.status?.messages||[];const ne=x?.node_errors&&Object.values(x.node_errors)[0];const nee=ne?.errors?.[0]?{...ne.errors[0],class_type:ne.class_type}:null;
 const ex=msgs.find(m=>m[0]==="execution_error")?.[1]||nee||x?.error||null;
 const raw=String(ex?.exception_message||[ex?.message,ex?.details].filter(Boolean).join(" : ")||x?.error?.message||"");const type=String(ex?.exception_type||ex?.type||"");const t=(raw+" "+type).toLowerCase();
 let fr;
 if(/gated|401|403|access to model|restricted|unauthorized/.test(t))fr="le modèle demandé est à accès restreint (compte Hugging Face requis) : choisis un autre modèle";
 else if(/huggingface|snapshot_download|connection|max retries|timed? ?out|urlopen|resolve|offline|getaddrinfo/.test(t))fr="le modèle n’est pas installé et ComfyUI n’a pas pu le télécharger (pas de connexion ou accès refusé)";
 else if(/no module named|modulenotfound|importerror/.test(t))fr="un module Python manque dans ComfyUI ("+(raw.match(/'([^']+)'/)?.[1]||"module")+")";
 else if(/out of memory|cuda.*memory|allocat/.test(t))fr="mémoire de la carte graphique insuffisante : ferme les autres générations ou utilise le moteur ORIA CPU";
 else if(/no such file|not found|filenotfound/.test(t))fr="fichier de modèle introuvable dans ComfyUI";
 else if(/value not in list|required input|invalid/.test(t))fr="entrée refusée par le nœud ("+raw.slice(0,120)+")";
 else fr=raw?raw.slice(0,200):"erreur inconnue";
 return {fr,raw:raw.slice(0,400),node:ex?.node_type||ex?.class_type||""};
}
function cutProgress(on,pct,text){const box=$("scCutProgress");if(!box)return;box.hidden=!on;if(!on)return;$("scCutBar").style.width=Math.max(2,Math.min(100,pct||0))+"%";$("scCutText").textContent=text||""}
// Exécute le moteur ComfyUI sur une image (canvas) et renvoie {data,w,h} (masque 0..255).
async function comfyMatte(c,onStep){
 const C=window.oriaComfy.comfy,E=autoEngine,w=c.width,h=c.height;
 onStep(5,"Envoi de l’image à ComfyUI (local)…");
 const blob=await new Promise(r=>c.toBlob(r,"image/png"));const fd=new FormData();fd.append("image",new File([blob],"oria_detourage_"+Date.now()+".png",{type:"image/png"}));fd.append("overwrite","true");
 const ur=await C("/upload/image",{method:"POST",body:fd});if(!ur.ok)throw Error("ComfyUI a refusé l’image (HTTP "+ur.status+")");const up=await ur.json();
 const wf={"1":{class_type:"LoadImage",inputs:{image:up.name}},...E.nodes,"2":{class_type:E.node,inputs:engineInputs()}};
 if(E.maskIdx>=0){wf["3"]={class_type:"MaskToImage",inputs:{mask:["2",E.maskIdx]}};wf["4"]={class_type:"SaveImage",inputs:{images:["3",0],filename_prefix:"oria_detourage"}}}else wf["4"]={class_type:"SaveImage",inputs:{images:["2",E.imgIdx],filename_prefix:"oria_detourage"}};
 onStep(12,"Mise en file d’attente…");
 const qr=await C("/prompt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:wf,client_id:"oria-scolaire"})});const q=await qr.json().catch(()=>({}));
 if(!qr.ok||!q.prompt_id){const e=parseComfyError(q);throw Error("workflow refusé : "+e.fr)}
 let hist=null;const t0=Date.now();
 for(let i=0;i<300&&!hist;i++){await new Promise(r=>setTimeout(r,1000));const hj=await (await C("/history/"+q.prompt_id)).json();hist=hj[q.prompt_id]||null;
  if(!hist){let pos="";try{const qq=await (await C("/queue")).json();const run=(qq.queue_running||[]).some(x=>x[1]===q.prompt_id);pos=run?"traitement en cours":"en attente dans la file"}catch{}onStep(Math.min(90,15+i*1.5),"ComfyUI : "+pos+" ("+Math.round((Date.now()-t0)/1000)+" s)…")}}
 if(!hist)throw Error("délai dépassé (5 min) : ComfyUI est peut-être occupé par une autre génération");
 if(hist.status?.status_str==="error"){const e=parseComfyError(hist);throw Error(e.fr+(e.node?" (nœud "+e.node+")":""))}
 const img=Object.values(hist.outputs||{}).flatMap(o=>o.images||[]).find(x=>/oria_detourage/.test(x.filename))||Object.values(hist.outputs||{}).flatMap(o=>o.images||[])[0];
 if(!img)throw Error("le moteur n’a renvoyé aucune image de masque");
 onStep(94,"Récupération du masque…");
 const r=await C("/view?filename="+encodeURIComponent(img.filename)+"&subfolder="+encodeURIComponent(img.subfolder||"")+"&type="+(img.type||"output"));if(!r.ok)throw Error("masque illisible (HTTP "+r.status+")");const bmp=await createImageBitmap(await r.blob());
 const mc=canvas(w,h),mx=mc.getContext("2d");mx.drawImage(bmp,0,0,w,h);const d=mx.getImageData(0,0,w,h).data,data=new Uint8ClampedArray(w*h);
 if(E.maskIdx<0){let hasAlpha=false;for(let i=3;i<d.length;i+=4*97)if(d[i]<250){hasAlpha=true;break}if(!hasAlpha)throw Error("le moteur n’a pas renvoyé de transparence")}
 for(let i=0;i<w*h;i++)data[i]=E.maskIdx>=0?d[i*4]:d[i*4+3];
 return {data,w,h};
}
function workCanvas(src){const W=src.width,H=src.height,k=Math.min(1,1000/Math.max(W,H)),w=Math.round(W*k),h=Math.round(H*k),c=canvas(w,h);c.getContext("2d").drawImage(src,0,0,w,h);return c}
// Enregistre un masque automatique après contrôle (vide, plein, inversé).
async function saveAutoMask(p,m,label){
 const ck=window.oriaCutout?.maskCheck?window.oriaCutout.maskCheck(m.data,m.w,m.h):{cover:.5};
 if(ck.inverted&&window.oriaCutout){window.oriaCutout.invertMask(m.data)}
 if(ck.empty)throw Error("aucun sujet trouvé sur la photo (masque vide)");if(ck.full)throw Error("le moteur a gardé toute l’image (aucun fond détecté)");
 await put("masks",p.id,{w:m.w,h:m.h,data:m.data,engine:label,at:new Date().toISOString()});if(p.decor)p.decor={...p.decor,masked:true};save();maskEdit=null;if(maskMode){await loadMaskEdit(p);maskOverlay=overlayFromMask()}
 return ck;
}
async function autoCutCpu(p,mode="rapide"){
 if(!p||!window.oriaCutout)return;const btns=["scCpuFast","scCpuPrecise"].map($).filter(Boolean);btns.forEach(b=>b.disabled=true);
 try{cutProgress(true,3,"Préparation…");const src=rotated(await original(p),p.rot||0),c=workCanvas(src);let step=10;
  const m=await window.oriaCutout.matte(c,{mode,outW:c.width,outH:c.height,onProgress:t=>{step=Math.min(92,step+12);cutProgress(true,step,t)}});
  const ck=await saveAutoMask(p,m,"ORIA CPU "+(mode==="precis"?"Précis":"Rapide"));cutProgress(true,100,"Terminé en "+(m.ms/1000).toFixed(1)+" s");
  if(!p.decor){p.decor={blur:0,brightness:0,light:30,dof:0,zoom:1,shiftX:0,shiftY:0,temperature:0,id:"s01",masked:true};save()}
  window.oriaSchoolLastCut={engine:"cpu",mode,ms:m.ms,cover:ck.cover,w:m.w,h:m.h};
  renderPanel();draw();say("Détourage automatique local terminé ("+(mode==="precis"?"Précis":"Rapide")+", "+(m.ms/1000).toFixed(1)+" s). Vérifie le résultat ; corrige au pinceau si besoin.");setTimeout(()=>cutProgress(false),2500)}
 catch(e){cutProgress(false);$("scStatus").textContent="Détourage automatique impossible : "+e.message+". Le pinceau manuel reste disponible.";say("Détourage impossible : "+e.message)}
 finally{btns.forEach(b=>b.disabled=false)}
}
async function autoCut(p){
 if(!autoEngine||comfyBusy)return;comfyBusy=true;
 try{const src=rotated(await original(p),p.rot||0),c=workCanvas(src);cutProgress(true,2,"Démarrage…");
  const m=await comfyMatte(c,(pct,t)=>cutProgress(true,pct,t));const ck=await saveAutoMask(p,m,"ComfyUI "+autoEngine.node);
  const sv=engineSaved();sv.verified={...(sv.verified||{}),[engineKey()]:new Date().toISOString()};storage.set(ENGINE_LS,sv);
  window.oriaSchoolLastCut={engine:"comfy",node:autoEngine.node,cover:ck.cover};cutProgress(true,100,"Terminé");
  renderPanel();draw();say("Détourage ComfyUI terminé. Vérifie le résultat ; corrige au pinceau si besoin.");setTimeout(()=>cutProgress(false),2500)}
 catch(e){cutProgress(false);$("scStatus").textContent="Détourage ComfyUI impossible : "+e.message+". Utilise le moteur ORIA CPU ou le pinceau.";say("Détourage ComfyUI impossible : "+e.message)}
 finally{comfyBusy=false;renderPanel()}
}
// Test réel du moteur ComfyUI sur une petite image générée (silhouette sur fond uni) : vérifie que le nœud s'exécute
// et renvoie un masque exploitable, avant de l'annoncer comme opérationnel.
async function engineTest(){
 if(!autoEngine||comfyBusy)return;comfyBusy=true;renderPanel();
 try{const c=canvas(384,512),x=c.getContext("2d");x.fillStyle="#7ea6c9";x.fillRect(0,0,384,512);x.fillStyle="#e6c3a4";x.beginPath();x.ellipse(192,170,70,90,0,0,7);x.fill();x.fillStyle="#2b3e7a";x.fillRect(102,262,180,250);x.fillStyle="#3a2416";x.beginPath();x.ellipse(192,110,78,46,0,0,7);x.fill();
  cutProgress(true,2,"Test du moteur…");const m=await comfyMatte(c,(pct,t)=>cutProgress(true,pct,"Test : "+t));
  let s=0;for(const v of m.data)s+=v>127;const cover=s/m.data.length;
  const sv=engineSaved();sv.verified={...(sv.verified||{}),[engineKey()]:new Date().toISOString()};storage.set(ENGINE_LS,sv);cutProgress(false);
  window.oriaSchoolLastEngineTest={ok:true,cover};say("Moteur ComfyUI opérationnel : un masque a bien été produit ("+Math.round(cover*100)+" % de sujet sur l’image de test).")}
 catch(e){cutProgress(false);window.oriaSchoolLastEngineTest={ok:false,error:e.message};$("scStatus").textContent="Test du moteur ComfyUI échoué : "+e.message+".";say("Test échoué : "+e.message)}
 finally{comfyBusy=false;renderPanel()}
}
// --- Compositions : photo de classe encadrée, mosaïque de portraits.
async function buildComposition(scale=1){
 const fmt=$("scComposeFormat")?.value||"A4",land=$("scComposeLandscape")?.checked!==false,sz=schoolPrintSize(fmt,land),w=Math.round(sz.w*scale),h=Math.round(sz.h*scale);
 const p=cur(),decorId=p?.decor?.id||"s01",c=await decorCanvas(decorId,w,h,p?.decor||{}),x=c.getContext("2d");
 const dd=schoolDecorAdjust(x.getImageData(0,0,w,h),decorAdj(p?.decor,w,h));x.putImageData(new ImageData(dd.data,w,h),0,0);
 const cap=schoolCaption(P.meta),bandH=cap?h*.1:0;
 if(cap){x.fillStyle="rgba(10,12,30,.72)";x.fillRect(0,h*.03,w,bandH);x.fillStyle="#fff";x.font="bold "+Math.round(bandH*.42)+"px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(cap,w/2,h*.03+bandH/2)}
 const top=h*.05+bandH,area={x:w*.05,y:top,w:w*.9,h:h-top-h*.05};
 if(P.compose==="mosaique"){
  const list=P.photos.filter(q=>q.kind!=="classe");if(!list.length)throw Error("Aucun portrait individuel dans le projet.");
  const n=list.length,cols=Math.ceil(Math.sqrt(n*area.w/area.h*.8)),rows=Math.ceil(n/cols),gap=w*.012,cw=(area.w-(cols-1)*gap)/cols,ch=(area.h-(rows-1)*gap)/rows;
  for(let i=0;i<n;i++){const q=list[i],cx=area.x+(i%cols)*(cw+gap),cy=area.y+Math.floor(i/cols)*(ch+gap),labelH=q.label?ch*.12:0;const {canvas:img}=await render({...q,decor:q.decor?.masked?q.decor:null},Math.max(cw,ch));const f=schoolFit(img.width,img.height,cw,ch-labelH,"contain");x.fillStyle="#fff";x.fillRect(cx+f.x-4,cy+f.y-4,f.w+8,f.h+8);x.drawImage(img,cx+f.x,cy+f.y,f.w,f.h);if(q.label){x.fillStyle="#fff";x.font="bold "+Math.round(labelH*.6)+"px sans-serif";x.textAlign="center";x.textBaseline="middle";x.shadowColor="#000";x.shadowBlur=6;x.fillText(q.label,cx+cw/2,cy+ch-labelH/2);x.shadowBlur=0}}
 }else{
  const q=P.photos.find(t=>t.kind==="classe")||p;if(!q)throw Error("Aucune photo.");const {canvas:img}=await render({...q,decor:null},Math.max(area.w,area.h));const f=schoolFit(img.width,img.height,area.w,area.h,"contain"),b=w*.008;
  x.fillStyle="#fff";x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=w*.02;x.fillRect(area.x+f.x-b,area.y+f.y-b,f.w+2*b,f.h+2*b);x.shadowBlur=0;x.drawImage(img,area.x+f.x,area.y+f.y,f.w,f.h);
  window.oriaSchoolLastComposition={scale:f.scale,srcW:img.width,srcH:img.height,drawnW:f.w,drawnH:f.h};
 }
 return c;
}
async function drawComposition(){const cv=$("scCanvas");try{const c=await buildComposition(.22);cv.width=c.width;cv.height=c.height;cv.getContext("2d").drawImage(c,0,0);$("scStatus").textContent="Aperçu de la composition (réduit). Export HD à 300 dpi."}catch(e){$("scStatus").textContent=e.message}}
async function exportComposition(ext){if(busy)return;if(!P.compose){P.compose="classe";save()}busy=true;try{$("scStatus").textContent="Composition HD…";const c=await buildComposition(1);const bytes=await blobOf(c,ext);const name=schoolExportName(P.meta,0,ext).replace("_000_","_"+P.compose+"_");download(bytes,name,ext==="png"?"image/png":"image/jpeg");window.oriaSchoolLastExport={name,w:c.width,h:c.height,bytes:bytes.length};$("scStatus").textContent="Composition exportée : "+name+" ("+c.width+" × "+c.height+" px, 300 dpi)."}catch(e){say("Composition impossible : "+e.message)}finally{busy=false}}

// ---------- Tri & contrôle (2.3) : netteté, exposition, doublons, jours et activités ----------
// Indicatif : l'œil du photographe reste juge. Aucune reconnaissance faciale (empreinte de l'image entière).
function visiblePhotos(){const f=P.triFilter||"";if(!f)return P.photos;if(f==="__check")return P.photos.filter(p=>p.qc&&(p.qc.flagSharp||p.qc.dup||p.qc.exp?.level==="surexposée"||p.qc.exp?.level==="sous-exposée"));if(f.startsWith("day:"))return P.photos.filter(p=>p.day===f.slice(4));return P.photos.filter(p=>(p.activity||"")===f)}
async function analyzeAll(){
 const st=$("scStatus");let i=0;
 for(const p of P.photos){i++;if(st)st.textContent="Analyse "+i+"/"+P.photos.length+"…";
  try{const bmp=await original(p),k=Math.min(1,900/Math.max(bmp.width,bmp.height)),c=canvas(bmp.width*k,bmp.height*k);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);const im=c.getContext("2d").getImageData(0,0,c.width,c.height);
   p.qc={sharp:mediaSharpness(im),exp:mediaExposure(im),hash:mediaDHash(im)}}catch(e){p.qc={error:e.message}}}
 const sh=P.photos.map(p=>p.qc?.sharp).filter(v=>v>0).sort((a,b)=>a-b),med=sh.length?sh[Math.floor(sh.length/2)]:0;
 for(const p of P.photos)if(p.qc&&!p.qc.error){const v=mediaSharpVerdict(p.qc.sharp,P.photos.length>=4?med:null);p.qc.sharpLevel=v.level;p.qc.sharpText=v.text;p.qc.flagSharp=v.level==="floue";p.qc.dup=false}
 const groups=mediaDuplicates(P.photos.map(p=>({id:p.id,hash:p.qc?.hash})),5);for(const g of groups)g.slice(1).forEach(id=>{const q=P.photos.find(x=>x.id===id);if(q)q.qc.dup=g[0]});
 P.dupGroups=groups;save();refresh();
 const nb=P.photos.filter(p=>p.qc?.flagSharp).length;if(st)st.textContent="Analyse terminée : "+nb+" photo(s) à vérifier pour la netteté, "+groups.length+" groupe(s) de doublons probables.";
 return {flou:nb,doublons:groups.length,median:med};
}
function renderTri(box,p){
 const days=[...new Set(P.photos.map(x=>x.day).filter(Boolean))].sort(),acts=[...new Set(P.photos.map(x=>x.activity).filter(Boolean))].sort();
 const badge=(t,cls)=>el("span",{class:"badge "+(cls||"")},t);
 box.append(el("h3",{},"Tri & contrôle"),el("p",{class:"small muted"},"Contrôles indicatifs de netteté et d’exposition, doublons probables, classement par jour (date de prise de vue) et par activité. Rien n’est supprimé sans ta confirmation ; les fichiers de la carte ne sont jamais touchés."),
  el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"scAnalyze",disabled:!P.photos.length,onclick:analyzeAll},"Analyser la série")),
  el("label",{},"Afficher dans la bande de photos",el("select",{id:"scTriFilter",onchange:e=>{P.triFilter=e.target.value;save();renderThumbs()}},el("option",{value:""},"Toutes les photos ("+P.photos.length+")"),el("option",{value:"__check",selected:P.triFilter==="__check"},"À vérifier (floues, doublons, exposition)"),...days.map(d=>el("option",{value:"day:"+d,selected:P.triFilter==="day:"+d},"Jour "+d+" ("+P.photos.filter(x=>x.day===d).length+")")),...acts.map(a=>el("option",{value:a,selected:P.triFilter===a},"Activité : "+a)))));
 if(p){const q=p.qc;box.append(el("div",{class:"group-title"},"PHOTO AFFICHÉE"),el("p",{class:"small"},p.name+(p.taken?" · prise le "+p.taken.replace("T"," à "):"")+(p.camera?" · "+p.camera:"")+(p.raw?" · RAW CR2 conservé":"")),
  q&&!q.error?el("div",{class:"qc-badges"},badge(q.sharpLevel==="nette"?"Nette":q.sharpLevel==="douteuse"?"Netteté à vérifier":"Floue ?",q.sharpLevel==="nette"?"ok":"warn"),badge("Exposition : "+q.exp.level,q.exp.level==="correcte"?"ok":"warn"),q.dup?badge("Doublon probable","warn"):null):el("p",{class:"small muted"},"Pas encore analysée."),
  q&&!q.error?el("p",{class:"small muted"},q.sharpText+" "+q.exp.text):null,
  el("label",{},"Activité (ex. ski, luge, veillée)",el("input",{id:"scActivity",maxlength:"40",list:"scActList",value:p.activity||"",onchange:e=>{p.activity=e.target.value.trim();save();renderPanel()}}),el("datalist",{id:"scActList"},...acts.map(a=>el("option",{value:a})))),
  el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",disabled:!p.day,id:"scActDay",onclick:()=>{let n=0;for(const x of P.photos)if(x.day===p.day){x.activity=p.activity||"";n++}save();renderPanel();say("Activité « "+(p.activity||"aucune")+" » appliquée aux "+n+" photos du "+p.day+".")}},"Appliquer à tout le jour "+(p.day||"")),
   el("button",{type:"button",class:"secondary",id:"scZoom100",onclick:()=>{$("scWrap")?.classList.toggle("zoom100");draw()}},"Zoom 100 %")));}
 if(P.dupGroups?.length)box.append(el("div",{class:"group-title"},"DOUBLONS PROBABLES"),...P.dupGroups.map(g=>el("p",{class:"small"},g.map(id=>P.photos.find(x=>x.id===id)?.name||"?").join(" ≈ "))),
  el("button",{type:"button",class:"secondary",id:"scDupRemove",onclick:async()=>{const ids=P.dupGroups.flatMap(g=>g.slice(1));if(!ids.length||!confirm(ids.length+" doublon(s) seront retirés du PROJET ORIA (la première photo de chaque groupe est gardée). Les fichiers d’origine sur la carte ou le disque ne sont pas touchés. Continuer ?"))return;for(const id of ids){await del("originals",id);await del("masks",id)}P.photos=P.photos.filter(x=>!ids.includes(x.id));P.dupGroups=[];if(!P.photos.some(x=>x.id===P.current))P.current=P.photos[0]?.id||null;save();refresh();say(ids.length+" doublon(s) retiré(s) du projet.")}},"Retirer les doublons du projet"));
}
// ---------- Album PDF (A4, images 300 dpi) ----------
function albumList(){const A=P.album||{};const sel=A.content||"all";if(sel==="all")return P.photos;if(sel.startsWith("day:"))return P.photos.filter(p=>p.day===sel.slice(4));if(sel.startsWith("act:"))return P.photos.filter(p=>(p.activity||"")===sel.slice(4));return visiblePhotos()}
function renderAlbum(box){
 const A=P.album=P.album||{content:"all",per:4,cover:true,names:true,title:""};const days=[...new Set(P.photos.map(x=>x.day).filter(Boolean))].sort(),acts=[...new Set(P.photos.map(x=>x.activity).filter(Boolean))].sort();
 box.append(el("h3",{},"Album PDF"),el("p",{class:"small muted"},"Album A4 prêt à imprimer ou à partager : photos entières (aucun élève coupé), images à 300 dpi, couverture facultative. Fichier créé sur l’ordinateur, rien n’est envoyé."),
  el("label",{},"Contenu",el("select",{id:"scAlbumContent",onchange:e=>{A.content=e.target.value;save()}},el("option",{value:"all",selected:A.content==="all"},"Toutes les photos"),el("option",{value:"filter",selected:A.content==="filter"},"Le filtre de la bande de photos"),...days.map(d=>el("option",{value:"day:"+d,selected:A.content==="day:"+d},"Jour "+d)),...acts.map(a=>el("option",{value:"act:"+a,selected:A.content==="act:"+a},"Activité : "+a)))),
  el("label",{},"Photos par page",el("select",{id:"scAlbumPer",onchange:e=>{A.per=+e.target.value;save()}},...[1,2,4,6].map(n=>el("option",{value:n,selected:A.per===n},n)))),
  el("label",{},"Titre de l’album",el("input",{id:"scAlbumTitle",maxlength:"80",value:A.title||schoolCaption(P.meta)||"Album photo",oninput:e=>{A.title=e.target.value;save()}})),
  el("label",{class:"check"},el("input",{type:"checkbox",id:"scAlbumCover",checked:A.cover!==false,onchange:e=>{A.cover=e.target.checked;save()}}),"Page de couverture"),
  el("label",{class:"check"},el("input",{type:"checkbox",id:"scAlbumNames",checked:A.names!==false,onchange:e=>{A.names=e.target.checked;save()}}),"Légendes (prénom saisi ou activité)"),
  el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"scAlbumPdf",disabled:!P.photos.length,onclick:exportAlbum},"Créer l’album PDF")));
}
async function buildAlbum(){
 const A=P.album||{per:4,cover:true,names:true},list=albumList();if(!list.length)throw Error("Aucune photo dans la sélection.");
 const PW=595.28,PH=841.89,M=36,pages=[],per=A.per||4,grid={1:[1,1],2:[1,2],4:[2,2],6:[2,3]}[per]||[2,2],title=A.title||schoolCaption(P.meta)||"Album photo",st=$("scStatus");
 const jpegOf=async(c)=>new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/jpeg",.9))).arrayBuffer());
 if(A.cover!==false){const first=list[0];const {canvas:c}=await render(first,Math.round((PW-2*M)/72*300));const f=schoolFit(c.width,c.height,PW-2*M,PH*.55,"contain");
  pages.push({w:PW,h:PH,items:[{type:"rect",x:0,y:0,w:PW,h:PH,color:[.07,.08,.14]},{type:"image",jpeg:await jpegOf(c),pw:c.width,ph:c.height,x:M+f.x,y:PH*.2+f.y,w:f.w,h:f.h},{type:"text",text:title,x:M,y:PH*.09,size:24,bold:true,color:[1,1,1],align:"center",maxW:PW-2*M},{type:"text",text:schoolCaption(P.meta),x:M,y:PH*.14,size:12,color:[.8,.82,.9],align:"center",maxW:PW-2*M},{type:"text",text:list.length+" photos · créé avec ORIA Portrait Studio",x:M,y:PH-M-12,size:9,color:[.6,.62,.7],align:"center",maxW:PW-2*M}]})}
 const cw=(PW-2*M-(grid[0]-1)*14)/grid[0],chh=(PH-2*M-30-(grid[1]-1)*14)/grid[1],cap=A.names!==false?14:0;
 for(let i=0;i<list.length;i+=per){const items=[{type:"text",text:title,x:M,y:M-14,size:9,color:[.4,.4,.45]}];
  for(let j=0;j<per&&i+j<list.length;j++){const p=list[i+j];if(st)st.textContent="Album : photo "+(i+j+1)+"/"+list.length+"…";const col=j%grid[0],row=Math.floor(j/grid[0]),x0=M+col*(cw+14),y0=M+10+row*(chh+14);
   const {canvas:c}=await render(p,Math.round(Math.max(cw,chh-cap)/72*300));const f=schoolFit(c.width,c.height,cw,chh-cap,"contain");items.push({type:"image",jpeg:await jpegOf(c),pw:c.width,ph:c.height,x:x0+f.x,y:y0+f.y,w:f.w,h:f.h});
   const lab=[p.label,p.activity].filter(Boolean).join(" · ");if(cap&&lab)items.push({type:"text",text:lab,x:x0,y:y0+chh-cap+2,size:9,color:[.2,.2,.25],align:"center",maxW:cw})}
  items.push({type:"text",text:String(pages.length+1),x:PW/2-4,y:PH-M+6,size:8,color:[.5,.5,.5]});pages.push({w:PW,h:PH,items})}
 return mediaPdf(pages,{title});
}
async function exportAlbum(){if(busy)return;busy=true;try{const pdf=await buildAlbum();const name=schoolExportName(P.meta,0,"pdf").replace("ORIA_Scolaire","ORIA_Album").replace("_000_","_");download(pdf,name,"application/pdf");window.oriaSchoolLastAlbum={name,bytes:pdf.length};$("scStatus").textContent="Album PDF créé : "+name+" ("+Math.round(pdf.length/1024)+" Ko)."}catch(e){say("Album impossible : "+e.message);$("scStatus").textContent="Album impossible : "+e.message}finally{busy=false}}
// ---------- Sauvegarde du projet vers une clé USB ou un disque externe ----------
async function projectFiles(){
 const files=[],enc=new TextEncoder();
 for(const p of P.photos){const r=await get("originals",p.id);if(!r)continue;const ext=(r.blob.type==="image/png"?"png":"jpg");files.push({name:"originaux/"+p.id+"."+ext,data:new Uint8Array(await r.blob.arrayBuffer())});if(r.raw)files.push({name:"originaux/"+p.id+".cr2",data:new Uint8Array(await r.raw.arrayBuffer())});
  const m=await get("masks",p.id);if(m){files.push({name:"masques/"+p.id+".json",data:enc.encode(JSON.stringify({w:m.w,h:m.h,engine:m.engine||""}))});files.push({name:"masques/"+p.id+".bin",data:new Uint8Array(m.data)})}}
 for(const d of P.customDecors){const r=await get("decors",d.id);if(r)files.push({name:"decors/"+d.id,data:new Uint8Array(await r.blob.arrayBuffer())})}
 files.unshift({name:"projet-oria.json",data:enc.encode(JSON.stringify({format:"oria-scolaire-sauvegarde",version:"2.3",saved:new Date().toISOString(),project:P,names:Object.fromEntries(await Promise.all(P.photos.map(async p=>[p.id,(await get("originals",p.id))?.name||p.name])))}))});
 return files;
}
async function backupProject(){
 if(!P.photos.length)return say("Projet vide : rien à sauvegarder.");const st=$("scStatus");const base="ORIA_Sauvegarde_"+(schoolSafe(P.meta.school)||"Projet")+"_"+new Date().toISOString().slice(0,10);
 try{st.textContent="Préparation de la sauvegarde…";const files=await projectFiles();
  if(window.showDirectoryPicker){let dir;try{dir=await window.showDirectoryPicker({mode:"readwrite"})}catch(e){if(e.name==="AbortError")return;throw e}
   const root=await dir.getDirectoryHandle(base,{create:true});let i=0;for(const f of files){const parts=f.name.split("/");let d=root;for(const seg of parts.slice(0,-1))d=await d.getDirectoryHandle(seg,{create:true});const fh=await d.getFileHandle(parts.at(-1),{create:true});const w=await fh.createWritable();await w.write(f.data);await w.close();if(++i%10===0)st.textContent="Sauvegarde "+i+"/"+files.length+"…"}
   st.textContent="Sauvegarde terminée : dossier « "+base+" » ("+files.length+" fichiers). Vérifie la clé ou le disque avant de l’éjecter.";window.oriaSchoolLastBackup={mode:"dossier",files:files.length};return}
  const blob=window.oriaV2.makeZip(files);const url=URL.createObjectURL(blob),a=el("a",{href:url,download:base+".zip"});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  st.textContent="Sauvegarde ZIP créée ("+Math.round(blob.size/1048576)+" Mo) : copie-la sur ta clé USB ou ton disque externe.";window.oriaSchoolLastBackup={mode:"zip",files:files.length,bytes:blob.size};
 }catch(e){st.textContent="Sauvegarde impossible : "+e.message;say("Sauvegarde impossible : "+e.message)}
}
// Restauration : AJOUTE les photos de la sauvegarde au projet (rien n'est effacé ; les photos déjà présentes sont ignorées).
async function restoreProject(file){
 const st=$("scStatus");try{st.textContent="Lecture de la sauvegarde…";const entries=mediaUnzipStored(new Uint8Array(await file.arrayBuffer())),get1=n=>entries.find(e=>e.name===n||e.name.endsWith("/"+n));
  const j=get1("projet-oria.json");if(!j)throw Error("ce fichier n’est pas une sauvegarde ORIA (projet-oria.json absent)");const meta=JSON.parse(new TextDecoder().decode(j.data));if(meta.format!=="oria-scolaire-sauvegarde")throw Error("format de sauvegarde inconnu");
  let added=0,skipped=0;for(const p of meta.project.photos||[]){if(P.photos.some(x=>x.id===p.id)){skipped++;continue}const img=get1("originaux/"+p.id+".jpg")||get1("originaux/"+p.id+".png");if(!img){skipped++;continue}
   const type=img.name.endsWith(".png")?"image/png":"image/jpeg",rec={blob:new Blob([img.data.slice()],{type}),name:meta.names?.[p.id]||p.name,type,size:img.data.length,added:new Date().toISOString()};const rw=get1("originaux/"+p.id+".cr2");if(rw)rec.raw=new Blob([rw.data.slice()],{type:"image/x-canon-cr2"});await put("originals",p.id,rec);
   const mj=get1("masques/"+p.id+".json"),mb=get1("masques/"+p.id+".bin");if(mj&&mb){const mm=JSON.parse(new TextDecoder().decode(mj.data));await put("masks",p.id,{w:mm.w,h:mm.h,data:new Uint8ClampedArray(mb.data),engine:mm.engine})}
   P.photos.push(p);added++}
  for(const d of meta.project.customDecors||[]){if(P.customDecors.some(x=>x.id===d.id))continue;const f=get1("decors/"+d.id);if(f){await put("decors",d.id,{blob:new Blob([f.data.slice()]),name:d.name});P.customDecors.push(d)}}
  for(const k of ["school","classe","year","place"])if(!P.meta[k]&&meta.project.meta?.[k])P.meta[k]=meta.project.meta[k];
  if(!P.current&&P.photos.length)P.current=P.photos[0].id;save();build();refresh();
  st.textContent="Sauvegarde restaurée : "+added+" photo(s) ajoutée(s)"+(skipped?", "+skipped+" déjà présente(s) ou incomplète(s)":"")+". Aucune donnée existante n’a été effacée.";window.oriaSchoolLastRestore={added,skipped};
 }catch(e){st.textContent="Restauration impossible : "+e.message;say("Restauration impossible : "+e.message)}
}

// ---------- Démarrage ----------
window.oriaSchool={importDecor,planEngine,parseComfyError,autoCutCpu,analyzeAll,buildAlbum,backupProject,restoreProject,snowSettings,state:()=>JSON.parse(JSON.stringify(P)),render,refresh,importFiles,originalRecord:id=>get("originals",id),maskRecord:id=>get("masks",id),detectEngine,engine:()=>autoEngine,buildSheet,buildComposition};
build();refresh();
document.addEventListener("click",e=>{const b=e.target.closest("nav [data-page=scolaire]");if(b){if(b.dataset.stab){P.tab=b.dataset.stab;save()}else if(P.tab==="decors"&&b.id==="schoolNav"){P.tab="portrait";save()}refresh();if(autoEngine===null)detectEngine()}});
})();
