# Djo AI 2.0 — Rapport d'audit et de mise à jour

Branche : `claude/djo-ai-v2` (créée à partir de `main`, qui n'a pas été modifiée).
Rien n'a été fusionné ni déployé. Aucune génération payante n'a été lancée : tous les tests ont utilisé une API Agnès simulée.

---

## 1. Audit technique de la version existante

L'application était un fichier unique `index.html` (HTML, CSS et JavaScript, environ 900 lignes) avec un manifeste et des icônes. C'était une application web installable, mais sans service worker.

### Problèmes de facturation (les plus graves)

| # | Problème | Risque |
|---|----------|--------|
| 1 | La création vidéo était **renvoyée automatiquement pendant 30 minutes** après une erreur « timeout », « Failed to fetch », 502, 503 ou 504. | **Double facturation** : la demande avait pu être reçue par Agnès avant la coupure. |
| 2 | Les images étaient envoyées **jusqu'à 2 fois** en cas d'erreur (fonction `post(..., 2)`). | Double facturation possible. |
| 3 | **Aucune confirmation** ni coût affiché avant une vidéo ou une image payante. | Dépenses involontaires. |
| 4 | Le suivi d'une vidéo pouvait utiliser **une autre clé** que celle qui l'avait créée (rotation `keyIdx`). | Suivi en échec et vidéo perdue alors qu'elle était facturée. |
| 5 | Le suivi était perdu si l'app était fermée : **pas de reprise**. | Vidéo payée mais jamais récupérée. |

### Modèles obsolètes ou non documentés

| Utilisé dans la v1 | Constat | v2 |
|---|---|---|
| `agnes-3.0-flash` (chat, en premier choix) | **Absent du catalogue officiel Agnès.** Il existe selon des sources tierces (Artificial Analysis), mais n'est pas documenté. | Remplacé par `agnes-2.5-flash` (documenté). `agnes-3.0-flash` reste proposé en mode expert, marqué « à confirmer ». |
| `agnes-2.5-flash` (chat, en secours) | Documenté | Conservé |
| `agnes-image-2.5-flash` | Page officielle sur le wiki Agnès | Conservé par défaut. Ajout de 2.1 Flash et 2.0 Flash. |
| `agnes-video-v2.0` / `agnes-video-2.5-flash` | Documentés | Conservés. Ajout de `agnes-video-2.5` et `agnes-video-3.0-preview`. |
| Choix « Gratuite / Payante » | Trop limité | Remplacé par un choix entre 4 modèles. L'ancien réglage est repris automatiquement. |

### Sécurité

- **Injection HTML possible** : des adresses reçues de l'API (images, vidéos, pochettes) étaient insérées dans la page sans échappement. **Corrigé** : `safeUrl()` n'accepte que les adresses http(s), blob et data image/vidéo/audio, et les échappe.
- **Pas de politique de sécurité du contenu (CSP)** : script en ligne obligatoire. **Corrigé** : le JavaScript est maintenant dans `app.js`, et une CSP interdit les scripts externes et en ligne.
- **Zoom bloqué** (`maximum-scale=1`), ce qui posait un problème d'accessibilité. **Corrigé.**
- **Clés API** : il n'y en a aucune dans le code (vérifié par un test automatique). Elles restent dans le navigateur de l'utilisateur, ce qui est inévitable pour une app sans serveur. Elles sont désormais **masquées dans le journal technique**, et la suppression d'une clé demande une confirmation.
- La galerie supprimait un élément **sans confirmation**. **Corrigé.**

### Autres défauts corrigés

- Fuite mémoire : les adresses temporaires (`blob:`) de la galerie n'étaient jamais libérées.
- Pas de service worker : l'app ne s'ouvrait pas sans connexion. **Ajout de `sw.js`.** Il ne met jamais en cache l'API ni les créations.
- Si le stockage était plein, la sauvegarde dans la galerie échouait sans prévenir l'utilisateur. Un message s'affiche maintenant.
- Messages d'erreur bruts en anglais (« HTTP 400 », messages de l'API). Ils sont remplacés par des explications en français selon le code d'erreur.
- Le texte alternatif du logo était « OAI » ; il devient « Djo AI ». Le logo n'a pas changé.

