# -*- coding: utf-8 -*-
"""DJ.O CARICATURE STUDIO — outil Python lancé par l'installateur avec le Python de ComfyUI (bibliothèque standard seulement).

  analyse   : chemins de modèles VUS PAR COMFYUI (folder_paths + extra_model_paths), modèles déjà présents, plan de téléchargement.
  workflows : génère les deux workflows (COULEUR, NOIR ET BLANC) avec les noms exacts des fichiers trouvés.
  imports   : teste les imports nécessaires aux nodes (PuLID-Flux, GGUF) et liste les modules manquants.

Lecture seule, sauf « workflows » qui écrit seulement les deux fichiers JSON demandés.
"""
import argparse
import json
import os
import re
import struct
import sys

# --------------------------------------------------------------------------------------------
# Fichiers officiels (Hugging Face / GitHub) : taille et SHA-256 vérifiés le 22/12/2026
# --------------------------------------------------------------------------------------------
HF = "https://huggingface.co/{}/resolve/main/{}"
FICHIERS = {
    "lora_couleur": {"url": HF.format("TheAwakenOne/caricature", "caricature.safetensors"), "nom": "caricature.safetensors",
                     "taille": 18213812, "sha256": "b671077ae649faefa857dfd28f65173f57524f8dcd70b4d18433472f83d38840", "dossier": "loras", "sous": "DJO-Caricature"},
    "lora_nb": {"url": HF.format("den123/Caricature-flux", "caricature-flux.safetensors"), "nom": "caricature-flux.safetensors",
                "taille": 612747216, "sha256": "686e5f3f189a98a2c093e61a63213e5bd7cd750a0d4e1c3cf21858a76754b391", "dossier": "loras", "sous": "DJO-Caricature"},
    "pulid": {"url": HF.format("guozinan/PuLID", "pulid_flux_v0.9.1.safetensors"), "nom": "pulid_flux_v0.9.1.safetensors",
              "taille": 1142099520, "sha256": "92c41c3af322b02e58e1b32842e4601e08c8f16ec1fe80089dbe957df510f51d", "dossier": "pulid", "sous": ""},
    "eva_clip": {"url": HF.format("QuanSun/EVA-CLIP", "EVA02_CLIP_L_336_psz14_s6B.pt"), "nom": "EVA02_CLIP_L_336_psz14_s6B.pt",
                 "taille": 856461210, "sha256": "84c3a17a228c567a155259b2245b0b59072bf7da510260a0a02ec54de6d50b05", "dossier": "clip", "sous": ""},
    "upscale": {"url": "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth", "nom": "RealESRGAN_x4plus.pth",
                "taille": 67040989, "sha256": "4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1", "dossier": "upscale_models", "sous": ""},
    "facexlib_det": {"url": "https://github.com/xinntao/facexlib/releases/download/v0.1.0/detection_Resnet50_Final.pth", "nom": "detection_Resnet50_Final.pth",
                     "taille": 109497761, "sha256": "6d1de9c2944f2ccddca5f5e010ea5ae64a39845a86311af6fdf30841b0a5a16d", "dossier": "facexlib", "sous": ""},
    "facexlib_parse": {"url": "https://github.com/xinntao/facexlib/releases/download/v0.2.0/parsing_bisenet.pth", "nom": "parsing_bisenet.pth",
                       "taille": 53289463, "sha256": "468e13ca13a9b43cc0881a9f99083a430e9c0a38abd935431d1c28ee94b26567", "dossier": "facexlib", "sous": ""},
    # Seulement si aucun équivalent n'est déjà installé :
    "flux_dev": {"url": HF.format("city96/FLUX.1-dev-gguf", "flux1-dev-Q4_K_S.gguf"), "nom": "flux1-dev-Q4_K_S.gguf",
                 "taille": 6805988640, "sha256": "75bb19459b5240c9f373b5af527584af15b675867fa142efadf7478d6abbf62b", "dossier": "diffusion_models", "sous": ""},
    "t5": {"url": HF.format("city96/t5-v1_1-xxl-encoder-gguf", "t5-v1_1-xxl-encoder-Q4_K_M.gguf"), "nom": "t5-v1_1-xxl-encoder-Q4_K_M.gguf",
           "taille": 2896123072, "sha256": "6be2b0b7e2de7cf2919340c88cb802a103a997ce46c53131cec91958c1db1af4", "dossier": "text_encoders", "sous": ""},
    "clip_l": {"url": HF.format("comfyanonymous/flux_text_encoders", "clip_l.safetensors"), "nom": "clip_l.safetensors",
               "taille": 246144152, "sha256": "660c6f5b1abae9dc498ac2d21e1347d2abdb0cf6c0c0c8576cd796491d9a6cdd", "dossier": "text_encoders", "sous": ""},
    "vae": {"url": HF.format("ffxvs/vae-flux", "ae.safetensors"), "nom": "ae.safetensors",  # identique (SHA-256) au ae.safetensors officiel de FLUX
            "taille": 335304388, "sha256": "afc8e28272cd15db3919bacdb6918ce9c1ed22e96cb12c4d5ed0fba823529e38", "dossier": "vae", "sous": ""},
}
ANTELOPE = [  # InsightFace antelopev2 (miroir Hugging Face des fichiers officiels)
    ("1k3d68.onnx", 143607619, "df5c06b8a0c12e422b2ed8947b8869faa4105387f199c477af038aa01f9a45cc"),
    ("2d106det.onnx", 5030888, "f001b856447c413801ef5c42091ed0cd516fcd21f2d6b79635b1e733a7109dbf"),
    ("genderage.onnx", 1322532, "4fde69b1c810857b88c64a335084f1c3fe8f01246c9a191b48c7bb756d6652fb"),
    ("glintr100.onnx", 260665334, "4ab1d6435d639628a6f3e5008dd4f929edf4c4124b1a7169e1048f9fef534cdf"),
    ("scrfd_10g_bnkps.onnx", 16923827, "5838f7fe053675b1c7a08b633df49e7af5495cee0493c7dcf6697200b85b5b91"),
]

