<#
.SYNOPSIS
  DJ.O CARICATURE STUDIO LOCAL V1 - installation automatique dans ton ComfyUI EXISTANT (Desktop ou Pinokio).
.DESCRIPTION
  Une seule manipulation : double-clic sur « INSTALLER DJ.O CARICATURE STUDIO.cmd ».
  1. Détecte ComfyUI Desktop et ComfyUI Pinokio, lit leurs chemins de modèles (y compris extra_model_paths.yaml).
  2. Repère les modèles déjà présents (FLUX dev, T5, CLIP-L, VAE, LoRA, PuLID, InsightFace, upscale) : rien n'est dupliqué.
  3. Télécharge UNIQUEMENT les fichiers manquants (budget autorisé : 7 Go), avec contrôle SHA-256.
  4. Installe les custom nodes manquants (PuLID-Flux, GGUF si nécessaire, nodes DJ.O) depuis leurs dépôts officiels.
  5. Installe les paquets Python manquants SANS modifier ceux qui existent (contraintes = versions actuelles figées :
     torch, numpy, CUDA... ne bougent pas).
  6. Crée les workflows dans « 01 - FAVORIS DJ.O\DJ.O CARICATURE STUDIO ».
  7. Écrit un rapport de diagnostic sur le Bureau.
  Ne supprime, ne déplace et ne remplace aucun modèle ni workflow existant. Ne crée pas de nouvelle installation ComfyUI.
  La politique d'exécution PowerShell n'est pas modifiée (le lanceur utilise -ExecutionPolicy Bypass pour cette fenêtre seulement).
