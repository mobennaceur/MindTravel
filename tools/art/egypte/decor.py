from ateliers import *


def copie(o, x, y, z, rot=0, e=1.0, pen=(0, 0)):
    c = bpy.data.objects.new('c', o.data)
    for m in o.modifiers:
        n = c.modifiers.new(m.name, m.type)
        for p in m.bl_rna.properties:
            if not p.is_readonly:
                try: setattr(n, p.identifier, getattr(m, p.identifier))
                except Exception: pass
    c.location, c.rotation_euler, c.scale = (x, y, z), (pen[0], pen[1], rot), (e, e, e)
    bpy.context.scene.collection.objects.link(c)
    return c


def fondu(m, *l, v=0.03, lisse=8):
    """Soude des volumes en une seule peau lisse."""
    bpy.context.view_layer.update()
    bm = bmesh.new()
    dg = bpy.context.evaluated_depsgraph_get()
    for o in l:
        me = o.evaluated_get(dg).to_mesh(); me.transform(o.matrix_world); bm.from_mesh(me); o.evaluated_get(dg).to_mesh_clear()
    me = bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free()
    for o in l: bpy.data.objects.remove(o)
    o = objet('fondu', me, m)
    r = o.modifiers.new('r', 'REMESH'); r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', v, True
    s = o.modifiers.new('s', 'SMOOTH'); s.factor, s.iterations = 0.5, lisse
    return o


