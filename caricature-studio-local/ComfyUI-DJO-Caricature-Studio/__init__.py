"""DJ.O CARICATURE STUDIO — nodes ComfyUI (100 % local, sans dépendance supplémentaire).

- DJ.O Caricature — Réglages COULEUR / NOIR ET BLANC : un seul node pour choisir le style, l'exagération,
  la ressemblance, le cadrage et le profil (RAPIDE / QUALITÉ / IMPRESSION A4 / IMPRESSION A3). Il calcule la
  consigne artistique (avec le mot déclencheur du LoRA) et tous les réglages techniques optimisés pour 8 Go de VRAM.
- DJ.O Exagérer les traits du visage : mesure ton visage (InsightFace, 68 points), le compare à un visage moyen
  et exagère seulement tes traits distinctifs (méthode des caricaturistes), avant le dessin par FLUX.
- La description peut être écrite en français (traduction locale, voir traduction.py).
- DJ.O Agrandir pour impression : agrandissement par tuiles avec un modèle d'upscale, seulement en profil IMPRESSION.
- DJ.O Enregistrer PNG + JPEG : enregistre les deux formats (300 ppp) dans output/DJO Caricatures.
"""
import os
import json
import time

import numpy as np
import torch
from PIL import Image
from PIL.PngImagePlugin import PngInfo

import folder_paths
import comfy.utils
from comfy import model_management

from . import traduction

VERSION = "1.4.0"

NIVEAUX = ["Légère", "Prononcée", "Extrême"]
RESSEMBLANCE = ["Standard", "Forte", "Maximale"]
CADRAGES = ["Portrait (tête et épaules)", "Personnage (grosse tête, petit corps)"]
EXPRESSIONS = ["Celle de la photo", "Sourire", "Grand éclat de rire"]
TENUES = ["Celle de la photo", "Costume élégant", "Libre (au choix de l'IA)"]
RENDUS = ["Équilibré", "Plus proche de la photo", "Plus dessiné"]
PROFILS = ["RAPIDE (essai)", "QUALITÉ (portrait détaillé)", "IMPRESSION A4", "IMPRESSION A3"]

EXAGERATION = {
    "Légère": "gently exaggerated distinctive facial features, head slightly larger than normal, charming and flattering",
    "Prononcée": "strongly exaggerated caricature, big oversized head, exaggerate only the most distinctive features of this particular face, natural ear size, comical proportions",
    "Extrême": "extremely exaggerated caricature, enormous oversized head, wildly exaggerate the most distinctive features of this particular face, natural ear size, rubbery comic proportions, very funny",
}
IDENTITE = ("the person stays instantly recognizable: same eye colour, same hairline, same hairstyle, "
            "same hair and beard colour including grey hairs, same facial hair, same glasses if any, same skin tone, same apparent age")
# Essais réels V1.1 : les consignes « sourire » changeaient le visage, et le LoRA ajoutait costume-cravate et fausse signature.
EXPRESSION_TXT = {
    "Celle de la photo": "same facial expression as in the photo",
    "Sourire": "warm friendly smile",
    "Grand éclat de rire": "big hearty laugh, comical expression",
}
TENUE_TXT = {
    "Celle de la photo": "wearing the same clothes as in the photo",
    "Costume élégant": "wearing an elegant suit",
    "Libre (au choix de l'IA)": "",
}
# Ne pas écrire « signature » ou « watermark » : sans prompt négatif (FLUX), ces mots en font apparaître.
FIN_CONSIGNE = "clean uncluttered background, empty corners, hand-drawn illustration, not a photograph."

STYLES_COULEUR = {
    "Caricature humoristique": "CCTUR3 caricature portrait of {qui}, {exa}, cartoonish, vivid colours, professional caricature artist illustration, plain light background",
    "Dessin aux feutres": "CCTUR3 caricature of {qui}, {exa}, hand drawn with alcohol markers and a black fine liner, bold confident outlines, flat vivid marker colours with visible marker streaks, white paper",
    "Crayons de couleur": "CCTUR3 caricature of {qui}, {exa}, colored pencil drawing on textured drawing paper, soft layered pencil strokes, gentle hatching, warm colours",
    "Illustration artistique": "CCTUR3 caricature of {qui}, {exa}, painted editorial magazine illustration, gouache and digital painting texture, rich colours, artistic brushwork",
    "Grosse tête, petit corps": "CCTUR3 full body caricature of {qui}, {exa}, huge oversized head on a tiny small body, cartoonish, vivid colours, plain light background",
}
STYLES_NB = {
    "Crayon graphite": "Caricature of {qui}, {exa}, graphite pencil drawing, bw, black and white, fine hatching and soft shading, white drawing paper",
    "Dessin à la plume": "Caricature of {qui}, {exa}, pen drawing, bw, black ink lines, cross-hatching, white paper",
    "Caricature de Montmartre": "Caricature of {qui}, {exa}, quick street artist sketch as drawn in Montmartre Paris, charcoal and pen, bw, loose confident lines, big head on a small sketched body, cream paper",
    "Dessin humoristique de presse": "Caricature of {qui}, {exa}, satirical newspaper cartoon, pen and ink, bw, bold lines, editorial press caricature",
}
CORPS_STYLES = {"Grosse tête, petit corps"}  # V1.4 : Montmartre en portrait (traits exagérés), corps au choix via « cadrage »

