<#
.SYNOPSIS
  ORIA FUN STUDIO - déploie ORIA PRO 3.4 et ORIA EASY 4.3 sur tes projets Cloudflare Pages EXISTANTS (oria-pro, oria-easy).

.DESCRIPTION
  - Compatible Windows 11 (Windows PowerShell 5.1 et PowerShell 7). Utilise npx.cmd (Node.js 22 LTS ou plus récent).
  - Ne modifie PAS la politique d'exécution de Windows. Lancement conseillé (vaut pour cette fenêtre seulement) :
      powershell -NoProfile -ExecutionPolicy Bypass -File .\DEPLOYER-ORIA.ps1
  - Ne crée aucun projet, n'active aucun service payant, ne demande aucune clé API :
    la connexion à Cloudflare se fait dans ton navigateur (wrangler login).
  - Vérifie les fichiers (SHA256SUMS), l'absence de clé ou de jeton, la connexion et l'existence des projets,
    puis attend que tu tapes OUI avant de publier.

.PARAMETER Cible
  LES-DEUX (par défaut), PRO ou EASY.
.PARAMETER Retour
  Republie la sauvegarde de la version actuellement en ligne (ORIA PRO 3.1 + ORIA EASY 4.0).
.PARAMETER Simulation
  Fait toutes les vérifications sans rien publier.
.PARAMETER Raccourcis
  Crée seulement des raccourcis ORIA PRO et ORIA EASY (avec les logos officiels) sur le bureau. Ne publie rien.
#>
[CmdletBinding()]
param(
  [ValidateSet('LES-DEUX', 'PRO', 'EASY')][string]$Cible = 'LES-DEUX',
  [switch]$Retour,
  [switch]$Simulation,
  [switch]$Raccourcis
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$Racine = Split-Path -Parent $PSScriptRoot  # le script est dans « outils » ; les dossiers du pack sont au-dessus
$Wrangler = 'wrangler@4'
$Apps = [ordered]@{
  PRO  = @{ Nom = 'ORIA PRO';  Projet = 'oria-pro';  Url = 'https://oria-pro.pages.dev/';  Site = @('01 - ORIA PRO 3.4', 'site');  Sauvegarde = @('08 - Sources et sauvegardes', 'sauvegarde-PRO-3.1-EASY-4.0', 'oria-pro');  Page = '';      Marque = 'data-edition="pro"';  Version = 'PRO 3.4' }
  EASY = @{ Nom = 'ORIA EASY'; Projet = 'oria-easy'; Url = 'https://oria-easy.pages.dev/'; Site = @('02 - ORIA EASY 4.3', 'site'); Sauvegarde = @('08 - Sources et sauvegardes', 'sauvegarde-PRO-3.1-EASY-4.0', 'oria-easy'); Page = 'easy/'; Marque = 'data-edition="easy"'; Version = 'EASY 4.3' }
}

# Chemin sous la racine du pack, quel que soit le séparateur du système
function Chemin([string[]]$Parties) { $c = $Racine; foreach ($x in $Parties) { $c = Join-Path $c $x }; return $c }
function Titre([string]$t) { Write-Host ''; Write-Host ('=== ' + $t + ' ===') -ForegroundColor Cyan }
function Bon([string]$t) { Write-Host ('  [OK] ' + $t) -ForegroundColor Green }
function Info([string]$t) { Write-Host ('  ' + $t) }
function Arret([string]$t) {
  Write-Host ''
  Write-Host ('ARRÊT : ' + $t) -ForegroundColor Red
  Write-Host 'Rien n''a été publié par cette étape.' -ForegroundColor Yellow
  exit 1
}

# Lance npx.cmd sans que les messages d'erreur de Node arrêtent PowerShell 5.1 ; renvoie sortie et code.
function Invoke-Npx([string[]]$Arguments, [switch]$Capture) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try {
    if ($Capture) {
      $out = & npx.cmd --yes $Wrangler @Arguments 2>&1 | ForEach-Object { "$_" }
      return @{ Code = $LASTEXITCODE; Texte = ($out -join "`n") }
    }
    # Dans la console même (questions interactives de wrangler possibles : connexion, choix du compte)
    $ligne = (@('--yes', $Wrangler) + $Arguments | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }) -join ' '
    $proc = Start-Process -FilePath 'npx.cmd' -ArgumentList $ligne -NoNewWindow -Wait -PassThru
    return @{ Code = $proc.ExitCode; Texte = '' }
  } finally { $ErrorActionPreference = $old }
}

