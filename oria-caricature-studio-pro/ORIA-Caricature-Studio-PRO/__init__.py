"""ORIA Caricature Studio PRO : un seul node, qui transforme deux choix en consigne.

Aucune dependance, aucun modele : le node ne fabrique que du texte. L'image est
entierement realisee par le modele d'edition (FLUX.2 Klein ou Qwen Image Edit).
"""

# Des consignes COURTES : teste sur une photo de groupe, une consigne longue fait deteindre les traits d'une
# personne sur les autres (memes boucles, memes cheveux), une consigne courte garde l'identite de chacun.
# Chaque style : nom de fichier, rendu, expression.
FIDELE = "Push each person's own expression from the photo further so that it becomes funny."
CARTOON = "0 - Cartoon ORIA"  # le style valide sur photo : construit a part par consigne_cartoon()
STYLES = {
    CARTOON: ("cartoon-oria", "", ""),
    "1 - Caricature douce": (
        "douce",
        "Turn this photo into a gentle hand-drawn caricature with fine clean lines, delicate watercolor shading and a "
        "soft pastel background.",
        "Everyone has a tender, friendly expression.",
    ),
    "2 - Caricature humoristique": (
        "humoristique",
        "Turn this photo into a professional caricature by a master caricature artist, finely drawn with confident ink "
        "lines and rich, natural-colored digital painting, in front of a softly painted version of the original "
        "background.",
        FIDELE,
    ),
    "3 - Folie totale": (
        "folie",
        "Turn this photo into a crazy caricature by a master caricature artist, finely drawn with bold ink lines and "
        "rich, vivid digital painting.",
        None,  # toujours en folie
    ),
    "4 - Bande dessinée": (
        "bande-dessinee",
        "Turn this photo into a finely drawn color comic book illustration, with confident ink contours, soft painted "
        "shading and natural colors.",
        "Everyone keeps their own expression from the photo, slightly more playful.",
    ),
    "5 - Cartoon 3D": (
        "cartoon-3d",
        "Turn this photo into a high-end 3D animated movie scene, with sculpted stylized faces, detailed 3D hair, soft "
        "studio lighting and natural colors.",
        FIDELE,
    ),
    "6 - Artistique haut de gamme": (
        "artistique",
        "Turn this photo into a museum-quality oil painting caricature by a master portrait painter, with refined "
        "visible brushwork, dramatic light and a dark painterly background.",
        FIDELE,
    ),
}

# Le bouton FOLIE : garde le rendu du style choisi et remplace les expressions.
FOLIE_SOLO = (
    "The person pulls a hilarious silly face: one eye bulging wide open, the other one winking, tongue out of a huge "
    "lopsided grin, with hearts, stars and action lines all around."
)
FOLIE_GROUPE = (
    "Every person pulls a different hilarious silly face (one winks with the tongue out, one is cross-eyed with a "
    "giant grin, one puffs out the cheeks, one laughs with the eyes shut), with hearts, stars and action lines all "
    "around."
)

INTENSITES = {
    "Légère": ("legere", "Make the heads slightly bigger and gently exaggerate the distinctive features of each face."),
    "Prononcée": ("prononcee", "Huge heads on small bodies, with the distinctive features of each face funnily "
                               "exaggerated."),
    "Extrême": ("extreme", "Gigantic heads filling the picture on tiny bodies, with the distinctive features of each "
                           "face stretched to an absurd degree."),
}
# Styles 1 et 4 : un cran plus sage.
INTENSITES_SAGES = {
    "Légère": "Keep nearly natural proportions.",
    "Prononcée": INTENSITES["Légère"][1],
    "Extrême": INTENSITES["Prononcée"][1],
}

# Portrait : tout au singulier. Le pluriel ("heads", "everyone") fait dessiner une deuxieme personne.
SINGULIER = {
    "Make the heads slightly bigger and gently exaggerate the distinctive features of each face.":
        "Make the head slightly bigger and gently exaggerate the distinctive features of the face.",
    "Huge heads on small bodies, with the distinctive features of each face funnily exaggerated.":
        "Make the head much bigger than the shoulders, with the distinctive features of the face funnily exaggerated.",
    "Gigantic heads filling the picture on tiny bodies, with the distinctive features of each face stretched to an "
    "absurd degree.":
        "Make the head gigantic, filling the picture, on tiny shoulders, with the distinctive features of the face "
        "stretched to an absurd degree.",
    "Push each person's own expression from the photo further so that it becomes funny.":
        "Push the expression from the photo further so that it becomes funny.",
    "Everyone has a tender, friendly expression.": "The expression is tender and friendly.",
    "Everyone keeps their own expression from the photo, slightly more playful.":
        "The expression is the same as in the photo, slightly more playful.",
}

PERSONNES = [str(n) for n in range(1, 13)] + ["Automatique"]


