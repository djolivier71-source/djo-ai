/* ORIA 3.0 (PRO et EASY) : fournisseurs IA.
   Ce fichier ne contient AUCUNE clé. Chaque utilisateur saisit ses propres clés, stockées sur son appareil.
   Toutes les informations (adresses, modèles, tarifs, limites, CORS) ont été vérifiées le 22/12/2026
   dans la documentation officielle de chaque fournisseur, et le CORS par des requêtes OPTIONS réelles.
   Elles peuvent changer : l'app les présente comme « au 22/12/2026 ». */
'use strict';
const PROV_VERIFIED='22/12/2026';

/* free :
   'free'    gratuit confirmé par la doc, quel que soit le compte
   'trial'   gratuit temporairement (offre limitée dans le temps, doc officielle)
   'tier'    gratuit seulement si TON compte est en offre gratuite (sans moyen de paiement).
             Après déclaration de l'utilisateur, le statut devient 'account' : « gratuit selon ton compte,
             non garanti ». L'app ne peut pas vérifier le type de compte : ces modèles ne sont acceptés en mode
             « Gratuit uniquement » que si l'utilisateur l'autorise explicitement (réglage désactivé par défaut).
   'credit'  crédit d'essai (souvent avec carte), puis payant : jamais en mode gratuit
   'paid'    payant
   'unknown' tarif non confirmé : bloqué en mode gratuit */
const FREE_TXT={free:'Gratuit sous quota',trial:'Gratuit temporairement',tier:'Selon ton compte',account:'Gratuit selon ton compte (non garanti)',credit:'Crédit d\'essai, puis payant',paid:'Payant',unknown:'Tarif non confirmé'};
const PLAN_Q={
  q:'Ton compte chez ce fournisseur est-il gratuit ?',
  o:[['free','Gratuit : je n\'ai ajouté aucune carte ni moyen de paiement'],['paid','Payant : j\'ai ajouté une carte, des crédits ou un abonnement']]
};

