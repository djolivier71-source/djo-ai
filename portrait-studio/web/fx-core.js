"use strict";
// ORIA Portrait Studio 2.3 — ORIA Weather Studio + ORIA Professional Filters (fonctions pures, testables sans navigateur).
// Tout est calculé localement sur les pixels : aucun ComfyUI, aucune API, aucun Internet.
// Météo = SIMULATION PHOTOGRAPHIQUE LOCALE (étalonnage + particules + lumière). Ce n'est pas une transformation
// générative par IA : le décor et les visages ne sont pas réinventés. Les compositions créatives doivent être
// présentées comme telles et non comme des photos documentaires.
// Image = {data:Uint8ClampedArray RGBA, width, height}. Masque facultatif = {w,h,data} (0..255 ou 0..1, 1 = sujet).

const FX_SIM_LABEL="Simulation photographique locale (composition créative, non documentaire)";
const FX_WEATHER=[
 {id:"soleil",label:"Grand soleil"},{id:"couvert",label:"Ciel couvert"},
 {id:"neige-legere",label:"Neige légère"},{id:"neige-abondante",label:"Neige abondante"},{id:"tempete",label:"Tempête de neige"},
 {id:"pluie",label:"Pluie"},{id:"brouillard",label:"Brouillard"},{id:"brume",label:"Brume matinale"},
 {id:"dramatique",label:"Ciel dramatique"},{id:"coucher",label:"Coucher de soleil"},{id:"heure-bleue",label:"Heure bleue"},
 {id:"nuit",label:"Nuit"},{id:"rayons",label:"Rayons lumineux"},{id:"givre",label:"Givre"}
];
const FX_WEATHER_DEFAULTS={intensity:70,size:50,density:50,depth:50,direction:0,protect:80};
const FX_FILTERS=[
 {id:"cinema35",label:"Cinéma 35 mm"},{id:"hollywood",label:"Hollywood"},{id:"tealorange",label:"Teal & Orange"},
 {id:"harcourt",label:"Harcourt / N&B prestige"},{id:"clairobscur",label:"Clair-obscur"},{id:"editorial",label:"Éditorial magazine"},
 {id:"argentique",label:"Argentique"},{id:"vintage",label:"Vintage"},{id:"pastel",label:"Pastel"},
 {id:"contrastedoux",label:"Contraste doux"},{id:"polaire",label:"Polaire"},{id:"bokeh",label:"Bokeh (arrière-plan flou)"},
 {id:"grain",label:"Grain film"},{id:"volumetrique",label:"Lumière volumétrique"},{id:"colorimetrie",label:"Colorimétrie pro (auto)"},
 {id:"lut",label:"LUT (.cube importée)"}
];

