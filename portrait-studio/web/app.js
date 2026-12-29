"use strict";
const $=id=>document.getElementById(id);
const $$=sel=>[...document.querySelectorAll(sel)];
const mobile=typeof window.ORIAAndroid!=="undefined";
const categories=["Tous","Nouveautés","Studio","Intérieur","Extérieur","Cinéma","Créatif","Noir & blanc","Néon & UV","Favoris"];
const defaults={brightness:0,contrast:0,sat:0,warmth:0,vignette:0,strength:0,angle:0,grain:0,softness:0,edgeBlur:0,zoom:100,x:0,y:0,ratio:"original",effect:"Aucun",effectIntensity:100,effect2:"Aucun",effect2Intensity:40,primary:"#ffffff",secondary:"#ffffff",rotation:0,flip:false};
let edit={...defaults},idEdit={zoom:100,x:0,y:0},selected=ORIA_PRESETS[0],source=null,sourceName="",isDemo=false,sourceGeneration=0,compare=false,renderReq=0,lang="en",reference=true,identityPrompt=false,category="Tous",quickCategory="Tous",workflow=null,pollToken=0;
let nativeSavePending=false;
let activeWorkflowId="",savedWorkflows=[];
const resultObjectUrls=new Set();
const storage={get(k,d){try{return JSON.parse(localStorage.getItem("oria."+k))??d}catch{return d}},set(k,v){try{localStorage.setItem("oria."+k,JSON.stringify(v))}catch{}},remove(k){try{localStorage.removeItem("oria."+k);return localStorage.getItem("oria."+k)===null}catch{return false}}};
let favorites=new Set(storage.get("favorites",[]));
reference=storage.get("referenceMode",false)===true;
// 2.0 : trois modes. Migration 1.9 → 2.0 : l'ancien "guidé" devient "intelligent" une seule fois ; le texte libre est conservé.
if(!storage.get("v2PromptMigrated",false)){const old=storage.get("promptMode",null);if(old!=="free")storage.set("promptMode","smart");storage.set("v2PromptMigrated",true)}
let promptMode=["smart","guided","free"].includes(storage.get("promptMode","smart"))?storage.get("promptMode","smart"):"smart",freePrompt=storage.get("freePrompt",null),freeNegative=storage.get("freeNegative",null);
function getNegative(language,opt={}){const fr=language==="fr";const st={...poseState(),...(opt.ov||{})};const pose=identityPrompt?"":oriaPoseNegative(st,fr);const excl=!fr&&opt.excl?.length?opt.excl.join(", ")+", ":"";const eyeDetail=(identityPrompt||st.eyes!=="Fermés")?(fr?"pupilles asymétriques, strabisme, yeux flous, ":"asymmetrical pupils, crossed eyes, blurry eyes, "):"";return excl+(pose?pose+", ":"")+eyeDetail+(identityPrompt?(language==="fr"?"sourire, profil, ombres, filtre, arrière-plan chargé, retouche, ":"smile, profile, shadows, filter, busy background, retouching, "):"")+(language==="fr"?frNegative:enNegative)}
function activePrompt(language){return promptMode==="free"?(freePrompt??"").trim():promptMode==="smart"?smartPrompt(language):makePrompt(language)}
function activeNegative(language){return promptMode==="free"?(freeNegative??"").trim():promptMode==="smart"?smartNegative(language):guidedNegative(language)}
function updateComfyPromptPreview(){const el=$("comfyPromptPreview");if(!el)return;el.hidden=false;el.textContent=({free:"Prompt libre envoyé tel quel : ",smart:"Prompt intelligent transmis (EN) : ",guided:"Prompt guidé transmis (EN) : "})[promptMode]+(activePrompt("en")||"(vide)")}
function changePromptMode(mode){promptMode=mode;if(mode==="free"&&freePrompt===null){freePrompt=activePromptFor("smart",lang);freeNegative=smartNegative(lang);storage.set("freePrompt",freePrompt);storage.set("freeNegative",freeNegative)}storage.set("promptMode",mode);updatePrompt()}

