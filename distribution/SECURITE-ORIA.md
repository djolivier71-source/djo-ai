# ORIA 3.0 — Revue de l'architecture de sécurité des clés

Revue faite le 22/12/2026 sur le code d'ORIA PRO et d'ORIA EASY (moteur commun). Chaque point dit ce qui a été fait, ce qui reste un risque et ce qui demanderait ton infrastructure.

## 1. localStorage

- **Avant (Djo AI 1.0 à 3.0) :** les clés étaient en clair dans localStorage (préfixe `vs_`), et le chiffrement était une simple option.
- **Maintenant :**
  - Les clés sont **chiffrées par défaut** (AES-GCM 256 bits). La clé de chiffrement est un `CryptoKey` **non exportable**, créé par le navigateur et rangé dans IndexedDB (`oria-keystore` pour PRO, `oria-keystore-easy` pour EASY), séparément des données chiffrées.
  - localStorage ne contient plus que le texte chiffré (`vault`) et les réglages non secrets.
- **Verrou par code (facultatif) :** une clé est dérivée du code (PBKDF2-SHA-256, 600 000 itérations, sel aléatoire). Le code n'est **jamais enregistré**. Les anciens coffres à 310 000 itérations sont mis à niveau au déverrouillage. Verrouillage immédiat ou automatique après 5, 15 ou 60 min en arrière-plan. Une fois verrouillées, les clés sont effacées de la mémoire.
- **Clés héritées en clair :** ORIA PRO propose de les protéger et attend ta confirmation (« Plus tard » ne change rien). Les anciennes versions 1.0 et 2.0 ne liront plus la clé Agnès protégée : voir RETOUR-VERSION-PRECEDENTE.md.
- **Risque restant :** sans code, une page de la même origine peut demander au navigateur de déchiffrer, car la clé non exportable reste utilisable par l'origine. La protection par l'appareil empêche la **lecture simple** (copie du stockage, sauvegarde, outil d'inspection rapide), pas une attaque active depuis la même origine. **Le verrou par code** protège au repos, même contre la même origine.

## 2. Partage d'origine entre sites GitHub Pages

- `djolivier71-source.github.io/djo-ai/`, `/djo-ai-test/`, `/djo-ai-test/easy/` et tes autres applications (DJ.O Studio Mobile, DJ.O Christmas Live, s'ils y sont publiés) partagent **la même origine**, donc le même localStorage, IndexedDB et Cache Storage. **Deux chemins ne sont pas deux origines de sécurité.**
- **Conséquences maîtrisées dans le code :**
  - espaces de noms séparés (`vs_` / `oe_`, bases `voanh-studio` / `oria-easy`) ;
  - coffres séparés ;
  - service workers à portée distincte (`/` et `/easy/`) ;
  - caches nommés d'après leur portée, et nettoyage limité à ses propres caches (un cache d'une autre application est conservé, testé).
- **Ce qui n'est pas possible sur ce domaine :** empêcher une autre page du même compte GitHub Pages de lire ces données. Une page piégée publiée par erreur sur ce compte pourrait utiliser les clés déverrouillées.
- **Solution forte (demande ton accord et ton compte) :** publier chaque édition sur une **origine distincte**, par exemple :
  - deux projets Cloudflare Pages gratuits (`oria-pro.pages.dev`, `oria-easy.pages.dev`) ;
  - ou un domaine personnel avec deux sous-domaines.

  La procédure est dans GUIDE-PASSERELLE-CLOUDFLARE.md (section « Pour aller plus loin »). Elle n'a pas été faite.

## 3. Isolation des données personnelles

- PRO et EASY ont des **configurations indépendantes**. Un nouvel utilisateur d'EASY démarre avec **des champs API vides**, sans prénom, ni conversations, ni créations de PRO (testé).
- Aucune clé d'Olivier n'est distribuée ni partagée automatiquement. Les ZIP et le dépôt n'en contiennent aucune (analyse automatique de 100 % des fichiers distribués).
- Sur un **appareil partagé**, chaque personne devrait avoir sa propre session de navigateur ou son propre profil. Sinon, le verrou par code est indispensable.

## 4. Risques XSS

- **CSP stricte** sur les deux pages : `script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`. Aucun script en ligne, aucun script externe (testé).
- Les réponses des IA et les noms de fichiers sont échappés (`esc`). Le Markdown est rendu par un convertisseur maison qui échappe d'abord le texte. Les URL sont filtrées (`safeUrl` : https, blob, data image/vidéo/audio uniquement).
- **Limite :** `style-src 'unsafe-inline'` est conservé, car l'interface utilise des styles en ligne. Le risque est faible (pas d'exécution de script).

## 5. Dépendances externes

- Aucune ressource chargée depuis un CDN.
- **pdf.js 6.5.438** (Mozilla, Apache 2.0) est copié tel quel dans `vendor/pdfjs/`. Les empreintes SHA-256 sont dans `vendor/pdfjs/SOURCE.txt`. Il est chargé à la demande, avec `isEvalSupported:false`.
- **Icônes Lucide** (ISC) : extraites en tracés SVG dans `icons.js`. Licence dans `logos/LICENCE-ICONES-LUCIDE.txt`.
- La seule connexion sortante est celle vers les fournisseurs que **tu** as configurés, avec **leur** clé.

## 6. Journaux techniques

- Le journal (mode expert) passe les messages par `redact()`, qui masque tout ce qui ressemble à une clé. Il ne contient ni clé, ni jeton, ni code. Les messages d'erreur des fournisseurs sont tronqués et nettoyés.
- La passerelle n'écrit aucun journal.

## 7. Sauvegardes et exports

- **« Exporter mes réglages »** : liste blanche de réglages non secrets. Aucune clé ni jeton (testé).
- **Exports de conversations et de documents :** texte uniquement.
- **Sauvegardes de l'appareil :** iCloud, Google et les sauvegardes du navigateur peuvent copier le stockage du site. Elles ne copient que du texte **chiffré**. La clé de l'appareil n'étant pas exportable, une sauvegarde restaurée ailleurs ne permet pas de lire les clés : il faut les ressaisir.

## 8. Mises à jour

- **ORIA PRO garde l'identité d'installation de Djo AI** (même adresse, même manifeste `id`) : la mise à jour se fait sur place, sans réinstallation ni perte de données. Les préfixes de stockage historiques sont conservés, sans renommage aveugle.
- Le service worker met à jour l'application en ligne d'abord (réseau, puis cache). Il ne supprime que ses propres anciens caches et les caches Djo AI de la même adresse.
- **Risque :** une mise à jour publiée sur le dépôt s'applique automatiquement. Protège ton compte GitHub (double authentification). Ne publie sur `main` qu'après tes tests.

## Résumé honnête

| Menace | Protégé ? |
|---|---|
| Lecture du stockage / sauvegarde copiée | Oui (chiffré, clé non exportable) |
| Personne qui ouvre l'app sur ton appareil | Oui, **avec le verrou par code** ; non sans code |
| Page malveillante sur la même origine GitHub Pages | Partiellement (verrou par code). Protection complète : origines distinctes |
| Extension de navigateur malveillante, logiciel espion | Non (aucune application web ne le peut) |
| Clé exposée dans le code, le dépôt, les ZIP, les URL, les journaux | Non exposée (testé) |
| Proxy ouvert / passerelle détournée | Protégé (liste stricte, jeton par utilisateur, testé en local, **non déployée**) |
