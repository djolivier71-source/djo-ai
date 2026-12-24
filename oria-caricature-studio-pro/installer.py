"""Installe et teste ORIA Caricature Studio PRO sur l'instance ComfyUI en cours d'execution.

Bibliotheque standard uniquement. Rien n'est telecharge, rien n'est supprime.
Lance par LANCER.bat (via installer.ps1, qui trouve Python et le port).
"""
import argparse
import html
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

ICI = Path(__file__).resolve().parent
NODE = "ORIA-Caricature-Studio-PRO"
DOSSIER = "ORIA CARICATURE STUDIO PRO"
HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))
JOURNAL = []


def dire(*a):
    t = " ".join(str(x) for x in a)
    print(t, flush=True)
    JOURNAL.append(t)


def accord(question):
    try:
        return input(question + " [o/N] ").strip().lower() in ("o", "oui", "y", "yes")
    except EOFError:
        return False


# ---------------------------------------------------------------- API ComfyUI
class Comfy:
    def __init__(self, port):
        self.base = f"http://127.0.0.1:{port}"

    def appel(self, chemin, data=None, entetes=None, delai=60, brut=False):
        if isinstance(data, (dict, list)):
            data = json.dumps(data).encode()
            entetes = {"Content-Type": "application/json", **(entetes or {})}
        r = HTTP.open(urllib.request.Request(self.base + chemin, data=data, headers=entetes or {}), timeout=delai)
        with r:
            corps = r.read()
        return corps if brut else json.loads(corps or b"null")

    def noeuds(self):
        return self.appel("/object_info", delai=180)

    def envoyer_photo(self, fichier):
        limite = uuid.uuid4().hex
        nom = "oria_test_" + re.sub(r"[^A-Za-z0-9._-]", "_", Path(fichier).name)
        corps = (f'--{limite}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n'
                 f'--{limite}\r\nContent-Disposition: form-data; name="image"; filename="{nom}"\r\n'
                 "Content-Type: application/octet-stream\r\n\r\n").encode()
        corps += Path(fichier).read_bytes() + f"\r\n--{limite}--\r\n".encode()
        return self.appel("/upload/image", corps, {"Content-Type": f"multipart/form-data; boundary={limite}"})["name"]

    def generer(self, graphe, delai=3600):
        """Renvoie (images, secondes). Leve RuntimeError avec le message de ComfyUI."""
        try:
            pid = self.appel("/prompt", {"prompt": graphe})["prompt_id"]
        except urllib.error.HTTPError as e:
            raise RuntimeError("workflow refuse : " + e.read().decode("utf8", "replace")[:1500])
        t0 = time.time()
        while time.time() - t0 < delai:
            h = self.appel(f"/history/{pid}").get(pid)
            if h:
                etat = h.get("status", {})
                if etat.get("status_str") == "error":
                    for nom, m in etat.get("messages", []):
                        if nom == "execution_error":
                            raise RuntimeError(f"{m.get('node_type')} : {m.get('exception_type')} "
                                               f"{str(m.get('exception_message'))[:600]}")
                    raise RuntimeError("execution interrompue")
                images = [i for s in h.get("outputs", {}).values() for i in s.get("images", [])]
                return images, time.time() - t0
            time.sleep(1)
        raise RuntimeError("delai depasse")


def trouver_instances(ports):
    vus = []
    for p in dict.fromkeys(ports):
        try:
            s = Comfy(p).appel("/system_stats", delai=4)
            if "comfyui_version" in s.get("system", {}):
                vus.append((p, s))
        except Exception:
            pass
    return vus


# ------------------------------------------------------------------- Modeles
def rang(nom, ordre):
    n = nom.lower()
    for i, motif in enumerate(ordre):
        if re.search(motif, n):
            return i
    return len(ordre)


