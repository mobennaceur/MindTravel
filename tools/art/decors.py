"""Les décors : le port de Carthage, les rues de Pompéi. Mesures en mètres, posés à l'origine, façade vers +z."""

import numpy as np
from sculpte import *
from heros import OR, TURQ, CREME, ORANGE, POURPRE, PRUNE

CHAUX, SABLE, BLEU, CUITE, BOIS, VERT = '#fff0d4', '#ffd69a', '#2f6fd6', '#e0683a', '#9a5a2c', '#3fae4f'
ROUGE, OCRE, LAVE = '#cf3a2c', '#f2a93b', '#8f88a3'


def D(nom, **k):
    return Modele(nom, ao=2.4, **k)


def bx(x0, x1, y0, y1, z0, z1, r=0.03):
    return boite((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01)).t((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)


def bas_fonce(h=1.4, k=0.20, c=(0.86, 0.70, 0.86)):
    """Le bas des murs plus sombre et plus chaud."""
    c = np.array(c)
    def f(p, n, col):
        u = np.clip(p[:, 1] / h, 0, 1)[:, None]
        return col * (u + (1 - u) * (1 - k) * c / c.max())
    return f


def _palme(a, L=1.55, chute=0.62, leve=0.28, w=0.27):
    ca, sa = np.cos(a), np.sin(a)
    def f(p):
        x = p[:, 0] * ca + p[:, 2] * sa
        z = -p[:, 0] * sa + p[:, 2] * ca
        u = np.clip(x / L, 0, 1)
        yc = leve * np.sin(u * np.pi * 0.62) * 1.3 - chute * u * u * 1.35
        dent = 0.78 + 0.22 * np.abs(np.cos(x * 21 - np.abs(z) * 9))
        l = w * np.sin(np.pi * np.clip(u * 0.94 + 0.06, 0, 1)) ** 0.75 * dent
        e = 0.03 + 0.05 * np.clip(1 - np.abs(z) / np.maximum(l, 0.02), 0, 1)
        y = p[:, 1] - yc + np.abs(z) * 0.55
        d = np.maximum(np.maximum(np.abs(z) - l, np.abs(y) - e), np.maximum(-x, x - L))
        return d * 0.55
    return S(f, [-L, -chute * 1.6, -L], [L, 0.5, L])


def palmier():
    m = D('palmier')
    P = [(0, 0, 0, 0.20), (0.06, 0.8, 0.02, 0.15), (0.18, 1.7, 0.03, 0.13), (0.36, 2.5, 0.0, 0.135)]
    m.piece(tube(P, 6).bosse(lambda p: np.cos(p[:, 1] * 27), 0.017), '#b9803f', None, pas=0.03, tris=520, gloss=0.08, teinte=lambda p, n, c: c * (0.75 + 0.3 * np.cos(p[:, 1] * 27))[:, None])
    v = lambda p, n, c: (hexa('#1f8a4c') * (1 - (u := np.clip(np.hypot(p[:, 0] - 0.36, p[:, 2]) / 1.5, 0, 1)[:, None])) + hexa('#9be04b') * u)
    sw = lambda V: np.clip(np.hypot(V[:, 0] - 0.36, V[:, 2]) / 1.5, 0, 1) ** 1.5 * 0.9
    for i in range(9):
        a = i * 2 * np.pi / 9
        m.piece(_palme(a, 1.5 + 0.12 * (i % 3), 0.55 + 0.16 * (i % 2)).t(0.36, 2.55, 0), VERT, None, pas=0.03, tris=240, gloss=0.22, teinte=v, souffle=sw)
    for i in range(4):
        m.piece(_palme(i * np.pi / 2 + 0.4, 1.0, 0.1, 0.55, 0.2).t(0.36, 2.6, 0), VERT, None, pas=0.03, tris=170, gloss=0.22, teinte=v, souffle=sw)
    g = np.random.default_rng(4)
    m.piece(uni(*[boule(0.075).t(0.36 + 0.2 * np.cos(a) * g.uniform(0.7, 1.1), 2.34 - 0.18 * g.random(), 0.2 * np.sin(a) * g.uniform(0.7, 1.1)) for a in np.linspace(0, 6.28, 15)]), '#ff9a2e', None, pas=0.024, tris=520, gloss=0.35)
    return m


def buisson():
    m = D('buisson')
    g = np.random.default_rng(8)
    b = fond(0.12, *[boule(r).t(x, y, z) for x, y, z, r in ((0, 0.42, 0, 0.42), (0.32, 0.32, 0.1, 0.3), (-0.3, 0.34, 0.12, 0.31), (0.05, 0.3, 0.32, 0.29), (0.02, 0.62, -0.12, 0.3), (-0.05, 0.34, -0.3, 0.3))])
    m.piece(b.bosse(lambda p: np.cos(p[:, 0] * 19) * np.cos(p[:, 1] * 21) * np.cos(p[:, 2] * 19), 0.035), VERT, None, pas=0.034, tris=620, gloss=0.15, teinte=lambda p, n, c: hexa('#1e8a4a') + (hexa('#86d94a') - hexa('#1e8a4a')) * np.clip(p[:, 1] / 0.85, 0, 1)[:, None], souffle=lambda V: np.clip(V[:, 1], 0, 1) * 0.25)
    for i in range(9):
        a, h = g.uniform(0, 6.28), g.uniform(0.2, 1.0)
        d = np.array([np.cos(a) * np.cos(h), np.sin(h), np.sin(a) * np.cos(h)])
        p = np.array([0, 0.42, 0]) + d * [0.55, 0.48, 0.5]
        m.piece(fond(0.02, boule(0.075).t(*p), boule(0.03).t(*(p + d * 0.08))), '#f0353f', None, pas=0.02, tris=90, gloss=0.6)
    return m


def maison():
    m = D('maison')
    mur = (bx(-1.42, 1.42, 0, 2.35, -1.42, 1.28, 0.10) | bx(-1.42, 0.2, 2.2, 3.25, -1.42, -0.1, 0.09))
    trous = bx(-0.95, -0.15, -0.2, 1.42, 1.1, 1.6, 0.05) | cylindre(0.40, 0.3).r(90).t(-0.55, 1.42, 1.3)
    m.piece(mur - trous - bx(-1.28, 1.28, 2.18, 2.6, -0.0, 1.14, 0.04) - bx(0.32, 1.28, 2.18, 2.6, -1.28, 0.1, 0.04), CHAUX, None, pas=0.055, tris=1500, gloss=0.05, teinte=bas_fonce())
    m.piece(bx(-0.93, -0.17, 0, 1.40, 1.12, 1.19, 0.02) | (cylindre(0.38, 0.035, 0.01).r(90).t(-0.55, 1.42, 1.155)), BLEU, None, pas=0.03, tris=260, gloss=0.3)
    for y in (0.35, 0.75, 1.15):
        m.piece(uni(*[boule(0.032).t(x, y, 1.20) for x in (-0.82, -0.68, -0.42, -0.28)]), OR, None, pas=0.014, tris=100, gloss=0.8, metal=1)
    for x, y, z in ((0.72, 1.35, 1.29), (-0.62, 2.72, -0.09)):
        m.piece(bx(x - 0.26, x + 0.26, y - 0.32, y + 0.32, z - 0.06, z + 0.03, 0.03), BLEU, None, pas=0.03, tris=120, gloss=0.25)
        m.piece(uni(*[bx(x + k - 0.012, x + k + 0.012, y - 0.29, y + 0.29, z, z + 0.05, 0.005) for k in (-0.17, -0.085, 0, 0.085, 0.17)]), '#7fb4ff', None, pas=0.018, tris=140, gloss=0.25)
        m.piece(bx(x - 0.33, x + 0.33, y - 0.42, y - 0.34, z - 0.02, z + 0.12, 0.03), CUITE, None, pas=0.03, tris=80, gloss=0.1)
    m.piece(uni(*[gelule((x, 2.02, 1.2), (x, 2.02, 1.46), 0.052) for x in np.linspace(-1.15, 1.15, 6)]), BOIS, None, pas=0.024, tris=300, gloss=0.15)
    # auvent rayé
    for i in range(6):
        x = 0.24 + i * 0.165
        m.piece(bx(x, x + 0.165, -0.02, 0.02, 0, 0.72, 0.012).r(26).t(0, 1.98, 1.28), [POURPRE, '#fff4e0'][i % 2], None, pas=0.024, tris=90, gloss=0.1)
        m.piece(cylindre(0.083, 0.02, 0.01).r(90).t(x + 0.0825, 1.655, 1.935), [POURPRE, '#fff4e0'][i % 2], None, pas=0.019, tris=60, gloss=0.1)
    m.piece(gelule((0.95, 2.35, 0.7), (0.95, 2.75, 0.7), 0.17, 0.2) | tore(0.19, 0.045).t(0.95, 2.78, 0.7), CUITE, None, pas=0.03, tris=260, gloss=0.2)
    m.piece(fond(0.08, boule(0.24).t(0.95, 3.0, 0.7), boule(0.18).t(1.12, 3.12, 0.72), boule(0.17).t(0.8, 3.12, 0.68)), VERT, None, pas=0.034, tris=220, gloss=0.15)
    m.piece(uni(*[bx(-1.5, -1.38, 3.2, 3.42, z, z + 0.2, 0.05) for z in (-1.42, -0.86, -0.3)] + [bx(0.1, 0.24, 3.2, 3.42, z, z + 0.2, 0.05) for z in (-1.42, -0.86, -0.3)]), CHAUX, None, pas=0.032, tris=260, gloss=0.05)
    return m


def loge():
    """Une loge du port militaire : deux colonnes, un fronton, une étrave qui dort."""
    m = D('loge')
    m.piece(bx(-1.45, 1.45, 0, 0.24, -1.45, 1.45, 0.05), '#f0c98e', None, pas=0.05, tris=260, gloss=0.08)
    m.piece(bx(-1.42, -1.2, 0.2, 2.5, -1.42, 1.0, 0.04) | bx(1.2, 1.42, 0.2, 2.5, -1.42, 1.0, 0.04) | bx(-1.42, 1.42, 0.2, 2.5, -1.45, -1.2, 0.04), CHAUX, None, pas=0.05, tris=620, gloss=0.05, teinte=bas_fonce())
    for s in (1, -1):
        c = s * 1.12
        fut = gelule((c, 0.36, 1.12), (c, 2.12, 1.12), 0.185, 0.155).bosse(lambda p, c=c: np.cos(np.arctan2(p[:, 0] - c, p[:, 2] - 1.12) * 12), 0.012)
        m.piece(fut & bx(-2, 2, 0, 0.95, 0, 2, 0), ROUGE, None, pas=0.03, tris=300, gloss=0.15)
        m.piece(fut & bx(-2, 2, 0.95, 2.4, 0, 2, 0), '#fff0d4', None, pas=0.03, tris=340, gloss=0.15)
        m.piece(bx(c - 0.25, c + 0.25, 0.2, 0.36, 0.87, 1.37, 0.04), '#f0c98e', None, pas=0.032, tris=120, gloss=0.1)
        for k in (1, -1):
            m.piece(tore(0.10, 0.045).r(90).t(c + k * 0.15, 2.23, 1.16) | tore(0.04, 0.03).r(90).t(c + k * 0.15, 2.23, 1.18), OR, None, pas=0.022, tris=240, gloss=0.6, metal=0.7)
        m.piece(bx(c - 0.29, c + 0.29, 2.30, 2.42, 0.86, 1.4, 0.03), BLEU, None, pas=0.03, tris=100, gloss=0.2)
    m.piece(bx(-1.5, 1.5, 2.42, 2.66, -1.5, 1.42, 0.04), BLEU, None, pas=0.045, tris=240, gloss=0.2)
    m.piece(uni(*[bx(x - 0.07, x + 0.07, 2.47, 2.61, 1.40, 1.46, 0.02) for x in np.linspace(-1.3, 1.3, 9)]), OR, None, pas=0.024, tris=260, gloss=0.5, metal=0.7)
    toit = extrude([(-1.62, 2.66), (1.62, 2.66), (0, 3.38)], 1.5, 0.03)
    m.piece(toit, CUITE, None, pas=0.05, tris=420, gloss=0.12)
    m.piece(uni(*[gelule((s * 1.60, 2.70, z), (0, 3.42, z), 0.062) for s in (1, -1) for z in np.linspace(-1.42, 1.42, 8)]), '#c9522b', None, pas=0.034, tris=900, gloss=0.12)
    m.piece(gelule((0, 3.44, -1.5), (0, 3.44, 1.52), 0.08), '#b5441f', None, pas=0.034, tris=120, gloss=0.12)
    m.piece(cylindre(0.2, 0.05, 0.02).r(90).t(0, 2.94, 1.53), TURQ, None, pas=0.03, tris=160, gloss=0.8, lueur=0.2)
    # l'étrave
    m.piece(fond(0.08, oeuf(0.62, 0.52, 1.2).t(0, 0.72, 0.1), tube([(0, 0.7, 1.1, 0.12), (0, 1.1, 1.42, 0.10), (0, 1.5, 1.44, 0.07)], 4)), BOIS, None, pas=0.045, tris=620, gloss=0.2, teinte=lambda p, n, c: np.where((np.abs(p[:, 1] - 0.98) < 0.07)[:, None], hexa(POURPRE), c))
    for s in (1, -1):
        m.piece(oeuf(0.03, 0.095, 0.15).r(0, -s * 26).t(s * 0.50, 0.84, 0.88), '#ffffff', None, pas=0.02, tris=100, gloss=0.4)
        m.piece(boule(0.05).t(s * 0.52, 0.84, 0.90), '#1b1028', None, pas=0.016, tris=50, gloss=0.6)
    return m


def colonne():
    m = D('colonne')
    m.piece(bx(-0.42, 0.42, 0, 0.18, -0.42, 0.42, 0.04), '#f0c98e', None, pas=0.035, tris=120, gloss=0.1)
    fut = gelule((0, 0.34, 0), (0, 2.15, 0), 0.27, 0.225).bosse(lambda p: np.cos(np.arctan2(p[:, 0], p[:, 2]) * 14), 0.014)
    m.piece(fut & bx(-1, 1, 0.1, 0.92, -1, 1, 0), ROUGE, None, pas=0.032, tris=360, gloss=0.12)
    m.piece(fut & bx(-1, 1, 0.92, 2.3, -1, 1, 0), '#fff0d4', None, pas=0.032, tris=460, gloss=0.12)
    m.piece(tore(0.262, 0.03).t(0, 0.93, 0), OR, None, pas=0.024, tris=240, gloss=0.6, metal=0.8)
    m.piece(tore(0.28, 0.06).t(0, 0.25, 0), OR, None, pas=0.028, tris=260, gloss=0.6, metal=0.8)
    m.piece(tore(0.235, 0.04).t(0, 2.16, 0), TURQ, None, pas=0.024, tris=240, gloss=0.5)
    for k in (1, -1):
        for z in (0.24, -0.24):
            m.piece(tore(0.12, 0.05).r(90).t(k * 0.21, 2.34, z) | boule(0.045).t(k * 0.21, 2.34, z), OR, None, pas=0.024, tris=220, gloss=0.6, metal=0.8)
    m.piece(bx(-0.40, 0.40, 2.40, 2.56, -0.34, 0.34, 0.04), BLEU, None, pas=0.032, tris=140, gloss=0.25)
    return m


def amphore():
    m = D('amphore')
    p = [(0.0, 0.0), (0.12, 0.0), (0.15, 0.05), (0.26, 0.32), (0.285, 0.52), (0.24, 0.70), (0.13, 0.82), (0.105, 0.90), (0.15, 0.96), (0.15, 1.0), (0.0, 1.0)]
    v = tourne(p, 0.012)
    m.piece(v, CUITE, None, pas=0.022, tris=700, gloss=0.3)
    m.piece(v.gonfle(0.008) & bx(-1, 1, 0.42, 0.60, -1, 1), '#2b2146', None, pas=0.017, tris=420, gloss=0.35)
    m.piece(v.gonfle(0.014) & uni(*[boite(0.05, 0.05, 1, 0.0).r(0, 0, 45).t(0, 0.51, 0.5).r(0, a) for a in np.arange(0, 360, 36)]), OR, None, pas=0.013, tris=420, gloss=0.4)
    for s in (1, -1):
        m.piece(tube([(s * 0.12, 0.90, 0, 0.03), (s * 0.25, 0.92, 0, 0.034), (s * 0.29, 0.80, 0, 0.034), (s * 0.24, 0.66, 0, 0.03)], 4), CUITE, None, pas=0.018, tris=200, gloss=0.3)
    return m


def caisse():
    m = D('caisse')
    m.piece(bx(-0.40, 0.40, 0, 0.72, -0.40, 0.40, 0.03), '#c98a45', None, pas=0.034, tris=160, gloss=0.1)
    l = []
    for s in (1, -1):
        for a in (0, 90):
            for x in (-0.36, 0.36):
                l.append(bx(x - 0.07, x + 0.07, 0, 0.74, 0.37, 0.445, 0.02).r(0, a + (0 if s > 0 else 180)))
            for y in (0.07, 0.66):
                l.append(bx(-0.43, 0.43, y - 0.07, y + 0.07, 0.37, 0.44, 0.02).r(0, a + (0 if s > 0 else 180)))
            l.append(gelule((-0.32, 0.1, 0.40), (0.32, 0.64, 0.40), 0.05).r(0, a + (0 if s > 0 else 180)))
    m.piece(uni(*l), '#8f5628', None, pas=0.027, tris=900, gloss=0.12)
    m.piece(uni(*[boule(0.03).t(x, y, 0.45).r(0, a) for x in (-0.36, 0.36) for y in (0.07, 0.66) for a in (0, 90, 180, 270)]), OR, None, pas=0.0145, tris=260, gloss=0.8, metal=1)
    return m


def etal():
    m = D('etal')
    m.piece(bx(-1.05, 1.05, 0.52, 0.66, -0.42, 0.42, 0.03) | bx(-0.98, -0.84, 0, 0.6, -0.36, 0.36, 0.03) | bx(0.84, 0.98, 0, 0.6, -0.36, 0.36, 0.03), BOIS, None, pas=0.034, tris=360, gloss=0.12)
    m.piece(bx(-1.0, 1.0, 0.12, 0.54, 0.36, 0.42, 0.02).bosse(lambda p: np.cos(p[:, 0] * 14), 0.014), POURPRE, None, pas=0.032, tris=300, gloss=0.1)
    m.piece(uni(*[gelule((x, 0.6, z), (x, 1.95, z), 0.042) for x in (-0.96, 0.96) for z in (-0.38, 0.38)]), BOIS, None, pas=0.024, tris=320, gloss=0.12)
    for i in range(8):
        x = -1.12 + i * 0.28
        a = lambda p: p[:, 0] * 0
        t = S(lambda p, x=x: np.maximum(np.maximum(np.abs(p[:, 0] - x - 0.14) - 0.14, np.abs(p[:, 1] - 2.12 + 0.55 * p[:, 2] ** 2 + 0.05 * np.cos((p[:, 0] - x) * 22)) - 0.028), np.abs(p[:, 2]) - 0.66) * 0.75, [x, 1.7, -0.68], [x + 0.28, 2.25, 0.68])
        c = [POURPRE, '#fff4e0'][i % 2]
        m.piece(t, c, None, pas=0.026, tris=170, gloss=0.08)
        for z in (0.655, -0.655):
            m.piece(cylindre(0.14, 0.022, 0.012).r(90).t(x + 0.14, 1.86, z), c, None, pas=0.022, tris=70, gloss=0.08)
    g = np.random.default_rng(5)
    for x, c, r in ((-0.68, '#ff8a1c', 0.085), (0.0, '#f0353f', 0.08), (0.68, '#b7e04a', 0.082)):
        m.piece(fond(0.03, cylindre(0.27, 0.075, 0.03).t(x, 0.73, 0.02), tore(0.265, 0.035).t(x, 0.80, 0.02)), '#d9a253', None, pas=0.026, tris=240, gloss=0.1)
        m.piece(uni(*[boule(r).t(x + 0.16 * np.cos(a) * k, 0.84 + (1 - k) * 0.09, 0.02 + 0.16 * np.sin(a) * k) for k, n in ((1, 6), (0.25, 2)) for a in np.arange(n) * 6.283 / n + g.random()]), c, None, pas=0.024, tris=360, gloss=0.5)
    return m


def cuve():
    """Une cuve de teinturier : la pourpre."""
    m = D('cuve')
    m.piece(tourne([(0.62, 0.0), (0.70, 0.08), (0.72, 0.5), (0.76, 0.6), (0.70, 0.64), (0.58, 0.60), (0.56, 0.40), (0, 0.40)], 0.02), '#f0c98e', None, pas=0.034, tris=700, gloss=0.1, teinte=bas_fonce(0.6))
    m.piece(cylindre(0.585, 0.05, 0.02).t(0, 0.50, 0), '#c22be0', None, pas=0.032, tris=200, gloss=1.0, lueur=0.35)
    m.piece(uni(*[boite(0.05, 0.05, 0.02, 0.012).r(0, 0, 45).t(0, 0.32, 0.725).r(0, a) for a in np.arange(0, 360, 30)]), TURQ, None, pas=0.018, tris=420, gloss=0.6)
    m.piece(gelule((0.35, 0.42, 0.1), (0.62, 1.25, 0.25), 0.036), BOIS, None, pas=0.022, tris=100, gloss=0.12)
    return m


def tour():
    """La tour à feu du port."""
    m = D('tour')
    for r, y0, y1, c in ((1.12, 0, 1.55, CHAUX), (0.86, 1.5, 2.9, '#ffe0ae'), (0.60, 2.85, 3.9, CHAUX)):
        m.piece(tourne([(r, y0), (r * 0.93, y1), (0, y1)], 0.03), c, None, pas=0.06, tris=420, gloss=0.05, teinte=bas_fonce(1.4) if y0 == 0 else None)
        m.piece(tore(r * 0.98, 0.085).t(0, y1, 0), CUITE, None, pas=0.04, tris=420, gloss=0.12)
        m.piece(uni(*[bx(-0.11, 0.11, y1, y1 + 0.24, r * 0.86, r * 1.02, 0.04).r(0, a) for a in np.arange(0, 360, 45)]), c, None, pas=0.035, tris=420, gloss=0.05)
        m.piece(uni(*[bx(-0.1, 0.1, (y0 + y1) / 2 - 0.18, (y0 + y1) / 2 + 0.22, r * 0.86, r * 1.0, 0.08).r(0, a) for a in (0, 90, 180, 270)]), '#33275e', None, pas=0.03, tris=200, gloss=0.2)
    m.piece(bx(-0.3, 0.3, 0, 0.95, 1.02, 1.16, 0.06) | cylindre(0.3, 0.07, 0.03).r(90).t(0, 0.95, 1.09), BLEU, None, pas=0.034, tris=200, gloss=0.25)
    m.piece(tourne([(0.2, 3.9), (0.5, 4.3), (0.52, 4.42), (0.4, 4.42), (0, 4.2)], 0.02), OR, None, pas=0.034, tris=360, gloss=0.8, metal=1)
    f = fond(0.12, boule(0.30).t(0, 4.52, 0), gelule((0, 4.6, 0), (0.05, 5.2, 0), 0.22, 0.03), gelule((0.16, 4.5, 0.05), (0.25, 4.95, 0.05), 0.13, 0.02), gelule((-0.15, 4.5, -0.05), (-0.22, 5.0, 0), 0.13, 0.02))
    m.piece(f, '#ff8a1c', None, pas=0.034, tris=360, gloss=0.2, lueur=1.0, teinte=lambda p, n, c: hexa('#ffe45c') + (hexa('#ff5a1c') - hexa('#ffe45c')) * np.clip((p[:, 1] - 4.4) / 0.7, 0, 1)[:, None], souffle=lambda V: np.clip(V[:, 1] - 4.4, 0, 1) * 0.8)
    return m


def navire():
    """Un navire punique à quai : l'œil à la proue, la voile pourpre, la tête de cheval."""
    m = D('navire', sol=False)
    q = lambda e=0.0: S(lambda p: (np.sqrt((p[:, 0] / (1.02 + e)) ** 2 + (np.minimum(p[:, 1] - 0.95, 0) / (1.0 + e)) ** 2 + (np.abs(p[:, 2]) / (3.1 + e)) ** 2.6) - 1) * 0.72, [-1.1 - e, -0.15, -3.2], [1.1 + e, 1.35, 3.2])
    coque = (q() & plan([0, 1, 0], 1.12)) - (q(-0.16) & plan([0, -1, 0], -0.62)).e(0.92, 1, 0.95).t(0, 0.12, 0)
    m.piece(coque.bosse(lambda p: np.cos(p[:, 1] * 31), 0.010), '#a8622d', None, pas=0.055, tris=1500, gloss=0.18, teinte=lambda p, n, c: np.where(((p[:, 1] > 0.84))[:, None], hexa(POURPRE), c))
    m.piece(q(0.045).coque(0.045) & boite(3, 0.05, 5).t(0, 1.12, 0), OR, None, pas=0.045, tris=900, gloss=0.5, metal=0.7)
    m.piece(q(-0.1) & boite(3, 0.05, 5).t(0, 0.68, 0), '#d9a05c', None, pas=0.05, tris=260, gloss=0.1)
    m.piece(tube([(0, 0.95, 2.75, 0.20), (0, 1.5, 3.22, 0.17), (0, 2.15, 3.25, 0.16)], 4), POURPRE, None, pas=0.038, tris=320, gloss=0.15)
    t = fond(0.08, gelule((0, 2.1, 3.22), (0, 2.42, 3.32), 0.17, 0.19), gelule((0, 2.42, 3.34), (0, 2.26, 3.78), 0.18, 0.12))
    m.piece(t, OR, None, pas=0.034, tris=460, gloss=0.6, metal=0.8)
    for s in (1, -1):
        m.piece(gelule((s * 0.08, 2.55, 3.24), (s * 0.10, 2.78, 3.22), 0.055, 0.015), OR, None, pas=0.022, tris=80, gloss=0.6, metal=0.8)
        m.piece(boule(0.038).t(s * 0.145, 2.44, 3.46), '#17122b', None, pas=0.014, tris=50, gloss=0.8)
        a = 2.28
        m.piece(oeuf(0.055, 0.17, 0.26).r(0, -s * 24).t(s * 0.665, 0.62, 2.18), '#ffffff', None, pas=0.03, tris=160, gloss=0.4)
        m.piece(oeuf(0.055, 0.105, 0.105).r(0, -s * 24).t(s * 0.69, 0.62, 2.20), TURQ, None, pas=0.022, tris=110, gloss=0.6)
        m.piece(oeuf(0.05, 0.05, 0.05).t(s * 0.735, 0.62, 2.22), '#17122b', None, pas=0.016, tris=50, gloss=0.8)
        for i, z in enumerate(np.linspace(-1.75, 1.35, 6)):
            x = (1.02 + 0.03) * (1 - (abs(z) / 3.1) ** 2.6) ** 0.5
            m.piece(cylindre(0.225, 0.045, 0.02).r(0, 0, 90).t(s * (x + 0.03), 1.0, z), ['#e23b32', '#ffd45c', TURQ][i % 3], None, pas=0.03, tris=160, gloss=0.3)
            m.piece(boule(0.07).t(s * (x + 0.085), 1.0, z), OR, None, pas=0.02, tris=60, gloss=0.8, metal=1)
            m.piece(gelule((s * x, 0.66, z + 0.25), (s * (x + 1.15), 0.02, z + 0.05), 0.035), '#e8c07a', None, pas=0.024, tris=60, gloss=0.1)
            m.piece(oeuf(0.24, 0.03, 0.09).r(0, 0, -s * 28).t(s * (x + 1.25), -0.03, z + 0.03), '#e8c07a', None, pas=0.024, tris=70, gloss=0.1)
    m.piece(tube([(0, 0.95, -2.75, 0.18), (0, 1.7, -3.25, 0.13), (0, 2.35, -3.05, 0.10), (0, 2.55, -2.6, 0.03)], 5), POURPRE, None, pas=0.034, tris=360, gloss=0.15)
    m.piece(fond(0.06, oeuf(0.16, 0.13, 0.5).t(0, 0.28, 3.35), boite(0.2, 0.05, 0.3, 0.03).t(0, 0.28, 3.42)), OR, None, pas=0.036, tris=240, gloss=0.7, metal=1)
    m.piece(gelule((0, 0.6, 0.1), (0, 4.35, 0.1), 0.085, 0.06), BOIS, None, pas=0.034, tris=160, gloss=0.12)
    m.piece(gelule((-1.55, 4.0, 0.18), (1.55, 4.0, 0.18), 0.06), BOIS, None, pas=0.03, tris=140, gloss=0.12)
    v = S(lambda p: np.maximum(np.maximum(np.abs(p[:, 0]) - 1.42 + 0.10 * (4.0 - p[:, 1]), np.abs(p[:, 2] - 0.24 - 0.62 * np.sin(np.clip((4.0 - p[:, 1]) / 2.35, 0, 1) * np.pi) * (1 - 0.35 * (p[:, 0] / 1.4) ** 2)) - 0.035), np.abs(p[:, 1] - 2.83) - 1.15) * 0.7, [-1.45, 1.65, 0.0], [1.45, 4.0, 1.0])
    m.piece(v, POURPRE, None, pas=0.045, tris=700, gloss=0.08, teinte=lambda p, n, c: np.where((np.abs((p[:, 0] * 1.35 + 40.5) % 1 - 0.5) < 0.17)[:, None], hexa('#c558d8'), c), souffle=lambda V: 0.12 * np.clip((4.0 - V[:, 1]) / 2.3, 0, 1))
    m.piece(boule(0.09).t(0, 4.42, 0.1), OR, None, pas=0.024, tris=90, gloss=0.8, metal=1)
    return m


def muret():
    """Bord de quai : une pierre d'un mètre."""
    m = D('muret')
    m.piece(bx(-0.5, 0.5, 0, 0.34, -0.2, 0.2, 0.05), '#f3cf97', None, pas=0.032, tris=160, gloss=0.1)
    m.piece(bx(-0.47, 0.47, 0.30, 0.42, -0.235, 0.235, 0.045), '#ffe7bf', None, pas=0.03, tris=160, gloss=0.12)
    return m


def borne():
    m = D('borne')
    m.piece(tourne([(0.17, 0), (0.15, 0.42), (0.23, 0.5), (0.24, 0.6), (0.14, 0.7), (0, 0.72)], 0.015), BLEU, None, pas=0.024, tris=360, gloss=0.3)
    m.piece(tore(0.18, 0.045).t(0, 0.36, 0) | tore(0.18, 0.045).r(8).t(0, 0.27, 0), '#ffe2ae', None, pas=0.02, tris=360, gloss=0.08)
    return m


def cabestan():
    """Le treuil à quatre bras que l'on pousse pour ouvrir le passage."""
    m = D('cabestan')
    m.piece(cylindre(0.62, 0.10, 0.03).t(0, 0.10, 0), '#8f5628', None, pas=0.034, tris=300, gloss=0.12)
    m.piece(tore(0.60, 0.06).t(0, 0.20, 0), OR, None, pas=0.03, tris=360, gloss=0.8, metal=1)
    m.piece(gelule((0, 0.2, 0), (0, 0.95, 0), 0.24, 0.20), BOIS, None, pas=0.032, tris=260, gloss=0.15)
    m.piece(uni(*[tore(0.245, 0.045).r(3).t(0, y, 0) for y in np.arange(0.28, 0.66, 0.085)]), '#ffe2ae', None, pas=0.024, tris=760, gloss=0.08)
    m.piece(gelule((-1.0, 0.86, 0), (1.0, 0.86, 0), 0.055) | gelule((0, 0.86, -1.0), (0, 0.86, 1.0), 0.055), '#c98a45', None, pas=0.026, tris=420, gloss=0.15)
    m.piece(uni(*[boule(0.085).t(x, 0.86, z) for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1))]), OR, None, pas=0.022, tris=260, gloss=0.8, metal=1)
    m.piece(cylindre(0.22, 0.05, 0.03).t(0, 1.0, 0) | boule(0.10).t(0, 1.09, 0), OR, None, pas=0.028, tris=260, gloss=0.8, metal=1)
    return m