def capsule(p, q, r, m=None, r2=None):
    p, q = Vector(p), Vector(q); r2 = r if r2 is None else r2
    n = max((q - p).length, 1e-4)
    prof = [(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(0.02, math.pi / 2, 6)] + [(r2 * math.cos(a), n + r2 * math.sin(a)) for a in np.linspace(0, math.pi / 2 - 0.02, 6)]
    o = tour(0, 0, 0, prof, m, 16); o.location, o.rotation_mode, o.rotation_quaternion = p, 'QUATERNION', (q - p).to_track_quat('Z', 'Y')
    return o


# ------------------------------------------------------------------ champs
def champ(c='#4a322b', sec=False):
    """Parcelle : sillons entre deux petites levées de terre."""
    n = 3
    a = n / 2 - 0.10
    o = boite(0, 0, -0.02, 2 * a, 2 * a, 0.05, peint(c, grain='crepi', force=0.7, var=0.12, rug=0.55 if not sec else 0.9, brillant=0.35 if not sec else 0.1, bord=0.15), b=0.02, bruit=0.01)
    m = peint(c, grain='crepi', force=0.8, var=0.14, rug=0.6 if not sec else 0.9, brillant=0.3 if not sec else 0.1, bord=0.45 if sec else 0.3)
    k = 12
    for i in range(k):
        y = -a + 0.16 + i * (2 * a - 0.32) / (k - 1)
        r = capsule((-a + 0.10, y, 0.015), (a - 0.10, y, 0.015), 0.062, m); main(r, 0.013, 6, 2)
    lv = peint('#8a6242' if not sec else '#c79a66', grain='crepi', force=0.6, var=0.12, bord=0.4)
    for (p, q) in (((-a, -a), (a, -a)), ((a, -a), (a, a)), ((a, a), (-a, a)), ((-a, a), (-a, -a))):
        r = capsule((*p, 0.02), (*q, 0.02), 0.085, lv); main(r, 0.018, 4, 2)


def cellule(etat):
    """Une case de blé : pousse, vert, or, chaume."""
    r = random.Random(5)
    # n = 1 ; quatre rangs suivant x
    if etat == 'pousse':
        f = [feuille((0, 0, 0), (math.cos(a), math.sin(a), 2.0), 0.17, 0.022, 0.03, vert('#8fd84a'), n=4, pli=0.2) for a in (0.3, 2.4, 4.4)]
        for i in range(4):
            for j in range(7):
                x, y = -0.42 + j * 0.14 + r.uniform(-0.03, 0.03), -0.375 + i * 0.25 + r.uniform(-0.03, 0.03)
                for q in f: copie(q, x, y, 0.05, r.random() * 6, r.uniform(0.8, 1.25))
        for q in f: bpy.data.objects.remove(q)
        return
    if etat == 'chaume':
        t = rondin((0, 0, 0), (0, 0, 0.14), 0.014, peint(BLE2, var=0.12), 0.012, 6)
        for i in range(4):
            for j in range(12): copie(t, -0.44 + j * 0.08 + r.uniform(-0.02, 0.02), -0.375 + i * 0.25 + r.uniform(-0.05, 0.05), 0.04, 0, r.uniform(0.7, 1.1), (r.uniform(-0.25, 0.25), r.uniform(-0.25, 0.25)))
        bpy.data.objects.remove(t); return
    v = etat == 'vert'
    tige = rondin((0, 0, 0), (0, 0, 0.50 if v else 0.58), 0.013, vert('#6fbe42') if v else peint('#e8b43c', var=0.12), 0.010, 6)
    ep = sphere(0, 0, 0, 0.034, 0.034, 0.095, vert('#a6dc58') if v else peint(BLE, var=0.12, bord=0.7, brillant=0.3), 2)
    ep.data.transform(Matrix.Diagonal((0.036, 0.036, 0.10, 1))); ep.scale = (1, 1, 1)      # les copies ont leur propre taille
    fe = feuille((0, 0, 0), (1, 0, 1.6), 0.34, 0.022, 0.13, vert('#58ae3c') if v else peint('#e2a834', var=0.1), n=6, pli=0.25)
    for i in range(5):
        for j in range(10):
            x, y = -0.45 + j * 0.10 + r.uniform(-0.03, 0.03), -0.40 + i * 0.20 + r.uniform(-0.05, 0.05)
            e, px, py = r.uniform(0.86, 1.14), r.uniform(-0.12, 0.12), r.uniform(-0.12, 0.12)
            copie(tige, x, y, 0.03, 0, e, (px, py))
            h = (0.55 if v else 0.63) * e
            copie(ep, x + math.sin(py) * h, y - math.sin(px) * h, 0.03 + h, 0, e, (px * 2.4, py * 2.4 + (0 if v else 0.25)))
            if (i + j) % 2 == 0: copie(fe, x, y, 0.10, r.random() * 6.28, e)
    for q in (tige, ep, fe): bpy.data.objects.remove(q)


# ------------------------------------------------------------------ pyramide
def bloc_mesh(L, m, nom='blocs'):
    """Beaucoup de blocs en un seul maillage, arêtes abattues."""
    V, F = [], []
    for (x, y, z, w, d, h) in L:
        a, c, k = w / 2, d / 2, min(w, d, h) * 0.10
        b = len(V)
        for zz, q in ((z, 0), (z + h - k, 0), (z + h, k)):
            V += [(x - a + q, y - c + q, zz), (x + a - q, y - c + q, zz), (x + a - q, y + c - q, zz), (x - a + q, y + c - q, zz)]
        for s in (0, 4):
            for i in range(4): F.append((b + s + i, b + s + (i + 1) % 4, b + s + 4 + (i + 1) % 4, b + s + 4 + i))
        F.append((b + 8, b + 9, b + 10, b + 11))
    return maille(nom, V, F, m, lisse=False)


def pyramide(part, parement=0.0, base=6.6, pente=51.84, rampe=True, sol=True):
    """part : hauteur bâtie (0 à 1) ; parement : part habillée de calcaire fin, en partant du haut."""
    r = random.Random(3)
    H = base / 2 * math.tan(math.radians(pente))
    n = 15
    dh = H / n
    if sol:
        o = boite(0, 0, 0.0, 7.7, 7.7, 0.07, peint('#ecd9b0', grain='pierre', ech=1.6, force=0.4, var=0.07, bord=0.3), b=0.03, bruit=0.012, fin=3)
    noyau = [peint(c, grain='crepi', force=0.4, var=0.10, bord=0.5, creux=0.7) for c in ('#e9c98f', '#dfba7c', '#f0d5a2')]
    L = [[], [], []]
    fait = int(round(n * part))
    for i in range(fait):
        z = 0.07 + i * dh
        a = base / 2 * (1 - i / n)
        if parement and i / n >= 1 - parement: continue
        nb = max(1, int(round(2 * a / 0.42)))
        w = 2 * a / nb
        for f in range(4):
            for j in range(nb):
                u = -a + (j + 0.5) * w
                if f in (1, 2) and i < fait - 2: continue                                   # faces arrière : invisibles
                x, y = [(u, -a + w / 2), (u, a - w / 2), (-a + w / 2, u), (a - w / 2, u)][f]
                k = r.uniform(-0.018, 0.018)
                L[r.randrange(3)].append((x + (k if f > 1 else 0), y + (k if f < 2 else 0), z, w * 0.985, w * 0.985, dh * r.uniform(0.96, 1.0)))
        if i == fait - 1 and part < 1:
            for jx in range(nb):
                for jy in range(nb):
                    if r.random() < 0.9: L[r.randrange(3)].append((-a + (jx + 0.5) * w, -a + (jy + 0.5) * w, z, w * 0.98, w * 0.98, dh * r.uniform(0.9, 1.0)))
        boite(0, 0, z, 2 * a - w * 1.2, 2 * a - w * 1.2, dh * 0.98, noyau[0], b=0, bruit=0)
    for l, m in zip(L, noyau):
        if l: bloc_mesh(l, m)
    if parement:
        # calcaire fin : faces lisses, joints à peine visibles
        z0 = H * (1 - parement)
        a = base / 2 * parement + 0.035
        m = peint('#fff7e4', grain='brique', ech=1.55, force=0.16, var=0.04, masque=1.0, c2='#fbf0d8', bord=0.35, creux=0.35, rug=0.5, brillant=0.35)
        zp = H * 0.93
        ap = base / 2 * 0.07 + 0.03
        V = [(-a, -a, z0), (a, -a, z0), (a, a, z0), (-a, a, z0), (-ap, -ap, zp), (ap, -ap, zp), (ap, ap, zp), (-ap, ap, zp)]
        o = maille('parement', V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], m, lisse=False); o.location.z = 0.07
        # la face à l'ombre un ton plus bas : le volume se lit d'un coup d'œil
        o.data.materials.append(peint('#efd9ab', grain='brique', ech=1.55, force=0.16, var=0.05, masque=1.0, c2='#e3c890', bord=0.35, creux=0.35, rug=0.6)); o.data.polygons[1].material_index = 1
        V = [(-ap - 0.02, -ap - 0.02, zp), (ap + 0.02, -ap - 0.02, zp), (ap + 0.02, ap + 0.02, zp), (-ap - 0.02, ap + 0.02, zp), (0, 0, H + 0.05)]
        o = maille('pyramidion', V, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], peint('#fffdf4', var=0.02, bord=0.6, creux=0.3), lisse=False); o.location.z = 0.07
    h = fait * dh
    if rampe and 0 < part and parement < 0.99:
        # rampe de briques et de déblais contre la face gauche, puis le long de la face droite
        t = peint('#cda06a', grain='crepi', force=0.6, var=0.12, bord=0.3)
        a = base / 2
        hr = max(0.35, h * 0.86)
        lr = min(3.6, 1.2 + hr * 1.2)
        ax = a * (1 - hr / H) if hr < H else 0
        V = [(-0.42, -a - 0.95, 0.05), (0.42, -a - 0.95, 0.05), (0.34, -ax + 0.05, 0.05), (-0.34, -ax + 0.05, 0.05), (-0.30, -a - 0.85, 0.06), (0.30, -a - 0.85, 0.06), (0.24, -ax + 0.05, hr), (-0.24, -ax + 0.05, hr)]
        o = maille('rampe', V, [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 6, 7), (2, 3, 7, 6)], t); biseau(o, 0.04, 2); main(o, 0.03, 2.5, 4)
        for k in range(int(3 + part * 6)):
            u = (k + 0.5) / (3 + part * 6); y = -a - 0.85 + (a + 0.85 - ax) * u; boite(0, y, 0.06 + hr * u - 0.01, 0.50, 0.05, 0.05, bois(BOIS2, 'x'), b=0.015, bruit=0, fin=0)
    if part < 1 or parement < 1:
        for (x, y, q) in ((-3.0, -3.45, 8), (-2.4, -3.5, -12), (2.6, -3.5, 5), (3.5, -2.6, 80), (3.45, 1.9, 95), (-1.6, -3.52, 0)):
            boite(x, y, 0.07, 0.44, 0.32, 0.28, noyau[r.randrange(3)], b=0.03, bruit=0.006, fin=1, rot=q)


