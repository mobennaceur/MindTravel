"""Les habitants, posés image par image. Repère local : regard vers +x, gauche vers +y, z en haut. Hauteur : 0,85 case."""
from decor import *

PEAUX = dict(clair='#c98455', brun='#a8633a', fonce='#80482b')
NOIR = '#1f1622'
LIN = '#fff7e6'


def rx(v, a): c, s = math.cos(a), math.sin(a); return Vector((v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c))
def ry(v, a): c, s = math.cos(a), math.sin(a); return Vector((v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c))
def rz(v, a): c, s = math.cos(a), math.sin(a); return Vector((v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]))


def tete_de(C, qui, p, peau, incl=0.0, tourne=0.0, bouche='sourire'):
    """Tête posée en C ; incl : penche en avant ; tourne : regarde de côté."""
    base = set(bpy.data.objects)
    sk = peint(peau, var=0.05, bord=0.25, creux=0.45, dist=0.12, rug=0.55, brillant=0.3)
    kohl = peint('#150c14', var=0, bord=0, creux=0, rug=0.4)
    fondu(sk, sphere(0, 0, 0.02, 0.150, 0.150, 0.150, sk, 3), sphere(0.018, 0, -0.055, 0.128, 0.125, 0.105, sk, 3), sphere(0.150, 0, -0.022, 0.022, 0.020, 0.020, sk, 2), *[sphere(0.0, s * 0.150, -0.015, 0.030, 0.018, 0.038, sk, 2) for s in (-1, 1)], v=0.012, lisse=5)
    for s in (-1, 1):
        a = s * 0.44
        d = Vector((math.cos(a), math.sin(a), 0))
        o = sphere(*(d * 0.132 + Vector((0, 0, 0.010))), 0.025, 0.045, 0.052, peint('#fffdf6', var=0, bord=0, creux=0.1, rug=0.3), 3); o.rotation_euler = (0, 0, a)
        o = sphere(*(d * 0.151 + Vector((0.002, -s * 0.004, 0.006))), 0.013, 0.027, 0.034, peint('#3a1c10', var=0, bord=0, creux=0, rug=0.15, brillant=0.8), 2); o.rotation_euler = (0, 0, a)
        sphere(*(d * 0.164 + Vector((0, s * 0.008, 0.021))), 0.006, 0.009, 0.009, peint('#ffffff', lueur=1.5, creux=0, bord=0), 1)
        # trait de khôl et sourcil
        P = [Vector((math.cos(s * b), math.sin(s * b), 0)) * 0.150 + Vector((0, 0, z)) for b, z in ((0.16, 0.034), (0.30, 0.059), (0.50, 0.066), (0.72, 0.042), (1.00, 0.040))]
        for u, v in zip(P[:-1], P[1:]): capsule(u, v, 0.0065, kohl)
        P = [Vector((math.cos(s * b), math.sin(s * b), 0)) * 0.146 + Vector((0, 0, z)) for b, z in ((0.20, 0.112), (0.42, 0.124), (0.72, 0.104))]
        for u, v in zip(P[:-1], P[1:]): capsule(u, v, 0.0085, kohl)
    if bouche == 'sourire':
        P = [Vector((math.cos(b) * 0.143, math.sin(b) * 0.143, -0.066 - 0.034 * (1 - (b / 0.36) ** 2))) for b in np.linspace(-0.36, 0.36, 8)]
        for u, v in zip(P[:-1], P[1:]): capsule(u, v, 0.0075, peint('#6b1f22', var=0, bord=0, creux=0))
    elif bouche == 'rit':
        sphere(0.136, 0, -0.084, 0.016, 0.054, 0.034, peint('#6b1420', var=0, bord=0, creux=0), 3); sphere(0.146, 0, -0.066, 0.010, 0.044, 0.011, peint('#fff8ea', var=0, bord=0, creux=0), 2)
    ch = peint(NOIR, var=0.05, bord=0.55, creux=0.5, rug=0.35, brillant=0.5, grain='chaume', ech=1.3, force=0.5)
    if qui in ('paysan', 'macon', 'hale'):
        if qui != 'macon':
            o = sphere(-0.034, 0, 0.056, 0.154, 0.158, 0.142, ch, 3); o.rotation_euler = (0, -0.30, 0)
        else:
            c = peint('#e9a72c', grain='toile', ech=0.3, force=0.4, var=0.08); o = sphere(-0.022, 0, 0.066, 0.166, 0.170, 0.135, c, 3); o.rotation_euler = (0, -0.25, 0)
            capsule((-0.15, 0, 0.02), (-0.21, 0, -0.10), 0.045, c, 0.022); o = tour(-0.012, 0, 0.055, [(0.168, 0), (0.176, 0.014), (0.168, 0.028)], peint('#c8452e'), 24); o.rotation_euler = (0, -0.12, 0)
    elif qui == 'paysanne':
        L = [sphere(-0.030, 0, 0.050, 0.162, 0.168, 0.150, ch, 3), *[sphere(-0.030, s * 0.125, -0.070, 0.085, 0.056, 0.135, ch, 3) for s in (-1, 1)], sphere(-0.120, 0, -0.070, 0.070, 0.140, 0.140, ch, 3)]
        fondu(ch, *L, v=0.014, lisse=4)
        o = tour(-0.022, 0, 0.070, [(0.166, 0), (0.174, 0.012), (0.166, 0.026)], peint(TURQ, var=0.08), 26); o.rotation_euler = (0, -0.16, 0)
        sphere(0.138, 0, 0.112, 0.014, 0.018, 0.018, peint(ROUGE), 2)
        for s in (-1, 1): sphere(0.03, s * 0.178, -0.062, 0.016, 0.012, 0.022, peint(JAUNE, metal=0.6, rug=0.3), 2)
    elif qui == 'scribe':
        L = [sphere(-0.030, 0, 0.050, 0.165, 0.170, 0.150, ch, 3), *[sphere(-0.020, s * 0.132, -0.035, 0.080, 0.044, 0.095, ch, 3) for s in (-1, 1)], sphere(-0.115, 0, -0.030, 0.070, 0.135, 0.105, ch, 3)]
        fondu(ch, *L, v=0.014, lisse=4)
        capsule((0.09, 0.165, 0.02), (-0.09, 0.180, 0.055), 0.008, peint('#d9a04c'))
    elif qui == 'enfant':
        for a, b in (((-0.02, 0.10, 0.12), (0.02, 0.185, 0.02)), ((0.02, 0.185, 0.02), (0.03, 0.180, -0.10)), ((0.03, 0.180, -0.10), (0.0, 0.165, -0.15))): capsule(a, b, 0.040, ch, 0.032)
        sphere(0.025, 0.186, -0.03, 0.034, 0.034, 0.014, peint(ROUGE), 2)
    elif qui == 'marchand':
        L = [sphere(-0.030, 0, 0.055, 0.166, 0.170, 0.150, ch, 3), sphere(-0.12, 0, -0.05, 0.07, 0.13, 0.12, ch, 3)]
        fondu(ch, *L, v=0.014, lisse=4)
        fondu(ch, sphere(0.085, 0, -0.130, 0.075, 0.095, 0.075, ch, 3), sphere(0.10, 0, -0.18, 0.05, 0.06, 0.06, ch, 3), *[sphere(0.05, s * 0.115, -0.08, 0.05, 0.030, 0.07, ch, 2) for s in (-1, 1)], v=0.012, lisse=3)
        o = tour(-0.012, 0, 0.060, [(0.170, 0), (0.182, 0.020), (0.170, 0.042)], peint('#8e2a9e', var=0.1), 26); o.rotation_euler = (0, -0.12, 0)
    bpy.context.view_layer.update()
    M = Matrix.Translation(C) @ Matrix.Rotation(tourne, 4, 'Z') @ Matrix.Rotation(incl, 4, 'Y')
    for o in set(bpy.data.objects) - base: o.matrix_world = M @ o.matrix_world


