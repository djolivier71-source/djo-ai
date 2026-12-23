/* ORIA FUN STUDIO — module 1 : filtres fun gratuits et locaux (commun PRO et EASY).
   - Suivi du visage : MediaPipe Face Landmarker (Google, Apache 2.0), copie locale dans vendor/mediapipe :
     478 points 3D par visage, plusieurs visages à la fois, sur l'appareil, aucune image envoyée.
   - Rendu WebGL en 4 passes : maquillage peint sur le maillage du visage (coordonnées UV du maillage canonique
     MediaPipe) → déformations (loupes, pincements, glissements, tourbillon) → accessoires et animations
     (Canvas 2D, dessins originaux de fun-assets.js) → effet artistique (crayon, peinture, BD…).
   - Idées reprises de Jeeliz FaceFilter (Apache 2.0) : déclencheurs d'expression (bouche ouverte, sourire)
     et lissage du suivi. Le moteur Jeeliz n'est pas utilisé : il ne fournit que la position de la tête,
     pas les points du visage nécessaires aux déformations et au maquillage.
   Fonctionne sans clé, sans compte, et hors connexion une fois les fichiers en cache. */
'use strict';
(function(){
const view=document.getElementById('v-fun');if(!view)return;
const me=document.currentScript||[...document.scripts].find(s=>/fun\.js(\?|$)/.test(s.src));
const ROOT=new URL('.',me?me.src:location.href).href;           // dossier du moteur commun (racine)
const MP=ROOT+'vendor/mediapipe/';
const FUN_FILES=['fun.js','fun-assets.js','fun-mesh.js','vendor/mediapipe/vision_bundle.mjs','vendor/mediapipe/vision_wasm_internal.js','vendor/mediapipe/vision_wasm_internal.wasm','vendor/mediapipe/face_landmarker.task'];
const st=(k,d)=>{try{return typeof store!=='undefined'?store.get(k,d):d}catch(e){return d}};
const sv=(k,v)=>{try{if(typeof store!=='undefined')store.set(k,v)}catch(e){}};
const T=(m,bad)=>{if(typeof toast==='function')toast(m,bad)};
const escH=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icn=n=>typeof ic==='function'?ic(n):'';

/* ===================== Suivi des visages (MediaPipe) ===================== */
let LM=null,lmMode='',lmLoad=null,lmDelegate='';
async function tracker(mode){
  if(!LM){
    lmLoad=lmLoad||(async()=>{
      const v=await import(MP+'vision_bundle.mjs');
      const fs=await v.FilesetResolver.forVisionTasks(MP.replace(/\/$/,''));
      const o=d=>({baseOptions:{modelAssetPath:MP+'face_landmarker.task',delegate:d},runningMode:mode,numFaces:4,
        minFaceDetectionConfidence:.4,minFacePresenceConfidence:.4,minTrackingConfidence:.4,outputFaceBlendshapes:true});
      try{LM=await v.FaceLandmarker.createFromOptions(fs,o('GPU'));lmDelegate='GPU'}
      catch(e){LM=await v.FaceLandmarker.createFromOptions(fs,o('CPU'));lmDelegate='CPU'}
      lmMode=mode;
    })().catch(e=>{lmLoad=null;throw e});
    await lmLoad;
  }
  if(lmMode!==mode){await LM.setOptions({runningMode:mode});lmMode=mode}
  return LM;
}
function bsOf(r,i){const o={open:0,smile:0};const c=r.faceBlendshapes&&r.faceBlendshapes[i];if(c&&c.categories)for(const k of c.categories){if(k.categoryName==='jawOpen')o.open=k.score;if(k.categoryName==='mouthSmileLeft'||k.categoryName==='mouthSmileRight')o.smile=Math.max(o.smile,k.score)}return o}
// Photo : recherche approfondie (image entière + tuiles agrandies) pour trouver aussi les petits visages des photos de groupe
async function detectPhoto(cv){
  const lm=await tracker('IMAGE');const W=cv.width,H=cv.height,faces=[];
  const add=(r,ox,oy,sw,sh)=>r.faceLandmarks.forEach((L,i)=>{
    const pts=new Float32Array(L.length*3);for(let k=0;k<L.length;k++){pts[k*3]=ox+L[k].x*sw;pts[k*3+1]=oy+L[k].y*sh;pts[k*3+2]=L[k].z*sw}
    const cx=pts[3],cy=pts[4],e=Math.hypot(pts[33*3]-pts[263*3],pts[33*3+1]-pts[263*3+1]);
    if(e<6)return;
    if(faces.some(f=>Math.hypot(f.pts[3]-cx,f.pts[4]-cy)<.6*Math.max(e,f.e)))return;
    faces.push({pts,e,bs:bsOf(r,i)})});
  const run=(sx,sy,sw,sh)=>{const k=Math.min(4,768/Math.max(sw,sh));const c=document.createElement('canvas');c.width=Math.round(sw*k);c.height=Math.round(sh*k);
    c.getContext('2d').drawImage(cv,sx,sy,sw,sh,0,0,c.width,c.height);add(lm.detect(c),sx,sy,sw,sh)};
  run(0,0,W,H);
  for(const g of [2,3]){const tw=Math.min(W,W/g*1.5),th=Math.min(H,H/g*1.5);
    for(let i=0;i<g;i++)for(let j=0;j<g;j++){await new Promise(r=>setTimeout(r,0));
      run(Math.max(0,Math.min(W-tw,(i+.5)*W/g-tw/2)),Math.max(0,Math.min(H-th,(j+.5)*H/g-th/2)),tw,th)}}
  return faces.slice(0,10);
}

/* ===================== Géométrie du visage ===================== */
const P=(f,i)=>[f.pts[i*3],f.pts[i*3+1]];
const avg=(f,ids)=>{let x=0,y=0;for(const i of ids){x+=f.pts[i*3];y+=f.pts[i*3+1]}return [x/ids.length,y/ids.length]};
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const LIPS_O=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const LIPS_I=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];
const EYE_L=[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7];
const EYE_R=[263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249];
const BROW_L=[46,53,52,65,55],BROW_R=[276,283,282,295,285];
function geo(f){
  const eL=avg(f,[33,133,159,145]),eR=avg(f,[362,263,386,374]);
  const d=Math.max(4,Math.hypot(eR[0]-eL[0],eR[1]-eL[1])),a=Math.atan2(eR[1]-eL[1],eR[0]-eL[0]);
  const ex=[Math.cos(a),Math.sin(a)],ey=[-Math.sin(a),Math.cos(a)];
  const mid=[(eL[0]+eR[0])/2,(eL[1]+eR[1])/2],top=P(f,10),chin=P(f,152),nose=P(f,4);
  const faceH=Math.hypot(top[0]-chin[0],top[1]-chin[1]);
  const yaw=((nose[0]-mid[0])*ex[0]+(nose[1]-mid[1])*ex[1])/d;
  const ul=P(f,13),lo=P(f,14);const geoOpen=Math.hypot(ul[0]-lo[0],ul[1]-lo[1])/d;
  const open=Math.max(f.bs?f.bs.open:0,Math.min(1,(geoOpen-.08)*3.2)),smile=f.bs?f.bs.smile:0;
  return {eL,eR,d,a,ex,ey,mid,top,chin,nose,tip:P(f,1),lip:P(f,164),mouth:avg(f,[13,14,61,291]),ul,lo,
    cheekL:P(f,205),cheekR:P(f,425),faceC:[(top[0]+chin[0])/2,(top[1]+chin[1])/2],faceH,yaw,open,smile};
}

/* ===================== Déformations ===================== */
// Une opération : t (1 loupe/pincement, 2 glissement, 3 tourbillon, 4 miroir déformant, 5 miroir symétrique)
function warpOps(faces,active,W,H,time){
  const ops=[];
  const bul=(c,rx,ry,a,s)=>ops.push({t:1,c,rx,ry,a,s:Math.max(-.6,Math.min(.6,s))});
  const sh=(c,r,v)=>{const n=Math.hypot(v[0],v[1]),m=.55*r;if(n>m){v=[v[0]*m/n,v[1]*m/n]}ops.push({t:2,c,rx:r,ry:r,v})};
  const add=(c,v,k)=>[c[0]+v[0]*k,c[1]+v[1]*k];
  const gl=[];
  for(const [id,amt] of active){const F=FUN_FILTERS.find(x=>x.id===id);if(F&&F.warp)for(const w of F.warp){const [n,m]=w.split(':');gl.push([n,amt*(m?+m:1)])}}
  if(!gl.length)return ops;
  for(const f of faces){const g=geo(f);
    for(const [n,s] of gl){
      if(n==='eyes'){bul(g.eL,.85*g.d,.72*g.d,g.a,.62*s);bul(g.eR,.85*g.d,.72*g.d,g.a,.62*s)}
      else if(n==='nose')bul(add(g.nose,g.ey,.05*g.d),.8*g.d,.85*g.d,g.a,.62*s);
      else if(n==='mouth')bul(g.mouth,1.25*g.d,.85*g.d,g.a,.6*s);
      else if(n==='cheeks'){bul(add(g.cheekL,g.ex,-.18*g.d),.95*g.d,.95*g.d,g.a,.55*s);bul(add(g.cheekR,g.ex,.18*g.d),.95*g.d,.95*g.d,g.a,.55*s)}
      else if(n==='head')bul(add(g.mid,g.ey,-.1*g.d),1.15*g.faceH,1.2*g.faceH,g.a,.5*s);
      else if(n==='chin')bul(add(g.chin,g.ey,-.3*g.d),1.15*g.d,.95*g.d,g.a,-.6*s);
      else if(n==='alien'){bul(add(g.eL,g.ey,-.08*g.d),.95*g.d,.75*g.d,g.a,.6*s);bul(add(g.eR,g.ey,-.08*g.d),.95*g.d,.75*g.d,g.a,.6*s);
        bul(add(g.top,g.ey,.1*g.d),1.5*g.d,1.1*g.d,g.a,.4*s);bul(add(g.chin,g.ey,-.3*g.d),1.1*g.d,.9*g.d,g.a,-.55*s);bul(g.mouth,.8*g.d,.5*g.d,g.a,-.35*s)}
      else if(n==='long'){sh(g.top,1.4*g.d,[-g.ey[0]*.55*g.d*s,-g.ey[1]*.55*g.d*s]);sh(g.chin,1.3*g.d,[g.ey[0]*.6*g.d*s,g.ey[1]*.6*g.d*s])}
      else if(n==='squash'){sh(g.top,1.4*g.d,[g.ey[0]*.5*g.d*s,g.ey[1]*.5*g.d*s]);sh(g.chin,1.3*g.d,[-g.ey[0]*.5*g.d*s,-g.ey[1]*.5*g.d*s]);
        bul(add(g.cheekL,g.ex,-.2*g.d),.9*g.d,.9*g.d,g.a,.3*s);bul(add(g.cheekR,g.ex,.2*g.d),.9*g.d,.9*g.d,g.a,.3*s)}
      else if(n==='swirl')ops.push({t:3,c:g.faceC,rx:.85*g.faceH,ry:.85*g.faceH,s:3.2*s*(f===faces[0]?1:-1)});
    }}
  for(const [n,s] of gl){
    if(n==='funhouse')ops.push({t:4,amp:s,time});
    if(n==='mirror')ops.push({t:5,x:faces.length?geo(faces[0]).faceC[0]:W/2});
  }
  return ops.slice(0,32);
}
// Même calcul que le shader (sortie → source)
function invPt(ops,p,W,H){
  let x=p[0],y=p[1];
  for(let i=ops.length-1;i>=0;i--){const o=ops[i];
    if(o.t===1){const dx=x-o.c[0],dy=y-o.c[1],c=Math.cos(o.a),s=Math.sin(o.a);let lx=c*dx+s*dy,ly=-s*dx+c*dy;const qx=lx/o.rx,qy=ly/o.ry,t2=qx*qx+qy*qy;
      if(t2<1){const f=1-o.s*(1-t2)*(1-t2);lx*=f;ly*=f;x=o.c[0]+c*lx-s*ly;y=o.c[1]+s*lx+c*ly}}
    else if(o.t===2){const dx=x-o.c[0],dy=y-o.c[1],t2=(dx*dx+dy*dy)/(o.rx*o.rx);if(t2<1){const w=(1-t2)*(1-t2);x-=o.v[0]*w;y-=o.v[1]*w}}
    else if(o.t===3){const dx=x-o.c[0],dy=y-o.c[1],t=Math.hypot(dx,dy)/o.rx;if(t<1){const an=o.s*(1-t)*(1-t),c=Math.cos(an),s=Math.sin(an);x=o.c[0]+c*dx-s*dy;y=o.c[1]+s*dx+c*dy}}
    else if(o.t===4){const v=y/H;x=W/2+(x-W/2)*(1-o.amp*.33*Math.cos(Math.PI*(v-.5)))+o.amp*.035*W*Math.sin(v*12.566+o.time*2);y=y+o.amp*.08*H*Math.sin(v*6.2832)}
  }
  return [x,y];
}
// Position affichée d'un point du visage (inverse numérique) et grossissement local
function fwdPt(ops,q,W,H){
  if(!ops.length)return {p:q,k:1};
  let p=[q[0],q[1]];
  for(let it=0;it<10;it++){const s=invPt(ops,p,W,H);p=[p[0]+(q[0]-s[0]),p[1]+(q[1]-s[1])]}
  const e=4,a=invPt(ops,[p[0]+e,p[1]],W,H),b=invPt(ops,[p[0]-e,p[1]],W,H);
  const k=Math.max(.5,Math.min(2.5,2*e/Math.max(.5,Math.hypot(a[0]-b[0],a[1]-b[1]))));
  return {p,k};
}

/* ===================== Maquillage (texture dans l'espace UV du maillage) ===================== */
const UVS=512;
function uvP(i){return [FUN_UV[i*2]*UVS,FUN_UV[i*2+1]*UVS]}
function poly(x,ids,close=true){x.beginPath();ids.forEach((i,k)=>{const p=uvP(i);k?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])});if(close)x.closePath()}
function uvCtr(ids){let a=0,b=0;ids.forEach(i=>{const p=uvP(i);a+=p[0];b+=p[1]});return [a/ids.length,b/ids.length]}
function scaledPoly(x,ids,k,c){c=c||uvCtr(ids);x.beginPath();ids.forEach((i,n)=>{const p=uvP(i),q=[c[0]+(p[0]-c[0])*k,c[1]+(p[1]-c[1])*k];n?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1])});x.closePath()}
function holes(x,lips=true){x.save();x.globalCompositeOperation='destination-out';poly(x,EYE_L);x.fill();poly(x,EYE_R);x.fill();if(lips){poly(x,LIPS_I);x.fill()}x.restore()}
function softFill(x,col,blur){x.save();if('filter' in x&&blur)x.filter='blur('+blur+'px)';x.fillStyle=col;x.fill();x.restore()}
function star(x,cx,cy,r,col){x.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}x.closePath();x.fillStyle=col;x.fill()}
const PAINTS={
  lips:{tint(x){x.save();if('filter' in x)x.filter='blur(2px)';x.beginPath();LIPS_O.forEach((i,k)=>{const p=uvP(i);k?x.lineTo(...p):x.moveTo(...p)});x.closePath();LIPS_I.forEach((i,k)=>{const p=uvP(i);k?x.lineTo(...p):x.moveTo(...p)});x.closePath();x.fillStyle='rgba(205,10,60,.9)';x.fill('evenodd');x.restore()}},
  blush:{tint(x){for(const i of [205,425]){const [cx,cy]=uvP(i);const g=x.createRadialGradient(cx,cy,0,cx,cy,46);g.addColorStop(0,'rgba(255,70,110,.6)');g.addColorStop(1,'rgba(255,70,110,0)');x.fillStyle=g;x.fillRect(cx-50,cy-50,100,100)}}},
  shadow:{tint(x){for(const [eye,brow] of [[[33,246,161,160,159,158,157,173,133],BROW_L.slice().reverse()],[[263,466,388,387,386,385,384,398,362],BROW_R.slice().reverse()]]){
      x.beginPath();eye.forEach((i,k)=>{const p=uvP(i);k?x.lineTo(...p):x.moveTo(...p)});brow.forEach(i=>{const p=uvP(i),e=uvP(eye[eye.length-1]);x.lineTo(p[0]*.55+e[0]*.45,p[1]*.6+e[1]*.4)});x.closePath();softFill(x,'rgba(120,60,255,.75)',4)}},
    norm(x){x.lineWidth=3;x.strokeStyle='rgba(20,10,30,.9)';for(const e of [[33,246,161,160,159,158,157,173,133],[263,466,388,387,386,385,384,398,362]]){poly(x,e,false);x.stroke()}}},
  panda:{norm(x){for(const ids of [EYE_L,EYE_R]){const [cx,cy]=uvCtr(ids);x.beginPath();x.ellipse(cx,cy+4,40,32,0,0,7);x.fillStyle='rgba(15,15,15,.95)';x.fill()}holes(x,false)}},
  skull:{norm(x){poly(x,OVAL);x.fillStyle='rgba(245,245,240,.94)';x.fill();
      for(const ids of [EYE_L,EYE_R]){const [cx,cy]=uvCtr(ids);x.beginPath();x.ellipse(cx,cy+2,44,36,0,0,7);x.fillStyle='#0b0b0b';x.fill()}
      const n=uvP(1),a=uvP(129),b=uvP(358);x.beginPath();x.moveTo(n[0],n[1]-30);x.quadraticCurveTo(a[0]-8,a[1]+6,n[0],n[1]+8);x.quadraticCurveTo(b[0]+8,b[1]+6,n[0],n[1]-30);x.fillStyle='#0b0b0b';x.fill();
      scaledPoly(x,LIPS_O,1.15);x.fillStyle='#0b0b0b';x.fill();const m=uvCtr(LIPS_O);x.strokeStyle='#f4f4ee';x.lineWidth=3;for(let k=-4;k<=4;k++){x.beginPath();x.moveTo(m[0]+k*9,m[1]-14);x.lineTo(m[0]+k*9,m[1]+14);x.stroke()}
      x.beginPath();x.moveTo(m[0]-50,m[1]);x.lineTo(m[0]+50,m[1]);x.stroke();
      for(const i of [50,280]){const [cx,cy]=uvP(i);const g=x.createRadialGradient(cx,cy+16,0,cx,cy+16,34);g.addColorStop(0,'rgba(40,40,40,.6)');g.addColorStop(1,'rgba(40,40,40,0)');x.fillStyle=g;x.fillRect(cx-40,cy-24,80,80)}
      holes(x,false)}},
  tiger:{norm(x){poly(x,OVAL);x.fillStyle='rgba(255,140,20,.88)';x.fill();
      const m=uvCtr(LIPS_O);x.beginPath();x.ellipse(m[0],m[1]-14,70,46,0,0,7);x.fillStyle='rgba(255,248,235,.95)';x.fill();
      for(const ids of [EYE_L,EYE_R]){const [cx,cy]=uvCtr(ids);x.beginPath();x.ellipse(cx,cy-20,36,16,0,0,7);x.fillStyle='rgba(255,248,235,.9)';x.fill()}
      x.strokeStyle='#141010';x.lineCap='round';
      const S=(pts,w)=>{x.lineWidth=w;x.beginPath();x.moveTo(...pts[0]);x.quadraticCurveTo(...pts[1],...pts[2]);x.stroke()};
      const c=UVS/2;S([[c,70],[c-10,110],[c,150]],12);S([[c-40,80],[c-50,105],[c-36,130]],9);S([[c+40,80],[c+50,105],[c+36,130]],9);
      for(const sgn of [-1,1]){for(let k=0;k<3;k++){const y=260+k*36;S([[c+sgn*210,y],[c+sgn*170,y+6],[c+sgn*130,y+20]],10-k*2)}S([[c+sgn*190,150],[c+sgn*160,165],[c+sgn*140,190]],9)}
      const n=uvP(1);x.beginPath();x.moveTo(n[0]-22,n[1]-14);x.lineTo(n[0]+22,n[1]-14);x.lineTo(n[0],n[1]+8);x.closePath();x.fillStyle='#141010';x.fill();holes(x)}},
  clown:{norm(x){poly(x,OVAL);x.fillStyle='rgba(252,252,250,.92)';x.fill();
      scaledPoly(x,LIPS_O,1.45);x.fillStyle='#e0102a';x.fill();
      for(const ids of [EYE_L,EYE_R]){const [cx,cy]=uvCtr(ids);x.fillStyle='#1d5bff';for(const s of [-1,1]){x.beginPath();x.moveTo(cx,cy+s*20);x.lineTo(cx+9,cy+s*44);x.lineTo(cx,cy+s*62);x.lineTo(cx-9,cy+s*44);x.closePath();x.fill()}}
      for(const i of [205,425]){const [cx,cy]=uvP(i);x.beginPath();x.arc(cx,cy,22,0,7);x.fillStyle='rgba(255,60,90,.85)';x.fill()}holes(x)}},
  alien:{tint(x){poly(x,OVAL);x.fillStyle='rgba(70,255,120,.85)';x.fill()},
    norm(x){for(const ids of [EYE_L,EYE_R]){const [cx,cy]=uvCtr(ids);x.save();x.translate(cx,cy);x.rotate(ids===EYE_L?.25:-.25);x.beginPath();x.ellipse(0,0,40,24,0,0,7);x.fillStyle='rgba(5,5,10,.96)';x.fill();
      x.beginPath();x.ellipse(-12,-8,9,5,0,0,7);x.fillStyle='rgba(255,255,255,.75)';x.fill();x.restore()}}},
  witch:{tint(x){poly(x,OVAL);x.fillStyle='rgba(120,220,80,.55)';x.fill();scaledPoly(x,LIPS_O,1);x.fillStyle='rgba(60,0,60,.9)';x.fill()}},
  vampire:{tint(x){poly(x,OVAL);x.fillStyle='rgba(165,175,215,.5)';x.fill();scaledPoly(x,LIPS_O,1);x.fillStyle='rgba(120,0,20,.95)';x.fill();
      for(const ids of [EYE_L,EYE_R]){const [cx,cy]=uvCtr(ids);const g=x.createRadialGradient(cx,cy,10,cx,cy,44);g.addColorStop(0,'rgba(70,0,60,.6)');g.addColorStop(1,'rgba(70,0,60,0)');x.fillStyle=g;x.fillRect(cx-46,cy-46,92,92)}}},
  devil:{tint(x){poly(x,OVAL);x.fillStyle='rgba(255,40,40,.7)';x.fill()}},
  stars:{norm(x){const pts=[[118,0,9],[226,10,6],[234,40,8]];for(const ids of [EYE_L,EYE_R]){const [cx,cy]=uvCtr(ids);const s=ids===EYE_L?-1:1;
      [[s*44,12,16],[s*66,-6,10],[s*60,32,12],[s*30,40,8],[s*78,20,7],[s*20,-34,9]].forEach(([dx,dy,r],k)=>star(x,cx+dx,cy+dy,r,k%2?'rgba(255,120,220,.95)':'rgba(255,215,70,.95)'))}
      for(let k=0;k<40;k++){const [cx,cy]=uvCtr(k%2?EYE_L:EYE_R);const a=k*2.4,r=40+(k*7)%30;x.fillStyle=k%3?'rgba(255,255,255,.9)':'rgba(170,220,255,.9)';x.beginPath();x.arc(cx+Math.cos(a)*r*(k%2?-1:1),cy+12+Math.sin(a)*r*.5,2.6,0,7);x.fill()}}},
  flag:{norm(x){for(const i of [205,425]){const [cx,cy]=uvP(i);x.save();x.translate(cx,cy);x.rotate(i===205?-.15:.15);const w=16,h=34;
      x.fillStyle='rgba(0,50,160,.92)';x.fillRect(-1.5*w,-h/2,w,h);x.fillStyle='rgba(255,255,255,.95)';x.fillRect(-.5*w,-h/2,w,h);x.fillStyle='rgba(225,0,30,.92)';x.fillRect(.5*w,-h/2,w,h);x.restore()}}}
};
let paintKey='',paintCv=null;
function paintCanvases(active){
  const list=[];for(const [id,amt] of active){const F=FUN_FILTERS.find(x=>x.id===id);if(F&&F.paint)F.paint.forEach(p=>list.push(p))}
  const key=list.join(',');if(key===paintKey)return paintCv;paintKey=key;
  if(!list.length){paintCv=null;return null}
  const mk=()=>{const c=document.createElement('canvas');c.width=c.height=UVS;return c};
  const tint=mk(),norm=mk(),xt=tint.getContext('2d'),xn=norm.getContext('2d');
  for(const p of list){const d=PAINTS[p];if(!d)continue;if(d.tint){xt.save();d.tint(xt);xt.restore()}if(d.norm){xn.save();d.norm(xn);xn.restore()}}
  paintCv={tint,norm,list};return paintCv;
}

