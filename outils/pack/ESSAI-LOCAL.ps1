<#
.SYNOPSIS
  ORIA FUN STUDIO (ORIA PRO 3.4 + ORIA EASY 4.3) - essai sur CET ordinateur, sans rien installer.
.DESCRIPTION
  Petit serveur web local intégré à Windows PowerShell (aucun Node.js, aucun téléchargement, aucun droit administrateur).
  Il sert le dossier « 00 - Essai\site » du pack sur http://localhost:8643/ et ouvre le navigateur :
     http://localhost:8643/        ORIA PRO 3.4 (essai)
     http://localhost:8643/easy/   ORIA EASY 4.3 (essai, Portrait Studio inclus)
  « localhost » est une adresse sûre pour le navigateur : la caméra en direct et le mode hors connexion y fonctionnent.
  Rien n'est publié sur Internet. Le serveur n'écoute que sur cet ordinateur. Fermer la fenêtre l'arrête.
  Ne modifie pas la politique d'exécution de Windows (le lanceur .cmd utilise -ExecutionPolicy Bypass pour cette fenêtre seulement).
.PARAMETER Port
  Port local (8643 par défaut).
.PARAMETER SansNavigateur
  N'ouvre pas le navigateur (tests).
#>
[CmdletBinding()]
param([int]$Port = 8643, [switch]$SansNavigateur, [string]$Dossier = '')

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
if (-not $Dossier) { $Dossier = Join-Path (Join-Path $PSScriptRoot '..') (Join-Path '00 - Essai' 'site') }
$Racine = [System.IO.Path]::GetFullPath($Dossier).TrimEnd('\', '/')
$RacineSep = $Racine + [System.IO.Path]::DirectorySeparatorChar
if (-not (Test-Path -LiteralPath (Join-Path $Racine 'index.html'))) {
  Write-Host ('ARRÊT : dossier d''essai introuvable (' + $Racine + '). Décompresse tout le ZIP avant de lancer.') -ForegroundColor Red; exit 1
}
$Types = @{
  '.html' = 'text/html; charset=utf-8'; '.htm' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.webmanifest' = 'application/manifest+json'; '.wasm' = 'application/wasm'
  '.task' = 'application/octet-stream'; '.tflite' = 'application/octet-stream'; '.mp4' = 'video/mp4'; '.webm' = 'video/webm'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.webp' = 'image/webp'; '.svg' = 'image/svg+xml'
  '.ico' = 'image/x-icon'; '.txt' = 'text/plain; charset=utf-8'; '.md' = 'text/plain; charset=utf-8'; '.woff2' = 'font/woff2'; '.mp3' = 'audio/mpeg'
}
$http = New-Object System.Net.HttpListener
$http.Prefixes.Add('http://localhost:' + $Port + '/')
try { $http.Start() } catch {
  Write-Host ('ARRÊT : le port ' + $Port + ' est déjà utilisé (un autre essai est peut-être ouvert ?). Ferme l''autre fenêtre ou relance avec -Port 8650.') -ForegroundColor Red; exit 1
}
$base = 'http://localhost:' + $Port + '/'
Write-Host ''
Write-Host 'ORIA FUN STUDIO - essai sur cet ordinateur' -ForegroundColor Magenta
Write-Host ('  ORIA PRO 3.4  : ' + $base)
Write-Host ('  ORIA EASY 4.3 : ' + $base + 'easy/')
Write-Host '  Laisse cette fenêtre ouverte pendant l''essai. Ferme-la pour arrêter.'
Write-Host '  Rien n''est publié sur Internet. Tes clés et créations d''essai restent séparées des applications officielles.'
Write-Host ''
if (-not $SansNavigateur) { try { Start-Process ($base + 'easy/') } catch {} }

while ($http.IsListening) {
  try { $ctx = $http.GetContext() } catch { break }
  $req = $ctx.Request; $res = $ctx.Response
  try {
    $res.Headers.Add('Cache-Control', 'no-cache'); $res.Headers.Add('X-Content-Type-Options', 'nosniff')
    if ($req.HttpMethod -ne 'GET' -and $req.HttpMethod -ne 'HEAD') { $res.StatusCode = 405; $res.Close(); continue }
    $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
    if ($rel -match '(^|[\\/])\.\.([\\/]|$)' -or $rel.Contains([char]0)) { $res.StatusCode = 400; $res.Close(); continue }
    $f = [System.IO.Path]::GetFullPath((Join-Path $Racine $rel))
    if ($f -ne $Racine -and -not $f.StartsWith($RacineSep, [System.StringComparison]::OrdinalIgnoreCase)) { $res.StatusCode = 403; $res.Close(); continue }
    if (Test-Path -LiteralPath $f -PathType Container) {
      if (-not $req.Url.AbsolutePath.EndsWith('/')) { $res.StatusCode = 301; $res.RedirectLocation = $req.Url.AbsolutePath + '/'; $res.Close(); continue }
      $f = Join-Path $f 'index.html'
    }
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) {
      $res.StatusCode = 404; $nf = Join-Path $Racine '404.html'
      if (Test-Path -LiteralPath $nf) { $f = $nf } else { $res.Close(); continue }
    }
    $ext = [System.IO.Path]::GetExtension($f).ToLowerInvariant()
    $res.ContentType = $(if ($Types.ContainsKey($ext)) { $Types[$ext] } else { 'application/octet-stream' })
    $bytes = [System.IO.File]::ReadAllBytes($f)
    $res.ContentLength64 = $bytes.Length
    if ($req.HttpMethod -eq 'GET') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
    $res.Close()
  } catch { try { $res.StatusCode = 500; $res.Close() } catch {} }
}
