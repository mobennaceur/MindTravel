"""Les trois héros."""

import numpy as np
from corps import *

ORANGE, TURQ, CREME, PRUNE, OR = '#ff8a1c', '#16b8ad', '#ffedcf', '#4a1f4d', '#ffc53a'


def zaya():
    m = Modele('zaya', degrade=(0.0, 1.5))
    peau, ombre = '#d98a55', '#b5653b'
    # tête
    crane = oeuf(0.455, 0.44, 0.44).t(0, 1.70, 0.0)
    joues = oeuf(0.375, 0.27, 0.345).t(0, 1.50, 0.055)
    menton = oeuf(0.13, 0.09, 0.11).t(0, 1.305, 0.235)
    tete = lisse(0.16, crane, joues, menton)
    visage = lisse(0.05, tete, oeuf(0.052, 0.042, 0.055).t(0, 1.525, 0.425), oeuf(0.03, 0.05, 0.035).t(0, 1.57, 0.415))
    oreille = creuse(0.03, oeuf(0.05, 0.095, 0.07).t(0.455, 1.58, -0.01), oeuf(0.03, 0.055, 0.04).t(0.50, 1.585, 0.02)).miroir()
    m.piece(lisse(0.03, visage, oreille), peau, 'head', pas=0.0155, tris=1500, gloss=0.16)
    yeux(m, tete, x=0.17, y=1.60, z=0.318, r=0.152, iris='#13b7a8', paupiere='#c07445', sourcil='#3a1630', ys=0.205, es=0.036)
    bouches(m, tete, y=1.392, l=0.125, biais=0.012)
    # trois points turquoise sous l'œil
    for s in (1, -1):
        for i, (dx, dy) in enumerate(((0.245, 1.425), (0.285, 1.455), (0.318, 1.492))):
            m.piece(pose(tete, rond(s * dx, dy, 0.0135), 0.007), '#1fd1c2', 'head', pas=0.007, tris=36, gloss=0.4, lueur=0.3)
    # cheveux : tresses plaquées
    base = (tete.gonfle(0.032) & plan([0, -0.62, 0.78], -1.02)) | (tete.gonfle(0.032) & plan([0, 0, 1], 0.02) & plan([0, -1, 0], -1.42))
    raies = lambda p: np.cos(np.arctan2(p[:, 0], 0.22 + np.maximum(p[:, 1] - 1.55, 0)) * 17)
    m.piece(base.bosse(raies, 0.011), '#4b1d3a', 'head', pas=0.0145, tris=1500, gloss=0.42)
    # mèche de tempe
    for s in (1, -1):
        m.piece(tube([(s * 0.43, 1.80, 0.13, 0.045), (s * 0.49, 1.62, 0.16, 0.05), (s * 0.475, 1.42, 0.17, 0.042), (s * 0.44, 1.30, 0.20, 0.018)], 4), '#4b1d3a', 'head', pas=0.013, tris=260, gloss=0.42)
        m.piece(tore(0.05, 0.016).t(s * 0.476, 1.44, 0.17), OR, 'head', pas=0.009, tris=130, gloss=0.6, metal=1)
    # chignon d'où partent les nattes
    m.piece(fond(0.04, oeuf(0.17, 0.15, 0.16).t(0, 2.10, -0.17), tore(0.135, 0.05).t(0, 2.05, -0.17)), '#5d2344', 'head', pas=0.014, tris=420, gloss=0.42)
    m.piece(tore(0.15, 0.036).r(-14).t(0, 2.115, -0.17), OR, 'head', pas=0.011, tris=300, gloss=0.7, metal=1)
    for k, x in enumerate((-0.17, 0.0, 0.17)):
        n = ['natte%d%d' % (k, i) for i in range(3)]
        y = 0.05 * (k == 1)
        P = [(x * 0.55, 2.17 + y, -0.22), (x * 1.5, 2.12 + y, -0.52), (x * 1.9, 1.80 + y, -0.68), (x * 2.0, 1.44 + y, -0.70)]
        m.os += [(n[0], 'head', *P[0]), (n[1], n[0], *P[1]), (n[2], n[1], *P[2])]
        def os_(p, P=np.array(P), n=n):
            d = np.stack([((p - q) ** 2).sum(1) for q in P[:3]], 1) ** 0.5
            L = np.stack([_long(p, P[i], P[i + 1]) for i in range(3)], 1)
            i = np.argmin(L, 1)
            u = np.stack([np.clip(((p - P[i]) @ (P[i + 1] - P[i])) / ((P[i + 1] - P[i]) @ (P[i + 1] - P[i])), 0, 1) for i in range(3)], 1)[np.arange(len(p)), i]
            j = np.where(u < 0.5, np.maximum(i - 1, 0), np.minimum(i + 1, 2))
            w = 1 - np.clip(0.5 - np.minimum(u, 1 - u) * 1.6, 0, 0.5)
            return [n[a] for a in i], [n[a] for a in j], w
        for q in range(3):
            a = q * 2.1 + k
            r = 0.055
            c = [(P[i][0] + r * np.cos(a) * (0.5 + 0.5 * (i > 0)), P[i][1] + r * np.sin(a) * 0.6, P[i][2] + r * np.sin(a) * 0.8, [0.055, 0.074, 0.066, 0.02][i]) for i in range(4)]
            bout = '#ff9a2e' if (q + k) % 2 else '#1cc7ba'
            def teinte(p, nn, col, y=y, bout=hexa(bout)):
                u = np.clip((1.80 + y - p[:, 1]) / 0.16, 0, 1) * (p[:, 2] < -0.45)
                return col * (1 - u[:, None]) + bout * u[:, None]
            bos = lambda p: np.cos(p[:, 1] * 62 + p[:, 2] * 40)
            m.piece(tube(c, 5).bosse(bos, 0.007), '#5d2344', os_, pas=0.0165, tris=560, gloss=0.42, teinte=teinte)
        m.piece(tore(0.088, 0.02).r(28).t(P[2][0] * 0.97, 1.86 + y, -0.665), OR, n[1], pas=0.012, tris=190, gloss=0.7, metal=1)
    # lunettes de voyage
    for s in (1, -1):
        c = (s * 0.158, 1.965, 0.335)
        m.piece((tore(0.115, 0.03).r(90) | cylindre(0.112, 0.03, 0.01).r(90).t(0, 0, -0.03)).r(-30, s * 17).t(*c), '#d99a2b', 'head', pas=0.011, tris=420, gloss=0.75, metal=1)
        m.piece(oeuf(0.10, 0.10, 0.045).r(-30, s * 17).t(*c), '#29d3d6', 'head', pas=0.012, tris=200, gloss=1.0, lueur=0.25)
    m.piece(gelule((-0.05, 1.965, 0.375), (0.05, 1.965, 0.375), 0.024), '#d99a2b', 'head', pas=0.011, tris=90, gloss=0.7, metal=1)
    m.piece(tete.gonfle(0.05).coque(0.013) & boite(0.6, 0.042, 0.6).r(9).t(0, 1.90, 0.0) & plan([0, 0, 1], 0.40), '#7a3b1e', 'head', pas=0.013, tris=420, gloss=0.2)
    # tronc : tunique crème, veste orange ouverte
    buste = lisse(0.12, oeuf(0.205, 0.22, 0.165).t(0, 0.98, 0.0), oeuf(0.165, 0.17, 0.14).t(0, 0.74, 0.0), oeuf(0.20, 0.13, 0.165).t(0, 0.57, 0))
    m.piece(lisse(0.05, buste, gelule((0, 1.10, 0), (0, 1.28, 0.01), 0.085, 0.09)), CREME, TRONC, pas=0.0155, tris=800, gloss=0.08)
    ouverture = extrude([(-0.055, 1.3), (0.055, 1.3), (0.15, 0.62), (-0.15, 0.62)], 0.4).t(0, 0, 0.42)
    veste = (buste.gonfle(0.04) & plan([0, -1, 0], -0.70) & plan([0, 1, 0], 1.17)) - ouverture
    m.piece(veste, ORANGE, TRONC, pas=0.0135, tris=950, gloss=0.16)
    m.piece((buste.gonfle(0.052) & boite(0.4, 0.024, 0.4, 0.01).t(0, 0.715, 0)) - ouverture, CREME, TRONC, pas=0.011, tris=420, gloss=0.1)
    for s in (1, -1):
        m.piece(tube([(s * 0.062, 1.18, 0.125, 0.026), (s * 0.085, 1.0, 0.195, 0.027), (s * 0.115, 0.85, 0.18, 0.025), (s * 0.14, 0.72, 0.15, 0.02)], 4), CREME, TRONC, pas=0.012, tris=260, gloss=0.1)
    # médaillon de tesselles
    m.piece(cylindre(0.062, 0.02, 0.01).r(80).t(0, 0.965, 0.18), OR, 'chest', pas=0.009, tris=180, gloss=0.7, metal=1)
    m.piece(boite(0.03, 0.03, 0.012, 0.006).r(-10, 0, 45).t(0, 0.968, 0.197), TURQ, 'chest', pas=0.007, tris=60, gloss=0.9, lueur=0.35)
    # écharpe turquoise, deux pans qui volent
    m.piece(fond(0.05, tore(0.155, 0.068).e(1, 0.85, 0.95).r(-8).t(0, 1.225, 0.02), tore(0.135, 0.05).r(6, 0, 8).t(0, 1.285, 0.015)), TURQ, 'chest', pas=0.0145, tris=800, gloss=0.1)
    for k, (x, l) in enumerate(((-0.07, 0.0), (0.09, -0.08))):
        n = ['pan%d%d' % (k, i) for i in range(3)]
        P = np.array([(x, 1.22, -0.14), (x * 1.5, 1.10 + l, -0.36), (x * 1.9, 0.90 + l, -0.52), (x * 2.2, 0.62 + l, -0.60)])
        m.os += [(n[0], 'chest', *P[0]), (n[1], n[0], *P[1]), (n[2], n[1], *P[2])]
        q = tube([(*P[0], 0.05), (*P[1], 0.062), (*P[2], 0.07), (*P[3], 0.075)], 4)
        plat = S(lambda p, q=q, P=P: q.f((p - [P[1][0], 0, 0]).astype(np.float32) * np.array([0.62, 1, 1], np.float32) + np.array([P[1][0], 0, 0], np.float32)), q.lo - 0.06, q.hi + 0.06)
        fin = plat & plan([0, 0.62, 0.78], 0.62 * (0.95 + l) + 0.78 * -0.36, 9)
        m.piece(plat, TURQ, _suite(P, n), pas=0.017, tris=420, gloss=0.1, teinte=lambda p, nn, c, l=l: np.where(((p[:, 1] < 0.78 + l) & (p[:, 1] > 0.70 + l))[:, None], hexa(CREME), c))
    # ceinture, boucle, sacoches, jupe à pans
    m.piece(buste.gonfle(0.034) & boite(0.5, 0.047, 0.5, 0.012).t(0, 0.60, 0), '#6b321a', 'hips', pas=0.013, tris=420, gloss=0.25)
    m.piece(cylindre(0.07, 0.03, 0.012).r(90).t(0, 0.60, 0.195), OR, 'hips', pas=0.01, tris=220, gloss=0.7, metal=1)
    for s in (1, -1):
        m.piece(boite(0.06, 0.062, 0.04, 0.022).r(0, s * 52).t(s * 0.215, 0.56, 0.09), '#8a4522', 'hips', pas=0.0125, tris=200, gloss=0.22)
        m.piece(boule(0.016).t(s * 0.245, 0.565, 0.118), OR, 'hips', pas=0.008, tris=40, gloss=0.7, metal=1)
    jupe = (tourne([(0.17, 0.60), (0.295, 0.375), (0.27, 0.365), (0.0, 0.52)], 0.012)).bosse(lambda p: np.cos(np.arctan2(p[:, 0], p[:, 2]) * 11), 0.016)
    m.piece(jupe - boule(0.1).e(1, 1.3, 1).t(0, 0.37, 0.27), PRUNE, 'hips', pas=0.0145, tris=700, gloss=0.1, teinte=lambda p, nn, c: np.where((p[:, 1] < 0.425)[:, None], hexa('#ffb43a'), c))
    def cote(c, s):
        a = np.array([s, 0, 0.0])
        man = lisse(0.05, oeuf(0.125, 0.112, 0.112).t(s * 0.245, 1.115, 0), gelule((s * 0.26, 1.107, 0), (s * 0.44, 1.107, 0), 0.092, 0.098))
        m.piece(man, ORANGE, bras_os(c), pas=0.0145, tris=560, gloss=0.16)
        m.piece(tore(0.09, 0.034).r(0, 0, 90).t(s * 0.455, 1.107, 0), CREME, 'lowerarm.' + c, pas=0.0125, tris=260, gloss=0.1)
        m.piece(gelule((s * 0.42, 1.107, 0), (s * 0.75, 1.107, 0), 0.064, 0.058), peau, bras_os(c), pas=0.0135, tris=330, gloss=0.16)
        m.piece(gelule((s * 0.585, 1.107, 0), (s * 0.72, 1.107, 0), 0.072, 0.078) .bosse(lambda p: np.cos(p[:, 0] * 95), 0.006), '#7a3b1e', 'lowerarm.' + c, pas=0.012, tris=420, gloss=0.2)
        poing(m, c, s, '#8a4522', 1.12, 0.22, None)
        X = s * X_JAMBE
        m.piece(gelule((X, 0.52, 0), (X, 0.26, 0.004), 0.096, 0.082), '#3b2b63', jambe_os(c), pas=0.0145, tris=330, gloss=0.1)
        tige = lisse(0.05, gelule((X, 0.27, 0.0), (X, 0.13, -0.005), 0.105, 0.112), oeuf(0.125, 0.10, 0.205).t(X, 0.085, 0.075)) & plan([0, -1, 0], -0.035)
        m.piece(tige, '#a24a1d', _pied(c), pas=0.014, tris=600, gloss=0.3)
        m.piece(tore(0.108, 0.036).t(X, 0.285, 0), CREME, 'lowerleg.' + c, pas=0.0125, tris=300, gloss=0.08)
        m.piece((oeuf(0.137, 0.12, 0.218).t(X, 0.07, 0.075)) & boite(0.4, 0.024, 0.5, 0.008).t(X, 0.026, 0), TURQ, _pied(c), pas=0.012, tris=240, gloss=0.25)
        m.piece(boite(0.022, 0.02, 0.09, 0.012).r(-38).t(X, 0.19, 0.115), OR, _pied(c), pas=0.01, tris=90, gloss=0.6, metal=1)
    deux(cote)
    return m


