#!/usr/bin/env bash
# Crée livraison/ORIA-ESSAI-FOTOR.zip : version D'ESSAI (ORIA PRO 3.2 + ORIA EASY 4.1, caricatures Fotor).
#   site/                              : PRO à la racine, EASY 4.1 dans easy/ (Portrait Studio inclus)
#   1 - ESSAI SUR CET ORDINATEUR.cmd   : serveur local 127.0.0.1:8643 (rien n'est publié)
#   2 - ESSAI SUR LES TÉLÉPHONES.cmd   : lance PUBLIER-ESSAI-FOTOR.ps1 (aperçu Cloudflare essai-fotor.oria-pro.pages.dev)
#   LISEZ-MOI.txt, SHA256SUMS.txt
# Refuse de produire le pack si une clé API ou un jeton semble présent.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/livraison"; TMP="$(mktemp -d)"; NAME="ORIA-ESSAI-FOTOR"; P="$TMP/$NAME"
python3 "$REPO/outils/build-editions.py" >/dev/null
ENGINE="styles.css icons.js providers.js app.js ui3.js docs.js caricature.js easy.js easy.css"
PRO_FILES="index.html sw.js manifest.webmanifest favicon.ico favicon.png logo-160.webp logo-320.webp icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png _redirects 404.html"
mkdir -p "$OUT" "$P/site/guide"; rm -f "$OUT/$NAME.zip"
for f in $ENGINE $PRO_FILES; do cp "$REPO/$f" "$P/site/"; done
cp -r "$REPO/vendor" "$REPO/easy" "$P/site/"; cp -r "$REPO/guide/easy.html" "$REPO/guide/img" "$P/site/guide/"
[ -f "$REPO/guide/pro.html" ] && cp "$REPO/guide/pro.html" "$P/site/guide/" || true
cp "$REPO/outils/pack/PUBLIER-ESSAI-FOTOR.ps1" "$P/"

crlf(){ sed 's/$/\r/' > "$1"; }
crlf "$P/1 - ESSAI SUR CET ORDINATEUR.cmd" <<'EOF'
@echo off
chcp 65001 >nul
title ORIA - essai caricatures Fotor (sur cet ordinateur)
cd /d "%~dp0site"
where npx.cmd >nul 2>nul || (echo Node.js est introuvable. Installe la version LTS depuis https://nodejs.org puis relance. & pause & exit /b 1)
echo.
echo  ORIA PRO 3.2 (essai)  : http://127.0.0.1:8643/
echo  ORIA EASY 4.1 (essai) : http://127.0.0.1:8643/easy/
echo.
echo  Laisse cette fenetre ouverte pendant l'essai. Ferme-la pour arreter.
echo  Rien n'est publie sur Internet. Tes cles et creations d'essai restent separees des applications officielles.
start "" http://127.0.0.1:8643/easy/
npx.cmd --yes http-server@14 -a 127.0.0.1 -p 8643 -c-1 --silent
EOF
crlf "$P/2 - ESSAI SUR LES TÉLÉPHONES.cmd" <<'EOF'
@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0PUBLIER-ESSAI-FOTOR.ps1"
pause
EOF
crlf "$P/LISEZ-MOI.txt" <<'EOF'
ORIA - VERSION D'ESSAI : CARICATURES ARTISTES FOTOR (ORIA PRO 3.2 + ORIA EASY 4.1)
==================================================================================
Les applications officielles (oria-pro.pages.dev et oria-easy.pages.dev) ne sont PAS modifiées.

AVANT TOUT : ta clé API Fotor (à ne jamais envoyer dans une conversation)
  1. https://developers.fotor.com/ -> créer un compte développeur (50 tokens offerts à l'inscription).
  2. Settings -> API Key Management -> créer une clé et la copier.
  3. Dans ORIA : Caricature -> « Caricature artiste » -> coller la clé -> « Enregistrer et vérifier ».
     La vérification lit seulement ton solde : elle ne consomme aucun token.

COÛT D'UNE CARICATURE (tokens Fotor, affiché et confirmé avant chaque création)
  Essai rapide (écran)       : 5 tokens   (Gemini 2.5 Flash Image, ~864 x 1184 px)
  Haute qualité A4           : 15 tokens  (Gemini 3 Pro Image, 1792 x 2400 px)
  Impression A3              : 30 tokens  (Gemini 3 Pro Image, 3584 x 4800 px)
  Avec 50 tokens offerts : par exemple 2 essais rapides + 2 caricatures A4, ou 1 A3 + 1 A4 + 1 essai.
  Au-delà, les recharges Fotor sont payantes (prix sur fotor.com, non vérifiés par ORIA).

A) ESSAI SUR CET ORDINATEUR (Windows, aucun envoi sur Internet sauf vers Fotor)
   Double-clic sur « 1 - ESSAI SUR CET ORDINATEUR.cmd » (Node.js requis : https://nodejs.org).

B) ESSAI SUR LES TÉLÉPHONES (Android, iPhone, iPad, autres PC)
   Double-clic sur « 2 - ESSAI SUR LES TÉLÉPHONES.cmd » : publie une adresse d'APERÇU
     https://essai-fotor.oria-pro.pages.dev/easy/   (et la version PRO à la racine)
   gratuite, séparée des adresses officielles, supprimable dans Cloudflare (oria-pro > Deployments).
   Tape ESSAI pour confirmer. Ne partage cette adresse qu'avec ta famille.

CONSEILS POUR DE BELLES CARICATURES
  - Photo nette, visage bien éclairé, de face ou de trois quarts, sans lunettes de soleil.
  - Style « Couple et famille » : une photo de groupe, ou une photo par personne (jusqu'à 4 au total).
  - Commence par « Essai rapide » (5 tokens) pour choisir le style, puis refais en A4 ou A3.
  - Impression : choisis PNG ; A4 « Haute qualité » = ~200 ppp, A3 « Impression A3 » = ~290 ppp.
EOF

# Aucune clé dans le pack
if grep -rEl '(sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|oria_gw_|sk-)[A-Za-z0-9_-]{24,}' "$P" --include='*.js' --include='*.html' --include='*.txt' --include='*.ps1' --exclude-dir=vendor; then
  echo "ARRÊT : motif de clé trouvé"; exit 1; fi
(cd "$P" && find site -type f | LC_ALL=C sort | xargs -d '\n' sha256sum > SHA256SUMS.txt)
(cd "$TMP" && zip -qr -X "$OUT/$NAME.zip" "$NAME")
rm -rf "$TMP"; ls -la "$OUT/$NAME.zip"; sha256sum "$OUT/$NAME.zip"
