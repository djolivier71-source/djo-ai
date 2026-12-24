# ORIA Caricature Studio PRO

Caricatures par édition d'image native (FLUX.2 Klein ou Qwen Image Edit).
Sans PuLID, sans déformation géométrique, sans face swap, sans LoRA.
L'ancien workflow DJO-Caricature-Studio n'est ni lu ni modifié.

## Installer

1. Ouvre ComfyUI et attends que son interface s'affiche.
2. Double-clique sur `LANCER.bat`.
3. Réponds aux questions : instance (si plusieurs), accord pour les jonctions, photo de test.
4. Quand il le demande, ferme et rouvre ComfyUI.

Le script ne télécharge rien et ne supprime rien. Il trouve le port, liste les modèles vus par ComfyUI,
cherche les autres sur F:, écarte les fichiers WanGP (quanto) ou incomplets, installe le node et les
workflows, puis génère les 6 styles avec chaque moteur disponible.

Diagnostic seul, sans rien installer : `LANCER.bat -Diagnostic`

Résultats : `bilan.txt` et `resultats\<date>\comparatif.html`

## Utiliser

Dans ComfyUI : Workflows > ORIA CARICATURE STUDIO PRO

1. TA PHOTO : charge la photo.
2. TON STYLE : style, intensité, nombre de personnes (à préciser pour un groupe).
3. Exécuter. L'image est enregistrée dans `output/ORIA Caricature Studio PRO`.

Avec les deux moteurs, `COMPARER Klein et Qwen` donne les deux résultats côte à côte.

## Désinstaller

Supprime `custom_nodes/ORIA-Caricature-Studio-PRO`, le dossier de workflows, et les jonctions
`ORIA_...` dans `models` (supprimer une jonction n'efface pas les modèles).
