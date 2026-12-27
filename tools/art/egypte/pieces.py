"""Ce qui revient d'un bâtiment à l'autre : couleurs, portes, échelles, palmiers, sacs, briques."""
from studio import *
import studio

BRIQUE, BRIQUE2, ENDUIT, CHAUX = '#c98a50', '#a9683a', '#f0d3a0', '#fff0d2'
BOIS, BOIS2, CHAUME, OSIER = '#9a5f33', '#6b3f22', '#e2b25a', '#d9a04c'
TURQ, LAPIS, ROUGE, JAUNE, VERT = '#16b3a4', '#2c62d6', '#cf4a30', '#f0ae2d', '#3fa35c'
FEUILLE, FEUILLE2, FEUILLE3 = '#3f9a3a', '#6fbe42', '#2c7a3c'
TERRE, SABLE, PIERRE, CUIT = '#4a322b', '#e8c48c', '#efe2c4', '#cf6a3a'
BLE, BLE2 = '#f6c445', '#ffdf7a'


def mur(c=BRIQUE, **k):
    a = dict(grain='brique', force=0.55, var=0.12, masque=0.42, c2=BRIQUE2); a.update(k)
    return peint(c, **a)


def enduit(c=ENDUIT, **k):
    a = dict(grain='brique', force=0.4, var=0.07, masque=0.30, c2='#c08a58', bord=0.5); a.update(k)
    return peint(c, **a)


bois = lambda c=BOIS, axe='z': peint(c, grain='bois', force=0.5, var=0.12, axe=axe, bord=0.5)
osier = lambda c=OSIER: peint(c, grain='toile', force=0.6, ech=0.35, var=0.1)
cuit = lambda c=CUIT: peint(c, var=0.10, rug=0.6, brillant=0.35, bord=0.5)
vert = lambda c=FEUILLE: peint(c, var=0.16, rug=0.6, brillant=0.25, bord=0.35, creux=0.7, dist=0.35)


def porte(x, y, z, w, h, face='g', c=TURQ, cadre=BOIS2, linteau=True):
    """Porte sur la face gauche (-y) ou droite (+x)."""
    def b(u, v, k, lu, ep, lh, m, bb=0.02):
        # u le long du mur, k vers l'extérieur
        if face == 'g': return boite(x + u, y - k, z + v, lu, ep, lh, m, b=bb, bruit=0.004, fin=1)
        return boite(x + k, y + u, z + v, ep, lu, lh, m, b=bb, bruit=0.004, fin=1)
    b(0, 0, -0.03, w, 0.06, h, peint('#2a1420', creux=0, bord=0, var=0), 0)
    n = 4
    for i in range(n):
        b(-w / 2 + (i + 0.5) * w / n, 0, 0.012, w / n * 0.93, 0.05, h * 0.97, bois(c, 'z'), 0.012)
    for v in (0.2, 0.7): b(0, h * v, 0.045, w * 0.94, 0.03, 0.05, bois(cadre, 'x' if face == 'g' else 'y'), 0.012)
    for s in (-1, 1): b(s * (w / 2 + 0.045), 0, 0.03, 0.085, 0.10, h * 1.03, bois(cadre, 'z'), 0.025)
    if linteau: b(0, h * 1.02, 0.045, w + 0.32, 0.14, 0.11, bois(cadre, 'x' if face == 'g' else 'y'), 0.035)


def fenetre(x, y, z, w, h, face='g', c=ROUGE):
    def b(u, v, k, lu, ep, lh, m, bb=0.012):
        if face == 'g': return boite(x + u, y - k, z + v, lu, ep, lh, m, b=bb, bruit=0.0, fin=1)
        return boite(x + k, y + u, z + v, ep, lu, lh, m, b=bb, bruit=0.0, fin=1)
    b(0, 0, -0.03, w, 0.06, h, peint('#2a1420', creux=0, bord=0, var=0), 0)
    b(0, -0.05, 0.03, w + 0.12, 0.10, 0.06, bois(BOIS2, 'x'), 0.02)
    b(0, h, 0.03, w + 0.12, 0.10, 0.07, bois(BOIS2, 'x'), 0.02)
    n = max(2, int(w / 0.085))
    for i in range(n): b(-w / 2 + (i + 0.5) * w / n, 0, 0.005, w / n * 0.42, 0.04, h, bois(c, 'z'), 0.008)


def poutres(x, y, z, L, n, face='g', r=0.045, sort=0.13, m=None):
    """Bouts de troncs de palmier qui dépassent sous le toit."""
    m = m or bois(BOIS, 'y' if face == 'g' else 'x')
    for i in range(n):
        u = -L / 2 + (i + 0.5) * L / n
        k = sort * (0.85 + 0.3 * studio.R.random())
        if face == 'g': rondin((x + u, y + 0.1, z), (x + u, y - k, z), r, m, seg=10)
        else: rondin((x - 0.1, y + u, z), (x + k, y + u, z), r, m, seg=10)