def _long(p, a, b):
    a, b = np.array(a), np.array(b)
    h = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.sqrt(((p - a - h[:, None] * (b - a)) ** 2).sum(1))


def _suite(P, n):
    """Partage une forme souple entre les os d'une chaîne."""
    P = np.array(P, float)
    k = len(n)
    def f(p):
        L = np.stack([_long(p, P[i], P[i + 1]) for i in range(k)], 1)
        i = np.argmin(L, 1)
        u = np.stack([np.clip(((p - P[a]) @ (P[a + 1] - P[a])) / ((P[a + 1] - P[a]) @ (P[a + 1] - P[a])), 0, 1) for a in range(k)], 1)[np.arange(len(p)), i]
        j = np.where(u < 0.5, np.maximum(i - 1, 0), np.minimum(i + 1, k - 1))
        w = 1 - np.clip(0.5 - np.minimum(u, 1 - u) * 1.4, 0, 0.5)
        return [n[a] for a in i], [n[a] for a in j], w
    return f


def _pied(c):
    return chaine((0, 0, 1), ['foot.' + c, 'toes.' + c], [0.105], 0.05)


def marteline():
    """Le marteau du mosaïste, en géant. Repère de la main : le manche suit y."""
    m = Modele('marteline', sol=False)
    m.piece(gelule((0, -0.42, 0), (0, 0.98, 0), 0.036, 0.042).bosse(lambda p: np.cos(p[:, 1] * 34), 0.003), '#8a4522', None, pas=0.013, tris=360, gloss=0.25)
    m.piece(fond(0.02, gelule((0, -0.40, 0), (0, -0.46, 0), 0.055), tore(0.045, 0.016).t(0, -0.33, 0)), OR, None, pas=0.011, tris=240, gloss=0.7, metal=1)
    for y in (-0.18, -0.1, -0.02, 0.06, 0.14):
        m.piece(tore(0.04, 0.017).r(8).t(0, y, 0), TURQ, None, pas=0.01, tris=130, gloss=0.15)
    fer = extrude([(-0.52, 0.60), (-0.46, 0.94), (-0.2, 0.985), (0.2, 0.985), (0.40, 0.93), (0.40, 0.67), (0.2, 0.615), (-0.2, 0.615)], 0.115, 0.022)
    coin = S(lambda p: fer.f(p) + np.clip(-p[:, 0] - 0.16, 0, 1) * 0.36 * 0 , fer.lo, fer.hi)
    lame = croise(0.02, fer, (plan([-0.33, 0, 1], 0.175) & plan([-0.33, 0, -1], 0.175)))
    m.piece(lame, '#aeb9cf', None, pas=0.0135, tris=700, gloss=0.6, metal=0.85)
    m.piece(boite(0.13, 0.215, 0.155, 0.035).t(0, 0.80, 0), OR, None, pas=0.0135, tris=360, gloss=0.65, metal=1)
    m.piece(boite(0.045, 0.23, 0.165, 0.02).t(0.36, 0.80, 0), '#8391b4', None, pas=0.0125, tris=260, gloss=0.6, metal=0.9)
    for i in range(3):
        for j in range(3):
            c = [TURQ, '#ff7a1c', '#fff1d0', '#2459c7'][(i + 2 * j) % 4]
            for z in (1, -1):
                m.piece(boite(0.031, 0.031, 0.014, 0.008).t((i - 1) * 0.072, 0.80 + (j - 1) * 0.105 * 0.72, z * 0.156), c, None, pas=0.009, tris=44, gloss=0.9, lueur=0.35)
    return m