def herse():
    """La grille du passage, 3 mètres."""
    m = D('herse')
    m.piece(uni(*[gelule((x, 0.1, 0), (x, 1.75, 0), 0.062) for x in np.linspace(-1.32, 1.32, 9)] + [gelule((-1.42, y, 0), (1.42, y, 0), 0.055) for y in (0.45, 0.95, 1.45)]), '#7a7396', None, pas=0.03, tris=1000, gloss=0.5, metal=0.85)
    m.piece(uni(*[gelule((x, 1.75, 0), (x, 2.02, 0), 0.07, 0.01) for x in np.linspace(-1.32, 1.32, 9)] + [boule(0.075).t(x, y, 0) for x in np.linspace(-1.32, 1.32, 9)[::2] for y in (0.45, 0.95, 1.45)]), OR, None, pas=0.025, tris=700, gloss=0.8, metal=1)
    return m


def pilier():
    """Les montants du passage."""
    m = D('pilier')
    m.piece(bx(-0.36, 0.36, 0, 2.1, -0.36, 0.36, 0.05), CHAUX, None, pas=0.045, tris=360, gloss=0.06, teinte=bas_fonce())
    m.piece(bx(-0.44, 0.44, 0, 0.28, -0.44, 0.44, 0.05) | bx(-0.44, 0.44, 2.02, 2.24, -0.44, 0.44, 0.05), CUITE, None, pas=0.04, tris=260, gloss=0.12)
    m.piece(uni(*[boite(0.13, 0.13, 0.03, 0.02).r(0, 0, 45).t(0, 1.2, 0.36).r(0, a) for a in (0, 90, 180, 270)]), TURQ, None, pas=0.026, tris=240, gloss=0.6)
    m.piece(fond(0.05, boule(0.24).t(0, 2.46, 0), cylindre(0.14, 0.08, 0.03).t(0, 2.27, 0)), OR, None, pas=0.03, tris=260, gloss=0.8, metal=1)
    return m