/* ===================== Accessoires (images vectorielles) ===================== */
const IMG={};
function accImg(k){if(IMG[k])return IMG[k];const a=FUN_SVG[k];const im=new Image();
  im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${a.vb[0]} ${a.vb[1]}" width="${a.vb[0]*2}" height="${a.vb[1]*2}">${a.svg}</svg>`);
  IMG[k]=im;return im}
function anchorOf(g,a){return a==='top'?g.top:a==='eyes'?g.mid:a==='nose'?g.tip:a==='lip'?g.lip:a==='mouth'?g.mouth:a==='chin'?g.chin:a==='ul'?g.ul:a==='lo'?g.lo:g.mid}
function drawAcc(x,f,k,ops,W,H,amt){
  const A=FUN_ACC[k],im=accImg(k);if(!A||!im.complete||!im.naturalWidth)return;
  const g=geo(f);if(A.when==='open'&&g.open<.25)return;
  const base=anchorOf(g,A.anc),q=[base[0]+(g.ex[0]*(A.dx||0)+g.ey[0]*(A.dy||0))*g.d,base[1]+(g.ex[1]*(A.dx||0)+g.ey[1]*(A.dy||0))*g.d];
  const m=fwdPt(ops,q,W,H);const w=A.w*g.d*m.k*(.85+.15*amt),h=w*FUN_SVG[k].vb[1]/FUN_SVG[k].vb[0];
  const yawSq=Math.max(.6,1-Math.abs(g.yaw)*.6);
  x.save();x.translate(m.p[0],m.p[1]);x.rotate(g.a+(A.rot||0)*Math.PI/180);x.scale(yawSq,1);
  if(A.when==='open'){const o=Math.min(1,(g.open-.2)*2.2);x.scale(1,.6+.4*o)}
  x.globalAlpha=Math.min(1,.35+amt);x.drawImage(im,-A.px*w,-A.py*h,w,h);x.restore();
}

