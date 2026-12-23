#!/usr/bin/env python3
"""Essais SIMULÉS de l'installateur (PowerShell 7 sous Linux) sur des fausses clés USB.
Ce n'est pas un essai sur la vraie clé : les attributs Windows (masqué, système, lecture seule) et l'affichage des icônes
dans l'Explorateur ne peuvent pas être vérifiés ici. Le reste de la logique est testé : paquet, recherche de la clé, sauvegarde,
ajout sans écrasement, fusion de desktop.ini, SHA256.json (4 formats), relance, mise à jour, restauration.
Usage : python3 tester-installation.py <dossier ORIA-USB-FINAL-2027 décompressé> <dossier de travail>
"""
import hashlib, json, os, re, shutil, subprocess, sys
PK, W = sys.argv[1], sys.argv[2]
PS1 = os.path.join(PK, 'outils', 'INSTALLER-CLE-USB.ps1')
res = []
def ok(n, c, info=''):
    res.append((n, bool(c))); print(('PASS ' if c else 'FAIL ') + n + ('' if c or not info else ' — ' + str(info)))
def sha(p): return hashlib.sha256(open(p, 'rb').read()).hexdigest()
def arbre(r):
    out = {}
    for d, _, fs in os.walk(r):
        for f in fs:
            p = os.path.join(d, f); out[os.path.relpath(p, r).replace(os.sep, '/')] = sha(p)
    return out
def lancer(cle, home, extra=()):
    env = dict(os.environ, HOME=home)
    p = subprocess.run(['pwsh', '-NoProfile', '-File', PS1, '-Racine', cle, '-SansConfirmation', *extra], capture_output=True, text=True, env=env, timeout=600)
    return p.returncode, p.stdout + p.stderr

def fausse_cle(nom):
    r = os.path.join(W, nom); shutil.rmtree(r, ignore_errors=True)
    fichiers = {
        '01 - SANS CLE API/ORIA EASY/index.html': b'<html>ORIA EASY</html>',
        '01 - SANS CLE API/DJ.O Caricature Studio/app.apk': os.urandom(300000),
        '02 - AVEC CLE API/ORIA PRO/index.html': b'<html>ORIA PRO - cles API</html>',
        'IPTV BOX APK/Mon lecteur.apk': os.urandom(200000),
        'IPTV BOX APK/CODES DOWNLOADER.txt': 'Codes déjà notés par Olivier : 12345 (exemple)\n'.encode('utf-8'),
        'IPTV BOX APK/GUIDE IPTV FAMILIAL.html': b'<html>mon ancien guide personnel</html>',
        'GUIDE GENERAL DE LA CLE.html': b'<html>guide general</html>',
        'Raccourci ORIA.url': b'[InternetShortcut]\r\nURL=https://oria-easy.pages.dev/\r\n',
    }
    for k, v in fichiers.items():
        p = os.path.join(r, k); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(v)
    # desktop.ini déjà présent dans un dossier, avec une autre icône et un réglage à conserver
    open(os.path.join(r, '02 - AVEC CLE API', 'desktop.ini'), 'wb').write(
        b'\xff\xfe' + '[.ShellClassInfo]\r\nIconResource=C:\\Windows\\System32\\shell32.dll,4\r\nLocalizedResourceName=Avec clé API\r\n[ViewState]\r\nMode=\r\nVid=\r\nFolderType=Generic\r\n'.encode('utf-16-le'))
    return r

def files_list(r):
    return [k for k in sorted(arbre(r)) if k != 'SHA256.json']