def echelle(p, q, w=0.26, n=6, r=0.026):
    p, q = Vector(p), Vector(q)
    lat = (q - p).cross(Vector((0, 0, 1)))
    lat = lat.normalized() * w / 2
    m = bois(BOIS)
    for s in (-1, 1): rondin(p + lat * s - (q - p) * 0.02, q + lat * s + (q - p) * 0.12, r, m, seg=8)
    for i in range(n):
        c = p + (q - p) * (i + 0.6) / n
        rondin(c - lat * 1.25, c + lat * 1.25, r * 0.8, m, seg=8)


def brique(x, y, z, rot=0, e=1.0, m=None):
    k = studio.R.choice([BRIQUE, '#d59a5e', '#b97a45'])
    return boite(x, y, z, 0.27 * e, 0.14 * e, 0.095 * e, m or peint(k, var=0.08, bord=0.55, grain='crepi', force=0.3), b=0.022 * e, bruit=0.0, rot=rot, fin=0)


def pile_briques(x, y, z, nx=3, ny=2, nz=4, e=1.0, rot=0):
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    for k in range(nz):
        for i in range(nx):
            for j in range(ny):
                if k == nz - 1 and studio.R.random() < 0.4: continue
                u, v = ((i - (nx - 1) / 2) * 0.29 * e, (j - (ny - 1) / 2) * 0.16 * e) if k % 2 == 0 else ((j - (ny - 1) / 2) * 0.29 * e, (i - (nx - 1) / 2) * 0.16 * e)
                if k % 2 and nx != ny: u, v = (i - (nx - 1) / 2) * 0.29 * e, (j - (ny - 1) / 2) * 0.16 * e
                brique(x + u * c - v * s, y + u * s + v * c, z + k * 0.098 * e, rot + studio.R.uniform(-5, 5), e)


def sac(x, y, z, e=1.0, c='#e9d2a0', plein=None):
    r = studio.R.random() * 6
    o = tour(x, y, z, [(0.12, 0), (0.22, 0.04), (0.25, 0.18), (0.2, 0.32), (0.10, 0.38), (0.075, 0.41), (0.12, 0.47)], peint(c, grain='toile', ech=0.3, force=0.4, var=0.1), 18, e)
    main(o, 0.014 * e, 4, 1); o.rotation_euler = (0, 0, r)
    o = tour(x, y, z + 0.385 * e, [(0.085, 0), (0.092, 0.015), (0.085, 0.03)], peint('#a5552e'), 14, e)


def panier(x, y, z, e=1.0, plein=BLE):
    jarre(x, y, z, e, osier(), 'panier', dedans='#7a4a22')
    if plein:
        o = sphere(x, y, z + 0.30 * e, 0.31 * e, 0.31 * e, 0.15 * e, peint(plein, grain='crepi', ech=0.25, force=0.9, var=0.12), 3)


def gerbe(x, y, z, e=1.0, couchee=False):
    """Une gerbe de blé liée."""
    m, m2 = peint(BLE, grain='chaume', ech=0.6, force=0.8, var=0.12), peint(BLE2, var=0.1)
    o = tour(0, 0, 0, [(0.15, 0), (0.12, 0.16), (0.085, 0.3), (0.12, 0.44), (0.17, 0.56)], m, 16, e)
    L = [o, tour(0, 0, 0.27 * e, [(0.095, 0), (0.105, 0.02), (0.095, 0.045)], peint('#a5552e'), 14, e)]
    for i in range(11):
        a, k = studio.R.random() * 6.28, math.sqrt(studio.R.random()) * 0.15
        L.append(sphere(k * math.cos(a) * e, k * math.sin(a) * e, (0.6 + 0.05 * studio.R.random()) * e, 0.032 * e, 0.032 * e, 0.075 * e, m2, 1))
    M = Matrix.Translation((x, y, z + (0.13 * e if couchee else 0))) @ Matrix.Rotation(studio.R.random() * 6.28, 4, 'Z') @ (Matrix.Rotation(math.radians(82), 4, 'X') if couchee else Matrix.Rotation(math.radians(studio.R.uniform(-7, 7)), 4, 'X'))
    for q in L:
        bpy.context.view_layer.update(); q.matrix_world = M @ q.matrix_world
    return L