/* ===================== Animations (particules, déclencheurs d'expression) ===================== */
const FX={parts:[],last:0};
const rnd=(a,b)=>a+Math.random()*(b-a);
function stepFx(x,faces,fxs,ops,W,H,dt,t){
  const S=Math.max(W,H)/1000;
  const want=new Set(fxs.map(e=>e[0]));
  FX.parts=FX.parts.filter(p=>want.has(p.k)&&p.life>0);
  const amtOf=k=>(fxs.find(e=>e[0]===k)||[0,1])[1];
  const G=faces.map(f=>geo(f));
  const emit=(k,n,mk)=>{for(let i=0;i<n;i++)FX.parts.push(Object.assign({k,life:1,age:0},mk()))};
  const emitOne=k=>emit(k,1,k==='snow'?()=>({x:rnd(0,W),y:-10,vx:rnd(-15,15)*S,vy:rnd(40,110)*S,r:rnd(2,6)*S,ph:rnd(0,6)}):()=>({x:rnd(0,W),y:-10,vx:rnd(-30,30)*S,vy:rnd(70,160)*S,r:rnd(5,10)*S,rot:rnd(0,6),vr:rnd(-6,6),c:['#ff5c8a','#7c5cff','#ffd23f','#3ddc97','#4fd1ff'][Math.floor(Math.random()*5)]}));
  // Pré-remplissage : à l'activation, la neige et les confettis couvrent déjà toute l'image (utile pour les photos)
  for(const k of ['snow','confetti'])if(want.has(k)&&!FX.parts.some(p=>p.k===k)){const n=Math.round((k==='snow'?90:100)*amtOf(k));for(let i=0;i<n;i++){const t0=FX.parts.length;emitOne(k);const q=FX.parts[t0];if(q)q.y=rnd(-10,H)}}
  if(want.has('snow')&&FX.parts.filter(p=>p.k==='snow').length<140*amtOf('snow'))emit('snow',3,()=>({x:rnd(0,W),y:-10,vx:rnd(-15,15)*S,vy:rnd(40,110)*S,r:rnd(2,6)*S,ph:rnd(0,6)}));
  if(want.has('confetti')&&FX.parts.filter(p=>p.k==='confetti').length<160*amtOf('confetti'))emit('confetti',3,()=>({x:rnd(0,W),y:-10,vx:rnd(-30,30)*S,vy:rnd(70,160)*S,r:rnd(5,10)*S,rot:rnd(0,6),vr:rnd(-6,6),c:['#ff5c8a','#7c5cff','#ffd23f','#3ddc97','#4fd1ff','#ff8a00'][Math.floor(rnd(0,6))]}));
  if(want.has('bats')&&FX.parts.filter(p=>p.k==='bats').length<7*amtOf('bats'))emit('bats',1,()=>{const l=Math.random()<.5;return {x:l?-40:W+40,y:rnd(.05,.45)*H,vx:(l?1:-1)*rnd(90,170)*S,vy:rnd(-20,20)*S,r:rnd(14,26)*S,ph:rnd(0,6)}});
  if(want.has('sparkle'))for(const g of G)if(Math.random()<.5)emit('sparkle',1,()=>{const a=rnd(0,6.283),r=rnd(.9,1.7)*g.faceH*.55;return {x:g.faceC[0]+Math.cos(a)*r,y:g.faceC[1]-.1*g.faceH+Math.sin(a)*r*.9,r:rnd(4,9)*S,dec:rnd(.8,1.6)}});
  if(want.has('hearts'))for(const g of G){const n=g.smile>.45?2:(Math.random()<.04?1:0);for(let i=0;i<n;i++)emit('hearts',1,()=>({x:g.faceC[0]+rnd(-.9,.9)*g.faceH*.6,y:g.faceC[1]+rnd(-.2,.4)*g.faceH,vx:rnd(-20,20)*S,vy:-rnd(60,130)*S,r:rnd(10,22)*S,c:Math.random()<.5?'#ff3d7f':'#ff8ab8',dec:rnd(.5,.9)}))}
  if(want.has('fire'))for(const g of G)if(g.open>.35){const m=fwdPt(ops,g.lo,W,H).p;emit('fire',4,()=>{const sp=rnd(220,420)*S,an=Math.atan2(g.ey[1],g.ey[0])+rnd(-.35,.35);return {x:m[0],y:m[1],vx:Math.cos(an)*sp,vy:Math.sin(an)*sp,r:rnd(.18,.32)*g.d,dec:rnd(1.4,2.2)}})}
  for(const p of FX.parts){p.age+=dt;
    if(p.k==='snow'){p.x+=(p.vx+Math.sin(t*1.5+p.ph)*20*S)*dt;p.y+=p.vy*dt;if(p.y>H+10)p.life=0}
    else if(p.k==='confetti'){p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;if(p.y>H+10)p.life=0}
    else if(p.k==='bats'){p.x+=p.vx*dt;p.y+=(p.vy+Math.sin(t*4+p.ph)*40*S)*dt;if(p.x<-80||p.x>W+80)p.life=0}
    else if(p.k==='sparkle'){p.life-=dt*p.dec}
    else if(p.k==='hearts'){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*p.dec}
    else if(p.k==='fire'){p.x+=p.vx*dt;p.y+=p.vy*dt;p.r*=1+dt*1.6;p.life-=dt*p.dec}}
  // dessin
  for(const p of FX.parts){
    if(p.k==='snow'){x.fillStyle='rgba(255,255,255,.9)';x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill()}
    else if(p.k==='confetti'){x.save();x.translate(p.x,p.y);x.rotate(p.rot);x.fillStyle=p.c;x.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);x.restore()}
    else if(p.k==='bats'){const fl=Math.sin(t*18+p.ph);x.save();x.translate(p.x,p.y);x.scale(p.vx>0?1:-1,1);x.fillStyle='#120a18';x.beginPath();x.moveTo(0,0);
      x.quadraticCurveTo(-p.r*.6,-p.r*(.2+.6*fl),-p.r*1.4,-p.r*.2*fl);x.quadraticCurveTo(-p.r*.9,p.r*.1,-p.r*.7,p.r*.3);x.quadraticCurveTo(-p.r*.3,p.r*.1,0,p.r*.3);
      x.quadraticCurveTo(p.r*.3,p.r*.1,p.r*.7,p.r*.3);x.quadraticCurveTo(p.r*.9,p.r*.1,p.r*1.4,-p.r*.2*fl);x.quadraticCurveTo(p.r*.6,-p.r*(.2+.6*fl),0,0);x.fill();x.restore()}
    else if(p.k==='sparkle'){const a=Math.max(0,Math.sin(Math.PI*Math.min(1,p.life)));x.save();x.globalAlpha=a;star(x,p.x,p.y,p.r,'#fff6b0');x.restore()}
    else if(p.k==='hearts'){x.save();x.globalAlpha=Math.max(0,Math.min(1,p.life));x.translate(p.x,p.y);x.fillStyle=p.c;const r=p.r;x.beginPath();x.moveTo(0,r*.35);
      x.bezierCurveTo(-r*1.1,-r*.4,-r*.5,-r*1.1,0,-r*.45);x.bezierCurveTo(r*.5,-r*1.1,r*1.1,-r*.4,0,r*.35);x.fill();x.restore()}
    else if(p.k==='fire'){x.save();x.globalCompositeOperation='lighter';x.globalAlpha=Math.max(0,p.life)*.8;const gr=x.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r);
      gr.addColorStop(0,'rgba(255,255,200,1)');gr.addColorStop(.4,'rgba(255,170,0,.9)');gr.addColorStop(1,'rgba(255,40,0,0)');x.fillStyle=gr;x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill();x.restore()}}
  // arc-en-ciel qui sort de la bouche
  if(want.has('rainbow'))for(const g of G)if(g.open>.3){const m=fwdPt(ops,g.lo,W,H).p;const o=Math.min(1,(g.open-.25)*2);const C=['#ff2d2d','#ff8c00','#ffe600','#2ddc4a','#1e90ff','#4b3cff','#a03cff'];
    const w=.85*g.d*o,len=H-m[1]+60;x.save();x.translate(m[0],m[1]);x.rotate(g.a);x.globalAlpha=.92;
    C.forEach((c,i)=>{x.strokeStyle=c;x.lineWidth=w/C.length+1;x.beginPath();const off=(i-(C.length-1)/2)*w/C.length;
      for(let s=0;s<=24;s++){const v=s/24,yy=v*len,xx=off*(1+v*1.6)+Math.sin(v*6+t*5)*12*S*v;s?x.lineTo(xx,yy):x.moveTo(xx,yy)}x.stroke()});x.restore()}
  // toiles d'araignée dans les coins
  if(want.has('webs')){x.save();x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=1.6*S;const R=Math.min(W,H)*.34;
    for(const [cx,cy,a0] of [[0,0,0],[W,0,Math.PI/2],[W,H,Math.PI],[0,H,-Math.PI/2]]){if(cy>0)continue;
      for(let i=0;i<=6;i++){const a=a0+i*Math.PI/12;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);x.stroke()}
      for(let r=R*.2;r<=R;r+=R*.2){x.beginPath();for(let i=0;i<=6;i++){const a=a0+i*Math.PI/12,rr=r*(i%2?.92:1);const px=cx+Math.cos(a)*rr,py=cy+Math.sin(a)*rr;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}
      const sy=R*.55+Math.sin(t*1.5+cx)*R*.15,sx=cx+(cx?-1:1)*R*.45;x.beginPath();x.moveTo(sx,0);x.lineTo(sx,sy);x.stroke();x.fillStyle='#111';x.beginPath();x.arc(sx,sy,8*S,0,7);x.fill();
      for(let l=0;l<4;l++)for(const sg of [-1,1]){x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+sg*14*S,sy-8*S+l*6*S);x.stroke()}}x.restore()}
  return FX.parts.length>0||want.has('webs')||want.has('rainbow');
}

