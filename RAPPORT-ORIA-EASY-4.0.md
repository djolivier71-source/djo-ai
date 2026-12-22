# ORIA EASY 4.0 — intégration de Portrait Studio

## 1. Analyse des deux fichiers fournis

| | Android Mobile 2.0 (APK) | Windows PRO 1.8 (ZIP) |
|---|---|---|
| Interface | Page web complète, en clair dans `assets/` (HTML, CSS, JS) | Même page web, dans `web/` |
| Moteur photo | `effects.js`, `presets.js`, `simple.js` | Fichiers **identiques** (simple.js : 2 lignes de libellé en plus côté Android) |
| Galerie | IndexedDB `ORIA-Portraits-v2` (navigateur) ou Photos Android (natif) | Dossier Windows, via le pont Python `gallery_local.py` |
| Partie native | Petit pont Java compilé (`classes.dex`) : appareil photo, enregistrement dans Photos et Téléchargements, partage, thème | Pont Python `bridge.py` vers ComfyUI (Krea2 Turbo) |
| Réseau | Aucun appel réseau (vérifié : 0 requête externe) | ComfyUI local (127.0.0.1) |

Le code web prévoit déjà un fonctionnement **sans Android** : il bascule automatiquement sur le sélecteur de fichier, la galerie du navigateur et le téléchargement. Je l'ai vérifié tel quel dans Chromium.

**Base retenue : Android 2.0.** C'est la version testée en mode avion. Les ajouts de Windows 1.8 (bibliothèque de workflows, prompt libre envoyé à ComfyUI, pont Python, galerie dans un dossier Windows) dépendent tous d'un PC avec ComfyUI ou Python. Ils ne conviennent pas à une application familiale pour téléphone.

### Ce qui manque (sans bloquer l'intégration)
- **Sources Java de l'APK** : seul le code compilé est fourni. Il faut l'archive `ORIA_Portrait_Studio_SOURCES_ET_SIGNATURE_PRIVEE` (mentionnée dans le LISEZ-MOI) pour reconstruire ou mettre à jour l'APK. Garde-la privée.
- **`sw.js` et `manifest.webmanifest`** du mode web de Portrait Studio : référencés par `mobile.js` mais absents de l'APK. Ce n'est pas gênant : le service worker et le manifeste d'ORIA EASY les remplacent.

## 2. Ce qui a été fait (EASY uniquement)
- **Portrait Studio** est intégré dans `easy/studio/`, avec toutes ses fonctions :
  - 12 rendus simples et le mode Expert ;
  - 400 presets répartis en 40 collections ;
  - 30 effets superposables ;
  - avant / après ;
  - export PNG, JPG et WebP ;
  - galerie « Mes portraits » ;
  - photo d'identité 35 × 45 mm ;
  - générateur de prompts ;
  - entretien ;
  - thèmes.
- **Accueil EASY** : une grande carte « Portrait Studio — Hors connexion » en tête. En dessous, la section « Avec l'IA en ligne (facultatif) » regroupe Chat, Image, Vidéo, Caricature et Mes créations. Ces modules sont inchangés.
- **Un seul service worker**, celui d'EASY. Il met en cache le Studio. Le message « Prêt hors ligne » n'apparaît que si tous les fichiers sont réellement en cache.
- **Retour** : un bouton « ← ORIA EASY » dans le Studio ; le raccourci « Portrait Studio » est ajouté à l'icône de l'application.
- **Données séparées** :
  - le Studio garde sa base `ORIA-Portraits-v2` et ses réglages `oria.*` ;
  - EASY garde `oe_` et `oria-easy` ;
  - aucune donnée n'est effacée.
- **ORIA PRO 3.1 n'est pas modifié** : ses 39 fichiers sont identiques au dernier commit (vérifié par sha256), et le Studio n'y apparaît pas.

## 3. Tests (Chromium, serveur local Cloudflare `wrangler pages dev`)
- **`tests/e2e-easy40.js` : 27/27 réussis.**
  - Accueil : carte Studio et 5 modules en ligne conservés.
  - « Prêt hors ligne » confirmé.
  - En **mode avion** : réouverture, import, rendu, mode Expert, collections, export enregistré dans Mes portraits, photo d'identité, retour vers EASY.
  - Données EASY conservées.
  - Affichage en 360, 768 et 1440 px sans débordement.
  - PRO inchangé.
  - 0 requête externe et 0 erreur JavaScript.
- **Non-régression** : 138/138, 87/87 et 66/66 réussis. Seuls les numéros de version et le nombre de raccourcis ont été mis à jour dans ces tests.
- **Non testé** : vrais téléphones Android et iPhone, Safari, Firefox.

## 4. Différences avec l'APK (à savoir)
ORIA EASY est une application web installable (PWA), **pas un APK natif**.
- **Export** : le fichier est téléchargé (dossier Téléchargements). Il n'est pas enregistré directement dans Photos comme avec l'APK. La copie dans « Mes portraits » reste disponible.
- **Appareil photo** : il passe par le sélecteur du navigateur.
- **iPhone et iPad** : Safari peut effacer les données d'un site peu utilisé. Il faut installer EASY sur l'écran d'accueil et exporter régulièrement les portraits importants.
- **L'APK 2.0 reste utilisable** à côté d'EASY, de manière indépendante.

## 5. Suite
- Rien n'est déployé.
- Après ton essai, je peux préparer `ORIA-EASY-4.0-PACK.zip` avec le script de déploiement habituel, limité à EASY.
- Le module Caricature 3.2 attend toujours ta validation visuelle. EASY 4.0 conserve la Caricature 3.1.
