"""Le studio : lumière, caméra isométrique, matières peintes et petites pièces. Rendu par Blender Cycles (module Python bpy).
Repère : x vers le bas-droite de l'écran, -y vers le bas-gauche, z vers le haut. Une case du jeu = une unité."""

import math, os, random, json, warnings
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise

warnings.filterwarnings('ignore', category=DeprecationWarning)
ELEV = math.asin(2 / 3)
CASE = 144.0                        # largeur d'une case dans la texture, en pixels
PXU = CASE / math.sqrt(2)           # pixels par unité, à l'horizontale
PXZ = PXU * math.cos(ELEV)          # pixels par unité, en hauteur
A = np.asarray


def neuf(echantillons=64):
    """Une scène vide, éclairée : soleil chaud à gauche, ciel bleu, sable qui renvoie la lumière."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device, c.samples, c.use_denoising = 'CPU', echantillons, True
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 5, 3, 2, 8
    c.use_adaptive_sampling, c.adaptive_threshold = True, 0.02
    c.sample_clamp_indirect = 4
    sc.render.use_persistent_data = True
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('ciel')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (*lin('#ffe2b8'), 1)
    e[1].position, e[1].color = 0.55, (*lin('#8fc4ff'), 1)
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 0.95
    l = bpy.data.lights.new('soleil', 'SUN')
    l.energy, l.angle, l.color = 4.3, math.radians(7), lin('#fff0cf')
    o = bpy.data.objects.new('soleil', l)
    d = Vector((0.16, -0.80, 0)).normalized() * math.cos(math.radians(47)) + Vector((0, 0, math.sin(math.radians(47))))
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.clip_end = 400
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    MAT.clear()
    return sc


def lin(c):
    """Couleur #rrggbb en lumière linéaire."""
    if not isinstance(c, str):
        return tuple(c)
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


MAT = {}