# Vue de cette hauteur, une pyramide à 52° se confond avec sa base : l'arête du fond est dans l'axe du regard. L'image est étirée pour que le volume se lise ; le jeu, lui, garde les vrais angles.
ETIRE = 1.24


def pyr(p, q):
    def f():
        pyramide(p, q); bpy.context.view_layer.update(); M = Matrix.Diagonal((1, 1, ETIRE, 1))
        for o in bpy.data.objects:
            if o.type == 'MESH' and o.parent is None: o.matrix_world = M @ o.matrix_world
    return f


def base_tracee():
    """Le plateau aplani : quatre piquets, des cordes, l'axe du nord."""
    boite(0, 0, 0.0, 7.7, 7.7, 0.07, peint('#ecd9b0', grain='pierre', ech=1.6, force=0.4, var=0.07, bord=0.3), b=0.03, bruit=0.012, fin=3)
    a = 3.3
    c = peint('#fff3d6', grain='chaume', ech=0.4)
    for (x, y) in ((-a, -a), (a, -a), (a, a), (-a, a)):
        rondin((x, y, 0.05), (x, y, 0.62), 0.05, bois(BOIS2), 0.04, 10); boite(x, y, 0.62, 0.13, 0.13, 0.09, peint(ROUGE), b=0.02, bruit=0, fin=0)
    for (p, q) in (((-a, -a), (a, -a)), ((a, -a), (a, a)), ((a, a), (-a, a)), ((-a, a), (-a, -a))): rondin((*p, 0.42), (*q, 0.42), 0.022, c, seg=6)
    for (p, q) in (((-a, -a), (a, a)), ((a, -a), (-a, a))): rondin((*p, 0.10), (*q, 0.10), 0.014, peint('#c98a50'), seg=6)
    for i in range(14):
        boite(-2.7 + 0.42 * (i % 7), -3.52, 0.07 + 0.29 * (i // 7), 0.40, 0.30, 0.28, peint(('#e9c98f', '#dfba7c', '#f0d5a2')[i % 3], grain='crepi', force=0.4, bord=0.5), b=0.03, bruit=0.006, fin=1, rot=studio.R.uniform(-4, 4))
    traineau(2.2, -3.0, 0.07, 10)
    jarre(3.45, 0.6, 0.07, 0.6, cuit(), 'amphore'); jarre(3.5, 0.15, 0.07, 0.5, cuit('#b5532d'), 'biere')


# ------------------------------------------------------------------ bateaux
def coque(L, W, h, m, releve=(0.55, 0.75), m2=None):
    """Coque papyriforme : deux pointes relevées."""
    n, k = 26, 12
    V, F = [], []
    for i in range(n + 1):
        t = i / n * 2 - 1
        x = t * L / 2
        w = W / 2 * max(0.0, 1 - abs(t) ** 2.6) ** 0.8 + 0.02
        z = (releve[1] if t > 0 else releve[0]) * abs(t) ** 3.2
        for j in range(k + 1):
            a = math.pi * j / k
            V.append((x, -w * math.cos(a), z + h * (1 - math.sin(a) ** 0.75 * (1 - 0.35 * abs(t) ** 3))))
    for i in range(n):
        for j in range(k): q = i * (k + 1) + j; F.append((q, q + 1, q + k + 2, q + k + 1))
    o = maille('coque', V, F, m); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = 0.05; s.offset = 1
    # pont
    V, F = [], []
    for i in range(n + 1):
        t = i / n * 2 - 1; w = W / 2 * max(0.0, 1 - abs(t) ** 2.6) ** 0.8 * 0.94; z = (releve[1] if t > 0 else releve[0]) * abs(t) ** 3.2 + h * 0.80
        V += [(t * L / 2, -w, z), (t * L / 2, w, z)]
    for i in range(n): F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    maille('pont', V, F, m2 or bois('#c08a50', 'y'))
    # lisse colorée
    for s in (-1, 1):
        P = []
        for i in range(n + 1):
            t = i / n * 2 - 1; w = W / 2 * max(0.0, 1 - abs(t) ** 2.6) ** 0.8 + 0.02; P.append((t * L / 2, s * w, (releve[1] if t > 0 else releve[0]) * abs(t) ** 3.2 + h))
        cb = bpy.data.curves.new('l', 'CURVE'); cb.dimensions, cb.bevel_depth, cb.bevel_resolution = '3D', 0.034, 3
        sp = cb.splines.new('POLY'); sp.points.add(len(P) - 1)
        for q, v in zip(sp.points, P): q.co = (*v, 1)
        ob = bpy.data.objects.new('l', cb); cb.materials.append(peint(TURQ, var=0.1)); bpy.context.scene.collection.objects.link(ob)


def voile(x, z, w, h, m, gonfle=0.28, haut=1.12):
    n = 12
    V, F, U = [], [], []
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n, j / n
            k = 1 + (haut - 1) * v
            V.append((x + gonfle * math.sin(math.pi * u) * math.sin(math.pi * (0.12 + 0.8 * v)), (u - 0.5) * w * k, z + v * h)); U.append((u, v))
    for i in range(n):
        for j in range(n): q = i * (n + 1) + j; F.append((q, q + 1, q + n + 2, q + n + 1))
    o = maille('voile', V, F, m, uv=U); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = 0.02
    return o


def bateau(charge=None, L=3.3, W=0.86, voileC=('#fff6e2', '#f3dcae'), mat=True):
    coque(L, W, 0.34, bois('#b5733c', 'x'))
    z = 0.29
    if mat:
        for s in (-1, 1): rondin((0.28, s * 0.20, z), (0.20, s * 0.02, z + 2.0), 0.034, bois(BOIS2), 0.026, 9)
        rondin((0.20, -0.72, z + 1.92), (0.20, 0.72, z + 1.92), 0.030, bois(BOIS2, 'y'), seg=9); rondin((0.20, -0.62, z + 0.62), (0.20, 0.62, z + 0.62), 0.028, bois(BOIS2, 'y'), seg=9)
        voile(0.22, z + 0.62, 1.22, 1.30, rayures(*voileC, 4, 1))
        for (a, b) in (((0.20, 0, z + 1.98), (L * 0.44, 0, 0.88)), ((0.20, 0, z + 1.98), (-L * 0.44, 0, 0.72)), ((0.20, -0.7, z + 1.92), (-0.9, -0.36, 0.42)), ((0.20, 0.7, z + 1.92), (-0.9, 0.36, 0.42))): rondin(a, b, 0.009, peint('#e8d2a0'), seg=5)
    # cabine de nattes
    boite(-0.62, 0, z, 0.66, 0.54, 0.40, peint(CHAUME, grain='toile', ech=0.5, force=0.6, var=0.1), b=0.04, bruit=0.004)
    toile([(-1.02, -0.34, z + 0.43), (-0.22, -0.34, z + 0.43), (-0.22, 0.34, z + 0.43), (-1.02, 0.34, z + 0.43)], -0.05, rayures('#fff0d2', ROUGE, 6), 8)
    for s in (-1, 1):
        rondin((-1.36, s * 0.22, 0.72), (-1.72, s * 0.40, -0.02), 0.022, bois(BOIS2), seg=8); boite(-1.70, s * 0.395, -0.10, 0.10, 0.03, 0.34, bois(BOIS), b=0.012, bruit=0, fin=0)
    if charge == 'cedre':
        for i in range(4): rondin((0.42, -0.24 + 0.16 * i, z + 0.08), (1.22, -0.24 + 0.16 * i, z + 0.10), 0.085, bois('#b5633a', 'x'), 0.085, 12)
        for i in range(3): rondin((0.44, -0.16 + 0.16 * i, z + 0.22), (1.20, -0.16 + 0.16 * i, z + 0.24), 0.085, bois('#a8562f', 'x'), 0.085, 12)
    if charge == 'pierre':
        for (x, y) in ((0.62, -0.02), (1.02, 0.02)): boite(x, y, z + 0.02, 0.34, 0.40, 0.30, peint('#fff4dc', grain='crepi', force=0.35, var=0.06, bord=0.6), b=0.03, bruit=0.005, fin=1)
    if charge == 'jarres':
        for (x, y) in ((0.56, -0.14), (0.60, 0.16), (0.86, 0.0), (1.10, -0.10), (1.12, 0.14)): jarre(x, y, z + 0.02, 0.36, cuit(studio.R.choice([CUIT, TURQ, '#b5532d'])), 'biere')


def radeau():
    """Barque de papyrus : des tiges liées."""
    m = peint('#8fae4a', grain='chaume', ech=0.6, force=0.8, axe='x', var=0.14)
    for i in range(5):
        y = -0.22 + i * 0.11
        P = [(-0.95, y * 0.35, 0.42), (-0.70, y * 0.7, 0.16), (-0.3, y, 0.06), (0.3, y, 0.06), (0.72, y * 0.7, 0.18), (1.0, y * 0.3, 0.52)]
        for a, b in zip(P[:-1], P[1:]): capsule(a, b, 0.085, m)
    for x in (-0.62, -0.25, 0.15, 0.55): boite(x, 0, 0.02 + abs(x) * 0.12, 0.05, 0.58, 0.16, peint('#7a4a26'), b=0.02, bruit=0, fin=0)
    panier(-0.32, 0, 0.13, 0.42, '#9fc3d6')


def tourne(deg):
    """Oriente tout ce qui est posé (après l'avoir bâti cap sur +x)."""
    bpy.context.view_layer.update()
    M = Matrix.Rotation(math.radians(deg), 4, 'Z')
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVE'): o.matrix_world = M @ o.matrix_world


def bat(charge, cap, **k):
    return lambda: (bateau(charge, **k), tourne(cap))


# ------------------------------------------------------------------ nature
def rocher(e=1.0, g=1, c='#dcbf8c'):
    r = random.Random(g)
    m = peint(c, grain='pierre', force=0.6, var=0.12, bord=0.55)
    for (x, y, k) in ((0, 0, 0.36), (0.32, -0.12, 0.22), (-0.24, -0.22, 0.18)):
        o = sphere(x * e, y * e, k * 0.35 * e, k * e * r.uniform(0.9, 1.25), k * e * r.uniform(0.85, 1.1), k * e * r.uniform(0.7, 1.0), m, 2)
        o.rotation_euler = (0, 0, r.random() * 3); d = main(o, 0.055 * e, 2.2, 1); o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons)); biseau(o, 0.02, 2, 20)