# ------------------------------------------------------------------ Pompéi
def _tuiles(x0, x1, z0, z1, y, h, n=9):
    """Toit à une pente, tuiles rondes."""
    a = np.arctan2(h, z1 - z0)
    L = np.hypot(h, z1 - z0)
    l = [gelule((x, y + h, z0), (x, y, z1), (x1 - x0) / n * 0.46) for x in np.linspace(x0, x1, n)]
    return uni(*l)


def insula():
    m = D('insula')
    m.piece(bx(-1.42, 1.42, 0, 3.05, -1.42, 1.22, 0.05) - bx(-1.12, -0.12, -0.1, 1.5, 0.9, 1.5, 0.03) - bx(0.12, 1.12, -0.1, 1.5, 0.9, 1.5, 0.03), '#ffe3b5', None, pas=0.055, tris=1000, gloss=0.05)
    m.piece(bx(-1.46, -1.10, 0, 1.02, 1.0, 1.27, 0.03) | bx(-0.14, 0.14, 0, 1.02, 1.0, 1.27, 0.03) | bx(1.10, 1.46, 0, 1.02, 1.0, 1.27, 0.03) | bx(-1.47, -1.36, 0, 1.02, -1.42, 1.2, 0.03) | bx(1.36, 1.47, 0, 1.02, -1.42, 1.2, 0.03), ROUGE, None, pas=0.04, tris=620, gloss=0.12, teinte=bas_fonce(1.0, 0.25))
    m.piece(bx(-1.1, -0.14, 0, 1.48, 0.86, 0.93, 0.02), '#3a2a55', None, pas=0.035, tris=120, gloss=0.15)
    m.piece(bx(0.14, 1.1, 0, 1.48, 0.86, 0.93, 0.02), '#3a2a55', None, pas=0.035, tris=120, gloss=0.15)
    m.piece(uni(*[bx(0.18 + i * 0.185, 0.34 + i * 0.185, 0.02, 1.45, 0.92, 0.98, 0.015) for i in range(5)]), '#3f8f6a', None, pas=0.026, tris=360, gloss=0.2)
    # comptoir peint
    m.piece(bx(-1.12, -0.12, 0.55, 0.72, 0.92, 1.42, 0.03), '#f5efe4', None, pas=0.03, tris=160, gloss=0.3)
    m.piece(bx(-1.08, -0.16, 0, 0.58, 0.95, 1.36, 0.03), OCRE, None, pas=0.034, tris=160, gloss=0.1)
    m.piece(uni(*[tore(0.105, 0.032).t(x, 0.73, 1.19) for x in (-0.86, -0.36)]), CUITE, None, pas=0.02, tris=260, gloss=0.2)
    # balcon
    m.piece(bx(-1.5, 1.5, 1.72, 1.84, 1.1, 1.78, 0.03) | uni(*[bx(x - 0.05, x + 0.05, 1.6, 1.74, 1.0, 1.72, 0.02) for x in np.linspace(-1.3, 1.3, 6)]), BOIS, None, pas=0.034, tris=460, gloss=0.12)
    m.piece(uni(*[gelule((x, 1.84, 1.7), (x, 2.28, 1.7), 0.03) for x in np.linspace(-1.42, 1.42, 13)] + [gelule((-1.46, 2.3, 1.7), (1.46, 2.3, 1.7), 0.045)]), '#c98a45', None, pas=0.022, tris=700, gloss=0.12)
    for x in (-0.75, 0.75):
        m.piece(bx(x - 0.27, x + 0.27, 1.86, 2.68, 1.16, 1.25, 0.03), '#3f8f6a', None, pas=0.032, tris=120, gloss=0.2)
        m.piece(bx(x - 0.02, x + 0.02, 1.88, 2.66, 1.22, 1.28, 0.01), '#ffe3b5', None, pas=0.02, tris=40, gloss=0.2)
    m.piece(_tuiles(-1.5, 1.5, -1.5, 1.86, 2.95, 0.78, 10), CUITE, None, pas=0.045, tris=1000, gloss=0.15)
    m.piece(bx(-1.55, 1.55, 2.86, 3.02, 1.66, 1.92, 0.04), '#c9522b', None, pas=0.036, tris=160, gloss=0.12)
    m.piece(fond(0.06, *[boule(0.16).t(x, 1.98 + 0.05 * (i % 2), 1.6) for i, x in enumerate((-0.25, 0, 0.22))]), VERT, None, pas=0.028, tris=240, gloss=0.15)
    m.piece(uni(*[boule(0.055).t(x, y, z) for x, y, z in ((-0.3, 2.08, 1.72), (-0.05, 2.14, 1.73), (0.2, 2.06, 1.74), (0.06, 1.95, 1.77))]), '#ff4f8b', None, pas=0.02, tris=160, gloss=0.3)
    return m


