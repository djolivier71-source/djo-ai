/* ORIA FUN STUDIO — effets animés, manga et Noël (ORIA PRO 3.4 / EASY 4.3).
   Tout est calculé sur l'appareil, sans IA générative, sans clé, hors connexion.
   Après les essais, les catégories dessinées Animaux, Coiffures, Vieillissement et Accessoires ont été retirées du
   catalogue (rendu jugé peu réaliste) : les transformations réalistes se font sur photo, par IA, dans Caricatures IA
   (caricature.js, « Transformations réalistes »). Le code de dessin des coiffures reste ici, inutilisé.
   Chargé après fun-assets.js et avant fun.js : complète les catalogues FUN_SVG, FUN_ACC, FUN_CATS, FUN_FILTERS. */
'use strict';
(function(){
const TAU=Math.PI*2;
// Générateur pseudo-aléatoire stable : la coiffure ne « grésille » pas d'une image à l'autre
const RNG=seed=>{let s=(seed*2654435761)>>>0||1;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}};
// Repère de la tête : origine = haut du front (point 10), x vers la droite de l'image, y vers le menton,
// unité U = demi-largeur du visage (points 234 et 454), tourné avec la tête.
function hd(h){const A=h.fw(h.P(234)).p,B=h.fw(h.P(454)).p,o=h.fw(h.g.top);return {o:o.p,U:Math.max(6,Math.hypot(B[0]-A[0],B[1]-A[1])/2),a:h.g.a}}
function enter(x,F){x.save();x.translate(F.o[0],F.o[1]);x.rotate(F.a)}
const Q=(h,i)=>h.fw(h.P(i)).p;
function spike(x,bx,by,a,L,w,bend){const tx=bx+Math.cos(a)*L,ty=by+Math.sin(a)*L-(bend||0)*L,nx=-Math.sin(a)*w,ny=Math.cos(a)*w;
  x.beginPath();x.moveTo(bx+nx,by+ny);x.quadraticCurveTo((bx+tx)/2+nx*.35,(by+ty)/2+ny*.35-(bend||0)*L*.3,tx,ty);x.quadraticCurveTo((bx+tx)/2-nx*.35,(by+ty)/2-ny*.35-(bend||0)*L*.3,bx-nx,by-ny);x.closePath()}
function bolt(x,px,py,s,col){x.save();x.globalCompositeOperation='lighter';x.strokeStyle=col;x.lineWidth=s*.12;x.lineJoin='round';x.shadowColor=col;x.shadowBlur=s*.6;
  x.beginPath();x.moveTo(px,py);x.lineTo(px+s*.35,py+s*.45);x.lineTo(px+s*.05,py+s*.5);x.lineTo(px+s*.45,py+s);x.stroke();x.restore()}
function heart(x,cx,cy,r,col){x.fillStyle=col;x.beginPath();x.moveTo(cx,cy+r*.35);x.bezierCurveTo(cx-r*1.1,cy-r*.4,cx-r*.5,cy-r*1.1,cx,cy-r*.45);x.bezierCurveTo(cx+r*.5,cy-r*1.1,cx+r*1.1,cy-r*.4,cx,cy+r*.35);x.fill()}
function star5(x,cx,cy,r,col,rot){x.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+(rot||0)+i*Math.PI/5,rr=i%2?r*.45:r;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.fillStyle=col;x.fill()}
function drop(x,cx,cy,r,ang,col){x.save();x.translate(cx,cy);x.rotate(ang);x.beginPath();x.moveTo(0,-r*1.6);x.bezierCurveTo(r*.9,-r*.4,r,r,0,r);x.bezierCurveTo(-r,r,-r*.9,-r*.4,0,-r*1.6);
  x.fillStyle=col;x.fill();x.fillStyle='rgba(255,255,255,.8)';x.beginPath();x.ellipse(-r*.3,0,r*.18,r*.35,0,0,TAU);x.fill();x.restore()}
// Silhouette de cheveux longs (manga, disco) dans le repère de la tête
function longHair(x,U,len){x.beginPath();x.moveTo(-1.5*U,len*U);x.lineTo(-1.5*U,.3*U);x.bezierCurveTo(-1.62*U,-1.45*U,1.62*U,-1.45*U,1.5*U,.3*U);x.lineTo(1.5*U,len*U);
  for(let k=6;k>=0;k--){const xx=(-1.5+3*k/6)*U;x.quadraticCurveTo(xx+.2*U,(len+.25)*U,xx,len*U)}x.closePath()}

/* ===================== Dessins procéduraux (appelés par le moteur pour chaque visage) ===================== */
const PROC={
  afroNat(x,h){const F=hd(h),U=F.U,r=RNG(11+h.i);enter(x,F);const cx=0,cy=-.15*U,rx=2.25*U,ry=1.85*U;
    x.fillStyle='#22150e';x.beginPath();x.ellipse(cx,cy,rx,ry,0,0,TAU);x.fill();
    for(let k=0;k<56;k++){const a=k/56*TAU;x.beginPath();x.arc(cx+Math.cos(a)*rx*.93,cy+Math.sin(a)*ry*.93,(.24+.14*r())*U,0,TAU);x.fill()}
    x.lineWidth=.032*U;for(let k=0;k<480;k++){const a=r()*TAU,d=Math.sqrt(r());const px=cx+Math.cos(a)*rx*d*.98,py=cy+Math.sin(a)*ry*d*.98;
      x.strokeStyle=k%3?'rgba(110,72,45,.55)':'rgba(5,2,1,.6)';x.beginPath();x.arc(px,py,(.05+.05*r())*U,r()*6,r()*6+3.6);x.stroke()}
    x.restore()},
  spiky(x,h){const F=hd(h),U=F.U,r=RNG(23+h.i);enter(x,F);const g=x.createLinearGradient(0,-2*U,0,.3*U);g.addColorStop(0,'#8a5c34');g.addColorStop(1,'#25150a');
    x.fillStyle=g;x.strokeStyle='#170c05';x.lineWidth=.035*U;x.lineJoin='round';
    const n=26;for(let k=0;k<n;k++){const a=Math.PI*(.88+1.24*k/(n-1))+Math.sin(h.t*16+k)*.02*h.amt;const L=(.45+.35*r())*U*(.7+.5*h.amt);
      spike(x,Math.cos(a)*1.08*U,.1*U+Math.sin(a)*1.05*U,a,L,.2*U,0);x.fill();x.stroke()}
    x.beginPath();x.ellipse(0,.1*U,1.2*U,1.12*U,0,0,TAU);x.fill();
    x.restore()},
  mangaGold(x,h){const F=hd(h),U=F.U,r=RNG(5+h.i),t=h.t;
    const c=h.fw(h.g.faceC).p,R0=2.4*U*(1+.07*Math.sin(t*8));x.save();x.globalCompositeOperation='lighter';
    const gr=x.createRadialGradient(c[0],c[1],.5*U,c[0],c[1],R0);gr.addColorStop(0,'rgba(255,230,80,0)');gr.addColorStop(.6,'rgba(255,215,50,.42)');gr.addColorStop(1,'rgba(255,170,0,0)');
    x.fillStyle=gr;x.beginPath();x.arc(c[0],c[1],R0,0,TAU);x.fill();x.restore();
    enter(x,F);const g=x.createLinearGradient(0,-2.8*U,0,.2*U);g.addColorStop(0,'#fffde6');g.addColorStop(.45,'#ffe14d');g.addColorStop(1,'#ff9800');
    x.fillStyle=g;x.strokeStyle='#7a4300';x.lineWidth=.045*U;x.lineJoin='round';
    const n=13;for(let k=0;k<n;k++){const a=Math.PI*(.82+1.36*k/(n-1));const L=(.9+.7*r())*U*(.6+.5*h.amt)*(.75+.35*Math.max(0,-Math.sin(a)));spike(x,Math.cos(a)*1.05*U,.05*U+Math.sin(a)*1.0*U,a,L,.32*U,.3*Math.abs(Math.cos(a)));x.fill();x.stroke()}
    x.beginPath();x.ellipse(0,.05*U,1.18*U,1.08*U,0,0,TAU);x.fill();
    x.restore();const r2=RNG(Math.floor(t*6)+h.i*7);for(let k=0;k<3;k++){const a=r2()*TAU,d=(1.6+.5*r2())*U;bolt(x,c[0]+Math.cos(a)*d,c[1]+Math.sin(a)*d,.5*U,'rgba(255,240,120,.95)')}},
  heroBack(x,h){const F=hd(h),U=F.U;enter(x,F);const g=x.createLinearGradient(0,-1.2*U,0,3.4*U);g.addColorStop(0,'#3a2fd0');g.addColorStop(.55,'#8a5cff');g.addColorStop(1,'#ff7ad9');
    longHair(x,U,3.1);x.fillStyle=g;x.fill();x.strokeStyle='#1d1470';x.lineWidth=.04*U;x.stroke();
    x.strokeStyle='rgba(20,10,80,.35)';x.lineWidth=.025*U;for(let k=-5;k<=5;k++){x.beginPath();x.moveTo(k*.2*U,-.8*U);x.quadraticCurveTo(k*.25*U,1*U,k*.22*U*1.1,3*U);x.stroke()}
    x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=.11*U;x.lineCap='round';x.beginPath();x.ellipse(0,-.35*U,.95*U,.52*U,0,Math.PI*1.18,Math.PI*1.82);x.stroke();x.restore()},
  heroBangs(x,h){const F=hd(h),U=F.U;enter(x,F);const g=x.createLinearGradient(0,-.9*U,0,.7*U);g.addColorStop(0,'#3a2fd0');g.addColorStop(1,'#7b55ff');
    x.beginPath();x.moveTo(-1.12*U,.2*U);x.quadraticCurveTo(-1.1*U,-.95*U,0,-.95*U);x.quadraticCurveTo(1.1*U,-.95*U,1.12*U,.2*U);
    const tips=[[1.0,.55],[.75,.18],[.5,.45],[.22,.12],[-.02,.42],[-.28,.12],[-.52,.44],[-.78,.16],[-1.02,.52]];for(const [tx,ty] of tips)x.lineTo(tx*U,ty*U);x.closePath();
    x.fillStyle=g;x.fill();x.strokeStyle='#1d1470';x.lineWidth=.04*U;x.lineJoin='round';x.stroke();
    x.strokeStyle='rgba(255,255,255,.45)';x.lineWidth=.07*U;x.lineCap='round';x.beginPath();x.arc(0,.2*U,.75*U,Math.PI*1.25,Math.PI*1.6);x.stroke();x.restore()},
  madHair(x,h){const F=hd(h),U=F.U,r=RNG(31+h.i);enter(x,F);x.lineCap='round';x.lineJoin='round';
    for(const sd of [-1,1])for(let k=0;k<42;k++){const a0=-.95+1.5*r(),a=sd>0?a0:Math.PI-a0;const bx=Math.cos(a)*1.0*U,by=-.1*U+Math.sin(a)*.95*U;
      const L=(.4+.7*r())*U*(.7+.5*h.amt);x.strokeStyle=['#ffffff','#e9e9e9','#cfcfcf'][k%3];x.lineWidth=(.025+.025*r())*U;x.beginPath();x.moveTo(bx,by);
      let px=bx,py=by;for(let s=1;s<=4;s++){const w=Math.sin(h.t*3+k+s)*.03*U;px=bx+Math.cos(a)*L*s/4+(r()-.5)*.16*U+w;py=by+Math.sin(a)*L*s/4-.12*U*s/4+(r()-.5)*.16*U;x.lineTo(px,py)}x.stroke()}
    for(let k=0;k<14;k++){const a=Math.PI*(1.25+.5*r());x.strokeStyle='rgba(240,240,240,.8)';x.lineWidth=.02*U;x.beginPath();x.moveTo(Math.cos(a)*.95*U,-.1*U+Math.sin(a)*.9*U);x.quadraticCurveTo(Math.cos(a)*1.2*U,-.1*U+Math.sin(a)*1.1*U+.1*U,Math.cos(a)*1.3*U,-.1*U+Math.sin(a)*1.2*U);x.stroke()}
    x.restore();const r2=RNG(Math.floor(h.t*4)+h.i);if(r2()<.8){const sd=r2()<.5?-1:1;const p=h.fw([h.g.top[0]+h.g.ex[0]*sd*1.6*U+h.g.ey[0]*.2*U,h.g.top[1]+h.g.ex[1]*sd*1.6*U+h.g.ey[1]*.2*U]).p;bolt(x,p[0],p[1],.55*U,'rgba(140,230,255,.95)')}},
  crest(x,h){const F=hd(h),U=F.U;enter(x,F);const n=9;
    for(let k=0;k<n;k++){const f=k/(n-1)-.5,a=-Math.PI/2+f*1.0+Math.sin(h.t*3+k)*.05;const L=(1.35-Math.abs(f)*1.1)*U*(.7+.4*h.amt);
      const g=x.createLinearGradient(0,-.4*U,Math.cos(a)*L,-.4*U+Math.sin(a)*L);g.addColorStop(0,'#ff2d95');g.addColorStop(1,k%2?'#ffe600':'#38f5ff');
      spike(x,f*.35*U,-.45*U,a,L,.16*U,0);x.fillStyle=g;x.fill();x.strokeStyle='#4a0030';x.lineWidth=.03*U;x.stroke()}
    x.restore()},
  discoWig(x,h){const F=hd(h),U=F.U,r=RNG(41+h.i);enter(x,F);longHair(x,U,2.3);x.save();x.clip();
    const C=['#ff2d2d','#ff8c00','#ffe600','#2ddc4a','#1e90ff','#7b3cff','#ff3cc7'];for(let k=-9;k<=9;k++){x.fillStyle=C[(k+21)%7];x.beginPath();x.moveTo(k*.16*U,-1.3*U);x.quadraticCurveTo(k*.2*U+.1*U,1*U,k*.2*U,2.7*U);x.lineTo((k+1)*.2*U,2.7*U);x.quadraticCurveTo((k+1)*.2*U+.1*U,1*U,(k+1)*.16*U,-1.3*U);x.closePath();x.fill()}
    x.restore();x.strokeStyle='rgba(60,0,80,.6)';x.lineWidth=.035*U;x.stroke();
    for(let k=0;k<16;k++){const px=(r()*2.4-1.2)*U,py=(r()*3.2-1.1)*U,al=.5+.5*Math.sin(h.t*5+k*1.7);x.globalAlpha=Math.max(0,al);star5(x,px,py,.07*U,'#fff',h.t+k)}x.globalAlpha=1;x.restore()},
  babyCurl(x,h){const F=hd(h),U=F.U;enter(x,F);x.translate(0,-.28*U);x.strokeStyle='#7a4b26';x.lineWidth=.08*U;x.lineCap='round';x.beginPath();
    for(let s=0;s<=60;s++){const v=s/60,rr=(.04+.26*v)*U,a=v*4*Math.PI+Math.sin(h.t*2)*.15;const px=rr*Math.cos(a),py=-rr*Math.sin(a)-v*.15*U;s?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();x.restore()},
  whiteBrows(x,h){const r=RNG(7+h.i),k=.75+.5*h.amt;
    for(const [up,lo] of [[[70,63,105,66,107],[46,53,52,65,55]],[[300,293,334,296,336],[276,283,282,295,285]]]){
      const U=up.map(i=>Q(h,i)),L=lo.map(i=>Q(h,i));const T=U.map((p,j)=>[p[0]+(p[0]-L[j][0])*.6*k,p[1]+(p[1]-L[j][1])*.6*k]);
      x.beginPath();T.forEach((p,j)=>j?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));for(let j=L.length-1;j>=0;j--)x.lineTo(L[j][0],L[j][1]);x.closePath();
      x.fillStyle='rgba(246,246,246,.96)';x.fill();x.strokeStyle='rgba(205,205,205,.95)';const d=Math.hypot(U[0][0]-U[4][0],U[0][1]-U[4][1]);x.lineWidth=Math.max(1,d*.035);x.lineCap='round';
      for(let s=0;s<34;s++){const j=Math.min(3,Math.floor(r()*4)),f=r();const a=[L[j][0]+(L[j+1][0]-L[j][0])*f,L[j][1]+(L[j+1][1]-L[j][1])*f],b=[T[j][0]+(T[j+1][0]-T[j][0])*f,T[j][1]+(T[j+1][1]-T[j][1])*f];
        x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0]+(r()-.5)*d*.25,b[1]-(r()*.25)*d);x.stroke()}}},
  grandBeard(x,h){const g=h.g,r=RNG(13+h.i);const jaw=[234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454];
    const top=Q(h,10),chin=Q(h,152),fh=Math.hypot(top[0]-chin[0],top[1]-chin[1]),c=Q(h,4);const len=(.22+.24*h.amt)*fh;
    const P=jaw.map((i,k)=>{const p=Q(h,i),w=Math.max(0,1-Math.pow(Math.abs(k-10)/10,2));return [c[0]+(p[0]-c[0])*1.07+g.ey[0]*len*w,c[1]+(p[1]-c[1])*1.07+g.ey[1]*len*w]});
    const lip=[291,375,321,405,314,17,84,181,91,146,61].map(i=>{const p=Q(h,i);return [p[0]+g.ey[0]*fh*.012,p[1]+g.ey[1]*fh*.012]});
    x.beginPath();x.moveTo(P[0][0],P[0][1]);for(let k=1;k<P.length;k++){const a=P[k-1],b=P[k];const m=[(a[0]+b[0])/2+g.ey[0]*fh*.03,(a[1]+b[1])/2+g.ey[1]*fh*.03];x.quadraticCurveTo(m[0],m[1],b[0],b[1])}
    for(const p of lip)x.lineTo(p[0],p[1]);x.closePath();
    const gr=x.createLinearGradient(c[0],c[1],c[0]+g.ey[0]*fh*1.2,c[1]+g.ey[1]*fh*1.2);gr.addColorStop(0,'#fbfbfb');gr.addColorStop(1,'#d3d3d3');x.fillStyle=gr;x.fill();
    x.save();x.clip();x.lineCap='round';for(let k=0;k<160;k++){const j=1+Math.floor(r()*(P.length-2)),f=r();const p=P[j],q=lip[Math.floor(r()*lip.length)];const sx=p[0]+(q[0]-p[0])*f,sy=p[1]+(q[1]-p[1])*f;
      x.strokeStyle=k%2?'rgba(160,160,160,.5)':'rgba(255,255,255,.8)';x.lineWidth=fh*.008;x.beginPath();x.moveTo(sx,sy);x.quadraticCurveTo(sx+g.ex[0]*fh*.02,sy+g.ey[1]*fh*.05,sx+g.ey[0]*fh*.09,sy+g.ey[1]*fh*.09);x.stroke()}x.restore()},
  grandMust(x,h){const g=h.g,r=RNG(17+h.i);const ul=[61,185,40,39,37,0,267,269,270,409,291].map(i=>Q(h,i));const nb=Q(h,2),m0=Q(h,0);const lift=Math.hypot(nb[0]-m0[0],nb[1]-m0[1])*(.42+.2*h.amt);
    const w=Math.hypot(ul[0][0]-ul[10][0],ul[0][1]-ul[10][1]);const up=ul.map(p=>[p[0]-g.ey[0]*lift,p[1]-g.ey[1]*lift]);
    const L=[ul[0][0]-g.ex[0]*w*.28+g.ey[0]*w*.28,ul[0][1]-g.ex[1]*w*.28+g.ey[1]*w*.28],R=[ul[10][0]+g.ex[0]*w*.28+g.ey[0]*w*.28,ul[10][1]+g.ex[1]*w*.28+g.ey[1]*w*.28];
    x.beginPath();x.moveTo(L[0],L[1]);for(const p of up)x.lineTo(p[0],p[1]);x.lineTo(R[0],R[1]);for(let k=10;k>=0;k--){const p=ul[k];x.lineTo(p[0]+g.ey[0]*w*.05,p[1]+g.ey[1]*w*.05)}x.closePath();
    x.fillStyle='#f3f3f3';x.fill();x.save();x.clip();x.lineCap='round';x.lineWidth=w*.025;for(let k=0;k<90;k++){const f=r(),j=Math.min(9,Math.floor(f*10)),ff=f*10-j;const a=[up[j][0]+(up[j+1][0]-up[j][0])*ff,up[j][1]+(up[j+1][1]-up[j][1])*ff];
      x.strokeStyle=k%2?'rgba(165,165,165,.6)':'#fff';x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(a[0]+g.ey[0]*lift*1.2+(f-.5)*g.ex[0]*w*.2,a[1]+g.ey[1]*lift*1.2+(f-.5)*g.ex[1]*w*.2);x.stroke()}x.restore()},
  mangaEyes(x,h){const g=h.g,has=h.f.pts.length>=478*3;
    for(const [a,b,tp,bt,ir,sd] of [[33,133,159,145,468,-1],[263,362,386,374,473,1]]){
      const A=Q(h,a),B=Q(h,b),c=[(A[0]+B[0])/2,(A[1]+B[1])/2],w=Math.hypot(A[0]-B[0],A[1]-B[1]);if(w<3)continue;
      const T=Q(h,tp),Bt=Q(h,bt),op=Math.hypot(T[0]-Bt[0],T[1]-Bt[1])/w,of=Math.max(.1,Math.min(1,(op-.07)/.2));
      const EW=w*1.5*(.75+.35*h.amt),EH=EW*1.05*of;let iv=[0,0];if(has){const I=Q(h,ir);const dx=I[0]-c[0],dy=I[1]-c[1];iv=[Math.max(-.16,Math.min(.16,(dx*Math.cos(g.a)+dy*Math.sin(g.a))/w*1.4))*EW,Math.max(-.08,Math.min(.08,(-dx*Math.sin(g.a)+dy*Math.cos(g.a))/w))*EW]}
      x.save();x.translate(c[0],c[1]-EH*.12);x.rotate(g.a);
      x.beginPath();x.ellipse(0,0,EW/2,EH/2,0,0,TAU);x.fillStyle='#fff';x.fill();x.save();x.clip();
      const gr=x.createLinearGradient(0,-.45*EW,0,.45*EW);gr.addColorStop(0,'#1e1250');gr.addColorStop(.5,'#5b3fd9');gr.addColorStop(1,'#80e6ff');
      x.fillStyle=gr;x.beginPath();x.ellipse(iv[0],iv[1]+EW*.03,EW*.33,EW*.45,0,0,TAU);x.fill();x.fillStyle='#110a28';x.beginPath();x.ellipse(iv[0],iv[1]+EW*.06,EW*.14,EW*.21,0,0,TAU);x.fill();
      const tw=1+.25*Math.sin(h.t*5+sd);x.fillStyle='#fff';x.beginPath();x.arc(iv[0]-EW*.11,iv[1]-EW*.16,EW*.1*tw,0,TAU);x.fill();x.beginPath();x.arc(iv[0]+EW*.11,iv[1]+EW*.13,EW*.045,0,TAU);x.fill();
      star5(x,iv[0]+EW*.02,iv[1]-EW*.02,EW*.05*tw,'rgba(255,255,255,.85)',h.t);x.restore();
      x.strokeStyle='#120a20';x.lineCap='round';x.lineWidth=EW*.09;x.beginPath();x.ellipse(0,0,EW/2,EH/2,0,Math.PI*1.03,Math.PI*1.97);x.stroke();
      x.lineWidth=EW*.06;for(let k=0;k<3;k++){const an=Math.PI*(sd>0?1.92+k*.05:1.08-k*.05),px=Math.cos(an)*EW/2,py=Math.sin(an)*EH/2;x.beginPath();x.moveTo(px,py);x.lineTo(px+sd*EW*(.12+k*.03),py-EW*(.1+k*.05));x.stroke()}
      x.lineWidth=EW*.035;x.beginPath();x.ellipse(0,0,EW/2,EH/2,0,Math.PI*.2,Math.PI*.8);x.stroke();x.restore()}},
  mangaEmo(x,h){const g=h.g,b=g.bs||{},t=h.t,F=hd(h),U=F.U,d=g.d;
    if(g.smile>.35){for(const i of [205,425]){const p=Q(h,i);x.save();x.translate(p[0],p[1]);x.rotate(g.a);const gl=x.createRadialGradient(0,0,0,0,0,d*.45);gl.addColorStop(0,'rgba(255,90,130,.55)');gl.addColorStop(1,'rgba(255,90,130,0)');x.fillStyle=gl;x.beginPath();x.arc(0,0,d*.45,0,TAU);x.fill();
      x.strokeStyle='rgba(235,40,90,.9)';x.lineWidth=d*.05;x.lineCap='round';for(let k=-2;k<=2;k++){x.beginPath();x.moveTo(k*d*.1-d*.05,d*.1);x.lineTo(k*d*.1+d*.05,-d*.1);x.stroke()}x.restore()}
      const r=RNG(Math.floor(t*3)+h.i);for(let k=0;k<3;k++){const p=h.fw([g.faceC[0]+g.ex[0]*(r()*2-1)*1.7*U,g.faceC[1]+g.ex[1]*(r()*2-1)*1.7*U-r()*.8*U]).p;star5(x,p[0],p[1],d*.12*(.6+.4*Math.sin(t*6+k)),'#fff7a8',t)}}
    if((b.browDown||0)>.35){const p=h.fw([g.top[0]+g.ex[0]*.75*U-g.ey[0]*.05*U,g.top[1]+g.ex[1]*.75*U-g.ey[1]*.05*U]).p;const s=d*.32*(1+.15*Math.sin(t*10));x.save();x.translate(p[0],p[1]);x.strokeStyle='#e8102e';x.lineWidth=s*.28;x.lineCap='round';
      for(let k=0;k<4;k++){x.save();x.rotate(k*Math.PI/2);x.beginPath();x.arc(s*.75,s*.75,s*.55,Math.PI*1.05,Math.PI*1.45);x.stroke();x.restore()}x.restore()}
    if((b.browUp||0)>.4&&g.smile<.3&&g.surp<.45){const base=h.fw([g.top[0]-g.ex[0]*.95*U+g.ey[0]*.35*U,g.top[1]-g.ex[1]*.95*U+g.ey[1]*.35*U]).p;const yy=((t*.5)%1)*d*.6;drop(x,base[0]+g.ey[0]*yy,base[1]+g.ey[1]*yy,d*.13,g.a,'rgba(120,200,255,.95)')}
    if(g.surp>.45){const c=h.fw(g.faceC).p;x.save();x.strokeStyle='rgba(20,20,30,.85)';x.lineCap='round';for(let k=0;k<20;k++){const a=k/20*TAU+t*.3,r1=1.75*U*(1+.05*Math.sin(t*12+k)),r2=r1+(k%2?.35:.6)*U;x.lineWidth=U*(k%2?.03:.05);x.beginPath();x.moveTo(c[0]+Math.cos(a)*r1,c[1]+Math.sin(a)*r1*1.1);x.lineTo(c[0]+Math.cos(a)*r2,c[1]+Math.sin(a)*r2*1.1);x.stroke()}x.restore();
      const p=h.fw([g.top[0]+g.ex[0]*1.05*U-g.ey[0]*.55*U,g.top[1]+g.ex[1]*1.05*U-g.ey[1]*.55*U]).p;excl(x,p[0],p[1],U*.55*(1+.12*Math.sin(t*14)),g.a+.2)}}
};
function excl(x,px,py,s,a){x.save();x.translate(px,py);x.rotate(a);x.fillStyle='#ffe23d';x.strokeStyle='#1a1020';x.lineWidth=s*.09;x.lineJoin='round';
  for(const dx of [-.22,.22]){x.beginPath();x.moveTo(dx*s-s*.12,-s*.5);x.lineTo(dx*s+s*.12,-s*.5);x.lineTo(dx*s+s*.06,s*.18);x.lineTo(dx*s-s*.06,s*.18);x.closePath();x.fill();x.stroke();x.beginPath();x.arc(dx*s,s*.38,s*.09,0,TAU);x.fill();x.stroke()}x.restore()}

