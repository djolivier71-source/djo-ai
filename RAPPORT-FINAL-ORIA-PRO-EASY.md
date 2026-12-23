# ORIA PRO 3.4 / ORIA EASY 4.3 — rapport de vérification de la finalisation

**État au 23/12/2026.**
- Branche : `claude/happy-goldberg-ugi5dd`.
- **Rien n'a été publié.** Les adresses officielles affichent toujours ORIA PRO 3.1 et ORIA EASY 4.0. `main` n'a pas été modifiée.
- Versions internes : **3.4.2** (PRO) et **4.3.2** (EASY). Le numéro monte seulement pour que les appareils d'essai reçoivent bien la mise à jour.
- Ce rapport complète `RAPPORT-ORIA-FUN-STUDIO.md` (filtres, caricatures, licences), qui reste valable.

Aucune fonction n'a été ajoutée en dehors de tes demandes. Les 57 filtres, la vidéo, la SURPRISE, la caméra en direct, Portrait Studio, les caricatures et les transformations réalistes IA, le chat, les images et la vidéo sont inchangés.

## 1. Les 13 fournisseurs, directement accessibles

**Où les trouver**
- **ORIA EASY** : un gros bouton **« Mes fournisseurs API »** sur l'accueil (sous « Avec l'IA en ligne »). Le même bouton est dans Mes réglages, sans avertissement ni passage par « Configuration avancée ». La page s'ouvre directement sur la liste des 13 fiches. L'ordre de priorité et le tableau de bord sont plus bas.
- **ORIA PRO** : menu **Fournisseurs**, avec les mêmes fiches.
- La liste complète s'affiche même si **aucun** fournisseur n'est configuré (testé).

**Chaque fiche contient**
- le logo (Simple Icons, CC0) quand il existe, sinon les initiales ;
- le statut : non configuré, configuré, connecté (testé), erreur, passerelle requise ;
- les fonctions : chat, vision, images, vidéo, voix, caricatures et transformations IA ;
- la catégorie de prix ;
- le bouton **« Créer ma clé API »** ;
- le bouton **« Créer un compte »** quand c'est une page différente ;
- le lien **« Tarifs et quotas gratuits »** ;
- les **étapes en français**, ouvertes tant que la fiche n'est pas configurée ;
- un champ masqué avec un **œil** pour afficher ou masquer la clé ;
- **« Enregistrer et tester la connexion »** ;
- **Modifier** et **Supprimer** (avec confirmation).

Tous les liens externes s'ouvrent dans un **nouvel onglet** (`target=_blank`, `rel=noopener noreferrer`). C'est vérifié automatiquement sur toutes les fiches.

**Explications ajoutées**
- **Cloudflare** :
  - où trouver l'**Account ID** : Workers AI → « Use REST API », ou accueil du compte → « ⋯ » → « Copy account ID » ;
  - comment créer le **jeton** : modèle « Workers AI », ou permissions « Workers AI - Read » et « Workers AI - Edit ».
- **NVIDIA, Cloudflare, Replicate** (passerelle) : un encadré « Deux choses différentes » distingue la **clé API du fournisseur** et le **jeton personnel de la passerelle**.
- Si la passerelle est déjà renseignée pour un autre fournisseur, sa **reprise automatique** est proposée (adresse et jeton préremplis).

### Liens vérifiés un par un

| Fournisseur | « Créer ma clé API » | « Créer un compte » | Tarifs et quotas | Prix affiché | Vérification |
|---|---|---|---|---|---|
| Agnès AI | platform.agnes-ai.com ¹ | même page | platform.agnes-ai.com/subscribe/subscription | gratuit temporairement | doc officielle wiki.agnes-ai.com |
| Groq | console.groq.com/keys | console.groq.com/login | console.groq.com/docs/rate-limits | selon ton compte (gratuit sans carte) | ouvert d'ici |
| Google Gemini | aistudio.google.com/apikey | accounts.google.com/signup | ai.google.dev/gemini-api/docs/pricing | selon ton compte (gratuit sans facturation) | ouvert d'ici |
| OpenRouter | openrouter.ai/settings/keys | openrouter.ai/sign-up | openrouter.ai/models?max_price=0 | gratuit sous quota (modèles « :free ») | ouvert d'ici |
| NVIDIA NIM | build.nvidia.com/settings/api-keys | build.nvidia.com | docs.api.nvidia.com/nim/reference/llm-apis | tarif non confirmé | ouvert d'ici |
| Cloudflare Workers AI | dash.cloudflare.com/profile/api-tokens | dash.cloudflare.com/sign-up | developers.cloudflare.com/workers-ai/platform/pricing | selon ton compte (quota quotidien gratuit) | doc officielle developers.cloudflare.com ² |
| Z.AI (GLM) | z.ai/manage-apikey/apikey-list | z.ai/model-api | docs.z.ai/guides/overview/pricing | gratuit sous quota (modèles Flash) | doc officielle docs.z.ai ² |
| Hugging Face | huggingface.co/settings/tokens/new (jeton « fine-grained » prérempli) | huggingface.co/join | huggingface.co/docs/inference-providers/pricing | payant (petit crédit mensuel) | ouvert d'ici |
| Mistral AI | admin.mistral.ai/organization/api-keys | console.mistral.ai | docs.mistral.ai/deployment/laplateforme/pricing | payant | doc officielle docs.mistral.ai ² |
| Cerebras | cloud.cerebras.ai ¹ | même page | inference-docs.cerebras.ai/support/rate-limits | crédit d'essai, puis payant | doc officielle ² |
| fal.ai | fal.ai/dashboard/keys | fal.ai/login | fal.ai/pricing | payant | ouvert d'ici |
| MiniMax | platform.minimax.io/console/keys | platform.minimax.io/login | platform.minimax.io/docs/guides/pricing-paygo | payant | ouvert d'ici (l'ancienne adresse y redirige) |
| Replicate | replicate.com/account/api-tokens | même page (GitHub ou e-mail) | replicate.com/pricing | payant | README officiel replicate-python ² |

