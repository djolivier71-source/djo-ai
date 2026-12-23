#!/usr/bin/env python3
"""Crée « GUIDE IPTV FAMILIAL.html » : un seul fichier, hors connexion (logos et images intégrés), mode sombre.
Usage : python3 creer-guide-iptv.py <simple-icons/icons> <entete.webp> <sortie.html>
Logos Android, Apple, Google Play, App Store, VLC : Simple Icons (CC0), marques de leurs propriétaires.
"""
import base64, re, sys, html
ICONS, ENTETE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]

def si(name, color):
    d = re.search(r' d="([^"]+)"', open(f'{ICONS}/{name}.svg', encoding='utf-8').read()).group(1)
    return f'<svg class="lg" viewBox="0 0 24 24" aria-hidden="true"><path fill="{color}" d="{d}"/></svg>'

ANDROID = si('android', '#3DDC84'); APPLE = si('apple', '#ffffff'); PLAY = si('googleplay', '#34d399')
APPSTORE = si('appstore', '#38bdf8'); VLC = si('vlcmediaplayer', '#ff8800')
TV = ('<svg class="lg" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" '
      'stroke-linejoin="round"><rect x="2" y="7" width="20" height="13" rx="2"/><path d="m17 2-5 5-5-5"/></svg>')
FIRE = ('<svg class="lg" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fb923c" stroke-width="2" stroke-linecap="round" '
        'stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 '
        '5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.2.3 1.4 1.3 2.7 2.5 2.7z"/></svg>')
IMG = 'data:image/webp;base64,' + base64.b64encode(open(ENTETE, 'rb').read()).decode()

def ext(url, label, cls='btn'):
    return f'<a class="{cls}" href="{html.escape(url)}" target="_blank" rel="noopener noreferrer">{label}</a>'

# ---------- Illustrations (dessins simples, aucune capture d'écran de marque) ----------
def phone(title, lines, accent):
    rows = ''.join(f'<rect x="22" y="{70+i*34}" width="116" height="24" rx="6" fill="{"%s" % accent if i==len(lines)-1 else "#1f2937"}"/>'
                   f'<text x="80" y="{87+i*34}" text-anchor="middle" font-size="11" fill="{"#0b0f1a" if i==len(lines)-1 else "#e5e7eb"}" '
                   f'font-family="Segoe UI,Arial" font-weight="700">{html.escape(t)}</text>' for i, t in enumerate(lines))
    return (f'<svg class="ill" viewBox="0 0 160 260" role="img" aria-label="{html.escape(title)}"><rect x="8" y="4" width="144" height="252" rx="22" '
            f'fill="#0b1020" stroke="{accent}" stroke-width="4"/><rect x="58" y="14" width="44" height="6" rx="3" fill="#334155"/>'
            f'<text x="80" y="48" text-anchor="middle" font-size="13" fill="{accent}" font-family="Segoe UI,Arial" font-weight="800">{html.escape(title)}</text>'
            f'{rows}</svg>')

def tvill(title, lines, accent):
    rows = ''.join(f'<rect x="{30+i*88}" y="70" width="80" height="54" rx="8" fill="{accent if i==len(lines)-1 else "#1f2937"}"/>'
                   f'<text x="{70+i*88}" y="102" text-anchor="middle" font-size="11" fill="{"#0b0f1a" if i==len(lines)-1 else "#e5e7eb"}" '
                   f'font-family="Segoe UI,Arial" font-weight="700">{html.escape(t)}</text>' for i, t in enumerate(lines))
    return (f'<svg class="ill wide" viewBox="0 0 320 200" role="img" aria-label="{html.escape(title)}"><rect x="6" y="6" width="308" height="160" rx="12" '
            f'fill="#0b1020" stroke="{accent}" stroke-width="4"/><text x="160" y="44" text-anchor="middle" font-size="15" fill="{accent}" '
            f'font-family="Segoe UI,Arial" font-weight="800">{html.escape(title)}</text>{rows}<rect x="140" y="168" width="40" height="8" fill="#334155"/>'
            f'<rect x="110" y="176" width="100" height="8" rx="4" fill="#334155"/></svg>')