/* ===================== Animations supplémentaires (particules) ===================== */
// Chaque effet reçoit c = {G (géométries), W,H,dt,t,S (échelle), fw (position après déformation), amt, photo, st (mémoire)}
const R0=(a,b)=>a+Math.random()*(b-a);
function warm(c,step){if(!c.st.init){c.st.init=1;c.st.p=c.st.p||[];for(let i=0;i<45;i++)step(.035,true)}}
const FXP={
  tears(x,c){const st=c.st;st.p=st.p||[];const S=c.S;
    const step=(dt,silent)=>{for(const g of c.G){const on=c.photo||g.smile>.45||(g.open>.3&&g.smile>.25);if(!on)continue;
        for(const [i,sd] of [[33,-1],[263,1]]){const p=c.fw(g.P(i)).p;for(let k=0;k<2;k++)st.p.push({x:p[0],y:p[1],vx:(g.ex[0]*sd*R0(140,300)-g.ey[0]*R0(60,180))*S,vy:(g.ex[1]*sd*R0(140,300)-g.ey[1]*R0(60,180))*S,r:R0(.07,.12)*g.d,life:1})}}
      for(const q of st.p){q.vy+=900*S*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt*.8}st.p=st.p.filter(q=>q.life>0&&q.y<c.H+20).slice(-260)};
    warm(c,step);step(c.dt);for(const q of st.p){x.globalAlpha=Math.min(1,q.life*1.5);drop(x,q.x,q.y,q.r,Math.atan2(q.vy,q.vx)-Math.PI/2+Math.PI,'rgba(110,190,255,.92)')}x.globalAlpha=1;return true},
  orbit(x,c){const t=c.t,st=c.st;st.p=st.p||[];
    for(const g of c.G){const U=g.faceW/2,o=c.fw([g.mid[0]-g.ey[0]*.5*g.faceH,g.mid[1]-g.ey[1]*.5*g.faceH]).p;const items=[];
      for(let k=0;k<10;k++){const a=t*1.5+k*TAU/10,z=Math.sin(a);items.push({x:o[0]+Math.cos(a)*1.5*U*Math.cos(g.a)-z*.35*U*Math.sin(g.a),y:o[1]+Math.cos(a)*1.5*U*Math.sin(g.a)+z*.35*U*Math.cos(g.a),z,k})}
      items.sort((p,q)=>p.z-q.z);for(const it of items){const s=(.55+.45*(it.z+1)/2)*.22*U;x.globalAlpha=it.z<0?.6:1;if(it.k%2)heart(x,it.x,it.y,s*1.1,it.k%4===1?'#ff2e74':'#ff8ab8');else star5(x,it.x,it.y,s,'#ffd93d',t*2+it.k)}x.globalAlpha=1;
      if((g.bs&&g.bs.pucker>.45)||(c.photo&&Math.random()<.05)){const m=c.fw(g.mouth).p;st.p.push({x:m[0],y:m[1],vx:R0(-30,30)*c.S,vy:-R0(80,150)*c.S,r:R0(.12,.22)*g.d,life:1})}}
    for(const q of st.p){q.x+=q.vx*c.dt;q.y+=q.vy*c.dt;q.life-=c.dt*.6;x.globalAlpha=Math.max(0,q.life);heart(x,q.x,q.y,q.r,'#ff3d7f')}x.globalAlpha=1;st.p=st.p.filter(q=>q.life>0);return true},
  surprise(x,c){const t=c.t;for(const g of c.G){if(g.surp<.3)continue;const k=Math.min(1,(g.surp-.3)/.4),U=g.faceW/2,cc=c.fw(g.faceC).p;
      x.save();x.globalAlpha=.75*k;x.strokeStyle='#fff';x.lineCap='round';for(let i=0;i<26;i++){const a=i/26*TAU,r1=1.9*U,r2=r1+(.5+.5*((i*7)%3))*U*k;x.lineWidth=U*.04;x.beginPath();x.moveTo(cc[0]+Math.cos(a)*r1,cc[1]+Math.sin(a)*r1*1.15);x.lineTo(cc[0]+Math.cos(a)*r2,cc[1]+Math.sin(a)*r2*1.15);x.stroke()}x.restore();
      const p=c.fw([g.top[0]-g.ey[0]*.7*U,g.top[1]-g.ey[1]*.7*U]).p;excl(x,p[0],p[1],U*.7*k*(1+.1*Math.sin(t*15)),g.a);
      for(let i=0;i<5;i++){const a=t*3+i*TAU/5;star5(x,p[0]+Math.cos(a)*U*.9,p[1]+Math.sin(a)*U*.3-U*.1,U*.1*k,'#ffe23d',t*4)}}return true},
  flames(x,c){const st=c.st,S=c.S;st.p=st.p||[];
    const step=(dt)=>{for(const g of c.G){const pts=g.oval;for(let k=0;k<7;k++){const p=pts[Math.floor(Math.random()*pts.length)];const q=c.fw(p).p,cc=c.fw(g.faceC).p;
        const ox=cc[0]+(q[0]-cc[0])*1.12,oy=cc[1]+(q[1]-cc[1])*1.12;st.p.push({x:ox,y:oy,vx:R0(-25,25)*S,vy:-R0(140,280)*S,r:R0(.22,.4)*g.d,life:1,dec:R0(1.2,1.9),ph:R0(0,6)})}}
      for(const q of st.p){q.x+=(q.vx+Math.sin(c.t*9+q.ph)*40*S)*dt;q.y+=q.vy*dt;q.life-=dt*q.dec}st.p=st.p.filter(q=>q.life>0).slice(-420)};
    warm(c,step);step(c.dt);x.save();x.globalCompositeOperation='lighter';
    for(const q of st.p){const r=q.r*(.5+q.life*.8);const gr=x.createRadialGradient(q.x,q.y,0,q.x,q.y,r);gr.addColorStop(0,'rgba(255,250,200,'+(.9*q.life)+')');gr.addColorStop(.35,'rgba(255,160,0,'+(.75*q.life)+')');gr.addColorStop(1,'rgba(255,30,0,0)');x.fillStyle=gr;x.beginPath();x.arc(q.x,q.y,r,0,TAU);x.fill()}
    x.restore();return true},
  lights(x,c){const W=c.W,H=c.H,t=c.t,S=c.S;const C=['#ff3048','#2ee66b','#ffd23f','#3fa8ff','#ff5ce1'];x.save();x.strokeStyle='#1f3a1f';x.lineWidth=2.5*S;
    const sw=(u)=>{const k=(u*2)%1;return H*(.035+.07*Math.sin(Math.PI*k))};x.beginPath();for(let i=0;i<=60;i++){const u=i/60;i?x.lineTo(u*W,sw(u)):x.moveTo(0,sw(0))}x.stroke();
    const n=16;for(let i=0;i<n;i++){const u=(i+.5)/n,px=u*W,py=sw(u)+7*S;const on=Math.sin(t*3+i*1.7)>-.2;const col=C[i%5];
      if(on){x.globalCompositeOperation='lighter';const gr=x.createRadialGradient(px,py,0,px,py,22*S);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.beginPath();x.arc(px,py,22*S,0,TAU);x.fill();x.globalCompositeOperation='source-over'}
      x.fillStyle='#333';x.fillRect(px-3*S,py-9*S,6*S,5*S);x.fillStyle=on?col:'rgba(90,90,90,.9)';x.beginPath();x.ellipse(px,py+2*S,6*S,9*S,0,0,TAU);x.fill()}
    x.restore();return true},
  noseGlow(x,c){x.save();x.globalCompositeOperation='lighter';for(const g of c.G){const p=c.fw(g.tip).p,r=g.d*(.55+.15*Math.sin(c.t*5));const gr=x.createRadialGradient(p[0],p[1],0,p[0],p[1],r);
      gr.addColorStop(0,'rgba(255,60,60,'+(.55+.35*Math.sin(c.t*5))+')');gr.addColorStop(1,'rgba(255,0,0,0)');x.fillStyle=gr;x.beginPath();x.arc(p[0],p[1],r,0,TAU);x.fill()}x.restore();return true}
};

