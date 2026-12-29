"use strict";
// Migration non destructive : au tout premier lancement de la 2.0, copie de toutes les données 1.9 (clés "oria.*")
// avant la moindre écriture. Rien n'est effacé ; les clés de la 1.9 gardent leur nom et leur format.
(()=>{try{if(typeof localStorage==="undefined"||localStorage.getItem("oria.backupV19")||localStorage.getItem("oria.v2PromptMigrated"))return;
 const keys={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("oria."))keys[k]=localStorage.getItem(k)}
 if(!Object.keys(keys).length)return;const meta={from:"1.9",date:new Date().toISOString(),keys};
 try{localStorage.setItem("oria.backupV19",JSON.stringify(meta))}catch{const lite={...meta,keys:{...keys},skipped:["oria.workflowLibrary"]};delete lite.keys["oria.workflowLibrary"];try{localStorage.setItem("oria.backupV19",JSON.stringify(lite))}catch{}}
}catch{}})();
// 2.1 : même principe au premier lancement de la 2.1 sur un profil 2.0 (copie « oria.backupV20 »).
(()=>{try{if(typeof localStorage==="undefined"||!localStorage.getItem("oria.v2PromptMigrated")||localStorage.getItem("oria.backupV20")||localStorage.getItem("oria.v21Migrated"))return;
 const keys={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("oria.")&&!/^oria\.backupV(19|20)$/.test(k))keys[k]=localStorage.getItem(k)}
 const meta={from:"2.0",date:new Date().toISOString(),keys};
 try{localStorage.setItem("oria.backupV20",JSON.stringify(meta))}catch{const lite={...meta,keys:{...keys},skipped:["oria.workflowLibrary"]};delete lite.keys["oria.workflowLibrary"];try{localStorage.setItem("oria.backupV20",JSON.stringify(lite))}catch{}}
 localStorage.setItem("oria.v21Migrated","true");
}catch{}})();
// 2.2 : copie « oria.backupV21 » de l'état 2.1 / 2.1 PLUS au premier lancement de la 2.2 (avant toute écriture).
(()=>{try{if(typeof localStorage==="undefined"||!localStorage.getItem("oria.v21Migrated")||localStorage.getItem("oria.backupV21")||localStorage.getItem("oria.v22Migrated"))return;
 const keys={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("oria.")&&!/^oria\.backupV(19|20|21)$/.test(k))keys[k]=localStorage.getItem(k)}
 const meta={from:"2.1",date:new Date().toISOString(),keys};
 try{localStorage.setItem("oria.backupV21",JSON.stringify(meta))}catch{const lite={...meta,keys:{...keys},skipped:["oria.workflowLibrary"]};delete lite.keys["oria.workflowLibrary"];try{localStorage.setItem("oria.backupV21",JSON.stringify(lite))}catch{}}
 localStorage.setItem("oria.v22Migrated","true");
}catch{}})();
// ORIA Portrait Studio 2.0 — assistant de prompts (fonctions pures, testables sans navigateur).
// 1) Traduction FR → EN par DICTIONNAIRE de mots-clés : partielle, jamais présentée comme complète.
// 2) Détection des intentions explicites du texte libre (priorité à l'utilisateur sur les menus).
// 3) Conseils selon le modèle choisi.

