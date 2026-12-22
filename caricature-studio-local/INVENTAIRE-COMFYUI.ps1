<#
.SYNOPSIS
  CARICATURE STUDIO LOCAL - INVENTAIRE EN LECTURE SEULE de tes installations ComfyUI, modèles, custom nodes et workflows.
.DESCRIPTION
  Ce script NE MODIFIE RIEN :
    - aucun téléchargement, aucune installation, aucune suppression, aucun déplacement, aucun renommage ;
    - aucun fichier de ComfyUI, de Pinokio ou de tes modèles n'est ouvert en écriture ;
    - aucun réglage de Windows ni de PowerShell n'est changé (le lanceur .cmd utilise « -ExecutionPolicy Bypass »
      seulement pour CETTE fenêtre).
  Il lit : la liste des fichiers des disques choisis, l'en-tête (premiers octets) des .safetensors et .gguf pour
  reconnaître le type de modèle, les fichiers de configuration ComfyUI (extra_model_paths.yaml, config.json), les
  dossiers custom_nodes (.git/config en lecture), les workflows .json, et les versions des paquets Python
  (python -B : n'écrit pas de cache).
  Seule écriture : le dossier du rapport, sur ton Bureau (DJO-INVENTAIRE-COMFYUI-date), et son ZIP.
  Tes photos ne sont ni lues ni copiées. Ton nom d'utilisateur est remplacé par %USERPROFILE% dans le rapport.
.PARAMETER Disques
  Disques à parcourir (par défaut C et F).
.PARAMETER Racines
  Dossiers précis à parcourir à la place des disques (facultatif).
.PARAMETER SansEntetes
  Ne lit pas les en-têtes des modèles (plus rapide, classement moins précis).
.PARAMETER SansPython
  N'interroge pas les environnements Python de ComfyUI.
#>
[CmdletBinding()]
param(
  [string[]]$Disques = @('C', 'F'),
  [string[]]$Racines = @(),
  [switch]$SansEntetes,
  [switch]$SansPython,
  [string]$Sortie = ''
)

$ErrorActionPreference = 'Continue'
# « -Disques C,F » ou « -Racines a,b » passés depuis cmd.exe arrivent en une seule chaîne : on les sépare
$Disques = @($Disques | ForEach-Object { $_ -split '[,;]' } | Where-Object { $_.Trim() } | ForEach-Object { $_.Trim() })
$Racines = @($Racines | ForEach-Object { $_ -split '[,;]' } | Where-Object { $_.Trim() } | ForEach-Object { $_.Trim() })
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$debut = Get-Date
$Version = 'INVENTAIRE V1.0 (22/12/2026)'

function Titre([string]$t) { Write-Host ''; Write-Host ('=== ' + $t + ' ===') -ForegroundColor Cyan }
function Info([string]$t) { Write-Host ('  ' + $t) }
function Bon([string]$t) { Write-Host ('  [OK] ' + $t) -ForegroundColor Green }
function Alerte([string]$t) { Write-Host ('  [!] ' + $t) -ForegroundColor Yellow }

# --- Anonymisation des chemins (le nom d'utilisateur n'apparaît pas dans le rapport) ---
$profil = $env:USERPROFILE
function Anon([string]$p) {
  if (-not $p) { return $p }
  if ($profil) { $p = $p.Replace($profil.Replace('\', '\\'), '%USERPROFILE%').Replace($profil, '%USERPROFILE%') }
  if ($env:USERNAME -and $env:USERNAME.Length -ge 3) { $p = [regex]::Replace($p, '(?i)([\\/])' + [regex]::Escape($env:USERNAME) + '([\\/]|$)', '$1%USERNAME%$2') }
  return $p
}
function Mo([double]$o) { return [math]::Round($o / 1MB, 1) }
function Go([double]$o) { return [math]::Round($o / 1GB, 2) }

# --- Dossier de sortie (seule écriture du script) ---
if (-not $Sortie) {
  $bureau = [Environment]::GetFolderPath('Desktop'); if (-not $bureau) { $bureau = (Get-Location).Path }
  $Sortie = Join-Path $bureau ('DJO-INVENTAIRE-COMFYUI-' + (Get-Date -Format 'yyyyMMdd-HHmm'))
}
New-Item -ItemType Directory -Force -Path $Sortie | Out-Null

Write-Host ''
Write-Host ('CARICATURE STUDIO LOCAL - ' + $Version + ' - LECTURE SEULE') -ForegroundColor Magenta
Info ('Rapport : ' + $Sortie)

# =============================================================================================
Titre '1. Matériel'
# =============================================================================================
$mat = [ordered]@{ windows = ''; ram_go = $null; gpu = @(); disques = @() }
try { $os = Get-CimInstance Win32_OperatingSystem -ErrorAction Stop; $mat.windows = $os.Caption + ' ' + $os.Version } catch { $mat.windows = [Environment]::OSVersion.VersionString }
try { $cs = Get-CimInstance Win32_ComputerSystem -ErrorAction Stop; $mat.ram_go = Go $cs.TotalPhysicalMemory } catch {}
$smi = Get-Command nvidia-smi.exe -ErrorAction SilentlyContinue
if (-not $smi) { $c = 'C:\Windows\System32\nvidia-smi.exe'; if (Test-Path -LiteralPath $c) { $smi = $c } }
if ($smi) {
  try {
    $l = & $smi --query-gpu=name,memory.total,memory.used,driver_version --format=csv,noheader 2>$null
    foreach ($x in @($l)) { $p = $x -split ',\s*'; $mat.gpu += [ordered]@{ nom = $p[0]; vram = $p[1]; utilisee = $p[2]; pilote = $p[3] } }
    $h = (& $smi 2>$null) -join "`n"; if ($h -match 'CUDA Version:\s*([\d.]+)') { $mat.cuda_pilote = $Matches[1] }
  } catch {}
}
try { foreach ($d in Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' -ErrorAction Stop) { $mat.disques += [ordered]@{ lettre = $d.DeviceID; taille_go = Go $d.Size; libre_go = Go $d.FreeSpace; nom = $d.VolumeName } } } catch {}
Info ('Windows : ' + $mat.windows + ' | RAM : ' + $mat.ram_go + ' Go')
foreach ($g in $mat.gpu) { Info ('GPU : ' + $g.nom + ' | VRAM ' + $g.vram + ' | pilote ' + $g.pilote + ' | CUDA (pilote) ' + $mat.cuda_pilote) }
foreach ($d in $mat.disques) { Info ('Disque ' + $d.lettre + ' ' + $d.taille_go + ' Go, libre ' + $d.libre_go + ' Go') }

# =============================================================================================
# Lecture des en-têtes (lecture seule, FileShare.ReadWrite : n'empêche pas ComfyUI de fonctionner)
# =============================================================================================
function Ouvrir([string]$f) { return New-Object System.IO.FileStream($f, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite) }

function Lire-Safetensors([string]$f) {
  $r = [ordered]@{ archi = ''; lora = $false; rang = $null; dtype = ''; meta = ''; cles = 0; erreur = '' }
  $fs = $null
  try {
    $fs = Ouvrir $f; $br = New-Object System.IO.BinaryReader($fs)
    $n = $br.ReadUInt64()
    if ($n -le 0 -or $n -gt 100MB) { $r.erreur = 'en-tête illisible'; return $r }
    $txt = [System.Text.Encoding]::UTF8.GetString($br.ReadBytes([int]$n))
    $r.cles = ([regex]::Matches($txt, '"dtype"')).Count
    $dt = @{}; foreach ($m in [regex]::Matches($txt, '"dtype"\s*:\s*"([A-Z0-9_]+)"')) { $dt[$m.Groups[1].Value] = 1 + [int]$dt[$m.Groups[1].Value] }
    $r.dtype = (($dt.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { $_.Key + ':' + $_.Value }) -join ' ')
    $r.lora = ($txt -match 'lora_(down|up|A|B)|\.lora\.(down|up)|lora_unet_|lora_te|\.alpha"|lokr_|hada_')
    if ($r.lora) {
      $m = [regex]::Match($txt, '(lora_down|lora_A)[^"]*\.weight"\s*:\s*\{[^}]*"shape"\s*:\s*\[\s*(\d+)')
      if ($m.Success) { $r.rang = [int]$m.Groups[2].Value }
    }
    # Architecture d'après les noms des tenseurs
    if ($txt -match 'pulid_(encoder|ca)|"id_former|pulid') { $r.archi = 'PuLID' }
    elseif ($txt -match 'redux_(up|down)') { $r.archi = 'FLUX Redux' }
    elseif ($txt -match 'double_blocks|single_blocks|single_transformer_blocks') { $r.archi = 'FLUX' }
    elseif ($txt -match 'img_mod|txt_mod' -and $txt -match 'transformer_blocks') { $r.archi = 'Qwen-Image (probable)' }
    elseif ($txt -match 'patch_embedding' -and $txt -match 'self_attn') { $r.archi = 'Wan (probable)' }
    elseif ($txt -match 'conditioner\.embedders\.1|lora_te2_|input_blocks_7_1_transformer_blocks_9|add_embedding') { $r.archi = 'SDXL' }
    elseif ($txt -match 'cond_stage_model|lora_te_text_model|input_blocks\.1\.1|lora_unet_down_blocks') { $r.archi = 'SD 1.5 (probable)' }
    elseif ($txt -match 'encoder\.block\.\d+\.layer|shared\.weight') { $r.archi = 'T5 (encodeur texte)' }
    elseif ($txt -match 'vision_model|visual\.blocks|visual\.trunk') { $r.archi = 'CLIP vision / SigLIP' }
    elseif ($txt -match 'text_model\.encoder|text_projection') { $r.archi = 'CLIP texte' }
    elseif ($txt -match 'model\.layers\.\d+\.self_attn') { $r.archi = 'LLM / encodeur texte (Qwen/Llama)' }
    elseif ($txt -match 'decoder\.conv_in') {
      $m = [regex]::Match($txt, '"decoder\.conv_in\.weight"\s*:\s*\{[^}]*"shape"\s*:\s*\[\s*\d+\s*,\s*(\d+)')
      if ($m.Success -and $m.Groups[1].Value -eq '16') { $r.archi = 'VAE 16 canaux (FLUX/SD3)' } elseif ($m.Success) { $r.archi = 'VAE ' + $m.Groups[1].Value + ' canaux' } else { $r.archi = 'VAE' }
    }
    elseif ($txt -match 'controlnet|control_model|input_hint_block') { $r.archi = 'ControlNet' }
    elseif ($txt -match 'model\.body|conv_first|body\.\d+\.rdb|upconv') { $r.archi = 'Upscaler (ESRGAN)' }
    if ($txt -match '"__metadata__"') {
      $meta = $txt; $garde = @()
      foreach ($k in @('ss_base_model_version', 'modelspec.architecture', 'modelspec.title', 'modelspec.trigger_phrase', 'ss_output_name', 'ss_network_dim', 'ss_network_alpha', 'ss_resolution', 'format')) {
        $m = [regex]::Match($meta, '"' + [regex]::Escape($k) + '"\s*:\s*"((?:[^"\\]|\\.){0,160})')
        if ($m.Success) { $garde += ($k + '=' + $m.Groups[1].Value) }
      }
      $r.meta = $garde -join ' ; '
    }
  } catch { $r.erreur = $_.Exception.Message } finally { if ($fs) { $fs.Dispose() } }
  return $r
}

function Lire-Gguf([string]$f) {
  $r = [ordered]@{ archi = ''; type_fichier = ''; nom = ''; erreur = '' }
  $fs = $null
  try {
    $fs = Ouvrir $f; $br = New-Object System.IO.BinaryReader($fs)
    if ([System.Text.Encoding]::ASCII.GetString($br.ReadBytes(4)) -ne 'GGUF') { $r.erreur = 'pas un GGUF'; return $r }
    $null = $br.ReadUInt32(); $null = $br.ReadUInt64(); $nkv = $br.ReadUInt64()
    $taille = @{ 0 = 1; 1 = 1; 2 = 2; 3 = 2; 4 = 4; 5 = 4; 6 = 4; 7 = 1; 10 = 8; 11 = 8; 12 = 8 }
    for ($i = 0; $i -lt [math]::Min([double]$nkv, 200); $i++) {
      $kl = $br.ReadUInt64(); if ($kl -gt 4096) { break }
      $cle = [System.Text.Encoding]::UTF8.GetString($br.ReadBytes([int]$kl)); $t = $br.ReadUInt32()
      if ($t -eq 8) { $sl = $br.ReadUInt64(); if ($sl -gt 1MB) { break }; $v = [System.Text.Encoding]::UTF8.GetString($br.ReadBytes([int]$sl))
        if ($cle -eq 'general.architecture') { $r.archi = $v } elseif ($cle -eq 'general.name') { $r.nom = $v } }
      elseif ($t -eq 9) { $at = $br.ReadUInt32(); $an = $br.ReadUInt64()
        if ($at -eq 8) { for ($j = 0; $j -lt $an; $j++) { $sl = $br.ReadUInt64(); $null = $fs.Seek([int64]$sl, 'Current') } }
        elseif ($taille.ContainsKey([int]$at)) { $null = $fs.Seek([int64]($an * $taille[[int]$at]), 'Current') } else { break } }
      elseif ($taille.ContainsKey([int]$t)) {
        if ($cle -eq 'general.file_type' -and $t -eq 4) { $r.type_fichier = [string]$br.ReadUInt32() } else { $null = $fs.Seek([int64]$taille[[int]$t], 'Current') } }
      else { break }
      if ($r.archi -and $r.type_fichier) { break }
    }
  } catch { $r.erreur = $_.Exception.Message } finally { if ($fs) { $fs.Dispose() } }
  return $r
}

# =============================================================================================
Titre '2. Parcours des disques (lecture des noms de fichiers uniquement)'
# =============================================================================================
$extModeles = @('.safetensors', '.gguf', '.ckpt', '.pt', '.pth', '.bin', '.sft', '.onnx', '.pkl')
$exclusNoms = @('node_modules', '.git', '__pycache__', 'site-packages', 'dist-packages', '$recycle.bin', 'system volume information', 'windows', 'winsxs', 'windowsapps', '.npm', 'pip', 'conda-meta', 'pkgs', 'Microsoft.NET', 'driverstore')
$exclusChemins = @('C:\Windows', 'C:\ProgramData\Microsoft', 'C:\Program Files\WindowsApps', 'C:\$Recycle.Bin', 'C:\System Volume Information', 'C:\Recovery', 'C:\PerfLogs')
$racinesParcours = @()
if ($Racines.Count -gt 0) { $racinesParcours = $Racines } else { foreach ($d in $Disques) { $x = $d.TrimEnd(':', '\') + ':\'; if (Test-Path -LiteralPath $x) { $racinesParcours += $x } else { Alerte ('disque ' + $x + ' absent') } } }

$modeles = New-Object System.Collections.Generic.List[object]
$jsonWorkflows = New-Object System.Collections.Generic.List[string]
$racinesComfy = @{}; $liens = New-Object System.Collections.Generic.List[object]; $yamls = New-Object System.Collections.Generic.List[string]
$dossiersCustom = @{}; $antelope = New-Object System.Collections.Generic.List[string]
$nbDossiers = 0; $refus = 0
foreach ($rac in $racinesParcours) {
  Info ('Parcours de ' + $rac + ' ... (plusieurs minutes possibles sur un grand disque)')
  $pile = New-Object System.Collections.Generic.Stack[System.IO.DirectoryInfo]
  $pile.Push((New-Object System.IO.DirectoryInfo($rac)))
  while ($pile.Count -gt 0) {
    $dir = $pile.Pop(); $nbDossiers++
    if ($nbDossiers % 5000 -eq 0) { Write-Progress -Activity ('Inventaire ' + $rac) -Status ($nbDossiers.ToString() + ' dossiers, ' + $modeles.Count + ' modèles') -CurrentOperation (Anon $dir.FullName) }
    $entrees = $null
    try { $entrees = $dir.GetFileSystemInfos() } catch { $refus++; continue }
    $aMain = $false; $aNodes = $false; $aComfy = $false
    foreach ($e in $entrees) {
      $lien = (($e.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
      if ($e -is [System.IO.DirectoryInfo]) {
        $nl = $e.Name.ToLowerInvariant()
        if ($nl -eq 'comfy') { $aComfy = $true }
        if ($nl -eq 'custom_nodes') { $dossiersCustom[$e.FullName] = 1 }
        if ($nl -eq 'antelopev2' -or $nl -eq 'buffalo_l') { $antelope.Add($e.FullName) }
        if ($lien) { $cible = ''; try { $cible = [string](Get-Item -LiteralPath $e.FullName -Force).Target } catch {}; $liens.Add([ordered]@{ lien = $e.FullName; cible = $cible }); continue }
        if ($exclusNoms -contains $nl) { continue }
        $ex = $false; foreach ($c in $exclusChemins) { if ($e.FullName -ieq $c) { $ex = $true } }; if ($ex) { continue }
        $pile.Push($e)
      } else {
        $nl = $e.Name.ToLowerInvariant()
        if ($nl -eq 'main.py') { $aMain = $true }; if ($nl -eq 'nodes.py') { $aNodes = $true }
        if ($nl -eq 'extra_model_paths.yaml' -or $nl -eq 'extra_models_config.yaml') { $yamls.Add($e.FullName) }
        $ext = $e.Extension.ToLowerInvariant()
        if ($ext -eq '.json' -and $e.Length -lt 20MB -and $e.FullName -match '(?i)[\\/](workflows?|user[\\/]default)[\\/]') { $jsonWorkflows.Add($e.FullName); continue }
        if ($extModeles -contains $ext -and $e.Length -ge 1MB) {
          $modeles.Add([pscustomobject]@{ chemin = $e.FullName; nom = $e.Name; ext = $ext; taille = [int64]$e.Length; date = $e.LastWriteTime.ToString('yyyy-MM-dd'); lien = $lien; categorie = ''; roles = ''; archi = ''; lora = $false; rang = $null; dtype = ''; meta = ''; gguf_type = ''; erreur = '' })
        }
      }
    }
    if ($aMain -and $aNodes -and $aComfy) { $racinesComfy[$dir.FullName] = 1 }
  }
}
Write-Progress -Activity 'Inventaire' -Completed
Bon ($nbDossiers.ToString() + ' dossiers parcourus, ' + $modeles.Count + ' fichiers de modèles (>= 1 Mo), ' + $jsonWorkflows.Count + ' fichiers JSON de workflows')
if ($refus) { Info ($refus.ToString() + ' dossiers inaccessibles (droits Windows) ignorés') }
if ($liens.Count) { Info ($liens.Count.ToString() + ' liens/jonctions notés (non suivis pour éviter les doublons)') }

# =============================================================================================
Titre '3. Installations ComfyUI'
# =============================================================================================
$installs = New-Object System.Collections.Generic.List[object]
# ComfyUI Desktop : config.json dans %APPDATA%\ComfyUI (basePath = dossier des modèles, custom_nodes, user)
$desk = $null
if ($env:APPDATA) {
  $cfg = Join-Path $env:APPDATA 'ComfyUI\config.json'
  if (Test-Path -LiteralPath $cfg) {
    try { $j = Get-Content -LiteralPath $cfg -Raw -Encoding UTF8 | ConvertFrom-Json; $desk = [ordered]@{ type = 'ComfyUI Desktop'; config = $cfg; base = [string]$j.basePath; installState = [string]$j.installState } } catch {}
    $y = Join-Path $env:APPDATA 'ComfyUI\extra_models_config.yaml'; if ((Test-Path -LiteralPath $y) -and -not $yamls.Contains($y)) { $yamls.Add($y) }
  }
}
if ($desk) { $installs.Add($desk); Bon ('ComfyUI Desktop : base ' + (Anon $desk.base)) } else { Alerte 'ComfyUI Desktop : configuration introuvable dans %APPDATA%\ComfyUI' }
foreach ($r in $racinesComfy.Keys) {
  $t = 'ComfyUI'
  if ($r -match '(?i)pinokio') { $t = 'ComfyUI (Pinokio)' } elseif ($r -match '(?i)resources[\\/]ComfyUI|comfyui-electron|Programs[\\/]ComfyUI') { $t = 'ComfyUI Desktop (moteur)' } elseif ($r -match '(?i)portable') { $t = 'ComfyUI portable' }
  $v = ''
  foreach ($vf in @('comfyui_version.py', 'pyproject.toml')) { $p = Join-Path $r $vf; if (Test-Path -LiteralPath $p) { $m = Select-String -LiteralPath $p -Pattern '(__version__|^version)\s*=\s*"([^"]+)"' | Select-Object -First 1; if ($m) { $v = $m.Matches[0].Groups[2].Value; break } } }
  $installs.Add([ordered]@{ type = $t; racine = $r; version = $v })
  Bon ($t + ' : ' + (Anon $r) + ($(if ($v) { ' (v' + $v + ')' } else { '' })))
}
$pinokioWf = 'C:\IA\Pinokio\api\comfy.git\app\user\default\workflows'
if (Test-Path -LiteralPath $pinokioWf) { Bon ('chemin Pinokio indiqué trouvé : ' + $pinokioWf) } else { Alerte ('chemin indiqué absent : ' + $pinokioWf) }

# Environnements Python associés (lecture des versions, python -B = aucun cache écrit)
$pythons = @{}
foreach ($i in $installs) {
  $bases = @(); if ($i.racine) { $bases += $i.racine; $bases += (Split-Path $i.racine -Parent) }; if ($i.base) { $bases += $i.base }
  foreach ($b in $bases) { foreach ($rel in @('.venv\Scripts\python.exe', 'venv\Scripts\python.exe', 'env\Scripts\python.exe', 'python_embeded\python.exe', 'python_embedded\python.exe', 'env\python.exe')) {
    $p = Join-Path $b $rel; if (Test-Path -LiteralPath $p) { $pythons[$p] = $i.type } } }
}
$pyInfos = @()
if (-not $SansPython) {
  $code = @'
import sys, json, importlib.metadata as m
pk=['torch','torchvision','torchaudio','xformers','sageattention','triton','triton-windows','numpy','insightface','onnxruntime','onnxruntime-gpu','facexlib','timm','gguf','opencv-python','opencv-contrib-python','opencv-python-headless','diffusers','transformers','accelerate','safetensors','ftfy','einops','filterpy','basicsr','spandrel','comfyui-frontend-package','comfyui-workflow-templates','huggingface-hub','bitsandbytes','nunchaku']
o={'python':sys.version.split()[0],'paquets':{}}
for p in pk:
  try: o['paquets'][p]=m.version(p)
  except Exception: pass
try:
  import torch
  o['torch_cuda']=torch.version.cuda; o['cuda_ok']=torch.cuda.is_available()
  if o['cuda_ok']:
    o['gpu']=torch.cuda.get_device_name(0); o['capacite']='sm_%d%d'%torch.cuda.get_device_capability(0); o['archs']=torch.cuda.get_arch_list()
except Exception as e: o['torch_erreur']=str(e)[:200]
print('###'+json.dumps(o))
'@
  foreach ($p in $pythons.Keys) {
    Info ('Python : ' + (Anon $p) + ' ...')
    try {
      $out = (& $p -B -c $code 2>&1 | ForEach-Object { "$_" }) -join "`n"
      $m = [regex]::Match($out, '###(\{.*\})'); if ($m.Success) { $o = $m.Groups[1].Value | ConvertFrom-Json; $pyInfos += [ordered]@{ python = $p; install = $pythons[$p]; infos = $o }
        Bon ('Python ' + $o.python + ' | torch ' + $o.paquets.torch + ' | CUDA torch ' + $o.torch_cuda + ' | GPU utilisable : ' + $o.cuda_ok + ' ' + $o.capacite) }
      else { Alerte ('réponse illisible : ' + $out.Substring(0, [math]::Min(200, $out.Length))) }
    } catch { Alerte $_.Exception.Message }
  }
}

# Chemins supplémentaires de modèles
$extra = @()
foreach ($y in $yamls) {
  try { $contenu = Get-Content -LiteralPath $y -Raw -Encoding UTF8; $extra += [ordered]@{ fichier = $y; contenu = $contenu }; Bon ('chemins supplémentaires : ' + (Anon $y)) } catch {}
}

# =============================================================================================
Titre '4. Classement des modèles'
# =============================================================================================
function Categorie($m) {
  $c = $m.chemin.ToLowerInvariant(); $n = $m.nom.ToLowerInvariant()
  $dossiers = @('checkpoints', 'diffusion_models', 'unet', 'loras', 'lora', 'vae', 'clip', 'text_encoders', 'clip_vision', 'upscale_models', 'controlnet', 'style_models', 'pulid', 'insightface', 'facerestore_models', 'facedetection', 'ultralytics', 'sams', 'ipadapter', 'instantid', 'embeddings', 'llm', 'photomaker', 'facexlib', 'model_patches', 'vae_approx', 'gligen', 'hypernetworks', 'loras_flux')
  $parts = $c -split '[\\/]'
  for ($k = $parts.Count - 2; $k -ge 0; $k--) { if ($dossiers -contains $parts[$k]) { return $parts[$k] } }
  if ($c -match 'huggingface[\\/]hub') { return 'cache huggingface' }
  return 'autre'
}
function Roles($m) {
  $n = $m.nom.ToLowerInvariant(); $c = $m.chemin.ToLowerInvariant(); $r = @()
  if ($n -match 'caricature|cctur3') { $r += 'LORA CARICATURE' }
  if ($n -match 'kontext') { $r += 'FLUX Kontext' } elseif ($n -match 'flux.?1?.?dev|flux_dev|fluxdev|flux-dev|flux1-dev|krea') { $r += 'FLUX dev' } elseif ($n -match 'schnell') { $r += 'FLUX schnell' } elseif ($n -match 'flux.*fill|fill.*flux') { $r += 'FLUX Fill' }
  if ($n -match 'redux') { $r += 'FLUX Redux' }
  if ($n -match 'pulid') { $r += 'PuLID' }
  if ($n -match 'eva02|eva_clip|eva-clip') { $r += 'EVA-CLIP (PuLID)' }
  if ($n -match 'glintr100|scrfd|1k3d68|2d106det|genderage|det_10g|w600k|inswapper' -or $c -match 'antelopev2|buffalo_l') { $r += 'InsightFace (visage)' }
  if ($n -match 'detection_resnet50|parsing_parsenet|parsing_bisenet|detection_mobilenet') { $r += 'facexlib (visage)' }
  if ($n -match 'gfpgan|codeformer|restoreformer|gpen') { $r += 'restauration visage' }
  if ($n -match 'face_yolo|yolov8.*face|face.*yolo|hand_yolo|person_yolo') { $r += 'détection (Impact)' }
  if ($n -match 'sam_vit|sam2|mobile_sam') { $r += 'SAM' }
  if ($n -match 'ip.?adapter|ipadapter') { $r += 'IP-Adapter' }
  if ($n -match 'instantid|ip-adapter.bin|antelope') { $r += 'InstantID' }
  if ($n -match 'infiniteyou|infinite_you|sim_stage|aes_stage') { $r += 'InfiniteYou' }
  if ($n -match 'ace_?plus|ace\+\+|comfyui_portrait_lora|subject_lora') { $r += 'ACE++' }
  if ($n -match 't5xxl|t5-v1_1|t5_xxl|umt5') { $r += 'T5' }
  if ($n -match '^clip_l|clip-l|clip_l\.|vit-l-14|vit_l_14') { $r += 'CLIP-L' }
  if ($n -match 'sigclip|siglip') { $r += 'SigLIP (Redux)' }
  if ($n -match '^ae\.(safetensors|sft)$|flux.?vae|ae_flux|flux_ae') { $r += 'VAE FLUX' }
  if ($n -match 'qwen') { if ($n -match 'edit') { $r += 'Qwen-Image-Edit' } elseif ($n -match 'vl|2\.5') { $r += 'Qwen VL (encodeur)' } else { $r += 'Qwen' } }
  if ($n -match 'esrgan|ultrasharp|nmkd|siax|swinir|remacri|foolhardy|4x|2x|8x|hat_|_dat|realesr|lsdir|nomos') { $r += 'UPSCALE' }
  if ($n -match 'controlnet|cn_|union|canny|depth|openpose|lineart') { $r += 'ControlNet ?' }
  if ($n -match 'q4_k_m|q4_k_s|q4_0|q5_k|q5_0|q6_k|q8_0|q3_k|q2_k') { $r += ('GGUF ' + ([regex]::Match($n, 'q\d_[a-z0-9_]+').Value.ToUpper())) }
  if ($n -match 'fp8|e4m3|e5m2') { $r += 'fp8' }
  if ($n -match 'nf4') { $r += 'NF4' }
  return ($r -join ', ')
}
# Empreintes officielles des deux LoRA sélectionnés (Hugging Face, vérifiées le 22/12/2026)
$cibles = @(
  @{ nom = 'TheAwakenOne/caricature (CCTUR3)'; taille = 18213812; sha = 'b671077ae649faefa857dfd28f65173f57524f8dcd70b4d18433472f83d38840' },
  @{ nom = 'den123/Caricature-flux (Caricature)'; taille = 612747216; sha = '686e5f3f189a98a2c093e61a63213e5bd7cd750a0d4e1c3cf21858a76754b391' }
)
$trouves = @()
$i = 0
foreach ($m in $modeles) {
  $i++; if ($i % 200 -eq 0) { Write-Progress -Activity 'Lecture des en-têtes' -Status ($i.ToString() + ' / ' + $modeles.Count) -PercentComplete ([int](100 * $i / $modeles.Count)) }
  $m.categorie = Categorie $m; $m.roles = Roles $m
  if (-not $SansEntetes) {
    if ($m.ext -eq '.safetensors' -or $m.ext -eq '.sft') { $h = Lire-Safetensors $m.chemin; $m.archi = $h.archi; $m.lora = $h.lora; $m.rang = $h.rang; $m.dtype = $h.dtype; $m.meta = $h.meta; if ($h.erreur) { $m.erreur = $h.erreur } }
    elseif ($m.ext -eq '.gguf') { $h = Lire-Gguf $m.chemin; $m.archi = 'GGUF ' + $h.archi; $m.gguf_type = $h.type_fichier; if ($h.erreur) { $m.erreur = $h.erreur } }
  }
  foreach ($c in $cibles) {
    if ($m.taille -eq $c.taille) {
      Info ('Contrôle SHA-256 (lecture) : ' + $m.nom)
      try { $hs = (Get-FileHash -LiteralPath $m.chemin -Algorithm SHA256).Hash.ToLower(); if ($hs -eq $c.sha) { $m.roles = 'LORA CARICATURE DÉJÀ PRÉSENT (' + $c.nom + '), ' + $m.roles; $trouves += $c.nom } } catch {}
    }
  }
}
Write-Progress -Activity 'Lecture des en-têtes' -Completed
Bon ('modèles classés : ' + $modeles.Count)

# Doublons potentiels (même nom et même taille) : simplement signalés, rien n'est touché
$doublons = @($modeles | Group-Object { $_.nom.ToLowerInvariant() + '|' + $_.taille } | Where-Object { $_.Count -gt 1 } | ForEach-Object { [ordered]@{ nom = $_.Group[0].nom; taille_mo = Mo $_.Group[0].taille; copies = $_.Count; gaspille_go = Go ($_.Group[0].taille * ($_.Count - 1)); chemins = @($_.Group | ForEach-Object { $_.chemin }) } })

# =============================================================================================
Titre '5. Custom nodes'
# =============================================================================================
$nodes = @()
foreach ($cn in $dossiersCustom.Keys) {
  if ($cn -match '(?i)[\\/]custom_nodes[\\/].+[\\/]custom_nodes$') { continue }
  try { $sous = Get-ChildItem -LiteralPath $cn -Directory -Force -ErrorAction Stop } catch { continue }
  foreach ($d in $sous) {
    if ($d.Name -eq '__pycache__') { continue }
    $url = ''; $commit = ''; $ver = ''
    $gc = Join-Path $d.FullName '.git\config'
    if (Test-Path -LiteralPath $gc) { $m = Select-String -LiteralPath $gc -Pattern '^\s*url\s*=\s*(.+)$' | Select-Object -First 1; if ($m) { $url = $m.Matches[0].Groups[1].Value.Trim() } }
    $hd = Join-Path $d.FullName '.git\HEAD'
    if (Test-Path -LiteralPath $hd) { $hv = (Get-Content -LiteralPath $hd -TotalCount 1); if ($hv -match '^ref:\s*(.+)$') { $rf = Join-Path $d.FullName ('.git\' + $Matches[1].Replace('/', '\')); if (Test-Path -LiteralPath $rf) { $commit = (Get-Content -LiteralPath $rf -TotalCount 1).Substring(0, 8) } else { $commit = $Matches[1] } } else { $commit = $hv.Substring(0, [math]::Min(8, $hv.Length)) } }
    $pp = Join-Path $d.FullName 'pyproject.toml'
    if (Test-Path -LiteralPath $pp) { $m = Select-String -LiteralPath $pp -Pattern '^version\s*=\s*"([^"]+)"' | Select-Object -First 1; if ($m) { $ver = $m.Matches[0].Groups[1].Value } }
    $nodes += [pscustomobject]@{ dossier_custom_nodes = $cn; nom = $d.Name; desactive = ($d.Name -match '\.disabled$' -or $cn -match '\.disabled'); depot = $url; commit = $commit; version = $ver; requirements = (Test-Path -LiteralPath (Join-Path $d.FullName 'requirements.txt')) }
  }
}
Bon ($nodes.Count.ToString() + ' custom nodes dans ' + $dossiersCustom.Count + ' dossier(s) custom_nodes')

# =============================================================================================
Titre '6. Workflows'
# =============================================================================================
$motsCles = [ordered]@{
  'PuLID' = 'pulid'; 'Redux' = 'redux|StyleModel'; 'Kontext' = 'kontext'; 'Caricature' = 'caricat|cctur3'; 'LoRA' = 'LoraLoader|Power Lora|LoraModelLoader'
  'GGUF' = 'gguf'; 'Img2Img' = 'VAEEncode'; 'Upscale' = 'Upscale|UltimateSD|TiledDiffusion|SUPIR'; 'Visage' = 'FaceDetailer|InstantID|IPAdapter|ReActor|FaceRestore|InsightFace|InfiniteYou|ACE'
  'Qwen' = 'qwen'; 'FLUX' = 'flux|DualCLIPLoader|FluxGuidance'
}
$wfs = @()
foreach ($w in $jsonWorkflows) {
  try { $txt = [System.IO.File]::ReadAllText($w) } catch { continue }
  if ($txt -notmatch '"(class_type|type)"\s*:') { continue }
  $types = @{}
  foreach ($m in [regex]::Matches($txt, '"(?:type|class_type)"\s*:\s*"([^"]{2,80})"')) { $types[$m.Groups[1].Value] = 1 }
  $mods = @{}; foreach ($m in [regex]::Matches($txt, '"([^"\\]{1,140}\.(?:safetensors|gguf|sft|pth|pt|ckpt|onnx|bin))"')) { $mods[[System.IO.Path]::GetFileName($m.Groups[1].Value)] = 1 }
  $tags = @(); $score = 0
  foreach ($k in $motsCles.Keys) { if ($txt -match ('(?i)' + $motsCles[$k])) { $tags += $k } }
  foreach ($t in @('PuLID', 'Caricature', 'Kontext', 'Redux', 'Visage')) { if ($tags -contains $t) { $score += 3 } }
  foreach ($t in @('LoRA', 'Img2Img', 'Upscale', 'GGUF', 'FLUX')) { if ($tags -contains $t) { $score += 1 } }
  $wfs += [pscustomobject]@{ fichier = $w; nom = [System.IO.Path]::GetFileName($w); taille_ko = [math]::Round((Get-Item -LiteralPath $w).Length / 1KB, 1); score_caricature = $score; reperes = ($tags -join ', '); nb_types_nodes = $types.Count; types_nodes = @($types.Keys | Sort-Object); modeles_cites = @($mods.Keys | Sort-Object) }
}
$wfs = @($wfs | Sort-Object { - $_.score_caricature }, nom)
Bon ($wfs.Count.ToString() + ' workflows ComfyUI analysés')

# =============================================================================================
Titre '7. Ce qu''il faut pour la caricature : déjà présent ?'
# =============================================================================================
function Cherche([string]$motif, [string]$archi = '') {
  return @($modeles | Where-Object { $_.roles -match $motif -or ($archi -and $_.archi -match $archi) } | Sort-Object taille -Descending | Select-Object -First 8 | ForEach-Object { (Anon $_.chemin) + ' (' + (Mo $_.taille) + ' Mo)' })
}
function NodeRe([string]$motif) { return @($nodes | Where-Object { $_.nom -match $motif -or $_.depot -match $motif } | ForEach-Object { $_.nom + $(if ($_.desactive) { ' (désactivé)' } else { '' }) + ' @ ' + (Anon $_.dossier_custom_nodes) }) }
$besoins = [ordered]@{
  'FLUX dev (modèle de base des 2 LoRA)'         = Cherche 'FLUX dev'
  'FLUX dev en GGUF (Q4/Q5/Q8)'                  = @($modeles | Where-Object { $_.ext -eq '.gguf' -and $_.roles -match 'FLUX dev' } | ForEach-Object { (Anon $_.chemin) + ' (' + (Mo $_.taille) + ' Mo)' })
  'FLUX Kontext dev'                             = Cherche 'FLUX Kontext'
  'Encodeur T5 (fp8/fp16/GGUF)'                  = Cherche 'T5' 'T5'
  'Encodeur CLIP-L'                              = Cherche 'CLIP-L'
  'VAE FLUX (ae.safetensors)'                    = Cherche 'VAE FLUX' 'VAE 16'
  'LoRA caricature TheAwakenOne (CCTUR3)'        = @($modeles | Where-Object { $_.taille -eq 18213812 -or $_.nom -match '(?i)^caricature\.safetensors$' } | ForEach-Object { (Anon $_.chemin) + ' -> ' + $_.roles })
  'LoRA caricature den123 (Caricature)'          = @($modeles | Where-Object { $_.taille -eq 612747216 -or $_.nom -match '(?i)caricature-flux' } | ForEach-Object { (Anon $_.chemin) + ' -> ' + $_.roles })
  'Autres LoRA caricature'                       = @($modeles | Where-Object { $_.nom -match '(?i)caric|cartoon|exaggerat|bobble|big.?head' -and $_.taille -ne 18213812 -and $_.taille -ne 612747216 } | ForEach-Object { (Anon $_.chemin) + ' [' + $_.archi + ']' })
  'PuLID FLUX (pulid_flux_v0.9.x)'               = Cherche 'PuLID' 'PuLID'
  'EVA02-CLIP-L (PuLID)'                         = Cherche 'EVA-CLIP'
  'InsightFace antelopev2 / buffalo_l (dossiers)' = @($antelope | ForEach-Object { Anon $_ })
  'facexlib'                                     = Cherche 'facexlib'
  'FLUX Redux + SigLIP'                          = @(Cherche 'FLUX Redux' 'Redux') + @(Cherche 'SigLIP')
  'Restauration de visage (GFPGAN/CodeFormer)'   = Cherche 'restauration visage'
  'Détection visage (YOLO, SAM)'                 = @(Cherche 'détection') + @(Cherche 'SAM')
  'Upscalers (ESRGAN, UltraSharp...)'            = @($modeles | Where-Object { $_.roles -match 'UPSCALE' -or $_.categorie -eq 'upscale_models' -or $_.archi -match 'Upscaler' } | Select-Object -First 20 | ForEach-Object { (Anon $_.chemin) + ' (' + (Mo $_.taille) + ' Mo)' })
  'Qwen-Image-Edit'                              = Cherche 'Qwen-Image-Edit'
  'InfiniteYou / ACE++ / InstantID / IP-Adapter' = @(Cherche 'InfiniteYou') + @(Cherche 'ACE') + @(Cherche 'InstantID') + @(Cherche 'IP-Adapter')
  'Node GGUF (ComfyUI-GGUF)'                     = NodeRe '(?i)gguf'
  'Node PuLID-Flux'                              = NodeRe '(?i)pulid'
  'Node InsightFace / ReActor / IPAdapter'       = NodeRe '(?i)insightface|reactor|ipadapter|instantid'
  'Node Impact Pack (FaceDetailer)'              = NodeRe '(?i)impact'
  'Node Ultimate SD Upscale'                     = NodeRe '(?i)ultimate|upscale'
  'Node KJNodes / rgthree / Easy-Use / Manager'  = NodeRe '(?i)kjnodes|rgthree|easy-use|easyuse|manager'
  'Node Florence2 / WD14 (description photo)'    = NodeRe '(?i)florence|wd14|tagger|joycaption|ollama'
}
foreach ($k in $besoins.Keys) { $v = @($besoins[$k] | Where-Object { $_ }); if ($v.Count) { Bon ($k + ' : ' + $v.Count) } else { Alerte ($k + ' : absent') } }

# =============================================================================================
Titre '8. Écriture du rapport'
# =============================================================================================
$tot = 0; foreach ($m in $modeles) { $tot += $m.taille }
$json = [ordered]@{ version = $Version; date = (Get-Date).ToString('s'); duree_min = [math]::Round(((Get-Date) - $debut).TotalMinutes, 1); materiel = $mat; installations = $installs; python = $pyInfos; chemins_supplementaires = $extra; liens = $liens; besoins = $besoins; lora_deja_presents = $trouves; doublons = $doublons; custom_nodes = $nodes; workflows = $wfs; modeles = $modeles }
$jtxt = Anon ($json | ConvertTo-Json -Depth 8 -Compress)
[System.IO.File]::WriteAllText((Join-Path $Sortie 'inventaire.json'), $jtxt, (New-Object System.Text.UTF8Encoding($false)))

$csv = $modeles | ForEach-Object { [pscustomobject]@{ categorie = $_.categorie; roles = $_.roles; archi = $_.archi; lora = $_.lora; rang = $_.rang; nom = $_.nom; taille_mo = (Mo $_.taille); dtype = $_.dtype; meta = $_.meta; date = $_.date; chemin = (Anon $_.chemin) } }
$csv | Sort-Object categorie, nom | Export-Csv -LiteralPath (Join-Path $Sortie 'modeles.csv') -NoTypeInformation -Encoding UTF8 -Delimiter ';'
$nodes | ForEach-Object { [pscustomobject]@{ nom = $_.nom; desactive = $_.desactive; depot = $_.depot; commit = $_.commit; version = $_.version; dossier = (Anon $_.dossier_custom_nodes) } } | Export-Csv -LiteralPath (Join-Path $Sortie 'custom-nodes.csv') -NoTypeInformation -Encoding UTF8 -Delimiter ';'
$wfs | ForEach-Object { [pscustomobject]@{ score = $_.score_caricature; reperes = $_.reperes; nom = $_.nom; nodes = ($_.types_nodes -join ' | '); modeles = ($_.modeles_cites -join ' | '); fichier = (Anon $_.fichier) } } | Export-Csv -LiteralPath (Join-Path $Sortie 'workflows.csv') -NoTypeInformation -Encoding UTF8 -Delimiter ';'

$md = New-Object System.Text.StringBuilder
function L([string]$t = '') { [void]$md.AppendLine($t) }
L ('# Inventaire ComfyUI — ' + (Get-Date -Format 'dd/MM/yyyy HH:mm') + ' — lecture seule'); L
L ('Version du script : ' + $Version + ' · durée : ' + $json.duree_min + ' min · aucun fichier modifié.'); L
L '## Matériel'
L ('- ' + $mat.windows + ' · RAM ' + $mat.ram_go + ' Go')
foreach ($g in $mat.gpu) { L ('- GPU ' + $g.nom + ' · VRAM ' + $g.vram + ' (utilisée ' + $g.utilisee + ') · pilote ' + $g.pilote + ' · CUDA pilote ' + $mat.cuda_pilote) }
foreach ($d in $mat.disques) { L ('- Disque ' + $d.lettre + ' ' + $d.taille_go + ' Go, libre ' + $d.libre_go + ' Go') }
L; L '## Installations ComfyUI'
foreach ($i in $installs) { L ('- **' + $i.type + '** : ' + (Anon ([string]$i.racine + [string]$i.base)) + $(if ($i.version) { ' · v' + $i.version } else { '' })) }
foreach ($p in $pyInfos) { $o = $p.infos; $pk = ($o.paquets.PSObject.Properties | ForEach-Object { $_.Name + ' ' + $_.Value }) -join ', '
  L ('- Python ' + (Anon $p.python) + ' : Python ' + $o.python + ' · CUDA torch ' + $o.torch_cuda + ' · GPU OK ' + $o.cuda_ok + ' ' + $o.capacite + ' · ' + $pk) }
L; L '## Chemins supplémentaires de modèles'
foreach ($e in $extra) { L ('### ' + (Anon $e.fichier)); L '```yaml'; L (Anon $e.contenu); L '```' }
L; L '## Besoins de la caricature : déjà présents ?'
foreach ($k in $besoins.Keys) { $v = @($besoins[$k] | Where-Object { $_ }); if ($v.Count) { L ('- ✅ **' + $k + '**'); foreach ($x in $v) { L ('  - ' + $x) } } else { L ('- ❌ **' + $k + '** : absent') } }
L; L ('## Modèles : ' + $modeles.Count + ' fichiers, ' + (Go $tot) + ' Go')
foreach ($g in ($modeles | Group-Object categorie | Sort-Object Count -Descending)) { $s = 0; foreach ($x in $g.Group) { $s += $x.taille }; L ('- ' + $g.Name + ' : ' + $g.Count + ' fichiers, ' + (Go $s) + ' Go') }
L; L '### LoRA FLUX'
foreach ($m in ($modeles | Where-Object { $_.lora -and $_.archi -eq 'FLUX' } | Sort-Object nom)) { L ('- ' + $m.nom + ' · ' + (Mo $m.taille) + ' Mo · rang ' + $m.rang + ' · ' + $m.meta + ' · ' + (Anon (Split-Path $m.chemin -Parent))) }
L; L '### Modèles de diffusion (hors LoRA) FLUX, Qwen, GGUF'
foreach ($m in ($modeles | Where-Object { -not $_.lora -and ($_.archi -match 'FLUX|Qwen|GGUF|Wan|SDXL' -or $_.roles -match 'FLUX|Qwen') -and $_.taille -gt 1GB } | Sort-Object archi, nom)) { L ('- [' + $m.archi + '] ' + $m.nom + ' · ' + (Go $m.taille) + ' Go · ' + $m.dtype + ' · ' + (Anon (Split-Path $m.chemin -Parent))) }
L; L '### Doublons potentiels (même nom, même taille) — signalés seulement'
foreach ($d in $doublons) { L ('- ' + $d.nom + ' × ' + $d.copies + ' (' + $d.gaspille_go + ' Go en double)'); foreach ($c in $d.chemins) { L ('  - ' + (Anon $c)) } }
L; L ('## Custom nodes : ' + $nodes.Count)
foreach ($n in ($nodes | Sort-Object nom)) { L ('- ' + $n.nom + $(if ($n.desactive) { ' (désactivé)' } else { '' }) + ' · ' + $n.depot + ' · ' + $n.commit + $(if ($n.version) { ' · v' + $n.version } else { '' }) + ' · ' + (Anon $n.dossier_custom_nodes)) }
L; L '## Workflows les plus utiles pour la caricature (score)'
foreach ($w in ($wfs | Select-Object -First 40)) { L ('- **' + $w.score_caricature + '** · ' + $w.nom + ' · ' + $w.reperes + ' · ' + (Anon $w.fichier)) }
L; L ('Liens/jonctions non suivis : ' + $liens.Count + ' · dossiers inaccessibles : ' + $refus)
foreach ($x in ($liens | Select-Object -First 50)) { L ('- ' + (Anon $x.lien) + ' -> ' + (Anon $x.cible)) }
[System.IO.File]::WriteAllText((Join-Path $Sortie 'RAPPORT-INVENTAIRE.md'), $md.ToString(), (New-Object System.Text.UTF8Encoding($true)))

$zip = $Sortie + '.zip'
try { Compress-Archive -Path (Join-Path $Sortie '*') -DestinationPath $zip -Force; Bon ('ZIP à m''envoyer : ' + $zip) } catch { Alerte ('ZIP impossible : ' + $_.Exception.Message + ' (envoie le dossier)') }
Write-Host ''
Write-Host ('Terminé en ' + $json.duree_min + ' min. RIEN n''a été modifié, téléchargé ni installé.') -ForegroundColor Green
Write-Host ('Envoie-moi : ' + $zip) -ForegroundColor Green
Write-Host 'Il ne contient ni photo, ni clé, ni ton nom d''utilisateur (remplacé par %USERPROFILE%). Relis-le si tu veux avant de l''envoyer.'
# Ouvre l'Explorateur sur le ZIP à envoyer (lecture seule, rien n'est modifié)
try { if (Test-Path -LiteralPath $zip) { Start-Process explorer.exe -ArgumentList ('/select,"' + $zip + '"') } else { Start-Process explorer.exe -ArgumentList ('"' + $Sortie + '"') } } catch {}