def nature(nom):
    """Role d'un fichier d'apres son nom, ou None."""
    n = os.path.basename(nom.replace("\\", "/")).lower()
    if "lora" in n or "lightning" in n or "mmproj" in n:
        return None
    if re.search(r"klein", n) and re.search(r"flux", n) and not re.search(r"flux[-_. ]?3", n):
        t = "9b" if "9b" in n else "4b" if "4b" in n else None
        return f"klein-{t}" if t else None
    if re.search(r"qwen[-_ ]?image[-_ ]?edit", n):
        return "qwen-edit"
    if re.search(r"qwen[-_ ]?2[._-]?5[-_ ]?vl[-_ ]?7b", n):
        return "enc-qwen-edit"
    if re.search(r"qwen[-_ ]?3[-_ ]?8b", n) and "vl" not in n:
        return "enc-klein-9b"
    if re.search(r"qwen[-_ ]?3[-_ ]?4b", n) and "vl" not in n:
        return "enc-klein-4b"
    if "vae" in n and re.search(r"flux[-_. ]?2", n) or "full_encoder_small_decoder" in n:
        return "vae-klein"
    if re.search(r"qwen[-_ ]?image[-_ ]?vae", n):
        return "vae-qwen-edit"
    return None


ORDRE = {
    # 8 Go de VRAM : le meilleur compromis d'abord, les versions lourdes en dernier.
    "klein": [r"q6", r"q5", r"fp8|int8", r"q8", r"q4", r"q3", r"q2"],
    "qwen-edit": [r"q4_k_m", r"q4", r"q5", r"q3", r"int8|fp8", r"q6", r"q2", r"q8"],
    "enc": [r"fp8.*\.safetensors", r"int8.*\.safetensors", r"q[568].*\.gguf", r"q4.*\.gguf", r"\.safetensors", r"\.gguf"],
}


def choix_listes(oi, node, champ):
    try:
        spec = oi[node]["input"]["required"][champ]
    except KeyError:
        return []
    v = spec[0] if isinstance(spec[0], list) else (spec[1] if len(spec) > 1 else {}).get("options", [])
    return [x for x in v if isinstance(x, str)]


def inventaire(oi):
    """Modeles reellement proposes par les loaders de CETTE instance."""
    inv = {}
    for node, champ in (("UNETLoader", "unet_name"), ("UnetLoaderGGUF", "unet_name"), ("CLIPLoader", "clip_name"),
                        ("CLIPLoaderGGUF", "clip_name"), ("VAELoader", "vae_name")):
        for nom in choix_listes(oi, node, champ):
            r = nature(nom)
            if not r or (node.endswith("GGUF") != nom.lower().endswith(".gguf")):
                continue
            famille = "vae" if r.startswith("vae") else "enc" if r.startswith("enc") else "unet"
            if famille != {"UNET": "unet", "Unet": "unet", "CLIP": "enc", "VAEL": "vae"}[node[:4]]:
                continue
            inv.setdefault(r, []).append((node, nom))
    for r, l in inv.items():
        cle = "enc" if r.startswith("enc") else "klein" if r.startswith("klein") else r
        # A quantification egale : Klein distille (4 etapes) avant base, Qwen 2511 avant 2509.
        l.sort(key=lambda x: ("base" in x[1].lower() if cle == "klein" else 0,
                              rang(x[1], [r"2511", r"2509"]) if cle == "qwen-edit" else 0,
                              rang(x[1], ORDRE.get(cle, [])), x[1]))
    return inv


def moteurs(inv, exclus=()):
    m = {}
    for taille in ("9b", "4b"):
        if "klein" not in m and all(inv.get(k) for k in (f"klein-{taille}", f"enc-klein-{taille}", "vae-klein")):
            m["klein"] = {"unets": inv[f"klein-{taille}"], "enc": inv[f"enc-klein-{taille}"][0],
                          "vae": inv["vae-klein"][0], "titre": f"FLUX.2 Klein {taille.upper()}"}
    if all(inv.get(k) for k in ("qwen-edit", "enc-qwen-edit", "vae-qwen-edit")):
        m["qwen"] = {"unets": inv["qwen-edit"], "enc": inv["enc-qwen-edit"][0], "vae": inv["vae-qwen-edit"][0],
                     "titre": "Qwen Image Edit"}
    for v in m.values():
        v["unet"] = v["unets"][0]
    return m


