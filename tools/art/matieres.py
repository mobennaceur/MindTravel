"""Fabrique les matières du jeu : bois, bronze, marbre, plumes, gravures et décor. Tout est calculé, aucune photo.
Usage : python3 tools/art/matieres.py [nom…]   (écrit static/matieres/*.webp)
Chaque matière donne jusqu'à trois images : couleur, relief (normales) et `orm` (occlusion, rugosité, métal)."""
import math, os, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw

ICI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ICI, '..', '..', 'static', 'matieres')
os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng


def flou(a, sx, sy=None):
    """Flou qui se raccorde aux bords : la matière se répète sans couture."""
    sy = sx if sy is None else sy
    px, py = int(sx * 3 + 1), int(sy * 3 + 1)
    p = np.pad(a, ((py, py), (px, px)) + ((0, 0),) * (a.ndim - 2), mode='wrap')
    b = cv2.GaussianBlur(p.astype(np.float32), (0, 0), sigmaX=max(sx, 0.01), sigmaY=max(sy, 0.01))
    return b[py : py + a.shape[0], px : px + a.shape[1]]


def bruit(h, w, sx, sy=None, seed=0):
    a = flou(R(seed).standard_normal((h, w)), sx, sy)
    return (a - a.mean()) / (a.std() + 1e-9)


def couches(h, w, l, seed=0):
    s = sum(k * bruit(h, w, sx, sy, seed + i) for i, (sx, sy, k) in enumerate(l))
    return s / s.std()


