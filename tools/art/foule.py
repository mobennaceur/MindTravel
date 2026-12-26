"""Les habitants que l'on réveille, et les Ternes : des cubes de mosaïque morte."""

import numpy as np
from corps import *
from heros import _suite, _pied, jambes, OR, TURQ, CREME, ORANGE, POURPRE, NOIR, PRUNE


def _visage(m, peau, iris, sourcil, paup, nez=1.0, x=0.165, r=0.135, cils=False, joue=0.0, y=1.61):
    tete = lisse(0.15, oeuf(0.43, 0.42, 0.42).t(0, 1.69, 0), oeuf(0.36, 0.26, 0.335).t(0, 1.49, 0.05))
    m.piece(fond(0.045, tete, oeuf(0.055 * nez, 0.045 * nez, 0.06 * nez).t(0, 1.53, 0.41), creuse(0.03, oeuf(0.05, 0.095, 0.07).t(0.43, 1.58, -0.01), oeuf(0.028, 0.055, 0.04).t(0.475, 1.585, 0.02)).miroir()), peau, 'head', pas=0.017, tris=900, gloss=0.18)
    yeux(m, tete, x=x, y=y, z=0.312, r=r, iris=iris, paupiere=paup, cils=cils, sourcil=sourcil, ys=0.19, es=0.034, ls=0.19)
    bouches(m, tete, y=1.40, l=0.115)
    return tete


def _bras(m, peau, manche, g=1.0, bord=None):
    def cote(c, s):
        m.piece(lisse(0.05, oeuf(0.115 * g, 0.105 * g, 0.105 * g).t(s * 0.24, 1.112, 0), gelule((s * 0.25, 1.107, 0), (s * 0.40, 1.107, 0), 0.09 * g, 0.10 * g)), manche, bras_os(c), pas=0.017, tris=300, gloss=0.1)
        if bord:
            m.piece(tore(0.092 * g, 0.026).r(0, 0, 90).t(s * 0.41, 1.107, 0), bord, bras_os(c), pas=0.0145, tris=180, gloss=0.12)
        m.piece(gelule((s * 0.38, 1.107, 0), (s * 0.75, 1.107, 0), 0.066 * g, 0.06 * g), peau, bras_os(c), pas=0.0165, tris=240, gloss=0.18)
        poing(m, c, s, peau, 1.08 * g, 0.18)
    deux(cote)


def _robe(m, bas, couleur, bord, R=0.30, larg=1.0, ceinture='#6b321a', plis=10):
    buste = fond(0.10, oeuf(0.215 * larg, 0.20, 0.17).t(0, 1.0, 0), oeuf(0.185 * larg, 0.18, 0.155).t(0, 0.74, 0), gelule((0, 1.1, 0), (0, 1.28, 0.01), 0.085))
    jupe = tourne([(0.18 * larg, 0.64), (R, bas), (R - 0.025, bas - 0.01), (0.0, bas + 0.13)], 0.013).bosse(lambda p: np.cos(np.arctan2(p[:, 0], p[:, 2]) * plis), 0.014)
    m.piece(fond(0.05, buste, jupe), couleur, TRONC, pas=0.0185, tris=1000, gloss=0.08)
    m.piece(fond(0.05, buste, jupe).gonfle(0.012) & boite(0.6, 0.026, 0.6, 0.01).t(0, bas + 0.05, 0), bord, 'hips', pas=0.0155, tris=420, gloss=0.12)
    m.piece(buste.gonfle(0.02) & boite(0.5, 0.034, 0.5, 0.01).t(0, 0.66, 0), ceinture, 'hips', pas=0.0155, tris=300, gloss=0.25)
    return buste


