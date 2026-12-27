"""Les huit escales, en maquettes posées sur un socle. L'Égypte est peinte ; les autres sont en argile, parce qu'on ne peut pas encore y jouer."""
import sys, time
from decor import *
from maisons import *

ARG, ARG2, ARG3 = '#dcc3ab', '#cdb096', '#e9d5c0'
CLAIR = lambda c=ARG, **k: peint(c, rug=0.85, var=0.05, bord=0.35, creux=0.75, dist=0.45, **k)


def socle(n=4.0, c=ARG2, dessus=ARG, h=0.42):
    """Une dalle épaisse aux coins ronds."""
    a, r = n / 2, 0.42; P = []
    for q in range(4):
        cx, cy = (a - r) * (1, -1, -1, 1)[q], (a - r) * (1, 1, -1, -1)[q]
        for i in range(9): t = math.pi / 2 * (q + i / 8); P.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    N = len(P)
    def anneau(z, e): return [(x * e, y * e, z) for x, y in P]
    V = anneau(-h, 0.93) + anneau(-0.06, 1.0) + anneau(0, 0.985); F = []
    for k in range(2):
        for i in range(N): j = (i + 1) % N; F.append((k * N + i, k * N + j, (k + 1) * N + j, (k + 1) * N + i))
    maille('socle', V, F, peint(c, var=0.08, grain='pierre', force=0.25), lisse=False)
    maille('dessus', [(x * 0.985, y * 0.985, 0) for x, y in P], [tuple(range(N))], peint(dessus, var=0.12, grain='crepi', force=0.3), lisse=False)


def toit(x, y, z, w, d, h, m, faite=0.0, leve=0.16, courbe=1.55, ep=0.05):
    """Toit à quatre pans dont les coins se relèvent."""
    S, Q = 7, 8; V, F = [], []
    for i in range(S + 1):
        s = i / S; a, b = w / 2 * (1 - s) + faite / 2 * s, d / 2 * (1 - s) + 0.001
        ring = []
        for k in range(4):
            for q in range(Q):
                t = -1 + 2 * q / Q; ring.append([(t, -1), (1, t), (-t, 1), (-1, -t)][k])
        for (u, v) in ring: V.append((x + u * a, y + v * b, z + h * s ** courbe + leve * (abs(u) * abs(v)) ** 3 * (1 - s) ** 2))
    n = 4 * Q
    for i in range(S):
        for q in range(n): r = (q + 1) % n; F.append((i * n + q, i * n + r, (i + 1) * n + r, (i + 1) * n + q))
    o = maille('toit', V, F, m); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = ep; s.offset = 1; return o


def arche(x0, x1, z0, z1, y, ep, m, k=0.72):
    """Une travée percée d'un arc en plein cintre, dans le plan x-z."""
    w = x1 - x0; r = w * k / 2; xc = (x0 + x1) / 2; hs = max(z0 + 0.02, z1 - r - (z1 - z0) * 0.16); L = 14
    A_ = [(xc + r, z0)] + [(xc + r * math.cos(math.pi * i / L), hs + r * math.sin(math.pi * i / L)) for i in range(L + 1)] + [(xc - r, z0)]
    B_ = [(x1, z0), (x1, z1)] + [(xc + r * math.cos(math.pi * i / L), z1) for i in range(1, L)] + [(x0, z1), (x0, z0)]
    B_ = [(x1, z0)] + [(x1 if i == 0 else x0 if i == L else xc + r * math.cos(math.pi * i / L), z1) for i in range(L + 1)] + [(x0, z0)]
    n = len(A_); V = []
    for yy in (y - ep / 2, y + ep / 2): V += [(a, yy, b) for a, b in A_] + [(a, yy, b) for a, b in B_]
    F = []
    for i in range(n - 1):
        F.append((i, i + 1, n + i + 1, n + i)); F.append((2 * n + i, 3 * n + i, 3 * n + i + 1, 2 * n + i + 1)); F.append((i, 2 * n + i, 2 * n + i + 1, i + 1))
    F += [(n + i, n + i + 1, 3 * n + i + 1, 3 * n + i) for i in range(n - 1)]
    o = maille('arche', V, F, m, lisse=False); biseau(o, 0.012, 2); return o