FORMATS = {
 'A-liste-encapsulee': lambda r: (json.dumps({'generated': '2026-12-20T10:00:00', 'algorithm': 'SHA-256', 'count': 0, 'total_size': 0,
     'files': [{'path': k, 'size': os.path.getsize(os.path.join(r, k)), 'sha256': sha(os.path.join(r, k))} for k in files_list(r) if not k.endswith('desktop.ini')]},
     indent=2, ensure_ascii=False) + '\n').encode('utf-8'),
 'B-dictionnaire-majuscules': lambda r: (json.dumps({k.replace('/', '\\'): sha(os.path.join(r, k)).upper() for k in files_list(r) if not k.endswith('desktop.ini')},
     indent=4, ensure_ascii=False)).replace('\n', '\r\n').encode('utf-8-sig'),
 'C-tableau-francais': lambda r: json.dumps([{'fichier': './' + k, 'taille': os.path.getsize(os.path.join(r, k)), 'empreinte': sha(os.path.join(r, k)),
     'modifie': '20/12/2026 10:00', 'note': 'ok'} for k in files_list(r) if not k.endswith('desktop.ini')], indent='\t', ensure_ascii=True).encode('ascii'),
 'D-dict-objets': lambda r: (json.dumps({'date_generation': '2026-12-20 10:00:00', 'nombre_fichiers': 0, 'fichiers': {k: {'sha256': sha(os.path.join(r, k)),
     'taille': os.path.getsize(os.path.join(r, k))} for k in files_list(r) if not k.endswith('desktop.ini')}}, indent=2, ensure_ascii=False) + '\n').encode('utf-8'),
}

# --- Paquet abîmé : refus sans rien toucher
r = fausse_cle('cle-paquet-abime'); avant = arbre(r)
pk2 = os.path.join(W, 'paquet-abime'); shutil.rmtree(pk2, ignore_errors=True); shutil.copytree(PK, pk2)
open(os.path.join(pk2, 'contenu', 'icones', '03-iptv-box-apk.ico'), 'ab').write(b'x')
env = dict(os.environ, HOME=os.path.join(W, 'home0')); os.makedirs(env['HOME'], exist_ok=True)
p = subprocess.run(['pwsh', '-NoProfile', '-File', os.path.join(pk2, 'outils', 'INSTALLER-CLE-USB.ps1'), '-Racine', r, '-SansConfirmation'], capture_output=True, text=True, env=env)
ok('Paquet abîmé : arrêt, clé inchangée', p.returncode == 1 and 'abîmé' in p.stdout and arbre(r) == avant, p.stdout[-300:])

# --- Mauvaise clé : refus
mauvaise = os.path.join(W, 'mauvaise-cle'); shutil.rmtree(mauvaise, ignore_errors=True); os.makedirs(os.path.join(mauvaise, 'Photos'))
code, out = lancer(mauvaise, os.path.join(W, 'home0'))
ok('Mauvaise clé (dossiers absents) : arrêt sans rien écrire', code == 1 and os.listdir(mauvaise) == ['Photos'], out[-300:])