def peint(c, rug=0.78, var=0.10, bord=0.42, creux=0.62, grain=None, ech=1.0, force=0.35, brillant=0.2, c2=None, masque=0.5, dist=0.5, lueur=0.0, metal=0.0, axe='z'):
    """Matière peinte à la main : couleur qui varie, creux teintés, arêtes éclaircies. grain : crepi, brique, bois, chaume, pierre, toile, raies."""
    cle = (c, rug, var, bord, creux, grain, ech, force, brillant, c2, masque, dist, lueur, metal, axe)
    if cle in MAT:
        return MAT[cle]
    m = bpy.data.materials.new('p%d' % len(MAT))
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    p = nt.nodes['Principled BSDF']

    def val(v):
        n = N('ShaderNodeValue'); n.outputs[0].default_value = v; return n.outputs[0]

    def rgb(v):
        n = N('ShaderNodeRGB'); n.outputs[0].default_value = (*v, 1); return n.outputs[0]

    def mx(f, a, b, mode='MIX'):
        n = N('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; n.clamp_factor = True
        L(f, n.inputs[0]) if not isinstance(f, (int, float)) else setattr(n.inputs[0], 'default_value', f)
        L(a, n.inputs[6]); L(b, n.inputs[7]); return n.outputs[2]

    def ma(op, a, b=None, cl=False):
        n = N('ShaderNodeMath'); n.operation = op; n.use_clamp = cl
        for i, v in enumerate((a, b)):
            if v is None: continue
            L(v, n.inputs[i]) if not isinstance(v, (int, float)) else setattr(n.inputs[i], 'default_value', v)
        return n.outputs[0]

    geo = N('ShaderNodeNewGeometry')
    pos = geo.outputs['Position']
    base = lin(c)

    def bruit(e, det=2.0, v=None):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = e; n.inputs['Detail'].default_value = det
        L(v or pos, n.inputs['Vector']); return n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0]

    # face du mur : u le long du mur, v en hauteur
    sepn, sepp = N('ShaderNodeSeparateXYZ'), N('ShaderNodeSeparateXYZ')
    L(geo.outputs['True Normal'], sepn.inputs[0]); L(pos, sepp.inputs[0])
    cote = ma('GREATER_THAN', ma('ABSOLUTE', sepn.outputs[0]), 0.6)
    u = ma('ADD', ma('MULTIPLY', sepp.outputs[0], ma('SUBTRACT', 1.0, cote)), ma('MULTIPLY', sepp.outputs[1], cote))
    comb = N('ShaderNodeCombineXYZ'); L(u, comb.inputs[0]); L(sepp.outputs[2], comb.inputs[1])
    mur = comb.outputs[0]

    col = rgb(base)
    haut = None
    if grain == 'brique':
        b = N('ShaderNodeTexBrick')
        b.inputs['Scale'].default_value = 1.0
        b.inputs['Brick Width'].default_value, b.inputs['Row Height'].default_value = 0.27 * ech, 0.115 * ech
        b.inputs['Mortar Size'].default_value, b.inputs['Mortar Smooth'].default_value = 0.012 * ech, 0.4
        b.inputs['Bias'].default_value = 0.0
        sec = lin(c2) if c2 else tuple(x * 0.72 for x in base)
        b.inputs['Color1'].default_value = (*[x * 1.12 for x in sec], 1)
        b.inputs['Color2'].default_value = (*[x * 0.86 for x in sec], 1)
        b.inputs['Mortar'].default_value = (*[x * 0.55 for x in sec], 1)
        tord = N('ShaderNodeVectorMath'); tord.operation = 'ADD'
        nn = N('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 5; L(pos, nn.inputs['Vector'])
        sc = N('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = 0.035
        L(nn.outputs[1], sc.inputs[0]); L(mur, tord.inputs[0]); L(sc.outputs[0], tord.inputs[1]); L(tord.outputs[0], b.inputs['Vector'])
        # l'enduit laisse voir les briques par plaques
        k = ma('MULTIPLY', ma('SUBTRACT', bruit(1.7 / ech, 3), 1 - masque), 14, True)
        col = mx(k, col, b.outputs['Color'])
        haut = ma('MULTIPLY', ma('SUBTRACT', 1.0, b.outputs['Fac']), ma('ADD', ma('MULTIPLY', k, 0.9), 0.1))
        haut = ma('SUBTRACT', haut, ma('MULTIPLY', k, 0.55))
    elif grain == 'crepi':
        haut = ma('ADD', ma('MULTIPLY', bruit(7 / ech, 4), 0.7), ma('MULTIPLY', bruit(26 / ech, 2), 0.3))
    elif grain in ('bois', 'chaume', 'raies'):
        mp = N('ShaderNodeMapping'); L(pos, mp.inputs['Vector'])
        long_, fin = (1.2, 22) if grain == 'bois' else (1.6, 34)
        s = {'x': (long_, fin, fin), 'y': (fin, long_, fin), 'z': (fin, fin, long_)}[axe]
        mp.inputs['Scale'].default_value = tuple(q / ech for q in s)
        haut = bruit(1.0, 3, mp.outputs[0])
        col = mx(ma('MULTIPLY', ma('SUBTRACT', haut, 0.35), 2.2, True), rgb(tuple(x * 0.62 for x in base)), rgb(tuple(min(1, x * 1.16) for x in base)))
    elif grain == 'pierre':
        v = N('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 2.4 / ech; L(pos, v.inputs['Vector'])
        haut = ma('ADD', ma('MULTIPLY', ma('MULTIPLY', v.outputs[0], 6, True), 0.5), ma('MULTIPLY', bruit(9 / ech, 3), 0.5))
    elif grain == 'toile':
        w = N('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 9 / ech; L(pos, w.inputs['Vector']); haut = w.outputs[1]
    # variation lente
    if var:
        k = ma('MULTIPLY', ma('SUBTRACT', bruit(1.3, 2), 0.32), 2.6, True)
        clair, fonce = rgb((1 + var, 1 + var * 0.8, 1 + var * 0.35)), rgb((1 - var, 1 - var * 1.15, 1 - var * 0.9))
        col = mx(1.0, col, mx(k, fonce, clair), 'MULTIPLY')
    # creux teintés
    if creux:
        ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 6; ao.inputs['Distance'].default_value = dist
        f = ma('POWER', ao.outputs['AO'], 1.35)
        col = mx(1.0, col, mx(ma('ADD', ma('MULTIPLY', f, creux), 1 - creux), rgb((0.42, 0.24, 0.30)), rgb((1, 1, 1))), 'MULTIPLY')
    # arêtes éclaircies
    if bord:
        ar = N('ShaderNodeAmbientOcclusion'); ar.samples = 6; ar.inside = True; ar.only_local = True; ar.inputs['Distance'].default_value = 0.075
        f = ma('MULTIPLY', ma('SUBTRACT', 1.0, ar.outputs['AO']), 1.9, True)
        f = ma('MULTIPLY', ma('SUBTRACT', f, 0.42), 1.9, True)
        col = mx(ma('MULTIPLY', f, bord), col, rgb(tuple(min(1.0, x * 1.5 + 0.10) for x in base)))
    L(col, p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rug
    p.inputs['Metallic'].default_value = metal
    p.inputs['Specular IOR Level'].default_value = brillant
    bv = N('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = 0.025
    if haut is not None:
        bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = force; bp.inputs['Distance'].default_value = 0.045
        L(haut, bp.inputs['Height']); L(bv.outputs[0], bp.inputs['Normal']); L(bp.outputs[0], p.inputs['Normal'])
    else:
        L(bv.outputs[0], p.inputs['Normal'])
    if lueur:
        L(col, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = lueur
    MAT[cle] = m
    return m


def rayures(c1, c2, n=7, axe=0, rug=0.8):
    """Toile à bandes, d'après les coordonnées UV."""
    cle = ('ray', c1, c2, n, axe)
    if cle in MAT: return MAT[cle]
    m = bpy.data.materials.new('r%d' % len(MAT)); m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes.new, nt.links.new
    p = nt.nodes['Principled BSDF']
    uv, sep, mu, fr, gt, mix = N('ShaderNodeUVMap'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeMath'), N('ShaderNodeMath'), N('ShaderNodeMath'), N('ShaderNodeMix')
    L(uv.outputs[0], sep.inputs[0]); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = n; L(sep.outputs[axe], mu.inputs[0])
    fr.operation = 'FRACT'; L(mu.outputs[0], fr.inputs[0]); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.5; L(fr.outputs[0], gt.inputs[0])
    mix.data_type = 'RGBA'; L(gt.outputs[0], mix.inputs[0]); mix.inputs[6].default_value = (*lin(c1), 1); mix.inputs[7].default_value = (*lin(c2), 1)
    ao = N('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.3; ao.samples = 6
    m2 = N('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 0.55
    L(mix.outputs[2], m2.inputs[6]); L(ao.outputs['Color'], m2.inputs[7])
    L(m2.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rug; p.inputs['Specular IOR Level'].default_value = 0.1
    # la toile laisse passer un peu de jour
    tr = N('ShaderNodeBsdfTranslucent'); L(mix.outputs[2], tr.inputs[0]); ms = N('ShaderNodeMixShader'); ms.inputs[0].default_value = 0.28
    L(p.outputs[0], ms.inputs[1]); L(tr.outputs[0], ms.inputs[2]); L(ms.outputs[0], nt.nodes['Material Output'].inputs[0])
    MAT[cle] = m
    return m


# ------------------------------------------------------------------ pièces
R = random.Random(7)


def objet(nom, me, m=None, lisse=True):
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    if lisse:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def maille(nom, V, F, m=None, lisse=True, uv=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F])
    if uv is not None:
        l = me.uv_layers.new(name='UVMap')
        for i, lo in enumerate(me.loops):
            l.data[i].uv = uv[lo.vertex_index]
    me.update()
    return objet(nom, me, m, lisse)


def biseau(o, r=0.05, seg=3, angle=35):
    b = o.modifiers.new('b', 'BEVEL'); b.width, b.segments, b.limit_method, b.angle_limit = r, seg, 'ANGLE', math.radians(angle)
    b.harden_normals = False
    return o


def main(o, a=0.012, e=2.2, fin=2):
    """Rien n'est droit : la surface ondule un peu, comme une chose faite à la main."""
    if fin:
        s = o.modifiers.new('s', 'SUBSURF'); s.subdivision_type = 'SIMPLE'; s.levels = s.render_levels = fin
    t = bpy.data.textures.new('n', 'CLOUDS'); t.noise_scale = 1 / e
    d = o.modifiers.new('d', 'DISPLACE'); d.texture, d.strength, d.mid_level, d.texture_coords = t, a * 2, 0.5, 'GLOBAL'
    return o


def boite(x, y, z, w, d, h, m, fruit=0.0, b=0.05, bruit=0.012, rot=0.0, seg=3, fin=2, penche=(0, 0)):
    """Bloc posé en z, centré en x, y. fruit : retrait du haut de chaque côté (murs égyptiens)."""
    a, c = w / 2, d / 2
    f = fruit
    V = [(-a, -c, 0), (a, -c, 0), (a, c, 0), (-a, c, 0), (-a + f + penche[0], -c + f + penche[1], h), (a - f + penche[0], -c + f + penche[1], h), (a - f + penche[0], c - f + penche[1], h), (-a + f + penche[0], c - f + penche[1], h)]
    F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = maille('boite', V, F, m)
    o.location, o.rotation_euler = (x, y, z), (0, 0, math.radians(rot))
    if b: biseau(o, min(b, w / 2.2, d / 2.2, h / 2.2), seg)
    if bruit: main(o, bruit, fin=fin)
    return o


def rondin(p, q, r, m, r2=None, seg=12, bouts=True):
    p, q = Vector(p), Vector(q)
    v = q - p
    n = v.length
    quat = v.to_track_quat('Z', 'Y')
    r2 = r if r2 is None else r2
    prof = [(r * 0.8, 0), (r, r * 0.25), (r2, n - r2 * 0.25), (r2 * 0.8, n)] if bouts else [(r, 0), (r2, n)]
    o = tour(0, 0, 0, prof, m, seg)
    o.location, o.rotation_mode, o.rotation_quaternion = p, 'QUATERNION', quat
    return o


def tour(x, y, z, prof, m, seg=28, e=1.0, ouvert=False):
    """Pièce de tour : profil (rayon, hauteur) du bas vers le haut."""
    V, F = [], []
    n = len(prof)
    for r, h in prof:
        for k in range(seg):
            a = 2 * math.pi * k / seg
            V.append((r * math.cos(a) * e, r * math.sin(a) * e, h * e))
    for i in range(n - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            F.append((i * seg + k, i * seg + k2, (i + 1) * seg + k2, (i + 1) * seg + k))
    F.append(tuple(range(seg))[::-1])
    if not ouvert: F.append(tuple((n - 1) * seg + k for k in range(seg)))
    o = maille('tour', V, F, m)
    o.location = (x, y, z)
    return o


def jarre(x, y, z, e, m, forme='amphore', penche=0, dedans='#2a1420'):
    P = {'amphore': [(0.10, 0), (0.24, 0.06), (0.36, 0.28), (0.37, 0.48), (0.28, 0.68), (0.16, 0.78), (0.15, 0.86), (0.21, 0.92), (0.205, 0.95), (0.13, 0.95), (0.12, 0.84)],
         'biere': [(0.05, 0), (0.17, 0.08), (0.27, 0.32), (0.28, 0.5), (0.2, 0.66), (0.17, 0.72), (0.2, 0.78), (0.19, 0.8), (0.12, 0.8), (0.12, 0.7)],
         'bol': [(0.12, 0), (0.28, 0.08), (0.36, 0.24), (0.34, 0.26), (0.30, 0.24), (0.2, 0.12), (0.0, 0.1)],
         'pot': [(0.18, 0), (0.32, 0.08), (0.38, 0.28), (0.3, 0.46), (0.32, 0.52), (0.30, 0.54), (0.22, 0.52), (0.2, 0.4)],
         'panier': [(0.26, 0), (0.34, 0.1), (0.38, 0.3), (0.40, 0.36), (0.38, 0.38), (0.33, 0.36), (0.3, 0.2)]}[forme]
    o = tour(x, y, z, P, m, 26, e, ouvert=True)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1
    if penche: o.rotation_euler = (math.radians(penche), 0, R.random() * 6)
    r, h = P[-1]
    f = tour(x, y, z, [(P[-2][0] * 0.96, h * 0.93), (0.001, h * 0.93)], peint(dedans, creux=0, bord=0), 20, e)
    if penche: f.rotation_euler = o.rotation_euler
    return o


def toile(coins, creux, m, n=10, ep=0.02, vague=0.0):
    """Toile tendue entre quatre coins (a, b, c, d), qui se creuse au milieu."""
    a, b, c, d = [Vector(p) for p in coins]
    V, F, U = [], [], []
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n, j / n
            p = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
            p.z -= creux * 4 * (u * (1 - u) * 0.6 + v * (1 - v) * 0.4) - vague * math.sin(u * 14) * v
            V.append(p); U.append((u, v))
    for i in range(n):
        for j in range(n):
            k = i * (n + 1) + j
            F.append((k, k + 1, k + n + 2, k + n + 1))
    o = maille('toile', V, F, m, uv=U)
    s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = ep; s.offset = 0
    return o


def feuille(base, dire, long_, larg, chute, m, n=9, dents=0, pli=0.35, tord=0.0):
    """Palme ou feuille : une nervure qui retombe, deux pans repliés, des dents sur les bords."""
    base, d = Vector(base), Vector(dire).normalized()
    cote = d.cross(Vector((0, 0, 1))).normalized()
    V, F = [], []
    pas = 2 * dents if dents else n
    p, dirz = base.copy(), d.copy()
    for i in range(pas + 1):
        t = i / pas
        q = base + d * long_ * t * (1 - 0.12 * t) + Vector((0, 0, -chute * t * t))
        l = larg * math.sin(math.pi * min(1, 0.08 + t * 0.92)) ** 0.7
        if dents: l *= (1.0 if i % 2 else 0.42) if 0 < i < pas else 0.25
        ref = t * tord
        c2 = cote * math.cos(ref) + Vector((0, 0, 1)) * math.sin(ref)
        av = d * (0.05 if dents and i % 2 else 0) * long_
        V += [q + Vector((0, 0, 0.012)), q + c2 * l + av - Vector((0, 0, l * pli)), q - c2 * l + av - Vector((0, 0, l * pli))]
    for i in range(pas):
        k = i * 3
        F += [(k, k + 1, k + 4, k + 3), (k, k + 3, k + 5, k + 2)]
    o = maille('feuille', V, F, m)
    s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = 0.022; s.offset = 0
    return o


def sphere(x, y, z, rx, ry, rz, m, sub=3, bruit=0.0):
    me = bpy.data.meshes.new('s'); bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); bm.to_mesh(me); bm.free()
    o = objet('s', me, m); o.location, o.scale = (x, y, z), (rx, ry, rz)
    if bruit: main(o, bruit, 2.5, 0)
    return o


def tas(x, y, z, r, n, fab):
    """Un tas : n pièces posées en tas rond."""
    for i in range(n):
        a, k = R.random() * 6.28, math.sqrt(R.random()) * r
        fab(x + k * math.cos(a), y + k * math.sin(a), z + (1 - k / r) * r * 0.5)


# ------------------------------------------------------------------ prise de vue
def cadre(n, haut, marge=0.35, e=1.0):
    """Règle la caméra pour une empreinte n x n et une hauteur donnée. Rend la taille de l'image et le point du sol au centre."""
    sc = bpy.context.scene
    W = int(math.ceil((n + 2 * marge) * CASE * e / 2) * 2)
    H = int(math.ceil(((n + 2 * marge) * CASE * 2 / 3 + haut * PXZ) * e / 2) * 2)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    c = sc.camera
    c.data.ortho_scale = max(W, H) / (PXU * e)
    T = Vector((0, 0, haut / 2))
    d = Vector((math.cos(ELEV) / math.sqrt(2), -math.cos(ELEV) / math.sqrt(2), math.sin(ELEV)))
    c.location = T + d * 120
    c.rotation_euler = (math.pi / 2 - ELEV, 0, math.pi / 4)
    return W, H, (W / 2, H / 2 + haut / 2 * PXZ * e)


def _lit(f):
    from PIL import Image
    return A(Image.open(f).convert('RGBA'), np.float32) / 255


def prend(nom, n, haut, marge=0.35, e=1.0, ombre=0.62, teinte=(0.13, 0.05, 0.20), dossier='/home/claude/rendus', sol='#d9b077', ech=None):
    """Photographie la scène : l'objet, son ombre teintée, le tout recadré. Écrit nom.png et nom.json (ancre = centre de l'empreinte au sol)."""
    from PIL import Image
    sc = bpy.context.scene
    W, H, (ax, ay) = cadre(n, haut, marge, e)
    if ech: sc.cycles.samples = ech
    me = bpy.data.meshes.new('sol'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
    s = objet('sol', me, peint(sol, var=0, bord=0, creux=0))
    s.is_shadow_catcher = True
    f = os.path.join(dossier, nom + '.png')
    os.makedirs(os.path.dirname(f), exist_ok=True)
    sc.render.filepath = f
    bpy.ops.render.render(write_still=True)
    tout = _lit(f)
    # le contour de l'objet seul, sans son ombre
    s.hide_render = True
    k, sc.cycles.samples, sc.cycles.use_denoising = sc.cycles.samples, 12, False
    sc.render.filepath = f + '.a.png'
    bpy.ops.render.render(write_still=True)
    seul = _lit(f + '.a.png')[..., 3]
    os.remove(f + '.a.png')
    sc.cycles.samples, sc.cycles.use_denoising = k, True
    bpy.data.objects.remove(s)
    a = tout[..., 3]
    so = np.clip((np.clip(a - seul, 0, 1) - 0.035) / 0.965, 0, 1) * ombre
    na = seul * np.minimum(1, a / np.maximum(seul, 1e-4)) + so
    c = tout[..., :3] * a[..., None]                       # couleur déjà multipliée
    c = c + np.array(teinte)[None, None] * so[..., None]
    c = np.where(na[..., None] > 1e-3, c / np.maximum(na[..., None], 1e-3), 0)
    im = np.dstack([np.clip(c, 0, 1), np.clip(na, 0, 1)])
    im[im[..., 3] < 0.012] = 0
    ys, xs = np.nonzero(im[..., 3] > 0)
    x0, x1, y0, y1 = max(xs.min() - 1, 0), min(xs.max() + 2, W), max(ys.min() - 1, 0), min(ys.max() + 2, H)
    Image.fromarray((im[y0:y1, x0:x1] * 255 + 0.5).astype(np.uint8)).save(f)
    json.dump(dict(nom=nom, n=n, e=e, ax=round(ax - x0, 1), ay=round(ay - y0, 1), w=int(x1 - x0), h=int(y1 - y0)), open(f[:-4] + '.json', 'w'))
    return f
