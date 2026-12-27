from pieces import *

NOIRCI = '#3a2520'


def murs(x, y, w, d, h, m, ep=0.16, ouvert='', b=0.05):
    """Enclos : quatre murs bas, moins ceux qu'on laisse ouverts (g, d, G, D : faces avant gauche, avant droite, arrière gauche, arrière droite)."""
    a, c = w / 2 - ep / 2, d / 2 - ep / 2
    if 'g' not in ouvert: boite(x, y - c, 0.04, w, ep, h, m, fruit=0.02, b=b)
    if 'D' not in ouvert: boite(x, y + c, 0.04, w, ep, h, m, fruit=0.02, b=b)
    if 'd' not in ouvert: boite(x + a, y, 0.04, ep, d, h, m, fruit=0.02, b=b)
    if 'G' not in ouvert: boite(x - a, y, 0.04, ep, d, h, m, fruit=0.02, b=b)


def auvent(x, y, w, d, h, m, chaume=False, r=0.035, pente=0.16, z=0.04):
    """Quatre perches et un toit : toile à bandes ou chaume."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            rondin((x + sx * w * 0.44, y + sy * d * 0.42, z), (x + sx * w * 0.44, y + sy * d * 0.42, z + h + (pente if sy > 0 else 0)), r, bois(BOIS2), seg=9)
    if chaume:
        n = max(6, int(w / 0.15))
        ch = peint(CHAUME, grain='chaume', ech=0.75, force=1.0, var=0.12, axe='y', bord=0.5)
        for i in range(n):
            u = -w / 2 - 0.08 + (w + 0.16) * i / (n - 1)
            rondin((x + u, y - d / 2 - 0.16, z + h - 0.02), (x + u, y + d / 2 + 0.12, z + h + pente + 0.04), 0.095, ch, 0.085, 8)
        for v in (0.18, 0.8): rondin((x - w / 2 - 0.14, y - d / 2 + d * v, z + h + 0.11 + pente * v), (x + w / 2 + 0.14, y - d / 2 + d * v, z + h + 0.11 + pente * v), 0.03, bois(BOIS2, 'x'), seg=8)
    else:
        toile([(x - w / 2 - 0.08, y - d / 2 - 0.12, z + h), (x + w / 2 + 0.08, y - d / 2 - 0.12, z + h), (x + w / 2 + 0.08, y + d / 2 + 0.08, z + h + pente), (x - w / 2 - 0.08, y + d / 2 + 0.08, z + h + pente)], 0.035, m, 12)


def rangs(x0, y0, nx, ny, px=0.36, py=0.20):
    """Briques qui sèchent, alignées au sol."""
    for i in range(nx):
        for j in range(ny):
            brique(x0 + i * px, y0 + j * py, 0.045, studio.R.uniform(-4, 4), 1.02, peint(studio.R.choice(['#8a5a3a', '#a06a42', '#b97a4a', '#c98a50']), var=0.08, bord=0.5, grain='crepi', force=0.3))


def fosse(x, y, r, c='#5a3a2c'):
    """Fosse à limon : une boue luisante dans un rebord."""
    tour(x, y, 0.0, [(r * 1.22, 0), (r * 1.18, 0.10), (r * 1.02, 0.12), (r * 0.94, 0.05)], peint('#9a6a45', grain='crepi', force=0.6, var=0.12), 30, ouvert=True)
    o = tour(x, y, 0.0, [(r * 0.98, 0.055), (0.001, 0.07)], peint(c, rug=0.18, brillant=0.7, grain='crepi', force=0.5, ech=1.4, bord=0), 30)
    return o


def briqueterie1():
    cour(3, '#d9ae78')
    fosse(-0.86, 0.72, 0.40)
    jarre(-0.42, 1.14, 0.05, 0.50, cuit(), 'amphore'); jarre(-1.20, 0.22, 0.05, 0.40, cuit('#b5532d'), 'pot')
    # paille hachée
    o = sphere(0.44, 1.02, 0.02, 0.44, 0.34, 0.40, peint(BLE, grain='chaume', ech=0.5, force=1.2, var=0.14), 4); main(o, 0.035, 5, 0)
    for i in range(12):
        a = studio.R.random() * 6.28
        rondin((0.44 + 0.3 * math.cos(a), 1.02 + 0.24 * math.sin(a), 0.2), (0.44 + 0.55 * math.cos(a), 1.02 + 0.46 * math.sin(a), 0.03), 0.012, peint(BLE2), seg=5)
    rangs(-1.12, -1.10, 6, 5)
    pile_briques(1.02, 0.56, 0.045, 3, 2, 6, 1.1, 90); pile_briques(1.05, 0.02, 0.045, 2, 2, 4, 1.1, 90)
    # moule en bois et houe
    for (x, y, w, d) in ((0.98, -0.78, 0.44, 0.045), (0.98, -0.56, 0.44, 0.045), (0.78, -0.67, 0.045, 0.24), (1.18, -0.67, 0.045, 0.24)): boite(x, y, 0.05, w, d, 0.10, bois(BOIS, 'x'), b=0.012, bruit=0, fin=0)
    brique(0.98, -0.67, 0.05, 0, 1.15, peint('#6b4632', rug=0.35, brillant=0.5))
    rondin((-0.42, 0.42, 0.05), (-0.92, 0.70, 0.62), 0.022, bois(), seg=8); boite(-0.42, 0.40, 0.03, 0.17, 0.045, 0.22, bois(BOIS2), b=0.015, bruit=0, fin=0, rot=28)


def briqueterie2():
    cour(3, '#d9ae78')
    m = mur()
    boite(0.66, 0.92, 0.04, 1.30, 0.86, 0.92, m, fruit=0.06, b=0.07, bruit=0.016)
    for (x, y, w, d) in ((0.66, 0.56, 1.2, 0.12), (0.66, 1.27, 1.2, 0.12), (0.10, 0.92, 0.12, 0.8), (1.22, 0.92, 0.12, 0.8)): boite(x, y, 0.92, w, d, 0.13, m, b=0.04)
    boite(0.66, 0.92, 0.92, 1.1, 0.7, 0.03, peint('#d9ac72', grain='crepi'), b=0, bruit=0)
    poutres(0.66, 0.52, 0.82, 1.1, 6, 'g'); poutres(1.27, 0.92, 0.82, 0.7, 4, 'd')
    porte(0.42, 0.465, 0.05, 0.34, 0.56, 'g', ROUGE); fenetre(1.30, 0.92, 0.50, 0.26, 0.16, 'd', TURQ)
    pile_briques(0.42, 0.98, 0.95, 3, 2, 3, 0.9); pile_briques(0.98, 0.86, 0.95, 2, 2, 2, 0.9)
    fosse(-0.86, 0.80, 0.42)
    o = sphere(-0.22, 1.10, 0.02, 0.34, 0.28, 0.36, peint(BLE, grain='chaume', ech=0.5, force=1.2, var=0.14), 4); main(o, 0.035, 5, 0)
    jarre(-1.22, 0.26, 0.05, 0.46, cuit(), 'amphore'); jarre(-1.24, 1.22, 0.05, 0.40, cuit('#b5532d'), 'biere')
    rangs(-1.12, -1.12, 5, 6)
    auvent(0.98, -0.46, 0.84, 0.72, 0.72, rayures('#fff0d2', TURQ, 5))
    pile_briques(0.98, -0.36, 0.045, 3, 2, 5, 1.0); pile_briques(0.98, -1.12, 0.045, 3, 2, 3, 1.05)


def silo(x, y, r, h, m, trappe=True, z=0.0, bouche=True):
    prof = [(r * 1.02, 0), (r * 1.0, h * 0.14), (r * 0.91, h * 0.34), (r * 0.76, h * 0.55), (r * 0.56, h * 0.74), (r * 0.34, h * 0.90), (r * 0.16, h * 0.985), (0.001, h)]
    o = tour(x, y, z, prof, m, 34, ouvert=True)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1
    main(o, 0.012, 3, 0)
    if bouche:
        tour(x, y, z + h * 0.945, [(r * 0.27, 0), (r * 0.29, 0.05), (r * 0.22, 0.09), (r * 0.12, 0.10)], bois(BOIS), 18)
        sphere(x, y, z + h * 0.945 + 0.12, 0.04, 0.04, 0.04, peint(ROUGE), 2)
    if trappe:
        # trappe basse, tournée vers l'avant gauche
        boite(x, y - r * 0.985, z + 0.05, 0.24, 0.10, 0.26, bois(BOIS2, 'x'), b=0.02, bruit=0, fin=1)
        boite(x, y - r * 1.03, z + 0.08, 0.16, 0.06, 0.19, bois(TURQ), b=0.012, bruit=0, fin=1)
    rr = lambda t: r * (1.02 - 0.34 * t - 0.36 * t * t)
    for t, c in ((0.44, ROUGE), (0.50, LAPIS)): tour(x, y, z + h * t, [(rr(t) * 1.0, 0), (rr(t) * 1.03, 0.018), (rr(t) * 0.985, 0.04)], peint(c, var=0.1), 34, ouvert=True)
    # triangles peints, comme sur les greniers des tombes
    for i in range(9):
        a = 2 * math.pi * i / 9 + 0.2; q = rr(0.30) * 1.0
        o = maille('tri', [(0, -0.07, 0), (0, 0.07, 0), (-0.035, 0, 0.13)], [(0, 1, 2)], peint(JAUNE if i % 2 else TURQ, var=0.06, creux=0), lisse=False); o.location, o.rotation_euler = (x + math.cos(a) * q, y + math.sin(a) * q, z + h * 0.27), (0, 0, a); e_ = o.modifiers.new('e', 'SOLIDIFY'); e_.thickness = 0.02


def ble_au_sol(x, y, r, h):
    o = sphere(x, y, 0.03, r, r * 0.85, h, peint(BLE, grain='crepi', ech=0.22, force=1.0, var=0.12, bord=0.2), 4); main(o, 0.012, 6, 0)
    return o


def grenier1():
    cour(3, '#e2bd86')
    p = mur('#cf955c')
    boite(0, 0.52, 0.04, 2.60, 1.36, 0.24, p, fruit=0.03, b=0.05)
    m = enduit(CHAUX, masque=0.26)
    silo(-0.72, 0.56, 0.56, 1.34, m, z=0.28); silo(0.58, 0.62, 0.62, 1.52, m, z=0.28)
    # marches
    for i in range(3): boite(-0.05, -0.24 - 0.13 * i, 0.04, 0.50, 0.15, 0.22 - 0.07 * i, p, b=0.02, bruit=0.005, fin=1)
    echelle((-1.12, -0.12, 0.28), (-0.92, 0.26, 1.02), 0.22, 5)
    ble_au_sol(0.66, -0.68, 0.46, 0.34)
    for (x, y, e) in ((-0.62, -0.80, 0.72), (-0.92, -0.52, 0.70), (-0.98, -0.98, 0.66), (1.20, -0.22, 0.70)): sac(x, y, 0.05, e)
    panier(0.12, -1.10, 0.05, 0.52); panier(1.16, -1.00, 0.05, 0.46)
    # pelle à grain
    rondin((0.98, -0.62, 0.30), (1.30, -0.62, 0.62), 0.02, bois(), seg=8)


def grenier2():
    cour(3, '#e2bd86')
    p, m = mur('#cf955c'), enduit(CHAUX, masque=0.22)
    boite(0, 0.42, 0.04, 2.70, 1.72, 0.28, p, fruit=0.03, b=0.05)
    for (x, y, r, h) in ((-0.86, 0.86, 0.44, 1.30), (0.06, 0.92, 0.46, 1.50), (0.92, 0.82, 0.44, 1.30), (-0.44, 0.10, 0.44, 1.18), (0.50, 0.08, 0.46, 1.22)): silo(x, y, r, h, m, z=0.32, trappe=y < 0.5)
    for i in range(3): boite(1.02, -0.52 - 0.13 * i, 0.04, 0.46, 0.15, 0.25 - 0.08 * i, p, b=0.02, bruit=0.005, fin=1)
    echelle((-1.12, -0.26, 0.30), (-0.80, 0.0, 0.98), 0.22, 5)
    auvent(-0.62, -0.96, 1.05, 0.62, 0.66, rayures('#fff0d2', JAUNE, 6))
    for (x, y, e) in ((-0.92, -0.92, 0.66), (-0.62, -1.00, 0.70), (-0.34, -0.88, 0.64)): sac(x, y, 0.05, e)
    ble_au_sol(0.36, -0.98, 0.40, 0.30); panier(1.0, -1.10, 0.05, 0.50)


def four(x, y, r, h, m, bouche=True):
    prof = [(r, 0), (r * 1.03, h * 0.2), (r * 0.96, h * 0.62), (r * 0.78, h * 0.92), (r * 0.66, h), (r * 0.50, h), (r * 0.50, h * 0.9)]
    o = tour(x, y, 0.04, prof, m, 30, ouvert=True); main(o, 0.014, 3, 1)
    tour(x, y, 0.04, [(r * 0.52, h * 0.93), (0.001, h * 0.93)], peint('#1c0d12', bord=0, creux=0), 20)
    if bouche:
        boite(x, y - r * 0.98, 0.04, 0.36, 0.14, 0.30, peint('#7a4a30', grain='crepi'), b=0.05, bruit=0.004, fin=1)
        boite(x, y - r * 1.10, 0.05, 0.22, 0.10, 0.19, peint('#ff7a1c', lueur=2.6, bord=0, creux=0.2), b=0.05, bruit=0, fin=1)


def planche_pots(x, y, L, formes, rot=0):
    boite(x, y, 0.20, L, 0.30, 0.05, bois(BOIS, 'x' if not rot else 'y'), b=0.015, bruit=0, fin=0, rot=rot)
    for s in (-1, 1):
        u = s * L * 0.38
        boite(x + (u if not rot else 0), y + (0 if not rot else u), 0.04, 0.10 if not rot else 0.26, 0.26 if not rot else 0.10, 0.17, mur(), b=0.02, bruit=0, fin=0)
    n = len(formes)
    for i, (f, c) in enumerate(formes):
        u = -L / 2 + (i + 0.5) * L / n
        jarre(x + (u if not rot else 0), y + (0 if not rot else u), 0.245, 0.40 if f != 'amphore' else 0.36, cuit(c), f)


def tour_de_potier(x, y):
    tour(x, y, 0.04, [(0.12, 0), (0.09, 0.05), (0.07, 0.20), (0.24, 0.23), (0.25, 0.27), (0.23, 0.29)], peint('#8a8078', grain='pierre', force=0.4), 26)
    jarre(x, y, 0.325, 0.36, peint('#7d5240', rug=0.3, brillant=0.6), 'pot')
    boite(x - 0.34, y - 0.10, 0.04, 0.22, 0.22, 0.15, bois(BOIS2), b=0.03, bruit=0, fin=0, rot=12)


def potier1():
    cour(3, '#deb27c')
    four(-0.72, 0.80, 0.44, 0.92, mur('#c07a48', masque=0.55))
    auvent(0.62, 0.72, 1.20, 1.00, 0.86, None, True)
    tour_de_potier(0.60, 0.52)
    fosse(1.12, 0.92, 0.17); jarre(0.18, 1.02, 0.05, 0.42, cuit('#b5532d'), 'biere')
    planche_pots(-0.45, -0.52, 1.40, [('amphore', CUIT), ('pot', '#e08a4a'), ('biere', '#b5532d'), ('amphore', CUIT)])
    for (x, y, e, c, f) in ((0.72, -0.60, 0.52, CUIT, 'amphore'), (1.08, -0.36, 0.44, '#b5532d', 'biere'), (1.02, -0.86, 0.42, '#e08a4a', 'pot'), (0.62, -1.02, 0.40, CUIT, 'biere')): jarre(x, y, 0.05, e, cuit(c), f)
    # bois pour le four
    for i in range(5): rondin((-1.26 + 0.02 * i, 0.02 + 0.09 * (i % 3), 0.09 + 0.09 * (i // 3)), (-0.72, 0.05 + 0.09 * (i % 3), 0.09 + 0.09 * (i // 3)), 0.042, bois(BOIS2, 'x'), seg=8)
    for i in range(5):
        a = i * 1.1
        jarre(-0.90 + 0.34 * i * 0.62, -1.12 + 0.05 * math.sin(a), 0.05, 0.30, cuit(('#b5532d', CUIT, '#e08a4a')[i % 3]), 'bol')


def potier2():
    cour(3, '#deb27c')
    m = enduit(ENDUIT)
    boite(0.52, 0.88, 0.04, 1.56, 0.96, 0.96, m, fruit=0.06, b=0.07)
    for (x, y, w, d) in ((0.52, 0.47, 1.44, 0.12), (0.52, 1.28, 1.44, 0.12), (-0.15, 0.88, 0.12, 0.9), (1.19, 0.88, 0.12, 0.9)): boite(x, y, 0.96, w, d, 0.14, m, b=0.04)
    boite(0.52, 0.88, 0.96, 1.3, 0.8, 0.03, peint('#e2b87c', grain='crepi'), b=0, bruit=0)
    boite(0.52, 0.88, 0.04, 1.59, 0.99, 0.17, peint(ROUGE, var=0.12), fruit=0.012, b=0.03, bruit=0.005)
    poutres(0.52, 0.42, 0.85, 1.3, 7, 'g'); poutres(1.25, 0.88, 0.85, 0.8, 4, 'd')
    porte(0.80, 0.375, 0.05, 0.36, 0.58, 'g', LAPIS); fenetre(0.16, 0.385, 0.52, 0.30, 0.18, 'g', TURQ); fenetre(1.29, 0.92, 0.52, 0.26, 0.18, 'd', TURQ)
    for (x, y, c, f) in ((0.10, 0.80, TURQ, 'amphore'), (0.42, 1.02, CUIT, 'pot'), (0.72, 0.84, LAPIS, 'biere'), (1.0, 1.04, CUIT, 'amphore')): jarre(x, y, 0.99, 0.42, cuit(c), f)
    four(-0.82, 0.92, 0.42, 1.02, mur('#c07a48', masque=0.55)); four(-1.0, 0.02, 0.32, 0.72, mur('#c07a48', masque=0.55))
    tour_de_potier(0.02, -0.18)
    planche_pots(-0.42, -0.92, 1.50, [('amphore', TURQ), ('pot', '#e08a4a'), ('biere', LAPIS), ('amphore', CUIT), ('pot', TURQ)])
    planche_pots(1.10, -0.55, 1.30, [('biere', CUIT), ('amphore', '#e08a4a'), ('pot', LAPIS), ('amphore', CUIT)], 90)


def pain(x, y, z, e=1.0, conique=True):
    c = '#d98a3a'
    if conique: tour(x, y, z, [(0.05, 0), (0.12, 0.04), (0.135, 0.12), (0.09, 0.24), (0.04, 0.32), (0.001, 0.345)], peint(c, var=0.16, bord=0.6, grain='crepi', force=0.3), 18, e)
    else: sphere(x, y, z + 0.05 * e, 0.15 * e, 0.15 * e, 0.075 * e, peint(c, var=0.16, bord=0.6, grain='crepi', force=0.3), 3)


def boulangerie1():
    cour(3, '#deb27c')
    m = mur('#cf955c')
    boite(-0.10, 0.94, 0.04, 2.30, 0.82, 0.92, m, fruit=0.06, b=0.07)
    for (x, y, w, d) in ((-0.10, 0.60, 2.2, 0.12), (-0.10, 1.28, 2.2, 0.12), (-1.16, 0.94, 0.12, 0.76), (0.96, 0.94, 0.12, 0.76)): boite(x, y, 0.92, w, d, 0.13, m, b=0.04)
    boite(-0.10, 0.94, 0.92, 2.1, 0.66, 0.03, peint('#d9ac72', grain='crepi'), b=0, bruit=0)
    poutres(-0.10, 0.56, 0.81, 2.1, 9, 'g'); poutres(1.01, 0.94, 0.81, 0.66, 3, 'd')
    porte(0.62, 0.505, 0.05, 0.34, 0.56, 'g', TURQ)
    # cheminées
    for x in (-0.80, -0.20): tour(x, 0.98, 0.94, [(0.17, 0), (0.15, 0.24), (0.17, 0.30), (0.11, 0.30), (0.10, 0.2)], peint('#a0603a', grain='crepi', var=0.14), 20, ouvert=True)
    # fours bas en façade
    for x in (-0.82, -0.22):
        o = tour(x, 0.30, 0.04, [(0.30, 0), (0.29, 0.20), (0.22, 0.36), (0.10, 0.44), (0.001, 0.46)], peint('#b9703f', grain='crepi', var=0.12), 26, ouvert=True)
        boite(x, 0.04, 0.05, 0.24, 0.14, 0.20, peint('#ff7a1c', lueur=2.8, bord=0, creux=0.2), b=0.06, bruit=0, fin=1)
        boite(x, 0.02, 0.04, 0.34, 0.10, 0.05, peint(NOIRCI), b=0.02, bruit=0, fin=0)
    # table à pain
    boite(-0.52, -0.62, 0.22, 1.36, 0.40, 0.06, bois(BOIS, 'x'), b=0.02, bruit=0, fin=0)
    for (x, y) in ((-1.10, -0.76), (0.06, -0.76), (-1.10, -0.48), (0.06, -0.48)): rondin((x, y, 0.04), (x, y, 0.23), 0.035, bois(BOIS2), seg=8)
    for i in range(6): pain(-1.06 + i * 0.215, -0.56, 0.28, 0.86, True)
    for i in range(5): pain(-1.0 + i * 0.24, -0.74, 0.28, 0.80, False)
    # jarres à bière
    for (x, y) in ((0.56, -0.34), (0.86, -0.18), (1.14, -0.36), (0.72, -0.62), (1.02, -0.68)): jarre(x, y, 0.05, 0.50, cuit(studio.R.choice([CUIT, '#b5532d', '#d97a44'])), 'biere')
    sac(1.18, 0.30, 0.05, 0.72); sac(-1.22, -0.12, 0.05, 0.66); panier(0.36, -1.10, 0.05, 0.50, '#d98a3a'); panier(-0.86, -1.14, 0.05, 0.46)


def port1():
    """Quai de pierre, de plain-pied avec la berge au fond, l'eau devant."""
    m = peint('#dcc69a', grain='pierre', force=0.6, var=0.10, bord=0.5)
    boite(0, 0.10, -0.42, 2.84, 2.64, 0.60, m, fruit=0.02, b=0.06)
    # dalles
    for i in range(6):
        for j in range(5):
            boite(-1.17 + i * 0.467, -0.94 + j * 0.52, 0.17, 0.44, 0.49, 0.04, peint(studio.R.choice(['#ead7ae', '#e2cb9c', '#f0dfba']), grain='crepi', force=0.3, var=0.06), b=0.02, bruit=0, fin=0)
    # escalier vers l'eau
    for i in range(4): boite(-0.55, -1.30 - 0.11 * i, -0.42, 0.62, 0.14, 0.52 - 0.14 * i, m, b=0.02, bruit=0.004, fin=0)
    for (x, y) in ((-1.28, -1.10), (0.12, -1.12), (1.28, -1.08), (1.30, 0.10), (1.30, 1.10)):
        rondin((x, y, 0.16), (x, y, 0.56), 0.065, bois(BOIS2), 0.075, 12)
        tour(x, y, 0.36, [(0.085, 0), (0.105, 0.03), (0.085, 0.06)], peint('#e2c68a', grain='chaume', ech=0.4), 16)
    auvent(-0.60, 0.80, 1.20, 0.92, 0.80, rayures('#fff0d2', LAPIS, 6), z=0.20)
    for (x, y, e, f, c) in ((-0.92, 0.78, 0.50, 'amphore', CUIT), (-0.62, 0.98, 0.50, 'amphore', '#b5532d'), (-0.32, 0.72, 0.48, 'biere', CUIT)): jarre(x, y, 0.21, e, cuit(c), f)
    # ballots et troncs de cèdre
    for i in range(3): rondin((0.42, 0.32 + 0.20 * i, 0.30), (1.10, 0.32 + 0.20 * i, 0.30), 0.10, bois('#b5633a', 'x'), 0.10, 12)
    for i in range(2): rondin((0.42, 0.42 + 0.20 * i, 0.47), (1.10, 0.42 + 0.20 * i, 0.47), 0.10, bois('#b5633a', 'x'), 0.10, 12)
    for (x, y, e) in ((0.58, -0.42, 0.68), (0.86, -0.30, 0.66)): sac(x, y, 0.21, e)
    panier(1.02, -0.62, 0.21, 0.46); jarre(-1.08, -0.42, 0.21, 0.44, cuit(), 'pot')


