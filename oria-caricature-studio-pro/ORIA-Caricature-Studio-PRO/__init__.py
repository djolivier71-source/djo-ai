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
        "Redraw this photo as a professional humorous caricature illustration: bold black ink outlines, glossy "
        "digital painting, saturated colors, big head on a smaller body, comically exaggerated facial features, "
        "a mischievous playful expression, voluminous lively hair drawn strand by strand in its original color, rosy cheeks, "
        "softly blurred version of the original background.",
    ),
    "3 - Folie totale": (
        "folie",
        "Redraw this photo as a completely crazy, hilarious cartoon caricature: gigantic heads on tiny bodies, "
        "wacky faces with one eye wide open and the other winking, tongue sticking out, goofy grin, wild bouncing "
        "hair, bold black ink outlines, explosive neon colors, comic doodles such as hearts, stars and action lines "
        "bursting around, dynamic tilted composition.",
    ),
    "4 - Bande dessinee semi-realiste": (
        "bande-dessinee",
        "Redraw this photo as a semi-realistic European comic book panel: confident inked contour lines, "
        "hatching in the shadows, rich painted comic colors, near-natural proportions with a slightly enlarged head "
        "and accentuated characteristic features, expressive face, detailed illustrated background based on the "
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
    "Legere": "Keep the exaggeration subtle: features only slightly amplified.",
    "Moyenne": "Use a clearly visible but balanced exaggeration of the head size and of the most distinctive features.",
    "Forte": "Use strong exaggeration: a clearly oversized head, and each person's own distinctive nose, eyes, "
             "smile, chin, cheeks and hair pushed far beyond reality.",
    "Extreme": "Push the exaggeration to the extreme: an enormous head, and each person's own distinctive nose, eyes, "
               "smile, chin, cheeks and hair hugely distorted for comic effect, yet recognizable at first glance.",
}

PERSONNES = ["Automatique"] + [str(n) for n in range(1, 13)]


def construire_consigne(style, intensite, personnes, details=""):
    morceaux = [STYLES[style][1], INTENSITES[intensite]]
    if personnes == "1":
        morceaux.append("There is exactly 1 person in the image; do not add anyone.")
    elif personnes != "Automatique":
        morceaux.append(
            f"There are exactly {personnes} people: draw all {personnes}, each one with their own distinct face, "
            "in the same positions. Do not add, remove, merge or duplicate anyone."
        )
    else:
        morceaux.append(
            "Draw exactly the same number of people as in the photo, in the same positions, each with their own "
            "distinct face. Do not add, remove, merge or duplicate anyone."
        )
    morceaux.append(
        # Ne jamais citer ici un attribut que la personne n'a peut-etre pas (barbe, bijou, lunettes) :
        # le modele l'ajoute. Constate en test avec Klein 9B.
        "Each person must stay instantly recognizable: exaggerate only the features they really have. "
        "Copy from the photo, without changing them: the exact hair color, the curl pattern and volume of the hair, "
        "the eye color, the skin texture, the gender, the age, the body type, and every accessory with its original "
        "color. Keep the same clothes with the same coverage. Add nothing to the face, neck or body that is not "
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
                "intensite": (list(INTENSITES), {"default": "Forte"}),
                "personnes": (PERSONNES, {"default": "Automatique",
                                          "tooltip": "Pour une photo de groupe, indique le nombre exact."}),
                "details": ("STRING", {"default": "", "multiline": True,
                                       "placeholder": "Facultatif. Ex. : lunettes rouges, barbe grise courte"}),
            }
        }

    RETURN_TYPES = ("STRING", "STRING")
    RETURN_NAMES = ("consigne", "nom_fichier")
    FUNCTION = "executer"
    CATEGORY = "ORIA Caricature Studio PRO"

    def executer(self, style, intensite, personnes, details):
        nom = f"ORIA Caricature Studio PRO/{STYLES[style][0]}-{intensite.lower()}"
        return (construire_consigne(style, intensite, personnes, details), nom)


NODE_CLASS_MAPPINGS = {"OriaCaricatureStyle": OriaCaricatureStyle}
NODE_DISPLAY_NAME_MAPPINGS = {"OriaCaricatureStyle": "ORIA - Style de caricature"}
