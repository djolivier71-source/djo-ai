# ORIA Portrait Studio PRO 2.2 - installation ou mise à jour locale, sans administrateur, sans téléchargement.
# Ne modifie ni Python, ni ComfyUI, ni Ollama, ni Pinokio, ni la politique d'exécution de Windows.
# Ne supprime aucune ancienne version : la 2.1 PLUS, la 2.0 (et la 1.9) restent installées et sont sauvegardées.
# Le raccourci Bureau existant est conservé (même nom, même logo) : il ouvre désormais la 2.2.
$ErrorActionPreference = 'Stop'
function Step($t) { Write-Host "  - $t" -ForegroundColor Cyan }
Write-Host ''
Write-Host '  ORIA PORTRAIT STUDIO PRO 2.2 - installation / mise à jour' -ForegroundColor Magenta
Write-Host ''
$running = $false
try {
    $reply = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2
    $running = $reply.Headers.Server -like 'ORIA/*'
} catch {}
if ($running) { throw 'Ferme ORIA et sa console Python (fenêtre noire) avant l''installation. ComfyUI et Ollama peuvent rester ouverts.' }
$source = $PSScriptRoot
foreach ($f in @('web\index.html','web\v2.js','web\v2-prompt.js','web\prompt-engine.js','web\splash.js','web\school.js','web\school-core.js','web\decors.js','web\restore.js','web\v2.css','bridge.py','ollama_local.py')) {
    if (-not (Test-Path (Join-Path $source $f))) { throw "Fichier manquant : $f. Extrais intégralement le ZIP avant l'installation." }
}
$root = Join-Path $env:LOCALAPPDATA 'ORIA'
$target = Join-Path $root 'PortraitStudio22'
$v21 = Join-Path $root 'PortraitStudio21'
$v20 = Join-Path $root 'PortraitStudio20'
$v19 = Join-Path $root 'PortraitStudio19'
$backups = Join-Path $root 'Sauvegardes'
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
New-Item -ItemType Directory -Force -Path $backups | Out-Null

# 0. Sauvegarde de la 2.1 (PLUS) installée, avant toute mise à jour. Le dossier 2.1 n'est jamais modifié ni supprimé.
if (Test-Path (Join-Path $v21 'Start-ORIA.cmd')) {
    Copy-Item $v21 -Destination (Join-Path $backups "PortraitStudio21_$stamp") -Recurse -Force
    Step "Copie de sauvegarde de la 2.1 : Sauvegardes\PortraitStudio21_$stamp"
}
# 1. Sauvegarde de la 2.0 installée (une seule fois ; le dossier 2.0 n'est jamais modifié ni supprimé)
if ((Test-Path (Join-Path $v20 'Start-ORIA.cmd')) -and -not (Get-ChildItem $backups -Directory -Filter 'PortraitStudio20_*' -ErrorAction SilentlyContinue)) {
    Copy-Item $v20 -Destination (Join-Path $backups "PortraitStudio20_$stamp") -Recurse -Force
    Step "Copie de sauvegarde de la 2.0 : Sauvegardes\PortraitStudio20_$stamp"
} elseif (Test-Path $v20) { Step 'Version 2.0 déjà sauvegardée : elle reste installée et intacte.' }
# 1 bis. La 1.9, si elle existe encore sans sauvegarde
if ((Test-Path (Join-Path $v19 'Start-ORIA.cmd')) -and -not (Get-ChildItem $backups -Directory -Filter 'PortraitStudio19_*' -ErrorAction SilentlyContinue)) {
    Copy-Item $v19 -Destination (Join-Path $backups "PortraitStudio19_$stamp") -Recurse -Force
    Step "Copie de sauvegarde de la 1.9 : Sauvegardes\PortraitStudio19_$stamp"
}

# 2. Réinstallation de la 2.2 : la précédente copie 2.2 est d'abord mise de côté
$same = (Test-Path $target) -and ((Resolve-Path $source).Path -eq (Resolve-Path $target).Path)
if ((Test-Path $target) -and -not $same) {
    Copy-Item $target -Destination (Join-Path $backups "PortraitStudio22_$stamp") -Recurse -Force
    Step "Ancienne copie 2.2 sauvegardée : Sauvegardes\PortraitStudio22_$stamp"
}

# 3. Copie des fichiers ORIA. Les données (réglages, favoris, compositions, workflows, galerie Mes portraits)
#    ne sont pas dans ce dossier : elles restent où elles sont et sont communes à toutes les versions. Les projets Photo scolaire restent aussi dans le navigateur.
New-Item -ItemType Directory -Force -Path $target | Out-Null
if (-not $same) {
    Copy-Item (Join-Path $source 'web') -Destination $target -Recurse -Force
    foreach ($file in @('bridge.py','ollama_local.py','gallery_local.py','Start-ORIA.cmd','ORIA_Studio_V12.ico','ORIA_Krea2_Turbo_API.json','Install-ORIA.ps1','Install-ORIA.cmd','Revenir-a-la-2.1.cmd','Revenir-a-la-2.1.ps1','Revenir-a-la-2.0.cmd','Revenir-a-la-2.0.ps1','Revenir-a-la-1.9.cmd','Revenir-a-la-1.9.ps1','GUIDE-2.2.txt','RAPPORT-2.2.txt','LISEZ-MOI.txt')) {
        if (Test-Path (Join-Path $source $file)) { Copy-Item (Join-Path $source $file) -Destination $target -Force }
    }
    foreach ($dir in @('Sauvegarde-2.1','Sauvegarde-2.0','Sauvegarde-1.9')) {
        if (Test-Path (Join-Path $source $dir)) { Copy-Item (Join-Path $source $dir) -Destination $target -Recurse -Force }
    }
}
Step "Fichiers installés dans $target"

# 4. Même raccourci Bureau : « ORIA Portrait Studio PRO 2.1 » est mis à jour sur place (même nom, même logo)
#    et ouvre la 2.2. Les raccourcis 2.0 et 1.9 éventuels sont conservés.
$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcut = $shell.CreateShortcut((Join-Path $desktop 'ORIA Portrait Studio PRO 2.1.lnk'))
$shortcut.TargetPath = Join-Path $target 'Start-ORIA.cmd'
$shortcut.WorkingDirectory = $target
$shortcut.IconLocation = (Join-Path $target 'ORIA_Studio_V12.ico') + ',0'
$shortcut.Description = 'ORIA Portrait Studio PRO 2.2 - Studio, Photo scolaire, Décors créatifs, local'
$shortcut.Save()
Step 'Raccourci Bureau « ORIA Portrait Studio PRO 2.1 » conservé : il ouvre maintenant la 2.2.'
Write-Host ''
Write-Host '  Installation terminée. Réglages, favoris, compositions, workflows et portraits sont conservés.' -ForegroundColor Green
Write-Host '  Retour à la 2.1 PLUS possible à tout moment : Revenir-a-la-2.1.cmd' -ForegroundColor Green
Write-Host ''
Start-Process -FilePath (Join-Path $target 'Start-ORIA.cmd') -WorkingDirectory $target
