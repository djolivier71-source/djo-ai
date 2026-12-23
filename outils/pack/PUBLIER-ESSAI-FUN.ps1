<#
.SYNOPSIS
  ORIA - publie la version D'ESSAI ORIA FUN STUDIO (PRO 3.4 + EASY 4.3) sur une adresse d'APERÇU Cloudflare Pages.
.DESCRIPTION
  Publie le dossier « site » de ce pack sur le projet existant oria-pro, branche d'aperçu « essai-fun » :
     https://essai-fun.oria-pro.pages.dev/        (ORIA PRO 3.4 d'essai)
     https://essai-fun.oria-pro.pages.dev/easy/   (ORIA EASY 4.3 d'essai)
  Les adresses officielles (oria-pro.pages.dev et oria-easy.pages.dev) NE SONT PAS modifiées : c'est une
  publication d'aperçu (« preview »), gratuite sur Cloudflare Pages, que tu peux supprimer dans le tableau de bord.
  Aucun projet n'est créé, aucun service payant n'est activé. Connexion à Cloudflare dans ton navigateur (wrangler login).
  Attention : une adresse d'aperçu est accessible à quiconque la connaît. Ne la publie pas ; aucune clé n'y figure.
.PARAMETER Simulation
  Vérifie tout sans rien publier.
#>
[CmdletBinding()]
param([switch]$Simulation)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$Racine = Split-Path -Parent $PSScriptRoot
$Wrangler = 'wrangler@4'
$Projet = 'oria-pro'
$Branche = 'essai-fun'
$Url = 'https://' + $Branche + '.' + $Projet + '.pages.dev/'

function Titre([string]$t) { Write-Host ''; Write-Host ('=== ' + $t + ' ===') -ForegroundColor Cyan }
function Bon([string]$t) { Write-Host ('  [OK] ' + $t) -ForegroundColor Green }
function Info([string]$t) { Write-Host ('  ' + $t) }
function Arret([string]$t) {
  Write-Host ''; Write-Host ('ARRÊT : ' + $t) -ForegroundColor Red
  Write-Host 'Rien n''a été publié.' -ForegroundColor Yellow; exit 1
}
function Invoke-Npx([string[]]$Arguments, [switch]$Capture) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try {
    if ($Capture) {
      $out = & npx.cmd --yes $Wrangler @Arguments 2>&1 | ForEach-Object { "$_" }
      return @{ Code = $LASTEXITCODE; Texte = ($out -join "`n") }
    }
    $ligne = (@('--yes', $Wrangler) + $Arguments | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }) -join ' '
    $proc = Start-Process -FilePath 'npx.cmd' -ArgumentList $ligne -NoNewWindow -Wait -PassThru
    return @{ Code = $proc.ExitCode; Texte = '' }
  } finally { $ErrorActionPreference = $old }
}

Write-Host ''
Write-Host 'ORIA - publication D''ESSAI (aperçu, hors production) : ORIA FUN STUDIO' -ForegroundColor Magenta

# Garde-fou : jamais la branche de production
if ($Branche -match '^(main|master|production)$') { Arret 'branche de production interdite.' }

Titre '1. Node.js'
$node = Get-Command node.exe -ErrorAction SilentlyContinue
$npx = Get-Command npx.cmd -ErrorAction SilentlyContinue
if (-not $node -or -not $npx) { Arret 'Node.js est introuvable. Installe la version LTS depuis https://nodejs.org puis relance.' }
$nv = (& node.exe --version) -replace '^v', ''; $p = $nv.Split('.')
if ([int]$p[0] -lt 22 -or ([int]$p[0] -eq 22 -and [int]$p[1] -lt 19)) { Arret ('Node.js ' + $nv + ' est trop ancien (22.19 minimum pour wrangler 4).') }
Bon ('Node.js ' + $nv)

