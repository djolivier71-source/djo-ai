# ORIA PRO / ORIA EASY 3.1 — Guide de configuration des services IA (clés API)

Informations vérifiées le **22/12/2026** dans la documentation officielle de chaque fournisseur. Les offres gratuites, les quotas et les prix changent souvent : en cas de doute, la page officielle fait foi. ORIA n'invente aucun modèle, tarif ni quota. Quand une information n'a pas pu être confirmée, l'application affiche « Tarif non confirmé » et **bloque** l'usage en mode gratuit.

> Dans ORIA EASY, la clé API s'appelle **« Code d'accès personnel »**. C'est la même chose.

> **Nouveau en 3.1 — Caricature et portrait.** Les filtres « Sur mon appareil » ne demandent **aucune clé**.
> La **Caricature IA** utilise **uniquement Agnès Image** : sa documentation officielle accepte une photo de référence
> (paramètre `extra_body.image`, adresse publique ou image en Base64). Statut : **gratuit temporairement** (offre d'essai Agnès,
> fin non annoncée) ; au-delà, prix public ≈ 0,010 $ par image 1K. ORIA affiche ce statut et demande confirmation avant l'envoi.
> Les autres moteurs d'image configurés (Cloudflare, fal.ai, MiniMax) ne sont pas utilisés pour la caricature : leur prise en
> charge d'une photo de référence n'est pas documentée dans ORIA. La musique a été retirée d'ORIA (utilise Suno).

## Pour bien démarrer

**ORIA EASY** : l'assistant de démarrage s'en charge (6 étapes). Il propose d'abord **OpenRouter**, dont les modèles « :free » coûtent 0 $ (ORIA le vérifie directement auprès d'OpenRouter pendant le test). Tu pourras ajouter d'autres services plus tard (Mes réglages → Ajouter un service).

