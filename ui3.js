/* ORIA 3.0 (commun PRO et EASY) : accueil, fournisseurs, tableau de bord, voix, thèmes, sécurité, démarrage. */
'use strict';

/* ================= MODULES ET ACCUEIL ================= */
const MODULES=[
  {id:'chat',view:'chat',ic:'chat',fr:'Chat IA',en:'AI Chat',d:'Discuter, poser des questions',c:'chat'},
  {id:'image',view:'image',ic:'image',fr:'Images',en:'Images',d:'Créer des images',c:'image'},
  {id:'video',view:'video',ic:'video',fr:'Vidéo',en:'Video',d:'Texte ou image → vidéo',c:'video'},
  {id:'fun',view:'fun',ic:'smile',fr:'ORIA FUN STUDIO',en:'ORIA FUN STUDIO',d:'Filtres fun en direct, gratuits',c:'fun'},
  {id:'caric',view:'caric',ic:'palette',fr:'Caricature et portrait',en:'Caricature & portrait',d:'Transformer une photo en œuvre',c:'caric'},
  {id:'retouch',view:'image',ic:'wand',fr:'Retouche photo',en:'Photo edit',d:'Transformer une photo',c:'retouch'},
  {id:'voice',view:'voice',ic:'mic',fr:'Voix et audio',en:'Voice & audio',d:'Lire un texte, transcrire',c:'voice'},
  {id:'docs',view:'docs',ic:'doc',fr:'Documents',en:'Documents',d:'Résumer, traduire, corriger',c:'docs'},
  {id:'gallery',view:'gallery',ic:'gallery',fr:'Galerie',en:'Gallery',d:'Toutes tes créations',c:'gallery'},
  {id:'providers',view:'providers',ic:'plug',fr:'Mes fournisseurs IA',en:'My AI providers',d:'Clés, modèles, coûts',c:'tools'},
  {id:'settings',view:'settings',ic:'settings',fr:'Réglages',en:'Settings',d:'Thème, sécurité, stockage',c:'tools'}
];
const lang=()=>store.get('lang','fr');
const modLabel=m=>lang()==='en'?m.en:m.fr;
let homeEditing=false;
function homeFavs(){const f=store.get('homeFavs',null);return Array.isArray(f)?[...new Set(f.map(id=>id==='music'?'caric':id))].filter(id=>MODULES.find(m=>m.id===id)):['fun','chat','image','video','caric']}
function tile(m,fav){return `<button type="button" class="tile c-${m.c}" data-mod="${m.id}"><span class="ti">${ic(m.ic)}</span><b>${esc(modLabel(m))}</b><small>${esc(m.d)}</small>${homeEditing?`<span class="star${fav?' on':''}" aria-label="${fav?'Favori':'Ajouter aux favoris'}">${ic('star')}</span>`:''}</button>`}
// Fournisseurs réellement opérationnels : configurés, joignables (passerelle si besoin) et dont le dernier test n'a pas échoué.
function opProviders(){const T=store.get('provTest',{});return PROVIDERS.filter(p=>usable(p.id)&&!(T[p.id]&&T[p.id].ok===false))}
function renderHome(){
  const n=userName();const h=new Date().getHours();
  $('#homeHello').textContent=(lang()==='en'?(h<18?'Hello':'Good evening'):(h<18?'Bonjour':'Bonsoir'))+(n?' '+n:'');
  const favs=homeFavs();
  $('#homeFav').innerHTML=favs.map(id=>tile(MODULES.find(m=>m.id===id),true)).join('')||'<p class="hint">Aucun favori : appuie sur « Personnaliser ».</p>';
  $('#homeAll').innerHTML=MODULES.filter(m=>homeEditing||!favs.includes(m.id)).map(m=>tile(m,favs.includes(m.id))).join('');
  $('#homeEdit').innerHTML=homeEditing?ic('check')+' Terminé':ic('edit')+' '+(lang()==='en'?'Customize':'Personnaliser');
  const cfg=PROVIDERS.filter(p=>hasCreds(p.id)),op=opProviders();const R=routeCfg();
  const live=JOBS.filter(j=>['submitting','queued','processing','downloading'].includes(j.status)).length;
  const provTxt=Vault.locked()?'Clés verrouillées':cfg.length?op.length+' opérationnel'+(op.length>1?'s':'')+(cfg.length>op.length?' sur '+cfg.length:''):'Aucun fournisseur';
  $('#homeStatus').innerHTML=`<span class="pill ${op.length?'ok':'warn'}" data-go="providers">${ic('plug')} ${esc(provTxt)}</span><span class="pill" data-go="providers">${esc((ROUTE_MODES.find(x=>x[0]===R.mode)||[])[1]||'')}</span>${live?`<span class="pill busy" data-go="video">${ic('video')} ${live} vidéo(s) en cours</span>`:''}${!navigator.onLine?`<span class="pill warn">${ic('offline')} Hors ligne : les fonctions IA ont besoin d'Internet</span>`:''}${Vault.locked()?`<span class="pill warn" id="homeUnlock">${ic('lock')} Déverrouiller</span>`:''}`;
  const u=$('#homeUnlock');if(u)u.onclick=()=>unlockFlow();
  renderRecent();
}
// Dernières créations sur l'accueil (6 maximum)
async function renderRecent(){
  const box=$('#homeRecent');if(!box)return;
  let items=[];try{items=(await dbAll()).sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,6)}catch(e){}
  $('#homeRecentHead').hidden=!items.length;
  box.querySelectorAll('img,video').forEach(x=>{if(x.src&&x.src.startsWith('blob:'))URL.revokeObjectURL(x.src)});
  box.innerHTML=items.map(it=>{const src=['image','video'].includes(it.type)?itemSrc(it):'';const icn={image:'image',video:'video',music:'music',audio:'mic',doc:'doc'}[it.type]||'gallery';
    return `<button type="button" class="rc" data-rid="${esc(it.id)}" title="${esc(it.title||it.prompt||'')}">${it.type==='image'&&src?`<img src="${safeUrl(src)}" alt="" loading="lazy">`:it.type==='video'&&src?`<video src="${safeUrl(src)}" muted playsinline preload="metadata"></video>`:`<span class="rci c-${it.type==='doc'?'docs':it.type==='audio'?'voice':'music'}">${ic(icn)}</span>`}<small>${esc((it.title||it.prompt||'').slice(0,28))}</small></button>`}).join('');
  box.onclick=async e=>{const b=e.target.closest('[data-rid]');if(!b)return;const it=await dbGet(b.dataset.rid);if(it)openItem(it,itemSrc(it))};
}
$('#homeEdit').onclick=()=>{homeEditing=!homeEditing;renderHome()};
function openModule(id){
  const m=MODULES.find(x=>x.id===id);if(!m)return;
  if(homeEditing){const f=homeFavs();const i=f.indexOf(id);if(i>=0)f.splice(i,1);else f.push(id);store.set('homeFavs',f);renderHome();return}
  $('#imgRetouch').hidden=id!=='retouch';
  go(m.view);document.body.dataset.mod=m.c;
  if(id==='retouch'){const e=IMG_ENGINES[0];if(KEYS.length)store.set('imgEngine','agnes');renderImgOpts();toast('Retouche : ajoute ta photo en « image de référence », puis décris le changement.')}
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-mod]');if(t)openModule(t.dataset.mod)});