def personne(qui, pose, peau='brun', e=1.0):
    """pose : bassin (dz), buste (penché), bras g/d (avant, écart, coude), jambes g/d (avant, genou), tête, charge, outil."""
    av = set(bpy.data.objects)
    pc = PEAUX.get(peau, peau)
    sk = peint(pc, var=0.05, bord=0.25, creux=0.5, dist=0.12, rug=0.55, brillant=0.3)
    lin_ = peint(LIN, var=0.03, bord=0.4, creux=0.55, dist=0.14, grain='toile', ech=0.25, force=0.12)
    H = Vector((0, 0, 0.292 + pose.get('dz', 0)))
    b = pose.get('buste', 0.0)
    S = H + ry((0, 0, 0.185), b)
    N = H + ry((0, 0, 0.225), b)
    # jambes
    longue = qui in ('paysanne', 'scribe')
    for s, k in ((1, 'jg'), (-1, 'jd')):
        a, g = pose.get(k, (0, 0))
        h = H + Vector((0, s * 0.058, -0.01))
        c = h + ry((0, 0, -0.134), -a)
        f = c + ry((0, 0, -0.134), -a + g)
        fondu(sk, capsule(h, c, 0.050, sk, 0.040), capsule(c, f, 0.040, sk, 0.032), v=0.012, lisse=3)
        d = ry((1, 0, 0), min(0.5, max(-0.6, (-a + g) * 0.6)))
        fondu(sk, capsule(f - d * 0.018, f + d * 0.062, 0.030, sk, 0.027), sphere(*(f + d * 0.05), 0.040, 0.033, 0.022, sk, 2), v=0.012, lisse=3)
        capsule(f - d * 0.03 + Vector((0, 0, -0.024)), f + d * 0.075 + Vector((0, 0, -0.024)), 0.012, peint('#a8743c'))
    # tronc
    p, q = H, S
    robe = lin_ if qui in ('paysanne',) else sk
    if qui == 'marchand': robe = peint('#8e2a9e', var=0.1, bord=0.4, grain='toile', ech=0.3, force=0.3)
    fondu(robe, sphere(*(H + ry((0, 0, 0.02), b)), 0.078, 0.098, 0.075, robe, 3), sphere(*(H + ry((0.004, 0, 0.105), b)), 0.070, 0.090, 0.085, robe, 3), sphere(*(H + ry((0.004, 0, 0.165), b)), 0.072, 0.112, 0.060, robe, 3), v=0.014, lisse=5)
    fondu(sk, capsule(S + ry((0, 0, -0.02), b), N + ry((0, 0, 0.02), b), 0.040, sk), v=0.012, lisse=2)
    # pagne ou robe
    a = (pose.get('jg', (0, 0))[0] + pose.get('jd', (0, 0))[0]) / 2
    ec = abs(pose.get('jg', (0, 0))[0] - pose.get('jd', (0, 0))[0])
    L = 0.215 if longue else (0.125 if qui != 'marchand' else 0.225)
    if pose.get('assis'): L = 0.09
    o = tour(0, 0, 0, [(0.094, 0.035), (0.102, 0.0), (0.106, -L * 0.5), (0.110, -L), (0.09, -L)], robe if qui in ('paysanne', 'marchand') else lin_, 24)
    o.location, o.scale = H + Vector((0, 0, 0.01)), (0.92 + (0.42 if longue or qui == 'marchand' else 0.30) * ec, 1.0, 1.0); o.rotation_euler = (0, b * 0.35 - a * 0.5, 0); main(o, 0.004, 9, 1)
    if qui != 'paysanne':
        o = tour(0, 0, 0, [(0.098, 0), (0.108, 0.012), (0.100, 0.028)], peint({'macon': '#c8452e', 'scribe': LAPIS, 'marchand': JAUNE}.get(qui, '#e9d3a0')), 24); o.location, o.rotation_euler = H + ry((0, 0, 0.030), b), (0, b, 0)
    if qui in ('paysan', 'hale', 'scribe'):
        capsule(H + Vector((0.112, 0, 0.01)), H + Vector((0.124, 0, -L * 0.72)), 0.022, lin_, 0.030)
    # collier large
    if qui in ('paysanne', 'scribe', 'marchand'):
        for r_, z_, c_ in ((0.112, 0.176, TURQ), (0.092, 0.194, ROUGE), (0.073, 0.208, JAUNE)):
            o = tour(0, 0, 0, [(r_, 0), (r_ + 0.012, 0.010), (r_ - 0.004, 0.024)], peint(c_, var=0.05), 24, ouvert=True); o.scale = (0.80, 1.05, 1); o.location, o.rotation_euler = H + ry((0.004, 0, z_ - 0.006), b), (0, b + 0.10, 0)
    # bras
    mains = {}
    for s, k in ((1, 'bg'), (-1, 'bd')):
        av_, ec_, co = pose.get(k, (0, 0.12, 0.2))
        ep = H + ry((0.0, s * 0.112, 0.168), b)
        d1 = rx(ry((0, 0, -0.112), -av_), s * ec_)
        d1 = ry(d1, b)
        cd = ep + d1
        d2 = ry(rx(ry((0, 0, -0.108), -av_ - co), s * ec_ * pose.get('serre', 0.4)), b)
        mn = cd + d2
        fondu(sk, capsule(ep, cd, 0.036, sk, 0.030), capsule(cd, mn, 0.030, sk, 0.025), sphere(*(mn + d2.normalized() * 0.016), 0.034, 0.030, 0.034, sk, 2), v=0.011, lisse=3)
        mains[k] = (mn + d2.normalized() * 0.018, d2.normalized())
        if qui in ('paysanne', 'marchand', 'scribe'):
            o = tour(0, 0, 0, [(0.031, -0.012), (0.036, 0), (0.031, 0.012)], peint(JAUNE, metal=0.5, rug=0.3), 14); o.location, o.rotation_mode, o.rotation_quaternion = cd + d2 * 0.74, 'QUATERNION', d2.to_track_quat('Z', 'Y')
    T_ = N + ry((0.012, 0, 0.165), b * 0.55)
    tete_de(T_, qui, pose, pc, pose.get('tete', 0.0) + b * 0.35, pose.get('cou', 0.0), pose.get('bouche', 'sourire'))
    ch = pose.get('charge')
    if ch == 'jarre': jarre(T_[0] - 0.02, T_[1], T_[2] + 0.150, 0.34, cuit(), 'amphore'); tour(T_[0] - 0.02, T_[1], T_[2] + 0.135, [(0.06, 0), (0.07, 0.015), (0.06, 0.03)], peint(CHAUME), 18)
    if ch == 'panier': panier(T_[0] - 0.02, T_[1], T_[2] + 0.140, 0.52)
    if ch == 'briques':
        c = S + Vector((-0.02, -0.10, 0.075)); boite(c.x, c.y, c.z, 0.36, 0.13, 0.025, bois(BOIS, 'x'), b=0.008, bruit=0, fin=0)
        for i in range(3): boite(c.x - 0.11 + 0.11 * i, c.y, c.z + 0.024, 0.098, 0.12, 0.052, peint(BRIQUE, bord=0.6), b=0.012, bruit=0, fin=0)
        for i in range(2): boite(c.x - 0.055 + 0.11 * i, c.y, c.z + 0.076, 0.098, 0.12, 0.052, peint('#d59a5e', bord=0.6), b=0.012, bruit=0, fin=0)
    if ch == 'gerbe':
        c = S + Vector((-0.03, -0.10, 0.10))
        gs = gerbe(0, 0, 0, 0.62); bpy.context.view_layer.update()
        M = Matrix.Translation(c + Vector((-0.17, 0, 0.0))) @ Matrix.Rotation(math.radians(90), 4, 'Y')
        for o in gs: o.matrix_world = M @ o.matrix_world
    if ch == 'sac': sac(S[0] - 0.10, S[1] - 0.07, S[2] + 0.02, 0.62)
    ou = pose.get('outil')
    if ou:
        (m1, d1), (m2, d2) = mains['bd'], mains['bg']
        ax = pose.get('manche')
        ax = (m2 - m1).normalized() if ax is None and (m2 - m1).length > 0.05 else Vector(ax or (0, 0, 1)).normalized()
        if ou == 'houe':
            a_, z_ = m1 - ax * 0.10, m1 + ax * 0.40; rondin(a_, z_, 0.013, bois(), seg=8); o = boite(0, 0, 0, 0.10, 0.03, 0.15, bois(BOIS2), b=0.01, bruit=0, fin=0)
            n = ax.cross(Vector((0, 1, 0))).normalized(); o.location, o.rotation_mode, o.rotation_quaternion = z_ - ax * 0.02, 'QUATERNION', (n * -1).to_track_quat('Z', 'Y')
        if ou == 'maillet': rondin(m1 - ax * 0.05, m1 + ax * 0.15, 0.013, bois(), seg=8); rondin(m1 + ax * 0.13, m1 + ax * 0.25, 0.050, bois('#b5733c'), 0.058, 12)
        if ou == 'faucille':
            rondin(m1 - ax * 0.05, m1 + ax * 0.06, 0.014, bois(), seg=8); n = Vector((0, 0, 1)).cross(ax).normalized()
            P = [m1 + ax * (0.06 + 0.11 * math.sin(t)) + n * (0.13 * (1 - math.cos(t))) for t in np.linspace(0, 2.2, 7)]
            for u, v in zip(P[:-1], P[1:]): capsule(u, v, 0.013, peint('#c9d2dc', metal=0.7, rug=0.3))
        if ou == 'rouleau': rondin(m1 - Vector((0.0, 0.10, 0)), m1 + Vector((0.0, 0.12, 0)), 0.030, peint('#f7e3b0'), seg=12)
    if qui == 'enfant': pass
    neufs = set(bpy.data.objects) - av
    bpy.context.view_layer.update()
    M = Matrix.Scale(e, 4)
    for o in neufs: o.matrix_world = M @ o.matrix_world
    return neufs