¹ Agnès et Cerebras ne publient pas d'adresse directe vers la page des clés : elle dépend du compte ou de l'organisation. Le bouton ouvre donc la console officielle, et la fiche dit exactement où cliquer ensuite.

² Le réseau de mon environnement bloque ces sites. L'adresse a été vérifiée dans la documentation officielle du fournisseur. **À cliquer une fois** de ton côté pendant l'essai, pour confirmer.

Les tarifs et les quotas changent souvent. La fiche renvoie toujours à la page officielle, et un tarif inconnu n'est jamais présenté comme gratuit.

## 2. Données conservées, sans rien ressaisir

**Audit du code**
- Les noms de stockage n'ont pas changé : localStorage `vs_` pour PRO et `oe_` pour EASY, IndexedDB `voanh-studio` et `oria-easy`.
- Le format du coffre chiffré et l'ordre de chargement sont identiques à la version en ligne (b7981a9).
- **Aucune migration n'est nécessaire**, donc aucune n'a été ajoutée.
- Rien n'est effacé :
  - les anciens réglages du module Caricature (`caricStyle`, `caricLevel`…) ne sont plus lus mais restent en place ;
  - une clé Fotor éventuelle reste aussi en place.

**Essai réel de mise à jour** (`tests/e2e-maj-finale.js`, **41/41**)
1. La **version en ligne** (b7981a9) est servie. On y enregistre :
   - une clé Agnès ;
   - Groq, NVIDIA et Cloudflare avec une passerelle ;
   - le coffre chiffré sur l'appareil ;
   - une conversation ;
   - une création marquée favorite ;
   - les favoris de l'accueil, le prénom, le budget et le mode de coût.
2. La **nouvelle version** est publiée **à la même adresse**, puis la page est rechargée.
3. Résultat, en PRO comme en EASY :
   - mêmes secrets lus dans le coffre, sans code ni ressaisie ;
   - fournisseurs « configurés » ;
   - adresse et jeton de passerelle conservés ;
   - conversation, création et favori retrouvés ;
   - préférences identiques ;
   - **13 entrées de stockage conservées, aucune modifiée ni supprimée**.
4. Avant comme après, aucune clé n'apparaît en clair dans le stockage.

PRO et EASY sont deux origines séparées : chacune garde ses propres données, comme avant.

### Replicate et ta passerelle Cloudflare existante
- L'authentification de la passerelle n'a pas changé : le secret `USER_TOKENS` contient les empreintes des jetons. **Tes jetons actuels restent valables.**
- La passerelle **déjà déployée ne connaît pas Replicate** : elle répond « 404 ». Dans ce cas, ORIA affiche un message clair : « Ta passerelle personnelle doit être mise à jour pour Replicate… Ton adresse et ton jeton de passerelle restent les mêmes. » Ce cas est testé.
- Après le redéploiement du nouveau `worker.js` (guide dans « 03 - Passerelle personnelle »), les secrets et les jetons sont conservés.
  - Le test Replicate passe « Connecté », avec le **même** jeton de passerelle (testé en simulation).
  - Les autres fournisseurs fonctionnent avec l'ancienne comme avec la nouvelle passerelle.
- La clé Replicate ne part que vers ta passerelle, puis vers api.replicate.com. Elle n'apparaît ni dans le code, ni dans les journaux, ni dans les captures.

## 3. Coûts et sécurité

