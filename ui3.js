/* Djo AI 3.0 Color Edition : accueil, fournisseurs, tableau de bord, voix, documents, thèmes, démarrage. */
'use strict';

/* ================= MODULES ET ACCUEIL ================= */
const MODULES=[
  {id:'chat',view:'chat',ic:'💬',fr:'Chat IA',en:'AI Chat',d:'Discuter, poser des questions',c:'chat'},
  {id:'image',view:'image',ic:'🎨',fr:'Images',en:'Images',d:'Créer des images',c:'image'},
  {id:'video',view:'video',ic:'🎬',fr:'Vidéo',en:'Video',d:'Texte ou image → vidéo',c:'video'},
  {id:'music',view:'music',ic:'🎵',fr:'Musique',en:'Music',d:'Composer un morceau',c:'music'},
  {id:'retouch',view:'image',ic:'🪄',fr:'Retouche photo',en:'Photo edit',d:'Transformer une photo',c:'retouch'},
  {id:'voice',view:'voice',ic:'🎙️',fr:'Voix et audio',en:'Voice & audio',d:'Lire un texte, transcrire',c:'voice'},
  {id:'docs',view:'docs',ic:'📄',fr:'Documents',en:'Documents',d:'Résumer, traduire, corriger',c:'docs'},
  {id:'gallery',view:'gallery',ic:'🗂️',fr:'Galerie',en:'Gallery',d:'Toutes tes créations',c:'gallery'},
  {id:'providers',view:'providers',ic:'🔌',fr:'Mes fournisseurs IA',en:'My AI providers',d:'Clés, modèles, coûts',c:'tools'},
  {id:'settings',view:'settings',ic:'⚙️',fr:'Réglages',en:'Settings',d:'Thème, sécurité, stockage',c:'tools'}
];
const lang=()=>store.get('lang','fr');
const modLabel=m=>lang()==='en'?m.en:m.fr;
let homeEditing=false;
function homeFavs(){const f=store.get('homeFavs',null);return Array.isArray(f)?f.filter(id=>MODULES.find(m=>m.id===id)):['chat','image','video','music']}
function tile(m,fav){return `<button type="button" class="tile c-${m.c}" data-mod="${m.id}"><span class="ti">${m.ic}</span><b>${esc(modLabel(m))}</b><small>${esc(m.d)}</small>${homeEditing?`<span class="star" aria-label="Favori">${fav?'★':'☆'}</span>`:''}</button>`}
function renderHome(){
  const n=userName();const h=new Date().getHours();
  $('#homeHello').textContent=(lang()==='en'?(h<18?'Hello':'Good evening'):(h<18?'Bonjour':'Bonsoir'))+(n?' '+n:'')+' 👋';
  const favs=homeFavs();
  $('#homeFav').innerHTML=favs.map(id=>tile(MODULES.find(m=>m.id===id),true)).join('')||'<p class="hint">Aucun favori : appuie sur « Personnaliser ».</p>';
  $('#homeAll').innerHTML=MODULES.filter(m=>homeEditing||!favs.includes(m.id)).map(m=>tile(m,favs.includes(m.id))).join('');
  $('#homeEdit').textContent=homeEditing?'✓ Terminé':(lang()==='en'?'✏️ Customize':'✏️ Personnaliser');
  const np=PROVIDERS.filter(p=>hasCreds(p.id));const R=routeCfg();
  const live=JOBS.filter(j=>['submitting','queued','processing','downloading'].includes(j.status)).length;
  $('#homeStatus').innerHTML=`<span class="pill ${np.length?'ok':'warn'}" data-go="providers">🔌 ${np.length?np.length+' fournisseur'+(np.length>1?'s':''):'Aucun fournisseur'}</span><span class="pill" data-go="providers">${esc((ROUTE_MODES.find(x=>x[0]===R.mode)||[])[1]||'')}</span>${live?`<span class="pill busy" data-go="video">🎬 ${live} vidéo(s) en cours</span>`:''}${!navigator.onLine?'<span class="pill warn">📴 Hors ligne : les fonctions IA ont besoin d\'Internet</span>':''}${Vault.locked()?'<span class="pill warn" id="homeUnlock">🔒 Clés verrouillées</span>':''}`;
  const u=$('#homeUnlock');if(u)u.onclick=()=>unlockFlow();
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
  if(u.lastErr&&u.last&&u.lastErr.t===u.last)return {cls:'warn',txt:'Dernier appel en erreur'};
  if(t&&t.ok)return {cls:'ok',txt:'Connecté (testé)'};
  return {cls:'mid',txt:'Configuré, non testé'};
}
function freeSummary(p){
  const all=Object.values(p.models).flat();const st=all.map(m=>effFree(p.id,m));
  if(st.some(s=>s==='free'))return ['free','Modèles gratuits disponibles'];
  if(st.some(s=>s==='trial'))return ['trial','Gratuit temporairement'];
  if(all.some(m=>m.free==='tier')&&!pcfg(p.id).plan)return ['unknown','Indique si ton compte est gratuit'];
  if(st.every(s=>s==='paid'))return ['paid','Payant'];
  return ['unknown','Tarif non confirmé'];
}
const CAP_TXT={chat:'💬 Chat',vision:'👁️ Vision',image:'🎨 Images',video:'🎬 Vidéo',tts:'🔊 Voix',stt:'📝 Transcription'};
function fieldHtml(p,f,c,locked){
  const v=c[f.k]||'';
  if(f.type==='select')return `<label class="l">${esc(f.label)}</label><select data-f="${f.k}" ${locked?'disabled':''}>${f.options.map(o=>`<option value="${esc(o[0])}" ${v===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
  const shown=locked&&f.secret&&v?'•••• '+v.slice(-4)+' (enregistrée)':v;
  return `<label class="l">${esc(f.label)}</label><div class="row keyin" style="gap:6px"><input type="${f.secret?'password':'text'}" data-f="${f.k}" value="${locked&&f.secret?'':esc(v)}" placeholder="${esc(locked&&f.secret&&v?shown:f.ph||'')}" autocomplete="off" spellcheck="false" ${locked?'disabled':''} aria-label="${esc(f.label)}">${f.secret?`<button class="mini eye" type="button" data-eye="1" aria-label="Afficher ou masquer" ${locked?'disabled':''}>👁️</button>`:''}</div>`;
}
function provCard(p){
  const c=pcfg(p.id),st=provStatus(p.id),fs=freeSummary(p),t=store.get('provTest',{})[p.id];
  const open=provOpen===p.id;const cfg=hasCreds(p.id);const locked=cfg&&!provEdit.has(p.id)&&!p.multiKey;
  const models=Object.entries(p.models).map(([cap,arr])=>arr.map(m=>{const s=effFree(p.id,m);return `<li><span class="fdot f-${s}"></span><code>${esc(m.id)}</code> <small>${esc(CAP_TXT[cap]||cap)} · ${esc(FREE_TXT[s])}${m.in!=null?` · ${money(m.in)}/${money(m.out)} par M jetons`:''}</small></li>`}).join('')).join('');
  const live=t&&t.models&&t.models.length?`<details class="mt"><summary>Modèles accessibles avec ta clé (${t.models.length}, liste réelle du ${fmtDate(t.t)})</summary><div class="mlive">${t.models.slice(0,120).map(x=>`<code>${esc(x)}</code>`).join(' ')}</div></details>`:'';
  let body='';
  if(open){
    body=`<div class="pbody">
      <p class="hint" style="color:var(--txt)">${esc(p.help)}</p>
      <div class="caps">${p.caps.map(x=>`<span class="chip sm">${CAP_TXT[x]}</span>`).join('')}${p.cors==='gateway'?'<span class="chip sm warn">🛡️ Passerelle requise (CORS)</span>':'<span class="chip sm">🌐 Appel direct possible</span>'}</div>
      ${p.multiKey?'<div data-slot="agnes"></div>':`<div class="pfields">${(p.fields||[]).map(f=>fieldHtml(p,f,c,locked)).join('')}
      ${p.plan?`<fieldset class="plan" ${locked?'disabled':''}><legend>${esc(PLAN_Q.q)}</legend>${PLAN_Q.o.map(o=>`<label class="radio"><input type="radio" name="plan-${p.id}" value="${o[0]}" ${c.plan===o[0]?'checked':''}> ${esc(o[1])}</label>`).join('')}<p class="hint">Obligatoire : sans réponse, l'app considère le tarif comme non confirmé et ne l'utilise pas en mode « Gratuit uniquement ».</p></fieldset>`:''}
      ${p.cors==='gateway'||p.id==='fal'?`<details ${p.cors==='gateway'?'open':''} class="gwbox"><summary>🛡️ Passerelle personnelle ${p.cors==='gateway'?'(obligatoire pour ce fournisseur)':'(facultative, recommandée par fal.ai)'}</summary>
        <p class="hint">Petite fonction que TU déploies (modèle fourni dans le pack : « passerelle-cloudflare-worker.js »). Elle relaie uniquement vers ce fournisseur, refuse les autres sites et exige ton jeton de passerelle : ce n'est pas un proxy public.</p>
        ${fieldHtml(p,{k:'gw',label:'Adresse de ta passerelle',ph:'https://djo-passerelle.ton-compte.workers.dev'},c,locked)}
        ${fieldHtml(p,{k:'gwtok',label:'Jeton de ta passerelle',ph:'Jeton secret choisi au déploiement',secret:true},c,locked)}
        ${p.id==='fal'?`<label class="radio"><input type="checkbox" data-f="useGw" ${c.useGw?'checked':''} ${locked?'disabled':''}> Passer par ma passerelle pour fal.ai</label>`:''}
      </details>`:''}
      </div>
      <div class="acts">${locked?`<button class="mini" data-pa="edit" type="button">✏️ Modifier</button>`:`<button class="btn sm" data-pa="save" type="button">💾 Enregistrer</button>`}
        <button class="mini" data-pa="test" type="button" ${cfg?'':'disabled'}>🔌 Tester la connexion</button>
        ${cfg?`<button class="mini" data-pa="del" type="button" style="color:var(--err)">🗑️ Supprimer</button>`:''}</div>`}
      <div class="links"><a href="${esc(p.keyUrl)}" target="_blank" rel="noopener">🔑 Créer une clé (site officiel)</a> · <a href="${esc(p.docUrl)}" target="_blank" rel="noopener">📘 Documentation officielle</a></div>
      ${t?`<p class="hint ${t.ok===false?'err':''}">Dernier test : ${esc(t.msg)} (${fmtDate(t.t)})</p>`:''}
      <div class="pinfo"><b>Modèles intégrés</b><ul class="mods">${models}</ul>${live}
      <b>Limites gratuites connues</b><p>${esc(p.limits)}</p><b>Tarifs</b><p>${esc(p.pricing)}</p><p class="hint">Vérifié le ${PROV_VERIFIED} dans la documentation officielle. Les conditions peuvent changer.</p></div>
    </div>`;
  }
  return `<div class="pcard ${open?'open':''}" data-pid="${p.id}" style="--pc:${p.color}">
    <button class="phead" type="button" data-pa="toggle" aria-expanded="${open}"><span class="plogo">${esc(p.short)}</span><span class="pname"><b>${esc(p.name)}</b><small><span class="sdot s-${st.cls}"></span>${esc(st.txt)} · <span class="ftag f-${fs[0]}">${esc(fs[1])}</span></small></span><span class="chev">${open?'▲':'▼'}</span></button>${body}</div>`;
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
  $('#autoFree').checked=R.autoFreeFallback;
  const H={free:'Seuls les modèles dont la gratuité est confirmée sont utilisés. Tout le reste est bloqué.',auto:'Les modèles gratuits d\'abord. Un modèle payant n\'est utilisé qu\'après ta confirmation.',fast:'Les modèles les plus rapides d\'abord (gratuits en priorité). Confirmation avant tout modèle payant.',quality:'Les modèles les plus performants d\'abord (gratuits en priorité). Confirmation avant tout modèle payant.',provider:'Uniquement le fournisseur choisi.',model:'Uniquement le modèle choisi.'};
  const c=candidates('chat')[0];
  $('#routeHint').innerHTML=esc(H[R.mode])+'<br>'+(c?'➡️ Utilisé maintenant : <b>'+esc(routeLabel(c))+'</b> ('+esc(FREE_TXT[c.st])+')':'⚠️ Aucun modèle de conversation disponible avec ce réglage.');
}
$('#autoFree').onchange=e=>setRoute({autoFreeFallback:e.target.checked});
function renderBudget(){const b=Number(store.get('budget',0))||0;$('#budgetIn').value=b||'';$('#budgetInfo').textContent=`Estimé ce mois-ci par Djo AI : ${money(monthSpend())}${b?' sur '+money(b):''}. ⚠️ Indicatif : calculé sur cet appareil à partir des tarifs publics, il ne bloque pas la facturation du fournisseur.`}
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
    if(p.test.path!=='none'&&reachable(pid)&&await confirmBox('Tester la connexion ?','<p>Le test vérifie ta clé sans lancer de génération (liste des modèles).</p>',{yes:'Tester maintenant',no:'Plus tard'}))doTest(pid);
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
    return `<div class="drow ${hasCreds(p.id)?'':'dim'}"><div class="dh"><span class="plogo sm" style="--pc:${p.color}">${esc(p.short)}</span><b>${esc(p.name)}</b><span class="sdot s-${st.cls}"></span><small>${esc(st.txt)}</small></div>
      <div class="dg"><span>Modèles</span><b>${models}${t&&t.models?' (liste réelle)':' (catalogue)'}</b><span>Dernière utilisation</span><b>${esc(ago(u.last))}${u.lastModel&&u.lastModel!=='test'?' · '+esc(u.lastModel):''}</b>
      <span>Appels / erreurs</span><b>${u.calls||0} / ${u.errors||0}</b><span>Dernière erreur</span><b class="${u.lastErr?'err':''}">${u.lastErr?esc(u.lastErr.msg)+' ('+esc(ago(u.lastErr.t))+')':'aucune'}</b>
      <span>Consommation estimée</span><b>${u.usd?money(u.month===monthKey()?u.monthUsd||0:0)+' ce mois · '+money(u.usd)+' au total':'0 $ ou non calculable'}</b>
      <span>Quota restant</span><b>${esc(qs)}</b><span>Coûts connus</span><b class="small">${esc(p.pricing)}</b></div></div>`}).join('');
  const gl=store.get('genlog',[]).slice(0,25);
  $('#provDash').innerHTML=`<div class="card"><div class="dsum"><div><b>${PROVIDERS.filter(p=>hasCreds(p.id)).length}</b><small>configurés</small></div><div><b>${PROVIDERS.filter(p=>!hasCreds(p.id)).length}</b><small>non configurés</small></div><div><b>${money(monthSpend())}</b><small>estimé ce mois</small></div></div>
    <p class="hint">Les consommations sont des <b>estimations</b> de Djo AI (tarifs publics × usage mesuré sur cet appareil). Les quotas ne s'affichent que si le fournisseur les communique réellement (OpenRouter, en-têtes Groq) ; sinon « Information non disponible ».</p></div>
    ${rows}
    <div class="card"><label class="l">Historique des générations (images, vidéos, voix)</label>${gl.length?`<div class="glog">${gl.map(g=>`<div><span>${fmtDate(g.t)}</span><b>${esc(g.kind)}</b><span>${esc((PROV[g.prov]||{}).name||g.prov)} · ${esc(g.model||'')}</span><span>${esc(g.status||'')}${g.usd?' · ≈ '+money(g.usd):''}${g.ids&&g.ids.length?' · id '+esc(String(g.ids[0]).slice(0,18)):''}${g.err?' · '+esc(g.err):''}</span></div>`).join('')}</div>`:'<p class="hint">Aucune génération pour l\'instant.</p>'}</div>`;
}
function renderOrder(){
  const R=routeCfg();
  $('#provOrder').innerHTML=R.order.map((id,i)=>{const p=PROV[id];return `<div class="orow ${hasCreds(id)?'':'dim'}"><span class="plogo sm" style="--pc:${p.color}">${esc(p.short)}</span><b>${i+1}. ${esc(p.name)}</b><small>${hasCreds(id)?'':'non configuré'}</small><button class="mini" data-o="up" data-i="${i}" type="button" aria-label="Monter" ${i?'':'disabled'}>▲</button><button class="mini" data-o="down" data-i="${i}" type="button" aria-label="Descendre" ${i<R.order.length-1?'':'disabled'}>▼</button></div>`}).join('');
}
$('#provOrder').onclick=e=>{const b=e.target.closest('[data-o]');if(!b)return;const R=routeCfg();const i=+b.dataset.i,j=b.dataset.o==='up'?i-1:i+1;[R.order[i],R.order[j]]=[R.order[j],R.order[i]];setRoute({order:R.order});renderOrder()};
function renderAllAfterKeys(){renderKeys();renderImgOpts();renderVideoModels();renderVideoOpts();renderVoice();if($('#v-home').classList.contains('on'))renderHome();if(!CHATS.some(c=>c.msgs.length))renderChat()}

