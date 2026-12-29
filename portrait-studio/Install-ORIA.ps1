# ORIA Portrait Studio PRO 2.0 - installation locale, sans administrateur, sans téléchargement.
# Ne modifie ni Python, ni ComfyUI, ni Pinokio, ni la politique d'exécution de Windows.
$ErrorActionPreference = 'Stop'
function Step($t) { Write-Host "  - $t" -ForegroundColor Cyan }
Write-Host ''
Write-Host '  ORIA PORTRAIT STUDIO PRO 2.0 - installation' -ForegroundColor Magenta
Write-Host ''
$running = $false
try {
    $reply = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2
    $running = $reply.Headers.Server -like 'ORIA/*'
} catch {}
if ($running) { throw 'Ferme ORIA et sa console Python (fenêtre noire) avant l''installation. ComfyUI peut rester ouvert.' }
$source = $PSScriptRoot
foreach ($f in @('web\index.html','web\v2.js','web\v2-prompt.js','web\restore.js','web\v2.css','bridge.py')) {
    if (-not (Test-Path (Join-Path $source $f))) { throw "Fichier manquant : $f. Extrais intégralement le ZIP avant l'installation." }
}
$root = Join-Path $env:LOCALAPPDATA 'ORIA'
$target = Join-Path $root 'PortraitStudio20'
$old = Join-Path $root 'PortraitStudio19'
$backups = Join-Path $root 'Sauvegardes'
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
New-Item -ItemType Directory -Force -Path $backups | Out-Null

# 1. Sauvegarde de la 1.9 installée (une seule fois ; le dossier 1.9 n'est jamais modifié)
if ((Test-Path (Join-Path $old 'Start-ORIA.cmd')) -and -not (Get-ChildItem $backups -Directory -Filter 'PortraitStudio19_*' -ErrorAction SilentlyContinue)) {
    Copy-Item $old -Destination (Join-Path $backups "PortraitStudio19_$stamp") -Recurse -Force
    Step "Copie de sauvegarde de la 1.9 : Sauvegardes\PortraitStudio19_$stamp"
} elseif (Test-Path $old) { Step 'Version 1.9 déjà sauvegardée : elle reste installée et intacte.' }

# 2. Réinstallation : l'ancienne 2.0 est d'abord mise de côté
$same = (Test-Path $target) -and ((Resolve-Path $source).Path -eq (Resolve-Path $target).Path)
if ((Test-Path $target) -and -not $same) {
    Copy-Item $target -Destination (Join-Path $backups "PortraitStudio20_$stamp") -Recurse -Force
    Step "Ancienne 2.0 sauvegardée : Sauvegardes\PortraitStudio20_$stamp"
}

# 3. Copie des fichiers ORIA (aucune donnée utilisateur n'est dans ce dossier)
New-Item -ItemType Directory -Force -Path $target | Out-Null
if (-not $same) {
    Copy-Item (Join-Path $source 'web') -Destination $target -Recurse -Force
    foreach ($file in @('bridge.py','ollama_local.py','gallery_local.py','Start-ORIA.cmd','ORIA_Studio_V12.ico','ORIA_Krea2_Turbo_API.json','Install-ORIA.ps1','Install-ORIA.cmd','Revenir-a-la-1.9.cmd','Revenir-a-la-1.9.ps1','GUIDE-2.0.txt')) {
        if (Test-Path (Join-Path $source $file)) { Copy-Item (Join-Path $source $file) -Destination $target -Force }
    }
    if (Test-Path (Join-Path $source 'Sauvegarde-1.9')) { Copy-Item (Join-Path $source 'Sauvegarde-1.9') -Destination $target -Recurse -Force }
}
Step "Fichiers installés dans $target"

# 4. Raccourci Bureau personnalisé (le raccourci 1.9 est conservé)
$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcut = $shell.CreateShortcut((Join-Path $desktop 'ORIA Portrait Studio PRO 2.0.lnk'))
$shortcut.TargetPath = Join-Path $target 'Start-ORIA.cmd'
$shortcut.WorkingDirectory = $target
$shortcut.IconLocation = (Join-Path $target 'ORIA_Studio_V12.ico') + ',0'
$shortcut.Description = 'ORIA Portrait Studio PRO 2.0 - mode rapide et mode PRO, local'
$shortcut.Save()
Step 'Raccourci Bureau « ORIA Portrait Studio PRO 2.0 » créé.'
Write-Host ''
Write-Host '  Installation terminée. Tes favoris, compositions, workflows et ta galerie sont conservés.' -ForegroundColor Green
Write-Host '  Retour à la 1.9 possible à tout moment : Revenir-a-la-1.9.cmd' -ForegroundColor Green
Write-Host ''
Start-Process -FilePath (Join-Path $target 'Start-ORIA.cmd') -WorkingDirectory $target