/* ===================== Rendu WebGL ===================== */
const VS=`attribute vec2 aP;varying vec2 vUv;uniform float uFlip;void main(){vUv=vec2(aP.x*.5+.5,uFlip>.5?.5-aP.y*.5:aP.y*.5+.5);gl_Position=vec4(aP,0.,1.);}`;
const FS_WARP=`precision highp float;varying vec2 vUv;uniform sampler2D uT;uniform vec2 uSize;uniform int uN;uniform vec4 uA[32];uniform vec4 uB[32];
void main(){vec2 p=vUv*uSize;
for(int k=0;k<32;k++){if(31-k>=uN)continue;vec4 A=uA[31-k];vec4 B=uB[31-k];
 if(B.w<1.5){vec2 d=p-A.xy;float c=cos(B.x),s=sin(B.x);vec2 l=vec2(c*d.x+s*d.y,-s*d.x+c*d.y);vec2 q=l/A.zw;float t2=dot(q,q);
   if(t2<1.){float f=1.-B.y*(1.-t2)*(1.-t2);l*=f;p=A.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y);}}
 else if(B.w<2.5){vec2 d=p-A.xy;float t2=dot(d,d)/(A.z*A.z);if(t2<1.){float w=(1.-t2)*(1.-t2);p-=B.xy*w;}}
 else if(B.w<3.5){vec2 d=p-A.xy;float t=length(d)/A.z;if(t<1.){float an=B.x*(1.-t)*(1.-t);float c=cos(an),s=sin(an);p=A.xy+vec2(c*d.x-s*d.y,s*d.x+c*d.y);}}
 else if(B.w<4.5){float v=p.y/uSize.y;p.x=uSize.x*.5+(p.x-uSize.x*.5)*(1.-A.x*.33*cos(3.14159*(v-.5)))+A.x*.035*uSize.x*sin(v*12.566+A.y*2.);p.y=p.y+A.x*.08*uSize.y*sin(v*6.2832);}
 else{if(p.x>A.x)p.x=2.*A.x-p.x;}
}
vec2 uv=clamp(p/uSize,0.,1.);gl_FragColor=texture2D(uT,uv);}`;
const VS_PAINT=`attribute vec2 aP;attribute vec2 aU;varying vec2 vU;varying vec2 vS;uniform vec2 uSize;void main(){vU=aU;vS=aP/uSize;gl_Position=vec4(aP/uSize*2.-1.,0.,1.);}`;
const FS_PAINT=`precision mediump float;varying vec2 vU;varying vec2 vS;uniform sampler2D uS;uniform sampler2D uTi;uniform sampler2D uNo;uniform float uAmt;
void main(){vec3 b=texture2D(uS,vS).rgb;float l=dot(b,vec3(.299,.587,.114));vec4 t=texture2D(uTi,vU);vec4 n=texture2D(uNo,vU);
vec3 c=mix(b,t.rgb*(.32+1.35*l),t.a*uAmt);c=mix(c,n.rgb*clamp(.5+.85*l,0.,1.25),n.a*uAmt);gl_FragColor=vec4(c,1.);}`;
const FS_FINAL=`precision highp float;varying vec2 vUv;uniform sampler2D uB;uniform sampler2D uO;uniform sampler2D uS;uniform vec2 uSize;uniform int uArt;uniform float uAmt;uniform float uTime;uniform float uSplit;uniform float uMir;uniform float uOvOn;
vec3 C(vec2 uv){vec3 c=texture2D(uB,uv).rgb;if(uOvOn>.5){vec4 o=texture2D(uO,uv);c=mix(c,o.rgb,o.a);}return c;}
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float sob(vec2 uv,float r){vec2 e=r/uSize;float tl=L(C(uv+e*vec2(-1.,-1.))),t=L(C(uv+e*vec2(0.,-1.))),tr=L(C(uv+e*vec2(1.,-1.))),l=L(C(uv+e*vec2(-1.,0.))),rr=L(C(uv+e*vec2(1.,0.))),bl=L(C(uv+e*vec2(-1.,1.))),b=L(C(uv+e*vec2(0.,1.))),br=L(C(uv+e*vec2(1.,1.)));
 float gx=-tl-2.*l-bl+tr+2.*rr+br,gy=-tl-2.*t-tr+bl+2.*b+br;return length(vec2(gx,gy));}
vec3 blur5(vec2 uv,float r){vec2 e=r/uSize;return (C(uv)*2.+C(uv+vec2(e.x,0.))+C(uv-vec2(e.x,0.))+C(uv+vec2(0.,e.y))+C(uv-vec2(0.,e.y)))/6.;}
vec3 kuwa(vec2 uv,float st){vec3 m[4];float s[4];vec2 e=st/uSize;
 for(int q=0;q<4;q++){vec2 o=vec2(q==1||q==3?0.:-3.,q>1?0.:-3.);vec3 a=vec3(0.);vec3 a2=vec3(0.);
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec3 c=C(uv+(o+vec2(float(i),float(j)))*e);a+=c;a2+=c*c;}
  a/=16.;a2=abs(a2/16.-a*a);m[q]=a;s[q]=a2.r+a2.g+a2.b;}
 vec3 r=m[0];float b=s[0];if(s[1]<b){b=s[1];r=m[1];}if(s[2]<b){b=s[2];r=m[2];}if(s[3]<b){r=m[3];}return r;}
vec3 hsv(float h,float s,float v){vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);return v*mix(vec3(1.),k,s);}
float dots(vec2 uv,float cell,float ang,float dark){vec2 p=uv*uSize;float c=cos(ang),s=sin(ang);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);vec2 g=fract(p/cell)-.5;return step(length(g),sqrt(clamp(dark,0.,1.))*.62);}
vec3 popc(float l,int pal){vec3 a,b,c,d;
 if(pal==0){a=vec3(.12,.05,.35);b=vec3(.95,.1,.45);c=vec3(1.,.82,0.);d=vec3(.98,.97,.9);}
 else if(pal==1){a=vec3(.05,.2,.4);b=vec3(0.,.75,.85);c=vec3(1.,.45,.7);d=vec3(1.,.95,.5);}
 else if(pal==2){a=vec3(.3,0.,.1);b=vec3(1.,.35,0.);c=vec3(.3,.9,.3);d=vec3(.9,.95,1.);}
 else{a=vec3(.1,.1,.1);b=vec3(.5,.2,.95);c=vec3(1.,.9,.1);d=vec3(.6,1.,.9);}
 return l<.28?a:l<.5?b:l<.72?c:d;}
vec3 effect(vec2 uv,vec3 o){
 if(uArt==1){float g=L(o);vec2 e=2.5/uSize;float bi=0.;for(int i=0;i<8;i++){float a=float(i)*.785;bi+=1.-L(C(uv+vec2(cos(a),sin(a))*e*2.))+1.-L(C(uv+vec2(cos(a+.39),sin(a+.39))*e*4.));}bi/=16.;
  float d=clamp(g/(1.-bi+.06),0.,1.);float ed=smoothstep(.15,.6,sob(uv,1.));float v=d*(1.-.55*ed);v=mix(v,v*(.9+.1*hash(floor(uv*uSize/2.))),.6);
  float hatch=step(.5,fract((uv.x+uv.y)*uSize.x/5.));v*=1.-.12*hatch*(1.-g);return vec3(v*.96,v*.96,v)+vec3(.0,.0,.02);}
 if(uArt==2){vec3 k=kuwa(uv,max(2.,uSize.x/380.));k=mix(vec3(L(k)),k,1.3);float ed=sob(uv,2.);return clamp((k-.5)*1.18+.5-ed*.12,0.,1.);}
 if(uArt==3){vec3 c=blur5(uv,1.5);float l=L(c);float q=floor(l*5.+.5)/5.;vec3 r=c*(q/max(l,.04));r=mix(vec3(L(r)),r,1.35);float ed=sob(uv,1.2);return clamp(r,0.,1.)*(1.-smoothstep(.35,.6,ed));}
 if(uArt==4){vec3 c=blur5(uv,1.);float l=L(c);vec3 q=floor(c*4.+.5)/4.;float dk=1.-l;float dt=dots(uv,5.,.785,dk*.9);vec3 paper=vec3(1.,.98,.92);vec3 r=mix(paper,q*1.1,clamp(.45+dt*.55,0.,1.));
  if(l<.18)r=vec3(.05);float ed=sob(uv,1.);return r*(1.-smoothstep(.3,.5,ed));}
 if(uArt==5){vec3 c=blur5(uv,1.);float l=L(c);vec3 r=popc(l,0);if(l>.28&&l<.5){float dt=dots(uv,6.,.785,.5);r=mix(r,vec3(1.,.82,0.),1.-dt);}float ed=sob(uv,1.2);return r*(1.-smoothstep(.35,.55,ed));}
 if(uArt==6){vec2 q=floor(uv*2.);vec2 u2=fract(uv*2.);int pal=int(q.x+q.y*2.);vec3 c=C(u2);float l=L(c);vec3 r=popc(l,pal);float ed=sob(u2,2.4);return r*(1.-smoothstep(.35,.55,ed));}
 if(uArt==7){vec3 k=kuwa(uv,max(1.5,uSize.x/500.));vec2 n=vec2(hash(floor(uv*uSize/6.)),hash(floor(uv*uSize/6.)+7.))-.5;vec3 b=mix(k,C(uv+n*5./uSize),.3);float l=L(b);
  b=floor(b*7.+.5)/7.;b=mix(b,vec3(1.),.28);float ed=sob(uv,2.);b*=1.-.35*smoothstep(.1,.5,ed);b*=.92+.08*hash(floor(uv*uSize));return b;}
 if(uArt==8){float e=sob(uv,1.)*1.4+sob(uv,3.)*.5;float h=fract(uv.y*.6+uTime*.08+L(o)*.4);return hsv(h,.85,1.)*clamp(e,0.,1.5)+o*.06;}
 if(uArt==9){vec3 s=vec3(dot(o,vec3(.393,.769,.189)),dot(o,vec3(.349,.686,.168)),dot(o,vec3(.272,.534,.131)));s=mix(vec3(.5),s,.85)+.04;vec2 d=uv-.5;s*=1.-dot(d,d)*1.1;
  s+= (hash(uv*uSize+uTime)-.5)*.08;float sc=step(.997,hash(vec2(floor(uv.x*uSize.x/3.),floor(uTime*8.))));return mix(s,vec3(.9,.85,.7),sc*.5);}
 if(uArt==10){float l=L(o);l=smoothstep(.08,.92,l);vec2 d=uv-.5;l*=1.-dot(d,d)*.8;return vec3(l);}
 return o;}
void main(){vec2 d=vUv;vec2 uv=uMir>.5?vec2(1.-d.x,d.y):d;
 if(uSplit>=0.&&d.x<uSplit){gl_FragColor=vec4(texture2D(uS,uv).rgb,1.);if(abs(d.x-uSplit)*uSize.x<2.)gl_FragColor=vec4(1.);return;}
 if(uArt==11){float bs=mix(4.,24.,uAmt);vec2 q=(floor(uv*uSize/bs)+.5)*bs/uSize;vec3 c=floor(C(q)*6.+.5)/6.;gl_FragColor=vec4(c,1.);}
 else{vec3 o=C(uv);vec3 c=uArt>0?mix(o,effect(uv,o),uAmt):o;gl_FragColor=vec4(c,1.);}
 if(uSplit>=0.&&abs(d.x-uSplit)*uSize.x<2.)gl_FragColor=vec4(1.);}`;
