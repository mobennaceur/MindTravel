"""Les deux géants : l'éléphant de Carthage et le chien de Pompéi. Mesures en mètres."""

import numpy as np
from sculpte import *
from heros import _suite, OR, TURQ, CREME, ORANGE, POURPRE, PRUNE


def _oeil(m, nom, tete, s, o, r, iris, paupiere, sourcil, axe, es=0.05, ls=0.4, ys=0.26):
    """Grand œil de bête : même idée que pour les personnages, posé où l'on veut."""
    c = 'l' if s > 0 else 'r'
    o, axe = np.array([s * o[0], o[1], o[2]]), np.array([s * axe[0], axe[1], axe[2]], float)
    axe /= np.linalg.norm(axe)
    m.os += [('oeil.' + c, tete, *o), ('paupiere.' + c, tete, *o), ('sourcil.' + c, tete, o[0] + axe[0] * r * 0.6, o[1] + ys, o[2] + axe[2] * r * 0.6)]
    m.piece(boule(r).t(*o), '#fffaf0', tete, pas=r * 0.1, tris=420, gloss=0.75, lueur=0.12)
    cap = lambda e, d: boule(r + e).t(*o) & plan(-axe, -float(o @ axe) - r * d)
    m.piece(cap(0.006, 0.66), '#1b1028', 'oeil.' + c, pas=r * 0.075, tris=160, gloss=0.8)
    m.piece(cap(0.011, 0.72), iris, 'oeil.' + c, pas=r * 0.075, tris=140, gloss=0.8, lueur=0.3)
    m.piece(cap(0.016, 0.88), '#0d0711', 'oeil.' + c, pas=r * 0.07, tris=110, gloss=0.9)
    m.piece(boule(r * 0.19).t(*(o + axe * r * 0.95 + [0.03, r * 0.42, 0.02])), '#ffffff', 'oeil.' + c, pas=r * 0.05, tris=60, gloss=0.9, lueur=0.8)
    a = np.radians(138)
    n = np.array([axe[0] * np.cos(a) / max(axe[2], 0.3), np.sin(a), np.cos(a)])
    n /= np.linalg.norm(n)
    m.piece(boule(r + 0.02).coque(0.018).t(*o) & plan(-n, -float(o @ n)), paupiere, 'paupiere.' + c, pas=r * 0.085, tris=420, gloss=0.15)
    cote = np.cross([0, 1, 0], axe)
    p = lambda u, v, w: o + cote * u + np.array([0, v, 0]) + axe * w
    m.piece(tube([(*p(-s * ls * 0.5, ys - 0.02, r * 0.95), es), (*p(0, ys + 0.03, r * 0.95), es * 1.2), (*p(s * ls * 0.5, ys - 0.03, r * 0.72), es * 0.6)], 4), sourcil, 'sourcil.' + c, pas=0.026, tris=220, gloss=0.2)


