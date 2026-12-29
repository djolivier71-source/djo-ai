@echo off
setlocal
title Retour a ORIA Portrait Studio PRO 1.9
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Revenir-a-la-1.9.ps1"
if errorlevel 1 pause