def arbre(x, y, h, m, t=None, n=5, r=0.26):
    rondin((x, y, 0), (x, y, h), 0.045, t or CLAIR(ARG2), 0.03, 8); R = random.Random(int(x * 31 + y * 17))
    for i in range(n): a = i * 6.28 / n + R.random(); sphere(x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62, h + R.random() * r * 0.8, r * (0.7 + R.random() * 0.4), r * (0.7 + R.random() * 0.4), r * 0.62, m, 2)


def cypres(x, y, h, m): tour(x, y, 0, [(0.02, 0), (h * 0.13, h * 0.12), (h * 0.15, h * 0.36), (h * 0.11, h * 0.7), (0.001, h)], m, 14)


def lisse(x, y, b, h, rot):
    """Pyramide achevée : une face au soleil, une face à l'ombre, la pointe blanche."""
    jour, nuit = peint('#fff4d8', grain='brique', ech=0.62, force=0.14, var=0.05, masque=1.0, c2='#f8e7c0', bord=0.3, creux=0.3, rug=0.55), peint('#e6c083', grain='brique', ech=0.62, force=0.14, var=0.06, masque=1.0, c2='#dcb373', bord=0.3, creux=0.3, rug=0.6)
    t = math.radians(rot); P = [(x + b * 0.7071 * math.cos(t + math.pi / 4 + k * math.pi / 2), y + b * 0.7071 * math.sin(t + math.pi / 4 + k * math.pi / 2)) for k in range(4)]
    k = 0.88; Q = [(x + (a - x) * (1 - k), y + (c - y) * (1 - k)) for a, c in P]
    o = maille('pyr', [(*q, 0) for q in P] + [(*q, h * k) for q in Q], [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4, 5, 6, 7)], jour, lisse=False); o.data.materials.append(nuit)
    for f in o.data.polygons: f.material_index = int(f.normal.x > 0.2)
    g = 1.12; Q = [(x + (a - x) * (1 - k) * g, y + (c - y) * (1 - k) * g) for a, c in P]
    o = maille('pointe', [(*q, h * k) for q in Q] + [(x, y, h * 1.02)], [(i, (i + 1) % 4, 4) for i in range(4)] + [(3, 2, 1, 0)], peint('#fffdf2', var=0.02, rug=0.4, brillant=0.5), lisse=False); o.data.materials.append(peint('#f0cf8c', var=0.02))
    for f in o.data.polygons: f.material_index = int(f.normal.x > 0.2)


# ------------------------------------------------------------------ les escales
def egypte():
    socle(c='#c98f4e', dessus='#e6b970')
    # le fleuve en travers du coin avant, la plaine, la pyramide
    eau = peint('#1fa3b8', var=0.12, bord=0, creux=0.1, rug=0.2, brillant=0.6)
    # la rive serpente ; l'eau épouse les coins ronds du socle, un liseré d'écume la borde
    rive = [(1.955, 0.10), (1.35, -0.18), (0.9, -0.62), (0.1, -0.70), (-0.7, -1.02), (-1.3, -0.98), (-1.955, -1.12)]
    for _ in range(3): rive = [rive[0]] + [q for a, b in zip(rive, rive[1:]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))] + [rive[-1]]
    coin = lambda cx, cy, t0: [(cx + 0.40 * math.cos(t0 + math.pi / 2 * i / 8), cy + 0.40 * math.sin(t0 + math.pi / 2 * i / 8)) for i in range(9)]
    bas = coin(-1.555, -1.555, math.pi) + coin(1.555, -1.555, 1.5 * math.pi)
    for (e, z, m) in ((0.075, 0.006, peint('#fff3d2', var=0.05, bord=0, creux=0)), (0.0, 0.012, eau)):
        P = [(x, y + e, z) for x, y in rive] + [(x, y, z) for x, y in bas]; maille('eau', P, [tuple(range(len(P)))], m, lisse=False)
    for (x, y, rx, ry) in ((-1.2, -0.62, 0.72, 0.40), (0.0, -0.34, 0.95, 0.36), (1.3, 0.35, 0.62, 0.42)): sphere(x, y, -0.05, rx, ry, 0.085, peint('#7fb83a', var=0.2, creux=0.2), 3)
    # la grande pyramide, de trois quarts : une face au soleil, une à l'ombre ; une plus petite derrière
    lisse(-0.30, 0.62, 2.15, 1.98, 78); lisse(1.36, 1.46, 0.80, 0.74, 78)
    palmier(-1.62, -0.42, 1.25, 0.62, (0.2, 0.0), True, 12, 1); palmier(1.52, 0.62, 1.45, 0.66, (-0.15, 0.15), True, 12, 3); palmier(-1.55, 1.35, 1.05, 0.55, (0.1, 0.1), False, 11, 5)
    papyrus(-0.72, -0.98, 0.62, 7, 2); papyrus(1.18, -0.42, 0.55, 6, 5)
    av = set(bpy.data.objects); maison2(); neufs = [o for o in bpy.data.objects if o not in av]
    M = Matrix.Translation((0.72, -0.12, 0.0)) @ Matrix.Scale(0.36, 4)
    bpy.context.view_layer.update()
    for o in neufs: o.matrix_world = M @ o.matrix_world
    av = set(bpy.data.objects); T['bateau_cedre'][0](); neufs = [o for o in bpy.data.objects if o not in av]; bpy.context.view_layer.update(); M = Matrix.Translation((0.55, -1.38, 0.01)) @ Matrix.Scale(0.42, 4)
    for o in neufs: o.matrix_world = M @ o.matrix_world
    # le bateau se fabrique en travers et fait tourner toute la scène : on la remet dans l'axe de la carte
    bpy.context.view_layer.update(); M = Matrix.Rotation(math.radians(-45), 4, 'Z')
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.parent is None: o.matrix_world = M @ o.matrix_world


