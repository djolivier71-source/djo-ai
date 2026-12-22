"use strict";
// One-click rendering recipes. The actual photo is used for preview and adaptive tone.
// The lighting effects are 2D and do not reconstruct the face or its lighting in 3D.
let studioMode="simple",simpleStyleId=null,simpleGroup="portrait",simpleThumbKey="",simpleAnalysisKey="",simpleAnalysis=null;
const simpleThumbCache=new Map();
const SIMPLE_STYLES=[
 {id:"natural",group:"portrait",name:"Naturel équilibré",desc:"Un portrait propre et naturel",settings:{}},
 {id:"mono",group:"portrait",name:"Noir & blanc studio",desc:"Ombres élégantes",settings:{sat:-100,contrast:14,vignette:22,grain:5,effect:"Projecteur",effectIntensity:14}},
 {id:"soft",group:"portrait",name:"Lumière douce",desc:"Clarté et douceur",settings:{brightness:5,contrast:-12,softness:8,vignette:4,effect:"Éclat diffus",effectIntensity:35}},
 {id:"rim",group:"portrait",name:"Contre-jour",desc:"Halo lumineux simulé",settings:{brightness:-1,contrast:8,primary:"#fff0d9",secondary:"#e4d7ff",strength:12,vignette:8,effect:"Halo",effectIntensity:50,effect2:"Flare optique",effect2Intensity:22}},
 {id:"gold",group:"portrait",name:"Soleil doré",desc:"Tons chauds et chaleureux",settings:{warmth:15,primary:"#ffb85e",secondary:"#fff2c5",strength:30,vignette:8,effect:"Fuite de lumière",effectIntensity:23}},
 {id:"neon",group:"portrait",name:"Néon bleu & rose",desc:"Deux couleurs électriques",settings:{contrast:9,primary:"#38d7ff",secondary:"#ec41c7",strength:62,vignette:15,effect:"Prisme",effectIntensity:48}},
 {id:"cinema",group:"creative",name:"Cinéma",desc:"Ombres profondes",settings:{contrast:15,sat:-20,primary:"#eeba82",secondary:"#477bb6",strength:35,vignette:20,grain:5,effect:"Projecteur",effectIntensity:15}},
 {id:"vintage",group:"creative",name:"Souvenir argentique",desc:"Couleurs rétro",settings:{sat:-25,contrast:-6,warmth:9,grain:23,effect:"Fuite de lumière",effectIntensity:27}},
 {id:"rain",group:"creative",name:"Vitre sous la pluie",desc:"Reflets et gouttes",settings:{sat:-12,primary:"#c5ddff",secondary:"#5b91cc",strength:33,effect:"Pluie",effectIntensity:85,effect2:"Brume",effect2Intensity:18}},
 {id:"bokeh",group:"creative",name:"Nuit scintillante",desc:"Lueurs en arrière-plan",settings:{brightness:-3,contrast:7,primary:"#f7b76b",secondary:"#6b8eff",strength:28,effect:"Bokeh lumineux",effectIntensity:85}},
 {id:"uv",group:"creative",name:"Lumière UV",desc:"Violet et turquoise",settings:{contrast:8,primary:"#a149ff",secondary:"#24e9dc",strength:55,effect:"Fluorescence UV",effectIntensity:78}},
 {id:"water",group:"creative",name:"Reflets aquatiques",desc:"Lumière turquoise",settings:{primary:"#54f7ef",secondary:"#3387d3",strength:43,effect:"Reflets aquatiques",effectIntensity:75}}
];
function simplePhotoKey(){return [sourceGeneration,edit.rotation,edit.flip,edit.ratio,edit.zoom,edit.x,edit.y].join("|")}
function resetSimplePreviewCache(){simpleThumbCache.clear();simpleThumbKey="";simpleAnalysisKey="";simpleAnalysis=null;$("simpleCards")?.replaceChildren()}
function adaptivePhotoSettings(){
 if(!source)return {brightness:0,contrast:0};
 const key=simplePhotoKey();if(simpleAnalysis&&key===simpleAnalysisKey)return simpleAnalysis;
 const [w,h]=dims(source,edit.ratio,180,edit.rotation);
 const c=baseImage(w,h,edit),d=c.getContext("2d").getImageData(0,0,w,h).data;
 let hist=new Uint32Array(256),n=0;
 // Central region, to avoid over-brightening because of a deliberately black background.
 for(let y=Math.floor(h*.20);y<Math.max(Math.floor(h*.21)+1,Math.floor(h*.69));y++)
 for(let x=Math.floor(w*.25);x<Math.max(Math.floor(w*.26)+1,Math.floor(w*.75));x++){
  if(x>=w||y>=h)continue;const i=(y*w+x)*4,v=Math.round(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);hist[v]++;n++;
 }
 const percentile=q=>{let count=0;for(let i=0;i<256;i++){count+=hist[i];if(count>=n*q)return i}return 255};
 const mid=percentile(.66),high=percentile(.97),spread=percentile(.90)-percentile(.10);
 const brightness=Math.round(clamp((157-mid)*.16,-12,Math.min(15,Math.max(0,(250-high)/1.65))));
 const contrast=Math.round(clamp((145-spread)*.075,-7,9));
 simpleAnalysis={brightness,contrast};simpleAnalysisKey=key;return simpleAnalysis;
}
function simpleEditFor(id){
 const framing={ratio:edit.ratio,zoom:edit.zoom,x:edit.x,y:edit.y,rotation:edit.rotation,flip:edit.flip};
 if(id==="original")return {...defaults,...framing};
 const style=SIMPLE_STYLES.find(s=>s.id===id);if(!style)return {...defaults,...framing};
 const adj=adaptivePhotoSettings(),base=style.settings;
 return {...defaults,...adj,...base,...framing,brightness:clamp(adj.brightness+(base.brightness||0),-60,60),contrast:clamp(adj.contrast+(base.contrast||0),-60,80)};
}
function simpleStyleName(){
 if(simpleStyleId==="original")return "Original · sans effet";
 return SIMPLE_STYLES.find(s=>s.id===simpleStyleId)?.name||selected?.name||"Personnalisé";
}
function refreshSimpleSelection(){
 for(const btn of document.querySelectorAll("[data-simple-style]")){
  const active=btn.dataset.simpleStyle===simpleStyleId;
  btn.classList.toggle("selected",active);btn.setAttribute("aria-pressed",String(active))
 }
 $("simpleOriginal")?.classList.toggle("selected",simpleStyleId==="original");
 $("simpleOriginal")?.setAttribute("aria-pressed",String(simpleStyleId==="original"));
}
function updateCompareControl(){
 $("compareBtn").setAttribute("aria-pressed",String(compare));
 $("compareBtn").textContent=studioMode==="simple"?(compare?"Voir le résultat":"Voir l’original"):"Avant / Après";
 $("compareControls").hidden=studioMode==="simple"||!compare;
}
function selectSimpleStyle(id){
 if(!source)return toast("Importe d’abord un portrait.");
 edit=simpleEditFor(id);selected=null;simpleStyleId=id;compare=false;updateCompareControl();
 reflectEdit();renderQuick();refreshSimpleSelection();
 storage.remove("lastPreset");
}
function renderSimpleCards(){
 if(studioMode!=="simple"||!source)return;
 const key=simplePhotoKey();
 if(simpleThumbKey!==key){simpleThumbCache.clear();simpleThumbKey=key}
 const root=$("simpleCards");root.replaceChildren();
 for(const style of SIMPLE_STYLES.filter(s=>s.group===simpleGroup)){
  let url=simpleThumbCache.get(style.id);
  if(!url){
   const state=simpleEditFor(style.id),[w,h]=dims(source,state.ratio,240,state.rotation),c=baseImage(w,h,state);
   renderEffect(c,state);url=c.toDataURL("image/jpeg",.88);simpleThumbCache.set(style.id,url)
  }
  const b=document.createElement("button");b.type="button";b.className="simple-look";b.dataset.simpleStyle=style.id;
  const img=document.createElement("img");img.src=url;img.alt="Aperçu de "+style.name+" sur la photo actuelle";
  const label=document.createElement("span");label.className="simple-look-name";label.textContent=style.name;
  const note=document.createElement("small");note.textContent=style.desc;
  b.append(img,label,note);b.addEventListener("click",()=>selectSimpleStyle(style.id));root.append(b)
 }
 refreshSimpleSelection();
}
function updateStudioMode(mode,{persist=true}={}){
 studioMode=mode==="expert"?"expert":"simple";const simple=studioMode==="simple";
 document.getElementById("studio").classList.toggle("simple-mode",simple);
 $("simpleStudio").hidden=!simple;$("expertControls").hidden=simple;$("resetEdit").hidden=simple;
 $("modeSimple").classList.toggle("selected",simple);$("modeExpert").classList.toggle("selected",!simple);
 $("modeSimple").setAttribute("aria-pressed",String(simple));$("modeExpert").setAttribute("aria-pressed",String(!simple));
 $("inspectorTitle").textContent=simple?"Choisir un rendu":"Réglages";
 $("exportTop").textContent=simple?"Enregistrer":"Exporter";
 $("simpleExportHint").hidden=!simple;$("chooseRender").hidden=!simple;
 compare=false;updateCompareControl();
 if(persist)storage.set("studioMode",studioMode);
 if(simple&&source)renderSimpleCards();if(source)schedule();
}
function manualStudioEdit(){
 simpleStyleId=null;selected=null;$("activePresetName").textContent="Personnalisé";schedule()
}
function initSimpleStudio(){
 button("chooseRender",()=>document.querySelector(".inspector").scrollIntoView({behavior:"smooth",block:"start"}));
 button("modeSimple",()=>updateStudioMode("simple"));button("modeExpert",()=>updateStudioMode("expert"));
 button("simpleOriginal",()=>selectSimpleStyle("original"));
 for(const b of document.querySelectorAll("[data-simple-group]"))b.addEventListener("click",()=>{
  simpleGroup=b.dataset.simpleGroup;
  for(const tab of document.querySelectorAll("[data-simple-group]")){const active=tab===b;tab.classList.toggle("selected",active);tab.setAttribute("aria-pressed",String(active))}
  renderSimpleCards()
 });
 updateStudioMode(storage.get("studioMode","simple"),{persist:false})
}