/* ===================== Peintures sur le maillage (vieillissement) ===================== */
// u = {uvP, uvCtr, EYE_L, EYE_R} : coordonnées dans la texture du visage canonique (512 × 512)
const lerp=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
function wline(x,pts,dark,lite,w){x.lineCap='round';x.lineJoin='round';const pathOf=off=>{x.beginPath();pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]+off):x.moveTo(p[0],p[1]+off))};
  pathOf(w*.9);x.strokeStyle=lite;x.lineWidth=w*.8;x.stroke();pathOf(0);x.strokeStyle=dark;x.lineWidth=w;x.stroke()}
const PAINTS={
  wrinkles:{norm(x,u){const P=u.uvP,cx=P(1)[0];const D='rgba(70,35,22,.68)',L='rgba(255,236,222,.45)';if('filter' in x)x.filter='blur(1.3px)';
      for(let j=1;j<=4;j++){const f=j/5.2;const a=lerp(P(70),P(103),f),m=lerp(P(9),P(10),f),b=lerp(P(300),P(332),f);const pts=[];for(let s=0;s<=16;s++){const v=s/16;const q=v<.5?lerp(a,m,v*2):lerp(m,b,(v-.5)*2);pts.push([q[0],q[1]+Math.sin(v*9+j)*2.2])}wline(x,pts,D,L,3.4)}
      for(const sd of [-7,7]){const a=P(9),b=P(168);wline(x,[[a[0]+sd,a[1]+4],[b[0]+sd*.6,b[1]-6]],D,L,2.6)}
      for(const i of [33,263]){const p=P(i),o=Math.sign(p[0]-cx);for(const an of [-.45,-.1,.25,.55]){const a=[p[0]+o*6,p[1]],b=[p[0]+o*(6+Math.cos(an)*36),p[1]+Math.sin(an)*36];wline(x,[a,lerp(a,b,.5).map((v,k)=>v+(k?3:0)),b],D,L,2.6)}}
      for(const ids of [[33,7,163,144,145,153,154,155,133],[263,249,390,373,374,380,381,382,362]])for(const dy of [14,26]){wline(x,ids.map(i=>{const p=P(i);return [p[0],p[1]+dy]}),D,L,2.4)}
      for(const [n,m] of [[203,61],[423,291]]){const a=P(n),b=P(m),o=Math.sign(b[0]-cx);wline(x,[[a[0]+o*2,a[1]-6],[a[0]+o*12,a[1]+18],[b[0]+o*12,b[1]+4],[b[0]+o*6,b[1]+30]],D,L,3.6);wline(x,[[b[0]+o*3,b[1]+8],[b[0]+o*6,b[1]+44]],D,L,2.6)}
      const lp=P(0);for(const sd of [-10,0,10])wline(x,[[lp[0]+sd,lp[1]-4],[lp[0]+sd*1.2,lp[1]-18]],D,L,1.8)}},
  spots:{tint(x,u){const P=u.uvP;for(const [i,dx,dy,r] of [[67,10,8,9],[297,-14,12,7],[109,-6,20,6],[118,0,0,10],[347,6,-4,8],[50,-18,10,6],[280,14,14,7],[151,22,-6,5]]){const p=P(i);const g=x.createRadialGradient(p[0]+dx,p[1]+dy,0,p[0]+dx,p[1]+dy,r);g.addColorStop(0,'rgba(130,75,30,.75)');g.addColorStop(1,'rgba(130,75,30,0)');x.fillStyle=g;x.fillRect(p[0]+dx-r,p[1]+dy-r,2*r,2*r)}}},
  smooth:{}
};

