#!/usr/bin/env bash
# Crée les livrables ORIA 3.0 dans livraison/ :
#   ORIA-PRO-3.0.zip, ORIA-EASY-3.0.zip, ORIA-3.0-source-commune.zip, ORIA-logos.zip
# Refuse de produire quoi que ce soit si une clé API ou un jeton semble présent.
# Usage : outils/creer-zip-oria.sh      Prérequis : git, zip, python3 (module qrcode facultatif).
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/livraison"; TMP="$(mktemp -d)"
PRO_URL="https://djolivier71-source.github.io/djo-ai-test/"; EASY_URL="${PRO_URL}easy/"
python3 "$REPO/outils/build-editions.py" >/dev/null
ENGINE="styles.css icons.js providers.js app.js ui3.js docs.js"
DOCS="GUIDE-INSTALLATION.md GUIDE-CONFIGURATION-API.md GUIDE-PASSERELLE-CLOUDFLARE.md SECURITE-ORIA.md RETOUR-VERSION-PRECEDENTE.md"
mkdir -p "$OUT"; rm -f "$OUT"/ORIA-*.zip

docs() { # $1 = dossier
  mkdir -p "$1/guides/instructions" "$1/guide"
  for d in $DOCS; do cp "$REPO/distribution/$d" "$1/guides/"; done
  cp "$REPO/distribution/instructions/"*.txt "$1/guides/instructions/"
  cp -r "$REPO/guide/easy.html" "$REPO/guide/img" "$1/guide/"
  cp "$REPO/RAPPORT-ORIA-3.0.md" "$1/guides/"
  if python3 -c "import qrcode" 2>/dev/null; then
    python3 -c "import qrcode,sys;qrcode.make(sys.argv[1],border=2).save(sys.argv[2])" "$PRO_URL" "$1/guides/QR-ORIA-PRO.png"
    python3 -c "import qrcode,sys;qrcode.make(sys.argv[1],border=2).save(sys.argv[2])" "$EASY_URL" "$1/guides/QR-ORIA-EASY.png"
  fi
}

# ---------- ORIA PRO ----------
P="$TMP/ORIA-PRO-3.0"; mkdir -p "$P/application"
for f in index.html sw.js manifest.webmanifest favicon.ico favicon.png logo-160.webp logo-320.webp icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png $ENGINE; do cp "$REPO/$f" "$P/application/"; done
cp -r "$REPO/vendor" "$P/application/"
docs "$P"
cat > "$P/LISEZ-MOI.txt" <<EOF
ORIA PRO 3.0 — édition complète (anciennement Djo AI 3.0 Color Edition)
=======================================================================
Adresse de test : $PRO_URL
- application/ : l'application (à héberger sur un site HTTPS ; ne s'ouvre pas en double-cliquant sur index.html)
- guides/      : installation par appareil, configuration des clés API, passerelle Cloudflare, sécurité, restauration, rapport
- guide/easy.html : guide illustré d'ORIA EASY pour les proches
Aucune clé API n'est incluse : chaque personne saisit les siennes. Empreintes : SHA256SUMS.txt
EOF

# ---------- ORIA EASY ----------
E="$TMP/ORIA-EASY-3.0"; mkdir -p "$E/application/easy"
for f in $ENGINE easy.js easy.css; do cp "$REPO/$f" "$E/application/"; done
cp -r "$REPO/vendor" "$E/application/"
cp "$REPO/easy/"* "$E/application/easy/"
cat > "$E/application/index.html" <<'EOF'
<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=easy/"><title>ORIA EASY</title></head><body><a href="easy/">Ouvrir ORIA EASY</a></body></html>
EOF
docs "$E"
cat > "$E/LISEZ-MOI.txt" <<EOF
ORIA EASY 3.0 — l'intelligence artificielle facile
==================================================
Adresse de test : $EASY_URL
Commence par guide/easy.html (double-clic) : guide illustré, à suivre avec la personne qui aide.
- application/ : moteur commun + application EASY (dossier easy/), à héberger sur un site HTTPS
- guides/      : installation, codes d'accès (clés API), sécurité, restauration
Aucun code d'accès n'est inclus : chaque personne crée le sien. Empreintes : SHA256SUMS.txt
EOF

# ---------- Source commune ----------
S="$TMP/ORIA-3.0-source-commune"; mkdir -p "$S"
git -C "$REPO" ls-files -co --exclude-standard | grep -v '^livraison/' | while read -r f; do [ -f "$REPO/$f" ] && mkdir -p "$S/$(dirname "$f")" && cp "$REPO/$f" "$S/$f"; done

# ---------- Logos ----------
L="$TMP/ORIA-logos"; mkdir -p "$L/pro" "$L/easy"
cp "$REPO/logos/"* "$L/"
for f in favicon.ico favicon.png icon-192.png icon-512.png icon-maskable-192.png icon-maskable-512.png apple-touch-icon.png logo-160.webp logo-320.webp; do cp "$REPO/$f" "$L/pro/"; cp "$REPO/easy/$f" "$L/easy/"; done

# ---------- Contrôle anti-secret puis archives ----------
PAT='(sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|oria_gw_|sk-|Bearer[[:space:]]+|Key[[:space:]]+)[A-Za-z0-9_\-]{24,}'
for d in "$P" "$E" "$S" "$L"; do
  if grep -rIEl "$PAT" "$d" --exclude-dir=tests --exclude-dir=vendor | grep -q .; then echo "ARRÊT : motif de clé trouvé dans $d"; grep -rIEl "$PAT" "$d" --exclude-dir=tests --exclude-dir=vendor; exit 1; fi
  (cd "$d" && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt)
  (cd "$TMP" && zip -qr -X "$OUT/$(basename "$d").zip" "$(basename "$d")")
done
rm -rf "$TMP"; ls -la "$OUT"/ORIA-*.zip
