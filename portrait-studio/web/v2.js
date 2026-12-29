"use strict";
// ORIA Portrait Studio 2.0 — modes Rapide / PRO, page Créer, Restauration, vérification des modèles,
// téléchargement groupé et sauvegarde des données. Tous les réglages restent ceux de la 1.9 (même état).
(()=>{
const V2={};window.oriaV2=V2;
const Q=storage.get("v2Quick",{task:"create",art:"oil"});if(!Q||typeof Q!=="object")Object.assign(Q,{task:"create",art:"oil"});
const saveQ=()=>storage.set("v2Quick",Q);
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==="class")e.className=v;else if(k==="text")e.textContent=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else if(v!==undefined&&v!==null&&v!==false)e.setAttribute(k,v===true?"":v)}e.append(...kids.filter(x=>x!==null&&x!==undefined));return e};
const fire=(node,type="change")=>node.dispatchEvent(new Event(type,{bubbles:true}));
const C=()=>window.oriaComfy;
const bridgeOK=()=>location.protocol==="http:"&&["127.0.0.1","localhost"].includes(location.hostname)&&location.port==="8765";

/* ---------- 1. Mode Rapide / Mode PRO ---------- */
const PRO_PAGES=["prompts","presets","identity","comfy"],QUICK_PAGES=["rapide"];
let uiMode=storage.get("uiMode","quick")==="pro"?"pro":"quick";
function setUiMode(mode,{keepPage=false}={}){
 uiMode=mode;storage.set("uiMode",mode);
 document.body.classList.toggle("ui-quick",mode==="quick");document.body.classList.toggle("ui-pro",mode==="pro");
 $("uiQuick").classList.toggle("selected",mode==="quick");$("uiPro").classList.toggle("selected",mode==="pro");
 $("uiQuick").setAttribute("aria-pressed",String(mode==="quick"));$("uiPro").setAttribute("aria-pressed",String(mode==="pro"));
 if(!keepPage){const cur=document.querySelector(".page.active")?.id;if(mode==="quick"&&PRO_PAGES.includes(cur))go("rapide");else if(mode==="pro"&&QUICK_PAGES.includes(cur))go("prompts");else if(cur==="rapide")renderQuick()}
}
const baseGo=go;
// Le changement de mode ne touche à aucun réglage : il ne change que l'affichage.
go=function(page){if(uiMode==="quick"&&PRO_PAGES.includes(page))setUiMode("pro",{keepPage:true});else if(uiMode==="pro"&&QUICK_PAGES.includes(page))setUiMode("quick",{keepPage:true});baseGo(page);if(page==="rapide")renderQuick();if(page==="restore")refreshRestoreUI();if(page==="maintenance")refreshDataCard()};
button("uiQuick",()=>{if(uiMode!=="quick"){setUiMode("quick");toast("Mode rapide : mêmes réglages, interface simplifiée.")}});
button("uiPro",()=>{if(uiMode!=="pro"){setUiMode("pro");toast("Mode PRO : tous les réglages avancés.")}});
const _loadImage=loadImage;loadImage=function(...a){return _loadImage.apply(this,a).then(r=>{refreshRef();return r})};

/* ---------- 2. Tâche et transformation artistique ---------- */
const TASKS=[["create","✨","Créer un portrait","Nouvelle image, avec ou sans ta photo"],["improve","🪄","Améliorer une photo","Lumière, netteté, bruit"],["restore","🖼️","Restaurer une photo ancienne","Rayures, couleurs, détails"],["art","🎨","Transformation artistique","Ta photo en œuvre d’art"]];
const ART_STYLES=[["oil","Peinture à l’huile","oil painting with visible brushstrokes","peinture à l’huile, touches de pinceau visibles"],["water","Aquarelle","delicate watercolor painting","aquarelle délicate"],["charcoal","Fusain","expressive charcoal drawing on textured paper","dessin au fusain sur papier texturé"],["pencil","Crayon","detailed graphite pencil drawing","dessin détaillé au crayon graphite"],["pop","Pop art","bold pop art screen print with flat vivid colors","sérigraphie pop art aux couleurs vives"],["comic","Illustration BD","clean comic book illustration with ink outlines","illustration de bande dessinée à l’encre"],["impress","Impressionniste","impressionist painting with soft broken color","peinture impressionniste"],["deco","Art déco","elegant art deco poster illustration","affiche art déco élégante"],["pastel","Pastel","soft pastel portrait","portrait au pastel doux"],["engrave","Gravure","fine engraving with cross-hatching","gravure fine en hachures"],["synth","Néon synthwave","neon synthwave digital art","art numérique néon synthwave"],["glass","Vitrail","stained glass artwork","vitrail"]];
V2.taskPhrase=lang=>{
 if(Q.task!=="art")return null;const a=ART_STYLES.find(x=>x[0]===Q.art)||ART_STYLES[0],fr=lang==="fr";
 return {text:reference?(fr?"Transforme ce portrait en "+a[3]+", en gardant la personne reconnaissable.":"Transform this portrait into a "+a[2]+", keeping the person clearly recognizable."):(fr?"Portrait réalisé en "+a[3]+".":"Portrait rendered as a "+a[2]+"."),finish:fr?"Œuvre de haute qualité, ressemblance fidèle, composition harmonieuse.":"High-quality artwork, faithful likeness, harmonious composition.",mono:["charcoal","pencil","engrave"].includes(a[0])};
};

