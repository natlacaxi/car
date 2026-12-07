#!/usr/bin/env python3
"""Génère les textures PBR du jeu (albedo, normale, ORM = AO/rugosité/métal), 100 % raccordables.
Usage : python3 tools/bake_textures.py   (nécessite numpy, scipy, pillow, opencv-python)
Sorties : assets/textures/<nom>_<albedo|normal|orm>_<2k|1k|512>.jpg"""
import os, sys
import numpy as np, cv2
from PIL import Image, ImageFile
ImageFile.MAXBLOCK = 2 ** 27
from scipy.ndimage import gaussian_filter

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'textures')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(20261207)

def blur(a, s):                       # flou raccordable (le tuilage wrap)
    return gaussian_filter(a, s, mode='wrap')

def spectral(n, beta, seed=None):     # bruit fractal raccordable par filtrage fréquentiel 1/f^beta
    r = np.random.default_rng(seed) if seed is not None else rng
    f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None, :] ** 2
    f[0, 0] = 1
    spec = np.fft.fft2(r.standard_normal((n, n))) / (f ** (beta / 2))
    spec[0, 0] = 0
    a = np.real(np.fft.ifft2(spec))
    return (a - a.mean()) / (a.std() + 1e-9)

def norm01(a, lo=1, hi=99):
    l, h = np.percentile(a, [lo, hi]); return np.clip((a - l) / (h - l + 1e-9), 0, 1)

def normal_map(h, strength):          # hauteur -> normale (Y vers le haut, convention OpenGL de three.js)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.dstack([nx / l, ny / l, nz / l]) * .5 + .5

def ao_from_height(h, radius, power=1.0):
    c = h - blur(h, radius)
    return np.clip(.5 + c * power, 0, 1)

def srgb8(a): return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)

def save(name, kind, arr, quality=93):
    if kind == 'orm' and arr.shape[0] > 1024:          # AO / rugosité : 1k suffit (basses fréquences), économise ~4 Mo par jeu
        arr = cv2.resize(arr.astype(np.float32), (1024, 1024), interpolation=cv2.INTER_AREA)
    if kind == 'normal': quality = min(quality, 84)    # normales : 2k, JPEG q84 4:4:4
    img = Image.fromarray(srgb8(arr))
    for tag, px in (('2k', 2048), ('1k', 1024), ('512', 512)):
        im = img if arr.shape[0] == px else img.resize((px, px), Image.LANCZOS)
        if arr.shape[0] < px: continue
        p = os.path.join(OUT, f'{name}_{kind}_{tag}.jpg')
        im.save(p, quality=quality, subsampling=0, optimize=True)
    print('  ', name, kind, flush=True)

def tint(base, h3):                   # base (r,g,b) 0..255 -> image float
    return np.dstack([np.full(h3.shape[:2], c / 255.) for c in base])

def voronoi_edges(n, count, seed):    # arêtes de Voronoï raccordables (fissures)
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed)
    pts = r.random((count, 2)) * n
    tiled = np.concatenate([pts + [dx * n, dy * n] for dx in (-1, 0, 1) for dy in (-1, 0, 1)])
    tree = cKDTree(tiled)
    ys, xs = np.mgrid[0:n:2, 0:n:2]
    q = np.stack([xs.ravel(), ys.ravel()], 1)
    d, _ = tree.query(q, k=2)
    e = (d[:, 1] - d[:, 0]).reshape(xs.shape)
    e = cv2.resize(e.astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC)
    return e

N = 2048

