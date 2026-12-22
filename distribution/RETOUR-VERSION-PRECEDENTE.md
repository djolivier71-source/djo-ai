# Procédure de restauration (retour en arrière)

Rien n'a été supprimé. La version publique stable n'a pas été modifiée.

## Ce qui existe
| Version | Où | État |
|---|---|---|
| Djo AI 1.0 (stable, publique) | branche `main` du dépôt `djo-ai` (commit 53c6be7) → https://djolivier71-source.github.io/djo-ai/ | **Inchangée** |
| Djo AI 2.0 | branche `claude/djo-ai-v2` (c6dc4f7), étiquette locale `sauvegarde-v2-avant-v3` | Conservée |
| Djo AI 3.0 Color Edition | branche `claude/djo-ai-v3-color` (6ff477d), étiquette `sauvegarde-djo-ai-v3-color` | Conservée |
| ORIA PRO / EASY 3.0 | branche `claude/happy-goldberg-ugi5dd` du dépôt `djo-ai` | Nouvelle |
| Site de test | dépôt `djo-ai-test`, branche `main`. Le commit de Djo AI 3.0 Color (f1ae569) est conservé dans l'historique | Contient ORIA |

## Revenir à Djo AI 3.0 Color sur le site de test
Sur GitHub, dans le dépôt `djo-ai-test` : **Code → History**, ouvre le commit « Djo AI 3.0 Color Edition » (f1ae569), puis **Revert** sur les commits ORIA. Ou demande-moi : « Remets Djo AI 3.0 Color sur djo-ai-test ». Je peux le faire sans rien supprimer.

## Tes données lors d'un retour en arrière
- **Conversations, créations, réglages :** ORIA PRO garde les mêmes emplacements que Djo AI (`vs_…`, base `voanh-studio`). Djo AI 2.0 et 3.0 les relisent sans erreur (testé).
- **Clés API :** si tu as accepté **« Protéger mes clés »**, elles sont chiffrées. Djo AI 1.0 et 2.0 ne peuvent pas les lire : il faudra **ressaisir ta clé Agnès** dans l'ancienne version. Tant que tu réponds « Plus tard », les clés restent lisibles par les anciennes versions.
- **ORIA EASY** a ses propres données (`oe_…`, base `oria-easy`). Un retour en arrière ne les efface pas.

## Effacer ORIA d'un appareil
**Réglages → Réinitialiser l'application sur cet appareil** (confirmation par le mot EFFACER). Seule l'édition en cours est effacée : réinitialiser EASY ne touche pas PRO, et inversement. Ta galerie n'est effacée que si tu coches l'option.

## Sauvegarder avant toute manipulation
- Galerie → télécharge les créations importantes.
- Réglages → **Exporter mes réglages** (sans clés).
- Garde tes clés API dans ton gestionnaire de mots de passe : elles restent toujours visibles dans la console de chaque fournisseur.