/* ===================== Catalogue ===================== */
FUN_SVG.elfHat={vb:[260,225],svg:`<path d="M30 192Q58 84 150 42Q214 14 240 60Q200 50 172 82Q142 122 232 192Z" fill="#1fa34a" stroke="#0b5a26" stroke-width="5" stroke-linejoin="round"/><path d="M60 170Q120 96 176 70" fill="none" stroke="#5fd67f" stroke-width="7" stroke-linecap="round" opacity=".6"/><path d="M16 186Q130 160 244 186L238 216Q130 194 22 216Z" fill="#e8283b" stroke="#8a0f1c" stroke-width="5" stroke-linejoin="round"/><g fill="#fff"><circle cx="44" cy="200" r="6"/><circle cx="88" cy="193" r="6"/><circle cx="132" cy="190" r="6"/><circle cx="176" cy="193" r="6"/><circle cx="220" cy="200" r="6"/></g><circle cx="242" cy="62" r="17" fill="#ffd43b" stroke="#a87400" stroke-width="4"/><path d="M231 66h22M242 66v10" stroke="#a87400" stroke-width="3" stroke-linecap="round"/>`};
Object.assign(FUN_ACC,{
  elfHat:{anc:'top',w:3.5,px:.42,py:.86,dy:.12,anim:'swing'},
  afroNat:{proc:'afroNat',layer:0,slot:'top'},spiky:{proc:'spiky',layer:0,slot:'top'},mangaGold:{proc:'mangaGold',layer:0,slot:'top'},
  heroBack:{proc:'heroBack',layer:0,slot:'top'},heroBangs:{proc:'heroBangs',slot:'top'},madHair:{proc:'madHair',layer:0,slot:'top'},
  crest:{proc:'crest',layer:0,slot:'top'},discoWig:{proc:'discoWig',layer:0,slot:'top'},babyCurl:{proc:'babyCurl',slot:'top'},
  whiteBrows:{proc:'whiteBrows',slot:'brows'},grandBeard:{proc:'grandBeard',slot:'mouth'},grandMust:{proc:'grandMust',slot:'mouth'},
  mangaEyes:{proc:'mangaEyes',slot:'eyes'},mangaEmo:{proc:'mangaEmo',slot:'emo'}
});
// Animations des accessoires existants : oreilles qui bougent, langue qui frétille, chapeaux qui se balancent
for(const k of ['bunnyEars','dogEars','catEars','pigEars','bearEars','pandaEars'])FUN_ACC[k].anim='ears';
FUN_ACC.dogTongue.anim='wobble';FUN_ACC.santaHat.anim='swing';FUN_ACC.witchHat.anim='swing';FUN_ACC.partyHat.anim='swing';FUN_ACC.redNose.anim='pulse';FUN_ACC.clownNose.anim='pulse';