# ---------------------------------------------------------------------------------------------
# Raccourcis du bureau (aucune publication)
# ---------------------------------------------------------------------------------------------
if ($Raccourcis) {
  Titre 'Raccourcis ORIA sur le bureau'
  $dest = Join-Path $env:LOCALAPPDATA 'ORIA'
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  $bureau = [Environment]::GetFolderPath('Desktop')
  foreach ($k in @('PRO', 'EASY')) {
    $a = $Apps[$k]
    $ico = Chemin @('03 - Windows', ($a.Projet + '.ico'))
    if (-not (Test-Path -LiteralPath $ico)) { Arret ('icône introuvable : ' + $ico) }
    $icoDest = Join-Path $dest ($a.Projet + '.ico')
    Copy-Item -LiteralPath $ico -Destination $icoDest -Force
    $lien = Join-Path $bureau ($a.Nom + '.url')
    $contenu = "[InternetShortcut]`r`nURL=" + $a.Url + "`r`nIconFile=" + $icoDest + "`r`nIconIndex=0`r`n"
    [System.IO.File]::WriteAllText($lien, $contenu, (New-Object System.Text.UTF8Encoding($false)))
    Bon ($a.Nom + ' -> ' + $lien)
  }
  Info 'Conseil : installer ORIA depuis Edge ou Chrome (menu > Applications > Installer) donne une vraie fenêtre d''application.'
  exit 0
}

$quoi = 'ORIA PRO 3.4 + ORIA EASY 4.3 (ORIA FUN STUDIO)'
if ($Retour) { $quoi = 'RETOUR à ORIA PRO 3.1 + ORIA EASY 4.0' }
Write-Host ''
Write-Host ('ORIA - déploiement sur Cloudflare Pages : ' + $quoi + ' (' + $Cible + ')') -ForegroundColor Magenta
if ($Simulation) { Write-Host 'MODE SIMULATION : aucune publication.' -ForegroundColor Yellow }

$cibles = @('PRO', 'EASY')
if ($Cible -ne 'LES-DEUX') { $cibles = @($Cible) }

# ---------------------------------------------------------------------------------------------
Titre '1. Windows et Node.js'
# ---------------------------------------------------------------------------------------------
Info ('PowerShell ' + $PSVersionTable.PSVersion.ToString())
$node = Get-Command node.exe -ErrorAction SilentlyContinue
$npx = Get-Command npx.cmd -ErrorAction SilentlyContinue
if (-not $node -or -not $npx) {
  Arret 'Node.js est introuvable. Installe la version LTS depuis https://nodejs.org (bouton LTS), ferme puis rouvre cette fenêtre et relance le script.'
}
$nv = (& node.exe --version) -replace '^v', ''
$p = $nv.Split('.')
if ([int]$p[0] -lt 22 -or ([int]$p[0] -eq 22 -and [int]$p[1] -lt 19)) {
  Arret ('Node.js ' + $nv + ' est trop ancien : wrangler 4 demande Node.js 22.19 ou plus récent. Installe la version LTS depuis https://nodejs.org.')
}
Bon ('Node.js ' + $nv + ' et npx.cmd trouvés')

# ---------------------------------------------------------------------------------------------
Titre '2. Fichiers du pack'
# ---------------------------------------------------------------------------------------------
$dossiers = @{}
foreach ($k in $cibles) {
  $parts = $Apps[$k].Site
  if ($Retour) { $parts = $Apps[$k].Sauvegarde }
  $rel = $parts -join '/'
  $d = Chemin $parts
  $index = Join-Path $d 'index.html'
  if (-not (Test-Path -LiteralPath $index)) { Arret ('dossier incomplet : ' + $d + ' (index.html manquant). Décompresse tout le ZIP avant de lancer le script.') }
  $dossiers[$k] = $d
  Bon ($Apps[$k].Nom + ' : ' + $rel)
}

