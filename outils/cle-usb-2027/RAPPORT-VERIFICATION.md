# Clé USB ORIA & DJ.O 2027 — rapport de vérification

État au 23/12/2026. **La clé N: n'a pas été modifiée d'ici** : ton ordinateur n'était pas connecté à cette session. Tout s'applique quand tu lances `INSTALLER SUR LA CLE USB.cmd`.

## 1. Les trois icônes

Elles sont extraites **de ton image validée**, sans être redessinées.
- Chaque carte est découpée au pixel près, à 616 × 616 px, sans le reflet au sol.
- Le fond noir est rendu transparent, en gardant le halo lumineux. Sur fond sombre, le rendu est identique à l'image d'origine. Sur fond clair, le halo reste visible et doux.

| Dossier (non renommé) | Icône |
|---|---|
| `01 - SANS CLE API` | bleu cyan « APPLICATIONS GRATUITES » |
| `02 - AVEC CLE API` | violet et rose « APPLICATIONS AVEC CLÉ API » |
| `IPTV BOX APK` | rouge et orange « IPTV BOX APK » |

**Format ICO Windows, vérifié octet par octet :**
- 10 tailles : 16, 20, 24, 32, 40, 48, 64, 96, 128 et 256 px ;
- en BMP 32 bits avec transparence jusqu'à 128 px, et en PNG pour 256 px. C'est le format recommandé par Microsoft.
- Les trois fichiers ont été relus par deux lecteurs indépendants, Pillow et `file`.

**desktop.ini :**
- `IconResource=.icone-dossier.ico,0` est un **chemin relatif** : l'icône suit la clé quelle que soit sa lettre ;
- encodage UTF-16 avec BOM, le format standard de Windows ;
- un desktop.ini déjà présent est **fusionné** : seules les lignes d'icône changent, le reste est conservé (testé).

**Fichiers masqués :**
- `desktop.ini` et `.icone-dossier.ico` sont masqués et système. Le point au début du nom de l'icône la masque aussi sur Android.
- Chaque dossier reçoit l'attribut « lecture seule », qui est exigé par Windows pour afficher l'icône. Il ne bloque pas l'écriture dans le dossier.

## 2. Compléments IPTV

Ils sont ajoutés dans `IPTV BOX APK` **sans rien remplacer** :
- `GUIDE IPTV FAMILIAL.html` ;
- `1 - Android - Smartphones et tablettes` ;
- `2 - Android TV - Box et televisions` (Android TV, Google TV et Fire TV) ;
- `3 - Apple - iPhone et iPad`.

Chaque dossier contient une page « LIENS OFFICIELS » (ordinateur, téléphone, tablette) et des raccourcis Windows `.url`.

**Aucun APK n'a été ajouté.**
- Televizo, TiviMate, Downloader et Smarters sont propriétaires : leur redistribution n'est pas autorisée.
- VLC est libre, mais son APK officiel est donné en lien, pour avoir la bonne version et les mises à jour.
- Tes APK, codes Downloader et guides existants restent tels quels. **Aucun code Downloader n'a été inventé**, et aucun identifiant ni mot de passe n'a été ajouté. Le pack refuse de se construire s'il en détecte un.

### Applications retenues

Les liens ont été **ouverts depuis ici le 23/12/2026** sur les vraies pages officielles, avec la vérification de l'éditeur, des publicités et des achats.

| Appareil | Application | Éditeur vérifié | M3U | Xtream | Prix (page officielle) | Lien |
|---|---|---|---|---|---|---|
| Android, Android TV | **Televizo** | Andrey Menscikov | oui | oui ¹ | gratuit avec publicités, Premium payant | play.google.com …id=com.ottplay.ottplay |
| Android, Android TV, Fire TV, iPhone, iPad | **VLC** | Videolabs / VideoLAN | oui | non ² | 100 % gratuit | Play Store, App Store, Amazon « VLC for Fire » |
| Android TV, Google TV | **TiviMate** | Armobsoft FZE | oui | oui | gratuit pour 1 liste, Premium payant ³ | play.google.com …id=ar.tvplayer.tv |
| Android TV, Fire TV | **Downloader** | AFTVnews.com | — | — | gratuit avec publicités | Play Store, Amazon B01N0BP507 |
| iPhone, iPad | **Smarters Player Lite** | WHMCS Smarters | oui | oui | gratuit, achats intégrés facultatifs | apps.apple.com …id1628995509 |
| Box sans Play Store | **VLC (APK officiel)** | VideoLAN | oui | non | gratuit | videolan.org/vlc/download-android.html |

