# ORIA PRO 3.0 et ORIA EASY 3.0 — rapport final

Date : 22/12/2026 · Branche de développement : `claude/happy-goldberg-ugi5dd` (dépôt `djo-ai`) · Version : 3.0.1

## Où en est-on

| | État |
|---|---|
| Version publique stable `djo-ai` (`main`) | **Inchangée** |
| Djo AI 2.0 et 3.0 Color | Conservées (branches et étiquettes de sauvegarde) |
| ORIA PRO 3.0 | Publiée **en test** : https://djolivier71-source.github.io/djo-ai-test/ |
| ORIA EASY 3.0 | Publiée **en test** : https://djolivier71-source.github.io/djo-ai-test/easy/ |
| Passerelle Cloudflare | Code prêt et testé localement. **Non déployée** : il faut ton compte (voir GUIDE-PASSERELLE-CLOUDFLARE.md) |
| Fusion vers la version publique | **Non faite** : elle attend ta validation |

## 1. Identité
- L'interface, les titres, les manifestes, les guides, les noms de fichiers exportés (`oria-…`) et l'invite système du Chat (« Tu es ORIA ») ne mentionnent plus Djo AI. La marque DJ.O n'est utilisée nulle part. Tes autres applications n'ont pas été touchées.
- **Identifiants techniques conservés volontairement** : préfixe `vs_`, base `voanh-studio`, `id` du manifeste PRO. C'est ce qui permet à ORIA PRO de reprendre sur place les clés, conversations et créations de Djo AI, sans migration destructive. Les mentions « Djo AI » restantes dans le code sont des commentaires et les messages de migration (« clés héritées de Djo AI »).
- **Logos :** tes fichiers sont conservés à l'identique (`logos/oria-*-original.webp`), sans retouche ni redessin. Formats générés :
  - PNG HD 1024 ;
  - WebP 512, 256 et 128 ;
  - favicon ICO de 16 à 256 px et PNG 64 ;
  - PWA 192 et 512 ;
  - Apple Touch 180 (cercle entier sur fond sombre, opaque comme l'exige iOS) ;
  - « maskable » 192 et 512 (cercle à 80 %, dans la zone de sécurité).

  La transparence extérieure est conservée dans les formats non carrés et les logos d'en-tête. Script : `outils/generer-icones.py`.

## 2. Architecture
- **Un seul moteur** (`icons.js`, `providers.js`, `app.js`, `ui3.js`, `docs.js`, `styles.css`) à la racine. EASY = `easy/index.html`, généré par `outils/build-editions.py`, plus `easy.js` et `easy.css`. Aucun code dupliqué (testé).
- **Deux identités d'installation :** manifestes distincts (PRO `…/djo-ai-test/`, EASY `…/djo-ai-test/easy/`), icônes, raccourcis, service workers et caches séparés. Installer EASY n'écrase pas PRO (testé).
- **Configurations indépendantes :** PRO `vs_` / `voanh-studio` / `oria-keystore`, EASY `oe_` / `oria-easy` / `oria-keystore-easy`. Un nouvel utilisateur d'EASY démarre avec des champs vides.
- **Bug trouvé et corrigé pendant les tests :** la fonction de suppression du stockage effaçait toujours sous le préfixe `vs_`. Dans EASY, cela aurait pu supprimer une ancienne clé de PRO. Elle respecte maintenant l'édition.

## 3. ORIA PRO
- Toutes les fonctions de Djo AI 3.0 sont conservées : chat, images, retouche, vidéo, animation, musique, voix, documents, galerie, 12 fournisseurs, choix des modèles, coûts et quotas, thèmes Flashy / Clair / Sombre, favoris personnalisables.
- **Nouveautés :**
  - logo agrandi (52 px, 44 px sur petit écran) ;
  - **bouton Réglages dans l'en-tête** ; l'onglet du bas devient « Fournisseurs » ;
  - **icônes graphiques SVG** cohérentes (Lucide, licence ISC) dans la navigation, les modules, les titres et la plupart des boutons ;
  - **dernières créations** sur l'accueil ;
  - **« N opérationnel(s) »** : fournisseurs configurés, joignables et dont le dernier test n'a pas échoué ;
  - lisibilité améliorée (interlignage).
- **Reste :** quelques emojis dans des messages générés (notifications, badges de prix). Ils sont sans incidence sur l'usage.

## 4. ORIA EASY
- **Accueil :** 5 grandes entrées colorées (Poser une question, Créer une image, Créer une vidéo, Créer une musique, Mes créations), plus les outils Retoucher une photo, Animer une photo, Voix et Documents.
- **Modules simplifiés :** pas de mode expert, de nombre d'images, de résolution ni de moteur. Choix automatique du fournisseur et du modèle vidéo (gratuit d'abord). Messages d'erreur courts (« Ton code d'accès est refusé… », « Limite gratuite atteinte… »). Mode « Gratuit uniquement » permanent, sauf dans la configuration avancée.
- **Assistant de démarrage en 6 étapes :**
  1. le prénom ;
  2. OpenRouter recommandé, avec ses limites réelles et un avertissement : « pas gratuit pour tout » ;
  3. comment créer son accès, avec un lien officiel ;
  4. le **code d'accès personnel**, dans un champ masqué, avec l'explication « clé API » ;
  5. le test sans génération ;
  6. la liste des fonctions réellement disponibles, et de celles à activer.

  Le bouton **« Configurer avec l'aide d'un proche »** est présent. Les clés d'Olivier ne sont jamais partagées.
