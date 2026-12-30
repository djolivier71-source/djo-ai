"use strict";
// ORIA Portrait Studio 2.3 — outils photo purs (testables sans navigateur) :
// contrôle indicatif de netteté et d'exposition, empreintes visuelles (doublons), lecture EXIF (date, orientation,
// appareil), aperçu JPEG intégré aux fichiers Canon CR2, création d'albums PDF (JPEG intégrés, 300 dpi).
// Aucune reconnaissance faciale : les empreintes comparent l'image entière, jamais des visages.
(function(root){
const lumOf=(d,i)=>.299*d[i]+.587*d[i+1]+.114*d[i+2];
// Réduction en niveaux de gris (moyenne par blocs).
function grayDown(im,max=800){
 const W=im.width,H=im.height,k=Math.min(1,max/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),g=new Float32Array(w*h),n=new Float32Array(w*h),d=im.data;
 const step=Math.max(1,Math.floor(1/k/2));
 for(let y=0;y<H;y+=step){const gy=Math.min(h-1,(y*k)|0);for(let x=0;x<W;x+=step){const j=gy*w+Math.min(w-1,(x*k)|0);g[j]+=lumOf(d,(y*W+x)*4);n[j]++}}
 for(let j=0;j<g.length;j++)g[j]/=n[j]||1;return {w,h,g};
}
// Netteté : variance du laplacien sur la zone centrale (là où se trouve normalement le sujet), image ramenée à 800 px.
function mediaSharpness(im){
 const {w,h,g}=grayDown(im,800),x0=Math.floor(w*.15),x1=Math.ceil(w*.85),y0=Math.floor(h*.1),y1=Math.ceil(h*.9);let s=0,s2=0,n=0;
 for(let y=Math.max(1,y0);y<Math.min(h-1,y1);y++)for(let x=Math.max(1,x0);x<Math.min(w-1,x1);x++){const p=y*w+x,l=4*g[p]-g[p-1]-g[p+1]-g[p-w]-g[p+w];s+=l;s2+=l*l;n++}
 const v=n?s2/n-(s/n)**2:0;return Math.round(v*10)/10;
}
function mediaSharpVerdict(score,median=null){
 if(median&&median>0&&score<median*.45)return {level:"floue",text:"Nettement moins nette que les autres photos de la série (à vérifier au zoom 100 %)."};
 if(score<25)return {level:"floue",text:"Probablement floue (bougé ou mise au point manquée) — indicatif, à vérifier au zoom 100 %."};
 if(score<70)return {level:"douteuse",text:"Netteté moyenne — à vérifier au zoom 100 %."};
 return {level:"nette",text:"Netteté correcte (indicatif)."};
}
// Exposition : hautes lumières brûlées, ombres bouchées, luminosité moyenne.
function mediaExposure(im){
 const d=im.data,step=Math.max(1,Math.floor(d.length/4/300000));let n=0,hi=0,lo=0,sum=0;
 for(let i=0;i<d.length;i+=4*step){const l=lumOf(d,i);sum+=l;n++;if(d[i]>=250&&d[i+1]>=250&&d[i+2]>=250)hi++;if(l<=6)lo++}
 const mean=sum/n,ph=hi/n*100,pl=lo/n*100;let level="correcte",text="Exposition correcte (indicatif).";
 if(ph>4&&mean>150){level="surexposée";text="Surexposée : "+ph.toFixed(1)+" % de hautes lumières brûlées."}
 else if(ph>1.5){level="attention";text="Quelques hautes lumières brûlées ("+ph.toFixed(1)+" %) — normal sur la neige, à surveiller sur les visages."}
 else if(pl>8||mean<55){level="sous-exposée";text="Sous-exposée : image sombre (moyenne "+Math.round(mean)+"/255)."}
 return {level,text,mean:Math.round(mean),highlights:+ph.toFixed(2),shadows:+pl.toFixed(2)};
}
// Empreinte visuelle (dHash 64 bits) et distance de Hamming : détecte les photos quasi identiques (rafales, doublons d'import).
function mediaDHash(im){
 const W=im.width,H=im.height,d=im.data,g=new Float32Array(9*8);
 for(let y=0;y<8;y++)for(let x=0;x<9;x++){const x0=Math.floor(x*W/9),x1=Math.max(x0+1,Math.floor((x+1)*W/9)),y0=Math.floor(y*H/8),y1=Math.max(y0+1,Math.floor((y+1)*H/8));let s=0,n=0;const sx=Math.max(1,(x1-x0)>>3),sy=Math.max(1,(y1-y0)>>3);for(let yy=y0;yy<y1;yy+=sy)for(let xx=x0;xx<x1;xx+=sx){s+=lumOf(d,(yy*W+xx)*4);n++}g[y*9+x]=s/n}
 let a=0,b=0;for(let y=0;y<8;y++)for(let x=0;x<8;x++){const bit=g[y*9+x]>g[y*9+x+1]?1:0,k=y*8+x;if(k<32)a|=bit<<k;else b|=bit<<(k-32)}
 return [a>>>0,b>>>0];
}
function mediaHamming(h1,h2){let c=0;for(let k=0;k<2;k++){let v=(h1[k]^h2[k])>>>0;while(v){v&=v-1;c++}}return c}
function mediaDuplicates(list,thr=5){const groups=[],used=new Set();for(let i=0;i<list.length;i++){if(used.has(i)||!list[i].hash)continue;const g=[list[i].id];for(let j=i+1;j<list.length;j++){if(used.has(j)||!list[j].hash)continue;if(mediaHamming(list[i].hash,list[j].hash)<=thr){g.push(list[j].id);used.add(j)}}if(g.length>1){used.add(i);groups.push(g)}}return groups}

// ---------- TIFF / EXIF ----------
function tiffReader(b,base){
 const le=b[base]===0x49;const u16=o=>le?b[base+o]|b[base+o+1]<<8:b[base+o]<<8|b[base+o+1];const u32=o=>(le?(b[base+o]|b[base+o+1]<<8|b[base+o+2]<<16|b[base+o+3]<<24):(b[base+o]<<24|b[base+o+1]<<16|b[base+o+2]<<8|b[base+o+3]))>>>0;
 function ifd(off){const out={};if(!off||base+off+2>b.length)return out;const n=u16(off);for(let k=0;k<n;k++){const e=off+2+k*12;if(base+e+12>b.length)break;const tag=u16(e),type=u16(e+2),cnt=u32(e+4);const sz=[0,1,1,2,4,8,1,1,2,4,8,4,8][type]||1,tot=sz*cnt,vo=tot<=4?e+8:u32(e+8);
  let val;if(type===2){let s="";for(let i=0;i<cnt-1&&base+vo+i<b.length;i++)s+=String.fromCharCode(b[base+vo+i]);val=s.trim()}else if(type===3)val=cnt===1?u16(vo):Array.from({length:Math.min(cnt,64)},(_,i)=>u16(vo+2*i));else if(type===4)val=cnt===1?u32(vo):Array.from({length:Math.min(cnt,64)},(_,i)=>u32(vo+4*i));else val=vo;out[tag]=val}
  out._next=u32(off+2+n*12);return out}
 return {ifd,first:u32(4),u16,u32};
}
function parseExifDate(s){const m=/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s||"");return m?`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`:null}
function readTiffMeta(b,base){const t=tiffReader(b,base),i0=t.ifd(t.first),ex=i0[0x8769]?t.ifd(i0[0x8769]):{};return {make:i0[0x010F]||"",model:i0[0x0110]||"",orientation:i0[0x0112]||1,date:parseExifDate(ex[0x9003]||ex[0x9004]||i0[0x0132]),width:ex[0xA002]||null,height:ex[0xA003]||null,_ifd0:i0,_t:t}}
// Lecture EXIF d'un JPEG (APP1 « Exif ») ou d'un fichier TIFF/CR2.
function mediaExif(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 try{
  if((b[0]===0x49&&b[1]===0x49)||(b[0]===0x4D&&b[1]===0x4D)){const m=readTiffMeta(b,0);delete m._ifd0;delete m._t;return m}
  if(b[0]!==0xFF||b[1]!==0xD8)return null;let p=2;
  while(p+4<b.length){if(b[p]!==0xFF)break;const mk=b[p+1],len=b[p+2]<<8|b[p+3];if(mk===0xE1&&b[p+4]===0x45&&b[p+5]===0x78&&b[p+6]===0x69&&b[p+7]===0x66){const m=readTiffMeta(b,p+10);delete m._ifd0;delete m._t;return m}if(mk===0xDA)break;p+=2+len}
 }catch(e){return null}
 return null;
}
// Canon CR2 : l'IFD0 contient un JPEG pleine définition (aperçu développé par l'appareil). On l'extrait tel quel ;
// le fichier RAW d'origine n'est jamais modifié. Renvoie {jpeg, orientation, model, date} ou une erreur claire.
function mediaCr2Preview(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(!((b[0]===0x49&&b[1]===0x49&&b[2]===0x2A)||(b[0]===0x4D&&b[1]===0x4D&&b[3]===0x2A)))throw Error("Ce fichier n’est pas un RAW Canon CR2 (en-tête TIFF absent).");
 const isCr2=b[8]===0x43&&b[9]===0x52;const m=readTiffMeta(b,0),t=m._t;
 const cands=[];let off=t.first,guard=0;
 while(off&&guard++<6){const d=t.ifd(off);const so=d[0x0111],sc=d[0x0117],jo=d[0x0201],jl=d[0x0202];
  const add=(o,l)=>{o=Array.isArray(o)?o[0]:o;l=Array.isArray(l)?l[0]:l;if(o&&l&&o+l<=b.length&&b[o]===0xFF&&b[o+1]===0xD8)cands.push({o,l})};add(so,sc);add(jo,jl);off=d._next}
 if(!cands.length)throw Error("Aucun aperçu JPEG trouvé dans ce CR2"+(isCr2?"":" (fichier TIFF non Canon ?)")+".");
 cands.sort((a,c)=>c.l-a.l);const best=cands[0];
 return {jpeg:b.slice(best.o,best.o+best.l),orientation:m.orientation||1,model:m.model,make:m.make,date:m.date,isCr2};
}
function mediaDayKey(iso,fallbackMs){if(iso)return iso.slice(0,10);const d=new Date(fallbackMs||Date.now()),p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())}