Titre '2. Fichiers du pack'
$site = Join-Path (Join-Path $Racine '00 - Essai') 'site'
if (-not (Test-Path -LiteralPath (Join-Path $site 'index.html')) -or -not (Test-Path -LiteralPath (Join-Path $site 'easy/index.html'))) { Arret 'dossier « site » incomplet. Décompresse tout le ZIP avant de lancer le script.' }
$sums = Join-Path $Racine 'SHA256SUMS.txt'
if (-not (Test-Path -LiteralPath $sums)) { Arret 'SHA256SUMS.txt manquant.' }
$err = 0; $n = 0
foreach ($ligne in [System.IO.File]::ReadAllLines($sums)) {
  if ($ligne -notmatch '^([0-9a-f]{64})\s+\*?\.?/?(00 - Essai/site/.+)$') { continue }
  $f = $Racine; foreach ($x in ($Matches[2] -split '/')) { $f = Join-Path $f $x }
  $att = $Matches[1]
  if (-not (Test-Path -LiteralPath $f)) { Write-Host ('  manquant : ' + $Matches[2]) -ForegroundColor Red; $err++; continue }
  if ((Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLower() -ne $att) { Write-Host ('  modifié : ' + $Matches[2]) -ForegroundColor Red; $err++ }
  $n++
}
if ($err -gt 0) { Arret ($err.ToString() + ' fichier(s) manquant(s) ou modifié(s).') }
if ($n -eq 0) { Arret 'aucun fichier vérifié.' }
Bon ($n.ToString() + ' fichiers vérifiés (SHA-256)')
$motif = '(sk-or-v1-|agh_sk_|gsk_|nvapi-|csk-|hf_|AIza|oria_gw_|sk-)[A-Za-z0-9_\-]{24,}'
$sus = Get-ChildItem -LiteralPath $site -Recurse -File | Where-Object { $_.Extension -match '^\.(html|js|css|json|webmanifest|txt|md)$' -and $_.FullName -notmatch '[\\/]vendor[\\/]' } | Select-String -Pattern $motif -List | Select-Object -ExpandProperty Path
if ($sus) { Arret ('motif de clé API trouvé dans : ' + ($sus -join ', ')) }
Bon 'aucune clé API dans les fichiers'

Titre '3. Connexion à Cloudflare (navigateur, sans clé à coller)'
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ('oria-essai-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$env:GIT_DIR = Join-Path $tmp 'pas-de-git'; $env:WRANGLER_SEND_METRICS = 'false'
Push-Location -LiteralPath $tmp
try {
  Info 'Première utilisation : téléchargement de wrangler (outil officiel Cloudflare), patiente...'
  $w = Invoke-Npx @('whoami') -Capture
  if ($w.Code -ne 0 -or $w.Texte -match 'not authenticated|You are not logged in') {
    Info 'Connexion nécessaire : une page Cloudflare va s''ouvrir. Connecte-toi et clique sur « Allow ».'
    $l = Invoke-Npx @('login'); if ($l.Code -ne 0) { Arret 'connexion à Cloudflare échouée ou annulée.' }
  }
  Bon 'connecté à Cloudflare'
  $liste = Invoke-Npx @('pages', 'project', 'list') -Capture
  if ($liste.Code -ne 0) { Arret ('impossible de lister tes projets Pages : ' + $liste.Texte) }
  if ($liste.Texte -notmatch ('(^|[\s│|])' + [regex]::Escape($Projet) + '([\s│|]|$)')) { Arret ('projet « ' + $Projet + ' » introuvable. Le script ne crée aucun projet.') }
  Bon ('projet existant : ' + $Projet)

  Titre '4. Confirmation'
  Info ('Adresse d''ESSAI : ' + $Url + '   et   ' + $Url + 'easy/')
  Info 'Les adresses officielles ne changent pas. Les clés et créations d''essai sont séparées de celles des applications officielles.'
  if ($Simulation) { Write-Host ''; Write-Host 'SIMULATION terminée : rien n''a été publié.' -ForegroundColor Yellow; exit 0 }
  $rep = Read-Host 'Tape ESSAI (en majuscules) pour publier l''aperçu'
  if ($rep -cne 'ESSAI') { Write-Host 'Annulé : rien n''a été publié.' -ForegroundColor Yellow; exit 0 }

  Titre '5. Publication de l''aperçu'
  $r = Invoke-Npx @('pages', 'deploy', $site, '--project-name', $Projet, '--branch', $Branche, '--commit-dirty=true', '--commit-message', 'ESSAI ORIA FUN STUDIO (PRO 3.4 / EASY 4.3)')
  if ($r.Code -ne 0) { Arret 'la publication a échoué (aucune nouvelle tentative automatique).' }
  Bon ('aperçu publié : ' + $Url)
  Info ('Sur ton téléphone : ouvre ' + $Url + 'easy/ (famille) ou ' + $Url + ' (PRO), puis Caricature > Caricature artiste.')
  Info 'Pour supprimer l''aperçu : tableau de bord Cloudflare > Workers et Pages > oria-pro > Deployments > essai-fun > Delete.'
} finally { Pop-Location; Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
