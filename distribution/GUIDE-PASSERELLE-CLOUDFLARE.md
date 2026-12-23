# Passerelle personnelle ORIA sur Cloudflare Workers — guide de déploiement

> **Mise à jour ORIA FUN STUDIO (PRO 3.3 / EASY 4.2, 23/12/2026)** : la passerelle relaie aussi **Replicate**
> (caricatures IA : Nano Banana, FLUX Kontext, FLUX + LoRA caricature), parce que l'API Replicate refuse les appels
> directs depuis une page web. Deux routes ajoutées, testées en local (37/37 essais simulés) :
> - `replicate` → `api.replicate.com` : création de prédiction **seulement** pour les modèles officiels `google/…`,
>   `black-forest-labs/…`, `qwen/…`, `bytedance/…` ; suivi `GET /v1/predictions/{id}` ; annulation ; test de clé `GET /v1/account`.
>   Entraînements, déploiements, fichiers et autres propriétaires de modèles : refusés.
> - `replicate-files` → `replicate.delivery` : **téléchargement** des images produites (GET d'images seulement), **sans
>   transmettre aucune clé**. Utilisée seulement si le navigateur ne peut pas lire l'image directement.
>
> Si ta passerelle est déjà déployée : remplace son code par le nouveau `worker.js` (méthode A : « Edit code », coller,
> « Deploy » ; méthode B : `npx wrangler deploy`). Tes jetons (`USER_TOKENS`) et réglages ne changent pas.
> Pour l'essai sur téléphone, ajoute aussi l'adresse d'aperçu à `ALLOWED_ORIGINS` :
> `https://oria-pro.pages.dev,https://oria-easy.pages.dev,https://essai-fun.oria-pro.pages.dev` (et `http://localhost:8643` pour l'essai sur l'ordinateur).
> Dans ORIA : **Mes fournisseurs IA** (PRO) ou **Mes fournisseurs API** (EASY) → **Replicate** : colle ton jeton Replicate (`r8_…`). Si la passerelle est déjà
> renseignée pour NVIDIA ou Cloudflare, ORIA reprend toute seule son adresse et ton jeton de passerelle : rien à ressaisir.
> Tant que l'ancienne passerelle n'est pas redéployée, le test Replicate affiche « Ta passerelle personnelle doit être mise à jour » :
> c'est normal, et les autres fournisseurs continuent de marcher avec l'ancienne.

**État au 22/12/2026 : NON déployée.** Le code est prêt et testé en local :
- 26 essais simulés : `node outils/passerelle/test-passerelle.mjs` ;
- un essai dans le **vrai moteur Cloudflare Workers (workerd, via `wrangler dev`, en local)**. Résultats : sans jeton → 401, mauvaise origine → 403, destination ou hôte arbitraire → 404, paramètres d'URL → 400, contenu non JSON → 415, dépassement de débit → 429, et relais réel réussi vers la liste publique des modèles NVIDIA.

 La passerelle n'a jamais tourné chez Cloudflare. Tant que tu ne l'as pas déployée et que le test ci-dessous n'est pas réussi, **NVIDIA NIM, Cloudflare Workers AI et Z.AI (conversation) restent indisponibles** dans ORIA.

## À quoi elle sert

Ces trois fournisseurs refusent les appels faits directement depuis une page web (règle CORS). La passerelle relaie la demande **vers ce fournisseur uniquement**, sans rien garder.

## Ce qui la protège (vérifié par les tests locaux)

| Protection | Comment |
|---|---|
| Authentification par utilisateur | Chaque personne a **son propre jeton**. La passerelle ne stocke que son empreinte SHA-256 (secret `USER_TOKENS`). Pour révoquer quelqu'un, retire sa ligne. |
| Aucun secret dans l'application | ORIA ne contient ni jeton ni clé. Chaque utilisateur colle son jeton et **sa propre clé** fournisseur. |
| Pas de proxy ouvert | 6 destinations fixes (dont Replicate et ses images résultats). Chemins validés par expressions strictes (ex. `/v1/chat/completions`). Méthodes contrôlées. Paramètres d'URL refusés. `..` et encodages suspects refusés. Redirections refusées. |
| Validation des requêtes | JSON obligatoire, 2 Mo maximum (12 Mo pour fal.ai). En-tête `Authorization` bien formé. Seuls 3 en-têtes sont transmis. |
| Limitation de débit | 30 requêtes par minute et par utilisateur (réglable), plus la liaison « Rate Limiting » de Cloudflare si tu l'actives. |
| Interrupteur d'urgence | Variable `DISABLED = 1` : tout est refusé (503). |
| Aucun journal | Le code n'écrit rien. Laisse « Workers Logs / Observability » **désactivé**. |
| CORS | Seules les origines de `ALLOWED_ORIGINS` sont acceptées. Aucune origine n'est acceptée par défaut. |
| Erreurs propres | Messages JSON clairs (401 jeton, 403 origine, 404 destination, 405, 413, 415, 429, 502, 503). |

## Coût

L'offre **Workers Free** suffit, sans carte bancaire ni abonnement. Vérifie ses limites actuelles sur la page officielle : developers.cloudflare.com/workers/platform/pricing. **N'active aucune offre payante** pour ce Worker. Les appels aux fournisseurs (NVIDIA, Cloudflare Workers AI, Z.AI) restent soumis à leurs propres conditions.

## Déploiement — tout se fait sur TON ordinateur, avec TON compte

Ne colle **jamais** de clé ou de jeton dans une conversation, un e-mail ou un dépôt GitHub.

### Méthode A — par le site Cloudflare (sans rien installer)

1. Connecte-toi sur **dash.cloudflare.com**, puis va dans **Workers & Pages** → **Create** → **Create Worker**. Nomme-le `oria-passerelle`, puis clique sur **Deploy**.
2. Clique sur **Edit code**. Remplace tout le contenu par celui du fichier `outils/passerelle/worker.js`, puis clique sur **Deploy**.
3. Sur ton ordinateur, dans le dossier `outils/passerelle`, crée un jeton pour chaque personne (Node.js 18 ou plus est nécessaire) :
   ```
   node creer-jeton.mjs olivier
   ```
   La commande affiche deux choses :
   - le **jeton**, à garder pour la personne ;
   - une **ligne** `"olivier":"…empreinte…"`.

   Recommence pour chaque proche (`node creer-jeton.mjs marie`, …).
4. Dans le Worker, ouvre **Settings** → **Variables and Secrets** et ajoute :
   - `USER_TOKENS`, de type **Secret** : `{"olivier":"…","marie":"…"}` (les lignes de l'étape 3, séparées par des virgules) ;
   - `ALLOWED_ORIGINS`, de type **Text** : `https://oria-pro.pages.dev,https://oria-easy.pages.dev` (adresses officielles ORIA 3.1) ;
   - (facultatif) `RATE_PER_MIN`, de type **Text** : `30`.
5. Dans **Settings** → **Observability**, vérifie que les journaux (Logs) sont **désactivés**.
6. Note l'adresse du Worker : `https://oria-passerelle.<ton-sous-domaine>.workers.dev`.

### Méthode B — en ligne de commande (wrangler)

Depuis le dossier `outils/passerelle` :

```
npx wrangler login
npx wrangler deploy
npx wrangler secret put USER_TOKENS
```

- `npx wrangler login` ouvre ton navigateur pour autoriser **ton** compte.
- `npx wrangler deploy` utilise `wrangler.toml`, où les journaux sont désactivés.
- `npx wrangler secret put USER_TOKENS` te demande de coller le JSON des empreintes.

## Brancher ORIA

Dans ORIA PRO : **Mes fournisseurs IA** → NVIDIA (ou Cloudflare, ou Z.AI) → **Passerelle personnelle**. Renseigne :
- **Adresse** : l'adresse du Worker ;
- **Jeton** : ton jeton personnel ;
- **ta propre clé** du fournisseur.

Puis touche **Tester la connexion**.

Dans ORIA EASY : **Mes réglages** → **Configuration avancée**, même fiche.

## Vérifier que la passerelle fonctionne vraiment

1. Le test de connexion d'ORIA doit afficher « Connexion OK » (liste des modèles, sans génération).
2. Sans jeton, l'adresse `https://…workers.dev/nvidia/v1/models` doit répondre **401**. Teste-la dans un navigateur : l'origine n'est pas autorisée, la réponse attendue est 403.
3. Envoie-moi seulement le **résultat** de ces deux tests, jamais le jeton ni la clé.

## Révoquer, couper, supprimer

- **Révoquer une personne :** retire sa ligne de `USER_TOKENS`.
- **Couper la passerelle :** mets la variable `DISABLED` à `1`.
- **Supprimer la passerelle :** Worker → Settings → **Delete**.

## Pour aller plus loin (isolation forte)

La passerelle protège les fournisseurs « passerelle ». Elle ne change rien au fait que les pages publiées sur `djolivier71-source.github.io` partagent la même origine (voir SECURITE-ORIA.md). Pour une isolation forte, publie ORIA PRO et ORIA EASY sur des **origines distinctes**, par exemple deux projets **Cloudflare Pages** gratuits (`oria-pro.pages.dev`, `oria-easy.pages.dev`). Ajoute alors ces adresses à `ALLOWED_ORIGINS`. Cette opération demande ton accord et ton compte : elle n'a pas été faite. En 3.1, ORIA PRO et ORIA EASY sont publiées sur deux origines distinctes (`oria-pro.pages.dev`, `oria-easy.pages.dev`) : ce point ne concerne plus que les anciennes adresses de test.
