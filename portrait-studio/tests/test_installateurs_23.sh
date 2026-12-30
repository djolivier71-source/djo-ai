#!/bin/bash
# Essai réel des installateurs avec PowerShell (pwsh) : %LOCALAPPDATA% et le Bureau sont simulés dans un dossier
# temporaire ; seul le raccourci Windows (COM) et le lancement final sont remplacés par des traces.
# Usage : tests/test_installateurs_23.sh <dossier extrait du pack> <dossier du pack 2.2 (copie installée simulée)>
H=$(cd "$(dirname "$0")" && pwd)/install_harness.ps1;PK=$1;P22=$2;T=$(mktemp -d);export LOCALAPPDATA=$T/AppData;export FAKE_DESKTOP=$T/Desktop
mkdir -p $LOCALAPPDATA/ORIA $FAKE_DESKTOP
cp -r $P22 $LOCALAPPDATA/ORIA/PortraitStudio22
H22=$(cd $LOCALAPPDATA/ORIA/PortraitStudio22 && find . -type f -exec sha256sum {} + | sort | sha256sum)
ok(){ if eval "$2";then echo "PASS $1";else echo "FAIL $1";fi; }
echo "== PRO 2.3"
pwsh -NoProfile -File $H $PK/Install-ORIA-PRO.ps1 $PK 2>&1 | sed 's/^/   /'
ok "2.3 installée (pages, moteur ONNX, décors HD)" "[ -f $LOCALAPPDATA/ORIA/PortraitStudio23/web/fx-studio.js ] && [ -f $LOCALAPPDATA/ORIA/PortraitStudio23/web/models/modnet_portrait_fp16.onnx ] && [ \$(ls $LOCALAPPDATA/ORIA/PortraitStudio23/web/decors/*.jpg | wc -l) -ge 64 ]"
ok "Copie de sauvegarde de la 2.2" "ls -d $LOCALAPPDATA/ORIA/Sauvegardes/PortraitStudio22_* >/dev/null 2>&1"
ok "Dossier 2.2 intact (octet pour octet)" "[ \"\$(cd $LOCALAPPDATA/ORIA/PortraitStudio22 && find . -type f -exec sha256sum {} + | sort | sha256sum)\" = \"$H22\" ]"
ok "Même raccourci repointé vers la 2.3 (logo PRO)" "grep -q 'PortraitStudio23.Start-ORIA.cmd|.*ORIA_Studio_V12.ico' '$FAKE_DESKTOP/ORIA Portrait Studio PRO 2.1.lnk'"
ok "Lanceur 2.3 et retour 2.2 installés" "grep -q 'PRO 2.3' $LOCALAPPDATA/ORIA/PortraitStudio23/Start-ORIA.cmd && [ -f $LOCALAPPDATA/ORIA/PortraitStudio23/Revenir-a-la-2.2.cmd ] && [ -d $LOCALAPPDATA/ORIA/PortraitStudio23/Sauvegarde-2.2 ]"
echo "== Réinstallation 2.3"
pwsh -NoProfile -File $H $PK/Install-ORIA-PRO.ps1 $PK >/dev/null 2>&1
ok "Réinstallation : ancienne 2.3 mise de côté" "ls -d $LOCALAPPDATA/ORIA/Sauvegardes/PortraitStudio23_* >/dev/null 2>&1"
echo "== Retour 2.2"
pwsh -NoProfile -File $H $LOCALAPPDATA/ORIA/PortraitStudio23/Revenir-a-la-2.2.ps1 $LOCALAPPDATA/ORIA/PortraitStudio23 2>&1 | sed 's/^/   /'
ok "Raccourci de nouveau vers la 2.2, 2.3 conservée" "grep -q 'PortraitStudio22.Start-ORIA.cmd' '$FAKE_DESKTOP/ORIA Portrait Studio PRO 2.1.lnk' && [ -d $LOCALAPPDATA/ORIA/PortraitStudio23/web ]"
mv $LOCALAPPDATA/ORIA/PortraitStudio22 $T/22-moved; rm -rf $LOCALAPPDATA/ORIA/Sauvegardes/PortraitStudio22_*
pwsh -NoProfile -File $H $LOCALAPPDATA/ORIA/PortraitStudio23/Revenir-a-la-2.2.ps1 $LOCALAPPDATA/ORIA/PortraitStudio23 >/dev/null 2>&1
ok "2.2 absente et sans sauvegarde : réinstallée depuis la copie du pack" "[ -f $LOCALAPPDATA/ORIA/PortraitStudio22/Start-ORIA.cmd ]"
echo "== NOMADE 1.0 (PC vierge : aucune version ORIA)"
export LOCALAPPDATA=$T/AppData2;export FAKE_DESKTOP=$T/Desktop2;mkdir -p $LOCALAPPDATA $FAKE_DESKTOP
pwsh -NoProfile -File $H $PK/Install-ORIA-NOMADE.ps1 $PK 2>&1 | sed 's/^/   /'
N=$LOCALAPPDATA/ORIA/Nomade10
ok "NOMADE installée dans Nomade10" "[ -f $N/web/nomade.js ] && [ -f $N/Start-ORIA-NOMADE.cmd ]"
ok "Python privé extrait (python.exe, bibliothèque standard)" "[ -f $N/python/python.exe ] && [ -f $N/python/Lib/http/server.py ] && [ -f $N/python/DLLs/_socket.pyd ]"
ok "Raccourci distinct « ORIA NOMADE 1.0 » avec logo NOMADE" "grep -q 'Nomade10.Start-ORIA-NOMADE.cmd|.*ORIA_Nomade_10.ico' '$FAKE_DESKTOP/ORIA NOMADE 1.0.lnk'"
ok "Aucune version PRO touchée" "[ ! -d $LOCALAPPDATA/ORIA/PortraitStudio23 ]"
ok "Lanceur NOMADE : Python privé, édition nomade" "grep -q 'python.exe\" -I \"%~dp0bridge.py\" --nomade' $N/Start-ORIA-NOMADE.cmd"
echo "== Refus si ORIA est ouvert"
python3 -c "import http.server,threading;
class H(http.server.BaseHTTPRequestHandler):
  server_version='ORIA/2.3'
  def do_GET(s):s.send_response(200);s.end_headers()
  def log_message(*a):pass
http.server.HTTPServer(('127.0.0.1',8765),H).serve_forever()" & SRV=$!
sleep 1;OUT=$(pwsh -NoProfile -File $H $PK/Install-ORIA-PRO.ps1 $PK 2>&1);kill $SRV
ok "Installation refusée tant qu’ORIA est ouvert" "echo \"\$OUT\" | grep -q 'Ferme ORIA'"
rm -rf $T