for nom, gen in FORMATS.items():
    r = fausse_cle('cle-' + nom)
    manif = gen(r); open(os.path.join(r, 'SHA256.json'), 'wb').write(manif)
    avant = arbre(r); home = os.path.join(W, 'home-' + nom); shutil.rmtree(home, ignore_errors=True); os.makedirs(home)
    code, out = lancer(r, home)
    apres = arbre(r)
    ok(f'{nom} : installation terminée sans erreur', code == 0 and 'TERMINÉ : la clé est finalisée' in out, out[-1200:])
    perso = {k: v for k, v in avant.items() if not k.endswith('desktop.ini') and k != 'SHA256.json'}
    ok(f'{nom} : aucun fichier personnel modifié ni supprimé ({len(perso)} fichiers)', all(apres.get(k) == v for k, v in perso.items()))
    ok(f'{nom} : guide personnel du même nom conservé, nouveau guide ajouté à côté « (2027) »',
       apres['IPTV BOX APK/GUIDE IPTV FAMILIAL.html'] == avant['IPTV BOX APK/GUIDE IPTV FAMILIAL.html'] and 'IPTV BOX APK/GUIDE IPTV FAMILIAL (2027).html' in apres)
    attendus = ['IPTV BOX APK/1 - Android - Smartphones et tablettes/LIENS OFFICIELS.html', 'IPTV BOX APK/2 - Android TV - Box et televisions/TiviMate.url',
                'IPTV BOX APK/3 - Apple - iPhone et iPad/Smarters Player Lite.url']
    ok(f'{nom} : compléments IPTV en place (3 dossiers par appareil)', all(a in apres for a in attendus))
    # icônes + desktop.ini
    good = True
    for d, ico in [('01 - SANS CLE API', '01-applications-gratuites.ico'), ('02 - AVEC CLE API', '02-applications-avec-cle-api.ico'), ('IPTV BOX APK', '03-iptv-box-apk.ico')]:
        good &= apres.get(f'{d}/.icone-dossier.ico') == sha(os.path.join(PK, 'contenu', 'icones', ico))
        ini = open(os.path.join(r, d, 'desktop.ini'), 'rb').read(); good &= ini[:2] == b'\xff\xfe'
        t = ini[2:].decode('utf-16-le'); good &= 'IconResource=.icone-dossier.ico,0' in t and ':\\' not in t.split('LocalizedResourceName')[0].replace('[.ShellClassInfo]', '')
    ok(f'{nom} : 3 icônes et desktop.ini (UTF-16, chemin relatif)', good)
    t2 = open(os.path.join(r, '02 - AVEC CLE API', 'desktop.ini'), 'rb').read()[2:].decode('utf-16-le')
    ok(f'{nom} : desktop.ini existant fusionné (ancienne icône remplacée, autres réglages conservés)',
       'shell32' not in t2 and 'LocalizedResourceName=Avec clé API' in t2 and 'FolderType=Generic' in t2 and t2.count('IconResource=') == 1, t2)
    # SHA256.json : même format, et exact
    nb = open(os.path.join(r, 'SHA256.json'), 'rb').read()
    ok(f'{nom} : même encodage, fins de ligne et indentation', (nb[:3] == b'\xef\xbb\xbf') == (manif[:3] == b'\xef\xbb\xbf') and (b'\r\n' in nb) == (b'\r\n' in manif)
       and re.search(rb'\n([ \t]+)\S', nb).group(1) == re.search(rb'\n([ \t]+)\S', manif).group(1))
    j = json.loads(nb.decode('utf-8-sig')); j0 = json.loads(manif.decode('utf-8-sig'))
    def entries(x):
        if isinstance(x, list): return {e['fichier']: (e['empreinte'], e) for e in x}
        if 'files' in x: return {e['path']: (e['sha256'], e) for e in x['files']}
        if 'fichiers' in x: return {k: (v['sha256'], v) for k, v in x['fichiers'].items()}
        return {k: (v, None) for k, v in x.items()}
    E = entries(j); E0 = entries(j0)
    def norm(k): return re.sub(r'^\./', '', k).replace('\\', '/')
    reel = {k: v for k, v in arbre(r).items() if k != 'SHA256.json' and not k.endswith('desktop.ini') and not os.path.basename(k).startswith('.')}
    juste = {norm(k): h.lower() for k, (h, _) in E.items()} == reel
    ok(f'{nom} : SHA256.json exact ({len(E)} fichiers = fichiers visibles de la clé, empreintes justes)', juste,
       set({norm(k) for k in E}) ^ set(reel))
    ok(f'{nom} : mêmes noms de champs et même style (chemins, casse des empreintes)',
       all(type(j) == type(j0) for _ in [0]) and (set(j.keys()) == set(j0.keys()) if isinstance(j, dict) and nom[0] in 'AD' else True)
       and all((h.isupper() == list(E0.values())[0][0].isupper()) for h, _ in E.values())
       and all(not (('/' if any('\\' in x for x in E0) else '\\') in re.sub(r'^\./', '', k)) and k.startswith('./') == list(E0.keys())[0].startswith('./') for k in E))
    if nom[0] == 'A':
        ok('A : métadonnées mises à jour (date, nombre, taille totale)', j['count'] == len(E) and j['total_size'] == sum(e['size'] for _, e in E.values()) and j['generated'] != '2026-12-20T10:00:00' and re.match(r'^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$', j['generated']))
    if nom[0] == 'C':
        e = E['./IPTV BOX APK/3 - Apple - iPhone et iPad/VLC media player.url'][1]
        ok('C : nouvelle entrée au même format (taille, date jj/mm/aaaa hh:mm, champ inconnu vide)', isinstance(e['taille'], int) and re.match(r'^\d\d/\d\d/\d{4} \d\d:\d\d$', e['modifie']) and e['note'] == '' and nb.isascii())
    if nom[0] == 'D':
        ok('D : date et nombre de fichiers mis à jour', j['nombre_fichiers'] == len(E) and re.match(r'^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$', j['date_generation']) and j['date_generation'] != '2026-12-20 10:00:00')
    # sauvegarde
    sv = os.path.join(home, 'ORIA-USB-sauvegardes'); dirs = os.listdir(sv) if os.path.isdir(sv) else []
    ok(f'{nom} : sauvegarde créée avant modification (SHA256.json + desktop.ini d\'origine)', len(dirs) == 1
       and sha(os.path.join(sv, dirs[0], 'fichiers', 'SHA256.json')) == hashlib.sha256(manif).hexdigest()
       and os.path.exists(os.path.join(sv, dirs[0], 'fichiers', '02 - AVEC CLE API', 'desktop.ini')) and os.path.exists(os.path.join(sv, dirs[0], 'journal-installation.txt')))
    # relance : rien ne bouge (sauf dates)
    a1 = arbre(r); code, out = lancer(r, home); a2 = arbre(r)
    diff = [k for k in set(a1) | set(a2) if a1.get(k) != a2.get(k) and k != 'SHA256.json']
    ok(f'{nom} : relance sans doublon ni changement', code == 0 and not diff, diff)

