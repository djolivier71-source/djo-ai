# DJ.O CARICATURE STUDIO LOCAL V1.3 — rapport technique de compatibilité

Date : 22/12/2026. Matériel cible : ASUS TUF Gaming A16, RTX 5070 Laptop (8 Go de VRAM, Blackwell sm_120), 32 Go de RAM, Windows 11, ComfyUI Desktop et ComfyUI Pinokio.

> **Ce qui a été vérifié, et ce qui ne l'a pas été.**
> - **Vérifié :** les workflows, les nodes et l'installateur ont été testés dans un vrai ComfyUI (version de décembre 2026, interface 1.62.3). Ce ComfyUI tournait sur un serveur Linux **sans GPU**, avec des fichiers de modèles factices.
> - **Pas vérifié :** **aucune caricature réelle n'a été générée**, car je n'ai accès ni à ton GPU ni à tes photos. La qualité, la ressemblance et les durées seront mesurées lors de tes premiers essais sur l'ASUS.

## 1. Méthode retenue

```
Photo ──► InsightFace (CPU) + EVA-CLIP ──► PuLID-FLUX : identité du visage injectée dans FLUX ─┐
Photo ──► mise au format ──► VAE Encode ──► point de départ (denoise 0,86 à 1,0) ───────────────┤
FLUX.1-dev (déjà installé) ──► LoRA caricature (couleur ou N&B) ──► PuLID ──► KSampler ◄─────────┘
Consigne de style automatique (node DJ.O RÉGLAGES) ──► CLIP-L + T5 ──► FluxGuidance 3,5 ──► KSampler
KSampler ──► VAE Decode ──► Aperçu
                       └──► (IMPRESSION A4/A3) RealESRGAN x4 par tuiles ──► PNG + JPEG 300 dpi
```

Pourquoi PuLID-FLUX ? Il recrée le visage à partir de son identité au lieu de copier la photo. La caricature peut donc déformer les traits tout en restant ressemblante.
- **img2img seul :** soit trop photographique, soit méconnaissable.
- **Redux :** reprend l'ambiance de la photo, pas l'identité.
- **InstantID / IP-Adapter :** réservés à SDXL, incompatibles avec ces LoRA FLUX.

La comparaison détaillée se trouve dans `ETUDE-COMPATIBILITE.md`.

## 2. Contenu du pack

| Élément | Rôle |
|---|---|
| `INSTALLER DJ.O CARICATURE STUDIO.cmd` | Lanceur. Utilise `-ExecutionPolicy Bypass` **pour cette fenêtre seulement** : la politique de Windows n'est pas modifiée. |
| `INSTALLER-DJO-CARICATURE-STUDIO.ps1` | Installateur unique. Compatible PowerShell 5.1 (Windows 11) et 7. |
| `outils/djo_outils.py` | Exécuté avec **le Python de ton ComfyUI**. Il reproduit le calcul des chemins de ComfyUI (`folder_paths` et `extra_model_paths.yaml` / `extra_models_config.yaml`) pour trouver les modèles exactement comme ComfyUI les voit, puis génère les workflows avec les noms réels de tes fichiers. |
| `ComfyUI-DJO-Caricature-Studio/` | 4 nodes DJ.O en Python pur, sans aucune dépendance supplémentaire : Réglages COULEUR, Réglages NOIR ET BLANC, Agrandir pour impression, Enregistrer PNG + JPEG. |
| `workflows-modeles/` | Les 2 workflows pour une installation standard. L'installateur génère ta propre version, adaptée à tes fichiers. |
| `PROMPTS-INTEGRES.md` | Les 27 consignes intégrées (9 styles × 3 niveaux). |
| `photo-exemple/` | Image de remplacement chargée à l'ouverture du workflow. |

## 3. Choix automatique des modèles (aucun doublon)

