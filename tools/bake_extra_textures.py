#!/usr/bin/env python3
"""Génère les textures v27 : écorce (bark), feuillage opaque (leaves), peinture métallisée (carpaint), pneus (tire).
Toutes raccordables. Albédos en niveaux de couleur neutres : la teinte d'origine de chaque matière du jeu est conservée.
Usage : python3 tools/bake_extra_textures.py   (nécessite numpy, scipy, pillow, opencv-python)
Sorties : assets/textures/<nom>_<albedo|normal|orm>_<1k|512>.jpg"""
import os
import numpy as np, cv2
from PIL import Image, ImageFile
ImageFile.MAXBLOCK = 2 ** 27
from scipy.ndimage import gaussian_filter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'textures')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(20261208)
N = 1024


def blur(a, s): return gaussian_filter(a, s, mode='wrap')


def spectral(n, beta, seed=None):
    r = np.random.default_rng(seed) if seed is not None else rng
    f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None, :] ** 2
    f[0, 0] = 1
    spec = np.fft.fft2(r.standard_normal((n, n))) / (f ** (beta / 2))
    spec[0, 0] = 0
    a = np.real(np.fft.ifft2(spec))
    return (a - a.mean()) / (a.std() + 1e-9)


def normal_map(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.dstack([nx / l, ny / l, nz / l]) * .5 + .5


def ao_from_height(h, radius, power=1.0):
    return np.clip(.5 + (h - blur(h, radius)) * power, 0, 1)


def srgb8(a): return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)


def save(name, kind, arr, quality=92):
    if kind == 'normal': quality = min(quality, 86)
    img = Image.fromarray(srgb8(arr))
    for tag, px in (('1k', 1024), ('512', 512)):
        im = img if arr.shape[0] == px else img.resize((px, px), Image.LANCZOS)
        im.save(os.path.join(OUT, f'{name}_{kind}_{tag}.jpg'), quality=quality, subsampling=0, optimize=True)
    print('  ', name, kind, flush=True)


def stretched(beta, sx, sy, seed=None):
    """Bruit fractal étiré (sx : étirement horizontal, sy : vertical), raccordable."""
    a = spectral(N, beta, seed)
    a = gaussian_filter(a, (sy, sx), mode='wrap')
    return (a - a.mean()) / (a.std() + 1e-9)


# ------------------------------------------------------------ Écorce : sillons verticaux profonds + crêtes fibreuses
def bark():
    print('écorce')
    def fib(sx, sy, seed):                               # fibres verticales raccordables
        a = np.random.default_rng(seed).standard_normal((N, N))
        a = gaussian_filter(a, (sy, sx), mode='wrap')
        return (a - a.mean()) / (a.std() + 1e-9)
    f1, f2, f3 = fib(7, 60, 11), fib(3, 40, 12), fib(1.3, 22, 13)
    wob = spectral(N, 2.6, 14)                           # léger ondulement des sillons
    furrow = 1 - np.clip(np.abs(f1 + .25 * wob) * 1.25, 0, 1)    # fentes longues
    furrow = furrow ** 2.4
    ridge = .55 * f1 + .3 * f2 + .15 * f3
    h = ridge - 1.5 * furrow + .06 * spectral(N, .5, 15)
    h = (h - h.min()) / (h.max() - h.min() + 1e-9)
    lum = .52 + .36 * h - .34 * furrow + .05 * f3
    lum *= 1 + .08 * spectral(N, 2.4, 16)
    lum = np.clip(lum, 0, 1)
    albedo = np.dstack([lum * 1.03, lum * .98, lum * .92])
    ao = np.clip(.3 + .8 * h - .3 * furrow, 0, 1)
    rough = np.clip(.92 - .08 * h, .6, 1)
    save('bark', 'albedo', albedo)
    save('bark', 'normal', normal_map(h, 26))
    save('bark', 'orm', np.dstack([ao, rough, np.zeros_like(h)]))


