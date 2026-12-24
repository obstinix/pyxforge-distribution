# Turns what compass.py rendered into the pictures the site draws with characters (src/ui/ascii.ts): grades it
# so that dark is black and light is full, and puts the stars in the sky. Needs numpy and Pillow.
#
#   python scripts/art/finish.py <wide|tall> <rendered.png> <out folder>
#
# Writes compass-<shape>.webp, the picture, in greys; compass-<shape>-parts.webp, small: the sky black, the
# compass grey, the sea white, so that each can move in its own way; compass-<shape>-card.webp, the card of the
# compass laid flat, north up, for it turns; and where the card lies, into compass.json.
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

shape, src, out = sys.argv[1:4]


def load(path):
    a = np.asarray(Image.open(path), dtype=np.float32)
    a = a[..., 0] if a.ndim == 3 else a
    return a / (65535 if a.max() > 255 else 255)


def blur(a, r):
    return np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255


def levels(a, black, white, gamma):
    return np.clip((a - black) / (white - black), 0, 1) ** gamma


light, parts = load(src), load(src.replace('.png', '-parts.png'))
h, w = light.shape
sky, sea = parts < 0.2, parts > 0.8
metal = ~sky & ~sea
unit = h / 1250 if shape == 'wide' else w / 900

# The sea: what is light near by is light far away, so each part of it is measured against its surroundings.
near = blur(light * sea, 60 * unit) / np.maximum(blur(sea.astype(np.float32), 60 * unit), 0.05)
waves = np.clip(levels(light, 0.13, 0.80, 1.05) * 0.55 + np.clip((light - near) * 1.9 + 0.20, 0, 1) * 0.55, 0, 1)
pic = np.where(sea, waves, 0) + np.where(metal, levels(light, 0.15, 0.84, 1.0), 0)

# ---- the sky
rng = np.random.default_rng(12)


def noise(x, y, seed):
    lattice = np.random.default_rng(seed).random((256, 256))
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - i, y - j
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    at = lambda a, b: lattice[a & 255, b & 255]
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy


Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
U, V = X / (1250 * unit), Y / (1250 * unit)
# The Milky Way: a band of thin light from the upper left down to the horizon, torn by dark clouds.
a, b, c = (0.62, 0.78, 0.50) if shape == 'wide' else (0.80, 0.60, 0.44)
off = a * U + b * V - c
band = np.exp(-((off + 0.05 * (noise(U * 3, V * 3, 5) - 0.5) * 4) / 0.21) ** 2)
dust = 0.5 * noise(U * 7 + 3, V * 7 + 3, 6) + 0.3 * noise(U * 15 + 7, V * 15 + 7, 7) + 0.2 * noise(U * 31 + 1, V * 31 + 1, 8)
glow = band * np.clip((dust - 0.44) / 0.4, 0, 1) * 0.16
air = np.zeros((h, w), np.float32)


def star(x, y, size):
    """A star: a dot, or for the bright ones a dot with four rays."""
    r = max(2.4, size * 2.9) * unit
    n = int(r * 5) + 2
    x0, y0 = int(x), int(y)
    if not (n < x0 < w - n - 1 and n < y0 < h - n - 1):
        return
    gy, gx = np.mgrid[-n:n + 1, -n:n + 1]
    d = np.hypot(gx, gy)
    s = np.exp(-(d / r) ** 2)
    if size > 2.1:
        s = np.maximum(s, np.exp(-np.abs(gx) / (0.55 * r)) * np.exp(-np.abs(gy) / (1.9 * r)))
        s = np.maximum(s, np.exp(-np.abs(gy) / (0.55 * r)) * np.exp(-np.abs(gx) / (1.9 * r)))
    air[y0 - n:y0 + n + 1, x0 - n:x0 + n + 1] = np.maximum(air[y0 - n:y0 + n + 1, x0 - n:x0 + n + 1], s * min(1, 0.42 + size * 0.26))


many = 1250 if shape == 'wide' else 700
for _ in range(many):
    x, y = rng.random() * w, rng.random() ** 1.15 * h * 0.62
    if rng.random() > 0.22 + 0.78 * band[int(y), int(x)]:
        continue
    star(x, y, 0.5 + rng.pareto(2.4) * 0.62)
# Pyxis, the constellation: right ascension and declination of its stars, and how bright they are.
PYXIS = [(130.90, -33.19, 3.0), (130.03, -35.31, 2.7), (132.63, -27.71, 2.7), (133.88, -27.68, 1.7), (137.49, -30.37, 1.6), (140.37, -25.97, 2.0), (137.01, -25.86, 2.1), (140.80, -28.83, 2.0), (129.93, -29.56, 1.8), (129.47, -26.26, 1.6)]
cx, cy, scale = (0.30, 0.17, 0.021) if shape == 'wide' else (0.30, 0.075, 0.026)
for ra, dec, size in PYXIS:
    star(cx * w - (ra - 134.5) * np.cos(np.radians(30)) * scale * h * (1 if shape == 'wide' else 0.56), cy * h - (dec + 29.5) * scale * h * (1 if shape == 'wide' else 0.56), size + 0.6)
pic = np.where(sky, np.maximum(np.clip(glow, 0, 1), air), pic)

W, H = (1440, 900) if shape == 'wide' else (720, 1280)
Image.fromarray(np.clip(pic * 255, 0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS).save(f'{out}/compass-{shape}.webp', quality=86, method=6)
Image.fromarray((np.where(sky, 0, np.where(sea, 1, 0.5)) * 255).astype(np.uint8)).resize((W // 8, H // 8), Image.BOX).save(f'{out}/compass-{shape}-parts.webp', quality=80, method=6)

# The card: its middle, and the ways to its east and its north, as shares of the picture.
c, e, w_, n, s_ = (np.array(p) for p in json.load(open(src.replace('.png', '.json'))))
east, north = (e - w_) / 2, (n - s_) / 2
card = levels(load(src.replace('.png', '-card.png')), 0.15, 0.84, 1.0)
N = 384
gy, gx = np.mgrid[0:N, 0:N].astype(np.float32)
x, y = (gx + 0.5) / N * 2 - 1, 1 - (gy + 0.5) / N * 2
u, v = (c[0] + x * east[0] + y * north[0]) * w - 0.5, (c[1] + x * east[1] + y * north[1]) * h - 0.5
i, j = np.clip(u, 0, w - 2).astype(int), np.clip(v, 0, h - 2).astype(int)
fx, fy = np.clip(u - i, 0, 1), np.clip(v - j, 0, 1)
soft = blur(card, 0.8 * unit)
flat = (soft[j, i] * (1 - fx) + soft[j, i + 1] * fx) * (1 - fy) + (soft[j + 1, i] * (1 - fx) + soft[j + 1, i + 1] * fx) * fy
Image.fromarray(np.clip(flat * 255, 0, 255).astype(np.uint8)).save(f'{out}/compass-{shape}-card.webp', quality=84, method=6)
file = f'{out}/compass.json'
facts = json.load(open(file)) if os.path.exists(file) else {}
facts[shape] = {'size': [W, H], 'middle': [round(float(k), 4) for k in c], 'east': [round(float(k), 4) for k in east], 'north': [round(float(k), 4) for k in north]}
json.dump(facts, open(file, 'w', newline='\n'), indent=2)
