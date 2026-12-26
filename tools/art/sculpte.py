"""Sculpture par fonctions de distance. Les volumes se fondent, se creusent et se peignent, puis deviennent des maillages légers :
chaque pièce est maillée à part (les couleurs se séparent net), l'ombre des creux est calculée sur l'ensemble."""

import numpy as np
import fast_simplification as fs
from skimage.measure import marching_cubes

A = np.asarray


class S:
    """Un volume : une fonction qui donne la distance à sa surface (négative dedans), et sa boîte."""

    def __init__(s, f, lo, hi):
        s.f, s.lo, s.hi = f, np.array(lo, float), np.array(hi, float)

    def __call__(s, p):
        return s.f(p)

    def __or__(a, b):
        return S(lambda p: np.minimum(a.f(p), b.f(p)), np.minimum(a.lo, b.lo), np.maximum(a.hi, b.hi))

    def __and__(a, b):
        return S(lambda p: np.maximum(a.f(p), b.f(p)), np.maximum(a.lo, b.lo), np.minimum(a.hi, b.hi))

    def __sub__(a, b):
        return S(lambda p: np.maximum(a.f(p), -b.f(p)), a.lo, a.hi)

    def t(s, x=0, y=0, z=0):
        v = np.array([x, y, z], np.float32)
        return S(lambda p: s.f(p - v), s.lo + v, s.hi + v)

    def r(s, x=0, y=0, z=0):
        """Tourne l'objet de x, puis y, puis z degrés."""
        a, b, c = np.radians([x, y, z])
        X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
        Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
        Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
        R = Z @ Y @ X
        c8 = np.array([[(s.lo, s.hi)[i][0], (s.lo, s.hi)[j][1], (s.lo, s.hi)[k][2]] for i in (0, 1) for j in (0, 1) for k in (0, 1)]) @ R.T
        R = R.astype(np.float32)
        return S(lambda p: s.f(p @ R), c8.min(0), c8.max(0))

    def e(s, x, y=None, z=None):
        k = np.array([x, x if y is None else y, x if z is None else z], np.float32)
        m = float(k.min())
        return S(lambda p: s.f(p / k) * m, s.lo * k, s.hi * k)

    def gonfle(s, r):
        return S(lambda p: s.f(p) - r, s.lo - r, s.hi + r)

    def coque(s, e):
        return S(lambda p: np.abs(s.f(p)) - e, s.lo - e, s.hi + e)

    def miroir(s):
        """Le même volume des deux côtés (x et -x)."""
        def f(p):
            q = p.copy()
            q[:, 0] = np.abs(q[:, 0])
            return s.f(q)
        m = max(abs(s.lo[0]), abs(s.hi[0]))
        return S(f, [-m, *s.lo[1:]], [m, *s.hi[1:]])

    def bosse(s, g, a):
        """Déforme la surface : g(p) entre -1 et 1, amplitude a."""
        return S(lambda p: s.f(p) - a * g(p), s.lo - a, s.hi + a)


def _smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def lisse(k, *l):
    """Union fondue."""
    def f(p):
        d = l[0].f(p)
        for s in l[1:]:
            d = _smin(d, s.f(p), k)
        return d
    return S(f, np.min([s.lo for s in l], 0) - k / 6, np.max([s.hi for s in l], 0) + k / 6)


def creuse(k, a, *l):
    def f(p):
        d = a.f(p)
        for s in l:
            d = -_smin(-d, s.f(p), k)
        return d
    return S(f, a.lo, a.hi)


def croise(k, a, b):
    return S(lambda p: -_smin(-a.f(p), -b.f(p), k), np.maximum(a.lo, b.lo), np.minimum(a.hi, b.hi))


def _loin(s, p):
    """Distance à la boîte d'un volume : jamais plus que la vraie distance."""
    q = np.maximum(np.maximum(s.lo.astype(np.float32) - p, p - s.hi.astype(np.float32)), 0)
    return np.sqrt((q * q).sum(1))


def uni(*l):
    """Union de beaucoup de volumes : chacun n'est calculé que là où il peut compter."""
    l = list(l)
    def f(p):
        d = np.full(len(p), 1e3, np.float32)
        for s in l:
            b = _loin(s, p)
            k = np.nonzero(b < d)[0]
            if len(k):
                d[k] = np.minimum(d[k], s.f(p[k]))
        return d
    return S(f, np.min([s.lo for s in l], 0), np.max([s.hi for s in l], 0))


