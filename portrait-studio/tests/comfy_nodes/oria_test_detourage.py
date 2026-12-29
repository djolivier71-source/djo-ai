# Nœud d'ESSAI uniquement (non livré dans le pack) : simule un moteur local de détourage pour vérifier
# le chemin complet ORIA → ComfyUI → masque. Méthode naïve : écart de couleur avec la moyenne des bords.
# Ce n'est PAS un vrai moteur de détourage.
import torch

class ORIATestRemoveBackground:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"image": ("IMAGE",)}}
    RETURN_TYPES = ("MASK",)
    FUNCTION = "run"
    CATEGORY = "ORIA/test"

    def run(self, image):
        img = image[0]
        edge = torch.cat([img[0], img[-1], img[:, 0], img[:, -1]], 0).mean(0)
        diff = (img - edge).abs().sum(-1)
        return ((diff > 0.25).float().unsqueeze(0),)

NODE_CLASS_MAPPINGS = {"ORIATestRemoveBackground": ORIATestRemoveBackground}
