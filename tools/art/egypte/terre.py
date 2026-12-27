"""Le territoire égyptien : une seule grande image du sol, vue par la même caméra que les bâtiments, en deux états (plaine sèche, plaine verte),
et les altitudes que le jeu utilise pour la crue. u = x - y (gauche à droite de l'écran), v = x + y (haut en bas)."""
import sys, os, math, random, json
import numpy as np, cv2
import bpy
from mathutils import Vector
import studio
from studio import *

U0, U1, V0, V1 = -17.0, 17.0, 18.0, 90.0     # ce que montre l'image
MU, MV = 3.0, 8.0                             # débord du maillage
ZP = 1.0                                      # hauteur du plateau
E = 2048 / ((U1 - U0) * 72)
RNG = np.random.default_rng(12)


def rive(u): return 80 + 0.9 * np.sin(u * 0.33 + 1.0) + 0.45 * np.sin(u * 0.9 + 2.3) + 0.2 * np.sin(u * 2.1)
def bord(u): return 49.6 + 0.8 * np.sin(u * 0.42 + 0.5) + 0.45 * np.sin(u * 1.25 + 1.1) + 0.18 * np.sin(u * 3.3)
def haut(u): return 25.2 + 0.9 * np.sin(u * 0.5 + 2.0) + 0.5 * np.sin(u * 1.35) + 0.2 * np.sin(u * 3.1 + 1)
def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