// ---------- outils ----------
const fxClamp=v=>v<0?0:v>255?255:v;
const fxLum=(r,g,b)=>.2126*r+.7152*g+.0722*b;
const fxSmooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
function fxCopy(img){return {data:new Uint8ClampedArray(img.data),width:img.width,height:img.height}}
function fxRng(seed){let s=seed>>>0||1;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function fxHash(x,y,s){let h=(x*374761393+y*668265263+s*982451653)|0;h=Math.imul(h^h>>>13,1274126177);h^=h>>>16;return (h>>>0)/4294967296}
// Échantillonneur de masque (1 = sujet à protéger), mis à l'échelle de l'image.
function fxMaskSampler(mask,W,H){
 if(!mask||!mask.data)return null;const mw=mask.w||mask.width,mh=mask.h||mask.height,d=mask.data;let k=1;
 for(let i=0;i<d.length;i+=Math.max(1,d.length>>8))if(d[i]>1.001){k=1/255;break}
 return (x,y)=>{const mx=Math.min(mw-1,(x*mw/W)|0),my=Math.min(mh-1,(y*mh/H)|0);return d[my*mw+mx]*k};
}
// Version réduite (flottante) de l'image pour les flous larges (halo, brouillard, bokeh, rayons).
function fxSmall(img,maxDim=480){
 const W=img.width,H=img.height,k=Math.min(1,maxDim/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),o=new Float32Array(w*h*3),n=new Float32Array(w*h),d=img.data;
 const step=Math.max(1,Math.floor(1/k/2));
 for(let y=0;y<H;y+=step){const sy=Math.min(h-1,(y*k)|0);for(let x=0;x<W;x+=step){const sx=Math.min(w-1,(x*k)|0),i=(y*W+x)*4,j=sy*w+sx;o[j*3]+=d[i];o[j*3+1]+=d[i+1];o[j*3+2]+=d[i+2];n[j]++}}
 for(let j=0;j<w*h;j++){const c=n[j]||1;o[j*3]/=c;o[j*3+1]/=c;o[j*3+2]/=c}
 return {w,h,data:o};
}
function fxBlurSmall(S,radius){
 const {w,h}=S,r=Math.max(0,Math.round(radius));if(!r)return S;let a=S.data,b=new Float32Array(a.length);
 for(let pass=0;pass<3;pass++){
  for(let y=0;y<h;y++)for(let c=0;c<3;c++){let acc=0;for(let x=-r;x<=r;x++)acc+=a[(y*w+Math.min(w-1,Math.max(0,x)))*3+c];for(let x=0;x<w;x++){b[(y*w+x)*3+c]=acc/(2*r+1);acc+=a[(y*w+Math.min(w-1,x+r+1))*3+c]-a[(y*w+Math.max(0,x-r))*3+c]}}
  [a,b]=[b,a];
  for(let x=0;x<w;x++)for(let c=0;c<3;c++){let acc=0;for(let y=-r;y<=r;y++)acc+=a[(Math.min(h-1,Math.max(0,y))*w+x)*3+c];for(let y=0;y<h;y++){b[(y*w+x)*3+c]=acc/(2*r+1);acc+=a[(Math.min(h-1,y+r+1)*w+x)*3+c]-a[(Math.max(0,y-r)*w+x)*3+c]}}
  [a,b]=[b,a];
 }
 return {w,h,data:a};
}
function fxSample(S,u,v,out){const x=Math.max(0,Math.min(S.w-1.001,u*S.w-.5)),y=Math.max(0,Math.min(S.h-1.001,v*S.h-.5)),x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,w=S.w,d=S.data;
 for(let c=0;c<3;c++){const a=d[(y0*w+x0)*3+c],b=d[(y0*w+x0+1)*3+c],e=d[((y0+1)*w+x0)*3+c],f=d[((y0+1)*w+x0+1)*3+c];out[c]=(a*(1-fx)+b*fx)*(1-fy)+(e*(1-fx)+f*fx)*fy}return out}
// Parcours pixel par pixel : fn(r,g,b,u,v,o) écrit le résultat dans o ; mélange selon la force et la protection du sujet.
function fxMap(img,amount,fn,{mask=null,protect=0}={}){
 const W=img.width,H=img.height,d=img.data,out=new Uint8ClampedArray(d.length),o=[0,0,0],ms=protect>0?fxMaskSampler(mask,W,H):null;
 for(let y=0;y<H;y++){const v=(y+.5)/H;for(let x=0;x<W;x++){const i=(y*W+x)*4,u=(x+.5)/W,r=d[i],g=d[i+1],b=d[i+2];fn(r,g,b,u,v,o,x,y);
  const a=ms?amount*(1-protect*ms(x,y)):amount;out[i]=r+(o[0]-r)*a;out[i+1]=g+(o[1]-g)*a;out[i+2]=b+(o[2]-b)*a;out[i+3]=d[i+3]}}
 return {data:out,width:W,height:H};
}
function fxCurve(fn){const t=new Float32Array(256);for(let i=0;i<256;i++)t[i]=fxClamp(fn(i/255)*255);return t}
const fxS=(x,k)=>{const y=x<.5?.5*Math.pow(2*x,k):1-.5*Math.pow(2*(1-x),k);return y};
function fxSat(o,s){const l=fxLum(o[0],o[1],o[2]);o[0]=l+(o[0]-l)*s;o[1]=l+(o[1]-l)*s;o[2]=l+(o[2]-l)*s}
function fxVignette(u,v,strength,round=1){const dx=(u-.5)*2,dy=(v-.5)*2*round,dd=Math.sqrt(dx*dx+dy*dy)/1.414;return 1-strength*fxSmooth(.35,1.05,dd)}

// ---------- particules (neige, pluie) : positions normalisées → même rendu en aperçu et à l'export ----------
function fxDrawDisc(img,cx,cy,r,col,alpha,elong=1,ang=0,ms=null,protect=0){
 const W=img.width,H=img.height,d=img.data,R=r*Math.max(1,elong),x0=Math.max(0,Math.floor(cx-R-1)),x1=Math.min(W-1,Math.ceil(cx+R+1)),y0=Math.max(0,Math.floor(cy-R-1)),y1=Math.min(H-1,Math.ceil(cy+R+1));
 const ca=Math.cos(ang),sa=Math.sin(ang);
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x-cx,dy=y-cy,px=(dx*ca+dy*sa)/elong,py=-dx*sa+dy*ca,dist=Math.sqrt(px*px+py*py)/r;if(dist>=1)continue;
  let a=alpha*(1-dist*dist);if(ms)a*=1-protect*ms(x,y);if(a<=0)continue;const i=(y*W+x)*4;d[i]+=(col[0]-d[i])*a;d[i+1]+=(col[1]-d[i+1])*a;d[i+2]+=(col[2]-d[i+2])*a}
}
function fxDrawStreak(img,x0,y0,x1,y1,w,col,alpha,ms=null,protect=0){
 const W=img.width,H=img.height,d=img.data,minx=Math.max(0,Math.floor(Math.min(x0,x1)-w-1)),maxx=Math.min(W-1,Math.ceil(Math.max(x0,x1)+w+1)),miny=Math.max(0,Math.floor(Math.min(y0,y1)-w-1)),maxy=Math.min(H-1,Math.ceil(Math.max(y0,y1)+w+1));
 const vx=x1-x0,vy=y1-y0,L2=vx*vx+vy*vy||1;
 for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){const t=Math.max(0,Math.min(1,((x-x0)*vx+(y-y0)*vy)/L2)),px=x0+vx*t-x,py=y0+vy*t-y,dist=Math.sqrt(px*px+py*py)/w;if(dist>=1)continue;
  let a=alpha*(1-dist)*(.35+.65*Math.sin(Math.PI*t));if(ms)a*=1-protect*ms(x,y);if(a<=0)continue;const i=(y*W+x)*4;d[i]+=(col[0]-d[i])*a;d[i+1]+=(col[1]-d[i+1])*a;d[i+2]+=(col[2]-d[i+2])*a}
}
function fxSnow(img,p,kind,mask){
 const W=img.width,H=img.height,t=p.intensity/100,dens=p.density/50,size=p.size/50,depth=p.depth/100,ang=(p.direction||0)*Math.PI/180,protect=(p.protect??80)/100;
 const ms=fxMaskSampler(mask,W,H),base=Math.min(W,H)/1000;
 const n=Math.round({"neige-legere":260,"neige-abondante":900,"tempete":1700}[kind]*dens),rnd=fxRng(kind.length*7919+p.size*31+p.density);
 // étalonnage froid + voile de neige (tempête)
 let out=fxMap(img,t,(r,g,b,u,v,o)=>{o[0]=r*.97+6;o[1]=g*.99+8;o[2]=b*1.02+14;if(kind==="tempete"){const k=.38*(1-.4*v);o[0]+=(232-o[0])*k;o[1]+=(236-o[1])*k;o[2]+=(242-o[2])*k}else if(kind==="neige-abondante"){const k=.12;o[0]+=(230-o[0])*k;o[1]+=(234-o[1])*k;o[2]+=(240-o[2])*k}},{mask,protect:protect*.6});
 const col=[246,248,255];
 for(let i=0;i<n;i++){const layer=Math.pow(rnd(),1.6-depth*.9),x=rnd()*W,y=rnd()*H,r=Math.max(.6,base*size*(1.2+layer*7)),a=t*(.35+.6*layer)*(kind==="neige-legere"?.85:1);
  if(kind==="tempete"&&layer>.55){const L=r*(2+3.5*layer),dx=Math.sin(ang+.35)*L,dy=Math.cos(ang+.35)*L;fxDrawStreak(out,x-dx/2,y-dy/2,x+dx/2,y+dy/2,r*.8,col,a*.8,ms,protect)}
  else fxDrawDisc(out,x,y,r,col,a,1+Math.abs(Math.sin(ang))*.6,ang,ms,protect)}
 return out;
}
function fxRain(img,p,mask){
 const W=img.width,H=img.height,t=p.intensity/100,dens=p.density/50,size=p.size/50,ang=(p.direction||10)*Math.PI/180,protect=(p.protect??80)/100,ms=fxMaskSampler(mask,W,H),rnd=fxRng(4242+p.density);
 let out=fxMap(img,t,(r,g,b,u,v,o)=>{o[0]=r*.84+6;o[1]=g*.87+8;o[2]=b*.92+14;fxSat(o,.78)},{mask,protect:protect*.5});
 const n=Math.round(1400*dens),base=Math.min(W,H)/1000,col=[212,220,232];
 for(let i=0;i<n;i++){const layer=rnd(),x=rnd()*W*1.2-W*.1,y=rnd()*H,L=H*(.025+.06*layer)*size,w=Math.max(.5,base*(.6+1.6*layer)*size),dx=Math.sin(ang)*L,dy=Math.cos(ang)*L;fxDrawStreak(out,x,y,x+dx,y+dy,w,col,t*(.18+.3*layer),ms,protect)}
 return out;
}
// Rayons de lumière : flou radial des hautes lumières vers la source (calcul en basse définition).
function fxRaysLayer(img,sx,sy,len=.6){
 const S=fxSmall(img,360),{w,h}=S,bright=new Float32Array(w*h),out=new Float32Array(w*h);
 for(let j=0;j<w*h;j++){const l=fxLum(S.data[j*3],S.data[j*3+1],S.data[j*3+2])/255;bright[j]=fxSmooth(.55,.95,l)}
 const steps=36;for(let y=0;y<h;y++)for(let x=0;x<w;x++){let acc=0,wt=0;const dx=(sx*w-x)*len/steps,dy=(sy*h-y)*len/steps;let px=x,py=y;for(let s=0;s<steps;s++){const ix=px|0,iy=py|0;if(ix>=0&&iy>=0&&ix<w&&iy<h){const f=1-s/steps;acc+=bright[iy*w+ix]*f;wt+=f}px+=dx;py+=dy}out[y*w+x]=wt?acc/wt:0}
 return {w,h,data:out};
}
function fxSampleMono(M,u,v){const x=Math.max(0,Math.min(M.w-1.001,u*M.w-.5)),y=Math.max(0,Math.min(M.h-1.001,v*M.h-.5)),x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,w=M.w,d=M.data;return (d[y0*w+x0]*(1-fx)+d[y0*w+x0+1]*fx)*(1-fy)+(d[(y0+1)*w+x0]*(1-fx)+d[(y0+1)*w+x0+1]*fx)*fy}

