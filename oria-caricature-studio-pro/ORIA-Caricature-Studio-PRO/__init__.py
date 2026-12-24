"""ORIA Caricature Studio PRO : un seul node, qui transforme deux choix en consigne.

Aucune dependance, aucun modele : le node ne fabrique que du texte. L'image est
entierement realisee par le modele d'edition (FLUX.2 Klein ou Qwen Image Edit).
"""

STYLES = {
    "1 - Caricature douce": (
        "douce",
        "Redraw this photo as a gentle, flattering hand-drawn caricature portrait: soft clean ink lines, "
        "delicate watercolor and colored-pencil shading, warm light, tender friendly smile, slightly larger head "
        "and eyes, simplified soft pastel background.",
    ),
    "2 - Caricature humoristique": (
        "humoristique",
        "Redraw this photo as a hand-made caricature by a master caricature artist, the kind sold as a commissioned "
        "portrait: confident ink contours of varying thickness, rich digital paint with sculpted light and shadow on "
        "the faces, saturated but natural colors, hair drawn strand by strand, softly painted version of the original "
        "background. This is an observed portrait, not a generic cartoon character: stretch the real proportions of "
        "each face asymmetrically, so that what is long becomes longer, what is wide becomes wider, what is small "
        "becomes smaller, and keep the real outline of the face. Fresh, smooth, flattering skin; nobody looks older "
        "than in the photo. Even natural skin color over the whole face, the nose having the same skin color as the "
        "forehead. Each person keeps their own expression from the photo, only pushed further and made funnier: a "
        "small closed smile becomes a bigger, crooked closed smile, a slightly raised eyebrow shoots up, a squint "
        "becomes a sly squint.",
    ),
    "3 - Folie totale": (
        "folie",
        "Redraw this photo as a wild, hilarious caricature by a master caricature artist at the height of madness: "
        "rubbery elastic faces, one eye bulging wide open while the other one winks, tongue sticking out of a huge "
        "lopsided grin, wildly flying hair, dynamic wide-angle selfie perspective, bold ink contours, explosive "
        "saturated colors, hand-drawn hearts, stars and action lines bursting around. Still an observed portrait: "
        "stretch the real proportions of each face, never replace a face by a generic cartoon face, and keep a round "
        "face round and a thin face thin. Fresh, smooth skin with very few lines; nobody looks older than in the photo. "
        "Even natural skin color, the nose having the same skin color as the forehead. Bare neck wherever the neck is "
        "bare in the photo, same framing as the photo. Every person pulls a different crazy face.",
    ),
    "4 - Bande dessinée semi-réaliste": (
        "bande-dessinee",
        "Redraw this photo as a semi-realistic European comic book panel: confident inked contour lines, "
        "hatching in the shadows, rich painted comic colors, accentuated characteristic "
        "features, expressive face, detailed illustrated background based on the "
        "original scene. It must clearly be a drawing, not a photograph.",
    ),
    "5 - Cartoon 3D": (
        "cartoon-3d",
        "Turn this photo into a high-end 3D animated movie character render: stylized sculpted face with big "
        "expressive eyes, large head, smooth soft skin shading, detailed groomed 3D hair, soft studio lighting, "
        "warm colors, shallow depth of field, cheerful expression, simplified 3D version of the original background.",
    ),
    "6 - Artistique haut de gamme": (
        "artistique",
        "Repaint this photo as a museum-quality painted caricature portrait by a master editorial illustrator: "
        "visible refined oil brushwork, sculptural exaggeration of the most characteristic features, subtle witty "
        "expression, dramatic rim lighting, elegant limited color palette, dark painterly background.",
    ),
}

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

# Styles 1 et 4 : les memes trois crans, mais sans proportions de figurine, contraires a leur esprit.
STYLES_SAGES = ("1 - ", "4 - ")
INTENSITES_SAGES = {
    "Légère": INTENSITES["Légère"][1],
    "Prononcée": "Moderate exaggeration: every head is clearly larger than in reality, about one and a half times its "
                 "natural size, and the two most distinctive traits of each face are visibly amplified.",
    "Extrême": "Strong exaggeration: every head is twice its natural size on a smaller body, and the most distinctive "
               "traits of each face are strongly amplified.",
}

PERSONNES = ["Automatique"] + [str(n) for n in range(1, 13)]


def construire_consigne(style, intensite, personnes, details=""):
    # Proportions en tete : placees plus loin, le modele garde celles de la photo.
    debut, reste = STYLES[style][1].split(": ", 1)
    force = INTENSITES_SAGES[intensite] if style.startswith(STYLES_SAGES) else INTENSITES[intensite][1]
    morceaux = [debut + ".", force, "Rendering: " + reste]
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

    def executer(self, style, intensite, personnes, details):
        nom = f"ORIA Caricature Studio PRO/{STYLES[style][0]}-{INTENSITES[intensite][0]}"
        return (construire_consigne(style, intensite, personnes, details), nom)


NODE_CLASS_MAPPINGS = {"OriaCaricatureStyle": OriaCaricatureStyle}
NODE_DISPLAY_NAME_MAPPINGS = {"OriaCaricatureStyle": "ORIA - Style de caricature"}
