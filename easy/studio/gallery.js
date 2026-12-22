"use strict";
let galleryOffset=0,galleryTotal=0,galleryBusy=false,galleryToken=0,galleryObserver=null;
let galleryUrls=new Set(),galleryDBPromise=null;
function galleryDB(){
 if(!galleryDBPromise)galleryDBPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open("ORIA-Portraits-v2",1);
  req.onupgradeneeded=()=>{const store=req.result.createObjectStore("portraits",{keyPath:"id",autoIncrement:true});store.createIndex("modified","modified")};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>{galleryDBPromise=null;reject(req.error)};
 });return galleryDBPromise
}
function asBlob(data,type){const raw=atob(data.split(",")[1]),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Blob([bytes],{type})}
async function storePortrait(name,blob){
 const db=await galleryDB(),thumb=await makeGalleryThumb(blob);
 await new Promise((resolve,reject)=>{const tx=db.transaction("portraits","readwrite");tx.objectStore("portraits").add({name,blob,thumb,modified:Date.now(),type:blob.type});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});
}
async function makeGalleryThumb(blob){
 const url=URL.createObjectURL(blob);try{
 const im=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
 const scale=Math.min(1,360/Math.max(im.width,im.height)),c=canvas(Math.max(1,Math.round(im.width*scale)),Math.max(1,Math.round(im.height*scale)));c.getContext("2d").drawImage(im,0,0,c.width,c.height);
 return await new Promise(res=>c.toBlob(res,"image/jpeg",.83))
 }finally{URL.revokeObjectURL(url)}
}
async function saveStudioPortrait(data,name,type){
 if(nativeAndroid){download(data,name,type);return}
 try{await storePortrait(name,asBlob(data,type));toast("Enregistré dans Mes portraits.");$("exportTop").textContent=studioMode==="simple"?"Enregistrer":"Exporter";if($("gallery").classList.contains("active"))refreshGallery()}
 catch(e){toast("Galerie indisponible : enregistre une copie dans Fichiers.");download(data,name,type)}
}
async function webList(offset,limit){
 const db=await galleryDB();
 return new Promise((resolve,reject)=>{const tx=db.transaction("portraits","readonly"),store=tx.objectStore("portraits"),count=store.count(),items=[];let skipped=0;const cursor=store.index("modified").openCursor(null,"prev");
 cursor.onsuccess=()=>{const c=cursor.result;if(!c||items.length>=limit)return;if(skipped++>=offset){const {id,name,modified,thumb,type}=c.value;items.push({id,name,modified,thumb,type})}c.continue()};
 tx.oncomplete=()=>resolve({items,total:count.result});tx.onerror=()=>reject(tx.error)})
}
async function webItem(id){
 const db=await galleryDB();return new Promise((resolve,reject)=>{const r=db.transaction("portraits","readonly").objectStore("portraits").get(id);r.onsuccess=()=>r.result?resolve(r.result):reject(Error("Portrait introuvable"));r.onerror=()=>reject(r.error)})
}
async function webDelete(id){
 const db=await galleryDB();return new Promise((resolve,reject)=>{const t=db.transaction("portraits","readwrite");t.objectStore("portraits").delete(id);t.oncomplete=resolve;t.onerror=()=>reject(t.error)})
}
function galleryMessage(msg){$("galleryStatus").textContent=msg}
function clearGalleryUrls(){if(galleryObserver)galleryObserver.disconnect();for(const url of galleryUrls)URL.revokeObjectURL(url);galleryUrls.clear()}
function webDownload(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
async function webShare(item){
 try{
 const record=await webItem(item.id),file=new File([record.blob],record.name,{type:record.type||record.blob.type});
 // If the iOS share sheet is supported, it can save the picture to Photos or share it.
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  try{await navigator.share({files:[file],title:"Portrait ORIA"});return}catch(err){if(err.name==="AbortError")return}
 }
 webDownload(record.blob,record.name);toast("Copie proposée dans Fichiers / Téléchargements.")
 }catch(e){toast("Partage impossible : "+e.message)}
}
function galleryCard(item){
 const card=document.createElement("article");card.className="card gallery-card";
 const img=document.createElement("img");img.alt="Portrait enregistré";img.loading="lazy";
 if(nativeAndroid){img.dataset.id=item.id;if(galleryObserver)galleryObserver.observe(img);else img.src=ORIAAndroid.galleryThumbnail(String(item.id))||ORIA_DEMO}
 else if(item.thumb){const u=URL.createObjectURL(item.thumb);galleryUrls.add(u);img.src=u}
 const meta=document.createElement("div");meta.className="gallery-meta";
 const title=document.createElement("h3");title.textContent=item.name.startsWith("ORIA_Identite")?"Photo d’identité":"Portrait";
 const date=document.createElement("p");date.className="small muted";date.textContent=new Date(item.modified).toLocaleString("fr-FR");
 meta.append(title,date);
 const a=document.createElement("button");a.className="primary full";a.textContent="Ouvrir au studio";
 a.onclick=async()=>{try{if(nativeAndroid){ORIAAndroid.openGalleryImage(String(item.id));return}
 const record=await webItem(item.id),url=URL.createObjectURL(record.blob);try{if(await loadImage(url,record.name))go("studio")}finally{URL.revokeObjectURL(url)}
 }catch(e){toast("Impossible d’ouvrir ce portrait.")}};
 const actions=document.createElement("div");actions.className="actions gallery-card-actions";
 const share=document.createElement("button");share.className="secondary";share.textContent=nativeAndroid?"Partager":"Partager / enregistrer";share.onclick=()=>nativeAndroid?ORIAAndroid.shareGalleryImage(String(item.id)):webShare(item);
 const del=document.createElement("button");del.className="secondary destructive";del.textContent="Supprimer";del.onclick=async()=>{
 if(nativeAndroid){ORIAAndroid.deleteGalleryImage(String(item.id));return}
 if(!confirm("Supprimer définitivement ce portrait de la galerie ORIA ? Les copies enregistrées dans Photos ou Fichiers restent intactes."))return;
 try{await webDelete(item.id);await refreshGallery();toast("Portrait supprimé.")}catch(e){toast("Suppression impossible.")}
 };
 actions.append(share,del);card.append(img,meta,a,actions);return card
}
async function refreshGallery({append=false}={}){
 if(append&&galleryBusy)return;
 const token=++galleryToken;if(!append){galleryOffset=0;clearGalleryUrls();$("galleryGrid").replaceChildren();
 if(nativeAndroid&&typeof IntersectionObserver!=="undefined")galleryObserver=new IntersectionObserver((entries,observer)=>{for(const entry of entries){if(entry.isIntersecting&&entry.target.isConnected){try{entry.target.src=ORIAAndroid.galleryThumbnail(entry.target.dataset.id)||ORIA_DEMO}catch{}observer.unobserve(entry.target)}}},{rootMargin:"150px"});
 }
 galleryBusy=true;$("galleryMore").hidden=true;galleryMessage("Chargement…");
 try{
 const data=nativeAndroid?JSON.parse(ORIAAndroid.listGallery(galleryOffset,24)):await webList(galleryOffset,24);
 if(token!==galleryToken)return;
 if(data.error)throw Error(data.error);
 for(const item of data.items)$("galleryGrid").append(galleryCard(item));
 galleryOffset+=data.items.length;galleryTotal=data.total;$("galleryMore").hidden=galleryOffset>=galleryTotal;
 galleryMessage(galleryTotal?galleryTotal+" portrait"+(galleryTotal===1?"":"s")+" enregistré"+(galleryTotal===1?"":"s")+".":"Tes exports apparaîtront ici. Importe une photo, choisis un rendu puis enregistre-la.")
 }catch(e){if(token===galleryToken)galleryMessage("Galerie indisponible : "+e.message)}
 finally{if(token===galleryToken)galleryBusy=false}
}
window.oriaGalleryOpen=(data,name)=>{if(!data){toast("Portrait introuvable.");return}loadImage(data,name).then(ok=>{if(ok)go("studio")}).catch(()=>{})};
window.oriaGalleryChanged=(ok,msg)=>{toast(msg);if(ok)refreshGallery()};
function initGallery(){
 $("galleryPath").textContent=nativeAndroid?"Album Images / ORIA Portrait Studio":"Galerie privée de cet appareil · conserve une copie dans Photos";
 button("galleryRefresh",()=>refreshGallery());
 button("galleryMore",()=>refreshGallery({append:true}));
 button("galleryAdd",()=>$("galleryFile").click());
 $("galleryFile").addEventListener("change",()=>{const f=$("galleryFile").files[0];$("galleryFile").value="";if(f){go("studio");chooseFile(f)}});
}
