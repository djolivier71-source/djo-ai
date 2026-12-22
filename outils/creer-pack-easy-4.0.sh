#!/usr/bin/env bash
# Crée livraison/ORIA-EASY-4.0-PACK.zip (ORIA EASY seulement, ORIA PRO n'est pas concerné) :
#   01 - ORIA EASY 4.0/site   : site prêt à publier sur le projet Cloudflare Pages « oria-easy »
#   02 - Installer sur les appareils : liens, QR code, raccourcis Windows et Mac, logo
#   03 - Guides en français  /  04 - Sources et sauvegardes (sources, sauvegarde EASY 3.1 en ligne)
#   + DEPLOYER-ORIA-EASY.ps1 et ses lanceurs .cmd, SHA256SUMS.txt
# Refuse de produire le pack si une clé API ou un jeton semble présent.
# Usage : outils/creer-pack-easy-4.0.sh      Prérequis : git, zip, python3 (+ modules qrcode et Pillow)
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/livraison"; TMP="$(mktemp -d)"
NAME="ORIA-EASY-4.0-PACK"; P="$TMP/$NAME"
EASY_URL="https://oria-easy.pages.dev/"
SAVE_COMMIT="a365704"   # ORIA EASY 3.1, version en ligne avant la 4.0 (vérifiée le 22/12/2026)
python3 "$REPO/outils/build-editions.py" >/dev/null
ENGINE="styles.css icons.js providers.js app.js ui3.js docs.js caricature.js"
REDIRECT_EASY='<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=easy/"><title>ORIA EASY</title></head><body><a href="easy/">Ouvrir ORIA EASY</a></body></html>'
mkdir -p "$OUT"; rm -f "$OUT/$NAME.zip"; mkdir -p "$P"

site_easy() { # $1 = source, $2 = destination
  mkdir -p "$2/easy" "$2/guide"; for f in $ENGINE easy.js easy.css _redirects 404.html; do cp "$1/$f" "$2/"; done
  cp -r "$1/vendor" "$2/"; cp -r "$1/easy/." "$2/easy/"; cp -r "$1/guide/easy.html" "$1/guide/img" "$2/guide/"
  printf '%s\n' "$REDIRECT_EASY" > "$2/index.html"; }

# ---------- 01 : site ----------
site_easy "$REPO" "$P/01 - ORIA EASY 4.0/site"
cat > "$P/01 - ORIA EASY 4.0/LISEZ-MOI.txt" <<EOF
ORIA EASY 4.0 — adresse officielle : $EASY_URL  (redirige vers ${EASY_URL}easy/)
Portrait Studio : ${EASY_URL}easy/studio/   Guide illustré : ${EASY_URL}guide/easy.html
Le dossier « site » est publié tel quel sur le projet Cloudflare Pages « oria-easy » par DEPLOYER-ORIA-EASY.ps1.
Il ne s'ouvre pas en double-cliquant sur index.html : utilise l'adresse ci-dessus.
EOF

