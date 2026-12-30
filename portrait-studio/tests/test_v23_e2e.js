"use strict";
// Essais de bout en bout ORIA Portrait Studio PRO 2.3 / ORIA NOMADE 1.0 — vrai navigateur (Chromium) et vrai pont ORIA.
// Chaque contrôle est RÉEL (fichiers exportés relus et décodés, originaux comparés octet par octet, vrais fichiers
// copiés sur le disque), sauf ceux marqués « SIMULATION » :
//  - nœud ComfyUI « easy imageRemBg » : nœud d'essai qui reproduit la signature du vrai nœud (tests/comfy_nodes),
//    exécuté par un VRAI ComfyUI, mais sans les vrais modèles RMBG/BEN2 ;
//  - Agnès : réponse de l'API simulée par interception réseau (aucun appel payant).
// Usage : ORIA_TEST_PORTRAIT=<portrait.jpg> ORIA_TEST_CR2=<photo.cr2> [COMFY=http://127.0.0.1:8188] node tests/test_v23_e2e.js
// Les ponts PRO (8765) et NOMADE (8766, --nomade) doivent être lancés. Les photos d'essai ne sont jamais livrées.
const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),os=require("os"),crypto=require("crypto"),zlib=require("zlib");
const PRO=process.env.ORIA_URL||"http://127.0.0.1:8765/",NOM=process.env.ORIA_NOMADE_URL||"http://127.0.0.1:8766/",COMFY=process.env.COMFY||"";
const PORTRAIT=process.env.ORIA_TEST_PORTRAIT,CR2=process.env.ORIA_TEST_CR2;
let pass=0,fail=0,skip=0;const lines=[];
function check(name,ok,detail=""){ok?pass++:fail++;const l=(ok?"PASS ":"FAIL ")+name+(detail&&!ok?" — "+String(detail).slice(0,400):"");lines.push(l);console.log(l)}
function skipped(name,why){skip++;const l="NON TESTÉ "+name+" — "+why;lines.push(l);console.log(l)}
function section(t){lines.push("\n## "+t);console.log("\n## "+t)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),"oria23-"));
async function dl(p,action){const [d]=await Promise.all([p.waitForEvent("download",{timeout:120000}),action()]);const f=path.join(TMP,d.suggestedFilename());await d.saveAs(f);return f}
// Décodage dans le navigateur : dimensions + statistiques de pixels.
async function decode(p,file){const b64=fs.readFileSync(file).toString("base64"),type=/\.png$/i.test(file)?"image/png":"image/jpeg";
 return p.evaluate(async([b64,type])=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const bmp=await createImageBitmap(new Blob([bin],{type}));const c=document.createElement("canvas");c.width=bmp.width;c.height=bmp.height;const x=c.getContext("2d");x.drawImage(bmp,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return {w:c.width,h:c.height,mean:s/(d.length/4)/3}},[b64,type])}
