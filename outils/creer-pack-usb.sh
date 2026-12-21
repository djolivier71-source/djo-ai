#!/usr/bin/env bash
# Crée le pack de distribution unique Djo AI (clé USB) : guide famille, instructions par appareil,
# QR code, application v2, version précédente v1, procédure de retour, empreintes SHA-256.
# Usage : outils/creer-pack-usb.sh [dossier_de_sortie]
# Prérequis : git, zip, python3 avec le module qrcode (pip install "qrcode[pil]").
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$REPO/../pack-usb}"
TEST_URL="https://djolivier71-source.github.io/djo-ai-test/"
V1_COMMIT="53c6be7"
NAME="DjoAI-2.0-test"
DIR="$OUT/$NAME"
rm -rf "$DIR" "$OUT/$NAME.zip"; mkdir -p "$DIR/application-v2" "$DIR/version-precedente-v1" "$DIR/instructions"

# Application v2 (fichiers distribués uniquement, aucun réglage ni donnée utilisateur)
for f in index.html app.js styles.css sw.js manifest.webmanifest favicon.png icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png; do
  cp "$REPO/$f" "$DIR/application-v2/"
done
# Version précédente (v1) depuis l'historique Git
for f in index.html manifest.webmanifest favicon.png icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png; do
  git -C "$REPO" show "$V1_COMMIT:$f" > "$DIR/version-precedente-v1/$f"
done
cp "$REPO/distribution/GUIDE-FAMILLE.html" "$DIR/GUIDE-FAMILLE.html"
cp "$REPO/icon-192.png" "$DIR/icon-192.png"
cp "$REPO/distribution/instructions/"*.txt "$DIR/instructions/"
cp "$REPO/distribution/RETOUR-VERSION-PRECEDENTE.md" "$DIR/RETOUR-VERSION-PRECEDENTE.txt"
python3 -c "import qrcode,sys;qrcode.make(sys.argv[1],border=2).save(sys.argv[2])" "$TEST_URL" "$DIR/QR-version-test.png"
cat > "$DIR/LISEZ-MOI.txt" <<EOF
DJO AI 2.0 - VERSION DE TEST
============================
1. Ouvre GUIDE-FAMILLE.html (double-clic) : guide illustré pour tous les appareils.
2. Ou ouvre le dossier "instructions" et choisis ton appareil.
3. Adresse de la version de test : $TEST_URL
   (QR code : QR-version-test.png)

Contenu :
- application-v2/            : copie de l'application testée (archive, hébergement de secours)
- version-precedente-v1/     : copie de la version précédente, pour revenir en arrière
- RETOUR-VERSION-PRECEDENTE.txt : procédure de retour, données préservées
- SHA256SUMS.txt             : empreintes pour vérifier que les fichiers sont intacts

Ce pack ne contient AUCUNE clé API : chaque personne ajoute la sienne dans Réglages.
EOF

# Sécurité : refuse de créer le pack si une clé API semble présente
if grep -rIEq '(sk-|agh_sk_|Bearer[[:space:]]+)[A-Za-z0-9_\-]{12,}' "$DIR"; then
  echo "ERREUR : une clé API semble présente dans le pack. Pack annulé." >&2; exit 1
fi
(cd "$DIR" && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt)
(cd "$OUT" && zip -qr "$NAME.zip" "$NAME")
echo "Pack créé : $OUT/$NAME.zip"