def consigne_cartoon(intensite, personnes, details="", folie=False):
    """Peinture brillante + mimique + decor reel flou : le visage est a peine deforme, d'ou la ressemblance."""
    solo = personnes == "1"
    rendu = (f"Turn this photo into a hand-painted cartoon {'portrait' if solo else 'group portrait'}, like a premium "
             "digital caricature illustration. Thin dark outlines, soft warm airbrushed shading, matte natural skin with "
             "gentle rosy cheeks, saturated colors, any visible hair painted strand by strand in glossy light.")
    decor = ("The background stays the real place from the photo, softly blurred, with one pink heart outline and a few "
             "small pink action lines.")
    if solo:
        mimique = FOLIE_SOLO if folie else (
            "The person makes a playful silly face: a closed-mouth smirk with the tongue sticking out, one eye winking, "
            "the other eye wide open and sparkling. One arm from the photo is moved up to make a V sign; the person has "
            "two arms in total, no other hand is visible.")
        taille = {"Légère": "Closer framing on the head and shoulders, natural proportions.",
                  "Prononcée": "Closer framing on the head and shoulders, slightly bigger head and eyes.",
                  "Extrême": "Closer framing on the head and shoulders, much bigger head and eyes."}[intensite]
        garder = ("Keep the same face shape, the same eye color, the same hair, the same accessories, the same clothes "
                  "and the same age, recognizable at first glance. Only one single person in the picture.")
    else:
        mimique = FOLIE_GROUPE if folie else (
            "Every person makes a different playful face: one winks with the tongue out, one laughs, one makes a big "
            "cheeky grin, one raises the eyebrows in surprise.")
        taille = {"Légère": "Natural proportions.", "Prononcée": "Slightly bigger heads and eyes.",
                  "Extrême": "Much bigger heads and eyes."}[intensite]
        nombre = ("Same number of people as in the photo, nobody added." if personnes == "Automatique"
                  else f"There are exactly {personnes} people.")
        garder = (f"{nombre} Everyone keeps their own face shape, eye color, hair, accessories, clothes, age and "
                  "position from the photo, recognizable at first glance.")
    return " ".join(x for x in (rendu, mimique, taille, decor, garder, (details or "").strip()) if x)


def construire_consigne(style, intensite, personnes, details="", folie=False):
    if style == CARTOON:
        return consigne_cartoon(intensite, personnes, details, folie)
    _, rendu, expression = STYLES[style]
    folie = folie or expression is None
    if folie:
        expression = FOLIE_SOLO if personnes == "1" else FOLIE_GROUPE
    sage = style.startswith(("1 - ", "4 - ")) and not folie
    force = INTENSITES_SAGES[intensite] if sage else INTENSITES[intensite][1]
    # Ne jamais citer ici un trait que la personne n'a peut-etre pas (barbe, bijou, lunettes, cheveux blancs) :
    # le modele l'ajoute. Ces precisions vont dans le champ details, photo par photo.
    cadre = "Same framing and same camera angle as the photo."
    if personnes == "1":
        force, expression = SINGULIER.get(force, force), SINGULIER.get(expression, expression)
        garder = "Keep this person exactly who they are: the same hairstyle, the same natural hair color, the same face, " \
                 "the same age, the same clothes in the same colors, the same pose. Only one single person in the picture."
    elif personnes == "Automatique":
        garder = "Same number of people as in the photo, nobody added. Keep the same identity, hairstyle, natural hair " \
                 "color, face, age, clothes and position as in the photo."
    else:
        garder = f"There are exactly {personnes} people. Keep everyone exactly who they are: the same hairstyles, the " \
                 "same natural hair colors, the same faces, the same ages, the same clothes in the same colors, the " \
                 "same positions."
    details = (details or "").strip()
    return " ".join(x for x in (rendu, force, expression, garder, cadre, details) if x)


class OriaCaricatureStyle:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "style": (list(STYLES), {"default": CARTOON}),
                "intensite": (list(INTENSITES), {"default": "Prononcée"}),
                "folie": ("BOOLEAN", {"default": False, "label_on": "OUI, FOLIE TOTALE !", "label_off": "non",
                                      "tooltip": "Garde le style choisi, mais tout le monde devient dingue."}),
                "personnes": (PERSONNES, {"default": "1",
                                          "tooltip": "Le nombre exact de personnes sur la photo."}),
                "details": ("STRING", {"default": "", "multiline": True,
                                       "placeholder": "Facultatif, pour cette photo seulement. Ex. : lunettes rouges, barbe grise courte"}),
            }
        }

    RETURN_TYPES = ("STRING", "STRING")
    RETURN_NAMES = ("consigne", "nom_fichier")
    FUNCTION = "executer"
    CATEGORY = "ORIA Caricature Studio PRO"

    def executer(self, style, intensite, folie, personnes, details):
        nom = f"ORIA Caricature Studio PRO/{STYLES[style][0]}-{INTENSITES[intensite][0]}{'-folie' if folie else ''}"
        return (construire_consigne(style, intensite, personnes, details, folie), nom)


NODE_CLASS_MAPPINGS = {"OriaCaricatureStyle": OriaCaricatureStyle}
NODE_DISPLAY_NAME_MAPPINGS = {"OriaCaricatureStyle": "ORIA - Style de caricature"}
