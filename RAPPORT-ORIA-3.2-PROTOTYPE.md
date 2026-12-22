# ORIA 3.2 — Caricature : diagnostic et prototype (en attente de ta validation visuelle)

## 1. Ce que montrent tes 8 références
- **Proportions** : grosse tête (×2 à ×3) sur un petit corps. Le corps devient un simple accessoire : fourche, costume, chapeau, palette.
- **Exagération ciblée** : ce sont les traits propres à la personne qui sont grossis (long nez, profil, dents, sourire, barbe, langue). Ce n'est jamais un grossissement uniforme.
- **Expression** : souvent poussée (grand sourire, grimace, langue tirée).
- **Technique** : un vrai geste d'artiste.
  - Graphite : contours sûrs, hachures croisées, estompe.
  - Aquarelle : lavis libres, couleurs qui débordent, encre par-dessus.
  - 3D : modelé lisse.
- **Ressemblance** : garantie par les cheveux, les lunettes, la pilosité, la forme des yeux et les vêtements.

## 2. Diagnostic de la version 3.1 (pourquoi tu as vu des filtres)
- **Mode local** : de simples filtres de couleur et de trait. Aucune déformation, donc impossible d'obtenir une caricature.
- **Mode Agnès** : la photo arrive bien au modèle (data URI dans `extra_body.image`, vérifié). Trois problèmes :
  - La consigne demandait « kind and flattering » et de garder l'identité et les vêtements. Le modèle produit donc un portrait stylisé.
  - L'intensité n'était qu'un adjectif (« subtle / moderate / strong ») : elle n'avait presque aucun effet.
  - Les modèles de retouche conservent par construction la géométrie de la photo d'entrée.

## 3. Architecture retenue (hybride)
1. **Déformation réelle sur l'appareil** (MediaPipe Face Landmarker, inclus localement, fonctionne sur téléphone) :
   - On compare le visage au « visage moyen » et on amplifie les écarts. C'est le principe des caricaturistes.
   - Le nez et la bouche sont agrandis, la tête grossie, le cou resserré.
   - Il y a trois réglages chiffrés.
2. **Rendu artistique par IA** à partir de la photo déjà déformée, avec une consigne propre à chaque style. La consigne :
   - chiffre les proportions selon l'intensité (×1,3 / ×2 / ×3) ;
   - interdit de « corriger » le visage ;
   - impose la technique (graphite et hachures, ou aquarelle et encre).
   - Moteurs proposés :
     - **Agnès** : gratuit pour l'instant (offre d'essai). C'est le seul moteur utilisable sur téléphone pour EASY.
     - **ComfyUI + FLUX.1 Kontext [dev]** sur l'ASUS, en option pour PRO : gratuit et local, licence non commerciale.
- **NVIDIA (vérifié)** : FLUX.1 Kontext est listé, mais l'API d'essai n'accepte que 3 images d'exemple fixes, pas ta photo. Ce moteur est donc inutilisable ici.

## 4. Ce qui est réellement prouvé ici
- **Déformation** : faite sur 2 vraies photos (échantillons de recherche publics, non inclus dans le pack).
  - Avant/après fourni pour les 3 intensités, nettement distinctes.
  - Calcul en environ 0,2 à 0,3 seconde, plus 2,5 secondes au premier chargement.
  - Défauts visibles : peau étirée en mode Extrême et légère courbure des lunettes.
- **Page prototype**, testée dans Chromium avec des moteurs simulés :
  - import de la photo et détection du visage ;
  - miniatures des styles ;
  - parcours local complet ;
  - sans clé Agnès, la création est refusée ;
  - si tu refuses la confirmation, rien n'est envoyé (0 appel) ;
  - si tu acceptes, exactement 1 appel, au bon format ;
  - la clé n'est jamais enregistrée ;
  - le flux ComfyUI est conforme aux nœuds du code source de ComfyUI ;
  - affichage mobile en 360 px sans débordement ;
  - aucune erreur JavaScript.
- **NON prouvé** : la qualité artistique d'Agnès et de FLUX Kontext sur ces consignes. Aucune génération réelle n'a été faite : pas de carte graphique ici, et pas d'appel facturable. C'est ton essai sur l'ASUS qui tranchera.

## 5. Avis franc
- La déformation seule donne des « photos déformées », pas des dessins d'artiste. Le rendu final dépend entièrement du modèle d'IA.
- Il est probable qu'Agnès ou FLUX Kontext approchent les styles crayon et aquarelle de tes références.
- Il est moins sûr qu'ils égalent la grosse tête sur petit corps en pied (références 2, 6 et 8) : un modèle de retouche part du cadrage de ta photo. Une photo en pied aidera.
- Si, après essai, aucun des deux n'approche tes références, je te le dirai et nous n'intégrerons pas un module décevant.

## 6. Après ta validation seulement
- Intégration dans PRO et EASY avec les 9 styles.
- Déplacement des filtres simples vers Retouche photo.
- Livraison de ORIA-3.2-PACK-COMPLET.zip, sans déploiement.