# Traduction locale français -> anglais (Helsinki-NLP/opus-mt-fr-en, licence CC-BY 4.0), ≈ 305 Mo
TRADUCTION = [
    ("config.json", 1416, "b3be13d046d9899d7aab8cf4ed624d9a79f5776038ba793f6b4d2ce3e02192f7"),
    ("generation_config.json", 293, "4956fb9a7caaad7579cf8bb789c1e578b8a1cf48a0a8b779fda2f95dd10bbaa5"),
    ("source.spm", 802397, "78d0e717c77053f1c4b856d8661d9cb87c64f083a35418c087b9146300e4f585"),
    ("target.spm", 778395, "173e9f493a668fe396d599e28d414a201193094e6ffd7a4678e5aab0f6d3d838"),
    ("tokenizer_config.json", 42, "47de9ce87378593016432f8dc657202c03913ab3ce0c15d7f78d51edfc3ff9a3"),
    ("vocab.json", 1339166, "945c604346ce15ce4aff9001001e7f925e336d942c4087017f191871162cbdc4"),
    ("model.safetensors", 300803608, "6e3837f34b903802c3d0d670362b997cee6e87584a1108eb3fa89e4625e4424a"),
]

PT_EXT = (".ckpt", ".pt", ".pt2", ".bin", ".pth", ".safetensors", ".pkl", ".sft")


# --------------------------------------------------------------------------------------------
def charger_chemins(racine, base=None, yamls=()):
    """Reproduit le calcul des chemins de ComfyUI (folder_paths + fichiers extra_model_paths)."""
    argv = ["main.py"]
    try:
        cli = open(os.path.join(racine, "comfy", "cli_args.py"), encoding="utf-8").read()
    except Exception:
        cli = ""
    if base and "--base-directory" in cli:
        argv += ["--base-directory", base]
    elif base:  # ancien ComfyUI Desktop : dossiers passés un par un
        for opt, sous in (("--user-directory", "user"), ("--input-directory", "input"), ("--output-directory", "output")):
            if opt in cli:
                argv += [opt, os.path.join(base, sous)]
    sys.argv = argv
    sys.path.insert(0, racine)
    os.chdir(racine)
    import folder_paths  # noqa
    try:
        from utils.extra_config import load_extra_path_config
    except Exception:
        load_extra_path_config = None
    charges = []
    candidats = [os.path.join(racine, "extra_model_paths.yaml")] + list(yamls)
    for y in candidats:
        if y and os.path.isfile(y) and load_extra_path_config:
            try:
                load_extra_path_config(y)
                charges.append(y)
            except Exception as e:
                charges.append(y + " (erreur : %s)" % e)
    # mêmes ajouts que le node PuLID-Flux (dossier par défaut en premier)
    for cle in ("pulid", "insightface", "facexlib", "upscale_models"):
        d = os.path.join(folder_paths.models_dir, cle)
        if cle not in folder_paths.folder_names_and_paths:
            folder_paths.folder_names_and_paths[cle] = ([d], set(PT_EXT))
        elif d not in folder_paths.folder_names_and_paths[cle][0] and cle != "upscale_models":
            folder_paths.folder_names_and_paths[cle][0].insert(0, d)
    return folder_paths, charges


def lister(fp, dossier, extensions):
    """Liste (nom relatif tel que ComfyUI l'affiche, chemin complet, taille) — sans doublon de chemin."""
    vus, res = set(), []
    for d in fp.folder_names_and_paths.get(dossier, ([], None))[0]:
        if not os.path.isdir(d):
            continue
        for r, ds, fs in os.walk(d, followlinks=True):
            ds[:] = [x for x in ds if not x.startswith(".")]
            for f in fs:
                if f.lower().endswith(extensions):
                    p = os.path.join(r, f)
                    rp = os.path.realpath(p)
                    if rp in vus:
                        continue
                    vus.add(rp)
                    try:
                        t = os.path.getsize(p)
                    except OSError:
                        continue
                    res.append({"nom": os.path.relpath(p, d), "chemin": p, "taille": t, "racine": d})
    return res


def entete_st(p):
    try:
        with open(p, "rb") as f:
            n = struct.unpack("<Q", f.read(8))[0]
            if n <= 0 or n > 100 * 1024 * 1024:
                return ""
            return f.read(n).decode("utf-8", "ignore")
    except Exception:
        return ""


def est_flux_dev(nom):
    n = nom.lower()
    if "flux" not in n and "krea" not in n:
        return False
    if re.search(r"kontext|fill|redux|depth|canny|schnell|lora|controlnet|pulid|inpaint|t5|clip|vae|chroma|ipadapter|ip-adapter|union|turbo|hyper|lite|mini|dedistill|de-distill", n):
        return False
    return bool(re.search(r"dev|krea", n)) or bool(re.search(r"flux1?[-_.]?(fp8|fp16|bf16|q\d)", n))


