#!/usr/bin/env python3
"""Crée les trois dossiers par appareil dans <dossier IPTV BOX APK> : une page « LIENS OFFICIELS » (s'ouvre sur
ordinateur, téléphone, tablette ; hors connexion pour le texte) et des raccourcis Internet Windows (.url).
Aucun APK n'est ajouté : les lecteurs IPTV conseillés sont des logiciels propriétaires dont la redistribution n'est pas autorisée
(VLC est libre, mais son APK se prend sur le site officiel VideoLAN pour avoir la bonne version et les mises à jour).
Usage : python3 creer-liens-appareils.py "<dossier IPTV BOX APK>"
"""
import html, os, sys
OUT = sys.argv[1]
APPAREILS = [
 ('1 - Android - Smartphones et tablettes', 'android', 'Téléphones et tablettes Android', '#22c55e',
  'Installe depuis le Play Store. Downloader n\'est pas nécessaire sur un téléphone.',
  [('Televizo', 'Play Store · gratuit avec publicités, Premium payant · M3U et Xtream', 'https://play.google.com/store/apps/details?id=com.ottplay.ottplay'),
   ('VLC', 'Play Store · 100 % gratuit · liens M3U', 'https://play.google.com/store/apps/details?id=org.videolan.vlc')]),
 ('2 - Android TV - Box et televisions', 'androidtv', 'Box et télévisions Android TV, Google TV, Fire TV', '#f59e0b',
  'Sur Android TV et Google TV : Play Store de la télévision. Sur Fire TV : Appstore Amazon, ou Downloader avec les codes déjà notés sur ta clé. '
  'Les Fire TV récentes sous Vega OS n\'acceptent aucun APK.',
  [('TiviMate', 'Play Store (télévision) · gratuit pour 1 liste, Premium payant · M3U et Xtream', 'https://play.google.com/store/apps/details?id=ar.tvplayer.tv'),
   ('Televizo', 'Play Store · gratuit avec publicités, Premium payant · M3U et Xtream', 'https://play.google.com/store/apps/details?id=com.ottplay.ottplay'),
   ('VLC', 'Play Store · 100 % gratuit · liens M3U', 'https://play.google.com/store/apps/details?id=org.videolan.vlc'),
   ('VLC - APK officiel', 'Site VideoLAN · pour les box sans Play Store', 'https://www.videolan.org/vlc/download-android.html'),
   ('Downloader (Android TV)', 'Play Store · gratuit avec publicités', 'https://play.google.com/store/apps/details?id=com.esaba.downloader'),
   ('VLC for Fire (Fire TV)', 'Appstore Amazon · 100 % gratuit · liens M3U', 'https://www.amazon.fr/dp/B00U65KQMQ'),
   ('Downloader (Fire TV)', 'Appstore Amazon · gratuit avec publicités', 'https://www.amazon.fr/dp/B01N0BP507')]),
 ('3 - Apple - iPhone et iPad', 'apple', 'iPhone et iPad', '#22d3ee',
  'Uniquement l\'App Store : les fichiers APK ne fonctionnent pas sur iPhone ni iPad.',
  [('Smarters Player Lite', 'App Store · gratuit, achats intégrés facultatifs · M3U et Xtream · éditeur WHMCS Smarters', 'https://apps.apple.com/fr/app/smarters-player-lite/id1628995509'),
   ('VLC media player', 'App Store · 100 % gratuit · liens M3U · éditeur VideoLAN', 'https://apps.apple.com/fr/app/vlc-media-player/id650377962')]),
]
CSS = ('body{margin:0;background:#070a14;color:#f1f5f9;font:20px/1.5 "Segoe UI",system-ui,Arial,sans-serif}main{max-width:760px;margin:0 auto;padding:20px}'
       'h1{font-size:1.7rem;margin:.2em 0}a.b{display:block;margin:14px 0;padding:16px 18px;border-radius:18px;background:#0f1424;border:3px solid var(--c);'
       'color:#f1f5f9;text-decoration:none}a.b b{font-size:1.2rem;display:block}a.b span{color:#b6c2d9;font-size:.95rem}'
       '.g{display:inline-block;margin-top:10px;padding:12px 18px;border-radius:14px;background:var(--c);color:#111;font-weight:800;text-decoration:none}'
       'p{color:#cbd5e1}')
for dossier, ancre, titre, coul, note, apps in APPAREILS:
    d = os.path.join(OUT, dossier); os.makedirs(d, exist_ok=True)
    liens = ''.join(f'<a class="b" href="{html.escape(u)}" target="_blank" rel="noopener noreferrer"><b>{html.escape(n)}</b>'
                    f'<span>{html.escape(t)}</span></a>' for n, t, u in apps)
    page = (f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<meta name="color-scheme" content="dark"><title>Liens officiels - {html.escape(titre)}</title><style>:root{{--c:{coul}}}{CSS}</style></head>'
            f'<body><main><h1>{html.escape(titre)}</h1><p>{html.escape(note)}</p>{liens}'
            f'<a class="g" href="../GUIDE%20IPTV%20FAMILIAL.html#{ancre}">Ouvrir le guide pas à pas</a>'
            f'<p>Vérifie toujours le nom de l\'éditeur sur la page du magasin. Les prix des options sont affichés dans l\'application avant tout achat.</p>'
            f'</main></body></html>\n')
    open(os.path.join(d, f'LIENS OFFICIELS.html'), 'w', encoding='utf-8', newline='\n').write(page)
    for n, t, u in apps:
        nom = n.replace(' - ', ' ').replace('(', '').replace(')', '')
        open(os.path.join(d, f'{nom}.url'), 'w', encoding='ascii', newline='\r\n').write(f'[InternetShortcut]\nURL={u}\n')
print('ok')