def carriere1():
    """Front de taille : gradins de calcaire blanc."""
    m = peint('#f2e6cc', grain='pierre', force=0.55, var=0.08, bord=0.55, creux=0.6)
    m2 = peint('#e6d3ac', grain='pierre', force=0.6, var=0.10, bord=0.5)
    cour(4, '#ead6ab', 0.08)
    # gradins au fond
    for (x, y, w, d, h, q) in ((-0.70, 1.42, 2.4, 0.95, 1.72, m), (1.12, 1.48, 1.45, 0.85, 1.18, m2), (-1.42, 0.62, 0.98, 0.95, 1.02, m2), (-0.42, 0.72, 1.10, 0.66, 0.62, m), (1.46, 0.70, 0.76, 0.76, 0.58, m)):
        boite(x, y, 0.03, w, d, h, q, fruit=0.035, b=0.05, bruit=0.03, seg=2)
    # rangées de trous de coin
    for i in range(7): boite(-1.60 + i * 0.30, 0.935, 1.28, 0.10, 0.05, 0.09, peint('#8a7358', bord=0), b=0.01, bruit=0, fin=0)
    def bloc(x, y, z, e=1.0, rot=0): boite(x, y, z, 0.52 * e, 0.40 * e, 0.34 * e, peint(studio.R.choice(['#fff4dc', '#f6e8c8', '#ecd9b2']), grain='crepi', force=0.35, var=0.06, bord=0.6), b=0.035, bruit=0.006, fin=1, rot=rot)
    for (x, y, z, r) in ((0.30, -0.10, 0.05, 6), (0.88, -0.02, 0.05, -8), (0.58, -0.08, 0.40, 20), (-1.30, -0.40, 0.05, 12), (-0.62, -1.34, 0.05, -14), (1.42, -0.42, 0.05, 4)): bloc(x, y, z, 1.0, r)
    # traîneau chargé
    traineau(0.46, -1.10, 0.05, 0, True, 1.15)
    echelle((-0.55, 0.36, 0.05), (-0.62, 0.93, 1.05), 0.26, 6)
    for i in range(16):
        k = studio.R.uniform(0.05, 0.11); boite(studio.R.uniform(-1.7, 1.7), studio.R.uniform(-1.7, 0.2), 0.04, k * 1.4, k, k, m2, b=0.01, bruit=0, fin=0, rot=studio.R.uniform(0, 90))
    jarre(-1.62, -1.10, 0.05, 0.46, cuit(), 'biere'); panier(-1.32, -1.34, 0.05, 0.46, '#fff4dc')