def verifier_fichier(chemin):
    """Lit l'en-tete seulement. Renvoie (utilisable, explication)."""
    try:
        with open(chemin, "rb") as f:
            debut = f.read(8)
            if chemin.lower().endswith(".gguf"):
                return (True, "GGUF") if debut[:4] == b"GGUF" else (False, "en-tete GGUF invalide")
            n = struct.unpack("<Q", debut)[0]
            if not 0 < n < 200_000_000:
                return False, "en-tete safetensors invalide"
            entete = json.loads(f.read(n))
    except Exception as e:
        return False, f"illisible ({e})"
    cles = [k for k in entete if k != "__metadata__"]
    if any("._data" in k or "_quantization_map" in k or k.endswith(".input_scale") and "._" in k for k in cles):
        return False, "quantification WanGP (quanto), incompatible avec ComfyUI"
    fin = max((entete[k]["data_offsets"][1] for k in cles), default=0) + 8 + n
    if os.path.getsize(chemin) < fin:
        return False, "fichier incomplet (telechargement interrompu)"
    return True, "safetensors"


IGNORES = {"$recycle.bin", "windows", "system volume information", "node_modules", ".git", "__pycache__", "winsxs"}


def scanner(racines):
    trouves, vus = [], set()
    for racine in racines:
        for d, sous, fichiers in os.walk(racine):
            sous[:] = [s for s in sous if s.lower() not in IGNORES and not cible_lien(os.path.join(d, s))]
            for f in fichiers:
                if f.lower().endswith((".safetensors", ".gguf")) and nature(f):
                    p = os.path.join(d, f)
                    if os.path.normcase(p) not in vus:
                        vus.add(os.path.normcase(p))
                        trouves.append(p)
    return trouves


def cible_lien(p):
    """Cible si p est un lien ou une jonction Windows, sinon None."""
    try:
        st = os.lstat(p)
        if os.path.islink(p) or getattr(st, "st_reparse_tag", 0) == 0xA0000003:
            return os.readlink(p).replace("\\\\?\\", "")
    except OSError:
        pass
    return None


def controler_liens(dossiers):
    vus = set()
    for d in [x for l in dossiers.values() for x in l]:
        for p in [d] + ([os.path.join(d, e) for e in os.listdir(d)] if os.path.isdir(d) else []):
            c = cible_lien(p)
            if c and p not in vus:
                vus.add(p)
                dire(f"  {'OK    ' if os.path.exists(p) else 'CASSEE'} {p} -> {c}")
    if not vus:
        dire("  aucune jonction dans les dossiers de cette instance")


def relier(fichiers, dossiers):
    """Rend visibles des modeles existants par des jonctions de dossier (aucune copie, aucune suppression)."""
    faits = set()
    for p in fichiers:
        r = nature(p)
        cat = "vae" if r.startswith("vae") else "text_encoders" if r.startswith("enc") else "diffusion_models"
        source = os.path.dirname(p)
        if (cat, os.path.normcase(source)) in faits:
            continue
        faits.add((cat, os.path.normcase(source)))
        bases = [d for d in dossiers.get(cat, []) if os.path.isdir(d)]
        base = next((d for d in bases if os.path.basename(d) == cat), bases[0] if bases else None)
        if not base:
            dire(f"  dossier {cat} introuvable")
            continue
        nom = "ORIA_" + re.sub(r"[^A-Za-z0-9]+", "_", os.path.basename(source) or "modeles")
        lien, i = os.path.join(base, nom), 2
        while os.path.lexists(lien):
            if os.path.normcase(cible_lien(lien) or "") == os.path.normcase(source):
                break
            lien, i = os.path.join(base, f"{nom}_{i}"), i + 1
        else:
            if os.name == "nt":
                r = subprocess.run(["cmd", "/c", "mklink", "/J", lien, source], capture_output=True, text=True)
                if r.returncode:
                    dire("  ECHEC de la jonction :", (r.stderr or r.stdout).strip())
                    continue
            else:
                os.symlink(source, lien)
        dire(f"  relie : {lien} -> {source}")