def palmier(x, y, h=2.3, e=1.0, penche=(0.25, 0.1), dattes=True, n=15, graine=1):
    r = random.Random(graine)
    base = Vector((x, y, 0))
    bois_ = peint('#a87245', grain='crepi', ech=0.5, force=0.5, var=0.14, bord=0.6)
    k = 13
    pts = []
    for i in range(k + 1):
        t = i / k
        pts.append(base + Vector((penche[0] * t * t * h * 0.4, penche[1] * t * t * h * 0.4, h * t)))
    # tronc : bagues emboîtées
    for i in range(k):
        a, b = pts[i], pts[i + 1]
        rr = (0.15 - 0.055 * (i / k)) * e * (1.18 if i == 0 else 1)
        o = tour(0, 0, 0, [(rr * 0.80, -0.02), (rr * 1.18, (b - a).length * 0.86), (rr * 0.9, (b - a).length)], bois_, 10)
        o.location, o.rotation_mode, o.rotation_quaternion = a, 'QUATERNION', (b - a).to_track_quat('Z', 'Y')
    s = pts[-1]
    sphere(s.x, s.y, s.z, 0.13 * e, 0.13 * e, 0.12 * e, peint('#8a5a30'), 2)
    tons = [vert(FEUILLE), vert(FEUILLE2), vert(FEUILLE3)]
    for etage, (nb, mont, lg, ch) in enumerate(((int(n * 0.5), 0.10, 1.05, 0.95), (int(n * 0.45), 0.62, 0.98, 0.72), (max(3, n // 4), 1.5, 0.66, 0.30))):
        for i in range(nb):
            a = 2 * math.pi * (i + 0.5 * etage) / nb + r.uniform(-0.16, 0.16)
            d = Vector((math.cos(a), math.sin(a), mont + r.uniform(-0.1, 0.1)))
            feuille(s + Vector((0, 0, 0.03)), d, lg * e * r.uniform(0.92, 1.1), 0.20 * e, ch * e * r.uniform(0.85, 1.12), tons[(i + etage) % 3], dents=7, pli=0.55)
    if dattes:
        for a in (3.9, 5.3, 0.5):
            for i in range(9):
                q = s + Vector((math.cos(a) * 0.2, math.sin(a) * 0.2, -0.12 - 0.035 * i)) + Vector((r.uniform(-0.07, 0.07), r.uniform(-0.07, 0.07), 0))
                sphere(q.x, q.y, q.z, 0.042 * e, 0.042 * e, 0.055 * e, peint('#e0701c', brillant=0.5, rug=0.4), 1)


def buisson(x, y, e=1.0, n=11, c=(FEUILLE, FEUILLE2), graine=2):
    r = random.Random(graine)
    for i in range(n):
        a = 2 * math.pi * i / n + r.uniform(-0.3, 0.3)
        feuille((x, y, 0.02), (math.cos(a), math.sin(a), 0.9 + r.random() * 1.6), 0.42 * e * r.uniform(0.7, 1.15), 0.07 * e, 0.12 * e, vert(c[i % len(c)]), n=6, pli=0.4)


def papyrus(x, y, e=1.0, n=9, graine=3):
    r = random.Random(graine)
    for i in range(n):
        a, k = r.random() * 6.28, math.sqrt(r.random()) * 0.26 * e
        p = Vector((x + k * math.cos(a), y + k * math.sin(a), 0))
        h = (0.62 + r.random() * 0.5) * e
        q = p + Vector((r.uniform(-0.12, 0.12) * e, r.uniform(-0.12, 0.12) * e, h))
        rondin(p, q, 0.018 * e, vert(FEUILLE3), 0.012 * e, 6, False)
        for j in range(13):
            b = 2 * math.pi * j / 13 + r.random()
            feuille(q, (math.cos(b), math.sin(b), 0.8 + 0.5 * (j % 2)), 0.21 * e, 0.012 * e, 0.13 * e, vert(FEUILLE2), n=4, pli=0.2)


def natte(x, y, w, d, c1=CHAUME, c2='#c98f3e', rot=0, n=6):
    a, b = w / 2, d / 2
    V = [(-a, -b, 0.012), (a, -b, 0.012), (a, b, 0.012), (-a, b, 0.012)]
    o = maille('natte', V, [(0, 1, 2, 3)], rayures(c1, c2, n), uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = 0.022; s.offset = 1
    o.location, o.rotation_euler = (x, y, 0), (0, 0, math.radians(rot))
    return o


def cour(n, c='#dcb27a', retrait=0.10, h=0.05, bord=None):
    """Sol battu : une dalle de terre claire, aux bords irréguliers, qui assoit le bâtiment."""
    a = n / 2 - retrait
    V, k = [], 44
    for i in range(k):
        t = 2 * math.pi * i / k
        cx, cy = math.cos(t), math.sin(t)
        q = max(abs(cx), abs(cy)) ** 0.82
        u, v = cx / q * a, cy / q * a
        z = noise.noise(Vector((u * 1.3, v * 1.3, 3.1))) * 0.07
        V.append((u * (1 + z), v * (1 + z), 0))
    F = [tuple(range(k))]
    o = maille('cour', V, F, peint(c, grain='crepi', ech=0.9, force=0.35, var=0.10, bord=0.25, creux=0.75, dist=0.6))
    s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = h; s.offset = 1
    biseau(o, h * 0.45, 2)
    return o