const ARTS={pencil:1,paint:2,cartoon:3,comic:4,pop:5,warhol:6,water:7,neon:8,vintage:9,bw:10,pixel:11};

class Renderer{
  constructor(cv){
    this.cv=cv;const o={premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false,alpha:false};
    const gl=this.gl=cv.getContext('webgl',o)||cv.getContext('experimental-webgl',o);if(!gl)throw new Error('WebGL indisponible');
    const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error('Shader : '+gl.getShaderInfoLog(x));return x};
    const pr=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('Programme : '+gl.getProgramInfoLog(p));
      const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);const nm=a.name.replace(/\[0\]$/,'');u[nm]=gl.getUniformLocation(p,a.name)}return {p,u}};
    this.pW=pr(VS,FS_WARP);this.pF=pr(VS,FS_FINAL);this.pP=pr(VS_PAINT,FS_PAINT);
    this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    this.mPos=gl.createBuffer();this.mUv=gl.createBuffer();this.mIdx=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.mUv);gl.bufferData(gl.ARRAY_BUFFER,FUN_UV,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.mIdx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,FUN_TRI,gl.STATIC_DRAW);
    this.tex=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
    this.tS=this.tex();this.tO=this.tex();this.tTi=this.tex();this.tNo=this.tex();this.W=0;this.H=0;this.paintRef=null;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  }
  size(W,H){const gl=this.gl;if(W===this.W&&H===this.H)return;this.W=W;this.H=H;this.cv.width=W;this.cv.height=H;
    const fb=()=>{const t=this.tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return {t,f}};
    this.A=fb();this.B=fb();gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
  up(t,src){const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)}
  full(prog,flip){const gl=this.gl;gl.useProgram(prog.p);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);const a=gl.getAttribLocation(prog.p,'aP');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);gl.uniform1f(prog.u.uFlip,flip?1:0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(a)}
  bind(u,t,unit){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(u,unit)}
  render(s){const gl=this.gl,W=this.W,H=this.H;
    this.up(this.tS,s.src);
    // 1) copie + maquillage
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.A.f);gl.viewport(0,0,W,H);
    gl.useProgram(this.pW.p);gl.uniform2f(this.pW.u.uSize,W,H);gl.uniform1i(this.pW.u.uN,0);this.bind(this.pW.u.uT,this.tS,0);this.full(this.pW,false);
    if(s.paint&&s.faces.length){
      if(this.paintRef!==s.paint){this.up(this.tTi,s.paint.tint);this.up(this.tNo,s.paint.norm);this.paintRef=s.paint}
      const p=this.pP;gl.useProgram(p.p);gl.uniform2f(p.u.uSize,W,H);gl.uniform1f(p.u.uAmt,s.paintAmt);this.bind(p.u.uS,this.tS,0);this.bind(p.u.uTi,this.tTi,1);this.bind(p.u.uNo,this.tNo,2);
      const aP=gl.getAttribLocation(p.p,'aP'),aU=gl.getAttribLocation(p.p,'aU');
      gl.bindBuffer(gl.ARRAY_BUFFER,this.mUv);gl.enableVertexAttribArray(aU);gl.vertexAttribPointer(aU,2,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.mIdx);
      const pos=new Float32Array(468*2);
      for(const f of s.faces){for(let i=0;i<468;i++){pos[i*2]=f.pts[i*3];pos[i*2+1]=f.pts[i*3+1]}
        gl.bindBuffer(gl.ARRAY_BUFFER,this.mPos);gl.bufferData(gl.ARRAY_BUFFER,pos,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(aP);gl.vertexAttribPointer(aP,2,gl.FLOAT,false,0,0);
        gl.drawElements(gl.TRIANGLES,FUN_TRI.length,gl.UNSIGNED_SHORT,0)}
      gl.disableVertexAttribArray(aP);gl.disableVertexAttribArray(aU);
    }
    // 2) déformations
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.B.f);
    const w=this.pW;gl.useProgram(w.p);gl.uniform2f(w.u.uSize,W,H);const n=Math.min(32,s.ops.length);gl.uniform1i(w.u.uN,n);
    const A=new Float32Array(128),B=new Float32Array(128);
    s.ops.slice(0,32).forEach((o,i)=>{const k=i*4;
      if(o.t===1){A.set([o.c[0],o.c[1],o.rx,o.ry],k);B.set([o.a,o.s,0,1],k)}
      else if(o.t===2){A.set([o.c[0],o.c[1],o.rx,o.ry],k);B.set([o.v[0],o.v[1],0,2],k)}
      else if(o.t===3){A.set([o.c[0],o.c[1],o.rx,o.ry],k);B.set([o.s,0,0,3],k)}
      else if(o.t===4){A.set([o.amp,o.time,0,0],k);B.set([0,0,0,4],k)}
      else{A.set([o.x,0,0,0],k);B.set([0,0,0,5],k)}});
    gl.uniform4fv(w.u.uA,A);gl.uniform4fv(w.u.uB,B);this.bind(w.u.uT,this.A.t,0);this.full(w,false);
    // 3) accessoires + 4) effet artistique, vers l'écran
    if(s.ov)this.up(this.tO,s.ov);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
    const f=this.pF;gl.useProgram(f.p);gl.uniform2f(f.u.uSize,W,H);gl.uniform1i(f.u.uArt,s.art||0);gl.uniform1f(f.u.uAmt,s.artAmt);gl.uniform1f(f.u.uTime,s.time);
    gl.uniform1f(f.u.uSplit,s.split);gl.uniform1f(f.u.uMir,s.mirror?1:0);gl.uniform1f(f.u.uOvOn,s.ov?1:0);
    this.bind(f.u.uB,this.B.t,0);this.bind(f.u.uO,this.tO,1);this.bind(f.u.uS,this.tS,2);this.full(f,true);
  }
}

