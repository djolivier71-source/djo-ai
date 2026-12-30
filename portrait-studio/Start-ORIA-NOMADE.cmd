@echo off
setlocal
title ORIA NOMADE 1.0 - laisser cette fenetre ouverte
cd /d "%~dp0"
if exist "%~dp0python\python.exe" (
  "%~dp0python\python.exe" -I "%~dp0bridge.py" --nomade
  if errorlevel 1 pause
  exit /b
)
where py.exe >nul 2>nul
if not errorlevel 1 (
  py -3 "%~dp0bridge.py" --nomade
  if errorlevel 1 pause
  exit /b
)
echo Python introuvable : relance Installer-ORIA-NOMADE-1.0.cmd depuis le pack.
pause
