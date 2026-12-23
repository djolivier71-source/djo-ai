#!/usr/bin/env bash
# Crée livraison/ORIA-PRO-EASY-PACK-FINAL.zip : pack définitif ORIA PRO 3.4 + ORIA EASY 4.3 (13 fournisseurs API, ORIA FUN STUDIO).
#   1 - ESSAYER SUR CET ORDINATEUR.cmd           serveur local PowerShell (sans Node.js) : http://localhost:8643/
#   2 - ESSAYER SUR LES TÉLÉPHONES (aperçu).cmd  aperçu HTTPS essai-fun.oria-pro.pages.dev (hors production)
#   3 - PUBLIER EN PRODUCTION (après validation).cmd   oria-pro + oria-easy, demande OUI
#   4 - RETOUR À LA VERSION ACTUELLE.cmd         republie PRO 3.1 + EASY 4.0 (sauvegarde incluse)
#   00 - Essai/site, 01 - ORIA PRO 3.4/site, 02 - ORIA EASY 4.3/site, 03 - Passerelle personnelle,
#   04 - Guides et rapport, 08 - Sources et sauvegardes, outils/, LISEZ-MOI.txt, SHA256SUMS.txt
# Refuse de produire le pack si une clé API, un jeton ou une adresse e-mail personnelle semble présent.
# Les photos de test (tests/fun-img) ne sont jamais incluses.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/livraison"; TMP="$(mktemp -d)"; NAME="ORIA-PRO-EASY-PACK-FINAL"; P="$TMP/$NAME"
SAVE_COMMIT="b7981a9"   # ORIA PRO 3.1 + ORIA EASY 4.0 : version en ligne, fichiers vérifiés identiques le 23/12/2026
python3 "$REPO/outils/build-editions.py" >/dev/null
ENGINE="styles.css icons.js providers.js app.js ui3.js docs.js caricature.js caric-canon.js caric-warp.js fun-mesh.js fun-assets.js fun-plus.js fun.js"
OLD_ENGINE="styles.css icons.js providers.js app.js ui3.js docs.js caricature.js"
PRO_FILES="index.html sw.js manifest.webmanifest favicon.ico favicon.png logo-160.webp logo-320.webp icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png _redirects 404.html"
REDIRECT_EASY='<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=easy/"><title>ORIA EASY</title></head><body><a href="easy/">Ouvrir ORIA EASY</a></body></html>'
mkdir -p "$OUT" "$P"; rm -f "$OUT/$NAME.zip"

site_pro() { # $1 source, $2 destination, $3 moteur
  mkdir -p "$2"; for f in $PRO_FILES $3; do cp "$1/$f" "$2/"; done; cp -r "$1/vendor" "$2/"; }
site_easy() { # $1 source, $2 destination, $3 moteur
  mkdir -p "$2/easy" "$2/guide"; for f in $3 easy.js easy.css _redirects 404.html; do cp "$1/$f" "$2/"; done
  cp -r "$1/vendor" "$2/"; cp -r "$1/easy/." "$2/easy/"; cp -r "$1/guide/easy.html" "$1/guide/img" "$2/guide/"
  printf '%s\n' "$REDIRECT_EASY" > "$2/index.html"; }

# ---------- Sites ----------
site_pro "$REPO" "$P/01 - ORIA PRO 3.4/site" "$ENGINE"
site_easy "$REPO" "$P/02 - ORIA EASY 4.3/site" "$ENGINE"
E="$P/00 - Essai/site"; site_pro "$REPO" "$E" "$ENGINE easy.js easy.css"; cp -r "$REPO/easy" "$E/"; mkdir -p "$E/guide"; cp -r "$REPO/guide/easy.html" "$REPO/guide/img" "$E/guide/"

# ---------- Sauvegarde de la version en ligne (retour arrière) ----------
OLD="$TMP/old"; mkdir -p "$OLD"; git -C "$REPO" archive "$SAVE_COMMIT" | tar -x -C "$OLD"
S="$P/08 - Sources et sauvegardes"; mkdir -p "$S"
site_pro "$OLD" "$S/sauvegarde-PRO-3.1-EASY-4.0/oria-pro" "$OLD_ENGINE"
site_easy "$OLD" "$S/sauvegarde-PRO-3.1-EASY-4.0/oria-easy" "$OLD_ENGINE"
cat > "$S/sauvegarde-PRO-3.1-EASY-4.0/LISEZ-MOI.txt" <<EOF
ORIA PRO 3.1 + ORIA EASY 4.0 tels qu'ils sont en ligne avant ORIA FUN STUDIO (commit $SAVE_COMMIT ;
fichiers comparés à ceux de https://oria-pro.pages.dev le 23/12/2026 : identiques).
Pour revenir à cette version : « 4 - RETOUR À LA VERSION ACTUELLE.cmd » (ou Cloudflare > Deployments > Rollback).
EOF
git -C "$REPO" archive --format=zip -o "$S/sources-ORIA-PRO-EASY-FINAL.zip" HEAD -- . ':(exclude)tests/fun-img' ':(exclude)livraison'