REMOTE = ('<svg class="ill" viewBox="0 0 120 260" role="img" aria-label="Télécommande : flèches et bouton OK"><rect x="20" y="6" width="80" height="248" rx="36" '
          'fill="#111827" stroke="#fbbf24" stroke-width="4"/><circle cx="60" cy="86" r="32" fill="#1f2937"/><circle cx="60" cy="86" r="14" fill="#fbbf24"/>'
          '<text x="60" y="91" text-anchor="middle" font-size="12" font-weight="800" fill="#0b0f1a" font-family="Segoe UI,Arial">OK</text>'
          '<path d="M60 58l-6 8h12zM60 114l-6-8h12zM32 86l8-6v12zM88 86l-8-6v12z" fill="#e5e7eb"/>'
          '<circle cx="40" cy="150" r="11" fill="#374151"/><path d="M36 150h8M36 150l4-4M36 150l4 4" stroke="#fff" stroke-width="2"/>'
          '<circle cx="80" cy="150" r="11" fill="#374151"/><path d="M75 152l5-6 5 6v5h-10z" fill="#fff"/>'
          '<text x="40" y="178" text-anchor="middle" font-size="9" fill="#9ca3af" font-family="Segoe UI,Arial">Retour</text>'
          '<text x="80" y="178" text-anchor="middle" font-size="9" fill="#9ca3af" font-family="Segoe UI,Arial">Accueil</text></svg>')

FORM_M3U = phone('Liste M3U', ['Nom : Famille', 'Lien : http://…', 'Enregistrer'], '#22d3ee')
FORM_XT = phone('Xtream Codes', ['Serveur : http://…', 'Utilisateur', 'Mot de passe', 'Se connecter'], '#c084fc')

# ---------- Données des applications (liens officiels) ----------
L = {
 'tvz_play': 'https://play.google.com/store/apps/details?id=com.ottplay.ottplay',
 'vlc_play': 'https://play.google.com/store/apps/details?id=org.videolan.vlc',
 'tivi_play': 'https://play.google.com/store/apps/details?id=ar.tvplayer.tv',
 'dl_play': 'https://play.google.com/store/apps/details?id=com.esaba.downloader',
 'dl_amazon': 'https://www.amazon.fr/dp/B01N0BP507',
 'vlc_amazon': 'https://www.amazon.fr/dp/B00U65KQMQ',
 'vlc_ios': 'https://apps.apple.com/fr/app/vlc-media-player/id650377962',
 'smarters_ios': 'https://apps.apple.com/fr/app/smarters-player-lite/id1628995509',
 'vlc_apk': 'https://www.videolan.org/vlc/download-android.html',
}

