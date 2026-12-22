"use strict";
(function(){
 if(nativeAndroid){$("footerMode").textContent="100 % local · Android";return}
 const installed=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 $("installHelp").hidden=false;
 let installPrompt=null;
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e});
 function help(){
  if(installPrompt){installPrompt.prompt();return}
  alert("Portrait Studio fait partie d’ORIA EASY. Installe ORIA EASY : sur iPhone ou iPad, ouvre ORIA EASY dans Safari, touche Partager puis Sur l’écran d’accueil. Sur Android, menu ⋮ puis Installer l’application. Attends l’indication Prêt hors ligne avant d’activer le mode avion.")
 }
 button("installHelp",help);
 const banner=$("offlineBanner");banner.hidden=false;
 function message(msg,show=true){banner.textContent=msg+" ";if(!installed){const b=document.createElement("button");b.className="secondary";b.textContent="Installer ORIA";b.onclick=help;banner.append(b)}banner.hidden=!show}
 message("Préparation du mode hors ligne…");
 if(!("serviceWorker" in navigator)||!window.isSecureContext){message("L’installation hors ligne nécessite Safari ou un navigateur compatible en HTTPS.");return}
 async function checkOffline(){
 try{
  const reg=await navigator.serviceWorker.ready,worker=navigator.serviceWorker.controller||reg.active;
  const ready=await new Promise(resolve=>{const channel=new MessageChannel(),timer=setTimeout(()=>resolve(false),5000);channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data?.ready===true)};worker.postMessage("oria-offline-check",[channel.port2])});
  if(ready){$("footerMode").textContent="prêt hors ligne";message(installed?"Prêt hors ligne.":"Prêt hors ligne · ajoute ORIA à ton écran d’accueil.",true)}
  else message("Téléchargement de l’application à terminer. Reste connecté puis rouvre ORIA.")
 }catch(e){message("Impossible de confirmer le stockage hors ligne. Réessaie avec Safari.")}
 }
 navigator.serviceWorker.register("../sw.js",{scope:"../"}).then(checkOffline).catch(()=>message("Stockage hors ligne non disponible. Vérifie ton navigateur."));
 navigator.serviceWorker.addEventListener("controllerchange",checkOffline);
})();