def grece():
    socle(); m, m2, m3 = CLAIR(ARG3), CLAIR(ARG), CLAIR(ARG2)
    sphere(0, 0.3, -0.36, 1.78, 1.52, 0.56, CLAIR(ARG2, grain='pierre', force=0.5), 4, 0.05)
    for i in range(3): boite(0, 0.35, 0.16 + i * 0.09, 2.62 - i * 0.16, 1.82 - i * 0.16, 0.09, m2, b=0.015, bruit=0, fin=0)
    boite(0, 0.35, 0.43, 1.55, 0.80, 0.98, m3, b=0.02, bruit=0, fin=0)
    def col(x, y): tour(x, y, 0.43, [(0.10, 0), (0.098, 0.3), (0.082, 0.94), (0.10, 0.97), (0.14, 1.02)], m, 14); boite(x, y, 1.44, 0.29, 0.29, 0.05, m, b=0.01, bruit=0, fin=0)
    for i in range(7): col(-1.02 + i * 0.34, -0.33); col(-1.02 + i * 0.34, 1.03)
    for i in range(1, 4): col(-1.02, -0.33 + i * 0.34); col(1.02, -0.33 + i * 0.34)
    boite(0, 0.35, 1.49, 2.36, 1.68, 0.12, m, b=0.012, bruit=0, fin=0); boite(0, 0.35, 1.61, 2.44, 1.76, 0.12, m2, b=0.012, bruit=0, fin=0)
    a, b, h = 1.28, 0.94, 0.46
    V = [(-a, 0.35 - b, 1.73), (a, 0.35 - b, 1.73), (a, 0.35 + b, 1.73), (-a, 0.35 + b, 1.73), (-a, 0.35, 1.73 + h), (a, 0.35, 1.73 + h)]
    maille('toit', V, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (3, 2, 1, 0)], m3, lisse=False)
    for (x, y, h) in ((-1.62, -0.9, 0.95), (1.62, -0.55, 1.1), (1.5, 1.55, 0.9)): cypres(x, y, h, CLAIR(ARG2))
    arbre(-1.3, -1.45, 0.42, CLAIR(ARG)); arbre(0.95, -1.5, 0.38, CLAIR(ARG)); boite(-0.1, -1.35, 0, 0.42, 0.42, 0.34, m2, b=0.02, bruit=0, fin=0); tour(-0.1, -1.35, 0.34, [(0.12, 0), (0.16, 0.2), (0.09, 0.32), (0.10, 0.4)], m, 14)