/* ---------- 3. Page Créer (mode rapide) ---------- */
const FEATURED=["p3-1","p1-1","p2-1","p5-1","p9-1","p10-1","p11-1","p16-1","p13-1","p17-1","p33-1","p35-1"];
const STYLE_FR={"p3-1":"Beauté studio","p1-1":"Noir & blanc studio","p2-1":"Clair-obscur","p5-1":"Naturel maison","p9-1":"Heure dorée","p10-1":"Forêt","p11-1":"Bord de mer","p16-1":"Argentique","p13-1":"Nuit urbaine","p17-1":"Néon","p33-1":"Film noir","p35-1":"Tapis rouge"};
const POSE_GROUPS=[["body","Pose du sujet"],["expression","Expression"],["head","Position de la tête"],["eyes","État des yeux"]];
const COUNTS=[1,2,3,4,5,6,8,10];
function optionsOf(id){return [...$("p_"+id).options].map(o=>o.value)}
function buildQuick(){
 const t=$("qTasks");t.replaceChildren();
 for(const [id,icon,name,desc] of TASKS)t.append(el("button",{type:"button",class:"q-task","data-task":id,"aria-pressed":"false",onclick:()=>chooseTask(id)},el("span",{class:"q-icon","aria-hidden":"true",text:icon}),el("b",{text:name}),el("small",{text:desc})));
 const pose=$("qPose");pose.replaceChildren();
 for(const [id,title] of POSE_GROUPS){const g=el("div",{class:"chips q-chips",role:"group","aria-label":title,"data-field":id});for(const v of optionsOf(id))g.append(el("button",{type:"button","data-value":v,onclick:()=>{setField(id,v);identityPrompt=false;fire($("p_"+id))}},v));pose.append(el("p",{class:"small muted q-label",text:title}),g)}
 const fr=$("qFrames");fr.replaceChildren();
 for(const b of $$("#frameChoices [data-frame]")){const c=b.cloneNode(true);c.removeAttribute("id");c.onclick=()=>b.click();fr.append(c)}
 const cnt=$("qCount");cnt.replaceChildren();for(const n of COUNTS)cnt.append(el("button",{type:"button","data-count":String(n),onclick:()=>{$("generationCount").value=String(n);fire($("generationCount"));renderQuick()}},String(n)));
 $("qSubject").addEventListener("input",()=>{$("subject").value=$("qSubject").value;fire($("subject"),"input")});
 button("qRefYes",()=>document.querySelector('[data-ref="yes"]').click());button("qRefNo",()=>document.querySelector('[data-ref="no"]').click());
 $("qEngine").addEventListener("change",()=>{if(C()?.selectWorkflow($("qEngine").value,{announce:true}))ensureImageNode();renderQuick()});
 button("qGenerate",quickGenerate);button("qStop",()=>C()?.stopSeries());button("qStopNow",()=>C()?.stopNow());
 button("qEditPro",()=>go("prompts"));button("qZip",()=>zipResults());
 button("qLevelRules",()=>window.oriaPrompt?.setLevel("rules",{switchMode:false}));button("qLevelOllama",()=>window.oriaPrompt?.setLevel("ollama",{switchMode:false}));
 buildQuickHair();buildQuickAppearance();buildQuickAge();button("qMaskIris",()=> $("maskIris").click());
}
/* 2.1 : coiffure en mode rapide (mêmes réglages que le panneau PRO « Coiffure & couleurs »). */
const Q_HAIR=[["hair","Coupe",["Préserver","Court","Mi-longs","Long","Crête courte","Crête longue","Crâne rasé + mèche unique","Rasé","Crâne chauve","Dégradé","Coupe asymétrique","Tresses","Dreadlocks"]],["hairTexture","Texture",null],["hairColor","Couleur",null]];
const SWATCH={"Noirs":"#151515","Bruns foncés":"#3b2416","Châtains":"#6a4428","Blonds":"#d8b45c","Blond platine":"#ece6d4","Roux":"#b4471c","Auburn":"#8a3b1c","Gris":"#9a9a9a","Poivre et sel":"#7a7a7a","Blancs":"#f0f0f0","Rouge vif":"#e01a1a","Rose":"#f2a0c8","Violet":"#7a2fd0","Bleu électrique":"#1f6bff","Vert":"#14905a","Turquoise":"#18c0b0","Orange":"#f07818","Argent":"#c0c4cc","Arc-en-ciel":"linear-gradient(90deg,#e01a1a,#f2c80f,#1f9a3a,#1f6bff,#7a2fd0)"};
function buildQuickHair(){
 const box=$("qHair");box.replaceChildren();
 for(const [id,title,list] of Q_HAIR){const g=el("div",{class:"chips q-chips"+(id==="hairColor"?" q-swatches":""),role:"group","aria-label":title,"data-field":id});
  for(const v of list||optionsOf(id)){if(v==="Personnalisée")continue;const lab=v==="Préserver"||v==="Libre"?"Libre":v;const sw=SWATCH[v];g.append(el("button",{type:"button","data-value":v,title:lab,onclick:()=>{setField(id,v);identityPrompt=false;fire($("p_"+id))}},sw?el("span",{class:"sw","aria-hidden":"true",style:"background:"+sw}):null,lab))}
  if(id==="hairColor"){const pick=el("input",{type:"color",value:$("hairColor1").value,"aria-label":"Couleur personnalisée",oninput:e=>{$("hairColor1").value=e.target.value;setField("hairColor","Personnalisée");fire($("p_hairColor"));fire($("hairColor1"),"input")}});g.append(el("label",{class:"chip-pick","data-value":"Personnalisée"},pick,"Autre couleur"))}
  box.append(el("p",{class:"small muted q-label",text:title}),g)}
 const row=el("div",{class:"form-grid q-hair-more"});
 for(const id of ["hairHighlights","hairOmbre"]){const sel=el("select",{"aria-label":id==="hairHighlights"?"Mèches":"Dégradé de couleur","data-mirror":id,onchange:e=>{setField(id,e.target.value);fire($("p_"+id))}});for(const v of optionsOf(id))sel.append(el("option",{value:v,text:v}));row.append(el("label",{},id==="hairHighlights"?"Mèches":"Dégradé de couleur",sel))}
 row.append(el("label",{"data-show":"accent"},"Couleur des mèches",el("input",{type:"color",value:$("hairColor2").value,"aria-label":"Couleur des mèches ou du dégradé",oninput:e=>{$("hairColor2").value=e.target.value;fire($("hairColor2"),"input")}})));
 const CREATIVE=optionsOf("hair").slice(optionsOf("hair").indexOf("Undercut")).filter(v=>v!=="Personnalisée");
 const cre=el("select",{"aria-label":"Coupes créatives","data-creative":"",onchange:e=>{if(!e.target.value)return;setField("hair",e.target.value);identityPrompt=false;fire($("p_hair"))}},el("option",{value:"",text:"Coupes créatives…"}),...CREATIVE.map(v=>el("option",{value:v,text:v})));
 const lockRow=el("div",{class:"form-grid q-lock","data-show":"lock"});
 for(const [id,title] of [["lockPosition","Position de la mèche"],["lockLength","Longueur de la mèche"],["lockColor","Couleur de la mèche"]]){const sel=el("select",{"aria-label":title,"data-mirror":id,onchange:e=>{setField(id,e.target.value);fire($("p_"+id))}});for(const v of optionsOf(id))sel.append(el("option",{value:v,text:v}));lockRow.append(el("label",{},title,sel))}
 box.append(el("label",{class:"q-creative"},"Autres coupes",cre),lockRow,row,el("p",{id:"qHairHint",class:"small muted"}));
}
function buildQuickAge(){
 const box=$("qAge");if(!box)return;box.replaceChildren();
 for(const [id,title] of [["ageGroup","Âge (sujet fictif)"],["ageExact","Âge précis"]]){const sel=el("select",{"aria-label":title,"data-mirror":id,onchange:e=>{setField(id,e.target.value);fire($("p_"+id))}});for(const v of optionsOf(id))sel.append(el("option",{value:v,text:id==="ageExact"&&v!=="Libre"?v+" ans":v}));box.append(el("label",{},title,sel))}
 box.append(el("p",{id:"qAgeHint",class:"small muted"}));
}
function buildQuickAppearance(){
 const box=$("qAppearance");box.replaceChildren();
 for(const [id,title] of [["origin","Origine du sujet fictif"],["eyeColor","Couleur des iris"],["eyeIntensity","Intensité des iris"],["skinFinish","Finition de la peau"],["skinIntensity","Intensité de la finition"],["skin","Texture de base"]]){
  const sel=el("select",{"aria-label":title,"data-mirror":id,onchange:e=>{setField(id,e.target.value);fire($("p_"+id))}});
  for(const v of optionsOf(id))sel.append(el("option",{value:v,text:v}));
  box.append(el("label",{},title,sel));
 }
}
function renderQuickAppearance(){
 for(const sel of $$("#qAppearance [data-mirror]")){const p=$("p_"+sel.dataset.mirror);sel.value=p.value;sel.disabled=p.disabled;if(/Intensity$/.test(sel.dataset.mirror))sel.parentElement.hidden=p.disabled;}
 for(const sel of $$("#qAge [data-mirror]")){const p=$("p_"+sel.dataset.mirror);sel.value=p.value;sel.disabled=p.disabled}
 const ah=$("qAgeHint");if(ah)ah.textContent=reference?"Photo réelle : l’âge n’est jamais modifié.":"Facultatif, pour un sujet fictif. Ta description reste prioritaire.";
 $("qMaskIris").disabled=$("maskIris").disabled;
 $("qAppearanceHint").textContent=(reference?"Photo réelle : origine conservée. ":"Origine facultative, sujet fictif. ")+($("p_eyeColor").disabled?"Yeux fermés : couleur des iris non visible. ":"Noir et blanc + iris colorés : Color Splash automatique si activé.");
}
function renderQuickHair(){
 const lock=val("hair")==="Crâne rasé + mèche unique";const lr=$("qHair").querySelector('[data-show="lock"]');if(lr)lr.hidden=!lock;const mr=$("qHair").querySelector(".q-hair-more");if(mr)mr.hidden=lock;
 const cr=$("qHair").querySelector("[data-creative]");if(cr)cr.value=[...cr.options].some(o=>o.value===val("hair"))?val("hair"):"";
 const colG=$("qHair").querySelector('[data-field="hairColor"]');if(colG){colG.hidden=lock;colG.previousElementSibling.hidden=lock}
 for(const g of $$("#qHair [data-field]"))for(const b of g.querySelectorAll("[data-value]")){const on=b.dataset.value===val(g.dataset.field);b.classList.toggle("selected",on);if(b.tagName==="BUTTON")b.setAttribute("aria-pressed",String(on))}
 for(const s2 of $$("#qHair [data-mirror]"))s2.value=val(s2.dataset.mirror);
 const pk=$("qHair").querySelector('input[type=color][aria-label="Couleur personnalisée"]');if(pk&&document.activeElement!==pk)pk.value=$("hairColor1").value;
 const acc=$("qHair").querySelector('[data-show="accent"]');if(acc)acc.hidden=!(val("hairHighlights")==="Mèches de couleur"||val("hairOmbre")==="Vers une 2e couleur");
 const bald=val("hair")==="Crâne chauve";for(const id of ["hairTexture","hairColor"]){const g=$("qHair").querySelector('[data-field="'+id+'"]');if(g)g.classList.toggle("disabled",bald)}
 const sp=oriaHairSpec({...hairMenus()});if($("qHairHint"))$("qHairHint").textContent=lock?"Mèche unique isolée (pas une crête) : "+sp.en+".":bald?"Crâne chauve : texture et couleur ne s’appliquent pas.":sp.en?"Dans le prompt : "+sp.en:"Libre : la coiffure n’est pas imposée (ta description reste prioritaire).";
}
function chooseTask(id){
 if(id==="improve"||id==="restore"){applyRestorePreset(id==="improve"?"improve":"old");go("restore");return}
 Q.task=id;saveQ();if(id==="art"&&!reference)document.querySelector('[data-ref="yes"]').click();else updatePrompt();renderQuick();
}
function renderStyles(){
 const box=$("qStyles");box.replaceChildren();
 if(Q.task==="art"){$("qStyleTitle").textContent="Style artistique";for(const [id,name] of ART_STYLES)box.append(el("button",{type:"button",class:"q-style art"+(Q.art===id?" selected":""),"aria-pressed":String(Q.art===id),onclick:()=>{Q.art=id;saveQ();updatePrompt();renderQuick()}},el("span",{class:"swatch art-"+id,"aria-hidden":"true"}),el("b",{text:name})));return}
 $("qStyleTitle").textContent="Style photographique";const cur=$("promptPreset").value;
 for(const id of FEATURED){const p=ORIA_PRESETS.find(x=>x.id===id);if(!p)continue;const sw=el("span",{class:"swatch","aria-hidden":"true"});sw.style.setProperty("--c1",p.primary);sw.style.setProperty("--c2",p.secondary);box.append(el("button",{type:"button",class:"q-style"+(cur===id?" selected":""),"aria-pressed":String(cur===id),title:p.name,onclick:()=>{$("promptPreset").value=id;fire($("promptPreset"));renderQuick()}},sw,el("b",{text:STYLE_FR[id]||p.name}),el("small",{text:p.name})))}
 const more=el("select",{"aria-label":"Autres styles",class:"q-more"});more.append(el("option",{value:"",text:FEATURED.includes(cur)?"Autres styles (400)…":"Style choisi : "+(ORIA_PRESETS.find(p=>p.id===cur)?.name||"")}));for(const p of ORIA_PRESETS)more.append(el("option",{value:p.id,text:p.name+" · "+p.category}));more.onchange=()=>{if(more.value){$("promptPreset").value=more.value;fire($("promptPreset"));renderQuick()}};box.append(more);
}
function sizeFor(q){try{return oriaSize(val("ratio"),q,Number($("sizeAlignment").value))}catch{return null}}
function refreshRef(){
 const on=reference;$("qRefYes").classList.toggle("selected",on);$("qRefNo").classList.toggle("selected",!on);$("qRefYes").setAttribute("aria-pressed",String(on));$("qRefNo").setAttribute("aria-pressed",String(!on));$("qRefZone").hidden=!on;
 const cv=$("qRefThumb"),cx=cv.getContext("2d");cx.clearRect(0,0,cv.width,cv.height);
 if(source&&!isDemo){const s=Math.min(cv.width/source.width,cv.height/source.height);cx.drawImage(source,(cv.width-source.width*s)/2,(cv.height-source.height*s)/2,source.width*s,source.height*s);$("qRefName").textContent=sourceName}
 else $("qRefName").textContent="Aucune photo choisie : importe la photo de la personne.";
}
function workflowHasImage(w){return Object.values(w||{}).some(n=>n.class_type==="LoadImage")}
function workflowFamily(w){const t=JSON.stringify(w||{}).toLowerCase();return /supir/.test(t)?"SUPIR":/qwen[_-]?image[_-]?edit|textencodeqwenimageedit/.test(t)?"Qwen Image Edit":/krea/.test(t)?"Krea2":/flux/.test(t)?"FLUX":/realvis/.test(t)?"RealVisXL":/sdxl|xl/.test(t)?"SDXL":""}
function ensureImageNode(){const sel=$("imageNode");if(!sel)return;if(reference&&!sel.value){const opts=[...sel.options].filter(o=>o.value);if(opts.length===1){sel.value=opts[0].value;fire(sel)}}if(!reference&&sel.value){sel.value="";fire(sel)}}
function renderEngine(){
 const sel=$("qEngine"),c=C();if(!c){sel.replaceChildren(el("option",{text:"ComfyUI indisponible dans cette version"}));sel.disabled=true;return}
 const cur=c.activeId();sel.replaceChildren();
 for(const [id,name] of c.workflowOptions()){const w=id==="krea2"?ORIA_BUILTIN_KREA:c.savedWorkflows().find(x=>x.id===id)?.workflow;const fam=workflowFamily(w),img=workflowHasImage(w);sel.append(el("option",{value:id,text:name+(fam&&!name.includes(fam)?" · "+fam:"")+(img?" · avec photo":" · texte seul")}))}
 sel.value=cur;sel.disabled=c.busy();
 const w=c.workflowJson(),img=workflowHasImage(w);let hint="";
 if(reference&&!img){const alt=c.savedWorkflows().filter(x=>workflowHasImage(x.workflow));hint=alt.length?"Ce moteur ne lit pas de photo. Choisis : "+alt.map(x=>x.name).join(", ")+".":"Avec ta photo, il faut un workflow avec entrée image (ex. Qwen Image Edit) : ajoute-le une fois en mode PRO → ComfyUI → Ajouter un workflow."}
 else if(!reference&&img)hint="Ce moteur attend une photo : choisis « Avec ma photo » ou Krea2 Turbo.";
 else hint=bridgeOK()?"Prêt. Les images sont générées une par une.":"Ouvre ORIA avec son raccourci Bureau pour générer avec ComfyUI.";
 $("qEngineHint").textContent=hint;$("qEngineHint").classList.toggle("warning",/ne lit pas|attend une photo|Ouvre ORIA|il faut/.test(hint));
}
function renderQuick(){
 if(!$("qTasks").children.length)buildQuick();
 for(const b of $$("#qTasks [data-task]")){const on=b.dataset.task===Q.task;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on))}
 refreshRef();renderStyles();renderQuickHair();renderQuickAppearance();window.oriaSplash?.renderQuick($("qSplash"));
 const lvl=window.oriaPrompt?.level()||"rules";for(const [id,on] of [["qLevelRules",lvl==="rules"],["qLevelOllama",lvl==="ollama"]]){$(id).classList.toggle("selected",on);$(id).setAttribute("aria-pressed",String(on))}
 if(document.activeElement!==$("qSubject"))$("qSubject").value=$("subject").value;
 for(const b of $$("#qFrames [data-frame]")){const on=b.dataset.frame===val("frame");b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on))}
 for(const g of $$("#qPose [data-field]"))for(const b of g.children){const on=b.dataset.value===val(g.dataset.field);b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on))}
 const qBox=$("qQuality");qBox.replaceChildren();const [cw,ch]=readSize();
 ["Rapide","Équilibrée","Haute définition"].forEach((name,q)=>{const s=sizeFor(q),on=!customSize&&$("sizeQuality").value===String(q);qBox.append(el("button",{type:"button",class:"q-q"+(on?" selected":""),"aria-pressed":String(on),onclick:()=>{$("sizeQuality").value=String(q);fire($("sizeQuality"));renderQuick()}},el("b",{text:name}),el("small",{text:s?s[0]+" × "+s[1]+" px":""}),q===2?el("small",{class:"warn",text:"plus lent · 8 Go de VRAM"}):null))});
 if(customSize)qBox.append(el("p",{class:"small muted",text:"Dimensions personnalisées (mode PRO) : "+cw+" × "+ch+" px. Un choix ci-dessus les remplace."}));
 const count=$("generationCount")?.value||"1";
 for(const b of $$("#qCount [data-count]")){const on=b.dataset.count===count;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on))}
 if(!COUNTS.includes(Number(count))&&!$("qCount").querySelector('[data-count="'+count+'"]'))$("qCount").append(el("button",{type:"button","data-count":count,class:"selected","aria-pressed":"true"},count));
 const task=TASKS.find(t=>t[0]===Q.task),style=Q.task==="art"?(ART_STYLES.find(a=>a[0]===Q.art)||ART_STYLES[0])[1]:(STYLE_FR[$("promptPreset").value]||ORIA_PRESETS.find(p=>p.id===$("promptPreset").value)?.name);
 $("qSummary").replaceChildren(...[["Création",task?.[2]],["Photo",reference?(source&&!isDemo?"avec ta photo":"avec photo (à choisir)"):"sans photo"],["Style",style],["Cadrage",val("frame")],["Taille",cw+" × "+ch+" px"],["Nombre",count+" image"+(count==="1"?"":"s")],["Prompt",(window.oriaPrompt?.level()==="ollama"?"intelligent · Ollama":"intelligent · règles locales")],["Coiffure",val("hair")==="Préserver"&&val("hairColor")==="Libre"?"libre":[val("hair"),val("hairColor")].filter(v=>!["Préserver","Libre"].includes(v)).join(" · ")],["Origine",reference?"préservée":val("origin")],["Iris",$("p_eyeColor").disabled?"non visibles":val("eyeColor")],["Finition peau",val("skinFinish")],["Couleur sélective",window.oriaSplash?.summary()||(window.oriaPrompt?.context()?.selective.length?"automatique":"non")]].map(([k,v])=>el("li",{},el("span",{text:k}),el("b",{text:v||"—"}))));
 renderEngine();
 const busy=!!C()?.busy();$("qGenerate").disabled=busy||!C();$("qGenerate").textContent=busy?"Génération en cours…":"✨ Générer "+count+" image"+(count==="1"?"":"s");
 const qp=window.oriaPrompt;$("qPrompt").textContent=(qp?qp.smart():activePrompt("en"))+($("negativeNode")?.value?"\n\nNégatif : "+(qp?qp.negative():activeNegative("en")):"\n\n(Ce workflow n’a pas de nœud négatif : aucun négatif transmis.)");
 $("qZip").disabled=!(C()?.results().length);
}
async function quickGenerate(){
 const c=C();if(!c)return toast("La génération ComfyUI n’est pas disponible ici.");
 if(reference&&(!source||isDemo))return toast("Choisis d’abord ta photo de référence.");
 ensureImageNode();
 try{await c.runSeries({label:Q.task==="art"?"Transformation":"Portrait",smart:true})}catch(e){$("qProgressText").textContent=e.message;toast(e.message)}finally{renderQuick()}
}