// ---------- météo ----------
function fxWeather(img,id,params={},{mask=null}={}){
 const p={...FX_WEATHER_DEFAULTS,...params},t=Math.max(0,Math.min(1,p.intensity/100)),protect=Math.max(0,Math.min(1,(p.protect??80)/100)),opt={mask,protect};
 const dir=Math.max(-90,Math.min(90,p.direction||0)),sunX=.5+dir/200,size=p.size/50,depth=p.depth/100;
 if(t<=0)return fxCopy(img);
 switch(id){
  case "soleil":{const R=.38*size;return fxMap(img,t,(r,g,b,u,v,o)=>{o[0]=r*1.06+8;o[1]=g*1.02+3;o[2]=b*.94;fxSat(o,1.15);const dd=((u-sunX)**2+((v-.06)*1.3)**2)/(R*R),gl=Math.exp(-dd)*.55;o[0]=255-(255-o[0])*(1-gl);o[1]=255-(255-o[1])*(1-gl*.88);o[2]=255-(255-o[2])*(1-gl*.6)},opt)}
  case "couvert":return fxMap(img,t,(r,g,b,u,v,o)=>{const l=fxLum(r,g,b);o[0]=128+(r-128)*.78;o[1]=128+(g-128)*.78;o[2]=128+(b-128)*.8+3;fxSat(o,.58);const sky=fxSmooth(.5,0,v)*fxSmooth(90,200,l)*.55;o[0]+=(196-o[0])*sky;o[1]+=(200-o[1])*sky;o[2]+=(206-o[2])*sky},opt);
  case "neige-legere":case "neige-abondante":case "tempete":return fxSnow(img,p,id,mask);
  case "pluie":return fxRain(img,p,mask);
  case "brouillard":{const S=fxBlurSmall(fxSmall(img,300),4),c=[0,0,0];return fxMap(img,t,(r,g,b,u,v,o)=>{fxSample(S,u,v,c);const w=Math.min(.92,.22+depth*.6*(1-v*.85));const k=.45*w;o[0]=r+(c[0]-r)*k;o[1]=g+(c[1]-g)*k;o[2]=b+(c[2]-b)*k;o[0]+=(214-o[0])*w;o[1]+=(218-o[1])*w;o[2]+=(222-o[2])*w},opt)}
  case "brume":return fxMap(img,t,(r,g,b,u,v,o)=>{const w=Math.exp(-(((v-.74)/(.2*size))**2))*(.45+.4*depth);o[0]=r*1.03+6;o[1]=g*1.01+3;o[2]=b*.97;o[0]+=(250-o[0])*w;o[1]+=(242-o[1])*w;o[2]+=(228-o[2])*w},opt);
  case "dramatique":{const S=fxBlurSmall(fxSmall(img,320),6),c=[0,0,0];return fxMap(img,t,(r,g,b,u,v,o)=>{fxSample(S,u,v,c);o[0]=r+(r-c[0])*.9;o[1]=g+(g-c[1])*.9;o[2]=b+(b-c[2])*.9;fxSat(o,.82);const dk=1-.5*fxSmooth(.62,0,v),vg=fxVignette(u,v,.35);o[0]*=dk*vg;o[1]*=dk*vg;o[2]*=dk*vg*1.02},opt)}
  case "coucher":return fxMap(img,t,(r,g,b,u,v,o)=>{const top=fxSmooth(.75,0,v),c0=[255,150,70],c1=[255,118,112];const k=Math.min(1,v/.6),cr=c0[0]+(c1[0]-c0[0])*k,cg=c0[1]+(c1[1]-c0[1])*k,cb=c0[2]+(c1[2]-c0[2])*k;
   o[0]=r*(.72+.28*cr/255)+18;o[1]=g*(.72+.28*cg/255)+2;o[2]=b*(.72+.28*cb/255)-6;const gl=Math.exp(-(((u-sunX)/.22)**2+((v-.42)/.14)**2))*.5*top+.0;o[0]=255-(255-o[0])*(1-gl);o[1]=255-(255-o[1])*(1-gl*.75);o[2]=255-(255-o[2])*(1-gl*.4)},opt);
  case "heure-bleue":return fxMap(img,t,(r,g,b,u,v,o)=>{const l=fxLum(r,g,b)/255,keep=fxSmooth(.78,.97,l);o[0]=r*.66*(1-keep)+r*keep*1.02;o[1]=g*.76*(1-keep)+g*keep*.98;o[2]=Math.min(255,b*.94+8)*(1-keep)+b*keep*.85;fxSat(o,.82)},opt);
  case "nuit":return fxMap(img,t,(r,g,b,u,v,o,x,y)=>{const l=fxLum(r,g,b)/255,keep=fxSmooth(.82,.98,l),vg=fxVignette(u,v,.45),n=(fxHash(x,y,7)-.5)*7;o[0]=(r*.26*(1-keep)+r*keep)*vg+n;o[1]=(g*.32*(1-keep)+g*keep*.95)*vg+n;o[2]=(b*.5*(1-keep)+b*keep*.85+10)*vg+n;fxSat(o,.75)},opt);
  case "rayons":{const sy=.02+depth*.1,M=fxRaysLayer(img,sunX,sy,.55+size*.3);return fxMap(img,t,(r,g,b,u,v,o)=>{const k=Math.min(1,fxSampleMono(M,u,v)*1.6);o[0]=255-(255-r)*(1-k*.85);o[1]=255-(255-g)*(1-k*.78);o[2]=255-(255-b)*(1-k*.55)},opt)}
  case "givre":return fxMap(img,t,(r,g,b,u,v,o,x,y)=>{o[0]=r*.95+8;o[1]=g*.99+10;o[2]=b*1.04+18;fxSat(o,.82);const e=Math.min(u,v,1-u,1-v),edge=fxSmooth(.2*size,0,e),cr=Math.pow(fxHash(x>>1,y>>1,3),3)*.8+fxHash(x>>3,y>>3,5)*.4,f=Math.min(1,edge*cr*1.4);o[0]+=(238-o[0])*f;o[1]+=(244-o[1])*f;o[2]+=(252-o[2])*f},opt);
  default:throw Error("Effet météo inconnu : "+id);
 }
}