def colonne_rouge():
    m = D('colonne-rouge')
    m.piece(bx(-0.40, 0.40, 0, 0.16, -0.40, 0.40, 0.04), LAVE, None, pas=0.034, tris=120, gloss=0.12)
    can = lambda p: -np.abs(np.sin(np.arctan2(p[:, 0], p[:, 2]) * 8))
    m.piece(cylindre(0.27, 0.42, 0.03).t(0, 0.56, 0), ROUGE, None, pas=0.03, tris=360, gloss=0.2)
    m.piece(gelule((0, 1.1, 0), (0, 2.1, 0), 0.255, 0.215).bosse(can, 0.026) & bx(-1, 1, 0.96, 2.22, -1, 1), '#fff4df', None, pas=0.026, tris=900, gloss=0.12)
    m.piece(tore(0.265, 0.04).t(0, 0.98, 0), OR, None, pas=0.024, tris=260, gloss=0.6, metal=0.8)
    m.piece(fond(0.05, tourne([(0.21, 2.14), (0.33, 2.36), (0.33, 2.4), (0, 2.4)], 0.02)), OCRE, None, pas=0.028, tris=300, gloss=0.15)
    m.piece(bx(-0.36, 0.36, 2.40, 2.54, -0.36, 0.36, 0.03), '#fff4df', None, pas=0.032, tris=120, gloss=0.1)
    return m