/* ---------- 4. Notes du prompt, prompt exact, modification ---------- */
V2.renderQuick=()=>{if($("rapide")?.classList.contains("active"))renderQuick()};
V2.splashForPrompt=()=>window.oriaSplash?.forPrompt()||null;
V2.onPromptUpdate=ctx=>{
 const notes=[];const quickOnly=promptMode!=="smart";if(!ctx&&window.oriaPrompt)ctx=window.oriaPrompt.context();
 if(ctx){
  const k=ctx.source.kind;
  if(quickOnly)notes.push(["info","Le mode PRO est en prompt "+(promptMode==="free"?"libre (ton texte est conservé intact)":"guidé")+" ; le mode Rapide utilise le prompt intelligent."]);
  if(ctx.rewrite)notes.push(["ok","Niveau Intelligent : prompt reformulé par "+ctx.rewrite.model+" (local)"+(ctx.rewrite.missing?.length?", éléments essentiels rajoutés : "+ctx.rewrite.missing.join(", "):"")+"."]);
  else if(window.oriaPrompt?.level()==="ollama")notes.push(["warn","Niveau Intelligent : la reformulation Ollama sera faite au moment de générer (ou clique « Reformuler maintenant »). En attendant, prompt des règles locales."]);
  if(k==="ollama")notes.push(["ok","Traduction : Ollama (modèle local) — vérifie le texte anglais ci-dessous."]);
  else if(k==="dictionnaire")notes.push([ctx.source.unknown.length?"warn":"ok","Traduction partielle par dictionnaire local (mots-clés de portrait, pas une traduction complète)."+(ctx.source.unknown.length?" Mots gardés en français : "+[...new Set(ctx.source.unknown)].slice(0,10).join(", ")+". Pour tout traduire : Traduction locale Ollama (mode PRO → Prompts).":"")]);
  else if(k==="anglais")notes.push(["ok","Description déjà en anglais : transmise sans traduction."]);
  for(const n of ctx.notes)notes.push([n.type==="conflit"?"warn":"info",n.text,n.splash]);
  if(ctx.excl.length)notes.push(["info","Exclusions comprises : "+ctx.excl.join(", ")+" (ajoutées au prompt négatif)."]);
  const words=activePrompt("en").split(/\s+/).length;
  for(const t of oriaModelTips($("promptModel").value,{reference,words,hasNegative:!!$("negativeNode")?.value}))notes.push(["tip",t]);
 }
 if(promptMode==="free")notes.push(["info","Prompt libre : transmis exactement tel qu’écrit, sans traduction ni ajout."]);
 if(Q.task==="art")notes.push(["info","Transformation artistique active ("+(ART_STYLES.find(a=>a[0]===Q.art)||ART_STYLES[0])[1]+"), choisie dans Créer."]);
 const render=(box,list)=>{if(!box)return;box.replaceChildren(...list.map(([t,x,sp])=>el("p",{class:"note "+t},x,sp?el("button",{type:"button",class:"link",onclick:()=>{window.oriaSplash?.adopt(sp);go("splash")}},"Régler dans Color Splash →"):null)))};
 render($("smartNotes"),promptMode==="smart"?notes:notes.filter(n=>/^(Prompt libre|Transformation artistique)/.test(n[1])));render($("qNotes"),notes.filter(n=>!/^Prompt libre/.test(n[1])));
 const pos=activePrompt("en"),neg=activeNegative("en");$("exactPrompt").textContent=pos||"(vide)";
 $("exactNegative").textContent=$("negativeNode")?.value?"Négatif transmis : "+(neg||"(vide)"):"Le workflow choisi n’a pas de nœud négatif sélectionné : aucun négatif n’est transmis.";
 $("editSmart").hidden=promptMode==="free";
 renderSizePresets();
 if($("rapide").classList.contains("active"))renderQuick();
};
function renderSizePresets(){
 const box=$("sizePresets");if(!box)return;const r=val("ratio"),list=ORIA_SIZE_PRESETS[r]||[],[w,h]=readSize();
 box.replaceChildren(...list.map(([pw,ph])=>el("button",{type:"button",class:pw===w&&ph===h?"selected":"","aria-pressed":String(pw===w&&ph===h),onclick:()=>{$("genWidth").value=pw;$("genHeight").value=ph;const q=ORIA_RATIOS[r]?.findIndex(([a,b])=>a===pw&&b===ph);customSize=!(q>=0&&String(q)===$("sizeQuality").value&&$("sizeAlignment").value==="1");updatePrompt()}},pw+" × "+ph)));
}
button("editSmart",()=>{const pos=activePrompt(lang),neg=activeNegative(lang);freePrompt=pos;freeNegative=neg;storage.set("freePrompt",pos);storage.set("freeNegative",neg);changePromptMode("free");$("promptOut").focus();toast("Texte copié en prompt libre : il sera transmis tel que tu l’écris.")});