def acacia(e=1.0, g=3):
    r = random.Random(g)
    b = peint('#8a5a34', grain='bois', force=0.7, var=0.14)
    P = [((0, 0, 0), (0.05, 0.02, 0.7), 0.13, 0.095), ((0.05, 0.02, 0.7), (-0.34, 0.10, 1.25), 0.08, 0.05), ((0.05, 0.02, 0.7), (0.40, -0.12, 1.30), 0.08, 0.05), ((0.05, 0.02, 0.7), (0.08, 0.34, 1.35), 0.07, 0.045)]
    for (p, q, a, c) in P: capsule([v * e for v in p], [v * e for v in q], a * e, b, c * e)
    for (x, y, z, k, c) in ((-0.42, 0.10, 1.38, 0.42, FEUILLE), (0.46, -0.14, 1.44, 0.44, FEUILLE2), (0.06, 0.36, 1.52, 0.42, FEUILLE3), (0.02, -0.10, 1.66, 0.48, FEUILLE2), (-0.18, -0.30, 1.40, 0.30, FEUILLE)):
        o = sphere(x * e, y * e, z * e, k * e, k * e, k * 0.62 * e, vert(c), 4); main(o, 0.075 * e, 4.5, 0)
        t = bpy.data.textures.new('g', 'VORONOI'); t.noise_scale = 0.13; d = o.modifiers.new('g', 'DISPLACE'); d.texture, d.strength, d.mid_level, d.texture_coords = t, 0.10, 0.4, 'GLOBAL'


