"use strict";
// ORIA NOMADE 1.0 (Samsung Galaxy Book 4) — même application que PRO 2.3, édition « nomade » :
// sans ComfyUI, sans Ollama, sans GPU NVIDIA. Toutes les fonctions photo locales restent disponibles.
// Mode en ligne FACULTATIF : Agnès AI avec la clé personnelle de l'utilisateur (jamais livrée dans le code).
// Coût affiché et confirmation avant chaque génération ; une seule requête, aucun nouvel essai automatique.
(()=>{
const $=id=>document.getElementById(id);
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(v===undefined||v===null||v===false)continue;if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?"":v)}for(const c of kids.flat())if(c!==null&&c!==undefined&&c!==false)e.append(c.nodeType?c:document.createTextNode(String(c)));return e};
const say=m=>{if(typeof toast==="function")toast(m)};
const ED=window.ORIA_EDITION||{id:"pro",version:"2.3"};
const NOMADE=ED.id==="nomade";
document.body.classList.toggle("ed-nomade",NOMADE);document.body.classList.toggle("ed-pro",!NOMADE);
// ---------- Agnès AI (tarifs catalogue vérifiés dans la documentation officielle, déc. 2026) ----------
const AGNES={endpoint:"https://apihub.agnes-ai.com/v1/images/generations",
 models:[["agnes-image-2.5-flash","Agnes Image 2.5 Flash (la plus récente)"],["agnes-image-2.1-flash","Agnes Image 2.1 Flash"],["agnes-image-2.0-flash","Agnes Image 2.0 Flash"]],
 sizes:{"1K":0.010,"2K":0.018,"3K":0.021,"4K":0.024},refExtra:0.003,ratios:["1:1","3:4","4:3","2:3","3:2","9:16","16:9","21:9"]};