# ------------------------------------------------------------------ gestes : t entre 0 et 1
S_, C_ = math.sin, math.cos
TAU = 2 * math.pi


def marche(t, charge=None, amp=1.0):
    a = TAU * t
    p = dict(dz=0.012 * abs(C_(a)) - 0.004, buste=0.06, jg=(0.62 * S_(a) * amp, max(0.05, 0.75 * max(0, C_(a)))), jd=(-0.62 * S_(a) * amp, max(0.05, 0.75 * max(0, -C_(a)))),
             bg=(-0.60 * S_(a), 0.14, 0.45), bd=(0.60 * S_(a), 0.14, 0.45), tete=0.02 * S_(2 * a), cou=0.04 * S_(a))
    if charge in ('jarre', 'panier'): p.update(charge=charge, bd=(2.55, 0.42, 0.55), bg=(-0.35 * S_(a), 0.14, 0.35), buste=0.0, tete=0.0, cou=0.0, serre=-1.0)
    if charge in ('briques', 'gerbe', 'sac'): p.update(charge=charge, bd=(1.75, 0.05, 1.35), bg=(-0.35 * S_(a), 0.14, 0.35), buste=0.12)
    return p


def houe(t):
    u = 0.5 - 0.5 * C_(TAU * t); k = u ** 1.4                                       # 0 : en haut, 1 : planté
    return dict(dz=-0.02 * k, buste=0.12 + 0.62 * k, jg=(0.35, 0.25 + 0.2 * k), jd=(-0.30, 0.15), bd=(2.45 - 1.55 * k, -0.18, 0.35), bg=(2.10 - 1.35 * k, -0.18, 0.15), outil='houe', manche=(0.55 + 0.45 * k, 0, 0.95 - 1.75 * k), serre=0.6)


