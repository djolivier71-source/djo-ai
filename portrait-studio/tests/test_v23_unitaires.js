"use strict";
// Essais unitaires ORIA Portrait Studio 2.3 / NOMADE 1.0 (Node, sans navigateur) :
// effets météo et filtres (fx-core), contrôle photo / EXIF / CR2 / PDF / ZIP (media-core), fonctions pures du
// détourage CPU (cutout), décors (school-core), catalogue des décors photo, tarifs Agnès (nomade).
// Usage : node tests/test_v23_unitaires.js [photo.cr2 réelle facultative]
const fs=require("fs"),path=require("path"),vm=require("vm");
global.window=global;
const W=p=>path.join(__dirname,"../web",p);
const FX=require(W("fx-core.js")),M=require(W("media-core.js")),CU=require(W("cutout.js")),SC=require(W("school-core.js"));
vm.runInThisContext(fs.readFileSync(W("decors-photo.js"),"utf8"));
let n=0;const ok=(name,cond,detail="")=>{if(!cond){console.log("FAIL "+name+(detail?" — "+String(detail).slice(0,400):""));process.exitCode=1}else{n++;console.log("PASS "+name)}};
// Image d'essai : dégradé + disque central (« sujet »).
function img(w=96,h=72){const d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,inS=(x-w/2)**2+(y-h/2)**2<(h/4)**2;d[i]=inS?210:40+x;d[i+1]=inS?170:60+y;d[i+2]=inS?150:120;d[i+3]=255}return {data:d,width:w,height:h}}
const diff=(a,b)=>{let s=0;for(let i=0;i<a.data.length;i+=4)s+=Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2]);return s/(a.data.length/4)/3};
const subjDiff=(a,b)=>{const w=a.width,h=a.height;let s=0,c=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if((x-w/2)**2+(y-h/2)**2<(h/5)**2){const i=(y*w+x)*4;s+=Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2]);c++}return s/c/3};
// ---------- fx-core ----------
ok("14 effets météo",FX.FX_WEATHER.length===14,FX.FX_WEATHER.length);
ok("16 filtres professionnels",FX.FX_FILTERS.length===16,FX.FX_FILTERS.length);
const src=img(),srcCopy=new Uint8ClampedArray(src.data);
for(const w of FX.FX_WEATHER){const o=FX.fxWeather(src,w.id,{intensity:80});if(!(diff(o,src)>1))ok("Météo "+w.id+" modifie l’image",false,diff(o,src))}
ok("Les 14 effets météo modifient les pixels",true);
const tex=img(160,120);for(let i=0;i<tex.data.length;i+=4){const k=((i/4)%160>>3)+((i/4/160|0)>>3);if(k%2)tex.data[i]=tex.data[i+1]=tex.data[i+2]=230}
for(const f of FX.FX_FILTERS){if(f.id==="lut")continue;const base=f.id==="bokeh"?tex:src;const o=FX.fxFilter(base,f.id,1);if(!(diff(o,base)>.5))ok("Filtre "+f.id+" modifie l’image",false,diff(o,base))}
ok("Les 15 filtres (hors LUT) modifient les pixels",true);
ok("Source jamais modifiée par les effets",src.data.every((v,i)=>v===srcCopy[i]));
for(const f of ["cinema35","harcourt","pastel"]){const z=FX.fxFilter(src,f,0);ok("Intensité 0 % = image identique ("+f+")",diff(z,src)===0,diff(z,src))}
{const a=FX.fxFilter(src,"tealorange",.3),b=FX.fxFilter(src,"tealorange",1);ok("Intensité progressive (30 % < 100 %)",diff(a,src)<diff(b,src),diff(a,src)+" / "+diff(b,src))}
{const a=FX.fxWeather(src,"neige-abondante",{intensity:80,seed:3}),b=FX.fxWeather(src,"neige-abondante",{intensity:80,seed:3});ok("Particules déterministes (même rendu à chaque export)",diff(a,b)===0)}
{const lo=FX.fxWeather(src,"neige-abondante",{intensity:80,density:10}),hi=FX.fxWeather(src,"neige-abondante",{intensity:80,density:100});ok("Densité de neige réglable",diff(hi,src)>diff(lo,src),diff(lo,src)+" / "+diff(hi,src))}
{const w=src.width,h=src.height,mask={w,h,data:new Uint8ClampedArray(w*h)};for(let y=0;y<h;y++)for(let x=0;x<w;x++)if((x-w/2)**2+(y-h/2)**2<(h/4)**2)mask.data[y*w+x]=255;
 const free=FX.fxWeather(src,"brouillard",{intensity:90,protect:0}),prot=FX.fxWeather(src,"brouillard",{intensity:90,protect:100},{mask});
 ok("Protection du sujet : le visage n’est pas voilé par le brouillard",subjDiff(prot,src)<subjDiff(free,src)*.25,subjDiff(prot,src)+" / "+subjDiff(free,src))}
{const st=[{type:"weather",id:"pluie",params:{intensity:70}},{type:"filter",id:"cinema35",amount:80},{type:"filter",id:"grain",amount:50,enabled:false}];const o=FX.fxStack(src,st);const o2=FX.fxFilter(FX.fxWeather(src,"pluie",{intensity:70}),"cinema35",.8);
 ok("Empilement : ordre respecté, effet désactivé ignoré",diff(o,o2)===0,diff(o,o2));ok("Libellé de la pile",/Pluie/.test(FX.fxLabel(st))&&!/Grain/.test(FX.fxLabel(st)),FX.fxLabel(st))}
{const cube="TITLE \"Inverse\"\nLUT_3D_SIZE 2\n1 1 1\n0 1 1\n1 0 1\n0 0 1\n1 1 0\n0 1 0\n1 0 0\n0 0 0\n";const lut=FX.fxParseCube(cube);ok("LUT .cube lue (taille 2, titre)",lut.size===2&&lut.title==="Inverse");
 const o=FX.fxApplyLut(src,lut,1);ok("LUT appliquée : inversion exacte",Math.abs(o.data[0]-(255-src.data[0]))<=1&&Math.abs(o.data[2]-(255-src.data[2]))<=1,[o.data[0],src.data[0]]);
 const id=FX.fxApplyLut(src,FX.fxParseCube(FX.fxIdentityCube(17)),1);ok("LUT identité : image inchangée (interpolation trilinéaire)",diff(id,src)<.6,diff(id,src));
 let bad=false;try{FX.fxParseCube("LUT_3D_SIZE 3\n0 0 0\n")}catch{bad=true}ok("LUT incomplète refusée",bad)}