function agnesCost(size,refs=0){const base=AGNES.sizes[size];if(base===undefined)return null;return +(base+Math.max(0,refs-3)*AGNES.refExtra).toFixed(3)}
function agnesBody({model,prompt,size,ratio,refs=[]}){const b={model,prompt,size,ratio};if(refs.length)b.extra_body={image:refs,response_format:"b64_json"};else b.return_base64=true;return b}
const KEY="agnesKeyNomade";
const A=Object.assign({model:"agnes-image-2.5-flash",size:"2K",ratio:"3:4",remember:false,history:[]},storage.get("agnes10",{})||{});
let sessionKey="",busy=false,refs=[];
const saveA=()=>storage.set("agnes10",{model:A.model,size:A.size,ratio:A.ratio,remember:A.remember,history:A.history.slice(-30)});
const getKey=()=>sessionKey||(A.remember?storage.get(KEY,""):"");
function status(t){const s=$("agStatus");if(s)s.textContent=t}
async function generate(){
 if(busy)return;const key=getKey(),prompt=$("agPrompt").value.trim();
 if(!key)return status("Saisis d’abord ta clé Agnès personnelle (elle n’est jamais fournie par ORIA).");
 if(!prompt)return status("Écris une description de l’image.");
 if(!navigator.onLine)return status("Hors connexion : le mode en ligne n’est pas disponible. Toutes les fonctions photo locales restent utilisables.");
 const cost=agnesCost(A.size,refs.length);
 const msg="Génération en ligne avec "+A.model+" ("+A.size+", "+A.ratio+(refs.length?", "+refs.length+" image(s) de référence":"")+").\n\nTarif catalogue Agnès : "+(cost===null?"inconnu — génération refusée":"$"+cost.toFixed(3)+" par image")+".\nSelon ton offre (essai « Angel User »), le prix réel peut être de 0 $ : vérifie dans ta console Agnès.\n\nUne seule requête sera envoyée, sans nouvel essai automatique. Continuer ?";
 if(cost===null||!confirm(msg))return status("Génération annulée : rien n’a été envoyé.");
 busy=true;$("agGo").disabled=true;const t=performance.now();status("Envoi d’une requête unique à Agnès… (jusqu’à 6 min)");
 const ctrl=new AbortController(),to=setTimeout(()=>ctrl.abort(),360000);
 try{
  const r=await fetch(AGNES.endpoint,{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(agnesBody({model:A.model,prompt,size:A.size,ratio:A.ratio,refs})),signal:ctrl.signal});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){const m=j.error?.message||j.message||j.error||("HTTP "+r.status);throw Error(r.status===401||r.status===403?"clé refusée par Agnès ("+r.status+")":r.status===429?"quota ou limite atteint (429) — réessaie plus tard toi-même":r.status===402?"crédit insuffisant (402)":String(m))}
  const d=j.data?.[0];if(!d)throw Error("réponse sans image");
  let src;if(d.b64_json)src="data:image/png;base64,"+d.b64_json;else if(d.url)src=d.url;else throw Error("réponse sans image");
  showResult(src,prompt,cost,Math.round((performance.now()-t)/1000));
 }catch(e){status("Échec : "+(e.name==="AbortError"?"délai dépassé (6 min)":e.message)+". Aucun nouvel essai automatique n’a été lancé.")}
 finally{clearTimeout(to);busy=false;$("agGo").disabled=false}
}
function showResult(src,prompt,cost,sec){
 const box=$("agResult");box.replaceChildren();const img=el("img",{src,alt:"Image générée par Agnès",class:"ag-img"});
 const d=new Date(),p=n=>String(n).padStart(2,"0"),name="ORIA_Nomade_Agnes_"+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"_"+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+".png";
 box.append(img,el("div",{class:"actions compact"},el("a",{class:"button secondary",href:src,download:name,target:src.startsWith("data:")?null:"_blank",rel:"noopener"},"Télécharger"),
  el("button",{type:"button",class:"secondary",onclick:async()=>{try{const bmp=await createImageBitmap(await (await fetch(src)).blob()),c=document.createElement("canvas");c.width=bmp.width;c.height=bmp.height;c.getContext("2d").drawImage(bmp,0,0);window.oriaFx?.load(c,{name:"Agnes",from:"IA en ligne"});go("effets")}catch{say("Image distante non transférable : télécharge-la puis importe-la.")}}},"→ Météo & Filtres")));
 A.history.push({at:d.toISOString(),model:A.model,size:A.size,ratio:A.ratio,cost,prompt:prompt.slice(0,200)});saveA();
 status("Image reçue en "+sec+" s. Coût catalogue estimé : $"+cost.toFixed(3)+" (vérifie le montant réel dans ta console Agnès).");renderHistory();
}
function renderHistory(){const h=$("agHistory");if(!h)return;h.replaceChildren();const tot=A.history.reduce((s,x)=>s+(x.cost||0),0);h.append(el("p",{class:"small muted"},A.history.length+" génération(s) mémorisée(s) · total catalogue estimé : $"+tot.toFixed(3)),...A.history.slice(-5).reverse().map(x=>el("p",{class:"small"},x.at.slice(0,16).replace("T"," ")+" · "+x.size+" "+x.ratio+" · $"+(x.cost||0).toFixed(3)+" · "+x.prompt)))}
async function addRef(files){for(const f of [...files].slice(0,6-refs.length)){if(f.size>8e6){say(f.name+" : 8 Mo maximum.");continue}const url=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)});refs.push(url)}renderRefs();updateCost()}
function renderRefs(){const b=$("agRefs");if(!b)return;b.replaceChildren(...refs.map((u,i)=>el("span",{class:"ag-ref"},el("img",{src:u,alt:""}),el("button",{type:"button",class:"icon-btn",title:"Retirer",onclick:()=>{refs.splice(i,1);renderRefs();updateCost()}},"✕"))))}
function updateCost(){const c=agnesCost(A.size,refs.length);const o=$("agCost");if(o)o.textContent="Tarif catalogue : $"+c.toFixed(3)+" par image"+(refs.length>3?" (dont "+(refs.length-3)+" référence(s) au-delà de 3)":"")+" — prix réel selon ton offre Agnès."}
function buildAgnes(){
 const root=$("agnesRoot");if(!root)return;root.replaceChildren();
 const stored=!!storage.get(KEY,"");
 root.append(el("div",{class:"card"},
  el("p",{class:"notice small"},"Mode facultatif, en ligne : la description et les éventuelles images de référence sont envoyées à Agnès AI (apihub.agnes-ai.com). N’envoie jamais de photos d’élèves. Les fonctions photo d’ORIA NOMADE restent 100 % locales."),
  el("label",{},"Ta clé Agnès personnelle",el("input",{type:"password",id:"agKey",autocomplete:"off",spellcheck:"false",placeholder:stored?"Clé mémorisée sur ce PC (laisser vide pour la garder)":"Colle ici ta clé (console Agnès)",oninput:e=>{sessionKey=e.target.value.trim();if(A.remember&&sessionKey)storage.set(KEY,sessionKey)}})),
  el("label",{class:"check"},el("input",{type:"checkbox",id:"agRemember",checked:A.remember,onchange:e=>{A.remember=e.target.checked;saveA();if(A.remember&&sessionKey)storage.set(KEY,sessionKey);if(!A.remember)storage.set(KEY,"")}}),"Mémoriser la clé sur ce PC (stockage du navigateur : ce n’est pas un coffre-fort ; ne coche pas sur un PC partagé)"),
  el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",id:"agForget",onclick:()=>{sessionKey="";storage.set(KEY,"");$("agKey").value="";A.remember=false;$("agRemember").checked=false;saveA();status("Clé effacée de ce PC.")}},"Effacer la clé"))),
 el("div",{class:"card"},
  el("div",{class:"live-grid"},
   el("label",{},"Modèle",el("select",{id:"agModel",onchange:e=>{A.model=e.target.value;saveA()}},...AGNES.models.map(([v,t])=>el("option",{value:v,selected:A.model===v},t)))),
   el("label",{},"Définition",el("select",{id:"agSize",onchange:e=>{A.size=e.target.value;saveA();updateCost()}},...Object.keys(AGNES.sizes).map(s=>el("option",{value:s,selected:A.size===s},s)))),
   el("label",{},"Format",el("select",{id:"agRatio",onchange:e=>{A.ratio=e.target.value;saveA()}},...AGNES.ratios.map(s=>el("option",{value:s,selected:A.ratio===s},s))))),
  el("label",{},"Description de l’image",el("textarea",{id:"agPrompt",rows:"4",placeholder:"Ex. : portrait studio élégant, lumière douce, fond gris anthracite"})),
  el("div",{class:"actions compact"},el("button",{type:"button",class:"secondary",id:"agFromStudio",onclick:()=>{try{const p=typeof activePrompt==="function"?activePrompt("en"):"";if(p){$("agPrompt").value=p;status("Prompt du Studio repris tel quel.")}else status("Le Studio n’a pas encore de prompt.")}catch{status("Prompt du Studio indisponible.")}}},"Reprendre le prompt du Studio"),
   el("button",{type:"button",class:"secondary",onclick:()=>$("agRefFile").click()},"Ajouter une image de référence (facultatif)"),el("input",{type:"file",id:"agRefFile",accept:"image/png,image/jpeg,image/webp",multiple:true,hidden:true,onchange:e=>{addRef(e.target.files);e.target.value=""}})),
  el("div",{id:"agRefs",class:"ag-refs"}),
  el("p",{class:"small",id:"agCost"}),
  el("div",{class:"actions"},el("button",{type:"button",class:"primary",id:"agGo",onclick:generate},"Générer (confirmation du coût)")),
  el("p",{class:"small muted",id:"agStatus","aria-live":"polite"},"Prêt. Rien n’est envoyé sans ta confirmation.")),
 el("div",{class:"card"},el("div",{id:"agResult"}),el("div",{id:"agHistory"})));
 updateCost();renderHistory();
}
// ---------- adaptation de l'interface selon l'édition ----------
function applyEdition(){
 const edTxt=$("edition");
 if(NOMADE){
  if(edTxt)edTxt.textContent="NOMADE 1.0";document.title="ORIA NOMADE 1.0";
  const fn=$("footerName");if(fn)fn.innerHTML="ORIA <b>NOMADE 1.0</b>";
  const lg=document.querySelector('link[rel="icon"]');if(lg)lg.href="oria-nomade-logo.png";
  document.querySelectorAll(".brand img, img.logo-img").forEach(i=>{if(/oria-studio-logo/.test(i.src))i.src="oria-nomade-logo.png"});
  // ComfyUI non requis : la page reste dans le code mais n'est pas proposée ; le bouton « Préparer dans ComfyUI » mène à l'IA en ligne.
  $("comfyNav")?.setAttribute("hidden","");
  const sc=$("sendToComfy");if(sc){const n=sc.cloneNode(true);n.textContent="Générer en ligne (Agnès, facultatif) →";n.addEventListener("click",()=>{go("agnes");try{const p=activePrompt("en");if(p&&$("agPrompt")&&!$("agPrompt").value)$("agPrompt").value=p}catch{}});sc.replaceWith(n)}
  buildAgnes();
 }else{$("agnesNav")?.setAttribute("hidden","");$("agnes")?.remove()}
}
applyEdition();
window.oriaNomade={edition:ED,agnesCost,agnesBody,generate,AGNES};
})();
