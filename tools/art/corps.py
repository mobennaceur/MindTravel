"""Ce que les personnages ont en commun : visage animable, poings, jambes. Les mesures suivent le squelette (bras en croix, face vers +z)."""

import numpy as np
from sculpte import *

EPAULE, COUDE, POIGNET, MAIN = 0.212, 0.454, 0.713, 0.787
Y_BRAS, X_JAMBE = 1.107, 0.171


def bras_os(cote):
    s = 1 if cote == 'l' else -1
    return chaine((s, 0, 0), ['chest', 'upperarm.' + cote, 'lowerarm.' + cote, 'hand.' + cote], [EPAULE - 0.03, COUDE, POIGNET], 0.055)


def jambe_os(cote):
    return chaine((0, -1, 0), ['hips', 'upperleg.' + cote, 'lowerleg.' + cote, 'foot.' + cote], [-0.5, -0.292, -0.135], 0.05)


TRONC = chaine((0, 1, 0), ['hips', 'spine', 'chest'], [0.56, 0.86], 0.12)


def deux(f):
    """Le même morceau à gauche et à droite."""
    for c, s in (('l', 1), ('r', -1)):
        f(c, s)


def yeux(m, tete, x=0.165, y=1.615, z=0.325, r=0.15, iris='#17b3a6', cerne='#2a1530', paupiere='#b4683c', cils=True, sourcil='#35172c', ys=0.2, es=0.034, ls=0.21, monte=0.02, zs=0.0, blanc='#fffaf0'):
    """Yeux ronds qui regardent, paupières qui se ferment, sourcils qui parlent."""
    for c, s in (('l', 1), ('r', -1)):
        o = np.array([s * x, y, z])
        m.os += [('oeil.' + c, 'head', *o), ('paupiere.' + c, 'head', *o), ('sourcil.' + c, 'head', s * x, y + ys, z + 0.09 + zs)]
        b = boule(r).t(*o)
        m.piece(b, blanc, 'head', pas=0.014, tris=420, gloss=0.75, lueur=0.12)
        axe = np.array([-0.12 * s, 0.0, 1.0])
        axe /= np.linalg.norm(axe)
        def cap(ray, d):
            return boule(r + ray).t(*o) & plan(-axe, -float(o @ axe) - (r * d))
        m.piece(cap(0.004, 0.74), cerne, 'oeil.' + c, pas=0.0055, tris=420, gloss=0.8)
        m.piece(cap(0.0065, 0.79), iris, 'oeil.' + c, pas=0.0055, tris=380, gloss=0.8, lueur=0.25)
        m.piece(cap(0.009, 0.905), '#120914', 'oeil.' + c, pas=0.0048, tris=340, gloss=0.9)
        h = o + np.array([0.045, 0.062, 0.0]) + axe * r * 0.93
        m.piece(boule(0.027).t(*h), '#ffffff', 'oeil.' + c, pas=0.005, tris=140, gloss=0.9, lueur=0.8)
        a = np.radians(138)
        n = np.array([0, np.sin(a), np.cos(a)])
        lid = boule(r + 0.0085).coque(0.0075).t(*o) & plan(-n, -float(o @ n))
        m.piece(lid, paupiere, 'paupiere.' + c, pas=0.0105, tris=380, gloss=0.15)
        if cils:
            li = boule(r + 0.0125).coque(0.0095).t(*o) & plan(-n, -float(o @ n) + 0.012) & plan(n, float(o @ n) + 0.021)
            f = n @ np.array([0, 0, 1])
            bout = gelule(o + [s * r * 0.86, 0.045, r * 0.52], o + [s * r * 1.36, 0.105, r * 0.36], 0.016, 0.004)
            m.piece(li | bout, cerne, 'paupiere.' + c, pas=0.009, tris=300, gloss=0.3)
        so = tube([(s * (x - ls / 2), y + ys - monte * 0.3, z + 0.12 + zs, es * 0.8), (s * x, y + ys + monte, z + 0.118 + zs, es), (s * (x + ls * 0.42), y + ys - monte * 0.2, z + 0.045 + zs, es * 0.72), (s * (x + ls * 0.62), y + ys - monte * 1.6, z - 0.02 + zs, es * 0.35)], 4)
        m.piece(so, sourcil, 'sourcil.' + c, pas=0.011, tris=220, gloss=0.2)


