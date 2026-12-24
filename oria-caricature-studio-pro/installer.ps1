# Trouve le Python et le port du ComfyUI en marche, puis lance installer.py.
param([string[]]$Photo, [switch]$Diagnostic)
$ErrorActionPreference = 'Stop'
$ports = @(); $python = $null
foreach ($c in Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue) {
    $p = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -like 'python*') {
        $ports += $c.LocalPort
        if (-not $python -and $p.Path) { $python = $p.Path }
    }
}
$ports = @($ports) + @(8188, 8000) | Select-Object -Unique
if (-not $python) {
    Write-Host "Aucun ComfyUI en marche. Ouvre ComfyUI, attends que l'interface s'affiche, puis relance." -ForegroundColor Yellow
    exit 1
}
$arguments = @((Join-Path $PSScriptRoot 'installer.py'), '--ports', ($ports -join ','))
$racines = @('F:\', "$env:USERPROFILE\Documents", "$env:USERPROFILE\pinokio", 'C:\pinokio', "$env:LOCALAPPDATA\Programs")
foreach ($r in $racines) { if (Test-Path -LiteralPath $r) { $arguments += @('--scan', $r.Replace('\', '/')) } }
foreach ($f in $Photo) { if ($f) { $arguments += @('--photo', $f) } }
if ($Diagnostic) { $arguments += '--diagnostic' }
$env:PYTHONUTF8 = '1'
& $python -s @arguments
exit $LASTEXITCODE
