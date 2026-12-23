#!/usr/bin/env bash
# Crée livraison/ORIA-USB-FINAL-2027.zip : finalisation de la clé USB familiale ORIA & DJ.O 2027.
#   INSTALLER SUR LA CLE USB.cmd  → outils/INSTALLER-CLE-USB.ps1 (icônes, compléments IPTV, SHA256.json)
#   RESTAURER LES REGLAGES.cmd    → remet desktop.ini / SHA256.json / attributs sauvegardés
#   contenu/icones : 3 ICO multirésolution (16 à 256 px) extraits de visuels-valides.webp (image validée, non redessinée)
#   contenu/IPTV BOX APK : GUIDE IPTV FAMILIAL.html + 3 dossiers par appareil (liens officiels, raccourcis)
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$ICI/../.." && pwd)"
NAME="ORIA-USB-FINAL-2027"; TMP="$(mktemp -d)"; P="$TMP/$NAME"; OUT="$REPO/livraison"
mkdir -p "$P/outils" "$P/contenu/icones" "$P/contenu/apercu" "$P/contenu/IPTV BOX APK" "$OUT"; rm -f "$OUT/$NAME.zip"
# Logos (Simple Icons, CC0) pour le guide
( cd "$TMP" && npm pack simple-icons@16.41.0 --silent >/dev/null && tar -xzf simple-icons-16.41.0.tgz )
# 1. Icônes
python3 "$ICI/extraire-icones.py" "$ICI/visuels-valides.webp" "$TMP" >/dev/null
for n in 01-applications-gratuites 02-applications-avec-cle-api 03-iptv-box-apk; do
  cp "$TMP/$n.ico" "$P/contenu/icones/"; cp "$TMP/$n-256.png" "$P/contenu/apercu/"; done
# 2. Guide et liens par appareil
python3 -c "from PIL import Image; Image.open('$TMP/03-iptv-box-apk-source.png').resize((300,300),Image.LANCZOS).save('$TMP/entete.webp',quality=82)"
python3 "$ICI/creer-guide-iptv.py" "$TMP/package/icons" "$TMP/entete.webp" "$P/contenu/IPTV BOX APK/GUIDE IPTV FAMILIAL.html" >/dev/null
python3 "$ICI/creer-liens-appareils.py" "$P/contenu/IPTV BOX APK" >/dev/null
# 3. Scripts
cp "$ICI/INSTALLER-CLE-USB.ps1" "$P/outils/"
crlf(){ sed 's/$/\r/' > "$1"; }
crlf "$P/INSTALLER SUR LA CLE USB.cmd" <<'CMD'
@echo off
chcp 65001 >nul
title ORIA ^& DJ.O 2027 - finalisation de la cle USB
if not exist "%~dp0outils\INSTALLER-CLE-USB.ps1" (
  echo.
  echo  Decompresse d'abord le ZIP : clic droit sur ORIA-USB-FINAL-2027.zip, puis "Extraire tout".
  echo  Ensuite, double-clic sur "INSTALLER SUR LA CLE USB.cmd" dans le dossier extrait.
  echo.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\INSTALLER-CLE-USB.ps1"
echo.
pause
CMD
crlf "$P/RESTAURER LES REGLAGES.cmd" <<'CMD'
@echo off
chcp 65001 >nul
title ORIA ^& DJ.O 2027 - restauration des reglages de la cle USB
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\INSTALLER-CLE-USB.ps1" -Restaurer choisir
echo.
pause
CMD
sed 's/$/\r/' "$ICI/LISEZ-MOI.txt" > "$P/LISEZ-MOI.txt"
cp "$ICI/RAPPORT-VERIFICATION.md" "$P/"
# Garde-fous : aucune adresse e-mail, aucun identifiant IPTV
if grep -rElI '[A-Za-z0-9._%+-]+@(gmail|outlook|hotmail|yahoo|icloud)\.' "$P"; then echo "ARRÊT : adresse e-mail"; exit 1; fi
if grep -rEIl '(username|password|utilisateur|mot de passe)=[^&" ]{3,}|get\.php\?' "$P"; then echo "ARRÊT : identifiant IPTV"; exit 1; fi
(cd "$P" && find . -type f ! -name SHA256SUMS.txt | sed 's|^\./||' | LC_ALL=C sort | while IFS= read -r f; do sha256sum "$f"; done > SHA256SUMS.txt)
(cd "$TMP" && zip -qr -X "$OUT/$NAME.zip" "$NAME")
rm -rf "$TMP"; ls -la "$OUT/$NAME.zip"; sha256sum "$OUT/$NAME.zip"
