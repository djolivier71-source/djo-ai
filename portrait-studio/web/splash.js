"use strict";
// ORIA Portrait Studio 2.1 — Color Splash Studio (couleur sélective).
// Méthode A : génération par prompt (zones transmises au moteur de prompts).
// Méthode B : retouche locale avec masque (baguette magique par couleur, pinceau, gomme, arrière-plan
// détecté depuis les bords). Aucune IA, aucune reconnaissance du visage : la détection est une sélection
// par couleurs voisines, à corriger à la main si besoin. L'original n'est jamais modifié.
(()=>{
const ZONES={hair:"Cheveux",eyes:"Yeux",lips:"Lèvres",clothing:"Vêtements",accessory:"Accessoires",background:"Arrière-plan",custom:"Objet personnalisé"};
const DEF_COLOR={hair:"#d01c1c",eyes:"#2a7fd4",lips:"#c8102e",clothing:"#1f4fd0",accessory:"#d4a017",background:"#1f9a3a",custom:"#f07818"};
const e=(tag,attrs={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==="class")n.className=v;else if(k==="text")n.textContent=v;else if(k.startsWith("on"))n.addEventListener(k.slice(2),v);else if(v!==undefined&&v!==null&&v!==false)n.setAttribute(k,v===true?"":v)}n.append(...kids.filter(x=>x!==null&&x!==undefined));return n};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
let S=storage.get("splash21",null);
if(!S||typeof S!=="object"||!Array.isArray(S.zones))S={enabled:false,method:"prompt",auto:true,zones:[],active:null};
const save=()=>{storage.set("splash21",S);if(typeof updatePrompt==="function")updatePrompt()};
let seq=Date.now()%100000;
function addZone(zone,{label="",mode,hex,intensity=85,saturation=100}={}){
 if(zone!=="custom"&&S.zones.some(z=>z.zone===zone))return S.zones.find(z=>z.zone===zone);
 const z={id:"z"+(++seq),zone,label:String(label||"").slice(0,60),mode:mode||(zone==="eyes"?"keep":"color"),hex:hex||DEF_COLOR[zone],intensity,saturation};
 S.zones.push(z);S.active=z.id;return z;
}
// API utilisée par le moteur de prompts et par le mode rapide.
const API={
 forPrompt:()=>({enabled:!!S.enabled&&S.method!=="local",zones:S.zones.map(z=>({...z})),auto:S.auto!==false}),
 state:()=>JSON.parse(JSON.stringify(S)),
 summary:()=>S.enabled&&S.zones.length?S.zones.map(z=>z.zone==="custom"?z.label||"objet":ZONES[z.zone].toLowerCase()).join(", "):"",
 // Reprend une proposition automatique du moteur (ex. noir et blanc + crête rouge).
 adopt:list=>{for(const x of list||[]){const z=addZone(x.zone);const hex=/^#[0-9a-f]{6}$/i.test(x.hex||"")?x.hex:nameToHex(x.colorEN);if(hex){z.mode="color";z.hex=hex}}S.enabled=true;S.method="prompt";save();render()},
 syncEyeMenu:value=>{
  const z=S.zones.find(x=>x.zone==="eyes");if(!z||!S.enabled||S.method==="local")return;
  const col=ORIA_APPEARANCE.EYE_COLORS[value];if(!col)return;
  z.mode=col[1]?"color":"keep";if(col[1])z.hex=col[1];storage.set("splash21",S);render();
 },
 prepareEyeMask:hex=>{
  const z=addZone("eyes",{mode:"color",hex,intensity:85});z.mode="color";z.hex=hex;S.active=z.id;S.method="local";
  save();go("splash");render();draw();$("sStatus").textContent="Choisis une photo ou la dernière création. Peins uniquement les deux iris ; laisse les pupilles et le blanc de l’œil intacts. Les autres masques existants restent inchangés.";
 },
 // 2.2 — réinitialisation du module seul (les photos et exports déjà enregistrés ne sont pas touchés).
 reset:()=>{S={enabled:false,method:"prompt",auto:true,zones:[],active:null};M.masks={};M.undo=[];save();render();try{draw()}catch{};if(typeof toast==="function")toast("Color Splash réinitialisé. Les autres réglages sont conservés.")},
 renderQuick,
 masks:()=>M
};
window.oriaSplash=API;
function nameToHex(n){const t=String(n||"").toLowerCase();const map=[["red","#d01c1c"],["crimson","#b0102a"],["burgundy","#7a1030"],["pink","#f04c9c"],["magenta","#e020c0"],["purple","#7a2fd0"],["violet","#7a2fd0"],["blue","#1f4fd0"],["cyan","#10c8e8"],["turquoise","#18c0b0"],["green","#1f9a3a"],["yellow","#f2c80f"],["orange","#f07818"],["golden","#d4a017"],["copper","#b4471c"],["auburn","#8a3b1c"]];return (map.find(([k])=>t.includes(k))||[])[1]||null}

/* ---------- Carte du mode rapide ---------- */
function renderQuick(box){
 if(!box)return;box.replaceChildren();
 const on=!!S.enabled;
 box.append(e("div",{class:"toggle q-ref",role:"group","aria-label":"Couleur sélective"},
  e("button",{type:"button",class:on?"":"selected","aria-pressed":String(!on),onclick:()=>{S.enabled=false;save();renderQuick(box)}},"Non"),
  e("button",{type:"button",class:on?"selected":"","aria-pressed":String(on),"data-splash-on":"",onclick:()=>{S.enabled=true;S.method="prompt";save();renderQuick(box)}},"Oui, garder des couleurs")));
 if(!on){box.append(e("p",{class:"small muted",text:"Exemple : photo en noir et blanc où seuls les yeux ou une crête rouge restent en couleur. Si tu demandes « noir et blanc » avec une couleur, ORIA le propose automatiquement."}));return}
 const g=e("div",{class:"chips q-chips",role:"group","aria-label":"Zones en couleur"});
 for(const k of ["hair","eyes","lips","clothing","accessory","background"]){const has=S.zones.some(z=>z.zone===k);g.append(e("button",{type:"button","data-zone":k,class:has?"selected":"","aria-pressed":String(has),onclick:()=>{if(has)S.zones=S.zones.filter(z=>z.zone!==k);else addZone(k);save();renderQuick(box)}},ZONES[k]))}
 box.append(e("p",{class:"small muted q-label",text:"Zones qui restent en couleur"}),g);
 for(const z of S.zones){if(z.zone==="custom")continue;
  box.append(e("div",{class:"q-zone-row","data-zone-row":z.zone},e("b",{text:ZONES[z.zone]}),
   e("select",{"aria-label":"Couleur de "+ZONES[z.zone],onchange:ev=>{z.mode=ev.target.value;save();renderQuick(box)}},e("option",{value:"keep",text:"Couleur d’origine",selected:z.mode==="keep"}),e("option",{value:"color",text:"Couleur choisie",selected:z.mode==="color"})),
   z.mode==="color"?e("input",{type:"color",value:z.hex,"aria-label":"Couleur choisie pour "+ZONES[z.zone],oninput:ev=>{z.hex=ev.target.value;save()}}):null,
   e("small",{class:"muted",text:z.mode==="color"?oriaColorName(z.hex).fr:""})))}
 box.append(e("button",{type:"button",class:"link",onclick:()=>go("splash")},"Réglages fins et retouche locale (masque) → Color Splash"));
}

/* ---------- Page Color Splash ---------- */
const M={w:0,h:0,orig:null,gray:null,masks:{},undo:[],name:"photo",file:null,view:"result",tool:"wand",drawing:false};
const $c=()=>$("sCanvas");
function zoneLabel(z){return z.zone==="custom"?(z.label||"Objet"):ZONES[z.zone]}
function render(){
 if(!$("splash"))return;
 const box=$("sZones");box.replaceChildren();
 if(!S.zones.length)box.append(e("p",{class:"small muted",text:"Aucune zone : ajoute par exemple « Yeux » ou « Cheveux »."}));
 for(const z of S.zones){
  const pct=M.masks[z.id]?Math.round(maskCount(M.masks[z.id])/(M.w*M.h)*1000)/10:0;
  box.append(e("div",{class:"s-zone"+(S.active===z.id?" active":""),"data-zone-id":z.id},
   e("label",{class:"s-zone-pick"},e("input",{type:"radio",name:"sActive",checked:S.active===z.id,onchange:()=>{S.active=z.id;storage.set("splash21",S);render();draw()}}),e("b",{text:zoneLabel(z)}),e("small",{class:"muted",text:M.orig?(pct?" masque "+pct+" %":" masque vide"):""})),
   e("select",{"aria-label":"Mode de couleur — "+zoneLabel(z),onchange:ev=>{z.mode=ev.target.value;save();render();draw()}},e("option",{value:"keep",text:"Garder la couleur d’origine",selected:z.mode==="keep"}),e("option",{value:"color",text:"Nouvelle couleur",selected:z.mode==="color"})),
   e("input",{type:"color",value:z.hex,hidden:z.mode!=="color","aria-label":"Couleur — "+zoneLabel(z),oninput:ev=>{z.hex=ev.target.value;save();draw()}}),
   e("label",{class:"s-range"},"Intensité",e("input",{type:"range",min:"0",max:"100",value:String(z.intensity),"aria-label":"Intensité — "+zoneLabel(z),oninput:ev=>{z.intensity=Number(ev.target.value);storage.set("splash21",S);draw()},onchange:()=>save()})),
   e("label",{class:"s-range"},"Saturation",e("input",{type:"range",min:"0",max:"200",value:String(z.saturation),"aria-label":"Saturation — "+zoneLabel(z),oninput:ev=>{z.saturation=Number(ev.target.value);storage.set("splash21",S);draw()},onchange:()=>save()})),
   e("button",{type:"button",class:"link destructive","aria-label":"Retirer la zone "+zoneLabel(z),onclick:()=>{S.zones=S.zones.filter(x=>x!==z);delete M.masks[z.id];if(S.active===z.id)S.active=S.zones[0]?.id||null;save();render();draw()}},"Retirer")));
 }
 $("sEnabled").checked=!!S.enabled;$("sAuto").checked=S.auto!==false;
 const local=S.method==="local";
 for(const [id,on] of [["sMethodA",!local],["sMethodB",local]]){$(id).classList.toggle("selected",on);$(id).setAttribute("aria-pressed",String(on))}
 $("sPanelA").hidden=local;$("sPanelB").hidden=!local;
 for(const b of $$("[data-tool]")){const on=b.dataset.tool===M.tool;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on))}
 $("sCustomLabel").hidden=$("sAddZone").value!=="custom";
 const ctx=window.oriaPrompt?.context?.();
 $("sPrompt").textContent=S.enabled&&S.zones.length?(ctx?.sections?.colorLine||"")+"\n\nPrompt complet envoyé :\n"+(window.oriaPrompt?.smart()||""):"Active « Utiliser ces zones dans le prompt » pour les transmettre à ComfyUI.";
 $("sEmpty").hidden=!!M.orig;$("sPng").disabled=$("sJpg").disabled=!M.orig;
 for(const [id,on] of [["sViewResult",M.view==="result"],["sViewOrig",M.view==="orig"]])$(id).classList.toggle("selected",on);
}
function maskCount(m){let n=0;for(let i=0;i<m.length;i++)if(m[i]>127)n++;return n}
function loadImageEl(img,name){
 const sc=Math.min(1,1600/Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height));
 const w=Math.max(1,Math.round((img.naturalWidth||img.width)*sc)),h=Math.max(1,Math.round((img.naturalHeight||img.height)*sc));
 const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0,w,h);
 M.w=w;M.h=h;M.orig=x.getImageData(0,0,w,h);M.masks={};M.undo=[];M.name=(name||"photo").replace(/\.[^.]+$/,"");
 const cv=$c();cv.width=w;cv.height=h;
 $("sStatus").textContent="Photo chargée : "+w+" × "+h+" px. Clique dans la zone active avec la baguette, puis corrige au pinceau ou à la gomme.";
 if(S.method!=="local"){S.method="local";storage.set("splash21",S)}
 if(!S.zones.length)addZone("eyes");
 render();draw();
}
function fromBlobOrUrl(url,name){const img=new Image();img.onload=()=>loadImageEl(img,name);img.onerror=()=>toast("Impossible de lire cette image.");img.src=url}
// ---------- Calcul du rendu ----------
function blurMask(m,r){if(!r)return m;const w=M.w,h=M.h,t=new Float32Array(w*h),o=new Uint8ClampedArray(w*h);
 for(let y=0;y<h;y++){let s=0;const row=y*w;for(let x=-r;x<=r;x++)s+=m[row+clamp(x,0,w-1)];for(let x=0;x<w;x++){t[row+x]=s/(2*r+1);s+=m[row+clamp(x+r+1,0,w-1)]-m[row+clamp(x-r,0,w-1)]}}
 for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/(2*r+1);s+=t[clamp(y+r+1,0,h-1)*w+x]-t[clamp(y-r,0,h-1)*w+x]}}return o}
