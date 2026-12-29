"use strict";
// ORIA Portrait Studio 2.0 — retouches classiques LOCALES (aucune IA, aucun réseau).
// Chaque fonction reçoit {data,width,height} (RGBA) et renvoie une NOUVELLE image : l'original n'est jamais modifié.
// Ces traitements corrigent les pixels (bruit, poussières, contraste, couleur) : ils ne redessinent pas le visage.

function rImg(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}}
function rCopy(im){return {width:im.width,height:im.height,data:new Uint8ClampedArray(im.data)}}
const rLum=(d,i)=>d[i]*.299+d[i+1]*.587+d[i+2]*.114;

// Poussières et rayures fines : un pixel très différent de la médiane de son voisinage est remplacé par elle.
// strength 1..3 → voisinage 3×3 ou 5×5 et seuil plus ou moins strict.
function rScratches(im,strength=2){
 const {width:w,height:h,data:d}=im,out=rCopy(im),o=out.data,rad=strength>=2?2:1,thr=[0,46,34,24][strength]||34;
 const L=new Float32Array(w*h);for(let i=0;i<w*h;i++)L[i]=rLum(d,i*4);
 const win=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=y*w+x;win.length=0;
  for(let dy=-rad;dy<=rad;dy++){const yy=Math.min(h-1,Math.max(0,y+dy));for(let dx=-rad;dx<=rad;dx++){const xx=Math.min(w-1,Math.max(0,x+dx));win.push(yy*w+xx)}}
  win.sort((a,b)=>L[a]-L[b]);const med=win[win.length>>1];
  if(Math.abs(L[k]-L[med])>thr){const i=k*4,j=med*4;o[i]=d[j];o[i+1]=d[j+1];o[i+2]=d[j+2]}
 }
 return out;
}
// Réduction du bruit en préservant les contours (filtre bilatéral simplifié 5×5).
function rDenoise(im,strength=2){
 const {width:w,height:h,data:d}=im,out=rCopy(im),o=out.data,sr=[0,10,18,28][strength]||18,inv=1/(2*sr*sr),rad=2;
 const sp=[];for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++)sp.push([dx,dy,Math.exp(-(dx*dx+dy*dy)/(2*1.6*1.6))]);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,l0=rLum(d,i);let r=0,g=0,b=0,ws=0;
  for(const [dx,dy,s] of sp){const xx=Math.min(w-1,Math.max(0,x+dx)),yy=Math.min(h-1,Math.max(0,y+dy)),j=(yy*w+xx)*4,dl=rLum(d,j)-l0,wt=s*Math.exp(-dl*dl*inv);r+=d[j]*wt;g+=d[j+1]*wt;b+=d[j+2]*wt;ws+=wt}
  o[i]=r/ws;o[i+1]=g/ws;o[i+2]=b/ws;
 }
 return out;
}
function rBlur(im,radius){
 // Flou de boîte séparable répété 2 fois (approximation gaussienne).
 const {width:w,height:h}=im;let src=new Float32Array(im.data),tmp=new Float32Array(src.length);
 const pass=(a,b,horiz)=>{const n=horiz?w:h,m=horiz?h:w;for(let q=0;q<m;q++){for(let c=0;c<3;c++){let acc=0;const at=p=>((horiz?q*w+p:p*w+q)*4+c);for(let p=-radius;p<=radius;p++)acc+=a[at(Math.min(n-1,Math.max(0,p)))];for(let p=0;p<n;p++){b[at(p)]=acc/(2*radius+1);acc+=a[at(Math.min(n-1,p+radius+1))]-a[at(Math.max(0,p-radius))]}}}};
 for(let k=0;k<2;k++){pass(src,tmp,true);pass(tmp,src,false)}
 return src;
}
// Netteté par masque flou : renforce les détails sans créer de nouveaux traits.
function rSharpen(im,strength=2){
 const amount=[0,.45,.8,1.25][strength]||.8,radius=Math.max(1,Math.round(Math.max(im.width,im.height)/900)),bl=rBlur(im,radius),out=rCopy(im),o=out.data,d=im.data;
 for(let i=0;i<d.length;i+=4)for(let c=0;c<3;c++){const diff=d[i+c]-bl[i+c];if(Math.abs(diff)>2)o[i+c]=d[i+c]+diff*amount}
 return out;
}
function rPercentile(hist,total,p){let acc=0;for(let v=0;v<256;v++){acc+=hist[v];if(acc>=total*p)return v}return 255}
// Lumière : étirement automatique des niveaux (0,5 %–99,5 %) et éclaircissement doux des ombres.
function rLight(im,strength=2){
 const d=im.data,out=rCopy(im),o=out.data,hist=new Uint32Array(256),n=d.length/4;
 for(let i=0;i<d.length;i+=4)hist[Math.round(rLum(d,i))]++;
 const lo=rPercentile(hist,n,.005),hi=rPercentile(hist,n,.995),span=Math.max(24,hi-lo),mix=[0,.5,.8,1][strength]||.8;
 const mean=(()=>{let s=0;for(let v=0;v<256;v++)s+=v*hist[v];return s/n})();
 const gamma=mean<100?[1,.92,.85,.78][strength]:mean>170?[1,1.05,1.1,1.15][strength]:1;
 const lut=new Float32Array(256);for(let v=0;v<256;v++){const t=Math.min(1,Math.max(0,(v-lo)/span));lut[v]=v+(255*Math.pow(t,gamma)-v)*mix}
 for(let i=0;i<d.length;i+=4){const l=rLum(d,i),nl=lut[Math.max(0,Math.min(255,Math.round(l)))];if(l>8){const k=nl/l;for(let c=0;c<3;c++)o[i+c]=d[i+c]*k}else for(let c=0;c<3;c++)o[i+c]=d[i+c]+(nl-l)}
 return out;
}
// Teint naturel : retire une dominante de couleur (jaunissement, magenta) par équilibre des gris partiel.
function rTone(im,strength=2){
 const d=im.data,out=rCopy(im),o=out.data;let r=0,g=0,b=0,n=0;
 for(let i=0;i<d.length;i+=16){const l=rLum(d,i);if(l>30&&l<230){r+=d[i];g+=d[i+1];b+=d[i+2];n++}}
 if(!n)return out;r/=n;g/=n;b/=n;const m=(r+g+b)/3,mix=[0,.35,.6,.85][strength]||.6;
 const kr=1+(m/r-1)*mix,kg=1+(m/g-1)*mix,kb=1+(m/b-1)*mix;
 for(let i=0;i<d.length;i+=4){o[i]=d[i]*kr;o[i+1]=d[i+1]*kg;o[i+2]=d[i+2]*kb}
 return out;
}
// Agrandissement ×2 par interpolation bicubique (aucun détail inventé). Limité à 4096 px.
function rUpscale2(im){
 const f=Math.min(2,4096/Math.max(im.width,im.height));if(f<=1.01)return rCopy(im);
 const W=Math.round(im.width*f),H=Math.round(im.height*f),out=rImg(W,H),o=out.data,d=im.data,w=im.width,h=im.height;
 const cub=t=>{t=Math.abs(t);return t<=1?1.5*t*t*t-2.5*t*t+1:t<2?-.5*t*t*t+2.5*t*t-4*t+2:0};
 for(let y=0;y<H;y++){const sy=(y+.5)/f-.5,y0=Math.floor(sy);for(let x=0;x<W;x++){const sx=(x+.5)/f-.5,x0=Math.floor(sx);let r=0,g=0,b=0,a=0,ws=0;
  for(let j=-1;j<=2;j++){const yy=Math.min(h-1,Math.max(0,y0+j)),wy=cub(sy-(y0+j));for(let i=-1;i<=2;i++){const xx=Math.min(w-1,Math.max(0,x0+i)),wt=wy*cub(sx-(x0+i)),k=(yy*w+xx)*4;r+=d[k]*wt;g+=d[k+1]*wt;b+=d[k+2]*wt;a+=d[k+3]*wt;ws+=wt}}
  const k=(y*W+x)*4;o[k]=r/ws;o[k+1]=g/ws;o[k+2]=b/ws;o[k+3]=a/ws}}
 return out;
}
const ORIA_RESTORE_STEPS=[
 ["scratches","Réduire rayures et poussières",rScratches],
 ["denoise","Réduire le bruit",rDenoise],
 ["light","Corriger l’éclairage",rLight],
 ["tone","Teint naturel (retirer la dominante)",rTone],
 ["upscale","Agrandir ×2 (interpolation)",rUpscale2],
 ["sharpen","Améliorer la netteté",rSharpen]
];
// options : {scratches:0..3, denoise:0..3, ...} (0 = désactivé). L'ordre est fixe et documenté.
function oriaRestoreLocal(im,options){let cur=im;const done=[];for(const [key,label,fn] of ORIA_RESTORE_STEPS){const v=Number(options[key]||0);if(v>0){cur=fn(cur,v);done.push(label)}}return {image:cur===im?rCopy(im):cur,done}}
if(typeof module!=="undefined")module.exports={rScratches,rDenoise,rSharpen,rLight,rTone,rUpscale2,oriaRestoreLocal,ORIA_RESTORE_STEPS};