const PROVIDERS=[
{
  id:'agnes',name:'Agnès AI',short:'Ag',color:'#7c5cff',
  keyUrl:'https://platform.agnes-ai.com',docUrl:'https://wiki.agnes-ai.com',
  cors:'ok',base:'https://apihub.agnes-ai.com/v1',multiKey:true,
  caps:['chat','vision','image','video'],
  extraBody:{chat_template_kwargs:{enable_thinking:false}},
  help:'Fournisseur d\'origine de l\'application (chat, images, vidéos). Crée ta clé dans le tableau de bord développeur Agnès : elle commence par « sk- ». Tu peux en ajouter plusieurs.',
  limits:'Limites selon ta formule Agnès (nombre de vidéos par minute, etc.). Information non disponible via l\'API.',
  pricing:'Agnes 3.0 Flash et les images : gratuits temporairement. Vidéo 2.5 Flash : 0 $ (essai limité). Vidéo 2.5 : 0,025 à 0,055 $/s. Vidéo 3.0 : 0,08 $/s.',
  test:{path:'chat'},
  models:{chat:[
    {id:'agnes-3.0-flash',label:'Agnes 3.0 Flash',free:'trial',speed:3,quality:2,vision:true},
    {id:'agnes-3.0-pro',label:'Agnes 3.0 Pro',free:'paid',speed:2,quality:3,vision:true},
    {id:'agnes-2.5-pro',label:'Agnes 2.5 Pro',free:'paid',speed:2,quality:2,vision:true}
  ]}
},
{
  id:'groq',name:'Groq',short:'Gq',color:'#f55036',
  keyUrl:'https://console.groq.com/keys',docUrl:'https://console.groq.com/docs/models',
  cors:'ok',base:'https://api.groq.com/openai/v1',plan:true,
  fields:[{k:'key',label:'Clé API Groq',ph:'gsk_…',secret:true}],
  caps:['chat','vision','stt'],
  help:'Très rapide. Crée un compte sur console.groq.com, puis « API Keys » → « Create API Key ». Sans carte bancaire, ton compte reste en offre gratuite (Free tier).',
  limits:'Offre gratuite : limites basses par modèle (exemple de la doc : 10 requêtes/min et 100 requêtes/jour pour openai/gpt-oss-20b). Tes limites exactes : console.groq.com/settings/limits.',
  pricing:'Compte gratuit : 0 $. Compte Developer (payant à l\'usage), par million de jetons : gpt-oss-20b 0,17 $ entrée / 0,36 $ sortie ; gpt-oss-120b 0,33 $ / 0,71 $ ; Whisper turbo 0,04 $/heure.',
  test:{path:'/models'},
  models:{
    chat:[
      {id:'openai/gpt-oss-20b',label:'GPT-OSS 20B (très rapide)',free:'tier',speed:3,quality:2,in:0.17,out:0.36},
      {id:'openai/gpt-oss-120b',label:'GPT-OSS 120B',free:'tier',speed:3,quality:3,in:0.33,out:0.71},
      {id:'qwen/qwen3.8-27b',label:'Qwen 3.8 27B (vision, aperçu)',free:'tier',speed:2,quality:3,vision:true,in:0.80,out:4.00}
    ],
    stt:[{id:'whisper-large-v3-turbo',label:'Whisper Large v3 Turbo',free:'tier',perHour:0.04,maxMB:25}]
  }
},
{
  id:'gemini',name:'Google Gemini',short:'Ge',color:'#4285f4',
  keyUrl:'https://aistudio.google.com/apikey',docUrl:'https://ai.google.dev/gemini-api/docs/pricing',
  cors:'ok',base:'https://generativelanguage.googleapis.com/v1beta/openai',plan:true,
  fields:[{k:'key',label:'Clé API Gemini',ph:'AIza…',secret:true}],
  caps:['chat','vision'],
  help:'Crée une clé dans Google AI Studio (« Get API key »). Le niveau gratuit s\'applique tant que ton projet Google n\'a pas de facturation activée.',
  limits:'Limites par projet (et non par clé), variables selon le modèle et le niveau. Consulte-les dans AI Studio → Rate limit. ⚠️ En niveau gratuit, Google peut utiliser tes échanges pour améliorer ses produits.',
  pricing:'Niveau gratuit : 0 $ pour les modèles listés ici. Niveau payant (par million de jetons) : 3.6 Flash 0,75 $ / 3,75 $ jusqu\'au 31/12/2026 puis 1,50 $ / 7,50 $ ; 3.5 Flash-Lite 0,30 $ / 2,50 $ ; 2.5 Flash-Lite 0,10 $ / 0,40 $. Génération d\'images Gemini : payante uniquement (non intégrée).',
  test:{path:'/models'},
  models:{chat:[
    {id:'gemini-3.6-flash',label:'Gemini 3.6 Flash',free:'tier',speed:2,quality:3,vision:true,in:0.75,out:3.75},
    {id:'gemini-3.5-flash-lite',label:'Gemini 3.5 Flash-Lite',free:'tier',speed:3,quality:2,vision:true,in:0.30,out:2.50},
    {id:'gemini-2.5-flash-lite',label:'Gemini 2.5 Flash-Lite',free:'tier',speed:3,quality:1,vision:true,in:0.10,out:0.40}
  ]}
},
{
  id:'openrouter',name:'OpenRouter',short:'OR',color:'#6467f2',
  keyUrl:'https://openrouter.ai/settings/keys',docUrl:'https://openrouter.ai/docs/api/reference/limits',
  cors:'ok',base:'https://openrouter.ai/api/v1',
  fields:[{k:'key',label:'Clé API OpenRouter',ph:'sk-or-…',secret:true}],
  caps:['chat','vision'],dynamicFree:true,
  help:'Un seul compte pour des centaines de modèles. Les modèles dont le nom finit par « :free » sont gratuits. L\'app récupère la liste à jour des modèles gratuits.',
  limits:'Modèles « :free » : 20 requêtes/min, 50 requêtes/jour (1 000/jour si tu as acheté au moins 10 crédits). Un solde négatif peut bloquer aussi les modèles gratuits.',
  pricing:'Modèles « :free » : 0 $. Les autres modèles sont payants (prix affiché par modèle sur openrouter.ai). ORIA n\'utilise que les modèles « :free ».',
  test:{path:'/key'},quota:'openrouter',
  models:{chat:[
    {id:'google/gemma-4-31b-it:free',label:'Gemma 4 31B (gratuit, vision)',free:'free',speed:2,quality:2,vision:true},
    {id:'z-ai/glm-5.3:free',label:'GLM 5.3 (gratuit)',free:'free',speed:1,quality:3},
    {id:'nvidia/nemotron-3.5-lightning:free',label:'Nemotron 3.5 Lightning (gratuit)',free:'free',speed:3,quality:2}
  ]}
},
{
  id:'nvidia',name:'NVIDIA NIM',short:'NV',color:'#76b900',
  keyUrl:'https://build.nvidia.com',docUrl:'https://docs.api.nvidia.com/nim/reference/llm-apis',
  cors:'gateway',base:'https://integrate.api.nvidia.com/v1',
  fields:[{k:'key',label:'Clé API NVIDIA',ph:'nvapi-…',secret:true}],
  caps:['chat'],
  help:'Crée une clé sur build.nvidia.com (bouton « Get API Key » d\'un modèle). ⚠️ L\'API NVIDIA refuse les appels directs depuis une page web (CORS testé le 22/12/2026) : il faut ta passerelle personnelle (voir le guide).',
  limits:'Doc officielle : jusqu\'à 40 requêtes/min et 10 000 requêtes/jour, variables selon le modèle et la charge.',
  pricing:'Gratuité non confirmée par une page officielle lisible le 22/12/2026 : l\'app la traite comme « tarif non confirmé » (bloquée en mode Gratuit uniquement).',
  test:{path:'/models'},
  models:{chat:[{id:'deepseek-ai/deepseek-v4-flash',label:'DeepSeek V4 Flash',free:'unknown',speed:2,quality:3}]}
},
{
  id:'cloudflare',name:'Cloudflare Workers AI',short:'CF',color:'#f38020',
  keyUrl:'https://dash.cloudflare.com/profile/api-tokens',docUrl:'https://developers.cloudflare.com/workers-ai/platform/pricing/',
  cors:'gateway',base:'https://api.cloudflare.com/client/v4',plan:true,
  fields:[{k:'account',label:'Account ID',ph:'32 caractères',secret:false},{k:'key',label:'API Token (Workers AI)',ph:'Jeton API',secret:true}],
  caps:['chat','image'],
  help:'Il faut deux informations : ton Account ID (tableau de bord Cloudflare, à droite) et un API Token avec la permission « Workers AI ». ⚠️ L\'API Cloudflare refuse les appels directs depuis une page web : il faut ta passerelle personnelle.',
  limits:'10 000 « Neurons » gratuits par jour, sur les offres Workers Free et Workers Paid. Avec Workers Free, l\'usage s\'arrête au-delà (pas de facturation).',
  pricing:'Au-delà de 10 000 Neurons/jour (offre Workers Paid uniquement) : 0,011 $ / 1 000 Neurons. Ex. gpt-oss-20b : 0,20 $ / 0,30 $ par million de jetons. FLUX.1 schnell ≈ 0,0006 $ par image 1024×1024 (4 étapes).',
  test:{path:'/user/tokens/verify'},
  models:{
    chat:[
      {id:'@cf/openai/gpt-oss-20b',label:'GPT-OSS 20B',free:'tier',speed:2,quality:2,in:0.20,out:0.30},
      {id:'@cf/meta/llama-3.3-70b-instruct-fp8-fast',label:'Llama 3.3 70B',free:'tier',speed:2,quality:2,in:0.293,out:2.253}
    ],
    image:[{id:'@cf/black-forest-labs/flux-1-schnell',label:'FLUX.1 schnell',free:'tier',price:()=>0.0006}]
  }
},
{
  id:'zai',name:'Z.AI (GLM)',short:'Z',color:'#2d6cdf',
  keyUrl:'https://z.ai/manage-apikey/apikey-list',docUrl:'https://docs.z.ai/guides/overview/pricing',
  cors:'gateway',base:'https://api.z.ai/api/paas/v4',
  fields:[
    {k:'keytype',label:'Type de clé',type:'select',options:[['standard','Clé API standard (paiement à l\'usage ou forfaits)'],['coding','Clé GLM Coding Plan']]},
    {k:'key',label:'Clé API Z.AI',ph:'Clé',secret:true}
  ],
  caps:['chat','vision'],
  help:'Depuis le 16/10/2026, les clés « standard » et « Coding Plan » sont séparées : le type de clé décide de la facturation. ⚠️ Le chat Z.AI refuse les appels directs depuis une page web (CORS testé) : passerelle personnelle nécessaire. Le test de connexion, lui, fonctionne directement.',
  limits:'Limites de débit selon le compte (page Rate Limits de Z.AI). Information non disponible via l\'API.',
  pricing:'GLM-4.7-Flash, GLM-4.5-Flash et GLM-4.6V-Flash : gratuits. Les autres modèles sont payants (ex. GLM-5.3-Flash 0,15 $ / 0,50 $ par million de jetons).',
  test:{path:'/models',direct:true},
  models:{chat:[
    {id:'glm-4.7-flash',label:'GLM-4.7-Flash (gratuit)',free:'free',speed:2,quality:2},
    {id:'glm-4.6v-flash',label:'GLM-4.6V-Flash (gratuit, vision)',free:'free',speed:2,quality:2,vision:true},
    {id:'glm-5.3-flash',label:'GLM-5.3-Flash',free:'paid',speed:2,quality:3,in:0.15,out:0.50}
  ]}
},
{
  id:'hf',name:'Hugging Face',short:'HF',color:'#ffb000',
  keyUrl:'https://huggingface.co/settings/tokens/new?ownUserPermissions=inference.serverless.write&tokenType=fineGrained',docUrl:'https://huggingface.co/docs/inference-providers/pricing',
  cors:'ok',base:'https://router.huggingface.co/v1',
  fields:[{k:'key',label:'Jeton Hugging Face (fine-grained)',ph:'hf_…',secret:true}],
  caps:['chat'],
  help:'Crée un jeton « fine-grained » avec la permission « Make calls to Inference Providers » (le lien ci-dessous la pré-coche). Rien d\'autre n\'est nécessaire.',
  limits:'Information non disponible via l\'API pour un compte personnel. Ton usage est visible dans les réglages Inference Providers.',
  pricing:'Comptes gratuits : aucun crédit inclus, achat de crédits obligatoire. Comptes PRO : 2 $ de crédits par mois. Prix du fournisseur répercuté sans marge.',
  test:{path:'whoami'},
  models:{chat:[{id:'meta-llama/Llama-3.1-8B-Instruct',label:'Llama 3.1 8B',free:'paid',speed:2,quality:1},{id:'Qwen/Qwen3.8-27B',label:'Qwen 3.8 27B',free:'paid',speed:2,quality:3}]}
},
{
  id:'mistral',name:'Mistral AI',short:'Mi',color:'#fa520f',
  keyUrl:'https://admin.mistral.ai/organization/api-keys',docUrl:'https://docs.mistral.ai/inference/pricing',
  cors:'ok',base:'https://api.mistral.ai/v1',
  fields:[{k:'key',label:'Clé API Mistral',ph:'Clé',secret:true}],
  caps:['chat','vision'],
  help:'Crée ta clé dans la console Mistral. ⚠️ Le mode « Free » de Mistral n\'inclut pas l\'API : l\'API est facturée (ou incluse dans un abonnement Pro/Team).',
  limits:'Limites par modèle (requêtes par seconde), visibles dans la console Mistral. Information non disponible via l\'API.',
  pricing:'Payant. Par million de jetons : Mistral Small 4 0,15 $ / 0,60 $ ; Mistral Large 4 0,70 $ / 2,10 $.',
  test:{path:'/models'},
  models:{chat:[{id:'mistral-small-latest',label:'Mistral Small',free:'paid',speed:3,quality:2,vision:true,in:0.15,out:0.60},{id:'mistral-large-latest',label:'Mistral Large',free:'paid',speed:2,quality:3,vision:true,in:0.70,out:2.10}]}
},
{
  id:'cerebras',name:'Cerebras',short:'Ce',color:'#f15a29',
  keyUrl:'https://cloud.cerebras.ai',docUrl:'https://inference-docs.cerebras.ai/support/rate-limits',
  cors:'ok',base:'https://api.cerebras.ai/v1',
  fields:[{k:'key',label:'Clé API Cerebras',ph:'csk-…',secret:true}],
  caps:['chat'],
  help:'Extrêmement rapide. ⚠️ Pas d\'offre gratuite permanente : 5 $ de crédits d\'essai (valables 30 jours, carte demandée), puis achat de crédits.',
  limits:'Limites par minute, heure et jour selon le niveau (Free Trial ou Pay as You Go), visibles dans la console.',
  pricing:'Payant après les crédits d\'essai. Tarifs par modèle sur le site Cerebras (non repris ici : page non lisible le 22/12/2026).',
  test:{path:'/models'},
  models:{chat:[{id:'gpt-oss-120b',label:'GPT-OSS 120B',free:'credit',speed:3,quality:3},{id:'qwen-3.8-27b',label:'Qwen 3.8 27B',free:'credit',speed:3,quality:3}]}
},
{
  id:'fal',name:'fal.ai',short:'fal',color:'#a855f7',
  keyUrl:'https://fal.ai/dashboard/keys',docUrl:'https://fal.ai/docs/model-apis/model-endpoints/queue',
  cors:'ok',queue:'https://queue.fal.run',
  fields:[{k:'key',label:'Clé API fal',ph:'Clé',secret:true}],
  caps:['image','video','tts'],authScheme:'Key',
  help:'Images, vidéos et voix de nombreux modèles. ⚠️ fal recommande de ne jamais mettre une clé dans une application web : utilise une clé dédiée à ORIA, avec un plafond de dépenses bas, ou ta passerelle personnelle.',
  limits:'Information non disponible via l\'API.',
  pricing:'Payant (crédits prépayés). FLUX.1 schnell : 0,003 $ par mégapixel. Kling 3 Pro : 0,112 $/s sans son. MiniMax Speech 02 HD : 0,10 $ / 1 000 caractères. Pas de frais en cas d\'erreur serveur.',
  test:{path:'none'},
  models:{
    image:[{id:'fal-ai/flux/schnell',label:'FLUX.1 schnell',free:'paid',price:mp=>0.003*mp}],
    tts:[{id:'fal-ai/minimax/speech-02-hd',label:'MiniMax Speech 02 HD (via fal)',free:'paid',perKChar:0.10}]
  }
},
{
  id:'minimax',name:'MiniMax',short:'MM',color:'#e5484d',
  keyUrl:'https://platform.minimax.io/user-center/basic-information/interface-key',docUrl:'https://platform.minimax.io/docs/guides/pricing-paygo',
  cors:'ok',base:'https://api.minimax.io',
  fields:[{k:'key',label:'Clé API MiniMax (paiement à l\'usage)',ph:'Clé',secret:true}],
  caps:['chat','image','video','tts'],
  help:'Images (H3-Image), vidéos (H3) et voix de synthèse, dont 6 voix françaises. ⚠️ La génération de musique MiniMax n\'est plus ouverte aux nouveaux utilisateurs depuis le 20/08/2026 : elle n\'est pas intégrée.',
  limits:'Limites de débit par modèle (page Rate Limits). Information non disponible via l\'API.',
  pricing:'Payant. Image H3 1K ≈ 0,022 $. Vidéo H3-Lite 768P 0,04 $/s, H3-Highspeed 768P 0,06 $/s, H3 768P 0,08 $/s. Voix speech-2.8-turbo 60 $ / million de caractères.',
  test:{path:'/v1/models'},
  models:{
    chat:[{id:'MiniMax-M3.1-Flash',label:'MiniMax M3.1 Flash',free:'paid',speed:2,quality:3,vision:true}],
    image:[{id:'MiniMax-H3-Image',label:'MiniMax H3 Image',free:'paid',price:()=>0.02179}],
    tts:[{id:'speech-2.8-turbo',label:'Speech 2.8 Turbo',free:'paid',perKChar:0.06},{id:'speech-2.8-hd',label:'Speech 2.8 HD',free:'paid',perKChar:0.10}]
  }
},
{
  id:'fotor',name:'Fotor',short:'Ft',color:'#22c55e',
  keyUrl:'https://developers.fotor.com/',docUrl:'https://docs.fotor.com/',
  cors:'ok',base:'https://api-b.fotor.com',
  fields:[{k:'key',label:'Clé API Fotor',ph:'Clé du Fotor Developer Platform',secret:true}],
  caps:['caric'],
  help:'Caricatures artistiques à partir d\'une photo (module Caricature). Crée un compte développeur sur developers.fotor.com, puis Settings → API Key Management. 50 tokens offerts à l\'inscription.',
  limits:'Pas de limite de débit annoncée : chaque création consomme des tokens Fotor. Le solde est lu (gratuitement) avant chaque création.',
  pricing:'Facturé en tokens Fotor : Gemini 2.5 Flash Image 5 tokens/image ; Gemini 3 Pro Image 15 tokens (1K ou 2K), 30 tokens (4K) ; agrandissement 1 token. 50 tokens offerts à l\'inscription ; au-delà, prix des recharges affiché sur fotor.com (non lu par ORIA : considéré payant).',
  test:{path:'/v1/credits'},
  models:{caric:[
    {id:'gemini-2.5-flash-image',label:'Gemini 2.5 Flash Image (via Fotor) · 5 tokens',free:'paid'},
    {id:'gemini-3-pro-image-preview',label:'Gemini 3 Pro Image (via Fotor) · 15 à 30 tokens',free:'paid'}
  ]}
}
];
const PROV=Object.fromEntries(PROVIDERS.map(p=>[p.id,p]));
const MM_VOICES=[['French_FemaleAnchor','Présentatrice'],['French_MaleNarrator','Narrateur'],['French_Female_News Anchor','Présentatrice patiente'],['French_Male_Speech_New','Homme posé'],['French_CasualMan','Homme décontracté'],['French_MovieLeadFemale','Héroïne de film']];