POURPRE, NOIR = '#8e2a9e', '#231a38'


def jambes(m, peau, g=1.0, chausse=None, semelle='#5a2c18', laniere=None):
    """Jambes nues en sandales, ou chaussées."""
    def cote(c, s):
        X = s * X_JAMBE
        m.piece(fond(0.04, gelule((X, 0.52, 0), (X, 0.27, 0.0), 0.10 * g, 0.082 * g), oeuf(0.092 * g, 0.12, 0.10 * g).t(X, 0.235, -0.015), gelule((X, 0.2, -0.01), (X, 0.10, -0.01), 0.07 * g)), peau, jambe_os(c), pas=0.0145, tris=420, gloss=0.16)
        pied = lisse(0.05, oeuf(0.10 * g, 0.075, 0.175 * g).t(X, 0.085, 0.07), oeuf(0.085 * g, 0.08, 0.09).t(X, 0.10, -0.03), *[boule(0.036 * g).t(X + s * d * g, 0.066, 0.215 * g - abs(d) * 0.35) for d in (-0.06, -0.02, 0.025, 0.066)])
        m.piece(pied & plan([0, -1, 0], -0.03), chausse or peau, _pied(c), pas=0.013, tris=460, gloss=0.16)
        m.piece(oeuf(0.128 * g, 0.12, 0.215 * g).t(X, 0.055, 0.065) & boite(0.4, 0.023, 0.5, 0.008).t(X, 0.026, 0), semelle, _pied(c), pas=0.012, tris=220, gloss=0.2)
        if laniere:
            for z, r in ((0.13, 0.0), (0.05, 0.0)):
                m.piece(pied.gonfle(0.014).coque(0.009) & boite(0.4, 0.4, 0.021, 0.006).r(18).t(X, 0.12, z), laniere, _pied(c), pas=0.0115, tris=200, gloss=0.25)
            for y in (0.17, 0.225):
                m.piece(tore(0.084 * g, 0.018).t(X, y, -0.012), laniere, 'lowerleg.' + c, pas=0.011, tris=180, gloss=0.25)
    deux(cote)