/* ===================== Interface ===================== */
view.innerHTML=`
<h2><i data-ic="sparkles"></i>ORIA FUN STUDIO</h2>
<p class="sub">Filtres amusants en direct ou sur une photo. Gratuit, sans clé, tout reste sur ton appareil.</p>
<div class="funtabs" role="tablist" aria-label="ORIA FUN STUDIO"><button type="button" role="tab" class="on" aria-selected="true">${icn('smile')} Filtres fun <small>gratuit</small></button><button type="button" role="tab" aria-selected="false" data-go="caric">${icn('palette')} Caricatures IA</button></div>
<div class="card funsrc">
  <div class="row" style="gap:8px;flex-wrap:wrap">
    <button class="btn sm" type="button" id="funCam">${icn('camera')} Caméra en direct</button>
    <label class="btn sm ghost" for="funFile" style="cursor:pointer">${icn('upload')} Importer une photo</label>
    <input type="file" id="funFile" accept="image/*" class="sr">
  </div>
  <p class="hint" id="funState" aria-live="polite">Choisis la caméra ou une photo. Plusieurs visages ? Tous sont suivis (jusqu'à 4 en direct, 10 sur une photo).</p>
</div>
<div class="funstage" id="funStage" hidden>
  <canvas id="funCv" aria-label="Aperçu avec les filtres"></canvas>
  <div class="funmsg" id="funMsg"></div>
  <div class="funtop"><button type="button" class="funbtn" id="funFlip" title="Changer de caméra" aria-label="Changer de caméra" hidden>${icn('switchcam')}</button>
    <button type="button" class="funbtn" id="funCmp" title="Comparer avant / après" aria-label="Comparer avant et après" aria-pressed="false">${icn('split')}</button>
    <button type="button" class="funbtn" id="funHold" title="Maintenir pour voir l'original" aria-label="Voir l'original">${icn('eye')}</button></div>
  <input type="range" id="funSplit" min="0" max="100" value="50" aria-label="Position de la comparaison" hidden>
  <button type="button" class="funshot" id="funShot" aria-label="Capturer l'image"><span></span></button>
</div>
<div class="funhint" id="funHint" aria-live="polite"></div>
<div class="chips funcats" id="funCats" role="tablist"></div>
<div class="fungrid" id="funGrid"></div>
<div class="card" id="funActive" hidden></div>
<div class="card" id="funOut" hidden>
  <label class="l">Ta capture</label><img id="funOutImg" alt="Capture avec les filtres" class="funoutimg">
  <div class="row mt" style="gap:8px;flex-wrap:wrap">
    <button class="mini" type="button" data-fo="png">${icn('download')} PNG</button>
    <button class="mini" type="button" data-fo="jpg">${icn('download')} JPEG</button>
    <button class="mini" type="button" data-fo="share">${icn('share')} Partager</button>
    <button class="mini" type="button" data-fo="keep">${icn('save')} Garder dans mes créations</button>
  </div>
</div>
<p class="hint" id="funOffline"></p>`;
if(typeof paintIcons==='function')paintIcons(view);
const $f=s=>view.querySelector(s);
const cv=$f('#funCv'),stage=$f('#funStage');
let R=null,rErr='';try{R=new Renderer(cv)}catch(e){R=null;rErr=String(e&&e.message||e);console.warn('ORIA FUN : '+rErr)}
const ov=document.createElement('canvas'),ox=ov.getContext('2d');
const tmp=document.createElement('canvas'),tx=tmp.getContext('2d');
const backCv=document.createElement('canvas');
let src=null,mode='',video=null,stream=null,facing=st('funFacing','user'),faces=[],detecting=false,lastVT=-1;
let active=new Map((st('funActive',[])||[]).filter(a=>FUN_FILTERS.find(f=>f.id===a[0])));
let cat=st('funCat','deform'),split=-1,hold=false,raf=0,lastT=performance.now(),needs=true,loopOn=false;
const W0=()=>R?R.W:0,H0=()=>R?R.H:0;

function saveActive(){sv('funActive',[...active])}
function setState(t){$f('#funState').innerHTML=t}
function msg(t){const m=$f('#funMsg');m.textContent=t||'';m.hidden=!t}