/* ================= CONFIGURATION ET CLÉS =================
   Les clés ne sont JAMAIS écrites en clair par ORIA (sauf données héritées que l'utilisateur
   choisit de garder telles quelles). Deux protections « au repos » :
   - « device » (par défaut) : clé AES-GCM 256 bits NON EXPORTABLE, générée par le navigateur et rangée
     dans IndexedDB. Les clés API chiffrées sont dans localStorage. Protège contre la lecture directe du
     stockage, les sauvegardes et exports, mais PAS contre un script malveillant exécuté sur la même
     origine (il pourrait demander au navigateur de déchiffrer).
   - « pass » (verrou par code) : clé dérivée du code (PBKDF2-SHA-256, 600 000 itérations) ; le code n'est
     jamais enregistré. Clés illisibles tant que l'app est verrouillée, même pour un script de la même origine.
   localStorage n'est pas un coffre-fort : voir RAPPORT-ORIA-3.0.md. */
let PCFG={}; // chargé par app.js juste après la définition de « store »
const SECRET_KEYS=['key','gwtok'];
let VAULT_KEY=null; // CryptoKey en mémoire uniquement
const KS_DB=()=>EDITION==='easy'?'oria-keystore-easy':'oria-keystore';
function ksIdb(mode,fn){return new Promise((res,rej)=>{let r;try{r=indexedDB.open(KS_DB(),1)}catch(e){return rej(e)}r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>rej(r.error);r.onsuccess=()=>{const t=r.result.transaction('k',mode);const q=fn(t.objectStore('k'));t.oncomplete=()=>{r.result.close();res(q&&q.result)};t.onerror=()=>{r.result.close();rej(t.error)}}})}
const Vault={
  ITER:600000,
  rec(){return store.get('vault',null)},
  on(){return !!this.rec()},
  mode(){const v=this.rec();return v?(v.mode||'pass'):null},
  locked(){return this.on()&&!VAULT_KEY},
  b64(u8){let s='';u8.forEach(c=>s+=String.fromCharCode(c));return btoa(s)},
  unb64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))},
  async derive(pass,salt,it){const b=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:it||this.ITER,hash:'SHA-256'},b,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])},
  async deviceKey(create){let k=null;try{k=await ksIdb('readonly',s=>s.get('device'))}catch(e){}if(k||!create)return k;k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await ksIdb('readwrite',s=>s.put(k,'device'));return k},
  async available(){try{return !!(window.crypto&&crypto.subtle&&window.indexedDB&&await this.deviceKey(true))}catch(e){return false}},
  secrets(){const o={agnes:KEYS.slice(),prov:{}};for(const [id,c] of Object.entries(PCFG)){o.prov[id]={};SECRET_KEYS.forEach(k=>{if(c[k])o.prov[id][k]=c[k]})}return o},
  async seal(){if(!VAULT_KEY)return;const v=this.rec()||{};const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},VAULT_KEY,new TextEncoder().encode(JSON.stringify(this.secrets()))));store.set('vault',{mode:v.mode||'pass',salt:v.salt||'',it:v.it,iv:this.b64(iv),ct:this.b64(ct),v:2})},
  load(o){KEYS.length=0;(o.agnes||[]).forEach(x=>KEYS.push(x));for(const [id,s] of Object.entries(o.prov||{})){PCFG[id]=Object.assign(PCFG[id]||{},s)}},
  wipeMem(){KEYS.length=0;for(const c of Object.values(PCFG))SECRET_KEYS.forEach(k=>{if(c)delete c[k]})},
  async open(k){const v=this.rec();if(!v.ct){VAULT_KEY=k;return}let pt;try{pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:this.unb64(v.iv)},k,this.unb64(v.ct))}catch(e){throw new Error(v.mode==='device'?'Clés illisibles sur ce navigateur (clé de l\'appareil absente).':'Code incorrect')}VAULT_KEY=k;this.load(JSON.parse(new TextDecoder().decode(pt)))},
  // Protection par l'appareil (par défaut). Efface les copies en clair.
  async enableDevice(){const k=await this.deviceKey(true);if(!k)throw new Error('Stockage sécurisé indisponible sur ce navigateur');VAULT_KEY=k;store.set('vault',{mode:'device',iv:'',ct:''});await this.seal();writePublic();store.del('keys')},
  async enable(pass){const salt=crypto.getRandomValues(new Uint8Array(16));VAULT_KEY=await this.derive(pass,salt);store.set('vault',{mode:'pass',salt:this.b64(salt),it:this.ITER,iv:'',ct:''});await this.seal();writePublic();store.del('keys')},
  async unlockDevice(){const k=await this.deviceKey(false);if(!k)throw new Error('Clé de l\'appareil introuvable : les clés chiffrées ne peuvent pas être relues ici. Ressaisis-les dans Mes fournisseurs IA.');await this.open(k)},
  async unlock(pass){const v=this.rec();if(v.mode==='device')return this.unlockDevice();await this.open(await this.derive(pass,this.unb64(v.salt),v.it||310000));if((v.it||310000)<this.ITER){const s=this.secrets();await this.enable(pass);this.load(s)}},
  lock(){if(this.mode()!=='pass')return false;VAULT_KEY=null;this.wipeMem();return true},
  // Retire le code : on repasse en protection par l'appareil (jamais en clair, sauf si indisponible).
  async disable(){const s=this.secrets();VAULT_KEY=null;store.del('vault');this.load(s);if(await this.available()){await this.enableDevice()}else{store.set('keys',s.agnes);writePublic(true)}},
  // Secrets hérités écrits en clair par Djo AI 1.0 à 3.0 (avant protection)
  legacyPlain(){const raw=store.get('prov',{})||{};return (!this.on()&&(store.get('keys',[]).length>0||Object.values(raw).some(c=>c&&SECRET_KEYS.some(k=>c[k]))))}
};
// Écrit la configuration publique (sans secrets si une protection est active).
function writePublic(withSecrets){const out={};for(const [id,c] of Object.entries(PCFG)){out[id]={...c};if(Vault.on()&&!withSecrets)SECRET_KEYS.forEach(k=>delete out[id][k])}store.set('prov',out)}
// Première clé enregistrée sans protection : on active la protection par l'appareil si possible.
async function ensureProtected(){if(Vault.on()||Vault.legacyPlain())return;if(await Vault.available())await Vault.enableDevice()}
async function saveProvCfg(){if(!Vault.on())await ensureProtected();writePublic();if(Vault.on())await Vault.seal()}
async function saveKeys(){if(!Vault.on())await ensureProtected();if(Vault.on()){await Vault.seal()}else store.set('keys',KEYS)}
const pcfg=id=>PCFG[id]||{};
function hasCreds(id){const p=PROV[id];if(!p)return false;if(p.multiKey)return KEYS.length>0;const c=pcfg(id);return !!c.key&&(p.fields||[]).every(f=>f.type==='select'||!!c[f.k])}
function reachable(id){const p=PROV[id];if(p.cors==='gateway')return !!(pcfg(id).gw&&pcfg(id).gwtok);return true}
const usable=id=>hasCreds(id)&&reachable(id);
function allSecrets(){const s=[...KEYS];for(const c of Object.values(PCFG))SECRET_KEYS.forEach(k=>{if(c&&c[k])s.push(c[k])});return s.filter(x=>x&&x.length>5)}

