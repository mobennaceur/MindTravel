"""Les ressources, en gros plan, pour les compteurs et les bulles."""
import sys, time
from pieces import *
import pieces, ateliers, decor


def lingot(): 
    m = peint('#fbeccb', grain='pierre', force=0.35, var=0.08)
    boite(0, 0, 0, 0.74, 0.62, 0.52, m, b=0.05, bruit=0.012)


def cedre():
    m = bois('#b5603a', 'x'); c = peint('#f0b680', grain='bois', axe='x')
    for (y, z) in ((-0.20, 0.13), (0.20, 0.13), (0.0, 0.40)):
        rondin((-0.52, y, z), (0.52, y, z), 0.17, m, seg=20); tour(0, 0, 0, [(0.001, 0), (0.135, 0.0), (0.135, 0.012), (0.001, 0.012)], c, 20).matrix_world = __import__('mathutils').Matrix.Translation((0.525, y, z)) @ __import__('mathutils').Matrix.Rotation(1.5708, 4, 'Y')


def ble():
    import math
    for i in range(3): gerbe((-0.18, 0.16, 0.0)[i], (0.10, 0.14, -0.14)[i], 0.0, 0.9)


def briques():
    pile_briques(0, 0, 0, 3, 2, 3)


def pot(): jarre(0, 0, 0, 0.92, cuit('#e0683a'), 'amphore')


def pain():
    ateliers.pain(-0.17, 0.06, 0, 1.9); ateliers.pain(0.22, 0.14, 0, 1.9); ateliers.pain(0.05, -0.20, 0, 1.9)


L = dict(ble=ble, brique=briques, pot=pot, pain=pain, cedre=cedre, pierre=lingot)
if __name__ == '__main__':
    from PIL import Image
    for k in (sys.argv[1:] or L):
        t = time.time(); neuf(40); studio.R = random.Random(4); L[k](); prend('r_' + k, 1, 1.0, marge=0.2, e=2.4, ombre=0.0, dossier='/tmp/icones')
        im = Image.open('/tmp/icones/r_%s.png' % k); im.thumbnail((168, 168), Image.LANCZOS); im.save('/home/claude/mindtravel/static/jeu/v/r_%s.webp' % k, quality=90, alpha_quality=95, method=6); print(k, round(time.time() - t, 1), flush=True)