def rome():
    socle(); m, m2, m3 = CLAIR(ARG3), CLAIR(ARG), CLAIR(ARG2)
    # l'aqueduc, deux rangs d'arcs
    for i in range(5): arche(-1.95 + i * 0.78, -1.95 + (i + 1) * 0.78, 0, 1.12, 1.0, 0.36, m)
    boite(0, 1.0, 1.12, 3.95, 0.44, 0.08, m3, b=0.012, bruit=0, fin=0)
    for i in range(10): arche(-1.95 + i * 0.39, -1.95 + (i + 1) * 0.39, 1.2, 1.78, 1.0, 0.28, m2)
    boite(0, 1.0, 1.78, 3.95, 0.38, 0.16, m, b=0.012, bruit=0, fin=0)
    # l'amphithéâtre
    C = (-0.35, -0.72)
    for k, (r, h) in enumerate(((1.02, 0.42), (0.98, 0.80), (0.94, 1.12))):
        for i in range(20):
            if k == 2 and 2 <= i <= 6: continue
            a0, a1 = 6.283 * i / 20, 6.283 * (i + 1) / 20; am = (a0 + a1) / 2; w = 2 * r * math.sin(math.pi / 20)
            o = arche(-w / 2, w / 2, (0, 0.42, 0.80)[k], h, 0, 0.14, (m, m2, m)[k], 0.6); o.location = (C[0] + math.cos(am) * r, C[1] + math.sin(am) * r, 0); o.rotation_euler = (0, 0, am + math.pi / 2)
    for i in range(5): tour(C[0], C[1], 0, [(0.90 - i * 0.1, 0), (0.90 - i * 0.1, 0.62 - i * 0.12), (0.80 - i * 0.1, 0.62 - i * 0.12)], (m2, m3)[i % 2], 40, ouvert=True)
    tour(C[0], C[1], 0.02, [(0.42, 0), (0.001, 0.001)], m3, 30, ouvert=True)
    for (x, y, h) in ((1.55, -1.2, 1.0), (1.2, -1.55, 0.8), (1.62, -0.4, 0.9)): cypres(x, y, h, CLAIR(ARG2))
    tour(1.05, -0.35, 0, [(0.2, 0), (0.2, 0.1), (0.1, 0.14), (0.09, 0.9), (0.16, 0.98), (0.001, 1.0)], m, 16)


def maya():
    socle(); m, m2, m3 = CLAIR(ARG3), CLAIR(ARG), CLAIR(ARG2)
    n = 9; B, H = 2.5, 1.62
    for i in range(n): k = 1 - i / n * 0.72; boite(0.05, 0.35, i * H / n, B * k, B * k, H / n, (m2, m)[i % 2], fruit=0.02, b=0.015, bruit=0, fin=0)
    s = 26
    for i in range(s): t = i / s; y = 0.35 - B / 2 * (1 - t * 0.72) - 0.10; boite(0.05, y + 0.10, i * H / s, 0.62, 0.36, H / s + 0.002, m3 if i % 2 else m, b=0.004, bruit=0, fin=0)
    for q in (-0.36, 0.36): rondin((0.05 + q, 0.35 - B / 2 - 0.12, 0.02), (0.05 + q, 0.35 - B / 2 * 0.28 - 0.06, H), 0.05, m2, seg=8)
    boite(0.05, 0.40, H, 0.62, 0.50, 0.44, m, fruit=0.02, b=0.015, bruit=0, fin=0); boite(0.05, 0.145, H, 0.17, 0.02, 0.30, peint('#7a5a4a', creux=0), b=0, bruit=0, fin=0); boite(0.05, 0.40, H + 0.44, 0.68, 0.56, 0.08, m3, b=0.015, bruit=0, fin=0); boite(0.05, 0.42, H + 0.52, 0.46, 0.18, 0.26, m2, fruit=0.03, b=0.015, bruit=0, fin=0)
    for (x, y, h) in ((-1.55, -1.1, 0.72), (-1.62, 0.1, 0.9), (1.6, -0.9, 0.8), (1.66, 0.5, 0.95), (-1.2, -1.62, 0.55), (1.15, -1.6, 0.6)): arbre(x, y, h, CLAIR((ARG, ARG2)[int(h * 100) % 2]), n=7, r=0.34)
    boite(-0.72, -1.45, 0, 0.24, 0.12, 0.66, m3, b=0.03, bruit=0.01, fin=1)