| Besoin | Recherche dans tes dossiers | Si absent : téléchargement officiel |
|---|---|---|
| FLUX.1-dev | `diffusion_models` (GGUF, puis fp8, puis fp16) et `checkpoints` (FLUX complet). Préférence pour 8 Go : Q4_K_M > Q4_K_S > Q5 > Q6 > Q8 > fp8 > fp16. Kontext, Fill, Schnell, Redux, Depth et Canny sont exclus. | city96/FLUX.1-dev-gguf Q4_K_S (6,8 Go) : **dépasse le budget, l'installateur demande OUI** |
| T5-XXL | fp8 en priorité, puis GGUF | city96 t5-v1_1-xxl Q4_K_M (2,9 Go) |
| CLIP-L | `clip_l*.safetensors` | comfyanonymous/flux_text_encoders (246 Mo) |
| VAE FLUX | `ae.safetensors` / `flux*vae` | ae.safetensors (335 Mo, SHA-256 identique au fichier officiel BFL) |
| LoRA couleur | taille exacte, puis contrôle SHA-256 | TheAwakenOne/caricature (18 Mo) → `loras\DJO-Caricature` |
| LoRA N&B | taille exacte, puis contrôle SHA-256 | den123/Caricature-flux (613 Mo) → `loras\DJO-Caricature` |
| PuLID | `pulid_flux*` | guozinan/PuLID v0.9.1 (1,14 Go) → `models\pulid` |
| EVA-CLIP | `EVA02_CLIP_L_336_psz14_s6B.pt` | QuanSun/EVA-CLIP (856 Mo) → `text_encoders` |
| InsightFace | `insightface\models\antelopev2\*.onnx` (5 fichiers) | miroir Hugging Face antelopev2 (428 Mo) |
| facexlib | `models\facexlib` | xinntao/facexlib (163 Mo) |
| Agrandissement | UltraSharp, RealESRGAN x4plus, Remacri, etc. | xinntao/Real-ESRGAN x4plus (67 Mo) |

- **Taille et empreinte :** chaque fichier téléchargé est vérifié (taille + SHA-256), via `curl.exe` de Windows avec reprise automatique.
- **Écriture sûre :** le fichier est écrit en `.part`, puis renommé seulement s'il est vérifié.
- **Aucun écrasement :** si un fichier différent porte déjà le même nom, il est conservé et le fichier officiel prend le préfixe `DJO-`.
- **Budget :** au maximum ≈ 3,3 Go si FLUX.1-dev est déjà présent. Le budget autorisé est de 7 Go ; au-delà, l'installateur pose la question.

## 4. Custom nodes et Python

| Node | Source | Remarque |
|---|---|---|
| PuLID-Flux | github.com/lldacing/ComfyUI_PuLID_Flux_ll, version figée 7c7362b | Si un autre PuLID-Flux est déjà installé (balazik, sipie800 Enhanced…), **il est conservé** et le workflow s'adapte à ses réglages. |
| GGUF | github.com/city96/ComfyUI-GGUF, version figée 6ea2651 | Seulement si ton FLUX ou ton T5 est en GGUF et que le node manque. |
| DJ.O Caricature Studio | ce pack | Python pur. |

### Règles d'installation des paquets Python

- **Versions existantes figées :** avant chaque installation, la liste des paquets présents est enregistrée comme fichier de contraintes pip. torch, torchvision, numpy, opencv, transformers, etc. **ne peuvent pas changer**. Si un paquet exigeait de les modifier, l'installation de ce paquet est refusée et signalée dans le rapport.
- **Paquets ajoutés seulement s'ils manquent :** insightface 0.7.3, facexlib, facenet-pytorch (ces trois sans dépendances), onnxruntime (version CPU, seulement si aucun onnxruntime n'est présent), timm, ftfy, scikit-image, onnx, einops, filterpy, etc. Un test d'import réel suit chaque installation.
- **insightface sous Windows :** roue précompilée Gourieff/Assets correspondant à ta version de Python (cp310 à cp313), vérifiée par SHA-256. Aucun compilateur Visual Studio n'est nécessaire.
- **Correctif insightface :** insightface 0.7.3 importe un module facultatif (`mask_renderer`) qui exige albumentations et une extension compilée pour numpy 1.x. PuLID n'utilise pas ce module. Si l'import échoue, `insightface/app/__init__.py` est rendu tolérant à cette erreur ; l'original est sauvegardé en `__init__.py.djo-sauvegarde`.
- **ComfyUI Desktop :** son environnement est créé par `uv`, sans pip. L'installateur utilise alors le `uv.exe` fourni avec ComfyUI Desktop.
- **Correctif de compatibilité PuLID-Flux (V1.1) :** depuis fin 2026, ComfyUI envoie à FLUX un nouveau paramètre (`timestep_zero_index`). Les nodes PuLID-Flux, qui remplacent cette fonction de FLUX, échouent alors avec « pulid_forward_orig() got an unexpected keyword argument ». L'installateur rend leur fonction tolérante à ce paramètre (inutilisé avec FLUX.1-dev, qui vaut toujours None), et sauvegarde l'original en `.djo-sauvegarde`. Contrôle sur un mini-modèle FLUX dans le ComfyUI actuel : erreur reproduite avant correction ; après correction, résultat identique à FLUX d'origine (écart 0,0).
- **InsightFace sur CPU :** l'analyse du visage ne prend qu'une seconde. Elle économise de la VRAM et évite les soucis onnxruntime-GPU sur les cartes RTX 50.
- **RTX 50 (Blackwell) :** il faut torch compilé pour CUDA 12.8 ou plus (cu128+). L'installateur le vérifie et le signale, **sans jamais modifier torch**.

