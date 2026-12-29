# Retour à ORIA Portrait Studio PRO 1.9. Ne supprime rien : la 2.0 et la 2.1 restent installées.
$ErrorActionPreference = 'Stop'
$running = $false
try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2; $running = $r.Headers.Server -like 'ORIA/*' } catch {}
if ($running) { throw 'Ferme ORIA et sa console Python avant de revenir à la 1.9.' }
$root = Join-Path $env:LOCALAPPDATA 'ORIA'
$old = Join-Path $root 'PortraitStudio19'
if (-not (Test-Path (Join-Path $old 'Start-ORIA.cmd'))) {
    # 1.9 absente : réinstallation depuis la sauvegarde
    $bk = Get-ChildItem (Join-Path $root 'Sauvegardes') -Directory -Filter 'PortraitStudio19_*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
    $src = if ($bk) { $bk.FullName } else { Join-Path $PSScriptRoot 'Sauvegarde-1.9' }
    if (-not (Test-Path (Join-Path $src 'Start-ORIA.cmd'))) { throw 'Aucune copie de la 1.9 trouvée.' }
    Copy-Item $src -Destination $old -Recurse -Force
    Write-Host "1.9 réinstallée depuis $src" -ForegroundColor Cyan
}
$shell = New-Object -ComObject WScript.Shell
$s = $shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'ORIA Portrait Studio PRO 1.9.lnk'))
$s.TargetPath = Join-Path $old 'Start-ORIA.cmd'; $s.WorkingDirectory = $old
$s.IconLocation = (Join-Path $old 'ORIA_Studio_V12.ico') + ',0'; $s.Description = 'Studio photo ORIA local 1.9'; $s.Save()
Write-Host 'Retour à la 1.9 : raccourci « ORIA Portrait Studio PRO 1.9 » prêt. Les données sont communes aux deux versions.' -ForegroundColor Green
Start-Process -FilePath (Join-Path $old 'Start-ORIA.cmd') -WorkingDirectory $old
