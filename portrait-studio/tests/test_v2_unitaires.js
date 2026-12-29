"use strict";
// Essais unitaires 2.0 (Node, sans navigateur) : assistant de prompts et retouches locales.
const assert=require("node:assert/strict"),P=require("../web/v2-prompt.js"),R=require("../web/restore.js");
let n=0;const t=(name,fn)=>{fn();n++;console.log("PASS "+name)};
const menus={eyes:"Ouverts",gaze:"Objectif",head:"Droite",mouth:"Libre",expression:"Naturelle",frame:"Tête et épaules",primary:"Neutre",orientation:"De face",body:"Libre"};
t("Yeux fermés dans le texte : menu ignoré, regard retiré",()=>{const r=P.oriaResolve("yeux fermés",menus);assert.equal(r.overrides.eyes,"Fermés");assert.equal(r.overrides.gaze,"Libre")});
t("Négation respectée : « pas les yeux fermés » ne ferme pas les yeux",()=>{assert.equal(P.oriaResolve("pas les yeux fermés",menus).overrides.eyes,undefined)});
t("« sans sourire » ne crée pas de sourire",()=>{assert.equal(P.oriaResolve("femme sans sourire",menus).overrides.mouth,undefined)});
t("Texte contradictoire : signalé, première intention retenue",()=>{const r=P.oriaResolve("yeux fermés puis yeux ouverts",menus);assert.equal(r.overrides.eyes,"Fermés");assert(r.notes.some(x=>x.type==="conflit"))});
t("Sourire demandé : expression « Sérieuse » remplacée",()=>{const r=P.oriaResolve("un grand sourire",{...menus,expression:"Sérieuse"});assert.equal(r.overrides.mouth,"Grand sourire");assert.equal(r.overrides.expression,"Joyeuse")});
t("Profil + regard objectif : regard retiré",()=>{const r=P.oriaResolve("de profil",menus);assert.equal(r.overrides.orientation,"Profil gauche");assert.equal(r.overrides.gaze,"Libre")});
t("Noir et blanc → lumière monochrome",()=>{assert.equal(P.oriaResolve("portrait en noir et blanc",menus).overrides.primary,"Monochrome")});
t("Plein pied : cadrage pris en compte sans changer les dimensions sans accord",()=>{const r=P.oriaResolve("photo en pied",menus);assert.equal(r.overrides.frame,"Plein pied");assert.equal(r.overrides.ratio,undefined);assert(r.notes.some(x=>x.type==="taille"))});
t("Anglais reconnu aussi (eyes closed, looking at the camera)",()=>{const r=P.oriaResolve("eyes closed, looking at the camera",menus);assert.equal(r.overrides.eyes,"Fermés");assert.equal(r.overrides.gaze,"Libre")});
t("Dictionnaire : ordre anglais des adjectifs et âge",()=>{assert.equal(P.oriaTranslateFR("Homme de 60 ans, cheveux poivre et sel courts").text,"60-year-old man, short salt-and-pepper hair")});
t("Dictionnaire : mots inconnus conservés et signalés (traduction partielle)",()=>{const r=P.oriaTranslateFR("femme avec une ombrelle");assert(r.partial);assert.deepEqual(r.unknown,["ombrelle"]);assert(r.text.includes("ombrelle"))});
t("Texte anglais laissé intact",()=>{const s="a woman with red hair wearing a hat";assert.equal(P.oriaTranslateFR(s).text,s);assert.equal(P.oriaTranslateFR(s).source,"anglais")});
t("Exclusions : sans lunettes, pas de bijoux",()=>{assert.deepEqual(P.oriaExclusions("homme sans lunettes, pas de bijoux"),["glasses","jewelry"])});
t("Conseils modèle : SDXL long, Qwen sans photo",()=>{assert(P.oriaModelTips("SDXL / RealVisXL",{words:90,reference:false,hasNegative:true}).some(x=>/75 jetons/.test(x)));assert(P.oriaModelTips("Qwen Image Edit",{reference:false}).some(x=>/Avec référence/.test(x)))});
// Retouches locales
const W=120,H=160,img={width:W,height:H,data:new Uint8ClampedArray(W*H*4)};for(let i=0;i<W*H;i++){img.data[i*4]=140;img.data[i*4+1]=120;img.data[i*4+2]=90;img.data[i*4+3]=255}
for(let y=0;y<H;y++){const i=(y*W+60)*4;img.data[i]=img.data[i+1]=img.data[i+2]=255}
const copy=img.data.slice();
t("Rayure fine supprimée",()=>{const o=R.rScratches(img,2);assert(o.data[(80*W+60)*4]<160)});
t("Dominante jaune réduite (teint naturel)",()=>{const o=R.rTone(img,3);const i=(10*W+10)*4;assert(Math.abs(o.data[i]-o.data[i+2])<Math.abs(img.data[i]-img.data[i+2]))});
t("Agrandissement ×2 : dimensions doublées",()=>{const o=R.rUpscale2(img);assert.equal(o.width,240);assert.equal(o.height,320)});
t("Chaîne complète sans modifier l’original",()=>{const r=R.oriaRestoreLocal(img,{scratches:2,denoise:2,light:2,tone:2,sharpen:2,upscale:1});assert.equal(r.done.length,6);assert(img.data.every((v,i)=>v===copy[i]))});
t("Aucune option : copie identique",()=>{const r=R.oriaRestoreLocal(img,{});assert(r.image.data!==img.data&&r.image.data.every((v,i)=>v===img.data[i]))});
console.log(n+" essais unitaires réussis");