def himil():
    m = Modele('himil', degrade=(0.0, 1.5))
    peau = '#b86d3f'
    crane = oeuf(0.44, 0.41, 0.42).t(0, 1.68, 0.0)
    machoire = oeuf(0.41, 0.29, 0.37).t(0, 1.46, 0.045)
    tete = lisse(0.12, crane, machoire)
    nez = fond(0.03, oeuf(0.078, 0.062, 0.085).t(0, 1.535, 0.42), oeuf(0.045, 0.10, 0.05).t(0, 1.61, 0.405), boule(0.042).t(0.055, 1.52, 0.40), boule(0.042).t(-0.055, 1.52, 0.40))
    arcade = tube([(-0.27, 1.735, 0.31, 0.05), (0, 1.745, 0.395, 0.055), (0.27, 1.735, 0.31, 0.05)], 4)
    oreille = creuse(0.03, oeuf(0.055, 0.10, 0.07).t(0.445, 1.57, -0.01), oeuf(0.03, 0.055, 0.04).t(0.49, 1.575, 0.02)).miroir()
    m.piece(fond(0.05, tete, nez, arcade, oreille), peau, 'head', pas=0.0155, tris=1700, gloss=0.2)
    yeux(m, tete, x=0.16, y=1.625, z=0.318, r=0.122, iris='#ffb21c', paupiere='#94542e', cils=False, sourcil=NOIR, ys=0.15, es=0.052, ls=0.22, monte=0.012, zs=0.012)
    bouches(m, tete.gonfle(0.075), y=1.372, l=0.105)
    # moustache et barbe tressée
    mous = tube([(-0.36, 1.43, 0.33, 0.022), (-0.26, 1.385, 0.43, 0.05), (-0.09, 1.462, 0.475, 0.066), (0, 1.468, 0.475, 0.05), (0.09, 1.462, 0.475, 0.066), (0.26, 1.385, 0.43, 0.05), (0.36, 1.43, 0.33, 0.022)], 5)
    poil = lambda p: np.cos(p[:, 0] * 70 + p[:, 1] * 22)
    m.piece(mous.bosse(poil, 0.007), NOIR, 'head', pas=0.013, tris=620, gloss=0.4)
    collier = (tete.gonfle(0.06) & plan([0, 1, -0.32], 1.40) & plan([0, 0, -1], 0.06)) - oeuf(0.13, 0.085, 0.3).t(0, 1.372, 0.42)
    m.piece(collier.bosse(lambda p: np.cos(p[:, 0] * 60), 0.010), NOIR, 'head', pas=0.0145, tris=1000, gloss=0.4)
    P = [(0, 1.22, 0.36), (0, 1.02, 0.42), (0, 0.84, 0.40)]
    m.os += [('barbe0', 'head', *P[0]), ('barbe1', 'barbe0', *P[1])]
    bos = lambda p: np.cos(p[:, 1] * 58)
    for x, l in ((0, 0.0), (-0.15, 0.09), (0.15, 0.09)):
        t = tube([(x * 0.9, 1.24, 0.35 - abs(x) * 0.3, 0.095 - abs(x) * 0.12), (x * 1.15, 1.10, 0.40 - abs(x) * 0.3, 0.085 - abs(x) * 0.1), (x * 1.2, 0.98 + l, 0.41 - abs(x) * 0.3, 0.07 - abs(x) * 0.08), (x * 1.2, 0.86 + l, 0.39 - abs(x) * 0.3, 0.02)], 5)
        m.piece(t.bosse(bos, 0.009), NOIR, _suite([P[0], P[1], P[2]], ['barbe0', 'barbe1']), pas=0.014, tris=480, gloss=0.4)
        m.piece(tore(0.078 - abs(x) * 0.12, 0.02).t(x * 1.2, 0.965 + l, 0.41 - abs(x) * 0.3), OR, 'barbe1', pas=0.0105, tris=220, gloss=0.75, metal=1)
    # bandana pourpre
    ban = (tete.gonfle(0.035) & plan([0, -0.93, 0.36], -1.555)).bosse(lambda p: np.cos(np.arctan2(p[:, 0], p[:, 2] + 0.5) * 16 + p[:, 1] * 9), 0.008)
    m.piece(ban, POURPRE, 'head', pas=0.0145, tris=900, gloss=0.14)
    pois = uni(*[gelule(np.array([0, 1.62, 0]) + 0.40 * d, np.array([0, 1.62, 0]) + 0.60 * d, 0.032) for d in [np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)]) for b, k in ((0.62, 9), (1.02, 6), (1.42, 2)) for a in np.arange(k) * 2 * np.pi / k + b]])
    m.piece(ban.coque(0.008) & pois, '#ffd9f5', 'head', pas=0.0115, tris=420, gloss=0.14)
    m.piece(tete.gonfle(0.048).coque(0.022) & boite(0.6, 0.038, 0.6, 0.015).r(-21).t(0, 1.80, 0.02), '#6c1d7c', 'head', pas=0.013, tris=700, gloss=0.14)
    P = np.array([(0.05, 1.68, -0.45), (0.12, 1.55, -0.60), (0.17, 1.34, -0.66)])
    m.os += [('noeud0', 'head', *P[0]), ('noeud1', 'noeud0', *P[1])]
    m.piece(boule(0.075).e(1, 0.8, 0.8).t(0, 1.70, -0.45), POURPRE, 'head', pas=0.013, tris=160, gloss=0.14)
    for s in (0.1, 1.0):
        q = P * [1, 1, 1] + [[0, 0, 0], [-0.17 * (1 - s), 0.03, 0], [-0.28 * (1 - s), 0.05, 0]]
        m.piece(tube([(*q[0], 0.04), (*q[1], 0.058), (*q[2], 0.05)], 6), POURPRE, _suite(P, ['noeud0', 'noeud1']), pas=0.0145, tris=300, gloss=0.14)
    for s in (1, -1):
        m.piece(tore(0.072, 0.017).r(90, 20 * s).t(s * 0.485, 1.42, 0.0), OR, 'head', pas=0.01, tris=220, gloss=0.8, metal=1)
    # tronc puissant
    corps = fond(0.10, oeuf(0.345, 0.25, 0.25).t(0, 1.0, -0.005), oeuf(0.315, 0.25, 0.262).t(0, 0.74, 0.015), oeuf(0.27, 0.14, 0.22).t(0, 0.55, 0), gelule((-0.2, 1.17, -0.02), (0.2, 1.17, -0.02), 0.10), gelule((0, 1.15, 0), (0, 1.3, 0.02), 0.15))
    pecs = lisse(0.03, oeuf(0.165, 0.125, 0.10).t(0.145, 1.035, 0.17), oeuf(0.165, 0.125, 0.10).t(-0.145, 1.035, 0.17))
    m.piece(fond(0.035, corps, pecs), peau, TRONC, pas=0.017, tris=1300, gloss=0.2)
    drape = corps.gonfle(0.035) & plan([0.62, 0.76, 0], 0.735) if False else corps.gonfle(0.038) & plan([-0.70, 0.71, 0], 0.715)
    m.piece(drape.bosse(lambda p: np.cos((p[:, 0] * 0.71 + p[:, 1] * 0.7) * 38), 0.009), POURPRE, TRONC, pas=0.0155, tris=1100, gloss=0.14)
    m.piece(corps.gonfle(0.053).coque(0.022) & boite(1, 0.026, 1).r(0, 0, 44.6).t(0, 1.007, 0), OR, TRONC, pas=0.0125, tris=560, gloss=0.5, metal=0.8)
    m.piece(tore(0.24, 0.0375).e(1, 0.9, 0.86).r(12).t(0, 1.19, 0.03), OR, 'chest', pas=0.013, tris=420, gloss=0.8, metal=1)
    m.piece(corps.gonfle(0.045) & boite(0.6, 0.062, 0.6, 0.015).t(0, 0.56, 0), '#6b321a', 'hips', pas=0.0145, tris=560, gloss=0.3)
    m.piece(cylindre(0.105, 0.04, 0.016).r(90).t(0, 0.565, 0.29), OR, 'hips', pas=0.011, tris=320, gloss=0.8, metal=1)
    m.piece(fond(0.012, *[gelule((0.062 * np.cos(a), 0.565 + 0.062 * np.sin(a), 0.325), (0.02 * np.cos(a), 0.565 + 0.02 * np.sin(a), 0.33), 0.012) for a in np.arange(8) * np.pi / 4], boule(0.03).t(0, 0.565, 0.322)), '#ff7a1c', 'hips', pas=0.009, tris=300, gloss=0.7, lueur=0.2)
    kilt = tourne([(0.26, 0.56), (0.36, 0.30), (0.335, 0.29), (0.0, 0.50)], 0.013).e(1, 1, 0.88).bosse(lambda p: np.cos(np.arctan2(p[:, 0], p[:, 2]) * 13), 0.016)
    m.piece(kilt, POURPRE, 'hips', pas=0.016, tris=900, gloss=0.14, teinte=lambda p, n, c: np.where((p[:, 1] < 0.352)[:, None], hexa(OR), c))
    def cote(c, s):
        ep = lisse(0.05, oeuf(0.15, 0.145, 0.145).t(s * 0.30, 1.12, 0), gelule((s * 0.32, 1.107, 0), (s * 0.45, 1.107, 0), 0.118, 0.105), gelule((s * 0.45, 1.107, 0), (s * 0.74, 1.107, 0), 0.10, 0.082), oeuf(0.13, 0.115, 0.11).t(s * 0.56, 1.107, 0))
        m.piece(ep, peau, bras_os(c), pas=0.0165, tris=780, gloss=0.2)
        m.piece(tore(0.122, 0.022).r(0, 0, 90).t(s * 0.395, 1.107, 0), OR, 'upperarm.' + c, pas=0.012, tris=300, gloss=0.75, metal=1)
        m.piece(gelule((s * 0.60, 1.107, 0), (s * 0.735, 1.107, 0), 0.108, 0.105) & boite(0.075, 0.3, 0.3, 0.02).t(s * 0.668, 1.107, 0), '#6b321a', 'lowerarm.' + c, pas=0.0135, tris=360, gloss=0.3)
        for x in (0.605, 0.732):
            m.piece(tore(0.108, 0.018).r(0, 0, 90).t(s * x, 1.107, 0), OR, 'lowerarm.' + c, pas=0.0115, tris=260, gloss=0.75, metal=1)
        # vagues tatouées
        for k in range(3):
            m.piece(ep.coque(0.006) & S(lambda p, k=k: np.abs(p[:, 0] * s - 0.485 - k * 0.032 - 0.012 * np.sin(np.arctan2(p[:, 1] - 1.107, p[:, 2]) * 7)) - 0.0065, ep.lo, ep.hi), '#1fb8c9', 'lowerarm.' + c, pas=0.0085, tris=380, gloss=0.2)
        poing(m, c, s, peau, 1.38, 0.2)
    deux(cote)
    jambes(m, peau, 1.12, laniere='#6b321a')
    return m