# Réglages de départ (à affiner pendant les essais réels) — index = niveau d'exagération
REGLAGES = {
    "couleur": {"lora": [0.85, 1.0, 1.15]},
    "nb": {"lora": [0.65, 0.8, 0.95]},
}
PULID_POIDS = [0.95, 0.85, 0.72]       # moins de PuLID = plus de liberté pour exagérer
PULID_BONUS = {"Standard": 0.0, "Forte": 0.1, "Maximale": 0.2}
# V1.4 : la photo (déjà exagérée par la mesure de TON visage) sert de base ; FLUX fait le rendu artistique par-dessus
DENOISE_PORTRAIT = [0.70, 0.75, 0.80]
RENDU_DECALAGE = {"Équilibré": 0.0, "Plus proche de la photo": -0.08, "Plus dessiné": 0.08}
FORCE_TRAITS = [1.5, 2.5, 4.0]          # amplification de l'écart entre ton visage et un visage moyen
GROSSE_TETE = [1.06, 1.12, 1.20]
PROFIL_REGLAGES = {
    # (largeur, hauteur, étapes, côté long final en px ou 0)
    "RAPIDE (essai)": (640, 832, 16, 0),
    "QUALITÉ (portrait détaillé)": (896, 1152, 26, 0),
    "IMPRESSION A4": (832, 1168, 26, 3508),
    "IMPRESSION A3": (832, 1168, 28, 4961),
}


def _reglages(famille, style, exageration, ressemblance, cadrage, profil, description, expression=EXPRESSIONS[0], tenue=TENUES[0], rendu=RENDUS[0]):
    styles = STYLES_COULEUR if famille == "couleur" else STYLES_NB
    if style not in styles:
        style = list(styles)[0]
    n = NIVEAUX.index(exageration) if exageration in NIVEAUX else 1
    corps = style in CORPS_STYLES or cadrage == CADRAGES[1]
    qui = "the person in the photo"
    desc, note_trad = traduction.traduire(description)
    if desc:
        qui += ", " + desc
    texte = styles[style].format(qui=qui, exa=EXAGERATION[NIVEAUX[n]])
    if not corps:
        texte += ", keep the exaggerated face shape and proportions of the reference photo"
    if corps and "body" not in texte:
        texte += ", full body, huge head on a small body"
    texte += ", " + EXPRESSION_TXT.get(expression, EXPRESSION_TXT[EXPRESSIONS[0]])
    if TENUE_TXT.get(tenue, ""):
        texte += ", " + TENUE_TXT[tenue]
    texte += ", " + IDENTITE + ", " + FIN_CONSIGNE
    w, h, steps, cote = PROFIL_REGLAGES.get(profil, PROFIL_REGLAGES[PROFILS[0]])
    if corps and cote == 0:
        h = int(h * 1.125) // 16 * 16  # un peu plus haut pour le petit corps
    lora = REGLAGES[famille]["lora"][n]
    poids = min(1.2, PULID_POIDS[n] + PULID_BONUS.get(ressemblance, 0.0))
    if ressemblance == "Maximale":
        lora = round(lora * 0.9, 3)
    fin = 1.0 if ressemblance != "Standard" else 0.9
    denoise = 1.0 if corps else DENOISE_PORTRAIT[n] + RENDU_DECALAGE.get(rendu, 0.0)
    if ressemblance == "Maximale" and not corps:
        denoise -= 0.03
    denoise = round(min(1.0, max(0.5, denoise)), 3)
    force_traits = 0.0 if corps else FORCE_TRAITS[n]
    tete = 1.0 if corps else GROSSE_TETE[n]
    prefixe = "DJO Caricatures/{}_{}_{}".format("Couleur" if famille == "couleur" else "NB",
                                              "".join(c for c in style if c.isalnum())[:28], NIVEAUX[n])
    resume = "{} · {} · {} · ressemblance {} · {} · expression {} · {}×{} · {} étapes · LoRA {} · PuLID {} (fin {}) · denoise {}".format(
        "COULEUR" if famille == "couleur" else "NOIR ET BLANC", style, NIVEAUX[n], ressemblance,
        "personnage" if corps else "portrait", expression, w, h, steps, lora, round(poids, 3), fin, denoise)
    if not corps:
        resume += " · traits ×{} · tête ×{}".format(1 + force_traits, tete)
    if desc:
        resume += "\nDescription envoyée à FLUX : « {} » ({})".format(desc, note_trad)
    return (texte, w, h, steps, float(denoise), float(lora), float(round(poids, 3)), float(fin), 3.5, profil, prefixe, resume,
            float(force_traits), float(tete))