## 5. Réglages pilotés par le node DJ.O (optimisés pour 8 Go)

| Profil | Taille de génération | Étapes | Sortie |
|---|---|---|---|
| RAPIDE (essai) | 640 × 832 | 16 | 640 × 832 |
| QUALITÉ | 896 × 1152 | 26 | 896 × 1152 |
| IMPRESSION A4 | 832 × 1168 | 26 | grand côté 3508 px (A4 à 300 dpi), agrandissement x4 par tuiles de 512 px |
| IMPRESSION A3 | 832 × 1168 | 28 | grand côté 4961 px (A3 à 300 dpi) |

En cadrage « Personnage » (et pour les styles « Grosse tête, petit corps » et « Montmartre »), l'image est 12,5 % plus haute, sauf en profil impression.

| Exagération | Poids PuLID (Standard / Forte / Maximale) | LoRA couleur | LoRA N&B | Denoise portrait |
|---|---|---|---|---|
| Légère | 0,95 / 1,05 / 1,15 | 0,85 | 0,65 | 0,86 |
| Prononcée | 0,85 / 0,95 / 1,05 | 1,00 | 0,80 | 0,93 |
| Extrême | 0,72 / 0,82 / 0,92 | 1,15 | 0,95 | 1,00 |

- **Ressemblance « Maximale » :** LoRA × 0,9 et denoise plafonné à 0,9. Avec « Standard », PuLID s'arrête à 90 % des étapes (fin 0,9), pour laisser plus de liberté au style.
- **Sampler :** euler / simple, cfg 1,0, FluxGuidance 3,5.
- **Négatif :** ConditioningZeroOut. C'est normal pour FLUX, qui n'utilise pas de prompt négatif.
- **Mémoire :** ComfyUI gère seul le déchargement en RAM (32 Go). Le GGUF Q4 de FLUX (≈ 6,8 Go) et PuLID (1,1 Go) dépassent les 8 Go : une partie du modèle tourne donc depuis la RAM, ce qui est plus lent mais fonctionne.
- **Ce qui est déconseillé :** lancer deux ComfyUI en même temps.

Ces valeurs de départ viennent des fiches des LoRA et de l'architecture des modèles. Elles seront ajustées après tes premiers essais.

## 6. Tests effectués (sans GPU, sans photo réelle)

