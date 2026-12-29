# Retour à ORIA Portrait Studio PRO 2.1 PLUS. Ne supprime rien : la 2.2 reste installée.
# Le même raccourci Bureau est simplement réorienté vers la 2.1. Les données (réglages, favoris, workflows,
# Mes portraits) sont communes : rien n'est perdu. Les projets Photo scolaire n'existent pas en 2.1 et restent conservés.
$ErrorActionPreference = 'Stop'
$running = $false
try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2; $running = $r.Headers.Server -like 'ORIA/*' } catch {}
if ($running) { throw 'Ferme ORIA et sa console Python (fenêtre noire) avant de revenir à la 2.1.' }
$root = Join-Path $env:LOCALAPPDATA 'ORIA'
$v21 = Join-Path $root 'PortraitStudio21'
if (-not (Test-Path (Join-Path $v21 'Start-ORIA.cmd'))) {
    # 2.1 absente : réinstallation depuis la sauvegarde la plus récente, sinon depuis la copie incluse dans le pack
    $bk = Get-ChildItem (Join-Path $root 'Sauvegardes') -Directory -Filter 'PortraitStudio21_*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
    $src = if ($bk) { $bk.FullName } else { Join-Path $PSScriptRoot 'Sauvegarde-2.1' }
    if (-not (Test-Path (Join-Path $src 'Start-ORIA.cmd'))) { throw 'Aucune copie de la 2.1 trouvée.' }
    Copy-Item $src -Destination $v21 -Recurse -Force
    Write-Host "2.1 réinstallée depuis $src" -ForegroundColor Cyan
}
$shell = New-Object -ComObject WScript.Shell
$s = $shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'ORIA Portrait Studio PRO 2.1.lnk'))
$s.TargetPath = Join-Path $v21 'Start-ORIA.cmd'; $s.WorkingDirectory = $v21
$s.IconLocation = (Join-Path $v21 'ORIA_Studio_V12.ico') + ',0'; $s.Description = 'ORIA Portrait Studio PRO 2.1 PLUS - local'; $s.Save()
Write-Host 'Retour à la 2.1 PLUS : le raccourci « ORIA Portrait Studio PRO 2.1 » ouvre de nouveau la 2.1. Pour revenir à la 2.2 : Install-ORIA.cmd.' -ForegroundColor Green
Start-Process -FilePath (Join-Path $v21 'Start-ORIA.cmd') -WorkingDirectory $v21