/* ---------- 5. Progression, résultats, ZIP ---------- */
V2.onProgress=p=>{for(const [bar,txt] of [["qProgress","qProgressText"],["rProgress",null]]){const b=$(bar);if(!b)continue;b.hidden=false;b.max=p.count;b.value=p.done}if(restoreRun)$("rStatus").textContent=p.text;else $("qProgressText").textContent=p.text};
V2.onSeriesState=running=>{$("qStop").hidden=!running;$("qStopNow").hidden=!running;$("rGenerate").disabled=running;renderQuick()};
V2.onCountChange=()=>{if($("rapide").classList.contains("active"))renderQuick()};
V2.onWorkflowChange=()=>{if($("rapide")?.classList.contains("active"))renderQuick();if($("restore")?.classList.contains("active"))refreshRestoreUI()};
V2.onResult=item=>{
 const box=$("qResults");if(box.querySelector("p.small"))box.replaceChildren();
 const a=el("a",{href:item.url,download:item.filename,class:"q-thumb",title:"Télécharger "+item.filename},el("img",{src:item.url,alt:item.label||"Création"}),el("span",{text:(item.label||"")+(item.seed!==undefined?" · seed "+item.seed:"")}));
 box.prepend(a);$("qZip").disabled=false;$("zipResults").disabled=false;
 if(restoreRun)addGenerativeVersion(item);
};
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){let c=0xffffffff;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xffffffff)>>>0}
// ZIP sans compression (les PNG/JPEG le sont déjà) : un seul fichier pour toute la série.
function makeZip(files){
 const parts=[],central=[];let off=0;const enc=new TextEncoder(),d=new Date(),dt=((d.getFullYear()-1980)<<25)|((d.getMonth()+1)<<21)|(d.getDate()<<16)|(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
 for(const f of files){const name=enc.encode(f.name),crc=crc32(f.data),h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint32(10,dt,true);h.setUint32(14,crc,true);h.setUint32(18,f.data.length,true);h.setUint32(22,f.data.length,true);h.setUint16(26,name.length,true);parts.push(new Uint8Array(h.buffer),name,f.data);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint32(12,dt,true);c.setUint32(16,crc,true);c.setUint32(20,f.data.length,true);c.setUint32(24,f.data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);central.push(new Uint8Array(c.buffer),name);off+=30+name.length+f.data.length}
 const size=central.reduce((s,x)=>s+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);
 return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:"application/zip"});
}
V2.makeZip=makeZip;V2.loadRestore=f=>loadRestore(f);
async function zipResults(){
 const items=C()?.results()||[];if(!items.length)return toast("Aucune création à télécharger.");
 const files=[];for(const [i,it] of items.entries()){const ext=(it.filename.match(/\.(png|jpe?g|webp)$/i)?.[1]||"png").toLowerCase();files.push({name:"ORIA_"+String(i+1).padStart(3,"0")+(it.seed!==undefined?"_seed"+it.seed:"")+"."+ext,data:new Uint8Array(await it.blob.arrayBuffer())})}
 const url=URL.createObjectURL(makeZip(files)),a=el("a",{href:url,download:timedName("ORIA_Creations","zip")});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast(files.length+" image(s) dans un seul fichier ZIP.");
}
if($("zipResults"))button("zipResults",zipResults);