ok("Libellé simulation honnête",/Simulation photographique locale/.test(FX.FX_SIM_LABEL)&&/non documentaire/.test(FX.FX_SIM_LABEL));
// ---------- media-core ----------
{const sharp=img(200,150);const blur={...sharp,data:new Uint8ClampedArray(sharp.data)};for(let k=0;k<6;k++){const d=blur.data,c=new Uint8ClampedArray(d);for(let y=1;y<149;y++)for(let x=1;x<199;x++)for(let ch=0;ch<3;ch++){const i=(y*200+x)*4+ch;d[i]=(c[i-4]+c[i+4]+c[i-800]+c[i+800]+c[i]*4)/8}}
 const s1=M.mediaSharpness(sharp),s2=M.mediaSharpness(blur);ok("Netteté : photo floue < photo nette",s2<s1*.6,s1+" / "+s2);
 ok("Verdict de netteté relatif à la série",M.mediaSharpVerdict(s2,s1).level!=="nette"&&M.mediaSharpVerdict(s1,s1).level==="nette",JSON.stringify(M.mediaSharpVerdict(s2,s1)))}
{const dark={data:new Uint8ClampedArray(64*64*4).fill(12),width:64,height:64},bright={data:new Uint8ClampedArray(64*64*4).fill(252),width:64,height:64};
 ok("Exposition : sous-exposée et surexposée détectées",/sous/.test(M.mediaExposure(dark).level)&&/sur/.test(M.mediaExposure(bright).level),M.mediaExposure(dark).level+" / "+M.mediaExposure(bright).level)}
{const a=img(120,90),b={...a,data:new Uint8ClampedArray(a.data)};for(let i=0;i<b.data.length;i+=4)b.data[i]=Math.min(255,b.data[i]+6);const c=img(120,90);for(let i=0;i<c.data.length;i+=4){c.data[i]=255-c.data[i];c.data[i+1]=(i/4)%120*2}
 const ha=M.mediaDHash(a),hb=M.mediaDHash(b),hc=M.mediaDHash(c);ok("Doublons : même photo légèrement modifiée = proche",M.mediaHamming(ha,hb)<=5,M.mediaHamming(ha,hb));ok("Photos différentes = éloignées",M.mediaHamming(ha,hc)>10,M.mediaHamming(ha,hc));
 const g=M.mediaDuplicates([{id:"a",hash:ha},{id:"b",hash:hb},{id:"c",hash:hc}]);ok("Groupes de doublons",g.length===1&&g[0].includes("a")&&g[0].includes("b"),JSON.stringify(g))}
{// EXIF minimal (TIFF little-endian) : Make, Model, Orientation, DateTimeOriginal
 const ent=[],data=[];const str=s=>Buffer.from(s+"\0","latin1");const make=str("Canon"),model=str("Canon EOS 750D"),date=str("2026:12:01 10:20:30");
 const tiff=Buffer.alloc(200);tiff.write("II",0,"latin1");tiff.writeUInt16LE(42,2);tiff.writeUInt32LE(8,4);let p=8;tiff.writeUInt16LE(4,p);p+=2;let dpos=8+2+4*12+4;
 const put=(tag,type,count,val)=>{tiff.writeUInt16LE(tag,p);tiff.writeUInt16LE(type,p+2);tiff.writeUInt32LE(count,p+4);if(Buffer.isBuffer(val)){tiff.writeUInt32LE(dpos,p+8);val.copy(tiff,dpos);dpos+=val.length}else tiff.writeUInt16LE(val,p+8);p+=12};
 put(0x10f,2,make.length,make);put(0x110,2,model.length,model);put(0x112,3,1,6);put(0x132,2,date.length,date);tiff.writeUInt32LE(0,p);
 const e=M.mediaExif(new Uint8Array(tiff));ok("EXIF : appareil, orientation et date",e.model==="Canon EOS 750D"&&e.orientation===6&&/^2026-12-01T10:20:30/.test(e.date||""),JSON.stringify(e));
 ok("Clé de journée (tri par jour)",M.mediaDayKey(e.date)==="2026-12-01",M.mediaDayKey(e.date))}
