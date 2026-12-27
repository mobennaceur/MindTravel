"""Le reste : le bassin aux lotus, la vignette du canal, les portraits."""
import sys, time
from decor import *
import gens
from gens import personne, tourne, DIRS, QUI, marche, salue, joie
D = '/home/claude/mindtravel/static/jeu/v/'


def bassin():
    cour(2, '#d9b077', 0.02, 0.04); m = peint('#f3e0b8', grain='pierre', force=0.35, var=0.08)
    for (x, y, w, d) in ((0, -0.78, 1.76, 0.22), (0, 0.78, 1.76, 0.22), (-0.77, 0, 0.22, 1.36), (0.77, 0, 0.22, 1.36)): boite(x, y, 0.03, w, d, 0.17, m, b=0.04, bruit=0.006, fin=1)
    boite(0, 0, 0.03, 1.4, 1.4, 0.09, peint('#1f9fb4', var=0.16, bord=0, creux=0.35, rug=0.12, brillant=0.7), b=0, bruit=0, fin=0)
    for (x, y, e, r) in ((-0.22, 0.20, 0.62, 0), (0.30, -0.26, 0.52, 70), (-0.34, -0.36, 0.36, 150)):
        av = set(bpy.data.objects); lotus(1.1 * e); bpy.context.view_layer.update(); M = Matrix.Translation((x, y, 0.115)) @ Matrix.Rotation(math.radians(r), 4, 'Z')
        for o in set(bpy.data.objects) - av: o.matrix_world = M @ o.matrix_world
    papyrus(0.66, 0.62, 0.42, 5, 4)


def canal():
    """Un morceau de plaine que traverse un canal."""
    h = 0.34
    boite(0, 0, -h + 0.02, 2.7, 2.7, h - 0.02, peint('#7a4a30', grain='crepi', force=0.5), b=0.06, bruit=0.01)
    for x, w in ((-0.90, 0.90), (0.90, 0.90)): boite(x, 0, 0, w, 2.7, 0.07, peint('#86bb3c', var=0.22, creux=0.3), b=0.05, bruit=0.014)
    for x in (-0.44, 0.44): boite(x, 0, 0, 0.2, 2.68, 0.12, peint('#b98352', grain='crepi', force=0.6), b=0.08, bruit=0.02)
    boite(0, 0, 0, 0.66, 2.7, 0.03, peint('#22a9bd', var=0.14, bord=0, creux=0.3, rug=0.12, brillant=0.7), b=0, bruit=0, fin=0)
    r = random.Random(2)
    for i in range(9): touffe_en((-1, 1)[i % 2] * r.uniform(0.72, 1.2), r.uniform(-1.2, 1.2), r.uniform(0.5, 0.8), i)
    # la houe, plantée dans le bourrelet
    rondin((0.62, -0.42, 0.10), (1.02, -0.70, 1.02), 0.035, bois(BOIS, 'z')); o = boite(0.50, -0.34, 0.06, 0.34, 0.16, 0.05, bois(BOIS2), b=0.02, bruit=0, fin=0, rot=-35)


def touffe_en(x, y, e, g):
    av = set(bpy.data.objects); touffe(e, g % 5 + 1); bpy.context.view_layer.update(); M = Matrix.Translation((x, y, 0.06))
    for o in set(bpy.data.objects) - av: o.matrix_world = M @ o.matrix_world


def portrait(nom, qui, po, bas, taille, d='s', e=5.0, haut=1.0):
    from PIL import Image
    neuf(48); studio.R = random.Random(3); m, p, t = QUI[qui]; personne(m, po, p, t); tourne(DIRS[d]); W, H, _ = cadre(0.9, 1.2, 0.0, e)
    bpy.context.scene.render.filepath = '/tmp/portrait.png'; bpy.ops.render.render(write_still=True)
    im = Image.open('/tmp/portrait.png').convert('RGBA'); b = im.getbbox(); im = im.crop((b[0], b[1], b[2], b[1] + int((b[3] - b[1]) * bas))); im.thumbnail(taille, Image.LANCZOS); im.save(D + nom + '.webp', quality=90, alpha_quality=95, method=6)


if __name__ == '__main__':
    for k in (sys.argv[1:] or ('bassin', 'canal', 'marchand', 'habitant')):
        t = time.time()
        if k == 'bassin': neuf(44); studio.R = random.Random(4); bassin(); prend('bassin', 2, 0.7)
        if k == 'canal': neuf(44); studio.R = random.Random(4); canal(); prend('v_canal', 3, 1.1, dossier='/tmp/icones'); from PIL import Image; im = Image.open('/tmp/icones/v_canal.png'); im.thumbnail((260, 220), Image.LANCZOS); im.save(D + 'v_canal.webp', quality=88, alpha_quality=92, method=6)
        if k == 'marchand': portrait('p_marchand', 'marchand', salue(0.2), 0.86, (420, 520))
        if k == 'habitant': portrait('habitant', 'paysan', dict(marche(0.0), bouche='rit'), 0.50, (150, 150), e=3.4)
        print(k, round(time.time() - t, 1), flush=True)
