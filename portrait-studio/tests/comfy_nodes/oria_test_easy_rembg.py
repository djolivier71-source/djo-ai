# Nœud d'ESSAI uniquement (non livré dans le pack). Il reproduit la SIGNATURE exacte du nœud « easy imageRemBg »
# de ComfyUI-Easy-Use (entrées, valeurs par défaut, sorties IMAGE + MASK, OUTPUT_NODE) pour vérifier le chemin
# ORIA → ComfyUI → masque et la lecture des erreurs, SANS télécharger les vrais modèles.
# - rem_mode « RMBG-2.0 » : lève la même erreur que le vrai nœud sans accès au dépôt restreint (GatedRepoError).
# - autres modes : masque naïf (écart de couleur avec les bords). Ce n'est PAS un vrai moteur de détourage.
import torch

class ORIATestEasyImageRemBg:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"images": ("IMAGE",),
                             "rem_mode": (("RMBG-2.0", "RMBG-1.4", "Inspyrenet", "BEN2"), {"default": "RMBG-1.4"}),
                             "image_output": (["Hide", "Preview", "Save", "Hide/Save"], {"default": "Preview"}),
                             "save_prefix": ("STRING", {"default": "ComfyUI"})},
                "optional": {"torchscript_jit": ("BOOLEAN", {"default": False}),
                             "add_background": (["none", "white", "black"], {"default": "none"}),
                             "refine_foreground": ("BOOLEAN", {"default": False})},
                "hidden": {"prompt": "PROMPT", "extra_pnginfo": "EXTRA_PNGINFO"}}
    RETURN_TYPES = ("IMAGE", "MASK")
    RETURN_NAMES = ("image", "mask")
    FUNCTION = "remove"
    OUTPUT_NODE = True
    CATEGORY = "EasyUse/Image"

    def remove(self, images, rem_mode, image_output, save_prefix, torchscript_jit=False, add_background="none", refine_foreground=False, prompt=None, extra_pnginfo=None):
        if rem_mode == "RMBG-2.0":
            raise RuntimeError("403 Client Error. (Request ID: test) Cannot access gated repo for url https://huggingface.co/briaai/RMBG-2.0/resolve/main/config.json. Access to model briaai/RMBG-2.0 is restricted. You must have access to it and be authenticated to access it. Please log in.")
        out_i, out_m = [], []
        for img in images:
            edge = torch.cat([img[0], img[-1], img[:, 0], img[:, -1]], 0).mean(0)
            m = ((img - edge).abs().sum(-1) > 0.25).float()
            out_m.append(m)
            out_i.append(torch.cat([img, m.unsqueeze(-1)], -1))
        return {"ui": {"images": []}, "result": (torch.stack(out_i), torch.stack(out_m))}

NODE_CLASS_MAPPINGS = {"easy imageRemBg": ORIATestEasyImageRemBg}
NODE_DISPLAY_NAME_MAPPINGS = {"easy imageRemBg": "Image Remove Bg (ESSAI ORIA)"}