def frondeur():
    m = Modele('frondeur', degrade=(0.0, 1.5))
    peau, bl = '#e9a36b', '#f3b02a'
    tete = _visage(m, peau, '#2f7fe0', '#a8661a', '#c67f4b', nez=1.0)
    meches = [tube([(0.40 * np.sin(a) * np.cos(b), 1.70 + 0.40 * np.sin(b), 0.40 * np.cos(a) * np.cos(b), 0.12), (0.54 * np.sin(a) * np.cos(b), 1.76 + 0.54 * np.sin(b), 0.5 * np.cos(a) * np.cos(b) - 0.05, 0.085), (0.64 * np.sin(a + 0.1) * np.cos(b), 1.84 + 0.62 * np.sin(b), 0.56 * np.cos(a) * np.cos(b) - 0.13, 0.012)], 3) for b, l in ((0.18, (1.6, 2.4, 3.14, 3.9, 4.7)), (0.62, (0.55, 1.3, 2.1, 2.9, 3.7, 4.5, 5.6)), (1.05, (0.1, 1.5, 2.9, 4.4)), (1.45, (0.0,))) for a in l]
    m.piece(fond(0.05, tete.gonfle(0.03) & plan([0, -0.72, 0.69], -1.05), *meches), bl, 'head', pas=0.019, tris=1300, gloss=0.3)
    m.piece(tete.gonfle(0.055).coque(0.02) & boite(0.6, 0.035, 0.6, 0.012).r(-12).t(0, 1.84, 0.02), '#e23b32', 'head', pas=0.0155, tris=500, gloss=0.14)
    for s in (1, -1):
        for dx, dy in ((0.23, 1.475), (0.275, 1.455), (0.255, 1.51)):
            m.piece(pose(tete, rond(s * dx, dy, 0.011), 0.006), '#c0713c', 'head', pas=0.008, tris=24, gloss=0.2)
    _robe(m, 0.40, TURQ, '#fff0c9', R=0.29)
    m.piece(tube([(0.19, 1.16, 0.08, 0.024), (0.06, 0.96, 0.195, 0.026), (-0.12, 0.76, 0.18, 0.026), (-0.21, 0.62, 0.05, 0.026)], 4), '#8a4522', 'chest', pas=0.014, tris=200, gloss=0.25)
    m.piece(boite(0.075, 0.085, 0.055, 0.03).r(0, 40).t(-0.225, 0.56, 0.05), '#a2602b', 'hips', pas=0.0145, tris=200, gloss=0.25)
    _bras(m, peau, TURQ, 0.95, '#fff0c9')
    jambes(m, peau, 0.92, laniere='#8a4522')
    return m


def fronde():
    m = Modele('fronde', sol=False)
    m.piece(tube([(0, -0.05, 0, 0.016), (0.02, 0.3, 0, 0.014), (0.05, 0.62, 0.02, 0.014)], 4) | tube([(0, -0.05, 0, 0.016), (-0.02, 0.3, 0.03, 0.014), (-0.05, 0.62, 0.02, 0.014)], 4), '#8a4522', None, pas=0.012, tris=200, gloss=0.2)
    m.piece(oeuf(0.10, 0.06, 0.075).t(0, 0.68, 0.02), '#6b321a', None, pas=0.014, tris=160, gloss=0.2)
    m.piece(boule(0.072).t(0, 0.71, 0.02), '#ff8a1c', None, pas=0.013, tris=160, gloss=0.7, lueur=0.4)
    return m


def porteuse():
    m = Modele('porteuse', degrade=(0.0, 1.5))
    peau = '#8f5231'
    tete = _visage(m, peau, '#8b5a1f', '#1d1524', '#6f3a20', nez=0.95, r=0.14, cils=True)
    m.piece(fond(0.04, tete.gonfle(0.035) & plan([0, -0.62, 0.78], -1.0), tete.gonfle(0.035) & plan([0, 0, 1], -0.03) & plan([0, -1, 0], -1.44), oeuf(0.20, 0.17, 0.17).t(0, 1.86, -0.44)), '#1d1524', 'head', pas=0.019, tris=800, gloss=0.4)
    m.piece(fond(0.03, tete.gonfle(0.055) & plan([0, -0.80, 0.6], -1.36), oeuf(0.24, 0.09, 0.2).t(0, 2.12, -0.03)), '#ffc02e', 'head', pas=0.018, tris=700, gloss=0.1)
    m.piece(tete.gonfle(0.075).coque(0.018) & boite(0.6, 0.03, 0.6, 0.01).r(-33).t(0, 1.88, 0.03), '#e23b32', 'head', pas=0.015, tris=420, gloss=0.14)
    for s in (1, -1):
        m.piece(tore(0.06, 0.016).r(90, 20 * s).t(s * 0.47, 1.43, 0.02), OR, 'head', pas=0.0105, tris=170, gloss=0.8, metal=1)
    _robe(m, 0.16, '#e8493f', '#ffc02e', R=0.31, ceinture=OR, plis=9)
    m.piece(tore(0.17, 0.034).e(1, 0.9, 0.9).r(-6).t(0, 1.21, 0.015), TURQ, 'chest', pas=0.014, tris=300, gloss=0.6)
    _bras(m, peau, '#ffc02e', 0.95)
    def cote(c, s):
        m.piece(tore(0.07, 0.016).r(0, 0, 90).t(s * 0.68, 1.107, 0), OR, 'lowerarm.' + c, pas=0.0115, tris=150, gloss=0.8, metal=1)
    deux(cote)
    jambes(m, peau, 0.9, laniere='#6b321a')
    return m


