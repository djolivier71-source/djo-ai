# DJO AI 3.0 COLOR EDITION — Rapport de livraison

**Date :** 22/12/2026
**Branche :** `claude/djo-ai-v3-color`, partie de la 2.0 (`c6dc4f7`)
**Version de test :** https://djolivier71-source.github.io/djo-ai-test/
**Version publique (`main`, 1.0) :** non modifiée.

## 1. Protection de l'existant
- **Sauvegardes :** branche `claude/djo-ai-v2` (2.0, intacte sur GitHub), tag local `sauvegarde-v2-avant-v3`, branche `main` (1.0) intacte.
- **Conservés :**
  - le logo et l'identité ;
  - tous les moteurs Agnès (chat, images, vidéos 2.5 Flash / 2.5 / v2.0 / 3.0 Preview) ;
  - la musique (compositeur et synthèse locale, inchangés), la galerie, l'historique, les conversations et les préférences.
- **Mêmes emplacements de stockage** que les versions précédentes (`vs_…`, base `voanh-studio`). La 3.0 ajoute des réglages, elle ne supprime et ne renomme rien.
- **Retours en arrière testés automatiquement :** la 1.0 et la 2.0 relisent les données écrites par la 3.0.
- **Procédure de retour :** `distribution/RETOUR-VERSION-PRECEDENTE.md`.

## 2. Nouveautés
**Design Color Edition**
- Trois thèmes : 🌈 Flashy (par défaut), ☀️ Clair, 🌙 Sombre. Ce dernier reprend le design d'origine.
- Une couleur par module :
  - Chat #2563EB, Images #9333EA, Vidéo #DB2777, Musique #EA580C ;
  - Retouche #0D9488, Voix #4F46E5, Documents #15803D, Outils #EAB308.
- Dégradés, verre dépoli léger, boutons arrondis et cibles tactiles de 40 px ou plus.
- Animations douces, désactivables. Le réglage « réduire les animations » du système est respecté.
- Contraste du thème clair vérifié (≥ 4,5:1).

**Accueil personnalisable**
- Tuiles colorées et modules favoris (bouton « Personnaliser »).
- État des fournisseurs, mode du sélecteur, vidéos en cours, et une alerte quand l'appareil est hors ligne.

**🔌 Mes fournisseurs IA**
- Une fiche par fournisseur avec :
  - le champ de clé vide et un bouton afficher/masquer ;
  - Enregistrer, Tester la connexion, Modifier, et Supprimer avec confirmation ;
  - le lien officiel pour créer la clé et une aide en français ;
  - un voyant d'état ;
  - les modèles (catalogue, plus la liste réelle après le test), les limites gratuites et les prix.
- Particularités :
  - Cloudflare : Account ID et jeton (Account ID vérifié) ;
  - Z.AI : clé standard ou Coding Plan ;
  - Hugging Face : lien direct vers un jeton « Inference Providers » ;
  - Groq, Gemini et Cloudflare : la question « compte gratuit ou payant ? » est obligatoire.
- **Sécurité :**
  - une même clé ne peut pas servir à deux fournisseurs ;
  - chaque clé n'est envoyée qu'à son fournisseur (vérifié sur toutes les requêtes des tests).

**Sélecteur intelligent**
- Modes : Gratuit uniquement (défaut), Automatique, Rapide, Meilleure qualité, Fournisseur choisi, Modèle choisi.
- Ordre de priorité modifiable.
- Bascule automatique seulement vers un fournisseur **gratuit** (désactivable). Sinon l'app propose et attend ton accord.
- Un seul essai par fournisseur.
- Le fournisseur, le modèle, la gratuité et le coût estimé sont affichés sous chaque réponse.

**Tableau de bord**
- Fournisseurs configurés et non configurés, connexion, nombre de modèles, dernière utilisation, appels et erreurs, dernière erreur, consommation estimée, coûts connus.
- Quotas réels uniquement quand le fournisseur les donne : usage OpenRouter (`/key`), en-têtes de limite Groq. Sinon « Information non disponible ».
- Historique des générations avec identifiants de tâches.

**Protection des dépenses**
- Mode gratuit par défaut, y compris pour un utilisateur 2.0 mis à jour.
- Coût estimé et confirmation avant tout envoi payant, avec un avertissement si le prix est inconnu.
- Jamais de bascule silencieuse vers du payant, jamais de double envoi, jamais de relance automatique.
- Les tâches asynchrones (vidéos Agnès/MiniMax/fal, images fal) gardent leur identifiant et leur fournisseur, et reprennent après rechargement.
- Budget local indicatif, présenté comme tel.

**Nouveaux modules**
- 🪄 **Retouche photo** : image de référence et génération Agnès. C'est une nouvelle image, pas une retouche pixel par pixel ; c'est indiqué dans l'app.
- 🎙️ **Voix et audio** :
  - voix de l'appareil (gratuite) ;
  - MiniMax Speech 2.8 Turbo/HD et fal.ai Speech 02 HD, avec 6 voix françaises (payant, confirmation) ;
  - transcription Groq Whisper Large v3 Turbo.
