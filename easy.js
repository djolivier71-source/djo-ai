/* ORIA EASY 4.3 — couche « débutant » posée sur le moteur commun ORIA.
   Chargé seulement par easy/index.html. Ne modifie aucune donnée d'ORIA PRO :
   EASY a son propre espace (préfixe oe_, base oria-easy, coffre oria-keystore-easy). */
'use strict';
if(EDITION==='easy'){

/* ---------- Messages simples ---------- */
const _toast=toast;
function simpleMsg(m){
  const s=String(m||'');
  if(/401|403|invalide|refus|unauthori|forbidden|clé.*(incorrecte|rejet)/i.test(s))return 'Ton code d\'accès est refusé. Vérifie-le dans Mes réglages.';
  if(/429|quota|limite|rate.?limit|too many/i.test(s))return 'Limite gratuite atteinte pour le moment. Réessaie un peu plus tard.';
  if(/402|crédit|credit|solde|balance|payment/i.test(s))return 'Ce service demande du crédit (payant). Rien n\'a été envoyé.';
  if(/network|réseau|failed to fetch|hors ligne|timeout|délai/i.test(s))return 'Pas de connexion Internet, ou le service ne répond pas. Réessaie.';
  if(/Gratuit uniquement|payant non confirmé|tarif non confirmé|bloqué/i.test(s))return 'Cette action n\'est pas gratuite avec tes services actuels : elle est bloquée pour te protéger.';
  if(/Aucun fournisseur|aucun modèle/i.test(s))return 'Aucun service IA n\'est encore activé pour cela. Ouvre Mes réglages → « Ajouter un service ».';
  return s.length>160?s.slice(0,157)+'…':s;
}
toast=function(m,err){_toast(err?simpleMsg(m):m,err)};

/* ---------- Accueil : grandes entrées et outils ---------- */
function easyAutoVideo(){
  const ok=VIDEO_ORDER.filter(id=>{const m=VIDEO_MODELS[id];return vidAvail(id)&&(vidProv(m)!=='agnes'||KEYS.length>0)});
  const best=ok.find(id=>priceState(VIDEO_MODELS[id])==='trial')||ok[0]||VIDEO_ORDER[0];
  if(best&&best!==vidModel){vidModel=best;store.set('vidModel',best);renderVideoModels();renderVideoOpts()}
  const m=VIDEO_MODELS[vidModel];const st=priceState(m);
  const el=$('#vidEasyInfo');if(el)el.innerHTML=ok.length?`${ic('sparkles')} Choisi pour toi : <b>${esc(m.name)}</b> — ${st==='trial'?'essai gratuit (limité)':st==='paid'?'payant, le prix est affiché avant l\'envoi':'tarif inconnu : bloqué en mode gratuit'}.`:`${ic('info')} Pour créer des vidéos, active d'abord un service vidéo (Mes réglages → Ajouter un service).`;
}
function openEasy(id){
  if(id==='chat'||id==='image'||id==='video'||id==='caric'||id==='fun'||id==='gallery'||id==='voice'||id==='docs'){openModule(id);if(id==='video')easyAutoVideo();return}
  if(id==='retouch'){openModule('retouch');return}
  if(id==='animate'){openModule('video');easyAutoVideo();setTimeout(()=>{const d=$('#vidImgCard');if(d)d.scrollIntoView({behavior:'smooth',block:'center'})},120);toast('Ajoute ta photo, décris le mouvement, puis « Créer la vidéo ».');return}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-emod]');if(b)openEasy(b.dataset.emod)});
document.addEventListener('click',e=>{if(e.target.closest('[data-v="video"]'))setTimeout(easyAutoVideo,30);if(e.target.closest('[data-go="settings"]'))setTimeout(renderEasyServices,30)});

/* ---------- Mes réglages : services activés ---------- */
const CAP_SIMPLE={chat:'questions',vision:'lecture de photos',image:'images',video:'vidéos',tts:'voix',stt:'dictée'};
function renderEasyServices(){
  const box=$('#easyServices');if(!box)return;
  const on=PROVIDERS.filter(p=>hasCreds(p.id));const T=store.get('provTest',{});
  box.innerHTML=`<label class="l">${ic('plug')} Mes services IA</label>
    ${on.length?'<div class="mlist">'+on.map(p=>{const t=T[p.id];const s=t&&t.ok===false?'<span class="etag bad">problème</span>':t&&t.ok?'<span class="etag ok">vérifié</span>':'<span class="etag">non vérifié</span>';return `<div class="esvc"><b>${esc(p.name)}</b> ${s}<small>${esc(p.caps.map(c=>CAP_SIMPLE[c]).filter(Boolean).join(', '))}</small></div>`}).join('')+'</div>':'<p class="hint">Aucun service activé pour l\'instant.</p>'}
    <div class="mlist mt"><button class="btn sm" id="eAdd" type="button">${ic('plus')} Ajouter un service (assistant)</button>
    <button class="btn ghost sm" id="eHelp" type="button">${ic('handshake')} Configurer avec l'aide d'un proche</button>
    <button class="btn sm" id="eAdv" type="button">${ic('key')} Mes fournisseurs API</button></div>
    <p class="hint">Mode actuel : <b>Gratuit uniquement</b>${routeCfg().mode!=='free'?' (modifié dans Mes fournisseurs API)':''}. Rien de payant ne part sans ta confirmation.</p>`;
  $('#eAdd').onclick=()=>easyWizard(true);$('#eHelp').onclick=helperFlow;$('#eAdv').onclick=()=>go('providers');
}

/* ---------- Aide d'un proche ---------- */
function helperFlow(){
  const guide=new URL('guide/easy.html',new URL('../',location.href)).href;
  const txt='Bonjour, peux-tu m\'aider à configurer ORIA EASY sur mon appareil ? Le guide est ici : '+guide+'\nImportant : on fait la configuration ensemble sur MON appareil, avec MON compte. Ne m\'envoie jamais ton propre code d\'accès.';
  sheet({title:'Configurer avec l\'aide d\'un proche',yes:'Partager le message',no:'Fermer',html:`<p>Un proche peut t'aider, <b>à côté de toi</b> ou au téléphone, en suivant le guide illustré.</p><ol class="esteps"><li>Il t'aide à créer <b>ton propre compte</b> chez le service conseillé.</li><li>Tu colles <b>ton</b> code d'accès dans ORIA EASY.</li><li>ORIA vérifie qu'il fonctionne.</li></ol><p class="hint">${ic('alert')} Chacun utilise son propre code. Ne demande pas et n'utilise pas le code d'une autre personne : il est lié à son compte (et parfois à sa carte bancaire).</p>`})
  .then(ok=>{if(!ok)return;if(navigator.share)navigator.share({title:'ORIA EASY',text:txt}).catch(()=>{});else copyText(txt)});
}

/* ---------- Assistant de démarrage en 6 étapes ---------- */
const EZ={
  openrouter:{name:'OpenRouter',tag:'Recommandé · gratuit sous quota',gives:'Poser des questions, lire et résumer des documents.',why:'Ses modèles « :free » coûtent 0 $ : ORIA le vérifie directement auprès d\'OpenRouter lors du test.',steps:['Ouvre le site OpenRouter (bouton ci-dessous) et crée un compte gratuit (e-mail ou Google).','Va dans « Settings » puis « API Keys », appuie sur « Create Key ».','Donne-lui un nom (ex : ORIA), puis copie le code qui commence par « sk-or- ».'],plan:false},
  groq:{name:'Groq',tag:'Gratuit si aucune carte bancaire',gives:'Poser des questions (très rapide), dictée vocale.',why:'Gratuit tant que ton compte n\'a pas de moyen de paiement. ORIA ne peut pas le vérifier : c\'est à toi de le confirmer.',steps:['Ouvre console.groq.com et crée un compte.','Menu « API Keys » puis « Create API Key ».','Copie le code qui commence par « gsk_ ».'],plan:true},
  gemini:{name:'Google Gemini',tag:'Gratuit sans facturation Google',gives:'Poser des questions, lire des photos et des documents.',why:'Gratuit tant que ton projet Google n\'a pas de facturation activée. ORIA ne peut pas le vérifier. Attention : en gratuit, Google peut utiliser tes échanges pour améliorer ses produits.',steps:['Ouvre Google AI Studio avec ton compte Google.','Appuie sur « Get API key » puis « Create API key ».','Copie le code qui commence par « AIza ».'],plan:true},
  agnes:{name:'Agnès AI',tag:'Gratuit temporairement',gives:'Images, retouches, vidéos courtes et questions.',why:'Les images et le modèle Agnes 3.0 Flash sont annoncés gratuits pour une durée limitée. Les vidéos avancées sont payantes (prix affiché avant envoi).',steps:['Ouvre le tableau de bord développeur Agnès et crée un compte.','Crée une clé API.','Copie le code qui commence par « sk- ».'],plan:false}
};
async function easyWizard(addOnly){
  // 1. Prénom
  if(!addOnly){
    const ok=await sheet({title:'Bienvenue dans ORIA EASY',yes:'Continuer',no:'Plus tard',html:`<p class="ebigtxt">ORIA t'aide à poser des questions et à créer des images, des vidéos ou des caricatures avec l'intelligence artificielle. Le <b>Portrait Studio</b> marche tout de suite, même sans Internet. Pour les fonctions d'IA en ligne, cet assistant t'aide à les activer (tu peux le faire plus tard).</p><label class="l" for="ezName">Comment t'appelles-tu ?</label><input type="text" id="ezName" maxlength="30" autocomplete="given-name" placeholder="Ton prénom" value="${esc(userName())}"><p class="hint">Étape 1 sur 6</p>`});
    if(!ok){store.set('wizardDone',true);return renderHome()}
    const nm=($('#ezName').value||'').trim();store.set('userName',nm);if($('#userName'))$('#userName').value=nm;
  }
  // 2. Service proposé
  let pid='openrouter';
  for(;;){
    const e=EZ[pid];
    const r=await sheet({title:'Ton premier service IA',yes:'Continuer avec '+e.name,no:'Plus tard',html:`<div class="ezcard"><b>${esc(e.name)}</b> <span class="etag ok">${esc(e.tag)}</span><p>${esc(e.gives)}</p><p class="hint">${esc(e.why)}</p><p class="hint">${esc(PROV[pid].limits||'')}</p></div>
      <p class="hint">${ic('info')} ORIA n'est pas « gratuit pour tout » : chaque service a ses propres limites. Tu pourras en ajouter d'autres plus tard, un à la fois.</p>
      <button class="mini" id="ezOther" type="button">${ic('list')} Choisir un autre service</button><p class="hint">Étape 2 sur 6</p>`});
    if(r)break;
    if(window.__ezOther){window.__ezOther=false;const o=await sheet({title:'Choisir un service',yes:'Choisir',no:'Retour',html:'<div class="mlist">'+Object.entries(EZ).map(([k,x])=>`<label class="radio big"><input type="radio" name="ezp" value="${k}" ${k===pid?'checked':''}> <b>${esc(x.name)}</b> — ${esc(x.tag)}<br><small>${esc(x.gives)}</small></label>`).join('')+'</div>'});if(o){const v=document.querySelector('input[name="ezp"]:checked');if(v)pid=v.value}continue}
    store.set('wizardDone',true);return renderHome();
  }
  const e=EZ[pid],P=PROV[pid];
  // 3. Créer son accès
  const s3=await sheet({title:'Créer ton accès '+e.name,yes:'J\'ai mon code',no:'Plus tard',html:`<ol class="esteps">${e.steps.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>
    <a class="btn ghost sm" href="${esc(P.keyUrl)}" target="_blank" rel="noopener noreferrer">${ic('external')} Ouvrir ${esc(e.name)}</a>
    <p class="hint">Ce code est <b>personnel</b> : il est lié à <b>ton</b> compte. Ne le partage pas et n'utilise pas celui d'une autre personne.</p>
    <button class="mini" id="ezHelper" type="button">${ic('handshake')} Configurer avec l'aide d'un proche</button><p class="hint">Étape 3 sur 6</p>`});
  if(!s3){store.set('wizardDone',true);return renderHome()}
  // 4. Coller le code (champ masqué)
  let key='',plan=null;
  for(let i=0;i<3&&!key;i++){
    const s4=await sheet({title:'Colle ton code d\'accès personnel',yes:'Vérifier',no:'Annuler',html:`<label class="l" for="ezKey">Code d'accès personnel</label><div class="ezkey"><input type="password" id="ezKey" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Colle ton code ici"><button class="mini" type="button" id="ezEye" aria-label="Afficher ou masquer le code">${ic('eye')}</button></div>
      <details class="hint"><summary>C'est quoi, ce code ?</summary>Les spécialistes l'appellent une « clé API ». C'est comme un mot de passe qui permet à ORIA d'utiliser ton compte ${esc(e.name)}. Il est chiffré sur cet appareil et n'est envoyé qu'à ${esc(e.name)}.</details>
      ${e.plan?`<label class="l mt">As-tu enregistré une carte bancaire (ou des crédits) sur ce compte ?</label><label class="radio"><input type="radio" name="ezPlan" value="free"> Non, aucune carte</label><label class="radio"><input type="radio" name="ezPlan" value="paid"> Oui</label><label class="radio"><input type="radio" name="ezPlan" value="unknown"> Je ne sais pas</label>`:''}
      <p class="hint">Étape 4 sur 6</p>`});
    if(!s4){store.set('wizardDone',true);return renderHome()}
    const v=($('#ezKey').value||'').trim();$('#ezKey').value='';
    if(!v||/\s/.test(v)||v.length<12){toast('Le code semble incomplet : recopie-le en entier, sans espace.',1);continue}
    if(e.plan){const pl=document.querySelector('input[name="ezPlan"]:checked');if(!pl){toast('Réponds à la question sur la carte bancaire.',1);continue}plan=pl.value}
    const dup=Object.entries(PCFG).find(([id,x])=>id!==pid&&x&&x.key===v);if(dup){toast('Ce code appartient à un autre service ('+PROV[dup[0]].name+').',1);continue}
    key=v;
  }
  if(!key)return renderHome();
  if(Vault.locked()&&!await unlockFlow())return;
  if(P.multiKey){if(!KEYS.includes(key))KEYS.push(key);await saveKeys()}
  else{PCFG[pid]=Object.assign({},pcfg(pid),{key,saved:Date.now()},e.plan?{plan:plan==='free'?'free':plan==='paid'?'paid':''}:{});await saveProvCfg()}
  key='';
  if(e.plan&&plan==='free'&&!routeCfg().acceptAccount){
    const acc=await confirmBox('Compter '+e.name+' comme gratuit ?',`<p>Tu as indiqué n'avoir <b>aucune carte bancaire</b> sur ce compte. ${esc(e.name)} est alors gratuit dans ses limites.</p><p class="hint">ORIA ne peut pas le vérifier. Si une carte est ajoutée plus tard, des frais sont possibles.</p>`,{yes:'Oui, je confirme',no:'Non'});
    if(acc)setRoute({acceptAccount:true});
  }
  // 5. Test de connexion sans génération facturable
  let res;
  if(P.test.path==='chat'||P.test.path==='none'){res={ok:null,msg:'Ce service ne propose pas de vérification sans création : le code sera vérifié lors de ta première demande (gratuite avec Agnes 3.0 Flash, tant que l\'offre dure).'}}
  else{
    $('#toast').className='toast on';$('#toast').textContent='Vérification du code…';
    res=await testProvider(pid);$('#toast').className='toast';
  }
  renderAllAfterKeys();
  if(res.ok===false){
    await sheet({title:'Le code ne fonctionne pas',yes:'Réessayer plus tard',yesOnly:true,html:`<p>${esc(simpleMsg(res.msg))}</p><p class="hint">Vérifie que tu as copié le code en entier. Tu peux le modifier dans « Mes fournisseurs API ».</p><p class="hint">Étape 5 sur 6</p>`});
    store.set('wizardDone',true);return renderHome();
  }
  // 6. Fonctions réellement disponibles
  const f=easyFeatures();
  await sheet({title:res.ok?'C\'est prêt !':'Code enregistré',yes:'Commencer',yesOnly:true,html:`<p>${res.ok?ic('check')+' Ton code fonctionne. Aucune création n\'a été lancée pour le vérifier.':esc(res.msg)}</p>
    <label class="l">Disponible maintenant</label><ul class="efeat ok">${f.on.map(x=>'<li>'+ic('check')+' '+esc(x)+'</li>').join('')||'<li>Aucune fonction pour l\'instant</li>'}</ul>
    ${f.off.length?`<label class="l">Pas encore activé</label><ul class="efeat off">${f.off.map(x=>`<li>${ic('lock')} ${esc(x[0])} <small>— ${esc(x[1])}</small></li>`).join('')}</ul>`:''}
    <p class="hint">Étape 6 sur 6. Tu pourras activer d'autres fonctions plus tard dans Mes réglages → Ajouter un service.</p>`});
  store.set('wizardDone',true);renderHome();renderEasyServices();
}
document.addEventListener('click',e=>{if(e.target.closest('#ezOther')){window.__ezOther=true;$('#sNo').click()}if(e.target.closest('#ezHelper'))setTimeout(helperFlow,50);const eye=e.target.closest('#ezEye');if(eye){const i=$('#ezKey');i.type=i.type==='password'?'text':'password'}});

function easyFeatures(){
  const on=[],off=[];
  const chat=candidates('chat').length>0;
  if(chat){on.push('Poser une question');on.push('Documents : résumer, traduire, reformuler')}else off.push(['Poser une question','active OpenRouter (gratuit sous quota)']);
  if(candidates('chat',{vision:true}).some(c=>c.m.vision))on.push('Lire une photo ou un document scanné');
  const imgs=imgEnginesAvail().filter(x=>isFreeNow(imgEngineState(x)));
  if(imgs.length){on.push('Créer une image');on.push('Retoucher une photo')}else off.push(['Créer une image et retoucher','active Agnès AI (gratuit temporairement)']);
  const vids=VIDEO_ORDER.filter(id=>{const m=VIDEO_MODELS[id];return vidAvail(id)&&(vidProv(m)!=='agnes'||KEYS.length>0)});
  if(vids.some(id=>priceState(VIDEO_MODELS[id])==='trial'))on.push('Créer une vidéo courte (essai gratuit limité)');else off.push(['Créer une vidéo','active Agnès AI (essai gratuit limité) ; les autres services vidéo sont payants']);
  on.push('Portrait Studio : retouche, lumières, effets et photo d\'identité (sans clé, hors connexion)');
  on.push('Portraits artistiques sur ton appareil (sans clé, hors connexion)');
  on.push('ORIA FUN STUDIO : 57 filtres fun en direct ou sur photo, vidéos et bouton Surprise (sans clé, hors connexion) ; coiffures, âge et animaux réalistes par IA sur photo');
  if(KEYS.length)on.push('Caricature IA à partir d\'une photo (Agnès, gratuit temporairement)');
  const cpay=['replicate','gemini','fal'].filter(id=>PROV[id]&&hasCreds(id)&&reachable(id)).map(id=>PROV[id].name);
  if(cpay.length)on.push('Caricature artistique IA avec '+cpay.join(', ')+' (payant, coût affiché avant)');else if(!KEYS.length)off.push(['Caricature artistique IA','ajoute une clé Replicate, Gemini, fal.ai ou Agnès (ou crée-la sans IA sur ton appareil)']);
  if('speechSynthesis' in window)on.push('Lire un texte à voix haute (voix de ton appareil)');
  return {on,off};
}

/* ---------- Mes fournisseurs API : la liste des 13 services d'abord (même sans aucune clé) ---------- */
{const v=$('#v-providers');if(v){const sub=v.querySelector('.sub');const tabs=$('#provTabs'),list=$('#provList');
  if(sub&&tabs&&list){sub.textContent='Les 13 services IA. Pour chacun : « Créer ma clé API », colle ta clé, puis « Enregistrer et tester la connexion ». Ta clé est chiffrée sur cet appareil et n\'est envoyée qu\'à son fournisseur. Mode Gratuit uniquement par défaut.';sub.after(tabs);tabs.after(list);
    const d=$('#provDash');if(d)list.after(d);const o=$('#provOrderCard');if(o)(d||list).after(o)}}}

/* ---------- Démarrage EASY ---------- */
window.editionBoot=async function(){
  const av=$('#appVer');if(av)av.textContent='ORIA EASY 4.3 (moteur '+APP_VERSION+')';
  $('#wizardBtn').onclick=()=>easyWizard(false);
  $('#wizardBtn').textContent='Relancer l\'assistant de démarrage';
  renderEasyServices();easyAutoVideo();
  if(!store.get('wizardDone',false)&&!PROVIDERS.some(p=>hasCreds(p.id)))setTimeout(()=>easyWizard(false),400);
  else if(!store.get('wizardDone',false))store.set('wizardDone',true);
};
}