def moissonne(t):
    u = S_(TAU * t)
    return dict(dz=-0.05, buste=0.78, jg=(0.45, 0.75), jd=(-0.15, 0.45), bd=(1.0 + 0.35 * u, 0.10 + 0.45 * max(0, -u), 0.35), bg=(1.25, -0.10, 0.25), outil='faucille', manche=(0.75, 0.6 * u, -0.25), serre=0.6)


def frappe(t):
    u = 0.5 - 0.5 * C_(TAU * t); k = u ** 2.2
    return dict(dz=-0.015 * k, buste=0.10 + 0.34 * k, jg=(0.40, 0.40), jd=(-0.35, 0.10), bd=(2.7 - 1.75 * k, 0.05, 0.55 * (1 - k) + 0.1), bg=(0.95, -0.05, 0.65), outil='maillet', manche=(0.30 + 0.70 * k, 0, 0.95 - 1.10 * k), serre=0.6)


def tire(t):
    a = TAU * t
    return dict(dz=-0.045 + 0.010 * abs(C_(a)), buste=0.62, jg=(0.75 * S_(a) + 0.10, 0.30 + 0.55 * max(0, C_(a))), jd=(-0.75 * S_(a) + 0.10, 0.30 + 0.55 * max(0, -C_(a))), bd=(-0.25, 0.20, 1.35), bg=(1.05, 0.05, 1.35), tete=-0.25, serre=0.5, corde=True)


