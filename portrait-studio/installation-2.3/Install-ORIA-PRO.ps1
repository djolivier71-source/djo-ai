# ORIA Portrait Studio PRO 2.3 (ASUS TUF A16) - installation ou mise à jour locale, sans administrateur, sans téléchargement.
# Ne modifie ni Python, ni ComfyUI, ni Ollama, ni Pinokio, ni les modèles, ni la politique d'exécution de Windows.
# Ne supprime aucune ancienne version : la 2.2 reste installée et une copie de sauvegarde est faite avant la mise à jour.
# Le raccourci Bureau existant est conservé (même nom, même logo) : il ouvre désormais la 2.3.
$ErrorActionPreference = 'Stop'
function Step($t) { Write-Host "  - $t" -ForegroundColor Cyan }
Write-Host ''
Write-Host '  ORIA PORTRAIT STUDIO PRO 2.3 - installation / mise à jour (ASUS)' -ForegroundColor Magenta
Write-Host ''
$running = $false
try {
    $reply = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2
    $running = $reply.Headers.Server -like 'ORIA/*'
} catch {}
if ($running) { throw 'Ferme ORIA et sa console Python (fenêtre noire) avant l''installation. ComfyUI et Ollama peuvent rester ouverts.' }
$pack = $PSScriptRoot
$source = Join-Path $pack 'app'
foreach ($f in @('web\index.html','web\school.js','web\fx-core.js','web\fx-studio.js','web\media-core.js','web\cutout.js','web\live.js','web\layout.js','web\nomade.js','web\v23.css','web\decors\p01.jpg','web\models\modnet_portrait_fp16.onnx','web\vendor\ort\ort-wasm-simd-threaded.wasm','bridge.py','live_local.py','gallery_local.py','ollama_local.py')) {
    if (-not (Test-Path (Join-Path $source $f))) { throw "Fichier manquant : app\$f. Extrais intégralement le ZIP avant l'installation." }
}
$root = Join-Path $env:LOCALAPPDATA 'ORIA'
$target = Join-Path $root 'PortraitStudio23'
$v22 = Join-Path $root 'PortraitStudio22'
$backups = Join-Path $root 'Sauvegardes'
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
New-Item -ItemType Directory -Force -Path $backups | Out-Null

# 1. Sauvegarde de la 2.2 installée, avant toute mise à jour. Le dossier 2.2 n'est jamais modifié ni supprimé.
if (Test-Path (Join-Path $v22 'Start-ORIA.cmd')) {
    Copy-Item $v22 -Destination (Join-Path $backups "PortraitStudio22_$stamp") -Recurse -Force
    Step "Copie de sauvegarde de la 2.2 : Sauvegardes\PortraitStudio22_$stamp (la 2.2 reste installée)"
} else { Step '2.2 non trouvée sur ce PC : une copie de la 2.2 est incluse dans le pack (Sauvegarde-2.2).' }
# 1 bis. Versions plus anciennes : sauvegardées une seule fois si elles n'ont encore aucune copie (jamais supprimées)
foreach ($old in @('21','20','19')) {
    $dir = Join-Path $root "PortraitStudio$old"
    if ((Test-Path (Join-Path $dir 'Start-ORIA.cmd')) -and -not (Get-ChildItem $backups -Directory -Filter "PortraitStudio$($old)_*" -ErrorAction SilentlyContinue)) {
        Copy-Item $dir -Destination (Join-Path $backups "PortraitStudio$($old)_$stamp") -Recurse -Force
        Step "Copie de sauvegarde de la $($old.Insert(1,'.')) : Sauvegardes\PortraitStudio$($old)_$stamp"
    }
}
# 2. Réinstallation de la 2.3 : la précédente copie 2.3 est d'abord mise de côté
if (Test-Path $target) {
    Copy-Item $target -Destination (Join-Path $backups "PortraitStudio23_$stamp") -Recurse -Force
    Step "Ancienne copie 2.3 sauvegardée : Sauvegardes\PortraitStudio23_$stamp"
}
# 3. Copie des fichiers. Les données (réglages, favoris, compositions, workflows, projets Photo scolaire, galerie
#    Mes portraits) ne sont pas dans ce dossier : elles restent où elles sont, communes à la 2.2 et à la 2.3.
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item (Join-Path $source '*') -Destination $target -Recurse -Force
foreach ($file in @('Revenir-a-la-2.2.cmd','Revenir-a-la-2.2.ps1','GUIDE-RAPIDE-2.3-NOMADE-1.0.txt','RAPPORT-TESTS-2.3-NOMADE-1.0.txt','LISEZ-MOI-D-ABORD.txt','Installer-ORIA-PRO-2.3.cmd','Install-ORIA-PRO.ps1')) {
    if (Test-Path (Join-Path $pack $file)) { Copy-Item (Join-Path $pack $file) -Destination $target -Force }
}
if (Test-Path (Join-Path $pack 'Sauvegarde-2.2')) { Copy-Item (Join-Path $pack 'Sauvegarde-2.2') -Destination $target -Recurse -Force }
Step "Fichiers installés dans $target"

# 4. Même raccourci Bureau (même nom, même logo) : il ouvre la 2.3. Les autres raccourcis éventuels sont conservés.
$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcut = $shell.CreateShortcut((Join-Path $desktop 'ORIA Portrait Studio PRO 2.1.lnk'))
$shortcut.TargetPath = Join-Path $target 'Start-ORIA.cmd'
$shortcut.WorkingDirectory = $target
$shortcut.IconLocation = (Join-Path $target 'ORIA_Studio_V12.ico') + ',0'
$shortcut.Description = 'ORIA Portrait Studio PRO 2.3 - Studio, Photo scolaire, Décors Studio PRO, Météo & Filtres, Photo Live'
$shortcut.Save()
Step 'Raccourci Bureau « ORIA Portrait Studio PRO 2.1 » conservé : il ouvre maintenant la 2.3.'
Write-Host ''
Write-Host '  Installation terminée. Réglages, favoris, compositions, workflows, projets et portraits sont conservés.' -ForegroundColor Green
Write-Host '  Retour à la 2.2 possible à tout moment : Revenir-a-la-2.2.cmd' -ForegroundColor Green
Write-Host ''
Start-Process -FilePath (Join-Path $target 'Start-ORIA.cmd') -WorkingDirectory $target
