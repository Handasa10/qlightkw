#!/usr/bin/env python3
# Make a cold 6500K version of a warm photo (same room, same frame) for before/after wipes.
# Usage (from a reel folder with gen/<name>_warm.png): python3 cold_grade.py <name> [...]  -> gen/<name>_cold.jpg
import sys, numpy as np
from PIL import Image
# cold 6500K look from a warm photo: white-balance toward blue, pull warmth out of the glow, a little desaturation
def cold(src, dst):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
    lin = a ** 2.2
    lum = (lin * [.2126, .7152, .0722]).sum(-1, keepdims=True)
    lin = lin * [0.55, 0.83, 1.55]                       # white balance shift
    lum2 = (lin * [.2126, .7152, .0722]).sum(-1, keepdims=True)
    lin = lin * (lum / np.maximum(lum2, 1e-5)) * 1.12    # keep brightness, slightly brighter/harsher
    g = (lin * [.2126, .7152, .0722]).sum(-1, keepdims=True)
    lin = g + (lin - g) * 0.75                           # flatter colours
    lin = lin + np.array([0, .004, .012]) * (1 - np.clip(g * 4, 0, 1))  # bluish shadows
    out = np.clip(lin, 0, 1) ** (1 / 2.2)
    out = out * [0.98, 1.16, 1.42]                       # sRGB push toward the reference's blue-white
    out = np.clip(out, 0, 1)
    Image.fromarray((out * 255 + .5).astype(np.uint8)).save(dst, quality=95)
for s in sys.argv[1:]:
    cold(f'gen/{s}_warm.png', f'gen/{s}_cold.jpg')
