# ORIA PRO 3.4 et ORIA EASY 4.3 — guide simple

## A. La mise à jour : rien à refaire

Quand la nouvelle version est publiée sur les adresses habituelles (https://oria-pro.pages.dev/ et https://oria-easy.pages.dev/), chaque appareil la reçoit tout seul à la prochaine ouverture.

Tout est retrouvé tel quel, sans rien ressaisir :
- les clés API ;
- le code du coffre, si tu en as mis un ;
- la passerelle ;
- les conversations ;
- les créations et les favoris ;
- les réglages.

Si l'ancienne version s'affiche encore, ferme complètement l'application, puis rouvre-la.
**N'efface jamais les données du site pour forcer la mise à jour** : cela supprimerait tes clés et tes créations.

## B. « Mes fournisseurs API » : ajouter un service IA

- **ORIA EASY** : gros bouton **« Mes fournisseurs API »** sur l'accueil, sous « Avec l'IA en ligne ».
- **ORIA PRO** : menu **Fournisseurs**.

Les 13 services sont toujours listés, même si aucun n'est configuré : Agnès AI, Groq, Google Gemini, OpenRouter, NVIDIA NIM, Cloudflare Workers AI, Z.AI (GLM), Hugging Face, Mistral AI, Cerebras, fal.ai, MiniMax et Replicate.

Chaque fiche (touche son nom pour l'ouvrir) montre :
- son **état** : non configuré, configuré, connecté (testé) ou erreur ;
- ce qu'il sait faire : chat, images, vidéo, caricatures… ;
- son **prix** : gratuit, gratuit temporairement, crédit d'essai puis payant, payant, ou tarif non confirmé.

Pour configurer un service :
1. Touche **« Créer un compte »** si tu n'as pas encore de compte chez ce service.
2. Touche **« Créer ma clé API »** : la page officielle des clés s'ouvre dans un **nouvel onglet**, et ORIA reste ouvert.
3. Suis les étapes écrites dans la fiche (« Comment obtenir ma clé ? »), puis copie la clé.
4. Reviens dans ORIA et colle la clé dans le champ. L'œil 👁 affiche ou masque ce que tu as collé.
5. Réponds à la question « compte gratuit ou payant ? » quand elle est posée.
6. Touche **« Enregistrer et tester la connexion »**. Le test ne fait que vérifier la clé : il ne lance **aucune création payante**.
   - Exception : Agnès. Son test envoie le mot « OK » à son modèle de chat gratuit, après te l'avoir demandé.
   - fal.ai n'a pas de test gratuit : la clé est simplement enregistrée.

**Modifier** ou **Supprimer** une clé : les deux boutons sont dans la fiche ouverte. La suppression demande une confirmation.

### Les cas particuliers

**Cloudflare Workers AI** demande deux informations :
- **l'Account ID** (32 caractères) : dans le tableau de bord Cloudflare, ouvre **Workers AI**, puis **Use REST API**. Tu le trouves aussi sur la page d'accueil du compte, menu « ⋯ » → **Copy account ID** ;
- **un jeton API** : **Créer ma clé API** → **Create Token** → modèle **Workers AI**. Pour un jeton personnalisé, donne-lui les permissions « Workers AI - Read » et « Workers AI - Edit ».

**NVIDIA, Cloudflare et Replicate** passent par ta **passerelle personnelle**, parce que ces services refusent les appels directs depuis une page web. Il y a donc deux choses différentes :
- **la clé API du fournisseur** (par exemple `r8_…` pour Replicate) : elle vient du site du fournisseur ;
- **le jeton personnel de la passerelle** : il vient de **ta** passerelle (voir son guide) et ne sert qu'à elle.

Si la passerelle est déjà renseignée pour un de ces services, ORIA la reprend toute seule pour les autres.

### Ce que ça coûte

- **ORIA EASY démarre en mode « Gratuit uniquement »** : les services payants y sont bloqués tant que tu ne changes pas ce mode.
- **« Gratuit temporairement »** (Agnès) et **« crédit d'essai »** (Cerebras) ne sont **pas** des offres gratuites pour toujours.
- **Avant toute création payante**, ORIA affiche le coût estimé et attend ton accord. Il ne relance jamais tout seul une création qui pourrait être facturée deux fois.
- Un tarif inconnu n'est jamais considéré comme gratuit.
- Les **filtres fun** et **Portrait Studio** sont toujours gratuits, sans clé, et marchent hors connexion.

### Sécurité des clés

- Chaque clé reste sur **ton** appareil, chiffrée. Elle n'est envoyée qu'à son propre fournisseur.
- Ne colle jamais une clé dans un message, un e-mail ou une conversation.
- Les clés d'Olivier ne sont **pas** dans l'application distribuée : chacun met les siennes.

## C. Ordre conseillé pour un débutant

1. **Groq**, **Google Gemini** ou **OpenRouter** : pour discuter gratuitement.
2. **Agnès** : pour les images et les vidéos, tant que son offre gratuite dure.
3. Le reste seulement si tu en as besoin.
