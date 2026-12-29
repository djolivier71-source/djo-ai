@echo off
setlocal
title Retour a ORIA Portrait Studio PRO 2.1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Revenir-a-la-2.1.ps1"
if errorlevel 1 pause
