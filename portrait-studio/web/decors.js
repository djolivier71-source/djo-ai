"use strict";
// ORIA Portrait Studio 2.2 — ORIA Décors Créatifs : 60 décors originaux, dessinés par le programme
// (dégradés et formes). Aucune image téléchargée, aucun décor copié : tout est généré localement, à toute taille.
(function(root){
function rng(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const lin=(ctx,x0,y0,x1,y1,stops)=>{const g=ctx.createLinearGradient(x0,y0,x1,y1);stops.forEach((c,i)=>g.addColorStop(Array.isArray(c)?c[0]:i/(stops.length-1),Array.isArray(c)?c[1]:c));return g};
const rad=(ctx,x,y,r0,r1,stops)=>{const g=ctx.createRadialGradient(x,y,r0,x,y,r1);stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g};
const fill=(ctx,w,h,style)=>{ctx.fillStyle=style;ctx.fillRect(0,0,w,h)};
function vignette(ctx,w,h,a=.45){fill(ctx,w,h,rad(ctx,w/2,h*.45,Math.min(w,h)*.25,Math.max(w,h)*.8,["rgba(0,0,0,0)","rgba(0,0,0,"+a+")"]))}
function stars(ctx,w,h,n,r,top=.6){ctx.fillStyle="#fff";for(let i=0;i<n;i++){ctx.globalAlpha=.3+r()*.7;ctx.beginPath();ctx.arc(r()*w,r()*h*top,(.4+r()*1.2)*w/900,0,7);ctx.fill()}ctx.globalAlpha=1}
function snowfall(ctx,w,h,n,r,size=1){ctx.fillStyle="#fff";for(let i=0;i<n;i++){ctx.globalAlpha=.35+r()*.6;ctx.beginPath();ctx.arc(r()*w,r()*h,(1+r()*3)*size*w/900,0,7);ctx.fill()}ctx.globalAlpha=1}
function bokeh(ctx,w,h,n,r,colors,size=1,alpha=.35){for(let i=0;i<n;i++){const x=r()*w,y=r()*h,rr=(20+r()*70)*size*w/900;ctx.globalAlpha=alpha*(.4+r()*.6);ctx.fillStyle=rad(ctx,x,y,0,rr,[colors[i%colors.length],"rgba(255,255,255,0)"]);ctx.beginPath();ctx.arc(x,y,rr,0,7);ctx.fill()}ctx.globalAlpha=1}
// Chaîne de montagnes : ligne de crête aléatoire, calottes de neige facultatives.
function ridge(ctx,w,h,r,base,amp,color,snow){
 const pts=[];let x=0;while(x<=w+40){pts.push([x,base-amp*(.35+r()*.65)]);x+=w*(.07+r()*.12)}
 ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,h);pts.forEach(([px,py],i)=>{if(i)ctx.lineTo(px-(px-pts[i-1][0])/2,py+amp*.45*r());ctx.lineTo(px,py)});ctx.lineTo(w,h);ctx.fill();
 if(snow){ctx.fillStyle=snow;for(const [px,py] of pts){const s=amp*.22;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-s*1.1,py+s*1.1);ctx.lineTo(px-s*.4,py+s*.8);ctx.lineTo(px,py+s*1.2);ctx.lineTo(px+s*.5,py+s*.85);ctx.lineTo(px+s*1.1,py+s*1.1);ctx.fill()}}
}
function pine(ctx,x,y,s,color,snow){
 ctx.fillStyle="#3b2a1e";ctx.fillRect(x-s*.06,y-s*.2,s*.12,s*.2);
 for(let k=0;k<4;k++){const ty=y-s*.15-k*s*.22,tw=s*(.55-k*.11);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,ty-s*.38);ctx.lineTo(x-tw,ty);ctx.lineTo(x+tw,ty);ctx.fill();
  if(snow){ctx.fillStyle=snow;ctx.beginPath();ctx.moveTo(x,ty-s*.38);ctx.lineTo(x-tw*.55,ty-s*.16);ctx.lineTo(x,ty-s*.2);ctx.lineTo(x+tw*.55,ty-s*.16);ctx.fill()}}
}
function forest(ctx,w,h,r,n,base,size,color,snow){for(let i=0;i<n;i++){const s=size*(.7+r()*.6)*w/900;pine(ctx,r()*w,base+r()*h*.05,s,color,snow)}}
function chaletHouse(ctx,x,y,s,wood,roofSnow,glow){
 ctx.fillStyle=wood;ctx.fillRect(x-s,y-s*.9,s*2,s*.9);
 ctx.fillStyle="rgba(0,0,0,.18)";for(let k=1;k<6;k++)ctx.fillRect(x-s,y-s*.9+k*s*.15,s*2,s*.015);
 ctx.fillStyle="#4a2f1f";ctx.beginPath();ctx.moveTo(x-s*1.3,y-s*.85);ctx.lineTo(x,y-s*1.7);ctx.lineTo(x+s*1.3,y-s*.85);ctx.fill();
 ctx.fillStyle=roofSnow;ctx.beginPath();ctx.moveTo(x-s*1.32,y-s*.86);ctx.lineTo(x,y-s*1.74);ctx.lineTo(x+s*1.32,y-s*.86);ctx.lineTo(x+s*1.2,y-s*.78);ctx.lineTo(x,y-s*1.55);ctx.lineTo(x-s*1.2,y-s*.78);ctx.fill();
 for(const dx of [-.55,.25]){ctx.fillStyle=glow;ctx.fillRect(x+dx*s,y-s*.6,s*.3,s*.3);ctx.fillStyle="rgba(255,200,120,.25)";ctx.beginPath();ctx.arc(x+dx*s+s*.15,y-s*.45,s*.4,0,7);ctx.fill()}
}
function mottled(ctx,w,h,r,colors,n=40,alpha=.18){for(let i=0;i<n;i++){const x=r()*w,y=r()*h,rr=(.1+r()*.35)*Math.max(w,h);ctx.globalAlpha=alpha*r();ctx.fillStyle=rad(ctx,x,y,0,rr,[colors[i%colors.length],"rgba(0,0,0,0)"]);ctx.fillRect(0,0,w,h)}ctx.globalAlpha=1}
function aurora(ctx,w,h,r,colors){ctx.globalCompositeOperation="lighter";for(let k=0;k<colors.length*2;k++){ctx.strokeStyle=colors[k%colors.length];ctx.globalAlpha=.08+r()*.12;ctx.lineWidth=(30+r()*90)*w/900;ctx.beginPath();const y0=h*(.15+r()*.3);ctx.moveTo(-50,y0);ctx.bezierCurveTo(w*.3,y0-h*.2*r(),w*.6,y0+h*.25*r(),w+50,y0-h*.1);ctx.stroke()}ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over"}
function skyline(ctx,w,h,r,base,color,lit){let x=0;while(x<w){const bw=(40+r()*90)*w/900,bh=h*(.15+r()*.35);ctx.fillStyle=color;ctx.fillRect(x,base-bh,bw,bh+h);ctx.fillStyle=lit;for(let wy=base-bh+8;wy<base-6;wy+=12*w/900)for(let wx=x+5;wx<x+bw-6;wx+=10*w/900)if(r()<.35)ctx.fillRect(wx,wy,4*w/900,6*w/900);x+=bw+2}}

// Chaque décor : [nom, collection, fonction de dessin(ctx,w,h,r)].
const D=[];const add=(name,col,fn)=>D.push({name,collection:col,draw:fn});
// --- Montagne (8)
const MT=[["Aube sur les cimes",["#ffd7a8","#f6a6b2","#8fa8d8"],["#6e7fa8","#4d5d87","#2f3d63"]],["Grand bleu alpin",["#bfe3ff","#6fb3f2"],["#8aa1c4","#5f7aa6","#3b5179"]],["Crépuscule violet",["#3a1c5c","#b8508a","#ffb37a"],["#4b2d6b","#33204f","#1d1233"]],["Sommets glacés",["#eaf6ff","#a9d4f5"],["#c5d6e8","#9db5d0","#7590b3"]],["Nuit étoilée",["#05081c","#1a2350"],["#2a3360","#1b2246","#0f142e"]],["Soleil d'hiver",["#fff3d6","#ffd08a","#9ec5ff"],["#93a7c7","#6f86ad","#4f6690"]],["Brume du matin",["#e8edf3","#c3cfdc"],["#aab8c9","#8e9db2","#6f7f98"]],["Feu du couchant",["#ff7a45","#ff3d6e","#3b1c5a"],["#5a2a55","#3d1e44","#221230"]]];
MT.forEach(([n,sky,layers],k)=>add(n,"Montagne",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,sky));if(k===4)stars(c,w,h,260,r);if(k===5||k===0){c.fillStyle=rad(c,w*.7,h*.25,0,w*.22,["rgba(255,250,220,.95)","rgba(255,230,170,0)"]);c.fillRect(0,0,w,h)}layers.forEach((col,i)=>ridge(c,w,h,r,h*(.45+i*.13),h*(.28-i*.05),col,i<2?"rgba(255,255,255,.85)":null));if(k===6){c.fillStyle="rgba(255,255,255,.35)";c.fillRect(0,h*.55,w,h*.12)}vignette(c,w,h,.25)}));
// --- Chalet (7)
const CH=[["Chalet au clair de lune","#0b1330","#26325e","#f7d27a"],["Chalet du matin","#cfe6ff","#86b7ea","#ffe7a8"],["Refuge rose","#ffd1dc","#9fb6e8","#ffd58a"],["Village de montagne","#1b2347","#4a5c94","#ffcf6e"]];
CH.forEach(([n,a,b,glow],k)=>add(n,"Chalet",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,[a,b]));if(k===0||k===3)stars(c,w,h,180,r,.45);ridge(c,w,h,r,h*.55,h*.25,k%2?"#7d8fb6":"#3a4775","rgba(255,255,255,.8)");c.fillStyle="#f2f6fb";c.fillRect(0,h*.72,w,h*.28);const n2=k===3?4:1;for(let i=0;i<n2;i++)chaletHouse(c,w*(n2===1?.72:.15+i*.23),h*.8,w*(n2===1?.13:.07),"#8a5a36","#ffffff",glow);forest(c,w,h,r,6,h*.78,90,"#1f4a3a","#ffffff");snowfall(c,w,h,k===1?40:140,r);vignette(c,w,h,.3)}));
[["Intérieur bois chaleureux","#6b4226","#3d2414"],["Coin du feu","#5a3220","#2a170c"],["Fenêtre sur la neige","#7a5232","#40281a"]].forEach(([n,a,b],k)=>add(n,"Chalet",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,w,0,[a,b,a]));c.fillStyle="rgba(0,0,0,.22)";for(let x=0;x<w;x+=w/14)c.fillRect(x,0,w*.006,h);if(k===2){c.fillStyle=lin(c,0,h*.15,0,h*.6,["#cfe3f7","#ffffff"]);c.fillRect(w*.25,h*.12,w*.5,h*.45);c.fillStyle="#3d2414";c.fillRect(w*.495,h*.12,w*.012,h*.45);c.fillRect(w*.25,h*.33,w*.5,h*.012);}if(k===1){c.fillStyle=rad(c,w*.2,h*.85,0,w*.6,["rgba(255,160,60,.75)","rgba(255,120,40,0)"]);c.fillRect(0,0,w,h)}bokeh(c,w,h,18,r,["#ffcf7a","#ffb15a"],1,.25);vignette(c,w,h,.5)}));
// --- Forêt enneigée (8)
const FO=[["Sapins sous la neige","#dfeefa","#b5cfe6","#2c5544"],["Forêt bleutée","#a8c4e4","#6d8fbd","#1f3b52"],["Clairière lumineuse","#fff6e0","#d4e6f7","#355e4a"],["Forêt de nuit","#0c1430","#243a63","#0f2233"],["Givre rose","#ffe4ec","#d7c8ee","#4b4f73"],["Tempête douce","#d8dee6","#aeb8c6","#3e4d5a"],["Lisière dorée","#ffe3b0","#f3b37a","#3c3a35"],["Grand nord","#cde8f0","#8fc3d6","#1e4744"]];
FO.forEach(([n,a,b,tree],k)=>add(n,"Forêt enneigée",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,[a,b]));if(k===3)stars(c,w,h,200,r,.5);if(k===2||k===6){c.fillStyle=rad(c,w*.5,h*.3,0,w*.5,["rgba(255,255,230,.8)","rgba(255,255,255,0)"]);c.fillRect(0,0,w,h)}for(let l=0;l<3;l++){c.globalAlpha=.45+l*.27;forest(c,w,h,r,10+l*4,h*(.55+l*.12),70+l*40,tree,"#ffffff")}c.globalAlpha=1;c.fillStyle="rgba(255,255,255,.9)";c.fillRect(0,h*.88,w,h*.12);snowfall(c,w,h,k===5?420:160,r,k===5?1.4:1);vignette(c,w,h,.2)}));
// --- Studio (10)
const ST=[["Gris studio classique",["#8c8f95","#3e4148"]],["Bleu photographe",["#5b7fb0","#1c2a45"]],["Toile chocolat",["#7a5a44","#2d1d14"]],["Noir profond",["#3a3a3e","#050506"]],["Blanc lumineux",["#ffffff","#d6dbe2"]],["Vert sauge",["#a3b8a0","#4d5f4b"]],["Bordeaux velours",["#8b2f45","#2e0c16"]],["Crème douce",["#f6ead8","#c9b79c"]],["Bleu nuit élégant",["#2d3f6b","#0a1022"]],["Corail vif",["#ff9b85","#b9465a"]]];
ST.forEach(([n,g],k)=>add(n,"Studio",(c,w,h,r)=>{fill(c,w,h,rad(c,w*.5,h*.4,0,Math.max(w,h)*.75,g));mottled(c,w,h,r,[g[0],g[1],"#ffffff"],30,k===4?.06:.14);vignette(c,w,h,k===4?.15:.35)}));
// --- Ciel & aurores (6)
const AU=[["Aurore boréale verte",["#020a1a","#0a2240"],["#3dffb0","#1fd6ff"]],["Aurore magenta",["#0b0420","#22104a"],["#ff4fd8","#7a5cff"]],["Ciel de givre",["#9fd3ff","#e8f6ff"],["#ffffff"]],["Nuit polaire",["#000814","#03204a"],["#38f2c0","#c76bff","#2bd2ff"]],["Coucher pastel",["#ffcfd8","#c7b8ff","#8ec9ff"],["#ffffff"]],["Voie lactée",["#05040f","#1b1440"],["#b8a7ff","#ffd1f0"]]];
AU.forEach(([n,g,cols],k)=>add(n,"Ciel & aurores",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,g));if(k!==2&&k!==4)stars(c,w,h,350,r,.9);aurora(c,w,h,r,cols);if(k!==5)ridge(c,w,h,r,h*.86,h*.1,"#05070f",null);vignette(c,w,h,.25)}));
// --- Graphique moderne (9)
add("Bokeh arc-en-ciel","Graphique moderne",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,w,h,["#1b1036","#2c0f3d"]));bokeh(c,w,h,60,r,["#ff3cac","#784ba0","#2b86c5","#00f5d4","#ffd23f"],1.2,.5)});
add("Triangles néon","Graphique moderne",(c,w,h,r)=>{fill(c,w,h,"#0d0b1e");for(let i=0;i<40;i++){c.globalAlpha=.15+r()*.35;c.fillStyle=["#ff3cac","#00e5ff","#7c4dff","#ffd23f"][i%4];const x=r()*w,y=r()*h,s=(40+r()*160)*w/900;c.beginPath();c.moveTo(x,y-s);c.lineTo(x-s,y+s*.7);c.lineTo(x+s,y+s*.7);c.fill()}c.globalAlpha=1;vignette(c,w,h,.4)});
add("Vagues fluides","Graphique moderne",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#0f2b5b","#1b6ca8"]));for(let k=0;k<7;k++){c.fillStyle=["#33d1ff","#2a9df4","#a26bfa","#ff6ec7"][k%4];c.globalAlpha=.25;c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x+=w/40)c.lineTo(x,h*(.45+k*.07)+Math.sin(x/w*6+k)*h*.05);c.lineTo(w,h);c.fill()}c.globalAlpha=1});
add("Rayures pop","Graphique moderne",(c,w,h,r)=>{const cols=["#ff5e5b","#ffed66","#00cecb","#d8d8d8","#5d5fef"];for(let i=0;i<14;i++){c.fillStyle=cols[i%5];c.save();c.translate(w/2,h/2);c.rotate(-.5);c.fillRect(-w,-h+i*h*.16,w*2,h*.16);c.restore()}fill(c,w,h,"rgba(255,255,255,.25)");vignette(c,w,h,.3)});
add("Trame de points","Graphique moderne",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,w,h,["#ffe259","#ffa751"]));c.fillStyle="rgba(255,255,255,.55)";const step=w/40;for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){const rr=step*.42*(x/w);c.beginPath();c.arc(x,y,rr,0,7);c.fill()}});
add("Confettis de fête","Graphique moderne",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#fdfbff","#e9e4ff"]));for(let i=0;i<260;i++){c.fillStyle=["#ff3cac","#2b86c5","#ffd23f","#00c49a","#7c4dff"][i%5];c.save();c.translate(r()*w,r()*h);c.rotate(r()*6);c.fillRect(0,0,(6+r()*10)*w/900,(3+r()*4)*w/900);c.restore()}});
add("Dégradé holographique","Graphique moderne",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,w,h,["#a1c4fd","#c2e9fb","#fbc2eb","#a6c1ee","#f6d365"]));mottled(c,w,h,r,["#ffffff","#ff9ff3","#54a0ff"],25,.25)});
add("Cercles concentriques","Graphique moderne",(c,w,h,r)=>{fill(c,w,h,"#141e30");for(let k=18;k>0;k--){c.fillStyle=k%2?"#243b55":"#2f4d6e";c.beginPath();c.arc(w*.5,h*.45,k*Math.max(w,h)/22,0,7);c.fill()}bokeh(c,w,h,12,r,["#7fdbff"],1,.25)});
add("Mosaïque géométrique","Graphique moderne",(c,w,h,r)=>{const s=w/9;for(let y=0;y<h;y+=s)for(let x=0;x<w;x+=s){c.fillStyle=["#264653","#2a9d8f","#e9c46a","#f4a261","#e76f51"][Math.floor(r()*5)];c.fillRect(x,y,s+1,s+1);c.fillStyle="rgba(255,255,255,.15)";c.beginPath();c.moveTo(x,y);c.lineTo(x+s,y);c.lineTo(x,y+s);c.fill()}fill(c,w,h,"rgba(255,255,255,.18)")});
// --- Nature & saisons (6)
add("Prairie de printemps","Nature & saisons",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#bfe6ff","#e8f7ff",[.6,"#bfe8a0"],[1,"#6fae5a"]]));bokeh(c,w,h,40,r,["#ffd1e8","#fff2a8","#ffffff"],.7,.5)});
add("Cerisiers en fleurs","Nature & saisons",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#ffe3ef","#fbd0e2","#f4b8d1"]));bokeh(c,w,h,70,r,["#ff9ec4","#ffffff","#ffc4dd"],.8,.55)});
add("Automne doré","Nature & saisons",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,w,h,["#f6c26b","#d9762b","#7a3b1a"]));bokeh(c,w,h,60,r,["#ffdf8a","#ff9f43","#ff6b35"],1,.5)});
add("Plage lumineuse","Nature & saisons",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#8fd3ff","#d8f3ff",[.62,"#bfeaff"],[.63,"#4fb4d8"],[.78,"#9adbe9"],[.8,"#f3e1b5"],[1,"#e6cc95"]]))});
add("Champ de lavande","Nature & saisons",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#ffd9b3","#e7c6ff",[.55,"#c9a7f0"],[1,"#6c3fa4"]]));for(let i=0;i<500;i++){c.strokeStyle=["#8a5cd1","#6d42b5","#a879e8"][i%3];c.lineWidth=2*w/900;const x=r()*w,y=h*(.6+r()*.4);c.beginPath();c.moveTo(x,y);c.lineTo(x+(r()-.5)*8,y-(10+r()*30)*w/900);c.stroke()}});
add("Sous-bois émeraude","Nature & saisons",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#0f3d2e","#1f6b4a","#0b2a1f"]));bokeh(c,w,h,50,r,["#b8ffb0","#e8ffd0","#6fe3a0"],.9,.35);vignette(c,w,h,.45)});
// --- Ville & lumières (6)
add("Ville de nuit","Ville & lumières",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#0a0f2c","#27306b"]));skyline(c,w,h,r,h*.8,"#0b0d1d","#ffd27a");bokeh(c,w,h,30,r,["#ffcf6e","#ff6bcb","#6ecbff"],.8,.4)});
add("Néons urbains","Ville & lumières",(c,w,h,r)=>{fill(c,w,h,"#0b0716");bokeh(c,w,h,70,r,["#ff2e88","#00e5ff","#b026ff","#ffe600"],1.1,.6);vignette(c,w,h,.4)});
add("Lumières de Noël","Ville & lumières",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#1a0f0f","#3a1a12"]));bokeh(c,w,h,90,r,["#ffcf6e","#ffe8b0","#ff7b54"],.8,.6);snowfall(c,w,h,80,r)});
add("Toits d'hiver","Ville & lumières",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#13254a","#4d6aa3"]));skyline(c,w,h,r,h*.85,"#1b2238","#ffe2a0");c.fillStyle="rgba(255,255,255,.9)";c.fillRect(0,h*.84,w,h*.02);snowfall(c,w,h,200,r)});
add("Horizon doré","Ville & lumières",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#ffb36b","#ff7e5f","#3b2a5a"]));skyline(c,w,h,r,h*.88,"#2a1d3d","#ffe0a0")});
add("Gare illuminée","Ville & lumières",(c,w,h,r)=>{fill(c,w,h,lin(c,0,0,0,h,["#1d1b2e","#3b3557"]));for(let k=0;k<9;k++){c.strokeStyle="rgba(255,220,160,.35)";c.lineWidth=4*w/900;c.beginPath();c.arc(w/2,h*1.15,(k+3)*w*.09,Math.PI,2*Math.PI);c.stroke()}bokeh(c,w,h,40,r,["#ffd88a","#fff1c4"],.7,.45)});

const ORIA_DECORS=D.map((d,i)=>({id:"d"+String(i+1).padStart(2,"0"),name:d.name,collection:d.collection,draw:d.draw}));
const ORIA_DECOR_COLLECTIONS=[...new Set(ORIA_DECORS.map(d=>d.collection))];
// Dessine un décor à la taille voulue sur un canevas fourni (navigateur).
function oriaDrawDecor(id,canvas,w,h){const d=ORIA_DECORS.find(x=>x.id===id);if(!d)throw Error("Décor inconnu.");canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");ctx.save();d.draw(ctx,w,h,rng(parseInt(id.slice(1),10)*7919));ctx.restore();return canvas}
const api={ORIA_DECORS,ORIA_DECOR_COLLECTIONS,oriaDrawDecor};
Object.assign(root,api);
if(typeof module!=="undefined")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