/* ================= GRATUITÉ EFFECTIVE ================= */
function effFree(pid,m){
  if(!m)return 'unknown';
  if(m.free==='tier'){const pl=pcfg(pid).plan;return pl==='free'?'account':pl==='paid'?'paid':'unknown'}
  return m.free||'unknown';
}
// « account » n'est compté comme gratuit que si l'utilisateur l'a explicitement accepté.
const isFreeNow=s=>s==='free'||s==='trial'||(s==='account'&&routeCfg().acceptAccount===true);

/* ================= SÉLECTEUR INTELLIGENT ================= */
const ROUTE_MODES=[['free','🟢 Gratuit uniquement'],['auto','✨ Automatique'],['fast','⚡ Rapide'],['quality','🏆 Meilleure qualité'],['provider','🏷️ Fournisseur choisi'],['model','🎯 Modèle choisi']];
function routeCfg(){const r=store.get('route',null)||{};return {mode:r.mode||'free',provider:r.provider||'',model:r.model||'',order:Array.isArray(r.order)&&r.order.length?r.order.filter(i=>PROV[i]).concat(PROVIDERS.map(p=>p.id).filter(i=>!(r.order||[]).includes(i))):PROVIDERS.map(p=>p.id),autoFreeFallback:r.autoFreeFallback!==false,acceptAccount:r.acceptAccount===true}}
function setRoute(patch){store.set('route',Object.assign(routeCfg(),patch))}
// Liste ordonnée des couples {pid, m, st} utilisables pour une capacité.
function candidates(cap,{vision=false}={}){
  const R=routeCfg();let list=[];
  R.order.forEach((pid,rank)=>{const p=PROV[pid];if(!usable(pid))return;(p.models[cap]||[]).forEach((m,mi)=>{list.push({pid,p,m,st:effFree(pid,m),rank,mi})})});
  if(cap==='chat'&&R.mode!=='model')list=list.filter(c=>!vision||c.m.vision||list.every(x=>!x.m.vision));
  if(R.mode==='provider'&&R.provider)list=list.filter(c=>c.pid===R.provider);
  if(R.mode==='model'&&R.model){const [pid,...rest]=R.model.split('|');const id=rest.join('|');list=list.filter(c=>c.pid===pid&&c.m.id===id);if(!list.length&&usable(pid)&&cap==='chat'){const p=PROV[pid];list=[{pid,p,m:{id,label:id,free:p.dynamicFree&&/:free$/.test(id)?'free':'unknown'},st:p.dynamicFree&&/:free$/.test(id)?'free':'unknown',rank:0,mi:0}]}}
  if(R.mode==='free')list=list.filter(c=>isFreeNow(c.st));
  const fr=c=>isFreeNow(c.st)?0:1;
  if(R.mode==='fast')list.sort((a,b)=>fr(a)-fr(b)||(b.m.speed||1)-(a.m.speed||1)||a.rank-b.rank);
  else if(R.mode==='quality')list.sort((a,b)=>fr(a)-fr(b)||(b.m.quality||1)-(a.m.quality||1)||a.rank-b.rank);
  else list.sort((a,b)=>fr(a)-fr(b)||a.rank-b.rank||a.mi-b.mi);
  return list;
}
function routeLabel(c){return c.p.name+' · '+(c.m.label||c.m.id)}