def fontaine():
    m = D('fontaine')
    m.piece((bx(-0.85, 0.85, 0, 0.62, -0.62, 0.75, 0.05) - bx(-0.66, 0.66, 0.22, 0.9, -0.42, 0.56, 0.04)), LAVE, None, pas=0.04, tris=620, gloss=0.2, teinte=bas_fonce(0.7))
    m.piece(bx(-0.66, 0.66, 0.36, 0.48, -0.42, 0.56, 0.02), '#38c6e8', None, pas=0.035, tris=120, gloss=1.0, lueur=0.3)
    m.piece(bx(-0.34, 0.34, 0, 1.42, -0.82, -0.50, 0.05), LAVE, None, pas=0.036, tris=260, gloss=0.2)
    v = fond(0.06, oeuf(0.27, 0.31, 0.15).t(0, 1.0, -0.48), boule(0.07).t(0, 0.98, -0.32), oeuf(0.10, 0.075, 0.06).t(0.13, 0.90, -0.375), oeuf(0.10, 0.075, 0.06).t(-0.13, 0.90, -0.375))
    m.piece(creuse(0.02, v, oeuf(0.095, 0.065, 0.12).t(0, 0.82, -0.33)), OCRE, None, pas=0.024, tris=620, gloss=0.35, metal=0.5)
    m.piece(uni(*[gelule(np.array([0.24 * np.cos(a), 1.02 + 0.28 * np.sin(a), -0.46]), np.array([0.37 * np.cos(a), 1.02 + 0.41 * np.sin(a), -0.45]), 0.055, 0.02) for a in np.linspace(-0.3, np.pi + 0.3, 11)]), OR, None, pas=0.02, tris=520, gloss=0.7, metal=0.9)
    for s in (1, -1):
        m.piece(boule(0.045).t(s * 0.10, 1.07, -0.335), '#2b2146', None, pas=0.015, tris=50, gloss=0.7)
    m.piece(tube([(0, 0.82, -0.32, 0.05), (0, 0.80, -0.12, 0.05), (0, 0.60, 0.04, 0.055), (0, 0.42, 0.08, 0.075)], 4), '#8fe6ff', None, pas=0.024, tris=220, gloss=1.0, lueur=0.6)
    return m