# Intégrité : SHA256SUMS.txt (à la racine du pack)
$sums = Join-Path $Racine 'SHA256SUMS.txt'
if (-not (Test-Path -LiteralPath $sums)) { Arret 'SHA256SUMS.txt manquant : le pack est incomplet.' }
$erreurs = 0; $verifies = 0
foreach ($ligne in [System.IO.File]::ReadAllLines($sums)) {
  if ($ligne -notmatch '^([0-9a-f]{64})\s+\*?\.?/?(.+)$') { continue }
  $attendu = $Matches[1]; $chemin = $Matches[2]
  $concerne = $false
  foreach ($k in $cibles) { $parts = $Apps[$k].Site; if ($Retour) { $parts = $Apps[$k].Sauvegarde }; if ($chemin.StartsWith(($parts -join '/') + '/')) { $concerne = $true } }
  if (-not $concerne) { continue }
  $f = Chemin ($chemin -split '/')
  if (-not (Test-Path -LiteralPath $f)) { Write-Host ('  manquant : ' + $chemin) -ForegroundColor Red; $erreurs++; continue }
  $h = (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower()
  if ($h -ne $attendu) { Write-Host ('  modifié : ' + $chemin) -ForegroundColor Red; $erreurs++ }
  $verifies++
}
if ($erreurs -gt 0) { Arret ($erreurs.ToString() + ' fichier(s) manquant(s) ou modifié(s) depuis la création du pack.') }
if ($verifies -eq 0) { Arret 'aucun fichier vérifié par SHA256SUMS.txt.' }
Bon ($verifies.ToString() + ' fichiers vérifiés (SHA-256)')

# Aucune clé ni aucun jeton dans ce qui va être publié
$motif = '(sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|oria_gw_|sk-)[A-Za-z0-9_\-]{24,}'
foreach ($k in $cibles) {
  $suspects = Get-ChildItem -LiteralPath $dossiers[$k] -Recurse -File | Where-Object { $_.Extension -match '^\.(html|js|css|json|webmanifest|txt|md)$' -and $_.FullName -notmatch '[\\/]vendor[\\/]' } |
    Select-String -Pattern $motif -List | Select-Object -ExpandProperty Path
  if ($suspects) { Arret ('motif de clé API trouvé dans : ' + ($suspects -join ', ')) }
}
Bon 'aucune clé API ni aucun jeton dans les fichiers à publier'

# ---------------------------------------------------------------------------------------------
Titre '3. Connexion à Cloudflare (dans ton navigateur, sans clé à coller)'
# ---------------------------------------------------------------------------------------------
# wrangler ne doit pas confondre le dossier du pack avec un dépôt git (sinon publication en « aperçu »).
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ('oria-deploiement-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$env:GIT_DIR = Join-Path $tmp 'pas-de-git'
$env:WRANGLER_SEND_METRICS = 'false'
Push-Location -LiteralPath $tmp
try {
  Info 'Première utilisation : téléchargement de wrangler (outil officiel Cloudflare), patiente...'
  $w = Invoke-Npx @('whoami') -Capture
  if ($w.Code -ne 0 -or $w.Texte -match 'not authenticated|You are not logged in') {
    Info 'Connexion nécessaire : une page Cloudflare va s''ouvrir. Connecte-toi et clique sur « Allow ».'
    $l = Invoke-Npx @('login')
    if ($l.Code -ne 0) { Arret 'la connexion à Cloudflare a échoué ou a été annulée.' }
    $w = Invoke-Npx @('whoami') -Capture
    if ($w.Code -ne 0) { Arret 'connexion Cloudflare impossible à vérifier.' }
  }
  Bon 'connecté à Cloudflare'

  $liste = Invoke-Npx @('pages', 'project', 'list') -Capture
  if ($liste.Code -ne 0) { Arret ('impossible de lister tes projets Pages : ' + $liste.Texte + "`n  Si tu as plusieurs comptes Cloudflare : `$env:CLOUDFLARE_ACCOUNT_ID = 'identifiant du compte' (tableau de bord, colonne de droite), puis relance.") }
  foreach ($k in $cibles) {
    $nom = $Apps[$k].Projet
    if ($liste.Texte -notmatch ('(^|[\s│|])' + [regex]::Escape($nom) + '([\s│|]|$)')) {
      Arret ('le projet Cloudflare Pages « ' + $nom + ' » est introuvable sur ce compte. Le script ne crée aucun projet : vérifie le compte utilisé (wrangler whoami).')
    }
    Bon ('projet existant : ' + $nom)
  }

  # -------------------------------------------------------------------------------------------
  Titre '4. Confirmation'
  # -------------------------------------------------------------------------------------------
  foreach ($k in $cibles) { Info ('- ' + $Apps[$k].Nom + ' -> projet ' + $Apps[$k].Projet + ' (production) -> ' + $Apps[$k].Url) }
  Info 'Les données des utilisateurs (clés, conversations, galeries) restent dans leurs appareils : elles ne sont pas touchées.'
  Info 'Retour arrière possible à tout moment : tableau de bord Cloudflare > Deployments > Rollback, ou ce script avec -Retour.'
  if ($Simulation) { Write-Host ''; Write-Host 'SIMULATION terminée : tout est prêt, rien n''a été publié.' -ForegroundColor Yellow; exit 0 }
  $rep = Read-Host 'Tape OUI (en majuscules) pour publier'
  if ($rep -cne 'OUI') { Write-Host 'Annulé : rien n''a été publié.' -ForegroundColor Yellow; exit 0 }

  # -------------------------------------------------------------------------------------------
  Titre '5. Publication'
  # -------------------------------------------------------------------------------------------
  $publies = @()
  foreach ($k in $cibles) {
    $a = $Apps[$k]
    Info ('Publication de ' + $a.Nom + '...')
    $msg = 'ORIA PRO 3.4 / EASY 4.3'
    if ($Retour) { $msg = 'Retour PRO 3.1 / EASY 4.0' }
    $r = Invoke-Npx @('pages', 'deploy', $dossiers[$k], '--project-name', $a.Projet, '--commit-dirty=true', '--commit-message', $msg)
    if ($r.Code -ne 0) {
      $deja = 'aucune'
      if ($publies.Count) { $deja = ($publies -join ', ') }
      Write-Host ('ÉCHEC de la publication de ' + $a.Nom + '. Déjà publiées : ' + $deja + '.') -ForegroundColor Red
      Write-Host 'Aucune nouvelle tentative automatique. Corrige le problème affiché puis relance (option -Cible pour une seule application).' -ForegroundColor Yellow
      exit 1
    }
    $publies += $a.Nom
    Bon ($a.Nom + ' publiée')
  }
} finally {
  Pop-Location
  Remove-Item Env:\GIT_DIR -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

# ---------------------------------------------------------------------------------------------
Titre '6. Vérification en ligne'
# ---------------------------------------------------------------------------------------------
Start-Sleep -Seconds 8
$ok = $true
foreach ($k in $cibles) {
  $a = $Apps[$k]
  try {
    $page = Invoke-WebRequest -UseBasicParsing -Uri ($a.Url + $a.Page + '?verif=' + [Guid]::NewGuid().ToString('N')) -TimeoutSec 30
    if ($page.Content -match [regex]::Escape($a.Marque)) { Bon ($a.Nom + ' répond (' + $a.Url + ')') } else { Write-Host ('  [?] ' + $a.Nom + ' : contenu inattendu') -ForegroundColor Yellow; $ok = $false }
    if (-not $Retour) {
      if ($page.Content -match [regex]::Escape($a.Version)) { Bon ($a.Nom + ' : nouvelle version en ligne (' + $a.Version + ')') } else { Write-Host ('  [?] ' + $a.Nom + ' : la nouvelle version n''apparaît pas encore (cache de quelques minutes possible)') -ForegroundColor Yellow; $ok = $false }
      $css = Invoke-WebRequest -UseBasicParsing -Uri ($a.Url + 'pro/styles.css') -TimeoutSec 30
      if ([string]$css.Headers['Content-Type'] -match 'text/css') { Bon ($a.Nom + ' : ancienne adresse /pro/ redirigée correctement') } else { Write-Host ('  [?] ' + $a.Nom + ' : /pro/ pas encore redirigée') -ForegroundColor Yellow; $ok = $false }
    }
  } catch { Write-Host ('  [?] ' + $a.Nom + ' : vérification impossible (' + $_.Exception.Message + ')') -ForegroundColor Yellow; $ok = $false }
}
Write-Host ''
if ($ok) { Write-Host 'Terminé. Sur chaque appareil : ferme puis rouvre ORIA (en ligne) pour charger la nouvelle version.' -ForegroundColor Green }
else { Write-Host 'Publication faite, mais une vérification reste à confirmer : rouvre les adresses dans quelques minutes.' -ForegroundColor Yellow }
Write-Host 'Ne jamais effacer les données du site pour forcer une mise à jour : cela supprimerait clés et créations.'