# ---------------------------------------------------------------- Asphalte
def asphalt():
    print('asphalte')
    low = spectral(N, 2.4); mid = spectral(N, 1.3); fine = spectral(N, .35)
    grains = blur(rng.standard_normal((N, N)), .9); grains = (grains - grains.mean()) / grains.std()
    stones_n = blur(rng.standard_normal((N, N)), 2.2); stones_n = (stones_n - stones_n.mean()) / stones_n.std()
    stones = np.clip((stones_n - 1.15) * 2.2, 0, 1)             # gravillons saillants
    crack_e = voronoi_edges(N, 14, 7)
    crack_mask = np.clip(1 - crack_e / 5.5, 0, 1) ** 2
    crack_mask *= np.clip((spectral(N, 1.6) - .1) * 2.2, 0, 1)   # fissures interrompues
    crack_mask = np.maximum(crack_mask, 0)
    patch = np.clip((spectral(N, 2.8) - .9) * 1.8, 0, 1)         # taches d'huile
    h = .06 * low + .05 * mid + .05 * grains + .16 * stones - .5 * crack_mask
    base = 58 / 255.
    g = base * (1 + .10 * low + .06 * mid) * (1 + .08 * grains)
    g = g + stones * .10 * (.6 + .4 * np.clip(fine, -1, 1)) + .0
    g = g * (1 - .45 * crack_mask) * (1 - .35 * patch)
    rr, gg, bb = g * 1.0, g * 1.02, g * 1.09
    tan = np.clip(stones_n, 0, 3) * .012                         # petits cailloux beiges
    albedo = np.dstack([rr + tan, gg + tan * .9, bb + tan * .5])
    ao = ao_from_height(h, 3, 3.2) * (1 - .6 * crack_mask)
    rough = np.clip(.88 + .05 * fine - .08 * stones - .38 * patch - .1 * crack_mask * 0, .3, 1)
    orm = np.dstack([ao, rough, np.zeros_like(h)])
    save('asphalt', 'albedo', np.clip(albedo, 0, 1), 92)
    save('asphalt', 'normal', normal_map(h, 38), 94)
    save('asphalt', 'orm', orm, 92)

# ---------------------------------------------------------------- Dalles de trottoir (8 x 8)
def paving():
    print('trottoir')
    cell = N // 8; joint = 7
    ys, xs = np.mgrid[0:N, 0:N]
    cx, cy = xs % cell, ys % cell
    ix, iy = xs // cell, ys // cell
    cid = (ix * 7 + iy * 13) % 64
    rv = np.random.default_rng(3).random(64)
    cr = rv[cid]
    edge = np.minimum.reduce([cx, cy, cell - 1 - cx, cell - 1 - cy]).astype(np.float32)
    inside = edge >= joint
    bevel = np.clip((edge - joint) / 9., 0, 1) ** .6
    grain = blur(rng.standard_normal((N, N)), 1.0); grain /= grain.std()
    mid = spectral(N, 1.2); low = spectral(N, 2.2)
    chips = np.clip((blur(rng.standard_normal((N, N)), 2.5) / .02 - 2.4), 0, 1)
    h = np.where(inside, .55 * bevel + .035 * grain + .03 * mid, 0.0) - chips * .06 * inside
    cracks = voronoi_edges(N, 40, 11)
    cm = np.clip(1 - cracks / 3., 0, 1) ** 2 * np.clip(spectral(N, 1.5) - .6, 0, 1) * 2.0 * inside
    h -= cm * .5
    base = np.array([168, 164, 156]) / 255.
    shade = (1 + (cr - .5) * .20)[..., None]
    warm = ((cr - .5) * np.array([.03, .0, -.04]))[None, None, :] if False else 0
    col = base[None, None, :] * shade * (1 + .07 * low[..., None] + .05 * grain[..., None])
    col = col * (1 + np.stack([(cr - .5) * .05, 0 * cr, -(cr - .5) * .05], -1))
    joint_col = np.array([86, 80, 70]) / 255. * (1 + .15 * grain[..., None])   # sable de joint
    col = np.where(inside[..., None], col, joint_col)
    col = col * (1 - .4 * cm[..., None]) * (1 - .18 * np.clip(spectral(N, 2.6) - .7, 0, 1)[..., None])
    ao = np.where(inside, .55 + .45 * bevel, .25)
    ao = ao * (1 - .5 * cm)
    rough = np.where(inside, .86 + .06 * grain, .98) - .1 * np.clip(low, 0, 1) * inside
    save('paving', 'albedo', np.clip(col, 0, 1), 92)
    save('paving', 'normal', normal_map(h, 26), 94)
    save('paving', 'orm', np.dstack([ao, np.clip(rough, 0, 1), np.zeros_like(h)]), 92)