def meule():
    """Le moulin de lave des boulangers."""
    m = D('meule')
    m.piece(cylindre(0.66, 0.14, 0.04).t(0, 0.14, 0), '#d9b88a', None, pas=0.036, tris=260, gloss=0.08)
    m.piece(tourne([(0.42, 0.28), (0.44, 0.40), (0.20, 0.78), (0.44, 1.18), (0.45, 1.30), (0.36, 1.32), (0.16, 1.05), (0, 1.05)], 0.02).bosse(lambda p: np.cos(p[:, 0] * 31) * np.cos(p[:, 1] * 29) * np.cos(p[:, 2] * 31), 0.010), '#6d6788', None, pas=0.03, tris=760, gloss=0.15)
    m.piece(boite(0.13, 0.12, 0.13, 0.03).t(0.29, 0.79, 0) | boite(0.13, 0.12, 0.13, 0.03).t(-0.29, 0.79, 0), '#6d6788', None, pas=0.028, tris=140, gloss=0.15)
    m.piece(gelule((-1.05, 0.79, 0), (1.05, 0.79, 0), 0.06), '#c98a45', None, pas=0.026, tris=200, gloss=0.12)
    m.piece(fond(0.04, oeuf(0.30, 0.10, 0.30).t(0, 1.28, 0)), '#ffe08a', None, pas=0.028, tris=140, gloss=0.1)
    return m