// Lissage du suivi en direct (rapide quand ça bouge, stable quand on ne bouge pas)
function smooth(prev,next,W){
  return next.map(n=>{let best=null,bd=1e9;for(const p of prev){const dd=Math.hypot(p.pts[3]-n.pts[3],p.pts[4]-n.pts[4]);if(dd<bd){bd=dd;best=p}}
    if(!best||bd>W*.15)return n;const e=Math.max(4,Math.hypot(n.pts[99]-n.pts[789],n.pts[100]-n.pts[790]));const a=Math.min(1,.35+bd/e*1.2);
    const out=new Float32Array(n.pts.length);for(let i=0;i<out.length;i++)out[i]=best.pts[i]+(n.pts[i]-best.pts[i])*a;
    return {pts:out,bs:{open:best.bs.open+(n.bs.open-best.bs.open)*.6,smile:best.bs.smile+(n.bs.smile-best.bs.smile)*.5}}});
}
function list(kind){const o=[];for(const [id,amt] of active){const F=FUN_FILTERS.find(x=>x.id===id);if(!F)continue;
  if(kind==='acc'&&F.acc)F.acc.forEach(a=>o.push([a,amt]));if(kind==='fx'&&F.fx)o.push([F.fx,amt]);if(kind==='art'&&F.art)o.push([F.art,amt]);if(kind==='paint'&&F.paint)o.push([F.paint,amt])}return o}

function frame(now){
  raf=0;if(!src||!R)return;
  const dt=Math.min(.1,(now-lastT)/1000);lastT=now;const t=now/1000;const W=R.W,H=R.H;
  if(mode==='live'&&video.readyState>=2){
    tx.drawImage(video,0,0,W,H);
    if(LM&&lmMode==='VIDEO'&&video.currentTime!==lastVT){lastVT=video.currentTime;
      try{const r=LM.detectForVideo(tmp,now);const nf=r.faceLandmarks.map((L,i)=>{const pts=new Float32Array(L.length*3);for(let k=0;k<L.length;k++){pts[k*3]=L[k].x*W;pts[k*3+1]=L[k].y*H;pts[k*3+2]=L[k].z*W}return {pts,bs:bsOf(r,i)}});
        faces=smooth(faces,nf,W);updFaces()}catch(e){}}
  }
  const accs=list('acc'),fxs=list('fx'),arts=list('art'),paints=list('paint');
  const ops=warpOps(faces,active,W,H,t);
  let useOv=false;
  if(accs.length||fxs.length){ox.clearRect(0,0,W,H);
    const back=accs.filter(a=>FUN_ACC[a[0]]&&FUN_ACC[a[0]].layer===0),front=accs.filter(a=>!(FUN_ACC[a[0]]&&FUN_ACC[a[0]].layer===0));
    if(back.length)for(const f of faces){const b=backCv;if(b.width!==W||b.height!==H){b.width=W;b.height=H}const bx=b.getContext('2d');bx.globalCompositeOperation='source-over';bx.clearRect(0,0,W,H);for(const [k,amt] of back)drawAcc(bx,f,k,ops,W,H,amt);
      // le visage reste devant les perruques
      bx.globalCompositeOperation='destination-out';bx.beginPath();OVAL.forEach((i,n)=>{const q=fwdPt(ops,[f.pts[i*3],f.pts[i*3+1]],W,H).p;n?bx.lineTo(q[0],q[1]):bx.moveTo(q[0],q[1])});bx.closePath();bx.fill();ox.drawImage(b,0,0)}
    for(const f of faces)for(const [k,amt] of front)drawAcc(ox,f,k,ops,W,H,amt);
    stepFx(ox,faces,fxs,ops,W,H,dt,t);useOv=true}
  const pc=paintCanvases(active);const pAmt=paints.length?Math.max(...paints.map(p=>p[1])):0;
  const art=arts.length?arts[arts.length-1]:null;
  R.render({src:mode==='live'?tmp:src,faces,paint:pc,paintAmt:pAmt,ops:hold?[]:ops,ov:useOv&&!hold?ov:null,art:hold||!art?0:ARTS[art[0]],artAmt:art?art[1]:0,time:t,split:hold?2:split,mirror:mode==='live'&&facing==='user'});
  const anim=mode==='live'||fxs.length||ops.some(o=>o.t===4);
  if(anim&&view.classList.contains('on'))raf=requestAnimationFrame(frame);
}
function kick(){if(!raf)raf=requestAnimationFrame(frame)}

function updFaces(){const n=faces.length;$f('#funHint').textContent=!src?'':n?(n===1?'1 visage suivi':n+' visages suivis')+hintTxt():'Aucun visage détecté pour l\'instant : les effets artistiques fonctionnent quand même.'}
function hintTxt(){const h=[...active.keys()].map(id=>(FUN_FILTERS.find(f=>f.id===id)||{}).hint).filter(Boolean);return h.length?' · '+h[h.length-1]:''}

async function ensureTracker(m){
  if(LM&&lmMode===m)return true;
  msg('Chargement du suivi du visage…');
  try{await tracker(m);msg('');return true}
  catch(e){msg('');setState('Le suivi du visage n\'a pas pu démarrer sur ce navigateur ('+escH(String(e&&e.message||e).slice(0,90))+'). Les effets artistiques restent disponibles.');return false}
}
async function startCam(){
  if(!R){setState('Ton navigateur ne gère pas WebGL : les filtres ne peuvent pas s\'afficher.');return}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){setState('La caméra n\'est pas accessible ici (il faut une adresse https et un navigateur récent). Importe une photo à la place.');return}
  stopCam();
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1280},height:{ideal:720}},audio:false})}
  catch(e){setState(e&&e.name==='NotAllowedError'?'Accès à la caméra refusé. Autorise la caméra dans les réglages du navigateur, ou importe une photo.':'Caméra introuvable ou déjà utilisée par une autre application.');return}
  video=video||Object.assign(document.createElement('video'),{muted:true,playsInline:true});video.setAttribute('playsinline','');video.srcObject=stream;
  try{await video.play()}catch(e){}
  await new Promise(r=>{if(video.videoWidth)r();else video.onloadedmetadata=()=>r()});
  const k=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));const W=Math.round(video.videoWidth*k),H=Math.round(video.videoHeight*k);
  R.size(W,H);ov.width=tmp.width=W;ov.height=tmp.height=H;mode='live';src=video;faces=[];stage.hidden=false;stage.style.aspectRatio=W+'/'+H;
  $f('#funFlip').hidden=false;setState('Caméra en direct. Choisis des filtres ci-dessous, puis appuie sur le bouton rond pour capturer.');
  kick();await ensureTracker('VIDEO');kick();thumbsSoon();
}
function stopCam(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}if(video)video.srcObject=null;if(mode==='live'){mode='';src=null}}
async function loadPhoto(file){
  if(!file)return;if(!/^image\//.test(file.type)){T('Choisis une image (JPG, PNG, WebP…).',1);return}
  if(!R){setState('Ton navigateur ne gère pas WebGL : les filtres ne peuvent pas s\'afficher.');return}
  stopCam();const url=URL.createObjectURL(file);
  try{const im=new Image();im.src=url;await im.decode();
    const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);await usePhoto(c)}
  catch(e){T('Cette image ne peut pas être lue par le navigateur.',1)}finally{URL.revokeObjectURL(url)}
}
async function usePhoto(c){
  src=c;mode='photo';faces=[];R.size(c.width,c.height);ov.width=c.width;ov.height=c.height;stage.hidden=false;stage.style.aspectRatio=c.width+'/'+c.height;$f('#funFlip').hidden=true;
  kick();setState('Recherche des visages…');
  if(await ensureTracker('IMAGE')){msg('Recherche des visages…');try{faces=await detectPhoto(c)}catch(e){faces=[]}msg('')}
  setState(faces.length?'Photo prête. Combine les filtres, règle leur intensité, puis capture.':'Aucun visage trouvé : les effets artistiques fonctionnent quand même. Essaie une photo plus nette, de face.');
  updFaces();kick();thumbsSoon();
}
window.funUsePhoto=usePhoto; // tests

/* ----- Catalogue ----- */
function tileArt(F){
  if(F.acc){const k=F.acc[0],a=FUN_SVG[k];return `<svg viewBox="0 0 ${a.vb[0]} ${a.vb[1]}" aria-hidden="true" focusable="false">${a.svg}</svg>`}
  if(F.art)return `<span class="funth" data-th="${F.id}"></span>`;
  if(F.paint)return `<span class="fune">${({levres:'💋',blush:'🌸',fard:'💜',glam:'✨',tigre:'🐯',paillettes:'🌟',supporter:'🇫🇷',squelette:'💀',sorciere:'🧙',vampire:'🧛',diable:'😈',clown:'🤡',panda:'🐼'})[F.id]||'🎨'}</span>`;
  return `<span class="fune">${F.e||({neige:'❄️',confettis:'🎊',toiles:'🕸️',ange:'😇'})[F.id]||'✨'}</span>`;
}
function renderCats(){$f('#funCats').innerHTML=FUN_CATS.map(([k,n])=>`<button type="button" class="chip${k===cat?' on':''}" data-cat="${k}" role="tab" aria-selected="${k===cat}">${escH(n)} <small>${FUN_FILTERS.filter(f=>f.cat===k).length}</small></button>`).join('')}
function renderGrid(){
  $f('#funGrid').innerHTML=FUN_FILTERS.filter(f=>f.cat===cat).map(F=>`<button type="button" class="funf${active.has(F.id)?' on':''}" data-f="${F.id}" aria-pressed="${active.has(F.id)}"><span class="funfa">${tileArt(F)}</span><b>${escH(F.name)}</b></button>`).join('');
  drawThumbs();
}
function renderActive(){
  const box=$f('#funActive');if(!active.size){box.hidden=true;box.innerHTML='';return}
  box.hidden=false;
  box.innerHTML=`<div class="row" style="justify-content:space-between"><label class="l" style="margin:0;flex:1">Effets actifs (${active.size})</label><button class="mini" type="button" id="funReset">${icn('reset')} Réinitialiser</button></div>`+
    [...active].map(([id,amt])=>{const F=FUN_FILTERS.find(f=>f.id===id);return `<div class="funrow"><span>${escH(F.name)}</span>${F.noInt?'<span class="hint">activé</span>':`<input type="range" min="0" max="100" value="${Math.round(amt*100)}" data-amt="${id}" aria-label="Intensité ${escH(F.name)}">`}<button class="mini" type="button" data-rm="${id}" aria-label="Retirer ${escH(F.name)}">${icn('x')}</button></div>`}).join('')+
    `<p class="hint">Tu peux combiner librement les filtres. Un seul effet artistique à la fois : le dernier choisi remplace le précédent.</p>`;
}
function toggle(id){const F=FUN_FILTERS.find(f=>f.id===id);if(!F)return;
  if(active.has(id))active.delete(id);
  else{if(F.art)for(const k of [...active.keys()]){const G=FUN_FILTERS.find(f=>f.id===k);if(G&&G.art)active.delete(k)}active.set(id,F.def)}
  saveActive();renderGrid();renderActive();updFaces();kick();if(F.hint&&active.has(id))T(F.hint)}
