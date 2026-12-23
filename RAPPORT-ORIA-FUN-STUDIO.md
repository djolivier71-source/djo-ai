# ORIA FUN STUDIO — rapport technique (ORIA PRO 3.3 / ORIA EASY 4.2)

État au 23/12/2026, branche `claude/happy-goldberg-ugi5dd`. **Rien n'a été déployé.** Les adresses officielles affichent toujours ORIA PRO 3.1 et ORIA EASY 4.0 (vérifié le 23/12/2026). `main` n'a pas été modifiée. DJ.O Caricature Studio local V4 (V1.4) n'a pas été touché.

## 1. Ce qui a été livré

| Élément | Où | Remarque |
|---|---|---|
| Module 1 : filtres fun gratuits et locaux | `fun.js`, `fun-assets.js`, `fun-mesh.js`, `vendor/mediapipe/` | Mêmes fichiers dans PRO et EASY |
| Module 2 : caricatures artistiques IA | `caricature.js` (réécrit), `caric-warp.js`, `caric-canon.js` | Fotor retiré |
| Fournisseur Replicate | `providers.js` | Clé personnelle, passage par la passerelle |
| Routes Replicate de la passerelle | `outils/passerelle/worker.js` | 37/37 essais simulés |
| Intégration PRO et EASY | `index.html`, `outils/build-editions.py`, `easy.js`, `easy.css`, `ui3.js`, les deux `sw.js` | Portrait Studio d'EASY conservé |
| Tests automatisés | `tests/e2e-fun-studio.js` (nouveau), suites existantes mises à jour | Voir § 4 |
| Pack unique | `outils/creer-pack-fun-studio.sh` → `livraison/ORIA-FUN-STUDIO-PACK.zip` | Essai local sans Node.js, aperçu téléphones, publication après validation, retour arrière |

## 2. Module 1 — Filtres fun (sans clé, sans abonnement, hors connexion)

**Moteur.** MediaPipe Face Landmarker (478 points du visage, expressions, plusieurs visages). Le rendu passe par WebGL en trois étapes :
1. maquillage et peintures plaqués sur le maillage du visage ;
2. déformations (grossissement, pincement, décalage, tourbillon, miroir) ;
3. accessoires, particules et effet artistique.

Tout tourne sur l'appareil. Aucune image n'est envoyée.

**Contenu :** 70 filtres en 7 catégories.