def touffe(e=1.0, g=1, c=('#7fc24a', '#5fae3e')):
    r = random.Random(g)
    for i in range(12):
        a = r.random() * 6.28; k = r.random() * 0.16
        feuille((k * math.cos(a) * e, k * math.sin(a) * e, 0), (math.cos(a) * 0.5, math.sin(a) * 0.5, 1.5), 0.26 * e * r.uniform(0.6, 1.1), 0.028 * e, 0.06 * e, vert(c[i % 2]), n=4, pli=0.25)


def fleurs(e=1.0, g=1):
    touffe(e * 0.9, g); r = random.Random(g + 9)
    for i in range(5):
        a, k = r.random() * 6.28, 0.10 + r.random() * 0.14; p = (k * math.cos(a) * e, k * math.sin(a) * e, (0.20 + r.random() * 0.12) * e)
        for j in range(5): sphere(p[0] + 0.030 * math.cos(j * 1.257) * e, p[1] + 0.030 * math.sin(j * 1.257) * e, p[2], 0.026 * e, 0.026 * e, 0.014 * e, peint(('#ff6a5a', '#fff2d0', '#6a8cff')[i % 3], var=0.05), 1)
        sphere(p[0], p[1], p[2] + 0.008, 0.018 * e, 0.018 * e, 0.016 * e, peint(JAUNE), 1)


def lotus(e=1.0):
    for (x, y, k) in ((-0.26, 0.06, 0.24), (0.20, 0.16, 0.20), (0.10, -0.20, 0.22), (0.42, -0.12, 0.15)):
        o = tour(x * e, y * e, 0.012, [(k * e, 0), (k * 0.96 * e, 0.02), (0.001, 0.012)], vert('#4fa84a'), 22)
    for (x, y, h) in ((-0.06, 0.02, 0.16), (0.30, -0.02, 0.12)):
        for j in range(9):
            a = j * 0.698; feuille((x * e, y * e, h * e * 0.4), (math.cos(a), math.sin(a), 1.4 if j % 2 else 0.9), 0.17 * e, 0.045 * e, 0.0, peint('#7f9bff' if j % 2 else '#b9c9ff', var=0.05, bord=0.5), n=5, pli=0.2)
        sphere(x * e, y * e, h * e * 0.6, 0.035 * e, 0.035 * e, 0.04 * e, peint(JAUNE), 2)


def dune(g=1):
    r = random.Random(g)
    o = sphere(0, 0, -0.12, 1.5, 1.1, 0.52, peint('#f0cd92', grain='crepi', ech=1.6, force=0.25, var=0.10, bord=0.1, creux=0.4), 5); main(o, 0.06, 0.9, 0)


# ------------------------------------------------------------------ bêtes (de profil, cap sur +x)
def oeil(x, y, z, r=0.022):
    sphere(x, y, z, r, r, r, peint('#160a12', rug=0.2, brillant=0.8, creux=0, bord=0), 2); sphere(x + r * 0.5, y + (r * 0.6 if y > 0 else -r * 0.6), z + r * 0.5, r * 0.35, r * 0.35, r * 0.35, peint('#ffffff', lueur=1, creux=0, bord=0), 1)


def quadrupede(m, corps, tete, pattes, extra=(), v=0.024):
    return fondu(m, *corps, *tete, *pattes, *extra, v=v, lisse=6)