def petrit(t):
    u = S_(TAU * t)
    return dict(dz=-0.10, buste=0.52 + 0.10 * u, jg=(1.45, 2.35), jd=(1.45, 2.35), assis=True, bd=(1.05 + 0.14 * u, 0.02, 0.35 - 0.1 * u), bg=(1.05 + 0.14 * u, 0.02, 0.35 - 0.1 * u), tete=0.12, serre=0.4)


def ecrit(t):
    u = S_(TAU * t)
    return dict(dz=-0.155, buste=0.24, jg=(1.50, 1.9), jd=(1.50, 1.9), assis=True, bd=(0.95 + 0.05 * u, 0.02 + 0.06 * u, 0.75), bg=(0.80, 0.04, 0.95), tete=0.30, cou=0.05 * u, serre=0.4, papier=True)


def joie(t):
    a = TAU * t; k = abs(S_(a))
    return dict(dz=0.10 * k, buste=-0.05, jg=(0.18 + 0.25 * k, 0.45 * k), jd=(-0.10 - 0.2 * k, 0.55 * k), bd=(2.75 + 0.2 * S_(2 * a), 0.45, 0.25), bg=(2.75 - 0.2 * S_(2 * a), 0.45, 0.25), tete=-0.15, bouche='rit', serre=1.0)


