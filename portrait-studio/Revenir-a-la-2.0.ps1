# Retour à ORIA Portrait Studio PRO 2.0. Ne supprime rien : les versions plus récentes restent installées.
# Les données (réglages, favoris, workflows, Mes portraits) sont communes : rien n'est perdu.
$ErrorActionPreference = 'Stop'
$running = $false
try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2; $running = $r.Headers.Server -like 'ORIA/*' } catch {}
if ($running) { throw 'Ferme ORIA et sa console Python avant de revenir à la 2.0.' }
$root = Join-Path $env:LOCALAPPDATA 'ORIA'
$v20 = Join-Path $root 'PortraitStudio20'
if (-not (Test-Path (Join-Path $v20 'Start-ORIA.cmd'))) {
    # 2.0 absente : réinstallation depuis la sauvegarde la plus récente, sinon depuis la copie incluse dans le pack
    $bk = Get-ChildItem (Join-Path $root 'Sauvegardes') -Directory -Filter 'PortraitStudio20_*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
    $src = if ($bk) { $bk.FullName } else { Join-Path $PSScriptRoot 'Sauvegarde-2.0' }
    if (-not (Test-Path (Join-Path $src 'Start-ORIA.cmd'))) { throw 'Aucune copie de la 2.0 trouvée.' }
    Copy-Item $src -Destination $v20 -Recurse -Force
    Write-Host "2.0 réinstallée depuis $src" -ForegroundColor Cyan
}
$shell = New-Object -ComObject WScript.Shell
$s = $shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'ORIA Portrait Studio PRO 2.0.lnk'))
$s.TargetPath = Join-Path $v20 'Start-ORIA.cmd'; $s.WorkingDirectory = $v20
$s.IconLocation = (Join-Path $v20 'ORIA_Studio_V12.ico') + ',0'; $s.Description = 'ORIA Portrait Studio PRO 2.0 - local'; $s.Save()
Write-Host 'Retour à la 2.0 : raccourci « ORIA Portrait Studio PRO 2.0 » prêt. Données communes aux deux versions.' -ForegroundColor Green
Start-Process -FilePath (Join-Path $v20 'Start-ORIA.cmd') -WorkingDirectory $v20
