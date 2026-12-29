@echo off
setlocal
cd /d "%~dp0"
title Installation ORIA Portrait Studio PRO 2.1
if not exist "%~dp0web\index.html" (
  echo Extraire entierement le ZIP avant l'installation.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-ORIA.ps1"
if errorlevel 1 (
  echo.
  echo Installation interrompue. Rien n'a ete supprime.
  pause
  exit /b 1
)
exit /b 0
