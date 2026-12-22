# -*- coding: utf-8 -*-
"""DJ.O Caricature Studio — traduction locale français -> anglais de la description (FLUX comprend surtout l'anglais).

1. Dictionnaire intégré du vocabulaire de description physique (instantané, sans téléchargement).
   Gère l'ordre français (nom + adjectifs) -> anglais (adjectifs + nom) : « cheveux gris courts » -> « short grey hair ».
2. Pour les morceaux contenant des mots inconnus : modèle local Helsinki-NLP opus-mt-fr-en (si installé,
   dossier models/djo_traduction/opus-mt-fr-en), via transformers déjà fourni avec ComfyUI.
3. Sinon, les mots inconnus sont laissés tels quels (et signalés).
Un texte déjà en anglais est laissé intact.
"""
import os
import re
import unicodedata

# ---------------------------------------------------------------- noms
NOMS = {
    "cheveux": "hair", "cheveu": "hair", "chevelure": "hair", "coiffure": "hairstyle", "frange": "fringe", "meche": "lock of hair",
    "meches": "streaks", "queue de cheval": "ponytail", "chignon": "bun", "tresse": "braid", "tresses": "braids", "nattes": "braids",
    "calvitie": "baldness", "tonsure": "bald spot", "golfes": "receding hairline", "tempes": "temples", "crane": "head", "tete": "head",
    "barbe": "beard", "bouc": "goatee", "moustache": "moustache", "favoris": "sideburns", "pattes": "sideburns", "duvet": "light fuzz",
    "yeux": "eyes", "oeil": "eye", "regard": "gaze", "sourcils": "eyebrows", "sourcil": "eyebrow", "cils": "eyelashes", "paupieres": "eyelids",
    "cernes": "dark circles under the eyes", "poches": "bags under the eyes",
    "nez": "nose", "narines": "nostrils", "bouche": "mouth", "levres": "lips", "levre": "lip", "dents": "teeth", "sourire": "smile",
    "menton": "chin", "machoire": "jaw", "joues": "cheeks", "pommettes": "cheekbones", "front": "forehead", "oreilles": "ears",
    "oreille": "ear", "cou": "neck", "visage": "face", "figure": "face", "teint": "complexion", "peau": "skin", "rides": "wrinkles",
    "ride": "wrinkle", "fossettes": "dimples", "fossette": "dimple", "taches de rousseur": "freckles", "grains de beaute": "moles",
    "grain de beaute": "mole", "cicatrice": "scar", "double menton": "double chin", "ventre": "belly", "epaules": "shoulders",
    "lunettes de soleil": "sunglasses", "lunettes": "glasses", "monture": "frame", "lentilles": "contact lenses",
    "pull": "sweater", "chandail": "sweater", "sweat": "sweatshirt", "polo": "polo shirt", "chemise": "shirt", "t-shirt": "t-shirt",
    "tee-shirt": "t-shirt", "teeshirt": "t-shirt", "veste": "jacket", "blouson": "jacket", "manteau": "coat", "costume": "suit",
    "cravate": "tie", "noeud papillon": "bow tie", "gilet": "cardigan", "robe": "dress", "jupe": "skirt", "pantalon": "trousers",
    "jean": "jeans", "casquette": "cap", "chapeau": "hat", "bonnet": "beanie", "beret": "beret", "echarpe": "scarf", "foulard": "scarf",
    "boucles d'oreilles": "earrings", "boucle d'oreille": "earring", "collier": "necklace", "chaine": "chain", "montre": "watch",
    "piercing": "piercing", "tatouage": "tattoo", "tatouages": "tattoos", "uniforme": "uniform", "tablier": "apron",
    "homme": "man", "femme": "woman", "garcon": "boy", "fille": "girl", "enfant": "child", "bebe": "baby", "ado": "teenager",
    "adolescent": "teenage boy", "adolescente": "teenage girl", "papi": "grandfather", "papy": "grandfather", "grand-pere": "grandfather",
    "mamie": "grandmother", "grand-mere": "grandmother", "monsieur": "man", "dame": "lady", "senior": "senior",
    "sweat a capuche": "hoodie", "capuche": "hood", "fond": "background", "guitare": "guitar", "micro": "microphone", "casque": "headphones",
    "carrure": "build",
}
# ---------------------------------------------------------------- adjectifs (catégorie pour l'ordre anglais)
# catégories : 1 quantité/opinion, 2 taille/longueur, 3 forme/texture, 4 âge, 5 couleur, 6 matière/type
ADJ = {
    "beau": ("handsome", 1), "belle": ("beautiful", 1), "joli": ("pretty", 1), "jolie": ("pretty", 1), "drole": ("funny", 1),
    "souriant": ("smiling", 1), "souriante": ("smiling", 1), "serieux": ("serious", 1), "serieuse": ("serious", 1), "jovial": ("jovial", 1),
    "sympathique": ("friendly", 1), "malicieux": ("mischievous", 1), "elegant": ("elegant", 1), "elegante": ("elegant", 1),
    "grand": ("big", 2), "grands": ("big", 2), "grande": ("big", 2), "grandes": ("big", 2), "petit": ("small", 2), "petits": ("small", 2),
    "petite": ("small", 2), "petites": ("small", 2), "gros": ("big", 2), "grosse": ("big", 2), "grosses": ("big", 2), "enorme": ("huge", 2),
    "enormes": ("huge", 2), "long": ("long", 2), "longs": ("long", 2), "longue": ("long", 2), "longues": ("long", 2), "court": ("short", 2),
    "courts": ("short", 2), "courte": ("short", 2), "courtes": ("short", 2), "ras": ("buzz cut", 2), "rases": ("shaved", 2), "rase": ("shaved", 2),
    "mi-longs": ("medium-length", 2), "large": ("wide", 2), "larges": ("wide", 2), "etroit": ("narrow", 2), "etroite": ("narrow", 2),
    "haut": ("high", 2), "haute": ("high", 2), "epais": ("thick", 3), "epaisse": ("thick", 3), "epaisses": ("thick", 3), "fin": ("thin", 3),
    "fins": ("thin", 3), "fine": ("thin", 3), "fines": ("thin", 3), "touffus": ("bushy", 3), "touffue": ("bushy", 3), "touffu": ("bushy", 3),
    "broussailleux": ("bushy", 3), "frises": ("curly", 3), "frise": ("curly", 3), "frisee": ("curly", 3), "frisees": ("curly", 3),
    "boucles": ("curly", 3), "boucle": ("curly", 3), "ondules": ("wavy", 3), "ondulee": ("wavy", 3), "raides": ("straight", 3),
    "lisses": ("straight", 3), "crepus": ("afro-textured", 3), "rond": ("round", 3), "ronde": ("round", 3), "rondes": ("round", 3),
    "ronds": ("round", 3), "carre": ("square", 3), "carree": ("square", 3), "carrees": ("square", 3), "ovale": ("oval", 3),
    "pointu": ("pointed", 3), "pointue": ("pointed", 3), "crochu": ("hooked", 3), "aquilin": ("aquiline", 3), "retrousse": ("upturned", 3),
    "busque": ("aquiline", 3), "decolle": ("protruding", 3), "decollees": ("protruding", 3), "charnues": ("full", 3), "pulpeuses": ("full", 3),
    "minces": ("thin", 3), "mince": ("slim", 3), "maigre": ("skinny", 3), "fort": ("stocky", 3), "forte": ("strong", 3), "costaud": ("stocky", 3),
    "rondouillard": ("chubby", 3), "potele": ("chubby", 3), "musclé": ("muscular", 3), "muscle": ("muscular", 3), "ride": ("wrinkled", 3),
    "rides": ("wrinkled", 3), "degarni": ("balding", 3), "degarnis": ("thinning", 3), "clairsemes": ("thinning", 3), "naissante": ("stubble", 3),
    "jeune": ("young", 4), "jeunes": ("young", 4), "vieux": ("old", 4), "vieille": ("old", 4), "age": ("elderly", 4), "agee": ("elderly", 4),
    "gris": ("grey", 5), "grise": ("grey", 5), "grises": ("grey", 5), "grisonnant": ("greying", 5), "grisonnants": ("greying", 5),
    "grisonnante": ("greying", 5), "poivre et sel": ("salt-and-pepper", 5), "blanc": ("white", 5), "blancs": ("white", 5),
    "blanche": ("white", 5), "blanches": ("white", 5), "noir": ("black", 5), "noirs": ("black", 5), "noire": ("black", 5),
    "noires": ("black", 5), "brun": ("brown", 5), "bruns": ("brown", 5), "brune": ("brown", 5), "brunes": ("brown", 5),
    "chatain": ("light brown", 5), "chatains": ("light brown", 5), "blond": ("blond", 5), "blonds": ("blond", 5), "blonde": ("blonde", 5),
    "blondes": ("blonde", 5), "roux": ("ginger", 5), "rousse": ("ginger", 5), "marron": ("brown", 5), "noisette": ("hazel", 5),
    "bleu": ("blue", 5), "bleus": ("blue", 5), "bleue": ("blue", 5), "bleues": ("blue", 5), "vert": ("green", 5), "verts": ("green", 5),
    "verte": ("green", 5), "vertes": ("green", 5), "rouge": ("red", 5), "rouges": ("red", 5), "rose": ("pink", 5), "roses": ("pink", 5),
    "jaune": ("yellow", 5), "jaunes": ("yellow", 5), "orange": ("orange", 5), "violet": ("purple", 5), "violette": ("purple", 5),
    "beige": ("beige", 5), "bordeaux": ("burgundy", 5), "kaki": ("khaki", 5), "dore": ("golden", 5), "doree": ("golden", 5),
    "argente": ("silver", 5), "argentee": ("silver", 5), "fonce": ("dark", 5), "fonces": ("dark", 5), "foncee": ("dark", 5),
    "foncees": ("dark", 5), "clair": ("light", 5), "clairs": ("light", 5), "claire": ("fair", 5), "claires": ("light", 5),
    "mate": ("olive", 5), "bronze": ("tanned", 5), "bronzee": ("tanned", 5), "pale": ("pale", 5), "metisse": ("mixed-race", 5),
    "en cuir": ("leather", 6), "en jean": ("denim", 6), "en laine": ("wool", 6), "a carreaux": ("checked", 6), "a rayures": ("striped", 6),
    "raye": ("striped", 6), "rayee": ("striped", 6), "a fleurs": ("floral", 6), "de sport": ("sports", 6), "rectangulaires": ("rectangular", 3),
    "de 3 jours": ("stubble", 6), "de trois jours": ("stubble", 6), "en bataille": ("messy", 3), "en brosse": ("crew-cut", 3),
    "allonge": ("elongated", 3), "allongee": ("elongated", 3), "creuses": ("hollow", 3), "creux": ("hollow", 3),
    "saillantes": ("prominent", 3), "saillant": ("prominent", 3), "proeminent": ("prominent", 3), "proeminente": ("prominent", 3),
    "fuyant": ("receding", 3), "volontaire": ("strong", 3), "bombe": ("domed", 3), "anguleux": ("angular", 3), "anguleuse": ("angular", 3),
    "triangulaire": ("triangular", 3), "joufflu": ("chubby-cheeked", 3), "joufflue": ("chubby-cheeked", 3), "plisses": ("squinting", 3),
    "tombants": ("droopy", 3), "tombantes": ("droopy", 3), "enfonces": ("deep-set", 3), "globuleux": ("bulging", 3),
    "rapproches": ("close-set", 3), "ecartes": ("wide-set", 3), "bride": ("narrow", 3), "brides": ("narrow", 3), "pince": ("thin", 3),
    "epate": ("broad", 3), "cassé": ("crooked", 3), "casse": ("crooked", 3), "tordu": ("crooked", 3), "fossette": ("dimpled", 3),
    "cerclees": ("rimmed", 6), "a monture noire": ("black-framed", 6), "a monture fine": ("thin-framed", 6),
}
# adjectifs placés avant le nom en français
AVANT = {"beau", "belle", "joli", "jolie", "grand", "grands", "grande", "grandes", "petit", "petits", "petite", "petites", "gros", "grosse",
         "grosses", "jeune", "jeunes", "vieux", "vieille", "long", "longs", "longue", "longues", "enorme", "enormes"}