def ancre():
    """L'ancre de bronze. Repère de la main : le manche suit y, les pattes sont en haut."""
    m = Modele('ancre', sol=False)
    B = '#e0913a'
    m.piece(gelule((0, -0.40, 0), (0, 1.02, 0), 0.052, 0.07), B, None, pas=0.0145, tris=360, gloss=0.6, metal=0.95)
    m.piece(tube([(-0.60, 0.60, 0, 0.022), (-0.56, 0.86, 0, 0.066), (-0.32, 1.08, 0, 0.082), (0, 1.15, 0, 0.09), (0.32, 1.08, 0, 0.082), (0.56, 0.86, 0, 0.066), (0.60, 0.60, 0, 0.022)], 5), B, None, pas=0.0155, tris=700, gloss=0.6, metal=0.95)
    for s in (1, -1):
        m.piece(extrude([(s * 0.40, 0.70), (s * 0.60, 0.50), (s * 0.70, 0.80), (s * 0.55, 0.86)], 0.03, 0.02), B, None, pas=0.0135, tris=220, gloss=0.6, metal=0.95)
    m.piece(gelule((-0.30, 0.0, 0), (0.30, 0.0, 0), 0.05), '#7a3b1e', None, pas=0.0145, tris=240, gloss=0.25)
    for s in (1, -1):
        m.piece(boule(0.07).t(s * 0.31, 0.0, 0), OR, None, pas=0.013, tris=160, gloss=0.8, metal=1)
    m.piece(tore(0.10, 0.032).r(90).t(0, -0.50, 0), B, None, pas=0.0125, tris=300, gloss=0.7, metal=1)
    for y in np.arange(-0.32, 0.5, 0.074):
        if abs(y) > 0.06:
            m.piece(tore(0.058, 0.026).r(9).t(0, y, 0), '#ffe2ae', None, pas=0.012, tris=130, gloss=0.08)
    m.piece(cylindre(0.10, 0.035, 0.012).r(90).t(0, 1.12, 0.07), TURQ, None, pas=0.011, tris=200, gloss=0.95, lueur=0.3)
    return m