CSS = r'''
:root{color-scheme:dark;--bg:#070a14;--card:#0f1424;--line:#24304d;--txt:#f1f5f9;--mut:#b6c2d9;--cy:#22d3ee;--vi:#c084fc;--or:#fb923c;--gr:#34d399;--ye:#fbbf24;--re:#f87171}
*{box-sizing:border-box}html{font-size:20px}
body{margin:0;background:radial-gradient(1200px 600px at 10% -10%,#1e1b4b 0,transparent 60%),radial-gradient(900px 500px at 100% 0,#431407 0,transparent 55%),var(--bg);
 color:var(--txt);font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;line-height:1.55}
main{max-width:1040px;margin:0 auto;padding:18px 18px 80px}
header.hero{display:flex;gap:22px;align-items:center;flex-wrap:wrap;padding:18px;border-radius:26px;background:linear-gradient(135deg,#1a1033,#2a0f0a);border:2px solid #7c2d12;box-shadow:0 0 40px #f9731633}
header.hero img{width:170px;height:170px;border-radius:22px}
h1{font-size:2.1rem;line-height:1.15;margin:.1em 0;background:linear-gradient(90deg,#fde047,#fb923c,#f472b6);-webkit-background-clip:text;background-clip:text;color:transparent}
h2{font-size:1.6rem;margin:1.6em 0 .5em;display:flex;align-items:center;gap:.4em}
h3{font-size:1.25rem;margin:1.2em 0 .4em}
p,li{font-size:1.05rem}.mut{color:var(--mut)}
.lg{width:1.5em;height:1.5em;flex:none;vertical-align:-.3em}
nav.choix{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:14px;margin:22px 0}
nav.choix a{display:flex;flex-direction:column;align-items:center;gap:8px;padding:20px 12px;border-radius:22px;text-decoration:none;color:var(--txt);font-weight:800;font-size:1.2rem;
 background:var(--card);border:3px solid var(--line);text-align:center;min-height:150px;justify-content:center}
nav.choix a .lg{width:3em;height:3em}nav.choix a:focus,nav.choix a:hover{outline:none;transform:translateY(-2px)}
nav.choix a.an{border-color:#16a34a;box-shadow:0 0 22px #22c55e44}nav.choix a.tv{border-color:#d97706;box-shadow:0 0 22px #f59e0b44}
nav.choix a.fi{border-color:#ea580c;box-shadow:0 0 22px #f9731644}nav.choix a.ap{border-color:#0891b2;box-shadow:0 0 22px #22d3ee44}
section.dev{margin-top:34px;padding:20px;border-radius:26px;background:var(--card);border:2px solid var(--line)}
section.dev.an{border-color:#166534}section.dev.tv{border-color:#92400e}section.dev.fi{border-color:#9a3412}section.dev.ap{border-color:#155e75}
.apps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:14px}
.app{min-width:0;background:#0b1020;border:2px solid var(--line);border-radius:20px;padding:16px}
.app h3{margin:0 0 .3em;display:flex;gap:.4em;align-items:center}
.tag{display:inline-block;padding:.15em .6em;border-radius:999px;font-size:.85rem;font-weight:800;margin:.15em .2em .15em 0}
.free{background:#14532d;color:#bbf7d0}.part{background:#713f12;color:#fde68a}.pay{background:#7f1d1d;color:#fecaca}.ok{background:#164e63;color:#a5f3fc}.no{background:#374151;color:#d1d5db}
.btn{display:inline-flex;align-items:center;gap:.4em;margin:.5em .4em 0 0;padding:.65em 1.1em;border-radius:14px;background:linear-gradient(90deg,#f59e0b,#f97316);color:#111;
 font-weight:900;text-decoration:none;font-size:1.05rem;min-height:48px}
.btn.alt{background:#1f2937;color:var(--txt);border:2px solid #475569}
ol.steps{counter-reset:s;list-style:none;padding:0;margin:.6em 0}
ol.steps>li{counter-increment:s;position:relative;padding:.6em .6em .6em 3.2em;margin:.45em 0;background:#0b1020;border-radius:16px;border:1px solid var(--line)}
ol.steps>li::before{content:counter(s);position:absolute;left:.6em;top:.5em;width:1.9em;height:1.9em;border-radius:50%;background:var(--ye);color:#111;font-weight:900;display:grid;place-items:center}
.row{display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap}.row>div{flex:1 1 320px}
.ill{width:160px;max-width:44vw;height:auto;flex:none}.row>svg{max-width:100%}.ill.wide{width:320px;max-width:100%}
.box{border-radius:18px;padding:14px 16px;margin:14px 0;border:2px solid}
.warn{background:#2a1606;border-color:#b45309}.info{background:#082032;border-color:#0e7490}.stop{background:#2a0b0b;border-color:#b91c1c}
table{width:100%;border-collapse:collapse;font-size:1rem;table-layout:fixed}td,th{overflow-wrap:anywhere}th,td{padding:.55em;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{color:var(--ye)}
code,kbd{font-family:Consolas,monospace;background:#1f2937;padding:.05em .35em;border-radius:6px}
a{color:#7dd3fc}.top{position:fixed;right:14px;bottom:14px;background:#f97316;color:#111;font-weight:900;border-radius:999px;padding:.6em 1em;text-decoration:none;box-shadow:0 4px 18px #0008}
footer{margin-top:40px;color:var(--mut);font-size:.85rem}
@media(max-width:560px){html{font-size:18px}h1{font-size:1.7rem}header.hero img{width:120px;height:120px}}
@media print{body{background:#fff;color:#000}.top{display:none}}
'''

def app(icon, name, editor, price_tags, compat, desc, links):
    return (f'<div class="app"><h3>{icon}{name}</h3><p class="mut" style="margin:0">{editor}</p><p>{price_tags} {compat}</p>'
            f'<p>{desc}</p>{"".join(links)}</div>')

M3U_OK = '<span class="tag ok">Liste M3U ✔</span>'; XT_OK = '<span class="tag ok">Xtream Codes ✔</span>'
XT_NO = '<span class="tag no">Xtream : via lien M3U</span>'
FREE = '<span class="tag free">100 % gratuit</span>'