/* ================= ASSISTANT DE PREMIÈRE CONFIGURATION ================= */
async function wizard(){
  const n=userName();
  const ok=await sheet({title:'Bienvenue dans Djo AI 3.0 👋',yes:'Commencer',no:'Plus tard',html:`<p>Djo AI fonctionne avec <b>tes propres clés</b> de fournisseurs IA. L'app est livrée sans aucune clé : chaque personne configure les siennes, sur son appareil.</p>
    <label class="l" for="wzName">Ton prénom (facultatif)</label><input type="text" id="wzName" value="${esc(n)}" maxlength="30" placeholder="Ex : Paul">
    <p class="hint">🟢 Par défaut, l'app est en mode <b>« Gratuit uniquement »</b> : rien de payant ne peut partir sans que tu changes ce réglage.</p>`});
  if(!ok){store.set('wizardDone',true);return}
  const nm=($('#wzName')||{}).value;if(nm!=null){store.set('userName',nm.trim());$('#userName').value=nm.trim()}
  const pick=await sheet({title:'Que veux-tu faire en premier ?',yes:'Continuer',no:'Fermer',html:`<div class="mlist">
    <label class="radio big"><input type="radio" name="wz" value="groq" checked> 💬 <b>Discuter gratuitement</b> — Groq (très rapide, sans carte bancaire)</label>
    <label class="radio big"><input type="radio" name="wz" value="gemini"> 💬 <b>Discuter avec Google</b> — Gemini (niveau gratuit)</label>
    <label class="radio big"><input type="radio" name="wz" value="openrouter"> 💬 <b>Plein de modèles gratuits</b> — OpenRouter (modèles « :free »)</label>
    <label class="radio big"><input type="radio" name="wz" value="agnes"> 🎨🎬 <b>Images et vidéos</b> — Agnès AI (offres gratuites temporaires)</label></div>
    <p class="hint">Tu pourras ajouter d'autres fournisseurs plus tard, un par un.</p>`});
  store.set('wizardDone',true);
  if(!pick)return renderHome();
  const v=(document.querySelector('input[name="wz"]:checked')||{}).value||'groq';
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
    const src=itemSrc(it);$('#ttsOut').innerHTML=`<div class="res"><audio src="${safeUrl(src)}" controls style="width:100%"></audio><div class="via">${esc(e.label)}</div><div class="acts"><button class="mini" data-a="dl" type="button">⬇️ Télécharger</button><button class="mini" data-a="share" type="button">📤 Partager</button></div></div>`;
    $('#ttsOut').onclick=ev=>{const x=ev.target.closest('button');if(!x)return;const nm='djo-ai-voix-'+it.id+extOf(it);if(x.dataset.a==='dl')downloadAny(it.blob||src,nm);else shareAny(it.blob||src,nm,'audio/mpeg')};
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
  $('#sttOut').innerHTML=`<div class="card"><div class="docview">${esc(t)||'<i>(aucun texte détecté)</i>'}</div><div class="via">Groq · whisper-large-v3-turbo</div><div class="acts"><button class="mini" data-a="copy" type="button">📋 Copier</button><button class="mini" data-a="doc" type="button">📄 Envoyer vers Documents</button></div></div>`;
  $('#sttOut').onclick=ev=>{const x=ev.target.closest('button');if(!x)return;if(x.dataset.a==='copy')copyText(t);else{$('#docArea').value=t;go('docs')}};
});

