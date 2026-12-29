"use strict";
// Essais de bout en bout ORIA Portrait Studio 2.1 — vrai navigateur (Chromium), vrai pont ORIA et VRAI ComfyUI.
// Le contenu RÉELLEMENT reçu par ComfyUI est relu : fichiers écrits par les nœuds SaveText (prompts positif et
// négatif), entrées du workflow dans l'historique ComfyUI (dimensions, seeds, photo envoyée), images produites.
// Aucun modèle de génération d'images : les workflows d'essai n'utilisent que des nœuds de base.
// Optionnel : Ollama réel (OLLAMA=1) pour le niveau « Intelligent ».
// Usage : COMFY_OUT=<ComfyUI/output> ORIA_GALLERY=<galerie> node tests/test_v21_e2e.js <dossier de travail>
const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),{execSync}=require("child_process");
const URL0=process.env.ORIA_URL||"http://127.0.0.1:8765/",OUT=path.join(process.env.COMFY_OUT,"oria_test"),GAL=process.env.ORIA_GALLERY,WORK=process.argv[2]||".";
const WF=path.join(__dirname,"workflows"),PHOTO=path.join(__dirname,"../../tests/fixtures/portrait-test.jpg");let pass=0,fail=0,skip=0;const lines=[];
function check(name,ok,detail=""){ok?pass++:fail++;const l=(ok?"PASS ":"FAIL ")+name+(detail&&!ok?" — "+String(detail).slice(0,400):"");lines.push(l);console.log(l)}
function skipped(name,why){skip++;const l="NON TESTÉ "+name+" — "+why;lines.push(l);console.log(l)}
function section(t){lines.push("\n## "+t);console.log("\n## "+t)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const newest=prefix=>{const f=fs.readdirSync(OUT).filter(x=>new RegExp("^"+prefix+"_\\d+\\.txt$").test(x)).sort().pop();return f?fs.readFileSync(path.join(OUT,f),"utf8"):null};
async function hist(id){for(let i=0;i<20;i++){const h=(await (await fetch("http://127.0.0.1:8188/history/"+id)).json())[id];if(h)return h;await sleep(500)}return null}
const FRENCH=/\b(homme|femme|cheveux|yeux|tête|regard|crête|rouge|noir et blanc|lunettes|avec|sans)\b/i;
(async()=>{
 const b=await chromium.launch();
 // ===================== A. Conservation des anciens paramètres et portraits =====================
 section("A. Conservation des paramètres 2.0 et des portraits");
 {
  fs.writeFileSync(path.join(GAL,"ORIA_Generation_20261201_101500_a1b2c3d4e5f6.png"),fs.readFileSync(path.join(WORK,"sujet-fond-uni.png")));
  const ctx=await b.newContext({viewport:{width:1440,height:950}}),p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));
  await p.goto(URL0+"#studio");
  const wf={"9":{"class_type":"CLIPTextEncode","inputs":{"text":"x","clip":["1",0]}},"1":{"class_type":"CheckpointLoaderSimple","inputs":{"ckpt_name":"monModele.safetensors"}}};
  const seed={"oria.favorites":JSON.stringify(["p9-1","p33-4"]),"oria.poseFavorites19":JSON.stringify([{id:"p1",name:"Compo 2.0",draft:{fields:{eyes:"Fermés"},subject:"homme brun",size:[832,1040]}}]),"oria.workflowLibrary":JSON.stringify([{id:"w-abc123",name:"Mon workflow Qwen",workflow:wf,nodes:{positive:"9|text"}}]),
   "oria.guideDraft19":JSON.stringify({fields:{eyes:"Ouverts",frame:"Portrait buste",ratio:"4:5",hair:"Bouclé"},model:"FLUX",preset:"p9-1",subject:"femme rousse, taches de rousseur",extra:"",reference:false,quality:"1",alignment:"1",size:[1024,1280],customSize:true}),
   "oria.promptMode":JSON.stringify("smart"),"oria.v2PromptMigrated":JSON.stringify(true),"oria.uiMode":JSON.stringify("pro"),"oria.v2Quick":JSON.stringify({task:"create",art:"oil"}),"oria.freePrompt":JSON.stringify("texte libre 2.0"),
   "oria.backupV19":JSON.stringify({from:"1.9",date:"2026-12-29T10:00:00Z",keys:{"oria.favorites":"[]"}}),"oria.galleryAutosave":JSON.stringify(true),"oria.comfyUrl":JSON.stringify("http://127.0.0.1:8188")};
  await p.evaluate(s=>{localStorage.clear();for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seed);
  await p.reload();await p.waitForTimeout(1500);
  const st=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
  check("Toutes les clés 2.0 conservées à l’identique (favoris, compositions, workflows, texte libre, réglages)",Object.keys(seed).filter(k=>k!=="oria.guideDraft19").every(k=>st[k]===seed[k]),Object.keys(seed).filter(k=>st[k]!==seed[k]).join(","));
  const bk=JSON.parse(st["oria.backupV20"]||"{}");check("Copie automatique de l’état 2.0 (oria.backupV20) avant toute écriture",bk.from==="2.0"&&Object.keys(seed).filter(k=>k!=="oria.backupV19").every(k=>bk.keys?.[k]===seed[k]));
  check("Brouillon 2.0 relu : description, coiffure « Bouclé », dimensions 1024 × 1280, mode PRO",await p.evaluate(()=>subject.value==="femme rousse, taches de rousseur"&&p_hair.value==="Bouclé"&&genWidth.value==="1024"&&genHeight.value==="1280"&&document.body.classList.contains("ui-pro")));
  await p.click("nav [data-page=comfy]");check("Workflow personnalisé 2.0 toujours disponible",await p.evaluate(()=>[...document.querySelectorAll("#workflowPicker option")].some(o=>o.textContent==="Mon workflow Qwen")));
  await p.click("nav [data-page=prompts]");check("Composition 2.0 disponible",await p.evaluate(()=>[...document.querySelectorAll("#poseFavorites option")].some(o=>o.textContent==="Compo 2.0")));
  await p.click("#modeFree");check("Texte libre 2.0 intact",await p.inputValue("#promptOut")==="texte libre 2.0");await p.click("#modeSmart");
  await p.click("nav [data-page=gallery]");await p.waitForTimeout(1500);
  check("Ancien portrait de Mes portraits toujours affiché",await p.evaluate(()=>[...document.querySelectorAll("#gallery img")].some(i=>/a1b2c3d4e5f6/.test(i.src+i.alt+i.title))),await p.evaluate(()=>[...document.querySelectorAll("#gallery img")].map(i=>i.src).join(" ")));
  check("Aucune erreur JavaScript (profil 2.0 migré)",!errs.length,errs.join(" | "));
  await ctx.close();
 }
 // ===================== Profil neuf =====================
 const ctx=await b.newContext({viewport:{width:1440,height:950},acceptDownloads:true}),p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));p.on("dialog",d=>d.accept());
 await p.goto(URL0);await p.evaluate(()=>localStorage.clear());await p.goto(URL0);await p.waitForTimeout(1200);
 const toQuick=async()=>{await p.click("#uiQuick");await p.click("nav [data-page=rapide]");await p.waitForTimeout(100)};
 const addWf=async f=>{await p.click("#uiPro");await p.click("nav [data-page=comfy]");await p.setInputFiles("#workflowFile",path.join(WF,f));await p.waitForTimeout(500)};
 const quickGen=async()=>{await toQuick();const n=await p.evaluate(()=>oriaComfy.results().length);await p.click("#qGenerate");await p.waitForFunction(n=>!oriaComfy.busy()&&(oriaComfy.results().length>n||/Série|arrêt|Erreur|introuvable|incomplet/i.test(qProgressText.textContent)),n,{timeout:120000});await sleep(300);return p.evaluate(n=>oriaComfy.results().slice(n),n)};
 await addWf("test-negatif-sans-modele.json");
 check("Workflow d’essai : nœuds positif et négatif détectés",await p.evaluate(()=>positiveNode.value==="1|text"&&negativeNode.value==="9|text"));
 // ===================== B. Tête basse + yeux complètement fermés =====================
 section("B. Portrait tête basse, yeux complètement fermés (mode Rapide, envoi réel)");
 await toQuick();await p.fill("#qSubject","homme de 60 ans, cheveux poivre et sel courts, regard vers l'objectif");
 await p.click("#qPose [data-field=head] [data-value='Tête basse']");await p.click("#qPose [data-field=eyes] [data-value='Fermés']");await p.click("#qCount [data-count='1']");
 let r=await quickGen();const posB=newest("pos"),negB=newest("neg");
 check("Génération réelle reçue (1 image)",r.length===1);
 check("ComfyUI a reçu : tête basse + yeux complètement fermés",/head bowed downward/i.test(posB)&&/both eyes completely closed/.test(posB),posB);
 check("ComfyUI a reçu : aucun regard vers l’objectif (texte contradictoire neutralisé)",!/looking directly into the camera|eye contact|looking into the camera/.test(posB),posB);
 check("ComfyUI a reçu : négatif « open eyes, visible pupils »",/open eyes/.test(negB)&&/visible pupils/.test(negB),negB);
 check("ComfyUI a reçu : description reformulée en anglais (aucun mot français)",/60-year-old man with short salt-and-pepper hair/.test(posB)&&!FRENCH.test(posB),posB);
 check("Le prompt affiché = le prompt reçu par ComfyUI",(await p.textContent("#qPrompt")).startsWith(posB));
 check("La contradiction est expliquée à l’utilisateur",/regard.*retir|incompatibles/i.test(await p.textContent("#qNotes")));
 await p.click("#qPose [data-field=head] [data-value='Libre']");await p.click("#qPose [data-field=eyes] [data-value='Libre']");
 // ===================== C. Crête courte rouge sur portrait noir et blanc =====================
 section("C. Crête courte rouge sur portrait noir et blanc");
 await p.fill("#qSubject","jeune homme punk, veste en cuir");
 await p.click("#qStyles .q-style:has-text('Noir & blanc studio')");
 await p.click("#qHair [data-field=hair] [data-value='Crête courte']");await p.click("#qHair [data-field=hairColor] [data-value='Rouge vif']");
 r=await quickGen();const posC=newest("pos"),negC=newest("neg");
 check("ComfyUI a reçu : noir et blanc + couleur sélective",/Black-and-white photograph with selective color/.test(posC),posC);
 check("ComfyUI a reçu : la crête rouge est conservée (jamais supprimée)",/mohawk/.test(posC)&&/vivid red/.test(posC),posC);
 check("ComfyUI a reçu : négatif sans « red » ni interdiction générale de la couleur",!/\bred\b/.test(negC)&&!/(^|, )color, colorful/.test(negC)&&/fully colored photo/.test(negC),negC);
 check("Proposition automatique affichée avec accès à Color Splash",/couleur sélective appliquée automatiquement/i.test(await p.textContent("#qNotes"))&&await p.locator("#qNotes button:has-text('Color Splash')").count()===1);
 check("Le preset noir et blanc n’a pas effacé la couleur demandée (priorité utilisateur)",/only the mohawk keeps its vivid red color/.test(posC),posC);
 // ===================== D. Seuls les yeux en couleur =====================
 section("D. Portrait avec uniquement les yeux en couleur");
 await p.click("#qHair [data-field=hair] [data-value='Préserver']");await p.click("#qHair [data-field=hairColor] [data-value='Libre']");
 await p.fill("#qSubject","femme de 30 ans aux yeux verts");
 await p.click("#qSplash [data-splash-on]");await p.click("#qSplash [data-zone=eyes]");
 r=await quickGen();const posD=newest("pos"),negD=newest("neg");
 check("Méthode A — ComfyUI a reçu : seuls les yeux en couleur",/selective color/.test(posD)&&/only the eyes keep their natural color/.test(posD)&&!/only the mohawk/.test(posD),posD);
 check("Méthode A — négatif interdit le fond coloré, pas la couleur des yeux",/colored background/.test(negD)&&!/\bgreen\b/.test(negD),negD);
 // Méthode B : retouche locale avec masque
 await p.click("nav [data-page=splash]");await p.click("#sMethodB");await p.setInputFiles("#sFile",path.join(WORK,"sujet-fond-uni.png"));await p.waitForTimeout(800);
 const at=async(x,y)=>{await p.locator("#sCanvas").scrollIntoViewIfNeeded();const bx=await p.locator("#sCanvas").boundingBox();return [bx.x+x*bx.width/400,bx.y+y*bx.height/500]};
 const drag=async(x,y)=>{const [a,c]=await at(x,y);await p.mouse.move(a,c);await p.mouse.down();await p.mouse.move(a+3,c+3);await p.mouse.up();await p.waitForTimeout(150)};
 await p.click("[data-tool=wand]");await p.mouse.click(...await at(180,177));await p.waitForTimeout(300);
 await p.mouse.click(...await at(220,177));await p.waitForTimeout(300);
 const pix=async(x,y)=>p.evaluate(([x,y])=>{const c=document.getElementById("sCanvas");return [...c.getContext("2d").getImageData(x,y,1,1).data].slice(0,3)},[x,y]);
 await p.uncheck("#sShowMask");
 let eye=await pix(180,177),skin=await pix(200,300),bg=await pix(20,20);
 check("Méthode B — baguette : l’œil cliqué reste bleu",eye[2]-eye[0]>60,JSON.stringify(eye));
 check("Méthode B — le reste (peau, fond) est en noir et blanc",skin[0]===skin[1]&&skin[1]===skin[2]&&bg[0]===bg[1]&&bg[1]===bg[2],JSON.stringify([skin,bg]));
 // correction manuelle : gomme sur l'œil gauche, pinceau sur la joue
 await p.click("[data-tool=erase]");await p.evaluate(()=>document.getElementById("sBrush").value="60");await drag(180,177);
 eye=await pix(180,177);check("Correction manuelle — la gomme retire la zone du masque",eye[0]===eye[1]&&eye[1]===eye[2],JSON.stringify(eye));
 await p.click("[data-tool=brush]");await drag(200,300);
 skin=await pix(200,300);check("Correction manuelle — le pinceau ajoute une zone (joue en couleur)",skin[0]-skin[2]>40,JSON.stringify(skin));
 await p.click("#sUndo");skin=await pix(200,300);check("Annuler rétablit le masque précédent",skin[0]===skin[2],JSON.stringify(skin));
 // nouvelle couleur + intensité + saturation
 await p.selectOption(".s-zone.active select","color");await p.evaluate(()=>{const i=document.querySelector(".s-zone.active input[type=color]");i.value="#00c000";i.dispatchEvent(new Event("input",{bubbles:true}))});
 const eye2=await pix(220,177);check("Nouvelle couleur choisie appliquée à la zone (bleu → vert)",eye2[1]>eye2[0]+30&&eye2[1]>eye2[2]+30,JSON.stringify(eye2));
 await p.evaluate(()=>{const i=document.querySelector(".s-zone.active input[aria-label^='Intensité']");i.value="0";i.dispatchEvent(new Event("input",{bubbles:true}))});
 const eye3=await pix(220,177);check("Intensité 0 % : la zone repasse en noir et blanc",eye3[0]===eye3[1]&&eye3[1]===eye3[2],JSON.stringify(eye3));
 await p.evaluate(()=>{const i=document.querySelector(".s-zone.active input[aria-label^='Intensité']");i.value="100";i.dispatchEvent(new Event("input",{bubbles:true}))});
 // arrière-plan automatique
 await p.click("#sAutoBg");await p.waitForTimeout(300);const bgPct=Number((await p.textContent("#sStatus")).match(/(\d+) %/)?.[1]);
 const expected=Math.round((1-Math.PI*90*190/(400*500))*100);
 check("Détection automatique de l’arrière-plan (depuis les bords) : "+bgPct+" % (attendu ≈ "+expected+" %)",Math.abs(bgPct-expected)<=3,await p.textContent("#sStatus"));
 const g0=new Set(fs.readdirSync(GAL));await p.click("#sPng");await p.waitForTimeout(1200);await p.click("#sJpg");await p.waitForTimeout(1200);
 const exp=fs.readdirSync(GAL).filter(f=>!g0.has(f)&&/^ORIA_Export_/.test(f));const mag=f=>fs.readFileSync(path.join(GAL,f)).subarray(0,3).toString("hex");
 check("Export PNG et JPEG Color Splash enregistrés dans Mes portraits",exp.some(f=>mag(f)==="89504e")&&exp.some(f=>mag(f)==="ffd8ff"),exp.join(","));
 await p.click("#sViewOrig");const o1=await pix(200,300);check("Original intact (vue Original en couleur)",o1[0]-o1[2]>40,JSON.stringify(o1));await p.click("#sViewResult");
 // Retirer la couleur sélective pour la suite
 await toQuick();await p.click("#qSplash .toggle button:has-text('Non')");
 // ===================== E. Plein pied =====================
 section("E. Portrait en plein pied");
 await p.click("#qStyles .q-style:has-text('Beauté studio')");
 await p.fill("#qSubject","femme élégante en robe de soirée bleue, sans bijoux");await p.click("#qFrames [data-frame='Plein pied']");await p.click("#qQuality .q-q:nth-child(2)");
 r=await quickGen();const posE=newest("pos"),negE=newest("neg"),hE=await hist(r[0].promptId);
 check("ComfyUI a reçu : plein pied, corps entier et pieds visibles",/full-length portrait, entire body and both feet visible/i.test(posE),posE);
 check("Dimensions réellement appliquées au nœud latent : 720 × 1280 (9:16)",hE.prompt[2]["2"].inputs.width===720&&hE.prompt[2]["2"].inputs.height===1280,JSON.stringify(hE.prompt[2]["2"].inputs));
 check("Vêtement reformulé (« wearing a blue evening gown ») ; « sans bijoux » → négatif",/blue evening gown/.test(posE)&&/\bjewelry\b/.test(negE),posE+" || "+negE);
 // ===================== F. Génération multiple, variations de seed =====================
 section("F. Génération multiple avec variations de seed");
 await p.click("#qCount [data-count='4']");r=await quickGen();
 let seeds=[];for(const x of r)seeds.push((await hist(x.promptId)).prompt[2]["6"].inputs.seed);
 check("4 images successives reçues, 4 seeds différentes",r.length===4&&new Set(seeds).size===4,seeds.join(","));
 await p.click("#uiPro");await p.click("nav [data-page=comfy]");await p.selectOption("#generationSeed","increment");await p.fill("#seedStart","500");await p.selectOption("#generationCount","3");
 await toQuick();r=await quickGen();seeds=[];for(const x of r)seeds.push((await hist(x.promptId)).prompt[2]["6"].inputs.seed);
 check("Seeds incrémentées 500, 501, 502 (lues dans ComfyUI)",seeds.join()==="500,501,502",seeds.join());
 await p.click("#uiPro");await p.click("nav [data-page=comfy]");await p.selectOption("#generationSeed","random");await p.fill("#seedStart","");
 // ===================== G. Rapide → PRO → Rapide =====================
 section("G. Passage Rapide → PRO → Rapide sans perte");
 await toQuick();await p.click("#qRefYes");await p.setInputFiles("#photoFile",PHOTO);await p.waitForTimeout(600);
 await p.fill("#qSubject","femme de 45 ans, sourire léger");
 await p.click("#qHair [data-field=hair] [data-value='Tresses']");await p.evaluate(()=>{const i=document.querySelector('#qHair input[aria-label="Couleur personnalisée"]');i.value="#7a2fd0";i.dispatchEvent(new Event("input",{bubbles:true}))});
 await p.click("#qPose [data-field=expression] [data-value='Paisible']");await p.click("#qPose [data-field=head] [data-value='Légèrement baissée']");await p.click("#qPose [data-field=eyes] [data-value='Mi-clos']");
 await p.click("#qStyles .q-style:has-text('Heure dorée')");await p.click("#qFrames [data-frame='Portrait buste']");await p.click("#qQuality .q-q:nth-child(3)");await p.click("#qCount [data-count='3']");
 await p.click("#qSplash .toggle button:has-text('Oui')");await p.click("#qSplash [data-zone=lips]");
 await p.selectOption("#qEngine",{label:/test-negatif/}).catch(()=>{});
 const snap=()=>p.evaluate(()=>({desc:subject.value,ref:reference,photo:!!source&&!isDemo,hair:p_hair.value,hairColor:p_hairColor.value,c1:hairColor1.value,ombre:p_hairOmbre.value,expr:p_expression.value,head:p_head.value,eyes:p_eyes.value,style:promptPreset.value,light:p_light.value,frame:p_frame.value,w:genWidth.value,h:genHeight.value,count:generationCount.value,wf:oriaComfy.activeId(),splash:JSON.stringify(oriaSplash.state()),prompt:oriaPrompt.smart()}));
 const a=await snap();
 check("État rapide complet (description, photo, coiffure violette, pose, style, cadrage, 3 images, Color Splash lèvres)",a.hair==="Tresses"&&a.hairColor==="Personnalisée"&&a.c1==="#7a2fd0"&&a.expr==="Paisible"&&a.eyes==="Mi-clos"&&a.frame==="Portrait buste"&&a.count==="3"&&a.photo&&/lips/.test(a.splash),JSON.stringify(a).slice(0,400));
 await p.click("#uiPro");await p.click("nav [data-page=prompts]");const b1=await snap();
 check("Passage en PRO : strictement le même état (y compris workflow et Color Splash)",JSON.stringify(a)===JSON.stringify(b1));
 check("Mode PRO : les menus affichent la coiffure et la pose choisies en rapide",await p.evaluate(()=>p_hair.value==="Tresses"&&!document.getElementById("hairColor1Label").hidden&&p_eyes.value==="Mi-clos"));
 await p.selectOption("#p_hairOmbre","Racines foncées");await p.evaluate(()=>{p_light.value="Rembrandt";p_light.dispatchEvent(new Event("change",{bubbles:true}))});
 await p.click("nav [data-page=splash]");check("Page Color Splash : zone « Lèvres » présente",await p.locator(".s-zone:has-text('Lèvres')").count()===1);
 await toQuick();await p.waitForTimeout(200);const c1=await snap();
 check("Retour en rapide : modifications PRO conservées (dégradé, éclairage)",c1.ombre==="Racines foncées"&&c1.light==="Rembrandt"&&await p.evaluate(()=>document.querySelector('#qHair [data-mirror="hairOmbre"]').value==="Racines foncées"));
 check("Retour en rapide : rien d’autre n’a changé",JSON.stringify({...a,ombre:0,light:0,prompt:0})===JSON.stringify({...c1,ombre:0,light:0,prompt:0}));
 const before=await snap();for(let i=0;i<6;i++){await p.click(i%2?"#uiQuick":"#uiPro");await p.waitForTimeout(60)}
 check("6 changements de mode supplémentaires : état identique",JSON.stringify(before)===JSON.stringify(await snap()));
 await p.reload();await p.waitForTimeout(1500);const d1=await snap();
 check("Photo de référence : jamais stockée dans le navigateur (à rechoisir après redémarrage, par confidentialité)",d1.photo===false);
 check("Après rechargement : coiffure, couleurs, pose, cadrage, nombre, workflow et Color Splash conservés",["hair","hairColor","c1","ombre","expr","head","eyes","style","light","frame","count","wf","splash","desc"].every(k=>d1[k]===before[k]),JSON.stringify(Object.fromEntries(Object.keys(before).filter(k=>d1[k]!==before[k]).map(k=>[k,[before[k],d1[k]]]))));
 // nettoyage pour la suite
 await toQuick();await p.click("#qSplash .toggle button:has-text('Non')");await p.click("#qHair [data-field=hair] [data-value='Préserver']");await p.click("#qHair [data-field=hairColor] [data-value='Libre']");
 // ===================== H/I. Restauration et identité (workflow avec photo) =====================
 section("H. Restauration d’une ancienne photographie · I. Identité avec un workflow compatible");
 await addWf("test-photo-identite-sans-modele.json");
 await p.click("nav [data-page=prompts]");await p.selectOption("#promptModel","Qwen Image Edit");await toQuick();await p.click("#qCount [data-count='1']");await p.click("#qRefYes");
 await p.setInputFiles("#photoFile",PHOTO);await p.waitForTimeout(500);r=await quickGen();check("Workflow avec photo : entrée image choisie automatiquement",await p.evaluate(()=>imageNode.value==="2|image"));const posI=newest("idpos"),hI=await hist(r[0].promptId);
 check("Identité — ComfyUI a reçu une consigne Qwen qui préserve l’identité en premier",/^Use the reference photo: keep exactly the same person, identical face/.test(posI)&&/Do not change the person's identity or facial features\./.test(posI),posI);
 const up=hI.prompt[2]["2"].inputs.image;check("Identité — la photo de référence est réellement envoyée ("+up+")",/^oria_reference_\d+\.png$/.test(up));
 const outImg=hI.outputs["4"].images[0];const recv=path.join(process.env.COMFY_OUT,outImg.subfolder,outImg.filename);
 const dims=execSync(`python3 -c "from PIL import Image;import sys;a=Image.open(sys.argv[1]);b=Image.open(sys.argv[2]);print(a.size,b.size)" "${recv}" "${PHOTO}"`).toString().trim();
 check("Identité — l’image reçue par ComfyUI a la taille de la photo d’origine (aucune déformation à l’envoi) "+dims,/\((\d+), (\d+)\) \(\1, \2\)/.test(dims),dims);
 skipped("Identité — ressemblance du visage après génération IA","nécessite un vrai modèle (Qwen Image Edit) : à vérifier sur l’ASUS");
 // Restauration
 await p.click("nav [data-page=restore]");await p.setInputFiles("#rFile",path.join(WORK,"photo-ancienne.jpg"));await p.waitForTimeout(800);
 await p.click("[data-rpreset=old]");await p.click("#rApply");await p.waitForFunction(()=>/Retouche locale appliquée/.test(rStatus.textContent),null,{timeout:60000});
 check("Restauration locale (rayures, bruit, lumière, teint, netteté) : version ajoutée, original conservé",await p.evaluate(()=>[...document.querySelectorAll("#rVersions button")].map(b=>b.textContent).join("|"))==="Original|Retouche locale");
 await p.selectOption("#rWorkflow",{label:"test-photo-identite-sans-modele"});await p.check("#rg_color");
 await p.click("#rGenerate");await p.waitForFunction(()=>[...document.querySelectorAll("#rVersions button")].some(b=>/IA 1/.test(b.textContent)),null,{timeout:60000});
 const posH=newest("idpos");check("Restauration générative — ComfyUI a reçu identité + colorisation",/Preserve the person's identity exactly/.test(posH)&&/Colorize/.test(posH),posH);
 // ===================== J. Prompt libre du mode PRO intact =====================
 section("J. Prompt libre PRO jamais modifié automatiquement");
 await addWf("test-negatif-sans-modele.json");await p.click("nav [data-page=prompts]");await p.selectOption("#promptModel","Flux / Krea");
 await toQuick();await p.click("#qRefNo");await p.click("#uiPro");await p.click("nav [data-page=prompts]");await p.click("#modeFree");await p.fill("#promptOut","MON TEXTE LIBRE : crête rouge, noir et blanc");await p.dispatchEvent("#promptOut","input");
 await toQuick();r=await quickGen();const posJ=newest("pos");
 check("Le mode Rapide envoie le prompt intelligent (pas le texte libre)",posJ!=="MON TEXTE LIBRE : crête rouge, noir et blanc"&&/^Original photorealistic portrait photograph/.test(posJ),posJ);
 await p.click("#uiPro");await p.click("nav [data-page=prompts]");
 check("Le texte libre PRO est resté exactement tel quel",await p.inputValue("#promptOut")==="MON TEXTE LIBRE : crête rouge, noir et blanc"&&await p.evaluate(()=>promptMode)==="free");
 await p.click("nav [data-page=comfy]");const nj=await p.evaluate(()=>oriaComfy.results().length);await p.click("#generateComfy");await p.waitForFunction(n=>oriaComfy.results().length>n&&!oriaComfy.busy(),nj,{timeout:60000});
 check("Depuis le mode PRO (libre), ComfyUI reçoit le texte exact, sans traduction ni ajout",newest("pos")==="MON TEXTE LIBRE : crête rouge, noir et blanc");
 await p.click("nav [data-page=prompts]");await p.click("#modeSmart");
 // ===================== K. Niveau Intelligent (Ollama) =====================
 section("K. Niveau Intelligent : Ollama + Qwen3");
 if(process.env.OLLAMA==="1"){
  await p.fill("#subject","jeune homme avec une crête courte rouge, photo noir et blanc");await p.dispatchEvent("#subject","input");
  await p.click("#levelOllama");await p.waitForFunction(()=>/Modèle local/.test(rewriteStatus.textContent),null,{timeout:20000});
  const model=await p.inputValue("#ollamaModel");check("Ollama détecté, modèle Qwen3 choisi automatiquement ("+model+")",/qwen3/i.test(model));
  await p.click("nav [data-page=comfy]");const nk=await p.evaluate(()=>oriaComfy.results().length);await p.click("#generateComfy");await p.waitForFunction(n=>oriaComfy.results().length>n&&!oriaComfy.busy(),nk,{timeout:240000});
  const posK=newest("pos"),rw=await p.evaluate(()=>JSON.parse(localStorage.getItem("oria.rewrite21")||"null"));
  check("ComfyUI a reçu le prompt reformulé par Qwen3 (et non celui des règles)",rw&&posK===rw.text&&!/^Original photorealistic portrait photograph\. A young man/.test(posK),posK);
  check("Reformulation : crête, rouge et couleur sélective toujours présents (contrôle automatique)",/mohawk/i.test(posK)&&/red/i.test(posK)&&/selective colou?r/i.test(posK),posK);
  const ps=await (await fetch("http://127.0.0.1:11434/api/ps")).json();check("Mémoire du modèle de langage libérée avant/après génération (aucun modèle chargé)",Array.isArray(ps.models)&&ps.models.length===0,JSON.stringify(ps));
  await p.click("nav [data-page=prompts]");await p.click("#levelRules");
 }else skipped("Niveau Intelligent (Ollama)","Ollama non lancé pour cet essai");
 check("Aucune erreur JavaScript pendant tous les essais",!errs.length,errs.join(" | "));
 await b.close();
 const sum=pass+" réussis / "+(pass+fail)+(fail?" — "+fail+" échec(s)":"")+(skip?" · "+skip+" non testé(s) (expliqué)":"");
 console.log("\n"+sum);fs.writeFileSync(path.join(WORK,"resultats-e2e-21.txt"),lines.join("\n")+"\n\n"+sum+"\n");process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