$f('#funCats').onclick=e=>{const b=e.target.closest('[data-cat]');if(!b)return;cat=b.dataset.cat;sv('funCat',cat);renderCats();renderGrid()};
$f('#funGrid').onclick=e=>{const b=e.target.closest('[data-f]');if(b)toggle(b.dataset.f)};
$f('#funActive').oninput=e=>{const r=e.target.closest('[data-amt]');if(!r)return;active.set(r.dataset.amt,+r.value/100);saveActive();kick()};
$f('#funActive').onclick=e=>{const r=e.target.closest('[data-rm]');if(r){active.delete(r.dataset.rm);saveActive();renderGrid();renderActive();kick();return}
  if(e.target.closest('#funReset')){active.clear();saveActive();FX.parts=[];split=-1;$f('#funSplit').hidden=true;$f('#funCmp').setAttribute('aria-pressed','false');renderGrid();renderActive();kick();T('Filtres réinitialisés.')}};

// Aperçus des effets artistiques (rendus sur ta photo ou ta caméra, sinon sur un dégradé)
let thumbR=null,thumbT=0;
function thumbsSoon(){clearTimeout(thumbT);thumbT=setTimeout(makeThumbs,mode==='live'?1200:200)}
const THUMBS={};
function makeThumbs(){
  try{thumbR=thumbR||new Renderer(document.createElement('canvas'))}catch(e){return}
  const s=document.createElement('canvas'),k=150/Math.max(W0()||150,H0()||150);s.width=Math.max(1,Math.round((W0()||150)*k));s.height=Math.max(1,Math.round((H0()||150)*k));
  const x=s.getContext('2d');
  if(src&&R){x.drawImage(mode==='live'?tmp:src,0,0,s.width,s.height)}else{const g=x.createLinearGradient(0,0,s.width,s.height);g.addColorStop(0,'#ff5c8a');g.addColorStop(1,'#7c5cff');x.fillStyle=g;x.fillRect(0,0,s.width,s.height);x.fillStyle='#ffd8b0';x.beginPath();x.arc(s.width/2,s.height/2,s.height*.3,0,7);x.fill()}
  thumbR.size(s.width,s.height);
  for(const F of FUN_FILTERS.filter(f=>f.art)){thumbR.render({src:s,faces:[],paint:null,paintAmt:0,ops:[],ov:null,art:ARTS[F.art],artAmt:F.def,time:1,split:-1,mirror:false});
    const o=document.createElement('canvas');o.width=s.width;o.height=s.height;o.getContext('2d').drawImage(thumbR.cv,0,0);THUMBS[F.id]=o.toDataURL('image/jpeg',.8)}
  drawThumbs();
}
function drawThumbs(){view.querySelectorAll('[data-th]').forEach(el=>{const u=THUMBS[el.dataset.th];if(u)el.innerHTML=`<img src="${u}" alt="">`})}

/* ----- Comparaison, capture ----- */
$f('#funCmp').onclick=()=>{split=split<0?.5:-1;$f('#funSplit').hidden=split<0;$f('#funSplit').value=50;$f('#funCmp').setAttribute('aria-pressed',String(split>=0));kick()};
$f('#funSplit').oninput=e=>{split=+e.target.value/100;kick()};
const H1=e=>{e.preventDefault();hold=true;kick()},H2=()=>{if(hold){hold=false;kick()}};
$f('#funHold').addEventListener('pointerdown',H1);['pointerup','pointerleave','pointercancel'].forEach(ev=>$f('#funHold').addEventListener(ev,H2));
$f('#funFlip').onclick=()=>{facing=facing==='user'?'environment':'user';sv('funFacing',facing);startCam()};
$f('#funCam').onclick=()=>startCam();
$f('#funFile').onchange=e=>{loadPhoto(e.target.files[0]);e.target.value=''};
let shot=null;
async function capture(){
  if(!src||!R){T('Lance d\'abord la caméra ou importe une photo.',1);return null}
  const sp=split;split=-1;frame(performance.now());
  const c=document.createElement('canvas');c.width=R.W;c.height=R.H;c.getContext('2d').drawImage(cv,0,0);split=sp;kick();
  const png=await new Promise(r=>c.toBlob(r,'image/png'));shot={png,canvas:c};
  const img=$f('#funOutImg');if(img.dataset.u)URL.revokeObjectURL(img.dataset.u);const u=URL.createObjectURL(png);img.src=u;img.dataset.u=u;
  $f('#funOut').hidden=false;stage.classList.add('flash');setTimeout(()=>stage.classList.remove('flash'),250);
  return shot;
}
window.funCapture=capture; // tests
$f('#funShot').onclick=()=>capture();
const fname=ext=>'ORIA-FUN-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+ext;
async function jpeg(){return await new Promise(r=>shot.canvas.toBlob(r,'image/jpeg',.92))}
$f('#funOut').onclick=async e=>{const b=e.target.closest('[data-fo]');if(!b||!shot)return;const a=b.dataset.fo;
  const dl=(bl,n)=>{if(typeof downloadAny==='function')downloadAny(bl,n);else{const u=URL.createObjectURL(bl);const l=document.createElement('a');l.href=u;l.download=n;l.click();setTimeout(()=>URL.revokeObjectURL(u),30000)}};
  if(a==='png')dl(shot.png,fname('.png'));
  if(a==='jpg')dl(await jpeg(),fname('.jpg'));
  if(a==='share'){const bl=await jpeg();const f=new File([bl],fname('.jpg'),{type:'image/jpeg'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'ORIA FUN STUDIO'})}catch(x){}}else{dl(bl,fname('.jpg'));T('Partage non disponible ici : l\'image a été téléchargée.')}}
  if(a==='keep'){if(typeof save==='function'){const names=[...active.keys()].map(id=>(FUN_FILTERS.find(f=>f.id===id)||{}).name).filter(Boolean);
    await save('image',shot.png,'Fun Studio : '+(names.join(', ')||'sans filtre'),{title:'Fun Studio'+(names.length?' · '+names.slice(0,3).join(', '):''),fun:true,info:'Filtres locaux ORIA FUN STUDIO, sans IA ni envoi'});T('Gardée dans tes créations.')}}
};

/* ----- Hors connexion ----- */
function offlineCheck(){
  const el=$f('#funOffline');
  if(!('serviceWorker' in navigator)||!navigator.serviceWorker.controller){el.textContent='Hors connexion : installe ou recharge l\'application pour que les filtres fonctionnent sans Internet.';return}
  const ch=new MessageChannel();ch.port1.onmessage=e=>{el.innerHTML=e.data&&e.data.ready?icn('check')+' Prêt hors connexion : les filtres fonctionnent sans Internet sur cet appareil.':'Hors connexion : les fichiers des filtres (≈ 18 Mo) se téléchargent à la première utilisation. <button class="mini" type="button" id="funPrep">Préparer maintenant</button>';
    const b=$f('#funPrep');if(b)b.onclick=()=>{b.disabled=true;b.textContent='Téléchargement…';const c2=new MessageChannel();c2.port1.onmessage=r=>{if(!(r.data&&r.data.ready))T('Téléchargement incomplet : réessaie avec une meilleure connexion.',1);offlineCheck()};
      navigator.serviceWorker.controller.postMessage({t:'oria-fun-cache',files:FUN_FILES.map(f=>ROOT+f)},[c2.port2])}};
  navigator.serviceWorker.controller.postMessage({t:'oria-fun-check',files:FUN_FILES.map(f=>ROOT+f)},[ch.port2]);
}

/* ----- Cycle de vie : la caméra s'arrête quand on quitte le studio ----- */
new MutationObserver(()=>{if(view.classList.contains('on')){kick();offlineCheck()}else{stopCam();if(raf){cancelAnimationFrame(raf);raf=0}if(mode===''){stage.hidden=true}}}).observe(view,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='live'){stopCam();stage.hidden=true;setState('Caméra arrêtée (application en arrière-plan). Appuie sur « Caméra en direct » pour reprendre.')}});
FUN_FILTERS.forEach(F=>(F.acc||[]).forEach(accImg));
renderCats();renderGrid();renderActive();if(!R)setState('Ton navigateur ne gère pas WebGL : les filtres ne peuvent pas s\'afficher.');
setTimeout(makeThumbs,300);
window.FUN_STATE=()=>({faces:faces.length,active:[...active.keys()],mode,W:W0(),H:H0(),delegate:lmDelegate,filters:FUN_FILTERS.length}); // tests
window.funToggle=toggle;window.funFaces=()=>faces;
})();
