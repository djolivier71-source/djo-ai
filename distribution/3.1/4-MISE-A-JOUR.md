# Mettre à jour ORIA (3.0 → 3.1, et les suivantes)

## Ce qui est conservé
Clés API (coffre chiffré), jetons de passerelle, conversations, galerie, réglages, thème, favoris :
tout est stocké **dans le navigateur de chaque appareil**, à l'adresse `oria-pro.pages.dev` ou `oria-easy.pages.dev`.
La mise à jour remplace seulement les fichiers de l'application sur Cloudflare : elle **ne touche pas** à ces données.
Aucune migration destructive : le seul changement de format est le favori « Musique », remplacé par « Caricature ».

## Publier la mise à jour (sur ton PC Windows 11)
1. Prérequis, une seule fois : **Node.js 22 LTS ou plus récent** (https://nodejs.org, bouton « LTS »).
2. Double-clique sur **`Lancer le déploiement.cmd`** à la racine du pack, ou dans PowerShell :
   `powershell -NoProfile -ExecutionPolicy Bypass -File .\DEPLOYER-ORIA.ps1`
   (`-ExecutionPolicy Bypass` ne vaut que pour cette fenêtre : la politique de Windows n'est pas modifiée).
3. Le script vérifie : Node.js, l'intégrité des fichiers (SHA256SUMS), l'absence de clé ou de jeton dans le pack,
   ta connexion Cloudflare (une page s'ouvre pour te connecter : **aucune clé à coller**), l'existence des projets
   `oria-pro` et `oria-easy`. Il ne crée **aucun** projet et n'active **aucun** service payant.
4. Il affiche ce qu'il va faire et attend que tu tapes **OUI**.
5. Il publie en production puis vérifie en ligne (version 3.1, adresse `/pro/` corrigée).

Options : `-Cible PRO` ou `-Cible EASY` (une seule application), `-Simulation` (tout vérifier sans rien publier).

## Sur les appareils
Au prochain lancement **en ligne**, l'application charge la nouvelle version (le service worker passe en 3.1.0
et supprime uniquement son ancien cache). Si l'ancienne interface s'affiche encore : fermer complètement l'application
et la rouvrir. **Ne jamais effacer les données du site pour forcer la mise à jour** : cela supprimerait les clés et les créations.