class _ReglagesBase:
    FAMILLE = "couleur"
    STYLES = STYLES_COULEUR
    RETURN_TYPES = ("STRING", "INT", "INT", "INT", "FLOAT", "FLOAT", "FLOAT", "FLOAT", "FLOAT", "STRING", "STRING", "STRING", "FLOAT", "FLOAT")
    RETURN_NAMES = ("consigne", "largeur", "hauteur", "etapes", "denoise", "force_lora", "poids_pulid", "fin_pulid", "guidance", "profil", "prefixe", "resume",
                    "force_traits", "grosse_tete")
    FUNCTION = "calculer"
    CATEGORY = "DJ.O Caricature Studio"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "style": (list(cls.STYLES.keys()),),
            "exageration": (NIVEAUX, {"default": "Prononcée"}),
            "ressemblance": (RESSEMBLANCE, {"default": "Forte"}),
            "cadrage": (CADRAGES,),
            "expression": (EXPRESSIONS, {"default": EXPRESSIONS[0]}),
            "tenue": (TENUES, {"default": TENUES[0]}),
            "rendu": (RENDUS, {"default": RENDUS[0]}),
            "profil": (PROFILS, {"default": PROFILS[0]}),
            "description": ("STRING", {"multiline": True, "default": "",
                                       "placeholder": "Facultatif, en français ou en anglais. Ex. : homme de 50 ans, presque chauve, cheveux gris très courts sur les côtés, barbe grise de 3 jours, yeux marron"}),
        }}

    def calculer(self, style, exageration, ressemblance, cadrage, profil, description, expression=EXPRESSIONS[0], tenue=TENUES[0], rendu=RENDUS[0]):
        r = _reglages(self.FAMILLE, style, exageration, ressemblance, cadrage, profil, description, expression, tenue, rendu)
        print("[DJ.O Caricature] " + r[11])
        return r


class DJOCaricatureCouleur(_ReglagesBase):
    FAMILLE = "couleur"
    STYLES = STYLES_COULEUR


class DJOCaricatureNoirBlanc(_ReglagesBase):
    FAMILLE = "nb"
    STYLES = STYLES_NB


class DJOExagererVisage:
    """Exagère TES traits : écart entre ton visage (68 points InsightFace) et un visage moyen, amplifié ; tête agrandie."""
    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("photo_exageree", "info")
    FUNCTION = "exagerer"
    CATEGORY = "DJ.O Caricature Studio"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"image": ("IMAGE",),
                             "force_traits": ("FLOAT", {"default": 2.5, "min": 0.0, "max": 6.0, "step": 0.1}),
                             "grosse_tete": ("FLOAT", {"default": 1.12, "min": 1.0, "max": 1.4, "step": 0.01})}}

    def exagerer(self, image, force_traits, grosse_tete):
        if force_traits <= 0 and grosse_tete <= 1.0:
            return (image, "pas de déformation (mode personnage)")
        from . import deformation
        sorties, infos = [], []
        for im in image:
            arr = np.clip(255.0 * im.cpu().numpy(), 0, 255).astype(np.uint8)
            try:
                out, msg = deformation.exagerer(arr, force_traits, grosse_tete)
            except Exception as e:
                out, msg = arr, "déformation impossible ({}) : photo utilisée telle quelle".format(e)
            sorties.append(torch.from_numpy(out.astype(np.float32) / 255.0))
            infos.append(msg)
            print("[DJ.O Caricature] " + msg)
        return (torch.stack(sorties), " | ".join(infos))