¹ La prise en charge d'Xtream Codes vient des notes de version de Televizo (version 1.8.9) et des guides d'installation. Sa fiche Play Store ne la mentionne pas.

² VLC lit le lien M3U que la plupart des fournisseurs Xtream donnent aussi.

³ TiviMate est fait pour la télévision seulement (sa fiche le dit). Un avis récent indique 33,99 € pour le Premium à vie.

**Changement par rapport à ce que j'avais prévu :** OTT Navigator a **disparu du Play Store** (page « introuvable » en France et aux États-Unis). Je l'ai remplacé par Televizo.

**Fire TV :**
- les modèles récents sous **Vega OS** n'acceptent aucun APK, et le guide le signale ;
- TiviMate n'est pas dans l'Appstore Amazon.

## 3. SHA256.json

Je ne connais pas le format exact de ton fichier. Le script le **détecte et le reproduit** :
- encodage, BOM, fins de ligne, indentation ;
- noms des champs, séparateur `/` ou `\`, préfixe `./` ;
- empreintes en majuscules ou en minuscules ;
- date, nombre de fichiers et taille totale.

**Portée :**
- seuls les dossiers déjà présents dans le fichier sont recalculés ;
- les fichiers masqués ne sont ajoutés que si le fichier en contenait déjà.

**Format non reconnu :** le fichier est **laissé tel quel** et le script le signale.

Le fichier est réécrit sans risque (écriture complète, puis remplacement) et remis **masqué**.

## 4. Essais

### Réellement effectués ici
- Les **9 liens officiels** répondent (code 200), avec le bon titre et le bon éditeur. OTT Navigator a été écarté (404).
- Les **ICO** ont été lus par deux lecteurs, et le rendu a été vérifié en 48 et 256 px sur fond clair et fond sombre.
- **Affichage du guide et des 3 pages**, sur 5 formats : Galaxy Z Fold 6 fermé, iPhone 15, Galaxy Tab S9, Windows 1366 et télévision 1920. Résultat : aucun débordement, texte d'au moins 17 px, liens dans un nouvel onglet, **aucune requête Internet** (le guide marche hors connexion), et le lien « Ouvrir le guide » mène à la bonne section. **21/21.**

### Simulés (PowerShell 7 sous Linux, fausses clés) : 52/52
- Un paquet abîmé provoque un arrêt, et une clé sans les 3 dossiers provoque un arrêt : rien n'est écrit dans les deux cas.
- 4 formats de SHA256.json :
  - liste avec métadonnées ;
  - dictionnaire en majuscules, avec BOM et CRLF ;
  - tableau aux champs français, avec tabulations et ASCII ;
  - dictionnaire d'objets.
- Pour chaque format :
  - aucun fichier personnel modifié ;
  - un fichier du même nom est conservé, et la nouvelle version est ajoutée à côté « (2027) » ;
  - les icônes et desktop.ini sont en place, avec la fusion ;
  - SHA256.json est exact et garde son format ;
  - la sauvegarde est créée ;
  - une relance ne produit aucun doublon.
- Une mise à jour remplace un fichier installé par le script, mais pas un fichier que tu as modifié.
- La restauration fonctionne.

### À vérifier chez toi (impossible d'ici)
- **Windows PowerShell 5.1** sur ton ordinateur : la syntaxe et le code C# intégré sont compatibles, mais le script n'a tourné qu'avec PowerShell 7.
- **Attributs Windows** (masqué, système, lecture seule) et **affichage des icônes dans l'Explorateur** sur la vraie clé. Si une icône n'apparaît pas tout de suite, éjecte la clé et rebranche-la.
- **Format réel de ton SHA256.json** : il est détecté automatiquement. Si le script dit « format non reconnu », rien n'est modifié : envoie-moi le fichier.
- Installation des applications sur tes vrais appareils.
- Clic sur chaque lien depuis un téléphone ou une télévision : sur Android, les liens Play Store ouvrent directement l'application Play Store.