// ---------- PDF minimal (images JPEG + texte), sans dépendance ----------
// pages : [{w,h (points), items:[{type:"image",jpeg:Uint8Array,pw,ph,x,y,w,h} | {type:"text",text,x,y,size,color:[r,g,b]} | {type:"rect",x,y,w,h,color}]}]
// Coordonnées en points (1/72 pouce), origine en HAUT à gauche (converties pour le PDF).
function pdfLatin1(s){const out=[];for(const ch of String(s)){const c=ch.codePointAt(0);const map={0x2019:0x92,0x2018:0x91,0x201C:0x93,0x201D:0x94,0x2013:0x96,0x2014:0x97,0x2026:0x85,0x20AC:0x80,0x0153:0x9C,0x0152:0x8C,0x00B7:0xB7};out.push(c<256?c:(map[c]||0x3F))}return out}
function pdfEsc(bytes){const o=[];for(const c of bytes){if(c===0x28||c===0x29||c===0x5C)o.push(0x5C);o.push(c)}return o}
function mediaPdf(pages,{title="ORIA"}={}){
 const enc=s=>{const a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i)&255;return a};
 const chunks=[],offsets=[];let pos=0;const push=u=>{chunks.push(u);pos+=u.length};
 const objs=[];// chaque objet : tableau de morceaux
 const add=parts=>{objs.push(parts);return objs.length};
 const catalog=add(null),pagesId=add(null),font=add([enc("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")]),fontB=add([enc("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")]);
 const kids=[];
 for(const pg of pages){
  const xo=[];let cs="";
  for(const it of pg.items||[]){
   if(it.type==="image"){const id=add([enc(`<< /Type /XObject /Subtype /Image /Width ${it.pw} /Height ${it.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${it.jpeg.length} >>\nstream\n`),it.jpeg,enc("\nendstream")]);const nm="Im"+id;xo.push(`/${nm} ${id} 0 R`);cs+=`q ${it.w.toFixed(2)} 0 0 ${it.h.toFixed(2)} ${it.x.toFixed(2)} ${(pg.h-it.y-it.h).toFixed(2)} cm /${nm} Do Q\n`}
   else if(it.type==="rect"){const c=it.color||[1,1,1];cs+=`q ${c.map(v=>v.toFixed(3)).join(" ")} rg ${it.x.toFixed(2)} ${(pg.h-it.y-it.h).toFixed(2)} ${it.w.toFixed(2)} ${it.h.toFixed(2)} re f Q\n`}
   else if(it.type==="text"){const c=it.color||[0,0,0],size=it.size||11;const bytes=pdfEsc(pdfLatin1(it.text));let x=it.x;if(it.align==="center"&&it.maxW){x=it.x+(it.maxW-bytes.length*size*.5)/2}cs+=`BT /${it.bold?"F2":"F1"} ${size} Tf ${c.map(v=>v.toFixed(3)).join(" ")} rg ${x.toFixed(2)} ${(pg.h-it.y-size).toFixed(2)} Td (`+String.fromCharCode(...bytes)+") Tj ET\n"}
  }
  const content=enc(cs);const cid=add([enc(`<< /Length ${content.length} >>\nstream\n`),content,enc("\nendstream")]);
  const pid=add([enc(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pg.w.toFixed(2)} ${pg.h.toFixed(2)}] /Resources << /Font << /F1 ${font} 0 R /F2 ${fontB} 0 R >> /XObject << ${xo.join(" ")} >> >> /Contents ${cid} 0 R >>`)]);kids.push(pid);
 }
 objs[catalog-1]=[enc(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`)];
 objs[pagesId-1]=[enc(`<< /Type /Pages /Kids [${kids.map(k=>k+" 0 R").join(" ")}] /Count ${kids.length} >>`)];
 const info=add([enc("<< /Title ("),new Uint8Array(pdfEsc(pdfLatin1(title))),enc(") /Producer (ORIA Portrait Studio) >>")]);
 push(enc("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"));
 objs.forEach((parts,i)=>{offsets[i]=pos;push(enc(`${i+1} 0 obj\n`));for(const p of parts)push(p);push(enc("\nendobj\n"))});
 const xref=pos;let x=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`;for(const o of offsets)x+=String(o).padStart(10,"0")+" 00000 n \n";
 push(enc(x+`trailer\n<< /Size ${objs.length+1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
 const out=new Uint8Array(pos);let o=0;for(const c of chunks){out.set(c,o);o+=c.length}return out;
}
// Dimensions d'un JPEG (marqueur SOF).
function mediaJpegSize(bytes){const b=bytes;let p=2;while(p+9<b.length){if(b[p]!==0xFF){p++;continue}const mk=b[p+1];if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC)return {h:b[p+5]<<8|b[p+6],w:b[p+7]<<8|b[p+8]};p+=2+(b[p+2]<<8|b[p+3])}return null}