class DJOAgrandirImpression:
    """Agrandit seulement en profil IMPRESSION (modèle d'upscale par tuiles, puis ajustement au format A4/A3)."""
    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "agrandir"
    CATEGORY = "DJ.O Caricature Studio"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"image": ("IMAGE",), "modele_agrandissement": ("UPSCALE_MODEL",),
                             "profil": ("STRING", {"forceInput": True})}}

    def agrandir(self, image, modele_agrandissement, profil):
        cote = PROFIL_REGLAGES.get(profil, (0, 0, 0, 0))[3]
        if not cote:
            return (image,)
        device = model_management.get_torch_device()
        m = modele_agrandissement
        try:
            model_management.free_memory(400 * 1024 * 1024, device)
        except Exception:
            pass
        m.to(device)
        img = image.movedim(-1, -3).to(device)
        tile, overlap, out = 512, 32, None
        try:
            while out is None:
                try:
                    steps = img.shape[0] * comfy.utils.get_tiled_scale_steps(img.shape[3], img.shape[2], tile_x=tile, tile_y=tile, overlap=overlap)
                    pbar = comfy.utils.ProgressBar(steps)
                    out = comfy.utils.tiled_scale(img, lambda a: m(a), tile_x=tile, tile_y=tile, overlap=overlap,
                                                  upscale_amount=m.scale, pbar=pbar)
                except model_management.OOM_EXCEPTION as e:
                    tile //= 2
                    if tile < 128:
                        raise e
        finally:
            m.to("cpu")
        out = torch.clamp(out, 0, 1)
        h, w = out.shape[2], out.shape[3]
        k = cote / max(h, w)
        nh, nw = max(1, round(h * k)), max(1, round(w * k))
        out = torch.nn.functional.interpolate(out.float(), size=(nh, nw), mode="bicubic", antialias=True, align_corners=False)
        out = torch.clamp(out, 0, 1).movedim(-3, -1).cpu()
        print("[DJ.O Caricature] agrandissement {}×{} -> {}×{} ({})".format(image.shape[2], image.shape[1], nw, nh, profil))
        return (out,)


class DJOEnregistrerCaricature:
    """Enregistre en PNG (avec le workflow) et en JPEG, 300 ppp, dans output/DJO Caricatures."""
    RETURN_TYPES = ()
    FUNCTION = "enregistrer"
    OUTPUT_NODE = True
    CATEGORY = "DJ.O Caricature Studio"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"images": ("IMAGE",), "prefixe": ("STRING", {"forceInput": True}),
                             "qualite_jpeg": ("INT", {"default": 95, "min": 70, "max": 100, "step": 1})},
                "hidden": {"prompt": "PROMPT", "extra_pnginfo": "EXTRA_PNGINFO"}}

    def enregistrer(self, images, prefixe, qualite_jpeg=95, prompt=None, extra_pnginfo=None):
        out_dir = folder_paths.get_output_directory()
        full, nom, compteur, sous, _ = folder_paths.get_save_image_path(prefixe or "DJO Caricatures/caricature", out_dir,
                                                                       images[0].shape[1], images[0].shape[0])
        res = []
        for i, im in enumerate(images):
            arr = np.clip(255.0 * im.cpu().numpy(), 0, 255).astype(np.uint8)
            img = Image.fromarray(arr)
            meta = PngInfo()
            if prompt is not None:
                meta.add_text("prompt", json.dumps(prompt))
            if extra_pnginfo:
                for k in extra_pnginfo:
                    meta.add_text(k, json.dumps(extra_pnginfo[k]))
            base = "{}_{:05}_".format(nom, compteur)
            img.save(os.path.join(full, base + ".png"), pnginfo=meta, compress_level=4, dpi=(300, 300))
            img.convert("RGB").save(os.path.join(full, base + ".jpg"), quality=int(qualite_jpeg), subsampling=0, dpi=(300, 300), optimize=True)
            res.append({"filename": base + ".png", "subfolder": sous, "type": "output"})
            print("[DJ.O Caricature] enregistré : {} (.png et .jpg) {}×{}".format(os.path.join(full, base), img.width, img.height))
            compteur += 1
        return {"ui": {"images": res}}


NODE_CLASS_MAPPINGS = {
    "DJOCaricatureCouleur": DJOCaricatureCouleur,
    "DJOCaricatureNoirBlanc": DJOCaricatureNoirBlanc,
    "DJOExagererVisage": DJOExagererVisage,
    "DJOAgrandirImpression": DJOAgrandirImpression,
    "DJOEnregistrerCaricature": DJOEnregistrerCaricature,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "DJOCaricatureCouleur": "DJ.O Caricature — Réglages COULEUR",
    "DJOCaricatureNoirBlanc": "DJ.O Caricature — Réglages NOIR ET BLANC",
    "DJOExagererVisage": "DJ.O Exagérer les traits du visage",
    "DJOAgrandirImpression": "DJ.O Agrandir pour impression (A4/A3)",
    "DJOEnregistrerCaricature": "DJ.O Enregistrer PNG + JPEG",
}
print("[DJ.O Caricature Studio] nodes v" + VERSION + " chargés")
