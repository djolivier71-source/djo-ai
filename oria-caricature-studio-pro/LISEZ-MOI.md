# ORIA Caricature Studio PRO

Caricatures par édition d'image native (FLUX.2 Klein ou Qwen Image Edit), sans PuLID, sans déformation
géométrique, sans face swap, sans LoRA. L'ancien workflow DJO-Caricature-Studio n'est ni lu ni modifié.

## Installer automatiquement (conseillé)

1. Ouvre ComfyUI et attends que son interface s'affiche.
2. Double-clique sur `LANCER.bat` et réponds aux questions.
3. Quand il le demande, ferme et rouvre ComfyUI.

Il trouve ton ComfyUI, cherche les modèles (F: compris), écarte les fichiers WanGP ou incomplets, installe le
node et les workflows avec les bons noms de modèles, puis fait un essai sur ta photo.
Il ne télécharge rien et ne supprime rien. Compte rendu : `bilan.txt`.

Diagnostic seul, sans rien installer : `LANCER.bat -Diagnostic`

## Installer à la main

1. Copie le dossier `ORIA-Caricature-Studio-PRO` dans `ComfyUI/custom_nodes`, puis redémarre ComfyUI.
2. Glisse un fichier du dossier `workflows` dans la fenêtre de ComfyUI.
3. Déplie les 3 premiers nodes du cadre MOTEUR et choisis tes propres fichiers de modèles.
   Pour un modèle `.gguf`, remplace « Load Diffusion Model » par « Unet Loader (GGUF) » (extension ComfyUI-GGUF).

## Utiliser

Dans ComfyUI : Workflows > ORIA CARICATURE STUDIO PRO > ORIA CARTOON (le bon)

1. TA PHOTO : charge la photo.
2. TON STYLE :
   - `style` : « 0 - Cartoon ORIA » (celui à utiliser), ou l'un des six anciens ;
   - `intensite` : légère, prononcée ou extrême ;
   - `folie` : OUI, et tout le monde fait une grimace différente ;
   - `personnes` : le nombre exact pour un groupe, 1 pour un portrait ;
   - `details` : facultatif, seulement si un trait se perd sur une photo (en anglais de préférence).
3. Exécuter. L'image est enregistrée dans `output/ORIA Caricature Studio PRO`.

Pour un groupe, recadre la photo près des visages : plus ils sont grands, plus ils sont ressemblants.

## Désinstaller

Supprime `custom_nodes/ORIA-Caricature-Studio-PRO`, le dossier de workflows, et les jonctions
`ORIA_...` dans `models` (supprimer une jonction n'efface pas les modèles).