def musicien():
    m = Modele('musicien', degrade=(0.0, 1.5))
    peau = '#d98a55'
    tete = _visage(m, peau, '#7a3fd0', '#5b1f66', '#b5653b', nez=1.5, r=0.13)
    m.piece(tube([(-0.17, 1.425, 0.41, 0.02), (-0.08, 1.462, 0.435, 0.036), (0, 1.455, 0.44, 0.03), (0.08, 1.462, 0.435, 0.036), (0.17, 1.425, 0.41, 0.02)], 4), '#5b1f66', 'head', pas=0.013, tris=260, gloss=0.35)
    m.piece(fond(0.05, oeuf(0.10, 0.12, 0.09).t(0, 1.24, 0.33), tete.gonfle(0.02) & plan([0, 1, -0.1], 1.33) & plan([0, 0, -1], -0.10)), '#5b1f66', 'head', pas=0.0155, tris=300, gloss=0.35)
    m.os += [('bonnet', 'head', 0, 2.0, -0.04), ('bonnet1', 'bonnet', 0.0, 2.35, -0.16)]
    P = [(0, 2.0, -0.04), (0, 2.35, -0.16), (0.02, 2.55, -0.42)]
    m.piece(tube([(0, 1.90, -0.03, 0.375), (0, 2.10, -0.05, 0.31), (0, 2.34, -0.15, 0.19), (0.02, 2.50, -0.34, 0.10), (0.03, 2.44, -0.52, 0.05)], 5) & plan([0, -1, 0.12], -1.80), '#ff7a1c', _suite(P, ['bonnet', 'bonnet1']), pas=0.02, tris=700, gloss=0.1)
    m.piece(boule(0.085).t(0.03, 2.42, -0.55), CREME, 'bonnet1', pas=0.0155, tris=140, gloss=0.1)
    m.piece(tore(0.36, 0.055).r(-7).t(0, 1.87, -0.02), CREME, 'head', pas=0.017, tris=420, gloss=0.1)
    _robe(m, 0.34, '#7a3fd0', '#ffc02e', R=0.33, larg=1.22, ceinture='#ff7a1c')
    _bras(m, peau, '#7a3fd0', 1.05, '#ffc02e')
    jambes(m, peau, 0.98, laniere='#8a4522')
    return m


def tambour():
    m = Modele('tambour', sol=False)
    m.piece(cylindre(0.34, 0.07, 0.02).r(90) - cylindre(0.30, 0.2).r(90), '#e23b32', None, pas=0.017, tris=500, gloss=0.3)
    m.piece(cylindre(0.315, 0.012, 0.005).r(90).t(0, 0, 0.055), '#fff0d2', None, pas=0.0155, tris=260, gloss=0.15)
    for a in np.arange(8) * np.pi / 4:
        m.piece(cylindre(0.048, 0.02, 0.008).t(0.345 * np.cos(a), 0.345 * np.sin(a), 0), OR, None, pas=0.011, tris=90, gloss=0.8, metal=1)
    m.piece(boite(0.08, 0.08, 0.008, 0.004).r(0, 0, 45).t(0, 0, 0.066), TURQ, None, pas=0.011, tris=60, gloss=0.4)
    return m