# ----------------------------------------------------------------- Workflows
# Un graphe est decrit une seule fois au format API ; la version affichable en
# est deduite avec le vrai object_info, donc adaptee a la version installee.
def graphe(m, photo, style="0 - Cartoon ORIA", intensite="Prononcée", personnes="1",
           graine=1, mpx=1.0, moteurs_=("klein",), suffixe=False, folie=False):
    g = {
        "1": ("LoadImage", {"image": photo}),
        "2": ("OriaCaricatureStyle", {"style": style, "intensite": intensite, "folie": folie, "personnes": personnes, "details": ""}),
    }
    for k in moteurs_:
        c = m[k]
        b = 100 if k == "klein" else 200
        i = lambda n, s=0: [str(b + n), s]
        n = {}
        n[1] = (c["unet"][0], {"unet_name": c["unet"][1], "weight_dtype": "default"})
        n[2] = (c["enc"][0], {"clip_name": c["enc"][1], "type": "flux2" if k == "klein" else "qwen_image",
                              "device": "default"})
        n[3] = ("VAELoader", {"vae_name": c["vae"][1]})
        n[4] = ("ImageScaleToTotalPixels", {"image": ["1", 0], "upscale_method": "lanczos", "megapixels": mpx,
                                            "resolution_steps": 16})
        n[5] = ("VAEEncode", {"pixels": i(4), "vae": i(3)})
        if k == "klein":
            base = "base" in c["unet"][1].lower()
            n[6] = ("CLIPTextEncode", {"clip": i(2), "text": ["2", 0]})
            n[7] = ("CLIPTextEncode", {"clip": i(2), "text": ""}) if base else \
                   ("ConditioningZeroOut", {"conditioning": i(6)})
            n[8] = ("ReferenceLatent", {"conditioning": i(6), "latent": i(5)})
            n[9] = ("ReferenceLatent", {"conditioning": i(7), "latent": i(5)})
            n[10] = ("GetImageSize", {"image": i(4)})
            n[11] = ("EmptyFlux2LatentImage", {"width": i(10, 0), "height": i(10, 1), "batch_size": 1})
            n[12] = ("Flux2Scheduler", {"steps": 20 if base else 4, "width": i(10, 0), "height": i(10, 1)})
            n[13] = ("CFGGuider", {"model": i(1), "positive": i(8), "negative": i(9), "cfg": 5.0 if base else 1.0})
            n[14] = ("KSamplerSelect", {"sampler_name": "euler"})
            n[15] = ("RandomNoise", {"noise_seed": graine})
            n[20] = ("SamplerCustomAdvanced", {"noise": i(15), "guider": i(13), "sampler": i(14), "sigmas": i(12),
                                               "latent_image": i(11)})
        else:
            enc = lambda t: ("TextEncodeQwenImageEditPlus", {"clip": i(2), "vae": i(3), "image1": i(4), "prompt": t})
            n[6], n[7] = enc(["2", 0]), enc("")
            meth = {"reference_latents_method": "index_timestep_zero" if "2511" in c["unet"][1] else "index"}
            n[8] = ("FluxKontextMultiReferenceLatentMethod", {"conditioning": i(6), **meth})
            n[9] = ("FluxKontextMultiReferenceLatentMethod", {"conditioning": i(7), **meth})
            n[10] = ("ModelSamplingAuraFlow", {"model": i(1), "shift": 3.1})
            n[11] = ("CFGNorm", {"model": i(10), "strength": 1.0})
            n[20] = ("KSampler", {"model": i(11), "positive": i(8), "negative": i(9), "latent_image": i(5),
                                  "seed": graine, "steps": 20, "cfg": 4.0, "sampler_name": "euler",
                                  "scheduler": "simple", "denoise": 1.0})
        n[21] = ("VAEDecode", {"samples": i(20), "vae": i(3)})
        n[22] = ("SaveImage", {"images": i(21),
                               "filename_prefix": f"ORIA Caricature Studio PRO/comparaison-{k}" if suffixe else ["2", 1]})
        g.update({str(b + x): y for x, y in n.items()})
    return g


def en_api(g, oi):
    r = {}
    for i, (t, e) in g.items():
        connus = {**oi[t]["input"].get("required", {}), **oi[t]["input"].get("optional", {})}
        r[i] = {"class_type": t, "inputs": {k: v for k, v in e.items() if k in connus}}
    return r


WIDGETS = {"INT", "FLOAT", "STRING", "BOOLEAN", "COMBO"}
TITRES = {"1": "1. TA PHOTO", "2": "2. TON STYLE", "22": "3. TA CARICATURE (enregistrée automatiquement)"}