// ---------- filtres professionnels ----------
const FX_CURVES={};
function fxCurveOf(name,fn){return FX_CURVES[name]||(FX_CURVES[name]=fxCurve(fn))}
function fxFilter(img,id,amount=1,{mask=null,lut=null,seed=1}={}){
 const a=Math.max(0,Math.min(1,amount));if(a<=0)return fxCopy(img);
 switch(id){
  case "cinema35":{const C=fxCurveOf("c35",x=>.03+.94*fxS(x,1.25));return fxMap(img,a,(r,g,b,u,v,o,x,y)=>{const l=fxLum(r,g,b)/255,sh=1-l;o[0]=C[r|0]-10*sh+8*l;o[1]=C[g|0]+4*sh+2*l;o[2]=C[b|0]+12*sh-8*l;fxSat(o,.9);const n=(fxHash(x,y,seed)-.5)*10;o[0]+=n;o[1]+=n;o[2]+=n})}
  case "hollywood":{const C=fxCurveOf("hw",x=>fxS(x,1.45));return fxMap(img,a,(r,g,b,u,v,o)=>{o[0]=C[r|0]*1.04+4;o[1]=C[g|0]*1.0+1;o[2]=C[b|0]*.93;fxSat(o,1.12);const vg=fxVignette(u,v,.28);o[0]*=vg;o[1]*=vg;o[2]*=vg})}
  case "tealorange":return fxMap(img,a,(r,g,b,u,v,o)=>{const l=fxLum(r,g,b)/255,sh=Math.pow(1-l,1.5),hi=Math.pow(l,1.5);o[0]=r+(0-r)*sh*.22+(255-r)*hi*.16;o[1]=g+(128-g)*sh*.16+(160-g)*hi*.08;o[2]=b+(140-b)*sh*.3+(70-b)*hi*.2;fxSat(o,1.1)});
  case "harcourt":{const C=fxCurveOf("hc",x=>Math.pow(fxS(x,1.7),1.08)),S=fxBlurSmall(fxSmall(img,300),5),c=[0,0,0];return fxMap(img,a,(r,g,b,u,v,o)=>{fxSample(S,u,v,c);const l=C[fxClamp(fxLum(r,g,b))|0],gl=fxLum(c[0],c[1],c[2]);let y=l+Math.max(0,gl-150)*.25;y*=fxVignette(u,v,.5,.9);o[0]=o[1]=o[2]=y})}
  case "clairobscur":{const C=fxCurveOf("co",x=>Math.pow(x,1.35)*1.04);return fxMap(img,a,(r,g,b,u,v,o)=>{const vg=fxVignette(u,v,.82,.85);o[0]=C[r|0]*vg;o[1]=C[g|0]*vg;o[2]=C[b|0]*vg;fxSat(o,.85)})}
  case "editorial":{const S=fxBlurSmall(fxSmall(img,420),3),c=[0,0,0],C=fxCurveOf("ed",x=>Math.min(1,fxS(x,1.18)*1.03+.015));return fxMap(img,a,(r,g,b,u,v,o)=>{fxSample(S,u,v,c);o[0]=C[r|0]+(r-c[0])*.45;o[1]=C[g|0]+(g-c[1])*.45;o[2]=C[b|0]+(b-c[2])*.45+2;fxSat(o,.88)})}
  case "argentique":{const C=fxCurveOf("ag",x=>.06+.88*fxS(x,1.2));return fxMap(img,a,(r,g,b,u,v,o,x,y)=>{const l=fxLum(r,g,b)/255;o[0]=C[r|0]+6*l;o[1]=C[g|0]+5*(1-l);o[2]=C[b|0]-6*l+3*(1-l);fxSat(o,.92);const n=(fxHash(x>>1,y>>1,seed+3)-.5)*18*(1-Math.abs(l-.5));o[0]+=n;o[1]+=n;o[2]+=n})}
  case "vintage":{const C=fxCurveOf("vt",x=>.12+.8*x);return fxMap(img,a,(r,g,b,u,v,o)=>{const l=fxLum(r,g,b);o[0]=C[r|0]*.8+l*.2*1.08+8;o[1]=C[g|0]*.8+l*.2*.98+3;o[2]=C[b|0]*.8+l*.2*.8-4;fxSat(o,.7);const vg=fxVignette(u,v,.38);o[0]*=vg;o[1]*=vg;o[2]*=vg})}
  case "pastel":return fxMap(img,a,(r,g,b,u,v,o)=>{o[0]=150+(r-128)*.75+6;o[1]=146+(g-128)*.75;o[2]=150+(b-128)*.75+6;fxSat(o,.62)});
  case "contrastedoux":{const C=fxCurveOf("cd",x=>.04+.92*(x+(.5-x)*.12)+.03*Math.sin(x*Math.PI));return fxMap(img,a,(r,g,b,u,v,o)=>{o[0]=C[r|0];o[1]=C[g|0];o[2]=C[b|0]})}
  case "polaire":return fxMap(img,a,(r,g,b,u,v,o)=>{const l=fxLum(r,g,b)/255;o[0]=r*.9+4;o[1]=g*.98+6;o[2]=Math.min(255,b*1.08+16);fxSat(o,.78);const hi=fxSmooth(.6,1,l)*.25;o[0]+=(232-o[0])*hi;o[1]+=(242-o[1])*hi;o[2]+=(255-o[2])*hi});
  case "bokeh":{const S=fxBlurSmall(fxSmall(img,260),5),c=[0,0,0],ms=fxMaskSampler(mask,img.width,img.height);return fxMap(img,a,(r,g,b,u,v,o,x,y)=>{fxSample(S,u,v,c);const bg=ms?1-ms(x,y):fxSmooth(.28,.62,Math.sqrt(((u-.5)/.9)**2+((v-.45)/1.1)**2));const hi=Math.max(0,fxLum(c[0],c[1],c[2])-170)*.4;o[0]=r+(c[0]+hi-r)*bg;o[1]=g+(c[1]+hi-g)*bg;o[2]=b+(c[2]+hi-b)*bg})}
  case "grain":return fxMap(img,a,(r,g,b,u,v,o,x,y)=>{const l=fxLum(r,g,b)/255,n=((fxHash(x,y,seed+11)+fxHash(x+1,y,seed+11)+fxHash(x,y+1,seed+11))/3-.5)*44*(.4+.6*(1-Math.abs(l-.5)*1.6));o[0]=r+n;o[1]=g+n;o[2]=b+n});
  case "volumetrique":{const M=fxRaysLayer(img,.5,.02,.7),S=fxBlurSmall(fxSmall(img,280),7),c=[0,0,0];return fxMap(img,a,(r,g,b,u,v,o)=>{fxSample(S,u,v,c);const bl=Math.max(0,fxLum(c[0],c[1],c[2])-140)/115*.35,k=Math.min(1,fxSampleMono(M,u,v)*1.3+bl);o[0]=255-(255-r)*(1-k*.7);o[1]=255-(255-g)*(1-k*.62);o[2]=255-(255-b)*(1-k*.45)})}
  case "colorimetrie":{const st=fxLevels(img);return fxMap(img,a,(r,g,b,u,v,o)=>{o[0]=(r-st.lo[0])*st.k[0];o[1]=(g-st.lo[1])*st.k[1];o[2]=(b-st.lo[2])*st.k[2];const mx=Math.max(o[0],o[1],o[2]),mn=Math.min(o[0],o[1],o[2]),vib=1+.18*(1-(mx-mn)/255);fxSat(o,vib)})}
  case "lut":if(!lut)throw Error("Aucune LUT importée : choisis un fichier .cube.");return fxApplyLut(img,lut,a);
  default:throw Error("Filtre inconnu : "+id);
 }
}
// Niveaux automatiques + balance des blancs (monde gris partiel), percentiles 0,5 % / 99,5 %.
function fxLevels(img){
 const d=img.data,H=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)],step=Math.max(1,Math.floor(d.length/4/250000));let n=0;
 for(let i=0;i<d.length;i+=4*step){H[0][d[i]]++;H[1][d[i+1]]++;H[2][d[i+2]]++;n++}
 const pct=(h,q)=>{let a=0;for(let v=0;v<256;v++){a+=h[v];if(a>=q*n)return v}return 255};
 const lo=[0,1,2].map(c=>pct(H[c],.005)),hi=[0,1,2].map(c=>pct(H[c],.995)),mean=[0,1,2].map(c=>(lo[c]+hi[c])/2),m=(mean[0]+mean[1]+mean[2])/3;
 const k=[0,1,2].map(c=>{const span=Math.max(40,hi[c]-lo[c]);const wb=1+((m-mean[c])/Math.max(40,mean[c]))*.3;return 255/span*Math.max(.93,Math.min(1.07,wb))});
 return {lo,hi,k};
}
// ---------- LUT .cube (3D, interpolation trilinéaire) ----------
function fxParseCube(text){
 let size=0,min=[0,0,0],max=[1,1,1],title="";const vals=[];
 for(const raw of String(text).split(/\r?\n/)){const line=raw.trim();if(!line||line[0]==="#")continue;const p=line.split(/\s+/);const k=p[0].toUpperCase();
  if(k==="TITLE"){title=line.slice(5).trim().replace(/^"|"$/g,"");continue}if(k==="LUT_3D_SIZE"){size=parseInt(p[1],10);continue}if(k==="LUT_1D_SIZE")throw Error("LUT 1D non prise en charge : utilise une LUT 3D (.cube).");
  if(k==="DOMAIN_MIN"){min=p.slice(1,4).map(Number);continue}if(k==="DOMAIN_MAX"){max=p.slice(1,4).map(Number);continue}if(/^[A-Z_]+$/.test(k))continue;
  if(p.length>=3){const r=+p[0],g=+p[1],b=+p[2];if([r,g,b].some(Number.isNaN))throw Error("Ligne de LUT illisible : "+line.slice(0,40));vals.push(r,g,b)}}
 if(!size||size<2||size>128)throw Error("Fichier .cube invalide : LUT_3D_SIZE absent ou incorrect.");
 if(vals.length!==size*size*size*3)throw Error("Fichier .cube incomplet : "+vals.length/3+" valeurs pour "+size**3+" attendues.");
 return {size,min,max,title,data:Float32Array.from(vals)};
}
function fxApplyLut(img,lut,amount=1){
 const N=lut.size,D=lut.data,mn=lut.min,mx=lut.max,s=[0,0,0];
 return fxMap(img,amount,(r,g,b,u,v,o)=>{const c=[r,g,b];for(let k=0;k<3;k++)s[k]=Math.max(0,Math.min(N-1,((c[k]/255-mn[k])/(mx[k]-mn[k]))*(N-1)));
  const r0=Math.min(N-2,s[0]|0),g0=Math.min(N-2,s[1]|0),b0=Math.min(N-2,s[2]|0),fr=s[0]-r0,fg=s[1]-g0,fb=s[2]-b0;
  for(let ch=0;ch<3;ch++){const at=(ri,gi,bi)=>D[((bi*N+gi)*N+ri)*3+ch];
   const c00=at(r0,g0,b0)*(1-fr)+at(r0+1,g0,b0)*fr,c10=at(r0,g0+1,b0)*(1-fr)+at(r0+1,g0+1,b0)*fr,c01=at(r0,g0,b0+1)*(1-fr)+at(r0+1,g0,b0+1)*fr,c11=at(r0,g0+1,b0+1)*(1-fr)+at(r0+1,g0+1,b0+1)*fr;
   o[ch]=((c00*(1-fg)+c10*fg)*(1-fb)+(c01*(1-fg)+c11*fg)*fb)*255}});
}
// LUT identité (utile pour tester et comme modèle à éditer dans un logiciel d'étalonnage).
function fxIdentityCube(N=17){let s="TITLE \"ORIA identite\"\nLUT_3D_SIZE "+N+"\n";for(let b=0;b<N;b++)for(let g=0;g<N;g++)for(let r=0;r<N;r++)s+=(r/(N-1)).toFixed(6)+" "+(g/(N-1)).toFixed(6)+" "+(b/(N-1)).toFixed(6)+"\n";return s}
// ---------- pile d'effets : appliquée dans l'ordre, chacun avec son intensité ----------
function fxStack(img,stack,{mask=null,luts={}}={}){
 let out=img;
 for(const s of stack||[]){if(s.enabled===false)continue;
  if(s.type==="weather")out=fxWeather(out,s.id,s.params||{},{mask});
  else out=fxFilter(out,s.id,(s.amount??100)/100,{mask,lut:s.lutId?luts[s.lutId]:null});}
 return out===img?fxCopy(img):out;
}
function fxLabel(stack){const W=new Map(FX_WEATHER.map(x=>[x.id,x.label])),F=new Map(FX_FILTERS.map(x=>[x.id,x.label]));return (stack||[]).filter(s=>s.enabled!==false).map(s=>(s.type==="weather"?W.get(s.id):F.get(s.id))+" "+(s.type==="weather"?(s.params?.intensity??70):(s.amount??100))+" %").join(" + ")}
if(typeof module!=="undefined")module.exports={FX_WEATHER,FX_FILTERS,FX_WEATHER_DEFAULTS,FX_SIM_LABEL,fxWeather,fxFilter,fxStack,fxParseCube,fxApplyLut,fxIdentityCube,fxLevels,fxMaskSampler,fxLabel,fxCopy};