# --- Mise à jour d'un fichier installé par le script (non modifié depuis) vs fichier modifié par l'utilisateur
r = os.path.join(W, 'cle-A-liste-encapsulee'); home = os.path.join(W, 'home-A-liste-encapsulee')
pk3 = os.path.join(W, 'paquet-v2'); shutil.rmtree(pk3, ignore_errors=True); shutil.copytree(PK, pk3)
cible = 'contenu/IPTV BOX APK/1 - Android - Smartphones et tablettes/LIENS OFFICIELS.html'
cible2 = 'contenu/IPTV BOX APK/3 - Apple - iPhone et iPad/LIENS OFFICIELS.html'
for c in (cible, cible2):
    open(os.path.join(pk3, c), 'ab').write(b'<!-- v2 -->\n')
# l'utilisateur a modifié la page Apple sur sa clé
open(os.path.join(r, 'IPTV BOX APK/3 - Apple - iPhone et iPad/LIENS OFFICIELS.html'), 'ab').write(b'<!-- note perso -->')
perso = sha(os.path.join(r, 'IPTV BOX APK/3 - Apple - iPhone et iPad/LIENS OFFICIELS.html'))
sums = []
for d, _, fs in os.walk(pk3):
    for f in fs:
        if f == 'SHA256SUMS.txt': continue
        p = os.path.join(d, f); sums.append(f'{sha(p)}  {os.path.relpath(p, pk3)}')
open(os.path.join(pk3, 'SHA256SUMS.txt'), 'w').write('\n'.join(sorted(sums)) + '\n')
p = subprocess.run(['pwsh', '-NoProfile', '-File', os.path.join(pk3, 'outils', 'INSTALLER-CLE-USB.ps1'), '-Racine', r, '-SansConfirmation'], capture_output=True, text=True, env=dict(os.environ, HOME=home))
a = arbre(r)
ok('Nouvelle version : fichier installé par le script et non modifié → mis à jour sur place',
   p.returncode == 0 and a['IPTV BOX APK/1 - Android - Smartphones et tablettes/LIENS OFFICIELS.html'] == sha(os.path.join(pk3, cible)), p.stdout[-500:])
ok('Nouvelle version : fichier modifié par l\'utilisateur → conservé, nouvelle version à côté « (2027) »',
   a['IPTV BOX APK/3 - Apple - iPhone et iPad/LIENS OFFICIELS.html'] == perso and 'IPTV BOX APK/3 - Apple - iPhone et iPad/LIENS OFFICIELS (2027).html' in a)

# --- Restauration
sv = os.path.join(home, 'ORIA-USB-sauvegardes'); premier = sorted(os.listdir(sv))[0]
code, out = lancer(r, home, ('-Restaurer', os.path.join(sv, premier)))
manif0 = FORMATS  # contenu d'origine reconstitué depuis la sauvegarde
t2 = open(os.path.join(r, '02 - AVEC CLE API', 'desktop.ini'), 'rb').read()[2:].decode('utf-16-le')
ok('Restauration : SHA256.json et desktop.ini d\'origine remis, fichiers ajoutés conservés',
   code == 0 and sha(os.path.join(r, 'SHA256.json')) == sha(os.path.join(sv, premier, 'fichiers', 'SHA256.json')) and 'shell32' in t2
   and os.path.exists(os.path.join(r, 'IPTV BOX APK', 'GUIDE IPTV FAMILIAL (2027).html')), out[-600:])

n = sum(1 for _, c in res if c); print(f'\n{n}/{len(res)} essais simulés réussis'); sys.exit(0 if n == len(res) else 1)