- **ORIA EASY** démarre en mode **« Gratuit uniquement »**. Un nouvel appareil, et un appareil mis à jour qui n'a jamais changé ce mode, restent dans ce mode.
- Les offres sont classées ainsi :
  - gratuit sous quota : OpenRouter « :free », Z.AI Flash ;
  - **gratuit temporairement** : Agnès ;
  - **crédit d'essai puis payant** : Cerebras ;
  - payant ;
  - tarif non confirmé.
- **Coût estimé affiché et confirmation demandée avant toute création payante.** Il n'y a **aucune relance automatique payante** (règle inchangée, toujours testée).
- **Tests de connexion sans génération** : lecture de la liste des modèles ou du compte. Il y a deux exceptions, chacune signalée dans la fiche :
  - Agnès envoie « OK » à son modèle de chat gratuit, après accord ;
  - fal.ai n'a pas de test gratuit : la clé est seulement enregistrée.
- **Aucune clé personnelle** dans le code, le dépôt, le pack, les journaux ou les captures. Le pack refuse de se créer s'il détecte un motif de clé, un jeton ou une adresse e-mail.

## 4. Tests

### 4.1 Tests automatiques réussis ici
Ils tournent dans Chromium sans écran, avec tous les fournisseurs simulés : aucune clé réelle, aucun appel payant.

| Suite | Résultat |
|---|---|
| `tests/e2e-maj-finale.js` — mise à jour depuis la version en ligne, 13 fiches, liens, Replicate et passerelle | **41/41** |
| `tests/e2e-appareils-finale.js` — 10 formats d'appareils, PRO et EASY | **60/60** |
| `tests/e2e-fun-studio.js` — 57 filtres, vidéo, SURPRISE, caricatures, transformations IA, hors connexion | **101/101** |
| `tests/e2e-v3.js` — non-régression, fournisseurs, 7 tailles d'écran | **138/138** |
| `tests/e2e-oria.js` — sécurité, PWA, caches séparés | **87/87** |
| `tests/e2e-oria31.js` — caricatures, intentions du chat, données | **68/68** |
| `tests/e2e-easy40.js` — Portrait Studio | **27/27** |
| `outils/passerelle/test-passerelle.mjs` — passerelle, dont Replicate | **37/37** |

**Formats d'appareils** (émulation : taille d'écran, densité, tactile), vérifiés sur l'accueil, les fournisseurs, Fun et Caricatures, avec trois critères : aucun débordement, boutons d'au moins 30 px, aucune erreur :
- Windows 1366×768 et 1920×1080 ;
- Android (Pixel 7, Galaxy S9+ en 320 px) ;
- **Galaxy Z Fold 6 fermé et ouvert** ;
- tablette Galaxy Tab S9 ;
- formats iPhone 15, iPad Pro 11 et iPad Mini.

Un petit débordement à 320 px de large (Fun et Caricatures) a été corrigé.

### 4.2 Reste à valider sur de vrais appareils (impossible d'ici)
- **Safari sur iPhone et iPad** : ici, seul le format d'écran est émulé, dans Chromium. Il faut vérifier la caméra, les filtres, la vidéo MP4 et l'ouverture des liens dans un nouvel onglet.
- **Android, Galaxy Fold, tablette, Windows** : caméra réelle, fluidité, passage plié/déplié du Fold, et retour dans ORIA après la création d'une clé.
- **Liens marqués ²** dans le tableau du § 1 : un clic chacun pour confirmer que la page s'ouvre (et demande la connexion si besoin).
- **Passerelle** : redéploiement chez Cloudflare, puis un vrai test Replicate (gratuit : lecture du compte).
- **Vraies créations payantes** : jamais lancées, conformément à tes consignes.
- **Scripts du pack sous Windows** : `ESSAI-LOCAL.ps1` a été testé avec PowerShell 7 ; il reste à le lancer avec Windows PowerShell 5.1. Les scripts de publication ont été vérifiés mais pas exécutés, puisqu'ils publient.

## 5. Logos
Les logos de Gemini, OpenRouter, NVIDIA, Cloudflare, Hugging Face, Mistral, MiniMax et Replicate viennent de **Simple Icons 16.41.0** (licence CC0), dessinés en une couleur. Ce sont des marques de leurs propriétaires : ils servent seulement à reconnaître chaque service, sans suggérer de partenariat. Agnès, Groq, Z.AI, Cerebras et fal.ai gardent leurs initiales.

## 6. Ce qui n'a pas été fait (volontairement)
- Aucune publication, aucune fusion dans `main`, aucun service payant, aucune nouvelle adresse.
- Aucune autre application modifiée : DJ.O Caricature Studio et les applications musicales DJ.O sont intactes.
- Ni Musique ni Fotor réintroduits.
