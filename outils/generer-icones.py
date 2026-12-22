#!/usr/bin/env python3
"""Génère toutes les icônes ORIA PRO et ORIA EASY à partir des logos originaux (non modifiés).
Usage : python3 outils/generer-icones.py   (depuis la racine du dépôt ; nécessite Pillow)
Le dessin n'est jamais retouché : seulement redimensionné (Lanczos) et, pour les formats
carrés opaques (Apple, maskable), posé sur un fond sombre proche de l'intérieur du logo."""
from PIL import Image
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG = (11, 6, 24, 255)  # fond sombre proche de l'intérieur des logos

def fit(src, size, scale=1.0, bg=None):
    """Logo circulaire centré dans un carré size×size ; scale = part du côté occupée par le cercle."""
    canvas = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0))
    d = max(1, round(size * scale))
    logo = src.resize((d, d), Image.LANCZOS)
    off = (size - d) // 2
    canvas.alpha_composite(logo, (off, off))
    return canvas

def build(name, outdir, prefix):
    src = Image.open(os.path.join(ROOT, 'logos', f'oria-{name}-original.webp')).convert('RGBA')
    os.makedirs(outdir, exist_ok=True)
    L = os.path.join(ROOT, 'logos')
    # Haute définition et WebP optimisés (dans logos/)
    src.save(os.path.join(L, f'oria-{name}-hd.png'), optimize=True)
    fit(src, 1024).save(os.path.join(L, f'oria-{name}-1024.png'), optimize=True)
    for s in (512, 256, 128):
        fit(src, s).save(os.path.join(L, f'oria-{name}-{s}.webp'), 'WEBP', quality=88, method=6)
    # Icônes de l'application
    fit(src, 192).save(os.path.join(outdir, 'icon-192.png'), optimize=True)
    fit(src, 512).save(os.path.join(outdir, 'icon-512.png'), optimize=True)
    fit(src, 512, 0.80, BG).save(os.path.join(outdir, 'icon-maskable-512.png'), optimize=True)
    fit(src, 192, 0.80, BG).save(os.path.join(outdir, 'icon-maskable-192.png'), optimize=True)
    fit(src, 180, 0.94, BG).convert('RGB').save(os.path.join(outdir, 'apple-touch-icon.png'), optimize=True)
    fit(src, 64).save(os.path.join(outdir, 'favicon.png'), optimize=True)
    fit(src, 256).save(os.path.join(outdir, 'favicon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    fit(src, 160).save(os.path.join(outdir, 'logo-160.webp'), 'WEBP', quality=90, method=6)
    fit(src, 320).save(os.path.join(outdir, 'logo-320.webp'), 'WEBP', quality=90, method=6)
    print(name, '→', outdir)

build('pro', ROOT, '')
build('easy', os.path.join(ROOT, 'easy'), '')