function hexRgb(h){const n=parseInt(String(h).slice(1),16);return [n>>16&255,n>>8&255,n&255]}
// Mélange « couleur » : teinte et saturation de la couleur choisie, luminosité du pixel (la texture reste).
function setLum(rgb,l){const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];let d=l-lum(rgb);let c=rgb.map(v=>v+d);const L=lum(c),n=Math.min(...c),x=Math.max(...c);if(n<0)c=c.map(v=>L+(v-L)*L/(L-n));if(x>255)c=c.map(v=>L+(v-L)*(255-L)/(x-L));return c}
function oriaSplashRender(orig,w,h,zones,masks,{contrast=10,feather=2}={}){
 const d=orig.data,out=new ImageData(w,h),o=out.data,k=(100+contrast)/100;
 const prepared=zones.filter(z=>masks[z.id]).map(z=>({z,m:blurMask(masks[z.id],feather),rgb:hexRgb(z.hex),a:z.intensity/100,s:z.saturation/100}));
 for(let i=0,p=0;i<d.length;i+=4,p++){
  const r=d[i],g=d[i+1],b=d[i+2],L=.2126*r+.7152*g+.0722*b,G=clamp((L-128)*k+128,0,255);
  let R=G,Gr=G,B=G;
  for(const q of prepared){const m=q.m[p]/255*q.a;if(m<=0)continue;let c=q.z.mode==="color"?setLum(q.rgb,L):[r,g,b];c=c.map(v=>clamp(L+(v-L)*q.s,0,255));R=R*(1-m)+c[0]*m;Gr=Gr*(1-m)+c[1]*m;B=B*(1-m)+c[2]*m}
  o[i]=R;o[i+1]=Gr;o[i+2]=B;o[i+3]=d[i+3];
 }
 return out;
}
window.oriaSplashRender=oriaSplashRender;
function result(){return oriaSplashRender(M.orig,M.w,M.h,S.zones,M.masks,{contrast:Number($("sContrast").value),feather:Number($("sFeather").value)})}
function draw(){
 if(!M.orig)return;const cv=$c(),x=cv.getContext("2d");
 const img=M.view==="orig"?M.orig:result();
 if($("sShowMask").checked&&S.method==="local"&&M.view==="result"&&M.masks[S.active]){const m=M.masks[S.active],d=img.data;for(let p=0,i=0;p<m.length;p++,i+=4)if(m[p]>127&&((p%M.w+Math.floor(p/M.w))%6<2)){d[i]=d[i]*.4+0*.6;d[i+1]=d[i+1]*.4+229*.6;d[i+2]=d[i+2]*.4+255*.6}}
 x.putImageData(img,0,0);
}
// ---------- Outils de masque ----------
function activeMask(){if(!S.active)return null;if(!M.masks[S.active])M.masks[S.active]=new Uint8Array(M.w*M.h);return M.masks[S.active]}
function pushUndo(){const m=activeMask();if(!m)return;M.undo.push([S.active,m.slice()]);if(M.undo.length>12)M.undo.shift()}
function colorDist(d,i,j){const dr=d[i]-d[j],dg=d[i+1]-d[j+1],db=d[i+2]-d[j+2];return Math.sqrt(.3*dr*dr+.59*dg*dg+.11*db*db)}
// Baguette magique : pixels voisins de couleur proche du point cliqué.
function wand(x0,y0,tol,value=255){const m=activeMask();if(!m)return 0;const w=M.w,h=M.h,d=M.orig.data,seen=new Uint8Array(w*h),st=[y0*w+x0],s0=(y0*w+x0)*4;let n=0;seen[st[0]]=1;
 while(st.length){const p=st.pop();m[p]=value;n++;const x=p%w,y=(p-x)/w;for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1]){if(q<0||seen[q])continue;seen[q]=1;if(colorDist(d,q*4,s0)<=tol)st.push(q)}}return n}
