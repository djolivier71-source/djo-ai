"use strict";
// Essais de bout en bout ORIA Portrait Studio 2.0 : navigateur réel (Chromium) + pont ORIA + VRAI ComfyUI.
// Les workflows de test n'utilisent aucun modèle d'IA (nœuds d'image de base) : ils vérifient la chaîne complète
// (prompt, dimensions, seeds, série, arrêt, photo de référence, résultats), pas la qualité d'un modèle.
// Usage : ORIA_URL=http://127.0.0.1:8765 COMFY_OUT=<ComfyUI/output> ORIA_GALLERY=<dossier galerie> node tests/test_v2_e2e.js <dossier de travail>
const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),{execSync}=require("child_process");
const URL0=process.env.ORIA_URL||"http://127.0.0.1:8765/",OUT=process.env.COMFY_OUT,GAL=process.env.ORIA_GALLERY,WORK=process.argv[2]||".";
const WF=path.join(__dirname,"workflows");let pass=0,fail=0;const lines=[];
function check(name,ok,detail=""){ok?pass++:fail++;const l=(ok?"PASS ":"FAIL ")+name+(detail&&!ok?" — "+detail:"");lines.push(l);console.log(l)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function comfyHistory(id){return (await (await fetch("http://127.0.0.1:8188/history/"+id)).json())[id]}
(async()=>{
 const b=await chromium.launch();
 // ---------- A. Préservation des données 1.9 (migration non destructive) ----------
 {
  const ctx=await b.newContext({viewport:{width:1440,height:950}}),p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));
  await p.goto(URL0+"#studio");
  const custom={"9":{"class_type":"CLIPTextEncode","inputs":{"text":"x","clip":["1",0]}},"1":{"class_type":"CheckpointLoaderSimple","inputs":{"ckpt_name":"monModele.safetensors"}}};
  const seed={"oria.favorites":JSON.stringify(["p9-1","p33-4"]),"oria.poseFavorites19":JSON.stringify([{id:"p1",name:"Ma pose fenêtre",draft:{fields:{eyes:"Fermés"},subject:"homme brun",size:[832,1040]}}]),"oria.workflowLibrary":JSON.stringify([{id:"w-abc123",name:"Mon workflow FLUX",workflow:custom,nodes:{positive:"9|text"}}]),
   "oria.guideDraft19":JSON.stringify({fields:{eyes:"Ouverts",frame:"Portrait buste",ratio:"4:5"},model:"FLUX",preset:"p9-1",subject:"homme brun, barbe courte",extra:"",reference:false,quality:"1",alignment:"1",size:[1024,1280],customSize:true}),
   "oria.promptMode":JSON.stringify("guided"),"oria.freePrompt":JSON.stringify("mon texte libre exact"),"oria.comfyUrl":JSON.stringify("http://127.0.0.1:8188"),"oria.galleryAutosave":JSON.stringify(true),"oria.proThemeV11":JSON.stringify("dark"),"oria.lastPreset":JSON.stringify("p9-1"),"oria.activeWorkflowId":JSON.stringify("krea2")};
  await p.evaluate(s=>{localStorage.clear();for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seed);
  await p.reload();await p.waitForTimeout(1200);
  const st=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
  const kept=Object.keys(seed).filter(k=>k!=="oria.promptMode"&&k!=="oria.guideDraft19").every(k=>st[k]===seed[k]);
  check("Données 1.9 conservées à l’identique (favoris, compositions, workflows, texte libre, réglages)",kept);
  const bk=JSON.parse(st["oria.backupV19"]||"{}");check("Copie automatique de l’état 1.9 avant toute écriture",bk.from==="1.9"&&Object.keys(seed).every(k=>bk.keys?.[k]===seed[k]));
  check("Brouillon 1.9 relu : description et dimensions personnalisées",await p.evaluate(()=>document.getElementById("subject").value==="homme brun, barbe courte"&&document.getElementById("genWidth").value==="1024"&&document.getElementById("genHeight").value==="1280"&&document.getElementById("p_frame").value==="Portrait buste"));
  check("Prompt intelligent sélectionné par défaut après migration",await p.evaluate(()=>document.getElementById("modeSmart").classList.contains("selected")));
  await p.click("#uiPro");await p.click("nav [data-page=prompts]");await p.click("#modeFree");
  check("Le texte libre 1.9 est retrouvé intact",await p.inputValue("#promptOut")==="mon texte libre exact");
  await p.click("nav [data-page=comfy]");check("Workflow personnalisé 1.9 toujours dans la liste",await p.evaluate(()=>[...document.querySelectorAll("#workflowPicker option")].some(o=>o.textContent==="Mon workflow FLUX")));
  await p.click("nav [data-page=prompts]");check("Composition enregistrée 1.9 disponible",await p.evaluate(()=>[...document.querySelectorAll("#poseFavorites option")].some(o=>o.textContent==="Ma pose fenêtre")));
  await p.click("nav [data-page=presets]");await p.click("#catalogueCategories button:has-text('Favoris')");check("Favoris 1.9 affichés",await p.locator("#catalogue .preset-card").count()===2);
  check("Aucune erreur JavaScript (profil migré)",!errs.length,errs.join(" | "));
  await ctx.close();
 }
 // ---------- B. Profil neuf : modes, synchronisation, prompts, dimensions ----------
 const ctx=await b.newContext({viewport:{width:1440,height:950},acceptDownloads:true}),p=await ctx.newPage();const errs=[];p.on("pageerror",e=>errs.push(e.message));p.on("dialog",d=>d.accept());
 await p.goto(URL0);await p.evaluate(()=>localStorage.clear());await p.goto(URL0);await p.waitForTimeout(1200);
 check("Mode rapide actif par défaut, page Créer affichée",await p.evaluate(()=>document.body.classList.contains("ui-quick")&&document.getElementById("rapide").classList.contains("active")&&document.getElementById("uiQuick").getAttribute("aria-pressed")==="true"));
 check("Sélecteur ⚡ MODE RAPIDE | 🎛 MODE PRO visible",await p.isVisible("#uiQuick")&&await p.isVisible("#uiPro")&&(await p.textContent("#uiQuick")).includes("MODE RAPIDE")&&(await p.textContent("#uiPro")).includes("MODE PRO"));
 const pv=async()=>p.evaluate(()=>({subject:subject.value,eyes:p_eyes.value,frame:p_frame.value,ratio:p_ratio.value,w:genWidth.value,h:genHeight.value,q:sizeQuality.value,count:generationCount.value,prompt:activePrompt("en"),ref:reference,src:!!source&&!isDemo,expr:p_expression.value,preset:promptPreset.value}));
 // Photo de référence en mode rapide
 await p.click("#qRefYes");await p.setInputFiles("#photoFile",path.join(__dirname,"../../tests/fixtures/portrait-test.jpg"));await p.waitForTimeout(600);
 await p.fill("#qSubject","femme de 40 ans, cheveux bruns, yeux fermés, sans lunettes");
 await p.click("#qFrames [data-frame='Plein pied']");await p.click("#qPose [data-field=eyes] [data-value='Ouverts']");
 await p.click("#qStyles .q-style:nth-child(5)");await p.click("#qQuality .q-q:nth-child(3)");await p.click("#qCount [data-count='8']");
 let a=await pv();
 check("Rapide → état partagé : description, cadrage, format, qualité, nombre, photo",a.subject.startsWith("femme de 40 ans")&&a.frame==="Plein pied"&&a.ratio==="9:16"&&a.q==="2"&&a.w==="864"&&a.h==="1536"&&a.count==="8"&&a.ref===true&&a.src,JSON.stringify(a));
 await p.click("#uiPro");await p.waitForTimeout(200);let b2=await pv();
 check("Passage en mode PRO sans aucune réinitialisation (prompt, dimensions, photo, réglages)",JSON.stringify(a)===JSON.stringify(b2),JSON.stringify(b2));
 await p.click("nav [data-page=prompts]");
 check("Mode PRO : les menus montrent les choix faits en mode rapide",await p.evaluate(()=>p_frame.value==="Plein pied"&&p_eyes.value==="Ouverts"&&subject.value.startsWith("femme")));
 await p.selectOption("#p_expression","Sérieuse");await p.fill("#genWidth","900");await p.dispatchEvent("#genWidth","input");
 await p.click("#uiQuick");await p.waitForTimeout(200);
 check("PRO → Rapide : expression et dimensions personnalisées reflétées",await p.evaluate(()=>document.querySelector("#qPose [data-field=expression] .selected")?.dataset.value==="Sérieuse"&&/900 × 1536/.test(document.getElementById("qQuality").textContent)));
 const before=await pv();for(let i=0;i<4;i++){await p.click(i%2?"#uiQuick":"#uiPro");await p.waitForTimeout(80)}
 check("4 changements de mode : état strictement identique",JSON.stringify(before)===JSON.stringify(await pv()));
 // Prompt intelligent : priorité à la description, contradictions résolues
 const sp=await p.evaluate(()=>({en:activePrompt("en"),neg:activeNegative("en"),notes:document.getElementById("qNotes").textContent}));
 check("Intelligent : « yeux fermés » de la description l’emporte sur le menu « Ouverts »",sp.en.includes("both eyes completely closed")&&!sp.en.includes("both eyes naturally open"),sp.en);
 check("Intelligent : aucun regard caméra quand les yeux sont fermés",!/looking directly into the camera|eye contact/.test(sp.en));
 check("Intelligent : traduction par dictionnaire (40-year-old woman, brown hair) annoncée comme partielle",sp.en.includes("40-year-old woman")&&sp.en.includes("brown hair")&&/dictionnaire local/.test(sp.notes),sp.en);
 check("Intelligent : exclusion « sans lunettes » → négatif « glasses » ; paupières fermées en négatif « open eyes »",sp.neg.includes("glasses")&&sp.neg.includes("open eyes"));
 check("Intelligent : la contradiction est expliquée à l’utilisateur",/le menu « État des yeux : Ouverts » est ignoré/.test(sp.notes));
 await p.click("#uiPro");await p.click("nav [data-page=prompts]");await p.click("#modeGuided");
 const gp=await p.evaluate(()=>activePrompt("en"));check("Guidé : composé à partir des menus, description transmise telle quelle",gp.includes("both eyes naturally open")&&gp.includes("femme de 40 ans"),gp);
 await p.click("#modeSmart");const smartText=await p.inputValue("#promptOut");await p.click("#editSmart");
 check("« Modifier avant génération » : le texte exact passe en prompt libre, modifiable",await p.evaluate(()=>promptMode)==="free"&&await p.inputValue("#promptOut")===smartText&&!(await p.getAttribute("#promptOut","readonly")!==null));
 await p.click("#modeSmart");await p.selectOption("#promptModel","SDXL / RealVisXL");
 check("Optimisation SDXL : mots-clés séparés par des virgules + conseil affiché",(await p.inputValue("#promptOut")).split(",").length>10&&/SDXL \/ RealVisXL : mots-clés/.test(await p.textContent("#smartNotes")));
 await p.selectOption("#promptModel","Krea2 Turbo");
 check("Prompt exact transmis affiché",(await p.textContent("#exactPrompt"))===await p.evaluate(()=>activePrompt("en")));
 // Dimensions
 const ratios=await p.evaluate(()=>[...p_ratio.options].map(o=>o.value));check("Formats 1:1, 4:5, 3:4, 2:3, 3:2, 4:3, 16:9, 9:16 disponibles",["1:1","4:5","3:4","2:3","3:2","4:3","16:9","9:16"].every(r=>ratios.includes(r)),ratios.join(","));
 const sizes=await p.evaluate(()=>Object.values(ORIA_SIZE_PRESETS).flat().map(x=>x.join("x")));check("Résolutions 832×1040, 1024×1280, 768×1152, 1024×1536 proposées",["832x1040","1024x1280","768x1152","1024x1536"].every(s=>sizes.includes(s)));
 const frames={"Très gros plan":"1:1","Moitié du visage":"2:3","Gros plan visage":"4:5","Tête et épaules":"4:5","Portrait buste":"4:5","Plan taille":"3:4","Plan américain":"2:3","Plein pied":"9:16","Plan large":"16:9","Cinéma":"21:9"};let fok=true,fd="";
 await p.selectOption("#sizeQuality","1");for(const [f,r] of Object.entries(frames)){await p.click(`#frameChoices [data-frame='${f}']`);const g=await p.evaluate(()=>[p_ratio.value,+genWidth.value,+genHeight.value]);const exp=ORIA_PRESETS_EXPECT(r);if(g[0]!==r||g[1]!==exp[0]||g[2]!==exp[1]){fok=false;fd+=f+"→"+g.join("/")+" "}}
 check("10 pictogrammes de cadrage → format et dimensions adaptés automatiquement",fok,fd);
 await p.selectOption("#p_ratio","2:3");await p.click("#sizePresets button:has-text('768 × 1152')");check("Pastille 768 × 1152 appliquée",await p.evaluate(()=>genWidth.value==="768"&&genHeight.value==="1152"));
 await p.click("#frameChoices [data-frame='Portrait buste']");
 // ---------- C. Vrai ComfyUI ----------
 await p.click("nav [data-page=comfy]");
 const addWf=async f=>{await p.setInputFiles("#workflowFile",path.join(WF,f));await p.waitForTimeout(400)};
 // Vérification réelle avant envoi : Krea2 intégré, modèles absents sur cette machine de test
 await p.selectOption("#workflowPicker","krea2");await p.evaluate(()=>{document.querySelector('[data-ref="no"]').click()});
 const subBefore=fs.readdirSync(path.join(OUT,"oria_test")).length;
 await p.click("#generateComfy");await p.waitForTimeout(2500);
 check("Vérification réelle /object_info : envoi bloqué si les fichiers du modèle manquent (Krea2 ici)",/Workflow incomplet.*krea2_turbo_int8_convrot/.test(await p.textContent("#comfyStatus")),await p.textContent("#comfyStatus"));
 await addWf("test-texte-sans-modele.json");
 check("Nœud positif détecté automatiquement",await p.inputValue("#positiveNode")==="1|text");
 check("Nœud latent unique → dimensions appliquées automatiquement",await p.evaluate(()=>applyGenSize.checked&&sizeNode.value==="2"));
 await p.selectOption("#generationCount","3");await p.selectOption("#generationSeed","random");await p.fill("#seedStart","");
 await p.click("#generateComfy");await p.waitForFunction(()=>!document.getElementById("generateComfy").disabled&&/Série terminée|arrêtée/.test(comfyStatus.textContent),null,{timeout:90000});
 let res=await p.evaluate(()=>oriaComfy.results().map(r=>({seed:r.seed,id:r.promptId})));
 check("Série de 3 générations successives : 3 images reçues",res.length===3,JSON.stringify(res));
 check("Seeds aléatoires toutes différentes",new Set(res.map(r=>r.seed)).size===3);
 const h1=await comfyHistory(res[0].id);const [w0,h0]=await p.evaluate(()=>[+genWidth.value,+genHeight.value]);
 check("Dimensions réellement transmises au nœud latent ("+w0+" × "+h0+")",h1.prompt[2]["2"].inputs.width===w0&&h1.prompt[2]["2"].inputs.height===h0);
 const txt=fs.readdirSync(path.join(OUT,"oria_test")).filter(f=>/^prompt_\d+\.txt$/.test(f)).sort().pop();const sent=fs.readFileSync(path.join(OUT,"oria_test",txt),"utf8");
 check("Le prompt reçu par ComfyUI est exactement le prompt affiché",sent===await p.evaluate(()=>activePrompt("en")));
 check("Progression affichée 3/3",/3\/3/.test(await p.textContent("#seriesProgressText"))&&await p.evaluate(()=>seriesProgress.value===3&&seriesProgress.max===3));
 check("Résultats affichés aussi en mode rapide",await p.evaluate(()=>document.querySelectorAll("#qResults .q-thumb").length)===3);
 // Seeds incrémentées depuis 100, puis identiques
 await p.selectOption("#generationSeed","increment");await p.fill("#seedStart","100");await p.click("#generateComfy");await p.waitForFunction(()=>!generateComfy.disabled&&/terminée/.test(comfyStatus.textContent),null,{timeout:90000});
 res=await p.evaluate(()=>oriaComfy.results().slice(-3).map(r=>r.promptId));let seeds=[];for(const id of res)seeds.push((await comfyHistory(id)).prompt[2]["6"].inputs.seed);
 check("Seeds incrémentées 100, 101, 102 (lues dans l’historique ComfyUI)",seeds.join()==="100,101,102",seeds.join());
 await p.selectOption("#generationSeed","fixed");await p.fill("#seedStart","555");await p.selectOption("#generationCount","2");await p.click("#generateComfy");await p.waitForFunction(()=>!generateComfy.disabled&&/terminée/.test(comfyStatus.textContent),null,{timeout:90000});
 res=await p.evaluate(()=>oriaComfy.results().slice(-2).map(r=>r.promptId));seeds=[];for(const id of res)seeds.push((await comfyHistory(id)).prompt[2]["6"].inputs.seed);
 check("Seed fixe 555 sur toute la série",seeds.join()==="555,555",seeds.join());
 // Prompt libre transmis exactement
 await p.click("nav [data-page=prompts]");await p.click("#modeFree");await p.fill("#promptOut","  Texte LIBRE exact : é à ç « » 100 %  ");await p.dispatchEvent("#promptOut","input");
 await p.click("nav [data-page=comfy]");await p.selectOption("#generationCount","1");await p.fill("#seedStart","");await p.selectOption("#generationSeed","random");await p.click("#generateComfy");await p.waitForFunction(()=>!generateComfy.disabled&&/terminée/.test(comfyStatus.textContent),null,{timeout:60000});
 const t2=fs.readdirSync(path.join(OUT,"oria_test")).filter(f=>/^prompt_\d+\.txt$/.test(f)).sort().pop();
 check("Prompt libre : transmis tel quel (seuls les espaces de début et fin sont retirés, comme en 1.9)",fs.readFileSync(path.join(OUT,"oria_test",t2),"utf8")==="Texte LIBRE exact : é à ç « » 100 %");
 await p.click("nav [data-page=prompts]");await p.click("#modeSmart");await p.click("nav [data-page=comfy]");
 // Arrêt après l'image en cours (workflow lent, CPU)
 await addWf("test-lent-sans-modele.json");const nBefore=await p.evaluate(()=>oriaComfy.results().length);
 await p.selectOption("#generationCount","4");await p.click("#generateComfy");await p.waitForFunction(n=>oriaComfy.results().length>n,nBefore,{timeout:60000});await p.click("#stopPolling");
 await p.waitForFunction(()=>!generateComfy.disabled,null,{timeout:60000});const nAfter=await p.evaluate(()=>oriaComfy.results().length)-nBefore;
 check("« Arrêter après l’image en cours » : série stoppée, images déjà générées conservées",nAfter>=1&&nAfter<4&&/Série arrêtée/.test(await p.textContent("#comfyStatus")),"images "+nAfter+" · "+await p.textContent("#comfyStatus"));
 // Arrêt immédiat : interruption réelle dans ComfyUI
 await p.selectOption("#generationCount","3");const n2=await p.evaluate(()=>oriaComfy.results().length);await p.click("#generateComfy");await p.waitForFunction(()=>/calcul en cours/.test(comfyStatus.textContent),null,{timeout:30000});await sleep(1200);
 const runningId=await p.evaluate(()=>{const m=comfyLog.textContent.match(/Prompt ([a-f0-9-]+)/g);return m[m.length-1].split(" ")[1]});
 await p.click("#stopNow");await p.waitForFunction(()=>!generateComfy.disabled,null,{timeout:30000});
 let hi;for(let i=0;i<15&&!hi;i++){await sleep(1000);hi=await comfyHistory(runningId)}
 check("« Arrêter maintenant » : génération interrompue dans ComfyUI, rien de nouveau envoyé",(hi?.status?.status_str==="error"&&JSON.stringify(hi.status.messages).includes("execution_interrupted"))&&await p.evaluate(n=>oriaComfy.results().length===n,n2),JSON.stringify(hi?.status||{}).slice(0,300));
 // Téléchargement groupé
 const total=await p.evaluate(()=>oriaComfy.results().length);const [dl]=await Promise.all([p.waitForEvent("download"),p.click("#zipResults")]);const zp=path.join(WORK,"serie.zip");await dl.saveAs(zp);
 const zinfo=execSync(`python3 -c "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(len(z.namelist()),z.testzip())" "${zp}"`).toString().trim();
 check("Téléchargement groupé : un ZIP valide avec toutes les créations ("+total+")",zinfo===total+" None",zinfo);
 const galFiles=fs.readdirSync(GAL).filter(f=>/^ORIA_Generation_/.test(f));check("Chaque image enregistrée dans Mes portraits",galFiles.length===total,galFiles.length+" / "+total);
 // Vérification des modèles
 await p.click("#checkModels");await p.waitForFunction(()=>/types de nœuds lus/.test(modelReport.textContent),null,{timeout:60000});
 const rep=await p.textContent("#modelReport");check("Vérification des modèles : familles listées, RealVisXL détecté (fichier test), Krea2 absent",/✓ RealVisXL/.test(rep)&&/✗ Krea2 Turbo/.test(rep)&&/SUPIR/.test(rep),rep.slice(0,300));
 // Génération depuis le mode rapide, avec photo de référence
 await addWf("test-photo-sans-modele.json");await p.click("#uiQuick");await p.waitForTimeout(200);await p.click("#qRefYes");await p.click("#qCount [data-count='2']");
 const q0=await p.evaluate(()=>oriaComfy.results().length);await p.click("#qGenerate");await p.waitForFunction(n=>oriaComfy.results().length>=n+2&&!oriaComfy.busy(),q0,{timeout:60000});
 check("Mode rapide : bouton unique, 2 portraits avec la photo de référence",await p.evaluate(n=>oriaComfy.results().length-n,q0)===2&&await p.evaluate(()=>imageNode.value==="2|image"));
 const up=(await comfyHistory(await p.evaluate(()=>oriaComfy.results().at(-1).promptId))).prompt[2]["2"].inputs.image;check("Photo de référence réellement envoyée à ComfyUI ("+up+")",/^oria_reference_\d+\.png$/.test(up));
 // ---------- D. Restauration ----------
 await p.click("nav [data-page=restore]");await p.setInputFiles("#rFile",path.join(WORK,"photo-ancienne.jpg"));await p.waitForTimeout(800);
 const canvasHash=()=>p.evaluate(()=>{const c=document.getElementById("rCanvas"),d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<d.length;i+=7)h=(h*31+d[i])>>>0;return c.width+"x"+c.height+":"+h});
 const origHash=await canvasHash();
 await p.click("[data-rpreset=old]");
 await p.click("#rApply");await p.waitForFunction(()=>/Retouche locale appliquée/.test(rStatus.textContent),null,{timeout:60000});
 check("Retouche locale (rayures, bruit, lumière, teint, netteté) appliquée, version ajoutée",await p.evaluate(()=>[...document.querySelectorAll("#rVersions button")].map(b=>b.textContent).join("|"))==="Original|Retouche locale");
 const px=await p.evaluate(()=>{const c=document.getElementById("rCanvas");return c.width>10&&c.height>10});check("Comparateur avant/après affiché",px);
 await p.selectOption("#rWorkflow",{label:"test-photo-sans-modele"});await p.check("#rg_color");
 const rp=await p.textContent("#rPrompt");check("Prompt de restauration : identité prioritaire + colorisation",/Preserve the person's identity exactly/.test(rp)&&/Colorize/.test(rp));
 await p.click("#rGenerate");await p.waitForFunction(()=>[...document.querySelectorAll("#rVersions button")].some(b=>/IA 1/.test(b.textContent)),null,{timeout:60000});
 check("Traitement génératif ComfyUI : version « IA 1 » ajoutée, original toujours présent",await p.evaluate(()=>[...document.querySelectorAll("#rVersions button")].map(b=>b.textContent).join("|"))==="Original|Retouche locale|IA 1 (générative)");
 await p.click("#rVersions button:has-text('Original')");check("Photo originale strictement inchangée après les traitements",await canvasHash()===origHash);
 const gal0=fs.readdirSync(GAL).length;await p.click("#rVersions button:has-text('Retouche locale')");await p.click("#rPng");await p.waitForTimeout(1200);await p.click("#rJpg");await p.waitForTimeout(1200);
 const newFiles=fs.readdirSync(GAL).filter(f=>/^ORIA_(Export|Ajout)_/.test(f));const mag=f=>fs.readFileSync(path.join(GAL,f)).subarray(0,4).toString("hex");
 check("Exports PNG et JPEG enregistrés + original copié une seule fois",newFiles.filter(f=>f.startsWith("ORIA_Ajout_")).length===1&&newFiles.filter(f=>f.startsWith("ORIA_Export_")&&mag(f)==="89504e47").length===1&&newFiles.filter(f=>f.startsWith("ORIA_Export_")&&mag(f).startsWith("ffd8ff")).length===1,newFiles.join(","));
 // ---------- E. Persistance après rechargement ----------
 await p.click("#uiPro");await p.reload();await p.waitForTimeout(1200);
 check("Après rechargement : mode PRO, description, cadrage et dimensions conservés",await p.evaluate(()=>document.body.classList.contains("ui-pro")&&subject.value.startsWith("femme de 40 ans")&&p_frame.value==="Portrait buste"));
 check("Aucune erreur JavaScript pendant tous les essais",!errs.length,errs.join(" | "));
 await b.close();
 console.log("\n"+pass+" réussis / "+(pass+fail)+(fail?" — "+fail+" échec(s)":""));fs.writeFileSync(path.join(WORK,"resultats-e2e.txt"),lines.join("\n")+"\n\n"+pass+"/"+(pass+fail)+"\n");process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
function ORIA_PRESETS_EXPECT(r){return {"1:1":[1024,1024],"2:3":[832,1248],"4:5":[832,1040],"3:4":[768,1024],"9:16":[720,1280],"16:9":[1280,720],"21:9":[1344,576]}[r]}
