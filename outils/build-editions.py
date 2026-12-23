#!/usr/bin/env python3
"""Génère easy/index.html (ORIA EASY) à partir de index.html (ORIA PRO).
Le moteur (icons.js, providers.js, app.js, ui3.js, docs.js, styles.css, vendor/) reste UNIQUE à la racine :
ORIA EASY le charge par « ../ ». Seuls la page, le manifeste, le service worker et les icônes sont propres à EASY.
Usage : python3 outils/build-editions.py   (à relancer après chaque modification de index.html)"""
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
s = (R / 'index.html').read_text(encoding='utf-8')

def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f'build-editions : motif trouvé {n} fois au lieu de {count} : {old[:70]!r}')
    s = s.replace(old, new)

rep('<html lang="fr" data-edition="pro">', '<html lang="fr" data-edition="easy">')
rep('<title>ORIA PRO</title>', '<title>ORIA EASY</title>')
rep('content="ORIA PRO"', 'content="ORIA EASY"')
rep('content="ORIA PRO 3.4 : ORIA FUN STUDIO (filtres fun hors connexion, effets animés, vidéos, bouton Surprise, caricatures et transformations réalistes par IA), chat, images, vidéos, voix et documents avec tes propres fournisseurs IA"',
    'content="ORIA EASY 4.3 : Portrait Studio hors connexion, ORIA FUN STUDIO (filtres fun, vidéos, Surprise, caricatures et transformations réalistes par IA) et IA facile en option."')
# Ressources communes : chargées depuis la racine
for f in ['styles.css', 'icons.js', 'providers.js', 'app.js', 'ui3.js', 'docs.js', 'caricature.js', 'caric-canon.js', 'caric-warp.js', 'fun-mesh.js', 'fun-assets.js', 'fun-plus.js', 'fun.js']:
    s = re.sub(r'(href|src)="' + re.escape(f) + '"', r'\1="../' + f + '"', s)
