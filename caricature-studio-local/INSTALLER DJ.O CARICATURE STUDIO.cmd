@echo off
chcp 65001 >nul
title DJ.O CARICATURE STUDIO - installation
cd /d "%~dp0"
echo.
echo  DJ.O CARICATURE STUDIO LOCAL V1 - installation dans ton ComfyUI existant
echo  Rien nest supprime ni remplace. Telechargements : 7 Go maximum sans nouvelle question.
echo  Laisse cette fenetre ouverte jusquau message INSTALLATION TERMINEE.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0INSTALLER-DJO-CARICATURE-STUDIO.ps1" %*
echo.
pause