def rang_base(m):
    n = m["nom"].lower()
    ordre = ["q4_k_m", "q4_k_s", "q5_k_s", "q5_k_m", "q5_0", "q5_1", "q4_0", "q4_1", "q6_k", "q8_0", "q3_k"]
    r = 50
    if n.endswith(".gguf"):
        for i, q in enumerate(ordre):
            if q in n:
                r = i
                break
        else:
            r = 20
    elif re.search(r"fp8|e4m3|e5m2", n):
        r = 30
    elif m.get("type") == "checkpoint":
        r = 40
    else:
        r = 45  # fp16/bf16 complet : fonctionne avec 32 Go de RAM, plus lent
    if "krea" in n:
        r += 5
    return r


def analyse(args):
    fp, charges = charger_chemins(args.racine, args.base, args.yaml or [])
    res = {"racine": args.racine, "base": args.base, "models_dir": fp.models_dir, "yaml": charges,
           "python": "%d.%d.%d" % sys.version_info[:3], "cp": "cp%d%d" % sys.version_info[:2],
           "sortie": fp.get_output_directory(), "entree": fp.get_input_directory(),
           "utilisateur": fp.get_user_directory() if hasattr(fp, "get_user_directory") else os.path.join(args.racine, "user"),
           "chemins": {k: fp.folder_names_and_paths[k][0] for k in ("checkpoints", "diffusion_models", "text_encoders", "vae", "loras", "pulid", "upscale_models", "insightface", "facexlib", "custom_nodes") if k in fp.folder_names_and_paths}}
    custom = fp.folder_names_and_paths.get("custom_nodes", ([os.path.join(args.racine, "custom_nodes")], None))[0]
    res["custom_nodes"] = custom
    noeuds = []
    for c in custom:
        if os.path.isdir(c):
            for d in sorted(os.listdir(c)):
                if os.path.isdir(os.path.join(c, d)) and not d.startswith("__"):
                    noeuds.append({"nom": d, "dossier": c, "desactive": d.endswith(".disabled")})
    res["noeuds"] = noeuds
    import importlib.metadata as md
    paquets = {}
    for p in ["torch", "torchvision", "numpy", "insightface", "onnxruntime", "onnxruntime-gpu", "facexlib", "facenet-pytorch", "timm", "ftfy",
              "gguf", "opencv-python", "opencv-python-headless", "opencv-contrib-python", "opencv-contrib-python-headless", "scikit-image", "onnx", "albumentations", "pip"]:
        try:
            paquets[p] = md.version(p)
        except Exception:
            pass
    res["paquets"] = paquets

    # --- modèle de base FLUX dev ---
    bases = []
    for m in lister(fp, "diffusion_models", PT_EXT + (".gguf",)):
        if est_flux_dev(os.path.basename(m["nom"])) and m["taille"] > 4e9:
            m["type"] = "gguf" if m["nom"].lower().endswith(".gguf") else "unet"
            bases.append(m)
    for m in lister(fp, "checkpoints", PT_EXT):
        if est_flux_dev(os.path.basename(m["nom"])) and m["taille"] > 10e9:
            h = entete_st(m["chemin"])
            if "double_blocks" in h and ("text_encoders" in h or "cond_stage_model" in h or "conditioner" in h) and ("first_stage_model" in h or "vae." in h):
                m["type"] = "checkpoint"
                bases.append(m)
    bases.sort(key=rang_base)
    res["bases_trouvees"] = [{"nom": b["nom"], "type": b["type"], "taille_go": round(b["taille"] / 1e9, 2)} for b in bases[:12]]
    base = bases[0] if bases else None

    tes = lister(fp, "text_encoders", PT_EXT + (".gguf",))
    clip_l = sorted([m for m in tes if re.search(r"clip[_-]?l\b|clip_l", os.path.basename(m["nom"]).lower()) and 1e8 < m["taille"] < 1e9 and not m["nom"].lower().endswith(".gguf")], key=lambda m: m["taille"])
    t5s = [m for m in tes if re.search(r"t5xxl|t5-v1_1-xxl|t5_xxl|t5-xxl|t5xl", os.path.basename(m["nom"]).lower()) and m["taille"] > 1.5e9 and "umt5" not in m["nom"].lower()]

    def rang_t5(m):
        n = m["nom"].lower()
        if re.search(r"fp8|e4m3", n) and not n.endswith(".gguf"):
            return 0
        for i, q in enumerate(["q8_0", "q6_k", "q5_k_m", "q5_k_s", "q4_k_m", "q4_k_s"]):
            if q in n:
                return 1 + i
        return 10
    t5s.sort(key=rang_t5)
    vaes = [m for m in lister(fp, "vae", PT_EXT) if re.fullmatch(r"ae\.(safetensors|sft)", os.path.basename(m["nom"]).lower()) or re.search(r"flux.*(vae|ae)\b|(vae|ae)[-_]flux|flux_ae|flux-vae", os.path.basename(m["nom"]).lower())]
    vaes = [m for m in vaes if 2e8 < m["taille"] < 4e8]

    # --- LoRA caricature : par taille exacte puis contrôle SHA par l'installateur ---
    loras = lister(fp, "loras", (".safetensors",))
    def chercher_lora(cle):
        f = FICHIERS[cle]
        return [m for m in loras if m["taille"] == f["taille"]]

    pulids = [m for m in lister(fp, "pulid", (".safetensors", ".bin", ".pth")) if re.search(r"pulid_flux", os.path.basename(m["nom"]).lower())]
    pulids.sort(key=lambda m: (0 if "0.9.1" in m["nom"] else 1))
    # EVA-CLIP : le node le cherche à la racine d'un dossier text_encoders, sinon dans models/clip
    eva = [m for m in tes if os.path.basename(m["nom"]) == "EVA02_CLIP_L_336_psz14_s6B.pt" and os.path.dirname(m["nom"]) == ""]
    eva_def = os.path.join(fp.models_dir, "clip", "EVA02_CLIP_L_336_psz14_s6B.pt")
    if not eva and os.path.isfile(eva_def):
        eva = [{"nom": "EVA02_CLIP_L_336_psz14_s6B.pt", "chemin": eva_def, "taille": os.path.getsize(eva_def)}]
    ups = lister(fp, "upscale_models", (".pth", ".safetensors", ".pt"))
    def rang_up(m):
        n = os.path.basename(m["nom"]).lower()
        for i, k in enumerate(["ultrasharp", "realesrgan_x4plus.", "remacri", "siax", "nomos", "lsdir", "realesrgan_x4", "4x"]):
            if k in n and "anime" not in n:
                return i
        return 99
    ups = [m for m in ups if rang_up(m) < 99]
    ups.sort(key=rang_up)
    insight_dir = os.path.join(fp.folder_names_and_paths["insightface"][0][0], "models", "antelopev2")
    facex_dir = fp.folder_names_and_paths["facexlib"][0][0]

    plan = []  # téléchargements nécessaires

    def premier(dossier):
        """Premier dossier déclaré pour ce type (celui de --base-directory ou « is_default » des fichiers yaml)."""
        try:
            return fp.folder_names_and_paths[dossier][0][0]
        except Exception:
            return os.path.join(fp.models_dir, dossier)

    def dest(cle, racine_dossier=None):
        f = FICHIERS[cle]
        d = racine_dossier or premier(f["dossier"])
        if f["sous"]:
            d = os.path.join(d, f["sous"])
        return os.path.join(d, f["nom"])

    def prevoir(cle, chemin=None):
        f = dict(FICHIERS[cle])
        f["cle"] = cle
        f["destination"] = chemin or dest(cle)
        plan.append(f)

    choix = {}
    if base:
        choix["base"] = {"nom": base["nom"], "type": base["type"], "chemin": base["chemin"]}
    else:
        prevoir("flux_dev")
        choix["base"] = {"nom": FICHIERS["flux_dev"]["nom"], "type": "gguf", "chemin": dest("flux_dev")}
    if choix["base"]["type"] != "checkpoint":
        if clip_l:
            choix["clip_l"] = {"nom": clip_l[0]["nom"], "chemin": clip_l[0]["chemin"]}
        else:
            prevoir("clip_l")
            choix["clip_l"] = {"nom": "clip_l.safetensors", "chemin": dest("clip_l")}
        if t5s:
            choix["t5"] = {"nom": t5s[0]["nom"], "chemin": t5s[0]["chemin"], "gguf": t5s[0]["nom"].lower().endswith(".gguf")}
        else:
            prevoir("t5")
            choix["t5"] = {"nom": FICHIERS["t5"]["nom"], "chemin": dest("t5"), "gguf": True}
        if vaes:
            v = sorted(vaes, key=lambda m: 0 if os.path.basename(m["nom"]).lower().startswith("ae.") else 1)[0]
            choix["vae"] = {"nom": v["nom"], "chemin": v["chemin"]}
        else:
            prevoir("vae")
            choix["vae"] = {"nom": "ae.safetensors", "chemin": dest("vae")}
    for cle in ("lora_couleur", "lora_nb"):
        trouves = chercher_lora(cle)
        if trouves:
            choix[cle] = {"nom": trouves[0]["nom"], "chemin": trouves[0]["chemin"], "candidats": [{"nom": t["nom"], "chemin": t["chemin"]} for t in trouves], "verifier_sha": FICHIERS[cle]["sha256"]}
        else:
            prevoir(cle)
            choix[cle] = {"nom": os.path.join(FICHIERS[cle]["sous"], FICHIERS[cle]["nom"]), "chemin": dest(cle)}
    if pulids:
        choix["pulid"] = {"nom": pulids[0]["nom"], "chemin": pulids[0]["chemin"]}
    else:
        prevoir("pulid", os.path.join(fp.folder_names_and_paths["pulid"][0][0], FICHIERS["pulid"]["nom"]))
        choix["pulid"] = {"nom": FICHIERS["pulid"]["nom"], "chemin": plan[-1]["destination"]}
    if eva:
        choix["eva_clip"] = {"chemin": eva[0]["chemin"]}
    else:
        eva_dest = os.path.join(premier("text_encoders"), "EVA02_CLIP_L_336_psz14_s6B.pt")
        prevoir("eva_clip", eva_dest)
        choix["eva_clip"] = {"chemin": eva_dest}
    if ups:
        choix["upscale"] = {"nom": ups[0]["nom"], "chemin": ups[0]["chemin"]}
    else:
        prevoir("upscale", os.path.join(fp.folder_names_and_paths["upscale_models"][0][0], FICHIERS["upscale"]["nom"]))
        choix["upscale"] = {"nom": FICHIERS["upscale"]["nom"], "chemin": plan[-1]["destination"]}
    for nom, taille, sha in ANTELOPE:
        p = os.path.join(insight_dir, nom)
        if not (os.path.isfile(p) and os.path.getsize(p) == taille):
            plan.append({"cle": "antelopev2/" + nom, "nom": nom, "url": HF.format("DIAMONIK7777/antelopev2", nom), "taille": taille, "sha256": sha, "destination": p})
    for cle in ("facexlib_det", "facexlib_parse"):
        p = os.path.join(facex_dir, FICHIERS[cle]["nom"])
        if not os.path.isfile(p):
            prevoir(cle, p)
    trad_dir = os.path.join(fp.models_dir, "djo_traduction", "opus-mt-fr-en")
    for nom, taille, sha in TRADUCTION:
        p = os.path.join(trad_dir, nom)
        if not (os.path.isfile(p) and os.path.getsize(p) == taille):
            plan.append({"cle": "traduction/" + nom, "nom": nom, "url": HF.format("Helsinki-NLP/opus-mt-fr-en", nom), "taille": taille, "sha256": sha, "destination": p})
    choix["antelopev2"] = insight_dir
    res["choix"] = choix
    res["telechargements"] = plan
    res["total_octets"] = sum(f["taille"] for f in plan)
    print("###DJO###" + json.dumps(res, ensure_ascii=False))