**ORIA PRO** : ouvre **Mes fournisseurs IA** (onglet en bas, ou pastille en haut).
1. Commence avec **un ou deux fournisseurs** :
   - **Discuter gratuitement :** OpenRouter (modèles « :free », gratuit sous quota confirmé). Groq et Google Gemini sont gratuits **seulement si ton compte n'a aucun moyen de paiement** (voir plus bas).
   - **Images et vidéos :** Agnès AI (offres gratuites temporaires).
   - **Images, vidéos et voix payantes de qualité :** fal.ai ou MiniMax (à l'usage, prépayé).
2. Touche la fiche du fournisseur, puis **« Créer une clé (site officiel) »**. Colle la clé, réponds à la question sur le moyen de paiement si elle est posée, puis **Enregistrer**.
3. Accepte le **test de connexion** : il vérifie la clé **sans lancer de génération** (liste des modèles, ou état de la clé). Exception : Agnès n'a pas de test sans génération ; fal.ai n'a pas de test gratuit documenté (la clé est vérifiée à la première création, payante, après confirmation).

Chaque fournisseur a **sa propre clé**. Une clé n'est jamais envoyée à un autre fournisseur, et l'app refuse d'enregistrer la même clé pour deux fournisseurs.

## Les statuts de gratuité

| Statut affiché | Signification | En mode « Gratuit uniquement » |
|---|---|---|
| **Gratuit sous quota** | Gratuité confirmée par la documentation ou par l'API du fournisseur (ex. prix 0 $ renvoyé par OpenRouter) | Utilisé |
| **Gratuit temporairement** | Offre gratuite annoncée pour une durée limitée (Agnès) | Utilisé |
| **Gratuit selon ton compte (non garanti)** | Gratuit seulement sans moyen de paiement (Groq, Gemini, Cloudflare). ORIA **ne peut pas le vérifier** : ta déclaration « mon compte est gratuit » ne suffit pas | **Bloqué**, sauf si tu coches « Compter comme gratuites les offres liées à mon compte » (avertissement affiché) |
| **Crédit d'essai, puis payant** | Crédit offert à l'inscription puis facturation (Cerebras) | Bloqué |
| **Payant** | Tarif public connu | Bloqué (confirmation avec coût estimé dans les autres modes) |
| **Tarif non confirmé** | Prix introuvable dans la documentation | Bloqué |
| **Passerelle requise** | Le fournisseur refuse les appels depuis un navigateur (NVIDIA, Cloudflare, Z.AI) | Inutilisable sans passerelle |
| **Connecté / vérifié** | Ta clé a passé le test de connexion | — |

## Le sélecteur intelligent (ORIA PRO)

| Mode | Ce qu'il fait |
|---|---|
| Gratuit uniquement *(par défaut, et toujours dans EASY)* | Uniquement les modèles « Gratuit sous quota » et « Gratuit temporairement ». Tout le reste est bloqué, même en cas de panne. |
| Automatique | Gratuit d'abord. Un modèle payant n'est utilisé qu'après ta confirmation, avec le tarif affiché. |
| Rapide / Meilleure qualité | Même règle, triée par vitesse ou par qualité. |
| Fournisseur choisi / Modèle choisi | Tu imposes le fournisseur ou le modèle (confirmation si payant). |

- **Bascule automatique :** en cas de panne (limite atteinte, clé refusée…), ORIA peut passer seul à un autre fournisseur **gratuit** (réglage). Vers un fournisseur payant, il demande toujours. Jamais de bascule automatique vers le payant.
- **Un seul essai par fournisseur :** une création payante n'est jamais relancée automatiquement, et un double appui n'envoie pas deux fois.
- Chaque réponse affiche le fournisseur, le modèle, le statut de gratuité et le coût estimé.

## Protection des dépenses

- Les créations payantes (images, vidéos, voix) affichent le **coût estimé avant l'envoi** et demandent confirmation. Prix inconnu = bloqué en mode gratuit.
- Les vidéos et images asynchrones gardent leur **identifiant de tâche** : elles reprennent après fermeture de l'app, **sans nouvel envoi**.
- **Budget local indicatif :** ORIA t'avertit au-delà d'un montant mensuel. C'est une **estimation faite sur ton appareil** : elle ne bloque pas la facturation chez le fournisseur. Pour une vraie limite, règle-la dans la console du fournisseur (OpenRouter, Groq…).

## Passerelle personnelle (NVIDIA, Cloudflare, Z.AI)

Ces trois fournisseurs refusent les appels faits directement depuis un navigateur (CORS, testé le 22/12/2026). Il faut une **passerelle que tu déploies toi-même** sur ton compte Cloudflare (offre gratuite) : voir **GUIDE-PASSERELLE-CLOUDFLARE.md**. Chaque utilisateur reçoit son propre jeton ; ORIA ne contient aucun secret d'administration. **La passerelle n'est pas encore déployée** : tant que ce n'est pas fait et vérifié, ces trois fournisseurs restent indisponibles.

## Où sont stockées les clés ? (à lire)

- Les clés sont **chiffrées sur l'appareil** dès leur enregistrement (AES-GCM 256 bits). La clé de chiffrement est générée par le navigateur, **non exportable**, et rangée à part (IndexedDB). Rien n'est écrit en clair.
- **Option « Verrouiller mes clés avec un code »** (Réglages → Sécurité des clés) : les clés sont alors chiffrées avec une clé dérivée de ton code (PBKDF2-SHA-256, 600 000 itérations). **Le code n'est jamais enregistré.** Verrouillage manuel (« Verrouiller maintenant ») et automatique après un temps en arrière-plan.
- **Limites honnêtes :** ce n'est pas un coffre-fort absolu. Une page malveillante publiée à la même adresse (`djolivier71-source.github.io`), une extension malveillante ou un programme sur l'appareil peut utiliser les clés **pendant qu'elles sont déverrouillées**. Sans code, la protection par l'appareil empêche la lecture simple du stockage, mais pas une page de la même origine. Détails : **SECURITE-ORIA.md**.
- ORIA PRO et ORIA EASY ont des **configurations séparées** (espaces de stockage et coffres distincts). Un nouvel utilisateur commence toujours avec des champs vides.
- **Conseils :** une clé dédiée à ORIA, des limites de dépense chez les fournisseurs payants, supprime la clé chez le fournisseur si un appareil est perdu. Ne partage jamais ta clé : chaque personne crée la sienne.
- Les clés ne figurent jamais dans le code, les ZIP, les exports de réglages, les sauvegardes de conversations, les URL ni le journal technique.

# Fiches des fournisseurs

## Agnès AI

- **Ce qu'il fait dans ORIA :** Conversation, Lecture d'images, Images, Vidéo
- **Créer la clé :** https://platform.agnes-ai.com
- **Documentation officielle :** https://wiki.agnes-ai.com
- **Champs à remplir :** une ou plusieurs clés Agnès (commencent par « sk- »)
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Fournisseur d'origine de l'application (chat, images, vidéos). Crée ta clé dans le tableau de bord développeur Agnès : elle commence par « sk- ». Tu peux en ajouter plusieurs.
- **Limites gratuites connues :** Limites selon ta formule Agnès (nombre de vidéos par minute, etc.). Information non disponible via l'API.
- **Tarifs :** Agnes 3.0 Flash et les images : gratuits temporairement. Vidéo 2.5 Flash : 0 $ (essai limité). Vidéo 2.5 : 0,025 à 0,055 $/s. Vidéo 3.0 : 0,08 $/s.

| Modèle | Usage | Gratuité |
|---|---|---|
| `agnes-3.0-flash` | Conversation | Gratuit temporairement |
| `agnes-3.0-pro` | Conversation | Payant |
| `agnes-2.5-pro` | Conversation | Payant |

## Groq

- **Ce qu'il fait dans ORIA :** Conversation, Lecture d'images, Transcription (audio → texte)
- **Créer la clé :** https://console.groq.com/keys
- **Documentation officielle :** https://console.groq.com/docs/models
- **Champs à remplir :** Clé API Groq ; question « As-tu un moyen de paiement enregistré ? »
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Très rapide. Crée un compte sur console.groq.com, puis « API Keys » → « Create API Key ». Sans carte bancaire, ton compte reste en offre gratuite (Free tier).
- **Limites gratuites connues :** Offre gratuite : limites basses par modèle (exemple de la doc : 10 requêtes/min et 100 requêtes/jour pour openai/gpt-oss-20b). Tes limites exactes : console.groq.com/settings/limits.
- **Tarifs :** Compte gratuit : 0 $. Compte Developer (payant à l'usage), par million de jetons : gpt-oss-20b 0,17 $ entrée / 0,36 $ sortie ; gpt-oss-120b 0,33 $ / 0,71 $ ; Whisper turbo 0,04 $/heure.

| Modèle | Usage | Gratuité |
|---|---|---|
| `openai/gpt-oss-20b` | Conversation | Gratuit selon ton compte (non garanti) |
| `openai/gpt-oss-120b` | Conversation | Gratuit selon ton compte (non garanti) |
| `qwen/qwen3.8-27b` | Conversation | Gratuit selon ton compte (non garanti) |
| `whisper-large-v3-turbo` | Transcription (audio → texte) | Gratuit selon ton compte (non garanti) |

## Google Gemini

- **Ce qu'il fait dans ORIA :** Conversation, Lecture d'images
- **Créer la clé :** https://aistudio.google.com/apikey
- **Documentation officielle :** https://ai.google.dev/gemini-api/docs/pricing
- **Champs à remplir :** Clé API Gemini ; question « As-tu un moyen de paiement enregistré ? »
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Crée une clé dans Google AI Studio (« Get API key »). Le niveau gratuit s'applique tant que ton projet Google n'a pas de facturation activée.
- **Limites gratuites connues :** Limites par projet (et non par clé), variables selon le modèle et le niveau. Consulte-les dans AI Studio → Rate limit. ⚠️ En niveau gratuit, Google peut utiliser tes échanges pour améliorer ses produits.
- **Tarifs :** Niveau gratuit : 0 $ pour les modèles listés ici. Niveau payant (par million de jetons) : 3.6 Flash 0,75 $ / 3,75 $ jusqu'au 31/12/2026 puis 1,50 $ / 7,50 $ ; 3.5 Flash-Lite 0,30 $ / 2,50 $ ; 2.5 Flash-Lite 0,10 $ / 0,40 $. Génération d'images Gemini : payante uniquement (non intégrée).

| Modèle | Usage | Gratuité |
|---|---|---|
| `gemini-3.6-flash` | Conversation | Gratuit selon ton compte (non garanti) |
| `gemini-3.5-flash-lite` | Conversation | Gratuit selon ton compte (non garanti) |
| `gemini-2.5-flash-lite` | Conversation | Gratuit selon ton compte (non garanti) |

## OpenRouter

- **Ce qu'il fait dans ORIA :** Conversation, Lecture d'images
- **Créer la clé :** https://openrouter.ai/settings/keys
- **Documentation officielle :** https://openrouter.ai/docs/api/reference/limits
- **Champs à remplir :** Clé API OpenRouter
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Un seul compte pour des centaines de modèles. Les modèles dont le nom finit par « :free » sont gratuits. L'app récupère la liste à jour des modèles gratuits.
- **Limites gratuites connues :** Modèles « :free » : 20 requêtes/min, 50 requêtes/jour (1 000/jour si tu as acheté au moins 10 crédits). Un solde négatif peut bloquer aussi les modèles gratuits.
- **Tarifs :** Modèles « :free » : 0 $. Les autres modèles sont payants (prix affiché par modèle sur openrouter.ai). ORIA n'utilise que les modèles « :free ».

| Modèle | Usage | Gratuité |
|---|---|---|
| `google/gemma-4-31b-it:free` | Conversation | Gratuit sous quota (confirmé) |
| `z-ai/glm-5.3:free` | Conversation | Gratuit sous quota (confirmé) |
| `nvidia/nemotron-3.5-lightning:free` | Conversation | Gratuit sous quota (confirmé) |

## NVIDIA NIM

- **Ce qu'il fait dans ORIA :** Conversation
- **Créer la clé :** https://build.nvidia.com
- **Documentation officielle :** https://docs.api.nvidia.com/nim/reference/llm-apis
- **Champs à remplir :** Clé API NVIDIA
- **Appel depuis le navigateur :** refusé par le fournisseur (CORS) → **passerelle personnelle obligatoire (voir GUIDE-PASSERELLE-CLOUDFLARE.md)**
- **Aide :** Crée une clé sur build.nvidia.com (bouton « Get API Key » d'un modèle). ⚠️ L'API NVIDIA refuse les appels directs depuis une page web (CORS testé le 22/12/2026) : il faut ta passerelle personnelle (voir le guide).
- **Limites gratuites connues :** Doc officielle : jusqu'à 40 requêtes/min et 10 000 requêtes/jour, variables selon le modèle et la charge.
- **Tarifs :** Gratuité non confirmée par une page officielle lisible le 22/12/2026 : l'app la traite comme « tarif non confirmé » (bloquée en mode Gratuit uniquement).

| Modèle | Usage | Gratuité |
|---|---|---|
| `deepseek-ai/deepseek-v4-flash` | Conversation | Tarif non confirmé (bloqué en mode gratuit) |

## Cloudflare Workers AI

- **Ce qu'il fait dans ORIA :** Conversation, Images
- **Créer la clé :** https://dash.cloudflare.com/profile/api-tokens
- **Documentation officielle :** https://developers.cloudflare.com/workers-ai/platform/pricing/
- **Champs à remplir :** Account ID ; API Token (Workers AI) ; question « As-tu un moyen de paiement enregistré ? »
- **Appel depuis le navigateur :** refusé par le fournisseur (CORS) → **passerelle personnelle obligatoire (voir GUIDE-PASSERELLE-CLOUDFLARE.md)**
- **Aide :** Il faut deux informations : ton Account ID (tableau de bord Cloudflare, à droite) et un API Token avec la permission « Workers AI ». ⚠️ L'API Cloudflare refuse les appels directs depuis une page web : il faut ta passerelle personnelle.
- **Limites gratuites connues :** 10 000 « Neurons » gratuits par jour, sur les offres Workers Free et Workers Paid. Avec Workers Free, l'usage s'arrête au-delà (pas de facturation).
- **Tarifs :** Au-delà de 10 000 Neurons/jour (offre Workers Paid uniquement) : 0,011 $ / 1 000 Neurons. Ex. gpt-oss-20b : 0,20 $ / 0,30 $ par million de jetons. FLUX.1 schnell ≈ 0,0006 $ par image 1024×1024 (4 étapes).

| Modèle | Usage | Gratuité |
|---|---|---|
| `@cf/openai/gpt-oss-20b` | Conversation | Gratuit selon ton compte (non garanti) |
| `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | Conversation | Gratuit selon ton compte (non garanti) |
| `@cf/black-forest-labs/flux-1-schnell` | Images | Gratuit selon ton compte (non garanti) |

## Z.AI (GLM)

- **Ce qu'il fait dans ORIA :** Conversation, Lecture d'images
- **Créer la clé :** https://z.ai/manage-apikey/apikey-list
- **Documentation officielle :** https://docs.z.ai/guides/overview/pricing
- **Champs à remplir :** Type de clé (Clé API standard (paiement à l'usage ou forfaits) / Clé GLM Coding Plan) ; Clé API Z.AI
- **Appel depuis le navigateur :** refusé par le fournisseur (CORS) → **passerelle personnelle obligatoire (voir GUIDE-PASSERELLE-CLOUDFLARE.md)**
- **Aide :** Depuis le 16/10/2026, les clés « standard » et « Coding Plan » sont séparées : le type de clé décide de la facturation. ⚠️ Le chat Z.AI refuse les appels directs depuis une page web (CORS testé) : passerelle personnelle nécessaire. Le test de connexion, lui, fonctionne directement.
- **Limites gratuites connues :** Limites de débit selon le compte (page Rate Limits de Z.AI). Information non disponible via l'API.
- **Tarifs :** GLM-4.7-Flash, GLM-4.5-Flash et GLM-4.6V-Flash : gratuits. Les autres modèles sont payants (ex. GLM-5.3-Flash 0,15 $ / 0,50 $ par million de jetons).

| Modèle | Usage | Gratuité |
|---|---|---|
| `glm-4.7-flash` | Conversation | Gratuit sous quota (confirmé) |
| `glm-4.6v-flash` | Conversation | Gratuit sous quota (confirmé) |
| `glm-5.3-flash` | Conversation | Payant |

## Hugging Face

- **Ce qu'il fait dans ORIA :** Conversation
- **Créer la clé :** https://huggingface.co/settings/tokens/new?ownUserPermissions=inference.serverless.write&tokenType=fineGrained
- **Documentation officielle :** https://huggingface.co/docs/inference-providers/pricing
- **Champs à remplir :** Jeton Hugging Face (fine-grained)
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Crée un jeton « fine-grained » avec la permission « Make calls to Inference Providers » (le lien ci-dessous la pré-coche). Rien d'autre n'est nécessaire.
- **Limites gratuites connues :** Information non disponible via l'API pour un compte personnel. Ton usage est visible dans les réglages Inference Providers.
- **Tarifs :** Comptes gratuits : aucun crédit inclus, achat de crédits obligatoire. Comptes PRO : 2 $ de crédits par mois. Prix du fournisseur répercuté sans marge.

| Modèle | Usage | Gratuité |
|---|---|---|
| `meta-llama/Llama-3.1-8B-Instruct` | Conversation | Payant |
| `Qwen/Qwen3.8-27B` | Conversation | Payant |

## Mistral AI

- **Ce qu'il fait dans ORIA :** Conversation, Lecture d'images
- **Créer la clé :** https://admin.mistral.ai/organization/api-keys
- **Documentation officielle :** https://docs.mistral.ai/inference/pricing
- **Champs à remplir :** Clé API Mistral
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Crée ta clé dans la console Mistral. ⚠️ Le mode « Free » de Mistral n'inclut pas l'API : l'API est facturée (ou incluse dans un abonnement Pro/Team).
- **Limites gratuites connues :** Limites par modèle (requêtes par seconde), visibles dans la console Mistral. Information non disponible via l'API.
- **Tarifs :** Payant. Par million de jetons : Mistral Small 4 0,15 $ / 0,60 $ ; Mistral Large 4 0,70 $ / 2,10 $.

| Modèle | Usage | Gratuité |
|---|---|---|
| `mistral-small-latest` | Conversation | Payant |
| `mistral-large-latest` | Conversation | Payant |

## Cerebras

- **Ce qu'il fait dans ORIA :** Conversation
- **Créer la clé :** https://cloud.cerebras.ai
- **Documentation officielle :** https://inference-docs.cerebras.ai/support/rate-limits
- **Champs à remplir :** Clé API Cerebras
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Extrêmement rapide. ⚠️ Pas d'offre gratuite permanente : 5 $ de crédits d'essai (valables 30 jours, carte demandée), puis achat de crédits.
- **Limites gratuites connues :** Limites par minute, heure et jour selon le niveau (Free Trial ou Pay as You Go), visibles dans la console.
- **Tarifs :** Payant après les crédits d'essai. Tarifs par modèle sur le site Cerebras (non repris ici : page non lisible le 22/12/2026).

| Modèle | Usage | Gratuité |
|---|---|---|
| `gpt-oss-120b` | Conversation | Crédit d'essai, puis payant |
| `qwen-3.8-27b` | Conversation | Crédit d'essai, puis payant |

## fal.ai

- **Ce qu'il fait dans ORIA :** Images, Vidéo, Voix (texte → audio)
- **Créer la clé :** https://fal.ai/dashboard/keys
- **Documentation officielle :** https://fal.ai/docs/model-apis/model-endpoints/queue
- **Champs à remplir :** Clé API fal
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026). fal.ai recommande de ne jamais mettre sa clé dans une application web : passerelle conseillée.
- **Aide :** Images, vidéos et voix de nombreux modèles. ⚠️ fal recommande de ne jamais mettre une clé dans une application web : utilise une clé dédiée à ORIA, avec un plafond de dépenses bas, ou ta passerelle personnelle.
- **Limites gratuites connues :** Information non disponible via l'API.
- **Tarifs :** Payant (crédits prépayés). FLUX.1 schnell : 0,003 $ par mégapixel. Kling 3 Pro : 0,112 $/s sans son. MiniMax Speech 02 HD : 0,10 $ / 1 000 caractères. Pas de frais en cas d'erreur serveur.

| Modèle | Usage | Gratuité |
|---|---|---|
| `fal-ai/flux/schnell` | Images | Payant |
| `fal-ai/minimax/speech-02-hd` | Voix (texte → audio) | Payant |

## MiniMax

- **Ce qu'il fait dans ORIA :** Conversation, Images, Vidéo, Voix (texte → audio)
- **Créer la clé :** https://platform.minimax.io/user-center/basic-information/interface-key
- **Documentation officielle :** https://platform.minimax.io/docs/guides/pricing-paygo
- **Champs à remplir :** Clé API MiniMax (paiement à l'usage)
- **Appel depuis le navigateur :** autorisé (testé le 22/12/2026)
- **Aide :** Images (H3-Image), vidéos (H3) et voix de synthèse, dont 6 voix françaises. ⚠️ La génération de musique MiniMax n'est plus ouverte aux nouveaux utilisateurs depuis le 20/08/2026 : elle n'est pas intégrée.
- **Limites gratuites connues :** Limites de débit par modèle (page Rate Limits). Information non disponible via l'API.
- **Tarifs :** Payant. Image H3 1K ≈ 0,022 $. Vidéo H3-Lite 768P 0,04 $/s, H3-Highspeed 768P 0,06 $/s, H3 768P 0,08 $/s. Voix speech-2.8-turbo 60 $ / million de caractères.

| Modèle | Usage | Gratuité |
|---|---|---|
| `MiniMax-M3.1-Flash` | Conversation | Payant |
| `MiniMax-H3-Image` | Images | Payant |
| `speech-2.8-turbo` | Voix (texte → audio) | Payant |
| `speech-2.8-hd` | Voix (texte → audio) | Payant |

## Voix françaises MiniMax intégrées

- Présentatrice (`French_FemaleAnchor`)
- Narrateur (`French_MaleNarrator`)
- Présentatrice patiente (`French_Female_News Anchor`)
- Homme posé (`French_Male_Speech_New`)
- Homme décontracté (`French_CasualMan`)
- Héroïne de film (`French_MovieLeadFemale`)
