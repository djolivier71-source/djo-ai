#!/bin/sh
# Photos de groupe facultatives pour tests/e2e-fun-studio.js (suivi de plusieurs visages).
# Elles ne sont PAS versionnées ni livrées dans le pack : ce sont les photos d'exemple du dépôt
# public dlib (examples/faces), téléchargées seulement sur la machine qui lance les tests.
cd "$(dirname "$0")" || exit 1
for f in 2007_007763 2008_001322 2008_002470 2009_004587; do
  [ -f "$f.jpg" ] || curl -fsSL -o "$f.jpg" "https://raw.githubusercontent.com/davisking/dlib/master/examples/faces/$f.jpg"
done
ls -l *.jpg
