"use strict";
// ORIA Portrait Studio 2.3 — mise en page : navigation latérale repliable, panneaux réglables (poignées),
// sections repliables. Aucun module ne devient inaccessible : la navigation repliée garde ses icônes.
(()=>{
const $=id=>document.getElementById(id);
const LS="layout23";
const L=Object.assign({collapsed:false,widths:{},folded:{}},storage.get(LS,{})||{});
const save=()=>storage.set(LS,L);
// ---------- navigation latérale ----------
const nav=$("sideNav"),toggle=$("navToggle");
function applyNav(){document.body.classList.toggle("nav-collapsed",!!L.collapsed);if(toggle){toggle.setAttribute("aria-expanded",String(!L.collapsed));toggle.setAttribute("aria-label",L.collapsed?"Déplier la navigation":"Replier la navigation");toggle.firstElementChild.textContent=L.collapsed?"»":"«"}}
toggle?.addEventListener("click",()=>{L.collapsed=!L.collapsed;save();applyNav();window.dispatchEvent(new Event("resize"))});
applyNav();
// Bouton actif : deux entrées mènent à la page Photo scolaire (Photo scolaire / Décors Studio) → seule celle cliquée est active.
function markActive(btn){if(!btn)return;document.querySelectorAll("nav button[data-page]").forEach(b=>b.classList.toggle("active",b===btn))}
document.addEventListener("click",e=>{const b=e.target.closest("nav button[data-page]");if(b)setTimeout(()=>markActive(b),0)});
// Raccourci clavier : Ctrl+B replie/déplie la navigation.
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="b"&&!/input|textarea|select/i.test(e.target.tagName)){e.preventDefault();toggle?.click()}});
// ---------- panneaux réglables ----------
// [sélecteur du conteneur, sélecteur du panneau, variable CSS, côté de la poignée, min, max]
const SPLITS=[[".studio-layout",".studio-layout > aside:last-of-type, .studio-layout > .settings-panel","--panel-w","left",260,560],
 [".school-layout","#scPanel","--panel-w","left",280,620],[".school-layout",".school-strip","--strip-w","right",140,360],
 [".fx-layout",".fx-panel","--panel-w","left",300,640],[".live-layout",".live-side","--panel-w","left",260,560],
 [".restore-layout",".restore-layout > :first-child","--panel-w","right",300,620],[".splash-layout",".splash-layout > :first-child","--panel-w","right",300,620]];
function addSplitters(){
 for(const [cs,ps,v,side,min,max] of SPLITS){
  document.querySelectorAll(cs).forEach((box,bi)=>{const panel=box.querySelector(ps);if(!panel||panel.querySelector(":scope > .splitter[data-var='"+v+"']"))return;
   const key=cs+"|"+v+"|"+bi;if(L.widths[key])box.style.setProperty(v,L.widths[key]+"px");
   const h=document.createElement("div");h.className="splitter "+side;h.dataset.var=v;h.setAttribute("role","separator");h.setAttribute("aria-orientation","vertical");h.setAttribute("aria-label","Ajuster la largeur du panneau");h.tabIndex=0;h.title="Glisser pour ajuster la largeur (double-clic : largeur d’origine)";
   panel.classList.add("has-splitter");panel.prepend(h);
   let start=null;
   const set=w=>{w=Math.round(Math.max(min,Math.min(max,w)));box.style.setProperty(v,w+"px");L.widths[key]=w};
   h.addEventListener("pointerdown",e=>{start={x:e.clientX,w:panel.getBoundingClientRect().width};h.setPointerCapture?.(e.pointerId);document.body.classList.add("resizing");e.preventDefault()});
   h.addEventListener("pointermove",e=>{if(!start)return;const dx=e.clientX-start.x;set(side==="left"?start.w-dx:start.w+dx)});
   const end=()=>{if(!start)return;start=null;document.body.classList.remove("resizing");save();window.dispatchEvent(new Event("resize"))};
   h.addEventListener("pointerup",end);h.addEventListener("pointercancel",end);
   h.addEventListener("dblclick",()=>{box.style.removeProperty(v);delete L.widths[key];save()});
   h.addEventListener("keydown",e=>{if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();const w=panel.getBoundingClientRect().width,d=(e.key==="ArrowLeft"?-20:20)*(side==="left"?-1:1);set(w+d);save()});
  });
 }
}
// ---------- sections repliables ----------
// Chaque carte titrée (h2) des pages peut être repliée ; l'état est mémorisé. Les cartes sont dépliées par défaut.
function addFolds(){
 document.querySelectorAll("main .page .card").forEach((card,i)=>{
  const h=card.querySelector(":scope > h2, :scope > .panel-head > h2");if(!h||card.dataset.foldable)return;card.dataset.foldable="1";
  const page=card.closest(".page")?.id||"",key=page+"|"+(card.id||h.textContent.trim().slice(0,40));
  const b=document.createElement("button");b.type="button";b.className="fold-btn";b.setAttribute("aria-label","Replier / déplier : "+h.textContent.trim());
  const apply=()=>{const f=!!L.folded[key];card.classList.toggle("folded",f);b.setAttribute("aria-expanded",String(!f));b.textContent=f?"▸":"▾"};
  b.addEventListener("click",e=>{e.stopPropagation();L.folded[key]=!L.folded[key];if(!L.folded[key])delete L.folded[key];save();apply()});
  card.classList.add("foldable");card.prepend(b);apply();
 });
}
function refresh(){addSplitters();addFolds()}
refresh();
// Les modules qui reconstruisent leur interface (Photo scolaire, Météo, Live) : réapplique après changement.
new MutationObserver(()=>{clearTimeout(refresh.t);refresh.t=setTimeout(refresh,120)}).observe(document.querySelector("main"),{childList:true,subtree:true});
window.oriaLayout={state:()=>JSON.parse(JSON.stringify(L)),reset:()=>{L.collapsed=false;L.widths={};L.folded={};save();location.reload()}};
})();
