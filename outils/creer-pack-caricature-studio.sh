#!/bin/bash
# Construit livraison/DJ.O-CARICATURE-STUDIO-LOCAL-V1.zip à partir de caricature-studio-local/
set -e
cd "$(dirname "$0")/.."
NOM=DJ.O-CARICATURE-STUDIO-LOCAL-V1
TMP=$(mktemp -d); D="$TMP/$NOM"; mkdir -p "$D"
S=caricature-studio-local
cp "$S/INSTALLER DJ.O CARICATURE STUDIO.cmd" "$S/INSTALLER-DJO-CARICATURE-STUDIO.ps1" "$S/LISEZ-MOI.txt" \
   "$S/RAPPORT-TECHNIQUE-COMPATIBILITE.md" "$S/ETUDE-COMPATIBILITE.md" "$S/PROMPTS-INTEGRES.md" "$D/"
mkdir -p "$D/outils" "$D/ComfyUI-DJO-Caricature-Studio" "$D/workflows-modeles" "$D/photo-exemple"
cp "$S/outils/djo_outils.py" "$D/outils/"
cp "$S/ComfyUI-DJO-Caricature-Studio/__init__.py" "$D/ComfyUI-DJO-Caricature-Studio/"
cp "$S/workflows-modeles/"*.json "$D/workflows-modeles/"
cp "$S/photo-exemple/DJO-mets-ta-photo-ici.png" "$D/photo-exemple/"
mkdir -p livraison; rm -f "livraison/$NOM.zip"
(cd "$TMP" && zip -qr -X "$OLDPWD/livraison/$NOM.zip" "$NOM")
rm -rf "$TMP"; unzip -l "livraison/$NOM.zip"
