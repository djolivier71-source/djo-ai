# ORIA NOMADE 1.0 (Samsung Galaxy Book 4) - installation en une seule étape, sans administrateur, sans téléchargement.
# Indépendante de l'ASUS : ni ComfyUI, ni Ollama, ni modèle lourd, ni carte NVIDIA. Python 3.13 (officiel, Python
# Software Foundation) est inclus dans le pack et installé dans le dossier d'ORIA NOMADE uniquement : il ne modifie
# pas un Python déjà présent, ni le PATH, ni la politique d'exécution de Windows. Aucune clé API n'est incluse.
$ErrorActionPreference = 'Stop'
function Step($t) { Write-Host "  - $t" -ForegroundColor Cyan }
Write-Host ''
Write-Host '  ORIA NOMADE 1.0 - installation (Galaxy Book)' -ForegroundColor Green
Write-Host ''
$running = $false
try {
    $reply = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8766/' -TimeoutSec 2
    $running = $reply.Headers.Server -like 'ORIA*'
} catch {}
if ($running) { throw 'Ferme ORIA NOMADE et sa console (fenêtre noire) avant l''installation.' }
$pack = $PSScriptRoot
$source = Join-Path $pack 'app'
$runtime = Join-Path $pack 'runtime\python-3.13.17-amd64-oria.zip'
foreach ($f in @('web\index.html','web\nomade.js','web\cutout.js','web\fx-studio.js','web\live.js','web\models\modnet_portrait_fp16.onnx','web\vendor\ort\ort-wasm-simd-threaded.wasm','web\oria-nomade-logo.png','bridge.py','live_local.py','gallery_local.py','ollama_local.py','ORIA_Nomade_10.ico')) {
    if (-not (Test-Path (Join-Path $source $f))) { throw "Fichier manquant : app\$f. Extrais intégralement le ZIP avant l'installation." }
}
if (-not (Test-Path $runtime)) { throw 'Fichier manquant : runtime\python-3.13.17-amd64-oria.zip. Extrais intégralement le ZIP.' }
$root = Join-Path $env:LOCALAPPDATA 'ORIA'
$target = Join-Path $root 'Nomade10'
$backups = Join-Path $root 'Sauvegardes'
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
New-Item -ItemType Directory -Force -Path $backups | Out-Null
# 1. Réinstallation : la copie NOMADE existante est mise de côté (jamais supprimée)
if (Test-Path $target) {
    Copy-Item $target -Destination (Join-Path $backups "Nomade10_$stamp") -Recurse -Force
    Step "Ancienne copie NOMADE sauvegardée : Sauvegardes\Nomade10_$stamp"
}
# 2. Application
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item (Join-Path $source '*') -Destination $target -Recurse -Force
foreach ($file in @('GUIDE-RAPIDE-2.3-NOMADE-1.0.txt','RAPPORT-TESTS-2.3-NOMADE-1.0.txt','LISEZ-MOI-D-ABORD.txt','Installer-ORIA-NOMADE-1.0.cmd','Install-ORIA-NOMADE.ps1')) {
    if (Test-Path (Join-Path $pack $file)) { Copy-Item (Join-Path $pack $file) -Destination $target -Force }
}
Step "Application installée dans $target"
# 3. Python inclus (léger, privé à ORIA NOMADE)
$py = Join-Path $target 'python'
if (-not (Test-Path (Join-Path $py 'python.exe'))) {
    Expand-Archive -LiteralPath $runtime -DestinationPath $py -Force
    Step 'Python 3.13 privé installé dans le dossier ORIA NOMADE (aucun autre Python modifié).'
} else { Step 'Python privé déjà présent : conservé.' }
if (-not (Test-Path (Join-Path $py 'python.exe'))) { throw 'Python inclus introuvable après extraction.' }
# 4. Raccourci Bureau distinct, logo NOMADE
$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcut = $shell.CreateShortcut((Join-Path $desktop 'ORIA NOMADE 1.0.lnk'))
$shortcut.TargetPath = Join-Path $target 'Start-ORIA-NOMADE.cmd'
$shortcut.WorkingDirectory = $target
$shortcut.IconLocation = (Join-Path $target 'ORIA_Nomade_10.ico') + ',0'
$shortcut.Description = 'ORIA NOMADE 1.0 - photo locale (Photo scolaire, Décors, Météo & Filtres, Photo Live), sans ComfyUI'
$shortcut.Save()
Step 'Raccourci Bureau « ORIA NOMADE 1.0 » créé.'
Write-Host ''
Write-Host '  Installation terminée. Fonctionne hors connexion. Le mode IA en ligne (Agnès) est facultatif.' -ForegroundColor Green
Write-Host ''
Start-Process -FilePath (Join-Path $target 'Start-ORIA-NOMADE.cmd') -WorkingDirectory $target