def chine():
    socle(); m, m2, m3 = CLAIR(ARG3), CLAIR(ARG), CLAIR(ARG2)
    boite(0, 0.35, 0, 2.5, 2.5, 0.16, m2, b=0.02, bruit=0, fin=0); boite(0, 0.35, 0.16, 2.1, 2.1, 0.12, m, b=0.02, bruit=0, fin=0)
    # la pagode carrée des Tang, sept étages qui se resserrent
    z = 0.28
    for i in range(7):
        w = 1.36 - i * 0.135; h = 0.40 - i * 0.026
        boite(0, 0.35, z, w, w, h, m, fruit=0.012, b=0.01, bruit=0, fin=0)
        for q in range(4): a = (q - 1.5) * w / 4.2; boite(a, 0.35 - w / 2 - 0.004, z + 0.02, 0.035, 0.03, h - 0.04, m2, b=0, bruit=0, fin=0); boite(w / 2 + 0.004, 0.35 + a, z + 0.02, 0.03, 0.035, h - 0.04, m2, b=0, bruit=0, fin=0)
        boite(0, 0.35 - w / 2 - 0.006, z + 0.02, w * 0.17, 0.03, h * 0.62, peint('#6d4f42', creux=0), b=0, bruit=0, fin=0); boite(w / 2 + 0.006, 0.35, z + 0.02, 0.03, w * 0.17, h * 0.62, peint('#6d4f42', creux=0), b=0, bruit=0, fin=0)
        for q in range(3): e = 0.05 + q * 0.045; boite(0, 0.35, z + h + q * 0.024, w + e * 2, w + e * 2, 0.024, m3 if q % 2 else m2, b=0.004, bruit=0, fin=0)
        z += h + 0.075
    toit(0, 0.35, z - 0.01, 0.72, 0.72, 0.22, m3, leve=0.05); tour(0, 0.35, z + 0.18, [(0.06, 0), (0.09, 0.06), (0.03, 0.12), (0.05, 0.18), (0.001, 0.3)], m, 14)
    # un portique devant
    for x in (-0.62, -0.2, 0.2, 0.62): rondin((x, -1.35, 0), (x, -1.35, 0.56), 0.05, m2, seg=10)
    boite(0, -1.35, 0.54, 1.5, 0.12, 0.08, m, b=0.01, bruit=0, fin=0); toit(0, -1.35, 0.60, 1.9, 0.62, 0.26, m3, faite=1.2, leve=0.12)
    for (x, y, h) in ((-1.5, -0.8, 0.6), (1.55, -0.95, 0.7), (1.6, 0.9, 0.62), (-1.6, 1.1, 0.66)): arbre(x, y, h, CLAIR(ARG2), n=6, r=0.28)