/* ---------- 6. Restauration ---------- */
const R={orig:null,name:"",versions:[],current:null,origSaved:false};let restoreRun=false;
const LEVELS=[["1","Léger"],["2","Moyen"],["3","Fort"]];
const GEN_OPTIONS=[["damage","Réparer les dégâts (déchirures, taches, plis)",true],["color","Coloriser une photo noir et blanc",false],["detail","Améliorer les détails et la résolution",false],["background","Changer l’arrière-plan",false]];
function buildRestore(){
 const box=$("rLocal");box.replaceChildren();
 for(const [key,label] of ORIA_RESTORE_STEPS){const cb=el("input",{type:"checkbox",id:"rl_"+key});const lv=el("select",{id:"rlv_"+key,"aria-label":"Intensité "+label});for(const [v,t] of LEVELS)lv.append(el("option",{value:v,text:t}));lv.value="2";if(key==="upscale")lv.hidden=true;box.append(el("div",{class:"r-row"},el("label",{class:"check"},cb,document.createTextNode(" "+label)),lv))}
 const g=$("rGen");g.replaceChildren(el("label",{class:"check locked"},el("input",{type:"checkbox",checked:true,disabled:true}),document.createTextNode(" Préserver l’identité du visage (toujours actif, prioritaire)")));
 for(const [key,label,on] of GEN_OPTIONS){const cb=el("input",{type:"checkbox",id:"rg_"+key});cb.checked=on;cb.addEventListener("change",updateRestorePrompt);g.append(el("label",{class:"check"},cb,document.createTextNode(" "+label)))}
 $("rBgText").addEventListener("input",updateRestorePrompt);
 button("rImport",()=>$("rFile").click());$("rFile").addEventListener("change",()=>{const f=$("rFile").files[0];$("rFile").value="";if(f)loadRestore(f)});
 const stage=$("rStage");stage.addEventListener("dragover",e=>e.preventDefault());stage.addEventListener("drop",e=>{e.preventDefault();const f=e.dataTransfer?.files[0];if(f)loadRestore(f)});
 for(const b of $$("[data-rpreset]"))b.onclick=()=>applyRestorePreset(b.dataset.rpreset);
 input("rSlider",drawCompare);button("rApply",applyLocal);button("rGenerate",runGenerative);
 button("rPng",()=>exportRestore("image/png"));button("rJpg",()=>exportRestore("image/jpeg"));
 $("rWorkflow").addEventListener("change",()=>{if($("rWorkflow").value&&C()?.selectWorkflow($("rWorkflow").value,{announce:true}))ensureRestoreImageNode();refreshRestoreUI()});
}
function applyRestorePreset(kind){
 if(!$("rLocal").children.length)buildRestore();
 const conf=kind==="old"?{scratches:2,denoise:2,light:2,tone:2,sharpen:1,upscale:R.orig&&Math.max(R.orig.width,R.orig.height)<1400?1:0}:{denoise:1,light:2,tone:1,sharpen:2};
 for(const [key] of ORIA_RESTORE_STEPS){$("rl_"+key).checked=!!conf[key];if(conf[key])$("rlv_"+key).value=String(conf[key])}
 for(const b of $$("[data-rpreset]")){b.classList.toggle("selected",b.dataset.rpreset===kind);b.setAttribute("aria-pressed",String(b.dataset.rpreset===kind))}
 $("rg_damage").checked=kind==="old";updateRestorePrompt();
}
function loadRestore(file){
 const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const s=Math.min(1,4096/Math.max(img.naturalWidth,img.naturalHeight)),c=canvas(Math.round(img.naturalWidth*s),Math.round(img.naturalHeight*s));c.getContext("2d").drawImage(img,0,0,c.width,c.height);R.orig=c;R.file=file;R.name=file.name.replace(/\.[^.]+$/,"");R.origSaved=false;R.versions=[{id:"original",label:"Original",canvas:c}];R.current="original";$("rStatus").textContent="Photo chargée : "+c.width+" × "+c.height+" px. L’original reste intact.";refreshRestoreUI()};img.onerror=()=>toast("Impossible de lire cette image.");img.src=reader.result};reader.readAsDataURL(file);
}
function versionCanvas(id){return R.versions.find(v=>v.id===id)?.canvas}
function drawCompare(){
 const cv=$("rCanvas");if(!R.orig){cv.width=cv.height=1;$("rEmpty").hidden=false;return}$("rEmpty").hidden=true;
 const after=versionCanvas(R.current)||R.orig,W=after.width,H=after.height,sc=Math.min(1,1400/Math.max(W,H));
 cv.width=Math.round(W*sc);cv.height=Math.round(H*sc);const cx=cv.getContext("2d");cx.imageSmoothingQuality="high";cx.drawImage(after,0,0,cv.width,cv.height);
 if(R.current!=="original"){const x=Math.round(cv.width*$("rSlider").value/100);cx.save();cx.beginPath();cx.rect(0,0,x,cv.height);cx.clip();cx.drawImage(R.orig,0,0,cv.width,cv.height);cx.restore();cx.fillStyle="#fff";cx.fillRect(x-1,0,2,cv.height)}
 $("rDims").textContent=(R.versions.find(v=>v.id===R.current)?.label||"")+" · "+W+" × "+H+" px";
}
function refreshRestoreUI(){
 if(!$("rLocal").children.length){buildRestore();applyRestorePreset("improve")}
 const vb=$("rVersions");vb.replaceChildren(...R.versions.map(v=>el("button",{type:"button",class:v.id===R.current?"selected":"","aria-pressed":String(v.id===R.current),onclick:()=>{R.current=v.id;refreshRestoreUI()}},v.label)));
 $("rPng").disabled=$("rJpg").disabled=!R.orig;$("rApply").disabled=!R.orig;
 $("rTagLeft")?.toggleAttribute("hidden",R.current==="original");
 const c=C(),sel=$("rWorkflow");sel.replaceChildren();
 if(c){const list=c.savedWorkflows().filter(x=>workflowHasImage(x.workflow));sel.append(el("option",{value:"",text:list.length?"Choisir un workflow avec photo…":"Aucun workflow avec photo"}));for(const x of list){const f=workflowFamily(x.workflow);sel.append(el("option",{value:x.id,text:x.name+(f?" · "+f:"")}))}sel.value=list.some(x=>x.id===c.activeId())?c.activeId():"";
  $("rWorkflowHint").textContent=list.length?(sel.value?"Le workflow détermine le modèle (Qwen Image Edit, SUPIR…). Le résultat est ajouté aux versions, l’original reste intact.":"Choisis le workflow qui servira à la restauration."):"Ajoute une fois ton workflow Qwen Image Edit ou SUPIR au format API : mode PRO → ComfyUI → Ajouter un workflow.";
  $("rGenerate").disabled=!R.orig||!sel.value||c.busy()}
 else{sel.append(el("option",{text:"ComfyUI indisponible"}));$("rGenerate").disabled=true}
 updateRestorePrompt();drawCompare();
}
document.querySelector(".r-tag.left")&&(document.querySelector(".r-tag.left").id="rTagLeft");
function restoreOptions(){const o={};for(const [key] of ORIA_RESTORE_STEPS)o[key]=$("rl_"+key).checked?Number($("rlv_"+key).value):0;return o}
let restoreWorker=null;
function workerSource(){const fns=[rImg,rCopy,rScratches,rDenoise,rBlur,rSharpen,rPercentile,rLight,rTone,rUpscale2,oriaRestoreLocal].map(f=>f.toString()).join("\n");return "\"use strict\";const rLum="+rLum.toString()+";\n"+fns+"\nconst ORIA_RESTORE_STEPS=[['scratches','Réduire rayures et poussières',rScratches],['denoise','Réduire le bruit',rDenoise],['light','Corriger l’éclairage',rLight],['tone','Teint naturel',rTone],['upscale','Agrandir ×2',rUpscale2],['sharpen','Améliorer la netteté',rSharpen]];\nonmessage=e=>{const r=oriaRestoreLocal(e.data.image,e.data.options);postMessage({image:r.image,done:r.done},[r.image.data.buffer])}"}
function processLocal(im,options){
 return new Promise(resolve=>{
  try{if(!restoreWorker)restoreWorker=new Worker(URL.createObjectURL(new Blob([workerSource()],{type:"text/javascript"})));const w=restoreWorker;w.onmessage=e=>resolve(e.data);w.onerror=()=>{restoreWorker=null;resolve(oriaRestoreLocal(im,options))};w.postMessage({image:im,options})}
  catch{setTimeout(()=>resolve(oriaRestoreLocal(im,options)),20)}
 });
}
async function applyLocal(){
 if(!R.orig)return toast("Choisis d’abord une photo.");const o=restoreOptions();if(!Object.values(o).some(Boolean))return toast("Coche au moins une retouche.");
 $("rApply").disabled=true;$("rStatus").textContent="Retouche locale en cours… (quelques secondes pour une grande photo)";
 try{const src=R.orig.getContext("2d").getImageData(0,0,R.orig.width,R.orig.height);const t0=performance.now();const r=await processLocal({width:src.width,height:src.height,data:src.data},o);const c=canvas(r.image.width,r.image.height);c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(r.image.data),r.image.width,r.image.height),0,0);
  R.versions=R.versions.filter(v=>v.id!=="local");R.versions.splice(1,0,{id:"local",label:"Retouche locale",canvas:c});R.current="local";$("rStatus").textContent="Retouche locale appliquée ("+Math.round(performance.now()-t0)/1000+" s) : "+r.done.join(", ")+". Visage inchangé.";refreshRestoreUI()}
 catch(e){$("rStatus").textContent="Retouche impossible : "+e.message}finally{$("rApply").disabled=false}
}
function restorePrompt(){
 const p=["Restore this photograph of a real person.","Preserve the person's identity exactly: same face shape, facial features, proportions, expression, age and skin tone; do not change or beautify the face."];
 if($("rg_damage")?.checked)p.push("Remove scratches, dust, stains, creases and tears, and repair damaged areas naturally.");
 if($("rg_color")?.checked)p.push("Colorize the black and white photo with natural, realistic and period-appropriate colors and natural skin tones.");
 if($("rg_detail")?.checked)p.push("Enhance fine details, sharpness and resolution naturally, without adding artificial texture.");
 if($("rg_background")?.checked){const bg=oriaTranslateFR($("rBgText").value).text;p.push(bg?"Replace the background with: "+bg+". Keep the person unchanged.":"Replace the background with a clean, neutral studio background. Keep the person unchanged.")}
 p.push("Keep the original composition, framing and clothing. Photorealistic result.");return p.join(" ");
}
const RESTORE_NEG="different person, changed face, altered facial features, distorted face, plastic skin, oversmoothing, cartoon, painting, extra fingers, text, watermark";
function updateRestorePrompt(){if($("rPrompt"))$("rPrompt").textContent=restorePrompt()+"\n\nNégatif (si le workflow en a un) : "+RESTORE_NEG}
function ensureRestoreImageNode(){const sel=$("imageNode");if(sel&&!sel.value){const opts=[...sel.options].filter(o=>o.value);if(opts.length===1){sel.value=opts[0].value;fire(sel)}}}
async function runGenerative(){
 const c=C();if(!c||!R.orig)return;if(!$("rWorkflow").value)return toast("Choisis un workflow avec photo.");
 ensureRestoreImageNode();if(!$("imageNode").value){go("comfy");$("workflowExpert").open=true;return toast("Sélectionne une fois l’entrée image (LoadImage) de ce workflow.")}
 const src=versionCanvas("local")||R.orig;restoreRun=true;$("rStatus").textContent="Envoi à ComfyUI de la version « "+(src===R.orig?"Original":"Retouche locale")+" »…";
 try{await c.runSeries({prompt:restorePrompt(),negative:RESTORE_NEG,reference:true,refCanvas:src,count:1,seedMode:"random",label:"Restauration IA"})}
 catch(e){$("rStatus").textContent=e.message;toast(e.message)}finally{restoreRun=false;refreshRestoreUI()}
}
function addGenerativeVersion(item){const img=new Image();img.onload=()=>{const c=canvas(img.naturalWidth,img.naturalHeight);c.getContext("2d").drawImage(img,0,0);const n=R.versions.filter(v=>v.id.startsWith("ia")).length+1;R.versions.push({id:"ia"+n,label:"IA "+n+" (générative)",canvas:c});R.current="ia"+n;refreshRestoreUI();$("rStatus").textContent="Version IA ajoutée : compare bien le visage avec l’original."};img.src=item.url}
async function exportRestore(type){
 const v=R.versions.find(x=>x.id===R.current);if(!v)return;const ext=type==="image/png"?"png":"jpg",data=v.canvas.toDataURL(type,.95);
 if($("rKeepOriginal").checked&&!R.origSaved&&galleryEnabled()){try{await gallerySaveBlob(R.file,"Ajout");R.origSaved=true}catch(e){toast("Original non copié : "+e.message)}}
 await saveStudioPortrait(data,timedName("ORIA_Restauration_"+(R.name||"photo").replace(/[^\w-]+/g,"_").slice(0,40)+"_"+v.id,ext),type);
}

