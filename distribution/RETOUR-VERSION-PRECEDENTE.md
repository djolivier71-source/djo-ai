# Retour à la version précédente de Djo AI

## Ce qui protège tes données

- La v2 utilise **exactement les mêmes emplacements de stockage** que la v1 : préfixe `vs_` et base `voanh-studio`. Elle n'efface et ne renomme rien.
- La v1 relit sans problème les données écrites par la v2 : conversations, clés, prénom, galerie. C'est vérifié par un test automatique.
- La version de test est publiée à une **autre adresse** (`/djo-ai-test/`). La version publiée (`/djo-ai/`, branche `main`) n'est pas modifiée.
- Sur un même navigateur Android ou ordinateur, les deux adresses partagent les mêmes données. Sur iPhone et iPad, chaque application installée a les siennes.

## Pendant la phase de test

Il n'y a rien à faire pour revenir en arrière : il suffit de rouvrir l'adresse habituelle, `https://djolivier71-source.github.io/djo-ai/`.

## Après une éventuelle fusion dans `main`

La version v1 est le commit `53c6be7` (« Prenom personnalisable »).

**Méthode simple, sur GitHub :**
1. Ouvre la demande de fusion (pull request) qui a intégré la v2.
2. Clique sur **Revert** : GitHub crée une demande qui annule la fusion.
3. Fusionne cette demande. GitHub Pages republie la v1 en quelques minutes.

**Méthode en ligne de commande :**
```bash
git checkout main
git revert -m 1 <identifiant-du-commit-de-fusion>
git push origin main
```

**Méthode de secours, sans Git :** le pack USB contient le dossier `version-precedente-v1/`. Remplace les fichiers du site par ce dossier.

Après le retour, les appareils reçoivent la v1 à la prochaine ouverture (deux ouvertures au maximum à cause du service worker). Les données restent intactes.

## Sauvegarde conseillée avant la mise à jour

- Chat → **Exporter** → « Toutes les conversations (.json) ».
- Galerie : télécharge les créations importantes (bouton ⬇️).
