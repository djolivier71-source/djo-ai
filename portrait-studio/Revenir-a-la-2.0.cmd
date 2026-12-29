@echo off
setlocal
title Retour a ORIA Portrait Studio PRO 2.0
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Revenir-a-la-2.0.ps1"
if errorlevel 1 pause
