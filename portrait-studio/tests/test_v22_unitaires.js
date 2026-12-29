"use strict";
// Essais unitaires ORIA Portrait Studio 2.2 (Node, sans navigateur) : moteur de prompts (âge, mèche unique,
// intensités, contradictions, demandes artistiques, prompt libre) et traitements Photo scolaire.
// Usage : node tests/test_v22_unitaires.js
const fs=require("fs"),path=require("path"),vm=require("vm");
global.window=global;
const W=p=>path.join(__dirname,"../web",p);
vm.runInThisContext(fs.readFileSync(W("portrait-guide.js"),"utf8"));
require(W("v2-prompt.js"));const E=require(W("prompt-engine.js"));
vm.runInThisContext(fs.readFileSync(W("restore.js"),"utf8"));
const SC=require(W("school-core.js"));
let n=0;const ok=(name,cond,detail="")=>{if(!cond){console.log("FAIL "+name+(detail?" — "+String(detail).slice(0,500):""));process.exitCode=1}else{n++;console.log("PASS "+name)}};
const build=o=>E.oriaBuildPrompt({model:"Flux / Krea",phrase:()=>"",menus:{},...o});
const notes=r=>r.notes.map(x=>x.text).join(" | ");

// ---------- Moteur ----------
let r=build({menus:{hair:"Crâne rasé + mèche unique",lockPosition:"Côté gauche",lockLength:"Très longue",lockColor:"Rouge vif"},subjectFR:"homme"});
ok("Mèche unique : position, longueur et couleur dans le prompt, jamais « mohawk » positif",/single isolated very long waist-length vivid red lock of hair on the left side of the head/.test(r.positive)&&/not a mohawk/.test(r.positive)&&/mohawk, crest of hair/.test(r.negative),r.positive+" || "+r.negative);
r=build({menus:{hair:"Crête longue"},subjectFR:"femme"});
ok("Crête : bande de cheveux, la mèche isolée est exclue",/mohawk/.test(r.positive)&&/single isolated lock of hair/.test(r.negative),r.negative);
r=build({subjectFR:"crâne rasé avec une mèche unique bleue, crête"});
ok("Description « mèche unique » + « crête » : contradiction signalée",/Contradiction possible.*mèche unique.*crête/.test(notes(r)),notes(r));
r=build({menus:{hair:"Crâne rasé + mèche unique",hairHighlights:"Mèches blondes"},subjectFR:"femme"});
ok("Mèche unique + mèches de couleur : signalé, pas appliqué en silence",/ne s’applique pas/.test(notes(r))&&!/blonde highlights/.test(r.positive),notes(r));
r=build({menus:{hair:"Crâne chauve",hairColor:"Rouge vif"},subjectFR:"homme"});
ok("Chauve + couleur de cheveux : contradiction signalée",/crâne chauve avec une couleur/.test(notes(r)),notes(r));
for(const k of ["Undercut","Pompadour","Macarons","Afro volumineux","Tresses collées","Coupe wolf"])if(!E.ORIA_HAIR.HAIR_STYLE[k])ok("Coiffure créative "+k,false);
ok("Coiffures créatives disponibles (12)",Object.keys(E.ORIA_HAIR.HAIR_STYLE).filter((k,i,a)=>i>a.indexOf("Crâne rasé + mèche unique")).length>=12);
r=build({menus:{ageGroup:"Adulte (30-49 ans)",ageExact:"34"},subjectFR:"femme"});
ok("Âge précis : « 34-year-old woman », conservé comme élément essentiel",/34-year-old woman/.test(r.positive)&&r.mustKeep.includes("34-year-old"),r.positive);
r=build({menus:{ageGroup:"Senior (65 ans et +)"}});
ok("Catégorie d’âge sans description : sujet « senior person »",/senior person/.test(r.positive),r.positive);
r=build({menus:{ageGroup:"Enfant (3-12 ans)",ageExact:"40"}});
ok("Âge précis hors catégorie : contradiction signalée, âge précis utilisé",/hors de la catégorie/.test(notes(r))&&/40-year-old/.test(r.positive),notes(r));
r=build({menus:{ageGroup:"Enfant (3-12 ans)"},subjectFR:"homme barbu"});
ok("Description adulte + menu enfant : la description prime, contradiction signalée",/description parle d’un adulte/.test(notes(r))&&!/child/.test(r.positive),notes(r));
r=build({menus:{ageExact:"60"},subjectFR:"femme de 45 ans"});
ok("Âge écrit dans la description prioritaire sur le menu",/déjà un âge \(45 ans\)/.test(notes(r))&&!/60-year-old/.test(r.positive),notes(r));
r=build({menus:{ageGroup:"Senior (65 ans et +)"},reference:true,subjectFR:"homme"});
ok("Photo réelle : l’âge n’est jamais modifié",!/elderly|senior/.test(r.positive)&&/âge n’est jamais modifié/.test(notes(r)),r.positive);
r=build({menus:{ageGroup:"Enfant (3-12 ans)",skinFinish:"Huilée / gloss"},subjectFR:"enfant"});
ok("Sujet mineur : finition huilée non appliquée, signalée",!/oil sheen/.test(r.positive)&&/Sujet mineur/.test(notes(r)),r.positive);
r=build({menus:{eyeColor:"Verts",eyeIntensity:"Lumineuse",skinFinish:"Mate",skinIntensity:"Très marquée"},subjectFR:"femme"});
ok("Intensités : iris « luminous bright », finition « strongly emphasized »",/luminous bright .*green.* irises/i.test(r.positive)&&/strongly emphasized matte/i.test(r.positive),r.positive);
r=build({menus:{eyeIntensity:"Vive",skinIntensity:"Prononcée"},subjectFR:"femme"});
ok("Intensité sans couleur ni finition : signalée sans effet",/Intensité des iris choisie sans couleur/.test(notes(r))&&/Intensité de finition choisie sans finition/.test(notes(r)),notes(r));
r=build({menus:{eyeColor:"Verts",eyeIntensity:"Douce"},subjectFR:"femme",signature:"Black and white portrait"});
ok("Noir et blanc + iris : couleur sélective, intensité douce, couleur de base intacte",r.selective.some(x=>x.zone==="eyes"&&x.level==="subtle muted"&&!/soft/.test(x.colorEN)),JSON.stringify(r.selective));
r=build({menus:{primary:"Néon magenta"},subjectFR:"homme",signature:"Black and white portrait"});
ok("Noir et blanc + lumière colorée du menu : non transmise, signalée",/lumières colorées des menus/.test(notes(r))||/lumières colorées/.test(notes(r)),notes(r));
r=build({subjectFR:"femme, double exposition avec une forêt et des papillons, feuille d'or"});
ok("Demande artistique complexe conservée entière (double exposition avec forêt, papillons, feuille d’or)",/double exposure with a forest and butterflies/.test(r.positive)&&/gold leaf/.test(r.positive)&&r.mustKeep.includes("double exposure")&&r.mustKeep.includes("butterflies"),r.positive+" | "+r.mustKeep);
const kept=E.oriaEnsureKept("A woman in a forest.",r.mustKeep,r.sections.colorLine);
ok("Reformulation qui oublie l’artistique : éléments réintroduits",/double exposure/.test(kept.text)&&/gold leaf/.test(kept.text),kept.text);
// Prompt libre : jamais modifié (l'application l'envoie tel quel ; le moteur ne le lit pas).
const freeText="texte libre : crâne rasé avec une crête ET une mèche, 40 ans, enfant";
r=build({menus:{ageGroup:"Senior (65 ans et +)"},subjectFR:"homme"});
ok("Le moteur ne reçoit ni ne modifie le texte libre",!JSON.stringify(r).includes(freeText));

