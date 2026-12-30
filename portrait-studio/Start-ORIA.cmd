@echo off
setlocal
title ORIA Portrait Studio PRO 2.3 - laisser cette fenetre ouverte
cd /d "%~dp0"
where py.exe >nul 2>nul
if not errorlevel 1 (
  py -3 -c "import sys; assert sys.version_info >= (3,8)" >nul 2>nul
  if not errorlevel 1 (
    py -3 "%~dp0bridge.py"
    if errorlevel 1 pause
    exit /b
  )
)
where python.exe >nul 2>nul
if not errorlevel 1 (
  python -c "import sys; assert sys.version_info >= (3,8)" >nul 2>nul
  if not errorlevel 1 (
    python "%~dp0bridge.py"
    if errorlevel 1 pause
    exit /b
  )
)
echo Python 3.8+ introuvable : ouverture du studio autonome sans pont (ComfyUI, Photo Live et detourage CPU indisponibles).
start "" "%~dp0web\index.html"
