# Revenir à une version précédente de Djo AI

## Les versions sauvegardées
| Version | Où la trouver | Commit |
|---|---|---|
| 1.0 (publiée, stable) | branche `main` : https://djolivier71-source.github.io/djo-ai/ | `53c6be7` |
| 2.0 | branche `claude/djo-ai-v2` (et tag local `sauvegarde-v2-avant-v3`) | `c6dc4f7` |
| 3.0 Color Edition (test) | branche `claude/djo-ai-v3-color`, en ligne sur `djo-ai-test` | voir le rapport |

La version publique `main` n'a **pas** été modifiée. La 3.0 n'est en ligne qu'à l'adresse de test.

## Ce qui protège tes données
- La 3.0 garde **les mêmes emplacements de stockage** que la 1.0 et la 2.0 (préfixe `vs_`, base `voanh-studio`). Elle n'efface et ne renomme rien.
- Elle **ajoute** seulement des réglages : `vs_prov` (autres fournisseurs), `vs_route`, `vs_usage`, `vs_genlog`, `vs_budget`, `vs_theme`…
- Les anciennes versions les ignorent.
- Les clés Agnès restent dans `vs_keys`, lu par toutes les versions.
- **Testé automatiquement :**
  - la 2.0 relit la clé Agnès, les conversations et toute la galerie créée par la 3.0, y compris les voix et documents ;
  - la 1.0 relit conversations, clés et créations.
- ⚠️ **Exception :** si tu actives « Verrouiller mes clés avec un code », les clés sont chiffrées et la clé Agnès n'est plus lisible par la 1.0 ou la 2.0. Avant de revenir en arrière, retire le verrou (Réglages → Sécurité des clés → Retirer le verrou).
- Les clés des nouveaux fournisseurs (Groq, Gemini…) ne sont utilisées que par la 3.0.

## Pendant la phase de test
Rien à faire : rouvre l'adresse habituelle https://djolivier71-source.github.io/djo-ai/ (version 1.0). Sur Android et ordinateur, les deux adresses partagent les mêmes données dans le même navigateur.

## Si la 3.0 est un jour publiée sur `main` et qu'il faut l'annuler
**Sur GitHub (le plus simple) :**
1. Ouvre la demande de fusion qui a publié la 3.0.
2. Clique sur **Revert** puis fusionne la demande créée.
3. GitHub Pages republie l'ancienne version en quelques minutes.

**En ligne de commande :**
```bash
git checkout main
git revert -m 1 <identifiant-du-commit-de-fusion>
git push origin main
```

**Sans Git (secours) :** le pack ZIP contient `version-precedente-v2/` et `version-precedente-v1/`. Remplace les fichiers du site par l'un de ces dossiers.

## Revenir sur la version de test `djo-ai-test`
Le dépôt `djo-ai-test` contenait la 2.0 au commit `c507827`. Pour la remettre :
```bash
git -C djo-ai-test revert --no-edit HEAD
git -C djo-ai-test push origin main
```
Tu peux aussi demander à Claude de le faire.