const toast=msg=>{let t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),3300)};
function button(id,fn){$(id).addEventListener("click",fn)}
function input(id,fn){$(id).addEventListener("input",fn)}
function fillSelect(el,list){el.replaceChildren();list.forEach(item=>{const o=document.createElement("option");o.value=Array.isArray(item)?item[0]:item;o.textContent=Array.isArray(item)?item[1]:item;el.append(o)})}
function go(page){if(mobile&&page==="comfy")page="studio";if(!$(page)||!$(page).classList.contains("page"))page="studio";$$(".page").forEach(p=>p.classList.toggle("active",p.id===page));$$("nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===page));if(page==="studio"&&studioMode==="simple")renderSimpleCards();if(page==="gallery")refreshGallery();if(page==="identity")drawIdentity();if(page==="presets")renderCatalogue();if(page==="prompts")updatePrompt();if(page==="comfy")updateComfyPromptPreview();if(page==="maintenance")refreshMaintenance();window.scrollTo({top:0,behavior:"instant"});location.hash=page}
$$("[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
window.addEventListener("hashchange",()=>{const p=location.hash.slice(1);if(p&& !$(p)?.classList.contains("active"))go(p)});
if(mobile){$("sharePrompt").hidden=false;$("galleryNav").hidden=true;$("sendToComfy").hidden=true;$("mobileAiHint").hidden=false;$("edition").textContent="MOBILE · ANDROID";$("comfyNav").hidden=true;$("comfy").remove();$("footerMode").textContent="autonome hors ligne"}
else $("footerMode").textContent="local · PRO";
const themeKey="proThemeV11";
function applyTheme(isDark){document.body.classList.toggle("dark",isDark);document.querySelector('meta[name="theme-color"]').content=isDark?"#101012":"#f3f5f8";$("theme").title=isDark?"Activer le thème clair":"Activer le thème sombre";$("theme").setAttribute("aria-label",$("theme").title);$("theme").setAttribute("aria-pressed",String(isDark));$("theme").textContent=isDark?"☀":"☾";}
applyTheme(storage.get(themeKey,"dark")==="dark");
button("theme",()=>{let isDark=!document.body.classList.contains("dark");applyTheme(isDark);storage.set(themeKey,isDark?"dark":"light")});
const editSpecs=[
["brightness","Exposition",-60,60,"%"],["contrast","Contraste",-60,80,"%"],["sat","Saturation",-100,100,"%"],["warmth","Température",-60,60,"%"],
["vignette","Vignettage",0,90,"%"],["grain","Grain argentique",0,70,"%"],["softness","Douceur générale",0,50,"%"],["edgeBlur","Flou périphérique",0,60,"%"]];
const lightSpecs=[["strength","Intensité",0,85,"%"],["angle","Direction",-180,180,"°"]];
const effectSpecs=[["effectIntensity","Intensité effet principal",0,100,"%"],["effect2Intensity","Intensité effet secondaire",0,100,"%"]];
const cropSpecs=[["zoom","Zoom",100,250,"%"],["x","Horizontal",-100,100,"%"],["y","Vertical",-100,100,"%"]];
function sliders(container,specs,state,prefix,callback){const parent=$(container);for(const [key,name,min,max,unit] of specs){const div=document.createElement("div");div.className="control";const lab=document.createElement("label");const top=document.createElement("span");top.className="range-label";const label=document.createElement("span");label.textContent=name;const out=document.createElement("output");out.id=prefix+key+"Out";out.textContent=state()[key]+unit;top.append(label,out);const slider=document.createElement("input");slider.type="range";slider.id=prefix+key;slider.min=min;slider.max=max;slider.value=state()[key];slider.setAttribute("aria-label",name);slider.addEventListener("input",()=>{state()[key]=+slider.value;out.textContent=slider.value+unit;callback()});lab.append(top,slider);div.append(lab);parent.append(div)}}
sliders("editSliders",editSpecs,()=>edit,"e",manualStudioEdit);
sliders("lightSliders",lightSpecs,()=>edit,"e",manualStudioEdit);
sliders("cropSliders",cropSpecs,()=>edit,"e",manualStudioEdit);
sliders("effectSlidersA",[effectSpecs[0]],()=>edit,"e",manualStudioEdit);
sliders("effectSlidersB",[effectSpecs[1]],()=>edit,"e",manualStudioEdit);
fillSelect($("visualEffect"),ORIA_EFFECTS.map(x=>x[0]));fillSelect($("visualEffect2"),ORIA_EFFECTS.map(x=>x[0]));
sliders("identitySliders",cropSpecs,()=>idEdit,"i",drawIdentity);
function reflectSliders(specs,state,prefix){for(const [key,,, ,unit] of specs){$(prefix+key).value=state[key];$(prefix+key+"Out").textContent=state[key]+unit}}
function reflectEdit(){reflectSliders([...editSpecs,...lightSpecs,...effectSpecs,...cropSpecs],edit,"e");$("primaryColor").value=edit.primary;$("secondaryColor").value=edit.secondary;$("visualEffect").value=edit.effect;$("visualEffect2").value=edit.effect2;$("cropRatio").value=edit.ratio;$("activePresetName").textContent=simpleStyleName();$("mobilePreset").value=selected?.id||"";schedule()}
function applyPreset(p,{switchPage=false}={}){simpleStyleId=null;selected=p;compare=false;updateCompareControl();Object.assign(edit,{brightness:p.brightness,contrast:p.contrast,sat:p.sat,warmth:0,vignette:p.vignette,grain:p.grain,strength:p.strength,primary:p.primary,secondary:p.secondary,angle:0,effect:p.effect,effectIntensity:p.effectIntensity,effect2:p.effect2,effect2Intensity:p.effect2Intensity,softness:0,edgeBlur:0});$("promptPreset").value=p.id;applyPromptPreset(p);reflectEdit();renderQuick();refreshSimpleSelection();if(switchPage)go("studio");storage.set("lastPreset",p.id)}
function filterPresets(search,cat){const q=search.toLowerCase().trim().normalize("NFD").replace(/\p{Diacritic}/gu,"");return ORIA_PRESETS.filter(p=>(cat==="Tous"||cat==="Favoris"&&favorites.has(p.id)||cat==="Nouveautés"&&p.newCollection||cat==="Noir & blanc"&&p.mode==="black"||cat==="Néon & UV"&&p.mode==="neon"||p.category===cat)&&(!q||[p.name,p.fr,p.category,p.place,p.effect].join(" ").toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu,"").includes(q)))}
function categoryButtons(target,current,handler){$(target).replaceChildren();categories.forEach(c=>{const b=document.createElement("button");b.textContent=c;b.classList.toggle("selected",c===current);b.addEventListener("click",()=>handler(c));$(target).append(b)})}
function renderQuick(){categoryButtons("quickCategories",quickCategory,c=>{quickCategory=c;renderQuick()});const q=$("studioSearch").value;const filtered=filterPresets(q,quickCategory);const list=(!q&&quickCategory!=="Favoris"?filtered.filter(p=>p.id.endsWith("-1")):filtered).slice(0,40);$("quickPresets").replaceChildren();for(const p of list){const b=document.createElement("button");b.className="quick-item"+(selected?.id===p.id?" selected":"");const sw=document.createElement("span");sw.className="swatch";sw.style.setProperty("--c1",p.primary);sw.style.setProperty("--c2",p.secondary);const tx=document.createElement("span");const strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=p.name;small.textContent=p.category;tx.append(strong,small);b.append(sw,tx);b.addEventListener("click",()=>applyPreset(p));$("quickPresets").append(b)}}
let thumbObserver=null;const thumbCache=new Map(),catalogThumbSource=new Image();catalogThumbSource.src=ORIA_DEMO;
function makeThumb(p){if(thumbCache.has(p.id))return thumbCache.get(p.id);if(!catalogThumbSource.complete||!catalogThumbSource.naturalWidth)return ORIA_DEMO;const c=canvas(220,136),cx=c.getContext("2d");drawCrop(cx,catalogThumbSource,c.width,c.height,{zoom:100,x:0,y:-35});const st={...defaults,...p};renderEffect(c,st);const url=c.toDataURL("image/jpeg",.84);thumbCache.set(p.id,url);return url}
function renderCatalogue(){categoryButtons("catalogueCategories",category,c=>{category=c;renderCatalogue()});const full=filterPresets($("catalogueSearch").value,category);const showAll=$("catalogueMode").value==="all"||$("catalogueSearch").value.trim()||category==="Favoris";const list=showAll?full:full.filter(p=>p.id.endsWith("-1"));$("resultCount").textContent=showAll?list.length+" presets":list.length+" collections · "+full.length+" presets";if(thumbObserver)thumbObserver.disconnect();thumbObserver=typeof IntersectionObserver!=="undefined"?new IntersectionObserver((entries,observer)=>{for(const entry of entries){if(entry.isIntersecting&&entry.target.isConnected){const img=entry.target,p=ORIA_PRESETS.find(p=>p.id===img.dataset.preset);if(p)img.src=makeThumb(p);observer.unobserve(img)}}},{rootMargin:"160px"}):null;const grid=$("catalogue");grid.replaceChildren();for(const p of list){const card=document.createElement("article");card.className="preset-card";const art=document.createElement("div");art.className="preset-art";art.style.setProperty("--c1",p.primary);art.style.setProperty("--c2",p.secondary);const img=document.createElement("img");img.src=thumbCache.get(p.id)||ORIA_DEMO;img.alt="Aperçu du traitement "+p.name;img.loading="lazy";img.dataset.preset=p.id;img.onerror=()=>img.remove();const fav=document.createElement("button");fav.className="favorite"+(favorites.has(p.id)?" on":"");fav.textContent=favorites.has(p.id)?"★":"☆";fav.title="Favori";fav.setAttribute("aria-label","Favori "+p.name);fav.addEventListener("click",()=>{favorites.has(p.id)?favorites.delete(p.id):favorites.add(p.id);storage.set("favorites",[...favorites]);if(category==="Favoris")renderCatalogue();else{fav.classList.toggle("on",favorites.has(p.id));fav.textContent=favorites.has(p.id)?"★":"☆"}renderQuick()});art.append(img,fav);const body=document.createElement("div");body.className="preset-body";const h=document.createElement("h3");h.textContent=p.name;const desc=document.createElement("p");desc.textContent=p.fr;const actions=document.createElement("div");actions.className="actions";const a=document.createElement("button");a.className="primary";a.textContent="Appliquer";a.onclick=()=>applyPreset(p,{switchPage:true});const b=document.createElement("button");b.className="secondary";b.textContent="Prompt";b.onclick=()=>{applyPreset(p);go("prompts")};actions.append(a,b);body.append(h,desc,actions);card.append(art,body);grid.append(card);if(thumbObserver)thumbObserver.observe(img);else if(!thumbCache.has(p.id))img.src=makeThumb(p)}if(!list.length){const p=document.createElement("p");p.textContent="Aucun résultat. Change le filtre ou ajoute des favoris.";grid.append(p)}}
input("studioSearch",renderQuick);input("catalogueSearch",renderCatalogue);$("catalogueMode").addEventListener("change",renderCatalogue);
button("surprisePreset",()=>applyPreset(ORIA_PRESETS[Math.floor(Math.random()*ORIA_PRESETS.length)],{switchPage:true}));
for(const [id,key] of [["primaryColor","primary"],["secondaryColor","secondary"],["visualEffect","effect"],["visualEffect2","effect2"],["cropRatio","ratio"]])input(id,()=>{edit[key]=$(id).value;manualStudioEdit()});
button("resetEdit",()=>{edit={...defaults};selected=null;simpleStyleId=null;reflectEdit();renderQuick()});
button("rotateLeft",()=>{edit.rotation=(edit.rotation+270)%360;manualStudioEdit()});button("rotateRight",()=>{edit.rotation=(edit.rotation+90)%360;manualStudioEdit()});button("flip",()=>{edit.flip=!edit.flip;manualStudioEdit()});
$$("[data-import]").forEach(b=>b.onclick=()=>$("photoFile").click());
button("cameraBtn",()=>mobile?ORIAAndroid.takePhoto():$("cameraFile").click());
function loadImage(url,name,demo=false){const gen=++sourceGeneration;return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{if(gen!==sourceGeneration){resolve(false);return}source=img;sourceName=name;isDemo=demo;resetSimplePreviewCache();if(studioMode==="simple"&&!demo){edit={...defaults};selected=null;simpleStyleId="original";compare=false;updateCompareControl();renderQuick()}edit.rotation=0;edit.flip=false;edit.zoom=100;edit.x=edit.y=0;idEdit={zoom:100,x:0,y:0};$("fileName").textContent=name;$("emptyPhoto").style.display="none";reflectSliders(cropSpecs,idEdit,"i");reflectEdit();drawIdentity();if(studioMode==="simple")renderSimpleCards();resolve(true)};img.onerror=()=>{if(gen===sourceGeneration)toast("Impossible de lire cette image.");reject(new Error("image decode"))};img.src=url})}
function chooseFile(f){if(!f)return;const reader=new FileReader();reader.onload=()=>loadImage(reader.result,f.name).catch(()=>{});reader.onerror=()=>toast("Lecture impossible");reader.readAsDataURL(f)}
for(const id of ["photoFile","cameraFile"])$(id).addEventListener("change",()=>{chooseFile($(id).files[0]);$(id).value=""});
window.oriaCameraResult=(b64,name)=>loadImage("data:image/jpeg;base64,"+b64,name||"Photo appareil").catch(()=>{});
button("sampleBtn",()=>loadImage(ORIA_DEMO,"Photo de démonstration",true).catch(()=>toast("La démonstration n'est pas disponible.")));
const zone=$("previewZone");zone.addEventListener("dragover",e=>e.preventDefault());zone.addEventListener("drop",e=>{e.preventDefault();chooseFile(e.dataTransfer?.files[0])});
button("compareBtn",()=>{compare=!compare;updateCompareControl();schedule()});input("comparePosition",schedule);
function canvas(w,h){let c=document.createElement("canvas");c.width=w;c.height=h;return c}
function dims(img,ratio,max,rot){let iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;if(rot%180!==0)[iw,ih]=[ih,iw];let r=iw/ih;if(ratio!=="original"){const [a,b]=ratio.split(":").map(Number);r=a/b}let w=iw,h=ih;if(w/h>r)w=h*r;else h=w/r;let factor=Math.min(1,max/Math.max(w,h));return [Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor))]}
function oriented(img,rotation,flip){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;const max=4096,scale=Math.min(1,max/Math.max(iw,ih));const w=Math.round(iw*scale),h=Math.round(ih*scale),quarter=rotation%180!==0;const c=canvas(quarter?h:w,quarter?w:h);const cx=c.getContext("2d");cx.translate(c.width/2,c.height/2);cx.rotate(rotation*Math.PI/180);cx.scale(flip?-1:1,1);cx.drawImage(img,-w/2,-h/2,w,h);return c}
function drawCrop(cx,img,w,h,s){const iw=img.width,ih=img.height,scale=Math.max(w/iw,h/ih)*(s.zoom/100),dw=iw*scale,dh=ih*scale;const dx=(w-dw)/2+(s.x/100)*Math.max(0,(dw-w)/2),dy=(h-dh)/2+(s.y/100)*Math.max(0,(dh-h)/2);cx.drawImage(img,dx,dy,dw,dh)}
let cacheOrient=null;
function getOriented(rotation=0,flip=false){if(!cacheOrient||cacheOrient.source!==source||cacheOrient.rotation!==rotation||cacheOrient.flip!==flip){cacheOrient={source,rotation,flip,img:oriented(source,rotation,flip)}}return cacheOrient.img}
function baseImage(w,h,s,original=false){const c=canvas(w,h);const cx=c.getContext("2d");cx.fillStyle="#fff";cx.fillRect(0,0,w,h);drawCrop(cx,getOriented(original?0:s.rotation,original?false:s.flip),w,h,s);return c}
function rgba(hex,a){const h=hex.replace("#","");return "rgba("+parseInt(h.slice(0,2),16)+","+parseInt(h.slice(2,4),16)+","+parseInt(h.slice(4,6),16)+","+a+")"}
function randomSeed(i){let n=Math.imul(i+1, 0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967295}
function colorAdjust(c,s){const cx=c.getContext("2d",{willReadFrequently:true});const im=cx.getImageData(0,0,c.width,c.height),d=im.data;const brightness=s.brightness*1.65,contrast=(100+s.contrast)/100,sat=(100+s.sat)/100,warm=s.warmth*.65,grain=s.grain*.65;
for(let i=0;i<d.length;i+=4){let r=d[i],g=d[i+1],b=d[i+2];const lum=r*.2126+g*.7152+b*.0722;const noise=grain?(randomSeed(i/4)-.5)*grain:0;r=(lum+(r-lum)*sat-128)*contrast+128+brightness+warm+noise;g=(lum+(g-lum)*sat-128)*contrast+128+brightness+noise;b=(lum+(b-lum)*sat-128)*contrast+128+brightness-warm+noise;d[i]=r;d[i+1]=g;d[i+2]=b}cx.putImageData(im,0,0)}
function renderEffect(c,s){const w=c.width,h=c.height,cx=c.getContext("2d");const dim=Math.max(w,h);if(s.softness>0&&"filter" in cx){const layer=canvas(w,h),lc=layer.getContext("2d");lc.filter="blur("+(dim/800*s.softness/16)+"px)";lc.drawImage(c,0,0);cx.globalAlpha=s.softness/100;cx.drawImage(layer,0,0);cx.globalAlpha=1}
if(s.edgeBlur>0&&"filter" in cx){const layer=canvas(w,h),lc=layer.getContext("2d");lc.filter="blur("+(dim/800*s.edgeBlur/4)+"px)";lc.drawImage(c,0,0);lc.filter="none";lc.globalCompositeOperation="destination-in";const m=lc.createRadialGradient(w/2,h*.45,Math.min(w,h)*.15,w/2,h*.47,Math.max(w,h)*.64);m.addColorStop(0,"#0000");m.addColorStop(.55,"#0000");m.addColorStop(1,"#000");lc.fillStyle=m;lc.fillRect(0,0,w,h);cx.drawImage(layer,0,0)}
colorAdjust(c,s);
if(s.strength>0){const a=s.angle*Math.PI/180,x=Math.cos(a)*w*.55,y=Math.sin(a)*h*.55,g=cx.createLinearGradient(w/2-x,h/2-y,w/2+x,h/2+y),v=s.strength/100;g.addColorStop(0,rgba(s.primary,v*.8));g.addColorStop(.48,rgba(s.primary,v*.06));g.addColorStop(.52,rgba(s.secondary,v*.06));g.addColorStop(1,rgba(s.secondary,v*.8));cx.globalCompositeOperation="soft-light";cx.fillStyle=g;cx.fillRect(0,0,w,h);cx.globalCompositeOperation="source-over";cx.globalAlpha=v*.13;cx.fillRect(0,0,w,h);cx.globalAlpha=1}
renderPhotoOverlay(c,s.effect,s.effectIntensity,s);renderPhotoOverlay(c,s.effect2,s.effect2Intensity,s);
if(s.vignette){const g=cx.createRadialGradient(w/2,h*.47,Math.min(w,h)*.22,w/2,h*.47,Math.hypot(w,h)*.53);g.addColorStop(0,"#0000");g.addColorStop(.42,"#0000");g.addColorStop(1,"rgba(0,0,0,"+s.vignette/100+")");cx.fillStyle=g;cx.fillRect(0,0,w,h)}return c}
function processed(max){const [w,h]=dims(source,edit.ratio,max,edit.rotation),base=baseImage(w,h,edit);return renderEffect(base,edit)}
function schedule(){if(source){storage.set("editDraft",{version:1,preset:selected?.id||null,simpleStyle:simpleStyleId,edit})}if(renderReq)cancelAnimationFrame(renderReq);renderReq=requestAnimationFrame(()=>{renderReq=0;drawPreview()})}
function drawPreview(){if(!source)return;const max=window.innerWidth<641?850:1100;const c=processed(max),dest=$("preview");dest.width=c.width;dest.height=c.height;const ctx=dest.getContext("2d");ctx.drawImage(c,0,0);if(compare){const w=studioMode==="simple"?c.width:c.width*+$("comparePosition").value/100;const b=baseImage(c.width,c.height,edit);ctx.save();ctx.beginPath();ctx.rect(0,0,w,c.height);ctx.clip();ctx.drawImage(b,0,0);ctx.restore();if(studioMode==="expert"){ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(w,0);ctx.lineTo(w,c.height);ctx.stroke()}}const mini=$("miniPreview"),scale=Math.min(1,140/Math.max(dest.width,dest.height));mini.width=Math.max(1,Math.round(dest.width*scale));mini.height=Math.max(1,Math.round(dest.height*scale));mini.getContext("2d").drawImage(dest,0,0,mini.width,mini.height);const [w,h]=dims(source,edit.ratio,studioMode==="simple"?4096:(+$("exportSize").value||4096),edit.rotation);$("photoDimensions").textContent=w+" × "+h+" pixels · traitement local"}
input("exportSize",schedule);
function drawIdentity(){if(!source)return;const dest=$("identityCanvas");const c=baseImage(413,531,idEdit,true);dest.getContext("2d").clearRect(0,0,413,531);dest.getContext("2d").drawImage(c,0,0)}
button("resetIdentity",()=>{idEdit={zoom:100,x:0,y:0};reflectSliders(cropSpecs,idEdit,"i");drawIdentity()});input("guideToggle",()=>$("idGuide").style.display=$("guideToggle").checked?"block":"none");
function timedName(prefix,ext){return prefix+"_"+new Date().toISOString().replace(/[:.]/g,"-").slice(0,19)+"."+ext}
function bytesBase64(bytes){let s="";for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s)}
function withDpi(jpg,dpi){const bytes=Uint8Array.from(atob(jpg.split(",")[1]),c=>c.charCodeAt(0));let offset=2;while(offset+16<bytes.length&&bytes[offset]===255){const marker=bytes[offset+1],size=bytes[offset+2]*256+bytes[offset+3];if(marker===224&&String.fromCharCode(...bytes.slice(offset+4,offset+9))==="JFIF\0"){bytes[offset+11]=1;bytes[offset+12]=dpi>>8;bytes[offset+13]=dpi&255;bytes[offset+14]=dpi>>8;bytes[offset+15]=dpi&255;return "data:image/jpeg;base64,"+bytesBase64(bytes)}if(marker===218||size<2)break;offset+=size+2}
const header=Uint8Array.from([255,224,0,16,74,70,73,70,0,1,1,1,dpi>>8,dpi&255,dpi>>8,dpi&255,0,0]);const out=new Uint8Array(bytes.length+header.length);out.set(bytes.slice(0,2));out.set(header,2);out.set(bytes.slice(2),2+header.length);return "data:image/jpeg;base64,"+bytesBase64(out)}
function download(data,name,type){if(mobile){if(nativeSavePending){toast("Un export est déjà en cours.");return}nativeSavePending=true;try{ORIAAndroid.saveFile(name,type,data.split(",")[1])}catch(e){nativeSavePending=false;toast("Export impossible : "+e.message)}return}const a=document.createElement("a");a.href=data;a.download=name;document.body.appendChild(a);a.click();a.remove();toast("Fichier exporté : "+name)}
window.oriaSaveResult=(ok,msg)=>{nativeSavePending=false;toast(msg|| (ok?"Export terminé":"Export impossible"))};
function textData(txt){return "data:text/plain;base64,"+bytesBase64(new TextEncoder().encode(txt))}
function copyText(text){if(mobile){ORIAAndroid.copyText(text);toast("Copié dans le presse-papiers");return}if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(text).then(()=>toast("Copié dans le presse-papiers")).catch(()=>legacyCopy(text));else legacyCopy(text)}
function legacyCopy(text){const t=document.createElement("textarea");t.value=text;t.style.position="fixed";t.style.opacity="0";document.body.append(t);t.select();try{if(document.execCommand("copy"))toast("Copié dans le presse-papiers");else toast("Sélectionne le prompt et copie-le.")}finally{t.remove()}}
button("exportTop",async()=>{if(!source)return toast("Importe d'abord une photo.");$("exportTop").disabled=true;try{const size=studioMode==="simple"?"original":$("exportSize").value,format=studioMode==="simple"?"image/png":$("exportFormat").value,quality=+$("exportQuality").value;const c=processed(size==="original"?4096:+size),data=c.toDataURL(format,quality),actual=data.split(";")[0].slice(5);const ext=actual==="image/png"?"png":actual==="image/webp"?"webp":"jpg";await saveStudioPortrait(data,timedName("ORIA_Portrait",ext),actual)}catch(e){toast("Export impossible : "+e.message)}finally{$("exportTop").disabled=false}});
function exportIdentity(sheet){if(!source||isDemo)return toast("Importe une vraie photo pour le mode identité.");try{const p=baseImage(413,531,idEdit,true);let c=p;if(sheet){c=canvas(1181,1772);const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);for(let y=0;y<3;y++)for(let x=0;x<2;x++)ctx.drawImage(p,Math.round((1181-2*413-24)/2)+x*437,Math.round((1772-3*531-24)/2)+y*543)}const data=withDpi(c.toDataURL("image/jpeg",.98),300);download(data,timedName(sheet?"ORIA_Identite_Planche_10x15":"ORIA_Identite_35x45","jpg"),"image/jpeg")}catch(e){toast("Export impossible : "+e.message)}}
button("exportIdentity",()=>exportIdentity(false));button("exportSheet",()=>exportIdentity(true));
button("saveRecipe",()=>download(textData(JSON.stringify({version:1,preset:selected?.id||null,simpleStyle:simpleStyleId,edit},null,2)),timedName("ORIA_Reglages","json"),"application/json"));
button("recipeImport",()=>$("recipeFile").click());$("recipeFile").addEventListener("change",async()=>{try{const f=$("recipeFile").files[0];if(!f)return;const d=JSON.parse(await f.text());if(d.version!==1||!d.edit||typeof d.edit!=="object")throw new Error("Format inconnu");const safe={...defaults};for(const [k,,min,max] of [...editSpecs,...lightSpecs,...effectSpecs,...cropSpecs])if(Number.isFinite(d.edit[k]))safe[k]=clamp(d.edit[k],min,max);for(const k of ["primary","secondary"])if(/^#[0-9a-f]{6}$/i.test(d.edit[k]))safe[k]=d.edit[k];if([...$("cropRatio").options].some(o=>o.value===d.edit.ratio))safe.ratio=d.edit.ratio;if([...$("visualEffect").options].some(o=>o.value===d.edit.effect))safe.effect=d.edit.effect;if([...$("visualEffect2").options].some(o=>o.value===d.edit.effect2))safe.effect2=d.edit.effect2;if([0,90,180,270].includes(d.edit.rotation))safe.rotation=d.edit.rotation;safe.flip=d.edit.flip===true;selected=ORIA_PRESETS.find(p=>p.id===d.preset)||null;simpleStyleId=(d.simpleStyle==="original"||SIMPLE_STYLES.some(s=>s.id===d.simpleStyle))?d.simpleStyle:null;edit=safe;reflectEdit();renderQuick();if(studioMode==="simple"&&source)renderSimpleCards();toast("Réglages importés")}catch(e){toast("Réglages invalides : "+e.message)}finally{$("recipeFile").value=""}});
const fields=[
["origin","Origine du sujet fictif",Object.entries(ORIA_APPEARANCE.ORIGINS)],
["eyeColor","Couleur des iris",Object.entries(ORIA_APPEARANCE.EYE_COLORS).map(([k,v])=>[k,v[0]])],
["skinFinish","Finition de la peau",Object.entries(ORIA_APPEARANCE.SKIN_FINISH)],
["skinIntensity","Intensité de la finition",Object.entries(ORIA_APPEARANCE.SKIN_INTENSITY)],
["eyeIntensity","Intensité des iris",Object.entries(ORIA_APPEARANCE.EYE_INTENSITY)],
["ageGroup","Âge du sujet fictif",Object.keys(ORIA_APPEARANCE.AGE_GROUPS).map(k=>[k,k])],
["ageExact","Âge précis",[["Libre",""],...Array.from({length:101},(_,i)=>[String(i),i+" ans"])]],
["place","Environnement",[["Studio professionnel","professional photography studio"],["Studio maison","simple home studio"],["Intérieur intimiste","intimate indoor setting"],["Fenêtre","beside a window"],["Parc","outdoor park"],["Forêt","forest setting"],["Plage","seaside setting"],["Montagne","mountain setting"],["Désert","desert setting at sunset"],["Ville nocturne","nighttime city street"],["Fond noir","seamless black background"],["Fond gris","plain grey background"]]],
["light","Éclairage",[["Éclairage sculpté","sculpted directional tungsten lighting"],["Rembrandt","Rembrandt lighting"],["Softbox","large diffused softbox"],["Papillon","butterfly lighting"],["Split","split lighting"],["Contre-jour","backlighting with rim light"],["Lumière réfléchie","bounced soft light"],["Lumière naturelle","natural daylight"],["Lumière filtrée","dappled filtered light"],["Tamisée","dim soft lighting"],["Projection","projected patterned light"],["Lumière UV","blacklight-inspired ultraviolet light"],["Clamshell","clamshell beauty lighting"]]],
["frame","Cadrage",ORIA_FRAMES.map(f=>f.slice(0,2))],
["orientation","Orientation du visage",[["De face","frontal facial orientation, no sideways rotation"],["Trois quarts","three-quarter face angle"],["Profil gauche","left-facing side profile"],["Profil droit","right-facing side profile"]]],
["expression","Expression",[["Naturelle","natural relaxed expression"],["Neutre","neutral expression"],["Intense","intense facial expression"],["Sourire discret","subtle natural smile"],["Joyeuse","joyful expression"],["Mélancolique","melancholic expression"],["Mystérieuse","enigmatic expression"],["Paisible","peaceful introspective expression"],["Sérieuse","serious expression"]]],
["gaze","Direction du regard",[["Libre",""],["Objectif","looking directly into the camera"],["Hors champ","looking off camera"],["Vers le haut","looking upward"],["Vers le bas","looking downward"],["À gauche","looking to the left"],["À droite","looking to the right"]]],
["lens","Objectif",[["35mm","35mm lens"],["50mm","50mm lens"],["85mm","85mm portrait lens"],["105mm","105mm portrait lens"],["135mm","135mm telephoto lens"]]],
["aperture","Ouverture",[["f/1.4","f/1.4, creamy shallow depth of field"],["f/2","f/2, soft bokeh"],["f/2.8","f/2.8, controlled depth of field"],["f/4","f/4, balanced sharpness"],["f/8","f/8, deep facial sharpness"]]],
["primary","Lumière principale",[["Neutre","neutral white light"],["Monochrome","monochrome black and white"],["Ambre","warm amber light"],["Bleu électrique","electric blue light"],["Magenta","magenta light"],["Cyan","cyan light"],["Violet UV","ultraviolet violet light"],["Rouge","deep red light"],["Vert","emerald green light"],["Or","golden light"],["Rose","soft rose light"]]],
["secondary","Lumière secondaire",[["Aucune",""],["Neutre","neutral fill light"],["Ambre","warm amber rim light"],["Bleu électrique","electric blue rim light"],["Magenta","magenta rim light"],["Cyan","cyan rim light"],["Violet UV","violet accent light"],["Rouge","red accent light"],["Vert","green accent light"],["Or","golden rim light"],["Rose","soft rose accent"]]],
["effect","Effet principal",ORIA_EFFECTS],
["effect2","Effet secondaire",ORIA_EFFECTS],
["skin","Peau",[["Naturelle","natural unretouched skin texture, realistic pores"],["Douce","subtle natural skin smoothing, preserved texture"],["Éditoriale","refined editorial skin texture, no plastic effect"]]],
["hair","Coupe",[["Préserver","preserve the existing hairstyle"],["Court","short hair"],["Mi-longs","shoulder-length hair"],["Long","long flowing hair"],["Crête courte","short mohawk with shaved sides"],["Crête longue","tall long mohawk with shaved sides"],["Rasé","buzz-cut shaved hair"],["Crâne chauve","completely bald clean-shaven head"],["Dégradé","skin fade haircut with short sides"],["Coupe asymétrique","asymmetrical haircut"],["Tresses","braided hair"],["Dreadlocks","dreadlocks"],["Ondulé","wavy hair"],["Bouclé","curly hair"],["Attaché","tied-back hair"],["Coiffé en arrière","slicked-back hair"],["Frange","hair with bangs"],["Au naturel","natural hairstyle"],...Object.keys(ORIA_HAIR.HAIR_STYLE).slice(Object.keys(ORIA_HAIR.HAIR_STYLE).indexOf("Crâne rasé + mèche unique"),-1).map(k=>[k,ORIA_HAIR.HAIR_STYLE[k]]),["Personnalisée",""]]],
["hairTexture","Texture",Object.keys(ORIA_HAIR.HAIR_TEXTURE).map(k=>[k,ORIA_HAIR.HAIR_TEXTURE[k]])],
["hairColor","Couleur des cheveux",Object.keys(ORIA_HAIR.HAIR_COLOR).map(k=>[k,ORIA_HAIR.HAIR_COLOR[k][0]])],
["hairHighlights","Mèches",Object.keys(ORIA_HAIR.HAIR_HIGHLIGHT).map(k=>[k,ORIA_HAIR.HAIR_HIGHLIGHT[k]])],
["hairOmbre","Dégradé de couleur",Object.keys(ORIA_HAIR.HAIR_OMBRE).map(k=>[k,ORIA_HAIR.HAIR_OMBRE[k]])],
["lockPosition","Position de la mèche",Object.entries(ORIA_HAIR.LOCK_POS)],
["lockLength","Longueur de la mèche",[["Longue",""],...Object.entries(ORIA_HAIR.LOCK_LEN).filter(([k])=>k!=="Longue")]],
["lockColor","Couleur de la mèche",Object.keys(ORIA_HAIR.HAIR_COLOR).map(k=>[k,ORIA_HAIR.HAIR_COLOR[k][0]])],
["ratio","Format",Object.keys(ORIA_RATIOS).map(r=>[r,r+" composition"])]
];
fields.push(...ORIA_POSE_FIELDS);
let guideReady=false,customSize=false,translated=null;
const poseIds=["head","eyes","gaze","orientation","expression","body","camera","mouth","frame"];
const APPEARANCE_IDS=["origin","eyeColor","skinFinish","skinIntensity","eyeIntensity","ageGroup","ageExact"];
const HAIR_IDS=["hair","hairTexture","hairColor","hairHighlights","hairOmbre","lockPosition","lockLength","lockColor"];
// 2.1 : réglages complémentaires de la coiffure (texte libre et couleurs du sélecteur).
function hairExtra(){return {custom:$("hairCustom")?.value||"",color1:$("hairColor1")?.value||"#d01c1c",color2:$("hairColor2")?.value||"#1f6bff"}}
function hairMenus(){const h={...hairExtra()};for(const id of HAIR_IDS)h[id]=$("p_"+id)?.value;return h}
for(const [id,title,opts] of fields){const label=document.createElement("label");label.textContent=title;const sel=document.createElement("select");sel.id="p_"+id;fillSelect(sel,opts.map(o=>o[0]));sel.addEventListener("change",()=>{identityPrompt=false;if(id==="frame"){const f=ORIA_FRAMES.find(x=>x[0]===sel.value);if(f){setField("ratio",f[2]);if(sel.value==="Profil")setField("orientation","Profil gauche");refreshSize(true)}}if(id==="ratio")refreshSize(true);if(id==="eyeColor")window.oriaSplash?.syncEyeMenu(sel.value);if(id==="orientation"&&val("frame")==="Profil"&&!sel.value.startsWith("Profil"))setField("frame","Tête et épaules");updatePrompt()});label.append(sel);(poseIds.includes(id)?$("poseFields"):id==="ratio"?$("sizeFields"):HAIR_IDS.includes(id)?$("hairFields"):APPEARANCE_IDS.includes(id)||id==="skin"?$("appearanceFields"):$("promptFields")).append(label)}
const newSelect=(id,label,options)=>{const l=document.createElement("label");l.textContent=label;const e=document.createElement("select");e.id=id;fillSelect(e,options);l.append(e);$("sizeFields").append(l);return e};
const qualitySelect=newSelect("sizeQuality","Qualité",ORIA_RES_LABELS.map((x,i)=>[String(i),x]));
qualitySelect.value="1";
const alignSelect=newSelect("sizeAlignment","Alignement des pixels",[["1","Dimensions exactes"],["8","Multiple de 8"],["16","Multiple de 16"],["32","Multiple de 32"],["64","Multiple de 64"]]);
function readSize(){return [Number($("genWidth").value),Number($("genHeight").value)]}
function displayRatio(w,h){const r=val("ratio"),[a,b]=r.split(":").map(Number);return w*b===h*a?r:oriaRatio(w,h)}
function validSize(w,h){return [w,h].every(n=>Number.isInteger(n)&&n>=64&&n<=4096)}
function setRecommendedSize(){const [w,h]=oriaSize(val("ratio"),Number(qualitySelect.value),Number(alignSelect.value));$("genWidth").value=w;$("genHeight").value=h;customSize=false}
function refreshSize(reset=false){if(reset)setRecommendedSize();updateSizeUI()}
function updateSizeUI(){
 const [w,h]=readSize(),ok=validSize(w,h),align=Number(alignSelect.value),bad=!ok||(align>1&&(w%align||h%align));
 $("copySize").disabled=!ok;$("copySize").textContent=ok?"Copier "+w+" × "+h:"Dimensions invalides";
 const target=val("ratio"),ratio=ok?displayRatio(w,h):"–",pixels=ok?(w*h/1e6).toFixed(2):"–";
 const aligned=ok?[8,16,32,64].filter(n=>w%n===0&&h%n===0):[];
 $("sizeHint").textContent=ok?((customSize?"Personnalisé":"Conseillé")+" · "+ratio+" · "+pixels+" Mpx. "+(aligned.length?"Multiples compatibles : "+aligned.join(", ")+". ":"Dimensions non multiples de 8. ")+(ratio!==target?"Proportions ajustées par rapport à "+target+". ":"")+(bad?"Le multiple sélectionné n’est pas respecté. ":"")+(w*h>1600000?"Haute résolution : attention à la VRAM.":"Vérifie les contraintes de ton modèle.")):"Entre deux nombres entiers de 64 à 4096 pixels.";
 $("sizeHint").classList.toggle("warning",!!bad||ok&&w*h>1600000);
 if($("comfySizeText"))$("comfySizeText").textContent=ok?w+" × "+h+" px · "+ratio:"Dimensions invalides";
}
function poseState(){return Object.fromEntries(poseIds.map(id=>[id,val(id)]))}
function refreshPoseUI(){
 const closed=val("eyes")==="Fermés",profile=val("orientation").startsWith("Profil"),head=val("head"),direct=val("gaze")==="Objectif";
 $("p_gaze").disabled=closed;const hints=[];
 if(closed)hints.push("Yeux fermés : le regard est neutralisé, les paupières fermées sont prioritaires.");
 if(!closed&&direct&&(profile||head==="Tête basse"))hints.push("Regard objectif ignoré : incompatible avec cette pose.");
 if(val("mouth")==="Fermée"&&["Joyeuse","Sourire discret"].includes(val("expression")))hints.push("Bouche fermée prioritaire sur le sourire.");
 if(closed&&/\b(open eyes|eyes open|looking at camera|direct eye contact|yeux ouverts|regard objectif|regard caméra)\b/i.test($("subject").value+" "+$("extra").value+" "+(translated?translated.subject+" "+translated.extra:"")))hints.push("Attention : ta description libre semble contredire les yeux fermés. Corrige le texte libre si nécessaire.");
 if(identityPrompt)hints.push("Le mode identité remplace les réglages de pose.");
 $("poseHint").textContent=hints.join(" ")||"Les réglages de pose précèdent les effets et l’éclairage dans le prompt.";
 $("poseHint").classList.toggle("warning",hints.length>0);
 for(const b of $$("[data-frame]")){const yes=b.dataset.frame===val("frame");b.classList.toggle("selected",yes);b.setAttribute("aria-pressed",String(yes))}
 updateSizeUI();
}
function snapshotGuide(){return {fields:Object.fromEntries(fields.map(([id])=>[id,val(id)])),model:$("promptModel").value,preset:$("promptPreset").value,subject:$("subject").value,extra:$("extra").value,reference,quality:qualitySelect.value,alignment:alignSelect.value,size:readSize(),customSize,hairExtra:hairExtra()}}
function saveGuideDraft(){storage.set("guideDraft19",snapshotGuide())}
function restoreGuide(d){
 if(!d||typeof d!=="object")return;
 for(const [id,,opts]of fields){if(d.fields?.[id])setField(id,d.fields[id]);else if(APPEARANCE_IDS.includes(id))setField(id,opts[0][0])}
 for(const [id,value] of [["promptModel",d.model],["promptPreset",d.preset],["sizeQuality",d.quality],["sizeAlignment",d.alignment]]){if([...$(id).options].some(o=>o.value===value))$(id).value=value}
 $("subject").value=typeof d.subject==="string"?d.subject:"";$("extra").value=typeof d.extra==="string"?d.extra:"";
 if(typeof d.reference==="boolean"){reference=d.reference;storage.set("referenceMode",reference);$$("[data-ref]").forEach(b=>b.classList.toggle("selected",(b.dataset.ref==="yes")===reference))}
 if(Array.isArray(d.size)&&validSize(...d.size)){$("genWidth").value=d.size[0];$("genHeight").value=d.size[1];customSize=!!d.customSize}else setRecommendedSize();
 if(d.hairExtra&&typeof d.hairExtra==="object"){for(const [k,id] of [["custom","hairCustom"],["color1","hairColor1"],["color2","hairColor2"]])if(typeof d.hairExtra[k]==="string"&&$(id))$(id).value=d.hairExtra[k]}
 translated=null;$("translationPreview").hidden=true;$("translationStatus").textContent="";identityPrompt=false;
}
function restoreGuideDraft(){const d=storage.get("guideDraft19",null);if(d)restoreGuide(d);else setRecommendedSize()}
for(const [name,en,ratio,scale] of ORIA_FRAMES){
 if(name==="Profil")continue;
 const b=document.createElement("button");b.type="button";b.className="frame-choice";b.dataset.frame=name;b.setAttribute("aria-pressed","false");
 const art=document.createElement("span");art.setAttribute("aria-hidden","true");art.className="frame-mini"+(name==="Moitié du visage"?" half":"")+(["16:9","21:9"].includes(ratio)?" wide":"");
 const figure=document.createElement("span");figure.className="figure";figure.style.setProperty("--person-scale",String(name==="Moitié du visage"?4.2:({ "Très gros plan":4.5,"Gros plan visage":3.1,"Tête et épaules":2.4,"Portrait buste":1.65,"Plan taille":1.22,"Plan américain":.95,"Plein pied":.78,"Plan large":.48,"Cinéma":.38}[name]||1)));art.append(figure);b.append(art,document.createTextNode(name));$("frameChoices").append(b);
 b.onclick=()=>{setField("frame",name);setField("ratio",ratio);identityPrompt=false;refreshSize(true);updatePrompt()};
}
for(const el of [qualitySelect,alignSelect])el.addEventListener("change",()=>{refreshSize(true);updatePrompt()});
for(const id of ["genWidth","genHeight"])input(id,()=>{customSize=true;updatePrompt()});
button("resetSize",()=>{refreshSize(true);updatePrompt()});
button("copySize",()=>{const [w,h]=readSize();if(validSize(w,h))copyText(w+" × "+h)});
button("closedEyesPreset",()=>{identityPrompt=false;if(promptMode==="free")changePromptMode("smart");$("promptPreset").value=ORIA_PRESETS.find(p=>p.collection==="Noir Absolu")?.id||ORIA_PRESETS[0].id;for(const [id,v] of Object.entries({head:"Tête basse",eyes:"Fermés",gaze:"Libre",orientation:"De face",body:"Épaules de face",camera:"À hauteur des yeux",expression:"Paisible",mouth:"Fermée",frame:"Tête et épaules",ratio:"4:5",place:"Fond noir",light:"Éclairage sculpté",primary:"Monochrome",secondary:"Aucune",lens:"85mm",aperture:"f/2.8",effect:"Aucun",effect2:"Aucun"}))setField(id,v);qualitySelect.value="1";alignSelect.value="1";refreshSize(true);updatePrompt();toast("Pose tête basse, yeux fermés prête.")});
let poseFavorites=storage.get("poseFavorites19",[]);if(!Array.isArray(poseFavorites))poseFavorites=[];
function showPoseFavorites(){fillSelect($("poseFavorites"),[["","Choisir une composition…"],...poseFavorites.map(f=>[f.id,f.name])])}
showPoseFavorites();
button("savePose",()=>{const name=$("poseName").value.trim();if(!name)return toast("Donne un nom à ta composition.");const old=poseFavorites.find(f=>f.name===name);if(old&&!confirm("Remplacer la composition "+name+" ?"))return;const entry={id:old?.id||("p"+Date.now()),name,draft:snapshotGuide()};poseFavorites=poseFavorites.filter(f=>f.id!==entry.id);poseFavorites.push(entry);storage.set("poseFavorites19",poseFavorites);showPoseFavorites();$("poseFavorites").value=entry.id;toast("Composition enregistrée.")});
button("loadPose",()=>{const f=poseFavorites.find(x=>x.id===$("poseFavorites").value);if(!f)return toast("Choisis une composition.");restoreGuide(f.draft);$("poseName").value=f.name;if(promptMode==="free")changePromptMode("smart");updatePrompt();toast("Composition chargée.")});
button("deletePose",()=>{const f=poseFavorites.find(x=>x.id===$("poseFavorites").value);if(!f||!confirm("Supprimer cette composition ?"))return;poseFavorites=poseFavorites.filter(x=>x.id!==f.id);storage.set("poseFavorites19",poseFavorites);showPoseFavorites()});
function refreshDimensionNodes(){
 if(!$("sizeNode"))return;const nodes=oriaDimensionNodes(workflow);
 fillSelect($("sizeNode"),[["","Sélectionner un nœud"],...nodes.map(([id,n])=>[id,id+" · "+n.class_type+" · "+n.inputs.width+" × "+n.inputs.height])]);
 const withImage=!!$("imageNode")?.value;
 // 2.0 : application automatique si un seul nœud latent compatible et pas de photo de référence ; sinon choix explicite.
 $("applyGenSize").disabled=!nodes.length||withImage;$("applyGenSize").checked=!!nodes.length&&!withImage;$("sizeNode").disabled=!$("applyGenSize").checked;
 if(nodes.length===1)$("sizeNode").value=nodes[0][0];
 $("comfySizeHelp").textContent=withImage?"Workflow avec photo : la taille suit la référence, les dimensions ne sont pas appliquées.":nodes.length===1?"Dimensions appliquées automatiquement au nœud "+nodes[0][0]+" (seul nœud latent compatible). Le fichier workflow d’origine n’est jamais modifié.":nodes.length?"Plusieurs nœuds latents compatibles : choisis explicitement celui qui reçoit les dimensions (ou décoche).":"Aucun nœud latent vide compatible détecté. Règle la taille dans ComfyUI.";
 window.oriaV2?.onWorkflowChange?.();
}
if($("applyGenSize"))$("applyGenSize").onchange=()=>{$("sizeNode").disabled=!$("applyGenSize").checked};
if($("imageNode"))$("imageNode").addEventListener("change",()=>refreshDimensionNodes());
function applySelectedSize(w,im){
 if(!$("applyGenSize")?.checked)return;
 if(im)throw Error("La résolution d’un workflow avec image dépend de la référence. Désactive l’application automatique des dimensions.");
 const id=$("sizeNode").value,[width,height]=readSize();if(!id)throw Error("Plusieurs nœuds latents : choisis dans ComfyUI → Résolution le nœud qui reçoit les dimensions, ou décoche l’option.");if(!validSize(width,height)||width%8||height%8)throw Error("Dimensions invalides : multiples de 8 requis au minimum.");
 const alignment=Number(alignSelect.value);if(width%alignment||height%alignment)throw Error("Respecte le multiple de pixels que tu as sélectionné.");
 if(!oriaDimensionNodes(w).some(([key])=>key===id))throw Error("Sélectionne un nœud latent compatible.");
 w[id].inputs.width=width;w[id].inputs.height=height;
}
async function localOllama(path,body){
 if(location.protocol!=="http:"||!["localhost","127.0.0.1"].includes(location.hostname)||location.port!=="8765")throw Error("Lance ORIA via son raccourci Windows pour utiliser Ollama.");
 const r=await fetch("/api/oria/ollama/"+path,{method:"POST",headers:{"X-ORIA-Local":"1","Content-Type":"application/json"},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(d.error||"Ollama indisponible");return d;
}
button("scanOllama",async()=>{const b=$("scanOllama"),sel=$("ollamaModel");b.disabled=true;$("translationStatus").textContent="Recherche de modèles Ollama déjà installés…";try{const d=await localOllama("models",{});fillSelect(sel,d.models.map(m=>[m,m]));const pref=storage.get("ollamaModel21","");sel.value=d.models.includes(pref)?pref:preferredOllamaModel(d.models);sel.disabled=!d.models.length;$("translatePrompt").disabled=!d.models.length;$("translationStatus").textContent=d.models.length?"Modèles locaux disponibles. Choisis le modèle de texte.":"Aucun modèle local détecté. Aucun téléchargement lancé.";setRewriteStatus(d.models.length?("Modèle local : "+sel.value+(/qwen3[:_ -]?8b/i.test(sel.value)?" (conseillé)":" — Qwen3 8B non trouvé, ce modèle sera utilisé")+"."):"Ollama répond mais aucun modèle n’est installé. Qwen3 8B (environ 5 Go) peut être installé par toi avec « ollama pull qwen3:8b » ; ORIA ne télécharge rien.")}catch(e){$("translationStatus").textContent=e.message;sel.disabled=true;$("translatePrompt").disabled=true;setRewriteStatus(e.message+" Le niveau Rapide (règles locales) reste disponible.")}finally{b.disabled=false}});
button("translatePrompt",async()=>{const subject=$("subject").value,extra=$("extra").value;if(promptMode==="free")return toast("Passe en Prompt intelligent ou guidé pour traduire les deux descriptions.");if(!subject.trim()&&!extra.trim())return toast("Renseigne d’abord une description libre.");const b=$("translatePrompt");b.disabled=true;$("translationStatus").textContent="Traduction locale… cela peut prendre un moment. Aucun envoi vers Internet.";try{const d=await localOllama("translate",{model:$("ollamaModel").value,subject,extra});if($("subject").value!==subject||$("extra").value!==extra)throw Error("Le texte a changé pendant la traduction. Relance-la.");translated={subject:d.subject,extra:d.extra};$("subjectEN").value=d.subject;$("extraEN").value=d.extra;$("translationPreview").hidden=false;$("translationStatus").textContent="Traduction disponible. Vérifie le texte anglais avant de générer.";updatePrompt()}catch(e){$("translationStatus").textContent=e.message}finally{b.disabled=false}});
for(const [id,key]of [["subjectEN","subject"],["extraEN","extra"]])input(id,()=>{if(translated){translated[key]=$(id).value;updatePrompt()}});
fillSelect($("promptPreset"),ORIA_PRESETS.map(p=>[p.id,p.name]));
fillSelect($("mobilePreset"),[["","Personnalisé"],...ORIA_PRESETS.map(p=>[p.id,p.name])]);
$("mobilePreset").addEventListener("change",()=>{const p=ORIA_PRESETS.find(p=>p.id===$("mobilePreset").value);if(p)applyPreset(p)});
button("largePreview",()=>document.querySelector(".preview-panel").scrollIntoView({behavior:"smooth",block:"center"}));
function val(id){return $("p_"+id).value}function setField(id,v){const el=$("p_"+id);if([...el.options].some(o=>o.value===v))el.value=v}
function colorLabels(p){if(p.mode==="black")return ["Monochrome","Aucune"];if(p.primaryLabel&&p.secondaryLabel)return [p.primaryLabel,p.secondaryLabel];let primary=p.mode==="amber"?"Ambre":p.mode==="cool"?"Bleu électrique":p.mode==="green"?"Vert":p.mode==="neon"?"Bleu électrique":"Neutre",second=p.mode==="neon"?"Magenta":"Neutre";if(p.collection==="Ultraviolet")primary="Violet UV",second="Cyan";if(p.collection==="Prism Spectrum")primary="Magenta",second="Cyan";if(p.collection==="Solar Eclipse")primary="Ambre",second="Violet UV";if(p.id.endsWith("-7"))primary="Ambre";if(p.id.endsWith("-8"))primary="Bleu électrique";return [primary,second]}
function applyPromptPreset(p){identityPrompt=false;setField("place",p.place);setField("light",p.light);setField("lens",p.lens);setField("effect",p.effect);setField("effect2",p.effect2);const [one,two]=colorLabels(p);setField("primary",one);setField("secondary",two);updatePrompt()}
$("promptPreset").addEventListener("change",()=>{const p=ORIA_PRESETS.find(p=>p.id===$("promptPreset").value);applyPromptPreset(p)});
$$("[data-ref]").forEach(b=>b.onclick=()=>{const was=reference;reference=b.dataset.ref==="yes";if(reference&&!was){setField("eyeColor","Préserver");setField("skinFinish","Libre")}storage.set("referenceMode",reference);$$("[data-ref]").forEach(x=>x.classList.toggle("selected",x===b));updatePrompt()});
for(const id of ["subject","extra"])input(id,()=>{translated=null;$("translationPreview").hidden=true;$("translationStatus").textContent="";updatePrompt()});input("promptModel",updatePrompt);
button("langEN",()=>{lang="en";updatePrompt()});button("langFR",()=>{lang="fr";updatePrompt()});
const enNegative="distorted facial anatomy, waxy skin, excessive skin smoothing, artificial skin texture, low detail, compression artifacts, oversaturated highlights, unwanted text, watermark";
const frNegative="anatomie du visage déformée, peau cireuse, lissage excessif, texture de peau artificielle, manque de détails, artefacts de compression, hautes lumières sursaturées, texte parasite, filigrane";
function makePrompt(language,opt={}){
 // opt.ov : valeurs effectives (priorité au texte de l'utilisateur) ; opt.subject/extra : texte anglais déjà préparé.
 const ov=opt.ov||{},val=id=>ov[id]!==undefined?ov[id]:$("p_"+id).value;
 const fr=language==="fr",p=ORIA_PRESETS.find(x=>x.id===$("promptPreset").value)||ORIA_PRESETS[0],model=$("promptModel").value;
 const subject=(opt.subject!==undefined&&!fr?opt.subject:(!fr&&translated?translated.subject:$("subject").value)).trim(),extra=(opt.extra!==undefined&&!fr?opt.extra:(!fr&&translated?translated.extra:$("extra").value)).trim();
 let lead=reference?(fr?"À partir de la photo de référence, conserve l’identité, la morphologie du visage, l’âge et les traits distinctifs. Adapte la pose et l’expression selon les indications suivantes.":"Preserve the reference person's identity, facial structure, age and distinctive features. Change the pose and expression as specified."):fr?"Portrait photographique photoréaliste original.":"Original photorealistic photographic portrait.";
 if(identityPrompt)return [lead,fr?"Portrait de type identité : visage parfaitement de face, yeux ouverts, regard objectif, bouche fermée, expression neutre, éclairage uniforme sans ombre, fond uni gris clair, couleur de peau naturelle, aucun filtre ni retouche. Format visuel 35:45.":"Identity-style portrait: perfectly frontal face, eyes open, direct gaze, closed mouth, neutral expression, shadow-free uniform lighting, plain light grey background, natural skin color, no filters or retouching. 35:45 visual aspect ratio.",subject,extra].filter(Boolean).join(" ");
 const phrase=id=>{const f=fields.find(x=>x[0]===id),v=val(id);if(!f||["Libre","Aucun","Aucune"].includes(v))return "";const en=f[2].find(x=>x[0]===v)?.[1];return fr?f[1].toLowerCase()+" : "+v:en};
 const closed=val("eyes")==="Fermés",profile=val("orientation").startsWith("Profil"),mouth=val("mouth"),head=val("head");
 const skipGaze=closed||(head==="Tête basse"&&val("gaze")==="Objectif")||(profile&&val("gaze")==="Objectif");
 const pose=["head","eyes","orientation","gaze","body","camera","expression","mouth","frame"].filter(id=>!(id==="gaze"&&skipGaze)&&!(id==="expression"&&mouth==="Fermée"&&["Joyeuse","Sourire discret"].includes(val("expression")))&&!(id==="orientation"&&val("frame")==="Profil")).map(phrase).filter(Boolean);
 if(val("frame")==="Profil")pose.unshift(phrase("orientation"));
 const appCtx=oriaBuildPrompt(engineState());
 const ap=appCtx.sections.appearance||[];
 const eyeSplash=appCtx.selective.some(x=>x.zone==="eyes")&&val("eyeColor")!=="Préserver";
 if(!fr&&eyeSplash)return appCtx.positive;
 const appearanceLine=fr?[...(!reference&&ap.some(x=>x.includes("heritage"))?["Origine du sujet fictif : "+val("origin")]:[]),...(ap.some(x=>x.includes("irises"))?["Iris : "+val("eyeColor")]:[]),...(ap.some(x=>x===ORIA_APPEARANCE.SKIN_FINISH[val("skinFinish")])?["Finition de peau : "+val("skinFinish")]:[]),...(eyeSplash?["Noir et blanc, iris en couleur : "+val("eyeColor")+". Seules les zones choisies restent en couleur."]:[])].join(". "):[...ap,eyeSplash?appCtx.sections.colorLine:""].filter(Boolean).join(". ");
 const [w,h]=readSize(),ratio=validSize(w,h)?displayRatio(w,h):val("ratio");
 const format=fr?"Composition "+(ratio===val("ratio")?ratio:ratio+" (format personnalisé)"):"Image aspect ratio "+ratio;
 const hairSpec=oriaHairSpec({...hairMenus(),hair:val("hair")});
 const photo=["place","light","primary","secondary","lens","aperture","effect","effect2","skin","hair"].filter(id=>!(id==="hair"&&val(id)==="Préserver"&&!reference&&!hairSpec.en)&&!(id==="secondary"&&(val("primary")==="Monochrome"||eyeSplash))&&!(id==="primary"&&eyeSplash)&&!(id==="effect2"&&val("effect2")===val("effect"))).map(id=>id==="hair"?(fr?["Coupe : "+val("hair"),...["hairTexture","hairColor","hairHighlights","hairOmbre"].filter(k=>!["Libre","Aucune","Aucun"].includes(val(k))).map(k=>fields.find(f=>f[0]===k)[1].toLowerCase()+" : "+val(k))].join(", "):(hairSpec.en||phrase("hair"))):phrase(id)).filter(Boolean);
 // Collection descriptions may include competing lighting, setting or framing.
 // Keep the tonal variant, not the fixed collection prose; the selected controls are authoritative.
 const selectedColors=colorLabels(p);const useCollection=val("place")===p.place&&val("light")===p.light&&val("primary")===selectedColors[0]&&val("secondary")===selectedColors[1]&&val("effect")===p.effect;
 let signature=(fr?p.fr:p.en).split(". ").slice(useCollection?0:1).join(". ").replace(/intimate close-up,?\s*/gi,"").replace(/Cadrage serré,?\s*/gi,"").trim();
 if(eyeSplash)signature="";
 if(val("primary")==="Monochrome")signature=signature.replace(/warm amber glow, soft golden reflection|cool blue glow and crisp shadows|Lueur ambre et reflets chauds|Lueur bleutée et ombres fraîches/gi,"");
 let finish=fr?"Photographie réaliste haute qualité, anatomie précise, détails naturels, rendu professionnel.":"High-quality realistic photography, accurate anatomy, natural skin details, professional rendering.";
 const task=window.oriaV2?.taskPhrase?.(language);if(task){if(task.text)lead=lead+" "+task.text;if(task.finish)finish=task.finish}
 const direction=pose.join(", ")+".";
 if(!fr&&model==="Qwen Image Edit")return [lead,subject,appearanceLine,"Set the pose and composition to: "+direction,"Use "+photo.join(", ")+".",signature?signature+".":"",format+".",finish,extra].filter(Boolean).join(" ");
 if(!fr&&model==="SDXL / RealVisXL")return [reference?lead:"photorealistic portrait",subject,appearanceLine,...pose,...photo,signature,format,"professional photography, realistic anatomy, natural detail",extra].filter(Boolean).join(", ");
 return [lead,subject,appearanceLine,direction,format+".",photo.join(", ")+".",signature?signature+".":"",model==="Krea2 Turbo"&&!fr?"Fine-art editorial portrait, coherent photographic lighting.":"",finish,extra].filter(Boolean).join(" ");
}
// Prompt intelligent : description personnelle + tous les réglages, contradictions résolues.
// 2.1 : le prompt intelligent est construit par prompt-engine.js (analyse, priorités, familles de modèles).
let promptLevel=storage.get("promptLevel","rules")==="ollama"?"ollama":"rules",rewrite=storage.get("rewrite21",null),rewriteBusy=false,ollamaUsed=false;
function presetSignature(ov={}){const v=id=>ov[id]!==undefined?ov[id]:$("p_"+id).value;const p=ORIA_PRESETS.find(x=>x.id===$("promptPreset").value)||ORIA_PRESETS[0];const c=colorLabels(p);const use=v("place")===p.place&&v("light")===p.light&&v("primary")===c[0]&&v("secondary")===c[1]&&v("effect")===p.effect;return p.en.split(". ").slice(use?0:1).join(". ").replace(/intimate close-up,?\s*/gi,"").trim()}
function engineState(){
 const menus=Object.fromEntries(fields.map(([id])=>[id,$("p_"+id).value]));
 const [w,h]=readSize(),ratio=validSize(w,h)?displayRatio(w,h):menus.ratio;
 const task=window.oriaV2?.taskPhrase?.("en")||null;
 return {model:$("promptModel").value,reference,identity:identityPrompt,subjectFR:$("subject").value,extraFR:$("extra").value,translated,menus,hair:hairExtra(),
  splash:window.oriaV2?.splashForPrompt?.()||null,size:{w,h,ratio},signature:presetSignature(),task,artMonochrome:!!task?.mono,hasNegative:!!$("negativeNode")?.value,
  phrase:(id,v)=>{const f=fields.find(x=>x[0]===id);return f?.[2].find(x=>x[0]===v)?.[1]||""}};
}
function smartContext(){
 const b=oriaBuildPrompt(engineState());
 const key=b.positive+"|"+$("promptModel").value;const rw=promptLevel==="ollama"&&rewrite&&rewrite.key===key?rewrite:null;
 return {...b,ov:b.overrides,excl:b.exclusions,key,rewrite:rw,source:{kind:b.source,unknown:b.unknown}};
}
function smartPrompt(language,ctx){const c=ctx||smartContext();if(language==="fr")return makePrompt("fr",{ov:c.ov});return c.rewrite?c.rewrite.text:c.positive}
function smartNegative(language,ctx){const c=ctx||smartContext();return language==="fr"?getNegative("fr",{ov:c.ov,excl:c.excl}):c.negative}
function guidedNegative(language){if(language==="en"&&val("eyeColor")!=="Préserver"){const c=oriaBuildPrompt(engineState());if(c.selective.some(x=>x.zone==="eyes"))return c.negative}return getNegative(language)}
function activePromptFor(mode,language){return mode==="smart"?smartPrompt(language):mode==="guided"?makePrompt(language):(freePrompt??"").trim()}
// Niveau « Intelligent » : reformulation par le modèle de langage local (Ollama), puis libération de la mémoire.
function ollamaPost(path,body){return fetch(path,{method:"POST",headers:{"Content-Type":"application/json","X-ORIA-Local":"1"},body:JSON.stringify(body)}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||("Erreur "+r.status));return d})}
function preferredOllamaModel(list){return list.find(m=>/qwen3[:_ -]?8b/i.test(m))||list.find(m=>/qwen3/i.test(m))||list.find(m=>/qwen/i.test(m))||list[0]||""}
async function ollamaRewrite({silent=false}={}){
 if(rewriteBusy)return false;const ctx=smartContext();if(ctx.rewrite)return true;
 const model=$("ollamaModel").value;if(!model){if(!silent)toast("Aucun modèle Ollama détecté : clique « Détecter Ollama ».");return false}
 rewriteBusy=true;setRewriteStatus("Reformulation par "+model+" en cours… (modèle local, aucune donnée envoyée sur Internet)");
 try{const brief=oriaRewriteBrief(ctx,$("promptModel").value);const d=await ollamaPost("/api/oria/ollama/rewrite",{model,system:brief.system,prompt:brief.prompt});ollamaUsed=true;
  const kept=oriaEnsureKept(String(d.text||"").replace(/^["'\s]+|["'\s]+$/g,""),ctx.mustKeep,ctx.sections?.colorLine);if(!kept.text)throw Error("Réponse vide du modèle local.");
  rewrite={key:ctx.key,text:kept.text,model,missing:kept.missing,date:Date.now()};storage.set("rewrite21",rewrite);
  setRewriteStatus("Reformulé par "+model+(kept.missing.length?" — éléments rajoutés car oubliés par le modèle : "+kept.missing.join(", "):" — tous les éléments essentiels sont présents")+".");updatePrompt();return true}
 catch(e){setRewriteStatus("Reformulation impossible : "+e.message+" Le prompt des règles locales reste utilisé.");return false}
 finally{rewriteBusy=false}
}
async function releaseOllama(){if(!ollamaUsed)return;const model=rewrite?.model||$("ollamaModel").value;if(!model)return;try{await ollamaPost("/api/oria/ollama/unload",{model});ollamaUsed=false}catch{}}
function setRewriteStatus(t){if($("rewriteStatus"))$("rewriteStatus").textContent=t}
async function prepareSmartPrompt(){if(promptLevel==="ollama"){await ollamaRewrite({silent:true})}await releaseOllama()}
function setPromptLevel(l,{switchMode=true}={}){promptLevel=l==="ollama"?"ollama":"rules";storage.set("promptLevel",promptLevel);if(switchMode&&promptMode!=="smart")changePromptMode("smart");else updatePrompt();if(promptLevel==="ollama"&&!$("ollamaModel").value)$("scanOllama")?.click()}
window.oriaPrompt={smart:()=>smartPrompt("en"),negative:()=>smartNegative("en"),context:()=>smartContext(),prepare:prepareSmartPrompt,rewrite:ollamaRewrite,level:()=>promptLevel,setLevel:setPromptLevel};
function refreshPromptClearButtons(){
 const free=promptMode==="free";
 $("clearPrompt").hidden=!free;$("clearNegative").hidden=!free;
 $("clearPrompt").disabled=!free||!$("promptOut").value;
 $("clearNegative").disabled=!free||!$("negativeOut").value;
}
function updatePrompt(){if(!$("p_place"))return;$("langEN").classList.toggle("selected",lang==="en");$("langFR").classList.toggle("selected",lang==="fr");const free=promptMode==="free",smart=promptMode==="smart";$("modeSmart").classList.toggle("selected",smart);$("modeGuided").classList.toggle("selected",promptMode==="guided");$("modeFree").classList.toggle("selected",free);for(const id of ["modeSmart","modeGuided","modeFree"])$(id).setAttribute("aria-pressed",String($(id).classList.contains("selected")));$("langEN").disabled=free;$("langFR").disabled=free;$("promptOut").readOnly=!free;$("negativeOut").readOnly=!free;$("useGuided").hidden=!free;$("promptModeHelp").textContent=free?"Écris ou colle ton prompt. Il est envoyé tel quel, sans traduction automatique ni ajout de preset.":smart?"Ta description est enrichie avec tous les réglages ; elle est prioritaire en cas de contradiction. ComfyUI reçoit la version anglaise.":"Le texte est composé uniquement à partir des menus (ta description est ajoutée telle quelle). ComfyUI reçoit la version anglaise.";if(free&&freePrompt===null){freePrompt=makePrompt(lang);freeNegative=getNegative(lang)}const sctx=smart?smartContext():null;$("promptOut").value=free?freePrompt:smart?smartPrompt(lang,sctx):makePrompt(lang);$("negativeOut").value=free?freeNegative:smart?smartNegative(lang,sctx):guidedNegative(lang);for(const [id,on] of [["levelRules",smart&&promptLevel==="rules"],["levelOllama",smart&&promptLevel==="ollama"],["levelManual",free]])if($(id)){$(id).classList.toggle("selected",on);$(id).setAttribute("aria-pressed",String(on))}if($("ollamaLevelBox"))$("ollamaLevelBox").hidden=!(smart&&promptLevel==="ollama");refreshPromptClearButtons();updateComfyPromptPreview();refreshPoseUI();refreshHairUI();refreshAppearanceUI();if(guideReady)saveGuideDraft();if(window.oriaV2)window.oriaV2.onPromptUpdate(sctx);
const light=val("light");const pos={"Éclairage sculpté":[29,22,82,37,"Source principale directionnelle, appoint latéral faible."],"Rembrandt":[28,22,79,56,"Source à environ 45° surélevée, appoint discret."],"Softbox":[45,18,74,63,"Grande source douce, appoint diffus."],"Papillon":[50,15,50,73,"Lumière principale frontale et surélevée."],"Split":[11,48,90,48,"Sources latérales pour diviser le visage en deux."],"Contre-jour":[50,10,75,70,"Source au-dessus ou derrière, appoint frontal."],"Clamshell":[50,18,50,75,"Deux sources douces, au-dessus et au-dessous du regard."]};
let q=pos[light]||[29,23,78,56,"Position indicative de la source principale et du remplissage."];$("keyLamp").style.left=q[0]+"%";$("keyLamp").style.top=q[1]+"%";$("fillLamp").style.left=q[2]+"%";$("fillLamp").style.top=q[3]+"%";$("lightExplanation").textContent=identityPrompt?"Éclairage frontal uniforme, sans ombre.":q[4]}
button("levelRules",()=>setPromptLevel("rules"));button("levelOllama",()=>setPromptLevel("ollama"));button("levelManual",()=>changePromptMode("free"));
$("ollamaModel").addEventListener("change",()=>{storage.set("ollamaModel21",$("ollamaModel").value);updatePrompt()});
button("rewriteNow",()=>{rewrite=null;ollamaRewrite()});button("levelScan",()=>$("scanOllama").click());
for(const id of ["hairCustom","hairColor1","hairColor2"])$(id).addEventListener("input",()=>{identityPrompt=false;refreshHairUI();updatePrompt()});
function refreshAppearanceUI(){
 const active=oriaResolve($("subject").value+" "+$("extra").value,{eyes:val("eyes")}).overrides;
 const closed=(active.eyes||val("eyes"))==="Fermés";
 $("p_origin").disabled=reference;
 $("p_eyeColor").disabled=closed;
 $("p_ageGroup").disabled=$("p_ageExact").disabled=reference;
 $("p_eyeIntensity").disabled=closed||val("eyeColor")==="Préserver";
 $("p_skinIntensity").disabled=val("skinFinish")==="Libre";
 const msg=reference?"Photo réelle : origine et âge conservés. ":"Origine et âge facultatifs, pour un sujet fictif. ";
 const eye=closed?"Yeux fermés : les iris ne seront pas visibles. ":"Noir et blanc + couleur des iris : Color Splash automatique (si activé). ";
 $("maskIris").disabled=closed||val("eyeColor")==="Préserver"||!window.oriaSplash;
 $("appearanceHint").textContent=msg+eye+(promptMode==="free"?"Mode libre : ces menus ne modifient pas ton texte.":"La peau conserve ses détails naturels.");
}
// 2.2 — réinitialisation individuelle des modules (seuls les réglages du module sont remis à zéro).
const RESET_GROUPS={pose:["head","eyes","gaze","orientation","expression","body","camera","mouth"],hair:HAIR_IDS,appearance:[...APPEARANCE_IDS,"skin"],photo:["place","light","primary","secondary","lens","aperture","effect","effect2"]};
function resetModule(name){
 const ids=RESET_GROUPS[name];if(!ids)return;
 for(const id of ids){const f=fields.find(x=>x[0]===id);if(f){setField(id,f[2][0][0])}}
 if(name==="hair"){$("hairCustom").value="";}
 identityPrompt=false;updatePrompt();window.oriaV2?.renderQuick?.();
 toast("Module réinitialisé : "+({pose:"pose",hair:"coiffure",appearance:"visage & peau",photo:"lumière & effets"}[name])+". Les autres réglages sont conservés.");
}
window.oriaReset=resetModule;
document.addEventListener("click",e=>{const b=e.target.closest("[data-reset]");if(!b)return;if(b.dataset.reset==="splash")window.oriaSplash?.reset?.();else resetModule(b.dataset.reset)});
function refreshHairUI(){const h=hairMenus();const lock=h.hair==="Crâne rasé + mèche unique";for(const id of ["lockPosition","lockLength","lockColor"])$("p_"+id).parentElement.hidden=!lock;for(const id of ["hairColor","hairHighlights","hairOmbre"])$("p_"+id).parentElement.hidden=lock;$("hairCustomLabel").hidden=h.hair!=="Personnalisée";$("hairColor1Label").hidden=!(lock?h.lockColor==="Personnalisée":h.hairColor==="Personnalisée");$("hairColor2Label").hidden=!(h.hairHighlights==="Mèches de couleur"||h.hairOmbre==="Vers une 2e couleur");const bald=h.hair==="Crâne chauve";if(lock){const sp=oriaHairSpec(h);$("hairHint").textContent="Mèche unique (pas une crête) : "+sp.en+".";return}for(const id of ["hairTexture","hairColor","hairHighlights","hairOmbre"])$("p_"+id).disabled=bald;const sp=oriaHairSpec(h);$("hairHint").textContent=bald?"Crâne chauve : texture et couleur ne s’appliquent pas.":sp.en?"Prompt : "+sp.en+(sp.chromatic&&val("primary")==="Monochrome"?" — noir et blanc actif : la couleur sera gardée en couleur sélective.":""):"Facultatif : ce que tu écris dans la description reste prioritaire."}
for(const id of HAIR_IDS)$("p_"+id).addEventListener("change",refreshHairUI);
button("maskIris",()=>{const c=ORIA_APPEARANCE.EYE_COLORS[val("eyeColor")];if(c?.[1])window.oriaSplash?.prepareEyeMask(c[1])});
button("modeSmart",()=>changePromptMode("smart"));button("modeGuided",()=>changePromptMode("guided"));button("modeFree",()=>changePromptMode("free"));
button("clearPrompt",()=>{if(promptMode!=="free")return;freePrompt="";storage.set("freePrompt","");updatePrompt();$("promptOut").focus()});
button("clearNegative",()=>{if(promptMode!=="free")return;freeNegative="";storage.set("freeNegative","");updatePrompt();$("negativeOut").focus()});
button("useGuided",()=>{freePrompt=smartPrompt(lang);freeNegative=smartNegative(lang);storage.set("freePrompt",freePrompt);storage.set("freeNegative",freeNegative);updatePrompt()});
input("promptOut",()=>{if(promptMode==="free"){freePrompt=$("promptOut").value;storage.set("freePrompt",freePrompt);refreshPromptClearButtons();updateComfyPromptPreview()}});
input("negativeOut",()=>{if(promptMode==="free"){freeNegative=$("negativeOut").value;storage.set("freeNegative",freeNegative);refreshPromptClearButtons()}});
button("sendToComfy",()=>{if(!activePrompt("en"))return toast("Écris d’abord ton prompt.");go("comfy")});
button("sharePrompt",()=>{if(mobile&&ORIAAndroid.shareText)ORIAAndroid.shareText($("promptOut").value);else copyText($("promptOut").value)});
button("copyPrompt",()=>copyText($("promptOut").value));button("copyNegative",()=>copyText($("negativeOut").value));
button("exportPrompt",()=>download(textData(promptMode==="free"?"ORIA Portrait Studio — Prompt libre\n\n"+activePrompt("en")+"\n\nNEGATIVE\n"+activeNegative("en"):"ORIA Portrait Studio — Prompt "+(promptMode==="smart"?"intelligent":"guidé")+"\n\nEN (transmis à ComfyUI)\n"+activePrompt("en")+"\n\nFR\n"+activePrompt("fr")+"\n\nNEGATIVE\n"+activeNegative("en")),timedName("ORIA_Prompt","txt"),"text/plain"));
button("randomPrompt",()=>{const p=ORIA_PRESETS[Math.floor(Math.random()*ORIA_PRESETS.length)];$("promptPreset").value=p.id;applyPromptPreset(p);toast(p.name)});
button("promptIdentity",()=>{identityPrompt=true;updatePrompt();toast("Mode prompt identité : exemple créatif, non homologué.")});
button("promptReset",()=>{translated=null;$("translationPreview").hidden=true;$("translationStatus").textContent="";changePromptMode("smart");reference=false;storage.set("referenceMode",false);$$("[data-ref]").forEach(b=>b.classList.toggle("selected",b.dataset.ref==="no"));$("subject").value="";$("extra").value="";for(const [id,,opts]of fields)setField(id,opts[0][0]);setField("frame","Tête et épaules");setField("ratio","4:5");refreshSize(true);$("promptPreset").value=ORIA_PRESETS[0].id;applyPromptPreset(ORIA_PRESETS[0])});
if(!mobile){
 const log=msg=>{$("comfyLog").textContent+=new Date().toLocaleTimeString()+" · "+msg+"\n";$("comfyLog").scrollTop=$("comfyLog").scrollHeight};
 const status=(msg,ok)=>{$("comfyStatus").textContent=msg;$("comfyStatus").style.borderColor=ok?"#2bb384":"var(--line)"};
 async function comfy(path,options={}){const base=$("comfyUrl").value.trim().replace(/\/$/,"");const bridge=location.protocol==="http:"&&["127.0.0.1","localhost"].includes(location.hostname)&&location.port==="8765";const url=bridge?"/api/comfy"+path:base+path;let headers={...options.headers};if(bridge)headers["X-ORIA-Comfy"]=base;const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),options.timeout||30000);try{const r=await fetch(url,{...options,headers,signal:ctrl.signal});if(!r.ok){const body=await r.text();throw new Error(r.status+" "+body.slice(0,350))}return r}finally{clearTimeout(timer)}}
 button("testComfy",async()=>{try{status("Connexion en cours…");const r=await comfy("/system_stats");await r.json();status("ComfyUI répond. Connexion établie.",true);storage.set("comfyUrl",$("comfyUrl").value);log("Connexion réussie")}catch(e){status("Connexion impossible : "+e.message+". Vérifie le port et lance le raccourci PRO.");log(e.message)}});
 $("comfyUrl").value=storage.get("comfyUrl","http://127.0.0.1:8188");
 const workflowOptions=()=>[["krea2","Krea2 Turbo · Portrait (intégré)"],...savedWorkflows.map(x=>[x.id,x.name])];
 function isWorkflow(obj){
  return obj&&typeof obj==="object"&&!Array.isArray(obj)&&Object.keys(obj).length>0&&Object.entries(obj).every(([id,n])=>/^[A-Za-z0-9_.:-]+$/.test(id)&&!["__proto__","constructor","prototype"].includes(id)&&n&&typeof n.class_type==="string"&&n.inputs&&typeof n.inputs==="object"&&!Array.isArray(n.inputs))
 }
 const rawLibrary=storage.get("workflowLibrary",[]);
 savedWorkflows=Array.isArray(rawLibrary)?rawLibrary.filter(x=>x&&typeof x.id==="string"&&/^w-[a-z0-9-]+$/.test(x.id)&&typeof x.name==="string"&&isWorkflow(x.workflow)):[];
 function persistWorkflows(){
  try{localStorage.setItem("oria.workflowLibrary",JSON.stringify(savedWorkflows));return true}
  catch(e){toast("Workflow utilisable maintenant, mais mémoire locale pleine ou inaccessible.");return false}
 }
 function populateNodes(mapping={}){
  const texts=[],images=[];
  for(const [id,n] of Object.entries(workflow)){
   const title=typeof n._meta?.title==="string"?n._meta.title:"";
   for(const [key,val] of Object.entries(n.inputs||{})){
    if(typeof val==="string"&&/^(text|prompt|positive|negative|conditioning_text)$/i.test(key)){
     texts.push([id+"|"+key,id+" · "+n.class_type+" · "+key+(title?" · "+title:"")])
    }
    if(n.class_type==="LoadImage"&&key==="image"&&typeof val==="string")images.push([id+"|image",id+" · LoadImage"+(title?" · "+title:"")])
   }
  }
  fillSelect($("positiveNode"),[["","Sélectionner un nœud"],...texts]);
  fillSelect($("negativeNode"),[["","Aucun"],...texts]);fillSelect($("imageNode"),[["","Aucun"],...images]);
  const pos=texts.find(x=>/positif|positive|prompt\s*\+/i.test(x[1])),neg=texts.find(x=>/n[ée]gatif|negative|prompt\s*-/i.test(x[1]));
  const choose=(el,stored,fallback)=>{const wanted=stored??fallback??"";if([...el.options].some(o=>o.value===wanted))el.value=wanted};
  choose($("positiveNode"),mapping.positive,pos?.[0]||(texts.length===1?texts[0][0]:""));
  choose($("negativeNode"),mapping.negative,neg?.[0]||"");choose($("imageNode"),mapping.image,"");
  log(texts.length+" entrées texte et "+images.length+" entrées image détectées");
 }
 function showWorkflowPicker(){fillSelect($("workflowPicker"),workflowOptions());$("workflowPicker").value=activeWorkflowId||"krea2"}
 function selectWorkflow(id,{announce=false}={}){
  if(generationBusy()){$("workflowPicker").value=activeWorkflowId;toast("Attends la fin de la génération ou arrête son suivi.");return false}
  const custom=savedWorkflows.find(x=>x.id===id);
  if(id!=="krea2"&&!custom)id="krea2";
  activeWorkflowId=id;
  workflow=JSON.parse(JSON.stringify(id==="krea2"?ORIA_BUILTIN_KREA:custom.workflow));
  const map=id==="krea2"?{positive:"11|text",negative:"",image:""}:(custom.nodes||{});
  populateNodes(map);showWorkflowPicker();refreshDimensionNodes();
  $("workflowFile").value="";
  $("removeWorkflow").hidden=id==="krea2";
  $("workflowExpert").open=id!=="krea2"&&!$("positiveNode").value;
  $("workflowHelp").textContent=id==="krea2"?"Workflow Krea2 intégré, sans image de référence. Les modèles Krea2 doivent déjà être installés dans ComfyUI.":custom.name+" · choix mémorisés dans ORIA. Le workflow détermine les modèles utilisés.";
  storage.set("activeWorkflowId",id);
  if(announce)status("Workflow prêt : "+(id==="krea2"?"Krea2 Turbo":custom.name)+".",true);
  return true
 }
 $("workflowPicker").addEventListener("change",()=>selectWorkflow($("workflowPicker").value,{announce:true}));
 button("addWorkflow",()=>{if(generationBusy())return toast("Attends la fin de la génération.");$("workflowFile").click()});
 $("workflowFile").addEventListener("change",async()=>{
  try{
   const f=$("workflowFile").files[0];if(!f)return;
   if(f.size>5*1024*1024)throw Error("Le workflow API doit faire moins de 5 Mio.");
   const d=JSON.parse(await f.text()),obj=d.prompt||d;
   if(!isWorkflow(obj))throw Error("JSON non API. Exporte le workflow au format API depuis ComfyUI.");
   if(generationBusy())throw Error("Attends la fin de la génération.");
   const name=f.name.replace(/\.json$/i,"").slice(0,120),id="w-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
   savedWorkflows.push({id,name,workflow:obj,nodes:{}});
   const saved=persistWorkflows();
   selectWorkflow(id,{announce:true});
   $("workflowExpert").open=true;
   if(!saved)$("workflowHelp").textContent="Workflow chargé pour cette session seulement : mémoire locale pleine ou inaccessible.";
  }catch(e){status(e.message);log(e.message)}finally{$("workflowFile").value=""}
 });
 for(const key of ["positiveNode","negativeNode","imageNode"]){
  $(key).addEventListener("change",()=>{
   const custom=savedWorkflows.find(x=>x.id===activeWorkflowId);
   if(custom){custom.nodes={positive:$("positiveNode").value,negative:$("negativeNode").value,image:$("imageNode").value};persistWorkflows()}
  })
 }
 button("removeWorkflow",()=>{
  if(generationBusy())return toast("Attends la fin de la génération.");
  const custom=savedWorkflows.find(x=>x.id===activeWorkflowId);if(!custom)return;
  if(!window.confirm("Retirer « "+custom.name+" » de la liste ORIA ? Ton fichier workflow d’origine ne sera pas supprimé."))return;
  savedWorkflows=savedWorkflows.filter(x=>x.id!==custom.id);
  persistWorkflows();selectWorkflow("krea2",{announce:true})
 });
 selectWorkflow(storage.get("activeWorkflowId","krea2"));
 function assign(w,id,value){if(!id)return;const [node,key]=id.split("|");if(!w[node]?.inputs||!(key in w[node].inputs))throw Error("Entrée de workflow introuvable");w[node].inputs[key]=value}
 async function uploadReference(canvasOverride){let c=canvasOverride;if(!c){if(!source||isDemo)throw Error("Importe une référence réelle avant l'envoi.");c=oriented(source,0,false)}const b=await new Promise(r=>c.toBlob(r,"image/png"));const form=new FormData();form.append("image",b,"oria_reference_"+Date.now()+".png");form.append("type","input");form.append("overwrite","false");const r=await comfy("/upload/image",{method:"POST",body:form,timeout:60000});const obj=await r.json();if(!obj.name)throw Error("Le nom de l'image importée est absent.");return (obj.subfolder?obj.subfolder+"/":"")+obj.name}
 // 2.0 : toutes les images de la session (série en cours et précédentes), pour l'affichage et le téléchargement groupé.
 const seriesResults=[];let series=null;
 function addResultCard(item){
  const box=document.createElement("div");box.className="result-card";const preview=document.createElement("img");preview.src=item.url;preview.alt="Résultat ComfyUI "+(item.index||"");
  const cap=document.createElement("p");cap.className="small muted";cap.textContent=(item.label||"Génération")+(item.seed!==undefined?" · seed "+item.seed:"");
  const a=document.createElement("button");a.className="secondary full";a.textContent="Ouvrir au studio";a.onclick=()=>{loadImage(item.url,item.filename).then(()=>go("studio")).catch(()=>{})};
  const d=document.createElement("button");d.className="secondary full";d.textContent="Télécharger";d.onclick=()=>{const l=document.createElement("a");l.href=item.url;l.download=item.filename;l.click()};
  box.append(preview,cap,a,d);$("comfyResults").append(box);return box;
 }
 async function waitForComfy(id,token,meta={}){$("stopPolling").hidden=false;const got=[];for(let attempt=0;attempt<1800&&token===pollToken;attempt++){await new Promise(r=>setTimeout(r,meta.pollMs||2000));if(token!==pollToken)return got;const response=await comfy("/history/"+encodeURIComponent(id));const history=await response.json(),entry=history[id];if(token!==pollToken)return got;if(!entry)continue;if(entry.status?.status_str==="error"){const msg=(entry.status.messages||[]).find(m=>m[0]==="execution_error")?.[1];throw Error("Le workflow a échoué"+(msg?.exception_message?" : "+String(msg.exception_message).slice(0,200):"")+". Vérifie la console ComfyUI.")}if(!entry.outputs||(entry.status&&entry.status.completed===false&&entry.status.status_str!=="success"))continue;const imgs=Object.values(entry.outputs).flatMap(v=>v.images||[]).filter(i=>(i.type||"output")==="output");for(const img of imgs){const params=new URLSearchParams({filename:img.filename,subfolder:img.subfolder||"",type:img.type||"output"}),resp=await comfy("/view?"+params);const blob=await resp.blob();if(token!==pollToken)return got;const url=URL.createObjectURL(blob);resultObjectUrls.add(url);const item={url,blob,filename:img.filename,seed:meta.seed,label:meta.label,index:seriesResults.length+1,promptId:id,time:Date.now()};seriesResults.push(item);got.push(item);const box=addResultCard(item);const saved=await saveGeneratedPortrait(blob);if(saved){item.saved=saved.item?.name;const note=document.createElement("p");note.className="small muted";note.textContent="Enregistré dans Mes portraits";box.append(note)}window.oriaV2?.onResult(item)}if(token!==pollToken)return got;refreshMaintenance();if(!imgs.length)throw Error("Workflow terminé sans image de sortie.");log("Terminé "+id);return got}if(token===pollToken)throw Error("Suivi expiré ; ComfyUI peut encore travailler.");return got}
 const countEl=$("generationCount"),seedEl=$("generationSeed");
 function updateGenerateLabel(){ $("generateComfy").textContent="Générer "+countEl.value+ (countEl.value==="1"?" image":" images")+" dans ComfyUI"; window.oriaV2?.onCountChange?.(); }
 countEl.onchange=updateGenerateLabel;updateGenerateLabel();
 function setProgress(done,count,text){series&&(series.done=done);const bar=$("seriesProgress");if(bar){bar.hidden=false;bar.max=count;bar.value=done}const t=$("seriesProgressText");if(t)t.textContent=text;window.oriaV2?.onProgress({done,count,text,running:!!series})}
 // Vérification réelle des modèles et nœuds avec /object_info (aucune modification de ComfyUI).
 let objectInfo=null,objectInfoAt=0;
 async function getObjectInfo(force=false){if(!force&&objectInfo&&Date.now()-objectInfoAt<120000)return objectInfo;const r=await comfy("/object_info",{timeout:60000});objectInfo=await r.json();objectInfoAt=Date.now();return objectInfo}
 function checkWorkflow(w,info){const problems=[];for(const [id,n] of Object.entries(w)){const def=info[n.class_type];if(!def){problems.push("Nœud absent dans ComfyUI : "+n.class_type+" (n° "+id+")");continue}const specs={...(def.input?.required||{}),...(def.input?.optional||{})};for(const [key,value] of Object.entries(n.inputs||{})){const spec=specs[key];if(!spec||Array.isArray(value)||typeof value!=="string")continue;const choices=Array.isArray(spec[0])?spec[0]:(spec[0]==="COMBO"&&Array.isArray(spec[1]?.options)?spec[1].options:null);if(choices&&!choices.includes(value)&&!/^(image|upload)$/i.test(key))problems.push((choices.length?"Fichier introuvable pour ":"Aucun fichier disponible pour ")+n.class_type+" · "+key+" : "+value)}}return problems}
 async function preflight(w){try{const info=await getObjectInfo();const p=checkWorkflow(w,info);if(p.length)throw Error("Workflow incomplet sur ce PC — "+p.slice(0,4).join(" ; ")+(p.length>4?" ; …":""));log("Vérification du workflow : modèles et nœuds présents")}catch(e){if(/Workflow incomplet/.test(e.message))throw e;log("Vérification préalable impossible ("+e.message+") : ComfyUI validera lui-même.")}}
 // Lance une série successive. Utilisé par le mode PRO, le mode Rapide et la Restauration.
 async function runSeries(opts={}){
  if(series)throw Error("Une série est déjà en cours.");
  if(!workflow)throw Error("Choisis un workflow API.");
  const positive=$("positiveNode").value,negative=$("negativeNode").value,im=$("imageNode").value,needRef=opts.reference!==undefined?opts.reference:reference;
  if(!positive){$("workflowExpert").open=true;throw Error("Sélectionne une fois le nœud du prompt positif (ComfyUI → Entrées du workflow).")}
  if(needRef&&!im){$("workflowExpert").open=activeWorkflowId!=="krea2";throw Error("Ce workflow n’a pas d’entrée image. Choisis un workflow avec photo (ex. Qwen Image Edit) ou « Sans référence ».")}
  if(!needRef&&im){$("workflowExpert").open=true;throw Error("Mode « Sans référence » : sélectionne Aucun pour l’entrée image ou utilise un workflow texte.")}
  if(negative&&negative===positive)throw Error("Les nœuds positif et négatif doivent être distincts.");
  const count=Number(opts.count??countEl.value),mode=opts.seedMode||seedEl.value,start=opts.seedStart??($("seedStart")?.value.trim()===""?null:Number($("seedStart")?.value));
  if(!Number.isInteger(count)||count<1||count>10)throw Error("Choisis entre 1 et 10 générations.");
  if(start!==null&&!(Number.isInteger(start)&&start>=0&&start<=4294967295))throw Error("Seed de départ : nombre entier de 0 à 4294967295.");
  // 2.1 : le mode Rapide utilise toujours le prompt intelligent ; niveau Intelligent → reformulation Ollama puis libération de sa mémoire.
  const useSmart=opts.smart||(opts.prompt===undefined&&promptMode==="smart");
  if(useSmart){series={preparing:true};try{await prepareSmartPrompt()}finally{series=null}}
  const prompt=(opts.prompt??(opts.smart?smartPrompt("en"):activePrompt("en"))).trim();if(!prompt)throw Error("Le prompt est vide.");
  if(opts.smart&&opts.negative===undefined)opts.negative=smartNegative("en");
  const token=++pollToken;series={token,count,done:0,stopAfter:false,current:null};let completed=0,images=0;const t0=Date.now();
  const controls=["generateComfy","generationCount","generationSeed","comfyUrl","workflowPicker"].map($).filter(Boolean);controls.forEach(e=>e.disabled=true);$("stopPolling").hidden=false;$("stopNow").hidden=false;window.oriaV2?.onSeriesState(true);
  try{const base=JSON.parse(JSON.stringify(workflow));assign(base,positive,prompt);if(negative)assign(base,negative,opts.negative??activeNegative("en"));if(!im)applySelectedSize(base,im);
  const seedFields=[];for(const [id,node] of Object.entries(base)){for(const [key,value] of Object.entries(node.inputs||{})){if(/^(seed|noise_seed)$/i.test(key)&&typeof value==="number"&&Number.isFinite(value))seedFields.push([id,key]);}if(/^Empty.*Latent/i.test(node.class_type)&&typeof node.inputs.batch_size==="number")node.inputs.batch_size=1;}
  if(count>1&&mode!=="fixed"&&!seedFields.length)throw Error("Aucune seed numérique détectée. Choisis Seed identique ou adapte ton workflow.");
  setProgress(0,count,"Vérification des modèles…");await preflight(base);
  const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0];const starts=seedFields.map(([id,key])=>start!==null?start:mode==="fixed"?base[id].inputs[key]:rand());
  if(needRef){status("Envoi de la référence…");setProgress(0,count,"Envoi de la photo de référence…");assign(base,im,await uploadReference(opts.refCanvas))}
  for(let i=0;i<count&&token===pollToken&&!series.stopAfter;i++){const w=JSON.parse(JSON.stringify(base));let seedUsed;seedFields.forEach(([id,key],j)=>{w[id].inputs[key]=mode==="fixed"?starts[j]:mode==="increment"?(starts[j]+i)>>>0:(i===0&&start!==null?start:rand());if(j===0)seedUsed=w[id].inputs[key]});const msg=`Génération ${i+1}/${count}`;status(msg+" · envoi à ComfyUI…",true);setProgress(i,count,msg+" · envoi…");const response=await comfy("/prompt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:w,client_id:"oria-"+Date.now()+"-"+i})});const r=await response.json();if(!r.prompt_id)throw Error("Aucun identifiant de génération.");series.current=r.prompt_id;if(token!==pollToken)break;status(msg+" · calcul en cours…",true);setProgress(i,count,msg+" · calcul en cours ("+Math.round((Date.now()-t0)/1000)+" s écoulées)");log("Prompt "+r.prompt_id+(seedUsed!==undefined?" · seed "+seedUsed:""));const got=await waitForComfy(r.prompt_id,token,{seed:seedUsed,label:(opts.label||"Génération")+" "+(i+1)+"/"+count,pollMs:opts.pollMs});series.current=null;if(token!==pollToken)break;completed++;images+=got.length;setProgress(completed,count,`${completed}/${count} terminée(s) · ${images} image(s)`)}
  const stoppedEarly=completed<count;
  if(token===pollToken||series.stopAfter){const m=stoppedEarly?`Série arrêtée : ${completed}/${count} générations · ${images} image(s) conservée(s).`:`Série terminée : ${completed}/${count} générations · ${images} image(s).`;status(m,true);setProgress(completed,count,m)}
  return {completed,images,count};
  }catch(e){if(token===pollToken){const m=`Série arrêtée après ${completed}/${count} : ${e.message}`;status(m);log(e.message);setProgress(completed,count,m)}throw e}
  finally{series=null;controls.forEach(e=>e.disabled=false);$("stopPolling").hidden=true;$("stopNow").hidden=true;updateGenerateLabel();window.oriaV2?.onSeriesState(false)}
 }
 button("generateComfy",async()=>{try{await runSeries()}catch(e){toast(e.message)}});
 // Arrêter la série : aucune nouvelle image n'est envoyée, celle en cours se termine et est conservée.
 function stopSeries(){if(!series)return;series.stopAfter=true;$("stopPolling").hidden=true;status("Arrêt demandé : l’image en cours se termine et sera conservée, aucune autre ne sera envoyée.",true);setProgress(series.done,series.count,"Arrêt après l’image en cours…")}
 // Arrêter maintenant : interrompt aussi le calcul en cours dans ComfyUI (images déjà reçues conservées).
 async function stopNow(){if(!series)return;const id=series.current;series.stopAfter=true;pollToken++;try{await comfy("/interrupt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(id?{prompt_id:id}:{})});if(id)await comfy("/queue",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({delete:[id]})}).catch(()=>{});status("Série interrompue. Les images déjà reçues sont conservées.")}catch(e){status("Série arrêtée côté ORIA ; interruption ComfyUI impossible : "+e.message)}}
 button("stopPolling",stopSeries);button("stopNow",()=>stopNow());
 window.oriaComfy={comfy,runSeries,stopSeries,stopNow,getObjectInfo,checkWorkflow,selectWorkflow,results:()=>seriesResults,busy:()=>!!series,workflowOptions,activeId:()=>activeWorkflowId,workflowJson:()=>workflow,savedWorkflows:()=>savedWorkflows,status,log,imageNode:()=>$("imageNode").value,addWorkflow:(name,obj,nodes)=>{const id="w-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);savedWorkflows.push({id,name,workflow:obj,nodes:nodes||{}});persistWorkflows();selectWorkflow(id,{announce:true});return id}};
}
function refreshMaintenance(){
 const count=$("comfyResults")?.children.length||0;
 const lines=($("comfyLog")?.textContent||"").split("\n").filter(Boolean).length;
 $("historySummary").textContent=count+" résultat"+(count===1?"":"s")+" · "+lines+" entrée"+(lines===1?"":"s")+" du journal";
 $("cacheSummary").textContent=(thumbCache.size+simpleThumbCache.size)+" miniature"+(thumbCache.size+simpleThumbCache.size===1?"":"s")+" · "+(cacheOrient?"aperçu en mémoire":"aperçu libéré");
}
function maintenanceMessage(message){$("maintenanceStatus").textContent=message;toast(message);refreshMaintenance()}
function generationBusy(){return Boolean($("generateComfy")?.disabled)}
function clearLocalHistory({confirmFirst=true}={}){
 if(generationBusy()){maintenanceMessage("Attends la fin de la génération ou arrête son suivi dans ComfyUI.");return false}
 if(confirmFirst&&!window.confirm("Effacer les résultats affichés et le journal de cette session ORIA ? Les fichiers ComfyUI et tes exports ne seront pas supprimés."))return false;
 pollToken++;
 for(const url of resultObjectUrls){URL.revokeObjectURL(url)}
 resultObjectUrls.clear();
 $("comfyResults")?.replaceChildren();
 if($("comfyLog"))$("comfyLog").textContent="";
 if($("comfyStatus")){$("comfyStatus").textContent="Historique ORIA effacé. Aucun fichier ComfyUI supprimé."; $("comfyStatus").style.borderColor="var(--line)"}
 refreshMaintenance();
 if(confirmFirst)maintenanceMessage("Historique ORIA effacé.");
 return true;
}
function clearLocalCache(){
 if(thumbObserver){thumbObserver.disconnect();thumbObserver=null}
 $("catalogue").replaceChildren();
 const count=thumbCache.size+simpleThumbCache.size;thumbCache.clear();resetSimplePreviewCache();cacheOrient=null;
 maintenanceMessage("Cache ORIA vidé : "+count+" miniature(s) libérée(s).");
}
button("clearHistory",()=>clearLocalHistory());
if($("clearComfyHistory"))button("clearComfyHistory",()=>clearLocalHistory());
button("clearCache",clearLocalCache);
button("resetSession",()=>{
 if(generationBusy()){maintenanceMessage("Attends la fin de la génération ou arrête son suivi avant de redémarrer.");return}
 if(!window.confirm("Effacer les brouillons non exportés, la photo courante et les résultats affichés ? ORIA reviendra à la démonstration ; les workflows enregistrés, les fichiers de galerie, favoris, le thème et l’adresse ComfyUI seront conservés."))return;
 const keys=["editDraft","lastPreset","promptMode","freePrompt","freeNegative","guideDraft19"];
 const failed=keys.filter(k=>!storage.remove(k));
 if(failed.length){maintenanceMessage("Le navigateur a refusé la suppression de certaines données. Vérifie ses paramètres avant de relancer.");return}
 clearLocalHistory({confirmFirst:false});
 // Reloading also releases all remaining image/canvas references and pending readers.
 location.replace(location.pathname+location.search+"#studio");location.reload();
});
const draft=storage.get("editDraft",null);
const start=ORIA_PRESETS.find(p=>p.id===storage.get("lastPreset","p1-1"))||ORIA_PRESETS[0];applyPreset(start);
if(draft?.version===1&&draft.edit){const d=draft.edit;for(const [k,,min,max] of [...editSpecs,...lightSpecs,...effectSpecs])if(Number.isFinite(d[k]))edit[k]=clamp(d[k],min,max);for(const k of ["primary","secondary"])if(/^#[0-9a-f]{6}$/i.test(d[k]))edit[k]=d[k];if([...$("visualEffect").options].some(o=>o.value===d.effect))edit.effect=d.effect;if([...$("visualEffect2").options].some(o=>o.value===d.effect2))edit.effect2=d.effect2;if([...$("cropRatio").options].some(o=>o.value===d.ratio))edit.ratio=d.ratio;selected=ORIA_PRESETS.find(p=>p.id===draft.preset)||null;simpleStyleId=(draft.simpleStyle==="original"||SIMPLE_STYLES.some(s=>s.id===draft.simpleStyle))?draft.simpleStyle:null;reflectEdit();renderQuick()}
$$("[data-ref]").forEach(b=>b.classList.toggle("selected",(b.dataset.ref==="yes")===reference));
setField("orientation","De face");setField("expression","Naturelle");setField("gaze","Libre");setField("frame","Tête et épaules");setField("ratio","4:5");setField("aperture","f/2.8");setField("hair","Préserver");restoreGuideDraft();guideReady=true;updatePrompt();renderQuick();
initGallery();initSimpleStudio();if(studioMode==="simple"&&!draft){selected=null;simpleStyleId="original";edit={...defaults};reflectEdit();renderQuick()}
loadImage(ORIA_DEMO,"Photo de démonstration",true).catch(()=>{});
if(location.hash)go(location.hash.slice(1));
// 2.1 : le nombre de générations est conservé (rapide, PRO et après redémarrage).
(()=>{const gc=$("generationCount");if(!gc)return;const sv=storage.get("generationCount21",null);if(sv&&[...gc.options].some(o=>o.value===String(sv)))gc.value=String(sv);gc.addEventListener("change",()=>storage.set("generationCount21",gc.value))})();