/* ================= DOCUMENTS ================= */
const DOC_ACTS=[['sum','📝 Résumer'],['keys','📌 Points clés'],['tr','🌍 Traduire'],['fix','✅ Corriger'],['qa','❓ Poser une question'],['simple','🧒 Expliquer simplement']];
let docAct='sum',docName='';
chips($('#docAct'),DOC_ACTS,'sum',v=>{docAct=v||'sum';updDocQ()});
function updDocQ(){const q=$('#docQ');q.hidden=!['tr','qa'].includes(docAct);q.placeholder=docAct==='tr'?'Langue cible (ex : anglais)':'Ta question sur le document'}
updDocQ();
$('#docIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>5*1048576)return toast('Fichier trop lourd (5 Mo maximum)',1);
  if(/pdf|word|officedocument/i.test(f.type))return toast('PDF et Word ne sont pas lus directement : copie-colle leur texte',1);
  let t=await f.text();if(/html?$/i.test(f.name))t=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  $('#docArea').value=t;docName=f.name;$('#docTxt').textContent=f.name+' ('+fmtBytes(f.size)+')'};
$('#docGo').onclick=e=>busy(e.currentTarget,'Traitement…',async()=>{
  let t=$('#docArea').value.trim();if(!t)throw new Error('Importe un fichier ou colle un texte');
  const cut=t.length>24000;if(cut)t=t.slice(0,24000);
  const q=$('#docQ').value.trim();
  if(['tr','qa'].includes(docAct)&&!q)throw new Error(docAct==='tr'?'Indique la langue cible':'Écris ta question');
  const P={sum:'Résume ce document en français, de façon claire et structurée (titre, 5 à 10 puces, conclusion).',keys:'Liste les points clés de ce document en français, en puces courtes.',tr:'Traduis intégralement ce document en '+q+'. Garde la mise en forme. Réponds uniquement par la traduction.',fix:'Corrige l\'orthographe, la grammaire et la ponctuation de ce texte, sans changer le sens ni le style. Réponds uniquement par le texte corrigé.',qa:'Réponds à la question en t\'appuyant uniquement sur le document. Si la réponse n\'y est pas, dis-le. Question : '+q,simple:'Explique ce document simplement, comme à un enfant de 12 ans, en français.'};
  const out=$('#docOut');out.innerHTML='<div class="card"><div class="docview"><div class="typing"><span></span><span></span><span></span></div></div><div class="via"></div></div>';
  let via='';
  const r=await smartChat([{role:'system',content:'Tu es un assistant de traitement de documents, précis et fidèle au texte.'},{role:'user',content:P[docAct]+'\n\n--- DOCUMENT ---\n'+t}],{max_tokens:3000,temperature:.3,onRoute:c=>{via=routeLabel(c)+' · '+FREE_TXT[c.st];out.querySelector('.via').textContent=via},onDelta:full=>{out.querySelector('.docview').innerHTML=md(full)}});
  const title=(DOC_ACTS.find(a=>a[0]===docAct)||[])[1].replace(/^\S+\s/,'')+(docName?' — '+docName:'');
  out.innerHTML=`<div class="card"><b>${esc(title)}</b>${cut?'<p class="hint" style="color:var(--warn)">⚠️ Document tronqué à 24 000 caractères.</p>':''}<div class="docview">${md(r.text)}</div><div class="via">${esc(via)}${r.usd?' · ≈ '+money(r.usd):''}</div><div class="acts"><button class="mini" data-a="copy" type="button">📋 Copier</button><button class="mini" data-a="md" type="button">⬇️ Exporter (.md)</button><button class="mini" data-a="save" type="button">🗂️ Garder dans la Galerie</button></div></div>`;
  out.onclick=async ev=>{const x=ev.target.closest('button');if(!x)return;const a=x.dataset.a;
    if(a==='copy')copyText(r.text);
    if(a==='md')saveText('# '+title+'\n\n'+r.text,'djo-ai-'+fileSafe(title)+'.md','text/markdown');
    if(a==='save'){await save('doc',new Blob(['# '+title+'\n\n'+r.text],{type:'text/markdown'}),title,{title,prov:r.route.pid,model:r.route.m.id});toast('Gardé dans la Galerie 📄')}};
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
  const on=Vault.on(),lk=Vault.locked();
  $('#vaultBox').innerHTML=`<p class="hint" style="color:var(--txt)">Sans verrou, tes clés sont enregistrées en clair dans le stockage du navigateur de cet appareil. Ce n'est <b>pas un coffre-fort</b> : une autre page du même site (djolivier71-source.github.io), une extension malveillante ou une personne qui utilise ton appareil peut les lire.</p>
    ${on?(lk?'<p>🔒 Clés verrouillées.</p><button class="btn sm" id="vUnlock" type="button">Déverrouiller</button>':'<p>🔒 Verrou actif : tes clés sont chiffrées (AES-GCM) avec ton code. Elles ne sont déchiffrées qu\'en mémoire, à chaque ouverture.</p><button class="btn ghost sm" id="vOff" type="button">Retirer le verrou</button>')
      :'<button class="btn sm" id="vOn" type="button">🔐 Verrouiller mes clés avec un code</button><p class="hint">Le code te sera demandé à chaque ouverture. ⚠️ Code oublié = clés à ressaisir (tes créations restent). L\'ancienne version 2.0 ne pourra plus lire les clés verrouillées.</p>'}`;
  const on1=$('#vOn'),off=$('#vOff'),ul=$('#vUnlock');
  if(on1)on1.onclick=async()=>{const ok=await sheet({title:'Choisir un code',yes:'Verrouiller',html:'<label class="l" for="vp1">Code (8 caractères minimum)</label><input type="password" id="vp1" autocomplete="new-password"><label class="l" for="vp2">Confirme le code</label><input type="password" id="vp2" autocomplete="new-password">'});if(!ok)return;const a=$('#vp1').value,b=$('#vp2').value;if(a.length<8)return toast('8 caractères minimum',1);if(a!==b)return toast('Les deux codes sont différents',1);await Vault.enable(a);toast('Clés verrouillées 🔒');renderVault()};
  if(off)off.onclick=async()=>{if(!await confirmBox('Retirer le verrou ?','<p>Tes clés seront de nouveau enregistrées en clair sur cet appareil.</p>',{yes:'Retirer',danger:true}))return;await Vault.disable();toast('Verrou retiré');renderVault()};
  if(ul)ul.onclick=()=>unlockFlow();
}
async function unlockFlow(){
  for(let i=0;i<3;i++){
    const ok=await sheet({title:'🔒 Déverrouiller tes clés',yes:'Déverrouiller',no:'Plus tard',html:'<label class="l" for="vpu">Ton code</label><input type="password" id="vpu" autocomplete="current-password"><p class="hint">Sans le code, l\'app fonctionne hors fournisseurs (galerie, musique locale).</p>'});
    if(!ok)return false;
    try{await Vault.unlock($('#vpu').value);toast('Clés déverrouillées ✓');renderVault();renderAllAfterKeys();resumeLive();JOBS.filter(j=>j.status==='nokey').forEach(j=>pollJob(j));return true}catch(e){toast(e.message,1)}
  }
  return false;
}

/* ================= EXPORT / IMPORT / RÉINITIALISATION ================= */
const CFG_KEYS=['userName','theme','anim','lang','homeFavs','route','budget','expert','imgEngine','imgRatio','imgSize','vidModel','vidRatio','ttsEngine','ttsVoice','chatVoice'];
$('#exportCfg').onclick=()=>{const o={app:'Djo AI',version:APP_VERSION,exported:new Date().toISOString(),settings:{},providers:{}};CFG_KEYS.forEach(k=>{const v=store.get(k,undefined);if(v!==undefined)o.settings[k]=v});
  for(const [id,c] of Object.entries(PCFG)){const x={};['plan','keytype','account','gw','useGw'].forEach(k=>{if(c[k]!=null&&c[k]!=='')x[k]=c[k]});o.providers[id]=x}
  saveText(JSON.stringify(o,null,2),'djo-ai-reglages-sans-cles.json','application/json');toast('Réglages exportés (aucune clé incluse)')};
$('#importCfg').onclick=()=>$('#importIn').click();
$('#importIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const o=JSON.parse(await f.text());if(o.app!=='Djo AI')throw new Error('Fichier non reconnu');
  if(!await confirmBox('Importer ces réglages ?','<p>Thème, favoris, sélecteur et réglages non secrets seront remplacés. Aucune clé n\'est importée : chacun saisit les siennes.</p>',{yes:'Importer'}))return;
  Object.entries(o.settings||{}).forEach(([k,v])=>{if(CFG_KEYS.includes(k))store.set(k,v)});
  for(const [id,x] of Object.entries(o.providers||{})){if(!PROV[id])continue;PCFG[id]=Object.assign(PCFG[id]||{},{plan:x.plan,keytype:x.keytype,account:x.account,gw:x.gw,useGw:x.useGw})}
  await saveProvCfg();toast('Réglages importés ✓ Rechargement…');setTimeout(()=>location.reload(),900)}catch(err){toast('Import impossible : '+err.message,1)}};