| Test | Résultat |
|---|---|
| Chargement des 3 packs de nodes (DJ.O, PuLID-Flux ll, GGUF) dans ComfyUI | ✅ sans erreur |
| Les 2 workflows dans la vraie interface ComfyUI : types de nodes, liens, conversion en prompt | ✅ 23/23 |
| Validation par le serveur ComfyUI (`/prompt` : types, liens, noms de fichiers, valeurs des listes) | ✅ acceptée, 0 erreur de node |
| Variantes : GGUF + T5 fp8, safetensors + T5 GGUF, checkpoint FLUX complet | ✅ 23/23 chacune |
| Exécution réelle sur CPU des nodes DJ.O : réglages → RealESRGAN x4 par tuiles → PNG + JPEG 300 dpi A4 (2631 × 3508) | ✅ |
| Installateur complet (PowerShell 7, sur une copie de ComfyUI) : détection, plan, téléchargements vérifiés, installation de PuLID ll, réinstallation de 2 paquets Python manquants avec contraintes, workflows | ✅ torch et numpy inchangés |
| Relance de l'installateur | ✅ rien de retéléchargé, rien d'écrasé |
| Analyse syntaxique PowerShell | ✅ 0 erreur |
| 1er essai réel sur ton ASUS (V1.0) | ⚠️ installation et chargement OK ; arrêt au KSampler : « pulid_forward_orig() got an unexpected keyword argument » → corrigé en V1.1 |
| 2e essai réel (V1.1, dessin à la plume en entrée) | ✅ génération OK (KSampler ≈ 46 s en RAPIDE) ; style réussi, ressemblance moyenne (photo d'entrée dessinée) |
| 3e essai réel (V1.1, vraie photo, ressemblance Maximale) | ✅ KSampler ≈ 43 s ; ressemblance nettement meilleure ; défauts : sourire imposé, costume-cravate inventé, barbe et cheveux trop foncés, fausse signature → corrigés en V1.2 |
| Correctif PuLID-Flux sur le code FLUX du ComfyUI actuel (mini-modèle, CPU) | ✅ erreur reproduite avant, sortie identique après (écart 0,0) ; versions lldacing et balazik corrigées, sipie800 déjà compatible |
| **Génération FLUX + PuLID réelle sur RTX 5070** | ❌ **non testée** (pas de GPU ici) |
| **Qualité, ressemblance, durées** | ❌ **à mesurer sur ton ASUS** |

## 7. Limites connues et points à surveiller lors des essais

- **Ressemblance et exagération tirent en sens inverse.** Si une combinaison donne un visage méconnaissable, monte la ressemblance d'un cran. Les valeurs seront affinées avec tes retours.
- **Petit LoRA couleur :** TheAwakenOne est un LoRA de rang 4 entraîné en 512 px. Son effet peut être léger en QUALITÉ ; dans ce cas, l'exagération « Extrême » le renforce.
- **Gros LoRA N&B :** den123 (613 Mo) peut dominer l'image et ses forces sont volontairement plus basses. Les styles « graphite », « Montmartre » et « presse » s'appuient sur la consigne ; le style natif de ce LoRA est le dessin à la plume.
- **Plusieurs personnes sur la photo :** PuLID prend le visage principal. Les photos de groupe ne sont pas prévues dans cette V1.
- **Ancien ComfyUI :** si ton ComfyUI date d'avant mi-2024, le node FluxGuidance ou le format des workflows peut manquer. Le rapport le signalera.

## 8. Changements de la V1.2 (d'après les essais réels)

- **Nouveau réglage « expression »** : « Celle de la photo » par défaut, ou « Sourire », ou « Grand éclat de rire ». Le niveau « Prononcée » n'impose plus de sourire, car changer l'expression faisait perdre de la ressemblance.
- **Nouveau réglage « tenue »** : « Celle de la photo » par défaut, ou « Costume élégant », ou « Libre ». Le LoRA ajoutait souvent un costume-cravate.
- **Consigne d'identité renforcée** : couleur des yeux, ligne des cheveux, couleur des cheveux et de la barbe y compris les cheveux gris, âge apparent.
- **Mots « signature » et « watermark » retirés** de la consigne. FLUX n'a pas de prompt négatif : écrire « no signature » peut au contraire faire apparaître une signature. Ils sont remplacés par « clean uncluttered background, empty corners ».

## 9. Changement de la V1.3

- **Essai V1.2 sur l'ASUS :** expression, tenue sans cravate, cheveux et barbe gris, pas de signature. Tous ces points sont corrigés.
- **Défaut restant :** des oreilles très décollées qui n'existent pas sur la photo. La cause était la consigne « enlarged nose, chin and ears ».
- **Correction :** la V1.3 demande d'exagérer seulement les traits les plus caractéristiques de ce visage, avec une taille d'oreilles naturelle.