const cr2=process.argv[2];
if(cr2&&fs.existsSync(cr2)){const pv=M.mediaCr2Preview(new Uint8Array(fs.readFileSync(cr2)));const sz=M.mediaJpegSize(pv.jpeg);ok("CR2 réel : aperçu JPEG intégré extrait ("+sz.w+"×"+sz.h+", orientation "+pv.orientation+")",pv.isCr2&&pv.jpeg[0]===0xff&&pv.jpeg[1]===0xd8&&sz.w>100,JSON.stringify(sz))}
else console.log("NON TESTÉ CR2 réel — aucun fichier fourni");
{let bad=false;try{M.mediaCr2Preview(new Uint8Array([1,2,3,4,5,6,7,8]))}catch{bad=true}ok("Fichier non CR2 refusé proprement",bad)}
{// JPEG 1×1 minimal valide
 const jpg=Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=","base64");
 const pdf=M.mediaPdf([{w:595,h:842,items:[{type:"rect",x:0,y:0,w:595,h:80,color:[.1,.1,.2]},{type:"text",x:40,y:30,text:"Album École — Classe de neige",size:18,bold:true,color:[1,1,1]},{type:"image",x:40,y:120,w:200,h:200,jpeg:new Uint8Array(jpg),pw:1,ph:1}]},{w:595,h:842,items:[{type:"text",x:40,y:40,text:"Page 2"}]}],{title:"Album"});
 const s=Buffer.from(pdf).toString("latin1");ok("PDF : en-tête, 2 pages, image JPEG intégrée, table xref",s.startsWith("%PDF-1.4")&&(s.match(/\/Type \/Page\b/g)||[]).length===2&&/\/DCTDecode/.test(s)&&/xref/.test(s)&&/%%EOF\s*$/.test(s));
 ok("PDF : accents en WinAnsi (É = 0xC9)",s.includes("Album \xC9cole"),s.match(/\(Album[^)]*\)/)?.[0])}
{// ZIP STORE (même format que les sauvegardes ORIA)
 const crc=b=>{let c=~0;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xedb88320:0)}return ~c>>>0};const files=[["projet.json",Buffer.from('{"a":1}')],["originaux/x.jpg",Buffer.from([255,216,1,2,3])]];
 const parts=[],cent=[];let off=0;for(const [nm,d] of files){const nb=Buffer.from(nm);const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt32LE(crc(d),14);h.writeUInt32LE(d.length,18);h.writeUInt32LE(d.length,22);h.writeUInt16LE(nb.length,26);parts.push(h,nb,d);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc(d),16);c.writeUInt32LE(d.length,20);c.writeUInt32LE(d.length,24);c.writeUInt16LE(nb.length,28);c.writeUInt32LE(off,42);cent.push(c,nb);off+=30+nb.length+d.length}
 const cd=Buffer.concat(cent),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(off,16);
 const z=M.mediaUnzipStored(new Uint8Array(Buffer.concat([...parts,cd,e])));ok("Restauration : lecture d’une sauvegarde ZIP ORIA",z.length===2&&z[1].name==="originaux/x.jpg"&&z[1].data[0]===255,JSON.stringify(z.map(x=>x.name)))}