def modeste():
    m = Modele('modeste', degrade=(0.0, 1.5))
    peau, roux = '#f4b084', '#d9561d'
    crane = oeuf(0.425, 0.41, 0.41).t(0, 1.69, 0.0)
    joues = lisse(0.10, oeuf(0.435, 0.27, 0.36).t(0, 1.48, 0.03), oeuf(0.17, 0.15, 0.15).t(0.235, 1.475, 0.245), oeuf(0.17, 0.15, 0.15).t(-0.235, 1.475, 0.245))
    tete = lisse(0.13, crane, joues)
    m.piece(fond(0.045, tete, oeuf(0.30, 0.10, 0.22).t(0, 1.265, 0.06), creuse(0.03, oeuf(0.055, 0.10, 0.075).t(0.44, 1.56, -0.02), oeuf(0.03, 0.055, 0.04).t(0.485, 1.565, 0.012)).miroir()), peau, 'head', pas=0.016, tris=1500, gloss=0.2, teinte=lambda p, n, c: c + (hexa('#ff7a62') - c) * np.clip(1 - np.sqrt((np.abs(p[:, 0]) - 0.265) ** 2 + (p[:, 1] - 1.475) ** 2) / 0.12, 0, 1)[:, None] * (p[:, 2] > 0.1)[:, None] * 0.75)
    m.piece(fond(0.03, oeuf(0.105, 0.092, 0.10).t(0, 1.53, 0.43), boule(0.05).t(0.07, 1.51, 0.40), boule(0.05).t(-0.07, 1.51, 0.40)), '#f58b66', 'head', pas=0.0135, tris=360, gloss=0.35)
    yeux(m, tete, x=0.155, y=1.65, z=0.303, r=0.118, iris='#3f9b3a', paupiere='#dd9468', cils=False, sourcil=roux, ys=0.165, es=0.05, ls=0.20, monte=0.03)
    bouches(m, tete.gonfle(0.02), y=1.345, l=0.12)
    mous = tube([(-0.41, 1.57, 0.31, 0.018), (-0.37, 1.47, 0.40, 0.04), (-0.24, 1.415, 0.455, 0.062), (-0.08, 1.452, 0.485, 0.066), (0, 1.462, 0.485, 0.045), (0.08, 1.452, 0.485, 0.066), (0.24, 1.415, 0.455, 0.062), (0.37, 1.47, 0.40, 0.04), (0.41, 1.57, 0.31, 0.018)], 5)
    m.piece(mous.bosse(lambda p: np.cos(np.abs(p[:, 0]) * 66 + p[:, 1] * 30), 0.007), roux, 'head', pas=0.013, tris=800, gloss=0.38)
    cote_ = tete.gonfle(0.03) & plan([0, 0, 1], -0.02) & plan([0, -1, 0], -1.40) & plan([0, 1, 0], 1.86)
    m.piece(cote_.bosse(lambda p: np.cos(p[:, 1] * 46 + np.cos(p[:, 0] * 20)), 0.013), roux, 'head', pas=0.0155, tris=700, gloss=0.3)
    for s in (1, -1):
        m.piece(fond(0.03, boule(0.085).t(s * 0.43, 1.64, 0.07), boule(0.08).t(s * 0.45, 1.53, 0.04), boule(0.07).t(s * 0.41, 1.74, 0.05)), roux, 'head', pas=0.014, tris=260, gloss=0.3)
    # bonnet de feutre
    m.os.append(('bonnet', 'head', 0, 2.05, -0.02))
    m.piece(fond(0.06, oeuf(0.37, 0.24, 0.36).t(0, 2.0, -0.02), oeuf(0.25, 0.2, 0.24).t(0.05, 2.18, -0.05)).bosse(lambda p: np.cos(p[:, 0] * 13 + p[:, 2] * 9), 0.01) & plan([0, -1, 0], -1.93), '#fff4e0', 'bonnet', pas=0.017, tris=700, gloss=0.05)
    m.piece(tore(0.355, 0.062).e(1, 1, 0.98).t(0, 1.945, -0.01), '#e23b32', 'head', pas=0.0155, tris=620, gloss=0.12)
    # ventre
    corps = fond(0.12, oeuf(0.40, 0.33, 0.37).t(0, 0.77, 0.03), oeuf(0.31, 0.22, 0.25).t(0, 1.05, 0.0), oeuf(0.28, 0.13, 0.24).t(0, 0.53, 0), gelule((-0.16, 1.15, 0), (0.16, 1.15, 0), 0.10))
    m.piece(lisse(0.04, corps, tourne([(0.30, 0.56), (0.385, 0.335), (0.35, 0.325), (0, 0.5)], 0.014).e(1, 1, 0.93).bosse(lambda p: np.cos(np.arctan2(p[:, 0], p[:, 2]) * 10), 0.012)), '#fff1d8', TRONC, pas=0.0175, tris=1300, gloss=0.06)
    tab = corps.gonfle(0.028) & extrude([(-0.17, 1.10), (0.17, 1.10), (0.20, 0.92), (0.33, 0.84), (0.33, 0.40), (-0.33, 0.40), (-0.33, 0.84), (-0.20, 0.92)], 1).t(0, 0, 1.06)
    bas = tourne([(0.31, 0.56), (0.405, 0.355), (0.37, 0.345), (0, 0.5)], 0.016).e(1, 1, 0.93) & boite(0.27, 0.4, 0.5).t(0, 0.5, 0.52)
    m.piece(lisse(0.03, tab, bas), '#e23b32', TRONC, pas=0.0155, tris=1000, gloss=0.12)
    m.piece(corps.gonfle(0.04) & extrude(rond(0, 0.80, 0.12), 1).t(0, 0, 1.1), '#ffd45c', TRONC, pas=0.013, tris=300, gloss=0.12)
    for a in np.arange(8) * np.pi / 4:
        d = np.array([np.cos(a), np.sin(a)])
        m.piece(corps.gonfle(0.047) & extrude([d * 0.02 + [0, 0.8] + d[::-1] * [-0.012, 0.012], d * 0.105 + [0, 0.8] + d[::-1] * [-0.016, 0.016], d * 0.105 + [0, 0.8] - d[::-1] * [-0.016, 0.016], d * 0.02 + [0, 0.8] - d[::-1] * [-0.012, 0.012]], 1).t(0, 0, 1.1), '#c4681c', TRONC, pas=0.0105, tris=80, gloss=0.12)
    for s in (1, -1):
        m.piece(tube([(s * 0.13, 1.08, 0.25, 0.026), (s * 0.17, 1.20, 0.12, 0.026), (s * 0.16, 1.24, -0.02, 0.026), (s * 0.12, 1.12, -0.19, 0.026)], 4), '#b32822', 'chest', pas=0.0125, tris=240, gloss=0.12)
    m.piece(corps.gonfle(0.045) & boite(0.6, 0.026, 0.6, 0.01).t(0, 0.575, 0), '#c99655', 'hips', pas=0.0125, tris=520, gloss=0.1)
    m.piece(fond(0.06, tore(0.17, 0.062).e(1, 0.8, 0.95).r(-6).t(0, 1.235, 0.02), oeuf(0.075, 0.06, 0.05).t(0.03, 1.19, 0.205)), '#ffb52e', 'chest', pas=0.0155, tris=560, gloss=0.1)
    def cote(c, s):
        m.piece(lisse(0.05, oeuf(0.135, 0.125, 0.125).t(s * 0.275, 1.115, 0), gelule((s * 0.28, 1.107, 0), (s * 0.42, 1.107, 0), 0.115, 0.122)), '#fff1d8', bras_os(c), pas=0.0155, tris=480, gloss=0.06)
        m.piece(tore(0.108, 0.034).r(0, 0, 90).t(s * 0.44, 1.107, 0), '#e23b32', bras_os(c), pas=0.0135, tris=300, gloss=0.1)
        m.piece(lisse(0.04, gelule((s * 0.42, 1.107, 0), (s * 0.75, 1.107, 0), 0.085, 0.072), oeuf(0.11, 0.095, 0.095).t(s * 0.55, 1.107, 0)), peau, bras_os(c), pas=0.0155, tris=420, gloss=0.2)
        poing(m, c, s, peau, 1.25, 0.2, '#fff1d8' if c == 'r' else None)
    deux(cote)
    jambes(m, peau, 1.05, semelle='#7a3b1e', laniere='#8a4522')
    return m


