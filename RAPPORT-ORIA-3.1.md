# ORIA PRO 3.1 et ORIA EASY 3.1 — rapport final (22/12/2026)

Branche `claude/happy-goldberg-ugi5dd` du dépôt `djo-ai`. La 3.0 est sauvegardée : étiquette git `sauvegarde-oria-3.0`
(commit `2638efa`) et dossier `08 - Sources et sauvegardes/sauvegarde-3.0` du pack. **Rien n'a été publié** sur
`oria-pro.pages.dev` ni sur `oria-easy.pages.dev` : la publication se fait avec `DEPLOYER-ORIA.ps1`, après ta validation.

## Ce qui a changé
| Demande | Résultat |
|---|---|
| Retrait de la Musique | Module, bouton, tuile, raccourci de manifeste, moteur de synthèse (compositeur, rendu audio, export WAV) et consignes du chat supprimés dans PRO et EASY. **Conservés** : voix, lecture audio, anciens morceaux dans la galerie (lecture, téléchargement, partage ; le filtre « Musiques » n'apparaît que s'il en existe). |
| Caricature et portrait | Nouveau module à la place de la Musique (PRO : navigation et favoris ; EASY : 4e grand bouton). Import photo, prise de photo, aperçu, 3 formats, 9 styles, intensité (curseur 0-100 dans PRO, léger/moyen/prononcé dans EASY), comparaison avant/après, Recommencer, export JPG et PNG, galerie, partage natif. |
| Mode local | 7 filtres Canvas sans dépendance : graphite, aquarelle stylisée, peinture stylisée (Kuwahara), crayons de couleur, encre, pop art, fusain. Sans clé, sans envoi, hors connexion. Étiquetés « filtre artistique local (pas une caricature IA) ». **Pas de déformation du visage** : aucune détection de visage locale fiable n'existe dans les navigateurs. Caricature 3D et Montmartre : « nécessite le mode IA », jamais simulées. |
| Mode IA | **Agnès Image uniquement** : la documentation officielle accepte une photo de référence dans `extra_body.image`, en adresse publique ou en Base64 (vérifié sur wiki.agnes-ai.com). Statut « gratuit temporairement » affiché ; confirmation obligatoire ; une seule requête, jamais relancée, jamais envoyée à un autre fournisseur ; consignes artistiques intégrées (ressemblance conservée, exagération selon l'intensité). |
| Chat | Nouvelle détection d'intention : la phrase de ton test reste une conversation. Questions, explications, demandes de prompt et négations ne génèrent rien ; une demande ambiguë ou mêlant plusieurs intentions demande confirmation. |
| `/pro/` | Cause confirmée sur ton site : sans page 404, Cloudflare Pages renvoie `index.html` à la place de `/pro/styles.css`. Correction : fichier `_redirects` (`/pro/*` vers la racine, 301) et `404.html`. Les adresses officielles ne changent pas. |
| Service workers | Version 3.1.0 ; `caricature.js` mis en cache ; repli hors connexion corrigé pour Cloudflare, qui redirige `index.html` vers `/`. Aucune donnée n'est effacée : seul l'ancien cache de l'application est remplacé. |
| Données | Aucun changement de stockage. Seule migration : le favori « music » devient « caric ». Clés chiffrées, jetons, conversations, galeries, réglages, thème, logos et couleurs inchangés. |

## Tests réalisés (tous avec des API simulées : aucun appel payant, aucune génération réelle)
| Suite | Résultat |
|---|---|
| Non-régression 3.0 (`tests/e2e-v3.js`, parties A et B) | **138/138**. 3 tests musicaux remplacés par « module absent » et « anciens morceaux conservés ». |
| ORIA 3.0 (`tests/e2e-oria.js`) | **87/87** |
| ORIA 3.1 (`tests/e2e-oria31.js`, nouveau) | **66/66** : musique absente, caricature PRO et EASY, 7 filtres, export JPG/PNG, galerie, caricature IA simulée (une requête, photo en `extra_body.image`), annulation et double clic, 22 phrases d'intention, chat réel simulé, conservation des données, `?v=music`, hors connexion, affichage à 360, 768 et 1440 px |
| Passerelle (`test-passerelle.mjs`) | **26/26** |
| Script `DEPLOYER-ORIA.ps1` (PowerShell 7.4 sous Linux, Node et wrangler simulés) | Syntaxe valide ; simulation ; refus sans « OUI » ; arrêt si un fichier est modifié (SHA-256) ; arrêt si une clé est présente ; publication des deux sites en production (détection git neutralisée) ; `-Retour` ; `-Raccourcis` ; chemins avec espaces transmis correctement |
| Moteur Cloudflare Pages local (`wrangler pages dev`) + Chromium | `/pro/`, `/pro/styles.css` et `/pro/logo-160.webp` redirigés (301) ; PRO et EASY s'affichent avec CSS et logo, sans erreur ; service workers séparés ; guide illustré accessible |
| Sites en ligne (lecture seule) | Problème `/pro/` reproduit ; fichiers en ligne **identiques** à la 3.0 sauvegardée |

## Non testé, à faire par toi
- **Aucun essai sur un vrai appareil Apple ni sous Windows réel.** Le script PowerShell a été exécuté avec PowerShell 7 sous Linux ; il est écrit pour Windows PowerShell 5.1, mais n'y a pas été lancé. Safari et Firefox n'ont pas été testés (Chromium seulement).
- **Aucun appel réel** à Agnès pour la caricature : la compatibilité vient de la documentation officielle, pas d'un essai. Fais un premier essai avec une photo.
- La vraie publication sur Cloudflare (`wrangler login` puis `pages deploy`) : elle demande ton compte.
- Les filtres locaux ont été vérifiés sur une photo de synthèse : juge leur rendu sur de vraies photos.

## Limites restantes
- Les filtres locaux sont des effets artistiques, pas des caricatures. La vraie caricature demande le mode IA (Agnès).
- Le budget local reste indicatif : ce n'est pas un plafond de facturation chez les fournisseurs.
- iPhone et iPad : l'application installée a son propre stockage, qu'iOS peut effacer après une longue inutilisation.
- Passerelle familiale avec tes clés côté serveur : **proposée, non développée ni déployée** (guide 6).