def mix(a, b, t):
    return a * (1 - t[..., None]) + b * t[..., None]


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lin(c):
    return np.array([int(c[i : i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32) ** 2.2


def ecris(nom, a, q=88, srgb=True):
    a = np.clip(a, 0, 1)
    if srgb:
        a = a ** (1 / 2.2)
    im = Image.fromarray((a * 255 + 0.5).astype(np.uint8))
    im.save(os.path.join(OUT, nom + '.webp'), quality=q, method=6)


def normales(H, force, boucle=True):
    if boucle:
        gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * 0.5
        gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * 0.5
    else:
        gy, gx = np.gradient(H)
    n = np.dstack([-gx * force, gy * force, np.ones_like(H)])
    return n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5


def metal(nom, H, force, boucle=True, seed=1, patine=0.5, or_='#d6a05a', q=88, grave=1.0, argent=None):
    """Bronze : poli sur les arêtes, brun dans les creux, un peu de vert là où l'eau a stagné."""
    h, w = H.shape
    creux = flou(H, 9) - H if boucle else cv2.GaussianBlur(H.astype(np.float32), (0, 0), 9) - H
    creux = creux / (np.abs(creux).max() + 1e-6) * grave
    t = couches(h, w, [(60, 60, 1), (18, 18, 0.7), (5, 5, 0.4)], seed)
    brun = np.clip(lisse(0.04, 0.42, creux + 0.07 * t * patine) + lisse(0.9, 2.4, t) * 0.45 * patine, 0, 1)
    vert = lisse(0.9, 2.2, couches(h, w, [(26, 26, 1), (7, 7, 0.6)], seed + 9) + creux * 3) * patine * 0.75
    rayures = bruit(h, w, 26, 0.5, seed + 3) * 0.5 + bruit(h, w, 0.5, 26, seed + 4) * 0.3
    c = lin(or_)[None, None] * (1 + 0.07 * t[..., None])
    c = mix(c, lin('#5a3a20')[None, None], brun * 0.92)
    c = mix(c, lin('#4f8773')[None, None], vert * 0.8)
    rug = 0.27 + 0.05 * t + 0.045 * rayures + brun * 0.36 + vert * 0.4
    met = 1 - brun * 0.25 - vert * 0.75
    ao = 1 - np.clip(creux, 0, 1) * 0.85
    if argent is not None:  # signes incrustés d'argent
        c = mix(c, lin('#f4ecd8')[None, None] * (1 + 0.05 * t[..., None]), argent)
        rug = rug * (1 - argent) + (0.3 + 0.04 * t) * argent
        met = met * (1 - argent) + 0.75 * argent
    fin = H + (0.0025 * rayures + 0.002 * bruit(h, w, 2, 2, seed + 5)) * (H.max() - H.min() + 0.2)
    ecris(nom + '-c', c, q)
    ecris(nom + '-n', normales(fin, force, boucle), 90, False)
    ecris(nom + '-o', np.dstack([ao, np.clip(rug, 0.08, 1), np.clip(met, 0, 1)]), 86, False)


# ---------------------------------------------------------------- matières qui se répètent
def bois():
    h = w = 1024
    veine = couches(h, w, [(150, 5, 1), (90, 1.6, 0.8), (40, 0.7, 0.45)], 2)
    onde = bruit(h, w, 220, 60, 12)
    cernes = np.sin((np.arange(h)[:, None] / h * 2 * np.pi * 9) + onde * 1.5 + veine * 0.35)
    pores = lisse(1.5, 2.6, bruit(h, w, 14, 0.6, 5))
    t = 0.5 + 0.2 * cernes + 0.17 * veine
    c = mix(lin('#2a1a10')[None, None], lin('#735032')[None, None], np.clip(t, 0, 1))
    c = mix(c, lin('#9a7046')[None, None], np.clip(lisse(0.9, 1.5, t + 0.1 * onde), 0, 1) * 0.5)
    c = c * (1 - 0.6 * pores[..., None])
    H = 0.05 * veine + 0.05 * cernes - 0.5 * pores
    ecris('bois-c', c, 84)
    ecris('bois-n', normales(H, 1.5), 86, False)
    ecris('bois-o', np.dstack([1 - 0.5 * pores, np.clip(0.42 - 0.05 * veine + 0.3 * pores, 0.2, 1), np.zeros((h, w))]), 82, False)


def bronze():
    h = w = 512
    H = 0.06 * couches(h, w, [(22, 22, 1), (9, 9, 0.5)], 21)
    metal('bronze', H, 2.2, True, 22, 0.42, grave=0.12)


def marbre():
    h = w = 512
    n = couches(h, w, [(70, 70, 1), (26, 26, 0.6), (9, 9, 0.35)], 31)
    v = np.exp(-np.abs(bruit(h, w, 60, 60, 32) + 0.42 * n) * 9)
    v2 = np.exp(-np.abs(bruit(h, w, 34, 34, 36) + 0.5 * n - 0.4) * 14) * 0.5
    c = mix(lin('#e9dfcc')[None, None], lin('#cdbfa6')[None, None], np.clip(0.5 + 0.25 * n, 0, 1))
    c = mix(c, lin('#8d7d6c')[None, None], np.clip(v + v2, 0, 1) * 0.55)
    ecris('marbre-c', c, 84)


def plumes():
    """Rangées de plumes gravées, en écailles : le corps de la chouette."""
    n, S = 8, 1024
    p = S // n
    y, x = np.mgrid[0 : S + 2 * p, 0:S].astype(np.float32)
    H = np.zeros((S + 2 * p, S), np.float32)
    for rang in reversed(range(n * 2 + 6)):  # chaque rangée recouvre celle du dessous
        u = ((x + (p / 2 if rang % 2 else 0)) % p) / p * 2 - 1
        t = (y - (rang - 1) * p / 2) / p
        dans = (t > -0.62) & (t < 0.62) & (np.abs(u) < np.sqrt(np.clip(1 - np.clip(t / 0.62, 0, 1) ** 2, 0, 1)) * 0.98)
        rachis = np.exp(-((u / 0.05) ** 2)) * 0.12
        barbes = 0.03 * np.sin((np.abs(u) * 4 - t * 8) * 6)
        H = np.where(dans, 0.35 + 0.5 * t + rachis + barbes - 0.22 * u * u, H)
    H = flou(H[p : p + S], 1.6)  # un multiple de la rangée : la matière se répète sans couture
    H = cv2.resize(H, (512, 512), interpolation=cv2.INTER_AREA)
    metal('plumes', H, 5.5, True, 41, 0.75, '#c58f50')


# ---------------------------------------------------------------- gravures
class Trait:
    """Dessin en blanc sur noir, deux fois plus grand, puis réduit."""

    def __init__(self, w, h, k=2):
        self.k, self.w, self.h = k, w, h
        self.im = Image.new('L', (w * k, h * k), 0)
        self.d = ImageDraw.Draw(self.im)

    def pts(self, l):
        return [(x * self.k, y * self.k) for x, y in l]

    def ligne(self, l, e, v=255, ferme=False):
        l = self.pts(list(l) + ([l[0]] if ferme else []))
        self.d.line(l, fill=v, width=int(e * self.k), joint='curve')
        r = e * self.k / 2
        for x, y in l:
            self.d.ellipse([x - r, y - r, x + r, y + r], fill=v)

    def plein(self, l, v=255):
        self.d.polygon(self.pts(l), fill=v)

    def rond(self, x, y, r, v=255, e=None):
        k = self.k
        b = [(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k]
        if e:
            self.d.ellipse([b[0] - e * k / 2, b[1] - e * k / 2, b[2] + e * k / 2, b[3] + e * k / 2], outline=v, width=int(e * k))
        else:
            self.d.ellipse(b, fill=v)

    def rend(self):
        return np.asarray(self.im.resize((self.w, self.h), Image.LANCZOS), np.float32) / 255


def meandre(t, x0, y, n, p, h, e):
    """Une grecque, de gauche à droite."""
    for i in range(n):
        x = x0 + i * p
        t.ligne([(x, y + h), (x, y), (x + p * 0.75, y), (x + p * 0.75, y + h * 0.68), (x + p * 0.36, y + h * 0.68), (x + p * 0.36, y + h * 0.36)], e)
        t.ligne([(x, y + h), (x + p, y + h)], e)


def symbole(t, n, x, y, r, a=0, e=None):
    """Les six signes : flamme, vague, porte, chouette, soleil, épi. a : rotation en radians."""
    e = e or r * 0.17
    c, s = math.cos(a), math.sin(a)
    P = lambda l: [(x + (u * c - v * s) * r, y + (u * s + v * c) * r) for u, v in l]
    arc = lambda cx, cy, q, a0, a1, m=22: [(cx + q * math.cos(a0 + (a1 - a0) * i / m), cy + q * math.sin(a0 + (a1 - a0) * i / m)) for i in range(m + 1)]
    if n == 'flamme':
        def bez(p0, p1, p2, p3, m=18):
            return [tuple((1 - k) ** 3 * p0[j] + 3 * (1 - k) ** 2 * k * p1[j] + 3 * (1 - k) * k * k * p2[j] + k**3 * p3[j] for j in (0, 1)) for k in [i / m for i in range(m + 1)]]
        t.plein(P(bez((0, -1.02), (0.12, -0.45), (0.78, -0.2), (0.62, 0.42)) + bez((0.62, 0.42), (0.5, 0.95), (-0.5, 0.95), (-0.62, 0.42)) + bez((-0.62, 0.42), (-0.74, 0), (-0.3, -0.15), (-0.28, -0.5)) + bez((-0.28, -0.5), (-0.1, -0.4), (0.05, -0.7), (0, -1.02))))
        t.plein(P(bez((0.02, -0.12), (0.08, 0.15), (0.34, 0.25), (0.28, 0.52)) + bez((0.28, 0.52), (0.2, 0.78), (-0.2, 0.78), (-0.28, 0.52)) + bez((-0.28, 0.52), (-0.32, 0.3), (-0.04, 0.2), (0.02, -0.12))), 0)
    elif n == 'vague':
        for dy in (-0.55, 0.02, 0.59):
            l = []
            for i in range(41):
                u = -0.95 + 1.9 * i / 40
                l.append((u, dy + 0.2 * math.sin((u + 0.95) / 1.9 * math.pi * 4)))
            t.ligne(P(l), e)
    elif n == 'porte':
        t.plein(P([(-0.98, -0.3), (0, -0.92), (0.98, -0.3)]))
        t.plein(P([(-0.5, -0.4), (0, -0.7), (0.5, -0.4)]), 0)
        for u in (-0.74, -0.27, 0.27, 0.74):
            t.ligne(P([(u, -0.16), (u, 0.66)]), e)
        t.ligne(P([(-0.95, 0.86), (0.95, 0.86)]), e)
    elif n == 'chouette':
        for u in (-0.42, 0.42):
            q = P([(u, -0.22)])[0]
            t.rond(*q, r * 0.4, 255, e * 0.9)
            t.rond(*q, r * 0.14)
        t.plein(P([(-0.14, 0.02), (0.14, 0.02), (0, 0.38)]))
        t.ligne(P([(-0.92, -0.86), (-0.45, -0.72), (0, -0.42), (0.45, -0.72), (0.92, -0.86)]), e)
        t.ligne(P(arc(0, 0.02, 0.86, 0.15 * math.pi, 0.85 * math.pi)), e)
    elif n == 'soleil':
        t.rond(*P([(0, 0)])[0], r * 0.4, 255, e)
        t.rond(*P([(0, 0)])[0], r * 0.13)
        for i in range(8):
            q = i * math.pi / 4
            t.ligne(P([(0.64 * math.cos(q), 0.64 * math.sin(q)), (0.96 * math.cos(q), 0.96 * math.sin(q))]), e)
    elif n == 'epi':
        t.ligne(P([(0, 0.98), (0, -0.55)]), e * 0.8)
        for i in range(4):
            v = -0.5 + i * 0.33
            for q in (-1, 1):
                t.plein(P([(0.06 * q, v + 0.12), (0.5 * q, v - 0.3), (0.42 * q, v + 0.02)]))
                t.ligne(P([(0.08 * q, v + 0.1), (0.44 * q, v - 0.2)]), e * 0.9)
        t.plein(P([(-0.13, -0.62), (0, -1), (0.13, -0.62)]))


SIGNES = ['flamme', 'vague', 'porte', 'chouette', 'soleil', 'epi']


def gravure(t, e=1.5, fond=0.0):
    """Relief : les traits sortent du fond, bords adoucis."""
    m = t.rend()
    return cv2.GaussianBlur(m, (0, 0), e) + fond


def plaque():
    """La porte du coffre : deux yeux peints sur les coupes grecques, qui regardent celui qui s'approche."""
    w, h = 1024, 728
    t = Trait(w, h)
    t.ligne([(16, 16), (w - 16, 16), (w - 16, h - 16), (16, h - 16)], 9, ferme=True)
    t.ligne([(78, 78), (w - 78, 78), (w - 78, h - 78), (78, h - 78)], 6, ferme=True)
    n = 14
    p = (w - 2 * 84) / n
    meandre(t, 84, 30, n, p, 34, 5.5)
    meandre(t, 84, h - 64, n, p, 34, 5.5)
    v = Trait(h, w)
    m = 9
    q = (h - 2 * 84) / m
    meandre(v, 84, 30, m, q, 34, 5.5)
    meandre(v, 84, w - 64, m, q, 34, 5.5)
    V = np.rot90(v.rend())
    for x, y in ((46, 46), (w - 46, 46), (46, h - 46), (w - 46, h - 46)):
        t.rond(x, y, 20, 255, 5)
        t.rond(x, y, 8)
    for s in (-1, 1):
        cx, cy = w / 2 + s * 205, h / 2 + 26
        X = lambda u, k=s: cx + k * u
        # amande de l'œil, larmier vers le nez
        haut = [(X(-196), cy + 46), (X(-150), cy + 4), (X(-104), cy - 64), (X(-30), cy - 104), (X(46), cy - 98), (X(112), cy - 50), (X(164), cy + 4)]
        bas = [(X(164), cy + 4), (X(112), cy + 58), (X(46), cy + 98), (X(-30), cy + 102), (X(-104), cy + 70), (X(-150), cy + 62), (X(-196), cy + 46)]

        def courbe(l, m=10):
            o = []
            for i in range(len(l) - 1):
                a, b, c, d = l[max(0, i - 1)], l[i], l[i + 1], l[min(len(l) - 1, i + 2)]
                for k in range(m):
                    u = k / m
                    o.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u**3) for j in (0, 1)))
            return o + [l[-1]]

        t.ligne(courbe(haut) + courbe(bas), 11)
        for r, e in ((84, 9), (62, 6), (44, 8)):
            t.rond(cx, cy, r, 255, e)
        t.rond(cx, cy, 24)
        # sourcil
        t.ligne(courbe([(X(-150), cy - 104), (X(-90), cy - 158), (X(0), cy - 184), (X(100), cy - 160), (X(186), cy - 92)]), 15)
        t.ligne(courbe([(X(-120), cy - 104), (X(-70), cy - 138), (X(0), cy - 158), (X(86), cy - 138), (X(160), cy - 84)]), 5)
    # palmette entre les yeux
    for i in range(7):
        a = -math.pi / 2 + (i - 3) * 0.36
        l = 88 - abs(i - 3) * 13
        x, y = w / 2 + math.cos(a) * l, h - 150 + math.sin(a) * l
        t.ligne([(w / 2, h - 146), (x, y)], 8)
        t.rond(x, y, 9)
    t.rond(w / 2, h - 140, 14)
    H = np.maximum(t.rend(), V)
    metal('plaque', cv2.GaussianBlur(H, (0, 0), 1.7), 4.6, False, 51, 0.62)


def cadran():
    """Trois couronnes de six signes ; le même disque est découpé en anneaux dans le jeu."""
    S = 1024
    t, s = Trait(S, S), Trait(S, S)
    c = S / 2
    for r, e in ((500, 9), (352, 7), (340, 7), (198, 7), (186, 7), (52, 7)):
        t.rond(c, c, r, 255, e)
    for k, (r, q) in enumerate(((426, 54), (269, 50), (122, 40))):
        for i, n in enumerate(SIGNES):
            a = i * math.pi / 3
            symbole(s, n, c + math.sin(a) * r, c - math.cos(a) * r, q, a)
            b = a + math.pi / 6
            x, y = c + math.sin(b) * r, c - math.cos(b) * r
            if k < 2:
                t.ligne([(c + math.sin(b) * (r - 46), c - math.cos(b) * (r - 46)), (c + math.sin(b) * (r + 46), c - math.cos(b) * (r + 46))], 5)
            else:
                t.rond(x, y, 6)
    for i in range(8):
        a = i * math.pi / 4
        t.ligne([(c, c), (c + math.cos(a) * 34, c + math.sin(a) * 34)], 6)
    signes = s.rend()
    H = cv2.GaussianBlur(np.maximum(t.rend(), signes), (0, 0), 1.5)
    metal('cadran', H, 4.2, False, 61, 0.3, '#8a5c33', 90, 1.0, np.clip(signes * 1.1, 0, 1))


def marques():
    """Les trois signes cachés sur le côté, dans trois cercles : lus seulement quand passe la lumière du phare."""
    S = 512
    t = Trait(S, S)
    c = S / 2
    for r in (246, 162, 80):
        t.rond(c, c, r, 90, 3)
    symbole(t, 'flamme', c, c - 204, 37)
    symbole(t, 'vague', c, c - 121, 36, 0, 7)
    symbole(t, 'porte', c, c, 50, 0, 7)
    m = t.rend()
    l = np.clip(m + cv2.GaussianBlur(m, (0, 0), 9) * 0.35, 0, 1)
    im = Image.fromarray((l * 255).astype(np.uint8))
    im.save(os.path.join(OUT, 'marques.webp'), quality=88, method=6)


def frise():
    w, h = 1024, 128
    t = Trait(w, h)
    t.ligne([(-5, 9), (w + 5, 9)], 8)
    t.ligne([(-5, h - 9), (w + 5, h - 9)], 8)
    meandre(t, -128, 30, 10, 128, 66, 12)
    H = cv2.GaussianBlur(np.roll(t.rend(), 0, 1), (0, 0), 1.6)
    metal('frise', H, 4.4, True, 71, 0.6)


# ---------------------------------------------------------------- l'atelier, la nuit
def decor():
    """Tour d'horizon flou de l'atelier : étagères, jarres, rouleaux, et une fenêtre sur la mer et le phare."""
    W, HH = 4096, 1024
    y, x = np.mgrid[0:HH, 0:W].astype(np.float32)
    mur = couches(HH, W, [(120, 90, 1), (30, 26, 0.5)], 81)
    c = lin('#2a1a12')[None, None] * (1 + 0.16 * mur[..., None])
    # lueur de la lampe sur le mur du fond
    c = c * (0.5 + 1.1 * np.exp(-(((x - W * 0.5) / 900) ** 2 + ((y - 620) / 420) ** 2)))[..., None]
    im = Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    r = R(82)
    bois_, ombre = (62, 38, 24), (18, 11, 9)
    for sx, sw in ((120, 900), (1560, 960), (2700, 420)):
        for sy in (330, 520, 710):
            d.rectangle([sx, sy, sx + sw, sy + 20], fill=bois_)
            d.rectangle([sx, sy + 20, sx + sw, sy + 34], fill=ombre)
            u = sx + 26
            while u < sx + sw - 90:
                k = r.integers(0, 4)
                l = int(r.integers(46, 96))
                hh = int(r.integers(70, 140))
                col = tuple(int(v) for v in np.array([(116, 66, 40), (88, 60, 42), (128, 92, 58), (70, 74, 70)][r.integers(0, 4)]) * r.uniform(0.5, 0.95))
                if k == 0:  # amphore
                    d.ellipse([u, sy - hh, u + l, sy], fill=col)
                    d.rectangle([u + l * 0.36, sy - hh - 26, u + l * 0.64, sy - hh + 20], fill=col)
                    d.ellipse([u + l * 0.26, sy - hh - 34, u + l * 0.74, sy - hh - 18], fill=col)
                elif k == 1:  # rouleaux
                    for j in range(5):
                        q = 26
                        a, b = u + (j % 3) * q + (j // 3) * q / 2, sy - q - (j // 3) * q * 0.9
                        d.ellipse([a, b, a + q, b + q], fill=(150, 122, 84))
                        d.ellipse([a + 8, b + 8, a + q - 8, b + q - 8], fill=(60, 42, 28))
                    l = 90
                elif k == 2:  # boîte
                    d.rectangle([u, sy - hh * 0.6, u + l, sy], fill=col)
                else:  # bol
                    d.chord([u, sy - l * 0.9, u + l, sy + l * 0.1], 0, 180, fill=col)
                u += l + int(r.integers(12, 40))
    for u in (1130, 1230, 1350, 2560, 3950):  # cordes et outils pendus
        d.line([(u, 0), (u + 6, 380)], fill=(70, 48, 30), width=8)
        d.ellipse([u - 30, 360, u + 42, 432], outline=(120, 84, 48), width=10)
    # la fenêtre : ciel, mer, phare
    fx, fy, fw, fh = 3230, 250, 470, 430
    v = np.zeros((fh, fw, 3), np.float32)
    ty = np.linspace(0, 1, fh)[:, None, None]
    v[:] = lin('#0f1f3d') * (1 - ty) + lin('#3b5a80') * ty
    mer = int(fh * 0.66)
    v[mer:] = lin('#0d2036')
    gl = np.exp(-(((np.arange(fw) - fw * 0.62) / 70) ** 2))[None, :, None]
    v[mer:] += gl * lin('#9fb4c8') * 0.35
    iv = Image.fromarray((np.clip(v, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
    dv = ImageDraw.Draw(iv)
    for _ in range(60):
        a, b = r.integers(0, fw), r.integers(0, mer - 40)
        dv.ellipse([a - 1.5, b - 1.5, a + 1.5, b + 1.5], fill=(214, 224, 240))
    px = int(fw * 0.62)
    dv.polygon([(px - 34, mer + 4), (px + 34, mer + 4), (px + 22, mer - 96), (px - 22, mer - 96)], fill=(20, 26, 40))
    dv.rectangle([px - 14, mer - 150, px + 14, mer - 96], fill=(24, 30, 44))
    dv.rectangle([px - 7, mer - 176, px + 7, mer - 150], fill=(30, 36, 50))
    im.paste(iv, (fx, fy))
    d.rectangle([fx - 26, fy - 26, fx + fw + 26, fy], fill=(58, 38, 26))
    d.rectangle([fx - 26, fy + fh, fx + fw + 26, fy + fh + 34], fill=(74, 48, 32))
    d.rectangle([fx - 26, fy, fx, fy + fh], fill=(50, 32, 22))
    d.rectangle([fx + fw, fy, fx + fw + 26, fy + fh], fill=(44, 28, 20))
    a = np.asarray(im, np.float32) / 255
    net = flou(a, 17)
    g = np.exp(-(((x - (fx + px)) / 26) ** 2 + ((y - (fy + mer - 178)) / 26) ** 2))[..., None]
    net = net + g * np.array([1, 0.8, 0.5])
    # le sol et le plafond se perdent dans le noir
    net *= (lisse(0, 260, y) * (1 - lisse(760, 1010, y)) * 0.92 + 0.08)[..., None]
    net = cv2.resize(net, (2048, 512), interpolation=cv2.INTER_AREA)
    ecris('decor', net, 93, False)


TOUT = dict(bois=bois, bronze=bronze, marbre=marbre, plumes=plumes, plaque=plaque, cadran=cadran, marques=marques, frise=frise, decor=decor)
if __name__ == '__main__':
    for n in sys.argv[1:] or TOUT:
        TOUT[n]()
        print(n, flush=True)
    t = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1024
    print('%d images, %d Ko' % (len(os.listdir(OUT)), t))
