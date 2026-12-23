<#
.SYNOPSIS
  ORIA & DJ.O 2027 - finalisation de la clé USB familiale, en une seule opération :
    1. icônes personnalisées des dossiers « 01 - SANS CLE API », « 02 - AVEC CLE API » et « IPTV BOX APK »
       (desktop.ini avec chemin RELATIF : les icônes suivent la clé quelle que soit sa lettre) ;
    2. compléments IPTV (Android, Android TV, Apple) et « GUIDE IPTV FAMILIAL.html » dans « IPTV BOX APK » ;
    3. mise à jour de SHA256.json en gardant son format, puis fichier remis en masqué.

  Ce script NE formate RIEN, NE SUPPRIME AUCUN fichier, NE RENOMME AUCUN dossier et N'ÉCRASE AUCUN fichier personnel :
  si un fichier du même nom existe déjà avec un autre contenu, la nouvelle version est ajoutée à côté, avec « (2027) » dans son nom.
  Seuls les fichiers que ce script a lui-même installés lors d'un passage précédent peuvent être mis à jour.
  Avant toute modification, desktop.ini, SHA256.json et les attributs sont sauvegardés sur l'ordinateur :
  Documents\ORIA-USB-sauvegardes\<date>\  (retour possible avec -Restaurer).

.PARAMETER Lecteur
  Lettre de la clé (par défaut : recherche automatique, N: en priorité).
