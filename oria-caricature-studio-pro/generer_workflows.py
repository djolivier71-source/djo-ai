"""Ecrit les workflows de workflows/ avec les noms de fichiers officiels (pour une installation a la main).

Usage : generer_workflows.py PORT (ComfyUI ouvert, node ORIA et ComfyUI-GGUF non requis)
"""
import json
import sys
from pathlib import Path

import installer as I

oi = I.Comfy(int(sys.argv[1])).noeuds()
klein = {"unet": ("UNETLoader", "flux-2-klein-9b-fp8.safetensors"), "enc": ("CLIPLoader", "qwen_3_8b_fp8mixed.safetensors"),
         "vae": ("VAELoader", "full_encoder_small_decoder.safetensors")}
qwen = {"unet": ("UNETLoader", "qwen_image_edit_2511_fp8mixed.safetensors"),
        "enc": ("CLIPLoader", "qwen_2.5_vl_7b_fp8_scaled.safetensors"), "vae": ("VAELoader", "qwen_image_vae.safetensors")}
dossier = Path(__file__).parent / "workflows"
dossier.mkdir(exist_ok=True)
for titre, wf in I.fichiers_workflows({"klein": klein, "qwen": qwen}, oi, "example.png").items():
    (dossier / f"{titre}.json").write_text(json.dumps(wf, ensure_ascii=False, indent=1), encoding="utf8")
    print(titre, len(wf["nodes"]), "nodes")