// Arrière-plan : croissance depuis les bords de l'image, chaque graine gardant sa propre couleur.
function autoBackground(tol){const m=activeMask();if(!m)return 0;const w=M.w,h=M.h,d=M.orig.data,seed=new Int32Array(w*h).fill(-1),st=[];let n=0;
 const push=p=>{if(seed[p]<0){seed[p]=p;st.push(p)}};for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
 while(st.length){const p=st.pop();m[p]=255;n++;const x=p%w,y=(p-x)/w;for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1]){if(q<0||seed[q]>=0)continue;if(colorDist(d,q*4,seed[p]*4)<=tol&&colorDist(d,q*4,p*4)<=tol*.5){seed[q]=seed[p];st.push(q)}}}return n}
function paint(x0,y0,r,value){const m=activeMask();if(!m)return;const w=M.w,h=M.h;for(let y=Math.max(0,y0-r);y<=Math.min(h-1,y0+r);y++)for(let x=Math.max(0,x0-r);x<=Math.min(w-1,x0+r);x++)if((x-x0)**2+(y-y0)**2<=r*r)m[y*w+x]=value}
function canvasPoint(ev){const cv=$c(),r=cv.getBoundingClientRect();return [clamp(Math.floor((ev.clientX-r.left)/r.width*M.w),0,M.w-1),clamp(Math.floor((ev.clientY-r.top)/r.height*M.h),0,M.h-1)]}
function ensureZoneForTool(){if(!S.active){const z=addZone($("sAddZone").value==="custom"?"custom":$("sAddZone").value,{label:$("sCustomLabel").value});save();render()}}
function onDown(ev){if(!M.orig||S.method!=="local")return;ensureZoneForTool();const [x,y]=canvasPoint(ev);pushUndo();
 if(M.tool==="wand"){const n=wand(x,y,Number($("sTol").value),255);$("sStatus").textContent=n+" pixels ajoutés à « "+zoneLabel(S.zones.find(z=>z.id===S.active))+" ». Corrige au pinceau ou à la gomme si besoin.";render();draw();return}
 M.drawing=true;$c().setPointerCapture?.(ev.pointerId);paint(x,y,Math.round(Number($("sBrush").value)/2*M.w/$c().getBoundingClientRect().width),M.tool==="erase"?0:255);draw()}
