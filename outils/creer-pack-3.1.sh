#!/usr/bin/env bash
# Crée livraison/ORIA-3.1-PACK-COMPLET.zip (un seul ZIP pour clé USB) :
#   01 - ORIA PRO / 02 - ORIA EASY (sites prêts à publier sur les projets Cloudflare Pages oria-pro et oria-easy)
#   03 - Windows / 04 - Android / 05 - iPhone et iPad / 06 - Mac / 07 - Guides en français / 08 - Sources et sauvegardes
#   + DEPLOYER-ORIA.ps1 (script unique) et ses deux lanceurs .cmd, SHA256SUMS.txt
# Refuse de produire le pack si une clé API ou un jeton semble présent.
# Usage : outils/creer-pack-3.1.sh      Prérequis : git, zip, python3 (+ modules qrcode et Pillow)
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/livraison"; TMP="$(mktemp -d)"
NAME="ORIA-3.1-PACK-COMPLET"; P="$TMP/$NAME"
PRO_URL="https://oria-pro.pages.dev/"; EASY_URL="https://oria-easy.pages.dev/"
SAVE_COMMIT="2638efa"   # ORIA 3.0, identique aux fichiers en ligne (vérifié le 22/12/2026)
python3 "$REPO/outils/build-editions.py" >/dev/null
ENGINE="styles.css icons.js providers.js app.js ui3.js docs.js caricature.js"
PRO_FILES="index.html sw.js manifest.webmanifest favicon.ico favicon.png logo-160.webp logo-320.webp icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png"
REDIRECT_EASY='<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=easy/"><title>ORIA EASY</title></head><body><a href="easy/">Ouvrir ORIA EASY</a></body></html>'
mkdir -p "$OUT"; rm -f "$OUT/$NAME.zip"
mkdir -p "$P"

# ---------- 01 / 02 : sites ----------
site_pro() { # $1 = source (dossier), $2 = destination
  mkdir -p "$2"; for f in $PRO_FILES $3; do cp "$1/$f" "$2/"; done; cp -r "$1/vendor" "$2/"; }