# ---------------------------------------------------------------- Herbe
def grass():
    print('herbe')
    low = spectral(N, 2.3); mid = spectral(N, 1.2)
    hmap = np.zeros((N, N), np.float32)
    col = np.zeros((N, N, 3), np.float32)
    pal = np.array([[46, 104, 36], [70, 132, 44], [98, 150, 52], [58, 112, 48], [120, 140, 60], [34, 84, 36]], np.float32) / 255.
    r = np.random.default_rng(5)
    nb = 260000
    x0 = r.random(nb) * N; y0 = r.random(nb) * N
    ang = r.normal(-np.pi / 2, .65, nb); ln = r.uniform(12, 34, nb)
    br = r.uniform(.35, 1.0, nb); ci = r.integers(0, len(pal), nb)
    order = np.argsort(br)
    for i in order:
        x1 = x0[i] + np.cos(ang[i]) * ln[i]; y1 = y0[i] + np.sin(ang[i]) * ln[i]
        c = (pal[ci[i]] * (.55 + .6 * br[i])).tolist()
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if (-40 < x0[i] + ox < N + 40) and (-40 < y0[i] + oy < N + 40):
                    p0 = (int(x0[i] + ox), int(y0[i] + oy)); p1 = (int(x1 + ox), int(y1 + oy))
                    cv2.line(col, p0, p1, c, 2, cv2.LINE_AA)
                    cv2.line(hmap, p0, p1, float(br[i]), 2, cv2.LINE_AA)
    # le fond : terre sombre + variations de teinte (zones sèches, trèfles)
    dry = np.clip((spectral(N, 2.5) - .6) * 1.5, 0, 1)
    under = np.dstack([.13 + 0 * low, .20 + 0 * low, .08 + 0 * low])
    cov = np.clip(hmap * 3.5, 0, 1)[..., None]
    col = col * cov + under * (1 - cov)
    col *= 1 + .10 * low[..., None]
    col = col * (1 - .35 * dry[..., None]) + dry[..., None] * .35 * np.array([.55, .50, .22])
    clover = np.clip((blur(rng.standard_normal((N, N)), 6) / .0055 - 2.6), 0, 1)
    col = col * (1 - .45 * clover[..., None]) + .45 * clover[..., None] * np.array([.17, .42, .15])
    h = hmap * .8 + .15 * mid
    ao = np.clip(.35 + .85 * hmap, 0, 1)
    rough = np.clip(.93 + .05 * mid - .07 * hmap, 0, 1)
    save('grass', 'albedo', np.clip(col, 0, 1), 92)
    save('grass', 'normal', normal_map(h, 7), 94)
    save('grass', 'orm', np.dstack([ao, rough, np.zeros_like(h)]), 90)

# ---------------------------------------------------------------- Sable
def sand():
    print('sable')
    low = spectral(N, 2.2); mid = spectral(N, 1.1)
    ys, xs = np.mgrid[0:N, 0:N].astype(np.float32)
    warp = spectral(N, 2.0) * 14
    k = 2 * np.pi * 16 / N                            # 16 rides par tuile (entier => raccordable)
    rip = np.sin(k * (ys * np.cos(.35) + xs * np.sin(.35) + warp)) * .5 + .5
    rip = rip ** 1.4
    grains = blur(rng.standard_normal((N, N)), .7); grains /= grains.std()
    shells = np.clip(blur(rng.standard_normal((N, N)), 3.0) / .0057 - 3.1, 0, 1)
    h = .5 * rip + .06 * grains + .08 * mid + .35 * shells
    base = np.array([220, 200, 150]) / 255.
    col = base[None, None, :] * (1 + .06 * low[..., None] + .05 * grains[..., None] + .08 * (rip[..., None] - .5))
    col = col * (1 - .06 * np.clip(spectral(N, 2.8), 0, 3)[..., None])
    col = col * (1 - shells[..., None] * .2) + shells[..., None] * .2 * np.array([.95, .88, .80])
    ao = np.clip(.55 + .5 * (rip - .5) + .1 * grains * 0, 0, 1)
    save('sand', 'albedo', np.clip(col, 0, 1), 92)
    save('sand', 'normal', normal_map(h, 20), 94)
    save('sand', 'orm', np.dstack([ao, np.clip(.94 + .03 * grains, 0, 1), np.zeros_like(h)]), 90)

