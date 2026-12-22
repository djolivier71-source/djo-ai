# ORIA Caricature Studio — intégration Fotor (ORIA PRO 3.2 / ORIA EASY 4.1, version d'essai)

Date : 22/12/2026. Rien n'a été déployé. Les applications en ligne (oria-pro.pages.dev en 3.1, oria-easy.pages.dev en 3.1) ne sont pas modifiées.

## 1. Ressources Fotor : ce qui est réellement accessible et exploitable

| Ressource | Accessible | Constat |
|---|---|---|
| github.com/fotor-ai/fotor-sdk | Oui | SDK **Python** (v0.1.10, licence MIT), asynchrone. Pas de SDK JavaScript : impossible à exécuter dans un téléphone ou un navigateur. ORIA reprend **exactement les mêmes appels HTTP** que le SDK. |
| docs.fotor.com | Oui | Référence de l'OpenAPI : img2img, Image Generation, tâches, crédits, agrandissement, détourage. |
| developers.fotor.com | Oui | Clés API (Settings → API Key Management), offres en tokens, listes de styles. |
| API `api-b.fotor.com` | Oui | **CORS ouvert** (`Access-Control-Allow-Origin: *`) vérifié sans clé et sans coût : le navigateur appelle Fotor directement. Aucune passerelle ni serveur n'est nécessaire, et l'appli ne dépend d'aucun ordinateur. |
| Conditions d'utilisation, prix en € | **Non** | Pages hébergées sur www.fotor.com, non lisibles ici. **Prix des recharges inconnus : considérés payants.** |

### Les styles de la page « Caricature Maker » ne sont pas dans l'API

Les 9 styles des captures (Marker Pen Magic, Color Pencil Charm, Sketch Vibes, 3D Fun Pop…) sont ceux de l'outil du **site web** Fotor. Ils **ne sont pas exposés** par l'OpenAPI :
- img2img : 54 modèles de style (Sketch, 3D Cartoon, Vintage Comics, Christmas…) ;
- text2img : 25 modèles ;
- headshot : 201 modèles.

Aucun d'eux n'est une caricature. Le service est en **1 token/image** et n'exagère pas les traits.

**Solution retenue :** l'API **Image Generation** de Fotor (`POST /v1/aiart/imagegeneration/{modèle}`). On lui envoie la photo en référence et une consigne artistique écrite par ORIA pour chaque style et chaque niveau d'exagération. Les modèles utilisés (Gemini 2.5 Flash Image et Gemini 3 Pro Image) **redessinent** vraiment la personne en conservant sa ressemblance : ce n'est ni une déformation ni un filtre.

### Coûts réels (documentation Fotor)

| Qualité dans ORIA | Modèle | Taille (3:4) | Tokens | Usage |
|---|---|---|---|---|
| Essai rapide | gemini-2.5-flash-image | 864 × 1184 | 5 | écran, choisir le style |
| Haute qualité A4 | gemini-3-pro-image-preview | 1792 × 2400 | 15 | A4 ≈ 205 ppp |
| Impression A3 | gemini-3-pro-image-preview | 3584 × 4800 | 30 | A3 ≈ 290 ppp, A4 ≈ 410 ppp |

Selon Fotor :
- **50 tokens sont offerts** à l'inscription développeur ;
- les offres Basic (2 000 tokens) et Advanced (10 000 tokens) sont payantes, prix en € non lus ;
- un échec n'est pas facturé ;
- aucune limite de débit n'est annoncée.

## 2. Ce qui a été fait (module Caricature commun à PRO et EASY)

- **Fournisseur « Fotor »** : il apparaît dans *Mes fournisseurs IA* (PRO). Chaque utilisateur colle **sa propre clé** dans le module Caricature.
  - La clé est rangée dans le coffre chiffré de l'appareil, et n'est jamais présente dans le code ni dans le pack.
  - Elle n'est envoyée qu'à Fotor (`Authorization: Bearer`).
  - Elle est vérifiée par `GET /v1/credits`, qui est gratuit et affiche le solde.