# --------------------------------------------------------------------------------------------
# Génération des workflows (format interface ComfyUI)
# --------------------------------------------------------------------------------------------
class Graphe:
    def __init__(self):
        self.nodes, self.links, self.groups = [], [], []
        self.nid, self.lid = 0, 0

    def node(self, typ, pos, size, widgets=None, entrees=(), sorties=(), titre=None, couleur=None, props=None):
        self.nid += 1
        n = {"id": self.nid, "type": typ, "pos": list(pos), "size": list(size), "flags": {}, "order": self.nid - 1, "mode": 0,
             "inputs": [{"name": e[0], "type": e[1], "link": None} for e in entrees],
             "outputs": [{"name": s[0], "type": s[1], "links": [], "slot_index": i} for i, s in enumerate(sorties)],
             "properties": dict({"Node name for S&R": typ}, **(props or {})), "widgets_values": list(widgets or [])}
        if titre:
            n["title"] = titre
        if couleur:
            n["color"], n["bgcolor"] = couleur
        self.nodes.append(n)
        return n

    def lier(self, src, slot, dst, nom_entree, typ, widget=False):
        """Relie src.sorties[slot] -> dst.entrée « nom_entree » (créée comme entrée de widget si widget=True)."""
        self.lid += 1
        idx = next((i for i, e in enumerate(dst["inputs"]) if e["name"] == nom_entree), None)
        if idx is None:
            e = {"name": nom_entree, "type": typ, "link": None}
            if widget:
                e["widget"] = {"name": nom_entree}
            dst["inputs"].append(e)
            idx = len(dst["inputs"]) - 1
        dst["inputs"][idx]["link"] = self.lid
        src["outputs"][slot]["links"].append(self.lid)
        self.links.append([self.lid, src["id"], slot, dst["id"], idx, typ])

    def groupe(self, titre, x, y, w, h, couleur):
        self.groups.append({"id": len(self.groups) + 1, "title": titre, "bounding": [x, y, w, h], "color": couleur, "font_size": 24, "flags": {}})

    def json(self):
        return {"id": "djo-caricature-studio", "revision": 0, "last_node_id": self.nid, "last_link_id": self.lid,
                "nodes": self.nodes, "links": self.links, "groups": self.groups, "config": {},
                "extra": {"ds": {"scale": 0.75, "offset": [40, 40]}, "frontendVersion": "1.30.0",
                          "djo_caricature_studio": "1.4.0"}, "version": 0.4}