# ---------------------------------------------------------------- Façades (alignées sur les fenêtres du jeu : 8 x 8 cellules)
F = 1024
def rect(a, x, y, w, h, v, cell):   # écrit v dans un rectangle de la cellule (coordonnées 512 -> F)
    s = F / 512.
    for cy in range(8):
        for cx in range(8):
            X = int((cx * 64 + x) * s); Y = int((cy * 64 + y) * s)
            a[Y:Y + int(h * s), X:X + int(w * s)] = v

def facade(style):
    print('façade', style)
    r = np.random.default_rng(hash(style) % 9999)
    n = blur(r.standard_normal((F, F)), .8); n /= n.std()
    mid = spectral(F, 1.4, seed=21)
    glass = np.zeros((F, F), np.float32); frame = np.zeros((F, F), np.float32)
    if style == 'brique':
        rect(glass, 18, 12, 28, 40, 1, 0); rect(frame, 14, 8, 36, 48, 1, 0); rect(frame, 12, 54, 40, 5, 1, 0)
    elif style == 'moderne':
        rect(glass, 4, 16, 56, 34, 1, 0); rect(frame, 2, 14, 60, 38, 1, 0)
    else:
        rect(glass, 2, 4, 60, 54, 1, 0)
    ys, xs = np.mgrid[0:F, 0:F]
    wall = np.zeros((F, F), np.float32)
    if style == 'brique':
        course = F // 64                              # 64 assises par motif (8 px à 512)
        row = ys // course; lenb = int(course * 2.4)
        off = (row % 2) * (lenb // 2)
        bx = (xs + off) % lenb; by = ys % course
        mortar = (bx < 2) | (by < 2)
        bid = ((xs + off) // lenb + row * 17) % 97
        wall = np.where(mortar, -.5, .45 + .18 * np.random.default_rng(2).random(97)[bid] + .06 * n)
        wall = blur(wall, .6)
    elif style == 'moderne':
        wall = .05 * n + .12 * mid
        band = ((ys % (F // 8)) < 5)                  # reprise d'étage
        wall = wall - .5 * band
    else:
        wall = .03 * n
        mull = (((xs % (F // 16)) < 3) | ((ys % (F // 16)) < 3))
        wall = wall - .35 * mull
    h = wall.copy()
    h = np.where(frame > 0, .85, h)
    h = np.where(glass > 0, -.2 + .01 * n, h)
    h = blur(h, .8)
    sill = ((frame > 0) & (glass == 0))
    rough = np.where(glass > 0, .07 + .02 * n, .86 + .06 * n)
    if style == 'verre': rough = np.where(glass > 0, .06, .35 + .1 * n)
    metal = np.zeros((F, F), np.float32)
    metal = np.where(glass > 0, 1., 0.)
    if style == 'verre': metal = np.where(glass > 0, 1., .35)
    ao = ao_from_height(h, 5, 1.1)
    ao = ao * (1 - .12 * np.clip(blur((ys > F * .7).astype(np.float32), 30), 0, 1))    # salissures en bas
    ao = np.clip(ao, .15, 1)
    dirt_albedo = (1 - .08 * np.clip(mid, -1, 1))
    save('facade_' + style, 'normal', normal_map(h, 10 if style != 'brique' else 14), 94)
    save('facade_' + style, 'orm', np.dstack([ao, np.clip(rough, 0, 1), metal]), 92)
    # albédo : détails de matière à multiplier avec la couleur de teinte (gris moyen)
    det = .74 + .12 * n + .06 * mid + (.09 * (wall if style == 'brique' else 0))
    if style == 'brique': det = np.where(wall < -.2, .55, det)
    det = np.where(glass > 0, 1.0, det)        # le verre garde la texture de fenêtre du jeu

# ---------------------------------------------------------------- Eau (normale animée)
def water():
    print('eau')
    n = 1024
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    h = np.zeros((n, n), np.float32)
    r = np.random.default_rng(9)
    for i in range(24):
        kx, ky = int(r.integers(-9, 10)), int(r.integers(-9, 10))
        if kx == 0 and ky == 0: continue
        amp = 1.0 / (1 + .35 * np.hypot(kx, ky))
        h += amp * np.sin(2 * np.pi * (kx * xs + ky * ys) / n + r.random() * 6.28)
    h += .35 * spectral(n, 1.6, seed=4)
    nm = normal_map(h, 4.2)
    img = Image.fromarray(srgb8(nm))
    img.save(os.path.join(OUT, 'water_normal_1k.jpg'), quality=94, subsampling=0, optimize=True)
    img.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'water_normal_512.jpg'), quality=94, subsampling=0, optimize=True)
    print('   eau ok')

# ---------------------------------------------------------------- Feuillage (cartes à découpe alpha : amas de feuilles)
def foliage():
    print('feuillage')
    n = 512
    img = np.zeros((n, n, 4), np.float32)
    r = np.random.default_rng(31)
    pal = np.array([[34, 92, 32], [52, 120, 40], [74, 144, 48], [96, 160, 58], [28, 76, 30]], np.float32) / 255.
    canvas = np.zeros((n, n, 4), np.uint8)
    for i in range(1500):
        # amas sur un disque, plus dense au centre
        a = r.random() * 6.283; d = np.sqrt(r.random()) * n * .44
        cx = n / 2 + np.cos(a) * d; cy = n / 2 + np.sin(a) * d
        ang = r.random() * 180; L = r.uniform(18, 34); W = L * r.uniform(.38, .55)
        shade = .55 + .6 * (1 - d / (n * .44)) * r.random() + .15 * r.random()
        c = pal[r.integers(0, len(pal))] * shade
        col = (int(min(255, c[0] * 255)), int(min(255, c[1] * 255)), int(min(255, c[2] * 255)), 255)
        cv2.ellipse(canvas, (int(cx), int(cy)), (int(L / 2), int(W / 2)), ang, 0, 360, col, -1, cv2.LINE_AA)
        # nervure
        dx, dy = np.cos(np.radians(ang)) * L / 2, np.sin(np.radians(ang)) * L / 2
        cv2.line(canvas, (int(cx - dx), int(cy - dy)), (int(cx + dx), int(cy + dy)), (int(col[0] * .75), int(col[1] * .75), int(col[2] * .75), 255), 1, cv2.LINE_AA)
    Image.fromarray(canvas, 'RGBA').save(os.path.join(OUT, 'foliage_rgba_512.png'), optimize=True)
    a = canvas[..., 3].astype(np.float32) / 255.
    h = blur(a, 1.2)
    nm = normal_map(h, 9)
    Image.fromarray(srgb8(nm)).save(os.path.join(OUT, 'foliage_normal_512.jpg'), quality=92, subsampling=0)
    print('   feuillage ok')

if __name__ == '__main__':
    only = set(sys.argv[1:])
    for name, fn in [('asphalt', asphalt), ('paving', paving), ('grass', grass), ('sand', sand),
                     ('facades', lambda: [facade(s) for s in ('brique', 'moderne', 'verre')]), ('water', water), ('foliage', foliage)]:
        if not only or name in only: fn()