def four():
    m = D('four')
    m.piece(bx(-1.0, 1.0, 0, 0.72, -0.85, 0.85, 0.05), '#e8b98a', None, pas=0.042, tris=260, gloss=0.08, teinte=bas_fonce(0.8))
    dome = oeuf(0.92, 0.88, 0.80).t(0, 0.70, -0.04) & plan([0, -1, 0], -0.6)
    b = lambda p: np.cos(p[:, 1] * 34) * 0.6 + np.cos(np.arctan2(p[:, 0], p[:, 2]) * 16) * 0.5
    m.piece(creuse(0.03, dome, oeuf(0.34, 0.34, 0.6).t(0, 0.80, 0.70)).bosse(b, 0.010), CUITE, None, pas=0.038, tris=900, gloss=0.08)
    m.piece((tore(0.37, 0.085).r(90).t(0, 0.80, 0.68)) & plan([0, -1, 0], -0.7), '#fff0d4', None, pas=0.03, tris=300, gloss=0.1)
    m.piece(oeuf(0.30, 0.27, 0.10).t(0, 0.82, 0.50), '#ff7a1c', None, pas=0.03, tris=200, gloss=0.1, lueur=1.0)
    m.piece(oeuf(0.19, 0.16, 0.08).t(0, 0.78, 0.56), '#ffe45c', None, pas=0.026, tris=140, gloss=0.1, lueur=1.0)
    m.piece(gelule((0.35, 1.3, -0.35), (0.35, 2.0, -0.35), 0.17, 0.15) | tore(0.165, 0.05).t(0.35, 2.02, -0.35), CUITE, None, pas=0.032, tris=320, gloss=0.08)
    return m