VERT = ("#2a5a3a", "#335f42")
BLEU = ("#233a5a", "#2c4566")
ORANGE = ("#6a3a10", "#7a4a1c")
GRIS = ("#333", "#3a3a3a")

NOTE_COULEUR = """## DJ.O CARICATURE STUDIO — COULEUR
**1.** Clique sur **« choose file to upload »** dans *TA PHOTO* et choisis la photo (visage net, bien éclairé, de face ou de trois quarts).
**2.** Dans *RÉGLAGES*, choisis le **style**, l'**exagération**, la **ressemblance**, le **cadrage**, l'**expression**, la **tenue** et le **profil**.
**3.** Clique sur **Run / Exécuter** (en haut). Aperçu à droite ; PNG + JPEG dans *output/DJO Caricatures*.
L'étape 1 mesure ton visage et exagère TES traits (aperçu « ta photo exagérée ») ; FLUX dessine ensuite la caricature par-dessus.

- Commence en **RAPIDE** (≈ 1 min) pour choisir le style, puis **QUALITÉ** ou **IMPRESSION A4/A3**.
- **Seed** (dans GÉNÉRATION) : *randomize* = nouvelle version à chaque essai, *fixed* = refaire la même avec d'autres réglages.
- **Description** (facultative, **en français ou en anglais**) : âge, cheveux, barbe, couleur des yeux. Ex. *homme de 50 ans, presque chauve, cheveux gris très courts sur les côtés, barbe grise de 3 jours, yeux marron*. La traduction envoyée à FLUX s'affiche dans la console.
- **Rendu** : *Plus proche de la photo* = plus ressemblant ; *Plus dessiné* = plus artistique.
- Pas assez ressemblant ? **Ressemblance : Maximale** et **Expression : Celle de la photo**. Pas assez caricatural ? **Exagération : Extrême** ou **Ressemblance : Standard**.
- Ne modifie pas les nodes du groupe MODÈLES : ils sont préconfigurés pour ton ASUS (8 Go de VRAM).
LoRA : TheAwakenOne/caricature (CCTUR3) · Identité : PuLID-FLUX · Modèle : FLUX.1-dev"""

