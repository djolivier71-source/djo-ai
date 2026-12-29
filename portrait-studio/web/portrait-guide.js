"use strict";
// Data and pure helpers for the new guided photography panel.
const ORIA_FRAMES = [
 ["Très gros plan","extreme close-up of facial details, tightly cropped","1:1",0.30],
 ["Moitié du visage","extreme close-up showing only one half of the face, one eye area and half the nose visible","2:3",0.43],
 ["Gros plan visage","tight facial close-up, the entire face fills the frame","4:5",0.45],
 ["Tête et épaules","head-and-shoulders composition, shoulders visible","4:5",0.54],
 ["Portrait buste","chest-up portrait, head through chest visible","4:5",0.64],
 ["Plan taille","waist-up portrait, head through waist visible","3:4",0.73],
 ["Plan américain","medium-long shot, framed from head to mid-thigh","2:3",0.83],
 ["Plein pied","full-length portrait, entire body and both feet visible","9:16",0.96],
 ["Plan large","wide environmental portrait, subject surrounded by the setting","16:9",0.85],
 ["Cinéma","cinematic wide establishing shot, subject in its environment","21:9",0.80],
 ["Profil","side-profile portrait","4:5",0.54]
];
const ORIA_RATIOS = {
 "1:1":[[768,768],[1024,1024],[1280,1280]],
 "4:5":[[640,800],[832,1040],[1024,1280]],
 "3:4":[[576,768],[768,1024],[960,1280]],
 "2:3":[[512,768],[832,1248],[1024,1536]],
 "3:2":[[768,512],[1248,832],[1536,1024]],
 "4:3":[[768,576],[1024,768],[1280,960]],
 "9:16":[[576,1024],[720,1280],[864,1536]],
 "16:9":[[1024,576],[1280,720],[1536,864]],
 "21:9":[[1008,432],[1344,576],[1680,720]]
};
const ORIA_POSE_FIELDS = [
 ["head","Inclinaison de la tête",[
  ["Libre",""],["Droite","head upright, chin level"],["Légèrement baissée","head tilted gently downward, chin slightly lowered"],["Tête basse","head bowed downward, chin lowered toward the chest"],["Tête levée","head tilted upward, chin raised"],["Inclinée à gauche","head tilted toward the left shoulder"],["Inclinée à droite","head tilted toward the right shoulder"]]],
 ["eyes","État des yeux",[
  ["Libre",""],["Ouverts","both eyes naturally open"],["Fermés","both eyes completely closed, relaxed closed eyelids, no visible irises or pupils"],["Mi-clos","both eyes half closed, relaxed lowered eyelids"],["Clin d’œil gauche","left eye closed in a wink, right eye open"],["Clin d’œil droit","right eye closed in a wink, left eye open"]]],
 ["body","Position du corps",[
  ["Libre",""],["Debout","standing naturally"] ,["Assis","seated naturally"],["Allongé","lying down"],["Épaules de face","shoulders facing the camera"],["Corps de trois quarts","body angled three quarters toward the camera"],["Dos à la caméra","body facing away from camera, head turned toward the camera as needed"],["En mouvement","natural walking pose"]]],
 ["camera","Angle de prise de vue",[
  ["Libre",""],["À hauteur des yeux","camera at eye level"],["Plongée","high-angle camera looking down at the subject"],["Contre-plongée","low-angle camera looking up at the subject"],["Vue du dessus","overhead top-down camera angle"],["Au ras du sol","camera close to ground level"]]],
 ["mouth","Bouche",[
  ["Libre",""],["Fermée","lips gently closed"],["Entrouverte","lips slightly parted"],["Sourire léger","gentle natural smile"],["Grand sourire","broad joyful smile"]]]
];
const ORIA_RES_LABELS=["Rapide","Standard","Haute définition"];
function oriaSize(ratio,quality,alignment){
 const [w,h]=ORIA_RATIOS[ratio][quality];
 // Keep requested dimensions exactly unless the user opts in to rounding.
 return [Math.round(w/alignment)*alignment,Math.round(h/alignment)*alignment];
}
function oriaRatio(w,h){let a=w,b=h;while(b){[a,b]=[b,a%b]}return a? w/a+":"+h/a:"–"}
function oriaPoseNegative(state,fr){
 const {eyes,head,mouth}=state,terms=[];
 if(eyes==="Fermés")terms.push(fr?"yeux ouverts, yeux entrouverts, iris visibles, pupilles visibles, regard objectif":"open eyes, partially open eyes, visible irises, visible pupils, looking at camera");
 if(eyes==="Ouverts")terms.push(fr?"yeux fermés, clignement":"closed eyes, blinking");
 if(head==="Tête basse")terms.push(fr?"tête redressée, menton levé":"upright head, raised chin, head tilted upward");
 if(head==="Tête levée")terms.push(fr?"tête baissée, menton abaissé":"bowed head, lowered chin");
 if(mouth==="Fermée")terms.push(fr?"bouche ouverte, dents visibles":"open mouth, visible teeth");
 return terms.join(", ");
}
function oriaDimensionNodes(workflow){
 return Object.entries(workflow||{}).filter(([,n])=>/^(EmptyLatentImage|EmptySD3LatentImage|EmptyFlux2LatentImage|EmptySDXL.*Latent.*|Empty.*LatentImage)$/.test(n.class_type||"")&&Number.isInteger(n.inputs?.width)&&Number.isInteger(n.inputs?.height));
}

// 2.0 : résolutions conseillées affichées en pastilles (toutes multiples de 16).
const ORIA_SIZE_PRESETS = {
 "1:1":[[768,768],[1024,1024],[1280,1280]],
 "4:5":[[640,800],[832,1040],[1024,1280]],
 "3:4":[[576,768],[768,1024],[960,1280]],
 "2:3":[[512,768],[768,1152],[832,1248],[1024,1536]],
 "3:2":[[768,512],[1152,768],[1248,832],[1536,1024]],
 "4:3":[[768,576],[1024,768],[1280,960]],
 "16:9":[[1024,576],[1280,720],[1536,864]],
 "9:16":[[576,1024],[720,1280],[864,1536]],
 "21:9":[[1008,432],[1344,576],[1680,720]]
};
// Nœud latent appliqué automatiquement seulement s'il est unique (sinon choix explicite).
function oriaAutoSizeNode(workflow){const n=oriaDimensionNodes(workflow);return n.length===1?n[0][0]:""}