def fond(k, *l):
    """Union fondue de beaucoup de volumes."""
    l = list(l)
    def f(p):
        d = np.full(len(p), 1e3, np.float32)
        for s in l:
            b = _loin(s, p)
            i = np.nonzero(b < d + k)[0]
            if len(i):
                d[i] = _smin(d[i], s.f(p[i]).astype(np.float32), k)
        return d
    return S(f, np.min([s.lo for s in l], 0) - k / 6, np.max([s.hi for s in l], 0) + k / 6)


N_ = lambda q: np.sqrt((q * q).sum(1))


def boule(r):
    return S(lambda p: N_(p) - r, [-r] * 3, [r] * 3)


def oeuf(x, y, z):
    r = np.array([x, y, z], np.float32)
    def f(p):
        a = N_(p / r)
        b = N_(p / (r * r))
        return np.where(a < 1e-4, -float(r.min()), a * (a - 1) / np.maximum(b, 1e-6))
    return S(f, -r, r)


def boite(x, y, z, r=0.0):
    """Demi-côtés x, y, z ; arrondi r compris."""
    b = np.array([x, y, z], np.float32) - r
    def f(p):
        q = np.abs(p) - b
        return N_(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - r
    return S(f, [-x, -y, -z], [x, y, z])


def gelule(a, b, ra, rb=None):
    """Deux boules reliées, de rayons différents si on veut."""
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    rb = ra if rb is None else rb
    ba = b - a
    l2 = float(ba @ ba) + 1e-9
    def f(p):
        q = p - a
        h = np.clip((q @ ba) / l2, 0, 1)
        return N_(q - h[:, None] * ba) - (ra + (rb - ra) * h)
    m = max(ra, rb)
    return S(f, np.minimum(a - ra, b - rb), np.maximum(a + ra, b + rb)) if m else None


def spline(pts, n=8):
    """Passe en douceur par tous les points (3 coordonnées, et ce qu'on veut derrière)."""
    p = np.array(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    o = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1 : i + 3]
            o.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    return np.array(o + [p[-2]])


def tube(pts, n=5):
    """Un boudin qui suit une courbe. pts : (x, y, z, rayon)."""
    q = spline(pts, n)
    return uni(*[gelule(a[:3], b[:3], max(a[3], 0.002), max(b[3], 0.002)) for a, b in zip(q[:-1], q[1:])])


def tore(R, r):
    """Couché dans le plan xz."""
    def f(p):
        a = np.sqrt(p[:, 0] ** 2 + p[:, 2] ** 2) - R
        return np.sqrt(a * a + p[:, 1] ** 2) - r
    return S(f, [-R - r, -r, -R - r], [R + r, r, R + r])


def cylindre(r, h, a=0.0):
    """Debout, demi-hauteur h, arrondi a compris."""
    def f(p):
        x = np.sqrt(p[:, 0] ** 2 + p[:, 2] ** 2) - r + a
        y = np.abs(p[:, 1]) - h + a
        return np.minimum(np.maximum(x, y), 0) + np.sqrt(np.maximum(x, 0) ** 2 + np.maximum(y, 0) ** 2) - a
    return S(f, [-r, -h, -r], [r, h, r])


def _poly(V):
    """Distance signée à un polygone du plan."""
    V = np.array(V, np.float32)
    W = np.roll(V, 1, 0)
    def f(x, y):
        d = np.full(x.shape, 1e9, np.float32)
        s = np.ones(x.shape, np.float32)
        for v, w in zip(V, W):
            e = w - v
            ax, ay = x - v[0], y - v[1]
            h = np.clip((ax * e[0] + ay * e[1]) / max(float(e @ e), 1e-12), 0, 1)
            bx, by = ax - e[0] * h, ay - e[1] * h
            d = np.minimum(d, bx * bx + by * by)
            c1, c2, c3 = y >= v[1], y < w[1], e[0] * ay > e[1] * ax
            s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
        return s * np.sqrt(d)
    return f, V.min(0), V.max(0)


def tourne(prof, a=0.0):
    """Tour de potier : profil (rayon, hauteur) autour de l'axe y, arrondi a ajouté."""
    prof = np.array(prof, float)
    if prof[0][0] > 1e-6 or prof[-1][0] > 1e-6:
        prof = np.vstack([[0, prof[0][1]], prof, [0, prof[-1][1]]])
    g, lo, hi = _poly(prof)
    R = hi[0] + a
    return S(lambda p: g(np.sqrt(p[:, 0] ** 2 + p[:, 2] ** 2), p[:, 1]) - a, [-R, lo[1] - a, -R], [R, hi[1] + a, R])


def extrude(poly, h, a=0.0):
    """Un contour du plan xy épaissi de h de chaque côté, arrondi a ajouté."""
    g, lo, hi = _poly(poly)
    def f(p):
        x, y = g(p[:, 0], p[:, 1]), np.abs(p[:, 2]) - h
        return np.minimum(np.maximum(x, y), 0) + np.sqrt(np.maximum(x, 0) ** 2 + np.maximum(y, 0) ** 2) - a
    return S(f, [lo[0] - a, lo[1] - a, -h - a], [hi[0] + a, hi[1] + a, h + a])


def plan(n, d=0.0, L=9.0):
    """Demi-espace du côté opposé à n."""
    n = np.array(n, np.float32)
    n /= np.linalg.norm(n)
    return S(lambda p: p @ n - d, [-L] * 3, [L] * 3)


def pose(surface, forme, e=0.012, devant=True):
    """Une forme plate du plan xy collée sur une surface, épaisse de e : yeux, bouche, rayures."""
    g, lo, hi = _poly(forme) if not callable(forme) else (forme, A(surface.lo[:2]), A(surface.hi[:2]))
    def f(p):
        d = np.maximum(np.abs(surface.f(p)) - e, g(p[:, 0], p[:, 1]))
        return np.maximum(d, -p[:, 2] if devant else p[:, 2])
    z = (0, surface.hi[2] + e) if devant else (surface.lo[2] - e, 0)
    return S(f, [max(lo[0], surface.lo[0]) - e, max(lo[1], surface.lo[1]) - e, z[0]], [min(hi[0], surface.hi[0]) + e, min(hi[1], surface.hi[1]) + e, z[1]])


def arc(x0, x1, y, haut, bas, n=14):
    """Contour d'un sourire (haut et bas : flèche des deux arcs, vers le bas si positive)."""
    t = np.linspace(-1, 1, n)
    x = (x0 + x1) / 2 + (x1 - x0) / 2 * t
    return np.vstack([np.c_[x, y - haut * (1 - t * t)], np.c_[x, y - bas * (1 - t * t)][::-1][1:-1]])


def rond(cx, cy, rx, ry=None, n=24, a0=0, a1=360):
    t = np.radians(np.linspace(a0, a1, n, endpoint=a1 - a0 < 360))
    return np.c_[cx + rx * np.cos(t), cy + (ry or rx) * np.sin(t)]


# ------------------------------------------------------------------ maillage
def grad(s, p, h):
    e = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)
    g = sum(k[None] * s.f(p + k * h)[:, None] for k in e)
    return g / np.maximum(N_(g), 1e-9)[:, None]


