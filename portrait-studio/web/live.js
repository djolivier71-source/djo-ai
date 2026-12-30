"use strict";
// ORIA Portrait Studio 2.3 — ORIA Photo Live (Canon EOS 750D via Canon EOS Utility 3).
// Fonctionnement honnête : EOS Utility reçoit les photos du boîtier et les enregistre dans un dossier ; ORIA surveille
// ce dossier (pont local) et affiche chaque nouvelle photo. ORIA ne se connecte PAS directement au boîtier.
// Déclenchement et visée en direct : non proposés (pas d'intégration testée) → utilise EOS Utility.
(()=>{
const $=id=>document.getElementById(id);
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v===undefined||v===null||v===false)continue;if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?"":v)}for(const c of kids.flat())if(c!==null&&c!==undefined&&c!==false)e.append(c.nodeType?c:document.createTextNode(String(c)));return e};
const say=m=>{if(typeof toast==="function")toast(m)};
const LS="live23";
const L=Object.assign({folder:"",backup:"",session:"",classe:"",eleve:"",num:1,autoBackup:true,preset:"",autoSchool:false,decisions:{}},storage.get(LS,{})||{});
const save=()=>storage.set(LS,{folder:L.folder,backup:L.backup,session:L.session,classe:L.classe,eleve:L.eleve,num:L.num,autoBackup:L.autoBackup,preset:L.preset,autoSchool:L.autoSchool,decisions:L.decisions});
let watching=false,timer=null,since=0,items=[],current=null,zoom=false,pan={x:.5,y:.5},defaults=null,bridgeOk=false;
const api=(p,opt={})=>fetch("/api/oria/live/"+p,{...opt,headers:{"Content-Type":"application/json",...(opt.headers||{})}});
async function post(p,data){const r=await api(p,{method:"POST",body:JSON.stringify(data||{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||("HTTP "+r.status));return j}
function today(){const d=new Date(),p=n=>String(n).padStart(2,"0");return "Seance_"+d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())}
function status(t){const s=$("lvStatus");if(s)s.textContent=t}
async function init(){
 try{const r=await api("defaults");if(!r.ok)throw 0;defaults=await r.json();bridgeOk=true}catch{bridgeOk=false}
 build();
 if(bridgeOk&&L.folder)configure(false);
}
async function configure(start=true){
 L.folder=$("lvFolder").value.trim();L.backup=$("lvBackup").value.trim();save();
 if(!L.folder)return status("Indique le dossier de réception d’EOS Utility.");
 try{const r=await post("config",{folder:L.folder,backup:L.backup});L.backup=r.backup;$("lvBackup").value=r.backup;save();status("Dossier surveillé : "+r.folder+" · originaux copiés dans : "+r.backup);if(start)startWatch()}
 catch(e){status("Dossier refusé : "+e.message);stopWatch()}
}
function startWatch(){if(watching)return;watching=true;since=Date.now()/1000-5;$("lvWatch").textContent="⏸ Arrêter la surveillance";$("lvWatch").classList.add("live-on");status("Surveillance active : déclenche avec l’appareil (via EOS Utility), chaque photo reçue s’affiche ici.");tick()}
function stopWatch(){watching=false;clearTimeout(timer);const b=$("lvWatch");if(b){b.textContent="▶ Démarrer la surveillance";b.classList.remove("live-on")}}
async function tick(){
 if(!watching)return;
 try{const r=await api("list?since="+since);const j=await r.json();if(!r.ok)throw Error(j.error||"HTTP "+r.status);
  for(const f of j.files){since=Math.max(since,f.mtime);if(items.some(x=>x.rel===f.rel&&x.mtime===f.mtime))continue;await arrive(f)}
  $("lvPending").textContent=j.pending?j.pending+" fichier(s) en cours de transfert…":""}
 catch(e){status("Surveillance : "+e.message)}
 timer=setTimeout(tick,1500);
}
async function fetchFile(rel){const r=await fetch("/api/oria/live/file?rel="+encodeURIComponent(rel));if(!r.ok)throw Error("lecture impossible (HTTP "+r.status+")");return new Uint8Array(await r.arrayBuffer())}
async function decode(f,bytes){
 let jpeg=bytes,orient=1,meta=null;
 if(f.ext==="cr2"){const pv=mediaCr2Preview(bytes);jpeg=pv.jpeg;orient=pv.orientation;meta={model:pv.model,date:pv.date}}else meta=mediaExif(bytes.subarray(0,262144));
 const blob=new Blob([jpeg],{type:f.ext==="png"?"image/png":"image/jpeg"}),bmp=await createImageBitmap(blob);
 let c=document.createElement("canvas");const rot={3:180,6:90,8:270}[orient]||0;c.width=rot%180?bmp.height:bmp.width;c.height=rot%180?bmp.width:bmp.height;const x=c.getContext("2d",{willReadFrequently:true});x.translate(c.width/2,c.height/2);x.rotate(rot*Math.PI/180);x.drawImage(bmp,-bmp.width/2,-bmp.height/2);
 return {canvas:c,jpeg,meta};
}
function analyse(c){const k=Math.min(1,900/Math.max(c.width,c.height)),s=document.createElement("canvas");s.width=Math.round(c.width*k);s.height=Math.round(c.height*k);s.getContext("2d").drawImage(c,0,0,s.width,s.height);const im=s.getContext("2d",{willReadFrequently:true}).getImageData(0,0,s.width,s.height);const sharp=mediaSharpness(im);return {sharp,sv:mediaSharpVerdict(sharp),exp:mediaExposure(im)}}
async function arrive(f){
 const it={...f,state:L.decisions[f.rel]||"nouvelle"};items.push(it);
 try{status("Nouvelle photo : "+f.name+" — chargement…");const bytes=await fetchFile(f.rel);const d=await decode(f,bytes);it.canvas=d.canvas;it.meta=d.meta;it.qc=analyse(d.canvas);it.bytes=bytes;
  const tc=document.createElement("canvas");const k=150/Math.max(d.canvas.width,d.canvas.height);tc.width=Math.round(d.canvas.width*k);tc.height=Math.round(d.canvas.height*k);tc.getContext("2d").drawImage(d.canvas,0,0,tc.width,tc.height);it.thumb=tc.toDataURL("image/jpeg",.75);
  if(L.autoBackup){try{const r=await post("copy",{rel:f.rel,kind:"originaux",session:L.session||today()});it.backup=r.path}catch(e){it.backupError=e.message}}
  current=it;zoom=false;renderAll();status(f.name+" reçue"+(it.backup?" · original sauvegardé":"")+(it.backupError?" · sauvegarde impossible : "+it.backupError:""));
  if(L.autoSchool)await toSchool(it,false);
 }catch(e){it.error=e.message;renderStrip();status(f.name+" : "+e.message)}
}
function drawView(){
 const cv=$("lvCanvas"),it=current;if(!cv)return;$("lvEmpty").hidden=!!it?.canvas;if(!it?.canvas){cv.width=cv.height=1;return}
 const wrap=$("lvWrap"),W=Math.max(320,wrap.clientWidth||800),H=Math.max(240,Math.round(W*.66));
 if(!zoom){const k=Math.min(W/it.canvas.width,H/it.canvas.height);cv.width=Math.round(it.canvas.width*k);cv.height=Math.round(it.canvas.height*k);cv.getContext("2d").drawImage(it.canvas,0,0,cv.width,cv.height)}
 else{cv.width=W;cv.height=H;const sx=Math.max(0,Math.min(it.canvas.width-W,pan.x*it.canvas.width-W/2)),sy=Math.max(0,Math.min(it.canvas.height-H,pan.y*it.canvas.height-H/2));cv.getContext("2d").drawImage(it.canvas,sx,sy,W,H,0,0,W,H)}
 $("lvZoom").textContent=zoom?"Vue entière":"Zoom 100 %";
}
function renderInfo(){
 const box=$("lvInfo");if(!box)return;box.replaceChildren();const it=current;if(!it)return box.append(el("p",{class:"small muted"},"Aucune photo reçue pour l’instant."));
 const q=it.qc;box.append(el("p",{class:"small"},el("strong",{},it.name)," · "+(it.canvas?it.canvas.width+" × "+it.canvas.height+" px":"")+(it.ext==="cr2"?" · RAW CR2 (aperçu JPEG intégré)":"")+(it.meta?.model?" · "+it.meta.model:"")),
  q?el("div",{class:"qc-badges"},el("span",{class:"badge "+(q.sv.level==="nette"?"ok":"warn")},q.sv.level==="nette"?"Netteté correcte":q.sv.level==="douteuse"?"Netteté à vérifier":"Floue ?"),el("span",{class:"badge "+(q.exp.level==="correcte"?"ok":"warn")},"Exposition : "+q.exp.level)):null,
  q?el("p",{class:"small muted"},q.sv.text+" "+q.exp.text+" (contrôle indicatif)"):null,
  el("p",{class:"small"},"État : ",el("strong",{id:"lvState"},it.state==="validee"?"✅ validée"+(it.validPath?" → "+it.validPath:""):it.state==="rejetee"?"⛔ rejetée (fichier conservé)":"nouvelle")));
}
function renderStrip(){
 const s=$("lvStrip");if(!s)return;s.replaceChildren();
 for(const it of items.slice().reverse()){s.append(el("button",{type:"button",class:"live-thumb "+it.state+(it===current?" selected":""),title:it.name,onclick:()=>{current=it;zoom=false;renderAll()}},it.thumb?el("img",{src:it.thumb,alt:""}):el("span",{},"…"),el("span",{},it.name)))}
 $("lvCount").textContent=items.length+" photo(s) · "+items.filter(x=>x.state==="validee").length+" validée(s) · "+items.filter(x=>x.state==="rejetee").length+" rejetée(s)";
}
function renderAll(){drawView();renderInfo();renderStrip();const v=!!current?.canvas;for(const id of ["lvValidate","lvReject","lvToSchool","lvToDecor","lvToFx","lvZoom"])if($(id))$(id).disabled=!v}
async function decide(state){
 const it=current;if(!it)return;
 try{if(state==="validee"){const r=await post("copy",{rel:it.rel,kind:"valides",session:L.session||today(),classe:L.classe,eleve:L.eleve,num:L.num});it.validPath=r.path;L.num++;$("lvNum").value=L.num}
  await post("journal",{session:L.session||today(),entry:{fichier:it.rel,decision:state,classe:L.classe,eleve:L.eleve,copie:it.validPath||""}});
  it.state=state;L.decisions[it.rel]=state;save();renderAll();status(state==="validee"?"Photo validée et copiée (n° "+(L.num-1)+").":"Photo rejetée : rien n’est supprimé, le fichier reste dans le dossier d’EOS Utility.")}
 catch(e){status("Action impossible : "+e.message)}
}
function presetSettings(){if(L.preset==="neige")return {...SNOW_PRESET};if(L.preset==="last"){const st=window.oriaSchool?.state?.();const p=st?.photos?.find(x=>x.id===st.current);return p?.settings?{...p.settings}:null}return null}
async function toSchool(it,goTo=true,tab){
 if(!it?.bytes||!window.oriaSchool)return;const type=it.ext==="cr2"?"image/x-canon-cr2":it.ext==="png"?"image/png":"image/jpeg";
 const f=new File([it.bytes],it.name,{type,lastModified:Math.round(it.mtime*1000)});
 const r=await window.oriaSchool.importFiles([f],"portrait",{preset:presetSettings(),quiet:true,activity:L.classe||""});
 if(r?.n){status(it.name+" transférée vers Photo scolaire"+(L.preset?" (préréglage appliqué)":"")+".");if(goTo){if(tab){const nb=document.querySelector('nav [data-page=scolaire][data-stab="'+tab+'"]')||document.querySelector("nav [data-page=scolaire]");nb?.click()}else go("scolaire")}}
}
function build(){
 const root=$("liveRoot");if(!root)return;root.replaceChildren();
 const pics=defaults?.pictures||"C:\\Users\\<toi>\\Pictures";
 root.append(
  el("div",{class:"card live-setup"},
   !bridgeOk?el("p",{class:"notice"},"Photo Live a besoin du lanceur ORIA (pont local) : ferme cette page et ouvre ORIA avec son raccourci du Bureau."):null,
   el("p",{class:"small muted"},"1. Branche le Canon EOS 750D en USB (ou Wi-Fi) et ouvre EOS Utility 3. 2. Dans EOS Utility, règle le dossier de destination des images. 3. Indique ce même dossier ici et démarre la surveillance. Chaque photo prise apparaît automatiquement. ORIA ne pilote pas le boîtier : le déclenchement et la visée en direct se font dans EOS Utility."),
   el("div",{class:"live-grid"},
    el("label",{},"Dossier de réception (EOS Utility)",el("input",{id:"lvFolder",value:L.folder||"",placeholder:pics,onchange:()=>{L.folder=$("lvFolder").value.trim();save()}})),
    el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",id:"lvPick",disabled:!bridgeOk||defaults?.platform!=="win32",title:defaults?.platform!=="win32"?"Sélecteur Windows uniquement : saisis le chemin":"",onclick:async()=>{try{const r=await post("pick",{});if(r.path){$("lvFolder").value=r.path;configure()}else if(r.error)status(r.error)}catch(e){status(e.message)}}},"Choisir…"),
     el("button",{type:"button",class:"secondary",id:"lvDefault",disabled:!bridgeOk,onclick:()=>{$("lvFolder").value=defaults.pictures;configure(false)}},"Dossier Images (défaut d’EOS Utility)"),
     el("button",{type:"button",class:"secondary",id:"lvEos",disabled:!bridgeOk,onclick:async()=>{try{const r=await post("eos",{});status("EOS Utility lancé : "+r.path)}catch(e){status(e.message)}}},(defaults?.eos?.length?"Ouvrir EOS Utility":"Ouvrir EOS Utility (non trouvé)"))),
    el("label",{},"Sauvegarde des originaux (copies)",el("input",{id:"lvBackup",value:L.backup||defaults?.backup||"",placeholder:defaults?.backup||""})),
    el("label",{},"Séance",el("input",{id:"lvSession",value:L.session||today(),maxlength:"60",onchange:e=>{L.session=e.target.value.trim();save()}})),
    el("label",{},"Classe",el("input",{id:"lvClasse",value:L.classe,maxlength:"40",onchange:e=>{L.classe=e.target.value.trim();save()}})),
    el("label",{},"Élève (facultatif)",el("input",{id:"lvEleve",value:L.eleve,maxlength:"40",onchange:e=>{L.eleve=e.target.value.trim();save()}})),
    el("label",{},"Prochain numéro",el("input",{id:"lvNum",type:"number",min:"1",value:String(L.num),onchange:e=>{L.num=Math.max(1,+e.target.value||1);save()}})),
    el("label",{},"Préréglage au transfert",el("select",{id:"lvPreset",onchange:e=>{L.preset=e.target.value;save()}},el("option",{value:""},"Aucun"),el("option",{value:"neige",selected:L.preset==="neige"},"Classe de neige"),el("option",{value:"last",selected:L.preset==="last"},"Réglages de la photo affichée dans Photo scolaire")))),
   el("label",{class:"check"},el("input",{type:"checkbox",id:"lvAutoBackup",checked:L.autoBackup,onchange:e=>{L.autoBackup=e.target.checked;save()}}),"Copier automatiquement chaque original reçu dans la sauvegarde"),
   el("label",{class:"check"},el("input",{type:"checkbox",id:"lvAutoSchool",checked:L.autoSchool,onchange:e=>{L.autoSchool=e.target.checked;save()}}),"Envoyer automatiquement chaque photo vers Photo scolaire"),
   el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"lvWatch",disabled:!bridgeOk,onclick:()=>watching?stopWatch():configure(true)},"▶ Démarrer la surveillance"),el("span",{class:"small muted",id:"lvPending"})),
   el("p",{class:"small muted",id:"lvStatus","aria-live":"polite"},bridgeOk?"Prêt.":"Pont local indisponible.")),
  el("div",{class:"live-layout"},
   el("div",{class:"card live-stage"},el("div",{class:"live-wrap",id:"lvWrap"},el("canvas",{id:"lvCanvas"}),el("p",{id:"lvEmpty",class:"empty-photo"},"La dernière photo reçue s’affichera ici.")),
    el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",id:"lvZoom",disabled:true,onclick:()=>{zoom=!zoom;pan={x:.5,y:.5};drawView()}},"Zoom 100 %"),el("button",{type:"button",class:"primary",id:"lvValidate",disabled:true,onclick:()=>decide("validee")},"✅ Valider"),el("button",{type:"button",class:"secondary",id:"lvReject",disabled:true,onclick:()=>decide("rejetee")},"⛔ Rejeter"),
     el("button",{type:"button",class:"secondary",id:"lvToSchool",disabled:true,onclick:()=>toSchool(current)},"→ Photo scolaire"),el("button",{type:"button",class:"secondary",id:"lvToDecor",disabled:true,onclick:()=>toSchool(current,true,"decors")},"→ Décors Studio"),el("button",{type:"button",class:"secondary",id:"lvToFx",disabled:true,onclick:()=>{if(current?.canvas&&window.oriaFx){window.oriaFx.load(current.canvas,{name:current.name.replace(/\.[^.]+$/,""),from:"Photo Live"});go("effets")}}},"→ Météo & Filtres"))),
   el("div",{class:"card live-side"},el("div",{id:"lvInfo"}),el("p",{class:"small muted",id:"lvCount"}),el("div",{class:"live-strip",id:"lvStrip"}))));
 const cv=$("lvCanvas");let drag=null;cv.addEventListener("pointerdown",e=>{if(!zoom||!current)return;drag={x:e.clientX,y:e.clientY,px:pan.x,py:pan.y};cv.setPointerCapture?.(e.pointerId)});cv.addEventListener("pointermove",e=>{if(!drag)return;pan.x=Math.max(0,Math.min(1,drag.px-(e.clientX-drag.x)/current.canvas.width));pan.y=Math.max(0,Math.min(1,drag.py-(e.clientY-drag.y)/current.canvas.height));drawView()});cv.addEventListener("pointerup",()=>drag=null);
 cv.addEventListener("dblclick",e=>{if(!current)return;const b=cv.getBoundingClientRect();if(!zoom){pan={x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height};zoom=true}else zoom=false;drawView()});
 renderAll();
}
window.oriaLive={state:()=>({watching,items:items.map(x=>({rel:x.rel,name:x.name,state:x.state,backup:x.backup||null,validPath:x.validPath||null,w:x.canvas?.width,h:x.canvas?.height,qc:x.qc?{sharp:x.qc.sharp,level:x.qc.sv.level,exp:x.qc.exp.level}:null,error:x.error||null})),num:L.num}),configure,startWatch,stopWatch,decide,select:i=>{current=items[i];renderAll()}};
init();
})();