/* ---------- 7. Modèles disponibles (lecture seule de ComfyUI) ---------- */
const FAMILIES=[["Krea2 Turbo",/krea/i,"Conseillé sur 8 Go (version int8) : rapide, très bon en portrait texte."],["FLUX",/flux/i,"Sur 8 Go : versions fp8 ou GGUF Q4–Q5 conseillées ; plus lent que Krea2."],["Qwen Image Edit",/qwen.?image.?edit/i,"Retouche à partir d’une photo. Sur 8 Go : version GGUF (Q3–Q4) et LoRA « lightning » conseillés."],["RealVisXL",/realvis/i,"SDXL photoréaliste : à l’aise sur 8 Go en 832 × 1216 ; utilise le prompt négatif."],["SUPIR",/supir/i,"Agrandissement / restauration très gourmand : préférer des tuiles et 1024 px sur 8 Go."]];
async function checkModels(){
 const out=$("modelReport");out.replaceChildren(el("p",{class:"small muted",text:"Lecture de ComfyUI…"}));
 try{const c=C(),info=await c.getObjectInfo(true);let stats=null;try{stats=await (await c.comfy("/system_stats")).json()}catch{}
  const files=new Set();for(const [cls,def] of Object.entries(info)){if(!/loader|load|supir/i.test(cls))continue;for(const spec of Object.values({...(def.input?.required||{}),...(def.input?.optional||{})})){const ch=Array.isArray(spec?.[0])?spec[0]:spec?.[0]==="COMBO"?spec[1]?.options:null;if(Array.isArray(ch))for(const f of ch)if(typeof f==="string"&&/\.(safetensors|ckpt|gguf|pth|bin|sft|pt)$/i.test(f))files.add(f)}}
  const nodes=Object.keys(info),rows=[];
  const dev=stats?.devices?.[0];if(dev){const gb=dev.vram_total/1073741824;rows.push(el("p",{class:"note "+(gb<9?"tip":"ok"),text:"Carte graphique : "+String(dev.name||"").replace(/^cuda:\d+\s*/,"")+" · "+gb.toFixed(1)+" Go de VRAM"+(gb<9?" — privilégie Rapide/Équilibrée, une image à la fois.":"")}))}
  for(const [name,re,tip] of FAMILIES){const fs=[...files].filter(f=>re.test(f)),ns=name==="SUPIR"?nodes.filter(n=>re.test(n)):[];const ok=fs.length||ns.length;rows.push(el("div",{class:"model-row "+(ok?"ok":"missing")},el("b",{text:(ok?"✓ ":"✗ ")+name}),el("span",{class:"small",text:ok?(fs.slice(0,3).join(", ")+(fs.length>3?" …":"")+(ns.length?(fs.length?" · ":"")+"nœuds : "+ns.slice(0,3).join(", "):"")):"Aucun fichier de modèle trouvé dans ComfyUI (rien n’est téléchargé automatiquement)."}),el("span",{class:"small muted",text:tip})))}
  rows.push(el("p",{class:"small muted",text:files.size+" fichiers de modèles et "+nodes.length+" types de nœuds lus. ORIA n’a rien modifié."}));
  out.replaceChildren(...rows)}
 catch(e){out.replaceChildren(el("p",{class:"note warn",text:"ComfyUI ne répond pas : "+e.message+". Démarre ComfyUI dans Pinokio puis réessaie."}))}
}
async function checkActiveWorkflow(){
 const out=$("modelReport");try{const c=C(),info=await c.getObjectInfo(true),p=c.checkWorkflow(c.workflowJson(),info);out.replaceChildren(p.length?el("div",{},el("p",{class:"note warn",text:"Il manque des éléments pour ce workflow :"}),...p.map(x=>el("p",{class:"small",text:"• "+x}))):el("p",{class:"note ok",text:"✓ Workflow prêt : tous les nœuds et fichiers de modèles existent dans ton ComfyUI."}))}
 catch(e){out.replaceChildren(el("p",{class:"note warn",text:"Vérification impossible : "+e.message}))}
}
if($("checkModels")){button("checkModels",checkModels);button("checkWorkflow",checkActiveWorkflow)}

