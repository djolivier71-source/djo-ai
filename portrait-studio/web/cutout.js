"use strict";
// ORIA Portrait Studio 2.3 — détourage automatique LOCAL sur processeur (sans ComfyUI, sans carte graphique, sans Internet).
// Moteur : ONNX Runtime Web (WebAssembly, licence MIT) + modèle MODNet de segmentation de portrait (licence Apache-2.0),
// fichiers livrés avec ORIA (web/vendor/ort, web/models). Les photos ne quittent jamais l'ordinateur.
// Modes : « Rapide » = une passe MODNet à 512 px ; « Précis » = deux passes (512 et 768 px) fusionnées, puis affinage
// par filtre guidé limité à la bande du contour (cheveux), à la résolution du masque. Le pinceau manuel reste disponible pour corriger.
(function(root){
const MODEL_URL="models/modnet_portrait_fp16.onnx",ORT_URL="vendor/ort/ort.wasm.min.js",ORT_DIR="vendor/ort/";
// ---------- fonctions pures ----------
// Taille d'entrée MODNet : petit côté à « target », dimensions multiples de 32.
function cutSize(w,h,target=512){const k=target/Math.min(w,h),r=v=>Math.max(32,Math.round(v*k/32)*32);return {w:r(w),h:r(h)}}
// Boîte moyenne par image intégrale (rayon r).
function boxMean(src,w,h,r){const I=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=src[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+row}}
 const out=new Float32Array(w*h);for(let y=0;y<h;y++){const y0=Math.max(0,y-r),y1=Math.min(h-1,y+r);for(let x=0;x<w;x++){const x0=Math.max(0,x-r),x1=Math.min(w-1,x+r),n=(x1-x0+1)*(y1-y0+1);out[y*w+x]=(I[(y1+1)*(w+1)+x1+1]-I[y0*(w+1)+x1+1]-I[(y1+1)*(w+1)+x0]+I[y0*(w+1)+x0])/n}}return out}
// Filtre guidé (He et al.) : aligne les bords du masque p sur ceux de l'image guide I (niveaux de gris 0..1).
function guidedFilter(I,p,w,h,r=8,eps=1e-3){
 const mI=boxMean(I,w,h,r),mp=boxMean(p,w,h,r),Ip=new Float32Array(w*h),II=new Float32Array(w*h);for(let i=0;i<w*h;i++){Ip[i]=I[i]*p[i];II[i]=I[i]*I[i]}
 const mIp=boxMean(Ip,w,h,r),mII=boxMean(II,w,h,r),a=new Float32Array(w*h),b=new Float32Array(w*h);
 for(let i=0;i<w*h;i++){const cov=mIp[i]-mI[i]*mp[i],v=mII[i]-mI[i]*mI[i];a[i]=cov/(v+eps);b[i]=mp[i]-a[i]*mI[i]}
 const ma=boxMean(a,w,h,r),mb=boxMean(b,w,h,r),q=new Float32Array(w*h);for(let i=0;i<w*h;i++)q[i]=Math.max(0,Math.min(1,ma[i]*I[i]+mb[i]));return q;
}
// Contrôle qualité d'un masque : part de sujet, sujet touchant le centre, masque inversé probable (bords = sujet).
function maskCheck(m,w,h){let s=0,edge=0,ne=0,center=0,nc=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=m[y*w+x]>127?1:0;s+=v;if(x<2||y<2||x>=w-2||y>=h-2){edge+=v;ne++}if(Math.abs(x-w/2)<w*.15&&Math.abs(y-h/2)<h*.2){center+=v;nc++}}
 const cover=s/(w*h),edgeR=edge/ne,centerR=center/nc;return {cover,edge:edgeR,center:centerR,inverted:edgeR>.8&&centerR<.3,empty:cover<.01,full:cover>.985}}
function invertMask(m){for(let i=0;i<m.length;i++)m[i]=255-m[i];return m}

// ---------- moteur navigateur ----------
let session=null,loading=null,ort=null;
function supported(){return typeof WebAssembly==="object"&&/^https?:$/.test(root.location?.protocol||"")}
function why(){if(typeof WebAssembly!=="object")return "WebAssembly indisponible dans ce navigateur.";if(!/^https?:$/.test(root.location?.protocol||""))return "Ouvre ORIA avec son lanceur (pont local) : le moteur CPU ne fonctionne pas en ouvrant le fichier index.html directement.";return ""}
function loadScript(src){return new Promise((res,rej)=>{if(root.ort)return res(root.ort);const s=document.createElement("script");s.src=src;s.onload=()=>res(root.ort);s.onerror=()=>rej(Error("Fichier du moteur introuvable : "+src));document.head.append(s)})}
async function fetchProgress(url,onProgress){const r=await fetch(url);if(!r.ok)throw Error("Modèle de détourage introuvable ("+url+", HTTP "+r.status+").");const total=+r.headers.get("content-length")||0;if(!r.body||!total)return new Uint8Array(await r.arrayBuffer());
 const rd=r.body.getReader(),parts=[];let got=0;for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;onProgress?.(Math.round(got/total*100))}const out=new Uint8Array(got);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out}