- **Nouveau mode « Caricature artiste »** (par défaut). Les modes « IA Agnès » et « Filtres photo » (hors connexion) sont conservés.
- **11 styles avec aperçu visuel :**
  - Feutres ;
  - Crayons de couleur ;
  - Crayon graphite (N&B) ;
  - Montmartre ;
  - Humoristique ;
  - 3D grosse tête / petit corps ;
  - **Couple et famille** (photo de groupe, ou jusqu'à 4 photos) ;
  - Aquarelle ;
  - Peinture à l'huile ;
  - Vintage ;
  - Pop art BD.

  Après une première création, l'aperçu du style montre **ta propre caricature**.
- **Exagération :** Légère / Prononcée / Extrême.
- **Avant chaque création :**
  1. lecture gratuite du solde ;
  2. si le solde est insuffisant, la création est bloquée et **rien n'est envoyé** ;
  3. sinon, une confirmation indique le coût en tokens et le solde restant.
- **Pendant la création :**
  - **une seule demande** est envoyée, jamais relancée automatiquement, même en cas d'échec ou de double clic ;
  - le suivi (`GET /v1/aiart/tasks/{id}`, gratuit) se fait toutes les 3 s.
- **Résultat :**
  - comparateur avant/après ;
  - **résolution d'impression A4/A3 affichée** ;
  - export PNG/JPG et partage ;
  - enregistrement automatique dans la galerie.
- **Versions :** PRO 3.2.0 et EASY 4.1.0 (service workers mis à jour, mises à jour sans effacer les données).
  - Mode sombre conservé.
  - Portrait Studio hors connexion intact.

Fichiers modifiés : `caricature.js`, `providers.js`, `ui3.js`, `index.html`, `styles.css`, `easy.js`, `app.js`, `sw.js`, `easy/sw.js`, `easy/index.html` (généré), manifests, `outils/build-editions.py`.

## 3. Tests (API Fotor SIMULÉE : aucun appel réel, aucun token consommé)

- `tests/e2e-fotor.js` : **62/62** (PRO et EASY), aussi sur le site du pack. Couvre :
  - clé chiffrée ;
  - annulation sans envoi ;
  - A4 1792×2400 ;
  - consigne style + niveau ;
  - photo en base64 ;
  - galerie ;
  - export PNG ;
  - solde insuffisant ;
  - essai rapide ;
  - famille avec 3 photos ;
  - échec sans relance ;
  - double clic ;
  - autres modes intacts ;
  - aucune autre adresse contactée ;
  - 0 erreur JS ;
  - 360 px.
- Non-régression :

  | Suite | Résultat |
  |---|---|
  | e2e-v3 | **138/138** |
  | e2e-oria | **87/87** |
  | e2e-oria31 | **68/68** |
  | e2e-easy40 (Portrait Studio, hors connexion) | **27/27** |

- Script PowerShell d'aperçu, simulé :
  - vérification SHA-256 ;
  - refus sans « ESSAI » ;
  - publication sur la **branche d'aperçu `essai-fotor`** uniquement.

### Non vérifié (honnêtement)
- **Aucune vraie caricature n'a été générée** : pas de clé, et pas d'appel payant sans ton accord. La qualité réelle des styles dépend du modèle et des consignes ; elle reste à juger sur tes premières créations.
- L'envoi de la photo en data URI dans `imagegeneration` est documenté par Fotor pour les clients « serverless » mais n'a pas été essayé en réel. S'il était refusé, ORIA afficherait l'erreur sans relancer ; il faudrait alors passer par l'envoi signé (`/v1/upload/sign`).
- Le téléchargement du résultat depuis le serveur d'images de Fotor (CORS inconnu) : en cas de blocage, l'image est gardée par son adresse.
- Pas testé : vrais téléphones, Safari, Windows PowerShell 5.1.

## 4. Essayer aujourd'hui : `livraison/ORIA-ESSAI-FOTOR.zip`

- **Sur l'ordinateur :** « 1 - ESSAI SUR CET ORDINATEUR.cmd » lance `http://127.0.0.1:8643/easy/`. Rien n'est publié.
- **Sur les téléphones :** « 2 - ESSAI SUR LES TÉLÉPHONES.cmd » publie un **aperçu** à `https://essai-fotor.oria-pro.pages.dev/easy/`.
  - Les adresses officielles ne changent pas.
  - L'aperçu est gratuit et supprimable.
  - Il faut taper ESSAI pour confirmer.
- **Conseil :** une création « Essai rapide » à 5 tokens pour valider le rendu, puis A4 (15) ou A3 (30) pour l'impression.