# ------------------------------------------------------------ Feuillage opaque : amas de feuilles en relief
def leaves():
    print('feuillage')
    h = np.zeros((N, N), np.float32)
    shade = np.zeros((N, N), np.float32)
    r = np.random.default_rng(21)
    for _ in range(2600):
        cx, cy = r.integers(0, N, 2)
        a = r.uniform(0, np.pi)
        L, W = r.uniform(26, 52), r.uniform(9, 17)
        v = r.uniform(.15, 1.0)
        yy, xx = np.mgrid[-60:61, -60:61]
        c, s = np.cos(a), np.sin(a)
        u, w = (xx * c + yy * s) / L, (-xx * s + yy * c) / W
        m = np.clip(1 - (u * u + w * w), 0, 1)           # ellipse (une feuille)
        m = m ** .6
        rib = np.clip(1 - np.abs(w) * 6, 0, 1) * (np.abs(u) < 1) * .12
        leaf = np.clip(m + rib, 0, 1)
        ix = (np.arange(-60, 61) + cx) % N
        iy = (np.arange(-60, 61) + cy) % N
        sub = np.ix_(iy, ix)
        upd = leaf > 0
        cur = h[sub]
        new = np.where(upd & (v * leaf >= cur * .6), v * leaf, cur)
        h[sub] = new
        sh = shade[sub]
        shade[sub] = np.where(upd, v, sh)
    h = blur(h, .8)
    h = (h - h.min()) / (h.max() - h.min() + 1e-9)
    big = spectral(N, 2.2, 22)
    lum = .52 + .42 * shade + .08 * big
    lum = np.clip(lum * (.78 + .30 * h), 0, 1)
    albedo = np.dstack([lum * .96, lum * 1.0, lum * .88])
    ao = np.clip(.25 + .85 * h, 0, 1)
    rough = np.clip(.78 + .12 * (1 - h), .5, 1)
    save('leaves', 'albedo', albedo)
    save('leaves', 'normal', normal_map(h, 16))
    save('leaves', 'orm', np.dstack([ao, rough, np.zeros_like(h)]))


# ------------------------------------------------------------ Peinture métallisée : paillettes + micro-orange + légère salissure
def carpaint():
    print('peinture')
    r = np.random.default_rng(31)
    flake = np.zeros((N, N), np.float32)
    n = 38000
    ys = r.integers(0, N, n); xs = r.integers(0, N, n)
    flake[ys, xs] = r.uniform(.3, 1.0, n)
    flake = blur(flake, 1.1)
    flake = (flake - flake.min()) / (flake.max() - flake.min() + 1e-9)
    orange = spectral(N, .8, 32)                                       # peau d'orange du vernis : haute fréquence uniquement
    orange = orange - blur(orange, 4)
    orange = orange / (orange.std() + 1e-9)
    h = .7 * flake + .12 * np.clip(orange, -2.5, 2.5)
    h = (h - h.min()) / (h.max() - h.min() + 1e-9)
    # albédo quasi neutre (le matériau garde sa couleur) : très léger voile + paillettes plus claires
    lum = .94 + .10 * flake
    albedo = np.dstack([np.clip(lum, 0, 1)] * 3)
    fine = spectral(N, .4, 36); fine = fine - blur(fine, 3); fine = fine / (fine.std() + 1e-9)      # variation fine uniquement : pas de taches visibles sur les grands panneaux
    rough = np.clip(.60 - .10 * flake + .03 * np.clip(fine, -2.5, 2.5), .3, 1)
    metal = np.clip(.88 + .1 * flake, 0, 1)
    ao = np.ones_like(h)
    save('carpaint', 'albedo', albedo)
    save('carpaint', 'normal', normal_map(h, 7))
    save('carpaint', 'orm', np.dstack([ao, rough, metal]))


# ------------------------------------------------------------ Pneu : sculptures (bande de roulement) + grain caoutchouc
def tire():
    print('pneu')
    ys, xs = np.mgrid[0:N, 0:N].astype(np.float32)
    # Axe vertical = sens de roulement (le long de la circonférence), axe horizontal = largeur du pneu.
    u = xs / N                      # 0..1 en largeur
    v = ys / N                      # 0..1 autour de la roue
    groove = np.zeros_like(u)
    for g in (.18, .38, .62, .82):                          # 4 rainures longitudinales
        d = np.abs(u - g)
        groove = np.maximum(groove, np.clip(1 - d / .035, 0, 1))
    blocks = np.zeros_like(u)
    for k in range(16):                                      # lamelles obliques entre les rainures
        vv = (v * 16 + (u - .5) * 1.4) % 1
        blocks = np.maximum(blocks, np.clip(1 - np.abs(vv - .5) / .07, 0, 1))
    blocks *= np.clip(np.sin(np.pi * ((u * 5) % 1)) * 2, 0, 1)
    grain = spectral(N, .6, 41)
    h = 1 - .9 * groove - .45 * blocks + .04 * grain
    h = (h - h.min()) / (h.max() - h.min() + 1e-9)
    h = np.ascontiguousarray(h.T)       # LatheGeometry : U = tour de roue (horizontal), V = largeur du pneu (vertical)
    lum = .78 + .16 * h + .05 * spectral(N, 1.6, 42)
    albedo = np.dstack([np.clip(lum, 0, 1)] * 3)
    ao = np.clip(.4 + .7 * h, 0, 1)
    rough = np.clip(.92 - .1 * h + .04 * grain, .6, 1)
    save('tire', 'albedo', albedo)
    save('tire', 'normal', normal_map(h, 18))
    save('tire', 'orm', np.dstack([ao, rough, np.zeros_like(h)]))


if __name__ == '__main__':
    bark(); leaves(); carpaint(); tire()
    print('terminé')
