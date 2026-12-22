# Accès IA pour la famille et les amis

## Ce que permet DÉJÀ ta passerelle actuelle (Cloudflare Worker, version 2)
- **Jetons individuels révocables** : chaque personne a son jeton ; la passerelle ne garde que son empreinte SHA-256
  (secret `USER_TOKENS`). Retirer sa ligne = accès coupé immédiatement.
- **Limite par personne** (`RATE_PER_MIN`, 30 requêtes/minute par défaut), **interrupteur d'urgence** (`DISABLED=1`),
  liste stricte de destinations (NVIDIA NIM, Cloudflare Workers AI, Z.AI), aucun journal, pas de proxy ouvert.
- **Limite importante** : la passerelle ne fait que **relayer**. La clé du fournisseur reste **celle de chaque utilisateur**,
  saisie dans son ORIA. Un proche avec un jeton invité doit donc **avoir aussi sa propre clé** NVIDIA, Cloudflare ou Z.AI.
  La passerelle actuelle **ne permet pas** de faire profiter un proche de TES clés, et c'est voulu.

### Donner un accès invité à un proche (passerelle actuelle)
1. Sur ton PC : `node outils/passerelle/creer-jeton.mjs marie` (dans les sources, dossier 08). Le jeton s'affiche une seule fois.
2. Ajoute la ligne `"marie":"<empreinte>"` dans le secret `USER_TOKENS` du Worker (Cloudflare > Worker > Paramètres > Variables et secrets).
3. Vérifie que `ALLOWED_ORIGINS` contient les deux adresses officielles :
   `https://oria-pro.pages.dev,https://oria-easy.pages.dev`
4. Transmets le jeton à Marie **de vive voix ou en main propre** (pas par e-mail ni par message public) ;
   elle le saisit dans ORIA EASY (Configuration avancée > fiche du fournisseur > « Passerelle personnelle » : adresse de la passerelle et jeton), avec **sa** clé fournisseur.

## Proposition (NON déployée) : passerelle familiale avec clés côté serveur
À valider avant toute mise en œuvre. Objectif : qu'un proche utilise l'IA **sans créer de compte fournisseur**,
sans jamais voir aucune clé.

| Exigence | Conception proposée |
|---|---|
| Clés fournisseurs côté serveur uniquement | Secrets du Worker (`PROVIDER_KEYS`), jamais renvoyés au navigateur ni journalisés. ORIA EASY n'envoie qu'un jeton familial. |
| Accès individuel révocable | Jeton par personne (empreinte SHA-256), date d'expiration, révocation immédiate. |
| Limites par utilisateur | Quotas par jour (ex. 50 questions, 5 images, 0 vidéo) stockés dans **Durable Objects** ou **KV** (offre gratuite Workers). |
| Limites globales | Plafond quotidien global ; au-delà, refus (aucun débordement payant). |
| Modèles autorisés | Liste blanche explicite de modèles **gratuits confirmés** (ex. modèles `:free` d'OpenRouter, Agnès tant que son offre est gratuite). |
| Blocage des modèles payants | Tout modèle hors liste = refus ; aucune bascule automatique ; vérification du prix (OpenRouter `/models`) au démarrage. |
| Protection contre les abus | Débit par minute, taille des requêtes, filtrage des origines, interrupteur d'urgence, alerte quand 80 % du quota global est atteint. |

**Risques à accepter avant de valider :**
- Tes clés paient (ou consomment ton quota gratuit) pour les autres ; l'abus d'un jeton volé consomme ton quota.
- Les quotas gratuits des fournisseurs peuvent changer sans préavis : la liste blanche devra être revue.
- Les conditions d'utilisation de certains fournisseurs interdisent le partage d'une clé : à vérifier fournisseur par fournisseur.
- Ce n'est **ni illimité ni garanti gratuit**.

Estimation : environ une demi-journée de développement et de tests, sur l'offre gratuite Workers (aucun abonnement).
