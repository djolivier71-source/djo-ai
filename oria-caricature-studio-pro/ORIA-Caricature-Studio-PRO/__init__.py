"""ORIA Caricature Studio PRO : un seul node, qui transforme deux choix en consigne.

Aucune dependance, aucun modele : le node ne fabrique que du texte. L'image est
entierement realisee par le modele d'edition (FLUX.2 Klein ou Qwen Image Edit).
"""

# Chaque style : nom de fichier, consigne de rendu, expression.
OBSERVE = (
    "This is an observed portrait, not a generic cartoon character: stretch the real proportions of each face "
    "asymmetrically, so that what is long becomes longer, what is wide becomes wider, what is small becomes smaller, "
    "and keep the real outline of the face. Fresh, smooth, flattering skin; nobody looks older than in the photo. "
    "Even natural skin color over the whole face, the nose having the same skin color as the forehead."
)
ARTISTE = (
    "Redraw this photo as a hand-made caricature by a master caricature artist, the kind sold as a commissioned "
    "portrait: confident ink contours of varying thickness, rich digital paint with sculpted light and shadow on the "
    "faces, saturated but natural colors, hair drawn strand by strand, softly painted version of the original "
    "background. " + OBSERVE
)
EXPRESSION_FIDELE = (
    "Each person keeps their own expression from the photo, only pushed further and made funnier: a small closed "
    "smile becomes a bigger, crooked closed smile, a slightly raised eyebrow shoots up, a squint becomes a sly squint."
)
STYLES = {
    "1 - Caricature douce": (
        "douce",
        "Redraw this photo as a gentle, flattering hand-drawn caricature portrait: soft clean ink lines, delicate "
        "watercolor and colored-pencil shading, warm light, simplified soft pastel background. " + OBSERVE,
        "Each person has a tender, friendly version of their own expression from the photo.",
    ),
    "2 - Caricature humoristique": ("humoristique", ARTISTE, EXPRESSION_FIDELE),
    "3 - Folie totale": (
        "folie",
        "Redraw this photo as a wild, hilarious caricature by a master caricature artist at the height of madness: "
        "bold ink contours, explosive saturated colors. " + OBSERVE,
        None,  # toujours en folie
    ),
    # Rendu valide par l'utilisateur sur une photo de groupe : ne pas retoucher sans comparer.
    "4 - Bande dessinée": ("bande-dessinee", ARTISTE, EXPRESSION_FIDELE),
    "5 - Cartoon 3D": (
        "cartoon-3d",
        "Turn this photo into a high-end 3D animated movie character render: stylized sculpted faces with big "
        "expressive eyes, smooth soft skin shading, detailed groomed 3D hair, soft studio lighting, warm colors, "
        "shallow depth of field, simplified 3D version of the original background. " + OBSERVE,
        EXPRESSION_FIDELE,
    ),
    "6 - Artistique haut de gamme": (
        "artistique",
        "Repaint this photo as a museum-quality painted caricature portrait by a master editorial illustrator: "
        "visible refined oil brushwork, dramatic rim lighting, elegant limited color palette, dark painterly "
        "background. " + OBSERVE,
        "Each person has a subtle, witty version of their own expression from the photo.",
    ),
}

# Le bouton FOLIE : garde le rendu du style choisi et remplace expressions et proportions.
FOLIE_SOLO = (
    "Go completely crazy: rubbery elastic face, one eye bulging wide open while the other one winks, tongue sticking "
    "out of a huge lopsided grin, wildly flying hair, dynamic wide-angle selfie perspective, hand-drawn hearts, stars "
    "and action lines bursting around."
)
FOLIE_GROUPE = (
    "Go completely crazy: rubbery elastic faces, and every person pulls a different crazy face. One has one eye "
    "bulging wide open while the other one winks with the tongue sticking out, one is cross-eyed with a gigantic toothy "
    "grin, one puffs out the cheeks with wide popping eyes, one screams with laughter with the eyes squeezed shut. "
    "Wildly flying hair, dynamic wide-angle selfie perspective, hand-drawn hearts, stars and action lines bursting "
    "around."
)