.PARAMETER Racine
  Pour les essais : dossier qui joue le rôle de la clé (au lieu d'un lecteur).
.PARAMETER Restaurer
  Dossier de sauvegarde à remettre en place (desktop.ini, SHA256.json, attributs). Les fichiers ajoutés restent.
.PARAMETER SansConfirmation
  Ne pose pas la question « O / N » (essais automatiques).
#>
[CmdletBinding()]
param(
  [string]$Lecteur = '',
  [string]$Racine = '',
  [string]$Restaurer = '',
  [switch]$SansConfirmation
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$Paquet   = Split-Path -Parent $PSScriptRoot
$Contenu  = Join-Path $Paquet 'contenu'
$SurWindows = ($env:OS -eq 'Windows_NT')
$Dossiers = @(
  @{ Nom = '01 - SANS CLE API'; Icone = '01-applications-gratuites.ico';    Info = 'Applications gratuites - sans clé API, prêtes à l''emploi' },
  @{ Nom = '02 - AVEC CLE API'; Icone = '02-applications-avec-cle-api.ico'; Info = 'Applications avec clé API - fonctions avancées' },
  @{ Nom = 'IPTV BOX APK';      Icone = '03-iptv-box-apk.ico';              Info = 'IPTV BOX APK - applications et guide IPTV' }
)
$NomIconeCle  = '.icone-dossier.ico'        # le point le masque aussi sur Android
$NomManifeste = 'SHA256.json'
$NomTrace     = '.oria-usb-2027.json'       # liste des fichiers installés par ce script (masqué)
$Suffixe      = ' (2027)'
$Exclus       = @('System Volume Information', '$RECYCLE.BIN', 'RECYCLER', '.Trashes', '.Spotlight-V100', '.fseventsd')

function Titre([string]$t) { Write-Host ''; Write-Host ('=== ' + $t + ' ===') -ForegroundColor Cyan }
function Bon([string]$t)   { Write-Host ('  [OK] ' + $t) -ForegroundColor Green }
function Info([string]$t)  { Write-Host ('  ' + $t) }
function Avert([string]$t) { Write-Host ('  [!] ' + $t) -ForegroundColor Yellow }
function Arret([string]$t) { Write-Host ''; Write-Host ('ARRÊT : ' + $t) -ForegroundColor Red; Write-Host 'Rien n''a été supprimé.'; exit 1 }

# ---------------------------------------------------------------------------------------------------------------
# JSON : lecteur et écrivain qui CONSERVENT l'ordre des clés, les nombres tels qu'écrits et les textes de date
# (ConvertFrom-Json transforme les dates et les nombres différemment selon la version de PowerShell).
# ---------------------------------------------------------------------------------------------------------------
if (-not ('OriaJson' -as [type])) {
Add-Type -Language CSharp -TypeDefinition @'
using System; using System.Collections.Generic; using System.Globalization; using System.Text;
public class JNum { public string Raw; public JNum(string r) { Raw = r; } public override string ToString() { return Raw; } }
public class JObj {
  public List<string> Keys = new List<string>(); public Dictionary<string, object> Map = new Dictionary<string, object>();
  public bool Has(string k) { return Map.ContainsKey(k); }
  public object Get(string k) { object v; return Map.TryGetValue(k, out v) ? v : null; }
  public void Set(string k, object v) { if (!Map.ContainsKey(k)) Keys.Add(k); Map[k] = v; }
  public void Remove(string k) { if (Map.Remove(k)) Keys.Remove(k); }
  public JObj CloneShallow() { JObj o = new JObj(); foreach (string k in Keys) o.Set(k, Map[k]); return o; }
}
public static class OriaJson {
  public static object Parse(string s) { int i = 0; Ws(s, ref i); object v = Val(s, ref i); Ws(s, ref i); if (i != s.Length) throw new Exception("JSON : texte en trop à la position " + i); return v; }
  static void Ws(string s, ref int i) { while (i < s.Length && (s[i] == ' ' || s[i] == '\t' || s[i] == '\r' || s[i] == '\n')) i++; }
  static object Val(string s, ref int i) {
    if (i >= s.Length) throw new Exception("JSON incomplet");
    char c = s[i];
    if (c == '{') { i++; JObj o = new JObj(); Ws(s, ref i); if (s[i] == '}') { i++; return o; }
      while (true) { Ws(s, ref i); string k = Str(s, ref i); Ws(s, ref i); if (s[i] != ':') throw new Exception("JSON : « : » attendu à " + i); i++; Ws(s, ref i);
        o.Set(k, Val(s, ref i)); Ws(s, ref i); if (s[i] == ',') { i++; continue; } if (s[i] == '}') { i++; return o; } throw new Exception("JSON : « , » ou « } » attendu à " + i); } }
    if (c == '[') { i++; List<object> a = new List<object>(); Ws(s, ref i); if (s[i] == ']') { i++; return a; }
      while (true) { Ws(s, ref i); a.Add(Val(s, ref i)); Ws(s, ref i); if (s[i] == ',') { i++; continue; } if (s[i] == ']') { i++; return a; } throw new Exception("JSON : « , » ou « ] » attendu à " + i); } }
    if (c == '"') return Str(s, ref i);
    if (string.CompareOrdinal(s, i, "true", 0, 4) == 0) { i += 4; return true; }
    if (string.CompareOrdinal(s, i, "false", 0, 5) == 0) { i += 5; return false; }
    if (string.CompareOrdinal(s, i, "null", 0, 4) == 0) { i += 4; return null; }
    int st = i; while (i < s.Length && "+-0123456789.eE".IndexOf(s[i]) >= 0) i++;
    if (i == st) throw new Exception("JSON : valeur inattendue à " + i);
    return new JNum(s.Substring(st, i - st));
  }
  static string Str(string s, ref int i) {
    if (s[i] != '"') throw new Exception("JSON : texte attendu à " + i); i++; StringBuilder b = new StringBuilder();
    while (true) { char c = s[i++]; if (c == '"') break;
      if (c == '\\') { char e = s[i++];
        switch (e) { case 'n': b.Append('\n'); break; case 'r': b.Append('\r'); break; case 't': b.Append('\t'); break; case 'b': b.Append('\b'); break; case 'f': b.Append('\f'); break;
          case 'u': b.Append((char)Convert.ToInt32(s.Substring(i, 4), 16)); i += 4; break; default: b.Append(e); break; } }
      else b.Append(c); }
    return b.ToString();
  }
  public static string Write(object v, string indent, string nl, bool asciiOnly, bool escSlash) { StringBuilder b = new StringBuilder(); W(b, v, indent, nl, asciiOnly, escSlash, 0); return b.ToString(); }
  static void Ind(StringBuilder b, string indent, int n) { for (int k = 0; k < n; k++) b.Append(indent); }
  static void W(StringBuilder b, object v, string ind, string nl, bool ascii, bool esl, int d) {
    if (v == null) { b.Append("null"); return; }
    if (v is bool) { b.Append(((bool)v) ? "true" : "false"); return; }
    if (v is JNum) { b.Append(((JNum)v).Raw); return; }
    if (v is string) { Q(b, (string)v, ascii, esl); return; }
    if (v is int || v is long || v is double || v is decimal || v is float) { b.Append(Convert.ToString(v, CultureInfo.InvariantCulture)); return; }
    JObj o = v as JObj;
    if (o != null) { if (o.Keys.Count == 0) { b.Append("{}"); return; } b.Append('{');
      for (int k = 0; k < o.Keys.Count; k++) { b.Append(k == 0 ? "" : ","); if (ind.Length > 0) { b.Append(nl); Ind(b, ind, d + 1); }
        Q(b, o.Keys[k], ascii, esl); b.Append(ind.Length > 0 ? ": " : ":"); W(b, o.Map[o.Keys[k]], ind, nl, ascii, esl, d + 1); }
      if (ind.Length > 0) { b.Append(nl); Ind(b, ind, d); } b.Append('}'); return; }
    System.Collections.IList a = v as System.Collections.IList;
    if (a != null) { if (a.Count == 0) { b.Append("[]"); return; } b.Append('[');
      for (int k = 0; k < a.Count; k++) { b.Append(k == 0 ? "" : ","); if (ind.Length > 0) { b.Append(nl); Ind(b, ind, d + 1); } W(b, a[k], ind, nl, ascii, esl, d + 1); }
      if (ind.Length > 0) { b.Append(nl); Ind(b, ind, d); } b.Append(']'); return; }
    Q(b, v.ToString(), ascii, esl);
  }
  static void Q(StringBuilder b, string s, bool ascii, bool esl) {
    b.Append('"');
    foreach (char c in s) {
      switch (c) { case '"': b.Append("\\\""); break; case '\\': b.Append("\\\\"); break; case '\n': b.Append("\\n"); break; case '\r': b.Append("\\r"); break; case '\t': b.Append("\\t"); break;
        case '/': b.Append(esl ? "\\/" : "/"); break;
        default: if (c < 0x20 || (ascii && c > 0x7e)) b.Append("\\u" + ((int)c).ToString("x4")); else b.Append(c); break; }
    }
    b.Append('"');
  }
}
'@
}

# ---------------------------------------------------------------------------------------------------------------
# Outils fichiers
# ---------------------------------------------------------------------------------------------------------------
function Get-Sha([string]$p) { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant() }
function Test-Masque([IO.FileSystemInfo]$f) {
  if ($SurWindows) { return [bool]($f.Attributes -band ([IO.FileAttributes]::Hidden -bor [IO.FileAttributes]::System)) }
  return ($f.Name.StartsWith('.') -or $f.Name -ieq 'desktop.ini')
}
function Set-Attributs([string]$p, [string[]]$Plus) {
  if (-not $SurWindows) { return }
  $args2 = @(); foreach ($a in $Plus) { $args2 += ('+' + $a) }
  & attrib.exe @args2 "$p" | Out-Null
}
function Clear-Attributs([string]$p) { if ($SurWindows -and (Test-Path -LiteralPath $p)) { & attrib.exe -h -s -r "$p" | Out-Null } }
function Write-Octets([string]$p, [byte[]]$o) {
  # écrit via un fichier temporaire, puis remplace : jamais de fichier à moitié écrit
  $tmp = $p + '.oria-tmp'
  [IO.File]::WriteAllBytes($tmp, $o)
  if (Test-Path -LiteralPath $p) { Clear-Attributs $p; [IO.File]::Copy($tmp, $p, $true); Remove-Item -LiteralPath $tmp -Force }
  else { Move-Item -LiteralPath $tmp -Destination $p }
}
function Get-Relatif([string]$base, [string]$p) { return $p.Substring($base.TrimEnd('\', '/').Length).TrimStart('\', '/') }

# ---------------------------------------------------------------------------------------------------------------
# Restauration
# ---------------------------------------------------------------------------------------------------------------
if ($Restaurer -eq 'choisir') {
  $docs0 = [Environment]::GetFolderPath('MyDocuments'); if (-not $docs0) { $docs0 = $HOME }
  $base0 = Join-Path $docs0 'ORIA-USB-sauvegardes'
  $liste0 = @(Get-ChildItem -LiteralPath $base0 -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending)
  if ($liste0.Count -eq 0) { Arret ('aucune sauvegarde dans ' + $base0) }
  Write-Host 'Sauvegardes disponibles (la plus récente en premier) :'
  for ($k = 0; $k -lt $liste0.Count; $k++) { Write-Host ("  {0} - {1}" -f ($k + 1), $liste0[$k].Name) }
  $r0 = Read-Host 'Numéro à restaurer (Entrée = 1)'; if (-not $r0) { $r0 = '1' }
  $Restaurer = $liste0[[int]$r0 - 1].FullName
}
if ($Restaurer) {
  Titre 'Restauration des réglages sauvegardés'
  $att = Join-Path $Restaurer 'attributs.json'
  if (-not (Test-Path -LiteralPath $att)) { Arret ('sauvegarde introuvable : ' + $Restaurer) }
  $s = [IO.File]::ReadAllText($att, [Text.Encoding]::UTF8) | ConvertFrom-Json
  $cle = $s.racine
  if ($Racine) { $cle = $Racine }
  if (-not (Test-Path -LiteralPath $cle)) { Arret ('clé introuvable : ' + $cle + ' (branche-la, ou indique -Lecteur / -Racine)') }
  foreach ($e in $s.elements) {
    $dest = Join-Path $cle $e.chemin
    $copie = Join-Path (Join-Path $Restaurer 'fichiers') $e.chemin
    if ($e.type -eq 'fichier' -and $e.existait -and (Test-Path -LiteralPath $copie -PathType Leaf)) { Write-Octets $dest ([IO.File]::ReadAllBytes($copie)); Bon ('remis : ' + $e.chemin) }
    elseif (-not $e.existait -and (Test-Path -LiteralPath $dest) -and $e.type -eq 'fichier') {
      # le fichier n'existait pas avant : il est simplement masqué et neutralisé, pas supprimé
      if ($e.chemin -like '*desktop.ini') { Clear-Attributs $dest; Rename-Item -LiteralPath $dest -NewName ('desktop.ini.oria-' + (Get-Date -Format 'yyyyMMdd-HHmmss')); Bon ('icône désactivée : ' + $e.chemin) }
    }
    if ($SurWindows -and (Test-Path -LiteralPath $dest) -and $e.attributs) { (Get-Item -LiteralPath $dest -Force).Attributes = [IO.FileAttributes]$e.attributs }
  }
  Bon 'Restauration terminée. Les fichiers IPTV ajoutés sont conservés.'
  exit 0
}

# ---------------------------------------------------------------------------------------------------------------
# 1. Vérifications : paquet complet, bonne clé
# ---------------------------------------------------------------------------------------------------------------
Write-Host ''
Write-Host 'ORIA & DJ.O 2027 - finalisation de la clé USB familiale' -ForegroundColor Magenta
Write-Host 'Aucun formatage, aucune suppression, aucun écrasement de tes fichiers.'

Titre 'Vérification du paquet'
$sums = Join-Path $Paquet 'SHA256SUMS.txt'
if (-not (Test-Path -LiteralPath $Contenu) -or -not (Test-Path -LiteralPath $sums)) { Arret 'dossier « contenu » ou SHA256SUMS.txt absent : décompresse tout le ZIP (clic droit > Extraire tout) puis relance.' }
$nbOk = 0
foreach ($l in [IO.File]::ReadAllLines($sums, [Text.Encoding]::UTF8)) {
  if ($l -notmatch '^([0-9a-f]{64})  (.+)$') { continue }
  $f = Join-Path $Paquet ($Matches[2] -replace '/', [IO.Path]::DirectorySeparatorChar)
  if (-not (Test-Path -LiteralPath $f)) { Arret ('fichier manquant dans le paquet : ' + $Matches[2]) }
  if ((Get-Sha $f) -ne $Matches[1]) { Arret ('fichier abîmé dans le paquet : ' + $Matches[2] + ' (retélécharge le ZIP)') }
  $nbOk++
}
Bon ("$nbOk fichiers du paquet vérifiés (SHA-256)")

Titre 'Recherche de la clé USB'
function Test-Cle([string]$r) { foreach ($d in $Dossiers) { if (-not (Test-Path -LiteralPath (Join-Path $r $d.Nom) -PathType Container)) { return $false } }; return $true }
$Cle = $null
if ($Racine) {
  if (-not (Test-Cle $Racine)) { Arret ('les trois dossiers attendus ne sont pas dans ' + $Racine) }
  $Cle = (Resolve-Path -LiteralPath $Racine).Path
} else {
  $cands = @()
  foreach ($d in [IO.DriveInfo]::GetDrives()) {
    if (-not $d.IsReady) { continue }
    if ($Lecteur -and ($d.Name.Substring(0, 1) -ne $Lecteur.Substring(0, 1).ToUpper())) { continue }
    if (Test-Cle $d.RootDirectory.FullName) { $cands += $d }
  }
  if ($cands.Count -eq 0) {
    Arret ('clé USB non trouvée. Branche la clé SanDisk (habituellement N:) : elle doit contenir « 01 - SANS CLE API », « 02 - AVEC CLE API » et « IPTV BOX APK ».')
  }
  $choix = $cands | Where-Object { $_.Name -like 'N*' } | Select-Object -First 1
  if (-not $choix) {
    if ($cands.Count -gt 1) {
      Info 'Plusieurs lecteurs ont les trois dossiers :'
      for ($k = 0; $k -lt $cands.Count; $k++) { Info ("  {0} - {1} ({2})" -f ($k + 1), $cands[$k].Name, $cands[$k].VolumeLabel) }
      $r = Read-Host 'Numéro de la clé à finaliser'
      $choix = $cands[[int]$r - 1]
    } else { $choix = $cands[0] }
  }
  $Cle = $choix.RootDirectory.FullName
  $go = [math]::Round($choix.TotalSize / 1GB, 1)
  Bon ("clé trouvée : {0}  nom « {1} », {2}, {3} Go, type {4}" -f $choix.Name, $choix.VolumeLabel, $choix.DriveFormat, $go, $choix.DriveType)
  if ($choix.DriveType -ne 'Removable') { Avert 'Windows ne la classe pas comme « amovible » (normal pour certaines clés SanDisk rapides).' }
}
foreach ($d in $Dossiers) { Bon ('dossier présent : ' + $d.Nom) }
$Manifeste = Join-Path $Cle $NomManifeste
if (Test-Path -LiteralPath $Manifeste) { Bon 'SHA256.json présent' } else { Avert 'SHA256.json absent à la racine : il sera créé (masqué).' }

# Place libre
$aCopier = Get-ChildItem -LiteralPath (Join-Path $Contenu 'IPTV BOX APK') -Recurse -File
$besoin = ($aCopier | Measure-Object Length -Sum).Sum + 2MB
foreach ($d in $Dossiers) { $besoin += (Get-Item -LiteralPath (Join-Path (Join-Path $Contenu 'icones') $d.Icone)).Length }
$libre = $null
try { $libre = (New-Object IO.DriveInfo($Cle)).AvailableFreeSpace } catch {}
if ($libre -ne $null -and $libre -lt $besoin) { Arret ('place insuffisante sur la clé : il faut {0:N1} Mo' -f ($besoin / 1MB)) }

Titre 'Ce qui va être fait'
Info '1. Icônes personnalisées pour les 3 dossiers (desktop.ini + icône masqués, chemin relatif).'
Info ('2. Compléments IPTV et guide dans « IPTV BOX APK » ({0} fichiers ; aucun fichier existant remplacé).' -f $aCopier.Count)
Info '3. Mise à jour de SHA256.json (même format), remis en masqué.'
Info 'Sauvegarde préalable sur cet ordinateur. Aucune suppression, aucun formatage.'
if (-not $SansConfirmation) {
  $r = Read-Host 'Tape O puis Entrée pour lancer (ou N pour annuler)'
  if ($r -notmatch '^[oOyY]') { Write-Host 'Annulé : rien n''a été modifié.' -ForegroundColor Yellow; exit 0 }
}

# ---------------------------------------------------------------------------------------------------------------
# 2. Sauvegarde
# ---------------------------------------------------------------------------------------------------------------
Titre 'Sauvegarde'
$docs = [Environment]::GetFolderPath('MyDocuments'); if (-not $docs) { $docs = $HOME }
$Sauv = Join-Path (Join-Path $docs 'ORIA-USB-sauvegardes') (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path (Join-Path $Sauv 'fichiers') -Force | Out-Null
$ElemListe = New-Object Collections.Generic.List[object]
function Sauver([string]$rel, [string]$type) {
  $p = Join-Path $Cle $rel; $ex = Test-Path -LiteralPath $p; $att = $null
  if ($ex) {
    $it = Get-Item -LiteralPath $p -Force; $att = [int]$it.Attributes
    if ($type -eq 'fichier') { $dst = Join-Path (Join-Path $Sauv 'fichiers') $rel; New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null; [IO.File]::Copy($p, $dst, $true) }
  }
  $ElemListe.Add([pscustomobject]@{ chemin = $rel; type = $type; existait = $ex; attributs = $att })
}
Sauver $NomManifeste 'fichier'; Sauver $NomTrace 'fichier'
foreach ($d in $Dossiers) {
  Sauver $d.Nom 'dossier'
  Sauver (Join-Path $d.Nom 'desktop.ini') 'fichier'
  Sauver (Join-Path $d.Nom $NomIconeCle) 'fichier'
}
$inv = Get-ChildItem -LiteralPath (Join-Path $Cle 'IPTV BOX APK') -Recurse -Force -File | ForEach-Object { "{0}`t{1}" -f (Get-Relatif $Cle $_.FullName), $_.Length }
[IO.File]::WriteAllLines((Join-Path $Sauv 'inventaire-IPTV-avant.txt'), [string[]]@($inv), (New-Object Text.UTF8Encoding($false)))
[IO.File]::WriteAllText((Join-Path $Sauv 'attributs.json'), (@{ racine = $Cle; date = (Get-Date).ToString('s'); elements = $ElemListe.ToArray() } | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding($false)))
Bon ('sauvegarde : ' + $Sauv)
$Journal = New-Object Collections.Generic.List[string]
function J([string]$t) { $Journal.Add($t) }

# Trace des fichiers déjà installés par ce script (pour pouvoir les mettre à jour sans toucher aux fichiers personnels)
$TracePath = Join-Path $Cle $NomTrace
$Trace = @{}
if (Test-Path -LiteralPath $TracePath) {
  try { $t = [OriaJson]::Parse([IO.File]::ReadAllText($TracePath, [Text.Encoding]::UTF8)); foreach ($k in $t.Keys) { $Trace[$k] = [string]$t.Get($k) } } catch { Avert 'trace précédente illisible : ignorée' }
}
$NouvelleTrace = @{}
foreach ($k in $Trace.Keys) { $NouvelleTrace[$k] = $Trace[$k] }

function Installer-Fichier([string]$src, [string]$rel) {
  # rel : chemin relatif à la racine de la clé. Retourne le chemin relatif réellement écrit (ou existant identique).
  $dst = Join-Path $Cle $rel
  $h = Get-Sha $src
  New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
  if (Test-Path -LiteralPath $dst) {
    $hd = Get-Sha $dst
    if ($hd -eq $h) { J ('identique, conservé : ' + $rel); $NouvelleTrace[$rel.Replace('\', '/')] = $h; return $rel }
    $cleTrace = $rel.Replace('\', '/')
    if ($Trace.ContainsKey($cleTrace) -and $Trace[$cleTrace] -eq $hd) {
      Write-Octets $dst ([IO.File]::ReadAllBytes($src)); J ('mis à jour (fichier installé en 2027, non modifié depuis) : ' + $rel)
      $NouvelleTrace[$cleTrace] = $h; return $rel
    }
    # fichier personnel ou modifié : on ne le touche pas, on ajoute à côté
    $dir = Split-Path -Parent $rel; $base = [IO.Path]::GetFileNameWithoutExtension($rel); $ext = [IO.Path]::GetExtension($rel)
    $rel2 = Join-Path $dir ($base + $Suffixe + $ext)
    $dst2 = Join-Path $Cle $rel2
    if ((Test-Path -LiteralPath $dst2) -and ((Get-Sha $dst2) -eq $h)) { J ('déjà présent à côté : ' + $rel2); $NouvelleTrace[$rel2.Replace('\', '/')] = $h; return $rel2 }
    Write-Octets $dst2 ([IO.File]::ReadAllBytes($src)); J ('fichier existant conservé, nouvelle version ajoutée à côté : ' + $rel2)
    $NouvelleTrace[$rel2.Replace('\', '/')] = $h; return $rel2
  }
  Write-Octets $dst ([IO.File]::ReadAllBytes($src)); J ('ajouté : ' + $rel)
  $NouvelleTrace[$rel.Replace('\', '/')] = $h; return $rel
}

# ---------------------------------------------------------------------------------------------------------------
# 3. Compléments IPTV
# ---------------------------------------------------------------------------------------------------------------
Titre 'Compléments IPTV'
$srcIptv = Join-Path $Contenu 'IPTV BOX APK'
$ecrits = @()
foreach ($f in $aCopier) {
  $rel = Join-Path 'IPTV BOX APK' (Get-Relatif $srcIptv $f.FullName)
  $ecrits += Installer-Fichier $f.FullName $rel
}
Bon ('{0} fichiers IPTV en place (voir le journal pour le détail)' -f $ecrits.Count)

# ---------------------------------------------------------------------------------------------------------------
# 4. Icônes des dossiers
# ---------------------------------------------------------------------------------------------------------------
Titre 'Icônes des dossiers'
function Lire-Ini([string]$p) {
  $o = [IO.File]::ReadAllBytes($p)
  if ($o.Length -ge 2 -and $o[0] -eq 0xFF -and $o[1] -eq 0xFE) { return [Text.Encoding]::Unicode.GetString($o, 2, $o.Length - 2) }
  if ($o.Length -ge 3 -and $o[0] -eq 0xEF -and $o[1] -eq 0xBB -and $o[2] -eq 0xBF) { return [Text.Encoding]::UTF8.GetString($o, 3, $o.Length - 3) }
  return [Text.Encoding]::Default.GetString($o)
}
function Fusion-Ini([string]$ancien, [string]$icone, [string]$info) {
  # garde toutes les lignes existantes ; remplace seulement les clés d'icône de [.ShellClassInfo]
  $lignes = @(); if ($ancien) { $lignes = $ancien -split "`r?`n" }
  $sortie = New-Object Collections.Generic.List[string]; $dans = $false; $vu = $false
  $remplace = '^(IconResource|IconFile|IconIndex)\s*='
  foreach ($l in $lignes) {
    if ($l -match '^\s*\[(.+)\]\s*$') {
      if ($dans -and -not $vu) { $sortie.Add("IconResource=$icone,0"); $sortie.Add("IconFile=$icone"); $sortie.Add('IconIndex=0'); $vu = $true }
      $dans = ($Matches[1] -ieq '.ShellClassInfo')
      $sortie.Add($l); continue
    }
    if ($dans -and $l -match $remplace) {
      if (-not $vu) { $sortie.Add("IconResource=$icone,0"); $sortie.Add("IconFile=$icone"); $sortie.Add('IconIndex=0'); $vu = $true }
      continue
    }
    $sortie.Add($l)
  }
  if ($dans -and -not $vu) { $sortie.Add("IconResource=$icone,0"); $sortie.Add("IconFile=$icone"); $sortie.Add('IconIndex=0'); $vu = $true }
  if (-not $vu) {
    $tete = @('[.ShellClassInfo]', "IconResource=$icone,0", "IconFile=$icone", 'IconIndex=0', "InfoTip=$info")
    while ($sortie.Count -gt 0 -and [string]::IsNullOrWhiteSpace($sortie[$sortie.Count - 1])) { $sortie.RemoveAt($sortie.Count - 1) }
    if ($sortie.Count -gt 0) { $tete += '' }
    $tout = New-Object Collections.Generic.List[string]; $tout.AddRange([string[]]$tete); $tout.AddRange($sortie); $sortie = $tout
  }
  while ($sortie.Count -gt 0 -and [string]::IsNullOrWhiteSpace($sortie[$sortie.Count - 1])) { $sortie.RemoveAt($sortie.Count - 1) }
  return (($sortie -join "`r`n") + "`r`n")
}
foreach ($d in $Dossiers) {
  $dossier = Join-Path $Cle $d.Nom
  $icoSrc = Join-Path (Join-Path $Contenu 'icones') $d.Icone
  $icoDst = Join-Path $dossier $NomIconeCle
  if ((Test-Path -LiteralPath $icoDst) -and (Get-Sha $icoDst) -eq (Get-Sha $icoSrc)) { J ('icône identique : ' + $d.Nom) }
  else { Write-Octets $icoDst ([IO.File]::ReadAllBytes($icoSrc)); J ('icône posée : ' + (Join-Path $d.Nom $NomIconeCle)) }
  $NouvelleTrace[($d.Nom + '/' + $NomIconeCle)] = (Get-Sha $icoSrc)
  $ini = Join-Path $dossier 'desktop.ini'
  $ancien = ''; if (Test-Path -LiteralPath $ini) { $ancien = Lire-Ini $ini }
  $nouveau = Fusion-Ini $ancien $NomIconeCle $d.Info
  # UTF-16 LE avec BOM : format standard de Windows pour desktop.ini (accents sûrs)
  $oct = [byte[]](0xFF, 0xFE) + [Text.Encoding]::Unicode.GetBytes($nouveau)
  Write-Octets $ini $oct
  Set-Attributs $ini @('s', 'h'); Set-Attributs $icoDst @('s', 'h')
  # Le dossier doit porter l'attribut Lecture seule (ou Système) pour que Windows lise desktop.ini.
  # Sur un dossier, « lecture seule » ne protège PAS son contenu : on peut toujours y ajouter et modifier des fichiers.
  Set-Attributs $dossier @('r')
  Bon ('icône appliquée : ' + $d.Nom)
}

# Trace (masquée)
$to = New-Object JObj; foreach ($k in ($NouvelleTrace.Keys | Sort-Object)) { $to.Set($k, $NouvelleTrace[$k]) }
Write-Octets $TracePath ((New-Object Text.UTF8Encoding($false)).GetBytes([OriaJson]::Write($to, '  ', "`r`n", $false, $false) + "`r`n"))
Set-Attributs $TracePath @('h')

# ---------------------------------------------------------------------------------------------------------------
# 5. SHA256.json, dans son format d'origine
# ---------------------------------------------------------------------------------------------------------------
Titre 'Mise à jour de SHA256.json'
function Test-Hex64($v) { return (($v -is [string]) -and ($v -match '^[0-9a-fA-F]{64}$')) }
function Get-Forme($v) {
  # 'dict' : { "chemin": "hash" } ; 'dictobj' : { "chemin": { "sha256": ... } } ; 'liste' : [ { "chemin": ..., "sha256": ... } ]
  if ($v -is [JObj] -and $v.Keys.Count -gt 0) {
    $hex = 0; $obj = 0
    foreach ($k in $v.Keys) { $x = $v.Get($k); if (Test-Hex64 $x) { $hex++ } elseif ($x -is [JObj]) { foreach ($kk in $x.Keys) { if (Test-Hex64 $x.Get($kk)) { $obj++; break } } } }
    if ($hex -ge [math]::Max(1, $v.Keys.Count * 0.8)) { return 'dict' }
    if ($obj -ge [math]::Max(1, $v.Keys.Count * 0.8)) { return 'dictobj' }
  }
  if ($v -is [Collections.IList] -and $v.Count -gt 0 -and $v[0] -is [JObj]) { foreach ($kk in $v[0].Keys) { if (Test-Hex64 $v[0].Get($kk)) { return 'liste' } } }
  return $null
}
$Format = @{ Forme = 'liste'; Conteneur = 'files'; Encapsule = $true; Sep = '/'; Prefixe = ''; Maj = $false; CleHash = 'sha256'; CleChemin = 'path'; CleTaille = 'size'; CleDate = $null; Indent = '  '; NL = "`r`n"; Bom = $false; Ascii = $false; Slash = $false; FinNL = $true }
$racineJson = $null; $existant = $false
if (Test-Path -LiteralPath $Manifeste) {
  $octets = [IO.File]::ReadAllBytes($Manifeste)
  $Format.Bom = ($octets.Length -ge 3 -and $octets[0] -eq 0xEF -and $octets[1] -eq 0xBB -and $octets[2] -eq 0xBF)
  $texte = [Text.Encoding]::UTF8.GetString($octets); if ($Format.Bom) { $texte = $texte.Substring(1) }
  try { $racineJson = [OriaJson]::Parse($texte) } catch { Arret ('SHA256.json illisible, laissé tel quel : ' + $_.Exception.Message) }
  $existant = $true
  $Format.NL = "`n"; if ($texte -match "`r`n") { $Format.NL = "`r`n" }
  $Format.FinNL = ($texte -match "(`r?`n)$")
  $m = [regex]::Match($texte, "`n([ `t]+)[`"\[{]"); if ($m.Success) { $Format.Indent = $m.Groups[1].Value } else { $Format.Indent = '' }
  # indentation d'un seul niveau = la plus petite rencontrée
  $min = $null; foreach ($mm in [regex]::Matches($texte, "`n([ `t]+)\S")) { $l = $mm.Groups[1].Value; if ($min -eq $null -or $l.Length -lt $min.Length) { $min = $l } }; if ($min) { $Format.Indent = $min }
  $Format.Ascii = ($texte -match '\\u00[a-fA-F0-9]{2}') -and ($texte -notmatch '[^\x00-\x7F]')
  $Format.Slash = ($texte -match '\\/')
  $forme = Get-Forme $racineJson
  if ($forme) { $Format.Forme = $forme; $Format.Encapsule = $false; $conteneur = $racineJson }
  elseif ($racineJson -is [JObj]) {
    $conteneur = $null
    foreach ($k in $racineJson.Keys) { $f = Get-Forme $racineJson.Get($k); if ($f) { $Format.Forme = $f; $Format.Conteneur = $k; $conteneur = $racineJson.Get($k); break } }
    if (-not $conteneur) { Arret 'format de SHA256.json non reconnu : fichier laissé tel quel (sauvegardé). Envoie-le-moi pour adapter le script.' }
  } else { Arret 'format de SHA256.json non reconnu : fichier laissé tel quel (sauvegardé).' }
  # chemins d'exemple
  $exemples = @(); $exHash = @()
  if ($Format.Forme -eq 'dict') { $exemples = @($conteneur.Keys | Select-Object -First 50); $exHash = @($exemples | ForEach-Object { $conteneur.Get($_) }) }
  elseif ($Format.Forme -eq 'dictobj') {
    $exemples = @($conteneur.Keys | Select-Object -First 50); $o0 = $conteneur.Get($exemples[0])
    foreach ($kk in $o0.Keys) { if (Test-Hex64 $o0.Get($kk)) { $Format.CleHash = $kk; break } }
    $exHash = @($exemples | ForEach-Object { $conteneur.Get($_).Get($Format.CleHash) })
  } else {
    $o0 = $conteneur[0]
    foreach ($kk in $o0.Keys) { if (Test-Hex64 $o0.Get($kk)) { $Format.CleHash = $kk; break } }
    $Format.CleChemin = $null
    foreach ($kk in $o0.Keys) { if ($kk -match '^(path|chemin|file|fichier|filename|name|nom|relpath|relative_?path|chemin_?relatif)$' -and $o0.Get($kk) -is [string]) { $Format.CleChemin = $kk; break } }
    if (-not $Format.CleChemin) { foreach ($kk in $o0.Keys) { $x = $o0.Get($kk); if ($kk -ne $Format.CleHash -and $x -is [string] -and $x -match '[\\/.]') { $Format.CleChemin = $kk; break } } }
    if (-not $Format.CleChemin) { Arret 'SHA256.json : impossible de trouver le champ du chemin. Fichier laissé tel quel.' }
    $exemples = @($conteneur | Select-Object -First 50 | ForEach-Object { $_.Get($Format.CleChemin) }); $exHash = @($conteneur | Select-Object -First 50 | ForEach-Object { $_.Get($Format.CleHash) })
  }
  if ($Format.Forme -ne 'dict') {
    $o0 = $(if ($Format.Forme -eq 'liste') { $conteneur[0] } else { $conteneur.Get(@($conteneur.Keys)[0]) })
    $Format.CleTaille = $null; $Format.CleDate = $null
    foreach ($kk in $o0.Keys) {
      if (-not $Format.CleTaille -and $kk -match '^(size|taille|bytes|octets|length|longueur|size_?bytes|taille_?octets)$') { $Format.CleTaille = $kk }
      if (-not $Format.CleDate -and $kk -match '(date|modif|mtime|time|horodat|updated|lastwrite)') { $Format.CleDate = $kk }
    }
  }
  $Format.Sep = '/'; if (@($exemples | Where-Object { $_ -match '\\' }).Count -gt 0) { $Format.Sep = '\' }
  $e0 = [string]$exemples[0]
  if ($e0 -match '^[A-Za-z]:[\\/]') { $Format.Prefixe = 'lecteur' } elseif ($e0 -match '^\.[\\/]') { $Format.Prefixe = '.' + $Format.Sep } elseif ($e0 -match '^[\\/]') { $Format.Prefixe = $Format.Sep } else { $Format.Prefixe = '' }
  $Format.Maj = (@($exHash | Where-Object { $_ -cmatch '[A-F]' }).Count -gt 0)
  # Portée : seulement les dossiers de premier niveau déjà présents dans le manifeste (et la racine si elle y figure)
  $Portee = @{}; $racineIncluse = $false
  $tous = $(if ($Format.Forme -eq 'liste') { @($conteneur | ForEach-Object { $_.Get($Format.CleChemin) }) } else { @($conteneur.Keys) })
  foreach ($c in $tous) {
    $r = ([string]$c) -replace '^[A-Za-z]:', '' -replace '^\.?[\\/]', ''
    $p = $r -split '[\\/]'
    if ($p.Count -le 1) { $racineIncluse = $true } else { $Portee[$p[0].ToLowerInvariant()] = $true }
  }
  # Fichiers masqués : inclus seulement si le manifeste en contenait déjà
  $InclureMasques = $false
  foreach ($c in ($tous | Select-Object -First 5000)) {
    $r = ([string]$c) -replace '^[A-Za-z]:', '' -replace '^\.?[\\/]', ''
    $fp = Join-Path $Cle ($r -replace '[\\/]', [IO.Path]::DirectorySeparatorChar)
    if (Test-Path -LiteralPath $fp -PathType Leaf) { if (Test-Masque (Get-Item -LiteralPath $fp -Force)) { $InclureMasques = $true; break } }
  }
} else {
  $racineJson = New-Object JObj
  $racineJson.Set('generated', (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss')); $racineJson.Set('algorithm', 'SHA-256')
  $conteneur = New-Object Collections.Generic.List[object]; $racineJson.Set('files', $conteneur)
  $Portee = $null; $racineIncluse = $true; $InclureMasques = $false
}
Info ("format : {0}{1}, séparateur « {2} », empreintes en {3}" -f $Format.Forme, $(if ($Format.Encapsule) { ' dans « ' + $Format.Conteneur + ' »' } else { '' }), $Format.Sep, $(if ($Format.Maj) { 'MAJUSCULES' } else { 'minuscules' }))

function Format-Date([object]$exemple, [datetime]$d) {
  if ($exemple -is [JNum]) { $n = [double]::Parse($exemple.Raw, [Globalization.CultureInfo]::InvariantCulture); $u = [DateTimeOffset]$d
    if ($n -gt 100000000000) { return New-Object JNum ([string]$u.ToUnixTimeMilliseconds()) } else { return New-Object JNum ([string]$u.ToUnixTimeSeconds()) } }
  $s = [string]$exemple
  if ($s -match '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$') { if ($Matches[1]) { return $d.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ') } else { return $d.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') } }
  if ($s -match '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?[+-]\d\d:\d\d$') { if ($Matches[1]) { return $d.ToString('yyyy-MM-ddTHH:mm:ss.fffzzz') } else { return $d.ToString('yyyy-MM-ddTHH:mm:sszzz') } }
  if ($s -match '^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$') { return $d.ToString('yyyy-MM-dd HH:mm:ss') }
  if ($s -match '^\d{4}-\d\d-\d\d \d\d:\d\d$') { return $d.ToString('yyyy-MM-dd HH:mm') }
  if ($s -match '^\d\d/\d\d/\d{4} \d\d:\d\d:\d\d$') { return $d.ToString('dd/MM/yyyy HH:mm:ss') }
  if ($s -match '^\d\d/\d\d/\d{4} \d\d:\d\d$') { return $d.ToString('dd/MM/yyyy HH:mm') }
  if ($s -match '^\d\d/\d\d/\d{4}$') { return $d.ToString('dd/MM/yyyy') }
  if ($s -match '^\d{4}-\d\d-\d\d$') { return $d.ToString('yyyy-MM-dd') }
  return $d.ToString('yyyy-MM-ddTHH:mm:ss')
}
function Ecrire-Chemin([string]$rel) {
  $c = $rel -replace '[\\/]', $Format.Sep
  if ($Format.Prefixe -eq 'lecteur') { return $Cle.Substring(0, 2) + $Format.Sep + $c }
  return $Format.Prefixe + $c
}

# Liste des fichiers de la clé dans la portée
Info 'Calcul des empreintes SHA-256 (peut prendre quelques minutes pour les gros fichiers)...'
$liste = New-Object Collections.Generic.List[object]
$pile = New-Object Collections.Generic.Stack[string]; $pile.Push($Cle)
while ($pile.Count -gt 0) {
  $dir = $pile.Pop()
  foreach ($it in (Get-ChildItem -LiteralPath $dir -Force)) {
    $rel = Get-Relatif $Cle $it.FullName
    $haut = ($rel -split '[\\/]')[0]
    if ($Exclus -contains $haut) { continue }
    if ($it.PSIsContainer) {
      if ($dir -eq $Cle -and $Portee -and -not $Portee.ContainsKey($haut.ToLowerInvariant())) { continue }
      $pile.Push($it.FullName); continue
    }
    if ($dir -eq $Cle -and -not $racineIncluse) { continue }
    if ($it.Name -ieq $NomManifeste -and $dir -eq $Cle) { continue }
    if ($it.Name -like '*.oria-tmp') { continue }
    if (-not $InclureMasques -and (Test-Masque $it)) { continue }
    $liste.Add($it)
  }
}
$anciens = @{}
if ($existant) {
  if ($Format.Forme -eq 'liste') { foreach ($e in $conteneur) { $anciens[(([string]$e.Get($Format.CleChemin)) -replace '^[A-Za-z]:', '' -replace '^\.?[\\/]', '' -replace '\\', '/').ToLowerInvariant()] = $e } }
  else { foreach ($k in $conteneur.Keys) { $anciens[(([string]$k) -replace '^[A-Za-z]:', '' -replace '^\.?[\\/]', '' -replace '\\', '/').ToLowerInvariant()] = $k } }
}
$n = 0; $tot = $liste.Count; $total = [long]0
$entrees = New-Object Collections.Generic.List[object]
$modele = $null; if ($existant -and $Format.Forme -eq 'liste') { $modele = $conteneur[0] } elseif ($existant -and $Format.Forme -eq 'dictobj') { $modele = $conteneur.Get(@($conteneur.Keys)[0]) }
$nouvDict = New-Object JObj
foreach ($it in ($liste | Sort-Object { (Get-Relatif $Cle $_.FullName).Replace('\', '/').ToLowerInvariant() })) {
  $n++; Write-Progress -Activity 'SHA256.json' -Status (Get-Relatif $Cle $it.FullName) -PercentComplete ([int](100 * $n / [math]::Max(1, $tot)))
  $rel = Get-Relatif $Cle $it.FullName
  $h = Get-Sha $it.FullName; if ($Format.Maj) { $h = $h.ToUpperInvariant() }
  $total += $it.Length
  $cleN = $rel.Replace('\', '/').ToLowerInvariant()
  if ($Format.Forme -eq 'dict') {
    $k = $(if ($anciens.ContainsKey($cleN)) { [string]$anciens[$cleN] } else { Ecrire-Chemin $rel })
    $nouvDict.Set($k, $h); continue
  }
  if ($Format.Forme -eq 'dictobj') {
    if ($anciens.ContainsKey($cleN)) { $k = [string]$anciens[$cleN]; $o = $conteneur.Get($k).CloneShallow() } else { $k = Ecrire-Chemin $rel; $o = New-Object JObj; if ($modele) { foreach ($kk in $modele.Keys) { $o.Set($kk, $null) } } }
  } else {
    if ($anciens.ContainsKey($cleN)) { $o = $anciens[$cleN].CloneShallow() }
    else { $o = New-Object JObj; if ($modele) { foreach ($kk in $modele.Keys) { $o.Set($kk, $null) } }; $o.Set($Format.CleChemin, (Ecrire-Chemin $rel)) }
  }
  $o.Set($Format.CleHash, $h)
  if ($Format.CleTaille) { $o.Set($Format.CleTaille, (New-Object JNum ([string]$it.Length))) }
  if ($Format.CleDate) { $ex = $(if ($modele) { $modele.Get($Format.CleDate) } else { '' }); $o.Set($Format.CleDate, (Format-Date $ex $it.LastWriteTime)) }
  # autres champs inconnus d'une nouvelle entrée : valeur vide du même type que le modèle
  if ($modele) { foreach ($kk in $modele.Keys) { if ($o.Get($kk) -eq $null -and $modele.Get($kk) -ne $null) { $mv = $modele.Get($kk)
        if ($mv -is [string]) { $o.Set($kk, '') } elseif ($mv -is [JNum]) { $o.Set($kk, (New-Object JNum '0')) } elseif ($mv -is [bool]) { $o.Set($kk, $false) } } } }
  if ($Format.Forme -eq 'dictobj') { $nouvDict.Set($k, $o) } else { $entrees.Add($o) }
}
Write-Progress -Activity 'SHA256.json' -Completed
$nouveauConteneur = $(if ($Format.Forme -eq 'liste') { $entrees } else { $nouvDict })
if ($Format.Encapsule) {
  $racineJson.Set($Format.Conteneur, $nouveauConteneur)
  foreach ($k in @($racineJson.Keys)) {
    if ($k -eq $Format.Conteneur) { continue }
    $v = $racineJson.Get($k)
    if ($k -match '(date|generat|g[eé]n[eé]r|cr[eé]{1,2}|updated|maj|horodat|timestamp|modif)' -and ($v -is [string] -or $v -is [JNum])) { $racineJson.Set($k, (Format-Date $v (Get-Date))) }
    elseif ($k -match '(total.*(size|taille|bytes|octets)|(size|taille|bytes|octets).*total)' -and $v -is [JNum]) { $racineJson.Set($k, (New-Object JNum ([string]$total))) }
    elseif ($k -match '^(count|total|nombre|nb|nb_?fichiers|files?_?count|nombre_?(de_?)?fichiers|total_?files|file_?count)$' -and $v -is [JNum]) { $racineJson.Set($k, (New-Object JNum ([string]$n))) }
  }
  $final = $racineJson
} else { $final = $nouveauConteneur }
$json = [OriaJson]::Write($final, $Format.Indent, $Format.NL, $Format.Ascii, $Format.Slash)
if ($Format.FinNL) { $json += $Format.NL }
$oct = (New-Object Text.UTF8Encoding($Format.Bom)).GetPreamble() + (New-Object Text.UTF8Encoding($false)).GetBytes($json)
Write-Octets $Manifeste ([byte[]]$oct)
Set-Attributs $Manifeste @('h')
Bon ("SHA256.json : {0} fichiers, format conservé, masqué" -f $n)
if ($Portee) { if (-not $Portee.ContainsKey('iptv box apk')) { Avert 'le dossier IPTV BOX APK ne figurait pas dans SHA256.json : sa portée est conservée telle quelle.' } }

# ---------------------------------------------------------------------------------------------------------------
# 6. Contrôle final
# ---------------------------------------------------------------------------------------------------------------
Titre 'Contrôle final'
$erreurs = 0
foreach ($f in $aCopier) {
  $rel = Join-Path 'IPTV BOX APK' (Get-Relatif $srcIptv $f.FullName)
  $ok = $false
  foreach ($cand in @($rel, (Join-Path (Split-Path -Parent $rel) ([IO.Path]::GetFileNameWithoutExtension($rel) + $Suffixe + [IO.Path]::GetExtension($rel))))) {
    $p = Join-Path $Cle $cand; if ((Test-Path -LiteralPath $p) -and (Get-Sha $p) -eq (Get-Sha $f.FullName)) { $ok = $true; break }
  }
  if (-not $ok) { $erreurs++; Avert ('copie non vérifiée : ' + $rel) }
}
if ($erreurs -eq 0) { Bon ('{0} fichiers IPTV identiques au paquet' -f $aCopier.Count) }
foreach ($d in $Dossiers) {
  $dos = Join-Path $Cle $d.Nom; $ico = Join-Path $dos $NomIconeCle; $ini = Join-Path $dos 'desktop.ini'
  $o = [IO.File]::ReadAllBytes($ico)
  $icoOk = ($o.Length -gt 6 -and $o[0] -eq 0 -and $o[1] -eq 0 -and $o[2] -eq 1 -and $o[3] -eq 0 -and ($o[4] + 256 * $o[5]) -ge 1)
  $iniOk = ((Lire-Ini $ini) -match ('IconResource=' + [regex]::Escape($NomIconeCle) + ',0'))
  $attOk = $true
  if ($SurWindows) { $attOk = [bool]((Get-Item -LiteralPath $dos -Force).Attributes -band ([IO.FileAttributes]::ReadOnly -bor [IO.FileAttributes]::System)) -and [bool]((Get-Item -LiteralPath $ini -Force).Attributes -band [IO.FileAttributes]::Hidden) }
  if ($icoOk -and $iniOk -and $attOk) { Bon ("{0} : icône ICO ({1} tailles), desktop.ini relatif, attributs corrects" -f $d.Nom, ($o[4] + 256 * $o[5])) } else { $erreurs++; Avert ($d.Nom + ' : icône à vérifier') }
}
try { $null = [OriaJson]::Parse([IO.File]::ReadAllText($Manifeste, [Text.Encoding]::UTF8).TrimStart([char]0xFEFF)); Bon 'SHA256.json relu sans erreur' } catch { $erreurs++; Avert 'SHA256.json illisible après écriture : restaure la sauvegarde' }

# Rafraîchir l'Explorateur (les icônes apparaissent sans redémarrer)
if ($SurWindows) {
  try {
    if (-not ('OriaNs.OriaShell' -as [type])) { Add-Type -Namespace 'OriaNs' -Name OriaShell -MemberDefinition '[DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern void SHChangeNotify(int e, uint f, string a, IntPtr b);' }
    foreach ($d in $Dossiers) { [OriaNs.OriaShell]::SHChangeNotify(0x00002000, 0x0005, (Join-Path $Cle $d.Nom), [IntPtr]::Zero) }  # SHCNE_UPDATEDIR, SHCNF_PATHW
    [OriaNs.OriaShell]::SHChangeNotify(0x08000000, 0x0000, $null, [IntPtr]::Zero)                                                 # SHCNE_ASSOCCHANGED
    Bon 'Explorateur actualisé'
  } catch { Avert 'actualisation de l''Explorateur impossible : retire et rebranche la clé si les icônes n''apparaissent pas.' }
}

$journalFichier = Join-Path $Sauv 'journal-installation.txt'
[IO.File]::WriteAllLines($journalFichier, [string[]]$Journal, (New-Object Text.UTF8Encoding($false)))
Write-Host ''
if ($erreurs -eq 0) { Write-Host 'TERMINÉ : la clé est finalisée.' -ForegroundColor Green } else { Write-Host ("TERMINÉ AVEC {0} POINT(S) À VÉRIFIER (voir ci-dessus)." -f $erreurs) -ForegroundColor Yellow }
Info ('Journal et sauvegarde : ' + $Sauv)
Info ('Retour arrière des réglages : RESTAURER LES REGLAGES.cmd, puis choisir ce dossier.')
Info 'Si une icône ne change pas tout de suite : retire la clé (Éjecter) et rebranche-la.'
if ($erreurs -gt 0) { exit 2 }
exit 0
