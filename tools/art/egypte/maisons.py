from pieces import *


def maison1():
    """Hutte de roseaux et de limon, avant les briques."""
    cour(2)
    m = peint('#c99a5c', grain='crepi', force=0.7, var=0.14, bord=0.4)
    # paroi arrondie
    V, F = [], []
    k, niv = 40, [(0, 1.0), (0.12, 1.02), (0.55, 0.98), (0.86, 0.93)]
    for h, s in niv:
        for i in range(k):
            t = 2 * math.pi * i / k
            c, d = math.cos(t), math.sin(t)
            q = max(abs(c), abs(d)) ** 0.55
            V.append((c / q * 0.66 * s, d / q * 0.56 * s, h))
    for j in range(len(niv) - 1):
        for i in range(k):
            F.append((j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i))
    o = maille('hutte', V, F, m); o.location = (0.02, 0.12, 0.04); main(o, 0.02, 2.5, 2)
    # bottes de roseaux aux angles et cordes
    r = peint('#b98a45', grain='chaume', ech=0.8, force=0.9, var=0.14)
    for (x, y) in ((-0.60, -0.38), (-0.20, -0.46), (0.42, -0.45), (0.66, -0.28), (0.69, 0.18), (0.62, 0.56)):
        rondin((x, y, 0.03), (x * 1.0, y, 0.98), 0.062, r, 0.055, 10)
        for z in (0.3, 0.72): tour(x, y, z, [(0.068, 0), (0.078, 0.02), (0.068, 0.04)], peint('#7a4a26'), 12)
    # toit de chaume en dos rond
    ch = peint(CHAUME, grain='chaume', ech=0.75, force=1.0, var=0.12, axe='y', bord=0.5)
    n = 12
    for i in range(n):
        t = i / (n - 1) * 2 - 1
        for j, (dz, l) in enumerate(((0, 1.0), (0.035, 0.86))):
            x = 0.02 + t * 0.84 * l
            z = 0.86 + dz + 0.34 * (1 - abs(t) ** 2.2)
            rondin((x, -0.62 * l + 0.10, z - 0.06), (x, 0.92 * l - 0.10, z - 0.06), 0.088, ch, 0.082, 9)
    rondin((-0.02, -0.66, 1.25), (-0.02, 0.94, 1.25), 0.055, bois(BOIS2, 'y'), 0.05, 10)
    for y in (-0.42, 0.0, 0.42, 0.8): tour(-0.02, y, 1.25, [(0.06, 0), (0.07, 0.02), (0.06, 0.04)], peint('#7a4a26'), 12).rotation_euler = (math.radians(90), 0, 0)
    # entrée : natte relevée
    boite(0.12, -0.46, 0.04, 0.40, 0.05, 0.60, peint('#2a1420', creux=0, bord=0, var=0), b=0.02, bruit=0)
    toile([(-0.10, -0.50, 0.70), (0.34, -0.50, 0.70), (0.36, -0.86, 0.60), (-0.12, -0.86, 0.60)], 0.02, rayures(CHAUME, '#b97a35', 5), 6)
    for x in (-0.11, 0.35): rondin((x, -0.86, 0.02), (x, -0.86, 0.63), 0.02, bois(), seg=8)
    jarre(-0.52, -0.66, 0.05, 0.42, cuit('#b5532d'), 'biere'); jarre(-0.70, -0.46, 0.05, 0.34, cuit(), 'pot')
    panier(0.72, -0.62, 0.05, 0.42)
    buisson(-0.82, 0.55, 0.7, 9, graine=5)


def maison2():
    """Maison de briques crues, d'un seul étage, toit plat."""
    cour(2)
    m = mur()
    boite(0.06, 0.16, 0.04, 1.38, 1.20, 0.98, m, fruit=0.085, b=0.075, bruit=0.018)
    z = 1.0
    # parapet
    for (x, y, w, d) in ((0.06, -0.33, 1.24, 0.13), (0.06, 0.65, 1.24, 0.13), (-0.50, 0.16, 0.13, 1.10), (0.62, 0.16, 0.13, 1.10)):
        boite(x, y, z - 0.03, w, d, 0.17, m, b=0.05, bruit=0.012)
    boite(0.06, 0.16, z - 0.02, 1.1, 0.92, 0.03, peint('#d9ac72', grain='crepi', force=0.4), b=0, bruit=0)
    poutres(0.06, -0.38, 0.88, 1.12, 6, 'g'); poutres(0.70, 0.16, 0.88, 0.92, 5, 'd')
    porte(-0.12, -0.425, 0.05, 0.36, 0.60, 'g', TURQ)
    fenetre(0.40, -0.405, 0.60, 0.22, 0.15, 'g'); fenetre(0.725, 0.02, 0.58, 0.24, 0.15, 'd'); fenetre(0.725, 0.42, 0.58, 0.18, 0.15, 'd')
    # sur le toit : natte sur quatre perches, blé qui sèche
    for (x, y) in ((-0.30, 0.02), (0.36, 0.02), (0.36, 0.52), (-0.30, 0.52)): rondin((x, y, z), (x, y, z + 0.46 + (0.06 if y > 0.2 else 0)), 0.022, bois(), seg=8)
    toile([(-0.42, -0.10, z + 0.42), (0.48, -0.10, z + 0.42), (0.48, 0.62, z + 0.52), (-0.42, 0.62, z + 0.52)], 0.035, rayures('#fff0d2', ROUGE, 5), 10)
    panier(-0.12, 0.10, z + 0.02, 0.36); jarre(0.18, 0.22, z + 0.02, 0.34, cuit(), 'biere')
    echelle((0.98, -0.40, 0.03), (0.74, -0.24, 1.12), 0.24, 6)
    # devant
    jarre(-0.58, -0.62, 0.05, 0.46, cuit(), 'amphore'); jarre(-0.76, -0.42, 0.05, 0.36, cuit('#b5532d'), 'biere'); panier(0.36, -0.68, 0.05, 0.40)
    natte(0.02, -0.72, 0.42, 0.26, rot=4)
    buisson(-0.80, 0.62, 0.75, 10, graine=8)