def bagdad():
    socle(); m, m2, m3 = CLAIR(ARG3), CLAIR(ARG), CLAIR(ARG2); C = (0.0, 0.1)
    # la ville ronde : deux enceintes, quatre portes, le palais au centre ; le sol des quartiers passe sous les murs
    maille('cour', [(C[0] + 1.70 * math.cos(6.2832 * i / 72), C[1] + 1.70 * math.sin(6.2832 * i / 72), 0.02) for i in range(72)], [tuple(range(72))], peint(ARG3, var=0.12, grain='crepi', force=0.3), lisse=False)
    for r, h, e in ((1.72, 0.46, 0.13), (1.30, 0.36, 0.09)):
        tour(C[0], C[1], 0, [(r, 0), (r, h), (r - e, h), (r - e, 0)], m2, 72, ouvert=True)
        n = int(r * 30)
        for i in range(n): a = 6.283 * i / n; o = boite(C[0] + math.cos(a) * (r - e / 2), C[1] + math.sin(a) * (r - e / 2), h, e, 0.10, 0.07, m, b=0.006, bruit=0, fin=0, rot=math.degrees(a))
        if r > 1.5:
            for i in range(24): a = 6.283 * (i + 0.5) / 24; tour(C[0] + math.cos(a) * r, C[1] + math.sin(a) * r, 0, [(0.11, 0), (0.10, h + 0.07), (0.001, h + 0.075)], m, 12)
    for q in range(4):
        a = math.pi / 2 * q + math.pi / 4 * 0 - math.pi / 2; x, y = C[0] + math.cos(a) * 1.68, C[1] + math.sin(a) * 1.68
        o = boite(x, y, 0, 0.40, 0.52, 0.74, m, b=0.02, bruit=0, fin=0, rot=math.degrees(a)); sphere(x, y, 0.74, 0.19, 0.19, 0.20, m3, 3); boite(C[0] + math.cos(a) * 1.885, C[1] + math.sin(a) * 1.885, 0, 0.02, 0.20, 0.42, peint('#6d4f42', creux=0), b=0, bruit=0, fin=0, rot=math.degrees(a))
    boite(C[0], C[1], 0, 0.86, 0.86, 0.62, m, b=0.02, bruit=0, fin=0)
    for i in range(4): x, y = C[0] + (0.38, -0.38, -0.38, 0.38)[i], C[1] + (0.38, 0.38, -0.38, -0.38)[i]; tour(x, y, 0, [(0.09, 0), (0.085, 0.80), (0.11, 0.83), (0.001, 0.98)], m2, 12)
    tour(C[0], C[1], 0.62, [(0.34, 0), (0.34, 0.14), (0.37, 0.24), (0.34, 0.42), (0.22, 0.60), (0.08, 0.72), (0.02, 0.80), (0.001, 0.92)], m3, 36)
    r = random.Random(3)
    for i in range(34):
        a, d = r.random() * 6.283, r.uniform(0.74, 1.12)
        if abs(math.sin(2 * a)) < 0.25: continue
        s = r.uniform(0.15, 0.24); boite(C[0] + math.cos(a) * d, C[1] + math.sin(a) * d, 0, s, s, r.uniform(0.14, 0.30), (m, m2, m3)[i % 3], b=0.01, bruit=0, fin=0, rot=math.degrees(a))
    for (x, y) in ((-1.72, -1.6), (1.72, 1.65), (1.75, -1.62)): palmier_nu(x, y, 0.8)


def palmier_nu(x, y, h):
    av = set(bpy.data.objects); palmier(x, y, h, 0.5, (0.05, 0.05), False, 11, int(abs(x * 7)))
    for o in set(bpy.data.objects) - av:
        if o.type == 'MESH' and o.data.materials: o.data.materials.clear(); o.data.materials.append(CLAIR(ARG2))


def mali():
    socle(); m, m2, m3 = CLAIR(ARG3, grain='crepi', force=0.5), CLAIR(ARG, grain='crepi', force=0.5), CLAIR(ARG2); bt = CLAIR('#b8957a')
    boite(0, 0.55, 0, 3.0, 1.7, 0.62, m, fruit=0.03, b=0.07, bruit=0.015)
    for i in range(9): x = -1.36 + i * 0.34; tour(x, -0.30, 0, [(0.12, 0), (0.10, 0.5), (0.06, 0.78), (0.001, 0.90)], m2, 14)
    for i in range(5): y = -0.12 + i * 0.36; tour(1.50, y, 0, [(0.12, 0), (0.10, 0.5), (0.06, 0.78), (0.001, 0.90)], m2, 14)
    # le minaret de banco, hérissé de bois
    def minaret(x, y, b, h, rangs):
        boite(x, y, 0, b, b, h, m, fruit=b * 0.26, b=0.09, bruit=0.018); tour(x, y, h - 0.03, [(b * 0.20, 0), (b * 0.13, 0.10), (0.001, 0.26)], m2, 12)
        for i in range(rangs):
            z = 0.42 + i * (h - 0.5) / rangs; w = b / 2 - b * 0.26 * z / h
            for q in (-0.55, 0, 0.55):
                rondin((x + q * w, y - w + 0.05, z), (x + q * w, y - w - 0.13, z), 0.022, bt, seg=6); rondin((x + w - 0.05, y + q * w, z), (x + w + 0.13, y + q * w, z), 0.022, bt, seg=6)
    minaret(-0.55, 0.62, 1.05, 2.0, 7); minaret(0.92, 0.95, 0.62, 1.35, 4)
    boite(-0.55, -0.32, 0, 0.36, 0.1, 0.46, peint('#6d4f42', creux=0), b=0.02, bruit=0, fin=0)
    for (x, y) in ((-1.62, -1.2), (1.45, -1.35)): palmier_nu(x, y, 1.0)
    for (x, y, r_) in ((-0.62, -1.4, 0.24), (0.1, -1.25, 0.20), (0.62, -1.62, 0.22)): tour(x, y, 0, [(r_, 0), (r_ * 0.98, 0.26)], m2, 18); tour(x, y, 0.24, [(r_ * 1.35, 0), (0.001, 0.34)], m3, 18)