.PARAMETER Cible
  Desktop ou Pinokio (ou le chemin d'un dossier ComfyUI) pour choisir l'installation. Par défaut : choix automatique.
.PARAMETER Simulation
  Analyse et affiche le plan sans rien télécharger ni installer.
#>
[CmdletBinding()]
param([string]$Cible = '', [switch]$Simulation, [double]$BudgetGo = 7.0)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$Pack = $PSScriptRoot
$Version = 'DJ.O CARICATURE STUDIO LOCAL V1.4'
$Date = Get-Date -Format 'yyyyMMdd-HHmm'
$Bureau = [Environment]::GetFolderPath('Desktop'); if (-not $Bureau) { $Bureau = $Pack }
$Rapport = Join-Path $Bureau ('DJ.O-CARICATURE-STUDIO-RAPPORT-' + $Date + '.txt')
$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ('djo-caricature-' + $Date)
New-Item -ItemType Directory -Force -Path $Tmp | Out-Null
$journal = New-Object System.Collections.Generic.List[string]
$erreurs = New-Object System.Collections.Generic.List[string]
$avert = New-Object System.Collections.Generic.List[string]

function J([string]$t) { $journal.Add((Get-Date -Format 'HH:mm:ss') + ' ' + $t) }
function Titre([string]$t) { Write-Host ''; Write-Host ('=== ' + $t + ' ===') -ForegroundColor Cyan; J ('=== ' + $t) }
function Bon([string]$t) { Write-Host ('  [OK] ' + $t) -ForegroundColor Green; J ('[OK] ' + $t) }
function Info([string]$t) { Write-Host ('  ' + $t); J $t }
function Alerte([string]$t) { Write-Host ('  [!] ' + $t) -ForegroundColor Yellow; J ('[!] ' + $t); $avert.Add($t) }
function Erreur([string]$t) { Write-Host ('  [ERREUR] ' + $t) -ForegroundColor Red; J ('[ERREUR] ' + $t); $erreurs.Add($t) }
function Ecrire-Rapport {
  $l = @($Version + ' - rapport du ' + (Get-Date -Format 'dd/MM/yyyy HH:mm'), '')
  if ($erreurs.Count) { $l += 'ERREURS :'; $l += ($erreurs | ForEach-Object { ' - ' + $_ }); $l += '' }
  if ($avert.Count) { $l += 'AVERTISSEMENTS :'; $l += ($avert | ForEach-Object { ' - ' + $_ }); $l += '' }
  $l += 'JOURNAL :'; $l += $journal
  [System.IO.File]::WriteAllLines($Rapport, $l, (New-Object System.Text.UTF8Encoding($true)))
}
function Arret([string]$t) {
  Erreur $t; Ecrire-Rapport
  Write-Host ''; Write-Host ('ARRÊT. Rapport : ' + $Rapport) -ForegroundColor Red
  Write-Host 'Aucun modèle ni workflow existant n''a été modifié.' -ForegroundColor Yellow
  exit 1
}
function Go([double]$o) { return [math]::Round($o / 1e9, 2) }

# Lance un programme et renvoie code + sortie, sans que les messages d'erreur arrêtent PowerShell 5.1
function Exec([string]$exe, [string[]]$arguments) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $out = & $exe @arguments 2>&1 | ForEach-Object { "$_" }; return @{ Code = $LASTEXITCODE; Texte = ($out -join "`n") } }
  finally { $ErrorActionPreference = $old }
}
function Py-Json([string]$py, [string[]]$arguments) {
  $r = Exec $py (@('-B', (Join-Path $Pack 'outils\djo_outils.py')) + $arguments)
  $m = [regex]::Match($r.Texte, '###DJO###(.*)')
  if (-not $m.Success) { J ('sortie python : ' + $r.Texte); return $null }
  return ($m.Groups[1].Value | ConvertFrom-Json)
}
function Sha256([string]$f) { return (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower() }

Write-Host ''
Write-Host $Version -ForegroundColor Magenta
Write-Host 'Installation dans ton ComfyUI existant. Rien n''est supprimé ni remplacé.' -ForegroundColor Magenta
J ($Version + ' | PowerShell ' + $PSVersionTable.PSVersion.ToString() + ' | ' + [Environment]::OSVersion.VersionString)

# =============================================================================================
Titre '1. Vérifications de base'
# =============================================================================================
$curl = Join-Path $env:SystemRoot 'System32\curl.exe'
if (-not (Test-Path -LiteralPath $curl)) { Arret 'curl.exe introuvable (fourni avec Windows 10/11).' }
Bon 'curl.exe (outil de téléchargement de Windows)'
foreach ($f in @('outils\djo_outils.py', 'ComfyUI-DJO-Caricature-Studio\__init__.py', 'ComfyUI-DJO-Caricature-Studio\deformation.py', 'ComfyUI-DJO-Caricature-Studio\traduction.py', 'photo-exemple\DJO-mets-ta-photo-ici.png')) {
  if (-not (Test-Path -LiteralPath (Join-Path $Pack $f))) { Arret ('fichier du pack manquant : ' + $f + '. Décompresse tout le ZIP avant de lancer.') }
}
Bon 'fichiers du pack complets'
try { $smi = & nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader 2>$null; if ($smi) { Bon ('GPU : ' + ($smi -join ' | ')) } } catch { Alerte 'nvidia-smi indisponible (pilote NVIDIA ?)' }

# =============================================================================================
Titre '2. Recherche de tes installations ComfyUI'
# =============================================================================================
$installs = @()
function Ajouter($type, $racine, $base, $yaml, $py) {
  if (-not $racine -or -not (Test-Path -LiteralPath (Join-Path $racine 'main.py')) -or -not (Test-Path -LiteralPath (Join-Path $racine 'comfy'))) { return }
  if (-not $py -or -not (Test-Path -LiteralPath $py)) { Alerte ($type + ' trouvé (' + $racine + ') mais son Python est introuvable : ignoré.'); return }
  foreach ($i in $script:installs) { if ($i.Racine -ieq $racine -and $i.Base -ieq $base) { return } }
  $script:installs += [pscustomobject]@{ Type = $type; Racine = $racine; Base = $base; Yaml = $yaml; Python = $py; Analyse = $null; Score = 0 }
  Bon ($type + ' : ' + $(if ($base) { $base } else { $racine }))
}
# ComfyUI Desktop : configuration dans %APPDATA%\ComfyUI, moteur dans %LOCALAPPDATA%\Programs\...\resources\ComfyUI
$cfg = Join-Path $env:APPDATA 'ComfyUI\config.json'
if (Test-Path -LiteralPath $cfg) {
  try {
    $j = Get-Content -LiteralPath $cfg -Raw -Encoding UTF8 | ConvertFrom-Json; $base = [string]$j.basePath
    $coeur = $null
    foreach ($d in @((Join-Path $env:LOCALAPPDATA 'Programs'), $env:ProgramFiles)) {
      if (-not $d -or -not (Test-Path -LiteralPath $d)) { continue }
      $c = Get-ChildItem -LiteralPath $d -Directory -ErrorAction SilentlyContinue | ForEach-Object { Join-Path $_.FullName 'resources\ComfyUI' } | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'main.py') } | Select-Object -First 1
      if ($c) { $coeur = $c; break }
    }
    $yaml = Join-Path $env:APPDATA 'ComfyUI\extra_models_config.yaml'; if (-not (Test-Path -LiteralPath $yaml)) { $yaml = $null }
    Ajouter 'ComfyUI Desktop' $coeur $base $yaml (Join-Path $base '.venv\Scripts\python.exe')
  } catch { Alerte ('configuration ComfyUI Desktop illisible : ' + $_.Exception.Message) }
}
# ComfyUI Pinokio (chemin connu, puis emplacements habituels)
$pins = @('C:\IA\Pinokio', (Join-Path $env:USERPROFILE 'pinokio'), 'C:\pinokio', 'D:\pinokio', 'F:\pinokio', 'F:\IA\Pinokio', 'D:\IA\Pinokio')
foreach ($p in $pins) {
  if (-not $p) { continue }; $api = $p.TrimEnd('\') + '\api'
  try { if (-not (Test-Path -LiteralPath $api -ErrorAction Stop)) { continue } } catch { continue }
  foreach ($d in Get-ChildItem -LiteralPath $api -Directory -ErrorAction SilentlyContinue) {
    $app = Join-Path $d.FullName 'app'
    if (Test-Path -LiteralPath (Join-Path $app 'main.py')) {
      $py = @((Join-Path $app 'env\Scripts\python.exe'), (Join-Path $d.FullName 'env\Scripts\python.exe'), (Join-Path $app 'venv\Scripts\python.exe'), (Join-Path $app '.venv\Scripts\python.exe')) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
      Ajouter 'ComfyUI Pinokio' $app $null $null $py
    }
  }
}
# Dossier précis donné en paramètre
if ($Cible -and (Test-Path -LiteralPath $Cible)) {
  $py = @((Join-Path $Cible 'venv\Scripts\python.exe'), (Join-Path $Cible '.venv\Scripts\python.exe'), (Join-Path $Cible 'env\Scripts\python.exe'), (Join-Path (Split-Path $Cible -Parent) 'python_embeded\python.exe')) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  Ajouter 'ComfyUI (dossier choisi)' $Cible $null $null $py
}
if ($installs.Count -eq 0) { Arret 'aucune installation ComfyUI utilisable trouvée. Le script ne crée pas de nouvelle installation.' }

# =============================================================================================
Titre '3. Modèles déjà présents (vus par ComfyUI)'
# =============================================================================================
foreach ($i in $installs) {
  $a = @('analyse', '--racine', $i.Racine); if ($i.Base) { $a += @('--base', $i.Base) }; if ($i.Yaml) { $a += @('--yaml', $i.Yaml) }
  $res = Py-Json $i.Python $a
  if (-not $res) { Alerte ($i.Type + ' : analyse impossible (voir le rapport)'); continue }
  $i.Analyse = $res
  $s = 0; if ($res.bases_trouvees.Count -gt 0) { $s += 100 }
  $wfdir = Join-Path $res.utilisateur 'default\workflows\01 - FAVORIS DJ.O'; if (Test-Path -LiteralPath $wfdir) { $s += 5 }
  if ($i.Type -like '*Pinokio*') { $s += 1 }
  $s -= [math]::Min(50, [int]($res.total_octets / 1e9))
  $i.Score = $s
  Info ('- ' + $i.Type + ' (Python ' + $res.python + ', torch ' + $res.paquets.torch + ', numpy ' + $res.paquets.numpy + ')')
  if ($res.bases_trouvees.Count) { Info ('    FLUX dev trouvé : ' + (($res.bases_trouvees | Select-Object -First 3 | ForEach-Object { $_.nom + ' (' + $_.taille_go + ' Go)' }) -join ' ; ')) } else { Info '    FLUX dev : aucun' }
  Info ('    à télécharger : ' + $res.telechargements.Count + ' fichier(s), ' + (Go $res.total_octets) + ' Go')
}
$valides = @($installs | Where-Object { $_.Analyse })
if ($valides.Count -eq 0) { Arret 'aucune installation n''a pu être analysée.' }
$cibleI = $null
if ($Cible -match '^(?i)desktop$') { $cibleI = $valides | Where-Object { $_.Type -like '*Desktop*' } | Select-Object -First 1 }
elseif ($Cible -match '^(?i)pinokio$') { $cibleI = $valides | Where-Object { $_.Type -like '*Pinokio*' } | Select-Object -First 1 }
elseif ($Cible) { $cibleI = $valides | Where-Object { $_.Racine -ieq $Cible } | Select-Object -First 1 }
if (-not $cibleI) { $cibleI = $valides | Sort-Object Score -Descending | Select-Object -First 1 }
$A = $cibleI.Analyse; $py = $cibleI.Python
Bon ('installation choisie : ' + $cibleI.Type + ' -> ' + $(if ($cibleI.Base) { $cibleI.Base } else { $cibleI.Racine }))
if ($valides.Count -gt 1) { Info '  (pour choisir l''autre : relance avec -Cible Desktop ou -Cible Pinokio)' }
$C = $A.choix
Info ('  modèle FLUX : ' + $C.base.nom + ' [' + $C.base.type + ']')
if ($C.t5) { Info ('  encodeurs : ' + $C.clip_l.nom + ' + ' + $C.t5.nom + ' | VAE : ' + $C.vae.nom) }

# Torch et carte RTX 50 (Blackwell, sm_120 : CUDA 12.8 minimum)
$tv = [string]$A.paquets.torch
if ($tv -match '\+cu(\d+)') { if ([int]$Matches[1] -lt 128) { Alerte ('torch ' + $tv + ' : une RTX 5070 demande CUDA 12.8 (cu128) ou plus. Si ComfyUI fonctionne déjà sur ton GPU, ignore ce message ; le script ne modifie pas torch.') } }

# LoRA déjà présents : vérification par empreinte SHA-256
$plan = New-Object System.Collections.Generic.List[object]
foreach ($t in $A.telechargements) { $plan.Add($t) }
foreach ($cle in @('lora_couleur', 'lora_nb')) {
  $l = $C.$cle
  if ($l.verifier_sha) {
    $ok = $null
    foreach ($cand in $l.candidats) { Info ('  contrôle SHA-256 : ' + $cand.chemin); if ((Sha256 $cand.chemin) -eq $l.verifier_sha) { $ok = $cand.chemin; $l.nom = $cand.nom; break } }
    if ($ok) { Bon ('LoRA déjà présent : ' + $l.nom) }
    else {
      $f = if ($cle -eq 'lora_couleur') { @{ n = 'caricature.safetensors'; u = 'https://huggingface.co/TheAwakenOne/caricature/resolve/main/caricature.safetensors'; t = 18213812 } } else { @{ n = 'caricature-flux.safetensors'; u = 'https://huggingface.co/den123/Caricature-flux/resolve/main/caricature-flux.safetensors'; t = 612747216 } }
      $dest = Join-Path (Join-Path $A.models_dir 'loras\DJO-Caricature') $f.n
      $plan.Add([pscustomobject]@{ cle = $cle; nom = $f.n; url = $f.u; taille = $f.t; sha256 = $l.verifier_sha; destination = $dest })
      $l.nom = 'DJO-Caricature\' + $f.n
      Info ('  fichier de même taille mais différent : le LoRA officiel sera ajouté dans loras\DJO-Caricature')
    }
  }
}
$total = 0; foreach ($t in $plan) { $total += [double]$t.taille }

# =============================================================================================
Titre '4. Plan de téléchargement'
# =============================================================================================
if ($plan.Count -eq 0) { Bon 'tout est déjà présent : aucun téléchargement' }
foreach ($t in $plan) { Info ('- ' + $t.nom + ' (' + [math]::Round($t.taille / 1e6) + ' Mo) -> ' + $t.destination) }
Info ('TOTAL : ' + (Go $total) + ' Go (budget autorisé : ' + $BudgetGo + ' Go)')
if ($Simulation) { Ecrire-Rapport; Write-Host ''; Write-Host ('SIMULATION terminée : rien n''a été téléchargé ni installé. Rapport : ' + $Rapport) -ForegroundColor Yellow; exit 0 }
if ($total -gt $BudgetGo * 1e9) {
  Alerte ('Les téléchargements dépassent le budget de ' + $BudgetGo + ' Go (aucun FLUX dev compatible trouvé ?).')
  $rep = Read-Host 'Tape OUI (en majuscules) pour accepter ce dépassement, ou Entrée pour arrêter'
  if ($rep -cne 'OUI') { Arret 'dépassement du budget refusé : rien n''a été téléchargé.' }
}
# Espace disque
$parDisque = @{}; foreach ($t in $plan) { $q = [System.IO.Path]::GetPathRoot($t.destination); $parDisque[$q] = [double]$parDisque[$q] + [double]$t.taille }
foreach ($q in $parDisque.Keys) {
  try { $libre = (New-Object System.IO.DriveInfo($q)).AvailableFreeSpace; if ($libre -lt $parDisque[$q] + 2e9) { Arret ('espace insuffisant sur ' + $q + ' : ' + (Go $libre) + ' Go libres, ' + (Go ($parDisque[$q] + 2e9)) + ' Go nécessaires.') } } catch {}
}

# ComfyUI doit être fermé pendant l'installation des paquets Python
$envRoot = Split-Path (Split-Path $py -Parent) -Parent
function ComfyOuvert { return @(Get-Process -ErrorAction SilentlyContinue | Where-Object { ($_.Path -and $_.Path.StartsWith($envRoot, [StringComparison]::OrdinalIgnoreCase)) -or $_.ProcessName -eq 'ComfyUI' }) }
while ((ComfyOuvert).Count -gt 0) {
  Alerte 'ComfyUI est ouvert : ferme-le (fenêtre ComfyUI ou Pinokio > Stop), puis appuie sur Entrée.'
  $null = Read-Host 'Entrée quand ComfyUI est fermé'
}

# =============================================================================================
Titre '5. Téléchargements (contrôle SHA-256)'
# =============================================================================================
$n = 0
foreach ($t in $plan) {
  $n++
  $dest = [string]$t.destination; $dir = Split-Path $dest -Parent
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  if ((Test-Path -LiteralPath $dest) -and (Get-Item -LiteralPath $dest).Length -eq [int64]$t.taille -and (Sha256 $dest) -eq $t.sha256) { Bon ('déjà présent : ' + $t.nom); continue }
  if (Test-Path -LiteralPath $dest) {
    # un fichier à toi porte déjà ce nom : il n'est ni remplacé ni déplacé, le fichier officiel prend un autre nom
    $leaf = 'DJO-' + (Split-Path $dest -Leaf); $dest = Join-Path $dir $leaf
    Alerte ('un fichier différent porte déjà le nom ' + $t.nom + ' : il est conservé, le fichier officiel sera ' + $leaf)
    if ($C.PSObject.Properties[$t.cle] -and $C.($t.cle).nom) { $ancien = [string]$C.($t.cle).nom; $C.($t.cle).nom = $ancien.Substring(0, $ancien.Length - $t.nom.Length) + $leaf }
    if ((Test-Path -LiteralPath $dest) -and (Get-Item -LiteralPath $dest).Length -eq [int64]$t.taille -and (Sha256 $dest) -eq $t.sha256) { Bon ('déjà présent : ' + $leaf); continue }
    if (Test-Path -LiteralPath $dest) { Arret ('les noms ' + $t.nom + ' et ' + $leaf + ' sont déjà pris par d''autres fichiers dans ' + $dir + '. Renomme l''un d''eux puis relance.') }
  }
  $part = $dest + '.part'
  Write-Host ('  [' + $n + '/' + $plan.Count + '] ' + $t.nom + ' (' + [math]::Round($t.taille / 1e6) + ' Mo)') -ForegroundColor White
  $ok = $false
  for ($essai = 1; $essai -le 3 -and -not $ok; $essai++) {
    $p = Start-Process -FilePath $curl -ArgumentList @('-L', '--fail', '--retry', '5', '--retry-delay', '5', '-C', '-', '--progress-bar', '-o', ('"' + $part + '"'), ('"' + $t.url + '"')) -NoNewWindow -Wait -PassThru
    if ((Test-Path -LiteralPath $part) -and (Get-Item -LiteralPath $part).Length -eq [int64]$t.taille) {
      if ((Sha256 $part) -eq $t.sha256) { $ok = $true } else { Alerte ('empreinte incorrecte, nouveau téléchargement : ' + $t.nom); Remove-Item -LiteralPath $part -Force }
    } elseif ($p.ExitCode -ne 0) { Alerte ('interruption (code ' + $p.ExitCode + '), reprise...') }
  }
  if (-not $ok) { Arret ('téléchargement impossible : ' + $t.url + '. Relance le script : il reprendra où il s''est arrêté.') }
  Move-Item -LiteralPath $part -Destination $dest
  Bon ($t.nom + ' vérifié (SHA-256)')
}

# =============================================================================================
Titre '6. Custom nodes'
# =============================================================================================
$cn = [string]@($A.custom_nodes)[0]
New-Item -ItemType Directory -Force -Path $cn | Out-Null
function Noeud-Existe([string]$motif) {
  foreach ($d in @($A.custom_nodes)) { if (-not (Test-Path -LiteralPath $d)) { continue }
    foreach ($x in Get-ChildItem -LiteralPath $d -Directory -ErrorAction SilentlyContinue) { if ($x.Name -notmatch '\.disabled$' -and $x.Name -match $motif) { return $x.FullName } } }
  return $null
}
function Installer-Zip([string]$nom, [string]$depot, [string]$commit) {
  $dest = Join-Path $cn $nom
  if (Test-Path -LiteralPath $dest) { Bon ($nom + ' déjà présent'); return $dest }
  $zip = Join-Path $Tmp ($nom + '.zip')
  $p = Start-Process -FilePath $curl -ArgumentList @('-L', '--fail', '--retry', '5', '-s', '-o', ('"' + $zip + '"'), ('https://codeload.github.com/' + $depot + '/zip/' + $commit)) -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $zip)) { Arret ('téléchargement du node impossible : ' + $depot) }
  $ext = Join-Path $Tmp ($nom + '-ext'); Expand-Archive -LiteralPath $zip -DestinationPath $ext -Force
  $src = Get-ChildItem -LiteralPath $ext -Directory | Select-Object -First 1
  Move-Item -LiteralPath $src.FullName -Destination $dest
  Bon ($nom + ' installé (github.com/' + $depot + ', version ' + $commit.Substring(0, 7) + ')')
  return $dest
}
# PuLID-Flux : on garde une version déjà installée (même nom de node « ApplyPulidFlux »)
$variante = 'll'
$pul = Noeud-Existe '(?i)pulid.*flux|flux.*pulid'
if ($pul) {
  $code = ''; Get-ChildItem -LiteralPath $pul -Filter '*.py' -File -ErrorAction SilentlyContinue | ForEach-Object { $code += [System.IO.File]::ReadAllText($_.FullName) }
  if ($code -match '"fusion"') { $variante = 'enhanced' }
  if ($code -notmatch 'ApplyPulidFlux') { $pul = $null }
}
if ($pul) { Bon ('PuLID-Flux déjà installé, conservé : ' + (Split-Path $pul -Leaf) + ' (variante ' + $variante + ')') }
else { $pul = Installer-Zip 'ComfyUI_PuLID_Flux_ll' 'lldacing/ComfyUI_PuLID_Flux_ll' '7c7362b806c2c0f4bde8742ada9e7cb05b44d249' }
# Compatibilité avec les ComfyUI récents (nouveau paramètre « timestep_zero_index » envoyé à FLUX) :
# sans ce correctif, la génération s'arrête avec « pulid_forward_orig() got an unexpected keyword argument ».
$cp = Py-Json $py @('corriger-pulid', '--dossier', $pul)
if (-not $cp) { Erreur 'correctif de compatibilité PuLID impossible (voir le rapport)' }
else {
  foreach ($f in $cp.corriges) { Bon ('PuLID-Flux rendu compatible avec ton ComfyUI : ' + (Split-Path $f -Leaf) + ' (original : ' + (Split-Path $f -Leaf) + '.djo-sauvegarde)') }
  if ($cp.deja_ok.Count -gt 0 -and $cp.corriges.Count -eq 0) { Bon 'PuLID-Flux déjà compatible avec ton ComfyUI' }
  foreach ($e in $cp.erreurs) { Erreur ('correctif PuLID : ' + $e) }
  if ($cp.corriges.Count -eq 0 -and $cp.deja_ok.Count -eq 0) { Alerte 'fonction FLUX de PuLID introuvable : correctif non appliqué' }
}
$besoinGguf = ($C.base.type -eq 'gguf') -or ($C.t5 -and $C.t5.gguf)
$gg = $null
if ($besoinGguf) {
  $gg = Noeud-Existe '(?i)gguf'
  if ($gg) { Bon ('GGUF déjà installé : ' + (Split-Path $gg -Leaf)) } else { $gg = Installer-Zip 'ComfyUI-GGUF' 'city96/ComfyUI-GGUF' '6ea2651e7df66d7585f6ffee804b20e92fb38b8a' }
}
# Nodes DJ.O (copiés depuis le pack ; mis à jour s'ils viennent d'une version précédente du pack)
$djo = Join-Path $cn 'ComfyUI-DJO-Caricature-Studio'
New-Item -ItemType Directory -Force -Path $djo | Out-Null
Get-ChildItem -LiteralPath (Join-Path $Pack 'ComfyUI-DJO-Caricature-Studio') -Filter '*.py' -File | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $djo $_.Name) -Force }
Bon 'nodes DJ.O Caricature Studio installés'