INTENSITES = {
    "Légère": (
        "legere",
        "Light exaggeration: the head is slightly larger than in reality, and only the one or two most distinctive "
        "traits of each face are gently amplified.",
    ),
    "Prononcée": (
        "prononcee",
        "Pronounced exaggeration with big-head caricature proportions, like a bobblehead: change the proportions of the "
        "photo, every head twice its natural size and wider than the shoulders, on a clearly shrunken little body with "
        "short arms. The two or three most distinctive traits of each face are strongly amplified.",
    ),
    "Extrême": (
        "extreme",
        "Extreme exaggeration with giant-head caricature proportions, like a bobblehead: change the proportions of the "
        "photo completely, every head three times its natural size and filling most of the picture, on a tiny "
        "doll-sized body with tiny shoulders and tiny arms. The most distinctive traits of each face are stretched and "
        "inflated to an absurd degree, while the person remains recognizable at first glance.",
    ),
}
# Styles 1 et 4 : trois crans aussi, mais sans proportions de figurine, contraires a leur esprit.
INTENSITES_SAGES = {
    "Légère": INTENSITES["Légère"][1],
    "Prononcée": "Moderate exaggeration: every head is a little larger than in reality, and the two or three most "
                 "distinctive traits of each face are amplified.",
    "Extrême": "Strong exaggeration: every head is clearly larger than in reality on a smaller body, and the most "
               "distinctive traits of each face are strongly amplified.",
}

# Formulation exacte de l'image validee : avec le style 4, le modele reste proche des proportions reelles.
VALIDEE_BD = (
    "Pronounced exaggeration: change the proportions of the photo, with each head twice its natural size and wider "
    "than the shoulders, on a clearly shrunken little body with short arms, and the two or three most distinctive "
    "traits of each face are strongly amplified."
)

PERSONNES = ["Automatique"] + [str(n) for n in range(1, 13)]


def construire_consigne(style, intensite, personnes, details="", folie=False):
    _, rendu, expression = STYLES[style]
    folie = folie or expression is None
    if style.startswith(("1 - ", "4 - ")) and not folie:
        force = INTENSITES_SAGES[intensite]
        if style.startswith("4 - ") and intensite == "Prononcée":
            force = VALIDEE_BD
        morceaux = [rendu, expression, force]
    else:
        # Proportions et grimaces en tete : placees plus loin, le modele garde celles de la photo.
        debut, reste = rendu.split(": ", 1)
        if folie:
            expression = FOLIE_SOLO if personnes == "1" else FOLIE_GROUPE
        morceaux = [debut + ".", expression, INTENSITES[intensite][1], "Rendering: " + reste]
    if personnes == "1":
        morceaux.append("There is exactly 1 person in the image; do not add anyone.")
    elif personnes != "Automatique":
        morceaux.append(
            f"There are exactly {personnes} people: draw all {personnes}, each one with their own distinct face, "
            f"in the same positions, and enlarge all {personnes} heads equally so that they fill the picture. "
            "Do not add, remove, merge or duplicate anyone."
        )
    else:
        morceaux.append(
            "Draw exactly the same number of people as in the photo, in the same positions, each with their own "
            "distinct face. Do not add, remove, merge or duplicate anyone."
        )
    morceaux.append(
        # Ne jamais citer ici un attribut que la personne n'a peut-etre pas (barbe, bijou, lunettes,
        # cheveux blancs) : le modele l'ajoute, meme a la forme negative. Constate en test avec Klein 9B.
        # Ces precisions vont dans le champ details, photo par photo.
        "Each person must stay instantly recognizable: exaggerate only the features they really have. "
        "Copy from the photo, without changing them: the exact hair color, the curl pattern and volume of the hair, "
        "the eye color, the skin texture, the gender, the age, the body type, and every accessory with its original "
        "color. "
        "Keep the same clothes with the same coverage. Add nothing to the face, neck or body that is not "
        "visible in the photo. No text, no caption, no watermark."
    )
    details = (details or "").strip()
    if details:
        morceaux.append("Important details to respect: " + details)
    return " ".join(morceaux)


class OriaCaricatureStyle:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "style": (list(STYLES), {"default": "2 - Caricature humoristique"}),
                "intensite": (list(INTENSITES), {"default": "Prononcée"}),
                "folie": ("BOOLEAN", {"default": False, "label_on": "OUI, FOLIE TOTALE !", "label_off": "non",
                                      "tooltip": "Garde le style choisi, mais tout le monde devient dingue."}),
                "personnes": (PERSONNES, {"default": "Automatique",
                                          "tooltip": "Pour une photo de groupe, indique le nombre exact."}),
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