// ---------- détourage CPU (fonctions pures) ----------
{const s=CU.cutSize(2550,3188,512);ok("Taille d’entrée MODNet : multiples de 32, petit côté ≈ 512",s.w%32===0&&s.h%32===0&&s.w===512,JSON.stringify(s))}
{const w=40,h=40,m=new Uint8ClampedArray(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)m[y*w+x]=(x-20)**2+(y-20)**2<100?255:0;const c=CU.maskCheck(m,w,h);ok("Contrôle du masque : sujet central normal",!c.inverted&&!c.empty&&!c.full,JSON.stringify(c));
 CU.invertMask(m);const c2=CU.maskCheck(m,w,h);ok("Masque inversé détecté",c2.inverted,JSON.stringify(c2));
 ok("Masque vide / plein détectés",CU.maskCheck(new Uint8ClampedArray(100),10,10).empty&&CU.maskCheck(new Uint8ClampedArray(100).fill(255),10,10).full)}
{const w=30,h=30,I=new Float32Array(w*h),p=new Float32Array(w*h);for(let i=0;i<I.length;i++){I[i]=(i%w)<15?0:1;p[i]=(i%w)<15?.1:.9}const q=CU.guidedFilter(I,p,w,h,3,1e-4);ok("Filtre guidé : bords préservés",q[5*w+2]<.2&&q[5*w+27]>.8,[q[5*w+2],q[5*w+27]])}
// ---------- décors ----------
{const photos=ORIA_PHOTO_DECORS.filter(d=>d.kind==="photo");ok("≥ 40 décors photographiques ("+photos.length+")",photos.length>=40);
 const missing=ORIA_PHOTO_DECORS.filter(d=>!fs.existsSync(W("decors/"+d.id+".jpg"))||!fs.existsSync(W("decors/vignettes/"+d.id+".jpg")));ok("Chaque décor a son image HD et sa vignette",missing.length===0,missing.map(d=>d.id).join(","));
 const lic=fs.readFileSync(W("decors/LICENCES.txt"),"utf8");ok("Licence de chaque décor photo indiquée (CC0)",photos.every(d=>lic.includes(d.id))&&/CC0/.test(lic));
 const cols=new Set(ORIA_PHOTO_DECORS.map(d=>d.collection));ok("Collections : montagnes, neige, architecture, villes, nature, scolaire, studio",["Montagnes","Neige","Architecture","Villes","Nature","scolaires","Studio"].every(k=>[...cols].some(c=>c.includes(k))),[...cols].join(" | "))}
{const r=SC.schoolDecorRect(2048,2048,1200,1800,{zoom:1});ok("Perspective : cadrage sans déformation (rapport 2:3)",Math.abs(r.w/r.h-1200/1800)<.01&&r.x>=0&&r.y>=0&&r.x+r.w<=2048,JSON.stringify(r));
 const z=SC.schoolDecorRect(2048,2048,1200,1800,{zoom:2,shiftX:1,shiftY:-1});ok("Zoom et décalage restent dans l’image",z.w<r.w&&z.x+z.w<=2048.01&&z.y>=-0.01,JSON.stringify(z))}
{const im=img(80,80);const a=SC.schoolDecorAdjust({data:new Uint8ClampedArray(im.data),width:80,height:80},{dof:30});let top=0,bot=0;for(let x=1;x<79;x++){top+=Math.abs(a.data[(2*80+x)*4]-im.data[(2*80+x)*4]);bot+=Math.abs(a.data[(77*80+x)*4]-im.data[(77*80+x)*4])}
 ok("Profondeur de champ : flou plus fort en haut qu’en bas",top>=bot,top+" / "+bot);const t=SC.schoolDecorAdjust({data:new Uint8ClampedArray(im.data),width:80,height:80},{temperature:40});ok("Température : décor réchauffé (rouge ↑, bleu ↓)",t.data[0]>=im.data[0]&&t.data[2]<=im.data[2])}
