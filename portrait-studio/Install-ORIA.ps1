# ORIA Portrait Studio PRO. Installation locale, sans administrateur.
$ErrorActionPreference = 'Stop'
$running = $false
try {
    $reply = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2
    $running = $reply.Headers.Server -like 'ORIA/*'
} catch {}
if ($running) { throw 'Fermer ORIA et sa console Python avant cette mise a jour.' }
$source = $PSScriptRoot
$target = Join-Path $env:LOCALAPPDATA 'ORIA\PortraitStudio19'
if (-not (Test-Path (Join-Path $source 'web\index.html'))) { throw 'Extraire intégralement le ZIP avant installation.' }
New-Item -ItemType Directory -Force -Path $target | Out-Null
if ((Resolve-Path $source).Path -ne (Resolve-Path $target).Path) {
    Copy-Item (Join-Path $source 'web') -Destination $target -Recurse -Force
    foreach ($file in @('bridge.py','ollama_local.py','gallery_local.py','Start-ORIA.cmd','ORIA_Studio_V12.ico','Install-ORIA.ps1','Install-ORIA.cmd','Update-ORIA.ps1','Update-ORIA.cmd')) {
        Copy-Item (Join-Path $source $file) -Destination $target -Force
    }
}
$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcut = $shell.CreateShortcut((Join-Path $desktop 'ORIA Portrait Studio PRO 1.9.lnk'))
$shortcut.TargetPath = Join-Path $target 'Start-ORIA.cmd'
$shortcut.WorkingDirectory = $target
$shortcut.IconLocation = (Join-Path $target 'ORIA_Studio_V12.ico') + ',0'
$shortcut.Description = 'Studio photo ORIA local 1.9'
$shortcut.Save()
Write-Host "ORIA installe dans $target" -ForegroundColor Green
Start-Process -FilePath (Join-Path $target 'Start-ORIA.cmd')