def boeuf(pas=0.0, broute=False, c='#fff3dc', taches='#a8552f'):
    m = peint(c, var=0.05, bord=0.3, brillant=0.2)
    s = math.sin(pas); t = math.sin(pas + math.pi)
    hz = -0.30 if broute else 0
    corps = [sphere(-0.02, 0, 0.56, 0.44, 0.24, 0.25, m), sphere(0.30, 0, 0.62, 0.20, 0.19, 0.22, m), sphere(-0.34, 0, 0.58, 0.20, 0.20, 0.22, m), sphere(0.26, 0, 0.80, 0.13, 0.10, 0.09, m)]
    tete = [capsule((0.42, 0, 0.66), (0.62, 0, 0.80 + hz), 0.12, m, 0.10), sphere(0.70, 0, 0.82 + hz, 0.13, 0.105, 0.115, m), sphere(0.83, 0, 0.75 + hz, 0.09, 0.075, 0.075, m)]
    pt = [capsule((x, y, 0.42), (x + 0.12 * k, y, 0.05), 0.068, m, 0.055) for (x, y, k) in ((0.28, 0.12, s), (0.28, -0.12, t), (-0.34, 0.12, t), (-0.34, -0.12, s))]
    quadrupede(m, corps, tete, pt)
    for (x, y, z, a, b, d) in ((-0.12, -0.16, 0.64, 0.17, 0.12, 0.13), (0.22, -0.13, 0.56, 0.11, 0.09, 0.10), (-0.36, -0.12, 0.62, 0.11, 0.10, 0.10), (-0.10, 0.10, 0.70, 0.18, 0.14, 0.11)): sphere(x, y * 0.92, z, a, b, d, peint(taches, var=0.1), 3)
    sphere(0.90, 0, 0.73 + hz, 0.045, 0.062, 0.05, peint('#d98a80'), 2)
    for s2 in (-1, 1):
        P = [(0.68, s2 * 0.07, 0.92 + hz), (0.70, s2 * 0.22, 1.02 + hz), (0.72, s2 * 0.27, 1.18 + hz), (0.70, s2 * 0.20, 1.30 + hz)]
        for i in range(3): capsule(P[i], P[i + 1], 0.032 - 0.008 * i, peint('#e8dcc0'), 0.024 - 0.008 * i)
        capsule((0.66, s2 * 0.09, 0.88 + hz), (0.62, s2 * 0.20, 0.86 + hz), 0.035, peint(taches), 0.02); oeil(0.77, s2 * 0.088, 0.86 + hz, 0.024)
    for (x, y, k) in ((0.28, 0.12, s), (0.28, -0.12, t), (-0.34, 0.12, t), (-0.34, -0.12, s)): tour(x + 0.12 * k, y, 0.0, [(0.062, 0), (0.056, 0.05)], peint('#4a3024'), 12)
    capsule((-0.52, 0, 0.66), (-0.60, 0.02, 0.36), 0.022, m, 0.016); sphere(-0.60, 0.02, 0.30, 0.035, 0.035, 0.06, peint(taches), 2)


def ane(pas=0.0, charge=True):
    m = peint('#a39a98', var=0.08, bord=0.4); s, t = math.sin(pas), math.sin(pas + math.pi)
    corps = [sphere(0, 0, 0.50, 0.36, 0.19, 0.20, m), sphere(0.24, 0, 0.52, 0.16, 0.15, 0.18, m), sphere(-0.26, 0, 0.51, 0.16, 0.16, 0.18, m)]
    tete = [capsule((0.32, 0, 0.58), (0.48, 0, 0.84), 0.095, m, 0.08), capsule((0.50, 0, 0.88), (0.68, 0, 0.78), 0.095, m, 0.07)]
    pt = [capsule((x, y, 0.38), (x + 0.11 * k, y, 0.05), 0.055, m, 0.042) for (x, y, k) in ((0.22, 0.09, s), (0.22, -0.09, t), (-0.26, 0.09, t), (-0.26, -0.09, s))]
    quadrupede(m, corps, tete, pt, v=0.022)
    sphere(0.73, 0, 0.75, 0.06, 0.062, 0.055, peint('#efe6df'), 2)
    for q in (-1, 1): capsule((0.47, q * 0.055, 0.94), (0.42, q * 0.10, 1.18), 0.036, m, 0.018); oeil(0.60, q * 0.078, 0.88, 0.02)
    for i in range(6): sphere(0.36 + 0.028 * i, 0, 0.68 + 0.052 * i, 0.035, 0.02, 0.045, peint('#4a3a3c'), 1)
    capsule((-0.40, 0, 0.58), (-0.46, 0, 0.34), 0.018, m, 0.012); sphere(-0.465, 0, 0.29, 0.025, 0.025, 0.05, peint('#4a3a3c'), 1)
    if charge:
        o = boite(-0.02, 0, 0.66, 0.36, 0.40, 0.05, peint(ROUGE, grain='toile', ech=0.4), b=0.02, bruit=0)
        for q in (-1, 1): jarre(-0.02, q * 0.27, 0.42, 0.44, osier(), 'panier'); sphere(-0.02, q * 0.27, 0.55, 0.12, 0.12, 0.08, peint(BLE, grain='crepi', ech=0.25, force=0.9), 2)