site_easy() { # $1 = source, $2 = destination, $3 = moteur
  mkdir -p "$2/easy"; for f in $3 easy.js easy.css; do cp "$1/$f" "$2/"; done; cp -r "$1/vendor" "$2/"
  for f in "$1"/easy/*; do cp "$f" "$2/easy/"; done; printf '%s\n' "$REDIRECT_EASY" > "$2/index.html"; }
site_pro "$REPO" "$P/01 - ORIA PRO/site" "$ENGINE"
site_easy "$REPO" "$P/02 - ORIA EASY/site" "$ENGINE"
mkdir -p "$P/02 - ORIA EASY/site/guide"; cp -r "$REPO/guide/easy.html" "$REPO/guide/img" "$P/02 - ORIA EASY/site/guide/"
for s in "$P/01 - ORIA PRO/site" "$P/02 - ORIA EASY/site"; do cp "$REPO/_redirects" "$REPO/404.html" "$s/"; done
cat > "$P/01 - ORIA PRO/LISEZ-MOI.txt" <<EOF
ORIA PRO 3.1 — adresse officielle : $PRO_URL
Le dossier « site » est publié tel quel sur le projet Cloudflare Pages « oria-pro » par DEPLOYER-ORIA.ps1.
Il ne s'ouvre pas en double-cliquant sur index.html : utilise l'adresse ci-dessus.
EOF
cat > "$P/02 - ORIA EASY/LISEZ-MOI.txt" <<EOF
ORIA EASY 3.1 — adresse officielle : $EASY_URL  (redirige vers ${EASY_URL}easy/)
Guide illustré pour les proches : ${EASY_URL}guide/easy.html
Le dossier « site » est publié tel quel sur le projet Cloudflare Pages « oria-easy » par DEPLOYER-ORIA.ps1.
EOF

# ---------- 03 à 06 : appareils ----------
W="$P/03 - Windows"; A="$P/04 - Android"; I="$P/05 - iPhone et iPad"; M="$P/06 - Mac"
mkdir -p "$W" "$A" "$I" "$M"
cp "$REPO/distribution/3.1/WINDOWS.txt" "$W/LISEZ-MOI - Windows.txt"
cp "$REPO/distribution/3.1/ANDROID.txt" "$A/LISEZ-MOI - Android.txt"
cp "$REPO/distribution/3.1/IPHONE-IPAD.txt" "$I/LISEZ-MOI - iPhone et iPad.txt"
cp "$REPO/distribution/3.1/MAC.txt" "$M/LISEZ-MOI - Mac.txt"
cp "$REPO/favicon.ico" "$W/oria-pro.ico"; cp "$REPO/easy/favicon.ico" "$W/oria-easy.ico"
printf '[InternetShortcut]\r\nURL=%s\r\n' "$PRO_URL" > "$W/ORIA PRO.url"
printf '[InternetShortcut]\r\nURL=%s\r\n' "$EASY_URL" > "$W/ORIA EASY.url"
for n in PRO EASY; do u=$PRO_URL; [ $n = EASY ] && u=$EASY_URL
  printf '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>URL</key><string>%s</string></dict></plist>\n' "$u" > "$M/ORIA $n.webloc"; done
for d in "$A" "$I" "$M"; do cp "$REPO/icon-512.png" "$d/logo-ORIA-PRO.png"; cp "$REPO/easy/icon-512.png" "$d/logo-ORIA-EASY.png"; done
python3 - "$PRO_URL" "$EASY_URL" "$REPO" "$W" "$A" "$I" "$M" <<'PYEOF'
import sys, io, base64, qrcode, html
pro, easy, repo, *dirs = sys.argv[1:]
def qr(u):
    b = io.BytesIO(); qrcode.make(u, border=2, box_size=8).save(b, format='PNG'); return b.getvalue()
def logo(p): return base64.b64encode(open(p, 'rb').read()).decode()
q = {'PRO': qr(pro), 'EASY': qr(easy)}
for d in dirs[1:3]:
    for k, v in q.items(): open(f'{d}/QR-ORIA-{k}.png', 'wb').write(v)
card = lambda k, u, lg, who: f'''<section><img class="lg" src="data:image/png;base64,{lg}" alt=""><h2>ORIA {k}</h2><p>{who}</p>
<p><a href="{u}">{html.escape(u)}</a></p><img class="qr" src="data:image/png;base64,{base64.b64encode(q[k]).decode()}" alt="QR code ORIA {k}"></section>'''
page = f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ORIA 3.1 — liens d'installation</title><style>body{{font-family:system-ui,sans-serif;background:#120a26;color:#fff;margin:0;padding:20px;text-align:center}}
main{{display:flex;flex-wrap:wrap;gap:20px;justify-content:center}}section{{background:#1e1442;border-radius:18px;padding:20px;width:300px}}
a{{color:#c4b5fd;font-size:20px;word-break:break-all}}.lg{{width:96px;height:96px}}.qr{{width:220px;background:#fff;padding:8px;border-radius:12px}}p{{line-height:1.5}}</style></head>
<body><h1>Installer ORIA 3.1</h1><p>Ouvre le lien (ou scanne le QR code avec le téléphone), puis « Installer » ou « Ajouter à l'écran d'accueil ».<br>
C'est une application web installable (PWA) : ce n'est ni un .exe ni un APK.</p><main>
{card('PRO', pro, logo(repo + '/icon-192.png'), 'Toutes les fonctions (Olivier)')}{card('EASY', easy, logo(repo + '/easy/icon-192.png'), 'La version simple pour la famille et les amis')}
</main></body></html>'''
for d in dirs: open(f"{d}/Liens d'installation.html", 'w', encoding='utf-8').write(page)
PYEOF

# ---------- 07 : guides ----------
G="$P/07 - Guides en français"; mkdir -p "$G/guide illustré ORIA EASY"
for f in 1-DEMARRAGE-SIMPLE.md 3-FONCTIONS-HORS-CONNEXION.md 4-MISE-A-JOUR.md 5-RETOUR-VERSION-PRECEDENTE.md 6-ACCES-FAMILLE-ET-PASSERELLE.md 7-SECURITE-NOTE-3.1.md; do cp "$REPO/distribution/3.1/$f" "$G/"; done
cp "$REPO/distribution/GUIDE-CONFIGURATION-API.md" "$G/2-GUIDE-CONFIGURATION-API.md"
cp "$REPO/distribution/GUIDE-PASSERELLE-CLOUDFLARE.md" "$G/8-GUIDE-PASSERELLE-CLOUDFLARE.md"
cp "$REPO/distribution/SECURITE-ORIA.md" "$G/9-SECURITE-ORIA.md"
cp "$REPO/RAPPORT-ORIA-3.1.md" "$G/RAPPORT-ORIA-3.1.md"
cp -r "$REPO/guide/easy.html" "$REPO/guide/img" "$G/guide illustré ORIA EASY/"

# ---------- 08 : sources et sauvegardes ----------
S="$P/08 - Sources et sauvegardes"; mkdir -p "$S/logos"
SRC="$TMP/ORIA-3.1-sources"; mkdir -p "$SRC"
git -C "$REPO" ls-files -co --exclude-standard | grep -v '^livraison/' | while read -r f; do [ -f "$REPO/$f" ] && mkdir -p "$SRC/$(dirname "$f")" && cp "$REPO/$f" "$SRC/$f"; done
(cd "$TMP" && zip -qr -X "$S/ORIA-3.1-sources.zip" "ORIA-3.1-sources")
OLD="$TMP/v30"; mkdir -p "$OLD"; git -C "$REPO" archive "$SAVE_COMMIT" | tar -x -C "$OLD"
site_pro "$OLD" "$S/sauvegarde-3.0/oria-pro" "styles.css icons.js providers.js app.js ui3.js docs.js"
site_easy "$OLD" "$S/sauvegarde-3.0/oria-easy" "styles.css icons.js providers.js app.js ui3.js docs.js"
for s in "$S/sauvegarde-3.0/oria-pro" "$S/sauvegarde-3.0/oria-easy"; do cp "$REPO/_redirects" "$REPO/404.html" "$s/"; done
cat > "$S/sauvegarde-3.0/LISEZ-MOI.txt" <<EOF
ORIA 3.0 tel que publié avant la 3.1 (commit $SAVE_COMMIT ; fichiers vérifiés identiques à ceux en ligne le 22/12/2026),
complété seulement par _redirects et 404.html (correction des adresses /pro/, sans effet sur l'application).
Republication : DEPLOYER-ORIA.ps1 -Retour   (voir 07 - Guides en français/5-RETOUR-VERSION-PRECEDENTE.md)
EOF
cp "$REPO/logos/"* "$S/logos/"; mkdir -p "$S/logos/pro" "$S/logos/easy"
for f in favicon.ico favicon.png icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png logo-160.webp logo-320.webp; do cp "$REPO/$f" "$S/logos/pro/"; cp "$REPO/easy/$f" "$S/logos/easy/"; done

# ---------- Racine : script unique, lanceurs, lisez-moi ----------
cp "$REPO/outils/pack/DEPLOYER-ORIA.ps1" "$P/"
printf '@echo off\r\nchcp 65001 >nul\r\nrem Lance DEPLOYER-ORIA.ps1 pour cette fenetre seulement : la politique d execution de Windows n est pas modifiee.\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%%~dp0DEPLOYER-ORIA.ps1" %%*\r\npause\r\n' > "$P/Lancer le déploiement.cmd"
printf '@echo off\r\nchcp 65001 >nul\r\nrem Cree les raccourcis ORIA PRO et ORIA EASY sur le bureau. Ne publie rien.\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%%~dp0DEPLOYER-ORIA.ps1" -Raccourcis\r\npause\r\n' > "$P/Créer les raccourcis du bureau.cmd"
cat > "$P/LISEZ-MOI.txt" <<EOF
ORIA 3.1 — PACK COMPLET (ORIA PRO + ORIA EASY)
==============================================
ORIA PRO  : $PRO_URL
ORIA EASY : $EASY_URL

01 - ORIA PRO / 02 - ORIA EASY : les deux applications prêtes à publier (dossier « site »)
03 à 06 : installation sur Windows, Android, iPhone et iPad, Mac (liens, QR codes, raccourcis, logos)
07 - Guides en français : démarrage, clés API, hors connexion, mise à jour, retour arrière, famille, sécurité, rapport
08 - Sources et sauvegardes : code source complet, sauvegarde de la 3.0 en ligne, logos

PUBLIER LA 3.1 (Windows 11, Node.js 22 LTS) : double-clic sur « Lancer le déploiement.cmd »
  - vérifie tout, ouvre la connexion Cloudflare dans le navigateur (aucune clé à coller), attend « OUI » avant de publier ;
  - tout vérifier sans publier : dans PowerShell, .\DEPLOYER-ORIA.ps1 -Simulation
  - revenir à la 3.0 : .\DEPLOYER-ORIA.ps1 -Retour

Aucune clé API ni aucun jeton n'est inclus. Les données des utilisateurs restent sur leurs appareils.
Ce sont des applications web installables (PWA) : ni .exe, ni APK, ni App Store.
Empreintes SHA-256 de tous les fichiers : SHA256SUMS.txt
EOF

# ---------- Contrôle anti-secret, empreintes, archive ----------
PAT='(sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|oria_gw_|sk-|Bearer[[:space:]]+|Key[[:space:]]+)[A-Za-z0-9_\-]{24,}'
if grep -rIEl "$PAT" "$P" --exclude-dir=vendor | grep -q .; then echo "ARRÊT : motif de clé trouvé"; grep -rIEl "$PAT" "$P" --exclude-dir=vendor; exit 1; fi
if unzip -p "$S/ORIA-3.1-sources.zip" -x '*/tests/*' '*/vendor/*' 2>/dev/null | grep -aEq "$PAT"; then echo "ARRÊT : motif de clé trouvé dans les sources (hors tests)"; exit 1; fi
(cd "$P" && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt)
(cd "$TMP" && zip -qr -X "$OUT/$NAME.zip" "$NAME")
rm -rf "$TMP"; ls -la "$OUT/$NAME.zip"; sha256sum "$OUT/$NAME.zip"