CARREAU = 20
def bruit(h, w, c, oct_=4, pers=0.5, g=0):
    """Bruit doux, entre 0 et 1 : c = nombre de mailles sur la largeur."""
    r = np.random.default_rng(100 + g)
    o, s, a = np.zeros((h, w), np.float32), 0, 1.0
    for i in range(oct_):
        cx = max(2, int(c * 2 ** i)); cy = max(2, int(cx * h / w))
        if cx > w: break
        o += a * cv2.resize(r.random((cy, cx)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); s += a; a *= pers
    o /= s
    lo, hi = np.percentile(o, 1), np.percentile(o, 99)
    return np.clip((o - lo) / (hi - lo), 0, 1)


def altitude(u, v):
    """Hauteur au-dessus des basses eaux, en crues : 0 à la rive, 1 là où s'arrête une très bonne crue."""
    r = rive(u)
    return (r - v) / 14 + 0.055 * np.sin(u * 0.8 + v * 0.5) + 0.045 * np.sin(u * 1.7 - v * 0.9 + 1.0)


def rampe(u): return 1 - lisse(1.9, 2.5, np.abs(u))


def relief(u, v):
    """Le relief visible."""
    z = 0.02 * np.sin(u * 1.1 + v * 0.7) + 0.015 * np.sin(u * 2.3 - v * 1.3)
    # plateau et sa falaise, avec une chaussée au milieu
    d = bord(u) - v
    f = lisse(-0.16, 0.30, d)
    r = rampe(u)
    f = f * (1 - r) + np.clip((55.2 - v) / 6.4, 0, 1) * r
    z = z * (1 - 0.5 * f) + ZP * f
    # falaise du fond, en trois marches
    t = haut(u) - v
    for k, h in ((0.0, 1.15), (0.75 + 0.25 * np.sin(u * 1.9), 0.95), (1.7 + 0.35 * np.sin(u * 1.3 + 2), 0.9)): z = z + h * lisse(k - 0.12, k + 0.26, t)
    # lit du fleuve
    e = v - rive(u)
    z = z - 0.55 * lisse(-0.5, 5.5, e) - 0.06 * lisse(-1.2, 0.2, e)
    return z


def fond(P=44):
    """Les couleurs du sol, peintes à plat (P points par unité). Rend deux images linéaires : sèche et verte, et un relief fin."""
    w, h = int((U1 - U0 + 2 * MU) * P), int((V1 - V0 + 2 * MV) * P * 2 / 3)
    u = np.linspace(U0 - MU, U1 + MU, w, dtype=np.float32)[None, :]; v = np.linspace(V0 - MV, V1 + MV, h, dtype=np.float32)[:, None]
    u, v = np.broadcast_to(u, (h, w)), np.broadcast_to(v, (h, w))
    n1, n2, n3, n4 = bruit(h, w, 7, 5, g=1), bruit(h, w, 22, 4, g=2), bruit(h, w, 60, 3, g=3), bruit(h, w, 4, 3, g=4)
    C = lambda s: np.array(lin(s), np.float32)[None, None]
    mel = lambda a, b, k: a + (b - a) * k[..., None]
    sable = mel(mel(C('#e9b86c'), C('#f4d08c'), n1), C('#d99f55'), lisse(0.62, 0.95, n2) * 0.6)
    roche = mel(mel(C('#ecd0a0'), C('#f7dfb4'), n2), C('#dcb67c'), lisse(0.55, 0.9, n1) * 0.7)
    terre = mel(mel(C('#d9a05c'), C('#e8bd7e'), n1), C('#c48b4a'), lisse(0.6, 0.95, n3) * 0.45)
    # plateau, puis désert bas, puis village
    dp = bord(u) - v
    c = mel(terre, sable, lisse(57.5, 53.5, v + (n1 - 0.5) * 5))
    c = mel(c, mel(roche, sable, lisse(0.52, 0.72, n4 * 0.6 + n1 * 0.4)), lisse(-0.2, 0.4, dp))
    # chemins battus
    def chemin(pts, l):
        m = np.full((h, w), 99.0, np.float32)
        for (a, b), (c_, d) in zip(pts, pts[1:]):
            px, py = u - a, (v - b) ; dx, dy = c_ - a, d - b
            t = np.clip((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1)
            m = np.minimum(m, np.hypot(px - t * dx, py - t * dy))
        return 1 - lisse(l * 0.55, l * 1.25, m + (n2 - 0.5) * 1.2 + (n3 - 0.5) * 0.5)
    k = np.maximum(chemin([(0, 47), (0, 56), (1.4, 60), (0.6, 64), (2.4, 69), (2.0, 79)], 1.0), chemin([(-15, 60.5), (-8, 61.5), (0.8, 60.5), (8, 62), (15, 60)], 0.75))
    c = mel(c, mel(C('#efd29b'), C('#e2bd80'), n3), k * 0.8 * lisse(46.5, 48.5, v))
    # la chaussée de calcaire
    dalle = np.where((np.abs(((v * 1.0) % 1.0) - 0.5) > 0.455) | (np.abs(((u * 0.8 + 0.5 * np.floor(v)) % 1.0) - 0.5) > 0.46), 0.80, 1.0).astype(np.float32)
    ch = rampe(u) * lisse(48.4, 49.2, v) * (1 - lisse(55.2, 56.4, v + (n2 - 0.5)))
    c = mel(c, mel(C('#f7e6c0'), C('#e9cf9d'), n2) * dalle[..., None], ch * 0.95)
    # plaine
    al = altitude(u, v)
    pl = lisse(1.16, 0.98, al + (n1 - 0.5) * 0.18 + (n3 - 0.5) * 0.08)
    ve = np.stack([u * 1.15, v * 1.15 * 0.7], -1)
    # craquelures : cellules de Voronoï
    g = RNG.random((h // CARREAU + 4, w // CARREAU + 4, 2)) - 0.5
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32); gx, gy = xs / CARREAU, ys / CARREAU
    d1 = np.full((h, w), 9.0, np.float32); d2 = d1.copy(); ix, iy = np.floor(gx).astype(int), np.floor(gy).astype(int)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            j = g[np.clip(iy + oy + 1, 0, g.shape[0] - 1), np.clip(ix + ox + 1, 0, g.shape[1] - 1)]
            d = np.hypot(ix + ox + 0.5 + j[..., 0] * 0.9 - gx, iy + oy + 0.5 + j[..., 1] * 0.9 - gy)
            d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    fente = 1 - lisse(0.02, 0.13, d2 - d1)
    sec = mel(mel(C('#c0955a'), C('#d4ad70'), n1), C('#8a6238'), fente * lisse(0.42, 0.72, n4 * 0.6 + n1 * 0.4) * 0.6)
    noir = mel(mel(C('#5a3a28'), C('#74503a'), n2), C('#432a20'), lisse(0.55, 0.9, n3) * 0.6)
    herbe = mel(mel(C('#6fa62f'), C('#8fc43f'), n2), C('#b3d455'), lisse(0.6, 0.95, n3) * 0.5)
    kh = lisse(0.30, 0.52, n1 * 0.55 + n4 * 0.3 + n3 * 0.15 + 0.10 * lisse(0.9, 0.3, al))
    vert = mel(noir, herbe, kh * 0.94)
    a, b = mel(c, sec, pl), mel(c, vert, pl)
    # rive et lit
    e = v - rive(u) + (n2 - 0.5) * 0.7
    vase = lisse(-1.15, -0.1, e)
    a, b = mel(a, mel(C('#6d4a30'), C('#86603f'), n3), vase * 0.92), mel(b, mel(C('#5c3d2a'), C('#77543a'), n3), vase * 0.92)
    lit = mel(mel(C('#c9a86a'), C('#a98d58'), n2), C('#4d6b4a'), lisse(1.2, 6.5, e))
    a, b = mel(a, lit, lisse(0.1, 0.9, e)), mel(b, lit, lisse(0.1, 0.9, e))
    fin = 0.45 * n3 + 0.25 * bruit(h, w, 160, 2, g=9)
    bosse_a, bosse_b = fin - fente * pl * 0.5 * lisse(0.42, 0.72, n4 * 0.6 + n1 * 0.4) * (1 - vase), fin + (kh * pl) * bruit(h, w, 260, 2, g=8) * 0.55
    # rides de sable au désert
    ph = u * 1.0 + v * 4.6 + (n1 - 0.5) * 9
    ride = 0.5 + 0.5 * np.sin(ph * 2.0); ds = lisse(59, 55, v) * lisse(0.45, 0.7, n4 * 0.6 + n1 * 0.4) * (1 - ch)
    bosse_a, bosse_b = bosse_a + ride * ds * 0.35, bosse_b + ride * ds * 0.35
    jour = np.array([0.70, 0.695, 0.70], np.float32)[None, None] * (1 - 0.10 * lisse(0.3, 1.2, dp) * (1 - ch))[..., None]
    return (a * jour, bosse_a), (b * jour * 1.04, bosse_b)


def image(nom, m, couleur=True):
    h, w = m.shape[:2]
    im = bpy.data.images.new(nom, w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    q = np.ones((h, w, 4), np.float32); q[..., :3] = m if m.ndim == 3 else m[..., None]
    im.pixels.foreach_set(q[::-1].ravel()); im.update()
    return im


def matiere(c, b):
    m = bpy.data.materials.new('terre'); m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes.new, nt.links.new; p = nt.nodes['Principled BSDF']
    uv = N('ShaderNodeUVMap'); t = N('ShaderNodeTexImage'); t.image = image('c', c); L(uv.outputs[0], t.inputs[0]); t.interpolation = 'Cubic'
    tb = N('ShaderNodeTexImage'); tb.image = image('b', b); L(uv.outputs[0], tb.inputs[0]); tb.interpolation = 'Cubic'
    geo = N('ShaderNodeNewGeometry'); sp = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], sp.inputs[0]); sn = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Normal'], sn.inputs[0])
    # la roche des parois : des couches
    no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.6; no.inputs['Detail'].default_value = 4; L(geo.outputs['Position'], no.inputs['Vector'])
    f = lambda op, a, b_, cl=False: (lambda n: (setattr(n, 'operation', op), setattr(n, 'use_clamp', cl), [L(x, n.inputs[i]) if not isinstance(x, (int, float)) else setattr(n.inputs[i], 'default_value', x) for i, x in enumerate((a, b_))], n.outputs[0])[-1])(N('ShaderNodeMath'))
    z = f('ADD', sp.outputs[2], f('MULTIPLY', no.outputs[0], 0.35))
    w = N('ShaderNodeTexNoise'); w.noise_dimensions = '1D'; w.inputs['Scale'].default_value = 5.5; w.inputs['Detail'].default_value = 3; L(z, w.inputs['W'])
    r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = 0.32, (*lin('#c98f52'), 1); e[1].position, e[1].color = 0.66, (*lin('#f8deae'), 1); q = e.new(0.48); q.color = (*lin('#e3b577'), 1); L(w.outputs[0], r.inputs[0])
    k = f('MULTIPLY', f('SUBTRACT', 0.80, sn.outputs[2]), 5.0, True)
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(k, mx.inputs[0]); L(t.outputs[0], mx.inputs[6]); L(r.outputs[0], mx.inputs[7])
    ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 3; ao.inputs['Distance'].default_value = 0.6
    m2 = N('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 0.65; L(mx.outputs[2], m2.inputs[6])
    ra = N('ShaderNodeMix'); ra.data_type = 'RGBA'; L(ao.outputs['AO'], ra.inputs[0]); ra.inputs[6].default_value = (0.42, 0.24, 0.30, 1); ra.inputs[7].default_value = (1, 1, 1, 1); L(ra.outputs[2], m2.inputs[7])
    L(m2.outputs[2], p.inputs['Base Color']); p.inputs['Roughness'].default_value = 0.9; p.inputs['Specular IOR Level'].default_value = 0.12
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.75; bp.inputs['Distance'].default_value = 0.075; L(f('ADD', tb.outputs[0], f('MULTIPLY', f('MULTIPLY', w.outputs[0], k), 1.6)), bp.inputs['Height']); L(bp.outputs[0], p.inputs['Normal'])
    return m


def sol(mat, pas=0.1):
    nu, nv = int((U1 - U0 + 2 * MU) / pas) + 1, int((V1 - V0 + 2 * MV) / pas) + 1
    u, v = np.meshgrid(np.linspace(U0 - MU, U1 + MU, nu), np.linspace(V0 - MV, V1 + MV, nv))
    z = relief(u, v)
    # la roche n'est pas lisse : les parois avancent et reculent
    P = np.stack([(u + v) / 2, -(v - u) / 2, z], -1).reshape(-1, 3)
    i = np.arange(nu * nv).reshape(nv, nu); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel()
    F = np.stack([a, d, c, b], -1)
    me = bpy.data.meshes.new('sol'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4))
    l = me.uv_layers.new(name='UVMap'); q = np.stack([(u - (U0 - MU)) / (U1 - U0 + 2 * MU), 1 - (v - (V0 - MV)) / (V1 - V0 + 2 * MV)], -1).reshape(-1, 2); l.data.foreach_set('uv', q[F.ravel()].ravel())
    me.update(calc_edges=True); me.validate()
    return objet('sol', me, mat)


def seme(mod, pts, tailles):
    for (u, v), t in zip(pts, tailles):
        o = bpy.data.objects.new('i', mod.data); bpy.context.scene.collection.objects.link(o)
        o.location = ((u + v) / 2, -(v - u) / 2, float(relief(np.float64(u), np.float64(v))) - 0.01 * t); o.scale = (t, t, t * (0.8 + 0.4 * studio.R.random())); o.rotation_euler = (0, 0, studio.R.random() * 6.28)


def rochers():
    r = studio.R; mods = []
    for i in range(5):
        o = sphere(0, 0, -90 - i, 1, 1, 0.72, peint(('#ecd3a0', '#e2c08a', '#f5e3b8')[i % 3], grain='pierre', force=0.5, ech=0.6), 2); studio.main(o, 0.16, 1.3 + i * 0.3, 1); bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); me.transform(__import__('mathutils').Matrix.Translation((0, 0, 90 + i)))
        q = bpy.data.objects.new('r', me); mods.append(q); bpy.data.objects.remove(o)
    pts, t = [], []
    for _ in range(420):
        u = r.uniform(U0 - 1, U1 + 1); q = r.random()
        if q < 0.34: v = float(bord(u)) + r.uniform(0.0, 1.0); s = r.uniform(0.05, 0.20)
        elif q < 0.60: v = float(haut(u)) + r.uniform(0.0, 1.3); s = r.uniform(0.07, 0.30)
        elif q < 0.86: v = r.uniform(27, 57); s = r.uniform(0.02, 0.07)
        else: v = r.uniform(52, 66); s = r.uniform(0.02, 0.05)
        if abs(u) < 2.9 and 46 < v < 58: continue
        pts.append((u, v)); t.append(s)
    for i, m in enumerate(mods): seme(m, pts[i::5], t[i::5])


def touffes(vert):
    """Des touffes d'herbe et des fleurs sur la plaine, quelques brins secs au bord du désert."""
    r = studio.R; mods = []
    for i in range(4):
        av = set(bpy.data.objects); n = 7
        for k in range(n): feuille((0, 0, 0), (math.cos(k * 6.28 / n + r.random()), math.sin(k * 6.28 / n + r.random()), 1.9 + r.random()), 0.8 + 0.4 * r.random(), 0.075, 0.22, peint(('#7fb535', '#9ccc46', '#6aa22c', '#b4d650')[i] if vert else ('#e6cb6a', '#d2b04e', '#f0d888', '#b9a24a')[i], bord=0.2, creux=0.4), n=4)
        new = [o for o in bpy.data.objects if o not in av]; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bm = __import__('bmesh').new()
        for o in new: bm.from_mesh(o.evaluated_get(dg).to_mesh())
        me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me.materials.append(new[0].data.materials[0])
        for o in new: bpy.data.objects.remove(o)
        mods.append(bpy.data.objects.new('t', me))
    pts, t = [], []
    for _ in range(3000 if vert else 900):
        u, v = r.uniform(U0 - 1, U1 + 1), r.uniform(62, 80)
        al = float(altitude(u, v)); g = math.sin(u * 0.9 + 1) * math.sin(v * 0.7) + 0.5 * math.sin(u * 2.3 - v * 1.1)
        if al < 0.10 or al > 1.22 or g < (-0.25 if vert else 0.35): continue
        pts.append((u, v)); t.append(r.uniform(0.15, 0.34) * (1 if al < 1 else 0.7))
    for i, m in enumerate(mods): seme(m, pts[i::4], t[i::4])
    if vert:
        for i, c in enumerate(('#ff5a4e', '#ffd23f', '#ffffff', '#5b7cff')):
            f = sphere(0, 0, -80, 1, 1, 0.6, peint(c, creux=0), 1); me = f.data; bpy.data.objects.remove(f); mo = bpy.data.objects.new('f', me); q = []
            for _ in range(60):
                u, v = r.uniform(U0, U1), r.uniform(64, 79); al = float(altitude(u, v))
                if 0.12 < al < 1.1 and math.sin(u * 0.9 + 1) * math.sin(v * 0.7) > -0.1: q.append((u, v))
            for (u, v) in q:
                o = bpy.data.objects.new('i', me); bpy.context.scene.collection.objects.link(o); s = r.uniform(0.022, 0.036); o.location = ((u + v) / 2, -(v - u) / 2, r.uniform(0.07, 0.13)); o.scale = (s, s, s)


def camera():
    sc = bpy.context.scene
    W, H = 2048, int(round((V1 - V0) * 48 * E))
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    c = sc.camera; c.data.ortho_scale = max(W, H) / (PXU * E)
    vm = (V0 + V1) / 2
    T = Vector((vm / 2, -vm / 2, 0)); d = Vector((math.cos(ELEV) / math.sqrt(2), -math.cos(ELEV) / math.sqrt(2), math.sin(ELEV)))
    c.location, c.rotation_euler = T + d * 150, (math.pi / 2 - ELEV, 0, math.pi / 4)
    return W, H


def rend(quoi, ech=34, dossier='/home/claude/rendus/sol'):
    os.makedirs(dossier, exist_ok=True)
    sc = neuf(ech); studio.R = random.Random(5); sc.render.film_transparent = False
    a, b = fond(); c, r = (a, b)[quoi == 'vert']
    sol(matiere(c, r)); rochers(); touffes(quoi == 'vert'); W, H = camera()
    if quoi == 'vert':
        rd = sc.render; rd.use_border, rd.use_crop_to_border = True, True
        rd.border_min_x, rd.border_max_x, rd.border_min_y, rd.border_max_y = 0, 1, 0, 1 - (60 - V0) / (V1 - V0)
    sc.render.filepath = f'{dossier}/{quoi}.png'; bpy.ops.render.render(write_still=True)


def donnees(dossier='/home/claude/rendus/sol'):
    """Altitudes (4 points par case) et natures de terrain pour le jeu."""
    n = 54; S = 4
    y, x = np.mgrid[0:n * S, 0:n * S]; x, y = (x + 0.5) / S, (y + 0.5) / S
    al = altitude(x - y, x + y); np.save(f'{dossier}/alt.npy', al.astype(np.float32))
    yc, xc = np.mgrid[0:n, 0:n] + 0.5; u, v = xc - yc, xc + yc
    z = np.zeros((n, n), np.uint8)                                    # 0 hors carte
    d = (np.abs(u) <= U1 - 0.5) & (v >= V0) & (v <= V1)
    z[d] = 3                                                          # village
    z[d & (altitude(u, v) < 1.0)] = 4                                 # plaine
    z[d & (v > rive(u) - 0.3)] = 5                                    # fleuve
    # une case touche la falaise si un de ses coins la touche
    m = np.zeros((n, n), bool); p = np.ones((n, n), bool)
    for ox in (-0.5, 0, 0.5):
        for oy in (-0.5, 0, 0.5):
            uu, vv = u + ox - oy, v + ox + oy; m |= (vv < bord(uu) + 0.55) & (vv > bord(uu) - 0.45); p &= (vv < bord(uu) - 0.40) & (vv > haut(uu) + 0.55)
    z[d & p] = 2                                                      # plateau
    z[d & ~p & (v < 50) & ~m] = 1
    z[d & m] = 1                                                      # falaise
    r = d & (np.abs(u) < 1.6) & (v > 47.5) & (v < 56); z[r] = 6       # chaussée
    z[d & (v < haut(u) + 0.55)] = 1
    np.save(f'{dossier}/zone.npy', z)
    print({i: int((z == i).sum()) for i in range(7)})


if __name__ == '__main__':
    os.makedirs('/home/claude/rendus/sol', exist_ok=True); donnees()
    for q in sys.argv[1:]:
        import time; t = time.time()
        if q == 'essai':
            (a, _), (b, _) = fond(20); s = lambda m: (np.clip(m, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[..., ::-1]
            cv2.imwrite('/tmp/fond.png', np.hstack([s(a), s(b)]))
        else: rend(q, int(os.environ.get('ECH', 34)))
        print(q, round(time.time() - t, 1), 's', flush=True)