- 📄 **Documents** :
  - résumer, points clés, traduire, corriger, question, explication simple ;
  - import TXT/MD/CSV/JSON/HTML/SRT ;
  - export .md et enregistrement dans la galerie.

**Galerie**
- Grandes miniatures, favoris ★, recherche, filtres (Images, Vidéos, Musiques, Voix, Documents).
- Fournisseur et modèle de chaque création.
- Téléchargement, partage quand l'appareil le permet, suppression confirmée.
- Aucune suppression automatique.

**Images**
- Moteur au choix (mode expert) ou automatique, en commençant par les moteurs gratuits :
  - Agnès ;
  - fal.ai FLUX.1 schnell ;
  - MiniMax H3 Image ;
  - Cloudflare FLUX.1 schnell (via passerelle).

**Vidéo**
- Agnès, plus Kling 3 Pro (fal.ai) et MiniMax H3 / H3 Highspeed / H3 Lite.
- Coût calculé à la seconde selon la résolution.

**Autres**
- Assistant de premier lancement.
- Réglages : thème, animations, langue (anglais partiel), verrou des clés, export/import des réglages **sans clés**, réinitialisation avec le mot « EFFACER ».

## 3. Fournisseurs intégrés (doc officielle du 22/12/2026)
| Fournisseur | Utilisé pour | Appel navigateur | Gratuité |
|---|---|---|---|
| Agnès AI | chat, images, vidéos | direct | essais gratuits temporaires (selon modèle) |
| Groq | chat, vision, transcription | direct | offre gratuite sans carte (à déclarer) |
| Google Gemini | chat, vision | direct | niveau gratuit pour les modèles Flash/Flash-Lite listés (à déclarer) |
| OpenRouter | chat | direct | modèles « :free » (20 req/min, 50/jour, 1 000/jour après 10 crédits achetés) |
| NVIDIA NIM | chat | **passerelle** | gratuité non confirmée → « Tarif non confirmé » |
| Cloudflare Workers AI | chat, images | **passerelle** | 10 000 Neurons/jour inclus (à déclarer) |
| Z.AI (GLM) | chat | **passerelle** (le test de clé fonctionne en direct) | GLM-4.7-Flash, 4.5-Flash et 4.6V-Flash gratuits |
| Hugging Face | chat | direct | pas de crédit gratuit pour un compte gratuit → payant |
| Mistral | chat | direct | API payante (le gratuit ne concerne que Vibe) |
| Cerebras | chat | direct | pas de gratuit permanent (crédits d'essai avec carte) → payant |
| fal.ai | images, vidéo Kling 3 Pro, voix | direct (passerelle conseillée) | payant (crédits prépayés) |
| MiniMax | chat, images, vidéo H3, voix | direct | payant |

**Non intégrés, et pourquoi :**
- musique MiniMax : API fermée aux nouveaux utilisateurs depuis le 20/08/2026 ;
- génération d'images Hugging Face : adresse non vérifiable ;
- tarifs Cerebras : page officielle illisible depuis l'environnement ;
- modèles Gemini payants (images, Pro) : non ajoutés pour éviter les dépenses.

## 4. Tests
**Simulés : 132 sur 132 réussis.** Lancement : `python3 -m http.server 8765` puis `node tests/e2e-v3.js`. Toutes les API sont simulées : aucune requête réelle, aucun coût.
- **Partie A, non-régression 2.0 (63 tests) :**
  - données 1.0/2.0 conservées et mode gratuit appliqué à la mise à jour ;
  - vidéos Agnès (4 modèles, coûts, requêtes conformes) ;
  - coupure réseau sans relance, erreur 400, reprise après rechargement ;
  - images et erreur 500, chat, exports sans clé, musique, galerie, entretien ;
  - retour à la 1.0 ;
  - 7 tailles d'écran × 10 vues (Android 360, Fold fermé 344, Fold ouvert, iPhone 390, iPad 820, ordinateur 1440) : aucun débordement, boutons ≥ 34 px ;
  - service worker, ouverture hors ligne, nouveau cache v3.
- **Partie B, fournisseurs (69 tests) :**
  - assistant ; création, test, modification et suppression (annulée puis confirmée) d'une configuration ; Cloudflare à deux champs ; clé en double refusée ;
  - chat gratuit avec fournisseur affiché ;
  - erreurs : 429 avec bascule gratuite, 401/402, 500 avec proposition sans envoi ; messages pour 400/401/402/403/404/413/429/500/503 ; délai dépassé ; fournisseur injoignable ;
  - modèle payant confirmé ou annulé ; passerelle NVIDIA (jeton, adresse, aucun appel direct) ;
  - double clic ; blocages en mode gratuit (image fal, vidéo MiniMax, voix) ;
  - fal (authentification « Key ») ; vidéo MiniMax avec reprise et sans second envoi ; voix MiniMax ; transcription Groq ; documents ;
  - galerie (types, filtre, recherche, favoris) ; tableau de bord ; priorité ; export sans clé ;
  - thèmes et contraste ; animations ; anglais ; favoris d'accueil ;
  - retour à la 2.0 avec les données de la 3.0 ;
  - verrou des clés (aucune clé en clair, mauvais code refusé) ;
  - isolation des clés sur toutes les requêtes ; journal sans clé ; réinitialisation ;
  - aucun secret dans les fichiers publiés.

**Réels, sans clé et sans génération :**
- Contrôles CORS du 22/12/2026 depuis l'adresse de l'app :
  - direct : Groq, Gemini, OpenRouter, Hugging Face, Mistral, Cerebras, fal, MiniMax ;
  - bloqués : NVIDIA, Cloudflare, Z.AI (conversation).
- Passerelle testée localement : 401 sans jeton, 403 depuis une autre origine, 404 vers une destination non prévue.
- **Aucune vraie clé n'a été utilisée et aucune génération réelle n'a été lancée.**

## 5. Ce qu'il te reste à vérifier avec tes vraies clés
1. Le test de connexion de chaque fournisseur, avec une clé gratuite : Groq, Gemini, OpenRouter.
2. Une conversation en mode gratuit. Ensuite, si tu le souhaites, une image Agnès (gratuite temporairement).
3. Seulement si tu acceptes la dépense :
   - une image fal (≈ 0,003 $) ;
   - une voix MiniMax (≈ 0,002 $ pour une phrase) ;
   - une vidéo MiniMax Lite 480P (≈ 0,13 $ pour 5 s).
4. L'installation et l'affichage sur iPhone, iPad et Mac : non vérifiés pendant cette mission.
5. NVIDIA, Cloudflare et Z.AI : demandent de déployer toi-même la passerelle (gratuit dans l'offre Workers ; vérifie les limites actuelles).

## 6. Limites connues
- **Stockage des clés :** `localStorage` n'est pas un coffre-fort (détails ci-dessous). Le verrou par code est facultatif.
- **Adresse partagée :** `/djo-ai/` et `/djo-ai-test/` partagent les mêmes données sur Android et ordinateur, ainsi que toute autre app publiée sur `djolivier71-source.github.io`.
- **Pas de profils multiples** dans l'app : séparation par appareil ou par profil de navigateur (guide de partage).
- **Anglais partiel :** navigation, accueil et titres.
- **Le mode gratuit dépend de ta déclaration** pour Groq, Gemini et Cloudflare. Djo AI ne peut pas lire ton type de compte.
- **Consommations :** estimées à partir des tarifs publics. Les quotas restants ne s'affichent que pour OpenRouter et Groq (en-têtes, quand le navigateur peut les lire).
- **Retouche photo :** génération guidée par une image de référence, pas un éditeur.
- **Images fal/MiniMax :** les images de référence ne sont pas transmises (signalé avant l'envoi).
- **PDF et Word :** non lus directement (copier-coller).
- **Galerie sur iPhone/iPad :** l'espace est plus limité ; télécharge les créations importantes.

## 7. Analyse du risque de stockage des clés (PWA)
- **Où :** `localStorage` du navigateur, pour l'origine `djolivier71-source.github.io`.
- **Qui peut les lire :** tout script exécuté sur cette origine. Cela inclut les autres projets GitHub Pages du même compte, une extension malveillante et une personne ayant accès à l'appareil déverrouillé.
- **Atténuations en place :**
  - politique CSP stricte (`script-src 'self'`, aucun script tiers) ;
  - aucune clé dans le code, le pack, les exports, les sauvegardes, le journal ou les captures ;
  - masquage des clés dans les messages d'erreur ;
  - envoi uniquement au fournisseur concerné ;
  - verrou facultatif AES-GCM 256 bits (PBKDF2-SHA256, 310 000 itérations), clé en mémoire seulement.
- **Pas de serveur Djo AI :**
  - aucune base de comptes à protéger ;
  - pas de proxy public ;
  - la passerelle facultative est personnelle, protégée par un jeton et limitée à 4 destinations.
- **Recommandations :**
  - des clés dédiées ;
  - des limites de dépense chez les fournisseurs payants ;
  - le verrou sur les appareils partagés ;
  - révoquer les clés en cas de perte de l'appareil.

## 8. Fichiers
- **Application :** `index.html`, `styles.css`, `providers.js` (nouveau : catalogue, routage, adaptateurs), `app.js`, `ui3.js` (nouveau : accueil, fournisseurs, voix, documents, thèmes, démarrage), `sw.js` (cache `djo-ai-v3.0.0`), `manifest.webmanifest`.
- **Outils :** `outils/passerelle-cloudflare-worker.js` (modèle, non déployé), `outils/creer-pack-usb.sh` (pack ZIP 3.0, refuse de se créer si une clé est détectée).
- **Guides :** `distribution/GUIDE-INSTALLATION.md`, `GUIDE-FOURNISSEURS.md`, `GUIDE-PARTAGE-FAMILLE.md`, `GUIDE-FAMILLE.html`, `RETOUR-VERSION-PRECEDENTE.md`, `instructions/`.
- **Tests :** `tests/e2e-v3.js` et `tests/e2e-v3-fournisseurs.js`. L'ancien `tests/e2e-api-simulee.js` (2.0) est conservé pour l'historique.