async function pixelDiff(p,fa,fb){const A=fs.readFileSync(fa).toString("base64"),B=fs.readFileSync(fb).toString("base64");
 return p.evaluate(async([A,B])=>{const load=async s=>{const bin=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return createImageBitmap(new Blob([bin]))};const a=await load(A),b=await load(B);const W=400,H=Math.round(400*a.height/a.width);const g=bmp=>{const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");x.drawImage(bmp,0,0,W,H);return x.getImageData(0,0,W,H).data};const da=g(a),db=g(b);let s=0;for(let i=0;i<da.length;i+=4)s+=Math.abs(da[i]-db[i])+Math.abs(da[i+1]-db[i+1])+Math.abs(da[i+2]-db[i+2]);return s/(da.length/4)/3},[A,B])}
const nullCheck=p=>p.evaluate(()=>{const t=document.querySelector(".page.active")?.innerText||"";const m=t.match(/.{0,30}\b(null|undefined|NaN|\[object Object\])\b.{0,30}/);return m?m[0]:null});
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:1366,height:768},acceptDownloads:true});const p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));
 await p.goto(PRO);await p.evaluate(()=>localStorage.clear());
 if(COMFY)await p.evaluate(u=>localStorage.setItem("oria.comfyUrl",JSON.stringify(u)),COMFY);
 await p.reload();await p.waitForTimeout(1200);
 // ===================== A. Interface =====================
 section("A. Interface : navigation latérale, panneaux réglables, sections repliables");
 {
  const ed=await p.textContent("#edition");check("Édition affichée : PRO 2.3",/2\.3/.test(ed),ed);
  const n=await p.$$eval("#sideNav nav button[data-page]",bs=>bs.filter(b=>!b.hidden).length);check("Navigation latérale : tous les modules présents ("+n+" entrées)",n>=13,n);
  await p.click("#navToggle");await p.waitForTimeout(250);const w1=await p.$eval("#sideNav",e=>e.getBoundingClientRect().width);
  await p.reload();await p.waitForTimeout(800);const w2=await p.$eval("#sideNav",e=>e.getBoundingClientRect().width);
  check("Navigation repliée en icônes (≤ 64 px) et état mémorisé",w1<=64&&w2<=64,w1+" / "+w2);
  const allVisible=await p.$$eval("#sideNav nav button[data-page]",bs=>bs.filter(b=>!b.hidden&&b.offsetParent).every(b=>b.getBoundingClientRect().width>30));check("Navigation repliée : aucun module inaccessible",allVisible);
  await p.click("#navToggle");await p.waitForTimeout(250);
  await p.click("#schoolNav");await p.waitForTimeout(600);
  const sp=await p.$("#scPanel > .splitter");check("Photo scolaire : poignée de redimensionnement du panneau",!!sp);
  if(sp){const bb=await sp.boundingBox();const before=await p.$eval("#scPanel",e=>e.getBoundingClientRect().width);await p.mouse.move(bb.x+5,bb.y+40);await p.mouse.down();await p.mouse.move(bb.x-55,bb.y+40,{steps:5});await p.mouse.up();await p.waitForTimeout(200);
   const after=await p.$eval("#scPanel",e=>e.getBoundingClientRect().width);const st=await p.evaluate(()=>oriaLayout.state().widths);check("Panneau élargi par glisser (+"+Math.round(after-before)+" px) et largeur mémorisée",after>before+30&&Object.keys(st).length>0,before+" → "+after)}
  await p.click("#studio button, nav [data-page=studio]").catch(()=>{});await p.click("#uiPro");await p.click("nav [data-page=identity]");await p.waitForTimeout(400);
  const idv=await p.$eval("#identity",e=>e.classList.contains("active"));check("Mode PRO : page Identité accessible depuis la navigation (plus de menu tronqué)",idv);
  const fold=await p.$("#identity .card.foldable .fold-btn");
  if(fold){await fold.click();await p.waitForTimeout(150);const f=await p.$eval("#identity .card.foldable",e=>e.classList.contains("folded"));await fold.click();check("Section repliable puis dépliée",f)}else skipped("Section repliable","aucune carte titrée sur la page Identité");
  await p.click("#uiQuick");
 }
 // ===================== B. Décors Studio PRO + détourage CPU =====================
 section("B. Décors Studio PRO + détourage automatique local (moteur ORIA CPU)");
 let shaOrig=null;
 if(!PORTRAIT||!fs.existsSync(PORTRAIT))skipped("Décors Studio PRO","ORIA_TEST_PORTRAIT non fourni");
 else{
  shaOrig=sha(fs.readFileSync(PORTRAIT));
  await p.click("#schoolNav");await p.waitForTimeout(400);await p.setInputFiles("#scFile",PORTRAIT);await p.waitForFunction(()=>oriaSchool.state().photos.length>0,null,{timeout:30000});
  await p.click("#decorsNav");await p.waitForTimeout(800);
  const tab=await p.evaluate(()=>oriaSchool.state().tab);check("Entrée « Décors Studio » de la navigation → onglet Décors",tab==="decors",tab);
  const nPhoto=await p.evaluate(()=>ORIA_PHOTO_DECORS.filter(d=>d.kind==="photo").length),nAll=await p.evaluate(()=>ORIA_PHOTO_DECORS.length);
  check("Décors photographiques HD : "+nPhoto+" photos + "+(nAll-nPhoto)+" fonds studio (≥ 40 demandés)",nPhoto>=40,nPhoto);
  const tiles=await p.$$eval("#scDecorGrid [data-decor]",ts=>ts.map(t=>t.dataset.decor));check("Grille de décors affichée ("+tiles.length+" vignettes)",tiles.length>=8,tiles.length);
  const hd=await p.evaluate(async()=>{const r=await fetch("decors/p05.jpg");const bmp=await createImageBitmap(await r.blob());return [bmp.width,bmp.height]});check("Décor photo en définition d’impression (2048 × 2048)",hd[0]>=2048&&hd[1]>=2048,hd.join("×"));
  const t0=Date.now();await p.click("#scCpuFast");await p.waitForFunction(()=>window.oriaSchoolLastCut,null,{timeout:120000});const cut=await p.evaluate(()=>window.oriaSchoolLastCut);
  check("Détourage CPU Rapide réel (MODNet ONNX, sans ComfyUI) : "+(cut.ms/1000).toFixed(1)+" s, sujet "+Math.round(cut.cover*100)+" %",cut.engine==="cpu"&&cut.cover>0.15&&cut.cover<0.9,JSON.stringify(cut));
  const mrec=await p.evaluate(async()=>{const st=oriaSchool.state();const m=await oriaSchool.maskRecord(st.photos[0].id);return m?{w:m.w,h:m.h,engine:m.engine}:null});check("Masque enregistré avec le nom du moteur",mrec&&/ORIA CPU/.test(mrec.engine),JSON.stringify(mrec));
  await p.evaluate(()=>window.oriaSchoolLastCut=null);await p.click("#scCpuPrecise");await p.waitForFunction(()=>window.oriaSchoolLastCut,null,{timeout:180000});const cut2=await p.evaluate(()=>window.oriaSchoolLastCut);
  check("Détourage CPU Précis réel : "+(cut2.ms/1000).toFixed(1)+" s, sujet "+Math.round(cut2.cover*100)+" %",cut2.mode==="precis"&&Math.abs(cut2.cover-cut.cover)<0.12,JSON.stringify(cut2));
  const pid=tiles.find(t=>/^p\d+/.test(t));if(pid){await p.click(`#scDecorGrid [data-decor="${pid}"]`);await p.waitForTimeout(500)}
  else{await p.evaluate(()=>{const c=[...document.querySelectorAll("#scPanel .chips button")].find(b=>/Montagnes/.test(b.textContent));c?.click()});await p.waitForTimeout(300);const t2=await p.$$eval("#scDecorGrid [data-decor]",ts=>ts.map(t=>t.dataset.decor));await p.click(`#scDecorGrid [data-decor="${t2[0]}"]`)}
  const dec=await p.evaluate(()=>oriaSchool.state().photos[0].decor);check("Décor photo appliqué derrière le sujet détouré",dec&&/^p\d+/.test(dec.id)&&dec.masked,JSON.stringify(dec));
  for(const [k,v] of [["blur","4"],["dof","25"],["temperature","20"],["brightness","-10"]]){await p.evaluate(([k,v])=>{const s=document.querySelector(`#scPanel [data-dec="${k}"]`);if(!s)return;s.value=v;s.dispatchEvent(new Event("input",{bubbles:true}));s.dispatchEvent(new Event("change",{bubbles:true}))},[k,v])}
  await p.waitForTimeout(400);const dec2=await p.evaluate(()=>oriaSchool.state().photos[0].decor);check("Réglages décor (flou, profondeur de champ, température, luminosité) enregistrés",dec2.blur==4&&dec2.dof==25&&dec2.temperature==20,JSON.stringify(dec2));
  const f=await dl(p,()=>p.click("#scDecorExport"));const im=await decode(p,f);check("Export JPG avec décor relu : "+im.w+" × "+im.h+" px",im.w>1000&&im.h>1000,JSON.stringify(im));
  const orig=await p.evaluate(async()=>{const r=await oriaSchool.originalRecord(oriaSchool.state().photos[0].id);const buf=new Uint8Array(await r.blob.arrayBuffer());let h=await crypto.subtle.digest("SHA-256",buf);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("")});
  check("Original conservé octet pour octet après détourage, décor et export",orig===shaOrig,orig);
  check("Aucun texte « null/undefined » dans le module Décors",!(await nullCheck(p)),await nullCheck(p));
 }
 // ===================== C. ComfyUI easy imageRemBg (SIMULATION du nœud, vrai ComfyUI) =====================
 section("C. Moteur ComfyUI « easy imageRemBg » — SIMULATION : nœud d’essai à la signature identique, vrai ComfyUI");
 if(!COMFY)skipped("ComfyUI","COMFY non fourni");
 else{
  await p.evaluate(()=>oriaSchool.detectEngine());await p.waitForTimeout(600);const E=await p.evaluate(()=>oriaSchool.engine());
  check("Nœud détecté et entrées correctes (modèle par défaut RMBG-1.4, aperçu masqué, fond « none »)",E&&E.node==="easy imageRemBg"&&E.inputs.rem_mode==="RMBG-1.4"&&E.inputs.image_output==="Hide"&&E.inputs.add_background==="none",JSON.stringify(E&&E.inputs));
  const info=await p.textContent("#scPanel");check("Moteur affiché « non vérifié » tant qu’aucun test réel n’a réussi",/non vérifié|à tester|Tester le moteur/i.test(info));
  await p.selectOption("#scComfyChoice","RMBG-2.0");await p.waitForTimeout(200);await p.evaluate(()=>window.oriaSchoolLastEngineTest=null);await p.click("#scEngineTest");
  await p.waitForFunction(()=>window.oriaSchoolLastEngineTest,null,{timeout:90000});const t1=await p.evaluate(()=>window.oriaSchoolLastEngineTest);
  check("RMBG-2.0 (dépôt restreint) : échec signalé clairement en français",t1.ok===false&&/restreint|autoris|compte|accès/i.test(t1.error),JSON.stringify(t1));
  await p.selectOption("#scComfyChoice","RMBG-1.4");await p.waitForTimeout(200);await p.evaluate(()=>window.oriaSchoolLastEngineTest=null);await p.click("#scEngineTest");
  await p.waitForFunction(()=>window.oriaSchoolLastEngineTest,null,{timeout:90000});const t2=await p.evaluate(()=>window.oriaSchoolLastEngineTest);
  check("RMBG-1.4 : test réel du chemin ORIA → ComfyUI → masque réussi",t2.ok===true&&t2.cover>0.1&&t2.cover<0.9,JSON.stringify(t2));
  if(PORTRAIT){await p.evaluate(()=>window.oriaSchoolLastCut=null);await p.click("#scAutoCut");await p.waitForFunction(()=>window.oriaSchoolLastCut||/impossible/.test(document.getElementById("scStatus").textContent),null,{timeout:120000});const c=await p.evaluate(()=>window.oriaSchoolLastCut);check("Détourage via ComfyUI sur la photo : masque reçu et enregistré",c&&c.engine==="comfy",JSON.stringify(c))}
  const pe=await p.evaluate(()=>[oriaSchool.parseComfyError({error:{message:"Prompt outputs failed validation",type:"prompt_outputs_failed_validation"},node_errors:{"2":{errors:[{message:"Value not in list",details:"rem_mode: 'X' not in [...]"}],class_type:"easy imageRemBg"}}}).fr,oriaSchool.parseComfyError({status:{status_str:"error",messages:[["execution_error",{node_type:"easy imageRemBg",exception_message:"CUDA out of memory. Tried to allocate"}]]}}).fr]);
  check("Erreurs ComfyUI traduites (entrée invalide, mémoire GPU)",/invalide|refus/i.test(pe[0])&&/mémoire/i.test(pe[1]),pe.join(" | "));
 }
 // ===================== D. Météo & Filtres =====================
 section("D. ORIA Weather Studio + Filtres professionnels : export réel");
 if(!PORTRAIT)skipped("Météo & Filtres","ORIA_TEST_PORTRAIT non fourni");
 else{
  await p.click("#fxNav");await p.waitForTimeout(300);await p.setInputFiles("#fxFile",PORTRAIT);await p.waitForFunction(()=>oriaFx.state().w>0);
  const nW=await p.$$eval("#fxThumbs .fx-thumb",t=>t.length);await p.click("#fxTabFiltres");const nF=await p.$$eval("#fxThumbs .fx-thumb",t=>t.length);await p.click("#fxTabMeteo");
  check("Aperçus : "+nW+" effets météo et "+nF+" filtres pro",nW===14&&nF===16,nW+"/"+nF);
  await p.click('#fxThumbs [data-fx="neige-abondante"]');await p.click("#fxTabFiltres");await p.click('#fxThumbs [data-fx="cinema35"]');await p.waitForTimeout(500);
  const st=await p.evaluate(()=>oriaFx.state());check("Pile d’effets : neige abondante + Cinéma 35 mm",st.stack.length===2,JSON.stringify(st.stack));
  const src=await p.evaluate(()=>oriaFx.state());const f=await dl(p,()=>p.click("#fxExportJpg"));const im=await decode(p,f);const diff=await pixelDiff(p,PORTRAIT,f);
  check("Export en pleine définition ("+im.w+" × "+im.h+" = source "+src.w+" × "+src.h+")",im.w===src.w&&im.h===src.h,JSON.stringify(im));
  check("Les effets modifient réellement les pixels exportés (écart moyen "+diff.toFixed(1)+"/255)",diff>4,diff);
  check("Fichier étiqueté « CREATIF » (composition créative, non documentaire)",/CREATIF/.test(path.basename(f)),path.basename(f));
  await p.click("#fxUndo");const u=await p.evaluate(()=>oriaFx.state().stack.length);check("Annuler : retour à 1 effet",u===1,u);
  await p.evaluate(()=>{oriaFx.state();});await p.click("#fxReset");const r=await p.evaluate(()=>oriaFx.state().stack.length);check("Réinitialiser : pile vide",r===0,r);
  await p.click("#fxTabFiltres");await p.click('#fxThumbs [data-fx="harcourt"]');await p.evaluate(()=>{const r=document.querySelector("#fxStack .fx-item input[type=range]");r.value="0";r.dispatchEvent(new Event("input",{bubbles:true}))});await p.waitForTimeout(200);
  const f0=await dl(p,()=>p.click("#fxExportPng"));const d0=await pixelDiff(p,PORTRAIT,f0);check("Intensité 0 % : image identique à l’original (écart "+d0.toFixed(2)+")",d0<1.2,d0);
  const lut="TITLE \"Essai\"\nLUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n";fs.writeFileSync(path.join(TMP,"essai.cube"),lut);await p.setInputFiles("#fxLutFile",path.join(TMP,"essai.cube"));await p.waitForTimeout(300);
  const st2=await p.evaluate(()=>oriaFx.state().stack.map(s=>s.id));check("LUT .cube importée dans la pile",st2.includes("lut"),st2.join(","));
  check("Aucun texte « null/undefined » sur la page Météo & Filtres",!(await nullCheck(p)),await nullCheck(p));
 }
 // ===================== E. Photo Live (dossier EOS Utility) =====================
 section("E. ORIA Photo Live — surveillance réelle d’un dossier (boîtier Canon NON connecté : à tester sur place)");
 {
  const watch=path.join(TMP,"EOS"),bk=path.join(TMP,"ORIA_Live");fs.mkdirSync(watch);
  await p.click("#liveNav");await p.waitForTimeout(300);await p.fill("#lvFolder",watch);await p.fill("#lvBackup",bk);await p.fill("#lvClasse","CM2 A");await p.dispatchEvent("#lvClasse","change");await p.fill("#lvSession","Seance_Essai");await p.dispatchEvent("#lvSession","change");
  await p.click("#lvWatch");await p.waitForFunction(()=>oriaLive.state().watching);await sleep(600);
  if(PORTRAIT){fs.copyFileSync(PORTRAIT,path.join(watch,"IMG_0001.JPG"));const now=Date.now()/1000;fs.utimesSync(path.join(watch,"IMG_0001.JPG"),now,now)}
  if(CR2&&fs.existsSync(CR2)){fs.mkdirSync(path.join(watch,"100CANON"));fs.copyFileSync(CR2,path.join(watch,"100CANON","IMG_0002.CR2"));const now=Date.now()/1000;fs.utimesSync(path.join(watch,"100CANON","IMG_0002.CR2"),now,now)}
  const want=(PORTRAIT?1:0)+(CR2?1:0);
  try{await p.waitForFunction(n=>oriaLive.state().items.filter(x=>x.w).length>=n,want,{timeout:30000})}catch{}
  const s=await p.evaluate(()=>oriaLive.state());
  check("Nouvelles photos détectées automatiquement ("+s.items.length+"/"+want+")",s.items.filter(x=>x.w).length===want,JSON.stringify(s.items));
  const cr=s.items.find(x=>/CR2$/i.test(x.name));if(CR2)check("RAW CR2 : aperçu JPEG intégré extrait et affiché ("+(cr?cr.w+"×"+cr.h:"-")+")",cr&&cr.w>500,JSON.stringify(cr));
  const jp=s.items.find(x=>/JPG$/i.test(x.name));if(jp){check("Contrôle indicatif netteté / exposition calculé",jp.qc&&jp.qc.level&&jp.qc.exp,JSON.stringify(jp.qc));
   check("Original copié automatiquement dans la sauvegarde, identique octet pour octet",jp.backup&&fs.existsSync(jp.backup)&&sha(fs.readFileSync(jp.backup))===shaOrig,jp.backup);
   await p.evaluate(()=>oriaLive.select(oriaLive.state().items.findIndex(x=>/JPG$/i.test(x.name))));await p.click("#lvValidate");await p.waitForFunction(()=>oriaLive.state().items.some(x=>x.validPath));
   const v=(await p.evaluate(()=>oriaLive.state())).items.find(x=>x.validPath);check("Validation : copie numérotée rangée par séance / classe ("+path.relative(bk,v.validPath)+")",fs.existsSync(v.validPath)&&/Seance_Essai[\\/]CM2 A[\\/]001_IMG_0001\.JPG$/.test(v.validPath),v.validPath);
  }
  if(cr){await p.evaluate(()=>oriaLive.select(oriaLive.state().items.findIndex(x=>/CR2$/i.test(x.name))));await p.click("#lvReject");await sleep(400);const st=(await p.evaluate(()=>oriaLive.state())).items.find(x=>/CR2$/i.test(x.name));
   check("Rejet : aucune suppression, le CR2 reste dans le dossier d’EOS Utility",st.state==="rejetee"&&fs.existsSync(path.join(watch,"100CANON","IMG_0002.CR2")),JSON.stringify(st));
   const nb=await p.evaluate(()=>oriaSchool.state().photos.length);await p.click("#lvToSchool");await p.waitForFunction(n=>oriaSchool.state().photos.length>n,nb,{timeout:20000}).catch(()=>{});const na=await p.evaluate(()=>oriaSchool.state().photos.length);
   check("Transfert vers Photo scolaire (CR2 → aperçu JPEG, RAW conservé)",na===nb+1,nb+" → "+na)}
  await p.click("#liveNav");await p.waitForTimeout(200);
  const jr=path.join(bk,"Seance_Essai","journal-oria.jsonl");check("Journal de séance écrit sur le disque",fs.existsSync(jr)&&fs.readFileSync(jr,"utf8").split("\n").filter(Boolean).length>=1);
  const bad=await p.evaluate(async()=>{const r=await fetch("/api/oria/live/file?rel="+encodeURIComponent("../../etc/passwd"));return r.status});check("Pont Live : lecture hors du dossier surveillé refusée",bad===404,bad);
  const xo=await p.evaluate(async()=>{try{const r=await fetch("/api/oria/live/copy",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({rel:"../x",kind:"originaux"})});return r.status}catch{return -1}});check("Pont Live : copie d’un chemin hors dossier refusée",xo===404,xo);
  await p.click("#lvWatch");const eos=await p.$eval("#lvEos",e=>e.textContent);check("Bouton EOS Utility présent (non trouvé sur cette machine Linux : normal)",/EOS Utility/.test(eos),eos);
  check("Aucun déclenchement ni visée en direct proposés (non testés avec le boîtier)",!(await p.$("#live button:has-text('Déclencher'), #live button:has-text('Live View')")));
 }
 // ===================== F. Photo scolaire : tri, doublons, album PDF, sauvegarde =====================
 section("F. Photo scolaire 2.3 : tri, doublons, flou, album PDF, sauvegarde / restauration");
 if(!PORTRAIT)skipped("Tri / album","ORIA_TEST_PORTRAIT non fourni");
 else{
  await p.click("#schoolNav");await p.waitForTimeout(300);await p.setInputFiles("#scFile",PORTRAIT);await p.waitForTimeout(1500);
  const an=await p.evaluate(()=>oriaSchool.analyzeAll());const st=await p.evaluate(()=>oriaSchool.state().photos.map(x=>({sharp:x.qc?.sharp,dup:x.qc?.dup||x.dupOf||null})));
  check("Analyse netteté/exposition de toutes les photos",st.every(x=>typeof x.sharp==="number"),JSON.stringify(st));
  check("Doublon détecté (même photo importée deux fois)",st.some(x=>x.dup),JSON.stringify(st));
  await p.evaluate(()=>{const s=oriaSchool.state();});
  await p.evaluate(()=>document.querySelector('.school-tabs [data-stab="album"]').click());await p.waitForTimeout(400);
  const pdf=await dl(p,()=>p.click("#scAlbumPdf"));const pb=fs.readFileSync(pdf);const pages=(pb.toString("latin1").match(/\/Type\s*\/Page[^s]/g)||[]).length;
  check("Album PDF réel : "+pages+" page(s), "+(pb.length/1024).toFixed(0)+" Ko",pb.slice(0,5).toString()==="%PDF-"&&pages>=1,pages);
  // Choix d'un dossier (clé USB) : le sélecteur est remplacé par un vrai dossier du navigateur (OPFS) — écriture réelle.
  await p.evaluate(()=>{window.oriaSchoolLastBackup=null;window.showDirectoryPicker=async()=>navigator.storage.getDirectory()});await p.click("#scBackup");await p.waitForFunction(()=>window.oriaSchoolLastBackup,null,{timeout:60000});
  const dirRes=await p.evaluate(async()=>{const root=await navigator.storage.getDirectory();let n=0,bytes=0;const walk=async d=>{for await(const [k,h] of d.entries()){if(h.kind==="file"){n++;bytes+=(await h.getFile()).size}else await walk(h)}};await walk(root);return {n,bytes,last:window.oriaSchoolLastBackup}});
  check("Sauvegarde vers un dossier (clé USB) : "+dirRes.n+" fichiers réellement écrits",dirRes.last.mode==="dossier"&&dirRes.n===dirRes.last.files&&dirRes.n>=2,JSON.stringify(dirRes));
  await p.evaluate(()=>{delete window.showDirectoryPicker;window.showDirectoryPicker=undefined});
  const bkz=await dl(p,()=>p.click("#scBackup"));const zb=fs.readFileSync(bkz);check("Sauvegarde du projet (ZIP) avec les originaux",zb.readUInt32LE(0)===0x04034b50&&zb.length>fs.statSync(PORTRAIT).size,zb.length);
  const n0=await p.evaluate(()=>oriaSchool.state().photos.length);await p.setInputFiles("#scRestoreFile",bkz);await p.waitForFunction(()=>window.oriaSchoolLastRestore,null,{timeout:30000});const rr=await p.evaluate(()=>window.oriaSchoolLastRestore);const n1=await p.evaluate(()=>oriaSchool.state().photos.length);
  check("Restauration : fusion sans rien effacer ("+n0+" → "+n1+" photos)",n1>=n0,JSON.stringify(rr));
  const snow=await p.evaluate(()=>[oriaSchool.snowSettings(50),oriaSchool.snowSettings(150)]);check("Intensité de correction neige réglable (50 % < 150 %)",JSON.stringify(snow[0])!==JSON.stringify(snow[1]));
 }
 check("Aucune erreur JavaScript (PRO)",errs.length===0,errs.join(" | "));
 await ctx.close();
 // ===================== G. NOMADE 1.0 =====================
 section("G. ORIA NOMADE 1.0 — sans ComfyUI ni Ollama ; Agnès : SIMULATION de l’API (aucun appel payant)");
 {
  const c2=await b.newContext({viewport:{width:1366,height:768},acceptDownloads:true});const q=await c2.newPage();const e2=[];q.on("pageerror",e=>e2.push(e.message));
  let calls=[];let mode="ok";
  await q.route("https://apihub.agnes-ai.com/**",async r=>{calls.push({url:r.request().url(),body:JSON.parse(r.request().postData()||"{}"),auth:r.request().headers().authorization});
   if(mode==="err")return r.fulfill({status:500,contentType:"application/json",body:JSON.stringify({error:{message:"internal"}})});
   const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==","base64");return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({created:1,data:[{b64_json:png.toString("base64"),url:null}]})})});
  await q.goto(NOM);await q.evaluate(()=>localStorage.clear());await q.reload();await q.waitForTimeout(1000);
  check("Édition NOMADE 1.0 affichée",/NOMADE 1\.0/.test(await q.textContent("#edition")));
  check("ComfyUI non proposé dans NOMADE",await q.$eval("#comfyNav",e=>e.hidden));
  const icon=await q.$eval('link[rel="icon"]',e=>e.getAttribute("href"));check("Logo NOMADE distinct",/nomade/.test(icon),icon);
  for(const id of ["#liveNav","#schoolNav","#decorsNav","#fxNav"]){await q.click(id);await q.waitForTimeout(300);}
  check("Fonctions photo locales disponibles (Live, Scolaire, Décors, Météo & Filtres)",await q.$eval("#effets",e=>e.classList.contains("active")));
  const cpu=await q.evaluate(()=>window.oriaCutout.supported());check("Moteur de détourage CPU disponible sans GPU",cpu===true);
  await q.click("#agnesNav");await q.fill("#agKey","CLE-DE-TEST-FICTIVE");await q.fill("#agPrompt","portrait studio, fond gris");await q.selectOption("#agSize","2K");
  const cost=await q.textContent("#agCost");check("Coût affiché avant génération (2K : $0.018)",/0\.018/.test(cost),cost);
  let dmsg="";q.once("dialog",d=>{dmsg=d.message();d.dismiss()});await q.click("#agGo");await q.waitForTimeout(400);
  check("Confirmation refusée → aucune requête envoyée",calls.length===0&&/0\.018/.test(dmsg),calls.length+" "+dmsg.slice(0,80));
  q.once("dialog",d=>d.accept());await q.click("#agGo");await q.waitForSelector("#agResult img",{timeout:10000});
  check("Une seule requête, champs conformes à la documentation (model, size, ratio, return_base64)",calls.length===1&&calls[0].body.model==="agnes-image-2.5-flash"&&calls[0].body.size==="2K"&&calls[0].body.ratio==="3:4"&&calls[0].body.return_base64===true,JSON.stringify(calls[0]?.body));
  check("Clé transmise uniquement à Agnès (en-tête Authorization)",calls[0].auth==="Bearer CLE-DE-TEST-FICTIVE"&&/apihub\.agnes-ai\.com/.test(calls[0].url));
  mode="err";calls=[];q.once("dialog",d=>d.accept());await q.click("#agGo");await q.waitForFunction(()=>/Échec/.test(document.getElementById("agStatus").textContent),null,{timeout:10000});await q.waitForTimeout(1500);
  check("Erreur serveur : aucun nouvel essai automatique (1 seule requête)",calls.length===1,calls.length);
  const stored=await q.evaluate(()=>localStorage.getItem("oria.agnesKeyNomade"));check("Clé non mémorisée par défaut",!stored||stored==='""',stored);
  check("Aucune erreur JavaScript (NOMADE)",e2.length===0,e2.join(" | "));
  await c2.close();
 }
 await b.close();
 const out=`# Essais ORIA PRO 2.3 / NOMADE 1.0 — ${new Date().toISOString()}\nRéussis : ${pass} · Échecs : ${fail} · Non testés : ${skip}\n`+lines.join("\n")+"\n";
 fs.writeFileSync(path.join(__dirname,"..","RESULTATS-E2E-2.3.txt"),"\ufeff"+out.replace(/\n/g,"\r\n"));
 console.log(`\nRéussis ${pass} · Échecs ${fail} · Non testés ${skip}`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