NOTE_NB = NOTE_COULEUR.replace("COULEUR", "NOIR ET BLANC").replace("TheAwakenOne/caricature (CCTUR3)", "den123/Caricature-flux (Caricature)")


def construire(famille, c, variante_pulid="ll"):
    g = Graphe()
    nb = famille == "nb"
    # --- 1. Photo et réglages ---
    g.groupe("1. TA PHOTO, TES RÉGLAGES ET TES TRAITS EXAGÉRÉS", 20, 20, 820, 1200, "#3f789e")
    photo = g.node("LoadImage", (40, 70), (380, 460), ["DJO-mets-ta-photo-ici.png", "image"], [], [("IMAGE", "IMAGE"), ("MASK", "MASK")],
                   "📷 TA PHOTO", VERT)
    reg = g.node("DJOCaricatureNoirBlanc" if nb else "DJOCaricatureCouleur", (440, 70), (380, 470),
                 [("Crayon graphite" if nb else "Caricature humoristique"), "Prononcée", "Forte", "Portrait (tête et épaules)", "Celle de la photo", "Celle de la photo", "Équilibré", "RAPIDE (essai)", ""],
                 [], [("consigne", "STRING"), ("largeur", "INT"), ("hauteur", "INT"), ("etapes", "INT"), ("denoise", "FLOAT"), ("force_lora", "FLOAT"),
                      ("poids_pulid", "FLOAT"), ("fin_pulid", "FLOAT"), ("guidance", "FLOAT"), ("profil", "STRING"), ("prefixe", "STRING"), ("resume", "STRING"),
                      ("force_traits", "FLOAT"), ("grosse_tete", "FLOAT")],
                 "🎨 RÉGLAGES " + ("NOIR ET BLANC" if nb else "COULEUR"), VERT)
    g.node("MarkdownNote", (40, 560), (780, 200), [NOTE_NB if nb else NOTE_COULEUR], [], [], "Mode d'emploi", GRIS)
    ex = g.node("DJOExagererVisage", (40, 790), (380, 110), [2.5, 1.12], [("image", "IMAGE")], [("photo_exageree", "IMAGE"), ("info", "STRING")],
                "😜 TES TRAITS EXAGÉRÉS (mesure de ton visage)", VERT)
    g.lier(photo, 0, ex, "image", "IMAGE")
    g.lier(reg, 12, ex, "force_traits", "FLOAT", widget=True)
    g.lier(reg, 13, ex, "grosse_tete", "FLOAT", widget=True)
    pe = g.node("PreviewImage", (440, 790), (380, 400), [], [("images", "IMAGE")], [], "Aperçu : ta photo exagérée (étape 1)", VERT)
    g.lier(ex, 0, pe, "images", "IMAGE")

    # --- 2. Modèles ---
    g.groupe("2. MODÈLES (préconfigurés pour 8 Go de VRAM — ne pas toucher)", 20, 1240, 820, 620, "#444")
    b = c["base"]
    if b["type"] == "checkpoint":
        base = g.node("CheckpointLoaderSimple", (40, 1290), (380, 100), [b["nom"]], [], [("MODEL", "MODEL"), ("CLIP", "CLIP"), ("VAE", "VAE")], "FLUX.1-dev", GRIS)
        modele, clip, vae = (base, 0), (base, 1), (base, 2)
    else:
        if b["type"] == "gguf":
            base = g.node("UnetLoaderGGUF", (40, 1290), (380, 60), [b["nom"]], [], [("MODEL", "MODEL")], "FLUX.1-dev (GGUF)", GRIS)
        else:
            base = g.node("UNETLoader", (40, 1290), (380, 90), [b["nom"], "default"], [], [("MODEL", "MODEL")], "FLUX.1-dev", GRIS)
        modele = (base, 0)
        if c["t5"].get("gguf"):
            cl = g.node("DualCLIPLoaderGGUF", (40, 1420), (380, 110), [c["clip_l"]["nom"], c["t5"]["nom"], "flux"], [], [("CLIP", "CLIP")], "Encodeurs texte (CLIP-L + T5)", GRIS)
        else:
            cl = g.node("DualCLIPLoader", (40, 1420), (380, 130), [c["clip_l"]["nom"], c["t5"]["nom"], "flux", "default"], [], [("CLIP", "CLIP")], "Encodeurs texte (CLIP-L + T5)", GRIS)
        clip = (cl, 0)
        va = g.node("VAELoader", (40, 1580), (380, 60), [c["vae"]["nom"]], [], [("VAE", "VAE")], "VAE FLUX", GRIS)
        vae = (va, 0)
    lora_c = c["lora_nb" if nb else "lora_couleur"]
    lora = g.node("LoraLoaderModelOnly", (440, 1290), (380, 90), [lora_c["nom"], 1.0], [("model", "MODEL")], [("MODEL", "MODEL")],
                  "LoRA " + ("den123 Caricature-flux (N&B)" if nb else "TheAwakenOne caricature (CCTUR3)"), GRIS)
    g.lier(modele[0], modele[1], lora, "model", "MODEL")
    g.lier(reg, 5, lora, "strength_model", "FLOAT", widget=True)
    pm = g.node("PulidFluxModelLoader", (440, 1420), (380, 60), [c["pulid"]["nom"]], [], [("PULIDFLUX", "PULIDFLUX")], "PuLID-FLUX (identité)", GRIS)
    ev = g.node("PulidFluxEvaClipLoader", (440, 1510), (380, 30), [], [], [("EVA_CLIP", "EVA_CLIP")], "EVA-CLIP (PuLID)", GRIS)
    fa = g.node("PulidFluxInsightFaceLoader", (440, 1580), (380, 60), ["CPU"], [], [("FACEANALYSIS", "FACEANALYSIS")], "InsightFace sur CPU (économise la VRAM)", GRIS)
    up = g.node("UpscaleModelLoader", (440, 1680), (380, 60), [c["upscale"]["nom"]], [], [("UPSCALE_MODEL", "UPSCALE_MODEL")], "Agrandissement (profil IMPRESSION)", GRIS)

    # --- 3. Génération ---
    g.groupe("3. GÉNÉRATION", 860, 20, 440, 1840, "#a1309b")
    wv = [1.0, 0.0, 1.0]
    if variante_pulid == "enhanced":
        wv += ["mean", 1.0, 0.0, 1000, True]
    ap = g.node("ApplyPulidFlux", (880, 70), (400, 220), wv,
                [("model", "MODEL"), ("pulid_flux", "PULIDFLUX"), ("eva_clip", "EVA_CLIP"), ("face_analysis", "FACEANALYSIS"), ("image", "IMAGE")],
                [("MODEL", "MODEL")], "Ressemblance du visage (PuLID)", BLEU)
    g.lier(lora, 0, ap, "model", "MODEL")
    g.lier(pm, 0, ap, "pulid_flux", "PULIDFLUX")
    g.lier(ev, 0, ap, "eva_clip", "EVA_CLIP")
    g.lier(fa, 0, ap, "face_analysis", "FACEANALYSIS")
    g.lier(photo, 0, ap, "image", "IMAGE")
    g.lier(reg, 6, ap, "weight", "FLOAT", widget=True)
    g.lier(reg, 7, ap, "end_at", "FLOAT", widget=True)
    te = g.node("CLIPTextEncode", (880, 320), (400, 160), [""], [("clip", "CLIP")], [("CONDITIONING", "CONDITIONING")], "Consigne artistique (automatique)", BLEU)
    g.lier(clip[0], clip[1], te, "clip", "CLIP")
    g.lier(reg, 0, te, "text", "STRING", widget=True)
    fg = g.node("FluxGuidance", (880, 510), (400, 60), [3.5], [("conditioning", "CONDITIONING")], [("CONDITIONING", "CONDITIONING")], None, BLEU)
    g.lier(te, 0, fg, "conditioning", "CONDITIONING")
    g.lier(reg, 8, fg, "guidance", "FLOAT", widget=True)
    zo = g.node("ConditioningZeroOut", (880, 600), (400, 30), [], [("conditioning", "CONDITIONING")], [("CONDITIONING", "CONDITIONING")], None, BLEU)
    g.lier(te, 0, zo, "conditioning", "CONDITIONING")
    sc = g.node("ImageScale", (880, 670), (400, 130), ["lanczos", 640, 832, "center"], [("image", "IMAGE")], [("IMAGE", "IMAGE")], "Cadrage de la photo", BLEU)
    g.lier(ex, 0, sc, "image", "IMAGE")
    g.lier(reg, 1, sc, "width", "INT", widget=True)
    g.lier(reg, 2, sc, "height", "INT", widget=True)
    en = g.node("VAEEncode", (880, 830), (400, 50), [], [("pixels", "IMAGE"), ("vae", "VAE")], [("LATENT", "LATENT")], None, BLEU)
    g.lier(sc, 0, en, "pixels", "IMAGE")
    g.lier(vae[0], vae[1], en, "vae", "VAE")
    ks = g.node("KSampler", (880, 910), (400, 270), [20261225, "randomize", 16, 1.0, "euler", "simple", 0.93],
                [("model", "MODEL"), ("positive", "CONDITIONING"), ("negative", "CONDITIONING"), ("latent_image", "LATENT")], [("LATENT", "LATENT")],
                "GÉNÉRATION (seed : randomize ou fixed)", ORANGE)
    g.lier(ap, 0, ks, "model", "MODEL")
    g.lier(fg, 0, ks, "positive", "CONDITIONING")
    g.lier(zo, 0, ks, "negative", "CONDITIONING")
    g.lier(en, 0, ks, "latent_image", "LATENT")
    g.lier(reg, 3, ks, "steps", "INT", widget=True)
    g.lier(reg, 4, ks, "denoise", "FLOAT", widget=True)
    de = g.node("VAEDecode", (880, 1210), (400, 50), [], [("samples", "LATENT"), ("vae", "VAE")], [("IMAGE", "IMAGE")], None, BLEU)
    g.lier(ks, 0, de, "samples", "LATENT")
    g.lier(vae[0], vae[1], de, "vae", "VAE")

    # --- 4. Résultat ---
    g.groupe("4. RÉSULTAT", 1320, 20, 640, 1840, "#88a")
    pv = g.node("PreviewImage", (1340, 70), (600, 760), [], [("images", "IMAGE")], [], "👀 APERÇU", VERT)
    g.lier(de, 0, pv, "images", "IMAGE")
    ag = g.node("DJOAgrandirImpression", (1340, 860), (600, 80), [], [("image", "IMAGE"), ("modele_agrandissement", "UPSCALE_MODEL"), ("profil", "STRING")],
                [("IMAGE", "IMAGE")], "Agrandir (seulement en IMPRESSION A4/A3)", BLEU)
    g.lier(de, 0, ag, "image", "IMAGE")
    g.lier(up, 0, ag, "modele_agrandissement", "UPSCALE_MODEL")
    g.lier(reg, 9, ag, "profil", "STRING")
    sv = g.node("DJOEnregistrerCaricature", (1340, 970), (600, 380), [95], [("images", "IMAGE"), ("prefixe", "STRING")], [],
                "💾 ENREGISTRER PNG + JPEG (output/DJO Caricatures)", VERT)
    g.lier(ag, 0, sv, "images", "IMAGE")
    g.lier(reg, 10, sv, "prefixe", "STRING")
    return g.json()