async function load(onProgress){
 if(session)return session;if(loading)return loading;
 loading=(async()=>{const w=why();if(w)throw Error(w);onProgress?.("Chargement du moteur ONNX Runtime…");ort=await loadScript(ORT_URL);if(!ort)throw Error("ONNX Runtime ne s’est pas chargé.");
  ort.env.wasm.wasmPaths=new URL(ORT_DIR,location.href).href;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
  const bytes=await fetchProgress(MODEL_URL,p=>onProgress?.("Chargement du modèle MODNet… "+p+" %"));onProgress?.("Initialisation du modèle…");
  session=await ort.InferenceSession.create(bytes,{executionProviders:["wasm"],graphOptimizationLevel:"all"});return session})();
 try{return await loading}catch(e){loading=null;throw e}
}
// Une passe MODNet : renvoie le masque (0..1) mis à l'échelle outW×outH.
async function runOnce(s,image,target,outW,outH){
 const W=image.width,H=image.height,sz=cutSize(W,H,target),c=document.createElement("canvas");c.width=sz.w;c.height=sz.h;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(image,0,0,sz.w,sz.h);
 const d=x.getImageData(0,0,sz.w,sz.h).data,n=sz.w*sz.h,inp=new Float32Array(3*n);for(let i=0;i<n;i++){inp[i]=(d[i*4]/255-.5)/.5;inp[n+i]=(d[i*4+1]/255-.5)/.5;inp[2*n+i]=(d[i*4+2]/255-.5)/.5}
 const res=await s.run({[s.inputNames[0]]:new ort.Tensor("float32",inp,[1,3,sz.h,sz.w])}),out=res[s.outputNames[0]].data;
 const mc=document.createElement("canvas");mc.width=sz.w;mc.height=sz.h;const mx=mc.getContext("2d",{willReadFrequently:true}),mid=mx.createImageData(sz.w,sz.h);for(let i=0;i<n;i++){const v=Math.max(0,Math.min(255,out[i]*255));mid.data[i*4]=mid.data[i*4+1]=mid.data[i*4+2]=v;mid.data[i*4+3]=255}mx.putImageData(mid,0,0);
 const oc=document.createElement("canvas");oc.width=outW;oc.height=outH;const ox=oc.getContext("2d",{willReadFrequently:true});ox.imageSmoothingQuality="high";ox.drawImage(mc,0,0,outW,outH);const od=ox.getImageData(0,0,outW,outH).data;
 const p=new Float32Array(outW*outH);for(let i=0;i<p.length;i++)p[i]=od[i*4]/255;return {p,sz};
}
// image : canvas / ImageBitmap. Renvoie {w,h,data:Uint8ClampedArray 0..255} à la taille demandée (outW×outH).
async function matte(image,{mode="rapide",outW,outH,onProgress}={}){
 const s=await load(onProgress);const W=image.width,H=image.height;outW=outW||W;outH=outH||H;const t0=performance.now();
 onProgress?.("Détourage en cours ("+(mode==="precis"?"Précis, 2 passes":"Rapide")+")…");
 const A=await runOnce(s,image,512,outW,outH);let p=A.p;
 if(mode==="precis"){onProgress?.("Détourage Précis : seconde passe à 768 px…");const B=await runOnce(s,image,768,outW,outH);
  // fusion : moyenne des deux passes ; l'affinage par filtre guidé n'agit que dans la bande incertaine du contour.
  const q0=new Float32Array(p.length);for(let i=0;i<p.length;i++)q0[i]=(A.p[i]+B.p[i])/2;
  onProgress?.("Affinage des contours (filtre guidé)…");const gc=document.createElement("canvas");gc.width=outW;gc.height=outH;const gx=gc.getContext("2d",{willReadFrequently:true});gx.drawImage(image,0,0,outW,outH);const gd=gx.getImageData(0,0,outW,outH).data;
  const I=new Float32Array(outW*outH);for(let i=0;i<I.length;i++)I[i]=(.299*gd[i*4]+.587*gd[i*4+1]+.114*gd[i*4+2])/255;
  const g=guidedFilter(I,q0,outW,outH,Math.max(3,Math.round(Math.max(outW,outH)/250)),1e-4);p=new Float32Array(p.length);
  for(let i=0;i<p.length;i++){const v=q0[i],band=v>.04&&v<.96?1:0;p[i]=band?(v*.5+g[i]*.5):v}}
 const m=new Uint8ClampedArray(outW*outH);for(let i=0;i<m.length;i++)m[i]=Math.round(Math.max(0,Math.min(1,p[i]))*255);
 const check=maskCheck(m,outW,outH);if(check.inverted)invertMask(m);
 return {w:outW,h:outH,data:m,check,ms:Math.round(performance.now()-t0),inputSize:A.sz};
}
const api={cutSize,guidedFilter,maskCheck,invertMask,boxMean};
root.oriaCutout={...api,supported,why,load,matte,get ready(){return !!session},MODEL_URL,NAME:"MODNet (Apache-2.0) · ONNX Runtime Web (MIT)"};
if(typeof module!=="undefined")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