| Catégorie | Nombre | Filtres |
|---|---|---|
| Déformations | 13 | gros yeux, gros nez, bouche XXL, grosses joues, grosse tête, petit menton, bébé, extraterrestre, visage allongé, visage écrasé, tourbillon, miroir déformant, miroir symétrique |
| Animaux | 6 | lapin, chien, chat, cochon, ours, panda (oreilles, museaux, moustaches, langue quand la bouche s'ouvre) |
| Accessoires | 16 | moustaches, barbe, 4 lunettes, 3 perruques, 3 chapeaux, 3 couronnes |
| Fêtes | 13 | Noël (Père Noël, renne, flocons), anniversaire, confettis, Halloween (sorcière, squelette, vampire, toiles d'araignée, diable), ange, licorne, clown |
| Maquillage | 8 | rouge à lèvres, blush, fard, soirée, tigre, super-héros, paillettes, supporter |
| Artistiques | 11 | crayon, peinture, cartoon, BD, pop art, pop art × 4, aquarelle, néon, vintage, noir et blanc, pixel |
| Interactifs | 3 | arc-en-ciel et feu (bouche ouverte), cœurs (sourire) |

Les accessoires sont 41 dessins vectoriels originaux. Aucun visuel tiers n'est utilisé.

**Fonctions :**
- Caméra en direct, avant ou arrière, avec effet miroir pour la caméra avant.
- Import de photo.
- Effets combinables, avec un curseur d'intensité par effet.
- Comparaison avant/après (curseur, et bouton « maintenir pour voir l'original »).
- Capture, export PNG ou JPEG, partage, enregistrement dans « Mes créations ».
- Réinitialisation.
- Arrêt automatique de la caméra quand on quitte le studio ou quand l'application passe en arrière-plan.

**Plusieurs visages :**
- En direct : jusqu'à 4 visages, avec lissage anti-tremblement.
- Sur photo : jusqu'à 10 visages. Le détecteur de MediaPipe rate les petits visages des photos de groupe (0 trouvé sur 8 au départ). La photo est donc analysée en entier, puis par tuiles agrandies, et les doublons sont fusionnés.
- Résultat mesuré :

  | Photo de test | Visages trouvés |
  |---|---|
  | Groupe de 8 | 7 |
  | Groupe de 7 | 7 |
  | Groupe de 3 | 3 |
  | Groupe de 2 | 2 |

**Hors connexion :**
- Le service worker garde les fichiers des filtres (≈ 18 Mo) dès la première utilisation.
- Un bouton « Préparer pour hors connexion » est proposé.
- Testé : après rechargement **sans réseau**, la détection et les filtres fonctionnent.

**Jeeliz et les autres dépôts étudiés :**

| Dépôt | Licence | Constat | Décision |
|---|---|---|---|
| jeeliz/jeelizFaceFilter | Apache 2.0 | Position de la tête et quelques expressions, mais pas les points détaillés du visage nécessaires aux déformations et au maquillage. Plusieurs ressources de ses démos sont sous licence non commerciale. | Non intégré. Deux idées reprises : déclencheurs par expression (bouche ouverte, sourire) et lissage du suivi. |
| gsrathoreniks/FaceFilter | MIT | Application Android en Kotlin | Rien de réutilisable en direct sur le web |
| oflynned/Snapchat-Filter | Aucune licence | Python + dlib | Rien n'est copié |

MediaPipe a été retenu pour les 478 points du visage, le suivi de plusieurs visages et sa licence Apache 2.0. Ses fichiers (bibliothèque 1.5.0 et modèle) sont livrés dans `vendor/mediapipe/`, avec `LICENSE` et `NOTICE`.

**Sécurité.** La CSP passe de `script-src 'self'` à `script-src 'self' 'wasm-unsafe-eval'`. Ce mot-clé autorise seulement la compilation WebAssembly, nécessaire à MediaPipe. `eval` et les scripts en ligne restent interdits. Le test de sécurité a été adapté en conséquence.

## 3. Module 2 — Caricatures artistiques IA (sans Fotor)

**10 styles**, chacun avec un aperçu visuel. Ta dernière caricature réussie dans un style devient son aperçu.
- humoristique couleur
- Montmartre
- crayon graphite
- dessin de presse
- aquarelle
- peinture à l'huile
- crayons de couleur
- caricature 3D
- grosse tête petit corps
- couple ou famille (plusieurs photos)

S'y ajoutent 3 niveaux d'exagération et 3 formats.

**Comme ton workflow local V4.** Une option « Exagérer mes traits sur l'appareil avant l'IA » est proposée :
1. le visage est mesuré avec MediaPipe ;
2. il est comparé au visage moyen ;
3. les traits qui s'en écartent sont exagérés (déformation TPS).

Ce code est repris du prototype ORIA 3.2. C'est le même principe que DJ.O Caricature Studio V4.

**Moteurs**, chacun avec la clé personnelle de l'utilisateur :

| Moteur | Modèle | Coût affiché (tarif public constaté) | Pourquoi |
|---|---|---|---|
| Replicate · Nano Banana | `google/nano-banana` | ≈ 0,039 $ / image | Meilleure ressemblance. Accepte plusieurs photos (couple, famille). |
| Replicate · FLUX + LoRA | `black-forest-labs/flux-dev-lora` + `TheAwakenOne/caricature` (couleur, déclencheur CCTUR3) ou `den123/Caricature-flux` (N&B) | ≈ 0,032 $ | **Nos LoRA caricature**, comme en local : image-à-image à partir de la photo aux traits exagérés. Sans PuLID, la ressemblance est un peu moins forte qu'en local. |
| Replicate · FLUX Kontext Pro | `black-forest-labs/flux-kontext-pro` | ≈ 0,04 $ | Transformation fidèle d'une seule photo |
| Google Gemini · Image | `gemini-2.5-flash-image` (appel direct) | ≈ 0,039 $ | Même modèle que Nano Banana, avec une clé Gemini déjà configurée. Pas dans l'offre gratuite de Google. |
| fal.ai · Nano Banana | `fal-ai/nano-banana/edit` | ≈ 0,039 $ | Même modèle, avec un compte fal.ai |
| Agnès Image | fournisseur d'origine | gratuit temporairement (offre Agnès) | Déjà intégré |
| Sans IA, sur l'appareil | traits exagérés + filtre artistique | gratuit | Hors connexion, privé. Présenté honnêtement comme « pas un dessin d'artiste ». |

**Replicate (la plateforme de FunnyFy).** Son API refuse les appels directs depuis un navigateur. Les appels passent donc par la passerelle personnelle Cloudflare, avec deux nouvelles routes restreintes :
- création de prédiction pour les seuls modèles officiels ;
- téléchargement des images résultats sans transmettre de clé.

Aucun proxy ouvert n'a été créé.

**Protection des dépenses :**
- Le coût estimé est affiché et doit être confirmé **avant** tout envoi.
- Le mode « Gratuit uniquement » (réglage par défaut) bloque les moteurs payants.
- Le plafond de budget existant est respecté.
- Une **seule** requête de création est envoyée, jamais relancée automatiquement. Seul le suivi, gratuit, est répété.
- Si l'application est fermée pendant une création Replicate : un bouton « Récupérer ma dernière caricature » relit le résultat sans rien recréer.

**Fotor.** Le fournisseur, son mode, son panneau de clé et ses tests ont été retirés. Une clé Fotor déjà enregistrée par un utilisateur **reste dans son appareil** : elle n'est plus utilisée, mais aucune donnée n'est effacée.

## 4. Tests

### 4.1 Testé et réussi ici
Chromium sans écran. WebGL tourne en rendu logiciel (SwiftShader). Tous les fournisseurs sont simulés : aucun appel payant, aucune clé réelle.

| Suite | Résultat |
|---|---|
| `tests/e2e-fun-studio.js` (nouvelle : PRO, EASY, hors connexion) | **56/56** |
| `tests/e2e-v3.js` (non-régression, 7 tailles d'écran) | **138/138** |
| `tests/e2e-oria.js` (sécurité, PWA, caches séparés) | **87/87** |
| `tests/e2e-oria31.js` (section Caricature réécrite pour la nouvelle interface) | **68/68** |
| `tests/e2e-easy40.js` (Portrait Studio d'EASY) | **27/27** |
| `outils/passerelle/test-passerelle.mjs` | **37/37** |

Détail des vérifications :
- **Filtres** : au moins 40 filtres proposés. Chaque filtre est appliqué seul et comparé à l'image d'origine : 59 sur 70 modifient visiblement le portrait de test, qui est un visage synthétique bouche fermée. Les autres dépendent d'une bouche ouverte, d'un sourire ou d'une animation, ou sont discrets (maquillage) sur ce visage.
- **Combinaison et réglages** : combinaison de 3 effets, curseurs d'intensité, avant/après, réinitialisation.
- **Exports** : capture exportée en vrais fichiers PNG et JPEG (signatures vérifiées).
- **Plusieurs visages** : 7/7 et 7/8 sur photos de groupe.
- **Caméra en direct** : simulée avec une vidéo. 1 visage, puis 2 visages en même temps, accessoires suivis. Capture en direct. Caméra arrêtée en quittant le studio.
- **Hors connexion** : fichiers en cache après la première utilisation, puis détection et filtres **sans réseau**.
- **Caricatures** : 10 styles, 7 moteurs, plus aucune trace de Fotor. Création sans IA (traits exagérés + filtre) ; aucune requête réseau.
- **Protection des dépenses** :
  - le mode gratuit bloque les moteurs payants ;
  - le coût est affiché avant l'envoi ;
  - « Annuler » n'envoie rien ;
  - Replicate : **un seul** POST par la passerelle, suivi, téléchargement, résultat et comparaison ;
  - FLUX + LoRA : bon LoRA, bon déclencheur, photo en image-à-image ;
  - Gemini : appel direct, la clé ne part que vers Google.
- **Aucune requête externe** hors des simulations, **aucune erreur JavaScript**.
- **Écrans** de 344 px à 1440 px : aucun débordement, boutons d'au moins 34 px.
- **Rendus contrôlés visuellement** (captures) :
  - 7 personnes avec Noël, chien, couronne, squelette, extraterrestre, BD, pop art ;
  - gros plan avec gros yeux, bouche XXL, joues, grosse tête, menton, bébé, extraterrestre, lapin, chat, tigre, clown, renne, vampire, perruque, cowboy, masque ;
  - effets artistiques.
- **Lanceur d'essai local** `ESSAI-LOCAL.ps1` : testé avec PowerShell 7 (sous Linux). La suite complète `e2e-fun-studio.js` passe en servant le dossier d'essai du pack avec ce serveur. Voir § 4.3.

Bug corrigé au passage : la recherche de la galerie n'avait aucun écouteur et ne filtrait que par hasard. Elle filtre maintenant à la frappe.

### 4.2 Reste à valider (je ne peux pas le faire d'ici)
1. **Vrais appareils** : Android, iPhone, iPad, tablette, Windows. Vérifier la caméra réelle (avant et arrière), la fluidité et la chauffe. Ici, le rendu logiciel sans carte graphique donne 5 à 10 images/s. Un vrai téléphone, avec sa carte graphique, devrait être bien plus fluide, mais **cela n'a pas été mesuré**.
2. **Safari iPhone/iPad** : WebGL, caméra et MediaPipe sur iOS n'ont pas pu être testés ici. iOS demande une adresse HTTPS : utilise l'aperçu « essai-fun ».
3. **Effets interactifs** (feu, arc-en-ciel, cœurs) avec un vrai visage qui ouvre la bouche ou sourit.
4. **Placement des accessoires** sur des visages de profil ou très inclinés.
5. **Vraies générations payantes** : jamais lancées, conformément à tes consignes.
   - Replicate : vérifier le format exact des réponses, que les photos en data URI sont bien acceptées (≈ 150 à 250 Ko envoyés), et la lecture directe des images de `replicate.delivery` (sinon la passerelle prend le relais).
   - Gemini et fal.ai : vérifier la réponse et le paramètre de format.
   - FLUX + LoRA : vérifier que Replicate charge bien les LoRA depuis Hugging Face, et juger la qualité et la ressemblance.
6. **Passerelle** : la nouvelle version n'a jamais tourné chez Cloudflare. Il faut la redéployer (guide inclus) et faire un test réel.
7. **Tarifs** : relevés le 22/12/2026 sur des pages publiques et des comparateurs. Le prix Replicate de Nano Banana et de FLUX + LoRA est à confirmer sur replicate.com avant usage. Ils sont toujours présentés comme des estimations.
8. **Scripts du pack sous Windows** :
   - `ESSAI-LOCAL.ps1` (serveur d'essai) : testé avec PowerShell 7. Windows PowerShell 5.1 sur ton ASUS reste à essayer.
   - `PUBLIER-ESSAI-FUN.ps1` et `DEPLOYER-ORIA-FUN.ps1` : adaptés des scripts déjà utilisés pour 3.1 et 4.0. Leur syntaxe a été vérifiée, mais ils n'ont **pas** été exécutés : ils publient chez Cloudflare, ce qui est réservé à toi. Lance d'abord l'option `-Simulation` si tu veux tout vérifier sans rien publier.

### 4.3 Échecs connus, déjà présents avant ce travail
`tests/e2e-api-simulee.js` (époque DJO AI 2.0) attend encore l'ancien libellé « 2 clés ». `tests/e2e-v3-fournisseurs.js` n'affiche rien quand on le lance seul : il est exécuté à l'intérieur d'`e2e-v3.js`. Le premier échoue de la même façon sur le commit précédent (vérifié). `tests/e2e-fotor.js` a été supprimé avec Fotor.

## 5. Licences

| Composant | Licence | Livré |
|---|---|---|
| MediaPipe Tasks Vision 1.5.0 + `face_landmarker.task` | Apache 2.0 (`vendor/mediapipe/LICENSE`, `NOTICE`) | oui, en local |
| Maillage et coordonnées de texture du visage canonique (`fun-mesh.js`, `caric-canon.js`) | Apache 2.0 (dépôt MediaPipe) | oui |
| 41 accessoires vectoriels, peintures, effets | créations originales pour ORIA | oui |
| Icônes | Lucide (ISC), déjà utilisées | oui |
| Jeeliz, FaceFilter, Snapchat-Filter | étudiés, **rien copié** | non |
| LoRA `TheAwakenOne/caricature`, `den123/Caricature-flux` | chargés par Replicate depuis Hugging Face, jamais redistribués | non |
| Photos de test de groupe (exemples du dépôt dlib) | non versionnées, non livrées (`tests/fun-img/recuperer-photos.sh`) | non |

## 6. Données des utilisateurs, clés, déploiement
- Aucune clé dans le code, le pack, les journaux ou les captures. Le pack refuse de se créer s'il détecte un motif de clé ou une adresse e-mail.
- Chaque clé n'est envoyée qu'à son propre fournisseur. La clé Replicate passe par la passerelle personnelle vers `api.replicate.com` uniquement.
- localStorage n'est pas présenté comme un coffre-fort. Le chiffrement au repos existant (coffre ORIA) s'applique aussi à la clé Replicate.
- Les caches et les données existantes (clés, conversations, galeries) sont conservés : l'application monte seulement de version.
- Aucun déploiement, aucun service payant, aucune nouvelle origine, aucun abonnement. L'aperçu « essai-fun » et la publication officielle ne se font **que si tu lances toi-même** les scripts du pack. La publication officielle demande en plus de taper OUI.
