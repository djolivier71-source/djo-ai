@echo off
chcp 65001 >nul
title ORIA 3.2 - prototype Caricature
cd /d "%~dp0"
where npx.cmd >nul 2>nul || (echo Node.js est introuvable. Installe-le depuis https://nodejs.org puis relance. & pause & exit /b 1)
echo Le prototype souvre dans ton navigateur : http://127.0.0.1:8642/
echo Laisse cette fenetre ouverte pendant lessai. Ferme-la pour arreter.
start "" http://127.0.0.1:8642/
npx.cmd --yes http-server@14 -a 127.0.0.1 -p 8642 -c-1 --silent