---

## 2. Vérification de la documentation Agnès

Sources consultées :
- Dépôt officiel **github.com/AgnesAI-Labs/AgnesAI-Models**, catalogue du 30/07/2026 (lu en entier) : URL de base, modèles texte et image, `agnes-video-v2.0`, suivi via `GET /agnesapi?video_id=`, codes d'erreur.
- **Wiki officiel wiki.agnes-ai.com** (pages Agnes Video 2.5, 2.5 Flash, 3.0 Preview, Image 2.5 Flash, tarifs). Ces pages n'étaient **pas accessibles directement** depuis l'environnement de travail (réseau restreint). Les paramètres ont été relevés à partir d'extraits de ces pages, obtenus par recherche web.

| Modèle (identifiant officiel) | Entrées | Paramètres utilisés | Tarif public |
|---|---|---|---|
| `agnes-video-v2.0` | texte, image (`image`) | `width`, `height`, `num_frames` (81 / 121 / 161 / 241, règle 8n+1), `frame_rate` 24 | ≈ 0,005 $/s (non confirmé, annoncé gratuit) |
| `agnes-video-2.5-flash` | texte, image (`mode: keyframe`, `first_frame`, `last_frame`) | `seconds` "4" à "12", `size` "720P" uniquement, `aspect_ratio` | 0,025 $/s |
| `agnes-video-2.5` | texte, image (`first_frame`, `last_frame`) | `seconds` "4" à "12", `size` 720P / 1080P / 1K / 2K, `aspect_ratio` | 0,025 à 0,055 $/s |
| `agnes-video-3.0-preview` | **texte uniquement** (`mode: text`) | `seconds`, `size` "1080P", `aspect_ratio` | 0,08 $/s |
| `agnes-image-2.5-flash` / `2.1-flash` / `2.0-flash` | texte + jusqu'à 4 images de référence | `size` 1K / 2K / 3K / 4K, `ratio` 1:1, 3:4, 4:3, 16:9, 9:16, 2:3, 3:2, 21:9 | 0,010 à 0,024 $/image (annoncé gratuit actuellement) |
| `agnes-2.5-flash`, `agnes-2.0-flash`, `agnes-1.5-flash` | chat, vision, streaming | — | texte, coût négligeable |

**Musique** : Agnès ne propose **aucune API de musique** documentée. Le module garde son fonctionnement d'origine, sans fonction inventée : le chat Agnès écrit la partition, puis le téléphone la joue et l'enregistre en WAV. Le compositeur intégré prend le relais sans connexion.

---

## 3. Modifications réalisées

### Fichiers
- `index.html` : structure seulement (le JavaScript et le CSS sont maintenant à part).
- `styles.css` : **CSS d'origine repris à l'identique** (mêmes couleurs, même dégradé rose-violet, même fond sombre), plus des ajouts pour les grands écrans et les boutons.
- `app.js` : logique de l'application. Le moteur musical d'origine est repris sans modification.
- `sw.js` : nouveau service worker (installation et ouverture hors connexion).
- `manifest.webmanifest` : ajout de `id`, `orientation: any` et `categories`. Les icônes sont inchangées.
- `tests/e2e-api-simulee.js` : 50 tests automatiques avec une API simulée.

