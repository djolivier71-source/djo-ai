"use strict";
// ORIA Portrait Studio 2.3 — page « Météo & Filtres » : ORIA Weather Studio + ORIA Professional Filters.
// Calcul 100 % local (fx-core.js). L'original n'est jamais modifié : l'export est une COPIE en pleine définition.
// Les effets météo sont une simulation photographique locale : résultat étiqueté « composition créative ».
(()=>{
const $=id=>document.getElementById(id);
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v===undefined||v===null||v===false)continue;if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?"":v)}for(const c of kids.flat())if(c!==null&&c!==undefined&&c!==false)e.append(c.nodeType?c:document.createTextNode(String(c)));return e};
const say=m=>{if(typeof toast==="function")toast(m)};
const mk=(w,h)=>{const c=document.createElement("canvas");c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const ctx=c=>c.getContext("2d",{willReadFrequently:true});
const LS="fx23";
const S={src:null,name:"",from:"",stack:[],hist:[],redo:[],view:"after",split:50,mask:null,maskFor:null,luts:{},tab:"meteo",busy:false,previewSrc:null,thumbs:new Map()};
const saved=storage.get(LS,null);if(saved&&Array.isArray(saved.stack))S.stack=saved.stack;
const persist=()=>storage.set(LS,{stack:S.stack});
const WL=new Map(FX_WEATHER.map(x=>[x.id,x.label])),FL=new Map(FX_FILTERS.map(x=>[x.id,x.label]));
function snap(){S.hist.push(JSON.stringify(S.stack));if(S.hist.length>80)S.hist.shift();S.redo=[]}
function undo(){if(!S.hist.length)return say("Rien à annuler.");S.redo.push(JSON.stringify(S.stack));S.stack=JSON.parse(S.hist.pop());persist();renderStack();schedule()}
function redoIt(){if(!S.redo.length)return say("Rien à rétablir.");S.hist.push(JSON.stringify(S.stack));S.stack=JSON.parse(S.redo.pop());persist();renderStack();schedule()}
function add(type,id){if(id==="lut"&&!Object.keys(S.luts).length){$("fxLutFile").click();return}snap();const it=type==="weather"?{type,id,params:{...FX_WEATHER_DEFAULTS}}:{type,id,amount:80};if(id==="lut")it.lutId=Object.keys(S.luts).at(-1);S.stack.push(it);persist();renderStack();schedule()}
// ---------- source ----------
function setSource(c,{name="image",from=""}={}){S.src=c;S.name=name;S.from=from;S.mask=null;S.maskFor=null;const k=Math.min(1,1100/Math.max(c.width,c.height)),p=mk(c.width*k,c.height*k);ctx(p).drawImage(c,0,0,p.width,p.height);S.previewSrc=p;S.thumbs.clear();
 $("fxEmpty").hidden=true;$("fxInfo").textContent=name+" · "+c.width+" × "+c.height+" px"+(from?" · reçue de "+from:"");renderThumbs();schedule();if($("fxProtect")?.checked)ensureMask()}
async function loadFile(f){try{let blob=f;if(/\.cr2$/i.test(f.name)){const pv=mediaCr2Preview(new Uint8Array(await f.arrayBuffer()));blob=new Blob([pv.jpeg],{type:"image/jpeg"})}const bmp=await createImageBitmap(blob);const c=mk(bmp.width,bmp.height);ctx(c).drawImage(bmp,0,0);setSource(c,{name:f.name.replace(/\.[^.]+$/,""),from:"import"})}catch(e){say("Image illisible : "+e.message)}}
async function loadDecor(id){try{const r=await fetch("decors/"+id+".jpg");if(!r.ok)throw Error("HTTP "+r.status);const bmp=await createImageBitmap(await r.blob()),c=mk(bmp.width,bmp.height);ctx(c).drawImage(bmp,0,0);const d=ORIA_PHOTO_DECORS.find(x=>x.id===id);setSource(c,{name:"Decor_"+id,from:"Décors Studio PRO ("+(d?.name||id)+")"})}catch(e){say("Décor introuvable : "+e.message)}}
// ---------- masque de protection du sujet (moteur CPU local) ----------
async function ensureMask(){
 if(!S.src||S.maskFor===S.src)return S.mask;const cut=window.oriaCutout;if(!cut||!cut.supported()){$("fxMaskInfo").textContent="Protection du sujet indisponible : "+(cut?cut.why():"moteur absent")+" Les effets s’appliquent à toute l’image.";return null}
 try{$("fxMaskInfo").textContent="Détection du sujet (local)…";const k=Math.min(1,1000/Math.max(S.src.width,S.src.height)),c=mk(S.src.width*k,S.src.height*k);ctx(c).drawImage(S.src,0,0,c.width,c.height);
  const m=await cut.matte(c,{mode:"rapide",outW:c.width,outH:c.height,onProgress:t=>{$("fxMaskInfo").textContent=t}});S.mask={w:m.w,h:m.h,data:m.data};S.maskFor=S.src;$("fxMaskInfo").textContent="Sujet protégé ("+Math.round(m.check.cover*100)+" % de l’image) : visages et personnes restent intacts selon le réglage « Protection du sujet ».";schedule();return S.mask}
 catch(e){$("fxMaskInfo").textContent="Protection du sujet impossible : "+e.message;return null}
}
const activeMask=()=>$("fxProtect")?.checked?S.mask:null;
// ---------- rendu ----------
function apply(c){const im=ctx(c).getImageData(0,0,c.width,c.height);const out=fxStack({data:im.data,width:c.width,height:c.height},S.stack,{mask:activeMask(),luts:S.luts});const r=mk(c.width,c.height);ctx(r).putImageData(new ImageData(out.data,c.width,c.height),0,0);return r}
let timer=null,last=null;function schedule(){clearTimeout(timer);timer=setTimeout(draw,90)}
function draw(){if(!S.previewSrc)return;try{const t=performance.now();last=apply(S.previewSrc);paint();$("fxStatus").textContent=(S.stack.filter(s=>s.enabled!==false).length?fxLabel(S.stack):"Aucun effet")+" · aperçu "+Math.round(performance.now()-t)+" ms"}catch(e){$("fxStatus").textContent="Erreur : "+e.message}}
function paint(){const cv=$("fxCanvas");if(!cv||!S.previewSrc||!last)return;cv.width=last.width;cv.height=last.height;const x=ctx(cv);
 if(S.view==="before")x.drawImage(S.previewSrc,0,0);else if(S.view==="split"){x.drawImage(last,0,0);const w=Math.round(cv.width*S.split/100);x.drawImage(S.previewSrc,0,0,w,cv.height,0,0,w,cv.height);x.fillStyle="#fff";x.fillRect(w-1,0,2,cv.height)}else x.drawImage(last,0,0);
 for(const [id,b] of [["fxBefore","before"],["fxSplitBtn","split"],["fxAfter","after"]])$(id)?.classList.toggle("selected",S.view===b)}
// Aperçus miniatures de chaque effet sur l'image courante.
function renderThumbs(){
 const grid=$("fxThumbs");if(!grid)return;grid.replaceChildren();const list=S.tab==="meteo"?FX_WEATHER.map(x=>["weather",x.id,x.label]):FX_FILTERS.map(x=>["filter",x.id,x.label]);
 let base=null;if(S.previewSrc){const k=150/Math.max(S.previewSrc.width,S.previewSrc.height);base=mk(S.previewSrc.width*k,S.previewSrc.height*k);ctx(base).drawImage(S.previewSrc,0,0,base.width,base.height)}
 for(const [type,id,label] of list){const img=el("img",{alt:""});const b=el("button",{type:"button",class:"fx-thumb","data-fx":id,title:"Ajouter : "+label,onclick:()=>add(type,id)},img,el("span",{},label));grid.append(b);
  if(base&&!(type==="filter"&&id==="lut")){const key=type+id;if(S.thumbs.has(key))img.src=S.thumbs.get(key);else setTimeout(()=>{try{const im=ctx(base).getImageData(0,0,base.width,base.height),o=type==="weather"?fxWeather({data:im.data,width:base.width,height:base.height},id,{intensity:80}):fxFilter({data:im.data,width:base.width,height:base.height},id,1);const c=mk(base.width,base.height);ctx(c).putImageData(new ImageData(o.data,c.width,c.height),0,0);const u=c.toDataURL("image/jpeg",.8);S.thumbs.set(key,u);img.src=u}catch{}},0)}}
}
function renderStack(){
 const box=$("fxStack");if(!box)return;box.replaceChildren();
 if(!S.stack.length)box.append(el("p",{class:"small muted"},"Aucun effet. Clique sur un aperçu pour l’ajouter ; les effets s’empilent dans l’ordre."));
 S.stack.forEach((it,i)=>{const label=it.type==="weather"?WL.get(it.id):FL.get(it.id)+(it.id==="lut"&&it.lutId?" — "+it.lutId:"");
  const head=el("div",{class:"fx-item-head"},el("label",{class:"check"},el("input",{type:"checkbox",checked:it.enabled!==false,onchange:e=>{snap();it.enabled=e.target.checked;persist();schedule()}}),el("strong",{},label)),
   el("span",{class:"fx-item-tools"},el("button",{type:"button",class:"icon-btn",title:"Monter",disabled:i===0,onclick:()=>{snap();[S.stack[i-1],S.stack[i]]=[S.stack[i],S.stack[i-1]];persist();renderStack();schedule()}},"↑"),el("button",{type:"button",class:"icon-btn",title:"Descendre",disabled:i===S.stack.length-1,onclick:()=>{snap();[S.stack[i+1],S.stack[i]]=[S.stack[i],S.stack[i+1]];persist();renderStack();schedule()}},"↓"),el("button",{type:"button",class:"icon-btn",title:"Retirer",onclick:()=>{snap();S.stack.splice(i,1);persist();renderStack();schedule()}},"✕")));
  const rng=(lab,get,set,min,max,step=1)=>{const o=el("output",{},String(get()));return el("label",{class:"control"},el("span",{class:"range-label"},lab,o),el("input",{type:"range",min,max,step,value:String(get()),onpointerdown:snap,onkeydown:snap,oninput:e=>{set(+e.target.value);o.textContent=e.target.value;persist();schedule()}}))};
  const body=it.type==="weather"?[rng("Intensité (%)",()=>it.params.intensity,v=>it.params.intensity=v,0,100),rng("Taille des particules",()=>it.params.size,v=>it.params.size=v,5,100),rng("Densité",()=>it.params.density,v=>it.params.density=v,5,100),rng("Profondeur",()=>it.params.depth,v=>it.params.depth=v,0,100),rng("Direction (vent / lumière)",()=>it.params.direction,v=>it.params.direction=v,-90,90),rng("Protection du sujet (%)",()=>it.params.protect??80,v=>it.params.protect=v,0,100)]
   :[rng("Intensité (%)",()=>it.amount,v=>it.amount=v,0,100),...(it.id==="lut"?[el("label",{},"LUT",el("select",{onchange:e=>{snap();it.lutId=e.target.value;persist();schedule()}},...Object.keys(S.luts).map(k=>el("option",{value:k,selected:it.lutId===k},k))))]:[])];
  box.append(el("div",{class:"fx-item"+(it.enabled===false?" off":"")},head,...body))});
}
async function exportFull(ext){
 if(!S.src)return say("Charge d’abord une image.");if(S.busy)return;S.busy=true;const st=$("fxStatus");
 try{if($("fxProtect")?.checked)await ensureMask();st.textContent="Export en pleine définition ("+S.src.width+" × "+S.src.height+")…";await new Promise(r=>setTimeout(r,30));
  const t=performance.now(),out=apply(S.src);const type=ext==="png"?"image/png":"image/jpeg";const blob=await new Promise(r=>out.toBlob(r,type,.95));let bytes=new Uint8Array(await blob.arrayBuffer());bytes=ext==="png"?pngWithDpi(bytes,300):jpegWithDpi(bytes,300);
  const d=new Date(),p=n=>String(n).padStart(2,"0"),hasW=S.stack.some(s=>s.type==="weather"&&s.enabled!==false);
  const name="ORIA_"+(hasW?"CREATIF_Meteo":"Filtres")+"_"+(S.name||"image").replace(/[^\w-]+/g,"_").slice(0,40)+"_"+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"_"+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+"."+ext;
  const url=URL.createObjectURL(new Blob([bytes],{type})),a=el("a",{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  window.oriaFxLastExport={name,w:out.width,h:out.height,bytes:bytes.length,ms:Math.round(performance.now()-t),stack:fxLabel(S.stack)};st.textContent="Exporté : "+name+" ("+out.width+" × "+out.height+" px)"+(hasW?" — composition créative (simulation locale), à ne pas présenter comme une photo documentaire.":".")}
 catch(e){st.textContent="Export impossible : "+e.message}finally{S.busy=false}
}
async function toDecor(){if(!S.src)return;const out=apply(S.src);const blob=await new Promise(r=>out.toBlob(r,"image/jpeg",.93));const f=new File([blob],(S.name||"decor")+"_effets.jpg",{type:"image/jpeg"});if(window.oriaSchool?.importDecor){await window.oriaSchool.importDecor(f);say("Image ajoutée à « Mes décors » dans Décors Studio PRO.")}}
async function importLut(f){try{const lut=fxParseCube(await f.text());const id=(lut.title||f.name.replace(/\.cube$/i,"")).slice(0,40);S.luts[id]=lut;snap();S.stack.push({type:"filter",id:"lut",amount:100,lutId:id});persist();renderStack();schedule();say("LUT « "+id+" » importée ("+lut.size+"³).")}catch(e){say("LUT refusée : "+e.message)}}
function build(){
 const root=$("fxRoot");if(!root)return;root.replaceChildren();
 const decorOpts=typeof ORIA_PHOTO_DECORS!=="undefined"?ORIA_PHOTO_DECORS.map(d=>el("option",{value:d.id},d.collection+" — "+d.name)):[];
 root.append(el("div",{class:"card fx-source"},el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"fxImport",onclick:()=>$("fxFile").click()},"Importer une image"),el("input",{type:"file",id:"fxFile",accept:"image/*,.cr2",hidden:true,onchange:e=>{const f=e.target.files[0];e.target.value="";if(f)loadFile(f)}}),
   el("select",{id:"fxDecor","aria-label":"Ouvrir un décor HD",onchange:e=>{if(e.target.value)loadDecor(e.target.value);e.target.value=""}},el("option",{value:""},"Ouvrir un décor HD…"),...decorOpts)),
  el("p",{class:"small muted",id:"fxInfo"},"Aucune image."),el("p",{class:"notice small"},"🌦 "+FX_SIM_LABEL+". Les effets sont calculés sur l’ordinateur, sans ComfyUI ni Internet. Ce n’est pas une transformation par IA : la scène et les visages ne sont pas réinventés. L’original n’est jamais modifié.")),
  el("div",{class:"fx-layout"},
   el("div",{class:"card fx-stage"},el("div",{class:"school-viewbar"},el("div",{class:"toggle"},el("button",{type:"button",id:"fxBefore",onclick:()=>{S.view="before";paint()}},"Avant"),el("button",{type:"button",id:"fxSplitBtn",onclick:()=>{S.view="split";paint()}},"Avant | Après"),el("button",{type:"button",id:"fxAfter",class:"selected",onclick:()=>{S.view="after";paint()}},"Après")),el("input",{type:"range",id:"fxSplit",min:"5",max:"95",value:"50","aria-label":"Position de la comparaison",oninput:e=>{S.split=+e.target.value;if(S.view==="split")paint()}})),
    el("div",{class:"school-canvas-wrap"},el("canvas",{id:"fxCanvas"}),el("p",{id:"fxEmpty",class:"empty-photo"},"Importe une image, ouvre un décor HD ou envoie une photo depuis Photo scolaire / Photo Live.")),el("p",{id:"fxStatus",class:"small muted","aria-live":"polite"})),
   el("div",{class:"card fx-panel"},el("div",{class:"school-tabs",role:"tablist"},el("button",{type:"button",role:"tab",id:"fxTabMeteo",class:"selected",onclick:()=>{S.tab="meteo";$("fxTabMeteo").classList.add("selected");$("fxTabFiltres").classList.remove("selected");renderThumbs()}},"Weather Studio"),el("button",{type:"button",role:"tab",id:"fxTabFiltres",onclick:()=>{S.tab="filtres";$("fxTabFiltres").classList.add("selected");$("fxTabMeteo").classList.remove("selected");renderThumbs()}},"Filtres pro")),
    el("div",{id:"fxThumbs",class:"fx-thumbs"}),
    el("details",{class:"fold",open:true},el("summary",{},"PILE D’EFFETS"),el("div",{id:"fxStack"}),
     el("label",{class:"check"},el("input",{type:"checkbox",id:"fxProtect",onchange:e=>{if(e.target.checked)ensureMask();schedule()}}),"Protéger le sujet (détourage local) : visages et personnes préservés"),el("p",{class:"small muted",id:"fxMaskInfo"}),
     el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",id:"fxUndo",onclick:undo},"Annuler"),el("button",{type:"button",class:"secondary",onclick:redoIt},"Rétablir"),el("button",{type:"button",class:"secondary",id:"fxReset",onclick:()=>{if(!S.stack.length)return;snap();S.stack=[];persist();renderStack();schedule()}},"↺ Tout réinitialiser"),
      el("button",{type:"button",class:"secondary",id:"fxLutBtn",onclick:()=>$("fxLutFile").click()},"Importer une LUT .cube"),el("input",{type:"file",id:"fxLutFile",accept:".cube",hidden:true,onchange:e=>{const f=e.target.files[0];e.target.value="";if(f)importLut(f)}}))),
    el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"fxExportJpg",onclick:()=>exportFull("jpg")},"Exporter JPG (pleine définition)"),el("button",{type:"button",class:"secondary",id:"fxExportPng",onclick:()=>exportFull("png")},"PNG"),el("button",{type:"button",class:"secondary",id:"fxToDecor",onclick:toDecor},"Utiliser comme décor")))));
 renderThumbs();renderStack();
}
window.oriaFx={load:setSource,state:()=>({stack:JSON.parse(JSON.stringify(S.stack)),name:S.name,w:S.src?.width,h:S.src?.height,mask:!!S.mask}),apply:c=>apply(c),add,exportFull,importLut,loadDecor,undo,ensureMask};
build();
})();