ADV = {"tres": "very", "assez": "fairly", "un peu": "slightly", "legerement": "slightly", "plutot": "rather", "presque": "almost",
       "completement": "completely", "totalement": "completely", "bien": "very", "trop": "too", "super": "very", "tout": "completely"}
# expressions complètes (testées en premier, les plus longues d'abord)
EXPR = {
    "barbe de trois jours": "stubble beard", "barbe de 3 jours": "stubble beard", "barbe naissante": "stubble beard",
    "presque chauve": "almost bald", "completement chauve": "completely bald", "chauve": "bald", "crane rase": "shaved head",
    "sur les cotes": "on the sides", "sur le dessus": "on top", "a l'arriere": "at the back", "au milieu": "in the middle",
    "poivre et sel": "salt-and-pepper", "front degarni": "receding hairline", "cheveux en bataille": "messy hair",
    "raie sur le cote": "side parting", "raie au milieu": "middle parting", "coupe en brosse": "crew cut",
    "a lunettes": "wearing glasses", "porte des lunettes": "wears glasses", "porte la barbe": "has a beard", "sans barbe": "clean-shaven",
    "rase de pres": "clean-shaven", "imberbe": "clean-shaven", "yeux rieurs": "smiling eyes", "yeux en amande": "almond-shaped eyes",
    "nez en trompette": "upturned nose", "nez aquilin": "aquiline nose", "oreilles decollees": "protruding ears",
    "dents du bonheur": "gap-toothed smile", "double menton": "double chin", "pattes d'oie": "crow's feet",
    "taches de rousseur": "freckles", "grains de beaute": "moles", "grain de beaute": "mole", "noeud papillon": "bow tie",
    "boucles d'oreilles": "earrings", "boucle d'oreille": "earring", "lunettes de soleil": "sunglasses", "queue de cheval": "ponytail",
    "sweat a capuche": "hoodie", "la cinquantaine": "in his fifties", "la quarantaine": "in his forties", "la soixantaine": "in his sixties",
    "la trentaine": "in his thirties", "la vingtaine": "in his twenties", "la septantaine": "in his seventies",
    "qui joue de la": "playing the", "qui joue du": "playing the", "qui joue des": "playing", "joue de la": "playing the",
    "joue du": "playing the", "qui tient": "holding", "tenant": "holding", "qui boit": "drinking", "qui rit": "laughing",
    "l'air jovial": "jovial look", "l'air serieux": "serious look", "l'air malicieux": "mischievous look",
}
VIDES = {"de", "des", "du", "d", "la", "le", "les", "l", "un", "une", "avec", "et", "a", "au", "aux", "en", "il", "elle", "a",
         "est", "sont", "porte", "portant", "qui", "ses", "son", "sa", "mon", "ma", "mes", "plus", "ou", "par", "pour", "y", "ont", "avoir"}
