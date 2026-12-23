# ORIA FUN STUDIO — guide d'utilisation

ORIA FUN STUDIO existe à l'identique dans **ORIA PRO 3.3** et **ORIA EASY 4.2** :
- dans PRO : barre de navigation → **Fun** ;
- dans EASY : grande carte **ORIA FUN STUDIO** à l'accueil, ou **Fun** dans la barre du bas.

Deux onglets en haut : **Filtres fun** et **Caricatures IA**.

## 1. Filtres fun (gratuits, sans clé, sans Internet)

1. Touche **Caméra en direct** ou **Importer une photo**.
2. Choisis une catégorie : Déformations, Animaux, Accessoires, Fêtes, Maquillage, Artistiques, Interactifs.
3. Touche un ou plusieurs filtres : ils se cumulent. Chaque effet actif a son **curseur d'intensité** ; la croix le retire.
4. Les boutons ronds sur l'image servent à :
   - changer de caméra (avant ou arrière) ;
   - **comparer avant/après** avec un curseur ;
   - **maintenir** pour voir l'original.
5. Le gros bouton rond prend la photo. Ensuite :
   - **PNG** (meilleure qualité) ou **JPEG** (plus léger) ;
   - **Partager** ;
   - **Garder dans mes créations**.
6. **Réinitialiser** retire tous les effets.

Conseils :
- Les effets **interactifs** réagissent quand tu **ouvres la bouche** (feu, arc-en-ciel) ou quand tu **souris** (cœurs).
- **Photos de famille** : jusqu'à 10 visages sur une photo, 4 en direct. Pour les petits visages lointains, une photo nette et bien éclairée aide beaucoup.
- **Hors connexion** : la première utilisation télécharge les fichiers des filtres (≈ 18 Mo, une seule fois). Le message « Prêt hors connexion » confirme qu'ils marchent ensuite en mode avion.
- La caméra s'arrête toute seule quand tu quittes le studio ou passes à une autre application.

## 2. Caricatures IA

1. Ajoute **ta photo** : de face ou de trois quarts, bien éclairée, sans lunettes de soleil. Choisis le format.
2. Choisis un **style** parmi les 10 : humoristique, Montmartre, graphite, dessin de presse, aquarelle, huile, crayons de couleur, 3D, grosse tête petit corps, couple ou famille.
   - Pour un couple ou une famille : une photo de groupe, ou une photo par personne (jusqu'à 3 en plus).
3. Choisis le **niveau d'exagération** : légère, prononcée ou extrême.
   - L'option **« Exagérer mes traits sur l'appareil avant l'IA »** reprend la méthode de DJ.O Caricature Studio V4 : plus drôle et plus ressemblant.
4. Choisis le **moteur**. Chaque carte montre le coût estimé et si ta clé est prête.
5. **Créer ma caricature** : le coût est affiché et tu confirmes. **Une seule** demande part, jamais relancée automatiquement. Le résultat va dans « Mes créations ».

| Moteur | Quand le choisir |
|---|---|
| Replicate · Nano Banana | Meilleure ressemblance, couple ou famille |
| Replicate · FLUX + LoRA DJ.O | Le rendu de nos LoRA caricature (comme en local) |
| Replicate · FLUX Kontext Pro | Transformation fidèle d'une seule photo |
| Google Gemini | Si tu as déjà une clé Gemini avec facturation |
| fal.ai | Si tu as déjà un compte fal.ai |
| Agnès Image | Fournisseur d'origine d'ORIA |
| Sans IA, sur l'appareil | Gratuit et hors connexion : traits exagérés + filtre (pas un dessin d'artiste) |

**Installer Replicate :**
1. Sur replicate.com → Account → **API tokens**, crée ton jeton (`r8_…`). Le paiement se fait à l'usage, sur ton compte.
2. Dans ORIA → **Mes fournisseurs IA** → **Replicate** (dans EASY : Mes réglages → Configuration avancée). Colle ton jeton et renseigne ta **passerelle personnelle** (adresse et jeton). Replicate n'accepte pas les appels directs depuis une application web.
3. Touche **Tester la connexion**. Ce test est gratuit : il lit seulement ton compte.

**Si l'application se ferme pendant une création Replicate** : rouvre Caricatures IA. Le bouton **« Récupérer ma dernière caricature »** relit le résultat, gratuitement et sans recréer.

**Mode « Gratuit uniquement »** (réglage par défaut) : les moteurs payants sont bloqués. Pour les utiliser, change de mode dans Mes fournisseurs IA (dans EASY : Mes réglages). Tu peux aussi y fixer un plafond de dépenses.