def japon():
    socle(); m, m2, m3 = CLAIR(ARG3), CLAIR(ARG), CLAIR(ARG2)
    # le donjon sur son assise de pierre, toits relevés
    boite(0, 0.35, 0, 2.3, 2.0, 0.74, CLAIR(ARG2, grain='pierre', force=0.7, ech=0.5), fruit=0.26, b=0.03, bruit=0.01)
    z, w, d = 0.74, 1.62, 1.34
    for i in range(4):
        h = 0.42 - i * 0.03
        boite(0, 0.35, z, w, d, h, m, b=0.01, bruit=0, fin=0)
        for q in range(5 - i): a = (q - (4 - i) / 2) * w / (5.4 - i); boite(a, 0.35 - d / 2 - 0.004, z + h * 0.34, 0.07, 0.02, h * 0.34, peint('#6d4f42', creux=0), b=0, bruit=0, fin=0)
        for q in range(4 - min(i, 2)): a = (q - (3 - min(i, 2)) / 2) * d / 4.2; boite(w / 2 + 0.004, 0.35 + a, z + h * 0.34, 0.02, 0.07, h * 0.34, peint('#6d4f42', creux=0), b=0, bruit=0, fin=0)
        toit(0, 0.35, z + h - 0.02, w + 0.62 - i * 0.06, d + 0.62 - i * 0.06, 0.34 if i < 3 else 0.52, m3, faite=0.0 if i < 3 else w * 0.55, leve=0.14)
        if i < 2:
            o = maille('pignon', [(-0.26, 0.35 - d / 2 - 0.24, z + h + 0.04), (0.26, 0.35 - d / 2 - 0.24, z + h + 0.04), (0, 0.35 - d / 2 - 0.24, z + h + 0.30), (0, 0.35 - d / 2 + 0.24, z + h + 0.30)], [(0, 1, 2), (0, 2, 3), (1, 3, 2)], m2, lisse=False)
        z += h + (0.20 if i < 3 else 0); w -= 0.30; d -= 0.27
    for q in (-1, 1): tour(q * 0.17, 0.35, z + h + 0.46, [(0.04, 0), (0.06, 0.05), (0.001, 0.2)], m, 8)
    for (x, y, h) in ((-1.5, -1.05, 0.62), (1.5, -1.15, 0.7), (-0.5, -1.55, 0.5), (1.62, 1.2, 0.7)): arbre(x, y, h, CLAIR(ARG3), n=8, r=0.34)
    boite(0.5, -1.5, 0.10, 0.62, 0.2, 0.05, m2, b=0.01, bruit=0, fin=0)
    for x in (0.26, 0.74): rondin((x, -1.5, 0), (x, -1.5, 0.52), 0.035, m2, seg=8)
    boite(0.5, -1.5, 0.52, 0.78, 0.08, 0.05, m3, b=0.01, bruit=0, fin=0)


L = dict(egypte=egypte, grece=grece, rome=rome, maya=maya, chine=chine, bagdad=bagdad, mali=mali, japon=japon)
if __name__ == '__main__':
    ech = 16 if 'vite' in sys.argv else 26
    for k in ([a for a in sys.argv[1:] if a in L] or L):
        t = time.time(); neuf(ech); studio.R = random.Random(8); L[k]()
        for o in bpy.data.objects:                       # le socle dépasse sous le sol : tout remonte d'autant
            if o.type == 'MESH' and o.parent is None: o.location.z += 0.42
        # deux points d'image par point de texture : c'est la première chose qu'on voit, en grand ; planche.py les cadre toutes pareil
        prend('civ_' + k, 4, 3.1, marge=0.45, e=1.0 if 'vite' in sys.argv else 2.0 if k == 'egypte' else 1.6, ombre=0.45, dossier='/home/claude/rendus/civs'); print(k, round(time.time() - t, 1), flush=True)