NOMBRES = {"vingt": 20, "trente": 30, "quarante": 40, "cinquante": 50, "soixante": 60, "soixante-dix": 70, "septante": 70,
           "quatre-vingt": 80, "quatre-vingts": 80, "dix": 10, "quinze": 15, "douze": 12}
MOTS_ANGLAIS = {"the", "and", "with", "hair", "man", "woman", "eyes", "beard", "glasses", "short", "long", "grey", "gray", "brown",
                "black", "blue", "years", "old", "bald", "wearing", "white", "about", "very", "small", "big", "green", "shirt"}


def _norm(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = t.replace("’", "'").replace("œ", "oe")
    return t


def _est_anglais(texte):
    mots = re.findall(r"[a-zA-Z']+", texte.lower())
    if not mots:
        return False
    en = sum(1 for m in mots if m in MOTS_ANGLAIS)
    fr = sum(1 for m in mots if _norm(m) in NOMS or _norm(m) in ADJ or _norm(m) in VIDES)
    return en > fr


def _jetons(morceau):
    """Découpe un morceau en jetons (expressions reconnues d'abord)."""
    t = " " + _norm(morceau) + " "
    t = re.sub(r"(\d+)\s*ans\b", r" __AGE\1__ ", t)
    for fr, n in NOMBRES.items():
        t = re.sub(r"\b%s\s+ans\b" % fr, " __AGE%d__ " % n, t)
    cles = sorted(list(EXPR) + [k for k in NOMS if " " in k or "'" in k] + [k for k in ADJ if " " in k] + [k for k in ADV if " " in k],
                  key=len, reverse=True)
    reserve = {}
    for i, k in enumerate(cles):
        motif = r"(?<![\w-])" + re.escape(k) + r"(?![\w-])"
        if re.search(motif, t):
            jeton = "__K%d__" % i
            reserve[jeton] = k
            t = re.sub(motif, " " + jeton + " ", t)
    brut = re.findall(r"__\w+?__|[\w'-]+", t)
    out = []
    for b in brut:
        if b in reserve:
            out.append(reserve[b])
        elif b.startswith("__AGE"):
            out.append(b)
        else:
            # élisions : l'homme, d'yeux
            m = re.match(r"^(?:l|d|qu|j)'(.+)$", b)
            out.append(m.group(1) if m else b)
    return out


def _dico(morceau):
    """Traduit un morceau ; renvoie (texte anglais, liste des mots inconnus)."""
    jetons = _jetons(morceau)
    sortie, inconnus = [], []
    groupe = None        # [adjectifs (texte, cat), nom]
    attente = []         # adjectifs placés avant le nom
    adv = None

    def fermer():
        nonlocal groupe
        if groupe:
            adjs = sorted(groupe[0], key=lambda a: a[1])
            mots = []
            for a, c in adjs:
                if a not in mots:
                    mots.append(a)
            sortie.append(" ".join(mots + [groupe[1]]))
            groupe = None

    for j in jetons:
        if j.startswith("__AGE"):
            fermer()
            sortie.append("%s years old" % j[5:-2])
        elif j in EXPR:
            fermer()
            sortie.append(EXPR[j] if not adv else adv + " " + EXPR[j])
            adv = None
        elif j in ADV:
            adv = ADV[j]
        elif j in NOMS:
            fermer()
            groupe = [list(attente), NOMS[j]]
            attente = []
        elif j in ADJ:
            a, c = ADJ[j]
            if adv:
                a, adv = adv + " " + a, None
            if j in AVANT and groupe is None:
                attente.append((a, c))
            elif groupe is not None:
                groupe[0].append((a, c))
            else:
                attente.append((a, c))
        elif j in VIDES or j.isdigit():
            if j.isdigit():
                fermer()
                sortie.append(j)
        elif re.fullmatch(r"[a-z][a-z'-]*", j) and j in MOTS_ANGLAIS:
            sortie.append(j)
        else:
            inconnus.append(j)
            sortie.append("<" + j + ">")
    fermer()
    for a, c in attente:   # adjectifs sans nom
        sortie.append(a)
    return " ".join(sortie).strip(), inconnus


_MARIAN = {}


def dossier_modele():
    try:
        import folder_paths
        return os.path.join(folder_paths.models_dir, "djo_traduction", "opus-mt-fr-en")
    except Exception:
        return os.path.join(os.path.dirname(__file__), "opus-mt-fr-en")


def _marian(phrases, dossier=None):
    dossier = dossier or dossier_modele()
    if not os.path.isfile(os.path.join(dossier, "config.json")):
        return None
    try:
        if dossier not in _MARIAN:
            from transformers import MarianMTModel, MarianTokenizer
            _MARIAN[dossier] = (MarianTokenizer.from_pretrained(dossier), MarianMTModel.from_pretrained(dossier).eval())
        tok, mod = _MARIAN[dossier]
        import torch
        with torch.no_grad():
            lot = tok(phrases, return_tensors="pt", padding=True, truncation=True, max_length=128)
            gen = mod.generate(**lot, max_new_tokens=96, num_beams=3)
        return [tok.decode(g, skip_special_tokens=True) for g in gen]
    except Exception as e:
        print("[DJ.O Caricature] traduction locale indisponible :", e)
        return None


def traduire(texte, dossier=None):
    """Renvoie (texte anglais, note pour le résumé)."""
    texte = (texte or "").strip()
    if not texte:
        return "", ""
    if _est_anglais(texte):
        return texte, "description en anglais, utilisée telle quelle"
    morceaux = [m.strip() for m in re.split(r"[,;\n]+|\.\s", texte) if m.strip()]
    resultats, a_traduire = [], []
    for i, m in enumerate(morceaux):
        en, inc = _dico(m)
        resultats.append(en)
        if inc:
            a_traduire.append(i)
    note = "traduit par le dictionnaire DJ.O"
    if a_traduire:
        tr = _marian([morceaux[i] for i in a_traduire], dossier)
        if tr:
            for i, t in zip(a_traduire, tr):
                resultats[i] = t.strip().rstrip(".")
            note = "traduit (dictionnaire DJ.O + modèle local opus-mt)"
        else:
            inconnus = sorted({x for i in a_traduire for x in _dico(morceaux[i])[1]})
            for i in a_traduire:
                inc = _dico(morceaux[i])[1]
                if len(inc) >= 2 or len(inc) > 0.4 * max(1, len(morceaux[i].split())):
                    resultats[i] = morceaux[i]   # phrase libre : mieux vaut le français d'origine qu'un mélange
                else:
                    resultats[i] = re.sub(r"<([^>]+)>", r"\1", resultats[i])
            note = "mots non traduits : " + ", ".join(inconnus)
    return ", ".join(r for r in resultats if r), note
