@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0web\index.html" (
  echo Extraire entierement le ZIP avant installation.
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8765/' -TimeoutSec 2; if ($r.Headers.Server -like 'ORIA/*') { exit 10 } } catch {}; exit 0"
if errorlevel 10 (
  echo Fermez ORIA ET sa console Python avant de lancer cette mise a jour.
  pause
  exit /b 1
)
set "ORIA_SOURCE=%~dp0"
set "ORIA_TARGET=%LOCALAPPDATA%\ORIA\PortraitStudio19"
if not exist "%ORIA_TARGET%" mkdir "%ORIA_TARGET%"
if /I not "%ORIA_SOURCE%"=="%ORIA_TARGET%\" (
  xcopy "%ORIA_SOURCE%web\*" "%ORIA_TARGET%\web\" /E /I /Y /Q >nul
  if errorlevel 2 goto :error
  for %%F in (bridge.py ollama_local.py gallery_local.py Start-ORIA.cmd ORIA_Studio_V12.ico Install-ORIA.ps1 Install-ORIA.cmd Update-ORIA.ps1 Update-ORIA.cmd) do (
    copy /Y "%ORIA_SOURCE%%%F" "%ORIA_TARGET%\%%F" >nul
    if errorlevel 1 goto :error
  )
)
powershell.exe -NoProfile -Command "$t=$env:ORIA_TARGET; $w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'ORIA Portrait Studio PRO 1.9.lnk')); $s.TargetPath=(Join-Path $t 'Start-ORIA.cmd'); $s.WorkingDirectory=$t; $s.IconLocation=(Join-Path $t 'ORIA_Studio_V12.ico')+',0'; $s.Description='Studio photo ORIA local 1.9'; $s.Save()"
if errorlevel 1 goto :error
echo ORIA Portrait Studio PRO installe dans %ORIA_TARGET%
start "" "%ORIA_TARGET%\Start-ORIA.cmd"
exit /b
:error
echo Installation interrompue : verifiez le dossier de destination.
pause
exit /b 1