def hippo(ouvre=0.0):
    m = peint('#a07a92', var=0.10, bord=0.35, rug=0.45, brillant=0.4)
    fondu(m, sphere(0, 0, 0.46, 0.56, 0.36, 0.36, m), sphere(0.42, 0, 0.52, 0.26, 0.27, 0.27, m), sphere(0.70, 0, 0.60, 0.22, 0.22, 0.20, m), sphere(0.92, 0, 0.60, 0.17, 0.24, 0.14, m), *[capsule((x, y, 0.30), (x, y, 0.07), 0.12, m, 0.11) for x in (0.32, -0.34) for y in (0.20, -0.20)], v=0.03)
    b = fondu(m, sphere(0.86, 0, 0.45 - 0.10 * ouvre, 0.18, 0.20, 0.085, m), sphere(0.68, 0, 0.46, 0.14, 0.17, 0.10, m), v=0.026)
    if ouvre: sphere(0.86, 0, 0.51 - 0.06 * ouvre, 0.16, 0.18, 0.04, peint('#ff8a9a', brillant=0.5, rug=0.3), 2)
    for s in (-1, 1):
        sphere(0.62, s * 0.15, 0.80, 0.045, 0.035, 0.05, peint('#d99ab0'), 2); oeil(0.74, s * 0.155, 0.76, 0.028); sphere(1.03, s * 0.10, 0.70, 0.030, 0.026, 0.022, peint('#5a3a52'), 2); capsule((0.94, s * 0.15, 0.50 - 0.09 * ouvre), (0.95, s * 0.15, 0.58 - 0.06 * ouvre), 0.024, peint('#fff6e0'), 0.012)


def crocodile(ouvre=0.0):
    m = peint('#5f8f3f', var=0.14, bord=0.4, grain='pierre', ech=0.35, force=0.5)
    fondu(m, sphere(0, 0, 0.17, 0.44, 0.19, 0.13, m), capsule((-0.3, 0, 0.16), (-0.80, 0.10, 0.10), 0.12, m, 0.05), capsule((-0.80, 0.10, 0.10), (-1.08, 0.02, 0.08), 0.05, m, 0.015), capsule((0.36, 0, 0.18), (0.60, 0, 0.19), 0.12, m, 0.10), capsule((0.60, 0, 0.21 + 0.03 * ouvre), (0.98, 0, 0.17 + 0.12 * ouvre), 0.075, m, 0.05), *[capsule((x, s * 0.14, 0.12), (x + 0.06, s * 0.27, 0.04), 0.045, m, 0.035) for x in (0.24, -0.26) for s in (-1, 1)], v=0.022)
    capsule((0.60, 0, 0.13), (0.97, 0, 0.10), 0.055, peint('#c9d18a'), 0.035)
    for i in range(11): sphere(0.32 - 0.12 * i, 0.012 * max(0, i - 6), 0.295 - 0.012 * abs(i - 2) - (0.012 * max(0, i - 5)), 0.035, 0.02, 0.035, peint('#3f6f34'), 1)
    for s in (-1, 1):
        sphere(0.60, s * 0.065, 0.305, 0.04, 0.036, 0.035, m, 2); oeil(0.625, s * 0.082, 0.315, 0.02)
        for i in range(5): sphere(0.70 + 0.06 * i, s * (0.06 - 0.004 * i), 0.155 + 0.05 * ouvre, 0.012, 0.012, 0.02, peint('#fffbe8'), 1)


def canard(c='#fff8ea', tete='#2f7a4a'):
    m = peint(c, var=0.05); fondu(m, sphere(0, 0, 0.13, 0.20, 0.13, 0.10, m), sphere(-0.17, 0, 0.19, 0.08, 0.06, 0.045, m), v=0.016)
    n = peint(tete, var=0.08); capsule((0.13, 0, 0.18), (0.17, 0, 0.32), 0.05, n, 0.045); sphere(0.18, 0, 0.36, 0.066, 0.058, 0.060, n, 2); sphere(0.26, 0, 0.345, 0.055, 0.034, 0.016, peint('#ff9a2a'), 2)
    for s in (-1, 1): sphere(-0.02, s * 0.115, 0.16, 0.13, 0.03, 0.06, peint('#c08a5a'), 2); oeil(0.205, s * 0.05, 0.38, 0.012)


def ibis():
    m, n = peint('#fffaf0', var=0.04), peint('#241722')
    fondu(m, sphere(0, 0, 0.48, 0.19, 0.10, 0.11, m), capsule((0.12, 0, 0.52), (0.22, 0, 0.70), 0.045, m, 0.03), v=0.015)
    capsule((0.20, 0, 0.66), (0.26, 0, 0.78), 0.032, n, 0.03); sphere(0.28, 0, 0.80, 0.05, 0.042, 0.042, n, 2)
    P = [(0.31, 0, 0.80), (0.42, 0, 0.78), (0.50, 0, 0.71), (0.54, 0, 0.62)]
    for a, b in zip(P[:-1], P[1:]): capsule(a, b, 0.014, n, 0.010)
    for s in (-1, 1): capsule((0.0, s * 0.04, 0.40), (0.02, s * 0.04, 0.22), 0.012, n); capsule((0.02, s * 0.04, 0.22), (-0.01, s * 0.04, 0.02), 0.011, n); capsule((-0.01, s * 0.04, 0.015), (0.07, s * 0.05, 0.012), 0.011, n)
    sphere(-0.17, 0, 0.46, 0.09, 0.07, 0.05, n, 2)