// Lecture d'un ZIP non compressé (méthode STORE, celle des sauvegardes ORIA) : [{name, data}].
function mediaUnzipStored(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),dv=new DataView(b.buffer,b.byteOffset,b.byteLength),out=[],dec=new TextDecoder();let eocd=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}
 if(eocd<0)throw Error("Fichier ZIP illisible (fin d’archive absente).");
 const n=dv.getUint16(eocd+10,true);let p=dv.getUint32(eocd+16,true);
 for(let k=0;k<n;k++){if(dv.getUint32(p,true)!==0x02014b50)throw Error("Répertoire ZIP invalide.");const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);const name=dec.decode(b.subarray(p+46,p+46+nl));
  if(method!==0)throw Error("Ce ZIP est compressé : utilise une sauvegarde créée par ORIA (non compressée) ou décompresse-la d’abord.");
  const lnl=dv.getUint16(lo+26,true),lxl=dv.getUint16(lo+28,true),start=lo+30+lnl+lxl;out.push({name,data:b.subarray(start,start+csize)});p+=46+nl+xl+cl}
 return out;
}
const api={mediaUnzipStored,mediaSharpness,mediaSharpVerdict,mediaExposure,mediaDHash,mediaHamming,mediaDuplicates,mediaExif,mediaCr2Preview,mediaDayKey,mediaPdf,mediaJpegSize};
Object.assign(root,api);
if(typeof module!=="undefined")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