def workflows(args):
    c = json.load(open(args.choix, encoding="utf-8"))
    os.makedirs(args.dest, exist_ok=True)
    ecrits = []
    for fam, nom in (("couleur", "DJ.O CARICATURE STUDIO - COULEUR.json"), ("nb", "DJ.O CARICATURE STUDIO - NOIR ET BLANC.json")):
        p = os.path.join(args.dest, nom)
        with open(p, "w", encoding="utf-8") as f:
            json.dump(construire(fam, c, args.pulid), f, ensure_ascii=False, indent=1)
        ecrits.append(p)
    print("###DJO###" + json.dumps({"ecrits": ecrits}, ensure_ascii=False))


def corriger_pulid(args):
    """Rend « pulid_forward_orig » compatible avec les ComfyUI récents, qui envoient à FLUX un nouveau paramètre
    (timestep_zero_index, puis peut-être d'autres) : ajout de « timestep_zero_index=None » et « **kwargs ».
    Le paramètre ne sert qu'aux images de référence (FLUX Kontext / FLUX 2) : il vaut None pour FLUX.1-dev.
    Copie de sauvegarde : <fichier>.djo-sauvegarde. Sans effet si le fichier est déjà compatible."""
    res = {"corriges": [], "deja_ok": [], "erreurs": []}
    for r, ds, fs in os.walk(args.dossier):
        ds[:] = [d for d in ds if not d.startswith((".", "__"))]
        for f in fs:
            if not f.endswith(".py"):
                continue
            p = os.path.join(r, f)
            try:
                txt = open(p, encoding="utf-8").read()
            except Exception:
                continue
            m = re.search(r"^def (?:pulid_)?forward_orig\((\s*self\b.*?)\)\s*(->\s*Tensor\s*)?:", txt, re.S | re.M)
            if not m:
                continue
            sig = m.group(1)
            if "**" in sig:
                res["deja_ok"].append(p)
                continue
            nl = "\r\n" if "\r\n" in sig else "\n"
            nouv = sig.rstrip()
            if nouv.endswith(","):
                nouv = nouv[:-1]
            ajout = ""
            if "timestep_zero_index" not in sig:
                ajout += "," + nl + "    timestep_zero_index=None"
            ajout += "," + nl + "    **djo_kwargs,  # DJ.O : compatibilité ComfyUI récents" + nl
            nouveau = txt[:m.start(1)] + nouv + ajout + txt[m.end(1):]
            try:
                compile(nouveau, p, "exec")
            except SyntaxError as e:
                res["erreurs"].append(p + " : " + str(e))
                continue
            if not os.path.exists(p + ".djo-sauvegarde"):
                open(p + ".djo-sauvegarde", "w", encoding="utf-8", newline="").write(txt)
            open(p, "w", encoding="utf-8", newline="").write(nouveau)
            res["corriges"].append(p)
    print("###DJO###" + json.dumps(res, ensure_ascii=False))


def imports(args):
    import importlib
    res = {}
    for m in (args.modules or "").split(","):
        m = m.strip()
        if not m:
            continue
        try:
            importlib.import_module(m)
            res[m] = "ok"
        except ModuleNotFoundError as e:
            res[m] = "manque:" + str(e.name)
        except Exception as e:
            res[m] = "erreur:" + type(e).__name__ + ": " + str(e)[:300]
    print("###DJO###" + json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd")
    a = sp.add_parser("analyse")
    a.add_argument("--racine", required=True)
    a.add_argument("--base")
    a.add_argument("--yaml", action="append")
    w = sp.add_parser("workflows")
    w.add_argument("--choix", required=True)
    w.add_argument("--dest", required=True)
    w.add_argument("--pulid", default="ll")
    i = sp.add_parser("imports")
    i.add_argument("--modules", required=True)
    c = sp.add_parser("corriger-pulid")
    c.add_argument("--dossier", required=True)
    x = ap.parse_args()
    {"analyse": analyse, "workflows": workflows, "imports": imports, "corriger-pulid": corriger_pulid}[x.cmd](x)