# ------------------------------------------------------------------ chantiers
def chantier(n):
    cour(n, '#d9ae78'); a = n / 2 - 0.28
    m = mur('#cf955c', masque=0.9)
    for (x, y, w, d, h) in ((0, a * 0.72, 2 * a * 0.86, 0.16, 0.52), (-a * 0.80, 0.05, 0.16, 2 * a * 0.66, 0.36), (a * 0.80, 0.12, 0.16, 2 * a * 0.60, 0.24)): boite(x, y, 0.04, w, d, h, m, b=0.03, bruit=0.012)
    for (x, y) in ((-a, -a * 0.2), (a, -a * 0.2), (a, a), (-a, a)): rondin((x, y, 0.03), (x, y, 1.24), 0.04, bois(), seg=8)
    for (p, q) in (((-a, a), (a, a)), ((a, -a * 0.2), (a, a)), ((-a, -a * 0.2), (-a, a))): rondin((*p, 0.98), (*q, 0.98), 0.035, bois(BOIS2, 'x' if p[1] == q[1] else 'y'), seg=8)
    boite(0, a, 0.92, 2 * a, 0.26, 0.05, bois(BOIS, 'x'), b=0.012, bruit=0, fin=0)
    echelle((a * 0.2, a * 0.36, 0.04), (a * 0.2, a * 0.92, 1.02), 0.24, 6)
    pile_briques(-a * 0.35, -a * 0.72, 0.045, 3, 2, 3, 1.0, 6); pile_briques(a * 0.62, -a * 0.62, 0.045, 2, 2, 2, 1.0, -8); fosse(a * 0.12, -a * 0.35, 0.17)


T = {}
def reg(k, f, n, h, **o): T[k] = (f, n, h, o)
reg('champ_noir', lambda: champ('#4a322b'), 3, 0.4); reg('champ_sec', lambda: champ('#b98a5c', True), 3, 0.4)
for e_ in ('pousse', 'vert', 'or', 'chaume'): reg('ble_' + e_, lambda e_=e_: cellule(e_), 1, 0.9)
reg('chantier2', lambda: chantier(2), 2, 1.5); reg('chantier3', lambda: chantier(3), 3, 1.5)
for i, g in enumerate((2, 5, 9)): reg('palmier%d' % (i + 1), lambda i=i, g=g: palmier(0, 0, (2.2, 2.7, 1.7)[i], (1.0, 1.0, 0.92)[i], ((0.30, 0.1), (-0.25, 0.2), (0.1, -0.35))[i], i != 2, 15, g), 1, 3.6, marge=1.0)
reg('buisson1', lambda: buisson(0, 0, 1.15, 13), 1, 0.8); reg('acacia', acacia, 1, 2.3, marge=0.7)
reg('papyrus1', lambda: papyrus(0, 0, 1.1, 10, 3), 1, 1.5); reg('papyrus2', lambda: papyrus(0, 0, 0.9, 7, 8), 1, 1.3)
reg('touffe1', lambda: touffe(1.1, 1), 1, 0.5); reg('touffe2', lambda: touffe(0.8, 4), 1, 0.5); reg('fleurs1', lambda: fleurs(1.1, 2), 1, 0.5); reg('fleurs2', lambda: fleurs(0.95, 6), 1, 0.5)
reg('lotus', lambda: lotus(1.1), 1, 0.4, ombre=0.35)
reg('rocher1', lambda: rocher(1.0, 1), 1, 0.7); reg('rocher2', lambda: rocher(0.7, 4), 1, 0.6); reg('rocher3', lambda: rocher(1.5, 7, '#ead2a2'), 2, 0.9)
reg('dune1', lambda: dune(1), 3, 0.6, ombre=0.4)
reg('bateau_cedre', bat('cedre', 45, voileC=('#fff6e2', '#c8472e')), 3, 2.7, marge=0.5); reg('bateau_pierre', bat('pierre', 45), 3, 2.7, marge=0.5); reg('bateau_jarres', bat('jarres', 45, voileC=('#fff6e2', '#1f9aa0')), 3, 2.7, marge=0.5)
reg('radeau', lambda: (radeau(), tourne(45)), 2, 0.8)
reg('hippo1', lambda: (hippo(0.0), tourne(20)), 2, 1.0); reg('hippo2', lambda: (hippo(1.0), tourne(20)), 2, 1.0)
reg('crocodile1', lambda: (crocodile(0.0), tourne(20)), 2, 0.6); reg('crocodile2', lambda: (crocodile(1.0), tourne(20)), 2, 0.6)
reg('canard1', lambda: (canard(), tourne(30)), 1, 0.5); reg('canard2', lambda: (canard('#d9a56a', '#7a4a2a'), tourne(30)), 1, 0.5)
reg('ibis', lambda: (ibis(), tourne(30)), 1, 1.0)
for i in range(4): reg('boeuf%d' % i, lambda i=i: (boeuf(i * math.pi / 2, False), tourne(20)), 2, 1.5); reg('ane%d' % i, lambda i=i: (ane(i * math.pi / 2), tourne(20)), 2, 1.4)
reg('boeuf_broute', lambda: (boeuf(0.6, True), tourne(20)), 2, 1.5)
P_ = dict(marge=0.1, e=0.72)
reg('pyr0', base_tracee, 8, 1.2, **P_)
for k, (p, q, h) in enumerate(((0.14, 0, 1.9), (0.34, 0, 2.9), (0.54, 0, 3.9), (0.76, 0, 5.1), (1.0, 0, 5.7), (1.0, 0.5, 5.7), (1.0, 1.0, 5.7))): reg('pyr%d' % (k + 1), pyr(p, q), 8, h, **P_)

if __name__ == '__main__':
    import sys, time
    for k in (sys.argv[1:] or T):
        f, n, h, o = T[k]
        t = time.time(); neuf(36); studio.R = random.Random(11); f(); prend(k, n, h, **o); print(k, round(time.time() - t, 1), 's', flush=True)
