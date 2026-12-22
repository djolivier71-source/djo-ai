# DJ.O CARICATURE STUDIO LOCAL V1 — étude de compatibilité (étape 1, avant inventaire)

Date : 22/12/2026. Rien n'a été généré : je n'ai accès ni à ton GPU ni à tes photos.
Les conclusions ci-dessous viennent :
- des fiches et des fichiers officiels (Hugging Face, GitHub) ;
- de l'architecture des modèles.

Elles seront confirmées par les essais réels sur ton ASUS.

## 1. Les deux LoRA sélectionnés (vérifiés sur Hugging Face)

| | TheAwakenOne/caricature | den123/Caricature-flux |
|---|---|---|
| Fichier | `caricature.safetensors` — 18,2 Mo | `caricature-flux.safetensors` — 612,7 Mo |
| SHA-256 | b671077a…83d38840 | 686e5f3f…54b391 |
| Mot déclencheur | `CCTUR3` | `Caricature` |
| Modèle de base | FLUX.1-dev, entraîné sur flux1-dev2pro (fp8), 512 px, rang 4, **blocs « single » seulement** (Fluxgym) | FLUX.1-dev ; aucun paramètre d'entraînement publié |
| Licence | « other » : FLUX.1-dev non commerciale | Apache-2.0 pour le LoRA. Le modèle de base FLUX.1-dev reste sous licence non commerciale. |
| Style montré par l'auteur | Caricature couleur « cartoon » : grosse tête, traits très exagérés, petit corps, scènes humoristiques | « Caricature, pen drawing, bw » : dessin à la plume noir et blanc |
| Réglages conseillés | Aucun, hormis le mot déclencheur et les mots « exaggerated, oversized head, emphasized features, comical, cartoonish » | Aucun |
| Fichiers bloqués ? | Non (pas d'accès restreint) | Non |

Points importants :
- **TheAwakenOne** est un petit LoRA de rang 4, entraîné en 512 px. Il faudra sans doute une force de 0,9 à 1,2, et l'effet en 1024 px sera à vérifier.
- **den123** est un gros LoRA (≈ 613 Mo, rang élevé) : il risque de dominer l'image. À tester entre 0,6 et 1,0.
- **Les deux LoRA sont faits pour créer une image à partir d'un texte, pas à partir d'une photo.** C'est le défi principal (voir section 2).
- Pour des cadeaux de famille (usage personnel), les deux licences conviennent. Une utilisation commerciale demanderait une vérification à part.

## 2. Photo → caricature : comparaison des méthodes

| Méthode | Compatible avec les 2 LoRA | Ressemblance | Exagération | VRAM sur 8 Go | Verdict |
|---|---|---|---|---|---|
| **FLUX img2img seul** (denoise) | ✅ Oui (même modèle) | Bonne si denoise ≤ 0,6, perdue au-delà de 0,8 | Faible si denoise ≤ 0,6 : on obtient une photo stylisée | ✅ | **Insuffisant seul**. Utile en complément pour garder la pose, la coiffure et les vêtements. |
| **PuLID-FLUX** (identité par InsightFace et EVA-CLIP) | ✅ Conçu pour FLUX.1-dev ; les LoRA s'appliquent au modèle avant PuLID | **Très bonne**, même avec un denoise de 1,0 (le visage est recréé, pas copié) | ✅ Le LoRA et la consigne peuvent déformer, à condition de baisser le poids de PuLID quand l'exagération augmente | Serré mais faisable avec FLUX en GGUF Q4/Q5 ou fp8 et déchargement en RAM | **Méthode principale retenue** |
| **FLUX Redux** (référence visuelle SigLIP) | Techniquement oui | Faible : reprend l'ambiance de la photo, pas l'identité | Mauvaise : ramène vers un rendu photo et contrarie le LoRA | +1 Go | **Écarté** |
| **FLUX Kontext dev** (édition d'image) | ⚠️ Partielle : même famille, mais les LoRA « dev » ne sont pas entraînés pour Kontext ; effet imprévisible | Très bonne | Moyenne | Comme FLUX dev | **Plan B**, seulement si déjà installé (aucun téléchargement de 7 Go) |
| **Qwen-Image-Edit** | ❌ Non : architecture différente, les 2 LoRA ne s'y chargent pas | Très bonne | Possible par la consigne seule | Lourd (≈ 20 Go en fp8, GGUF nécessaire) | **Plan C** sans LoRA, seulement si déjà installé |
| InstantID / PhotoMaker / IP-Adapter visage | ❌ Non : prévus pour SDXL/SD1.5, pas pour FLUX | — | — | — | Écarté |
| InfiniteYou / ACE++ | FLUX, mais une combinaison avec ces LoRA non documentée | Bonne | ? | InfiniteYou trop lourd pour 8 Go | Écarté pour la V1 |

### Combinaison recommandée (à confirmer par l'inventaire)

```
Photo ─► PuLID-FLUX (identité du visage) ─┐
Photo ─► (option) VAE Encode, denoise 0,80-0,90 ─┤
FLUX.1-dev déjà présent (GGUF Q4/Q5 ou fp8) + LoRA caricature (choix du style)
      + consigne de style + exagération ─► KSampler ─► aperçu, PNG, JPEG
                                         └► (profil IMPRESSION) agrandissement par tuiles ─► A4 / A3
```

### Réglages de départ par niveau (à affiner pendant les essais)

| Niveau | Poids PuLID | Fin PuLID | Force LoRA | Denoise (si image de départ) |
|---|---|---|---|---|
| Légère | 0,95 | 1,0 | 0,8 | 0,80 |
| Prononcée | 0,80 | 0,9 | 1,0 | 0,88 |
| Extrême | 0,65 | 0,8 | 1,15 | 1,0 (sans image de départ) |

### Noeud PuLID conseillé

**ComfyUI_PuLID_Flux_ll** (lldacing) plutôt que l'original (balazik). Il corrige la « pollution » du modèle entre deux générations, fonctionne avec ComfyUI-GGUF et sait choisir un visage parmi plusieurs.

Mise en garde de son auteur : il utilise le même nom de noeud (`ApplyPulidFlux`) que les autres versions de PuLID-Flux. **Si un autre PuLID-Flux est déjà installé, on le garde** : je construirai le workflow avec celui que tu as, sans rien désinstaller.

### Risque principal sous Windows : `insightface`

Le paquet Python `insightface` doit souvent être **compilé** (il faut Visual Studio Build Tools) ou installé à partir d'une roue (« wheel ») précompilée qui correspond exactement à ta version de Python.

- L'inventaire indique si `insightface` et `onnxruntime` sont **déjà installés** dans chacun de tes environnements.
- Si c'est le cas, rien n'est à installer.
- Sinon, le noeud lldacing propose une alternative sans compilation, **FaceNet** (`facenet-pytorch`). Elle est un peu moins fidèle que le modèle d'origine (ArcFace/antelopev2) : je te le dirai avant de choisir.

## 3. Dépendances possibles

Rien ne sera téléchargé si c'est déjà présent sur ton disque.

| Fichier | Taille | Utilité | Téléchargé seulement si absent |
|---|---|---|---|
| caricature.safetensors (TheAwakenOne) | 18 Mo | style couleur | oui (prévu) |
| caricature-flux.safetensors (den123) | 613 Mo | style N&B | oui (prévu) |
| pulid_flux_v0.9.1.safetensors | 1 142 Mo | identité | si absent |
| EVA02_CLIP_L_336_psz14_s6B.pt | 856 Mo | identité (PuLID) | si absent |
| antelopev2 (5 fichiers .onnx) | ≈ 428 Mo | détection et reconnaissance du visage | si absent |
| facexlib (détection et découpage du visage) | ≈ 190 Mo | PuLID | si absent |
| FLUX.1-dev GGUF Q4_K_S (city96) | 6 806 Mo | seulement si **aucun** FLUX dev n'est trouvé | ne devrait pas être utile |
| T5 GGUF Q4_K_M | 2 896 Mo | seulement si aucun T5 n'est trouvé | ne devrait pas être utile |

**Pire cas réaliste**, si PuLID n'est pas déjà présent : environ 3,2 Go en plus des 2 LoRA (631 Mo).
Je te présenterai cette liste avec les tailles **avant** tout téléchargement.

## 4. Profils prévus pour 8 Go de VRAM

| Profil | Taille | Étapes | Durée estimée (RTX 5070 Laptop) |
|---|---|---|---|
| RAPIDE | 640 × 832 | 16 | ≈ 30 à 60 s |
| QUALITÉ | 896 × 1152 | 26 | ≈ 1,5 à 3 min |
| IMPRESSION | QUALITÉ, puis agrandissement ×2 à ×3 par tuiles (denoise 0,2 à 0,3, avec un upscaler déjà présent) | — | A4 300 ppp (2480 × 3508) ; A3 ≈ 250 à 300 ppp |

Autres mesures pour la mémoire :
- un seul gros modèle FLUX chargé à la fois ;
- l'encodeur T5 est déchargé après l'encodage du texte.

**Point à vérifier dans l'inventaire : la RTX 5070 (Blackwell, `sm_120`) exige PyTorch compilé avec CUDA 12.8 ou plus récent.** L'inventaire relève la version de chaque environnement Python, sans rien modifier.

## 5. Suite

1. Tu lances l'inventaire et tu m'envoies le ZIP du rapport.
2. Je construis les workflows avec tes modèles et tes noeuds existants, plus un **banc d'essai** : une grille style × LoRA × niveau avec une graine fixe, pour vérifier quels styles chaque LoRA sait vraiment produire.
3. J'écris le script d'installation : il ne télécharge que ce qui manque, et uniquement après ton accord sur la liste et les tailles.
4. Tu fais les essais réels sur l'ASUS. Critères dans l'ordre : ressemblance, puis qualité artistique, puis exagération.
