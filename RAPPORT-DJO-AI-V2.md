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

Comparaison avec la documentation officielle actuelle (wiki.agnes-ai.com, consultée le 21/12/2026) :

| Utilisé dans la v1 | Constat | v2 |
|---|---|---|
| `agnes-3.0-flash` (chat, 1er choix) | **Documenté**, gratuit actuellement (offre d'essai) | Conservé, modèle par défaut |
| `agnes-2.5-flash` (chat, secours) | **N'est plus dans la documentation actuelle** | Gardé seulement en secours (marqué « ancien ») |
| `agnes-image-2.5-flash` | Documenté, gratuit actuellement | Conservé par défaut, plus 2.1 et 2.0 Flash |
| `agnes-video-v2.0` (formule « Gratuite ») | **N'est plus dans la documentation actuelle** (seulement dans l'ancien catalogue GitHub de juillet 2026) | Proposé en dernier sous « Ancien modèle v2.0 », avec avertissement |
| `agnes-video-2.5-flash` (formule « Payante ») | Documenté, **gratuit pour une durée limitée** (tarif public 0,025 $/s) | Modèle par défaut |
| — | `agnes-video-2.5` et `agnes-video-3.0-preview` documentés | Ajoutés |
| Choix « Gratuite / Payante » | Dépassé | Remplacé par un choix de modèle. Les deux anciennes formules sont converties en `agnes-video-2.5-flash` (gratuit actuellement et documenté). |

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

Sources :
- **Documentation officielle complète** `https://wiki.agnes-ai.com/llms-full.txt` (lue le 21/12/2026), pages Agnes 3.0 Flash, Agnes Image 2.5 Flash, Agnes Video 2.5, Agnes Video 2.5 Flash, Agnes Video 3.0 Preview et Tarifs.
- Dépôt GitHub officiel `AgnesAI-Labs/AgnesAI-Models` (catalogue du 30/07/2026, **plus ancien** que le wiki : il mentionne encore v2.0 et 2.5 Flash pour le chat).

| Modèle (identifiant officiel) | Entrées | Paramètres utilisés (conformes à la doc) | Prix (doc Tarifs) |
|---|---|---|---|
| `agnes-video-2.5-flash` | texte (`mode: text`), image (`mode: keyframe`, `first_frame`, `last_frame`) | `seconds` "4" à "12" (chaîne), `size` "720P" uniquement, `aspect_ratio` 21:9 / 16:9 / 4:3 / 1:1 / 3:4 / 9:16 | **0 $ actuellement** (tarif public 0,025 $/s) |
| `agnes-video-2.5` | idem | `size` 720P / 1080P / 1K / 2K | 0,025 / 0,040 / 0,040 / 0,055 $/s |
| `agnes-video-3.0-preview` | **texte uniquement** (`mode: text`) | `seconds` (exemple "5"), `size` "1080P", `aspect_ratio` (exemple "16:9") | 0,08 $/s, accès prioritaire via l'Agent Plan |
| `agnes-video-v2.0` | texte, image | `width`, `height`, `num_frames`, `frame_rate` (d'après l'ancien catalogue) | **tarif inconnu** |
| `agnes-image-2.5-flash` (et 2.1, 2.0) | texte, `extra_body.image` (URL publique **ou data URI**) | `size` 1K–4K, `ratio` 1:1, 3:4, 4:3, 16:9, 9:16, 2:3, 3:2, 21:9, `extra_body.response_format` | **0 $ actuellement** (tarif public 0,010 à 0,024 $/image) |
| `agnes-3.0-flash` | chat, images, streaming | `chat_template_kwargs.enable_thinking` | **0 $ actuellement** |