// ---------- NOMADE / Agnès ----------
{global.document={body:{classList:{toggle(){}}},getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[]};global.storage={get:(k,d)=>d,set(){}};global.ORIA_EDITION={id:"pro"};
 vm.runInThisContext(fs.readFileSync(W("nomade.js"),"utf8"));const N=global.oriaNomade;
 ok("Tarifs Agnès catalogue : 1K 0,010 $ · 2K 0,018 $ · 4K 0,024 $",N.agnesCost("1K")===0.01&&N.agnesCost("2K")===0.018&&N.agnesCost("4K")===0.024);
 ok("Références au-delà de 3 : +0,003 $ chacune",N.agnesCost("2K",5)===0.024,N.agnesCost("2K",5));ok("Tarif inconnu : jamais considéré gratuit (null → génération refusée)",N.agnesCost("8K")===null);
 const t2i=N.agnesBody({model:"agnes-image-2.5-flash",prompt:"x",size:"2K",ratio:"3:4"}),i2i=N.agnesBody({model:"agnes-image-2.5-flash",prompt:"x",size:"2K",ratio:"3:4",refs:["data:image/png;base64,AA"]});
 ok("Requête conforme : return_base64 (texte→image), extra_body.image + response_format (image→image)",t2i.return_base64===true&&!t2i.response_format&&i2i.extra_body.image.length===1&&i2i.extra_body.response_format==="b64_json"&&!i2i.response_format)}
{const all=fs.readdirSync(W("")).filter(f=>/\.(js|html|css)$/.test(f)).map(f=>fs.readFileSync(W(f),"utf8")).join("\n");ok("Aucune clé API dans le code livré",!/(sk-[A-Za-z0-9]{20,}|Bearer [A-Za-z0-9_\-]{24,}|hf_[A-Za-z0-9]{30,})/.test(all))}
console.log(`\n${n} essais unitaires 2.3 réussis`+(process.exitCode?" — DES ÉCHECS":""));
