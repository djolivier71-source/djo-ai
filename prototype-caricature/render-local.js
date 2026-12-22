/* Rendus locaux (repris d'ORIA 3.1) appliqués APRÈS la déformation : aperçu sur l'appareil, pas un rendu d'artiste. */
'use strict';
(function(){
/* ---------- Filtres locaux (Canvas 2D, sans dépendance) ---------- */
function lum(d,n){const g=new Float32Array(n);for(let i=0,j=0;i<n;i++,j+=4)g[i]=.299*d[j]+.587*d[j+1]+.114*d[j+2];return g}
function boxBlur(a,w,h,r){ // flou séparable, 3 passes ≈ gaussien
  r=Math.max(1,Math.round(r));let s=a,t=new Float32Array(a.length);
  for(let pass=0;pass<3;pass++){
    for(let y=0;y<h;y++){let acc=0;const o=y*w;for(let x=-r;x<=r;x++)acc+=s[o+Math.min(w-1,Math.max(0,x))];
      for(let x=0;x<w;x++){t[o+x]=acc/(2*r+1);acc+=s[o+Math.min(w-1,x+r+1)]-s[o+Math.max(0,x-r)]}}
    const u=new Float32Array(a.length);
    for(let x=0;x<w;x++){let acc=0;for(let y=-r;y<=r;y++)acc+=t[Math.min(h-1,Math.max(0,y))*w+x];
      for(let y=0;y<h;y++){u[y*w+x]=acc/(2*r+1);acc+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}
    s=u;
  }
  return s;
}
function blurRGB(d,w,h,r){const n=w*h,o=[0,1,2].map(c=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=d[i*4+c];return boxBlur(a,w,h,r)});return o}
function sobel(g,w,h){const e=new Float32Array(w*h);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
  const gx=-g[i-w-1]-2*g[i-1]-g[i+w-1]+g[i-w+1]+2*g[i+1]+g[i+w+1],gy=-g[i-w-1]-2*g[i-w]-g[i-w+1]+g[i+w-1]+2*g[i+w]+g[i+w+1];e[i]=Math.hypot(gx,gy)}return e}
function noise(seed){let h=seed|0||1;return()=>{h^=h<<13;h^=h>>17;h^=h<<5;return ((h>>>0)%1000)/1000}}
function sketch(g,w,h,r){const inv=new Float32Array(g.length);for(let i=0;i<g.length;i++)inv[i]=255-g[i];const b=boxBlur(inv,w,h,r);
  const o=new Float32Array(g.length);for(let i=0;i<g.length;i++){const den=255-b[i];o[i]=den<=0?255:Math.min(255,g[i]*255/den)}return o}
// Kuwahara (rendu « peinture ») avec images intégrales : O(1) par pixel
function kuwahara(d,w,h,r){
  const W=w+1,n=W*(h+1),S=[0,1,2].map(()=>new Float64Array(n)),Q=new Float64Array(n);
  for(let y=0;y<h;y++){const rs=[0,0,0];let rq=0;for(let x=0;x<w;x++){const j=(y*w+x)*4;const l=.299*d[j]+.587*d[j+1]+.114*d[j+2];
    for(let c=0;c<3;c++){rs[c]+=d[j+c];S[c][(y+1)*W+x+1]=S[c][y*W+x+1]+rs[c]}rq+=l*l;Q[(y+1)*W+x+1]=Q[y*W+x+1]+rq}}
  const L=new Float64Array(n);{for(let y=0;y<h;y++){let rl=0;for(let x=0;x<w;x++){const j=(y*w+x)*4;rl+=.299*d[j]+.587*d[j+1]+.114*d[j+2];L[(y+1)*W+x+1]=L[y*W+x+1]+rl}}}
  const sum=(A,x0,y0,x1,y1)=>A[(y1+1)*W+x1+1]-A[y0*W+x1+1]-A[(y1+1)*W+x0]+A[y0*W+x0];
  const out=new Uint8ClampedArray(d.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let best=1e18,bi=null;
    for(const [ax,ay] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const x0=Math.max(0,x+ax*r),y0=Math.max(0,y+ay*r),x1=Math.min(w-1,x+(ax+1)*r),y1=Math.min(h-1,y+(ay+1)*r);
      const cnt=(x1-x0+1)*(y1-y0+1),m=sum(L,x0,y0,x1,y1)/cnt,v=sum(Q,x0,y0,x1,y1)/cnt-m*m;if(v<best){best=v;bi=[x0,y0,x1,y1,cnt]}}
    const j=(y*w+x)*4;for(let c=0;c<3;c++)out[j+c]=sum(S[c],bi[0],bi[1],bi[2],bi[3])/bi[4];out[j+3]=255}
  return out;
}
function applyLocal(id,src,dst,amt,fast){
  const w=src.width,h=src.height,n=w*h;dst.width=w;dst.height=h;
  const sx=src.getContext('2d').getImageData(0,0,w,h),d=sx.data;const a=Math.max(0,Math.min(100,amt))/100;
  const out=new ImageData(w,h),o=out.data;const sc=Math.max(w,h)/1000;const rnd=noise(w*7+h);
  const g=lum(d,n);
  const put=(i,r,gg,b)=>{o[i*4]=r;o[i*4+1]=gg;o[i*4+2]=b;o[i*4+3]=255};
  if(id==='graphite'||id==='fusain'||id==='couleur'){
    const sk=sketch(g,w,h,(id==='fusain'?6:3.5)*Math.max(.4,sc));
    const k=id==='fusain'?1.2+1.6*a:1+1.2*a; // contraste
    const bl=id==='couleur'?blurRGB(d,w,h,2*Math.max(.5,sc)):null;
    for(let i=0;i<n;i++){let v=255-(255-sk[i])*k;const gr=(rnd()-.5)*(id==='fusain'?38:16);
      if(id==='fusain')v=v*(.55+.45*v/255)-25*a*(1-g[i]/255);
      v=Math.max(0,Math.min(255,v+gr));
      if(id==='couleur'){const t=.25+.5*a,tint=c=>Math.min(255,v*(1-t)+(v/255)*bl[c][i]*t+ (255-v)*0);put(i,tint(0),tint(1),tint(2))}
      else if(id==='fusain')put(i,v*.96,v*.95,v*.93);else put(i,v*.97,v*.97,v)}
  }else if(id==='encre'){
    const b=boxBlur(g,w,h,1.2*Math.max(.5,sc)),e=sobel(b,w,h);const th=110-60*a;
    const t=boxBlur(g,w,h,2*Math.max(.5,sc));
    for(let i=0;i<n;i++){let v=e[i]>th?0:255;if(t[i]<60+60*a)v=0;else if(t[i]<110+40*a&&((i%w+Math.floor(i/w))%Math.max(3,Math.round(5*sc)))===0)v=0;put(i,v*.98,v*.98,v*.96+8)}
  }else if(id==='popart'){
    const b=boxBlur(g,w,h,1.5*Math.max(.5,sc)),e=sobel(b,w,h);const P=[[20,20,60],[230,30,110],[255,200,0],[0,200,220],[255,250,240]];
    const lv=4,dot=Math.max(4,Math.round(7*sc));
    for(let i=0;i<n;i++){const x=i%w,y=(i/w)|0;let q=Math.min(lv-1,Math.floor(b[i]/256*lv));
      const cx=(x%dot)-dot/2,cy=(y%dot)-dot/2;if(q===2&&cx*cx+cy*cy<(dot*dot)*.12*a)q=1;
      let c=P[q+1>P.length-1?P.length-1:q+1];if(q===0)c=P[0];if(e[i]>150-60*a)c=[10,10,10];put(i,c[0],c[1],c[2])}
  }else if(id==='aquarelle'){
    const r=(fast?2:3)*Math.max(.5,sc);const k=kuwahara(d,w,h,Math.max(2,Math.round(r)));
    const kb=blurRGB(k,w,h,1.5*Math.max(.5,sc));const e=sobel(boxBlur(g,w,h,2*Math.max(.5,sc)),w,h);const lv=5+Math.round(6*(1-a));
    const paper=boxBlur(Float32Array.from({length:n},()=>rnd()*255),w,h,1);
    for(let i=0;i<n;i++){const ed=Math.min(1,e[i]/500)*(.25+.35*a);const m=(kb[0][i]+kb[1][i]+kb[2][i])/3;
      for(let c=0;c<3;c++){let v=kb[c][i];v=m+(v-m)*(1.25+.3*a);v=Math.round(v/255*lv)/lv*255;v=v+(255-v)*(.3+.25*a);v+=(paper[i]-128)*.12;v*=1-ed;o[i*4+c]=v}o[i*4+3]=255}
  }else if(id==='huile'){
    const r=Math.max(2,Math.round((fast?2.5:3+4*a)*Math.max(.5,sc)));const k=kuwahara(d,w,h,r);
    const e=sobel(lum(k,n),w,h);
    for(let i=0;i<n;i++){const sh=Math.min(30,e[i]/25)*(.3+.5*a);for(let c=0;c<3;c++){let v=k[i*4+c];v=(v-128)*(1+.25*a)+128+sh*.4;o[i*4+c]=v}o[i*4+3]=255}
  }else throw new Error('Style non disponible sur l\'appareil');
  dst.getContext('2d').putImageData(out,0,0);
}


window.OriaLocal={applyLocal};
})();
