"use strict";
// ORIA Portrait Studio 2.1 — moteur de construction de prompts.
// Pur et déterministe (aucun appel réseau) : analyse la description, en extrait les intentions,
// résout les contradictions, donne la priorité à ce que l'utilisateur a écrit, puis rédige un prompt
// anglais structuré adapté à la famille du modèle (Flux/Krea2, Qwen Image Edit, SDXL/RealVisXL).
// Dépend de v2-prompt.js (oriaTranslateFR, oriaResolve, oriaExclusions, ORIA_FOLD).
(function(root){
const V=typeof module!=="undefined"&&typeof require==="function"&&!root.oriaTranslateFR?require("./v2-prompt.js"):root;
const FOLD=V.ORIA_FOLD||(s=>String(s).toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/[’`]/g,"'"));

// ---------- Couleurs ----------
// [anglais, français, chromatique (1) ou tonale (0), teinte de référence]
const COLORS={
 "rouge vif":["vivid red","rouge vif",1,"#e01a1a"],"rouge":["red","rouge",1,"#d01c1c"],"rouges":["red","rouge",1,"#d01c1c"],"red":["red","rouge",1,"#d01c1c"],
 "bordeaux":["burgundy","bordeaux",1,"#7a1030"],"burgundy":["burgundy","bordeaux",1,"#7a1030"],"cramoisi":["crimson","cramoisi",1,"#b0102a"],"crimson":["crimson","cramoisi",1,"#b0102a"],
 "bleu electrique":["electric blue","bleu électrique",1,"#1f6bff"],"bleu marine":["navy blue","bleu marine",1,"#14245e"],"bleu":["blue","bleu",1,"#1f4fd0"],"bleue":["blue","bleu",1,"#1f4fd0"],"bleus":["blue","bleu",1,"#1f4fd0"],"bleues":["blue","bleu",1,"#1f4fd0"],"blue":["blue","bleu",1,"#1f4fd0"],
 "turquoise":["turquoise","turquoise",1,"#18c0b0"],"cyan":["cyan","cyan",1,"#10c8e8"],"vert":["green","vert",1,"#1f9a3a"],"verte":["green","vert",1,"#1f9a3a"],"verts":["green","vert",1,"#1f9a3a"],"vertes":["green","vert",1,"#1f9a3a"],"green":["green","vert",1,"#1f9a3a"],"emeraude":["emerald green","émeraude",1,"#0f8a5a"],
 "jaune":["yellow","jaune",1,"#f2c80f"],"jaunes":["yellow","jaune",1,"#f2c80f"],"yellow":["yellow","jaune",1,"#f2c80f"],"orange":["orange","orange",1,"#f07818"],"oranges":["orange","orange",1,"#f07818"],
 "rose":["pink","rose",1,"#f04c9c"],"roses":["pink","rose",1,"#f04c9c"],"pink":["pink","rose",1,"#f04c9c"],"fuchsia":["fuchsia","fuchsia",1,"#e0208f"],"magenta":["magenta","magenta",1,"#e020c0"],
 "violet":["purple","violet",1,"#7a2fd0"],"violette":["purple","violet",1,"#7a2fd0"],"violets":["purple","violet",1,"#7a2fd0"],"violettes":["purple","violet",1,"#7a2fd0"],"purple":["purple","violet",1,"#7a2fd0"],"mauve":["mauve","mauve",1,"#b07ac8"],
 "dore":["golden","doré",1,"#d4a017"],"doree":["golden","doré",1,"#d4a017"],"dores":["golden","doré",1,"#d4a017"],"golden":["golden","doré",1,"#d4a017"],"cuivre":["copper","cuivré",1,"#b8652a"],"cuivre":["copper","cuivré",1,"#b8652a"],
 "roux":["copper-red","roux",1,"#b4471c"],"rousse":["copper-red","roux",1,"#b4471c"],"rousses":["copper-red","roux",1,"#b4471c"],"ginger":["ginger","roux",1,"#b4471c"],"auburn":["auburn","auburn",1,"#8a3b1c"],
 "argent":["silver","argent",0,"#c0c4cc"],"argente":["silver","argenté",0,"#c0c4cc"],"argentes":["silver","argenté",0,"#c0c4cc"],"silver":["silver","argent",0,"#c0c4cc"],
 "blond":["blond","blond",0,"#e0c070"],"blonde":["blond","blond",0,"#e0c070"],"blonds":["blond","blond",0,"#e0c070"],"blondes":["blond","blond",0,"#e0c070"],"platine":["platinum blond","platine",0,"#ece6d4"],
 "brun":["brown","brun",0,"#4a2e1c"],"brune":["brown","brun",0,"#4a2e1c"],"bruns":["brown","brun",0,"#4a2e1c"],"brunes":["brown","brun",0,"#4a2e1c"],"brown":["brown","brun",0,"#4a2e1c"],
 "chatain":["chestnut brown","châtain",0,"#6a4428"],"chatains":["chestnut brown","châtain",0,"#6a4428"],"noir":["black","noir",0,"#111111"],"noire":["black","noir",0,"#111111"],"noirs":["black","noir",0,"#111111"],"noires":["black","noir",0,"#111111"],"black":["black","noir",0,"#111111"],
 "blanc":["white","blanc",0,"#f4f4f4"],"blanche":["white","blanc",0,"#f4f4f4"],"blancs":["white","blanc",0,"#f4f4f4"],"blanches":["white","blanc",0,"#f4f4f4"],"white":["white","blanc",0,"#f4f4f4"],
 "gris":["grey","gris",0,"#8a8a8a"],"grise":["grey","gris",0,"#8a8a8a"],"grises":["grey","gris",0,"#8a8a8a"],"grey":["grey","gris",0,"#8a8a8a"],"gray":["grey","gris",0,"#8a8a8a"],"poivre et sel":["salt-and-pepper","poivre et sel",0,"#7a7a7a"]
};
const COLOR_KEYS=Object.keys(COLORS).sort((a,b)=>b.length-a.length);
function hexToHsl(hex){const m=/^#?([0-9a-f]{6})$/i.exec(hex||"");if(!m)return null;const n=parseInt(m[1],16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return {h,s,l}}
// Nom lisible d'une couleur choisie au sélecteur (pour le prompt et pour l'affichage).
function oriaColorName(hex){
 const c=hexToHsl(hex);if(!c)return {en:"",fr:"",chromatic:false};
 const {h,s,l}=c;
 if(s<.12||l<.07||l>.95){const t=l<.12?["black","noir"]:l<.3?["charcoal grey","gris anthracite"]:l<.6?["grey","gris"]:l<.85?["light grey","gris clair"]:["white","blanc"];return {en:t[0],fr:t[1],chromatic:false}}
 const hues=[[12,"red","rouge"],[24,"vermilion red","vermillon"],[38,"orange","orange"],[48,"amber","ambre"],[64,"yellow","jaune"],[85,"lime green","vert anis"],[150,"green","vert"],[172,"turquoise","turquoise"],[195,"cyan","cyan"],[225,"blue","bleu"],[255,"royal blue","bleu roi"],[280,"purple","violet"],[310,"magenta","magenta"],[338,"pink","rose"],[361,"red","rouge"]];
 let [,en,fr]=hues.find(x=>h<x[0]);
 if(l<.3){en="deep "+en;fr=fr+" profond"}else if(l>.72){en="pastel "+en;fr=fr+" pastel"}else if(s>.72){en="vivid "+en;fr=fr+" vif"}else if(s<.35){en="muted "+en;fr=fr+" désaturé"}
 if(h<48&&h>=20&&l<.45&&s<.75){en=l<.3?"dark brown":"warm brown";fr=l<.3?"brun foncé":"brun chaud"}
 return {en,fr,chromatic:true};
}

// ---------- Coiffures ----------
const HAIR_STYLE={"Préserver":"","Court":"short hair","Mi-longs":"shoulder-length hair","Long":"long flowing hair","Crête courte":"short mohawk with shaved sides","Crête longue":"tall long mohawk with shaved sides","Rasé":"buzz-cut shaved hair","Crâne chauve":"completely bald clean-shaven head","Dégradé":"skin fade haircut with short sides","Coupe asymétrique":"asymmetrical haircut","Tresses":"braided hair","Dreadlocks":"dreadlocks","Attaché":"tied-back hair","Coiffé en arrière":"slicked-back hair","Frange":"hair with bangs","Au naturel":"natural hairstyle","Ondulé":"wavy hair","Bouclé":"curly hair",
 // 2.2 — coiffures créatives
 "Crâne rasé + mèche unique":"LOCK","Undercut":"undercut with shaved sides and longer top","Pompadour":"voluminous pompadour","Chignon haut":"high top-knot bun","Macarons":"two space buns","Afro volumineux":"voluminous rounded afro","Tresses collées":"neat cornrow braids","Queue de cheval haute":"sleek high ponytail","Mulet":"modern mullet haircut","Coupe géométrique":"sharp geometric bob haircut","Pixie":"short textured pixie cut","Coupe wolf":"shaggy layered wolf cut","Personnalisée":""};
// 2.2 — mèche unique sur crâne rasé (à ne pas confondre avec une crête : une seule mèche isolée).
const LOCK_POS={"Frontale":"at the front hairline, falling over the forehead","Sommet":"at the crown of the head","Côté gauche":"on the left side of the head","Côté droit":"on the right side of the head","Arrière":"at the back of the head"};
const LOCK_LEN={"Courte":"short","Mi-longue":"chin-length","Longue":"long shoulder-length","Très longue":"very long waist-length"};
// 2.2 — âge des sujets fictifs : [min, max, adjectif, nom].
const AGE_GROUPS={"Libre":null,"Bébé (0-2 ans)":[0,2,"infant","baby"],"Enfant (3-12 ans)":[3,12,"young","child"],"Adolescent (13-17 ans)":[13,17,"teenage","teenager"],"Jeune adulte (18-29 ans)":[18,29,"young adult","young adult"],"Adulte (30-49 ans)":[30,49,"adult","adult"],"Âge mûr (50-64 ans)":[50,64,"middle-aged","middle-aged person"],"Senior (65 ans et +)":[65,110,"elderly","senior person"]};
const SKIN_INTENSITY={"Naturelle":"","Légère":"subtle light","Prononcée":"pronounced","Très marquée":"strongly emphasized"};
const EYE_INTENSITY={"Naturelle":"","Douce":"soft muted","Vive":"vivid saturated","Lumineuse":"luminous bright"};
const HAIR_TEXTURE={"Libre":"","Lisses":"straight","Ondulés":"wavy","Bouclés":"curly","Frisés":"tightly curled","Crépus":"coily afro-textured"};
const HAIR_COLOR={"Libre":["",0],"Noirs":["jet-black",0],"Bruns foncés":["dark brown",0],"Châtains":["chestnut brown",0],"Blonds":["golden blond",0],"Blond platine":["platinum blond",0],"Roux":["natural copper-red",1],"Auburn":["auburn",1],"Gris":["grey",0],"Poivre et sel":["salt-and-pepper",0],"Blancs":["white",0],
 "Rouge vif":["vivid red",1],"Rose":["pastel pink",1],"Violet":["violet",1],"Bleu électrique":["electric blue",1],"Vert":["emerald green",1],"Turquoise":["turquoise",1],"Orange":["bright orange",1],"Argent":["metallic silver",0],"Arc-en-ciel":["rainbow multicolored",1],"Personnalisée":["",1]};
const HAIR_HIGHLIGHT={"Aucune":"","Mèches blondes":"subtle blond highlights","Mèches caramel":"caramel balayage highlights","Mèches grises":"silver-grey streaks","Mèches de couleur":"COLOR highlights"};
const HAIR_OMBRE={"Aucun":"","Racines foncées":"dark roots fading to lighter ends","Vers une 2e couleur":"ombré gradient fading into COLOR at the ends"};
const BALD=v=>v==="Crâne chauve";
// h : {hair, hairTexture, hairColor, hairHighlights, hairOmbre, custom, color1, color2}
function oriaHairSpec(h={}){
 if(h.hair==="Crâne rasé + mèche unique"){
  let [c,ch]=HAIR_COLOR[h.lockColor]||["",0];
  if(h.lockColor==="Personnalisée"){const n=oriaColorName(h.color1);c=n.en;ch=n.chromatic?1:0}
  const tex=HAIR_TEXTURE[h.hairTexture]||"",len=LOCK_LEN[h.lockLength]||LOCK_LEN["Longue"],pos=LOCK_POS[h.lockPosition]||LOCK_POS["Frontale"];
  const en="clean-shaven head and a single isolated "+[len,tex,c].filter(Boolean).join(" ")+" lock of hair "+pos+", the rest of the scalp completely shaved, not a mohawk";
  const keep=["single isolated","lock of hair"];if(c&&ch)keep.push(c.split(" ").pop());
  return {en,lock:true,color:c?{en:c,chromatic:!!ch,hex:h.lockColor==="Personnalisée"?h.color1:null}:null,chromatic:!!ch,parts:[h.hair,h.lockLength,h.lockColor].filter(v=>v&&v!=="Libre"),mustKeep:keep,negative:"mohawk, crest of hair, strip of hair along the scalp, full head of hair",
   ignored:[h.hairHighlights&&h.hairHighlights!=="Aucune"?"Mèches":"",h.hairOmbre&&h.hairOmbre!=="Aucun"?"Dégradé de couleur":"",h.hairColor&&!["Libre",""].includes(h.hairColor)?"Couleur des cheveux":""].filter(Boolean)};
 }
 const style=h.hair==="Personnalisée"?String(h.custom||"").trim():HAIR_STYLE[h.hair]||"";
 if(BALD(h.hair))return {en:HAIR_STYLE["Crâne chauve"],color:null,chromatic:false,parts:["Crâne chauve"],mustKeep:["bald"]};
 const tex=HAIR_TEXTURE[h.hairTexture]||"";
 let [colorEN,chrom]=HAIR_COLOR[h.hairColor]||["",0];
 if(h.hairColor==="Personnalisée"){const n=oriaColorName(h.color1);colorEN=n.en;chrom=n.chromatic?1:0}
 const accent=oriaColorName(h.color2).en||"vivid";
 const hl=(HAIR_HIGHLIGHT[h.hairHighlights]||"").replace("COLOR",accent),om=(HAIR_OMBRE[h.hairOmbre]||"").replace("COLOR",accent);
 const accentChromatic=(/de couleur|2e couleur/.test(h.hairHighlights+" "+h.hairOmbre))&&oriaColorName(h.color2).chromatic;
 let base=style;
 if(!base&&(tex||colorEN))base="hair";
 if(!base)return {en:[hl,om].filter(Boolean).join(", "),color:null,chromatic:accentChromatic,parts:[],mustKeep:[]};
 // "short mohawk" + rouge → "short vivid red mohawk" ; "hair" + bouclés + roux → "curly copper-red hair".
 const words=base.split(" ");let noun=/hair$|mohawk|dreadlocks|haircut|head/.exec(base);let en;
 const adj=[tex,colorEN].filter(Boolean).join(" ");
 if(adj&&noun){const i=base.lastIndexOf(noun[0]);const head=base.slice(0,i).replace(/\s+$/,"");const tail=base.slice(i);
  en=/^(short|tall|long|buzz-cut|skin|asymmetrical|braided|tied-back|slicked-back|natural|wavy|curly|shoulder-length)/.test(head)||head===""?[head,adj,tail].filter(Boolean).join(" "):base+" in "+adj;
 }else en=adj?adj+" "+base:base;
 en=en.replace(/\bwavy wavy\b/,"wavy").replace(/\bcurly curly\b/,"curly").replace(/\s+/g," ").trim();
 if(hl)en+=" with "+hl;if(om)en+=(hl?" and ":" with ")+om;
 const keep=[];if(colorEN&&chrom)keep.push(colorEN.split(" ").pop());if(/mohawk/.test(en))keep.push("mohawk");
 return {negative:/mohawk/.test(en)?"single isolated lock of hair, bald scalp on top":"",en,color:colorEN?{en:colorEN,chromatic:!!chrom,hex:h.hairColor==="Personnalisée"?h.color1:null}:null,chromatic:!!chrom||accentChromatic,parts:[h.hair,h.hairTexture,h.hairColor].filter(v=>v&&!["Préserver","Libre"].includes(v)),mustKeep:keep};
}

// 2.1 Plus — choix indépendants de l'origine, des iris et de la finition photographique.
const ORIGINS={"Libre":"","Africaine":"African heritage","Ouest-africaine":"West African heritage","Est-africaine":"East African heritage","Nord-africaine":"North African heritage","Européenne":"European heritage","Méditerranéenne":"Mediterranean heritage","Japonaise":"Japanese heritage","Coréenne":"Korean heritage","Chinoise":"Chinese heritage","Sud-asiatique":"South Asian heritage","Sud-est asiatique":"Southeast Asian heritage","Moyen-Orient":"Middle Eastern heritage","Latino-américaine":"Latin American heritage","Océanienne":"Oceanian heritage","Métissée / multiple":"mixed heritage"};
// [nom anglais, couleur du masque]. Les couleurs sont des options créatives, pas des déductions de l'origine.
const EYE_COLORS={"Préserver":["",null],"Marron":["brown","#70482e"],"Noisette":["hazel","#99904c"],"Ambre":["amber","#c38a33"],"Verts":["green","#368354"],"Vert émeraude":["emerald green","#168558"],"Bleus":["blue","#357cba"],"Bleu glacier":["ice blue","#9ac8e6"],"Gris":["grey","#8a929a"],"Gris-bleu":["blue-grey","#708ca4"],"Turquoise":["turquoise","#2a9fa1"],"Violets (fantaisie)":["violet","#7854a4"],"Rouges (fantaisie)":["red","#b72c42"]};
const SKIN_FINISH={"Libre":"","Hydratée / fraîche":"hydrated skin with subtle natural sheen and visible pores","Crème / satinée":"moisturized skin with a delicate satin sheen, no visible cream residue","Humide / rosée":"dewy damp skin, tiny specular highlights, realistic skin texture","Mouillée / gouttes d’eau":"wet facial skin with individual clear water droplets, realistic reflections and pores","Brume fine":"fine mist droplets on the face, fresh natural skin texture","Huilée / gloss":"subtle light oil sheen on facial skin, glossy specular highlights, preserved natural pores","Mate":"matte facial skin, soft diffuse highlights, realistic pores","Texturée / pores visibles":"detailed natural pores and fine skin texture, no smoothing"};
// Texte explicite prioritaire. Pas d'analyse des photos dans cette fonction.
function oriaAppearance(m={},opt={}){
 const chosen=EYE_COLORS[m.eyeColor]||EYE_COLORS["Préserver"],text=FOLD(opt.text||"");
 const explicitEye=!!opt.eyeText||/\b(?:yeux|iris|eyes?|irises)\s+(?:de couleur |couleur |sont |are )?(?:marron|bruns?|noisette|hazel|ambres?|amber|verts?|green|bleus?|blue|gris|grey|gray|turquoise|violets?|purple|red|rouges?)\b/.test(text)||/\b(?:brown|hazel|amber|green|blue|grey|gray|turquoise|violet|purple|red)\s+(?:eyes?|irises)\b/.test(text);
 const explicitOrigin=/\b(?:origine|ascendance|heritage|ancestry|africain[e]?|african|europeen[ne]*|european|japonais[e]?|japanese|coreen[ne]*|korean|chinois[e]?|chinese|indien[ne]*|indian|metiss[eé]?|mixed race|latino|latina|asiatique|asian)\b/.test(text);
 const explicitSkin=/\b(?:peau|visage|skin|face)\s+(?:tres |very )?(?:humide|mouille[e]?|huile[e]?|mate|satine[e]?|hydrat[eé]e?|creme[e]?|dewy|wet|damp|oily|matte|hydrated|glossy)|\b(?:wet|dewy|damp|oily|matte|hydrated)\s+(?:skin|face)\b|\b(?:gouttes d'eau|water droplets)\b/.test(text);
 const origin=(!opt.reference&&!opt.identity&&!explicitOrigin)?ORIGINS[m.origin]||"":"";
 const eye=(!opt.closed&&!opt.identity&&!explicitEye)?chosen[0]:"";
 const finish=(!opt.identity&&!explicitSkin)?SKIN_FINISH[m.skinFinish]||"":"";
 return {origin,eye,hex:eye?chosen[1]:null,finish,explicitEye,explicitOrigin,explicitSkin};
}

const ART_RE=/\b(double exposure|surreal|gold leaf|stained glass|butterfl(?:y|ies)|colou?red smoke|smoke|holi powder|prism(?:atic)?|neon|hologra(?:m|phic)|glitter|petals|paint splash(?:es)?|splash(?:es)?|ink|watercolou?r|kintsugi|origami|fractal|mirror|reflections?|bubbles|feathers|flower crown|crown|mask|face paint|tattoos?|freckles|vitiligo|scars?|gold paint|chrome|liquid metal|light painting|bokeh|silhouette|levitating|floating|underwater|fire|flames|ice|frost|snowflakes)\b/gi;
// 2.2 — âge : la description prime ; photo réelle : l'âge n'est jamais modifié.
function oriaAge(m={},text="",opt={}){
 const t=FOLD(text),notes=[],g=AGE_GROUPS[m.ageGroup]||null,exact=/^\d+$/.test(String(m.ageExact||""))?Number(m.ageExact):null;
 if(!g&&exact===null)return {phrase:"",noun:"",minor:false,notes};
 if(opt.reference||opt.identity){notes.push({type:"auto",text:"Photo réelle : l’âge n’est jamais modifié ; le choix d’âge est ignoré."});return {phrase:"",noun:"",minor:false,notes}}
 const txtAge=/\b(\d{1,3})\s*(?:ans|an|years?[- ]old|yo)\b/.exec(t);
 if(txtAge){notes.push({type:"priorite",text:"Ta description indique déjà un âge ("+txtAge[1]+" ans) : le menu Âge est ignoré."});return {phrase:"",noun:"",minor:Number(txtAge[1])<18,notes,textAge:Number(txtAge[1])}}
 let age=exact,minor;
 if(g&&exact!==null&&(exact<g[0]||exact>g[1]))notes.push({type:"conflit",text:"⚠ Contradiction possible : âge précis "+exact+" ans hors de la catégorie « "+m.ageGroup+" ». L’âge précis est utilisé ; vérifie ton choix."});
 minor=age!==null?age<18:g[1]<18;
 const adultWord=/\b(homme|femme|monsieur|madame|dame|man|woman|gentleman|lady|grand-?pere|grand-?mere|grandfather|grandmother|mari|epouse)\b/.test(t),childWord=/\b(bebe|enfant|garcon|fillette|petite fille|petit garcon|ado|adolescente?|baby|child|boy|girl|kid|teenager)\b/.test(t);
 if(minor&&adultWord){notes.push({type:"conflit",text:"⚠ Contradiction possible : ta description parle d’un adulte, mais l’âge choisi est celui d’un mineur. Ta description est prioritaire : le menu Âge est ignoré."});return {phrase:"",noun:"",minor:false,notes}}
 if(!minor&&childWord&&/\b(bebe|enfant|garcon|fillette|petite fille|petit garcon|baby|child|boy|kid)\b/.test(t)){notes.push({type:"conflit",text:"⚠ Contradiction possible : ta description parle d’un enfant, mais l’âge choisi est adulte. Ta description est prioritaire : le menu Âge est ignoré."});return {phrase:"",noun:"",minor:true,notes}}
 if(age!==null)return {phrase:age===0?"newborn":age+"-year-old",noun:age<3?"baby":age<13?"child":age<18?"teenager":"person",minor,notes,age};
 return {phrase:g[2],noun:g[3],minor,notes};
}

// ---------- Analyse de la description ----------
const FEATURES=[
 ["hair","cheveux",/\b(cheveux|chevelure|crete|iroquoise|meches?|frange|tresses?|dreadlocks?|dreads|chignon|queue de cheval|coupe|coiffure|hair|mohawk|braids?|bangs|fringe|ponytail|afro|carre)\b/],
 ["eyes","yeux",/\b(yeux|oeil|iris|regard|eyes?|irises)\b/],
 ["lips","lèvres",/\b(levres|rouge a levres|lips|lipstick)\b/],
 ["clothing","vêtement",/\b(pull|chemise|veste|robe|manteau|t-shirt|tee-shirt|costume|echarpe|foulard|blouson|sweat|cravate|jupe|pantalon|gilet|blouse|top|kimono|tenue|sweater|shirt|jacket|dress|coat|suit|scarf|tie|skirt|hoodie|vest|outfit)\b/],
 ["accessory","accessoire",/\b(chapeau|casquette|beret|lunettes|collier|boucles d'oreilles|sac|parapluie|fleurs?|bijoux?|bague|montre|ruban|noeud|bandeau|hat|cap|glasses|sunglasses|necklace|earrings|bag|umbrella|flowers?|ring|watch|ribbon|bow|headband)\b/],
 ["background","arrière-plan",/\b(fond|arriere-plan|arriere plan|decor|background|backdrop)\b/]
];
const PROTECT=[["poivre et sel","poivre_et_sel"],["noir et blanc","noir_et_blanc"],["noir & blanc","noir_et_blanc"],["black and white","black_and_white"],["salt and pepper","salt_and_pepper"],["tete et epaules","tete_et_epaules"],["head and shoulders","head_and_shoulders"]];
function clauses(text){
 let t=" "+FOLD(text||"")+" ";for(const [a,b] of PROTECT)t=t.split(a).join(b);
 return t.split(/[,;.\n!?]+|\s(?:et|and|mais|but|avec|with)\s/).map(x=>{let s=x;for(const [a,b] of PROTECT)s=s.split(b).join(a);return s.trim()}).filter(Boolean);
}
const NEG=/\b(sans|pas|jamais|aucun|aucune|ni|without|no|not|never)\b/;
function findColor(clause){for(const k of COLOR_KEYS){const re=new RegExp("(^|[^a-z])"+k.replace(/ /g,"\\s+")+"(?![a-z])");if(re.test(clause))return {key:k,...colorInfo(k)}}return null}
function colorInfo(k){const c=COLORS[k];return {en:c[0],fr:c[1],chromatic:!!c[2],hex:c[3]}}
// Retourne les demandes de couleur rattachées à une partie du sujet, en ignorant les négations.
function oriaColorRequests(text){
 const out=[];
 for(const c of clauses(text)){
  if(NEG.test(c))continue;
  const col=findColor(c);if(!col)continue;
  const f=FEATURES.find(([,,re])=>re.test(c));if(!f)continue;
  // "noir et blanc" n'est pas une couleur d'objet.
  if(/noir et blanc|black and white|monochrome/.test(c)&&!/cheveux|yeux|levres|crete/.test(c))continue;
  const item=(c.match(f[2])||[""])[0];
  out.push({zone:f[0],zoneFR:f[1],item,clause:c,color:col});
 }
 return out;
}
function textHairStyle(text){
 const t=FOLD(text||"");
 if(/\b(meche unique|une seule meche|meche isolee|single (isolated )?lock|crane rase avec (une )?meche)\b/.test(t))return "lock";
 if(/\b(crete|iroquoise|mohawk)\b/.test(t))return "mohawk";
 if(/\b(chauve|crane rase|crane lisse|bald)\b/.test(t))return "bald";
 if(/\b(dreadlocks?|dreads|locks)\b/.test(t))return "dreadlocks";
 if(/\b(tresses?|nattes?|braids?|cornrows)\b/.test(t))return "braids";
 if(/\b(cheveux rases|rase sur les cotes|buzz ?cut|shaved head)\b/.test(t))return "shaved";
 if(/\b(cheveux|hair)\b/.test(t))return "hair";
 return null;
}

// ---------- Familles de modèles ----------
function oriaFamily(model){return /SDXL|RealVis/i.test(model)?"tags":/Qwen/i.test(model)?"edit":/Krea2/i.test(model)?"krea2":/flux|krea/i.test(model)?"flux":"generic"}

// ---------- Construction ----------
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
const sentence=s=>{s=String(s||"").trim().replace(/\s+/g," ").replace(/[,;\s]+$/,"");return s?cap(s).replace(/([^.!?])$/,"$1."):""};
const joinList=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];
const EMPTY=v=>v===undefined||v===null||v===""||["Libre","Aucun","Aucune","Préserver"].includes(v);
const LEVEL=i=>i>=75?"vivid saturated":i>=45?"natural":"subtle muted";

// s : état complet (voir app.js → engineState()).
function oriaBuildPrompt(s){
 const notes=[],must=new Set(),fam=oriaFamily(s.model||""),menus={...(s.menus||{})},en=(id,v)=>s.phrase?s.phrase(id,v):"";
 const subjectFR=String(s.subjectFR||""),extraFR=String(s.extraFR||""),text=subjectFR+" . "+extraFR;
 // 1. Intentions explicites (pose, cadrage, noir et blanc…) : prioritaires sur les menus.
 const res=V.oriaResolve(text,menus);for(const n of res.notes)notes.push(n);const ov=res.overrides;const eff=k=>ov[k]!==undefined?ov[k]:menus[k];
 // 2. Coiffure : le texte prime sur les menus.
 const hairText=textHairStyle(text),hairMenu=oriaHairSpec({...(s.hair||{}),hair:menus.hair,hairTexture:menus.hairTexture,hairColor:menus.hairColor,hairHighlights:menus.hairHighlights,hairOmbre:menus.hairOmbre,lockPosition:menus.lockPosition,lockLength:menus.lockLength,lockColor:menus.lockColor});
 // 3. Analyse clause par clause : ce qui est rendu par une section dédiée est retiré du texte libre.
 const requests=oriaColorRequests(text);
 const rules=(V.ORIA_TEXT_RULES||[]).map(r=>new RegExp(r[3].source,"g"));
 const parts={person:[],hair:[],other:[],unknown:new Set()};
 const tr=x=>{const r=V.oriaTranslateFR(x);for(const u of r.unknown)parts.unknown.add(u);return r};
 let source="vide";const gazeDrop=[];
 if(s.translated&&(s.translated.subject||s.translated.extra)){
  source="ollama";parts.person.push([s.translated.subject,s.translated.extra].filter(Boolean).join(", "));
 }else{
  for(const field of [subjectFR,extraFR]){
   // Les segments sont traduits séparément pour garder le sens de chaque détail.
   const segs=String(field).split(/[,;\n]+|(?<!\b(?:double exposition|double exposure|surimpression|fusion|fusionne|melange|melangee|mélange|mélangée|entoure|entouré|entourée|couronne|composition|collage)\s*(?:\S+\s+){0,2})\s(?=(?:avec|with)\s)/i).map(x=>x.trim().replace(/^(?:avec|with)\s+/i,"").replace(/^(?:(?:un|une|le|la|a|an|the)\s+)?(?:portrait|photo|photographie|image|picture)(?:\s+(?:en\s+)?(?:noir et blanc|noir & blanc|couleur|black and white))?(?:\s+(?:de|d'|d’|of))?\s*/i,"")).filter(Boolean);
   for(const seg of segs){
    let f=" "+FOLD(seg)+" ";
    // Yeux fermés : un regard demandé ailleurs est incompatible → retiré et signalé (jamais en silence).
    if(eff("eyes")==="Fermés"&&/\b(regard|regarde|regardant|fixant|gaze|gazing|looking|eye contact|yeux ouverts|eyes open)\b/.test(f)&&!/\b(fermes?|closed)\b/.test(f)){gazeDrop.push(seg);continue}
    if(/\b(sans|without|pas de|pas d'|aucun|aucune)\b/.test(f)&&!FEATURES.some(([k,,re])=>k!=="hair"&&re.test(f.replace(/\b(sans|without|pas de|pas d'|aucun|aucune)\b.*/,""))))continue; // exclusions : prompt négatif
    let rest=f;for(const re of rules)rest=rest.replace(re," ");rest=rest.replace(/\b(noir et blanc|black and white|monochrome|en couleur)\b/g," ");
    if(!rest.replace(/\b(le|la|les|un|une|des|de|du|d'|l'|avec|et|en|a|the|with|and|tres|bien|completement|tout|toute|photo|portrait|image)\b/g,"").trim())continue; // entièrement géré par les réglages
    const keep=rest!==f?seg.split(/\s+/).filter(w=>rest.includes(FOLD(w).replace(/[^a-z0-9'-]/g,""))).join(" "):seg;
    const r=tr(keep||seg);if(r.source!=="vide")source=source==="vide"||source==="anglais"?r.source:source;
    if(!r.text)continue;
    r.text=r.text.replace(/\bin (?!(?:the|a|an|his|her)\b)((?:[a-z-]+ ){0,3}(?:gown|dress|suit|tuxedo|jacket|coat|sweater|shirt|blouse|uniform|kimono|robe|outfit))\b/i,(m,x)=>"wearing "+(/^[aeiou]/i.test(x)?"an ":"a ")+x);
    if(FEATURES[0][2].test(" "+FOLD(keep)+" "))parts.hair.push(r.text);
    else if(!parts.person.length&&/\b(man|woman|men|women|boy|girl|child|person|grandmother|grandfather|couple|family|senior|teenager|baby|lady|gentleman|mother|father|-year-old)\b/i.test(r.text))parts.person.push(r.text);
    else parts.other.push(r.text);
   }
  }
 }
 if(gazeDrop.length)notes.push({type:"priorite",text:"Yeux fermés : « "+gazeDrop.join(" », « ")+" » retiré (regard et yeux fermés sont incompatibles)."});
 // 2.2 — contradictions involontaires sur la coiffure (signalées, jamais corrigées en silence).
 if(hairText==="lock"&&/\b(crete|iroquoise|mohawk)\b/.test(FOLD(text)))notes.push({type:"conflit",text:"⚠ Contradiction possible : ta description parle à la fois d’une mèche unique et d’une crête. Une crête est une bande de cheveux du front à la nuque ; une mèche unique est isolée. Précise ton choix."});
 else if(hairText==="mohawk"&&menus.hair==="Crâne rasé + mèche unique")notes.push({type:"conflit",text:"⚠ Contradiction possible : la description demande une crête, le menu une mèche unique. Ta description est prioritaire (crête)."});
 else if(hairText==="lock"&&/^Crête/.test(menus.hair||""))notes.push({type:"conflit",text:"⚠ Contradiction possible : la description demande une mèche unique, le menu une crête. Ta description est prioritaire (mèche unique)."});
 if(!hairText&&hairMenu.lock&&hairMenu.ignored.length)notes.push({type:"conflit",text:"Crâne rasé + mèche unique : « "+hairMenu.ignored.join(" », « ")+" » ne s’applique pas (le reste du crâne est rasé). Choisis la couleur dans « Couleur de la mèche »."});
 if(!hairText&&BALD(menus.hair)&&(!EMPTY(menus.hairColor)||!EMPTY(menus.hairTexture)))notes.push({type:"conflit",text:"⚠ Contradiction possible : crâne chauve avec une couleur ou une texture de cheveux. Ces menus sont ignorés."});
 if(hairText&&!EMPTY(menus.hair)&&hairMenu.parts.length)notes.push({type:"priorite",text:"Ta description précise la coiffure : les menus « Coiffure » sont ignorés."});
 // 2.2 — demandes artistiques complexes : leurs éléments clés sont protégés (contrôle final et reformulation Ollama).
 for(const o of parts.other){const m=o.match(ART_RE);if(m)for(const k of m)must.add(k.toLowerCase())}
 const hairEN=parts.hair.length?parts.hair.join(", "):hairText?"":hairMenu.en;
 for(const k of hairMenu.mustKeep)if(!parts.hair.length&&!hairText)must.add(k);
 // 4. Noir et blanc + couleurs demandées → couleur sélective (jamais de suppression silencieuse).
 const presetMono=/black and white|monochrome/i.test(s.signature||"");
 const mono=eff("primary")==="Monochrome"||presetMono||!!s.artMonochrome;
 const splash=s.splash||{};const zones=(splash.enabled?splash.zones||[]:[]).filter(z=>z&&z.zone);
 const closed=eff("eyes")==="Fermés"&&!s.identity;
 const ap=oriaAppearance(menus,{reference:s.reference,identity:s.identity,closed,text,eyeText:requests.some(r=>r.zone==="eyes")});
 if(s.reference&&menus.origin&&menus.origin!=="Libre")notes.push({type:"auto",text:"Photo de référence : le choix d’origine est ignoré ; l’identité et le teint sont conservés."});
 if(closed&&((menus.eyeColor&&menus.eyeColor!=="Préserver")||zones.some(z=>z.zone==="eyes")))notes.push({type:"conflit",text:"Yeux fermés : les iris ne sont pas visibles. La couleur des yeux n'est pas appliquée ; la pose reste inchangée."});
 if(ap.explicitEye&&menus.eyeColor&&menus.eyeColor!=="Préserver")notes.push({type:"priorite",text:"La couleur des yeux écrite dans ta description prime sur le menu."});
 if(ap.explicitOrigin&&menus.origin&&menus.origin!=="Libre"&&!s.reference)notes.push({type:"priorite",text:"L’origine écrite dans ta description prime sur le menu."});
 if(ap.explicitSkin&&menus.skinFinish&&menus.skinFinish!=="Libre")notes.push({type:"priorite",text:"La finition de peau écrite dans ta description prime sur le menu."});
 // 2.2 — âge du sujet fictif.
 const age=oriaAge(menus,text,{reference:s.reference,identity:s.identity});for(const n of age.notes)notes.push(n);
 if(age.minor&&ap.finish&&!["Hydratée / fraîche","Mate","Texturée / pores visibles"].includes(menus.skinFinish)){notes.push({type:"conflit",text:"Sujet mineur : la finition « "+menus.skinFinish+" » n’est pas appliquée (finitions naturelles uniquement)."});ap.finish=""}
 // 2.2 — intensités de la finition de peau et des iris.
 const skinInt=SKIN_INTENSITY[menus.skinIntensity]||"",eyeInt=EYE_INTENSITY[menus.eyeIntensity]||"";
 if(skinInt&&ap.finish)ap.finish=skinInt+" "+ap.finish;else if(skinInt&&!ap.finish&&!ap.explicitSkin&&!s.identity)notes.push({type:"conflit",text:"Intensité de finition choisie sans finition de peau : elle n’a aucun effet."});
 ap.eyeShown=eyeInt&&ap.eye?eyeInt+" "+ap.eye:ap.eye;if(eyeInt&&ap.eye){}else if(eyeInt&&!ap.eye&&!closed&&!s.identity)notes.push({type:"conflit",text:"Intensité des iris choisie sans couleur d’iris : elle n’a aucun effet."});
 const chromatic=requests.filter(r=>r.color.chromatic&&!(closed&&r.zone==="eyes"));
 if(ap.eye)chromatic.push({zone:"eyes",zoneFR:"iris",item:"irises",color:{en:ap.eye,fr:menus.eyeColor,hex:ap.hex,chromatic:true},menuEye:true});
 if(!parts.hair.length&&!hairText&&hairMenu.chromatic)chromatic.push({zone:"hair",zoneFR:"cheveux",item:"hair",color:{en:hairMenu.color?.en||"colored",chromatic:true},menu:true});
 let selective=[],monoNote=null;
 const zoneName={hair:"hair",eyes:"eyes",lips:"lips",clothing:"clothing",accessory:"accessory",background:"background",custom:"object"};
 if(zones.length){
  for(const z of zones){if(closed&&z.zone==="eyes")continue;const name=z.zone==="custom"?(V.oriaTranslateFR(z.label||"").text||"selected object"):z.zone==="clothing"&&z.label?V.oriaTranslateFR(z.label).text:zoneName[z.zone];const col=z.mode==="color"?oriaColorName(z.hex).en:"";selective.push({zone:z.zone,name,colorEN:col,hex:z.hex,level:LEVEL(Number(z.intensity??80)),keepOriginal:z.mode!=="color"})}
 }
 if((mono||zones.length)&&chromatic.length){
  if(splash.auto===false&&!zones.length){monoNote={type:"auto",text:"Tout en noir et blanc demandé : les couleurs ("+chromatic.map(c=>c.zoneFR+" "+c.color.fr).join(", ")+") seront rendues en nuances de gris."}}
  else for(const c of chromatic){if(selective.some(x=>x.zone===c.zone))continue;const nm=c.menuEye?"irises":c.zone==="hair"?((/(lock of hair|mohawk|dreadlocks|braids|bun|ponytail|highlights|fringe|bangs)/.exec(hairEN||c.item||"")||["hair"])[0]):c.zone==="clothing"||c.zone==="accessory"?(V.oriaTranslateFR(c.item).text||zoneName[c.zone]):zoneName[c.zone];selective.push({zone:c.zone,name:nm,colorEN:c.color.en,hex:c.color.hex,level:c.menuEye?({"Douce":"subtle muted","Vive":"vivid saturated","Lumineuse":"luminous bright"}[menus.eyeIntensity]||"natural"):"vivid saturated",auto:true})}
 }
 if(ap.eye&&selective.some(x=>x.zone==="eyes"&&!x.auto))notes.push({type:"auto",text:"La zone Yeux réglée dans Color Splash est prioritaire sur le menu des iris."});
 const autoSel=selective.filter(x=>x.auto);
 if(autoSel.length)notes.push({type:"auto",text:"Noir et blanc + couleur demandée : couleur sélective appliquée automatiquement ("+autoSel.map(x=>x.name+" "+(x.colorEN||"")).join(", ")+"). Le reste de l'image reste en noir et blanc. Affinable dans Color Splash.",splash:autoSel.map(x=>({zone:x.zone,colorEN:x.colorEN,hex:x.hex}))});
 if(monoNote)notes.push(monoNote);
 for(const x of selective){if(x.colorEN)must.add(x.colorEN.split(" ").pop());}
 if(selective.length)must.add("selective color");
 // 5. Sections en anglais.
 const ref=!!s.reference;
 const skipGaze=closed||eff("gaze")==="Libre";
 const pose=["head","eyes","orientation","gaze","body","mouth","expression"].filter(id=>!(id==="gaze"&&skipGaze)&&!(id==="expression"&&eff("mouth")==="Fermée"&&["Joyeuse","Sourire discret"].includes(eff("expression")))).map(id=>EMPTY(eff(id))?"":en(id,eff(id))).filter(Boolean);
 if(closed)must.add("closed");
 if(eff("head")==="Tête basse")must.add("bowed");
 const frame=EMPTY(eff("frame"))?"":en("frame",eff("frame"));if(eff("frame")==="Plein pied")must.add("full-length");
 const camera=EMPTY(eff("camera"))?"":en("camera",eff("camera"));
 const lens=[en("lens",menus.lens),en("aperture",menus.aperture)].filter(Boolean).join(", ");
 const place=en("place",menus.place),light=en("light",menus.light);
 const colorsLight=mono||selective.length?"":[en("primary",menus.primary),menus.secondary&&menus.secondary!==menus.primary?en("secondary",menus.secondary):""].filter(Boolean).join(" with ");
 const effects=[en("effect",menus.effect),menus.effect2!==menus.effect?en("effect2",menus.effect2):""].filter(Boolean).filter(x=>!(mono||selective.length)||!/\b(color|colour|teal|orange|neon|glow)\b/i.test(x));
 if((mono||selective.length)&&(!["Neutre","Monochrome",""].includes(menus.primary||"")||!["Aucune","Neutre",""].includes(menus.secondary||"")))notes.push({type:"conflit",text:"Noir et blanc : les lumières colorées des menus (« "+[menus.primary,menus.secondary].filter(x=>x&&!["Neutre","Monochrome","Aucune"].includes(x)).join(" », « ")+" ») ne sont pas transmises."});
 const droppedFx=[en("effect",menus.effect),en("effect2",menus.effect2)].filter(x=>x&&(mono||selective.length)&&/\b(color|colour|teal|orange|neon|glow)\b/i.test(x));
 if(droppedFx.length)notes.push({type:"conflit",text:"Noir et blanc : "+droppedFx.length+" effet(s) coloré(s) des menus non transmis."});
 const skin=[en("skin",menus.skin),ap.finish].filter(Boolean).join(", ");
 const appearance=[ap.origin?"fictional subject of "+ap.origin:"",ap.eye&&!selective.some(x=>x.zone==="eyes")&&!mono?ap.eyeShown+" irises, preserve eye shape":"",ap.finish].filter(Boolean);
 if(ap.origin)must.add(ap.origin);
 if(ap.eye&&!mono&&!selective.some(x=>x.zone==="eyes"))must.add(ap.eyeShown+" irises");
 if(ap.finish)must.add(ap.finish);
 let signature=String(s.signature||"");
 if(mono||selective.length)signature=signature.replace(/[^.]*\b(amber|golden|blue glow|warm|teal|orange|magenta|cyan|colou?r(ed|ful)?|neon)\b[^.]*\.?/gi,"").trim();
 const excl=V.oriaExclusions(text);
 // Couleur
 let colorLine="";
 if(selective.length){const plural=n=>n!=="lock of hair"&&(/s$|hair$/.test(n)&&n!=="hair"||/eyes|lips/.test(n));
  const desc=selective.map(x=>{const v=x.keepOriginal?"natural color":(/^(vivid|deep|pastel|muted|bright|metallic|electric|neon)\b/.test(x.colorEN)?x.colorEN:(x.level==="natural"?"":x.level==="subtle muted"?"muted ":x.level==="luminous bright"?"luminous bright ":"vivid ")+x.colorEN)+" color";return "the "+x.name+" "+(plural(x.name)?"keep their ":"keeps its ")+v.trim()});
  colorLine="Black-and-white photograph with selective color: the whole image is monochrome greyscale, only "+joinList(desc)+"."+(selective.some(x=>x.name==="irises")?" Color only the irises; keep the pupils, sclera and eyelids monochrome.":"");
 }else if(mono)colorLine="Black-and-white photograph, rich monochrome tonal range, deep blacks and clean highlights.";
 // Sujet
 const art=x=>!x||/^(a|an|the|his|her|their|two|three|four|several|\d+ )\b/i.test(x)||/^(\w+ )?(men|women|people|children|family|couple)\b/i.test(x)&&!/^a /i.test(x)?x:(/^[aeiou]/i.test(x)&&!/^(one|uni|eu)/i.test(x)?"an ":"a ")+x;
 if(age.phrase&&parts.person[0]&&!/\b\d+-year-old|\b(infant|baby|toddler|child|teenage|teenager|elderly|middle-aged)\b/i.test(parts.person[0]))parts.person[0]=age.phrase+" "+parts.person[0].replace(/^(a|an|the)\s+/i,"");
 if(age.phrase&&/\d/.test(age.phrase))must.add(age.phrase);
 const subjectCore=parts.person[0]?(source==="ollama"?parts.person[0]:art(parts.person[0])):(ref?"":age.phrase?art(/\d|newborn/.test(age.phrase)?age.phrase+" "+age.noun:age.noun):!(hairEN||parts.other.length)?"":"a person");
 const hairArt=h=>/^(a|an|the)\b/i.test(h)||!/\b(mohawk|haircut|bun|fade|bob|head|ponytail)\b/.test(h)?h:art(h);
 const subjectBits=[subjectCore];
 if(hairEN)subjectBits.push((subjectCore?"with ":"")+hairArt(hairEN));
 const wear=x=>source!=="ollama"&&/\b(sweater|shirt|jacket|dress|gown|coat|suit|scarf|tie|skirt|hoodie|vest|t-shirt|turtleneck|blouse|kimono|outfit|uniform|jeans|trousers)\b/i.test(x)&&!/^(wearing|dressed|in |holding|with )/i.test(x)?"wearing "+art(x):x;
 const subject=[subjectBits.filter(Boolean).join(" "),...parts.other.map(wear),...appearance.filter(x=>x!==ap.finish)].filter(Boolean).join(", ");
 const ratio=s.size?.ratio||menus.ratio||"";const orient=ratio&&ratio.includes(":")?(()=>{const [a,b]=ratio.split(":").map(Number);return a>b?"horizontal":a<b?"vertical":"square"})():"";
 const format=ratio?orient+" "+ratio+" composition":"";
 const task=s.task||null;
 const finish=task?.finish||(fam==="krea2"?"Fine-art editorial portrait photography, coherent light, sharp focus on the eyes, natural skin texture.":"High-quality realistic photography, accurate anatomy, natural skin details, professional rendering.");
 const lead=s.identity?"Identity-style portrait: perfectly frontal face, eyes open, direct gaze, closed mouth, neutral expression, uniform shadow-free lighting, plain light grey background, natural skin color.":
  ref?"Use the reference photo: keep exactly the same person, identical face, facial structure, skin tone, age and distinctive features.":"Original photorealistic portrait photograph.";
 const withoutLine=excl.length&&(!s.hasNegative||fam==="flux"||fam==="krea2")?"No "+excl.join(", no ")+".":"";
 let positive,negative="";
 if(fam==="tags"){
  const w=(t,k)=>t?"("+t+":"+k+")":"";
  const tags=[ref?"same person as reference photo, identical face":"photorealistic portrait photo",
   subject?w(subject,1.15):"",
   ...(selective.length?["(selective color:1.3)","(monochrome background:1.1)",...selective.map(x=>w(x.keepOriginal?x.name+" in natural color":x.colorEN+" "+x.name,1.3)),colorLine]:mono?["(black and white photo:1.2)","monochrome"]:[]),
   ...pose.map(p=>/closed|bowed/.test(p)?w(p,1.2):p),frame,camera,format,place,light,colorsLight,lens,...effects,skin,
   ...(signature?signature.split(/[.;]\s*/).filter(Boolean).slice(0,3):[]),
   task?.text||"","highly detailed, sharp focus, natural skin texture, professional photography"].filter(Boolean);
  positive=tags.join(", ").replace(/\.\s*,/g,",").replace(/\s+/g," ");
 }else if(fam==="edit"&&ref){
  positive=[lead,task?.text?sentence(task.text):"",[subjectCore,...parts.other].filter(x=>x&&x!=="a person").length?sentence("Subject: "+[subjectCore,...parts.other].filter(x=>x&&x!=="a person").join(", ")):"",sentence(appearance.filter(x=>x!==ap.finish).join(", ")),ap.finish?sentence("Adjust only the skin finish: "+ap.finish):"",hairEN?sentence("Change the hairstyle to "+hairEN):"",colorLine,pose.length?sentence("Set the pose: "+pose.join(", ")):"",sentence([frame,camera,format].filter(Boolean).join(", ")),sentence([place,light,colorsLight].filter(Boolean).join(", ")),withoutLine,"Do not change the person's identity or facial features.",finish].filter(Boolean).join(" ");
 }else{
  positive=[lead,task?.text?sentence(task.text):"",sentence(subject),colorLine,pose.length?sentence(pose.join(", ")):"",sentence([frame,camera,format].filter(Boolean).join(", ")),sentence([place,light,colorsLight].filter(Boolean).join(", ")),sentence([lens,...effects,skin].filter(Boolean).join(", ")),signature?sentence(signature).replace(/([.!?])\s+([a-z])/g,(m,a,b)=>a+" "+b.toUpperCase()):"",withoutLine,finish].filter(Boolean).join(" ");
 }
 positive=positive.replace(/\.\s*\./g,".").replace(/\s+/g," ").trim();
 // 6. Négatif (seulement si le workflow possède un nœud négatif).
 const negTerms=[...excl];
 const poseNeg=root.oriaPoseNegative?root.oriaPoseNegative({eyes:eff("eyes"),head:eff("head"),mouth:eff("mouth")},false):"";if(poseNeg)negTerms.push(poseNeg);
 if(!closed&&!s.identity)negTerms.push("asymmetrical pupils, crossed eyes");
 if(selective.length)negTerms.push("fully colored photo, color bleeding, colored skin, sepia"+(selective.some(x=>x.zone==="background")?"":", colored background"));
 else if(mono)negTerms.push("color, colorful, saturated colors, sepia tint");
 if(!hairText&&hairMenu.negative&&!parts.hair.length)negTerms.push(hairMenu.negative);
 if(fam==="tags")negTerms.push("cartoon, painting, 3d render, plastic skin, deformed hands, extra fingers");
 negTerms.push("distorted facial anatomy, waxy skin, excessive skin smoothing, low detail, compression artifacts, unwanted text, watermark");
 // Une couleur demandée ne doit jamais se retrouver dans le négatif.
 const keepColors=selective.map(x=>x.colorEN).filter(Boolean);
 negative=[...new Set(negTerms.join(", ").split(/,\s*/))].filter(t=>t&&!keepColors.some(c=>t.includes(c))).join(", ");
 if(!s.hasNegative&&negTerms.length&&fam==="tags")notes.push({type:"auto",text:"Le workflow n'a pas de nœud négatif : les exclusions sont écrites dans le prompt positif."});
 // 7. Vérification : chaque élément essentiel demandé est bien présent.
 const low=positive.toLowerCase(),missing=[...must].filter(m=>!low.includes(m.toLowerCase()));
 if(missing.length){positive+=" Essential details: "+missing.join(", ")+".";}
 const unknown=[...parts.unknown];
 return {positive,negative,notes,family:fam,source,unknown,partial:unknown.length>0,selective,mono,mustKeep:[...must],overrides:ov,exclusions:excl,hairEN,subject,sections:{lead,subject,colorLine,pose,frame,camera,format,place,light,colorsLight,lens,effects,skin,appearance,signature,finish}};
}

// Vérifie qu'un prompt réécrit (Ollama) conserve les éléments essentiels ; complète sinon.
// Contrôle après reformulation : tout élément essentiel perdu est réintroduit (la couleur sélective par sa phrase complète).
function oriaEnsureKept(text,mustKeep,colorLine){
 let out=String(text||"").trim();const low=out.toLowerCase();let missing=(mustKeep||[]).filter(m=>!low.includes(String(m).toLowerCase()));
 if(colorLine&&!low.includes(colorLine.toLowerCase())){out=out.replace(/([^.])$/,"$1.")+" "+colorLine;const l2=out.toLowerCase();missing=missing.filter(m=>!l2.includes(String(m).toLowerCase()));return {text:missing.length?out+" Essential details: "+missing.join(", ")+".":out,missing:[...new Set([...(mustKeep||[]).filter(m=>!low.includes(String(m).toLowerCase()))])]}}
 return {text:missing.length?out.replace(/([^.])$/,"$1.")+" Essential details: "+missing.join(", ")+".":out,missing};
}
// Consigne envoyée au modèle de langage local (niveau « Intelligent »).
function oriaRewriteBrief(built,model){
 const style={tags:"comma-separated weighted keywords for SDXL/RealVisXL, most important first, keep (term:1.2) weights",edit:"a clear edit instruction for Qwen Image Edit that starts by preserving the identity of the person in the reference photo",krea2:"natural, concise, vivid English sentences for Krea2",flux:"natural flowing English sentences for FLUX",generic:"natural English sentences"}[built.family];
 return {system:"You are a professional photography prompt writer. Rewrite the DRAFT into one polished English image-generation prompt written as "+style+". Rules: keep every fact of the draft; the user's explicit requests have priority over style presets; never remove or contradict a requested feature, color, pose, eye state or framing; keep selective-color instructions exactly; do not invent people, objects or text; no explanations, no quotes, no markdown. Output only the prompt.",
  prompt:"DRAFT:\n"+built.positive+"\n\nESSENTIAL (must appear): "+(built.mustKeep.join(", ")||"none")+"\nTARGET MODEL: "+model};
}

const api={ORIA_APPEARANCE:{ORIGINS,EYE_COLORS,SKIN_FINISH,AGE_GROUPS,SKIN_INTENSITY,EYE_INTENSITY},oriaAppearance,oriaAge,oriaBuildPrompt,oriaHairSpec,oriaColorName,oriaColorRequests,oriaFamily,oriaEnsureKept,oriaRewriteBrief,ORIA_HAIR:{HAIR_STYLE,HAIR_TEXTURE,HAIR_COLOR,HAIR_HIGHLIGHT,HAIR_OMBRE,LOCK_POS,LOCK_LEN}};
Object.assign(root,api);
if(typeof module!=="undefined")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