rep('<script src="../fun.js"></script>', '<script src="../fun.js"></script>\n<script src="../easy.js"></script>')
rep('<link rel="stylesheet" href="../styles.css">', '<link rel="stylesheet" href="../styles.css">\n<link rel="stylesheet" href="../easy.css">')
# En-tête
rep('aria-label="ORIA PRO, accueil"', 'aria-label="ORIA EASY, accueil"')
rep('<span class="ed">PRO 3.4</span>', '<span class="ed">EASY 4.3</span>')
rep('<h1 class="sr">ORIA PRO</h1>', '<h1 class="sr">ORIA EASY</h1>')
rep('aria-label="Réglages" title="Réglages"', 'aria-label="Mes réglages" title="Mes réglages"')
rep('Installer ORIA PRO', 'Installer ORIA EASY')
# Accueil EASY : 5 grandes entrées + outils secondaires
i = s.index('<section class="view on" id="v-home">'); j = s.index('</section>', i) + len('</section>')
s = s[:i] + '''<section class="view on" id="v-home">
  <div class="hero">
    <div class="hello" id="homeHello">Bonjour !</div>
    <p class="sub">Que veux-tu faire ?</p>
    <div class="status" id="homeStatus"></div>
  </div>
  <button type="button" class="estudio efun" data-emod="fun"><span class="ei"><i data-ic="smile"></i></span><span><b>ORIA FUN STUDIO</b><small>Filtres rigolos en direct ou sur photo : grosses têtes, manga, Noël… Vidéos et bouton SURPRISE. Plusieurs visages à la fois.</small></span><em class="etag ok">Gratuit · hors connexion</em></button>
  <a class="estudio" href="studio/"><span class="ei"><i data-ic="camera"></i></span><span><b>Portrait Studio</b><small>Retouche, lumières, effets, photo d'identité. Fonctionne sans Internet, tes photos restent sur l'appareil.</small></span><em class="etag ok">Hors connexion</em></a>
  <div class="hsec"><b>Avec l'IA en ligne</b> <small class="hint">(facultatif, nécessite Internet et un service activé)</small></div>
  <button type="button" class="eprov" data-go="providers"><span class="ei"><i data-ic="key"></i></span><span><b>Mes fournisseurs API</b><small>Les 13 services IA : créer et coller tes clés, voir les tarifs et les quotas gratuits</small></span></button>
  <div class="ebig">
    <button type="button" class="eb c-chat" data-emod="chat"><span class="ei"><i data-ic="question"></i></span><b>Poser une question</b><small>Écris ou parle, l'IA répond</small></button>
    <button type="button" class="eb c-image" data-emod="image"><span class="ei"><i data-ic="image"></i></span><b>Créer une image</b><small>Décris, l'IA dessine</small></button>
    <button type="button" class="eb c-video" data-emod="video"><span class="ei"><i data-ic="video"></i></span><b>Créer une vidéo</b><small>Une scène ou une photo animée</small></button>
    <button type="button" class="eb c-caric" data-emod="caric"><span class="ei"><i data-ic="palette"></i></span><b>Caricature IA</b><small>Une vraie caricature dessinée</small></button>
    <button type="button" class="eb c-gallery wide" data-emod="gallery"><span class="ei"><i data-ic="gallery"></i></span><b>Mes créations</b><small>Tout ce que tu as créé</small></button>
  </div>
  <div class="hsec"><b>Autres outils</b></div>
  <div class="esec">
    <button type="button" data-emod="retouch"><i data-ic="wand"></i><span>Retoucher une photo</span></button>
    <button type="button" data-emod="animate"><i data-ic="film"></i><span>Animer une photo</span></button>
    <button type="button" data-emod="voice"><i data-ic="mic"></i><span>Voix</span></button>
    <button type="button" data-emod="docs"><i data-ic="doc"></i><span>Documents</span></button>
  </div>
  <div class="hsec" id="homeRecentHead" hidden><b>Mes dernières créations</b><button class="mini" type="button" data-go="gallery">Tout voir</button></div>
  <div class="recent" id="homeRecent"></div>
  <div class="card mt" id="homeJobs" hidden></div>
  <div hidden><div id="homeFav"></div><div id="homeAll"></div><button id="homeEdit" type="button"></button></div>
</section>''' + s[j:]
# Navigation EASY
i = s.index('<nav id="nav"'); j = s.index('</nav>', i) + len('</nav>')
s = s[:i] + '''<nav id="nav" aria-label="Navigation principale">
  <button data-v="home" class="on" type="button"><span><i data-ic="home"></i></span><em>Accueil</em></button>
  <button data-v="chat" type="button"><span><i data-ic="question"></i></span><em>Question</em></button>
  <button data-v="image" type="button"><span><i data-ic="image"></i></span><em>Image</em></button>
  <button data-v="video" type="button"><span><i data-ic="video"></i></span><em>Vidéo</em></button>
  <button data-v="fun" type="button"><span><i data-ic="smile"></i></span><em>Fun</em></button>
  <button data-v="caric" type="button"><span><i data-ic="palette"></i></span><em>Caricature</em></button>
  <button data-v="gallery" type="button"><span><i data-ic="gallery"></i></span><em>Créations</em></button>
</nav>''' + s[j:]
# Réglages EASY
rep('<h2><i data-ic="settings"></i>Réglages</h2>', '<h2><i data-ic="settings"></i>Mes réglages</h2>\n  <div class="card" id="easyServices"></div>')
rep('<h2><i data-ic="plug"></i>Mes fournisseurs IA</h2>', '<h2><i data-ic="key"></i>Mes fournisseurs API</h2>')
rep('<h2><i data-ic="gallery"></i>Galerie</h2>', '<h2><i data-ic="gallery"></i>Mes créations</h2>')
out = R / 'easy' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(s, encoding='utf-8')
print('easy/index.html généré :', len(s), 'octets')
