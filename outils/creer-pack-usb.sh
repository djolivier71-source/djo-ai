#!/usr/bin/env bash
# Crée le pack de distribution unique Djo AI (clé USB) : guide famille, instructions par appareil,
# QR code, application 3.0, versions précédentes v2 et v1, guides, passerelle, procédure de retour, empreintes SHA-256.
# Usage : outils/creer-pack-usb.sh [dossier_de_sortie]
# Prérequis : git, zip, python3 avec le module qrcode (pip install "qrcode[pil]").
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$REPO/../pack-usb}"
TEST_URL="https://djolivier71-source.github.io/djo-ai-test/"
V1_COMMIT="53c6be7"
V2_COMMIT="c6dc4f7"
NAME="DjoAI-3.0-Color-Edition"
DIR="$OUT/$NAME"
rm -rf "$DIR" "$OUT/$NAME.zip"; mkdir -p "$DIR/application" "$DIR/version-precedente-v2" "$DIR/version-precedente-v1" "$DIR/instructions" "$DIR/outils"

# Application 3.0 (fichiers distribués uniquement, aucun réglage ni donnée utilisateur)
for f in index.html providers.js app.js ui3.js styles.css sw.js manifest.webmanifest favicon.png icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png; do
  cp "$REPO/$f" "$DIR/application/"
done
# Version précédente 2.0 depuis l'historique Git
for f in index.html app.js styles.css sw.js manifest.webmanifest favicon.png icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png; do
  git -C "$REPO" show "$V2_COMMIT:$f" > "$DIR/version-precedente-v2/$f"
done
# Version précédente (v1) depuis l'historique Git
for f in index.html manifest.webmanifest favicon.png icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png; do
  git -C "$REPO" show "$V1_COMMIT:$f" > "$DIR/version-precedente-v1/$f"
done
cp "$REPO/distribution/GUIDE-FAMILLE.html" "$DIR/GUIDE-FAMILLE.html"
cp "$REPO/icon-192.png" "$DIR/icon-192.png"
cp "$REPO/distribution/instructions/"*.txt "$DIR/instructions/"
cp "$REPO/distribution/RETOUR-VERSION-PRECEDENTE.md" "$DIR/RETOUR-VERSION-PRECEDENTE.txt"
cp "$REPO/distribution/GUIDE-INSTALLATION.md" "$DIR/GUIDE-INSTALLATION.txt"
cp "$REPO/distribution/GUIDE-FOURNISSEURS.md" "$DIR/GUIDE-FOURNISSEURS.txt"
cp "$REPO/distribution/GUIDE-PARTAGE-FAMILLE.md" "$DIR/GUIDE-PARTAGE-FAMILLE.txt"
cp "$REPO/RAPPORT-DJO-AI-V3.md" "$DIR/RAPPORT-DJO-AI-V3.txt"
cp "$REPO/outils/passerelle-cloudflare-worker.js" "$DIR/outils/"
python3 -c "import qrcode,sys;qrcode.make(sys.argv[1],border=2).save(sys.argv[2])" "$TEST_URL" "$DIR/QR-version-test.png"
cat > "$DIR/LISEZ-MOI.txt" <<EOF
DJO AI 3.0 COLOR EDITION - VERSION DE TEST
==========================================
1. Ouvre GUIDE-FAMILLE.html (double-clic) : guide illustré pour tous les appareils.
2. Installation détaillée : GUIDE-INSTALLATION.txt (ou le dossier "instructions").
3. Configurer ses fournisseurs IA (clés, gratuité, prix) : GUIDE-FOURNISSEURS.txt
4. Partager avec la famille : GUIDE-PARTAGE-FAMILLE.txt
5. Adresse de la version de test : $TEST_URL   (QR code : QR-version-test.png)

Contenu :
- application/               : copie de l'application 3.0 (archive, hébergement de secours)
- version-precedente-v2/     : Djo AI 2.0, pour revenir en arrière
- version-precedente-v1/     : Djo AI 1.0 (version publique stable)
- outils/passerelle-cloudflare-worker.js : passerelle personnelle facultative (NVIDIA, Cloudflare, Z.AI)
- RETOUR-VERSION-PRECEDENTE.txt : procédure de retour, données préservées
- RAPPORT-DJO-AI-V3.txt      : changements, tests, limites
- SHA256SUMS.txt             : empreintes pour vérifier que les fichiers sont intacts

Ce pack ne contient AUCUNE clé API : chaque personne ajoute les siennes dans « Mes fournisseurs IA ».
EOF

# Sécurité : refuse de créer le pack si une clé API semble présente
if grep -rIEq '(sk-|sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|Bearer[[:space:]]+|Key[[:space:]]+)[A-Za-z0-9_\-]{20,}' "$DIR"; then
  echo "ERREUR : une clé API semble présente dans le pack. Pack annulé." >&2; exit 1
fi
(cd "$DIR" && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt)
(cd "$OUT" && zip -qr "$NAME.zip" "$NAME")
echo "Pack créé : $OUT/$NAME.zip"