def bouches(m, tete, y=1.415, l=0.12, z=0.42, levre='#5a1626', dents='#fff6e6', langue='#e8566b', e=0.012, biais=0.0):
    """Quatre bouches ; une seule est visible à la fois."""
    for n in ('sourire', 'rit', 'dents', 'o'):
        m.os.append(('bouche.' + n, 'head', 0, y, z))
    t = np.linspace(-1, 1, 15)
    x = l * t
    c = np.c_[x, y - 0.35 * l * (1 - t * t) + biais * t]
    m.piece(pose(tete, np.vstack([c + [0, 0.013], (c - [0, 0.013])[::-1]]), e), levre, 'bouche.sourire', pas=0.008, tris=200, gloss=0.25)
    L = l * 1.32
    haut = np.c_[L * t, y + 0.05 - 0.10 * l * (1 - t * t)]
    bas = np.c_[L * t, y + 0.05 - 1.45 * l * (1 - t * t) ** 0.6]
    gueule = np.vstack([haut, bas[::-1][1:-1]])
    m.piece(pose(tete, gueule, e), levre, 'bouche.rit', pas=0.009, tris=300, gloss=0.2)
    d = np.vstack([haut * [0.9, 1], (np.c_[L * 0.86 * t, y + 0.05 - 0.10 * l * (1 - t * t) - 0.42 * l * (1 - 0.35 * t * t)])[::-1]])
    m.piece(pose(tete, d, e + 0.005), dents, 'bouche.rit', pas=0.008, tris=220, gloss=0.5, lueur=0.1)
    m.piece(pose(tete, rond(0, y + 0.05 - 1.22 * l, L * 0.52, l * 0.42), e + 0.004) & plan([0, -1, 0], -(y + 0.05 - 1.38 * l)), langue, 'bouche.rit', pas=0.008, tris=140, gloss=0.4)
    k = np.array([[-1, 0.5], [-0.8, 0.78], [0.8, 0.78], [1, 0.5], [0.94, -0.35], [0.7, -0.62], [-0.7, -0.62], [-0.94, -0.35]]) * [l * 1.12, l * 0.62] + [0, y]
    m.piece(pose(tete, k, e), levre, 'bouche.dents', pas=0.009, tris=180, gloss=0.2)
    for i in range(4):
        for j, (a, b) in enumerate(((0.06, 0.62), (-0.48, 0.0))):
            w = l * 1.9 / 4
            x0 = -l * 0.95 + i * w
            q = np.array([[x0 + 0.006, a * l * 0.62], [x0 + w - 0.006, a * l * 0.62], [x0 + w - 0.006, b * l * 0.62], [x0 + 0.006, b * l * 0.62]]) + [0, y]
            m.piece(pose(tete, q, e + 0.006), dents, 'bouche.dents', pas=0.008, tris=36, gloss=0.5, lueur=0.1)
    m.piece(pose(tete, rond(0, y - 0.01, l * 0.42, l * 0.58), e), levre, 'bouche.o', pas=0.008, tris=140, gloss=0.2)
    m.piece(pose(tete, rond(0, y - 0.045, l * 0.26, l * 0.2), e + 0.004), langue, 'bouche.o', pas=0.008, tris=60, gloss=0.4)


def poing(m, c, s, couleur, g=1.0, gloss=0.12, mitaine=None):
    """Poing fermé autour d'un manche (qui passe en travers, le long de z)."""
    p = np.array([s * 0.862, 1.078, 0.0])
    paume = boite(0.085 * g, 0.075 * g, 0.092 * g, 0.05 * g).t(*p)
    doigts = [gelule(p + np.array([s * 0.055, 0.012, z]) * g, p + np.array([s * 0.05, -0.062, z]) * g, 0.036 * g) for z in (-0.072, -0.024, 0.024, 0.072)]
    pouce = tube([(p[0] - s * 0.04 * g, p[1] + 0.02 * g, 0.075 * g, 0.034 * g), (p[0] + s * 0.012 * g, p[1] - 0.012 * g, 0.115 * g, 0.034 * g), (p[0] + s * 0.05 * g, p[1] - 0.045 * g, 0.105 * g, 0.03 * g)], 3)
    m.piece(fond(0.02, paume, *doigts, pouce), couleur, 'hand.' + c, pas=0.0125, tris=620, gloss=gloss)
    if mitaine:
        m.piece(fond(0.03, boite(0.066 * g, 0.082 * g, 0.099 * g, 0.045 * g).t(p[0] - s * 0.03, p[1] + 0.004, 0), gelule((s * 0.72, 1.105, 0), (s * 0.80, 1.095, 0), 0.075 * g, 0.082 * g)), mitaine, 'hand.' + c, pas=0.0135, tris=360, gloss=0.2)