# ---------- Passerelle ----------
G="$P/03 - Passerelle personnelle (Replicate)"; mkdir -p "$G"
cp "$REPO/outils/passerelle/"{worker.js,wrangler.toml,creer-jeton.mjs,test-passerelle.mjs} "$G/"
cp "$REPO/distribution/GUIDE-PASSERELLE-CLOUDFLARE.md" "$G/"

# ---------- Guides et rapport ----------
D="$P/04 - Guides et rapport"; mkdir -p "$D"
cp "$REPO/RAPPORT-FINAL-ORIA-PRO-EASY.md" "$REPO/RAPPORT-ORIA-FUN-STUDIO.md" "$REPO/distribution/fun-studio/"*.md "$REPO/distribution/final/GUIDE-SIMPLE.md" "$D/"; sed "s/$/\r/" "$REPO/distribution/final/RESTAURATION.txt" > "$D/RESTAURATION.txt"
cp "$REPO/vendor/mediapipe/LICENSE" "$D/LICENCE-MediaPipe-Apache-2.0.txt"

# ---------- Scripts ----------
mkdir -p "$P/outils"; cp "$REPO/outils/pack/"{ESSAI-LOCAL.ps1,PUBLIER-ESSAI-FUN.ps1,DEPLOYER-ORIA-FUN.ps1} "$P/outils/"
crlf(){ sed 's/$/\r/' > "$1"; }
crlf "$P/1 - ESSAYER SUR CET ORDINATEUR.cmd" <<'EOF'
@echo off
chcp 65001 >nul
title ORIA - essai sur cet ordinateur
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\ESSAI-LOCAL.ps1"
pause
EOF
crlf "$P/2 - ESSAYER SUR LES TÉLÉPHONES (aperçu).cmd" <<'EOF'
@echo off
chcp 65001 >nul
title ORIA - aperçu pour les téléphones
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\PUBLIER-ESSAI-FUN.ps1"
pause
EOF
crlf "$P/3 - PUBLIER EN PRODUCTION (après validation).cmd" <<'EOF'
@echo off
chcp 65001 >nul
title ORIA - publication officielle (après validation)
echo.
echo  ATTENTION : publie ORIA PRO 3.4 et ORIA EASY 4.3 sur les adresses OFFICIELLES.
echo  A lancer seulement apres avoir valide l'essai. Le script demandera de taper OUI.
echo.
pause
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\DEPLOYER-ORIA-FUN.ps1"
pause
EOF
crlf "$P/4 - RETOUR À LA VERSION ACTUELLE.cmd" <<'EOF'
@echo off
chcp 65001 >nul
title ORIA - retour a ORIA PRO 3.1 + ORIA EASY 4.0
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0outils\DEPLOYER-ORIA-FUN.ps1" -Retour
pause
EOF
cp "$REPO/distribution/final/LISEZ-MOI.txt" "$P/LISEZ-MOI.txt"; sed -i 's/$/\r/' "$P/LISEZ-MOI.txt"

# ---------- Garde-fous ----------
if grep -rEl '(sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|oria_gw_|r8_|sk-)[A-Za-z0-9_-]{24,}' "$P" --include='*.js' --include='*.html' --include='*.txt' --include='*.md' --include='*.ps1' --include='*.cmd' --exclude-dir=vendor --exclude-dir=08\ -\ Sources\ et\ sauvegardes; then
  echo "ARRÊT : motif de clé trouvé"; exit 1; fi
if grep -rElI '[A-Za-z0-9._%+-]+@gmail\.com' "$P" --exclude-dir=vendor; then echo "ARRÊT : adresse e-mail trouvée"; exit 1; fi
if find "$P" -path '*fun-img*' | grep -q .; then echo "ARRÊT : photos de test dans le pack"; exit 1; fi
(cd "$P" && find . -type f ! -name SHA256SUMS.txt | sed 's|^\./||' | LC_ALL=C sort | xargs -d '\n' sha256sum > SHA256SUMS.txt)
(cd "$TMP" && zip -qr -X "$OUT/$NAME.zip" "$NAME")
rm -rf "$TMP"; ls -la "$OUT/$NAME.zip"; sha256sum "$OUT/$NAME.zip"