/* ================= SUIVI D'USAGE, BUDGET, HISTORIQUE ================= */
const monthKey=()=>new Date().toISOString().slice(0,7);
function usage(){const u=store.get('usage',{});return u&&typeof u==='object'?u:{}}
function track(pid,model,{ok=true,err='',usd=0,kind='chat',quota=null}={}){
  const u=usage();const e=u[pid]||{calls:0,errors:0,usd:0};const mk=monthKey();
  if(e.month!==mk){e.month=mk;e.monthUsd=0}
  e.calls++;e.last=Date.now();e.lastModel=model;e.lastKind=kind;
  if(!ok){e.errors++;e.lastErr={t:Date.now(),msg:String(redact(err)).slice(0,200)}}
  if(usd>0){e.usd=(e.usd||0)+usd;e.monthUsd=(e.monthUsd||0)+usd}
  if(quota)e.quota=Object.assign({t:Date.now()},quota);
  u[pid]=e;store.set('usage',u);
}
function monthSpend(){const mk=monthKey();return Object.values(usage()).reduce((s,e)=>s+(e.month===mk?(e.monthUsd||0):0),0)}
function genLog(entry){const l=store.get('genlog',[]);l.unshift(Object.assign({t:Date.now()},entry));store.set('genlog',l.slice(0,200))}
// Budget local indicatif (ce n'est PAS une limite de facturation du fournisseur).
async function budgetGate(usd,what){
  const b=Number(store.get('budget',0))||0;if(!b||!(usd>0))return true;
  const spent=monthSpend();if(spent+usd<=b)return true;
  return sheet({title:'Budget indicatif dépassé',danger:true,yes:'Continuer quand même',html:`<p>Ce mois-ci, ORIA a estimé <b>${money(spent)}</b> de dépenses. ${esc(what)} ajouterait environ <b>${money(usd)}</b>, au-delà de ton budget indicatif de <b>${money(b)}</b>.</p><p class="hint">⚠️ Ce budget est calculé par Djo AI sur cet appareil : il ne bloque pas la facturation chez le fournisseur. Pour une vraie limite, règle un plafond de dépenses dans la console du fournisseur.</p>`});
}

/* ================= APPELS HTTP ================= */
function provErr(p,status,raw){
  const r=redact(String(raw||'')).slice(0,160);const n=p?p.name:'Le service';
  const M={400:n+' a refusé la demande : un réglage n\'est pas accepté par ce modèle.',401:'Clé '+n+' refusée ou expirée. Vérifie-la dans « Mes fournisseurs IA ».',402:'Crédit insuffisant chez '+n+'. Recharge ton compte ou choisis un autre fournisseur.',403:'Accès refusé par '+n+' : ce modèle n\'est pas autorisé pour ta clé (droits, région ou formule).',404:'Modèle ou adresse introuvable chez '+n+'. Le modèle a peut-être été retiré : teste la connexion pour voir la liste à jour.',408:n+' a mis trop de temps à répondre.',413:'Fichier trop lourd pour '+n+'.',422:'Réglage refusé par '+n+' (valeur hors limites).',429:'Limite atteinte chez '+n+' (débit ou quota). Attends un peu ou utilise un autre fournisseur.'};
  let m=M[status]||(status>=500?n+' est momentanément indisponible (erreur '+status+'). Réessaie plus tard ou choisis un autre fournisseur.':'Erreur inattendue chez '+n+' (code '+status+').');
  if(r&&[400,404,422].includes(status))m+=' Détail : '+r;
  return m;
}
function provAuth(p,key){return p.authScheme==='Key'?'Key '+key:'Bearer '+key}
// URL finale : directe, ou via la passerelle personnelle pour les fournisseurs sans CORS.
function provUrl(p,url,{forceDirect=false}={}){
  const c=pcfg(p.id);
  if(!forceDirect&&c.gw&&(p.cors==='gateway'||c.useGw)){const u=new URL(url);return c.gw.replace(/\/+$/,'')+'/'+p.id+u.pathname+u.search}
  return url;
}
function provHeaders(p,key,extra={}){const h=Object.assign({},extra);if(key)h.Authorization=provAuth(p,key);const c=pcfg(p.id);if(c.gw&&c.gwtok&&(p.cors==='gateway'||c.useGw))h['X-Oria-Gateway']=c.gwtok;return h}
async function fetchT(url,opts={},ms=90000){
  const ac=new AbortController();const t=setTimeout(()=>ac.abort('timeout'),ms);
  const outer=opts.signal;if(outer){if(outer.aborted)ac.abort();else outer.addEventListener('abort',()=>ac.abort(),{once:true})}
  try{return await fetch(url,{...opts,signal:ac.signal})}
  catch(e){if(outer&&outer.aborted){const a=new Error('Arrêté');a.name='AbortError';throw a}
    const er=new ApiError(ac.signal.aborted?'Délai dépassé : le service n\'a pas répondu à temps. Rien n\'est relancé automatiquement.':'Pas de connexion internet ou service injoignable.',0);er.network=true;er.timeout=ac.signal.aborted;throw er}
  finally{clearTimeout(t)}
}
async function provJSON(p,url,{method='POST',key,body,headers={},ms,signal,direct}={}){
  const r=await fetchT(provUrl(p,url,{forceDirect:direct}),{method,signal,headers:provHeaders(p,key,body&&!(body instanceof FormData)?{'Content-Type':'application/json',...headers}:headers),body:body==null?undefined:(body instanceof FormData?body:JSON.stringify(body))},ms);
  const txt=await r.text();let d;try{d=JSON.parse(txt)}catch(e){d={raw:txt}}
  if(!r.ok){const m=(d.error&&(d.error.message||d.error))||d.message||d.detail||(d.errors&&d.errors[0]&&d.errors[0].message)||d.raw||'';const raw=typeof m==='string'?m:JSON.stringify(m);log('HTTP',p.id,r.status,raw.slice(0,200));const e=new ApiError(provErr(p,r.status,raw),r.status,raw);e.headers=r.headers;throw e}
  // MiniMax renvoie parfois HTTP 200 avec une erreur dans base_resp
  if(d&&d.base_resp&&d.base_resp.status_code&&d.base_resp.status_code!==0){const c=d.base_resp.status_code;const st=c===1004?401:c===1008?402:c===1002?429:400;throw new ApiError(provErr(p,st,d.base_resp.status_msg),st,d.base_resp.status_msg)}
  d.__h=r.headers;return d;
}
function readRate(h){if(!h)return null;const rem=h.get('x-ratelimit-remaining-requests'),lim=h.get('x-ratelimit-limit-requests');return rem!=null?{remaining:rem,limit:lim,label:'requêtes restantes aujourd\'hui (en-tête du fournisseur)'}:null}

