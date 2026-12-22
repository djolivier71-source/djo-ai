@echo off
chcp 65001 >nul
title DJ.O CARICATURE STUDIO - inventaire ComfyUI (lecture seule)
cd /d "%~dp0"
echo.
echo  Inventaire en LECTURE SEULE de tes disques C: et F: (modeles, custom nodes, workflows).
echo  Rien n'est telecharge, installe, modifie ni supprime. Duree : quelques minutes a une demi-heure.
echo  Ferme ComfyUI avant si possible (pas obligatoire).
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0INVENTAIRE-COMFYUI.ps1" -Disques C,F
echo.
pause