/* ================= MES FOURNISSEURS IA ================= */
let provTab='list',provOpen=store.get('provOpen',null),provEdit=new Set();
function provStatus(pid){
  const t=store.get('provTest',{})[pid];const u=usage()[pid]||{};
  if(!hasCreds(pid))return {cls:'off',txt:'Non configuré'};
  if(!reachable(pid))return {cls:'warn',txt:'Passerelle requise'};
  if(t&&t.ok===false)return {cls:'err',txt:'Erreur de connexion'};
  if(u.lastErr&&u.last&&u.lastErr.t===u.last&&!(t&&t.ok&&t.t>=u.lastErr.t))return {cls:'warn',txt:'Dernier appel en erreur'}; // un test réussi plus récent l'emporte
  if(t&&t.ok)return {cls:'ok',txt:'Connecté (testé)'};
  return {cls:'mid',txt:'Configuré, non testé'};
}
function freeSummary(p){
  const all=Object.values(p.models).flat();const st=all.map(m=>effFree(p.id,m));
  if(st.some(s=>s==='free'))return ['free','Gratuit sous quota disponible'];
  if(st.some(s=>s==='trial'))return ['trial','Gratuit temporairement'];
  if(all.some(m=>m.free==='tier')&&!pcfg(p.id).plan)return ['unknown','Indique ton type de compte'];
  if(st.some(s=>s==='account'))return ['account','Gratuit selon ton compte (non garanti)'];
  if(st.some(s=>s==='credit'))return ['credit','Crédit d\'essai, puis payant'];
  if(st.every(s=>s==='paid'))return ['paid','Payant'];
  return ['unknown','Tarif non confirmé'];
}
const CAP_TXT={chat:'Chat',vision:'Vision',image:'Images',video:'Vidéo',tts:'Voix',stt:'Transcription',caric:'Caricatures et transformations IA'};
const plogo=p=>p.logo?`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="${p.logo}"/></svg>`:esc(p.short);
const xlink=(u,t,cls)=>u?`<a class="${cls||'mini'}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`:'';
function fieldHtml(p,f,c,locked){
  const v=c[f.k]||'';
  if(f.type==='select')return `<label class="l">${esc(f.label)}</label><select data-f="${f.k}" ${locked?'disabled':''}>${f.options.map(o=>`<option value="${esc(o[0])}" ${v===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
  const shown=locked&&f.secret&&v?'•••• '+v.slice(-4)+' (enregistrée)':v;
  return `<label class="l">${esc(f.label)}</label><div class="row keyin" style="gap:6px"><input type="${f.secret?'password':'text'}" data-f="${f.k}" value="${locked&&f.secret?'':esc(v)}" placeholder="${esc(locked&&f.secret&&v?shown:f.ph||'')}" autocomplete="off" spellcheck="false" ${locked?'disabled':''} aria-label="${esc(f.label)}">${f.secret?`<button class="mini eye" type="button" data-eye="1" aria-label="Afficher ou masquer" ${locked?'disabled':''}>👁️</button>`:''}</div>`;
}
function provCard(p){
  const c=pcfg(p.id),st=provStatus(p.id),fs=freeSummary(p),t=store.get('provTest',{})[p.id];
  const open=provOpen===p.id;const cfg=hasCreds(p.id);const locked=cfg&&!provEdit.has(p.id)&&!p.multiKey;
  const sg=!locked&&!c.gw&&(p.cors==='gateway'||p.id==='fal')?sharedGateway(p.id):null;const cg=sg?Object.assign({},c,{gw:sg.gw,gwtok:sg.gwtok}):c;
  const models=Object.entries(p.models).map(([cap,arr])=>arr.map(m=>{const s=effFree(p.id,m);return `<li><span class="fdot f-${s}"></span><code>${esc(m.id)}</code> <small>${esc(CAP_TXT[cap]||cap)} · ${esc(FREE_TXT[s])}${m.in!=null?` · ${money(m.in)}/${money(m.out)} par M jetons`:''}</small></li>`}).join('')).join('');
  const live=t&&t.models&&t.models.length?`<details class="mt"><summary>Modèles accessibles avec ta clé (${t.models.length}, liste réelle du ${fmtDate(t.t)})</summary><div class="mlive">${t.models.slice(0,120).map(x=>`<code>${esc(x)}</code>`).join(' ')}</div></details>`:'';
  let body='';
  if(open){
    body=`<div class="pbody">
      <p class="hint" style="color:var(--txt)">${esc(p.help)}</p>
      <div class="plinks">${xlink(p.keyUrl,ic('key')+' Créer ma clé API','btn sm')}${p.signup?xlink(p.signup,ic('user')+' Créer un compte','mini'):''}${xlink(p.price,ic('wallet')+' Tarifs et quotas gratuits','mini')}</div>
      ${p.steps?`<details class="psteps" ${cfg?'':'open'}><summary>Comment obtenir ma clé ${esc(p.name)} ?</summary><ol>${p.steps.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>${p.keyNote?`<p class="hint">${esc(p.keyNote)}</p>`:''}<p class="hint">Les liens s'ouvrent dans un nouvel onglet : ORIA reste ouvert. Reviens ensuite ici pour coller ta clé.</p></details>`:''}
      <div class="caps">${p.caps.map(x=>`<span class="chip sm">${CAP_TXT[x]}</span>`).join('')}${p.cors==='gateway'?'<span class="chip sm warn">🛡️ Passerelle requise (CORS)</span>':'<span class="chip sm">🌐 Appel direct possible</span>'}</div>
      ${p.multiKey?'<div data-slot="agnes"></div>':`<div class="pfields">${(p.fields||[]).map(f=>fieldHtml(p,f,c,locked)).join('')}
      ${p.plan?`<fieldset class="plan" ${locked?'disabled':''}><legend>${esc(PLAN_Q.q)}</legend>${PLAN_Q.o.map(o=>`<label class="radio"><input type="radio" name="plan-${p.id}" value="${o[0]}" ${c.plan===o[0]?'checked':''}> ${esc(o[1])}</label>`).join('')}<p class="hint">Obligatoire : sans réponse, l'app considère le tarif comme non confirmé et ne l'utilise pas en mode « Gratuit uniquement ».</p></fieldset>`:''}
      ${p.cors==='gateway'||p.id==='fal'?`<details ${p.cors==='gateway'?'open':''} class="gwbox"><summary>🛡️ Passerelle personnelle ${p.cors==='gateway'?'(obligatoire pour ce fournisseur)':'(facultative, recommandée par fal.ai)'}</summary>
        <p class="hint">Petite fonction que TU déploies chez Cloudflare (modèle fourni dans le pack : « passerelle-cloudflare-worker.js »). Elle relaie uniquement vers ce fournisseur, refuse les autres sites et exige ton jeton de passerelle : ce n'est pas un proxy public.</p>
        <p class="hint"><b>Deux choses différentes :</b> la <b>clé API du fournisseur</b> (ci-dessus) vient de ${esc(p.name)} et prouve que c'est ton compte ${esc(p.name)} ; le <b>jeton personnel de la passerelle</b> est un mot de passe que <b>tu</b> as choisi en installant ta passerelle : il prouve seulement que c'est bien toi qui l'utilises. Le même jeton et la même adresse servent pour tous tes fournisseurs ; la passerelle ne garde jamais ta clé.</p>
        ${sg?`<p class="hint ok">${ic('check')} Ta passerelle déjà configurée pour ${esc(sg.from)} est reprise ci-dessous : touche « Enregistrer et tester la connexion ».</p>`:''}
        ${fieldHtml(p,{k:'gw',label:'Adresse de ta passerelle',ph:'https://oria-passerelle.ton-compte.workers.dev'},cg,locked)}
        ${fieldHtml(p,{k:'gwtok',label:'Jeton personnel de ta passerelle',ph:'Jeton secret choisi au déploiement',secret:true},cg,locked)}
        ${p.id==='fal'?`<label class="radio"><input type="checkbox" data-f="useGw" ${c.useGw?'checked':''} ${locked?'disabled':''}> Passer par ma passerelle pour fal.ai</label>`:''}
      </details>`:''}
      </div>
      <div class="acts">${locked?`<button class="mini" data-pa="edit" type="button">${ic('edit')} Modifier</button>`:`<button class="btn sm" data-pa="save" type="button">${ic('save')} Enregistrer et tester la connexion</button>`}
        <button class="mini" data-pa="test" type="button" ${cfg?'':'disabled'}>🔌 Tester la connexion</button>
        ${cfg?`<button class="mini" data-pa="del" type="button" style="color:var(--err)">${ic('trash')} Supprimer</button>`:''}</div>`}
      <div class="links"><a href="${esc(p.docUrl)}" target="_blank" rel="noopener noreferrer">📘 Documentation officielle</a></div>
      ${t?`<p class="hint ${t.ok===false?'err':''}">Dernier test : ${esc(t.msg)} (${fmtDate(t.t)})</p>`:''}
      <div class="pinfo"><b>Modèles intégrés</b><ul class="mods">${models}</ul>${live}
      <b>Limites gratuites connues</b><p>${esc(p.limits)}</p><b>Tarifs</b><p>${esc(p.pricing)}</p><p class="hint">Vérifié le ${PROV_VERIFIED} dans la documentation officielle. Les conditions peuvent changer.</p></div>
    </div>`;
  }
  return `<div class="pcard ${open?'open':''}" data-pid="${p.id}" style="--pc:${p.color}">
    <button class="phead" type="button" data-pa="toggle" aria-expanded="${open}"><span class="plogo${p.logo?' svg':''}">${plogo(p)}</span><span class="pname"><b>${esc(p.name)}</b><small><span class="sdot s-${st.cls}"></span>${esc(st.txt)} · <span class="ftag f-${fs[0]}">${esc(fs[1])}</span></small></span><span class="chev">${open?'▲':'▼'}</span></button>${body}</div>`;
}
function renderRouteBox(){
  const R=routeCfg();
  chips($('#routeMode'),ROUTE_MODES,R.mode,v=>{setRoute({mode:v||'free'});renderRouteBox();renderImgOpts();updVidCost&&updVidCost();renderHome()});
  let ex='';
  if(R.mode==='provider')ex=`<label class="l">Fournisseur</label><select id="routeProv">${PROVIDERS.filter(p=>p.models.chat&&hasCreds(p.id)).map(p=>`<option value="${p.id}" ${R.provider===p.id?'selected':''}>${esc(p.name)}</option>`).join('')||'<option value="">Aucun fournisseur configuré</option>'}</select>`;
  if(R.mode==='model'){const opts=[];PROVIDERS.filter(p=>p.models.chat&&hasCreds(p.id)).forEach(p=>{const t=store.get('provTest',{})[p.id];const ids=new Set(p.models.chat.map(m=>m.id));(p.dynamicFree&&t&&t.models?t.models:[]).forEach(x=>ids.add(x));[...ids].forEach(id=>{const m=p.models.chat.find(x=>x.id===id);const s=m?effFree(p.id,m):(p.dynamicFree&&/:free$/.test(id)?'free':'unknown');opts.push([p.id+'|'+id,p.name+' · '+(m?m.label:id)+' — '+FREE_TXT[s]])})});
    ex=`<label class="l">Modèle</label><select id="routeModel">${opts.map(o=>`<option value="${esc(o[0])}" ${R.model===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')||'<option value="">Aucun modèle</option>'}</select>`}
  $('#routeExtra').innerHTML=ex;
  const rp=$('#routeProv');if(rp){if(!R.provider&&rp.value)setRoute({provider:rp.value});rp.onchange=e=>setRoute({provider:e.target.value})}
  const rm=$('#routeModel');if(rm){if(!R.model&&rm.value)setRoute({model:rm.value});rm.onchange=e=>setRoute({model:e.target.value})}
  $('#autoFree').checked=R.autoFreeFallback;$('#acceptAcct').checked=R.acceptAccount;
  const H={free:'Seuls les modèles dont la gratuité est confirmée sont utilisés. Tout le reste est bloqué.',auto:'Les modèles gratuits d\'abord. Un modèle payant n\'est utilisé qu\'après ta confirmation.',fast:'Les modèles les plus rapides d\'abord (gratuits en priorité). Confirmation avant tout modèle payant.',quality:'Les modèles les plus performants d\'abord (gratuits en priorité). Confirmation avant tout modèle payant.',provider:'Uniquement le fournisseur choisi.',model:'Uniquement le modèle choisi.'};
  const c=candidates('chat')[0];
  $('#routeHint').innerHTML=esc(H[R.mode])+'<br>'+(c?'➡️ Utilisé maintenant : <b>'+esc(routeLabel(c))+'</b> ('+esc(FREE_TXT[c.st])+')':'⚠️ Aucun modèle de conversation disponible avec ce réglage.');
}
$('#autoFree').onchange=e=>setRoute({autoFreeFallback:e.target.checked});
$('#acceptAcct').onchange=async e=>{
  if(e.target.checked){const ok=await confirmBox('Offres gratuites liées au compte',`<p>Groq, Google Gemini et Cloudflare sont gratuits <b>seulement</b> si ton compte n'a aucun moyen de paiement enregistré (ou reste dans l'offre gratuite).</p><p>ORIA <b>ne peut pas le vérifier</b>. Si une carte, des crédits ou un abonnement sont enregistrés, ces usages peuvent être facturés.</p>`,{yes:'J\'ai compris, activer'});if(!ok){e.target.checked=false;return}}
  setRoute({acceptAccount:e.target.checked});renderRouteBox();renderImgOpts();renderVoice();if($('#v-home').classList.contains('on'))renderHome()};
function renderBudget(){const b=Number(store.get('budget',0))||0;$('#budgetIn').value=b||'';$('#budgetInfo').textContent=`Estimé ce mois-ci par ORIA : ${money(monthSpend())}${b?' sur '+money(b):''}. ⚠️ Indicatif : calculé sur cet appareil à partir des tarifs publics, il ne bloque pas la facturation du fournisseur.`}
$('#budgetSave').onclick=()=>{const v=Math.max(0,Number($('#budgetIn').value)||0);store.set('budget',v);renderBudget();toast(v?'Budget indicatif : '+money(v)+' / mois':'Budget désactivé')};
function renderProviders(){
  $('.pv')&&document.querySelectorAll('.pv').forEach(e=>e.textContent=PROV_VERIFIED);
  renderRouteBox();renderBudget();
  seg($('#provTabs'),[['list','🔌 Fournisseurs'],['dash','📊 Tableau de bord'],['order','↕️ Priorité']],provTab,v=>{provTab=v;renderProviders()});
  $('#provList').hidden=provTab!=='list';$('#provDash').hidden=provTab!=='dash';$('#provOrderCard').hidden=provTab!=='order';
  const ak=$('#agnesKeys');document.body.appendChild(ak);ak.hidden=true;
  if(provTab==='list'){
    const cfgd=PROVIDERS.filter(p=>hasCreds(p.id)),rest=PROVIDERS.filter(p=>!hasCreds(p.id));
    $('#provList').innerHTML=(cfgd.length?'<h3 class="ph3">Configurés</h3>'+cfgd.map(provCard).join(''):'')+'<h3 class="ph3">'+(cfgd.length?'À ajouter':'Choisis un ou deux fournisseurs pour commencer')+'</h3>'+(cfgd.length?'':'<p class="hint">Conseil débutant : <b>Groq</b>, <b>Google Gemini</b> ou <b>OpenRouter</b> pour discuter gratuitement, <b>Agnès</b> pour images et vidéos (offres gratuites temporaires).</p>')+rest.map(provCard).join('');
    const slot=$('#provList [data-slot="agnes"]');if(slot){slot.appendChild(ak);ak.hidden=false}
  }
  if(provTab==='dash')renderDash();
  if(provTab==='order')renderOrder();
  renderKeys();
}
$('#provList').addEventListener('click',async e=>{
  const card=e.target.closest('.pcard');if(!card)return;const pid=card.dataset.pid,p=PROV[pid];
  const eye=e.target.closest('[data-eye]');if(eye){const i=eye.parentElement.querySelector('input');i.type=i.type==='password'?'text':'password';return}
  const b=e.target.closest('[data-pa]');if(!b)return;const a=b.dataset.pa;
  if(a==='toggle'){provOpen=provOpen===pid?null:pid;store.set('provOpen',provOpen);renderProviders();return}
  if(a==='edit'){provEdit.add(pid);renderProviders();return}
  if(a==='save'){
    if(Vault.locked()){toast('Déverrouille d\'abord tes clés',1);return unlockFlow()}
    const c=Object.assign({},pcfg(pid));
    card.querySelectorAll('[data-f]').forEach(i=>{const k=i.dataset.f;if(i.type==='checkbox'){c[k]=i.checked;return}const v=i.value.trim();if(v||!['key','gwtok'].includes(k))c[k]=v});
    const pl=card.querySelector(`input[name="plan-${pid}"]:checked`);if(pl)c.plan=pl.value;
    if(!c.key)return toast('Colle ta clé '+p.name+' avant d\'enregistrer',1);
    if(/\s/.test(c.key))return toast('La clé contient un espace : vérifie le copier-coller',1);
    if(p.plan&&!c.plan)return toast('Réponds à la question « Ton compte est-il gratuit ? »',1);
    if(pid==='cloudflare'&&!/^[a-f0-9]{32}$/i.test(c.account||''))return toast('L\'Account ID Cloudflare fait 32 caractères (lettres a-f et chiffres)',1);
    if(c.gw&&!/^https:\/\//.test(c.gw))return toast('L\'adresse de la passerelle doit commencer par https://',1);
    // Une même clé ne doit jamais servir à deux fournisseurs
    const dup=Object.entries(PCFG).find(([id,x])=>id!==pid&&x&&x.key===c.key);if(dup)return toast('Cette clé est déjà enregistrée pour '+PROV[dup[0]].name+' : chaque fournisseur a sa propre clé.',1);
    c.saved=Date.now();PCFG[pid]=c;await saveProvCfg();provEdit.delete(pid);
    toast(p.name+' enregistré ✓');renderProviders();renderAllAfterKeys();
    if(!['none','chat'].includes(p.test.path)&&reachable(pid)){doTest(pid);return}
    if(p.test.path==='none'){toast(p.name+' enregistré ✓ — '+p.name+' ne propose pas de test gratuit : la clé sera vérifiée à ta première création (coût affiché avant).');return}
    if(p.test.path!=='none'&&reachable(pid)&&await confirmBox('Tester la connexion ?',p.test.path==='chat'?'<p>Ce fournisseur n\'a pas de test sans génération : le test envoie un message très court (« OK ») au modèle gratuit '+esc(p.models.chat[0].label)+'.</p>':'<p>Le test vérifie ta clé sans lancer de génération (liste des modèles ou état de la clé).</p>',{yes:'Tester maintenant',no:'Plus tard'}))doTest(pid);
    return;
  }
  if(a==='test'){doTest(pid);return}
  if(a==='del'){
    const live=JOBS.filter(j=>(j.prov||'agnes')===pid&&['queued','processing'].includes(j.status)).length;
    if(!await confirmBox('Supprimer '+p.name+' ?',`<p>La clé et les réglages de ${esc(p.name)} seront effacés de cet appareil. Tes créations restent dans la galerie.</p>${live?`<p class="hint" style="color:var(--warn)">⚠️ ${live} vidéo(s) en cours chez ${esc(p.name)} ne pourront plus être suivies.</p>`:''}`,{yes:'Supprimer',danger:true}))return;
    delete PCFG[pid];await saveProvCfg();const st=store.get('provTest',{});delete st[pid];store.set('provTest',st);
    toast(p.name+' supprimé');renderProviders();renderAllAfterKeys();
  }
});
async function doTest(pid){
  const card=$(`.pcard[data-pid="${pid}"]`);const b=card&&card.querySelector('[data-pa="test"]');if(b){b.disabled=true;b.textContent='Test en cours…'}
  const r=await testProvider(pid);
  toast((r.ok?'✓ ':r.ok===null?'ℹ️ ':'⚠️ ')+PROV[pid].name+' : '+r.msg,r.ok===false);
  renderProviders();
}
function ago(t){if(!t)return 'jamais';const s=(Date.now()-t)/1000;return s<60?'à l\'instant':s<3600?Math.round(s/60)+' min':s<86400?Math.round(s/3600)+' h':fmtDate(t)}
function renderDash(){
  const U=usage(),T=store.get('provTest',{});
  const rows=PROVIDERS.map(p=>{const u=U[p.id]||{},t=T[p.id],st=provStatus(p.id);const q=(t&&t.quota)||u.quota;
    let qs='Information non disponible';
    if(q&&q.label==='Usage réel (OpenRouter)')qs=`Usage du jour : ${q.usageDaily!=null?money(q.usageDaily)+' (crédits)':'—'} · Plafond restant de la clé : ${q.limitRemaining==null?'aucun plafond':money(q.limitRemaining)}${q.isFreeTier?' · compte sans achat':''}`;
    else if(q&&q.remaining!=null)qs=`${q.remaining}${q.limit?' / '+q.limit:''} ${q.label}`;
    const models=(t&&t.models&&t.models.length)||Object.values(p.models).flat().length;
    return `<div class="drow ${hasCreds(p.id)?'':'dim'}"><div class="dh"><span class="plogo sm${p.logo?' svg':''}" style="--pc:${p.color}">${plogo(p)}</span><b>${esc(p.name)}</b><span class="sdot s-${st.cls}"></span><small>${esc(st.txt)}</small></div>
      <div class="dg"><span>Modèles</span><b>${models}${t&&t.models?' (liste réelle)':' (catalogue)'}</b><span>Dernière utilisation</span><b>${esc(ago(u.last))}${u.lastModel&&u.lastModel!=='test'?' · '+esc(u.lastModel):''}</b>
      <span>Appels / erreurs</span><b>${u.calls||0} / ${u.errors||0}</b><span>Dernière erreur</span><b class="${u.lastErr?'err':''}">${u.lastErr?esc(u.lastErr.msg)+' ('+esc(ago(u.lastErr.t))+')':'aucune'}</b>
      <span>Consommation estimée</span><b>${u.usd?money(u.month===monthKey()?u.monthUsd||0:0)+' ce mois · '+money(u.usd)+' au total':'0 $ ou non calculable'}</b>
      <span>Quota restant</span><b>${esc(qs)}</b><span>Coûts connus</span><b class="small">${esc(p.pricing)}</b></div></div>`}).join('');
  const gl=store.get('genlog',[]).slice(0,25);
  $('#provDash').innerHTML=`<div class="card"><div class="dsum"><div><b>${PROVIDERS.filter(p=>hasCreds(p.id)).length}</b><small>configurés</small></div><div><b>${PROVIDERS.filter(p=>!hasCreds(p.id)).length}</b><small>non configurés</small></div><div><b>${money(monthSpend())}</b><small>estimé ce mois</small></div></div>
    <p class="hint">Les consommations sont des <b>estimations</b> d'ORIA (tarifs publics × usage mesuré sur cet appareil). Les quotas ne s'affichent que si le fournisseur les communique réellement (OpenRouter, en-têtes Groq) ; sinon « Information non disponible ».</p></div>
    ${rows}
    <div class="card"><label class="l">Historique des générations (images, vidéos, voix)</label>${gl.length?`<div class="glog">${gl.map(g=>`<div><span>${fmtDate(g.t)}</span><b>${esc(g.kind)}</b><span>${esc((PROV[g.prov]||{}).name||g.prov)} · ${esc(g.model||'')}</span><span>${esc(g.status||'')}${g.usd?' · ≈ '+money(g.usd):''}${g.ids&&g.ids.length?' · id '+esc(String(g.ids[0]).slice(0,18)):''}${g.err?' · '+esc(g.err):''}</span></div>`).join('')}</div>`:'<p class="hint">Aucune génération pour l\'instant.</p>'}</div>`;
}
function renderOrder(){
  const R=routeCfg();
  $('#provOrder').innerHTML=R.order.map((id,i)=>{const p=PROV[id];return `<div class="orow ${hasCreds(id)?'':'dim'}"><span class="plogo sm${p.logo?' svg':''}" style="--pc:${p.color}">${plogo(p)}</span><b>${i+1}. ${esc(p.name)}</b><small>${hasCreds(id)?'':'non configuré'}</small><button class="mini" data-o="up" data-i="${i}" type="button" aria-label="Monter" ${i?'':'disabled'}>▲</button><button class="mini" data-o="down" data-i="${i}" type="button" aria-label="Descendre" ${i<R.order.length-1?'':'disabled'}>▼</button></div>`}).join('');
}
$('#provOrder').onclick=e=>{const b=e.target.closest('[data-o]');if(!b)return;const R=routeCfg();const i=+b.dataset.i,j=b.dataset.o==='up'?i-1:i+1;[R.order[i],R.order[j]]=[R.order[j],R.order[i]];setRoute({order:R.order});renderOrder()};
function renderAllAfterKeys(){renderKeys();renderImgOpts();renderVideoModels();renderVideoOpts();renderVoice();if($('#v-home').classList.contains('on'))renderHome();if(!CHATS.some(c=>c.msgs.length))renderChat()}

/* ================= ASSISTANT DE PREMIÈRE CONFIGURATION ================= */
async function wizard(){
  const n=userName();
  const ok=await sheet({title:'Bienvenue dans '+BRAND+' 3.4',yes:'Commencer',no:'Plus tard',html:`<p>ORIA fonctionne avec <b>tes propres clés</b> de fournisseurs IA. L'app est livrée sans aucune clé : chaque personne configure les siennes, sur son appareil.</p>
    <label class="l" for="wzName">Ton prénom (facultatif)</label><input type="text" id="wzName" value="${esc(n)}" maxlength="30" placeholder="Ex : Paul">
    <p class="hint">🟢 Par défaut, l'app est en mode <b>« Gratuit uniquement »</b> : rien de payant ne peut partir sans que tu changes ce réglage.</p>`});
  if(!ok){store.set('wizardDone',true);return}
  const nm=($('#wzName')||{}).value;if(nm!=null){store.set('userName',nm.trim());$('#userName').value=nm.trim()}
  const pick=await sheet({title:'Que veux-tu faire en premier ?',yes:'Continuer',no:'Fermer',html:`<div class="mlist">
    <label class="radio big"><input type="radio" name="wz" value="openrouter" checked> 💬 <b>Discuter gratuitement</b> — OpenRouter (modèles « :free » à 0 $, vérifiés par l'API)</label>
    <label class="radio big"><input type="radio" name="wz" value="groq"> 💬 <b>Très rapide</b> — Groq (gratuit si aucun moyen de paiement : non vérifiable par l'app)</label>
    <label class="radio big"><input type="radio" name="wz" value="gemini"> 💬 <b>Google</b> — Gemini (niveau gratuit selon ton projet : non vérifiable par l'app)</label>
    <label class="radio big"><input type="radio" name="wz" value="agnes"> 🎨🎬 <b>Images et vidéos</b> — Agnès AI (offres gratuites temporaires)</label></div>
    <p class="hint">Tu pourras ajouter d'autres fournisseurs plus tard, un par un.</p>`});
  store.set('wizardDone',true);
  if(!pick)return renderHome();
  const v=(document.querySelector('input[name="wz"]:checked')||{}).value||'openrouter';
  provOpen=v;store.set('provOpen',v);provTab='list';go('providers');
  setTimeout(()=>{const c=$(`.pcard[data-pid="${v}"]`);if(c)c.scrollIntoView({behavior:'smooth',block:'start'})},80);
  toast('Suis l\'aide : « Créer une clé », colle-la, puis « Enregistrer ».');
}
$('#wizardBtn').onclick=wizard;

/* ================= VOIX ET AUDIO ================= */
const TTS_ENGINES=[
  {id:'browser',label:'Voix de l\'appareil (gratuit, hors ligne selon l\'appareil)',pid:null},
  {id:'minimax:speech-2.8-turbo',label:'MiniMax Speech 2.8 Turbo',pid:'minimax',model:'speech-2.8-turbo',perK:0.06},
  {id:'minimax:speech-2.8-hd',label:'MiniMax Speech 2.8 HD',pid:'minimax',model:'speech-2.8-hd',perK:0.10},
  {id:'fal:speech-02-hd',label:'fal.ai · MiniMax Speech 02 HD',pid:'fal',model:'fal-ai/minimax/speech-02-hd',perK:0.10}
];
function renderVoice(){
  const sel=$('#ttsEngine');if(!sel)return;const cur=store.get('ttsEngine','browser');
  sel.innerHTML=TTS_ENGINES.map(e=>{const ok=!e.pid||usable(e.pid);return `<option value="${e.id}" ${ok?'':'disabled'}>${esc(e.label)}${e.pid?' — '+(ok?'payant':'non configuré'):''}</option>`}).join('');
  const e=TTS_ENGINES.find(x=>x.id===cur&&(!x.pid||usable(x.pid)))||TTS_ENGINES[0];sel.value=e.id;
  const vs=$('#ttsVoice');
  if(e.pid){vs.innerHTML=MM_VOICES.map(v=>`<option value="${esc(v[0])}">${esc(v[1])} (${esc(v[0])})</option>`).join('');vs.value=store.get('ttsVoice','French_FemaleAnchor')}
  else{const voices=('speechSynthesis' in window)?speechSynthesis.getVoices().filter(v=>/^fr/i.test(v.lang)):[];vs.innerHTML='<option value="">Voix française par défaut</option>'+voices.map(v=>`<option value="${esc(v.name)}">${esc(v.name)}</option>`).join('')}
  updTtsCost();
  const g=usable('groq');const gs=g?effFree('groq',PROV.groq.models.stt[0]):null;
  $('#sttHint').textContent=g?'Transcription par Groq Whisper Large v3 Turbo — '+FREE_TXT[gs]+' (25 Mo max en offre gratuite).':'Nécessite Groq (offre gratuite possible) : configure-le dans Mes fournisseurs IA.';
}
function updTtsCost(){const e=TTS_ENGINES.find(x=>x.id===$('#ttsEngine').value)||TTS_ENGINES[0];const n=$('#ttsText').value.length;const el=$('#ttsCost');
  if(!e.pid){el.className='costbar free';el.innerHTML='<span>💰 Voix de l\'appareil : gratuit, lecture seulement (pas de fichier)</span><span class="v">0 $</span>';return}
  const c=n*e.perK/1000;el.className='costbar';el.innerHTML=`<span>💰 Payant : ${n} caractère${n>1?'s':''} × ${money(e.perK)} / 1 000</span><span class="v">≈ ${money(c)}</span>`}
$('#ttsEngine').onchange=e=>{store.set('ttsEngine',e.target.value);renderVoice()};
$('#ttsVoice').onchange=e=>store.set('ttsVoice',e.target.value);
$('#ttsText').oninput=updTtsCost;
if('speechSynthesis' in window)speechSynthesis.onvoiceschanged=()=>{if($('#v-voice').classList.contains('on'))renderVoice()};
let ttsBusy=false;
$('#ttsGo').onclick=async()=>{
  if(ttsBusy)return;const text=$('#ttsText').value.trim();if(!text)return toast('Écris le texte à lire',1);
  const e=TTS_ENGINES.find(x=>x.id===$('#ttsEngine').value)||TTS_ENGINES[0];
  if(!e.pid){if(!('speechSynthesis' in window))return toast('Ce navigateur ne sait pas lire à voix haute',1);speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';const vn=$('#ttsVoice').value;const v=speechSynthesis.getVoices().find(x=>x.name===vn);if(v)u.voice=v;speechSynthesis.speak(u);return}
  if(text.length>9000)return toast('Texte trop long (9 000 caractères maximum)',1);
  if(routeCfg().mode==='free')return toast('Mode « Gratuit uniquement » : cette voix est payante. Utilise la voix de l\'appareil ou change de mode.',1);
  const cost=text.length*e.perK/1000;
  if(!await budgetGate(cost,'Cet audio'))return;
  if(!await confirmBox('Créer l\'audio ?',`<p><b>${esc(e.label)}</b> · voix ${esc($('#ttsVoice').value)}</p><div class="costbar"><span>💰 Payant chez ${esc(PROV[e.pid].name)}</span><span class="v">≈ ${money(cost)}</span></div><p class="hint">Un seul envoi, jamais relancé automatiquement.</p>`,{yes:'Créer (payant)'}))return;
  ttsBusy=true;const b=$('#ttsGo');const old=b.innerHTML;b.disabled=true;b.innerHTML='<span class="spin" style="width:18px;height:18px;margin:0;border-width:2px"></span> Création…';
  try{
    const out=e.pid==='minimax'?await ttsMiniMax(text,e.model,$('#ttsVoice').value):await ttsFal(text,$('#ttsVoice').value);
    track(e.pid,e.model,{usd:cost,kind:'tts'});genLog({kind:'voix',prov:e.pid,model:e.model,usd:cost,status:'ok'});
    const it=await save('audio',out,text.slice(0,200),{prov:e.pid,model:e.model});
    const src=itemSrc(it);$('#ttsOut').innerHTML=`<div class="res"><audio src="${safeUrl(src)}" controls style="width:100%"></audio><div class="via">${esc(e.label)}</div><div class="acts"><button class="mini" data-a="dl" type="button">${ic('download')} Télécharger</button><button class="mini" data-a="share" type="button">${ic('share')} Partager</button></div></div>`;
    $('#ttsOut').onclick=ev=>{const x=ev.target.closest('button');if(!x)return;const nm='oria-voix-'+it.id+extOf(it);if(x.dataset.a==='dl')downloadAny(it.blob||src,nm);else shareAny(it.blob||src,nm,'audio/mpeg')};
    toast('Audio créé et gardé dans la Galerie 🎙️');
  }catch(err){track(e.pid,e.model,{ok:false,err:err.message,kind:'tts'});genLog({kind:'voix',prov:e.pid,model:e.model,status:'échec',err:String(redact(err.message)).slice(0,120)});toast(err.message,1)}
  finally{ttsBusy=false;b.disabled=false;b.innerHTML=old}
};
let sttFile=null;
$('#sttIn').onchange=e=>{sttFile=e.target.files[0]||null;e.target.value='';$('#sttTxt').textContent=sttFile?sttFile.name+' ('+fmtBytes(sttFile.size)+')':'Choisir un fichier audio (mp3, m4a, wav, webm…)'};
$('#sttGo').onclick=e=>busy(e.currentTarget,'Transcription…',async()=>{
  if(!sttFile)throw new Error('Choisis d\'abord un fichier audio');
  if(!usable('groq')){go('providers');throw new Error('Configure Groq pour transcrire')}
  const st=effFree('groq',PROV.groq.models.stt[0]);
  if(routeCfg().mode==='free'&&!isFreeNow(st))throw new Error('Mode « Gratuit uniquement » : indique que ton compte Groq est gratuit, ou change de mode.');
  if(st==='free'&&sttFile.size>25*1048576)throw new Error('Fichier trop lourd : 25 Mo maximum en offre gratuite Groq');
  if(!isFreeNow(st)&&!await confirmBox('Transcription payante',`<p>Groq Whisper Turbo : 0,04 $ par heure d'audio (compte payant).</p>`,{yes:'Transcrire'}))return;
  const t=await sttGroq(sttFile);track('groq','whisper-large-v3-turbo',{kind:'stt'});
  $('#sttOut').innerHTML=`<div class="card"><div class="docview">${esc(t)||'<i>(aucun texte détecté)</i>'}</div><div class="via">Groq · whisper-large-v3-turbo</div><div class="acts"><button class="mini" data-a="copy" type="button">${ic('copy')} Copier</button><button class="mini" data-a="doc" type="button">📄 Envoyer vers Documents</button></div></div>`;
  $('#sttOut').onclick=ev=>{const x=ev.target.closest('button');if(!x)return;if(x.dataset.a==='copy')copyText(t);else{$('#docArea').value=t;go('docs')}};
});

/* ================= THÈMES, ANIMATIONS, LANGUE ================= */
const THEMES=[['flashy','🌈 Flashy'],['light','☀️ Clair'],['dark','🌙 Sombre']];
function applyTheme(){const t=store.get('theme','flashy');document.documentElement.dataset.theme=t;const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==='light'?'#f6f4ff':t==='dark'?'#0b0b12':'#140a2e'}
function applyAnim(){const on=store.get('anim',true)&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;document.documentElement.classList.toggle('noanim',!on)}
seg($('#themeSeg'),THEMES,store.get('theme','flashy'),v=>{store.set('theme',v);applyTheme()});
$('#animTgl').checked=store.get('anim',true);$('#animTgl').onchange=e=>{store.set('anim',e.target.checked);applyAnim()};
const I18N={en:{homeSub:'What do you want to create today?',favs:'My favourite modules',allMods:'All modules',customize:'✏️ Customize',navHome:'Home',navImg:'Images',navVid:'Video',navMus:'Music',navGal:'Gallery',navSet:'Settings',look:'Appearance'}};
const I18N_FR={};document.querySelectorAll('[data-i18n]').forEach(e=>I18N_FR[e.dataset.i18n]=e.textContent);
function applyLang(){const L=lang();document.documentElement.lang=L;document.querySelectorAll('[data-i18n]').forEach(e=>{const k=e.dataset.i18n;e.textContent=(L==='en'&&I18N.en[k])||I18N_FR[k]||e.textContent});if($('#v-home').classList.contains('on'))renderHome()}
$('#langSel').value=lang();$('#langSel').onchange=e=>{store.set('lang',e.target.value);applyLang()};

/* ================= COFFRE DE CLÉS (facultatif) ================= */
function renderVault(){
  const m=Vault.mode(),lk=Vault.locked(),legacy=Vault.legacyPlain();
  const st=legacy?`<p class="vst warn">${ic('alert')} <b>Clés héritées en clair</b> (Djo AI 1.0 à 3.0). Elles sont lisibles dans le stockage du navigateur.</p>`
    :m==='pass'?`<p class="vst ok">${ic('lock')} <b>Verrou par code actif</b> : clés chiffrées (AES-GCM 256 bits, code jamais enregistré). ${lk?'Verrouillées en ce moment.':'Déverrouillées en mémoire pour cette session.'}</p>`
    :m==='device'?`<p class="vst ok">${ic('shield')} <b>Protégées par l'appareil</b> : clés chiffrées avec une clé non exportable du navigateur. Rien n'est enregistré en clair.</p>`
    :`<p class="vst">${ic('info')} Aucune clé enregistrée. Elles seront chiffrées automatiquement.</p>`;
  $('#vaultBox').innerHTML=st+`<p class="hint">Ce n'est pas un coffre-fort absolu : une page malveillante publiée à la même adresse (djolivier71-source.github.io) ou une extension de navigateur pourrait utiliser les clés pendant qu'elles sont déverrouillées. Le <b>verrou par code</b> les rend illisibles tant que l'app est verrouillée.</p>
   <div class="mlist">${legacy?`<button class="btn sm" id="vProtect" type="button">${ic('shield')} Protéger mes clés maintenant</button><p class="hint" style="margin:0">Les anciennes versions (Djo AI 1.0 et 2.0) ne pourront plus lire la clé Agnès protégée.</p>`:''}
   ${m!=='pass'?`<button class="btn ${legacy?'ghost':''} sm" id="vOn" type="button">${ic('lock')} Verrouiller mes clés avec un code</button>`:''}
   ${m==='pass'&&lk?`<button class="btn sm" id="vUnlock" type="button">${ic('unlock')} Déverrouiller</button>`:''}
   ${m==='pass'&&!lk?`<button class="btn sm" id="vLockNow" type="button">${ic('lock')} Verrouiller maintenant</button><label class="l mt" for="vAuto">Verrouillage automatique après</label><select id="vAuto"><option value="0">Jamais (seulement à la fermeture)</option><option value="5">5 minutes en arrière-plan</option><option value="15">15 minutes en arrière-plan</option><option value="60">1 heure en arrière-plan</option></select><button class="btn ghost sm" id="vChange" type="button">${ic('key')} Changer le code</button><button class="btn ghost sm" id="vOff" type="button">Retirer le code</button>`:''}</div>
   <p class="hint">Code oublié = clés à ressaisir (tes créations restent). Le code n'est jamais enregistré, ni envoyé.</p>`;
  const b=(id,f)=>{const el=$(id);if(el)el.onclick=f};
  b('#vProtect',async()=>{if(!await confirmBox('Protéger mes clés ?','<p>Tes clés seront chiffrées sur cet appareil et effacées du stockage en clair.</p><p class="hint">Djo AI 1.0 et 2.0 ne pourront plus lire la clé Agnès. Pour revenir en arrière plus tard, ressaisis-la dans l\'ancienne version.</p>',{yes:'Protéger'}))return;try{await Vault.enableDevice();toast('Clés protégées');}catch(e){toast(e.message,1)}renderVault()});
  b('#vOn',async()=>{const pass=await askNewPass();if(!pass)return;await Vault.enable(pass);toast('Clés verrouillées par ton code');renderVault()});
  b('#vUnlock',()=>unlockFlow());
  b('#vLockNow',()=>{lockNow();toast('Clés verrouillées')});
  b('#vChange',async()=>{const pass=await askNewPass();if(!pass)return;const s=Vault.secrets();await Vault.enable(pass);Vault.load(s);await Vault.seal();toast('Code changé')});
  b('#vOff',async()=>{if(!await confirmBox('Retirer le code ?','<p>Les clés resteront chiffrées par l\'appareil, mais ne demanderont plus de code. Une page malveillante de la même adresse pourrait alors les utiliser.</p>',{yes:'Retirer le code',danger:true}))return;await Vault.disable();toast('Code retiré : protection par l\'appareil');renderVault()});
  const va=$('#vAuto');if(va){va.value=String(store.get('autoLock',15));va.onchange=e=>store.set('autoLock',+e.target.value)}
}
async function askNewPass(){
  const ok=await sheet({title:'Choisir un code',yes:'Valider',html:'<label class="l" for="vp1">Code (8 caractères minimum, une phrase est idéale)</label><input type="password" id="vp1" autocomplete="new-password"><label class="l" for="vp2">Confirme le code</label><input type="password" id="vp2" autocomplete="new-password"><p class="hint">Note-le en lieu sûr : il ne peut pas être récupéré.</p>'});
  if(!ok)return null;const a=$('#vp1').value,b=$('#vp2').value;$('#vp1').value='';$('#vp2').value='';
  if(a.length<8){toast('8 caractères minimum',1);return null}if(a!==b){toast('Les deux codes sont différents',1);return null}return a;
}
function lockNow(){if(Vault.lock()){renderVault();renderAllAfterKeys()}}
// Verrouillage automatique après un temps en arrière-plan (verrou par code seulement)
let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();return}const m=Number(store.get('autoLock',15));if(Vault.mode()==='pass'&&!Vault.locked()&&m&&hiddenAt&&Date.now()-hiddenAt>m*60000){lockNow();unlockFlow()}});
async function unlockFlow(){
  if(Vault.mode()==='device'){try{await Vault.unlockDevice();renderAllAfterKeys();return true}catch(e){toast(e.message,1);return false}}
  for(let i=0;i<3;i++){
    const ok=await sheet({title:'Déverrouiller tes clés',yes:'Déverrouiller',no:'Plus tard',html:'<label class="l" for="vpu">Ton code</label><input type="password" id="vpu" autocomplete="current-password"><p class="hint">Sans le code, l\'app fonctionne hors fournisseurs (galerie, musique locale).</p>'});
    if(!ok)return false;
    const pass=$('#vpu').value;$('#vpu').value='';
    try{await Vault.unlock(pass);toast('Clés déverrouillées');renderVault();renderAllAfterKeys();resumeLive();JOBS.filter(j=>j.status==='nokey').forEach(j=>pollJob(j));return true}catch(e){toast(e.message,1)}
  }
  return false;
}

/* ================= EXPORT / IMPORT / RÉINITIALISATION ================= */
const CFG_KEYS=['userName','theme','anim','lang','homeFavs','route','budget','expert','imgEngine','imgRatio','imgSize','vidModel','vidRatio','ttsEngine','ttsVoice','chatVoice'];
$('#exportCfg').onclick=()=>{const o={app:BRAND,version:APP_VERSION,exported:new Date().toISOString(),settings:{},providers:{}};CFG_KEYS.forEach(k=>{const v=store.get(k,undefined);if(v!==undefined)o.settings[k]=v});
  for(const [id,c] of Object.entries(PCFG)){const x={};['plan','keytype','account','gw','useGw'].forEach(k=>{if(c[k]!=null&&c[k]!=='')x[k]=c[k]});o.providers[id]=x}
  saveText(JSON.stringify(o,null,2),'oria-'+EDITION+'-reglages-sans-cles.json','application/json');toast('Réglages exportés (aucune clé incluse)')};
$('#importCfg').onclick=()=>$('#importIn').click();
$('#importIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const o=JSON.parse(await f.text());if(!['Djo AI','ORIA PRO','ORIA EASY'].includes(o.app))throw new Error('Fichier non reconnu');
  if(!await confirmBox('Importer ces réglages ?','<p>Thème, favoris, sélecteur et réglages non secrets seront remplacés. Aucune clé n\'est importée : chacun saisit les siennes.</p>',{yes:'Importer'}))return;
  Object.entries(o.settings||{}).forEach(([k,v])=>{if(CFG_KEYS.includes(k))store.set(k,v)});
  for(const [id,x] of Object.entries(o.providers||{})){if(!PROV[id])continue;PCFG[id]=Object.assign(PCFG[id]||{},{plan:x.plan,keytype:x.keytype,account:x.account,gw:x.gw,useGw:x.useGw})}
  await saveProvCfg();toast('Réglages importés ✓ Rechargement…');setTimeout(()=>location.reload(),900)}catch(err){toast('Import impossible : '+err.message,1)}};
$('#resetAll').onclick=async()=>{
  const ok=await sheet({title:'Réinitialiser '+BRAND+' sur cet appareil ?',danger:true,yes:'Tout réinitialiser',html:`<p>Seront effacés : <b>toutes les clés API</b>, les réglages, les conversations, l'historique et le suivi des vidéos.</p><label class="radio"><input type="checkbox" id="rsGal"> Effacer aussi la galerie (images, vidéos, musiques, voix, documents)</label><p class="hint">Les données d'autres appareils ne sont pas touchées. Pense à exporter ce que tu veux garder.</p><label class="l" for="rsTxt">Tape <b>EFFACER</b> pour confirmer</label><input type="text" id="rsTxt" autocomplete="off">`});
  if(!ok)return;if($('#rsTxt').value.trim().toUpperCase()!=='EFFACER')return toast('Réinitialisation annulée (mot de confirmation absent)',1);
  const gal=$('#rsGal').checked;
  try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith(NS))localStorage.removeItem(k)}}catch(e){}
  VAULT_KEY=null;Vault.wipeMem();try{indexedDB.deleteDatabase(KS_DB())}catch(e){}
  try{sessionStorage.clear()}catch(e){}
  store.set('userName',''); // pas de prénom hérité après une réinitialisation
  if(gal)await dbClear();
  toast('Application réinitialisée');setTimeout(()=>location.reload(),700);
};