def pelle():
    """La pelle à pain, et son pain de Pompéi : rond, fendu en huit."""
    m = Modele('pelle', sol=False)
    m.piece(gelule((0, -0.55, 0), (0, 0.82, 0), 0.036, 0.04), '#b06a2c', None, pas=0.0135, tris=320, gloss=0.2)
    m.piece(boule(0.055).t(0, -0.57, 0), OR, None, pas=0.012, tris=140, gloss=0.8, metal=1)
    m.piece(fond(0.05, cylindre(0.30, 0.021, 0.014).r(90).t(0, 1.10, 0), gelule((0, 0.76, 0), (0, 0.92, 0), 0.045, 0.06)), '#d08a44', None, pas=0.0155, tris=560, gloss=0.18)
    m.piece(_pain(0.235).r(90).t(0, 1.11, 0.03), '#e2922f', None, pas=0.0145, tris=700, gloss=0.25, lueur=0.12, teinte=_croute)
    return m


def _pain(R):
    a = oeuf(R, R * 0.52, R) & plan([0, -1, 0], 0.02)
    def f(p):
        t = np.arctan2(p[:, 0], p[:, 2])
        r = np.sqrt(p[:, 0] ** 2 + p[:, 2] ** 2)
        s = np.abs(np.sin(t * 4)) * r / 4
        return a.f(p) + np.clip(0.022 - s * 1.3, 0, 1) * 1.1 + np.clip(0.018 - np.abs(r - R * 0.46) * 0.9, 0, 1) * 0.5
    return S(f, a.lo, a.hi)


def _croute(p, n, c):
    k = np.clip(n[:, 1:3].max(1), 0, 1)[:, None]
    return c * (0.72 + 0.34 * k)


def pain():
    m = Modele('pain', sol=False)
    m.piece(_pain(0.24), '#ffab3d', None, pas=0.016, tris=420, gloss=0.25, lueur=0.45, teinte=_croute)
    return m
