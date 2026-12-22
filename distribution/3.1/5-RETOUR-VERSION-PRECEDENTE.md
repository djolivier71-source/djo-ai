# Revenir à la version précédente (ORIA 3.0)

La version 3.0 actuellement en ligne a été vérifiée : ses fichiers sont **identiques** au commit `2638efa`.
Elle est sauvegardée dans `08 - Sources et sauvegardes/sauvegarde-3.0/` (et par le commit `2638efa` de la branche `claude/happy-goldberg-ugi5dd`).

## Méthode 1 — tableau de bord Cloudflare (la plus rapide, sans PC)
1. https://dash.cloudflare.com > **Workers & Pages** > `oria-pro` (puis `oria-easy`).
2. Onglet **Deployments** : sur le déploiement précédent, menu **⋯** > **Rollback to this deployment**.

## Méthode 2 — script
`powershell -NoProfile -ExecutionPolicy Bypass -File .\DEPLOYER-ORIA.ps1 -Retour`
redéploie les fichiers 3.0 sauvegardés (avec la correction des adresses `/pro/`, sans effet sur l'application).

## Données
Le retour arrière ne supprime aucune donnée. Les caricatures créées en 3.1 restent dans la galerie (ce sont des images).
Le favori « Caricature » est simplement ignoré par la 3.0.