def elephant():
    m = Modele('elephant', degrade=(0.0, 3.0), ao=3.0)
    bleu, clair, fonce = '#6d8fe0', '#a9c1ff', '#4a63b8'
    m.os += [('corps', 'root', 0, 1.85, -0.3), ('tete', 'corps', 0, 2.35, 0.75), ('machoire', 'tete', 0, 1.95, 1.30)]
    T0 = [(0, 2.12, 1.72), (0, 1.72, 2.02), (0, 1.28, 2.12), (0, 0.86, 2.08), (0, 0.52, 2.14), (0, 0.36, 2.42)]
    tr = ['trompe%d' % i for i in range(5)]
    for i, n in enumerate(tr):
        m.os.append((n, tr[i - 1] if i else 'tete', *T0[i]))
    # corps
    corps = fond(0.35, oeuf(0.98, 0.94, 1.32).t(0, 1.88, -0.35), oeuf(0.80, 0.72, 0.72).t(0, 1.95, 0.45), oeuf(0.86, 0.80, 0.70).t(0, 1.80, -1.05))
    m.piece(corps, bleu, 'corps', pas=0.06, tris=1700, gloss=0.18)
    m.os += [('queue0', 'corps', 0, 2.05, -1.68), ('queue1', 'queue0', 0, 1.65, -1.92)]
    P = [(0, 2.05, -1.62), (0, 1.65, -1.92), (0, 1.15, -1.95)]
    m.piece(tube([(*P[0], 0.10), (*P[1], 0.055), (*P[2], 0.05)], 5), bleu, _suite(P, ['queue0', 'queue1']), pas=0.03, tris=260, gloss=0.18)
    m.piece(oeuf(0.09, 0.2, 0.09).t(0, 1.05, -1.95), '#ff7a1c', 'queue1', pas=0.03, tris=160, gloss=0.2)
    # pattes
    for n, x, z in (('fl', 0.56, 0.45), ('fr', -0.56, 0.45), ('bl', 0.56, -1.02), ('br', -0.56, -1.02)):
        m.os += [('patte.' + n, 'corps', x, 1.42, z), ('bas.' + n, 'patte.' + n, x, 0.72, z)]
        os_ = _suite([(x, 1.5, z), (x, 0.72, z), (x, 0.0, z)], ['patte.' + n, 'bas.' + n])
        jambe = fond(0.14, gelule((x, 1.42, z), (x, 0.70, z), 0.37, 0.31), gelule((x, 0.70, z), (x, 0.25, z), 0.30, 0.335)) & plan([0, -1, 0], -0.0)
        m.piece(jambe, bleu, os_, pas=0.048, tris=620, gloss=0.18)
        m.piece(tore(0.325, 0.062).t(x, 0.42, z), OR, 'bas.' + n, pas=0.036, tris=300, gloss=0.8, metal=1)
        for k in (-0.6, 0, 0.6):
            m.piece(oeuf(0.085, 0.10, 0.06).t(x + 0.315 * np.sin(k), 0.115, z + 0.315 * np.cos(k)), CREME, 'bas.' + n, pas=0.027, tris=80, gloss=0.4)
    # tête
    tete = fond(0.22, oeuf(0.66, 0.68, 0.60).t(0, 2.38, 1.12), oeuf(0.30, 0.28, 0.30).t(0.25, 2.82, 1.06), oeuf(0.30, 0.28, 0.30).t(-0.25, 2.82, 1.06), oeuf(0.44, 0.38, 0.44).t(0, 2.02, 1.42))
    m.piece(tete, bleu, 'tete', pas=0.05, tris=1500, gloss=0.18)
    R = [0.30, 0.255, 0.215, 0.18, 0.155, 0.135]
    t = tube([(*p, r) for p, r in zip(T0, R)], 6).bosse(lambda p: np.cos(p[:, 1] * 24 + p[:, 2] * 7), 0.012)
    m.piece(t, bleu, _suite(T0, tr), pas=0.042, tris=1300, gloss=0.18)
    m.piece(oeuf(0.15, 0.10, 0.06).r(-65).t(0, 0.355, 2.52), '#ff9db0', 'trompe4', pas=0.028, tris=140, gloss=0.3)
    m.piece(fond(0.1, oeuf(0.24, 0.13, 0.34).t(0, 1.72, 1.52), oeuf(0.20, 0.12, 0.2).t(0, 1.78, 1.25)), clair, 'machoire', pas=0.038, tris=360, gloss=0.18)
    m.piece(oeuf(0.17, 0.07, 0.26).t(0, 1.83, 1.55), '#e8566b', 'machoire', pas=0.032, tris=160, gloss=0.4)
    # oreilles
    for s, c in ((1, 'l'), (-1, 'r')):
        m.os.append(('oreille.' + c, 'tete', s * 0.56, 2.62, 0.88))
        o = np.array([(0, 0.35), (0.35, 0.62), (0.80, 0.60), (1.10, 0.25), (1.08, -0.25), (0.82, -0.72), (0.48, -1.02), (0.20, -0.88), (0.02, -0.35)]) * [s, 1]
        q = spline(np.vstack([o, o[:1]]), 4)[:-1]
        m.piece(extrude(q, 0.03, 0.045).r(0, s * 28, 0).t(s * 0.55, 2.55, 0.86), bleu, 'oreille.' + c, pas=0.042, tris=700, gloss=0.18)
        m.piece(extrude(q * 0.80 + [s * 0.1, -0.03], 0.02, 0.03).r(0, s * 28, 0).t(s * 0.565, 2.55, 0.905), '#ff9fb8', 'oreille.' + c, pas=0.042, tris=420, gloss=0.12)
        for k, a in enumerate((0.15, 0.55, 0.95)):
            m.piece(tore(0.075, 0.022).r(90).t(s * (1.38 - 0.10 * k), 2.36 - 0.27 * k, 0.86 - (1.38 - 0.10 * k) * 0.42 + 0.35), OR, 'oreille.' + c, pas=0.018, tris=130, gloss=0.8, metal=1)
        # défenses
        D = [(s * 0.33, 1.98, 1.58, 0.115), (s * 0.44, 1.66, 1.98, 0.10), (s * 0.44, 1.56, 2.40, 0.075), (s * 0.37, 1.74, 2.72, 0.018)]
        m.piece(tube(D, 6), '#fff4dc', 'tete', pas=0.032, tris=520, gloss=0.55)
        m.piece(tore(0.118, 0.042).r(56, s * 12).t(s * 0.405, 1.76, 1.86), OR, 'tete', pas=0.024, tris=240, gloss=0.8, metal=1)
        _oeil(m, 'oeil', 'tete', s, (0.43, 2.42, 1.53), 0.185, '#ffb21c', fonce, '#33275e', (0.55, 0.05, 1.0), es=0.062, ls=0.40, ys=0.275)
    # parure de tête
    f = np.array([(-0.34, 0.42), (0.34, 0.42), (0.30, 0.05), (0, -0.42), (-0.30, 0.05)])
    m.piece(pose(tete.gonfle(0.03), f + [0, 2.80], 0.035), POURPRE, 'tete', pas=0.035, tris=420, gloss=0.14)
    m.piece(pose(tete.gonfle(0.055), f * 0.74 + [0, 2.80], 0.03), OR, 'tete', pas=0.03, tris=320, gloss=0.8, metal=1)
    m.piece(oeuf(0.13, 0.16, 0.08).t(0, 2.78, 1.70), TURQ, 'tete', pas=0.028, tris=180, gloss=1.0, lueur=0.3)
    # tapis de selle : bandes, franges, losanges
    tapis = lambda e, z0, z1, y: corps.gonfle(e) & boite(2, 2, (z1 - z0) / 2, 0.02).t(0, 1.8, (z0 + z1) / 2) & plan([0, -1, 0], -y)
    m.piece(tapis(0.05, -1.05, 0.28, 1.36), POURPRE, 'corps', pas=0.05, tris=1100, gloss=0.12)
    m.piece(corps.gonfle(0.075).coque(0.03) & boite(2, 2, 0.665).t(0, 1.8, -0.385) & plan([0, 1, 0], 1.47) & plan([0, -1, 0], -1.33), OR, 'corps', pas=0.038, tris=700, gloss=0.5, metal=0.6)
    for z in (-1.0, 0.23):
        m.piece(corps.gonfle(0.07).coque(0.03) & boite(2, 2, 0.05).t(0, 1.8, z) & plan([0, -1, 0], -1.36), OR, 'corps', pas=0.036, tris=620, gloss=0.5, metal=0.6)
    los = []
    for s in (1, -1):
        for z in (-0.78, -0.385, 0.01):
            for y in (1.70, 2.12):
                los.append(boite(1.2, 0.125, 0.125, 0.01).r(45).t(s * 1.2, y, z))
    m.piece(corps.gonfle(0.068).coque(0.028) & uni(*los), TURQ, 'corps', pas=0.03, tris=900, gloss=0.6)
    for s in (1, -1):
        for z in np.linspace(-0.98, 0.21, 9):
            m.piece(gelule((s * 1.0, 1.38, z), (s * 1.02, 1.20, z), 0.035, 0.05), ORANGE, 'corps', pas=0.028, tris=60, gloss=0.1)
    m.piece(tore(0.86, 0.075).r(90, 0, 0).e(1, 1.02, 1).r(-14).t(0, 1.98, 0.62), OR, 'corps', pas=0.045, tris=620, gloss=0.8, metal=1)
    return m