# =============================================================================================
Titre '7. Paquets Python (sans modifier les versions existantes)'
# =============================================================================================
$pipMode = $null
$r = Exec $py @('-m', 'pip', '--version')
if ($r.Code -eq 0) { $pipMode = 'pip'; Bon ('pip : ' + ($r.Texte -split "`n")[0]) }
else {
  $uvExe = @((Join-Path $env:LOCALAPPDATA 'Programs\@comfyorgcomfyui-electron\resources\uv\win\uv.exe'), (Join-Path $env:LOCALAPPDATA 'Programs\ComfyUI\resources\uv\win\uv.exe')) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  if (-not $uvExe) { $u = Get-ChildItem -LiteralPath (Join-Path $env:LOCALAPPDATA 'Programs') -Recurse -Depth 6 -Filter 'uv.exe' -ErrorAction SilentlyContinue | Select-Object -First 1; if ($u) { $uvExe = $u.FullName } }
  if (-not $uvExe) { $u = Get-Command uv.exe -ErrorAction SilentlyContinue | Select-Object -First 1; if ($u) { $uvExe = $u.Source } }
  if ($uvExe) { $pipMode = 'uv'; Bon ('uv (gestionnaire de paquets de ComfyUI Desktop) : ' + $uvExe) }
  else { $r = Exec $py @('-m', 'ensurepip'); if ($r.Code -eq 0) { $pipMode = 'pip'; Bon 'pip ajouté à l''environnement (ensurepip)' } else { Arret 'ni pip ni uv disponibles pour le Python de ComfyUI.' } }
}
function Pip-Freeze { if ($pipMode -eq 'pip') { return (Exec $py @('-m', 'pip', 'list', '--format=freeze', '--disable-pip-version-check')).Texte } else { return (Exec $uvExe @('pip', 'freeze', '--python', $py)).Texte } }
function Pip-Install([string[]]$paquets, [switch]$SansDeps) {
  $freeze = Pip-Freeze
  $cons = Join-Path $Tmp 'contraintes.txt'
  $lignes = @($freeze -split "`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ -match '^[A-Za-z0-9_.\-]+==[^\s]+$' })
  [System.IO.File]::WriteAllLines($cons, $lignes, (New-Object System.Text.UTF8Encoding($false)))
  $a = @(); if ($SansDeps) { $a += '--no-deps' }
  if ($pipMode -eq 'pip') { $res = Exec $py (@('-m', 'pip', 'install', '--disable-pip-version-check', '--no-warn-script-location', '-c', $cons) + $a + $paquets) }
  else { $res = Exec $uvExe (@('pip', 'install', '--python', $py, '-c', $cons) + $a + $paquets) }
  J ($res.Texte)
  if ($res.Code -ne 0) { Erreur ('installation impossible sans modifier tes paquets actuels : ' + ($paquets -join ' ') + "`n" + (($res.Texte -split "`n") | Select-Object -Last 6 | Out-String)); return $false }
  Bon ('installé : ' + ($paquets -join ', ') + $(if ($SansDeps) { ' (sans dépendances)' } else { '' })); return $true
}
$modules = 'cv2,einops,onnxruntime,insightface.app,insightface.utils.face_align,facexlib.detection,facexlib.parsing,facexlib.utils.misc,facenet_pytorch,timm,ftfy,skimage,onnx,sentencepiece,transformers'
if ($besoinGguf) { $modules += ',gguf' }
$whl = @{ cp39 = 'dd688a1a83a0977bff59d7d21a6fb07ccba59bcc189f27a3ee62510562eef3ef'; cp310 = '47aa0571b2aadd8545d4bc7615dfbc374c10180c283b7ac65058fcb41ed4df86'; cp311 = 'ea9b96de0f3cada1c031e3c566d2dfcb2ff45b0b7cca88e27f583ed9ef386561'; cp312 = '4e58a504433ba5a500d48328689e7d6c69873165653ded7553ce804beb8723db'; cp313 = '7aa0ce24bc76a31d48b22f5ced38f344a857bc7d6a56071e4f23ab033a638f1c' }
$correspondance = @{ einops = 'einops'; onnxruntime = 'onnxruntime'; facexlib = '!facexlib'; facenet_pytorch = '!facenet-pytorch'; timm = 'timm'; ftfy = 'ftfy'; skimage = 'scikit-image'; onnx = 'onnx'; filterpy = 'filterpy'; numba = 'numba'; gguf = 'gguf'; scipy = 'scipy'; matplotlib = 'matplotlib'; sklearn = 'scikit-learn'; yaml = 'PyYAML'; tqdm = 'tqdm'; requests = 'requests'; easydict = 'easydict'; prettytable = 'prettytable'; sentencepiece = 'sentencepiece'; transformers = 'transformers'; PIL = 'Pillow' }
$deja = @{}; $patch = $false
for ($tour = 1; $tour -le 10; $tour++) {
  $t = Py-Json $py @('imports', '--modules', $modules)
  if (-not $t) { Arret 'test des imports Python impossible.' }
  $manques = @(); $autres = @()
  foreach ($p in $t.PSObject.Properties) { if ($p.Value -ne 'ok') { if ($p.Value -like 'manque:*') { $manques += $p.Value.Substring(7).Split('.')[0] } else { $autres += ($p.Name + ' -> ' + $p.Value) } } }
  if ($manques.Count -eq 0 -and $autres.Count -eq 0) { Bon 'toutes les dépendances Python des nodes sont présentes'; break }
  $progres = $false
  foreach ($m in ($manques | Select-Object -Unique)) {
    if ($deja.ContainsKey($m)) { continue }; $deja[$m] = 1
    if ($m -eq 'insightface') {
      $cp = [string]$A.cp
      if ($whl.ContainsKey($cp)) {
        $nomw = 'insightface-0.7.3-' + $cp + '-' + $cp + '-win_amd64.whl'; $fw = Join-Path $Tmp $nomw
        $p = Start-Process -FilePath $curl -ArgumentList @('-L', '--fail', '--retry', '5', '-s', '-o', ('"' + $fw + '"'), ('https://raw.githubusercontent.com/Gourieff/Assets/main/Insightface/' + $nomw)) -NoNewWindow -Wait -PassThru
        if ($p.ExitCode -ne 0 -or (Sha256 $fw) -ne $whl[$cp]) { Arret ('roue insightface introuvable ou altérée : ' + $nomw) }
        if (Pip-Install @($fw) -SansDeps) { $progres = $true }
      } else { if (Pip-Install @('insightface==0.7.3')) { $progres = $true } }
    }
    elseif ($m -eq 'albumentations') { $deja.Remove($m) }  # traité par le correctif ci-dessous
    elseif ($m -eq 'cv2') { if (Pip-Install @('opencv-python-headless')) { $progres = $true } }
    elseif ($correspondance.ContainsKey($m)) {
      $pk = $correspondance[$m]
      if ($pk.StartsWith('!')) { if (Pip-Install @($pk.Substring(1)) -SansDeps) { $progres = $true } } else { if (Pip-Install @($pk)) { $progres = $true } }
    } else { if (Pip-Install @($m)) { $progres = $true } }
  }
  # insightface 0.7.3 importe un module de masques facultatif (albumentations + face3d compilé pour numpy 1.x) :
  # PuLID n'en a pas besoin. Correctif minimal de insightface/app/__init__.py (copie de sauvegarde conservée).
  $ins = $t.'insightface.app'
  if (-not $patch -and $ins -ne 'ok' -and ($ins -match 'albumentations|numpy|multiarray|_ARRAY_API|face3d|mesh_core')) {
    $loc = (Exec $py @('-B', '-c', 'import importlib.util,os;print(os.path.dirname(importlib.util.find_spec(''insightface'').origin))')).Texte.Trim()
    $f = Join-Path $loc 'app\__init__.py'
    if (Test-Path -LiteralPath $f) {
      $txt = [System.IO.File]::ReadAllText($f)
      if ($txt -match 'from \.mask_renderer import \*' -and $txt -notmatch 'DJ\.O') {
        Copy-Item -LiteralPath $f -Destination ($f + '.djo-sauvegarde') -Force
        $nouv = $txt.Replace('from .mask_renderer import *', "try:`n    from .mask_renderer import *  # DJ.O : module facultatif (albumentations / face3d numpy 1.x)`nexcept Exception as _djo_e:`n    print('[insightface] mask_renderer desactive :', _djo_e)")
        [System.IO.File]::WriteAllText($f, $nouv, (New-Object System.Text.UTF8Encoding($false)))
        Bon 'insightface : module de masques facultatif neutralisé (sauvegarde : app\__init__.py.djo-sauvegarde)'
        $patch = $true; $progres = $true
      }
    }
  }
  if (-not $progres) {
    foreach ($x in $autres) { Erreur ('import : ' + $x) }
    foreach ($m in $manques) { Erreur ('module toujours manquant : ' + $m) }
    break
  }
}

# =============================================================================================
Titre '8. Workflows'
# =============================================================================================
$choixF = Join-Path $Tmp 'choix.json'
[System.IO.File]::WriteAllText($choixF, ($C | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
$wfDest = Join-Path $A.utilisateur 'default\workflows\01 - FAVORIS DJ.O\DJ.O CARICATURE STUDIO'
New-Item -ItemType Directory -Force -Path $wfDest | Out-Null
$genDir = Join-Path $Tmp 'workflows'
$res = Py-Json $py @('workflows', '--choix', $choixF, '--dest', $genDir, '--pulid', $variante)
if (-not $res) { Arret 'génération des workflows impossible.' }
foreach ($w in @('DJ.O CARICATURE STUDIO - COULEUR.json', 'DJ.O CARICATURE STUDIO - NOIR ET BLANC.json')) {
  $neuf = Join-Path $genDir $w; $f = Join-Path $wfDest $w
  if (Test-Path -LiteralPath $f) {
    if ((Sha256 $f) -eq (Sha256 $neuf)) { Bon ('workflow déjà à jour : ' + $f); continue }
    # tu l'as peut-être modifié : l'ancienne version est gardée
    $sv = Join-Path $wfDest '_sauvegardes'; New-Item -ItemType Directory -Force -Path $sv | Out-Null
    Copy-Item -LiteralPath $f -Destination (Join-Path $sv ($w.Replace('.json', ' ' + $Date + '.json'))); Info ('ancienne version gardée dans _sauvegardes : ' + $w)
  }
  Copy-Item -LiteralPath $neuf -Destination $f -Force
  Bon ('workflow : ' + $f)
}
$entree = [string]$A.entree; New-Item -ItemType Directory -Force -Path $entree | Out-Null
$ph = Join-Path $entree 'DJO-mets-ta-photo-ici.png'
if (-not (Test-Path -LiteralPath $ph)) { Copy-Item -LiteralPath (Join-Path $Pack 'photo-exemple\DJO-mets-ta-photo-ici.png') -Destination $ph }
New-Item -ItemType Directory -Force -Path (Join-Path $A.sortie 'DJO Caricatures') | Out-Null
Bon ('résultats : ' + (Join-Path $A.sortie 'DJO Caricatures'))

# =============================================================================================
Titre '9. Bilan'
# =============================================================================================
Remove-Item -LiteralPath $Tmp -Recurse -Force -ErrorAction SilentlyContinue
Ecrire-Rapport
Write-Host ''
if ($erreurs.Count) {
  Write-Host ('INSTALLATION INCOMPLÈTE : ' + $erreurs.Count + ' erreur(s). Envoie-moi le rapport : ' + $Rapport) -ForegroundColor Red
} else {
  Write-Host 'INSTALLATION TERMINÉE.' -ForegroundColor Green
  Write-Host ('1. Lance ' + $cibleI.Type + '.') -ForegroundColor Green
  Write-Host '2. Menu Workflows (barre de gauche) > 01 - FAVORIS DJ.O > DJ.O CARICATURE STUDIO > COULEUR ou NOIR ET BLANC.' -ForegroundColor Green
  Write-Host '3. Choisis ta photo dans « TA PHOTO », règle le style, puis Run.' -ForegroundColor Green
}
Write-Host ('Rapport : ' + $Rapport)