/* ---------- 8. Données : sauvegarde, import, retour à l'état 1.9 ---------- */
function oriaKeys(){const out={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("oria.")&&!/^oria\.backupV(19|20|21)$/.test(k))out[k]=localStorage.getItem(k)}return out}
function refreshDataCard(){try{const k=oriaKeys(),size=Object.values(k).reduce((s,v)=>s+v.length,0),b=localStorage.getItem("oria.backupV19");const meta=b?JSON.parse(b):null;$("dataSummary").textContent=Object.keys(k).length+" éléments · "+(size/1024).toFixed(0)+" Ko"+(meta?" · copie 1.9 du "+new Date(meta.date).toLocaleDateString("fr-FR"):"");$("restoreV19").hidden=!meta;const b20=localStorage.getItem("oria.backupV20");const m20=b20?JSON.parse(b20):null;$("restoreV20").hidden=!m20;if(m20)$("dataSummary").textContent+=" · copie 2.0 du "+new Date(m20.date).toLocaleDateString("fr-FR");const b21=localStorage.getItem("oria.backupV21");const m21=b21?JSON.parse(b21):null;$("restoreV21").hidden=!m21;if(m21)$("dataSummary").textContent+=" · copie 2.1 du "+new Date(m21.date).toLocaleDateString("fr-FR")}catch{$("dataSummary").textContent="Stockage du navigateur inaccessible."}}
button("exportData",()=>{const blob=new Blob([JSON.stringify({app:"ORIA Portrait Studio",version:"2.2",date:new Date().toISOString(),data:oriaKeys()},null,1)],{type:"application/json"});const url=URL.createObjectURL(blob),a=el("a",{href:url,download:timedName("ORIA_Sauvegarde_donnees","json")});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);toast("Sauvegarde exportée.")});
button("importData",()=>$("importDataFile").click());
$("importDataFile").addEventListener("change",async()=>{const f=$("importDataFile").files[0];$("importDataFile").value="";if(!f)return;try{const d=JSON.parse(await f.text());if(d?.app!=="ORIA Portrait Studio"||!d.data||typeof d.data!=="object")throw Error("Ce fichier n’est pas une sauvegarde ORIA.");const entries=Object.entries(d.data).filter(([k,v])=>k.startsWith("oria.")&&typeof v==="string");if(!entries.length)throw Error("Sauvegarde vide.");if(!confirm("Remplacer les réglages actuels par cette sauvegarde ("+entries.length+" éléments) ? Les images de Mes portraits ne sont pas touchées."))return;for(const [k,v] of entries)localStorage.setItem(k,v);location.reload()}catch(e){toast("Import impossible : "+e.message)}});
button("restoreV21",()=>{try{const b=JSON.parse(localStorage.getItem("oria.backupV21"));if(!b?.keys)throw Error("Aucune copie disponible.");if(!confirm("Revenir aux réglages tels qu’ils étaient au premier lancement de la 2.2 ? Les workflows ajoutés depuis sont conservés."))return;for(const [k,v] of Object.entries(b.keys)){if(k==="oria.workflowLibrary"&&localStorage.getItem(k))continue;localStorage.setItem(k,v)}location.reload()}catch(e){toast(e.message)}});
button("restoreV20",()=>{try{const b=JSON.parse(localStorage.getItem("oria.backupV20"));if(!b?.keys)throw Error("Aucune copie disponible.");if(!confirm("Revenir aux réglages tels qu’ils étaient au premier lancement de la 2.1 ? Les workflows ajoutés depuis sont conservés."))return;for(const [k,v] of Object.entries(b.keys)){if(k==="oria.workflowLibrary"&&localStorage.getItem(k))continue;localStorage.setItem(k,v)}location.reload()}catch(e){toast(e.message)}});
button("restoreV19",()=>{try{const b=JSON.parse(localStorage.getItem("oria.backupV19"));if(!b?.keys)throw Error("Aucune copie disponible.");if(!confirm("Revenir aux réglages tels qu’ils étaient au premier lancement de la 2.0 ? Les workflows ajoutés depuis sont conservés."))return;for(const [k,v] of Object.entries(b.keys)){if(k==="oria.workflowLibrary"&&localStorage.getItem(k))continue;localStorage.setItem(k,v)}localStorage.setItem("oria.v2PromptMigrated","true");location.reload()}catch(e){toast(e.message)}});

/* ---------- Démarrage ---------- */
buildQuick();buildRestore();applyRestorePreset("improve");
setUiMode(uiMode,{keepPage:true});
const startPage=location.hash.slice(1);
if(!startPage)go(uiMode==="quick"?"rapide":"studio");else if((uiMode==="quick"&&PRO_PAGES.includes(startPage))||(uiMode==="pro"&&QUICK_PAGES.includes(startPage)))go(startPage);
updatePrompt();refreshDataCard();
})();