# ------------------------------------------------------------------ les Ternes
GRIS, NUIT, BRAISE = '#5b5578', '#2c2742', '#ff3f6e'


def _cube(c, y=None, r=0.1, coupes=6, graine=1, lx=1.0, lz=1.0, ly=1.0):
    """Une grosse tesselle ébréchée, fendue."""
    g = np.random.default_rng(graine)
    s = boite(c * lx, c * ly, c * lz, r * c)
    for _ in range(coupes):
        n = g.normal(size=3)
        n[:3] = np.sign(n) * (0.55 + 0.45 * np.abs(n / np.linalg.norm(n)))
        n /= np.linalg.norm(n)
        s = croise(0.02 * c / 0.4, s, plan(n, float(np.abs(n * [lx, ly, lz]).sum() * c * g.uniform(0.80, 0.93))))
    return s.t(0, c * ly if y is None else y, 0)


def _oeil_rage(m, x, y, z, r=0.11, couleur=BRAISE, pente=0.42):
    """Un œil en amande, penché vers le centre, qui luit."""
    for s in (1, -1):
        t = np.linspace(-1, 1, 9)
        amande = np.vstack([np.c_[t * r, 0.16 * r * (1 - t * t)], np.c_[t * r, -1.05 * r * (1 - t * t) ** 0.8][::-1][1:-1]])
        a = s * pente
        R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
        m.piece(extrude(amande * 1.18 @ R.T + [s * x, y], 0.026, 0.016).t(0, 0, z), '#130c1c', None, pas=0.0135, tris=150, gloss=0.4)
        m.piece(extrude(amande * [0.80, 0.78] @ R.T + [s * x, y - 0.016], 0.036, 0.006).t(0, 0, z), couleur, None, pas=0.0105, tris=110, gloss=0.3, lueur=1.0)
        m.piece(oeuf(r * 0.13, r * 0.34, 0.03).t(s * (x - r * 0.12), y - r * 0.42, z + 0.036), '#130c1c', None, pas=0.0105, tris=50, gloss=0.4)


TONS = ['#6b658e', '#565078', '#7f79a4', '#474166', '#8e88b2', '#5f5985']


def _carreaux(m, cx, cy, cz, c, n=3, graine=1, lx=1.0, ly=1.0, lz=1.0, ry=0.0, braise=0.10, manque=0.14, faces='xXyzZ', sauf=None):
    """Ce qui reste de la mosaïque : des carreaux ternes sur chaque face, quelques-uns rougeoient, d'autres sont tombés."""
    g = np.random.default_rng(graine)
    D = np.array([lx, ly, lz]) * c
    tons = {}
    for f in faces:
        k = 'xyz'.index(f.lower())
        s = 1 if f.islower() else -1
        u, v = [i for i in range(3) if i != k]
        nu, nv = max(1, round(n * D[u] / c)), max(1, round(n * D[v] / c))
        for i in range(nu):
            for j in range(nv):
                if g.random() < manque:
                    continue
                p, d = np.zeros(3), np.zeros(3)
                p[k] = s * D[k]
                p[u] = ((i + 0.5) / nu * 2 - 1) * D[u] * 0.90
                p[v] = ((j + 0.5) / nv * 2 - 1) * D[v] * 0.90
                d[k] = 0.05 * c / 0.4 * g.uniform(0.7, 1.2)
                d[u], d[v] = D[u] * 0.90 / nu * 0.86, D[v] * 0.90 / nv * 0.86
                if sauf and sauf(p, f):
                    continue
                col = 'B' if g.random() < braise else TONS[g.integers(len(TONS))]
                tons.setdefault(col, []).append(boite(*d, min(d) * 0.45).t(*p))
    for col, l in tons.items():
        m.piece(uni(*l).r(0, ry).t(cx, cy, cz), BRAISE if col == 'B' else col, None, pas=max(0.017, c * 0.05), tris=len(l) * 34, gloss=0.3 if col != 'B' else 0.4, lueur=1.0 if col == 'B' else 0.0)