const ORIA_FOLD = s => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[’`]/g, "'");

// Expressions de plusieurs mots (prioritaires, la plus longue d'abord). Clés sans accents.
const ORIA_FR_PHRASES = {
 "noir et blanc":"black and white","noir & blanc":"black and white","yeux fermes":"eyes closed","yeux clos":"eyes closed","paupieres fermees":"closed eyelids",
 "yeux ouverts":"eyes open","yeux mi-clos":"half-closed eyes","regard camera":"looking at the camera","regarde l'objectif":"looking into the camera","regardant l'objectif":"looking into the camera",
 "regarde la camera":"looking at the camera","regardant la camera":"looking at the camera","regard vers le bas":"looking downward","regard vers le haut":"looking upward","regard au loin":"gazing into the distance",
 "tete baissee":"head bowed","tete basse":"head bowed","tete levee":"head raised","tete penchee":"head tilted","de profil":"in profile","de face":"facing the camera","de trois quarts":"three-quarter view","de dos":"seen from behind",
 "taches de rousseur":"freckles","queue de cheval":"ponytail","boucles d'oreilles":"earrings","coucher de soleil":"sunset","lever de soleil":"sunrise","lever du soleil":"sunrise","heure doree":"golden hour",
 "plein pied":"full-length","en pied":"full-length","gros plan":"close-up","tres gros plan":"extreme close-up","plan taille":"waist-up shot","plan americain":"medium-long shot","plan large":"wide shot","portrait buste":"chest-up portrait",
 "tete et epaules":"head and shoulders","grand sourire":"broad smile","leger sourire":"subtle smile","petit sourire":"slight smile","bouche fermee":"closed mouth","bouche entrouverte":"slightly parted lips","levres entrouvertes":"slightly parted lips",
 "fond noir":"black background","fond blanc":"white background","fond gris":"grey background","fond uni":"plain background","lumiere douce":"soft light","lumiere naturelle":"natural light","lumiere chaude":"warm light","lumiere froide":"cool light",
 "lumiere douce de fenetre":"soft window light","lumiere de la fenetre":"window light","tasse de the":"cup of tea","tasse de cafe":"cup of coffee","verre de vin":"glass of wine","contre-jour":"backlighting","contre jour":"backlighting","lumiere de fenetre":"window light","a la bougie":"candlelit","personne agee":"elderly person","vieil homme":"old man","vieille femme":"old woman","grand-mere":"grandmother","grand-pere":"grandfather",
 "petite fille":"little girl","petit garcon":"little boy","jeune homme":"young man","jeune femme":"young woman","cheveux poivre et sel":"salt-and-pepper hair","poivre et sel":"salt-and-pepper","t-shirt":"t-shirt","tee-shirt":"t-shirt",
 "photo ancienne":"old photograph","vieille photo":"old photograph","en studio":"in a studio","a l'exterieur":"outdoors","en exterieur":"outdoors","a l'interieur":"indoors","en interieur":"indoors","au bord de la mer":"by the sea","sous la pluie":"in the rain",
 "dans la neige":"in the snow","de nuit":"at night","la nuit":"at night","en ville":"in the city","bras croises":"arms crossed","mains jointes":"hands clasped","les mains":"hands","pull en laine":"wool sweater","costume sombre":"dark suit"
 // 2.1 : coiffures, vêtements, maquillage, accessoires, lieux et objets fréquents.
 ,"regard vers l'objectif":"looking into the camera","regard vers la camera":"looking into the camera","regard camera":"looking into the camera","regarde l'objectif":"looking into the camera","regarde la camera":"looking into the camera","regard au loin":"gazing into the distance","meche unique":"single isolated lock of hair","une seule meche":"a single isolated lock of hair","crane rase":"clean-shaven head","double exposition":"double exposure","feuille d'or":"gold leaf","feuilles d'or":"gold leaf","fumee coloree":"colored smoke","poudre holi":"holi powder","peinture sur le visage":"face paint","maquillage artistique":"artistic face paint","eclaboussures de peinture":"paint splashes","metal liquide":"liquid metal","peinture lumineuse":"light painting","couronne de fleurs":"flower crown","taches de rousseur":"freckles","sous l'eau":"underwater","en levitation":"levitating","bulles de savon":"soap bubbles","effet miroir":"mirror effect","lumiere neon":"neon light","vitrail":"stained glass","papillons":"butterflies","plumes":"feathers","petales":"petals","paillettes":"glitter","hologramme":"hologram","holographique":"holographic","prisme":"prism","fractale":"fractal","surrealiste":"surreal","encre":"ink","aquarelle":"watercolor","origami":"origami","flammes":"flames","givre":"frost","flocons de neige":"snowflakes","cicatrice":"scar","tatouages":"tattoos","tatouage":"tattoo","vitiligo":"vitiligo","silhouette":"silhouette","reflets":"reflections","crete courte":"short mohawk","crete longue":"long mohawk","crete iroquoise":"mohawk","cheveux rases":"shaved hair","crane rase":"shaved head","crane chauve":"bald head","rase sur les cotes":"shaved on the sides","coupe degradee":"fade haircut","degrade americain":"skin fade","coupe asymetrique":"asymmetrical haircut","coupe au bol":"bowl cut","cheveux mi-longs":"shoulder-length hair","mi-longs":"A:shoulder-length","carre plongeant":"angled bob","coupe courte":"short haircut","chignon bas":"low bun","chignon haut":"high bun","raie sur le cote":"side part","raie au milieu":"center part","meches blondes":"blond highlights","rouge a levres":"lipstick","fard a paupieres":"eyeshadow","trait d'eye-liner":"eyeliner","barbe de trois jours":"stubble","barbe courte":"short beard","barbe longue":"long beard","lunettes de soleil":"sunglasses","lunettes rondes":"round glasses","veste en cuir":"leather jacket","blouson en cuir":"leather jacket","chemise blanche":"white shirt","robe de soiree":"evening gown","col roule":"turtleneck","pull a col roule":"turtleneck sweater","noeud papillon":"bow tie","chapeau de paille":"straw hat","boucle d'oreille":"earring","collier de perles":"pearl necklace","bord de mer":"seaside","champ de lavande":"lavender field","champ de ble":"wheat field","rue pavee":"cobblestone street","toit d'immeuble":"rooftop","fond colore":"colored background","fond de studio":"studio backdrop","lumiere tamisee":"dim light","lumiere doree":"golden light","en noir et blanc":"in black and white","couleur selective":"selective color","seul les yeux":"only the eyes","seuls les yeux":"only the eyes","peau mate":"olive skin","peau claire":"fair skin","peau foncee":"dark skin","peau noire":"dark skin","yeux verts":"green eyes","yeux bleus":"blue eyes","yeux marron":"brown eyes","yeux noisette":"hazel eyes","yeux gris":"grey eyes","yeux ambre":"amber eyes","yeux marron":"brown eyes","yeux noisette":"hazel eyes","peau humide":"dewy damp skin","peau mouillee":"wet skin","peau huilee":"light oil sheen on skin","fini mat":"matte skin finish","peau hydratee":"hydrated skin","peau satinee":"satin skin finish","gouttes d'eau":"water droplets","origine africaine":"African heritage","origine europeenne":"European heritage","origine japonaise":"Japanese heritage","origine coreenne":"Korean heritage","origine chinoise":"Chinese heritage"
};
// Mots isolés : [traduction, type] — type N nom, A adjectif (placé avant le nom en anglais), X autre.
const ORIA_FR_WORDS = {
 homme:["man","N"],hommes:["men","N"],femme:["woman","N"],femmes:["women","N"],garcon:["boy","N"],fille:["girl","N"],enfant:["child","N"],enfants:["children","N"],bebe:["baby","N"],adolescent:["teenager","N"],adolescente:["teenage girl","N"],
 mere:["mother","N"],pere:["father","N"],couple:["couple","N"],famille:["family","N"],personne:["person","N"],senior:["senior","N"],soeur:["sister","N"],frere:["brother","N"],
 jeune:["young","A"],age:["elderly","A"],agee:["elderly","A"],ages:["elderly","A"],agees:["elderly","A"],mur:["mature","A"],mure:["mature","A"],
 cheveux:["hair","N"],barbe:["beard","N"],moustache:["moustache","N"],chignon:["bun","N"],tresses:["braids","N"],tresse:["braid","N"],frange:["bangs","N"],chauve:["bald","A"],
 frises:["curly","A"],frisee:["curly","A"],frisees:["curly","A"],boucles:["curly","A"],bouclee:["curly","A"],bouclees:["curly","A"],raides:["straight","A"],lisses:["sleek","A"],ondules:["wavy","A"],ondulee:["wavy","A"],ondulees:["wavy","A"],
 longs:["long","A"],longue:["long","A"],longues:["long","A"],long:["long","A"],courts:["short","A"],court:["short","A"],courte:["short","A"],courtes:["short","A"],"mi-longs":["shoulder-length","A"],attaches:["tied-back","A"],
 noir:["black","A"],noire:["black","A"],noirs:["black","A"],noires:["black","A"],blanc:["white","A"],blanche:["white","A"],blancs:["white","A"],blanches:["white","A"],gris:["grey","A"],grise:["grey","A"],grises:["grey","A"],
 brun:["brown","A"],brune:["brown","A"],bruns:["brown","A"],brunes:["brown","A"],chatain:["chestnut","A"],chatains:["chestnut","A"],blond:["blond","A"],blonde:["blonde","A"],blonds:["blond","A"],blondes:["blonde","A"],roux:["red","A"],rousse:["red-haired","A"],
 rouge:["red","A"],rouges:["red","A"],bleu:["blue","A"],bleue:["blue","A"],bleus:["blue","A"],bleues:["blue","A"],vert:["green","A"],verte:["green","A"],verts:["green","A"],vertes:["green","A"],jaune:["yellow","A"],jaunes:["yellow","A"],
 rose:["pink","A"],roses:["pink","A"],violet:["purple","A"],violette:["purple","A"],orange:["orange","A"],dore:["golden","A"],doree:["golden","A"],dores:["golden","A"],argente:["silver","A"],argentee:["silver","A"],beige:["beige","A"],marron:["brown","A"],
 clair:["light","A"],claire:["light","A"],clairs:["light","A"],fonce:["dark","A"],foncee:["dark","A"],fonces:["dark","A"],sombre:["dark","A"],sombres:["dark","A"],
 chemise:["shirt","N"],pull:["sweater","N"],veste:["jacket","N"],costume:["suit","N"],robe:["dress","N"],manteau:["coat","N"],chapeau:["hat","N"],casquette:["cap","N"],lunettes:["glasses","N"],echarpe:["scarf","N"],cravate:["tie","N"],
 bijoux:["jewelry","N"],collier:["necklace","N"],uniforme:["uniform","N"],jean:["jeans","N"],blouse:["blouse","N"],tablier:["apron","N"],foulard:["headscarf","N"],
 visage:["face","N"],yeux:["eyes","N"],oeil:["eye","N"],regard:["gaze","N"],sourire:["smile","N"],bouche:["mouth","N"],levres:["lips","N"],nez:["nose","N"],peau:["skin","N"],rides:["wrinkles","N"],joues:["cheeks","N"],front:["forehead","N"],
 menton:["chin","N"],sourcils:["eyebrows","N"],mains:["hands","N"],main:["hand","N"],bras:["arms","N"],epaules:["shoulders","N"],tete:["head","N"],corps:["body","N"],
 souriant:["smiling","A"],souriante:["smiling","A"],serieux:["serious","A"],serieuse:["serious","A"],triste:["sad","A"],heureux:["happy","A"],heureuse:["happy","A"],joyeux:["joyful","A"],joyeuse:["joyful","A"],calme:["calm","A"],
 pensif:["thoughtful","A"],pensive:["thoughtful","A"],reveur:["dreamy","A"],reveuse:["dreamy","A"],fier:["proud","A"],fiere:["proud","A"],timide:["shy","A"],confiant:["confident","A"],confiante:["confident","A"],serein:["serene","A"],sereine:["serene","A"],
 melancolique:["melancholic","A"],surpris:["surprised","A"],surprise:["surprised","A"],doux:["gentle","A"],douce:["soft","A"],tendre:["tender","A"],elegant:["elegant","A"],elegante:["elegant","A"],naturel:["natural","A"],naturelle:["natural","A"],
 realiste:["realistic","A"],ancien:["old","A"],ancienne:["old","A"],vintage:["vintage","A"],moderne:["modern","A"],cinematographique:["cinematic","A"],dramatique:["dramatic","A"],chaud:["warm","A"],chaude:["warm","A"],froid:["cold","A"],froide:["cold","A"],
 beau:["handsome","A"],belle:["beautiful","A"],petit:["small","A"],petite:["small","A"],grand:["tall","A"],grande:["tall","A"],mince:["slim","A"],barbu:["bearded","A"],
 fond:["background","N"],studio:["studio","N"],jardin:["garden","N"],plage:["beach","N"],foret:["forest","N"],ville:["city","N"],rue:["street","N"],mer:["sea","N"],montagne:["mountain","N"],neige:["snow","N"],pluie:["rain","N"],
 nuit:["night","N"],jour:["day","N"],bureau:["office","N"],cuisine:["kitchen","N"],salon:["living room","N"],cafe:["cafe","N"],bibliotheque:["library","N"],champ:["field","N"],fleurs:["flowers","N"],fleur:["flower","N"],arbre:["tree","N"],arbres:["trees","N"],
 lumiere:["light","N"],ombre:["shadow","N"],ombres:["shadows","N"],bougie:["candle","N"],fenetre:["window","N"],neon:["neon","A"],soleil:["sun","N"],
 tasse:["cup","N"],livre:["book","N"],chien:["dog","N"],chat:["cat","N"],guitare:["guitar","N"],fauteuil:["armchair","N"],canape:["sofa","N"],verre:["glass","N"],vin:["wine","N"],bouquet:["bouquet","N"],
 photo:["photo","N"],portrait:["portrait","N"],tableau:["painting","N"],peinture:["painting","N"],aquarelle:["watercolor","N"],dessin:["drawing","N"],
 debout:["standing","X"],assis:["seated","X"],assise:["seated","X"],allonge:["lying down","X"],allongee:["lying down","X"],tenant:["holding","X"],tient:["holding","X"],portant:["wearing","X"],porte:["wearing","X"],
 avec:["with","X"],et:["and","X"],sur:["on","X"],dans:["in","X"],en:["in","X"],sous:["under","X"],devant:["in front of","X"],derriere:["behind","X"],pres:["near","X"],entre:["between","X"],
 tres:["very","X"],legerement:["slightly","X"],un:["a","X"],une:["a","X"],le:["the","X"],la:["the","X"],les:["the","X"],"l'":["the","X"],au:["at the","X"],aux:["at the","X"],
 de:["","X"],du:["","X"],des:["","X"],"d'":["","X"],son:["his","X"],sa:["her","X"],ses:["their","X"],qui:["who","X"],est:["is","X"],"a":["has","X"],
 sans:["without","X"],pas:["no","X"],ni:["nor","X"],sourit:["smiling","X"],rit:["laughing","X"],riant:["laughing","X"],ferme:["closed","A"],fermes:["closed","A"],fermee:["closed","A"],fermees:["closed","A"],ouvert:["open","A"],ouverts:["open","A"]
};

// 2.1 : vocabulaire supplémentaire (fusionné dans le dictionnaire ci-dessus).
Object.assign(ORIA_FR_WORDS,{
 crete:["mohawk","N"],iroquoise:["mohawk","N"],rase:["shaved","A"],rases:["shaved","A"],rasee:["shaved","A"],chauve:["bald","A"],crane:["head","N"],dreadlocks:["dreadlocks","N"],dreads:["dreadlocks","N"],nattes:["braids","N"],natte:["braid","N"],afro:["afro","N"],carre:["bob haircut","N"],degrade:["fade","N"],asymetrique:["asymmetrical","A"],meches:["highlights","N"],meche:["strand","N"],coupe:["haircut","N"],coiffure:["hairstyle","N"],ondules:["wavy","A"],ondulee:["wavy","A"],ondulees:["wavy","A"],ondule:["wavy","A"],lisses:["straight","A"],lisse:["sleek","A"],crepus:["coily","A"],epais:["thick","A"],epaisse:["thick","A"],fins:["fine","A"],
 platine:["platinum","A"],roux:["copper-red","A"],rousse:["red-haired","A"],auburn:["auburn","A"],bordeaux:["burgundy","A"],turquoise:["turquoise","A"],fuchsia:["fuchsia","A"],mauve:["mauve","A"],argente:["silver","A"],argentes:["silver","A"],cuivre:["copper","A"],cuivres:["copper","A"],emeraude:["emerald","A"],marine:["navy","A"],pastel:["pastel","A"],vif:["vivid","A"],vive:["vivid","A"],vifs:["vivid","A"],fluo:["neon","A"],metallise:["metallic","A"],
 maquillage:["makeup","N"],levres:["lips","N"],iris:["irises","N"],cils:["eyelashes","N"],paupieres:["eyelids","N"],tatouage:["tattoo","N"],tatouages:["tattoos","N"],piercing:["piercing","N"],cicatrice:["scar","N"],grains:["freckles","N"],peau:["skin","N"],teint:["complexion","N"],rides:["wrinkles","N"],
 cravate:["tie","N"],echarpe:["scarf","N"],gilet:["vest","N"],blouson:["jacket","N"],sweat:["sweatshirt","N"],jupe:["skirt","N"],pantalon:["trousers","N"],baskets:["sneakers","N"],bottes:["boots","N"],gants:["gloves","N"],casquette:["cap","N"],beret:["beret","N"],kimono:["kimono","N"],tenue:["outfit","N"],cuir:["leather","N"],laine:["wool","N"],soie:["silk","N"],lin:["linen","N"],denim:["denim","N"],dentelle:["lace","N"],velours:["velvet","N"],
 bague:["ring","N"],montre:["watch","N"],sac:["bag","N"],parapluie:["umbrella","N"],ruban:["ribbon","N"],bandeau:["headband","N"],fleur:["flower","N"],fleurs:["flowers","N"],bouquet:["bouquet","N"],perles:["pearls","N"],
 mariee:["bride","N"],marie:["groom","N"],adolescent:["teenager","N"],adolescente:["teenage girl","N"],bebe:["baby","N"],musicien:["musician","N"],danseuse:["dancer","N"],danseur:["dancer","N"],artiste:["artist","N"],punk:["punk","A"],rock:["rock","A"],elegant:["elegant","A"],elegante:["elegant","A"],
 champ:["field","N"],lac:["lake","N"],mer:["sea","N"],neige:["snow","N"],pluie:["rain","N"],brume:["mist","N"],automne:["autumn","N"],hiver:["winter","N"],ete:["summer","N"],printemps:["spring","N"],atelier:["workshop","N"],scene:["stage","N"],concert:["concert","N"],
 nuance:["tone","N"],nuances:["tones","N"],couleur:["color","N"],couleurs:["colors","N"],seul:["only","X"],seule:["only","X"],seuls:["only","X"],seulement:["only","X"],uniquement:["only","X"],reste:["rest","N"],porte:["wearing","X"],portant:["wearing","X"],habille:["dressed in","X"],habillee:["dressed in","X"],vetu:["dressed in","X"],vetue:["dressed in","X"],tient:["holding","X"]
});
const ORIA_EN_HINT = /\b(the|with|and|wearing|woman|man|hair|eyes|portrait of|looking|smiling|background|light)\b/gi;
const ORIA_FR_HINT = /\b(le|la|les|une?|des|avec|et|cheveux|yeux|homme|femme|fond|lumiere|regard|tete)\b/gi;

function oriaTranslateFR(text){
 const src=String(text||"").trim();
 if(!src)return {text:"",source:"vide",unknown:[],partial:false};
 const folded=ORIA_FOLD(src);
 const en=(folded.match(ORIA_EN_HINT)||[]).length,fr=(folded.match(ORIA_FR_HINT)||[]).length;
 if(en>fr)return {text:src,source:"anglais",unknown:[],partial:false};
 const unknown=new Set();
 const segments=folded.split(/([,.;:!?\n]+)/);
 const origSegs=[];{let i=0;for(const seg of segments){origSegs.push(src.slice(i,i+seg.length));i+=seg.length}}
 const phrases=Object.keys(ORIA_FR_PHRASES).sort((a,b)=>b.length-a.length);
 const out=segments.map((seg,si)=>{
  if(/^[,.;:!?\n]+$/.test(seg))return seg.replace(/\n+/g,". ");
  let s=" "+seg.replace(/\b(\d+)\s*ans\b/g," \u0003$1-year-old\u0002 ")+" ";
  for(const p of phrases){const re=new RegExp("(^|[\\s'])"+p.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?=[\\s]|$)","g");s=s.replace(re,(m,pre)=>pre+"\u0001"+ORIA_FR_PHRASES[p]+"\u0002")}
  const toks=[];const re=/\u0003([^\u0002]*)\u0002|\u0001([^\u0002]*)\u0002|([a-z0-9-]+'?|')/g;let m;
  const orig=origSegs[si];
  while((m=re.exec(s))){
   if(m[1]!==undefined){toks.push({t:m[1],k:"A"});continue}
   if(m[2]!==undefined){toks.push(m[2].startsWith("A:")?{t:m[2].slice(2),k:"A"}:{t:m[2],k:"N"});continue}
   let w=m[3];if(!w)continue;
   if(/^(l|d|qu|j|n|s|c)'$/.test(w)){const e=ORIA_FR_WORDS[w];if(e&&e[0])toks.push({t:e[0],k:"X"});continue}
   const e=ORIA_FR_WORDS[w];
   if(e){if(e[0])toks.push({t:e[0],k:e[1]})}
   else if(/^\d+$/.test(w))toks.push({t:w,k:"X"});
   else{const mo=orig.match(new RegExp("[\\p{L}\\d'-]+","gu"))?.find(x=>ORIA_FOLD(x)===w)||w;unknown.add(mo);toks.push({t:mo,k:"U"})}
  }
  // Nom suivi d'adjectifs : en anglais les adjectifs passent devant le nom.
  for(let i=0;i<toks.length;i++){if(toks[i].k==="N"){let j=i+1;const adj=[];while(j<toks.length&&(toks[j].k==="A"||(toks[j].t==="and"&&toks[j+1]?.k==="A"))){if(toks[j].k==="A")adj.push(toks[j]);j++}if(adj.length){
   // Ordre anglais : longueur/taille, puis texture, puis couleur ; « short mohawk » + rouge → « short red mohawk ».
   const rank=t=>/^(short|long|tall|low|high|small|big|thick|fine|shoulder-length|little)$/.test(t)?0:/^(curly|wavy|straight|coily|sleek|tightly|shaved|bald)/.test(t)?1:/^(\d+-year-old|young|elderly|old|mature)/.test(t)?-1:2;
   adj.sort((a,b)=>rank(a.t)-rank(b.t));
   const n=toks[i],mm=/^(short|long|tall|low|high|small|big|thick|fine)\s+(.+)$/.exec(n.t);
   const repl=mm?[{t:mm[1],k:"A"},...adj,{t:mm[2],k:"n"}]:[...adj,{...n,k:"n"}];
   toks.splice(i,j-i,...repl);i+=repl.length-1}}}
  // Article "the" avant un nom générique en début de groupe : "a" est plus naturel dans un prompt.
  return toks.map(x=>x.t).join(" ").replace(/\b(a|the)\s+(a|the)\b/g,"$1").replace(/\ba ([aeiou])/g,"an $1").replace(/\s+/g," ").trim();
 });
 const textOut=out.join("").replace(/\s+([,.;:!?])/g,"$1").replace(/([,.;:!?])(?=\S)/g,"$1 ").replace(/\s+/g," ").trim();
 return {text:textOut,source:"dictionnaire",unknown:[...unknown],partial:unknown.size>0};
}

// Intentions explicites dans le texte libre (FR ou EN). La première règle qui trouve une
// formulation non niée gagne pour son champ. Les négations ("pas de sourire") sont ignorées.
const ORIA_TEXT_RULES = [
 ["eyes","Fermés","yeux fermés",/\b(yeux (completement |bien |doucement )?(fermes|clos)|paupieres (fermees|closes|baissees)|eyes? (are )?(fully )?closed|closed eyes)\b/],
 ["eyes","Mi-clos","yeux mi-clos",/\b(mi-clos|yeux a demi|half[- ]closed)\b/],
 ["eyes","Ouverts","yeux ouverts",/\b(yeux (grands )?ouverts|eyes? (wide )?open|open eyes)\b/],
 ["gaze","Objectif","regard vers l'objectif",/\b(regard(e|ant)? (vers |dans |droit dans )?(l'objectif|la camera|l'appareil|l'objectif)|regard camera|looking (directly )?(at|into) the (camera|lens)|eye contact)\b/],
 ["gaze","Vers le bas","regard vers le bas",/\b(regard(e|ant)? vers le bas|yeux baisses|looking down(ward)?)\b/],
 ["gaze","Vers le haut","regard vers le haut",/\b(regard(e|ant)? vers le (haut|ciel)|looking up(ward)?)\b/],
 ["gaze","Hors champ","regard hors champ",/\b(regard(e|ant)? (au loin|hors champ|ailleurs|sur le cote)|looking (away|off[- ]camera))\b/],
 ["head","Légèrement baissée","tête légèrement baissée",/\b(tete legerement (baissee|penchee)|menton legerement baisse|head slightly (bowed|lowered))\b/],
 ["head","Tête basse","tête basse",/\b(tete (basse|baissee|inclinee vers le bas)|head (bowed|down|lowered))\b/],
 ["head","Tête levée","tête levée",/\b(tete (levee|relevee)|menton (leve|releve)|head (raised|tilted up))\b/],
 ["mouth","Grand sourire","grand sourire",/\b(grand sourire|eclat de rire|rit|riant|rieuse|rieur|laughing|big smile|broad smile)\b/],
 ["mouth","Sourire léger","sourire",/\b((leger|petit|doux|discret) sourire|sourire|souriant|souriante|sourit|smil(e|es|ing))\b/],
 ["mouth","Fermée","bouche fermée",/\b(bouche fermee|levres (fermees|closes|serrees)|closed mouth|lips closed)\b/],
 ["mouth","Entrouverte","bouche entrouverte",/\b(bouche entrouverte|levres entrouvertes|parted lips)\b/],
 ["expression","Sérieuse","expression sérieuse",/\b(serieux|serieuse|grave|serious)\b/],
 ["expression","Mélancolique","expression mélancolique",/\b(triste|melancoli\w*|sad|melanchol\w*)\b/],
 ["expression","Paisible","expression paisible",/\b(paisible|apaise|apaisee|serein|sereine|peaceful|serene)\b/],
 ["frame","Plein pied","plein pied",/\b(plein pied|en pied|full[- ](body|length)|des pieds a la tete)\b/],
 ["frame","Très gros plan","très gros plan",/\b(tres gros plan|extreme close[- ]up)\b/],
 ["frame","Gros plan visage","gros plan",/\b(gros plan|close[- ]up)\b/],
 ["frame","Plan taille","plan taille",/\b(plan taille|mi-corps|jusqu'a la taille|waist[- ]up)\b/],
 ["frame","Plan américain","plan américain",/\b(plan americain|mi-cuisse)\b/],
 ["frame","Portrait buste","portrait buste",/\b(en buste|portrait buste|chest[- ]up)\b/],
 ["frame","Tête et épaules","tête et épaules",/\b(tete et epaules|head and shoulders)\b/],
 ["frame","Plan large","plan large",/\b(plan large|wide shot|environmental portrait)\b/],
 ["primary","Monochrome","noir et blanc",/\b(noir (et|&) blanc|monochrome|black (and|&) white|b&w)\b/],
 ["orientation","Profil droit","profil droit",/\b(profil droit|right profile)\b/],
 ["orientation","Profil gauche","profil",/\b(de profil|profil gauche|left profile|in profile|side profile)\b/],
 ["orientation","Trois quarts","trois quarts",/\b(trois[- ]quarts?|three[- ]quarter)\b/],
 ["body","Assis","assis",/\b(assis|assise|seated|sitting)\b/],
 ["body","Allongé","allongé",/\b(allonge|allongee|couche|couchee|lying)\b/],
 ["body","Dos à la caméra","de dos",/\b(de dos|from behind|back to the camera)\b/],
 ["body","Debout","debout",/\b(debout|standing)\b/]
];
const ORIA_FIELD_NAMES={eyes:"État des yeux",gaze:"Direction du regard",head:"Inclinaison de la tête",mouth:"Bouche",expression:"Expression",frame:"Cadrage",primary:"Lumière principale",orientation:"Orientation du visage",body:"Position du corps"};
function oriaNegated(text,index){return /(\b(pas|sans|jamais|ni|plus|aucun|aucune|no|not|without|never|non)\s+((de|d'|du|des|le|la|les|a|an|the|un|une|very|tres)\s+)*\S*\s*)$/.test(text.slice(Math.max(0,index-28),index))}
// menus : valeurs choisies dans les menus. Retourne les valeurs effectives et les explications.
function oriaResolve(text,menus){
 const t=" "+ORIA_FOLD(text||"")+" ";const ov={},notes=[],found={};
 for(const [field,value,label,re] of ORIA_TEXT_RULES){
  const g=new RegExp(re.source,"g");let m,hit=false;
  while((m=g.exec(t))){if(!oriaNegated(t,m.index+(m[0].match(/^\s*/)[0].length)))hit=true;if(hit)break}
  if(!hit)continue;
  if(found[field]&&found[field].value!==value){notes.push({type:"conflit",text:"Ta description contient deux indications différentes ("+found[field].label+" / "+label+") : « "+found[field].label+" » est retenu."});continue}
  if(found[field])continue;
  found[field]={value,label};ov[field]=value;
  if(menus&&menus[field]!==undefined&&menus[field]!==value&&!["Libre","Aucun","Aucune"].includes(menus[field]))notes.push({type:"priorite",text:"Ta description indique « "+label+" » : le menu « "+ORIA_FIELD_NAMES[field]+" : "+menus[field]+" » est ignoré."});
 }
 const eff=k=>ov[k]!==undefined?ov[k]:menus?.[k];
 // Cohérence : les yeux fermés priment sur toute direction du regard.
 if(eff("eyes")==="Fermés"&&eff("gaze")&&eff("gaze")!=="Libre"){if(found.gaze)notes.push({type:"conflit",text:"Yeux fermés et direction du regard sont incompatibles : les paupières fermées sont prioritaires, le regard est retiré."});else if(menus?.gaze!=="Libre")notes.push({type:"auto",text:"Yeux fermés : la direction du regard (« "+menus.gaze+" ») est retirée du prompt."});ov.gaze="Libre"}
 // Un sourire demandé remplace une expression contradictoire des menus.
 const smile=["Grand sourire","Sourire léger"].includes(eff("mouth"));
 if(smile&&found.mouth&&["Sérieuse","Mélancolique","Intense","Neutre"].includes(eff("expression"))&&!found.expression){ov.expression=eff("mouth")==="Grand sourire"?"Joyeuse":"Sourire discret";notes.push({type:"auto",text:"Sourire demandé : l'expression « "+menus.expression+" » devient « "+ov.expression+" »."})}
 if(found.expression&&!found.mouth&&["Grand sourire","Sourire léger"].includes(menus?.mouth)&&["Sérieuse","Mélancolique"].includes(ov.expression)){ov.mouth="Fermée";notes.push({type:"auto",text:"Expression « "+ov.expression+" » demandée : le sourire du menu est remplacé par une bouche fermée."})}
 if(eff("orientation")?.startsWith("Profil")&&eff("gaze")==="Objectif"){ov.gaze="Libre";notes.push({type:"auto",text:"Profil : un regard vers l'objectif est impossible, il est retiré."})}
 if(eff("head")==="Tête basse"&&eff("gaze")==="Objectif"&&!found.gaze){ov.gaze="Libre";notes.push({type:"auto",text:"Tête basse : le regard vers l'objectif est retiré."})}
 if(ov.frame&&ov.frame!==menus?.frame)notes.push({type:"taille",text:"Cadrage « "+ov.frame+" » demandé : choisis ce pictogramme pour des dimensions adaptées (les dimensions ne changent jamais sans ton accord)."});
 return {overrides:ov,notes,explicit:Object.keys(found)};
}
// "sans lunettes", "pas de bijoux", "without glasses" → termes à exclure (prompt négatif).
function oriaExclusions(text){
 const t=ORIA_FOLD(text||""),out=[];
 const re=/(?:\b(?:sans|pas de|aucun|aucune|without|no)\s+|\bpas d')([a-z' -]{2,40}?)(?=[,.;:!?]|\bet\b|\band\b|$)/g;let m;
 while((m=re.exec(t))){const w=m[1].trim();if(!w||/^(sourire|regard|smile|smiling|filtre)$/.test(w))continue;const tr=oriaTranslateFR(w);out.push(tr.text||w)}
 return [...new Set(out)].slice(0,8);
}
// Conseils par famille de modèle (texte affiché, pas un réglage caché).
function oriaModelTips(model,{reference,words,hasNegative}){
 const tips=[];
 if(/Krea2|FLUX|Flux/.test(model))tips.push(model+" : phrases naturelles, du plus important au détail. Le prompt négatif est en général ignoré : les exclusions sont aussi écrites en clair dans le prompt positif.");
 if(/SDXL/.test(model)){tips.push("SDXL / RealVisXL : mots-clés séparés par des virgules ; le prompt négatif est utilisé.");if(words>60)tips.push("Prompt long ("+words+" mots) : SDXL lit environ 75 jetons par bloc, la fin peut perdre en influence.")}
 if(/Qwen/.test(model)){tips.push(reference?"Qwen Image Edit : consigne de modification de la photo de référence, identité préservée en premier.":"Qwen Image Edit modifie une photo existante : choisis « Avec référence » et un workflow avec image.")}
 if(!hasNegative&&/SDXL/.test(model))tips.push("Aucun nœud négatif sélectionné : le prompt négatif ne sera pas envoyé.");
 return tips;
}
if(typeof module!=="undefined")module.exports={oriaTranslateFR,oriaResolve,oriaExclusions,oriaModelTips,ORIA_FOLD,ORIA_TEXT_RULES};
