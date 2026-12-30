"use strict";
// ORIA Portrait Studio 2.2 — ORIA PHOTO SCOLAIRE : traitements classiques (fonctions pures, sans IA).
// Tout se fait localement sur les pixels : aucune reconnaissance faciale, aucun envoi externe.
// Les traitements sont globaux (exposition, balance, tons, netteté) : ils ne changent ni l'âge, ni l'origine,
// ni la morphologie, et n'ajoutent ni ne retirent aucune personne. L'original n'est jamais modifié.
(function(root){
const R=root;
const copy=im=>({width:im.width,height:im.height,data:new Uint8ClampedArray(im.data)});
const lum=(d,i)=>d[i]*.299+d[i+1]*.587+d[i+2]*.114;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

// Réglages par défaut (neutres : une photo non retouchée ressort identique).
const SCHOOL_DEFAULTS={exposure:0,temperature:0,tint:0,contrast:0,shadows:0,highlights:0,saturation:0,sharpen:0,denoise:0,snow:false,harmonize:null};
// Préréglage « Classe de neige » : récupère les hautes lumières de la neige, débouche les visages à contre-jour,
// neutralise la dominante bleue de la neige. Aucun changement de forme ni de visage.
const SNOW_PRESET={exposure:.15,temperature:8,tint:0,contrast:5,shadows:45,highlights:55,saturation:5,sharpen:1,denoise:0,snow:true};

function neutral(s){s={...SCHOOL_DEFAULTS,...s};return !s.exposure&&!s.temperature&&!s.tint&&!s.contrast&&!s.shadows&&!s.highlights&&!s.saturation&&!s.sharpen&&!s.denoise&&!s.snow&&!s.harmonize}

// Statistiques par canal (moyenne, écart-type) sur un échantillon de pixels.
function schoolStats(im){
 const d=im.data,st=Math.max(4,Math.floor(d.length/4/40000)*4);let n=0;const m=[0,0,0],q=[0,0,0];
 for(let i=0;i<d.length;i+=st){for(let c=0;c<3;c++){m[c]+=d[i+c];q[c]+=d[i+c]*d[i+c]}n++}
 return {mean:m.map(v=>v/n),std:q.map((v,c)=>Math.sqrt(Math.max(0,v/n-(m[c]/n)**2)))};
}
// Harmonisation d'une série : gains et décalages par canal pour rapprocher la photo de la référence.
// Force limitée (0..1) ; les écarts-types sont bornés pour ne jamais « inventer » de contraste extrême.
function schoolHarmonizeParams(src,ref,strength=.7){
 const g=[],o=[];
 for(let c=0;c<3;c++){const k=clamp(ref.std[c]/Math.max(1,src.std[c]),.75,1.33),gain=1+(k-1)*strength,off=(ref.mean[c]-src.mean[c]*gain)*strength;g.push(+gain.toFixed(4));o.push(+off.toFixed(2))}
 return {gain:g,offset:o};
}
// Balance des blancs auto sur les zones claires (neige, murs) : renvoie la température/teinte qui neutralise.
function schoolAutoWhite(im){
 const d=im.data;let r=0,g=0,b=0,n=0;
 for(let i=0;i<d.length;i+=16){const l=lum(d,i);if(l>170&&l<250){r+=d[i];g+=d[i+1];b+=d[i+2];n++}}
 if(n<20){for(let i=0;i<d.length;i+=16){r+=d[i];g+=d[i+1];b+=d[i+2];n++}}
 r/=n;g/=n;b/=n;const m=(r+g+b)/3;
 return {temperature:clamp(Math.round((b-r)/m*150),-100,100),tint:clamp(Math.round(((r+b)/2-g)/m*150),-100,100)};
}

// Chaîne principale. Ordre : balance → exposition → ombres/hautes lumières → contraste/saturation → harmonisation → bruit → netteté.
function schoolProcess(im,settings){
 const s={...SCHOOL_DEFAULTS,...settings};
 if(neutral(s))return copy(im);
 let out=copy(im);const d=out.data;
 const t=s.temperature/100,ti=s.tint/100;
 const kr=1+t*.18,kb=1-t*.18,kg=1-ti*.12;
 const ev=Math.pow(2,s.exposure);
 const sh=s.shadows/100,hl=s.highlights/100,ct=s.contrast/100,sat=s.saturation/100;
 // Neige : les hautes lumières sont compressées plus tôt pour garder la texture de la neige.
 const knee=s.snow?.62:.72;
 const lut=new Float32Array(256);
 for(let v=0;v<256;v++){
  let x=v/255;
  if(sh>0)x=x+sh*.55*x*Math.pow(1-x,2)*2.2;             // ombres débouchées, noirs préservés
  if(hl>0&&x>knee){const u=(x-knee)/(1-knee);x=knee+(1-knee)*(u-hl*.45*u*u)} // hautes lumières récupérées
  if(ct)x=clamp(.5+(x-.5)*(1+ct*.8),0,1);
  lut[v]=clamp(x,0,1)*255;
 }
 const H=s.harmonize;
 for(let i=0;i<d.length;i+=4){
  let r=d[i]*kr*ev,g=d[i+1]*kg*ev,b=d[i+2]*kb*ev;
  const l=r*.299+g*.587+b*.114,lc=clamp(l,0,255),nl=lut[Math.round(lc)]+(l-lc)*.2,k=l>1?nl/l:1;
  r*=k;g*=k;b*=k;
  if(sat){const m=r*.299+g*.587+b*.114;r=m+(r-m)*(1+sat);g=m+(g-m)*(1+sat);b=m+(b-m)*(1+sat)}
  if(H){r=r*H.gain[0]+H.offset[0];g=g*H.gain[1]+H.offset[1];b=b*H.gain[2]+H.offset[2]}
  d[i]=r;d[i+1]=g;d[i+2]=b;
 }
 if(s.denoise>0&&R.rDenoise)out=R.rDenoise(out,clamp(Math.round(s.denoise),1,3));
 if(s.sharpen>0&&R.rSharpen)out=R.rSharpen(out,clamp(Math.round(s.sharpen),1,3));
 return out;
}

// ---------- Impression ----------
// Dimensions exactes à 300 dpi (portrait). 1 pouce = 25,4 mm.
const PRINT_FORMATS={"10x15":{label:"10 × 15 cm",mm:[100,150]},"13x18":{label:"13 × 18 cm",mm:[130,180]},"A4":{label:"A4 (21 × 29,7 cm)",mm:[210,297]},"A3":{label:"A3 (29,7 × 42 cm)",mm:[297,420]}};
const px=(mm,dpi=300)=>Math.round(mm/25.4*dpi);
function schoolPrintSize(fmt,landscape=false,dpi=300){const f=PRINT_FORMATS[fmt]||PRINT_FORMATS.A4;const w=px(f.mm[0],dpi),h=px(f.mm[1],dpi);return landscape?{w:h,h:w}:{w,h}}
// Disposition d'une planche : n photos dans une grille, marges et gouttières de 4 mm, place pour un bandeau.
const SHEET_LAYOUTS={1:[1,1],2:[1,2],4:[2,2],6:[2,3],8:[2,4],9:[3,3],12:[3,4],16:[4,4],20:[4,5],30:[5,6]};
function schoolSheetLayout(n,w,h,{dpi=300,band=true}={}){
 const [cols,rows]=SHEET_LAYOUTS[n]||[Math.ceil(Math.sqrt(n)),Math.ceil(n/Math.ceil(Math.sqrt(n)))];
 const m=px(6,dpi),gut=px(4,dpi),bandH=band?px(12,dpi):0;
 const cw=(w-2*m-(cols-1)*gut)/cols,ch=(h-2*m-bandH-(rows-1)*gut)/rows;const cells=[];
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(cells.length<n)cells.push({x:Math.round(m+c*(cw+gut)),y:Math.round(m+bandH+r*(ch+gut)),w:Math.floor(cw),h:Math.floor(ch)});
 return {cols,rows,cells,band:band?{x:m,y:m,w:w-2*m,h:bandH}:null};
}
// Ajuste une image dans une case sans jamais la déformer : « contain » (entière) ou « cover » (remplit, rogne les bords).
function schoolFit(iw,ih,cw,ch,mode="contain"){const k=mode==="cover"?Math.max(cw/iw,ch/ih):Math.min(cw/iw,ch/ih);const w=iw*k,h=ih*k;return {w,h,x:(cw-w)/2,y:(ch-h)/2,scale:k}}

// PNG : insère un bloc pHYs (densité en pixels par mètre) juste après IHDR.
function crc32(buf){let c,crc=-1;for(let n=0;n<buf.length;n++){c=(crc^buf[n])&255;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;crc=(crc>>>8)^c}return (crc^-1)>>>0}
function pngWithDpi(bytes,dpi=300){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(b[0]!==0x89||b[1]!==0x50)return b;
 const ppm=Math.round(dpi/0.0254),chunk=new Uint8Array(21),dv=new DataView(chunk.buffer);
 dv.setUint32(0,9);chunk.set([0x70,0x48,0x59,0x73],4);dv.setUint32(8,ppm);dv.setUint32(12,ppm);chunk[16]=1;dv.setUint32(17,crc32(chunk.subarray(4,17)));
 // Retire un éventuel pHYs existant.
 let off=8;const parts=[b.subarray(0,8)];let inserted=false;
 while(off<b.length){const len=new DataView(b.buffer,b.byteOffset+off,4).getUint32(0),type=String.fromCharCode(...b.subarray(off+4,off+8)),end=off+12+len;
  if(type!=="pHYs")parts.push(b.subarray(off,end));
  if(type==="IHDR"&&!inserted){parts.push(chunk);inserted=true}
  off=end}
 const out=new Uint8Array(parts.reduce((s,p)=>s+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out;
}
function pngDpi(b){let off=8;while(off<b.length){const dv=new DataView(b.buffer,b.byteOffset+off),len=dv.getUint32(0),type=String.fromCharCode(...b.subarray(off+4,off+8));if(type==="pHYs"){const x=new DataView(b.buffer,b.byteOffset+off+8).getUint32(0);return Math.round(x*0.0254)}off+=12+len}return null}
// JPEG : densité JFIF (APP0) ; ajoute un APP0 si absent.
function jpegWithDpi(bytes,dpi=300){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(b[0]!==0xFF||b[1]!==0xD8)return b;
 if(b[2]===0xFF&&b[3]===0xE0&&String.fromCharCode(...b.subarray(6,11))==="JFIF\0"){const o=new Uint8Array(b);o[13]=1;o[14]=dpi>>8;o[15]=dpi&255;o[16]=dpi>>8;o[17]=dpi&255;return o}
 const app0=new Uint8Array([0xFF,0xE0,0,16,0x4A,0x46,0x49,0x46,0,1,1,1,dpi>>8,dpi&255,dpi>>8,dpi&255,0,0]);
 const o=new Uint8Array(b.length+app0.length);o.set(b.subarray(0,2),0);o.set(app0,2);o.set(b.subarray(2),2+app0.length);return o;
}
function jpegDpi(b){if(b[2]===0xFF&&b[3]===0xE0&&b[13]===1)return b[14]*256+b[15];return null}

// Nom d'export : copie, jamais l'original. Les champs de personnalisation sont nettoyés.
function schoolSafe(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40)}
function schoolExportName(meta,index,ext){const d=new Date(),p=n=>String(n).padStart(2,"0");return ["ORIA_Scolaire",schoolSafe(meta?.school),schoolSafe(meta?.classe),schoolSafe(meta?.year),String(index).padStart(3,"0"),d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"_"+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())].filter(Boolean).join("_")+"."+ext}
function schoolCaption(meta){return [meta?.school,meta?.classe,meta?.year,meta?.place].map(x=>String(x||"").trim()).filter(Boolean).join(" · ")}

// ---------- Décors : composition ----------
// Mélange sujet/décor avec un masque (1 = sujet). Le sujet n'est ni déplacé, ni redimensionné, ni déformé.
// light : harmonisation de la lumière du sujet vers celle du décor (0..1, gains bornés à ±15 %).
function schoolComposite(subject,decor,mask,{light=0}={}){
 const out=copy(decor),o=out.data,s=subject.data,w=subject.width,h=subject.height;
 if(decor.width!==w||decor.height!==h)throw Error("Décor et photo doivent avoir la même taille.");
 let g=[1,1,1];
 if(light>0){
  const a=[0,0,0],bb=[0,0,0];let na=0,nb=0;
  for(let i=0,p=0;i<s.length;i+=16,p+=4){const m=mask[p];if(m>.5){for(let c=0;c<3;c++)a[c]+=s[i+c];na++}else{for(let c=0;c<3;c++)bb[c]+=o[i+c];nb++}}
  if(na&&nb)g=a.map((v,c)=>{const ms=v/na,mb=bb[c]/nb,mid=(ms+mb)/2;return clamp(1+((mid/Math.max(1,ms))-1)*light,.85,1.15)});
 }
 for(let p=0,i=0;p<w*h;p++,i+=4){const m=mask[p];if(m<=0)continue;for(let c=0;c<3;c++)o[i+c]=s[i+c]*g[c]*m+o[i+c]*(1-m)}
 return out;
}
// Réglages du décor (2.3) : flou, profondeur de champ (flou progressif : le haut = le lointain), luminosité,
// température. Le sujet n'est jamais concerné : seul le décor est modifié.
function schoolDecorAdjust(im,{blur=0,brightness=0,dof=0,temperature=0}={}){
 let out=copy(im);const d=out.data,w=im.width,h=im.height;
 if(blur>0&&R.rBlur){const f=R.rBlur(out,Math.max(1,Math.round(blur)));for(let i=0;i<f.length;i++)if(i%4!==3)d[i]=f[i]}
 if(dof>0&&R.rBlur){const rad=Math.max(1,Math.round(dof*Math.max(w,h)/1400)),f=R.rBlur(out,rad);
  for(let y=0;y<h;y++){const v=y/h,k=1-Math.max(0,Math.min(1,(v-.35)/.6));const wt=k*k*(3-2*k);for(let x=0;x<w;x++){const i=(y*w+x)*4;for(let c=0;c<3;c++)d[i+c]=d[i+c]+(f[i+c]-d[i+c])*wt}}}
 if(brightness||temperature){const k=1+brightness/100,tr=1+temperature*.004,tb=1-temperature*.004;for(let i=0;i<d.length;i+=4){d[i]*=k*tr;d[i+1]*=k;d[i+2]*=k*tb}}
 return out;
}
// Perspective du décor : zoom (1 à 2) et hauteur d'horizon / décalage (-1..1). Renvoie le rectangle source à dessiner
// pour couvrir le cadre cw×ch sans déformation.
function schoolDecorRect(iw,ih,cw,ch,{zoom=1,shiftX=0,shiftY=0}={}){
 const z=Math.max(1,Math.min(2.5,zoom||1)),cover=Math.max(cw/iw,ch/ih)*z,sw=cw/cover,sh=ch/cover;
 const x=(iw-sw)/2*(1+Math.max(-1,Math.min(1,shiftX))),y=(ih-sh)/2*(1+Math.max(-1,Math.min(1,shiftY)));
 return {x:Math.max(0,Math.min(iw-sw,x)),y:Math.max(0,Math.min(ih-sh,y)),w:sw,h:sh};
}
// Sélection par couleurs voisines depuis les bords (aide au détourage MANUEL, à corriger au pinceau).
// Ce n'est pas un détourage automatique : elle suppose un fond assez uni.
function schoolEdgeSelect(im,tol=28){
 const {width:w,height:h,data:d}=im,mask=new Float32Array(w*h).fill(1),seen=new Uint8Array(w*h),st=[];
 const ref=[0,0,0];let n=0;for(let x=0;x<w;x++)for(const y of [0,h-1]){const i=(y*w+x)*4;ref[0]+=d[i];ref[1]+=d[i+1];ref[2]+=d[i+2];n++}
 for(let c=0;c<3;c++)ref[c]/=n;
 const near=p=>{const i=p*4;return Math.abs(d[i]-ref[0])+Math.abs(d[i+1]-ref[1])+Math.abs(d[i+2]-ref[2])<tol*3};
 for(let x=0;x<w;x++){st.push(x,(h-1)*w+x)}for(let y=0;y<h;y++){st.push(y*w,y*w+w-1)}
 while(st.length){const p=st.pop();if(seen[p])continue;seen[p]=1;if(!near(p))continue;mask[p]=0;const x=p%w,y=(p/w)|0;if(x>0)st.push(p-1);if(x<w-1)st.push(p+1);if(y>0)st.push(p-w);if(y<h-1)st.push(p+w)}
 return mask;
}
// Adoucit le bord d'un masque (évite le liseré).
function schoolFeather(mask,w,h,r=2){
 const out=new Float32Array(mask);
 for(let pass=0;pass<r;pass++){const src=new Float32Array(out);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const p=y*w+x;out[p]=(src[p]*4+src[p-1]+src[p+1]+src[p-w]+src[p+w])/8}}
 return out;
}

const api={SCHOOL_DEFAULTS,SNOW_PRESET,PRINT_FORMATS,SHEET_LAYOUTS,schoolProcess,schoolStats,schoolHarmonizeParams,schoolAutoWhite,schoolPrintSize,schoolSheetLayout,schoolFit,pngWithDpi,pngDpi,jpegWithDpi,jpegDpi,schoolExportName,schoolCaption,schoolSafe,schoolComposite,schoolDecorAdjust,schoolDecorRect,schoolEdgeSelect,schoolFeather,schoolNeutral:neutral};
Object.assign(root,api);
if(typeof module!=="undefined")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