def terne():
    m = Modele('terne', sol=True)
    c = 0.40
    m.piece(_cube(c, graine=3, coupes=4), NUIT, None, pas=0.026, tris=220, gloss=0.1)
    _carreaux(m, 0, c, 0, c, 3, 7, faces='xXyYzZ')
    return m


def terne_face():
    m = Modele('terne-face', sol=False)
    _oeil_rage(m, 0.175, 0.05, 0.0, r=0.155)
    dents = [(-0.20, -0.16), (-0.14, -0.235), (-0.08, -0.16), (-0.02, -0.235), (0.04, -0.16), (0.10, -0.235), (0.16, -0.16), (0.20, -0.21), (0.20, -0.275), (0.15, -0.215), (0.10, -0.295), (0.04, -0.215), (-0.02, -0.295), (-0.08, -0.215), (-0.14, -0.295), (-0.20, -0.215)]
    m.piece(extrude(dents, 0.026, 0.012), '#130c1c', None, pas=0.0115, tris=220, gloss=0.3)
    return m


def cracheur():
    m = Modele('cracheur', sol=True)
    m.piece(_cube(0.44, graine=11, ly=0.66, coupes=4), NUIT, None, pas=0.028, tris=200, gloss=0.1)
    _carreaux(m, 0, 0.29, 0, 0.44, 3, 12, ly=0.66)
    b = _cube(0.40, y=0, graine=12, ly=0.84, coupes=4).t(0, 0.93, 0)
    m.piece(creuse(0.03, b, oeuf(0.21, 0.18, 0.3).t(0, 0.80, 0.40)), NUIT, None, pas=0.0235, tris=420, gloss=0.1)
    _carreaux(m, 0, 0.93, 0, 0.40, 3, 13, ly=0.84, sauf=lambda p, f: f == 'z' and p[1] < 0.12)
    m.piece(tore(0.20, 0.062).r(90).e(1.06, 0.92, 1).t(0, 0.80, 0.41), '#8e88b2', None, pas=0.0175, tris=360, gloss=0.35)
    m.piece(boule(0.155).t(0, 0.80, 0.26), '#b79bff', None, pas=0.018, tris=140, gloss=0.4, lueur=1.0)
    _oeil_rage(m, 0.18, 1.155, 0.42, r=0.125)
    for x, z, h in ((-0.15, 0.05, 0.1), (0.13, -0.08, 0.13), (0.02, 0.16, 0.08)):
        m.piece(boite(0.085, h, 0.085, 0.02).r(8, 30 * x * 9, 6).t(x, 1.33, z), TONS[1], None, pas=0.02, tris=60, gloss=0.3)
    return m


def belier():
    m = Modele('belier', sol=True)
    c = 0.62
    m.piece(_cube(c, graine=21, coupes=5, lz=1.12, ly=0.92).t(0, 0.06, 0), NUIT, None, pas=0.036, tris=260, gloss=0.1)
    _carreaux(m, 0, c * 0.92 + 0.06, 0, c, 4, 22, lz=1.12, ly=0.92, sauf=lambda p, f: f == 'z' and abs(p[0]) < 0.3 and p[1] < 0.05)
    for k in (1, -1):
        t = np.linspace(0, 1, 12)
        an = np.radians(95 - 400 * t)
        R = 0.40 * (1 - 0.55 * t)
        P = np.c_[k * (0.56 + 0.32 * t), 1.02 + R * np.sin(an) - 0.1, 0.22 + R * np.cos(an), 0.17 * (1 - 0.75 * t) + 0.012]
        m.piece(tube(P, 3), '#efe3d0', None, pas=0.026, tris=640, gloss=0.35, teinte=lambda p, n, c: c * (0.78 + 0.22 * np.cos(np.arctan2(p[:, 1] - 0.92, p[:, 2] - 0.22) * 14))[:, None])
    m.piece(boite(0.27, 0.19, 0.12, 0.07).t(0, 0.42, 0.76), '#3a3356', None, pas=0.025, tris=200, gloss=0.3)
    for k in (1, -1):
        m.piece(oeuf(0.06, 0.042, 0.03).t(k * 0.115, 0.46, 0.875), BRAISE, None, pas=0.015, tris=60, gloss=0.3, lueur=1.0)
    m.piece(tore(0.085, 0.022).r(90).t(0, 0.33, 0.885), OR, None, pas=0.0135, tris=170, gloss=0.8, metal=1)
    _oeil_rage(m, 0.27, 0.90, 0.73, r=0.20)
    for x in (-0.38, 0.38):
        for z in (-0.4, 0.4):
            m.piece(boite(0.16, 0.10, 0.17, 0.04).t(x, 0.08, z), '#3a3356', None, pas=0.027, tris=80, gloss=0.2)
    return m