// 3.4 (après essais) : Animaux, Coiffures, Vieillissement et Accessoires dessinés jugés peu réalistes et retirés.
// Les transformations réalistes (coiffure, âge, animal) se font sur photo avec l'IA, dans Caricatures IA.
FUN_CATS.splice(0,FUN_CATS.length,['deform','Déformations'],['fete','Fêtes'],['makeup','Maquillage'],['art','Artistiques'],['live','Animés']);
window.FUN_CAT_INFO={
  hair:'Coiffures dessinées et posées sur ta tête par l\'appareil. « Crâne chauve » et les couleurs modifient tes vrais cheveux, repérés sur l\'appareil (meilleur résultat avec des cheveux courts ou attachés). Effets amusants, pas une IA réaliste.',
  age:'Vieillissement pour rire : rides et taches peintes, traits affaissés, cheveux blanchis sur l\'appareil. Ce n\'est pas une prédiction réaliste de ton visage.',
  live:'Effets animés. Certains réagissent à ton visage : bouche ouverte, sourire, sourcils, bisou. Sur une photo, ils s\'affichent directement.',
  art:'Un seul effet artistique à la fois : le dernier choisi remplace le précédent.'
};
for(const id of ['afro','blonde','punk'])(FUN_FILTERS.find(f=>f.id===id)||{}).cat='hair';
const renne=FUN_FILTERS.find(f=>f.id==='renne');if(renne)renne.fx=['snow','noseGlow'];
const chien=FUN_FILTERS.find(f=>f.id==='chien');if(chien)chien.hint='Ouvre la bouche : la langue sort et frétille !';
FUN_FILTERS.push(
  // Coiffures
  {id:'chauve',cat:'hair',name:'Crâne chauve',e:'👨‍🦲',hair:'bald',def:1,hint:'Meilleur résultat avec des cheveux courts ou attachés.'},
  {id:'afronat',cat:'hair',name:'Coiffure afro',e:'🧑🏾‍🦱',acc:['afroNat'],def:1},
  {id:'herisse',cat:'hair',name:'Cheveux hérissés',e:'🦔',acc:['spiky'],def:.85},
  {id:'punkrase',cat:'hair',name:'Punk rasé',e:'🤘',hair:'bald',acc:['crest'],def:1},
  {id:'mangaor',cat:'hair',name:'Manga guerrier doré',e:'💥',acc:['mangaGold'],def:.9},
  {id:'mangahero',cat:'hair',name:'Manga héroïne',e:'🌸',acc:['heroBack','heroBangs'],def:1},
  {id:'savant',cat:'hair',name:'Savant fou',e:'🧪',hair:'bald',acc:['madHair','whiteBrows'],def:1},
  {id:'disco',cat:'hair',name:'Perruque disco',e:'🪩',acc:['discoWig'],def:1},
  {id:'arcciel',cat:'hair',name:'Cheveux arc-en-ciel',e:'🌈',hair:'rainbow',def:.9,hint:'Tes vrais cheveux changent de couleur.'},
  {id:'roses',cat:'hair',name:'Cheveux roses',e:'🩷',hair:'pink',def:.85},
  {id:'bleus',cat:'hair',name:'Cheveux bleus',e:'💙',hair:'blue',def:.85},
  // Vieillissement
  {id:'rides',cat:'age',name:'Rides exagérées',e:'👴',paint:['wrinkles'],warp:['old:.55'],def:.85},
  {id:'blancs',cat:'age',name:'Cheveux et sourcils blancs',e:'🤍',hair:'white',acc:['whiteBrows'],def:.95},
  {id:'papybarbe',cat:'age',name:'Barbe de grand-père',e:'🧓',acc:['grandBeard','grandMust'],def:.9},
  {id:'vieillard',cat:'age',name:'Papi rigolo',e:'🦳',paint:['wrinkles','spots'],warp:['old'],hair:'white',acc:['whiteBrows','grandMust','roundGlasses'],def:.9},
  {id:'bebe2',cat:'age',name:'Bébé tout neuf',e:'🍼',warp:['eyes:.75','nose:-.55','mouth:-.45','chin:1.1','cheeks:.45'],paint:['smooth','blush'],hair:'bald',acc:['babyCurl'],def:.9},
  // Animés
  {id:'langue',cat:'live',name:'Langue de chien',e:'👅',acc:['dogTongue','dogNose'],def:1,hint:'Ouvre la bouche !'},
  {id:'mangayeux',cat:'live',name:'Yeux manga',e:'🌟',acc:['mangaEyes'],def:.9,hint:'Les yeux suivent ton regard et clignent avec toi.'},
  {id:'mangaemo',cat:'live',name:'Émotions manga',e:'💢',acc:['mangaEmo'],def:1,noInt:true,hint:'Souris, fronce les sourcils ou fais une tête surprise !'},
  {id:'larmes',cat:'live',name:'Larmes de rire',e:'😂',fx:'tears',def:1,hint:'Éclate de rire !'},
  {id:'coeursetoiles',cat:'live',name:'Cœurs et étoiles',e:'💫',fx:'orbit',def:1,hint:'Fais un bisou !'},
  {id:'surprise',cat:'live',name:'Tête de surprise',e:'😲',warp:['surprise'],fx:'surprise',def:1,hint:'Lève les sourcils et ouvre grand la bouche !'},
  {id:'flammes',cat:'live',name:'Tête en feu',e:'☄️',fx:'flames',def:1},
  // Fêtes
  {id:'guirlande',cat:'fete',name:'Guirlande de Noël',e:'🎄',fx:['lights','snow'],def:1},
  {id:'lutin',cat:'fete',name:'Lutin de Noël',e:'🧝',acc:['elfHat'],fx:'snow',def:1}
);
{const keep=new Set(FUN_CATS.map(c=>c[0]));for(let i=FUN_FILTERS.length-1;i>=0;i--)if(!keep.has(FUN_FILTERS[i].cat))FUN_FILTERS.splice(i,1)}
window.FUN_PROC=PROC;window.FUN_FXP=FXP;window.FUN_PAINTS_PLUS=PAINTS;
window.FUN_HAIR_COL={pink:[1,.35,.7],blue:[.2,.55,1]};
})();