def salue(t):
    a = TAU * t
    return dict(dz=0.004 * S_(a), buste=0.0, jg=(0.05, 0.05), jd=(-0.05, 0.05), bd=(2.7, 0.35 + 0.28 * S_(a), 0.5), bg=(0.1, 0.18, 0.35), bouche='rit', serre=1.4)


DIRS = dict(e=45, se=0, s=-45, n=135, ne=90)
QUI = dict(paysan=('paysan', 'brun', 1.0), paysanne=('paysanne', 'clair', 1.0), macon=('macon', 'fonce', 1.0), scribe=('scribe', 'brun', 1.0), enfant=('enfant', 'clair', 0.74), marchand=('marchand', 'clair', 1.04))
ACTES = {}
for q_ in QUI: ACTES[q_ + '_marche'] = (q_, marche, 'e se s n ne', {})
ACTES['paysan_gerbe'] = ('paysan', lambda t: marche(t, 'gerbe'), 'e se s n ne', {}); ACTES['paysanne_jarre'] = ('paysanne', lambda t: marche(t, 'jarre'), 'e se s n ne', {}); ACTES['paysanne_panier'] = ('paysanne', lambda t: marche(t, 'panier'), 'e se s n ne', {}); ACTES['macon_briques'] = ('macon', lambda t: marche(t, 'briques'), 'e se s n ne', {})
ACTES['paysan_houe'] = ('paysan', houe, 'se ne', {}); ACTES['paysan_moisson'] = ('paysan', moissonne, 'se ne', {}); ACTES['macon_frappe'] = ('macon', frappe, 'se ne', {}); ACTES['macon_tire'] = ('macon', tire, 'e se ne', {})
ACTES['paysanne_petrit'] = ('paysanne', petrit, 'se ne', {}); ACTES['scribe_ecrit'] = ('scribe', ecrit, 'se', {})
for q_ in QUI: ACTES[q_ + '_joie'] = (q_, joie, 's', {})
ACTES['marchand_salue'] = ('marchand', salue, 's se', {})