def eteignoir():
    m = Modele('eteignoir', sol=True)
    h = 0
    for i, (c, l) in enumerate(((0.66, 0.40), (0.54, 0.50), (0.42, 0.62), (0.32, 0.92))):
        H = c * l
        m.piece(_cube(c, y=0, graine=31 + i, coupes=4, ly=l).r(0, 9 * (i % 2)).t(0, h + H, 0), NUIT, None, pas=0.034, tris=180, gloss=0.1)
        _carreaux(m, 0, h + H, 0, c, 3, 35 + i, ly=l, ry=9 * (i % 2), faces='xXyzZ' if i == 3 else 'xXzZ', sauf=(lambda p, f: f == 'z') if i == 3 else None)
        h += 2 * H - 0.02
    m.piece(boule(0.20).t(0, h - 0.29, 0.19), '#130c1c', None, pas=0.021, tris=200, gloss=0.6)
    m.piece(boule(0.155).t(0, h - 0.29, 0.262), BRAISE, None, pas=0.018, tris=180, gloss=0.6, lueur=1.0)
    m.piece(oeuf(0.026, 0.10, 0.02).t(0, h - 0.29, 0.412), '#130c1c', None, pas=0.0115, tris=60, gloss=0.6)
    return m


def stele():
    """La pierre de l'Oubli : elle éteint tout ce qui l'entoure."""
    m = Modele('stele', sol=True)
    s = _cube(1.0, graine=43, coupes=6, lx=0.54, lz=0.40, ly=1.28, r=0.07).t(0, 0.1, 0)
    m.piece(creuse(0.02, s, boite(0.26, 0.48, 0.2, 0.05).t(0, 1.68, 0.44)), NUIT, None, pas=0.04, tris=700, gloss=0.1)
    _carreaux(m, 0, 1.38, 0, 0.54, 3, 45, ly=1.28 / 0.54, lz=0.40 / 0.54, sauf=lambda p, f: f == 'z' and abs(p[0]) < 0.3 and -0.24 < p[1] < 0.86)
    m.piece(_cube(0.78, graine=44, coupes=5, lx=1.1, lz=0.95, ly=0.28), NUIT, None, pas=0.04, tris=200, gloss=0.1)
    _carreaux(m, 0, 0.218, 0, 0.78, 4, 46, lx=1.1, lz=0.95, ly=0.28)
    m.piece(oeuf(0.19, 0.35, 0.12).t(0, 1.68, 0.33), BRAISE, None, pas=0.026, tris=300, gloss=0.6, lueur=1.0)
    m.piece(oeuf(0.05, 0.23, 0.05).t(0, 1.68, 0.43), '#130c1c', None, pas=0.016, tris=120, gloss=0.6)
    for k in (1, -1):
        m.piece(boite(0.10, 0.16, 0.10, 0.03).r(0, 20, -k * 24).t(k * 0.44, 2.68, 0), '#3a3356', None, pas=0.024, tris=80, gloss=0.3)
    return m


def eclat_stele():
    m = Modele('eclat', sol=False)
    m.piece(_cube(0.16, y=0, graine=51, coupes=5), '#6b658e', None, pas=0.017, tris=80, gloss=0.2)
    return m


def liste():
    return {'frondeur': frondeur, 'fronde': fronde, 'porteuse': porteuse, 'musicien': musicien, 'tambour': tambour, 'terne': terne, 'terne-face': terne_face, 'cracheur': cracheur, 'belier': belier, 'eteignoir': eteignoir, 'stele': stele, 'eclat': eclat_stele}