def maison3():
    """Maison enduite à la chaux, deux volumes, terrasse ombragée."""
    cour(2, '#e2bd86')
    m, m2 = enduit(CHAUX), enduit('#ffe7bd')
    boite(0.02, 0.10, 0.04, 1.62, 1.44, 0.98, m, fruit=0.075, b=0.07, bruit=0.012)
    # bande peinte au pied des murs
    boite(0.02, 0.10, 0.04, 1.65, 1.47, 0.20, peint(ROUGE, var=0.12, bord=0.5), fruit=0.015, b=0.03, bruit=0.008)
    boite(0.02, 0.10, 0.23, 1.62, 1.44, 0.045, peint(JAUNE, var=0.1), fruit=0.004, b=0.01, bruit=0.0)
    z = 1.0
    boite(-0.28, 0.34, z - 0.03, 0.90, 0.86, 0.80, m2, fruit=0.055, b=0.06, bruit=0.012)
    for (x, y, w, d) in ((0.45, -0.50, 0.62, 0.12), (0.71, 0.10, 0.12, 1.30), (0.45, 0.70, 0.62, 0.12), (-0.35, -0.50, 0.90, 0.12), (-0.68, -0.24, 0.12, 0.50)):
        boite(x, y, z - 0.03, w, d, 0.16, m, b=0.045, bruit=0.010)
    boite(0.02, 0.10, z - 0.02, 1.4, 1.2, 0.03, peint('#e6c391', grain='crepi', force=0.4), b=0, bruit=0)
    zz = z + 0.74
    for (x, y, w, d) in ((-0.28, -0.03, 0.84, 0.11), (0.10, 0.34, 0.11, 0.80), (-0.28, 0.71, 0.84, 0.11), (-0.66, 0.34, 0.11, 0.80)):
        boite(x, y, zz - 0.02, w, d, 0.13, peint(TURQ, var=0.1, bord=0.5), b=0.035, bruit=0.006)
    boite(-0.28, 0.34, zz - 0.02, 0.74, 0.70, 0.03, peint('#e6c391'), b=0, bruit=0)
    poutres(0.02, -0.56, 0.86, 1.36, 7, 'g'); poutres(0.80, 0.10, 0.86, 1.2, 6, 'd'); poutres(0.14, 0.34, zz - 0.13, 0.66, 4, 'd', 0.036, 0.1); poutres(-0.28, -0.05, zz - 0.13, 0.7, 4, 'g', 0.036, 0.1)
    porte(0.26, -0.625, 0.05, 0.40, 0.64, 'g', LAPIS); fenetre(-0.40, -0.60, 0.56, 0.30, 0.20, 'g', TURQ)
    fenetre(0.835, -0.24, 0.54, 0.26, 0.20, 'd', TURQ); fenetre(0.835, 0.34, 0.54, 0.26, 0.20, 'd', TURQ); fenetre(-0.42, -0.10, z + 0.30, 0.26, 0.20, 'g', ROUGE); fenetre(0.165, 0.42, z + 0.30, 0.22, 0.20, 'd', ROUGE)
    # terrasse
    for (x, y) in ((0.26, -0.38), (0.62, -0.38), (0.62, 0.56), (0.26, 0.56)): rondin((x, y, z), (x, y, z + 0.52), 0.024, bois(BOIS2), seg=8)
    toile([(0.16, -0.50, z + 0.46), (0.76, -0.50, z + 0.46), (0.76, 0.66, z + 0.58), (0.16, 0.66, z + 0.58)], 0.03, rayures('#fff6e0', LAPIS, 5, 1), 10)
    jarre(0.46, -0.22, z + 0.01, 0.32, cuit(), 'biere'); jarre(0.58, -0.02, z + 0.01, 0.28, cuit('#b5532d'), 'pot'); natte(0.44, 0.22, 0.36, 0.5, '#fff0d2', TURQ, n=5).location.z = z + 0.01
    # devant
    jarre(-0.70, -0.74, 0.05, 0.36, cuit(TURQ), 'pot')
    av = set(bpy.data.objects); buisson(-0.70, -0.74, 0.62, 9, graine=4)
    for o in set(bpy.data.objects) - av: o.location.z += 0.2
    jarre(0.72, -0.76, 0.05, 0.44, cuit(), 'amphore'); jarre(0.90, -0.58, 0.05, 0.32, cuit('#b5532d'), 'biere'); natte(0.26, -0.78, 0.42, 0.20, '#fff0d2', ROUGE, n=5)


if __name__ == '__main__':
    import sys, time
    for f, h in ((maison1, 1.9), (maison2, 2.0), (maison3, 2.5)):
        if len(sys.argv) > 1 and f.__name__ not in sys.argv[1:]: continue
        t = time.time(); neuf(48); studio.R = random.Random(7); f(); prend(f.__name__, 2, h); print(f.__name__, round(time.time() - t, 1), 's')
