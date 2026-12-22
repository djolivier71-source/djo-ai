# Publier, mettre à jour, revenir en arrière (ORIA EASY uniquement)

## Publier ORIA EASY 4.0
**Prérequis :** Windows 11 et Node.js 22 LTS. C'est déjà le cas sur l'ASUS.

1. Décompresse **tout** le ZIP.
2. Double-clic sur **« Lancer le déploiement.cmd »**. Le script :
   - vérifie les fichiers (SHA-256) et l'absence de toute clé ;
   - ouvre la connexion Cloudflare dans ton navigateur ;
   - vérifie que le projet **oria-easy** existe (il n'en crée aucun) ;
   - attend que tu tapes **OUI** avant de publier.
3. Pour tout vérifier sans rien publier, lance dans PowerShell : `.\DEPLOYER-ORIA-EASY.ps1 -Simulation`

Ce script ne publie que sur oria-easy : **ORIA PRO n'est jamais touché**.

## Sur chaque appareil, après la publication
1. Ferme puis rouvre ORIA EASY, avec Internet.
2. Ouvre Portrait Studio et attends « Prêt hors ligne ».

Les réglages, services, conversations et créations sont conservés. N'efface jamais les données du site pour forcer une mise à jour : cela supprimerait tes services et tes créations.

## Revenir à ORIA EASY 3.1
Deux possibilités :
- **Tableau de bord Cloudflare :** Workers & Pages, puis oria-easy, puis Deployments. Sur la publication précédente, menu « … », puis **Rollback**.
- **Avec ce pack :** `.\DEPLOYER-ORIA-EASY.ps1 -Retour` republie la sauvegarde EASY 3.1 (dossier 04).

Les portraits déjà enregistrés restent dans l'appareil. La version 3.1 n'a pas de Portrait Studio, mais une mise à jour ultérieure vers la 4.0 les retrouve.
