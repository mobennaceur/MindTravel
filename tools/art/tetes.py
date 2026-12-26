"""Les portraits des trois héros : une bande de trois cases sur fond transparent. Écrit static/jeu/tetes.webp."""
import os, sys
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 'atelier'))
from voir import voir
RACINE = os.path.join(ICI, '..', '..')
F = {'zaya': [['natte00', 'natte01', 'natte02'], ['natte10', 'natte11', 'natte12'], ['natte20', 'natte21', 'natte22'], ['pan00', 'pan01', 'pan02'], ['pan10', 'pan11', 'pan12']], 'himil': [['barbe0', 'barbe1'], ['noeud0', 'noeud1']], 'modeste': []}


def tetes():
    N = 720
    v = []
    for k, y, d, h, ry in (('zaya', 1.60, 2.95, 'joie', 0.32), ('himil', 1.36, 3.15, 'malice', 0.28), ('modeste', 1.52, 3.2, 'joie', 0.28)):
        v.append((f'/tmp/tete-{k}.png', [dict(nom=k, geste='repos', ry=ry, humeur=h, flotte=F[k], regard=[-0.25, 0.1])], dict(w=N, h=N, cam=[0.0, y + 0.15, d], but=[0, y, 0], fov=26, fond='rien', solY=False)))
    voir('/tmp/hd.bin' if os.path.exists('/tmp/hd.bin') else os.path.join(RACINE, 'static/jeu/modeles.bin'), v)
    o = Image.new('RGBA', (240 * 3, 240))
    for i, (f, *_ ) in enumerate(v):
        t = Image.open(f).convert('RGBA').resize((240, 240), Image.LANCZOS)
        o.paste(t, (i * 240, 0))
    o.save(os.path.join(RACINE, 'static/jeu/tetes.webp'), quality=88, method=6)
    o.save('/tmp/tetes.png')


tetes()