### Vidéo (prioritaire)
- Choix entre les 4 modèles officiels sous forme de cartes, avec le prix par seconde.
- Texte → vidéo et image → vidéo. Le modèle 3.0 Preview n'accepte que du texte : l'image de départ est alors désactivée, avec une explication.
- Choix de la **durée**, de la **résolution** et du **format** (vertical, horizontal, carré ; d'autres formats en mode expert), limités aux valeurs de chaque modèle.
- **Coût estimé** affiché en permanence.
- **Confirmation obligatoire** avant chaque vidéo, avec le récapitulatif et le coût.
- **Un seul envoi, jamais de relance automatique.** En cas de coupure pendant l'envoi, la vidéo passe en « Statut inconnu » avec un conseil : vérifier la console Agnès avant de relancer.
- Suivi de progression (pourcentage, statut, barre).
- **Reprise** : les vidéos en cours sont enregistrées. À la réouverture de l'app, au retour de la connexion ou au retour sur l'app, le suivi reprend, toujours **avec la clé qui a créé la vidéo**. Le suivi est gratuit.
- Bouton « Arrêter le suivi » (la création continue chez Agnès), puis « Reprendre le suivi ».
- Bouton « Reprendre les réglages » après un échec : remplit le formulaire, mais il faut **appuyer à nouveau** sur « Créer » et confirmer.
- Téléchargement, partage et sauvegarde automatique dans la Galerie. Si le fichier ne peut pas être récupéré, un avertissement « lien temporaire » s'affiche.
- Image de fin (`last_frame`) pour les modèles 2.5, en mode expert.

### Images
- Modèle `agnes-image-2.5-flash` par défaut ; 2.1 et 2.0 en mode expert.
- Résolutions 1K et 2K (3K et 4K en mode expert, car leur limite est d'une à deux images par minute).
- Formats Portrait, Carré, Paysage (et 3:4, 2:3, 4:3, 3:2, 21:9 en mode expert).
- Images de référence (4 au maximum, le coût des images au-delà de 3 est compté).
- Bouton **🎬 Animer**, qui choisit un modèle vidéo compatible.
- Coût estimé, confirmation (avec option « ne plus demander »), un seul envoi par image.

### Chat
- Conversations existantes conservées.
- Nouvelle conversation, liste de toutes les conversations, **suppression individuelle avec confirmation**.
- **Copier** un message ou toute la conversation. **Exporter** en Markdown, en texte, ou toutes les conversations en JSON (sauvegarde).
- Une demande d'image dans le Chat demande maintenant confirmation, car elle est payante.
- Choix du modèle en mode expert ; en cas de panne, passage automatique à un autre modèle documenté.

### Galerie et entretien
- Filtres Tout / Images / Vidéos / Musiques, avec un compteur.
- Bouton ⬇️ sur chaque vignette, plus Télécharger / Partager / Animer / Réutiliser / Supprimer dans la visionneuse.
- Suppression individuelle **avec confirmation**.
- « Supprimer l'historique des conversations » (avec confirmation).
- « **Nettoyer le cache** » : vide les caches, le journal et les vidéos terminées de la liste de suivi. **Les créations, les conversations, le prénom et les clés sont conservés** (vérifié par un test).
- **Espace de stockage utilisé** : détail par type et total (selon ce que le navigateur permet).
- Demande de stockage persistant, pour éviter l'effacement automatique sur iPhone et Android.

### Interface
- Design sombre et couleurs d'origine conservés, interface entièrement en français.
- Boutons d'au moins 40 px (barre de navigation : 52 px).
- **Mode expert** (dans Réglages) : choix des modèles, formats et résolutions supplémentaires, image de fin, journal technique.
- Prénom personnalisable conservé (« Olivier » est gardé pour les utilisateurs déjà installés).
- Bouton « Installer Djo AI » quand le navigateur le propose.

### Compatibilité
- Mise en page adaptée : téléphone, Galaxy Fold fermé (344 px), Galaxy Fold ouvert, tablette et ordinateur (colonnes supplémentaires au-delà de 600 et 900 px).
- Service worker : installation et ouverture hors connexion sur Android, iOS, Windows et macOS.
- Aucune dépendance à l'ordinateur du créateur : site statique, sans serveur ni compilation.

---

## 4. Préservation des données

Les noms de stockage d'origine n'ont pas changé : préfixe `vs_` dans le stockage local et base IndexedDB `voanh-studio` (version 1). La v2 lit les données de la v1 telles quelles :

- les clés API (`vs_keys`),
- les conversations (`vs_chats`, `vs_chatCur`),
- le prénom (`vs_userName`),
- le mode vocal,
- toute la galerie (images, vidéos, musiques),
- l'ancien choix « Payante », converti en modèle `agnes-video-2.5-flash`.

Un test crée des données au format de la v1, ouvre la v2 et vérifie que tout est présent.

---

## 5. Tests

### Réellement testés (API Agnès simulée, Chromium automatisé) : 50 sur 50 réussis

- Préservation des données de la v1 : clés, conversations, prénom, galerie, migration du choix vidéo.
- Absence de clé API dans le code. Absence de clé dans le journal.
- Vidéo : annuler n'envoie rien. La confirmation affiche le coût. Un seul envoi. Contenu exact des requêtes pour 2.5 Flash, v2.0 (image → vidéo) et 3.0 Preview (texte seul). Suivi avec la bonne clé. Téléchargement et sauvegarde dans la galerie.
- Coupure réseau pendant l'envoi : statut inconnu, **aucune relance**. Erreur 400 : message en français, une seule tentative.
- **Reprise après fermeture de l'app** : le suivi reprend **sans nouvelle création facturable**.
- Images : confirmation et coût, requête conforme (modèle, résolution, format). Erreur 500 : une seule tentative. Bouton « Animer ».
- Chat : streaming, nouvelle conversation, export Markdown, suppression avec confirmation, liste des conversations.
- Musique : composition (simulée), synthèse et enregistrement WAV.
- Galerie : filtres, téléchargement individuel, suppression annulée puis confirmée.
- Entretien : espace de stockage, nettoyage du cache sans perte, mode expert.
- Aucune requête vers Internet, aucune erreur JavaScript.
- **7 tailles d'écran** : Android 360 px, Galaxy Fold fermé 344 px, Fold ouvert 673 px et 884 px, iPhone 390 px, iPad 820 px, ordinateur 1440 px. Ni débordement horizontal ni bouton trop petit, sur les 6 écrans de l'app.
- Service worker actif et **ouverture hors connexion**.

### À tester avec l'API réelle (non testé : appels payants ou accès réseau impossible)

1. **Valeurs exactes des paramètres vidéo**, en particulier :
   - durées de `agnes-video-3.0-preview` (seule la durée 5 s figure dans l'exemple officiel ; 10 et 15 s sont proposées d'après l'annonce « jusqu'à 15 s ») ;
   - formats autres que 16:9 pour 3.0 Preview ;
   - dimensions 720p de v2.0 (1280×704, 704×1280, 960×960).
2. **Image → vidéo envoyée en data URI (base64)**. La documentation parle d'URL. La v1 envoyait déjà des data URI ; il faut confirmer qu'Agnès les accepte pour `first_frame` et `last_frame`.
3. Format exact des réponses réelles : champ de l'identifiant vidéo, statuts, emplacement du lien final. Le code accepte les variantes connues.
4. Images 3K et 4K, et formats 2:3, 3:2, 21:9.
5. `agnes-3.0-flash` : existe-t-il pour ta clé ?
6. Tarifs et gratuité réels sur ton compte : le coût affiché est le tarif public.
7. Installation réelle sur les appareils : Android, Galaxy Fold, iPhone, iPad, Windows, macOS. Les tests ont simulé les tailles d'écran, pas les vrais appareils.
8. Dictée vocale et lecture à voix haute sur chaque appareil (inchangées par rapport à la v1).

**Conseil pour le premier test réel** : commence par une vidéo `agnes-video-v2.0` de 3 s en 480p, puis une vidéo 2.5 Flash de 4 s.

---

## 6. Avant publication

- Relire et tester la branche `claude/djo-ai-v2`. Par exemple, ouvrir l'aperçu GitHub Pages d'une copie, ou lancer `python3 -m http.server` en local.
- Fusionner avec `main` **uniquement après ta validation**.
- Après la mise en ligne, l'ancienne version reste en cache au plus une ouverture : le service worker charge d'abord la version en ligne.