def filme(nom, dossier='/home/claude/rendus/gens', e=1.5, n=8, ech=20, dirs=None, images=None):
    """Une planche par geste et par direction : n images côte à côte, même cadre, ancre commune."""
    import time
    from PIL import Image
    qui, geste, ds, _ = ACTES[nom]
    modele, peau, taille = QUI[qui]
    os.makedirs(dossier, exist_ok=True)
    for d in (dirs or ds.split()):
        t0 = time.time(); L = []
        for i in (images or range(n)):
            neuf(ech); studio.R = random.Random(3)
            po = geste(i / n)
            personne(modele, po, peau, taille)
            if po.get('papier'):
                boite(0.20, 0, 0.115, 0.17, 0.24, 0.012, peint('#fff0c4', bord=0.3), b=0.004, bruit=0, fin=0)
            tourne(DIRS[d])
            sc = bpy.context.scene
            W, H, (ax, ay) = cadre(0.86, 1.12, 0.0, e)
            sc.render.filepath = '/tmp/gens-%s.png' % nom
            bpy.ops.render.render(write_still=True)
            L.append(A(Image.open(sc.render.filepath).convert('RGBA')).copy())
        b = np.stack(L); al = b[..., 3].max(0) > 6
        ys, xs = np.nonzero(al); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        Image.fromarray(np.concatenate([q[y0:y1, x0:x1] for q in L], 1)).save('%s/%s_%s.png' % (dossier, nom, d))
        json.dump(dict(n=len(L), w=int(x1 - x0), h=int(y1 - y0), ax=round(ax - float(x0), 1), ay=round(ay - float(y0), 1), e=e), open('%s/%s_%s.json' % (dossier, nom, d), 'w'))
        print(nom, d, round(time.time() - t0, 1), 's', flush=True)


if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == 'essai':
        for k, d, i in (('paysan_marche', 'se', 1), ('paysanne_jarre', 's', 1), ('macon_briques', 'se', 3), ('scribe_marche', 's', 0), ('enfant_marche', 'se', 1), ('paysan_houe', 'se', 1), ('paysan_moisson', 'se', 0), ('macon_frappe', 'se', 2), ('macon_tire', 'e', 1), ('paysanne_petrit', 'se', 0), ('scribe_ecrit', 'se', 0), ('marchand_salue', 's', 1), ('paysan_joie', 's', 1), ('paysanne_marche', 'ne', 1)): filme(k, '/tmp/gens', 3.0, 8, 24, [d], [i])
    else:
        for k in (sys.argv[1:] or ACTES): filme(k)