def chien():
    """« Cave canem » : le chien de garde des mosaïques de Pompéi, en géant."""
    m = Modele('chien', degrade=(0.0, 2.6), ao=2.6)
    noir, feu, gris = '#3b3f73', '#ff9a45', '#5b62a6'
    m.os += [('corps', 'root', 0, 1.45, -0.3), ('cou', 'corps', 0, 1.75, 0.55), ('tete', 'cou', 0, 2.35, 0.95), ('machoire', 'tete', 0, 2.02, 1.12)]
    corps = fond(0.30, oeuf(0.66, 0.66, 0.78).t(0, 1.50, 0.18), oeuf(0.50, 0.50, 0.80).t(0, 1.42, -0.62), oeuf(0.52, 0.55, 0.45).t(0, 1.40, -1.10))
    m.piece(corps, noir, 'corps', pas=0.048, tris=1400, gloss=0.3)
    m.piece(corps.gonfle(0.012) & oeuf(0.36, 0.55, 0.5).t(0, 1.32, 0.80), feu, 'corps', pas=0.04, tris=360, gloss=0.2)
    m.piece(fond(0.15, gelule((0, 1.70, 0.45), (0, 2.25, 0.86), 0.44, 0.36)), noir, 'cou', pas=0.045, tris=420, gloss=0.3)
    m.piece(tore(0.43, 0.115).e(1, 1.05, 1).r(36).t(0, 1.98, 0.66), '#e5322d', 'cou', pas=0.038, tris=620, gloss=0.35)
    for a in np.arange(12) * np.pi / 6:
        d = np.array([np.sin(a), 0, np.cos(a)])
        R = np.radians(36)
        d = np.array([d[0], -np.sin(R) * d[2], np.cos(R) * d[2]])
        p = np.array([0, 1.98, 0.66]) + d * 0.52
        m.piece(gelule(p, p + d * 0.17, 0.07, 0.008), OR, 'cou', pas=0.024, tris=90, gloss=0.8, metal=1)
    m.piece(cylindre(0.17, 0.04, 0.02).r(74).t(0, 1.60, 1.10), OR, 'cou', pas=0.028, tris=260, gloss=0.8, metal=1)
    # tête
    crane = oeuf(0.56, 0.50, 0.52).t(0, 2.52, 0.98)
    museau = fond(0.12, oeuf(0.31, 0.235, 0.50).t(0, 2.33, 1.52), oeuf(0.24, 0.21, 0.22).t(0.14, 2.28, 1.80), oeuf(0.24, 0.21, 0.22).t(-0.14, 2.28, 1.80))
    tete = fond(0.16, crane, museau, oeuf(0.25, 0.22, 0.3).t(0.34, 2.32, 1.15), oeuf(0.25, 0.22, 0.3).t(-0.34, 2.32, 1.15))
    m.piece(tete, noir, 'tete', pas=0.04, tris=1700, gloss=0.3)
    m.piece(tete.gonfle(0.013) & fond(0.1, oeuf(0.40, 0.20, 0.62).t(0, 2.20, 1.72), oeuf(0.3, 0.2, 0.3).t(0.42, 2.18, 1.2), oeuf(0.3, 0.2, 0.3).t(-0.42, 2.18, 1.2)), feu, 'tete', pas=0.035, tris=720, gloss=0.22)
    m.piece(oeuf(0.155, 0.115, 0.12).t(0, 2.49, 2.0), '#17122b', 'tete', pas=0.026, tris=260, gloss=0.85)
    for s in (1, -1):
        c = 'l' if s > 0 else 'r'
        m.piece(oeuf(0.085, 0.06, 0.05).t(s * 0.215, 2.86, 1.315), feu, 'tete', pas=0.022, tris=90, gloss=0.2)
        _oeil(m, 'oeil', 'tete', s, (0.245, 2.615, 1.32), 0.155, '#ff4d2e', '#2c2f5c', '#22244a', (0.30, 0.02, 1.0), es=0.05, ls=0.32, ys=0.225)
        m.os.append(('oreille.' + c, 'tete', s * 0.38, 2.90, 0.85))
        o = np.array([(-0.17, 0), (0.0, 0.40), (0.10, 0.66), (0.24, 0.35), (0.26, 0.0), (0.12, -0.14)]) * [s, 1]
        q = spline(np.vstack([o, o[:1]]), 4)[:-1]
        m.piece(extrude(q, 0.03, 0.05).r(-8, s * 18, -s * 14).t(s * 0.36, 2.86, 0.84), noir, 'oreille.' + c, pas=0.034, tris=360, gloss=0.3)
        m.piece(extrude(q * 0.68 + [s * 0.02, 0.05], 0.02, 0.03).r(-8, s * 18, -s * 14).t(s * 0.36, 2.86, 0.90), '#ff9fb8', 'oreille.' + c, pas=0.03, tris=200, gloss=0.15)
        # crocs du haut
        for x, z, l in ((0.235, 1.86, 0.20), (0.13, 1.985, 0.10), (0.29, 1.66, 0.10)):
            m.piece(gelule((s * x, 2.135, z), (s * x, 2.135 - l, z + 0.01), 0.055, 0.008), '#fff8e8', 'tete', pas=0.018, tris=80, gloss=0.6)
        for x, z, l in ((0.18, 1.82, 0.16), (0.22, 1.60, 0.09)):
            m.piece(gelule((s * x, 2.02, z), (s * x, 2.02 + l, z + 0.01), 0.048, 0.008), '#fff8e8', 'machoire', pas=0.018, tris=70, gloss=0.6)
    m.piece(fond(0.1, oeuf(0.255, 0.105, 0.42).t(0, 1.98, 1.52), oeuf(0.26, 0.13, 0.2).t(0, 2.02, 1.15)), feu, 'machoire', pas=0.034, tris=420, gloss=0.22)
    m.piece(oeuf(0.17, 0.05, 0.36).t(0, 2.065, 1.54), '#ff5f78', 'machoire', pas=0.026, tris=200, gloss=0.5)
    # pattes
    for n, x, z in (('fl', 0.40, 0.42), ('fr', -0.40, 0.42), ('bl', 0.38, -1.12), ('br', -0.38, -1.12)):
        av = n[0] == 'f'
        m.os += [('patte.' + n, 'corps', x, 1.22, z), ('bas.' + n, 'patte.' + n, x, 0.62, z + (0.02 if av else -0.14))]
        zg = z + (0.02 if av else -0.14)
        os_ = _suite([(x, 1.3, z), (x, 0.62, zg), (x, 0.0, z + 0.05)], ['patte.' + n, 'bas.' + n])
        j = fond(0.10, gelule((x, 1.25, z), (x, 0.62, zg), 0.29 if av else 0.34, 0.17), gelule((x, 0.62, zg), (x, 0.17, z + 0.02), 0.165, 0.155), oeuf(0.225, 0.15, 0.29).t(x, 0.145, z + 0.12)) & plan([0, -1, 0], 0)
        m.piece(j, noir, os_, pas=0.036, tris=620, gloss=0.3)
        m.piece(j.gonfle(0.011) & plan([0, 1, -0.15], 0.27 - z * 0.15), feu, os_, pas=0.033, tris=360, gloss=0.2)
        for k in (-0.115, 0, 0.115):
            m.piece(gelule((x + k, 0.10, z + 0.34 - abs(k) * 0.35), (x + k, 0.045, z + 0.455 - abs(k) * 0.35), 0.042, 0.012), '#fff4dc', 'bas.' + n, pas=0.0175, tris=60, gloss=0.5)
    P = [(0, 1.62, -1.45), (0, 1.98, -1.78), (0, 2.42, -1.82), (0, 2.78, -1.60)]
    m.os += [('queue0', 'corps', *P[0]), ('queue1', 'queue0', *P[1]), ('queue2', 'queue1', *P[2])]
    m.piece(tube([(*P[0], 0.17), (*P[1], 0.15), (*P[2], 0.12), (*P[3], 0.03)], 5), noir, _suite(P, ['queue0', 'queue1', 'queue2']), pas=0.034, tris=420, gloss=0.3)
    return m


def liste():
    return {'elephant': elephant, 'chien': chien}