/* ================= CHAT (compatible OpenAI) ================= */
function chatEndpoint(p){const c=pcfg(p.id);
  if(p.id==='cloudflare')return p.base+'/accounts/'+encodeURIComponent(c.account||'')+'/ai/v1/chat/completions';
  if(p.id==='zai'&&c.keytype==='coding')return 'https://api.z.ai/api/coding/paas/v4/chat/completions';
  if(p.id==='minimax')return p.base+'/v1/chat/completions';
  return p.base+'/chat/completions'}
function provKey(p){return p.multiKey?nextKey():pcfg(p.id).key}
function estTokens(messages,out){const inC=JSON.stringify(messages).length;return {in:Math.ceil(inC/4),out:Math.ceil(String(out||'').length/4)}}
function chatCost(m,u){if(m.in==null||m.out==null||!u)return null;return (u.in*m.in+u.out*m.out)/1e6}
// Un seul envoi par fournisseur : pas de nouvel essai automatique.
async function routeChatOnce(c,messages,{onDelta,signal,max_tokens=2000,temperature=.7,stream=!!onDelta}={}){
  const p=c.p,key=provKey(p);
  if(!c.m.vision)messages=messages.map(x=>Array.isArray(x.content)?{role:x.role,content:x.content.filter(y=>y.type==='text').map(y=>y.text).join('\n')+'\n[Image jointe ignorée : ce modèle ne lit pas les images]'}:x);
  const body=Object.assign({model:c.m.id,messages,temperature,max_tokens,stream},p.extraBody||{});
  const r=await fetchT(provUrl(p,chatEndpoint(p)),{method:'POST',signal,headers:provHeaders(p,key,{'Content-Type':'application/json'}),body:JSON.stringify(body)},stream?120000:90000);
  if(!r.ok){const t=await r.text();let m=t;try{const j=JSON.parse(t);m=(j.error&&(j.error.message||j.error))||j.message||j.detail||t}catch(e){}const raw=String(typeof m==='string'?m:JSON.stringify(m));const e=new ApiError(provErr(p,r.status,raw),r.status,raw);throw e}
  const quota=readRate(r.headers);
  const ct=r.headers.get('content-type')||'';let full='',usageObj=null;
  if(ct.includes('event-stream')&&r.body){
    const rd=r.body.getReader(),dec=new TextDecoder();let buf='';
    while(true){const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});
      let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
        if(!line.startsWith('data:'))continue;const data=line.slice(5).trim();if(data==='[DONE]')continue;
        try{const j=JSON.parse(data);if(j.usage)usageObj=j.usage;const ch=j.choices&&j.choices[0];const dlt=ch&&((ch.delta&&ch.delta.content)||(ch.message&&ch.message.content));if(dlt){full+=dlt;onDelta&&onDelta(full)}}catch(e){}}}
  }else{const j=await r.json().catch(()=>({}));if(j.usage)usageObj=j.usage;full=(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'';onDelta&&onDelta(full)}
  full=String(full).replace(/<think>[\s\S]*?<\/think>/g,'').trim();
  const u=usageObj?{in:usageObj.prompt_tokens||0,out:usageObj.completion_tokens||0}:estTokens(messages,full);
  const usd=isFreeNow(c.st)?0:chatCost(c.m,u);
  track(p.id,c.m.id,{usd:usd||0,quota});
  return {text:full,usd,estimated:!usageObj};
}
const paidOk=new Set(); // modèles payants confirmés pendant cette session
async function confirmPaidChat(c){
  const k=c.pid+'|'+c.m.id;if(isFreeNow(c.st)||paidOk.has(k))return true;
  const price=c.m.in!=null?`${money(c.m.in)} entrée / ${money(c.m.out)} sortie par million de jetons (≈ ${money((800*c.m.in+600*c.m.out)/1e6)} pour un message moyen)`:'prix non confirmé';
  const ok=await sheet({title:c.st==='unknown'?'Tarif non confirmé':c.st==='account'?'Gratuit selon ton compte (non garanti)':c.st==='credit'?'Crédit d\'essai':'Modèle payant',yes:'Utiliser pour cette session',html:`<p><b>${esc(routeLabel(c))}</b></p><p>${c.st==='unknown'?'⚠️ La gratuité de ce modèle n\'est pas confirmée : il peut être facturé.':c.st==='account'?'Gratuit seulement si ton compte '+esc(c.p.name)+' n\'a aucun moyen de paiement enregistré. ORIA ne peut pas le vérifier : sinon, cet usage est facturé.':c.st==='credit'?'Consomme ton crédit d\'essai, puis est facturé.':'Ce modèle est facturé au jeton.'}</p><p class="hint">Tarif : ${esc(price)}.</p><p class="hint">ORIA ne passera jamais seul d'un modèle gratuit à un modèle payant.</p>`});
  if(ok)paidOk.add(k);return ok;
}
// Conversation avec le sélecteur intelligent. onRoute(c) affiche le fournisseur réellement utilisé.
async function smartChat(messages,opts={}){
  const vision=messages.some(m=>Array.isArray(m.content));
  const list=candidates('chat',{vision});const R=routeCfg();
  if(!list.length){
    const anyCfg=PROVIDERS.some(p=>hasCreds(p.id));
    const unreach=PROVIDERS.filter(p=>hasCreds(p.id)&&!reachable(p.id)).map(p=>p.name);
    throw new ApiError(!anyCfg?'Aucun fournisseur configuré. Ouvre « Mes fournisseurs IA » pour ajouter une clé (Groq, Gemini, OpenRouter ou Agnès ont une offre gratuite).':R.mode==='free'?'Mode « Gratuit uniquement » : aucun de tes fournisseurs n\'a de modèle de conversation dont la gratuité est confirmée. Indique si ton compte est gratuit dans « Mes fournisseurs IA », ajoute un fournisseur gratuit, ou change de mode.'+(unreach.length?' ('+unreach.join(', ')+' : passerelle personnelle requise.)':''):unreach.length?unreach.join(', ')+' : passerelle personnelle requise (le fournisseur bloque les appels directs depuis le web).':'Aucun modèle compatible avec ce réglage.',0);
  }
  let lastErr,prev=null,tries=0;const dead=new Set();
  for(const c of list){
    if(tries>=4)break;
    // Clé refusée, crédit, droits, limite, panne : on ne réessaie pas chez le même fournisseur.
    if(dead.has(c.pid))continue;
    if(prev){
      const silent=R.autoFreeFallback&&isFreeNow(c.st)&&opts.allowFallback!==false;
      if(!silent){const ok=await sheet({title:'Fournisseur indisponible',yes:'Essayer '+c.p.name,html:`<p>${esc(lastErr.message)}</p><p>Proposition : <b>${esc(routeLabel(c))}</b> — ${esc(FREE_TXT[c.st])}.</p><p class="hint">Rien n'est renvoyé sans ton accord.</p>`});if(!ok)throw lastErr}
      else opts.onSwitch&&opts.onSwitch(prev,c,lastErr);
    }
    if(!await confirmPaidChat(c))throw new ApiError('Annulé : modèle payant non confirmé.',0);
    opts.onRoute&&opts.onRoute(c);tries++;
    try{const r=await routeChatOnce(c,messages,opts);if(r.text){r.route=c;return r}lastErr=new ApiError('Réponse vide de '+c.p.name,0)}
    catch(e){if(e.name==='AbortError')throw e;lastErr=e;track(c.pid,c.m.id,{ok:false,err:e.message});log('Chat',c.pid,e.message);
      if(e.status===400&&!/model/i.test(e.raw||''))throw e;
      if(e.network||[401,402,403,408,429].includes(e.status)||e.status>=500)dead.add(c.pid)}
    prev=c;
  }
  throw lastErr||new ApiError('Pas de réponse',0);
}