$('#resetAll').onclick=async()=>{
  const ok=await sheet({title:'Réinitialiser Djo AI sur cet appareil ?',danger:true,yes:'Tout réinitialiser',html:`<p>Seront effacés : <b>toutes les clés API</b>, les réglages, les conversations, l'historique et le suivi des vidéos.</p><label class="radio"><input type="checkbox" id="rsGal"> Effacer aussi la galerie (images, vidéos, musiques, voix, documents)</label><p class="hint">Les données d'autres appareils ne sont pas touchées. Pense à exporter ce que tu veux garder.</p><label class="l" for="rsTxt">Tape <b>EFFACER</b> pour confirmer</label><input type="text" id="rsTxt" autocomplete="off">`});
  if(!ok)return;if($('#rsTxt').value.trim().toUpperCase()!=='EFFACER')return toast('Réinitialisation annulée (mot de confirmation absent)',1);
  const gal=$('#rsGal').checked;
  try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith('vs_'))localStorage.removeItem(k)}}catch(e){}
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
  applyTheme();applyAnim();applyLang();
  $('#appVer').textContent=APP_VERSION;
  // Migration 2.0 → 3.0 : rien n'est supprimé. Le sélecteur démarre en « Gratuit uniquement ».
  if(!store.get('route',null))setRoute({mode:'free'});
  renderKeys();renderImgOpts();renderVideoModels();renderVideoOpts();renderVoice();renderChat();renderVault();
  document.body.dataset.mod='home';renderHome();updOnline();
  if(Vault.on()&&!VAULT_KEY)await unlockFlow();
  renderAllAfterKeys();
  restoreJobs();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeLive()});
  if(!store.get('wizardDone',false)&&!PROVIDERS.some(p=>hasCreds(p.id))&&!Vault.on())setTimeout(wizard,500);
  else if(!store.get('wizardDone',false))store.set('wizardDone',true);
  log('Djo AI '+APP_VERSION+' Color Edition prêt');
}
bootV3();