- **Mes réglages :** services activés (vérifié ou non), Ajouter un service, aide d'un proche, Configuration avancée (avec avertissement), sécurité des clés.

## 5. Sécurité des clés (prioritaire)
Revue complète des 8 points dans **SECURITE-ORIA.md**. L'essentiel :
- **Chiffrement par défaut** (AES-GCM 256 bits, clé d'appareil non exportable).
- **Verrou par code** facultatif : PBKDF2 avec 600 000 itérations, code jamais enregistré, verrouillage manuel et automatique.
- **Clés héritées :** leur protection est proposée, avec confirmation.
- **Page :** CSP durcie, aucun script en ligne ni externe.
- **Ce qui sort de l'appareil :** les exports ne contiennent aucun secret ; le journal est expurgé.
- **Limite assumée :** deux chemins GitHub Pages restent **la même origine**. L'isolation forte demande des origines distinctes (Cloudflare Pages, gratuit). C'est documenté, **non fait** : il faut ton compte et ton accord.

## 6. Passerelle Cloudflare (`outils/passerelle/`)
- **Contrôle d'accès :** un jeton par utilisateur, stocké sous forme d'empreinte SHA-256, révocable. Aucun secret d'administration dans le JavaScript public.
- **Destinations :** liste stricte de 4 destinations, chemins validés par expressions régulières. Paramètres d'URL, redirections et encodages suspects refusés.
- **Contrôle des requêtes :** validation de la méthode, du type et de la taille.
- **Limitation de débit :** en mémoire, plus la liaison Rate Limiting de Cloudflare si elle est activée.
- **Exploitation :** interrupteur d'urgence, aucun journal, CORS strict, erreurs JSON.
- **Outils fournis :** `wrangler.toml` (offre gratuite, journaux désactivés), `creer-jeton.mjs`, banc d'essai `test-passerelle.mjs`.
- Testée dans le moteur Workers réel **en local** (workerd).
- **Non déployée.** Je ne prétends pas qu'elle fonctionne sur ton compte Cloudflare.

## 7. Fournisseurs (12 conservés)
- **Statuts de gratuité :**
  - *Gratuit sous quota* ;
  - *Gratuit temporairement* ;
  - *Gratuit selon ton compte (non garanti)* : Groq, Gemini, Cloudflare. **Exclu du mode gratuit par défaut**, car ta seule déclaration ne suffit plus. Une case avec avertissement permet de l'accepter.
  - *Crédit d'essai, puis payant* : Cerebras, auparavant compté gratuit ;
  - *Payant* ;
  - *Tarif non confirmé* : bloqué ;
  - *Passerelle requise* ;
  - *Vérifié*.
- Les catalogues de modèles, prix et quotas sont ceux vérifiés le 22/12/2026 dans les documentations officielles (session Djo AI 3.0). Ils n'ont pas été modifiés : aucun modèle ni quota inventé.

## 8. Protection des dépenses
- Gratuit par défaut. Coût estimé et confirmation avant tout envoi payant. Prix inconnu bloqué en mode gratuit. Aucune bascule automatique vers le payant.
- Un seul envoi, sans relance facturable automatique, ni double envoi.
- Identifiants de tâche conservés et reprise des générations longues.
- Budgets locaux présentés comme indicatifs.

## 9. Documents
- **Lecture locale réelle :**
  - **PDF** jusqu'à 25 Mo, avec pdf.js de Mozilla intégré à l'application ;
  - **DOCX et ODT** jusqu'à 15 Mo, avec un lecteur ZIP/XML intégré ;
  - **TXT, Markdown, CSV, JSON, SRT, HTML** jusqu'à 5 Mo.
- **Rien n'est envoyé pour extraire le texte** (testé).
- **Actions avec l'IA :** Résumer, Points clés, Poser une question, Traduire, **Reformuler** (nouveau), Corriger, Expliquer simplement. ORIA **annonce et fait confirmer l'envoi** au service distant.
- **PDF scanné ou photo :** détection automatique, puis lecture par un modèle IA « vision » après accord explicite (5 pages maximum).
- **Pas de Tesseract** : trop lourd et peu fiable sur mobile. Formats non pris en charge (ancien .doc, RTF, Excel…) : message clair, aucune lecture simulée.

## 10. Tests

| Suite | Type | Résultat |
|---|---|---|
| `tests/e2e-v3.js` + `e2e-v3-fournisseurs.js` (les 132 tests d'origine, adaptés) | Simulés (API fictives), non-régression | **138/138** (132 + 6 nouveaux) |
| `tests/e2e-oria.js` | Simulés et sécurité : migration Djo → ORIA PRO, créations conservées, installations indépendantes, isolation, chiffrement au repos, verrou par code, assistant EASY, choix automatique, blocage des dépenses, documents PDF/DOCX/ODT/CSV/MD/scan, caches PWA, hors connexion, responsive 8 formats × 2 éditions, manifestes et icônes, absence de secrets | **87/87** |
| `outils/passerelle/test-passerelle.mjs` | Sécurité de la passerelle (Node, réseau simulé) | **26/26** |
| Passerelle dans workerd (`wrangler dev`, local, sans compte) | Moteur Cloudflare réel en local : 401, 403, 404, 400, 415, 429, plus un relais réel vers la liste publique NVIDIA | **10/10 vérifications** |
| Tests réels authentifiés | Aucun : pas de clé, pas de génération payante | **0, volontairement** |

Les adaptations des tests d'origine reflètent des changements voulus :
- proposition de protection des clés ;
- Groq non compté gratuit par défaut ;
- les clés chiffrées ne sont plus lisibles par Djo AI 2.0 ;
- retrait du code = retour à la protection par l'appareil ;
- nouveau nom de cache ;
- bouton Réglages dans l'en-tête.

**Moteurs testés :** Chromium uniquement (Chrome, Edge, Samsung Internet, Chromebook). **WebKit (Safari) et Firefox n'étaient pas disponibles : aucun test automatisé WebKit, aucun essai sur appareil Apple.** Les comportements iPhone, iPad et Mac (installation, zones de sécurité, Photos/Fichiers, micro) suivent la documentation, sans vérification réelle.

## 11. Ce qui a besoin de toi
1. **Tester** les deux adresses sur tes appareils, en particulier l'iPhone et l'iPad.
2. Dans ORIA PRO, répondre à la proposition **« Protéger tes clés »**. Recommandé, mais Djo AI 1.0 et 2.0 ne liront plus la clé Agnès.
3. **Passerelle** (si tu veux NVIDIA, Cloudflare ou Z.AI) : la déployer toi-même avec GUIDE-PASSERELLE-CLOUDFLARE.md, puis me donner le résultat du test, jamais le jeton.
4. **Isolation forte (facultatif) :** décider d'utiliser deux projets Cloudflare Pages gratuits.
5. **Valider** avant toute publication sur la version publique stable.

## Livrables
`livraison/` contient :
- ORIA-PRO-3.0.zip ;
- ORIA-EASY-3.0.zip ;
- ORIA-3.0-source-commune.zip ;
- ORIA-logos.zip.

Les guides se trouvent dans les ZIP et dans le dépôt :
- `distribution/` : GUIDE-INSTALLATION, GUIDE-CONFIGURATION-API, GUIDE-PASSERELLE-CLOUDFLARE, SECURITE-ORIA, RETOUR-VERSION-PRECEDENTE, instructions par appareil ;
- `guide/easy.html` : guide illustré pour les proches.