def traineau(x, y, z, rot=0, bloc=True, e=1.0):
    k = len(bpy.data.objects)
    av = set(bpy.data.objects)
    for s in (-1, 1):
        rondin((-0.52, s * 0.17, 0.05), (0.44, s * 0.17, 0.05), 0.045, bois(BOIS2, 'x'), seg=9); rondin((0.42, s * 0.17, 0.05), (0.62, s * 0.17, 0.20), 0.045, bois(BOIS2, 'x'), 0.03, 9)
    for u in (-0.38, -0.05, 0.28): rondin((u, -0.23, 0.10), (u, 0.23, 0.10), 0.032, bois(BOIS, 'y'), seg=8)
    if bloc:
        boite(-0.06, 0, 0.13, 0.66, 0.40, 0.38, peint('#fff4dc', grain='crepi', force=0.35, var=0.06, bord=0.6), b=0.035, bruit=0.006, fin=1)
        for u in (-0.22, 0.12): boite(u, 0, 0.115, 0.035, 0.425, 0.41, peint('#b5894a'), b=0.012, bruit=0, fin=0)
    bpy.context.view_layer.update()
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Scale(e, 4)
    for o in set(bpy.data.objects) - av: o.matrix_world = M @ o.matrix_world


def colonne(x, y, z, h, r=0.10, c=(ROUGE, TURQ, JAUNE, LAPIS)):
    """Colonne papyriforme peinte."""
    tour(x, y, z, [(r * 1.5, 0), (r * 1.5, 0.05), (r * 1.25, 0.07)], peint('#f3e3c0'), 24)
    tour(x, y, z + 0.06, [(r * 0.92, 0), (r * 1.08, h * 0.12), (r * 0.92, h * 0.68)], peint('#fff0d0', grain='chaume', ech=1.6, force=0.6, var=0.05), 24)
    for i, k in enumerate((0.60, 0.645, 0.69)): tour(x, y, z + 0.06 + h * k, [(r * 0.97, 0), (r * 1.04, h * 0.02), (r * 0.97, h * 0.04)], peint(c[i]), 24)
    tour(x, y, z + 0.06 + h * 0.73, [(r * 0.92, 0), (r * 1.25, h * 0.07), (r * 1.7, h * 0.16), (r * 1.72, h * 0.175), (r * 1.2, h * 0.175)], peint(VERT, grain='chaume', ech=1.2, force=0.8, var=0.12), 24)
    boite(x, y, z + 0.06 + h * 0.90, r * 1.9, r * 1.9, h * 0.06, peint('#f3e3c0'), b=0.012, bruit=0, fin=0)


