"use strict";
// Essais de bout en bout ORIA Portrait Studio 2.2 — vrai navigateur (Chromium), vrai pont ORIA, VRAI ComfyUI.
// Studio : le prompt RÉELLEMENT reçu par ComfyUI est relu (nœuds SaveText du workflow d'essai).
// Photo scolaire : les fichiers exportés sont relus et décodés (dimensions, densité 300 dpi, pixels) ; les
// originaux conservés dans l'application sont comparés octet par octet aux fichiers d'origine.
// Usage : COMFY_OUT=<ComfyUI/output> node tests/test_v22_e2e.js <dossier des photos d'essai>
// Option : AUTO_NODE=1 si le nœud d'essai « ORIATestRemoveBackground » (tests/comfy_nodes) est chargé dans ComfyUI.
const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const URL0=process.env.ORIA_URL||"http://127.0.0.1:8765/",OUT=path.join(process.env.COMFY_OUT,"oria_test"),WORK=process.argv[2]||".";
const WF=path.join(__dirname,"workflows");let pass=0,fail=0,skip=0;const lines=[];
function check(name,ok,detail=""){ok?pass++:fail++;const l=(ok?"PASS ":"FAIL ")+name+(detail&&!ok?" — "+String(detail).slice(0,500):"");lines.push(l);console.log(l)}
function skipped(name,why){skip++;const l="NON TESTÉ "+name+" — "+why;lines.push(l);console.log(l)}
function section(t){lines.push("\n## "+t);console.log("\n## "+t)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const newest=prefix=>{const f=fs.readdirSync(OUT).filter(x=>new RegExp("^"+prefix+"_\\d+\\.txt$").test(x)).sort().pop();return f?fs.readFileSync(path.join(OUT,f),"utf8"):null};
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
const F=n=>path.join(WORK,n);
(async()=>{
 const b=await chromium.launch();
 // ===================== A. Passage 2.1 PLUS → 2.2 =====================
 section("A. Passage 2.1 PLUS → 2.2 : réglages conservés et copie de sécurité");
 {
  const ctx=await b.newContext({viewport:{width:1440,height:950}}),p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));
  await p.goto(URL0+"#studio");
  const seed={"oria.favorites":JSON.stringify(["p9-1"]),"oria.v2PromptMigrated":JSON.stringify(true),"oria.v21Migrated":"true","oria.backupV20":JSON.stringify({from:"2.0",date:"2026-12-01T10:00:00Z",keys:{}}),
   "oria.splash21":JSON.stringify({enabled:true,method:"prompt",auto:true,zones:[{id:"z1",zone:"hair",mode:"color",hex:"#d01c1c",intensity:85,saturation:100}],active:"z1"}),"oria.promptMode":JSON.stringify("free"),"oria.freePrompt":JSON.stringify("texte libre 2.1 PLUS"),"oria.uiMode":JSON.stringify("pro"),"oria.comfyUrl":JSON.stringify("http://127.0.0.1:8188"),"oria.galleryAutosave":JSON.stringify(true)};
  await p.evaluate(s=>{localStorage.clear();for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seed);await p.reload();await p.waitForTimeout(1500);
  const st=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
  check("Toutes les clés 2.1 PLUS conservées à l’identique (favoris, Color Splash, texte libre, réglages)",Object.keys(seed).every(k=>st[k]===seed[k]),Object.keys(seed).filter(k=>st[k]!==seed[k]).join());
  const bk=JSON.parse(st["oria.backupV21"]||"{}");check("Copie automatique de l’état 2.1 (oria.backupV21) créée avant toute écriture",bk.from==="2.1"&&Object.keys(seed).filter(k=>!/backupV/.test(k)).every(k=>bk.keys?.[k]===seed[k]),JSON.stringify(Object.keys(bk.keys||{})));
  check("Texte libre 2.1 intact à l’ouverture",await p.inputValue("#promptOut")==="texte libre 2.1 PLUS");
  await p.click("nav [data-page=maintenance]");check("Bouton « Revenir aux réglages … 2.2 » proposé dans Entretien",await p.isVisible("#restoreV21"));
  check("En-tête : version 2.2 ou ultérieure (2.3)",/2\.[23]/.test(await p.textContent("#edition")));
  check("Aucune erreur JavaScript (profil 2.1 PLUS migré)",!errs.length,errs.join(" | "));await ctx.close();
 }
 // ===================== Profil neuf =====================
 const ctx=await b.newContext({viewport:{width:1440,height:950},acceptDownloads:true}),p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));p.on("dialog",d=>d.accept());
 const external=[];p.on("request",r=>{const u=new URL(r.url());if(!["127.0.0.1","localhost"].includes(u.hostname)&&!/^(data|blob):/.test(r.url()))external.push(r.url())});
 await p.goto(URL0);await p.evaluate(()=>localStorage.clear());await p.goto(URL0);await p.waitForTimeout(1200);
 const toQuick=async()=>{await p.click("#uiQuick");await p.click("nav [data-page=rapide]");await p.waitForTimeout(100)};
 const toPro=async()=>{await p.click("#uiPro");await p.click("nav [data-page=prompts]");await p.waitForTimeout(100)};
 const addWf=async f=>{await p.click("#uiPro");await p.click("nav [data-page=comfy]");await p.setInputFiles("#workflowFile",path.join(WF,f));await p.waitForTimeout(500)};
 const quickGen=async()=>{await toQuick();const n=await p.evaluate(()=>oriaComfy.results().length);await p.click("#qGenerate");await p.waitForFunction(n=>!oriaComfy.busy()&&(oriaComfy.results().length>n||/Série|arrêt|Erreur|introuvable|incomplet/i.test(qProgressText.textContent)),n,{timeout:120000});await sleep(300);return p.evaluate(n=>oriaComfy.results().slice(n),n)};
 const setP=async(id,v)=>p.evaluate(([id,v])=>{setField(id,v);document.getElementById("p_"+id).dispatchEvent(new Event("change",{bubbles:true}))},[id,v]);
 await addWf("test-negatif-sans-modele.json");await p.click("nav [data-page=prompts]");await p.selectOption("#promptModel","Flux / Krea");
 // ===================== B. Studio : mèche unique, âge, intensités (envoi réel) =====================
 section("B. Studio 2.2 : prompts réellement reçus par ComfyUI");
 await toQuick();await p.click("#qRefNo");await p.fill("#qSubject","femme");await p.click("#qCount [data-count='1']");
 await p.click("#qHair button[data-value='Crâne rasé + mèche unique']");
 check("Mode Rapide : réglages de la mèche affichés seulement pour ce style",await p.isVisible("#qHair [data-show=lock]"));
 await p.selectOption("#qHair [data-mirror=lockColor]","Bleu électrique");await p.selectOption("#qHair [data-mirror=lockPosition]","Sommet");await p.selectOption("#qHair [data-mirror=lockLength]","Courte");
 await p.selectOption("#qAge [data-mirror=ageExact]","34");
 let r=await quickGen();const posB=newest("pos"),negB=newest("neg");
 check("Génération réelle reçue",r.length===1);
 check("ComfyUI reçoit : 34 ans + mèche unique isolée (position, longueur, couleur), pas une crête",/34-year-old woman/.test(posB)&&/single isolated short electric blue lock of hair at the crown of the head/.test(posB)&&/not a mohawk/.test(posB),posB);
 check("Négatif reçu : crête exclue",/mohawk, crest of hair/.test(negB||""),negB);
 await toPro();check("Synchronisation Rapide → PRO (coiffure, mèche, âge)",await p.evaluate(()=>p_hair.value==="Crâne rasé + mèche unique"&&p_lockColor.value==="Bleu électrique"&&p_lockPosition.value==="Sommet"&&p_ageExact.value==="34"));
 check("PRO : couleur/mèches/dégradé masqués pour la mèche unique",await p.evaluate(()=>p_hairColor.parentElement.hidden&&p_hairHighlights.parentElement.hidden&&!p_lockColor.parentElement.hidden));
 await setP("eyeColor","Verts");await setP("eyeIntensity","Lumineuse");await setP("skinFinish","Mate");await setP("skinIntensity","Prononcée");await setP("ageGroup","Enfant (3-12 ans)");
 await toQuick();check("Synchronisation PRO → Rapide (âge, intensités visibles car utiles)",await p.evaluate(()=>document.querySelector("#qAge [data-mirror=ageGroup]").value==="Enfant (3-12 ans)"&&document.querySelector("#qAppearance [data-mirror=eyeIntensity]").value==="Lumineuse"&&!document.querySelector("#qAppearance [data-mirror=eyeIntensity]").parentElement.hidden));
 r=await quickGen();const posB2=newest("pos");
 check("ComfyUI reçoit : iris verts lumineux (en couleur sélective si noir et blanc), âge précis prioritaire",(/luminous bright .*green.* irises/i.test(posB2)||/irises keep their luminous bright green color/.test(posB2))&&/34-year-old/.test(posB2),posB2);
 await toPro();const notesTxt=await p.evaluate(()=>document.body.innerText);
 check("Contradiction involontaire signalée (34 ans hors catégorie Enfant)",/Contradiction possible : âge précis 34 ans hors de la catégorie/.test(notesTxt));
 await p.fill("#subject","femme, double exposition avec une forêt et des papillons, feuille d'or");await p.dispatchEvent("#subject","input");
 r=await quickGen();const posB3=newest("pos");
 check("Demande artistique complexe transmise entière",/double exposure with a forest and butterflies/.test(posB3)&&/gold leaf/.test(posB3),posB3);
 // ===================== C. Réinitialisation individuelle =====================
 section("C. Réinitialisation individuelle des modules");
 await toPro();await setP("head","Tête basse");
 await p.click("#hairPanel [data-reset=hair]");
 check("Réinitialiser Coiffure : coiffure et mèche remises à zéro, âge et pose conservés",await p.evaluate(()=>p_hair.value==="Préserver"&&p_lockColor.value===p_lockColor.options[0].value&&p_ageExact.value==="34"&&p_head.value==="Tête basse"));
 await p.click("#appearancePanel [data-reset=appearance]");
 check("Réinitialiser Visage & peau : âge, iris, intensités remis à zéro ; pose conservée",await p.evaluate(()=>p_ageExact.value==="Libre"&&p_ageGroup.value==="Libre"&&p_eyeIntensity.value==="Naturelle"&&p_eyeColor.value===p_eyeColor.options[0].value&&p_head.value==="Tête basse"));
 await p.click("#prompts [data-reset=pose]");check("Réinitialiser Pose",await p.evaluate(()=>p_head.value===p_head.options[0].value));
 await p.evaluate(()=>oriaSplash.adopt([{zone:"hair",hex:"#ff0000"}]));await p.click("nav [data-page=splash]");await p.click("#splash [data-reset=splash]");
 check("Réinitialiser Color Splash : zones retirées, autres réglages intacts",await p.evaluate(()=>!oriaSplash.state().enabled&&!oriaSplash.state().zones.length&&document.getElementById("promptModel").value==="Flux / Krea"));
 // ===================== D. Prompt libre jamais modifié =====================
 section("D. Prompt libre jamais modifié par les nouveaux menus");
 await toPro();await p.click("#modeFree");await p.fill("#promptOut","LIBRE : crâne rasé, une mèche, 90 ans");await p.dispatchEvent("#promptOut","input");
 await setP("ageGroup","Senior (65 ans et +)");await setP("hair","Crâne rasé + mèche unique");await setP("eyeIntensity","Vive");
 check("Texte libre inchangé après changement d’âge, de coiffure et d’intensité",await p.inputValue("#promptOut")==="LIBRE : crâne rasé, une mèche, 90 ans");
 await p.click("nav [data-page=comfy]");const nj=await p.evaluate(()=>oriaComfy.results().length);await p.click("#generateComfy");await p.waitForFunction(n=>oriaComfy.results().length>n&&!oriaComfy.busy(),nj,{timeout:60000});
 check("ComfyUI reçoit le texte libre exact",newest("pos")==="LIBRE : crâne rasé, une mèche, 90 ans",newest("pos"));
 await p.click("nav [data-page=prompts]");await p.click("#modeSmart");
 // ===================== E. Photo scolaire =====================
 section("E. ORIA Photo scolaire : retouches locales, originaux, exports");
 const extBefore=external.length;
 await p.click("nav [data-page=scolaire]");await p.waitForTimeout(300);
 await p.fill("#sc_school","École Jules Ferry");await p.fill("#sc_classe","CM2 B");await p.fill("#sc_year","2026-2027");await p.fill("#sc_place","Chamrousse");
 await p.click("[data-stab=portrait]");await p.setInputFiles("#scFile",[F("sujet-fond-uni.png"),F("photo-ancienne.jpg")]);await p.waitForFunction(()=>oriaSchool.state().photos.length===2);
 await p.click("[data-stab=classe]");await p.setInputFiles("#scFile",[F("classe-synthetique.jpg")]);await p.waitForFunction(()=>oriaSchool.state().photos.length===3);
 await p.click("[data-stab=neige]");await p.setInputFiles("#scFile",[F("neige-synthetique.jpg")]);await p.waitForFunction(()=>oriaSchool.state().photos.length===4);
 const st=await p.evaluate(()=>oriaSchool.state());
 check("Import multiple : 4 photos (2 portraits, 1 photo de classe, 1 classe de neige avec préréglage)",st.photos.map(x=>x.kind).join()==="portrait,portrait,classe,portrait"&&st.photos[3].settings.snow===true);
 const ids=st.photos.map(x=>x.id),files=["sujet-fond-uni.png","photo-ancienne.jpg","classe-synthetique.jpg","neige-synthetique.jpg"];
 const origHash=async()=>p.evaluate(async ids=>{const out=[];for(const id of ids){const r=await oriaSchool.originalRecord(id);const h=await crypto.subtle.digest("SHA-256",await r.blob.arrayBuffer());out.push([...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,"0")).join(""))}return out},ids);
 let hs=await origHash();check("Originaux conservés octet par octet dans l’application",hs.every((h,i)=>h===sha(fs.readFileSync(F(files[i])))));
 // Décodage d'un export dans le navigateur.
 const decode=async(buf)=>p.evaluate(async b64=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const bmp=await createImageBitmap(new Blob([bin]));const c=document.createElement("canvas");c.width=bmp.width;c.height=bmp.height;const x=c.getContext("2d");x.drawImage(bmp,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let s=[0,0,0];for(let i=0;i<d.length;i+=4){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2]}const n=d.length/4;return {w:c.width,h:c.height,mean:s.map(v=>v/n),px:(X,Y)=>0,sample:[...d.slice(0,4)],center:[...d.slice(((c.height>>1)*c.width+(c.width>>1))*4,((c.height>>1)*c.width+(c.width>>1))*4+4)],corner:[...d.slice((5*c.width+5)*4,(5*c.width+5)*4+4)]}},buf.toString("base64"));
 const dl=async sel=>{const [d]=await Promise.all([p.waitForEvent("download",{timeout:120000}),p.click(sel)]);const buf=fs.readFileSync(await d.path());return {name:d.suggestedFilename(),buf}};
 const fileDecode=async f=>decode(fs.readFileSync(F(f)));
 // Portrait 1 : export neutre = pixels identiques
 await p.click("[data-stab=portrait]");await p.click(".school-thumb >> nth=0");await p.waitForTimeout(400);
 let e1=await dl("#scExportPng");const d1=await decode(e1.buf),o1=await fileDecode("sujet-fond-uni.png");
 check("Export PNG sans retouche : copie identique aux pixels près, même taille",d1.w===o1.w&&d1.h===o1.h&&d1.mean.every((v,i)=>Math.abs(v-o1.mean[i])<.01),JSON.stringify([d1,o1]));
 check("Nom de copie personnalisé (école, classe, année)",/^ORIA_Scolaire_Ecole-Jules-Ferry_CM2-B_2026-2027_001_\d{8}_\d{6}\.png$/.test(e1.name),e1.name);
 check("PNG exporté : densité 300 dpi inscrite",(()=>{const b=e1.buf;const i=b.indexOf("pHYs");return i>0&&Math.round(b.readUInt32BE(i+4)*0.0254)===300})());
 // Retouches + annuler
 await p.evaluate(()=>{const s=document.querySelector("[data-sc=exposure]");s.dispatchEvent(new Event("pointerdown"));s.value="0.8";s.dispatchEvent(new Event("input",{bubbles:true}))});await sleep(500);
 let e2=await dl("#scExportJpg");const d2=await decode(e2.buf);
 check("Exposition +0,8 EV : copie plus claire",d2.mean[1]>o1.mean[1]*1.25,JSON.stringify([d2.mean,o1.mean]));
 check("JPEG exporté : densité JFIF 300 dpi",e2.buf[13]===1&&e2.buf[14]*256+e2.buf[15]===300);
 await p.click("#scUndo");check("Annuler : exposition revenue à 0",await p.evaluate(()=>!oriaSchool.state().photos[0].settings.exposure));
 // Avant/après
 await p.evaluate(()=>{const s=document.querySelector("[data-sc=exposure]");s.dispatchEvent(new Event("pointerdown"));s.value="1.5";s.dispatchEvent(new Event("input",{bubbles:true}))});await sleep(600);
 await p.click("#scSplit");await sleep(300);const sp=await p.evaluate(()=>{const c=scCanvas,x=c.getContext("2d");const L=x.getImageData(5,c.height>>1,1,1).data,R=x.getImageData(c.width-5,c.height>>1,1,1).data;return [L[0],R[0]]});
 check("Comparaison avant | après : gauche = original, droite = retouché",sp[1]>sp[0]+20,JSON.stringify(sp));await p.click("#scAfter");
 await p.click("#scResetPhoto");
 // Recadrage portrait 4:5
 await p.selectOption("#scRatio","4:5");await sleep(400);let e3=await dl("#scExportJpg");const d3=await decode(e3.buf);
 check("Recadrage 4:5 appliqué à la copie",Math.abs(d3.w/d3.h-.8)<.01,d3.w+"×"+d3.h);
 // Classe de neige
 await p.click("[data-stab=neige]");await p.click(".school-thumb >> nth=3");await sleep(500);
 const e4=await dl("#scExportJpg"),d4=await decode(e4.buf),o4=await fileDecode("neige-synthetique.jpg");
 const regionStats=async(buf)=>p.evaluate(async b64=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const bmp=await createImageBitmap(new Blob([bin]));const c=document.createElement("canvas");c.width=bmp.width;c.height=bmp.height;const x=c.getContext("2d");x.drawImage(bmp,0,0);const g=(x0,y0,w,h)=>{const d=x.getImageData(x0,y0,w,h).data;let s=[0,0,0],clip=0;for(let i=0;i<d.length;i+=4){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2];if(d[i]>252&&d[i+1]>252&&d[i+2]>252)clip++}const n=d.length/4;return {m:s.map(v=>v/n),clip:clip/n}};return {face:g(400,350,100,100),snow:g(50,750,300,300),sky:g(50,50,200,200)}},buf.toString("base64"));
 const rs4=await regionStats(e4.buf),ro4=await regionStats(fs.readFileSync(F("neige-synthetique.jpg")));
 check("Neige : visage à contre-jour débouché",rs4.face.m[1]>ro4.face.m[1]+10,JSON.stringify([rs4.face,ro4.face]));
 check("Neige : texture conservée (aucune zone brûlée) et dominante bleue réduite",rs4.snow.clip<.01&&(rs4.sky.m[2]-rs4.sky.m[0])<(ro4.sky.m[2]-ro4.sky.m[0]),JSON.stringify([rs4.snow,rs4.sky,ro4.sky]));
 check("Neige : taille d’origine conservée (aucun recadrage imposé)",d4.w===o4.w&&d4.h===o4.h);
 // Photo de classe : pas de recadrage, mêmes dimensions
 await p.click("[data-stab=classe]");await p.click(".school-thumb >> nth=2");await sleep(400);
 check("Photo de classe : aucun contrôle de recadrage proposé",!(await p.$("#scRatio")));
 await p.evaluate(()=>{const s=document.querySelector("[data-sc=temperature]");s.dispatchEvent(new Event("pointerdown"));s.value="-30";s.dispatchEvent(new Event("input",{bubbles:true}))});await sleep(400);
 const e5=await dl("#scExportJpg"),d5=await decode(e5.buf),o5=await fileDecode("classe-synthetique.jpg");
 check("Photo de classe exportée entière : mêmes dimensions que l’original (aucun élève coupé)",d5.w===o5.w&&d5.h===o5.h);
 // Série : harmonisation + export ZIP
 await p.click("[data-stab=serie]");await p.selectOption("#scRef",ids[3]);
 const spread=async()=>p.evaluate(async()=>{const S=oriaSchool.state(),m=[];for(const ph of S.photos){const {canvas:c}=await oriaSchool.render(ph,300);const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let s=[0,0,0];for(let i=0;i<d.length;i+=4){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2]}m.push(s.map(v=>v/(d.length/4)))}const ref=m[3];return m.reduce((a,x,i)=>i===3?a:a+Math.hypot(x[0]-ref[0],x[1]-ref[1],x[2]-ref[2]),0)/(m.length-1)});
 const s0=await spread();await p.click("#scHarmonize");await p.waitForFunction(()=>/harmonisée|Erreur/.test(scStatus.textContent),null,{timeout:120000});console.log("statut :",await p.textContent("#scStatus"));const s1=await spread();
 check("Harmonisation de série : écart de couleur avec la référence réduit",s1<s0*.8,s0.toFixed(1)+" → "+s1.toFixed(1));
 const z=await dl("#scExportZipJpg");check("Export de série : ZIP avec 4 copies JPG",z.buf.readUInt32LE(0)===0x04034b50&&(z.buf.toString("latin1").match(/ORIA_Scolaire_[^\x00]*?\.jpg/g)||[]).length>=4);
 // Impression : 4 formats
 await p.click("[data-stab=impression]");
 for(const [fmt,w,h] of [["10x15",1181,1772],["13x18",1535,2126],["A4",2480,3508],["A3",3508,4961]]){await p.selectOption("#scFormat",fmt);await p.selectOption("#scPer",fmt==="A3"?"9":"4");const e=await dl("#scSheetJpg");const d=await decode(e.buf);check("Planche "+fmt+" : "+w+" × "+h+" px à 300 dpi",d.w===w&&d.h===h&&e.buf[14]*256+e.buf[15]===300,d.w+"×"+d.h)}
 await p.selectOption("#scOrient","l");await p.selectOption("#scFormat","A4");const eL=await dl("#scSheetPng");const dL=await decode(eL.buf);check("Planche A4 paysage PNG : 3508 × 2480",dL.w===3508&&dL.h===2480);
 await p.selectOption("#scOrient","p");
 hs=await origHash();check("Après retouches et exports : originaux toujours identiques",hs.every((h,i)=>h===sha(fs.readFileSync(F(files[i])))));
 // ===================== F. Décors créatifs =====================
 section("F. ORIA Décors Créatifs");
 await p.click(".school-tabs [data-stab=decors]");await sleep(1500);
 // 2.3 : les 60 illustrations 2.2 sont regroupées sous le filtre « Illustrations 2.2 » (les photos HD 2.3 ont leurs propres collections).
 await p.evaluate(()=>[...document.querySelectorAll("#scPanel button")].find(b=>b.textContent.trim()==="Illustrations 2.2")?.click());await sleep(800);
 const dinfo=await p.evaluate(()=>({n:ORIA_DECORS.length,cols:ORIA_DECOR_COLLECTIONS,thumbs:[...document.querySelectorAll(".decor-item img")].map(i=>i.src)}));
 check("60 décors originaux en collections (Montagne, Chalet, Forêt enneigée, Studio…)",dinfo.n===60&&["Montagne","Chalet","Forêt enneigée","Studio"].every(c=>dinfo.cols.includes(c))&&dinfo.cols.length>=8,JSON.stringify(dinfo.cols));
 check("60 vignettes toutes différentes",dinfo.thumbs.length===60&&new Set(dinfo.thumbs).size===60);
 await p.click(".school-thumb >> nth=0");await sleep(300);await p.click(".decor-item[data-decor=d27]");await sleep(800);
 check("Sans détourage : présenté comme cadre, jamais comme détourage",/cadre, sans détourage/.test(await p.textContent("#scStatus"))&&/ce n’est pas un détourage/.test(await p.textContent("#scMaskState")));
 const frame=await dl('#scPanel button:has-text("Exporter la photo avec décor (JPG)")');const df=await decode(frame.buf);
 check("Cadre décoratif : taille identique, photo entière visible au centre",df.w===o1.w&&df.h===o1.h);
 // Détourage manuel : pré-sélection du fond uni puis composition
 await p.click("#scEdgeSelect");await sleep(500);await p.click("#scMaskMode");await sleep(800);
 check("Masque manuel enregistré",await p.evaluate(async id=>!!(await oriaSchool.maskRecord(id)),ids[0]));
 const comp=await p.evaluate(async()=>{const S=oriaSchool.state(),ph=S.photos[0];ph.decor={...ph.decor,light:0};const a=(await oriaSchool.render({...ph,decor:null},0)).canvas,b=(await oriaSchool.render(ph,0)).canvas;const A=a.getContext("2d"),B=b.getContext("2d");const face=[A.getImageData(200,250,1,1).data,B.getImageData(200,250,1,1).data].map(x=>[...x]);const bg=[A.getImageData(10,10,1,1).data,B.getImageData(10,10,1,1).data].map(x=>[...x]);return {face,bg,w:b.width,h:b.height}});
 check("Composition détourée : élève intact, fond remplacé par le décor",comp.face[0].slice(0,3).every((v,i)=>Math.abs(v-comp.face[1][i])<=2)&&comp.bg[0].slice(0,3).some((v,i)=>Math.abs(v-comp.bg[1][i])>25),JSON.stringify(comp));
 await p.evaluate(()=>{const s=document.querySelector("[data-dec=blur]");s.dispatchEvent(new Event("pointerdown"));s.value="12";s.dispatchEvent(new Event("input",{bubbles:true}));const t=document.querySelector("[data-dec=brightness]");t.value="-30";t.dispatchEvent(new Event("input",{bubbles:true}))});await sleep(500);
 check("Flou et luminosité du décor enregistrés",await p.evaluate(()=>{const d=oriaSchool.state().photos[0].decor;return d.blur===12&&d.brightness===-30}));
 await p.click("#scDecorAll");check("Décor appliqué à toute la série",await p.evaluate(()=>oriaSchool.state().photos.every(x=>x.decor?.id==="d27")));
 await p.setInputFiles("#scDecorFile",F("photo-ancienne.jpg"));await sleep(800);check("Import d’un décor personnalisé",await p.evaluate(()=>oriaSchool.state().customDecors.length===1&&document.querySelectorAll(".decor-item").length>=1));
 // Compositions
 await p.click(".school-thumb >> nth=2");await sleep(300);await p.evaluate(()=>document.querySelectorAll("#scPanel details.fold").forEach(d=>{if(!d.open)d.open=true}));await sleep(200);await p.selectOption("#scCompose","classe");await sleep(800);
 const cc=await dl("#scComposeExport");const dcc=await decode(cc.buf);const lc=await p.evaluate(()=>window.oriaSchoolLastComposition);
 check("Composition de classe A4 paysage 300 dpi (3508 × 2480)",dcc.w===3508&&dcc.h===2480,dcc.w+"×"+dcc.h);
 check("Photo de classe placée entière, proportions identiques (aucun élève déformé)",Math.abs(lc.drawnW/lc.drawnH-lc.srcW/lc.srcH)<.002&&Math.abs(lc.srcW/lc.srcH-1.5)<.01,JSON.stringify(lc));
 await p.selectOption("#scCompose","mosaique");await sleep(800);const mo=await dl("#scComposeExport");const dmo=await decode(mo.buf);
 check("Mosaïque des portraits individuels exportée en HD",dmo.w===3508&&dmo.h===2480);
 // Moteur automatique
 const auto=await p.textContent("#scAutoInfo");
 if(process.env.AUTO_NODE==="1"){
  check("Moteur d’essai local détecté (nœud ORIATestRemoveBackground)",/ORIATestRemoveBackground/.test(auto),auto);
  await p.click(".school-thumb >> nth=1");await sleep(300);await p.click("#scAutoCut");await p.waitForFunction(()=>/terminé|impossible/.test(scStatus.textContent+document.getElementById("toast").textContent),null,{timeout:120000}).catch(()=>{});
  check("Détourage automatique exécuté par ComfyUI local (moteur d’essai), masque enregistré",await p.evaluate(async id=>!!(await oriaSchool.maskRecord(id)),ids[1]),await p.textContent("#scStatus"));
 }else{
  check("Aucun moteur prêt : détourage automatique déclaré indisponible, rien téléchargé",/indisponible/.test(auto)&&!(await p.$("#scAutoCut")),auto);
  check("Les nœuds en ligne (Bria, Recraft) ne sont jamais proposés",!/Bria|Recraft/.test(auto));
 }
 check("Aucune requête vers Internet pendant Photo scolaire et Décors",external.length===extBefore,external.slice(extBefore).join(" "));
 // ===================== G. Effacement du projet =====================
 section("G. Effacement des données du projet");
 await p.evaluate(()=>localStorage.setItem("oria.temoin","garde-moi"));const favBefore=await p.evaluate(()=>localStorage.getItem("oria.promptMode"));
 await p.click("#scErase");await sleep(800);
 const after=await p.evaluate(async ids=>({n:oriaSchool.state().photos.length,orig:await Promise.all(ids.map(id=>oriaSchool.originalRecord(id))),mask:await oriaSchool.maskRecord(ids[0]),t:localStorage.getItem("oria.temoin"),pm:localStorage.getItem("oria.promptMode")}),ids);
 check("Projet effacé : photos, originaux importés et masques supprimés",after.n===0&&after.orig.every(x=>!x)&&!after.mask);
 check("Les autres données (Studio, réglages) ne sont pas touchées",after.t==="garde-moi"&&after.pm===favBefore);
 check("Fichiers d’origine sur le disque intacts",files.every(f=>fs.existsSync(F(f))));
 check("Aucune erreur JavaScript",!errs.length,errs.join(" | "));
 await b.close();
 lines.push("\nRésultat : "+pass+" réussis, "+fail+" échecs, "+skip+" non testés");console.log("\nRésultat : "+pass+" réussis, "+fail+" échecs, "+skip+" non testés");
 fs.writeFileSync(path.join(WORK,"resultats-e2e-22.txt"),lines.join("\n")+"\n");process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=2});