def maille(s, pas, tris):
    lo = s.lo - 2.5 * pas
    n = np.ceil((s.hi + 2.5 * pas - lo) / pas).astype(int) + 1
    B = 8
    nb = -(-n // B)
    c = [lo[i] + (np.arange(nb[i]) * B + B / 2 - 0.5) * pas for i in range(3)]
    C = np.stack(np.meshgrid(*c, indexing='ij'), -1).reshape(-1, 3).astype(np.float32)
    d = s.f(C)
    vol = np.repeat(np.repeat(np.repeat(np.sign(d).reshape(nb).astype(np.float32), B, 0), B, 1), B, 2)
    act = np.nonzero(np.abs(d) < B * pas * 1.35)[0]
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    ijk = np.stack(np.unravel_index(act, nb), -1)[:, None] * B + o[None]
    I = ijk.reshape(-1, 3)
    P = (lo + I * pas).astype(np.float32)
    v = np.concatenate([s.f(P[k : k + 400000]) for k in range(0, len(P), 400000)]) if len(P) else np.zeros(0)
    vol[I[:, 0], I[:, 1], I[:, 2]] = v
    vol = vol[: n[0], : n[1], : n[2]]
    V, T, _, _ = marching_cubes(vol, 0, gradient_direction='ascent')
    V = (lo + V * pas).astype(np.float32)
    if len(T) > tris:
        V, T = fs.simplify(V, T.astype(np.int32), target_count=int(tris), agg=5)
        V = V.astype(np.float32)
    g = grad(s, V, pas * 0.4)
    V = V - g * np.clip(s.f(V), -pas * 0.6, pas * 0.6)[:, None]
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (f * g[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    return V, T.astype(np.int64)


def hexa(c):
    return np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)], float) / 255