def scribes1():
    cour(3, '#ecd0a0')
    m = enduit(CHAUX, masque=0.14)
    boite(0, 0.72, 0.04, 2.56, 1.30, 1.16, m, fruit=0.085, b=0.06, bruit=0.010)
    boite(0, 0.72, 0.04, 2.60, 1.34, 0.17, peint(LAPIS, var=0.12), fruit=0.012, b=0.03, bruit=0.005); boite(0, 0.72, 0.20, 2.57, 1.31, 0.05, peint(JAUNE), fruit=0.004, b=0.01, bruit=0)
    # corniche à gorge
    # quatre côtés posés bout à bout : deux faces au même endroit feraient des taches noires
    for z0, h, c, e, fr in ((1.16, 0.07, ROUGE, 0.0, 0), (1.22, 0.17, TURQ, 0.07, -0.045), (1.38, 0.06, '#fff0d2', 0.16, 0)):
        m_ = peint(c, grain='chaume', ech=1.6, force=0.8, var=0.08) if c == TURQ else peint(c)
        for y in (0.11, 1.33): boite(0, y, z0, 2.50 + e, 0.17 + e, h, m_, fruit=fr, b=0.02 if fr == 0 else 0.0, bruit=0, fin=1)
        for x in (-1.17, 1.17): boite(x, 0.72, z0 + 0.001, 0.17 + e, 1.22 - 0.17 - e + 0.03, h - 0.002, m_, fruit=fr if fr == 0 else fr, b=0.0, bruit=0, fin=1)
    boite(0, 0.72, 1.18, 2.2, 1.1, 0.03, peint('#e6c391', grain='crepi'), b=0, bruit=0)
    # portique
    boite(0, -0.30, 0.04, 2.20, 0.90, 0.13, peint('#f3e3c0', grain='pierre', force=0.3), b=0.03, bruit=0.004)
    for x in (-0.92, -0.32, 0.32, 0.92): colonne(x, -0.56, 0.16, 0.92)
    boite(0, -0.30, 1.10, 2.26, 0.86, 0.12, peint('#fff0d2', var=0.05), b=0.03, bruit=0.004)
    for i in range(15): boite(-1.04 + i * 0.1486, -0.735, 1.125, 0.085, 0.03, 0.075, peint((ROUGE, LAPIS, TURQ)[i % 3]), b=0.008, bruit=0, fin=0)
    for i in range(6): boite(1.135, -0.64 + i * 0.136, 1.125, 0.03, 0.085, 0.075, peint((ROUGE, LAPIS, TURQ)[i % 3]), b=0.008, bruit=0, fin=0)
    boite(0, -0.30, 1.22, 2.36, 0.96, 0.06, peint('#fff0d2'), b=0.02, bruit=0, fin=1)
    porte(0, 0.055, 0.16, 0.42, 0.72, 'g', '#8a4a26', '#e9a72c')
    fenetre(1.265, 0.44, 0.66, 0.24, 0.20, 'd', TURQ); fenetre(1.265, 0.98, 0.66, 0.24, 0.20, 'd', TURQ)
    # devant : table, rouleaux, palettes, lotus
    boite(-0.60, -1.06, 0.20, 0.70, 0.36, 0.05, bois(BOIS, 'x'), b=0.015, bruit=0, fin=0)
    for (x, y) in ((-0.88, -1.18), (-0.32, -1.18), (-0.88, -0.94), (-0.32, -0.94)): rondin((x, y, 0.05), (x, y, 0.21), 0.025, bois(BOIS2), seg=8)
    for (y, x0, L) in ((-1.14, -0.86, 0.34), (-1.05, -0.84, 0.36), (-0.97, -0.80, 0.30)): rondin((x0, y, 0.295), (x0 + L, y, 0.295), 0.042, peint('#f7e3b0', grain='chaume', ech=1.5, axe='x', force=0.4), seg=12)
    boite(-0.36, -1.06, 0.25, 0.10, 0.26, 0.025, bois(BOIS2), b=0.008, bruit=0, fin=0); sphere(-0.36, -1.0, 0.275, 0.03, 0.03, 0.008, peint('#1c0d12'), 2); sphere(-0.36, -1.1, 0.275, 0.03, 0.03, 0.008, peint(ROUGE), 2)
    jarre(0.86, -1.02, 0.05, 0.42, cuit(LAPIS), 'pot')
    k = len(bpy.data.objects); av = set(bpy.data.objects); papyrus(0.86, -1.02, 0.72, 7, 4)
    for o in set(bpy.data.objects) - av: o.location.z += 0.16
    natte(0.12, -1.10, 0.46, 0.30, '#fff0d2', TURQ, n=5)


BAT = dict(briqueterie1=(briqueterie1, 3, 1.4), briqueterie2=(briqueterie2, 3, 1.8), grenier1=(grenier1, 3, 2.3), grenier2=(grenier2, 3, 2.3), potier1=(potier1, 3, 1.8), potier2=(potier2, 3, 2.0), boulangerie1=(boulangerie1, 3, 1.8), port1=(port1, 3, 1.6), carriere1=(carriere1, 4, 2.4), scribes1=(scribes1, 3, 2.1))

if __name__ == '__main__':
    import sys, time
    for k in (sys.argv[1:] or BAT):
        f, n, h = BAT[k]
        t = time.time(); neuf(44); studio.R = random.Random(11); f(); prend(k, n, h); print(k, round(time.time() - t, 1), 's', flush=True)