function onMove(ev){if(!M.drawing)return;const [x,y]=canvasPoint(ev);paint(x,y,Math.round(Number($("sBrush").value)/2*M.w/$c().getBoundingClientRect().width),M.tool==="erase"?0:255);draw()}
function onUp(){if(M.drawing){M.drawing=false;render()}}

function init(){
 if(!$("splash"))return;
 button("sImport",()=>$("sFile").click());
 $("sFile").addEventListener("change",()=>{const f=$("sFile").files[0];$("sFile").value="";if(!f)return;M.file=f;const r=new FileReader();r.onload=()=>fromBlobOrUrl(r.result,f.name);r.readAsDataURL(f)});
 button("sUseRef",()=>{if(typeof source==="undefined"||!source||isDemo)return toast("Aucune photo de référence : choisis-en une dans Créer ou le Studio.");M.file=null;loadImageEl(source,typeof sourceName==="string"?sourceName:"reference")});
 button("sUseLast",()=>{const r=window.oriaComfy?.results?.()||[];const last=r[r.length-1];if(!last)return toast("Aucune création ComfyUI dans cette session.");M.file=null;fromBlobOrUrl(last.url,last.filename||"creation")});
 button("sAdd",()=>{const k=$("sAddZone").value;if(k==="custom"&&!$("sCustomLabel").value.trim())return toast("Donne un nom à l’objet (ex. parapluie).");const before=S.zones.length;const z=addZone(k,{label:$("sCustomLabel").value.trim()});if(S.zones.length===before&&k!=="custom")toast("La zone « "+ZONES[k]+" » existe déjà : elle est sélectionnée.");S.active=z.id;$("sCustomLabel").value="";save();render();draw()});
 $("sAddZone").addEventListener("change",render);
 $("sEnabled").addEventListener("change",()=>{S.enabled=$("sEnabled").checked;save();render()});
 $("sAuto").addEventListener("change",()=>{S.auto=$("sAuto").checked;save();render()});
 button("sMethodA",()=>{S.method="prompt";save();render();draw()});button("sMethodB",()=>{S.method="local";save();render();draw()});
 for(const b of $$("[data-tool]"))b.addEventListener("click",()=>{M.tool=b.dataset.tool;render()});
 for(const id of ["sContrast","sFeather"])$(id).addEventListener("input",draw);$("sShowMask").addEventListener("change",draw);
 button("sViewResult",()=>{M.view="result";render();draw()});button("sViewOrig",()=>{M.view="orig";render();draw()});
 button("sAutoBg",()=>{if(!M.orig)return toast("Choisis d’abord une photo.");let z=S.zones.find(x=>x.zone==="background");if(!z){z=addZone("background");save()}S.active=z.id;pushUndo();const n=autoBackground(Number($("sTol").value));$("sStatus").textContent="Arrière-plan détecté depuis les bords : "+Math.round(n/(M.w*M.h)*100)+" % de l’image. Vérifie et corrige si nécessaire.";render();draw()});
 button("sInvert",()=>{const m=activeMask();if(!m||!M.orig)return;pushUndo();for(let i=0;i<m.length;i++)m[i]=255-m[i];render();draw()});
 button("sClear",()=>{const m=activeMask();if(!m||!M.orig)return;pushUndo();m.fill(0);render();draw()});
 button("sUndo",()=>{const u=M.undo.pop();if(!u)return toast("Rien à annuler.");M.masks[u[0]]=u[1];render();draw()});
 const cv=$c();cv.addEventListener("pointerdown",onDown);cv.addEventListener("pointermove",onMove);window.addEventListener("pointerup",onUp);
 const exp=async type=>{if(!M.orig)return;const c=document.createElement("canvas");c.width=M.w;c.height=M.h;c.getContext("2d").putImageData(result(),0,0);const ext=type==="image/png"?"png":"jpg";await saveStudioPortrait(c.toDataURL(type,.95),timedName("ORIA_ColorSplash_"+M.name.replace(/[^\w-]+/g,"_").slice(0,40),ext),type);$("sStatus").textContent="Export "+ext.toUpperCase()+" enregistré (nouveau fichier). L’original est inchangé."};
 button("sPng",()=>exp("image/png"));button("sJpg",()=>exp("image/jpeg"));
 button("sGenerate",async()=>{const c=window.oriaComfy;if(!c)return toast("ComfyUI n’est pas disponible ici.");if(!S.zones.length)return toast("Ajoute au moins une zone.");S.enabled=true;S.method="prompt";save();render();$("sGenStatus").textContent="Génération en cours…";try{const r=await c.runSeries({smart:true,label:"Color Splash"});$("sGenStatus").textContent=r.images+" image(s) reçue(s). Elles sont dans Créer et Mes portraits ; « Utiliser la dernière création » pour l’affiner au masque."}catch(err){$("sGenStatus").textContent=err.message}});
 render();renderQuick($("qSplash"));
}
init();updatePrompt();
// Mise à jour quand la page est ouverte.
const g0=window.go;if(typeof g0==="function"){window.go=go=function(page,...a){const r=g0.call(this,page,...a);if(page==="splash")render();return r}}
})();