# ---------- 02 : appareils ----------
D="$P/02 - Installer sur les appareils"; mkdir -p "$D/Windows" "$D/Mac"
cp "$REPO/easy/favicon.ico" "$D/Windows/oria-easy.ico"; cp "$REPO/easy/icon-512.png" "$D/logo-ORIA-EASY.png"
printf '[InternetShortcut]\r\nURL=%s\r\n' "$EASY_URL" > "$D/Windows/ORIA EASY.url"
printf '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>URL</key><string>%s</string></dict></plist>\n' "$EASY_URL" > "$D/Mac/ORIA EASY.webloc"
python3 - "$EASY_URL" "$REPO" "$D" <<'PYEOF'
import sys, io, base64, qrcode, html
url, repo, d = sys.argv[1:]
b = io.BytesIO(); qrcode.make(url, border=2, box_size=8).save(b, format='PNG'); q = b.getvalue()
open(f'{d}/QR-ORIA-EASY.png', 'wb').write(q)
lg = base64.b64encode(open(repo + '/easy/icon-192.png', 'rb').read()).decode()
page = f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ORIA EASY 4.0 — installer</title><style>body{{font-family:system-ui,sans-serif;background:#120a26;color:#fff;margin:0;padding:20px;text-align:center}}
section{{background:#1e1442;border-radius:18px;padding:20px;max-width:420px;margin:auto}}a{{color:#c4b5fd;font-size:22px;word-break:break-all}}
.lg{{width:96px;height:96px}}.qr{{width:240px;background:#fff;padding:8px;border-radius:12px}}p,li{{line-height:1.5;text-align:left}}</style></head>
<body><h1>Installer ORIA EASY 4.0</h1><section><img class="lg" src="data:image/png;base64,{lg}" alt="">
<p style="text-align:center"><a href="{url}">{html.escape(url)}</a></p><img class="qr" src="data:image/png;base64,{base64.b64encode(q).decode()}" alt="QR code ORIA EASY">
<ul><li><b>Android</b> : Chrome → menu ⋮ → Installer l'application.</li><li><b>iPhone / iPad</b> : Safari → Partager → Sur l'écran d'accueil.</li>
<li><b>Windows / Mac</b> : Edge ou Chrome → menu → Applications → Installer.</li>
<li>Ensuite, ouvre <b>Portrait Studio</b> une fois en ligne et attends « Prêt hors ligne » : il marchera en mode avion.</li></ul>
<p style="text-align:center;opacity:.8">Application web installable (PWA) : ni APK, ni .exe, ni App Store.</p></section></body></html>'''
open(f"{d}/Liens d'installation.html", 'w', encoding='utf-8').write(page)
PYEOF

# ---------- 03 : guides ----------
G="$P/03 - Guides en français"; mkdir -p "$G/guide illustré ORIA EASY"
cp "$REPO/distribution/easy-4.0/"*.md "$G/"
cp "$REPO/distribution/GUIDE-CONFIGURATION-API.md" "$G/4-GUIDE-CONFIGURATION-API.md"
cp "$REPO/distribution/SECURITE-ORIA.md" "$G/5-SECURITE-ORIA.md"
cp "$REPO/RAPPORT-ORIA-EASY-4.0.md" "$G/RAPPORT-ORIA-EASY-4.0.md"
cp -r "$REPO/guide/easy.html" "$REPO/guide/img" "$G/guide illustré ORIA EASY/"

# ---------- 04 : sources et sauvegarde ----------
S="$P/04 - Sources et sauvegardes"; mkdir -p "$S"
SRC="$TMP/ORIA-EASY-4.0-sources"; mkdir -p "$SRC"
git -C "$REPO" ls-files -co --exclude-standard | grep -v '^livraison/' | while read -r f; do [ -f "$REPO/$f" ] && mkdir -p "$SRC/$(dirname "$f")" && cp "$REPO/$f" "$SRC/$f"; done
(cd "$TMP" && zip -qr -X "$S/ORIA-EASY-4.0-sources.zip" "ORIA-EASY-4.0-sources")
OLD="$TMP/v31"; mkdir -p "$OLD"; git -C "$REPO" archive "$SAVE_COMMIT" | tar -x -C "$OLD"
site_easy "$OLD" "$S/sauvegarde-EASY-3.1/oria-easy"
cat > "$S/sauvegarde-EASY-3.1/LISEZ-MOI.txt" <<EOF
ORIA EASY 3.1 tel que publié avant la 4.0 (commit $SAVE_COMMIT ; fichiers comparés à ceux en ligne le 22/12/2026).
Republication : DEPLOYER-ORIA-EASY.ps1 -Retour   (voir 03 - Guides en français/3-MISE-A-JOUR-ET-RETOUR.md)
EOF

# ---------- Racine ----------
cp "$REPO/outils/pack/DEPLOYER-ORIA-EASY.ps1" "$P/"
printf '@echo off\r\nchcp 65001 >nul\r\nrem Lance DEPLOYER-ORIA-EASY.ps1 pour cette fenetre seulement : la politique d execution de Windows n est pas modifiee.\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%%~dp0DEPLOYER-ORIA-EASY.ps1" %%*\r\npause\r\n' > "$P/Lancer le déploiement.cmd"
printf '@echo off\r\nchcp 65001 >nul\r\nrem Cree le raccourci ORIA EASY sur le bureau. Ne publie rien.\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%%~dp0DEPLOYER-ORIA-EASY.ps1" -Raccourcis\r\npause\r\n' > "$P/Créer le raccourci du bureau.cmd"
cat > "$P/LISEZ-MOI.txt" <<EOF
ORIA EASY 4.0 — PACK (Portrait Studio hors connexion + IA en ligne facultative)
==============================================================================
Adresse : $EASY_URL          ORIA PRO n'est PAS concerné par ce pack.

01 - ORIA EASY 4.0 : l'application prête à publier (dossier « site »)
02 - Installer sur les appareils : lien, QR code, raccourcis Windows et Mac, logo
03 - Guides en français : installer, Portrait Studio, publier / revenir en arrière, services IA, sécurité, rapport
04 - Sources et sauvegardes : code source, sauvegarde d'ORIA EASY 3.1 (version actuellement en ligne)

PUBLIER (Windows 11, Node.js 22 LTS) : double-clic sur « Lancer le déploiement.cmd »
  - vérifie tout, ouvre la connexion Cloudflare dans le navigateur (aucune clé à coller), attend « OUI » ;
  - publie uniquement sur le projet oria-easy ;
  - tout vérifier sans publier : dans PowerShell, .\DEPLOYER-ORIA-EASY.ps1 -Simulation
  - revenir à EASY 3.1 : .\DEPLOYER-ORIA-EASY.ps1 -Retour   (ou Rollback dans le tableau de bord Cloudflare)

Aucune clé API ni aucun jeton n'est inclus. Les données restent sur les appareils.
Application web installable (PWA) : ni .exe, ni APK, ni App Store.
Empreintes SHA-256 de tous les fichiers : SHA256SUMS.txt
EOF

# ---------- Contrôle anti-secret, empreintes, archive ----------
PAT='(sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|oria_gw_|sk-|Bearer[[:space:]]+|Key[[:space:]]+)[A-Za-z0-9_\-]{24,}'
if grep -rIEl "$PAT" "$P" --exclude-dir=vendor | grep -q .; then echo "ARRÊT : motif de clé trouvé"; grep -rIEl "$PAT" "$P" --exclude-dir=vendor; exit 1; fi
if unzip -p "$S/ORIA-EASY-4.0-sources.zip" -x '*/tests/*' '*/vendor/*' 2>/dev/null | grep -aEq "$PAT"; then echo "ARRÊT : motif de clé trouvé dans les sources (hors tests)"; exit 1; fi
(cd "$P" && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt)
(cd "$TMP" && zip -qr -X "$OUT/$NAME.zip" "$NAME")
rm -rf "$TMP"; ls -la "$OUT/$NAME.zip"; sha256sum "$OUT/$NAME.zip"