def en_ui(g, oi, titre):
    """Convertit le graphe en fichier .json ouvrable dans ComfyUI."""
    noeuds, liens, sorties = [], [], {}
    colonne = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
    for ordre, (nid, (t, entrees)) in enumerate(g.items()):
        spec = oi[t]
        ins, vals = [], []
        for nom, s in {**spec["input"].get("required", {}), **spec["input"].get("optional", {})}.items():
            ty = "COMBO" if isinstance(s[0], list) else s[0]
            opt = s[1] if len(s) > 1 and isinstance(s[1], dict) else {}
            widget = ty in WIDGETS and not opt.get("forceInput")
            v = entrees.get(nom)
            entree = {"name": nom, "type": ty, "link": None}
            if widget:
                entree["widget"] = {"name": nom}
            if isinstance(v, list):
                src, slot = v
                lid = len(liens) + 1
                liens.append([lid, int(src), slot, int(nid), len(ins), oi[g[src][0]]["output"][slot]])
                sorties.setdefault((src, slot), []).append(lid)
                entree["link"] = lid
                v = None
            ins.append(entree)
            if widget:
                if v is None:
                    choix = s[0] if isinstance(s[0], list) else opt.get("options") or [""]
                    v = opt.get("default", choix[0] if ty == "COMBO" and choix else "" if ty in ("STRING", "COMBO") else 0)
                vals.append(v)
                if opt.get("control_after_generate") or nom in ("seed", "noise_seed"):
                    vals.append("randomize")
                if opt.get("image_upload"):
                    vals.append("image")
        n = int(nid)
        local = n % 100 if n >= 100 else n
        rangee = 0 if n < 200 else (1 if any(int(x) in range(100, 200) for x in g) else 0)
        y0 = rangee * 760
        x = {"id": n, "type": t, "flags": {}, "order": ordre, "mode": 0, "inputs": ins, "properties": {"Node name for S&R": t},
             "outputs": [{"name": nm, "type": ty, "links": sorties.setdefault((nid, k), []), "slot_index": k}
                         for k, (nm, ty) in enumerate(zip(spec.get("output_name", spec["output"]), spec["output"]))],
             "widgets_values": vals}
        if nid == "1":
            x.update(pos=[40, 80], size=[360, 480])
        elif nid == "2":
            x.update(pos=[430, 80], size=[400, 320])
        elif local == 22:
            x.update(pos=[1450, 80 + y0], size=[620, 660])
        else:
            i = colonne.setdefault(n // 100 * 10, 0)
            colonne[n // 100 * 10] += 1
            x.update(pos=[880 + (i // 11) * 270, 90 + y0 + (i % 11) * 48], size=[260, 80], flags={"collapsed": True})
        cle = nid if nid in ("1", "2") else "22" if local == 22 else ""
        if cle in TITRES:
            x["title"] = TITRES[cle] + ((" - KLEIN" if n < 200 else " - QWEN") if titre.startswith("COMPARER") and local == 22 else "")
            x.update(color="#232", bgcolor="#353")
        noeuds.append(x)
    groupes = [{"title": "PHOTO ET STYLE", "bounding": [20, 10, 830, 580], "color": "#3f789e", "font_size": 24},
               {"title": "MOTEUR (rien à régler)", "bounding": [865, 10, 555, 640 + 760 * rangee], "color": "#444", "font_size": 24},
               {"title": "RÉSULTAT", "bounding": [1435, 10, 650, 750 + 760 * rangee], "color": "#8A8", "font_size": 24}]
    return {"id": str(uuid.uuid5(uuid.NAMESPACE_URL, "oria/" + titre)), "revision": 0,
            "last_node_id": max(map(int, g)), "last_link_id": len(liens), "nodes": noeuds, "links": liens,
            "groups": groupes, "config": {}, "extra": {}, "version": 0.4}


def fichiers_workflows(m, oi, photo):
    r = {}
    if "klein" in m:
        t = "ORIA CARTOON (le bon)"
        r[t] = en_ui(graphe(m, photo, moteurs_=("klein",)), oi, t)
    if "qwen" in m:
        t = "ORIA Caricature - Qwen Image Edit"
        r[t] = en_ui(graphe(m, photo, moteurs_=("qwen",)), oi, t)
    if len(m) == 2:
        t = "COMPARER Klein et Qwen"
        r[t] = en_ui(graphe(m, photo, moteurs_=("klein", "qwen"), suffixe=True), oi, t)
    return r


# --------------------------------------------------------------------- Tests
def essayer(c, oi, m, k, photo, style, personnes, graine):
    """Genere ; en cas d'echec, essaie les autres quantifications puis une taille reduite."""
    erreurs = []
    plans = [(u, 1.0) for u in m[k]["unets"]] + [(m[k]["unet"], 0.6)]
    plans.sort(key=lambda p: p[0] != m[k]["unet"])
    plans.sort(key=lambda p: p[1] != 1.0)
    for unet, mpx in plans:
        essai = {k: {**m[k], "unet": unet}}
        try:
            g = en_api(graphe(essai, photo, style, "Prononcée", personnes, graine, mpx, (k,)), oi)
            images, s = c.generer(g)
            if not images:
                raise RuntimeError("aucune image produite")
            m[k]["unet"] = unet
            return {"ok": True, "image": images[0], "s": s, "modele": unet[1], "mpx": mpx, "erreurs": erreurs}
        except RuntimeError as e:
            erreurs.append(f"{unet[1]} a {mpx} Mpx : {e}")
            dire("    echec", erreurs[-1][:400])
            try:
                c.appel("/free", {"unload_models": True, "free_memory": True}, brut=True)
                time.sleep(3)
            except Exception:
                pass
    return {"ok": False, "erreurs": erreurs}


def tester(c, oi, m, photos, sortie):
    from importlib.util import module_from_spec, spec_from_file_location
    sp = spec_from_file_location("oria_node", ICI / NODE / "__init__.py")
    mod = module_from_spec(sp)
    sp.loader.exec_module(mod)
    sortie.mkdir(parents=True, exist_ok=True)
    lignes = []
    for np, (photo, personnes) in enumerate(photos, 1):
        nom = c.envoyer_photo(photo)
        avant = sortie / f"photo{np}{Path(photo).suffix}"
        shutil.copyfile(photo, avant)
        cellules = [f'<figure><img src="{avant.name}"><figcaption>Photo d\'origine</figcaption></figure>']
        for k in m:
            for style, (court, *_) in [x for x in mod.STYLES.items() if x[0][0] in "0"]:
                dire(f"  {m[k]['titre']} | {style} ...")
                r = essayer(c, oi, m, k, nom, style, personnes, 1000 + np)
                if r["ok"]:
                    im = r["image"]
                    q = urllib.parse.urlencode({x: im.get(x, "") for x in ("filename", "subfolder", "type")})
                    f = sortie / f"photo{np}-{k}-{court}.png"
                    f.write_bytes(c.appel("/view?" + q, brut=True))
                    leg = f"{m[k]['titre']} - {style} - {r['s']:.0f} s"
                    cellules.append(f'<figure><img src="{f.name}"><figcaption>{html.escape(leg)}</figcaption></figure>')
                    dire(f"    OK en {r['s']:.0f} s avec {r['modele']} ({r['mpx']} Mpx)")
                else:
                    cellules.append(f"<figure><figcaption>ECHEC {html.escape(m[k]['titre'] + ' ' + style)}</figcaption></figure>")
                    dire("    Tous les modeles de ce moteur echouent : styles suivants non testes.")
                    break
        lignes.append("<section>" + "".join(cellules) + "</section>")
    page = sortie / "comparatif.html"
    page.write_text("<!doctype html><meta charset=utf-8><title>ORIA - comparatif</title><style>body{font:16px system-ui;"
                    "background:#181818;color:#eee}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));"
                    "gap:16px;margin:24px}figure{margin:0}img{width:100%}</style><h1>ORIA Caricature Studio PRO</h1>"
                    + "".join(lignes), encoding="utf8")
    return page


# ---------------------------------------------------------------- Deroulement
def installer_node(c, oi, dossiers):
    source = ICI / NODE
    if "OriaCaricatureStyle" in oi:
        for d in dossiers.get("custom_nodes", []):
            cible = Path(d) / NODE / "__init__.py"
            if cible.exists() and cible.read_bytes() == (source / "__init__.py").read_bytes():
                return oi
    cibles = [d for d in dossiers.get("custom_nodes", []) if os.path.isdir(d) and os.access(d, os.W_OK)
              and "resources" not in Path(d).parts]
    if not cibles:
        sys.exit("Dossier custom_nodes introuvable pour cette instance.")
    cible = Path(cibles[0]) / NODE
    shutil.copytree(source, cible, dirs_exist_ok=True, ignore=shutil.ignore_patterns("__pycache__"))
    dire("Node installe :", cible)
    print("\n>>> FERME puis ROUVRE ComfyUI maintenant (meme application). J'attends son retour...", flush=True)
    parti, t0 = False, time.time()
    while time.time() - t0 < 1800:
        time.sleep(3)
        try:
            c.appel("/system_stats", delai=4)
        except Exception:
            parti = True
            continue
        if parti:
            try:
                oi = c.noeuds()
            except Exception:
                continue
            if "OriaCaricatureStyle" in oi:
                dire("ComfyUI est revenu, node charge.")
                return oi
            sys.exit("ComfyUI a redemarre, mais le node ORIA n'est pas charge. Regarde sa console.")
    sys.exit("ComfyUI n'est pas revenu sur le meme port : relance LANCER.bat.")


def principal():
    p = argparse.ArgumentParser()
    p.add_argument("--ports", default="8188,8000,8189,8001,42000,42001,42002,42003,42004")
    p.add_argument("--scan", action="append", default=[])
    p.add_argument("--photo", action="append", default=[], help="chemin ou chemin|nombre_de_personnes")
    p.add_argument("--diagnostic", action="store_true", help="n'installe rien")
    a = p.parse_args()

    dire("== 1. Instance ComfyUI")
    inst = trouver_instances([int(x) for x in a.ports.split(",") if x.strip().isdigit()])
    if not inst:
        sys.exit("Aucun ComfyUI en marche. Ouvre ComfyUI, attends que l'interface s'affiche, puis relance.")
    for i, (port, s) in enumerate(inst, 1):
        gpu = (s.get("devices") or [{}])[0]
        dire(f"  [{i}] port {port} | ComfyUI {s['system']['comfyui_version']} | {gpu.get('name')} | "
             f"{gpu.get('vram_total', 0) / 2**30:.1f} Go VRAM | {(s['system'].get('argv') or ['?'])[0]}")
    n = 1
    if len(inst) > 1:
        n = int(input("Laquelle utilises-tu ? Numero : ").strip() or 1)
    c = Comfy(inst[n - 1][0])
    oi = c.noeuds()
    dossiers = c.appel("/internal/folder_paths")

    dire("== 2. Jonctions existantes")
    controler_liens({k: dossiers.get(k, []) for k in ("diffusion_models", "unet_gguf", "text_encoders", "vae")})

    dire("== 3. Modeles vus par ComfyUI")
    inv = inventaire(oi)
    for r, l in sorted(inv.items()):
        dire(f"  {r:14}", ", ".join(x[1] for x in l))
    m = moteurs(inv)

    # Klein "base" seul : chercher aussi la version distillee, plus rapide et plus fidele dans nos essais.
    nom_klein = m["klein"]["unet"][1].lower() if "klein" in m else ""
    base_seule = "base" in nom_klein or "4b" in nom_klein
    if len(m) < 2 or base_seule:
        dire("== 4. Recherche des modeles manquants sur le disque")
        utiles = []
        for f in scanner([r for r in a.scan if os.path.isdir(r)]):
            ok, pourquoi = verifier_fichier(f)
            connu = any(os.path.basename(x[1].replace("\\", "/")) == os.path.basename(f) for x in inv.get(nature(f), []))
            dire(f"  {'deja vu ' if connu else 'utilisable' if ok else 'ECARTE  '} {nature(f):14} {f} ({pourquoi})")
            if ok and not connu:
                utiles.append(f)
        if utiles and not a.diagnostic and accord("Relier ces modeles a ComfyUI par des jonctions (aucune copie, aucune suppression) ?"):
            relier(utiles, dossiers)
            oi = c.noeuds()
            inv = inventaire(oi)
            m = moteurs(inv)
    if any("gguf" in f.lower() for f in JOURNAL) and "UnetLoaderGGUF" not in oi:
        dire("  Note : l'extension ComfyUI-GGUF n'est pas installee, les fichiers .gguf sont inutilisables sans elle.")

    dire("== 5. Moteurs utilisables")
    for k in ("klein", "qwen"):
        if k in m:
            dire(f"  OK  {m[k]['titre']} : {m[k]['unet'][1]} + {m[k]['enc'][1]} + {m[k]['vae'][1]}")
            if k == "klein" and "base" in m[k]["unet"][1].lower():
                dire("      Attention : c'est la version BASE de Klein. Les essais valides ont ete faits avec la version")
                dire("      distillee (flux-2-klein-9b, sans le mot base) : 4 etapes au lieu de 20, meilleure ressemblance.")
            if k == "qwen" and m[k]["enc"][1].lower().endswith(".gguf"):
                dire("      Attention : un encodeur GGUF a besoin de son fichier mmproj a cote de lui pour voir la photo.")
        else:
            besoin = {"klein": ("klein-9b", "enc-klein-9b", "vae-klein"), "qwen": ("qwen-edit", "enc-qwen-edit", "vae-qwen-edit")}[k]
            dire(f"  NON {k} : il manque", ", ".join(b for b in besoin if b not in inv))
    if inv.get("klein-9b") and not inv.get("enc-klein-9b"):
        dire("  >>> Klein 9B est la, mais il lui manque son encodeur de texte (celui du 4B ne convient pas) :")
        dire("      fichier : qwen_3_8b_fp8mixed.safetensors (8,7 Go)")
        dire("      page    : https://huggingface.co/Comfy-Org/Flux-2-Klein-9B/tree/main/split_files/text_encoders")
        dire("      dossier :", " ou ".join(dossiers.get("text_encoders", [])[:2]))
        dire("      Relance LANCER ensuite : en attendant, le workflow Klein garde l'ancien modele.")
    if a.diagnostic or not m:
        return
    if not all(x in oi for x in ("Flux2Scheduler", "TextEncodeQwenImageEditPlus", "ReferenceLatent")):
        sys.exit("Cette version de ComfyUI est trop ancienne pour ces moteurs : mise a jour necessaire.")

    if "klein" in m:  # moteur valide : un seul workflow, les anciens restent comme ils sont
        m = {"klein": m["klein"]}
    dire("== 6. Installation")
    oi = installer_node(c, oi, dossiers)
    photos = []
    for x in a.photo or [input("Glisse ici une photo de test puis Entree (vide = pas de test) : ")]:
        chemin, _, nb = x.strip().strip('"').partition("|")
        if chemin:
            if not os.path.isfile(chemin):
                sys.exit(f"Photo introuvable : {chemin}")
            photos.append((chemin, nb or input("Combien de personnes sur cette photo ? ").strip() or "1"))

    def publier():
        exemple = (choix_listes(oi, "LoadImage", "image") or ["example.png"])[0]
        for titre, wf in fichiers_workflows(m, oi, exemple).items():
            q = urllib.parse.quote(f"workflows/{DOSSIER}/{titre}.json", safe="")
            c.appel(f"/userdata/{q}?overwrite=true", json.dumps(wf, ensure_ascii=False).encode(), brut=True)
            relu = c.appel(f"/userdata/{q}")
            absents = {x["type"] for x in relu["nodes"]} - set(oi)
            dire(f"  {DOSSIER}/{titre}.json", "OK" if not absents else f"NODES MANQUANTS {absents}")

    publier()
    if photos:
        dire("== 7. Generations de test")
        avant = {k: v["unet"] for k, v in m.items()}
        sortie = ICI / "resultats" / time.strftime("%Y%m%d-%H%M%S")
        page = tester(c, oi, m, photos, sortie)
        if avant != {k: v["unet"] for k, v in m.items()}:
            dire("Un autre modele fonctionne mieux ici : workflows mis a jour.")
            publier()
        dire("Comparatif visuel :", page)
        if os.name == "nt":
            os.startfile(page)
    dire("Termine. Dans ComfyUI : panneau Workflows > " + DOSSIER)


if __name__ == "__main__":
    try:
        principal()
    finally:
        try:
            txt = unicodedata.normalize("NFC", "\n".join(JOURNAL))
            (ICI / "bilan.txt").write_text(txt, encoding="utf8")
        except OSError:
            pass