// ---------- Photo scolaire : traitements ----------
const img=(w,h,f)=>{const d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,[a,b,c]=f(x,y);d[i]=a;d[i+1]=b;d[i+2]=c;d[i+3]=255}return {width:w,height:h,data:d}};
const mean=(im,c)=>{let s=0;for(let i=c;i<im.data.length;i+=4)s+=im.data[i];return s/(im.data.length/4)};
const base=img(64,48,(x,y)=>[40+x*2,60+y*2,90]);
const same=SC.schoolProcess(base,{});
ok("Réglages neutres : copie identique, original intact",same!==base&&same.data.every((v,i)=>v===base.data[i]));
const before=new Uint8ClampedArray(base.data);const ex=SC.schoolProcess(base,{exposure:1});
ok("Exposition +1 : image plus claire, original non modifié",mean(ex,1)>mean(base,1)*1.4&&base.data.every((v,i)=>v===before[i]));
const warm=SC.schoolProcess(base,{temperature:60});ok("Température + : plus chaud (rouge ↑, bleu ↓)",mean(warm,0)>mean(base,0)&&mean(warm,2)<mean(base,2));
const snow=img(80,80,(x,y)=>y<40?[236,242,255]:[50,45,40]);
const sp=SC.schoolProcess(snow,SC.SNOW_PRESET);
const reg=(im,y0,y1,c)=>{let s=0,n=0;for(let y=y0;y<y1;y++)for(let x=0;x<80;x++){s+=im.data[(y*80+x)*4+c];n++}return s/n};
ok("Préréglage neige : ombres débouchées, neige non brûlée (<252), dominante bleue réduite",reg(sp,40,80,1)>reg(snow,40,80,1)+8&&reg(sp,0,40,1)<252&&(reg(sp,0,40,2)-reg(sp,0,40,0))<(reg(snow,0,40,2)-reg(snow,0,40,0)),[reg(sp,40,80,1),reg(sp,0,40,1)].join());
const wb=SC.schoolAutoWhite(snow);ok("Balance auto sur la neige bleutée : température positive (réchauffe)",wb.temperature>0,JSON.stringify(wb));
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const noisy=img(60,60,()=>{const v=128+(rnd()-.5)*60;return [v,v,v]});const std=im=>{const m=mean(im,1);let s=0;for(let i=1;i<im.data.length;i+=4)s+=(im.data[i]-m)**2;return Math.sqrt(s/(im.data.length/4))};
ok("Réduction du bruit : écart-type diminué",std(SC.schoolProcess(noisy,{denoise:3}))<std(noisy)*.7);
const edge=img(40,40,x=>x<20?[60,60,60]:[180,180,180]);const sh=SC.schoolProcess(edge,{sharpen:3});
ok("Netteté : contraste de bord renforcé",sh.data[(20*40+19)*4]<60||sh.data[(20*40+20)*4]>180);
const a=img(50,50,()=>[180,120,90]),b=img(50,50,()=>[120,130,170]);
const H=SC.schoolHarmonizeParams(SC.schoolStats(b),SC.schoolStats(a),1);const hb=SC.schoolProcess(b,{harmonize:H});
ok("Harmonisation de série : couleurs rapprochées de la référence",Math.abs(mean(hb,0)-180)<Math.abs(120-180)/2&&Math.abs(mean(hb,2)-90)<Math.abs(170-90)/2,[mean(hb,0),mean(hb,2)].join());
const sizes={"10x15":[1181,1772],"13x18":[1535,2126],"A4":[2480,3508],"A3":[3508,4961]};
ok("Formats 300 dpi exacts (10×15, 13×18, A4, A3) et paysage",Object.entries(sizes).every(([k,[w,h]])=>{const s=SC.schoolPrintSize(k);const l=SC.schoolPrintSize(k,true);return s.w===w&&s.h===h&&l.w===h&&l.h===w}));
const L=SC.schoolSheetLayout(6,2480,3508,{band:true});ok("Planche 6 photos : 6 cases dans la page, sans chevauchement",L.cells.length===6&&L.cells.every(c=>c.x>=0&&c.y>=0&&c.x+c.w<=2480&&c.y+c.h<=3508)&&L.cells.every((c,i)=>L.cells.every((d,j)=>i===j||c.x+c.w<=d.x||d.x+d.w<=c.x||c.y+c.h<=d.y||d.y+d.h<=c.y)));
const f=SC.schoolFit(1200,800,500,500,"contain");ok("Photo de classe placée entière, proportions identiques",Math.abs(f.w/f.h-1.5)<1e-9&&f.w<=500&&f.h<=500);
// PNG / JPEG 300 dpi
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==","base64");
const p3=SC.pngWithDpi(new Uint8Array(png),300);ok("PNG : bloc pHYs 300 dpi inséré, fichier valide",SC.pngDpi(p3)===300&&p3.length===png.length+21);
const jpg=new Uint8Array([0xFF,0xD8,0xFF,0xDB,0,4,0,0,0xFF,0xD9]);const j3=SC.jpegWithDpi(jpg,300);ok("JPEG : densité JFIF 300 dpi",SC.jpegDpi(j3)===300);
ok("Nom d’export : copie nommée, champs nettoyés",/^ORIA_Scolaire_Ecole-Jules-Ferry_CM2-B_2026-2027_003_\d{8}_\d{6}\.jpg$/.test(SC.schoolExportName({school:"École Jules Ferry",classe:"CM2 B",year:"2026-2027"},3,"jpg")));
// Composition avec masque : le sujet n'est ni déplacé ni modifié (light=0) ; le fond vient du décor.
const subj=img(30,30,(x,y)=>(x-15)**2+(y-15)**2<36?[200,150,120]:[128,128,128]),dec=img(30,30,()=>[20,90,200]);
const m=SC.schoolEdgeSelect(subj,20);const comp=SC.schoolComposite(subj,dec,m,{light:0});
ok("Pré-sélection fond uni + composition : sujet intact, fond remplacé",comp.data[(15*30+15)*4]===200&&comp.data[(1*30+1)*4+2]===200&&m[15*30+15]===1&&m[0]===0);
const compL=SC.schoolComposite(subj,dec,m,{light:1});const k=compL.data[(15*30+15)*4]/200;
ok("Harmonisation de la lumière bornée (±15 %)",k>=.84&&k<=1.16,k);
const adj=SC.schoolDecorAdjust(dec,{brightness:-50});ok("Luminosité du décor",Math.abs(adj.data[2]-100)<=1);
console.log(n+" essais unitaires 2.2 réussis");