def cypres():
    m = D('cypres')
    m.piece(gelule((0, 0, 0), (0, 0.5, 0), 0.12, 0.10), '#8f5628', None, pas=0.026, tris=100, gloss=0.08)
    c = fond(0.10, oeuf(0.44, 0.62, 0.44).t(0, 0.95, 0), oeuf(0.40, 0.80, 0.40).t(0.02, 1.55, 0), oeuf(0.28, 0.80, 0.28).t(0, 2.35, 0))
    m.piece(c.bosse(lambda p: np.cos(np.arctan2(p[:, 0], p[:, 2]) * 7 + p[:, 1] * 6) * np.cos(p[:, 1] * 13), 0.05), VERT, None, pas=0.042, tris=900, gloss=0.12, teinte=lambda p, n, col: hexa('#14653f') + (hexa('#5fc24a') - hexa('#14653f')) * np.clip((p[:, 1] - 0.4) / 2.6, 0, 1)[:, None], souffle=lambda V: np.clip(V[:, 1] / 3, 0, 1) ** 2 * 0.45)
    return m


def brasero():
    m = D('brasero')
    m.piece(uni(*[tube([(0.26 * np.cos(a), 0, 0.26 * np.sin(a), 0.04), (0.10 * np.cos(a), 0.45, 0.10 * np.sin(a), 0.03), (0.22 * np.cos(a), 0.9, 0.22 * np.sin(a), 0.03)], 4) for a in np.arange(3) * 2.094 + 0.5]), '#b9772c', None, pas=0.02, tris=520, gloss=0.6, metal=0.9)
    m.piece(tourne([(0.12, 0.86), (0.32, 1.0), (0.36, 1.12), (0.29, 1.12), (0, 0.95)], 0.018), OR, None, pas=0.024, tris=400, gloss=0.8, metal=1)
    f = fond(0.09, boule(0.2).t(0, 1.2, 0), gelule((0, 1.25, 0), (0.03, 1.72, 0), 0.16, 0.02), gelule((0.1, 1.2, 0.04), (0.17, 1.5, 0.05), 0.09, 0.015), gelule((-0.1, 1.2, -0.03), (-0.15, 1.55, 0), 0.09, 0.015))
    m.piece(f, '#ff8a1c', None, pas=0.024, tris=300, gloss=0.2, lueur=1.0, teinte=lambda p, n, c: hexa('#ffe45c') + (hexa('#ff5a1c') - hexa('#ffe45c')) * np.clip((p[:, 1] - 1.12) / 0.5, 0, 1)[:, None], souffle=lambda V: np.clip((V[:, 1] - 1.1) / 0.6, 0, 1) * 0.6)
    return m


def arche():
    """L'arc de brique : façade de 5 mètres."""
    m = D('arche')
    a = bx(-2.45, 2.45, 0, 3.6, -0.55, 0.55, 0.05) - bx(-1.45, 1.45, -1, 1.7, -2, 2, 0.02) - cylindre(1.45, 2).r(90).t(0, 1.7, 0)
    m.piece(a, '#f0a070', None, pas=0.06, tris=900, gloss=0.06, teinte=lambda p, n, c: c * (0.86 + 0.14 * (np.cos(p[:, 1] * 26) > -0.6))[:, None])
    m.piece(uni(*[boite(0.16, 0.24, 0.62, 0.04).t(0, 1.72, 0).r(0, 0, t).t(0, 1.7, 0) for t in np.linspace(-82, 82, 11)]), '#fff0d4', None, pas=0.042, tris=700, gloss=0.08)
    m.piece(bx(-2.6, 2.6, 3.5, 3.78, -0.68, 0.68, 0.05), '#fff0d4', None, pas=0.05, tris=260, gloss=0.08)
    m.piece(bx(-2.5, -1.4, 0, 0.9, -0.60, 0.60, 0.04) | bx(1.4, 2.5, 0, 0.9, -0.60, 0.60, 0.04), ROUGE, None, pas=0.05, tris=300, gloss=0.12)
    m.piece(_tuiles(-2.5, 2.5, -0.75, 0.0, 3.82, 0.42, 14) | uni(*[gelule((x, 4.24, 0), (x, 3.82, 0.75), 0.165) for x in np.linspace(-2.5, 2.5, 14)]), CUITE, None, pas=0.05, tris=900, gloss=0.12)
    return m


def bord():
    """Bordure du sol, par demi-mètre."""
    m = D('bord')
    m.piece(bx(-0.245, 0.245, -0.3, 0.15, -0.11, 0.11, 0.05), '#ffe7bf', None, pas=0.024, tris=64, gloss=0.12)
    return m


def bord_lave():
    m = D('bord-lave')
    m.piece(bx(-0.245, 0.245, -0.3, 0.17, -0.12, 0.12, 0.06), '#a49cba', None, pas=0.024, tris=64, gloss=0.2)
    return m


def tesselle():
    """L'éclat d'émail que l'on ramasse."""
    m = Modele('tesselle', sol=False)
    m.piece(boite(0.15, 0.15, 0.15, 0.045), '#ffffff', None, pas=0.03, tris=108, gloss=0.75, lueur=0.1)
    return m


def podium():
    """Le socle de l'accueil."""
    m = D('podium')
    m.piece(tourne([(2.05, -0.5), (2.05, -0.1), (1.95, 0.0), (0, 0.0)], 0.03), '#ffe7bf', None, pas=0.045, tris=1200, gloss=0.12)
    m.piece(tore(2.02, 0.085).t(0, -0.12, 0), OR, None, pas=0.028, tris=2400, gloss=0.8, metal=1)
    m.piece(tourne([(2.5, -0.9), (2.5, -0.55), (2.4, -0.46), (0, -0.46)], 0.03), BLEU, None, pas=0.05, tris=1300, gloss=0.2)
    m.piece(uni(*[boite(0.16, 0.16, 0.05, 0.02).r(0, 0, 45).t(0, -0.70, 2.5).r(0, a) for a in np.arange(0, 360, 20)]), TURQ, None, pas=0.024, tris=1500, gloss=0.6)
    return m


def basalte():
    """Bord de rue : une pierre de lave."""
    m = D('basalte')
    m.piece(bx(-0.5, 0.5, 0, 0.36, -0.22, 0.22, 0.07).bosse(lambda p: np.cos(p[:, 0] * 9 + p[:, 2] * 13), 0.012), LAVE, None, pas=0.032, tris=220, gloss=0.2)
    return m


def liste():
    return {n: f for n, f in dict(palmier=palmier, buisson=buisson, maison=maison, loge=loge, colonne=colonne, amphore=amphore, caisse=caisse, etal=etal, cuve=cuve, tour=tour, navire=navire, muret=muret, borne=borne, cabestan=cabestan, herse=herse, pilier=pilier, insula=insula, fontaine=fontaine, meule=meule, four=four, cypres=cypres, brasero=brasero, arche=arche, basalte=basalte, bord=bord, tesselle=tesselle, podium=podium).items()} | {'colonne-rouge': colonne_rouge, 'bord-lave': bord_lave}