def chaine(axe, noms, bornes, doux=0.05):
    """Partage la peau entre des os qui se suivent le long d'un axe : bornes entre deux os consécutifs."""
    axe = np.array(axe, float)
    def f(p):
        x = p @ axe
        i = np.zeros(len(p), int)
        w = np.ones(len(p))
        j = np.zeros(len(p), int)
        for k, b in enumerate(bornes):
            i = np.where(x > b, k + 1, i)
        for k, b in enumerate(bornes):
            m = np.abs(x - b) < doux
            u = (x[m] - b) / (2 * doux) + 0.5
            i[m], j[m] = k + 1, k
            w[m] = u * u * (3 - 2 * u)
        return [noms[a] for a in i], [noms[a] for a in j], w
    return f


class Modele:
    def __init__(m, nom, os=(), degrade=None, sol=True, ao=1.0):
        """os : (nom, parent, x, y, z) en plus du squelette commun. degrade : (y bas, y haut) de l'assombrissement."""
        m.nom, m.os, m.p, m.degrade, m.sol, m.ao = nom, list(os), [], degrade, sol, ao

    def piece(m, s, couleur, os=None, pas=0.016, tris=700, gloss=0.12, metal=0.0, lueur=0.0, teinte=None, plis=0, souffle=0.0, ombre=True):
        m.p.append(dict(s=s, c=couleur, os=os, pas=pas, tris=tris, g=gloss, m=metal, l=lueur, t=teinte, v=souffle, o=ombre, n=plis))
        return s

    def cuit(m, detail=1.0, qualite=1.0):
        tout = [q['s'] for q in m.p if q['o']]
        def ens(p):
            d = np.full(len(p), 9.0, np.float32)
            for s in tout:
                k = np.nonzero(np.all((p > s.lo - 0.35) & (p < s.hi + 0.35), 1))[0]
                if len(k):
                    d[k] = np.minimum(d[k], s.f(p[k]))
            return np.minimum(d, p[:, 1]) if m.sol else d
        R = dict(p=[], n=[], c=[], a=[], x=[], t=[], i=[], j=[], w=[])
        b = 0
        for q in m.p:
            V, T = maille(q['s'], q['pas'] / qualite, q['tris'] * detail)
            n = grad(q['s'], V, q['pas'] * 0.45)
            occ = np.zeros(len(V))
            for h, w in ((0.03, 0.34), (0.07, 0.3), (0.14, 0.22), (0.26, 0.14)):
                h *= m.ao
                occ += w * np.clip((h - ens(V + n * h)) / h, 0, 1)
            ao = np.clip(1 - 1.05 * occ, 0, 1)
            c = np.tile(hexa(q['c']), (len(V), 1))
            if q['t'] is not None:
                c = q['t'](V, n, c)
            if m.degrade:
                k = np.clip((V[:, 1] - m.degrade[0]) / (m.degrade[1] - m.degrade[0]), 0, 1)[:, None]
                c = c * (0.76 + 0.24 * k) * (np.array([[0.95, 0.88, 1.08]]) * (1 - k) + k)
            R['p'].append(V); R['n'].append(n); R['c'].append(np.clip(c, 0, 1)); R['a'].append(ao)
            R['x'].append(np.tile([q['g'], q['m'], q['l'], 0], (len(V), 1)).astype(float))
            if q['v']:
                R['x'][-1][:, 3] = q['v'](V) if callable(q['v']) else q['v']
            R['t'].append(T + b)
            o = q['os']
            i, j, w = o(V) if callable(o) else ([o] * len(V), [o] * len(V), np.ones(len(V)))
            R['i'] += list(i); R['j'] += list(j); R['w'].append(w)
            b += len(V)
        for k in 'pncaxtw':
            R[k] = np.concatenate(R[k])
        R['nom'], R['os'] = m.nom, m.os
        return R
