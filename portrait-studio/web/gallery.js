"use strict";
let galleryAutosave=true,galleryOffset=0,galleryTotal=0,galleryQueryToken=0,galleryBusy=false;
const galleryEnabled=()=>location.protocol==="http:"&&["127.0.0.1","localhost"].includes(location.hostname)&&location.port==="8765";
async function galleryApi(route="",options={}){
 if(!galleryEnabled())throw Error("Ouvre ORIA avec le raccourci PRO pour utiliser la galerie.");
 const resp=await fetch("/api/oria/gallery"+route,{...options,headers:{"X-ORIA-Local":"1",...options.headers}});
 const data=await resp.json().catch(()=>({error:"Réponse galerie indisponible. Relance le pont local ORIA."}));
 if(!resp.ok)throw Error(data.error||"Erreur galerie "+resp.status);return data
}
function galleryImageUrl(name){return "/api/oria/gallery/image?"+new URLSearchParams({name})}
async function gallerySaveBlob(blob,kind){
 const data=await galleryApi("/save?"+new URLSearchParams({kind}),{method:"POST",headers:{"Content-Type":blob.type||"application/octet-stream"},body:blob});
 if($("gallery")?.classList.contains("active"))refreshGallery();
 return data
}
async function saveGeneratedPortrait(blob){
 if(!galleryAutosave||!galleryEnabled())return null;
 try{return await gallerySaveBlob(blob,"Generation")}
 catch(e){toast("Portrait reçu, mais pas enregistré dans la galerie : "+e.message);return null}
}
async function saveStudioPortrait(data,name,type){
 if(!galleryEnabled()){download(data,name,type);return}
 try{
  const blob=await (await fetch(data)).blob();
  await gallerySaveBlob(blob,"Export");toast("Portrait enregistré dans Mes portraits.")
 }catch(e){download(data,name,type);toast("Galerie indisponible : portrait exporté dans tes téléchargements.")}
}
function galleryMessage(message){$("galleryStatus").textContent=message}
function galleryDownload(name){
 const a=document.createElement("a");a.href=galleryImageUrl(name);a.download=name;document.body.appendChild(a);a.click();a.remove()
}
function galleryCard(item){
 const card=document.createElement("article");card.className="card gallery-card";
 const img=document.createElement("img");img.src=galleryImageUrl(item.name);img.loading="lazy";img.alt="Portrait enregistré";img.title=item.name;
 const meta=document.createElement("div");meta.className="gallery-meta";
 const title=document.createElement("h3");title.textContent=({Generation:"Portrait généré",Export:"Portrait retouché",Ajout:"Portrait ajouté"})[item.kind]||"Portrait";
 const date=document.createElement("p");date.className="small muted";date.textContent=new Date(item.modified).toLocaleString("fr-FR");
 meta.append(title,date);
 const a=document.createElement("button");a.className="primary full";a.textContent="Ouvrir au studio";a.onclick=()=>loadImage(galleryImageUrl(item.name),item.name).then(ok=>{if(ok)go("studio")}).catch(()=>toast("Impossible d’ouvrir ce portrait."));
 const bottom=document.createElement("div");bottom.className="actions gallery-card-actions";
 const d=document.createElement("button");d.className="secondary";d.textContent="Télécharger";d.onclick=()=>galleryDownload(item.name);
 const del=document.createElement("button");del.className="secondary destructive";del.textContent="Supprimer";del.onclick=async()=>{
  if(!window.confirm("Déplacer ce portrait dans Corbeille ORIA ? Le fichier original de ComfyUI ou un autre fichier extérieur au dossier ORIA ne sera pas touché."))return;
  del.disabled=true;
  try{await galleryApi("/delete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:item.name})});toast("Portrait déplacé dans Corbeille ORIA.");await refreshGallery()}
  catch(e){galleryMessage(e.message);del.disabled=false}
 };
 bottom.append(d,del);card.append(img,meta,a,bottom);return card
}
async function refreshGallery({append=false}={}){
 if(append&&galleryBusy)return;
 const token=++galleryQueryToken;if(!append){galleryOffset=0;$("galleryGrid").replaceChildren()}
 const offset=galleryOffset;galleryBusy=true;$("galleryMore").hidden=true;galleryMessage("Chargement de tes portraits…");
 try{
  const data=await galleryApi("?"+new URLSearchParams({offset,limit:30}));
  if(token!==galleryQueryToken)return;
  $("galleryPath").textContent=data.path;galleryTotal=data.total;
  for(const item of data.items)$("galleryGrid").append(galleryCard(item));
  galleryOffset=offset+data.items.length;
  $("galleryMore").hidden=galleryOffset>=galleryTotal;
  galleryMessage(galleryTotal?galleryTotal+" portrait"+(galleryTotal===1?"":"s")+" enregistré"+(galleryTotal===1?"":"s")+".":"Tes prochaines générations et tes exports apparaîtront ici. Tu peux aussi ajouter des images existantes.")
 }catch(e){if(token===galleryQueryToken){galleryMessage(e.message);$("galleryPath").textContent="Dossier local indisponible."}}
 finally{if(token===galleryQueryToken)galleryBusy=false}
}
function initGallery(){
 galleryAutosave=storage.get("galleryAutosave",true)!==false;
 $("galleryAutoSave").checked=galleryAutosave;
 input("galleryAutoSave",()=>{galleryAutosave=$("galleryAutoSave").checked;storage.set("galleryAutosave",galleryAutosave)});
 button("galleryRefresh",()=>refreshGallery());
 button("galleryMore",()=>refreshGallery({append:true}));
 button("galleryOpenFolder",async()=>{
  try{const r=await galleryApi("/open",{method:"POST",body:"1"});$("galleryPath").textContent=r.path;if(!r.opened)galleryMessage("Copie ce chemin dans l’explorateur de fichiers.")}
  catch(e){galleryMessage(e.message)}
 });
 button("galleryCopyPath",()=>{const path=$("galleryPath").textContent;if(path&&galleryEnabled())copyText(path)});
 button("galleryAdd",()=>$("galleryFile").click());
 $("galleryFile").addEventListener("change",async()=>{
  const files=[...$("galleryFile").files];$("galleryFile").value="";
  if(!files.length)return;
  $("galleryAdd").disabled=true;let done=0,failed=0,last="";
  for(const file of files){try{await gallerySaveBlob(file,"Ajout");done++}catch(e){failed++;last=e.message}}
  await refreshGallery();$("galleryAdd").disabled=false;
  galleryMessage(done+" image(s) ajoutée(s)."+(failed?" "+failed+" échec(s) : "+last:""));
 });
}