/* ================= TEST DE CONNEXION (réel, sans génération) ================= */
async function testProvider(pid){
  const p=PROV[pid],c=pcfg(pid);const t0=Date.now();
  let res={ok:false,msg:'',models:null,quota:null};
  try{
    if(p.test.path==='none'){res={ok:null,msg:'fal.ai ne propose pas de test gratuit documenté : la clé sera vérifiée à la première génération (payante).'}}
    else if(p.test.path==='chat'){const r=await routeChatOnce({pid,p,m:p.models.chat[0],st:effFree(pid,p.models.chat[0])},[{role:'user',content:'Réponds juste : OK'}],{max_tokens:10});res={ok:true,msg:'Connexion OK ('+(r.text||'').slice(0,20)+')'}}
    else if(p.test.path==='whoami'){const d=await provJSON(p,'https://huggingface.co/api/whoami-v2',{method:'GET',key:c.key,ms:20000});res={ok:true,msg:'Jeton valide'+(d.name?' ('+d.name+')':'')}}
    else if(p.test.path==='/key'){const d=await provJSON(p,p.base+'/key',{method:'GET',key:c.key,ms:20000});const k=d.data||{};res={ok:true,msg:'Clé valide',quota:{label:'Usage réel (OpenRouter)',usageDaily:k.usage_daily,limitRemaining:k.limit_remaining,isFreeTier:k.is_free_tier}};
      try{const m=await fetchT('https://openrouter.ai/api/v1/models',{},20000).then(r=>r.json());res.models=(m.data||[]).filter(x=>/:free$/.test(x.id)&&x.pricing&&Number(x.pricing.prompt)===0&&Number(x.pricing.completion)===0).map(x=>x.id)}catch(e){}}
    else{
      if(pid==='fotor'){const d=await provJSON(p,p.base+'/v1/credits',{method:'GET',key:c.key,ms:20000});if(d.code&&d.code!=='000')throw new ApiError(provErr(p,401,d.msg||d.code),401,d.msg||'');const k=d.data||{};res={ok:true,msg:'Clé valide · '+(k.remaining??'?')+' tokens restants sur '+(k.total??'?'),quota:null};
        const st=store.get('provTest',{});st[pid]={ok:true,msg:res.msg,t:Date.now(),models:null,quota:null};store.set('provTest',st);return Object.assign(res,{t:Date.now(),ms:Date.now()-t0})}
      let url=p.base+p.test.path;if(pid==='minimax')url=p.base+'/v1/models';if(pid==='zai'&&c.keytype==='coding')url='https://api.z.ai/api/coding/paas/v4/models';
      const d=await provJSON(p,url,{method:'GET',key:c.key,ms:20000,direct:!!p.test.direct});
      res={ok:true,msg:pid==='cloudflare'?'Jeton valide':'Connexion OK'};
      const arr=Array.isArray(d.data)?d.data:Array.isArray(d.models)?d.models:null;if(arr)res.models=arr.map(x=>String(x.id||x.name||'').replace(/^models\//,'')).filter(Boolean).slice(0,200);
      res.quota=readRate(d.__h);
    }
  }catch(e){res={ok:false,msg:e.message,status:e.status}}
  res.t=Date.now();res.ms=Date.now()-t0;
  const st=store.get('provTest',{});st[pid]={ok:res.ok,msg:String(redact(res.msg)).slice(0,220),t:res.t,models:res.models||null,quota:res.quota||null};store.set('provTest',st);
  if(res.ok===false)track(pid,'test',{ok:false,err:res.msg,kind:'test'});else if(res.quota)track(pid,'test',{kind:'test',quota:res.quota});
  return res;
}

/* ================= IMAGES ================= */
const IMG_ENGINES=[
  {pid:'agnes',id:'agnes',label:'Agnès Image',note:'Gratuit temporairement'},
  {pid:'fal',id:'fal-ai/flux/schnell',label:'fal.ai · FLUX.1 schnell',note:'≈ 0,003 $ / image'},
  {pid:'minimax',id:'MiniMax-H3-Image',label:'MiniMax · H3 Image',note:'≈ 0,022 $ / image'},
  {pid:'cloudflare',id:'@cf/black-forest-labs/flux-1-schnell',label:'Cloudflare · FLUX.1 schnell',note:'Inclus dans 10 000 Neurons/jour'}
];
function imgEngineState(e){if(e.pid==='agnes')return IMG_TRIAL_FREE?'trial':'paid';const m=(PROV[e.pid].models.image||[]).find(x=>x.id===e.id);return effFree(e.pid,m)}
function imgEngineCost(e,ratio,n=1,size='1K'){if(e.pid==='agnes')return null;const m=(PROV[e.pid].models.image||[]).find(x=>x.id===e.id);const wh=ratioWH(ratio);return n*m.price(wh[0]*wh[1]/1e6)}
function ratioWH(r,base=1024){const [a,b]=String(r||'1:1').split(':').map(Number);if(!a||!b)return [base,base];const s=Math.sqrt(base*base/(a*b));return [Math.round(a*s/16)*16,Math.round(b*s/16)*16]}
// fal : file d'attente (un seul envoi, puis suivi du statut gratuit)
async function falRun(endpoint,input,{onStatus,maxMs=10*60*1000,keep}={}){
  const p=PROV.fal,key=pcfg('fal').key;
  const sub=await provJSON(p,p.queue+'/'+endpoint,{key,body:input,ms:60000});
  const info={request_id:sub.request_id,status_url:sub.status_url,response_url:sub.response_url};keep&&keep(info);
  return falWait(info,{onStatus,maxMs});
}
async function falWait(info,{onStatus,maxMs=10*60*1000}={}){
  const p=PROV.fal,key=pcfg('fal').key;const t0=Date.now();
  while(Date.now()-t0<maxMs){
    await sleep(2500);
    let s;try{s=await provJSON(p,info.status_url,{method:'GET',key,ms:30000})}catch(e){if(e.network){await sleep(4000);continue}throw e}
    onStatus&&onStatus(s.status,s.queue_position);
    if(s.status==='COMPLETED'){const r=await provJSON(p,info.response_url,{method:'GET',key,ms:60000});if(s.error||r.detail&&!r.images&&!r.video&&!r.audio)throw new ApiError('fal.ai : '+String(s.error||JSON.stringify(r.detail)).slice(0,200),0);return r}
  }
  const e=new ApiError('Toujours en cours chez fal.ai après le délai de suivi. Rien n\'est relancé : identifiant '+info.request_id,0);e.pending=info;throw e;
}
async function genImageWith(engine,prompt,ratio,refs){
  const p=PROV[engine.pid];
  if(engine.pid==='agnes')return {url:await genImage(prompt,ratio,refs,{size:imgSize})};
  if(engine.pid==='fal'){const [w,h]=ratioWH(ratio);const r=await falRun(engine.id,{prompt,image_size:{width:w,height:h},num_images:1});const u=r.images&&r.images[0]&&r.images[0].url;if(!u)throw new ApiError('fal.ai n\'a pas renvoyé d\'image.',0);return {url:u}}
  if(engine.pid==='minimax'){const d=await provJSON(p,p.base+'/v1/images/generations',{key:pcfg('minimax').key,body:{model:engine.id,prompt,n:1,aspect_ratio:ratio,area:'1K',response_format:'url'},ms:180000});const it=d.data&&d.data[0];if(!it||it.error)throw new ApiError('MiniMax : '+((it&&it.error&&(it.error.message||it.error))||'image refusée'),0);return {url:it.url||('data:image/jpeg;base64,'+it.b64_json)}}
  if(engine.pid==='cloudflare'){const c=pcfg('cloudflare');const d=await provJSON(p,p.base+'/accounts/'+encodeURIComponent(c.account)+'/ai/run/'+engine.id,{key:c.key,body:{prompt,steps:4},ms:120000});const b64=(d.result&&d.result.image)||d.image;if(!b64)throw new ApiError('Cloudflare n\'a pas renvoyé d\'image.',0);return {url:'data:image/jpeg;base64,'+b64}}
  throw new ApiError('Moteur inconnu',0);
}

/* ================= VIDÉO : fal et MiniMax (tâches asynchrones persistantes) ================= */
const EXT_VIDEO={
  'fal:kling-v3-pro':{prov:'fal',name:'Kling 3 Pro (fal.ai)',desc:'fal-ai/kling-video/v3/pro · texte ou image → vidéo, sans son',kind:'fal',i2v:true,last:false,
    ratios:[['9:16','📱 Vertical'],['16:9','🖥️ Horizontal'],['1:1','⬜ Carré']],durations:[[5],[10],[15],[3],[4],[6],[8],[12]],defDur:5,resList:['Pro'],defRes:'Pro',
    price:()=>0.112,priceNote:'fal.ai, payant : 0,112 $ par seconde (son désactivé). Une photo de l\'appareil est envoyée en data URI : accepté par fal en pratique, mais non garanti par la page du modèle.'},
  'mm:MiniMax-H3-Lite':{prov:'minimax',model:'MiniMax-H3-Lite',name:'MiniMax H3 Lite',desc:'MiniMax-H3-Lite · économique, 480P ou 768P',kind:'mm',i2v:true,last:true,
    ratios:[['9:16','📱 Vertical'],['16:9','🖥️ Horizontal'],['1:1','⬜ Carré'],['3:4','3:4'],['4:3','4:3'],['21:9','21:9']],durations:[[5],[6],[8],[10],[4],[12],[15]],defDur:5,resList:['480P','768P'],defRes:'768P',
    price:r=>({'480P':0.025,'768P':0.04})[r],priceNote:'MiniMax, payant : 0,025 $/s (480P) ou 0,04 $/s (768P). Photo de l\'appareil acceptée (data URI documenté).'},
  'mm:MiniMax-H3-Highspeed':{prov:'minimax',model:'MiniMax-H3-Highspeed',name:'MiniMax H3 Highspeed',desc:'MiniMax-H3-Highspeed · équilibre qualité/vitesse',kind:'mm',i2v:true,last:true,
    ratios:[['9:16','📱 Vertical'],['16:9','🖥️ Horizontal'],['1:1','⬜ Carré'],['3:4','3:4'],['4:3','4:3'],['21:9','21:9']],durations:[[5],[6],[8],[10],[4],[12],[15]],defDur:5,resList:['480P','768P'],defRes:'768P',
    price:r=>({'480P':0.04,'768P':0.06})[r],priceNote:'MiniMax, payant : 0,04 $/s (480P) ou 0,06 $/s (768P).'},
  'mm:MiniMax-H3':{prov:'minimax',model:'MiniMax-H3',name:'MiniMax H3',desc:'MiniMax-H3 · haute qualité, 768P ou 2K',kind:'mm',i2v:true,last:true,
    ratios:[['9:16','📱 Vertical'],['16:9','🖥️ Horizontal'],['1:1','⬜ Carré'],['3:4','3:4'],['4:3','4:3'],['21:9','21:9']],durations:[[5],[6],[8],[10],[4],[12],[15]],defDur:5,resList:['768P','2K'],defRes:'768P',
    price:r=>({'768P':0.08,'2K':0.13})[r],priceNote:'MiniMax, payant : 0,08 $/s (768P) ou 0,13 $/s (2K).'}
};
async function extVideoSubmit(m,full,o,key){
  if(m.kind==='fal'){
    const ep=o.frame?'fal-ai/kling-video/v3/pro/image-to-video':'fal-ai/kling-video/v3/pro/text-to-video';
    const input={prompt:full,duration:String(o.dur),generate_audio:false};
    if(o.frame)input.start_image_url=o.frameUrl||o.frame;else input.aspect_ratio=o.ratio;
    const d=await provJSON(PROV.fal,PROV.fal.queue+'/'+ep,{key,body:input,ms:60000});
    if(!d.request_id)return {};
    return {ids:[d.request_id],status_url:d.status_url,response_url:d.response_url};
  }
  const content=[{type:'text',text:full}];
  if(o.frame)content.push({type:'image_url',image_url:{url:o.frameUrl||o.frame},role:'first_frame'});
  if(o.frame&&o.last)content.push({type:'image_url',image_url:{url:o.last},role:'last_frame'});
  const body={model:m.model,content,resolution:o.res,duration:o.dur,ratio:o.frame?'adaptive':o.ratio};
  const d=await provJSON(PROV.minimax,PROV.minimax.base+'/v2/video_generation',{key,body,ms:60000});
  const id=d.task_id||(d.task&&(d.task.id||d.task.task_id))||d.id;
  return id?{ids:[String(id)]}:{};
}
// Un contrôle de statut (gratuit). Renvoie {s:'run'|'done'|'fail', url, err, pr}
async function extVideoCheck(job,key){
  if(job.prov==='fal'){
    const s=await provJSON(PROV.fal,job.status_url,{method:'GET',key,ms:30000});
    if(s.status==='COMPLETED'){const r=await provJSON(PROV.fal,job.response_url,{method:'GET',key,ms:60000});const u=r.video&&r.video.url;return u?{s:'done',url:u}:{s:'fail',err:String(s.error||(r.detail&&JSON.stringify(r.detail))||'fal.ai n\'a pas renvoyé de vidéo.').slice(0,240)}}
    return {s:'run',server:s.status==='IN_QUEUE'?'file d\'attente'+(s.queue_position!=null?' ('+s.queue_position+')':''):'en cours'};
  }
  const d=await provJSON(PROV.minimax,PROV.minimax.base+'/v2/query/video_generation/'+encodeURIComponent(job.ids[0]),{method:'GET',key,ms:30000});
  const t=d.task||d;const s=String(t.status||'').toLowerCase();
  if(s==='succeeded'){const u=t.content&&t.content.url;return u?{s:'done',url:u}:{s:'fail',err:'MiniMax : vidéo terminée sans lien.'}}
  if(s==='failed'||s==='cancelled')return {s:'fail',err:'MiniMax : '+((t.error&&t.error.message)||s)};
  return {s:'run',server:s||'en cours'};
}

/* ================= VOIX ================= */
async function ttsMiniMax(text,model,voice){
  const p=PROV.minimax;
  const d=await provJSON(p,p.base+'/v1/t2a_v2',{key:pcfg('minimax').key,body:{model,text,stream:false,language_boost:'auto',output_format:'hex',voice_setting:{voice_id:voice,speed:1,vol:1,pitch:0},audio_setting:{sample_rate:32000,bitrate:128000,format:'mp3',channel:1}},ms:120000});
  const hex=d.data&&d.data.audio;if(!hex)throw new ApiError('MiniMax n\'a pas renvoyé d\'audio.',0);
  const u8=new Uint8Array(hex.length/2);for(let i=0;i<u8.length;i++)u8[i]=parseInt(hex.substr(i*2,2),16);
  return new Blob([u8],{type:'audio/mpeg'});
}
async function ttsFal(text,voice){
  const r=await falRun('fal-ai/minimax/speech-02-hd',{text,voice_setting:{voice_id:voice},output_format:'url'});
  const u=r.audio&&r.audio.url;if(!u)throw new ApiError('fal.ai n\'a pas renvoyé d\'audio.',0);return u;
}
async function sttGroq(file){
  const p=PROV.groq;const fd=new FormData();fd.append('file',file,file.name||'audio.webm');fd.append('model','whisper-large-v3-turbo');fd.append('language','fr');fd.append('response_format','json');
  const d=await provJSON(p,p.base+'/audio/transcriptions',{key:pcfg('groq').key,body:fd,ms:180000});
  return String(d.text||'').trim();
}