/* ================= HORS LIGNE ================= */
function updOnline(){$('#offBadge').hidden=navigator.onLine;if($('#v-home').classList.contains('on'))renderHome()}
window.addEventListener('online',updOnline);window.addEventListener('offline',updOnline);

/* ================= DÉMARRAGE ================= */
async function bootV3(){
  applyTheme();applyAnim();applyLang();paintIcons();
  $('#appVer').textContent=BRAND+' '+APP_VERSION;
  if(EDITION==='easy')setExpert(false);
  // Migration Djo AI → ORIA : rien n'est supprimé ni renommé. Le sélecteur démarre en « Gratuit uniquement ».
  if(!store.get('route',null))setRoute({mode:'free'});
  // Clés protégées par l'appareil : déchiffrement automatique avant tout affichage
  if(Vault.mode()==='device'){try{await Vault.unlockDevice()}catch(e){log('Clés',e.message)}}
  renderKeys();renderImgOpts();renderVideoModels();renderVideoOpts();renderVoice();renderChat();renderVault();
  document.body.dataset.mod='home';renderHome();updOnline();
  if(Vault.mode()==='pass'&&!VAULT_KEY)await unlockFlow();
  renderAllAfterKeys();
  restoreJobs();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeLive()});
  let qv=new URLSearchParams(location.search).get('v');if(qv==='music')qv='caric';if(qv&&MODULES.find(m=>m.id===qv))openModule(qv);else if(qv&&$('#v-'+qv))go(qv);
  if(typeof editionBoot==='function'){await editionBoot();}
  else if(!store.get('wizardDone',false)&&!PROVIDERS.some(p=>hasCreds(p.id))&&!Vault.on())setTimeout(wizard,500);
  else{if(!store.get('wizardDone',false))store.set('wizardDone',true);if(Vault.legacyPlain()&&!store.get('protectAsked',false))setTimeout(askProtect,600)}
  log(BRAND+' '+APP_VERSION+' prêt');
}
// Mise à jour depuis Djo AI : proposer (sans l'imposer) de chiffrer les clés héritées en clair
async function askProtect(){
  store.set('protectAsked',true);
  const ok=await sheet({title:'Protéger tes clés ?',yes:'Protéger maintenant',no:'Plus tard',html:`<p>${esc(BRAND)} a trouvé des clés enregistrées <b>en clair</b> par Djo AI.</p><p>Recommandé : les chiffrer sur cet appareil. Rien d'autre n'est modifié.</p><p class="hint">Les anciennes versions (Djo AI 1.0 et 2.0) ne pourront plus lire la clé Agnès protégée. Tu peux aussi le faire plus tard dans Réglages → Sécurité des clés.</p>`});
  if(!ok)return;try{await Vault.enableDevice();toast('Clés protégées');renderVault()}catch(e){toast(e.message,1)}
}
// Démarrage après le chargement de tous les scripts (docs.js, et easy.js pour ORIA EASY)
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bootV3);else bootV3();