Points de la doc appliqués dans le code :
- Suivi : `GET /agnesapi?video_id=…&model_name=…`, champ `url` au premier niveau, statuts `queued`, `in_progress`, `completed`, `failed`.
- 3.0 Preview : « un délai de suivi dépassé ne veut pas dire échec : garder le `video_id` et continuer à interroger plutôt que de relancer une génération payante ». C'est exactement le comportement de la v2 (suivi de 60 min pour 3.0, reprise possible, aucune relance).
- « Si la création expire avant de renvoyer un identifiant, vérifier les relevés avant de relancer » : c'est le statut « Statut inconnu » de la v2.
- Pour les vidéos 2.5, `first_frame` et `last_frame` doivent être des **adresses publiques**. La v2 envoie l'adresse publique d'Agnès quand l'image a été créée dans Djo AI. Une photo de l'appareil est envoyée en données intégrées (data URI), avec un avertissement avant l'envoi.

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
- Choix entre les modèles officiels sous forme de cartes, avec le prix par seconde ou « Gratuit actuellement ». 2.5 Flash est le modèle par défaut ; l'ancien v2.0 est placé en dernier, avec un avertissement.
- Texte → vidéo et image → vidéo. Le modèle 3.0 Preview n'accepte que du texte : l'image de départ est alors désactivée, avec une explication.
- Choix de la **durée**, de la **résolution** et du **format** (vertical, horizontal, carré ; d'autres formats en mode expert), limités aux valeurs de chaque modèle.
- **Coût** affiché en permanence, avec trois états distincts : « Gratuit temporairement », « Payant » (tarif public) et « Tarif inconnu ».
- **Confirmation obligatoire** avant chaque vidéo, avec le récapitulatif et le coût.
- **Un seul envoi, jamais de relance automatique.** En cas de coupure pendant l'envoi, la vidéo passe en « Statut inconnu » avec un conseil : vérifier la console Agnès avant de relancer.
- Suivi de progression (pourcentage, statut, barre).
- **Reprise** : les vidéos en cours sont enregistrées. À la réouverture de l'app, au retour de la connexion ou au retour sur l'app, le suivi reprend, toujours **avec la clé qui a créé la vidéo**. Le suivi est gratuit.
- Bouton « Arrêter le suivi » (la création continue chez Agnès), puis « Reprendre le suivi ».
- Bouton « Reprendre les réglages » après un échec : remplit le formulaire, mais il faut **appuyer à nouveau** sur « Créer » et confirmer.
- Téléchargement, partage et sauvegarde automatique dans la Galerie. Si le fichier ne peut pas être récupéré, un avertissement « lien temporaire » s'affiche.
- Image de fin (`last_frame`) pour les modèles 2.5, en mode expert.

### Images
- Modèle `agnes-image-2.5-flash` par défaut ; 2.1 et 2.0 en mode expert. Les images créées gardent leur adresse publique, pour pouvoir être animées par les modèles 2.5.
- Résolutions 1K et 2K (3K et 4K en mode expert, car leur limite est d'une à deux images par minute).
- Formats Portrait, Carré, Paysage (et 3:4, 2:3, 4:3, 3:2, 21:9 en mode expert).
- Images de référence (4 au maximum, le coût des images au-delà de 3 est compté).
- Bouton **🎬 Animer**, qui choisit un modèle vidéo compatible.
- Coût affiché, confirmation à chaque fois, un seul envoi par image.

### Chat
- Conversations existantes conservées.
- Nouvelle conversation, liste de toutes les conversations, **suppression individuelle avec confirmation**.
- **Copier** un message ou toute la conversation. **Exporter** en Markdown, en texte, ou toutes les conversations en JSON (sauvegarde).
- Une demande d'image dans le Chat demande maintenant confirmation, car elle est payante.
- Modèle `agnes-3.0-flash` par défaut. 3.0 Pro et 2.5 Pro (payants au jeton) sont disponibles en mode expert. En cas de panne, le Chat passe seulement sur des modèles gratuits ou anciens, jamais automatiquement sur un modèle Pro payant.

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
- l'ancien choix « Gratuite » ou « Payante », converti en `agnes-video-2.5-flash` (documenté et gratuit actuellement).

Un test crée des données au format de la v1, ouvre la v2 et vérifie que tout est présent.

---

## 5. Tests

### Réellement testés (API Agnès simulée, Chromium automatisé) : 59 sur 59 réussis

- Préservation des données de la v1 : clés, conversations, prénom, galerie, migration du choix vidéo.
- Absence de clé API dans le code. Absence de clé dans le journal.
- Vidéo : annuler n'envoie rien. La confirmation affiche le coût. Un seul envoi. Contenu exact des requêtes pour 2.5 Flash, v2.0 (image → vidéo) et 3.0 Preview (texte seul). Suivi avec la bonne clé. Téléchargement et sauvegarde dans la galerie.
- Coupure réseau pendant l'envoi : statut inconnu, **aucune relance**. Erreur 400 : message en français, une seule tentative.
- **Reprise après fermeture de l'app** : le suivi reprend **sans nouvelle création facturable**.
- Images : confirmation et coût, requête conforme (modèle, résolution, format). Erreur 500 : une seule tentative. Bouton « Animer » : l'image est envoyée à la vidéo par son adresse publique (`first_frame`, mode `keyframe`). Affichage de l'offre d'essai.
- Chat : le modèle `agnes-3.0-flash` est bien utilisé.
- Chat : streaming, nouvelle conversation, export Markdown, suppression avec confirmation, liste des conversations.
- Musique : composition (simulée), synthèse et enregistrement WAV.
- Galerie : filtres, téléchargement individuel, suppression annulée puis confirmée.
- Entretien : espace de stockage, nettoyage du cache sans perte, mode expert.
- Aucune requête vers Internet, aucune erreur JavaScript.
- **7 tailles d'écran** : Android 360 px, Galaxy Fold fermé 344 px, Fold ouvert 673 px et 884 px, iPhone 390 px, iPad 820 px, ordinateur 1440 px. Ni débordement horizontal ni bouton trop petit, sur les 6 écrans de l'app.
- Service worker actif et **ouverture hors connexion**.

### À tester avec l'API réelle (non testé : appels payants ou accès réseau impossible)

1. **Agnes Video 3.0 Preview** : seules les valeurs confirmées par la doc sont proposées (5 s, 16:9, 1080P). L'accès de ta clé à ce modèle payant reste à vérifier.
2. **Image de l'appareil → vidéo 2.5** : la doc demande une adresse publique. L'envoi en data URI (comme dans la v1) n'est pas documenté. Les images créées dans Djo AI, elles, sont envoyées par leur adresse publique, conformément à la doc.
2 bis. **`agnes-video-v2.0`** : n'est plus documenté. Il faut vérifier qu'il fonctionne encore pour ta clé.
3. Format exact des réponses réelles : champ de l'identifiant vidéo, statuts, emplacement du lien final. Le code accepte les variantes connues.
4. Images 3K et 4K, et formats 2:3, 3:2, 21:9.
5. Accès de ta clé aux modèles payants (`agnes-3.0-pro`, `agnes-2.5-pro`, `agnes-video-2.5` en 1080P et 2K, `agnes-video-3.0-preview`).
6. Tarifs et gratuité réels sur ton compte : le coût affiché est le tarif public.
7. Installation réelle sur les appareils : Android, Galaxy Fold, iPhone, iPad, Windows, macOS. Les tests ont simulé les tailles d'écran, pas les vrais appareils.
8. Dictée vocale et lecture à voix haute sur chaque appareil (inchangées par rapport à la v1).

**Conseil pour le premier test réel** : commence par une vidéo `agnes-video-2.5-flash` de 4 s (gratuite actuellement d'après la page Tarifs), d'abord en texte → vidéo, puis en animant une image créée dans Djo AI.

---

## 6. Avant publication

- Relire et tester la branche `claude/djo-ai-v2`. Par exemple, ouvrir l'aperçu GitHub Pages d'une copie, ou lancer `python3 -m http.server` en local.
- Fusionner avec `main` **uniquement après ta validation**.
- Après la mise en ligne, l'ancienne version reste en cache au plus une ouverture : le service worker charge d'abord la version en ligne.

---

## 7. Corrections finales (après relecture)

| # | Demande | Correction |
|---|---|---|
| 1 | Photos du téléphone et vidéo | Agnès ne documente pas l'envoi d'une photo de l'appareil (data URI) pour la vidéo : la doc demande une adresse publique. L'app l'indique comme **« essai non garanti »** sur l'écran et avant l'envoi, et le bouton devient « Essayer quand même (non garanti) ». La méthode conforme est indiquée : créer l'image dans Djo AI, puis « Animer » (envoi par adresse publique). |
| 2 | Video 3.0 Preview | Limité aux valeurs confirmées : 5 s, 16:9, 1080P, texte seulement. |
| 3 | Tarifs | Trois états distincts partout : 🟢 Gratuit temporairement (2.5 Flash, images, 3.0 Flash), 💶 Payant (2.5, 3.0 Preview, chats Pro), 🟠 Tarif inconnu (v2.0, ancien 2.5 Flash texte). L'option « ne plus demander » des images est supprimée : chaque génération est confirmée. Le secours automatique du chat ne passe que par Agnes 3.0 Flash (gratuit temporairement), jamais par un modèle payant ou de tarif inconnu. |
| 4 | Clés API | Tests ajoutés : aucune clé dans les fichiers distribués, les exports (Markdown et JSON) ni le journal. Les messages d'erreur sont aussi nettoyés. Le script du pack USB refuse de créer le pack s'il détecte une clé. |
| 5 | Design et modules | Design, logo, moteur musical et mode simple inchangés. Seuls des textes et des listes de valeurs ont été modifiés. « Nettoyer le cache » ne touche plus qu'aux caches de Djo AI. |
| 6 | Version de test | Prévue à l'adresse `https://djolivier71-source.github.io/djo-ai-test/`, dans un dépôt séparé, sans toucher à la version publiée (voir ci-dessous). |
| 7 | Guide familial | `distribution/GUIDE-FAMILLE.html` |
| 8 | Pack USB | `outils/creer-pack-usb.sh` crée `DjoAI-2.0-test.zip` : guide, instructions par appareil, QR code, application v2, v1 de secours, procédure de retour, empreintes SHA-256. Aucun APK n'est nécessaire : l'app s'installe depuis le navigateur. |
| 9 | Données et retour | Test ajouté : la v1 relit les données écrites par la v2. Procédure dans `distribution/RETOUR-VERSION-PRECEDENTE.md`. |

**Hébergement de la version de test.** GitHub Pages ne publie qu'un site par dépôt, et le site de `djo-ai` vient de `main`. La version de test doit donc passer par un **dépôt séparé `djo-ai-test`**. Comme elle est sur la même adresse de base (`djolivier71-source.github.io`), elle retrouve les données existantes sur Android et sur ordinateur. Un service tiers (de type raw.githack) a été écarté : d'autres sites y partagent la même adresse de base et pourraient lire les clés.

Tests : **59 sur 59 réussis** avec l'API simulée. Aucune génération payante, aucune fusion avec `main`.

**Version de test en ligne (vérifiée le 21/12/2026)** : https://djolivier71-source.github.io/djo-ai-test/ (guide : `/guide/`). Vérifications : tous les fichiers sont servis, le service worker est actif, l'app s'ouvre hors connexion, le QR code du guide s'affiche, aucune erreur JavaScript et aucun appel à Agnès sans action de l'utilisateur. La version publiée `djo-ai` sert toujours la v1.