body = f'''
<a id="haut"></a>
<header class="hero"><img src="{IMG}" alt="IPTV BOX APK">
<div><h1>Guide IPTV familial</h1>
<p style="font-size:1.2rem;margin:.2em 0">Regarder la télévision par Internet sur <b>téléphone</b>, <b>tablette</b>, <b>télévision</b> et <b>iPhone / iPad</b>.</p>
<p class="mut" style="margin:0">Fonctionne sans Internet pour la lecture. Les boutons verts et orange ouvrent les pages officielles de téléchargement.</p></div></header>

<div class="box info"><b>En deux mots :</b> une application « lecteur IPTV » ne contient aucune chaîne. Elle lit la liste de chaînes que te donne
ton fournisseur, sous forme d'un <b>lien M3U</b> (une adresse qui commence par <code>http</code>) ou d'identifiants <b>Xtream Codes</b>
(adresse du serveur, nom d'utilisateur, mot de passe).</div>
<div class="box stop"><b>Important :</b> utilise uniquement un service autorisé, dont tu as le droit de regarder les chaînes. Ne communique jamais tes
identifiants à quelqu'un d'autre et ne les écris pas sur la clé USB.</div>

<h2>Quel appareil veux-tu installer ?</h2>
<nav class="choix">
<a class="an" href="#android">{ANDROID}Téléphone ou tablette Android</a>
<a class="tv" href="#androidtv">{TV}Box ou télévision Android TV / Google TV</a>
<a class="fi" href="#firetv">{FIRE}Clé Fire TV (Amazon)</a>
<a class="ap" href="#apple">{APPLE}iPhone ou iPad</a>
</nav>
<p class="mut">Ensuite : <a href="#m3u">configurer une liste M3U</a> · <a href="#xtream">configurer Xtream Codes</a> · <a href="#cle">installer un APK depuis cette clé</a> ·
<a href="#payant">ce qui est payant</a> · <a href="#aide">en cas de problème</a></p>

<section class="dev an" id="android"><h2>{ANDROID}Téléphone et tablette Android</h2>
<p>On installe les applications depuis le <b>Play Store</b> {PLAY} : c'est le plus simple et le plus sûr. Downloader n'est <b>pas nécessaire</b> sur un téléphone.</p>
<div class="apps">
{app(PLAY, "Televizo", "Éditeur : Andrey Menscikov", '<span class="tag part">Gratuit avec publicités · Premium payant sans publicité</span>', M3U_OK+XT_OK,
 "Complet et simple : chaînes, guide des programmes, favoris, replay. Marche sur téléphone, tablette et télévision.", [ext(L['tvz_play'], PLAY+" Play Store")])}
{app(VLC, "VLC", "Éditeur : Videolabs (VLC de VideoLAN, logiciel libre)", FREE, M3U_OK+XT_NO,
 "Le plus simple, sans publicité. Lit un lien M3U. Pas de guide des programmes.", [ext(L['vlc_play'], PLAY+" Play Store")])}
</div>
<h3>Installer</h3>
<div class="row"><div><ol class="steps">
<li>Ouvre <b>Play Store</b> sur le téléphone ou la tablette.</li>
<li>Touche le bouton ci-dessus, ou tape le nom de l'application dans la recherche (par exemple <b>Televizo</b>).</li>
<li>Vérifie le nom de l'éditeur (indiqué sur la fiche), puis touche <b>Installer</b>.</li>
<li>Touche <b>Ouvrir</b>, puis suis <a href="#m3u">la configuration M3U</a> ou <a href="#xtream">Xtream Codes</a>.</li></ol></div>
{phone('Play Store', ['Televizo', 'Andrey Menscikov', 'Installer'], '#34d399')}</div>
<div class="box warn">Beaucoup d'applications imitent ces noms. Choisis toujours celle dont l'<b>éditeur</b> correspond à ce guide.</div>
</section>

<section class="dev tv" id="androidtv"><h2>{TV}Box et télévisions Android TV / Google TV</h2>
<p>Pour Sony, Philips, TCL, Xiaomi, Nvidia Shield, Chromecast avec Google TV et la plupart des box Android. Tout se fait avec les <b>flèches</b> et le bouton <b>OK</b> de la télécommande.</p>
<div class="apps">
{app(TV, "TiviMate", "Éditeur : Armobsoft FZE", '<span class="tag part">Gratuit pour 1 liste · Premium payant</span>', M3U_OK+XT_OK,
 "Le plus agréable sur télévision : grille des programmes comme une box. Prévu pour la télévision uniquement. "
 "Il a parfois disparu du Play Store : s'il n'apparaît pas, prends Televizo.", [ext(L['tivi_play'], PLAY+" Play Store")])}
{app(PLAY, "Televizo", "Éditeur : Andrey Menscikov", '<span class="tag part">Gratuit avec publicités · Premium payant sans publicité</span>', M3U_OK+XT_OK,
 "Même application que sur téléphone, utilisable avec la télécommande.", [ext(L['tvz_play'], PLAY+" Play Store")])}
{app(VLC, "VLC", "Éditeur : Videolabs (VLC de VideoLAN, logiciel libre)", FREE, M3U_OK+XT_NO,
 "Simple et gratuit. Si ta box n'a pas le Play Store, VideoLAN propose aussi le fichier APK officiel.",
 [ext(L['vlc_play'], PLAY+" Play Store"), ext(L['vlc_apk'], "APK officiel VLC", "btn alt")])}
{app(TV, "Downloader", "Éditeur : AFTVnews.com", '<span class="tag part">Gratuit avec publicités</span>', '',
 "Sert à installer une application à partir d'une adresse ou d'un <b>code Downloader</b>. Utile seulement pour une application absente du Play Store.",
 [ext(L['dl_play'], PLAY+" Play Store")])}
</div>
<h3>Installer depuis le Play Store de la télévision</h3>
<div class="row"><div><ol class="steps">
<li>Sur l'écran d'accueil, va sur <b>Applications</b> puis <b>Google Play Store</b> (ou la loupe <b>Rechercher</b>).</li>
<li>Dis ou tape le nom : <b>TiviMate</b>, <b>Televizo</b> ou <b>VLC</b>.</li>
<li>Choisis la bonne application (vérifie l'éditeur), puis <b>Installer</b> avec le bouton <b>OK</b>.</li>
<li><b>Ouvrir</b>, puis <a href="#m3u">liste M3U</a> ou <a href="#xtream">Xtream Codes</a>.</li></ol></div>
{tvill('Google Play sur la TV', ['TiviMate', 'VLC', 'Installer'], '#fbbf24')}{REMOTE}</div>
<h3>Avec Downloader (seulement si l'application n'est pas dans le Play Store)</h3>
<ol class="steps">
<li>Installe <b>Downloader</b> depuis le Play Store de la télévision.</li>
<li>Autorise-le à installer des applications : <b>Paramètres → Applications → Sécurité et restrictions → Sources inconnues → Downloader</b>
(le chemin varie un peu selon la marque ; cherche « sources inconnues » dans les paramètres).</li>
<li>Ouvre Downloader et tape dans la case l'<b>adresse officielle</b> ou le <b>code Downloader</b> noté sur ta clé USB (dossier IPTV BOX APK). N'utilise jamais un code trouvé au hasard sur Internet.</li>
<li>Appuie sur <b>Go</b>, attends le téléchargement, puis <b>Installer</b>, puis <b>Terminé</b>. Downloader propose ensuite de supprimer le fichier téléchargé : tu peux accepter.</li></ol>
</section>

<section class="dev fi" id="firetv"><h2>{FIRE}Clé et télévision Fire TV (Amazon)</h2>
<div class="box warn"><b>Attention aux modèles récents :</b> les Fire TV équipées du nouveau système <b>Vega OS</b> (par exemple la Fire TV Stick 4K Select)
n'acceptent <b>aucun</b> fichier APK, même avec Downloader. Elles ne peuvent utiliser que les applications de l'Appstore Amazon.</div>
<ol class="steps">
<li>Applications disponibles directement : sur l'accueil Fire TV, choisis la <b>loupe</b>, tape <b>VLC</b> ou <b>Downloader</b>, puis <b>Télécharger</b>.
{ext(L['vlc_amazon'], "VLC for Fire sur Amazon", "btn alt")}</li>
<li>Pour les autres (par exemple TiviMate, absent de l'Appstore Amazon) : installe <b>Downloader</b> {ext(L['dl_amazon'], "Downloader sur Amazon", "btn alt")}</li>
<li>Autorise Downloader : <b>Paramètres → Ma Fire TV → Options pour les développeurs → Installer des applications inconnues → Downloader : Activé</b>.
Si « Options pour les développeurs » n'apparaît pas : <b>Ma Fire TV → À propos</b>, appuie <b>7 fois</b> sur <b>OK</b> sur le nom de l'appareil, puis reviens en arrière.</li>
<li>Dans Downloader, tape l'adresse officielle ou le <b>code Downloader déjà noté sur ta clé</b>, puis <b>Go</b> → <b>Installer</b>.</li></ol>
<p class="mut">Une clé Fire TV n'a pas de port USB : on ne peut pas y brancher cette clé. Les fichiers APK de la clé servent pour les box Android qui ont un port USB.</p>
</section>

<section class="dev ap" id="apple"><h2>{APPLE}iPhone et iPad</h2>
<div class="box stop">Les fichiers <b>APK</b> ne fonctionnent <b>pas</b> sur iPhone ni iPad. On installe uniquement depuis l'<b>App Store</b> {APPSTORE}.</div>
<div class="apps">
{app(APPSTORE, "Smarters Player Lite", "Éditeur : WHMCS Smarters", '<span class="tag part">Gratuit · achats intégrés facultatifs</span>', M3U_OK+XT_OK,
 "Le plus simple sur iPhone et iPad pour les deux types d'accès. Attention : d'autres applications ont presque le même nom.", [ext(L['smarters_ios'], APPSTORE+" App Store")])}
{app(VLC, "VLC media player", "Éditeur : VideoLAN (logiciel libre)", FREE, M3U_OK+XT_NO,
 "Gratuit, sans publicité. Ouvre un lien M3U.", [ext(L['vlc_ios'], APPSTORE+" App Store")])}
</div>
<h3>Installer</h3>
<div class="row"><div><ol class="steps">
<li>Ouvre ce guide sur l'iPhone (ou tape le nom dans l'<b>App Store</b>, onglet <b>Rechercher</b>).</li>
<li>Vérifie l'éditeur (<b>WHMCS Smarters</b> ou <b>VideoLAN</b>), puis touche <b>Obtenir</b>.</li>
<li>Confirme avec Face ID, Touch ID ou le code de ton compte Apple. Les applications gratuites ne débitent rien.</li>
<li>Ouvre l'application. <b>Smarters Player Lite</b> : accepte les conditions, puis <b>Ajouter un utilisateur</b> et choisis Xtream Codes ou une liste M3U.
<b>VLC</b> : onglet <b>Réseau</b> → <b>Ouvrir un flux réseau</b> → colle le lien M3U → <b>Ouvrir</b>.</li></ol></div>
{phone('App Store', ['Smarters Player Lite', 'WHMCS Smarters', 'Obtenir'], '#38bdf8')}</div>
</section>

<h2 id="m3u">{TV}Configurer une liste M3U</h2>
<div class="row"><div><ol class="steps">
<li>Dans l'application, choisis <b>Ajouter une playlist</b> (ou <b>Ajouter un fournisseur</b>, <b>Nouvelle liste</b>, <b>Playlist</b>).</li>
<li>Choisis <b>Lien / URL M3U</b>.</li>
<li>Donne un nom simple, par exemple <b>Famille</b>.</li>
<li>Recopie le lien donné par ton fournisseur, sans espace. Sur télévision, le plus simple est de le taper lentement avec le clavier à l'écran.</li>
<li>Valide (<b>Suivant</b>, <b>Enregistrer</b> ou <b>OK</b>). Les chaînes apparaissent au bout de quelques secondes.</li></ol></div>{FORM_M3U}</div>

<h2 id="xtream">{TV}Configurer Xtream Codes</h2>
<div class="row"><div><ol class="steps">
<li>Choisis <b>Xtream Codes</b> (ou <b>Xtream Codes API</b>, <b>Code Xtream</b>).</li>
<li>Recopie l'<b>adresse du serveur</b> exactement, avec <code>http://</code> et le numéro après les deux-points s'il y en a un.</li>
<li>Recopie le <b>nom d'utilisateur</b> et le <b>mot de passe</b> donnés par ton fournisseur (attention aux majuscules).</li>
<li>Valide. L'application charge les chaînes, les films et le guide des programmes.</li></ol></div>{FORM_XT}</div>
<div class="box info">Avec VLC, qui ne connaît pas Xtream Codes : beaucoup de fournisseurs donnent aussi un <b>lien M3U</b>. Demande-le-lui.</div>

<h2 id="cle">{ANDROID}Installer un APK depuis cette clé USB (box Android avec port USB)</h2>
<ol class="steps">
<li>Branche la clé sur la box. Ouvre le <b>gestionnaire de fichiers</b> de la box (ou installe « File Commander » ou « Fichiers » depuis le Play Store).</li>
<li>Ouvre le dossier <b>IPTV BOX APK</b>, puis l'application voulue (fichier qui finit par <code>.apk</code>).</li>
<li>Si la box demande l'autorisation : <b>Paramètres</b> → autorise ce gestionnaire de fichiers à <b>installer des applications inconnues</b>, puis reviens.</li>
<li>Choisis <b>Installer</b>, puis <b>Ouvrir</b>. Retire ensuite la clé proprement.</li></ol>
<p class="mut">Les applications, APK, codes et guides déjà présents sur ta clé sont conservés tels quels. Les nouveaux dossiers
« 1 - Android », « 2 - Android TV » et « 3 - Apple » contiennent les liens officiels de ce guide.</p>

<h2 id="payant">Ce qui est payant</h2>
<table><tr><th>Application</th><th>Appareils</th><th>Prix</th></tr>
<tr><td>VLC</td><td>Android, Android TV, Fire TV, iPhone, iPad</td><td><span class="tag free">Gratuit</span> sans publicité, sans achat</td></tr>
<tr><td>Televizo</td><td>Android, Android TV, Google TV</td><td><span class="tag part">Gratuit avec publicités</span> ; Premium payant (sans publicité)</td></tr>
<tr><td>TiviMate</td><td>Android TV, Google TV, box (pas les téléphones)</td><td><span class="tag part">Gratuit pour 1 liste</span> ; Premium payant (plusieurs listes, enregistrement, replay…), à l'année ou à vie</td></tr>
<tr><td>Smarters Player Lite</td><td>iPhone, iPad</td><td><span class="tag part">Gratuit</span> ; achats intégrés facultatifs (par exemple pour retirer la publicité)</td></tr>
<tr><td>Downloader</td><td>Android TV, Fire TV</td><td><span class="tag part">Gratuit avec publicités</span> ; achats facultatifs</td></tr>
<tr><td>Ton abonnement IPTV</td><td>—</td><td><span class="tag pay">Selon ton fournisseur</span> : c'est lui qui fournit les chaînes, pas l'application</td></tr></table>
<p class="mut">Les prix des options changent : ils sont toujours affichés dans l'application avant tout achat. Rien n'est acheté sans ta confirmation.</p>

<h2 id="aide">En cas de problème</h2>
<table><tr><th>Ce qui se passe</th><th>Que faire</th></tr>
<tr><td>« Erreur de connexion » ou liste vide</td><td>Vérifie le lien ou les identifiants lettre par lettre. Vérifie que l'abonnement est toujours actif.</td></tr>
<tr><td>L'image saccade</td><td>Branche la box en câble Ethernet si possible, ou rapproche-la de la box Internet. Ferme les autres applications.</td></tr>
<tr><td>L'application est introuvable dans le magasin</td><td>Vérifie l'orthographe. Si elle a été retirée, prends l'autre application conseillée pour ton appareil.</td></tr>
<tr><td>« Installation bloquée »</td><td>Autorise les sources inconnues pour Downloader ou le gestionnaire de fichiers (voir plus haut).</td></tr>
<tr><td>Fire TV récente : Downloader ne propose pas d'installer</td><td>Modèle sous Vega OS : utilise VLC ou une application de l'Appstore Amazon.</td></tr></table>

<footer>Guide familial ORIA & DJ.O 2027 — liens officiels vérifiés le 23 décembre 2026. Les applications citées sont des lecteurs : elles ne fournissent aucune chaîne.
Logos Android, Apple, Google Play, App Store et VLC : Simple Icons (CC0) ; ces marques appartiennent à leurs propriétaires.</footer>
<a class="top" href="#haut">↑ Haut</a>
'''

doc = f'''<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark"><title>Guide IPTV familial</title><style>{CSS}</style></head>
<body><main>{body}</main></body></html>
'''
open(OUT, 'w', encoding='utf-8', newline='\n').write(doc)
print(OUT, len(doc), 'octets')
