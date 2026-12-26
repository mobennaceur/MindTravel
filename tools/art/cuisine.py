"""Cuit les modèles demandés (ou tous) et range tout dans un fichier. python3 tools/art/cuisine.py [--vite] [nom...]"""

import os, pickle, sys, time, hashlib, inspect
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paquet

# https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0, domaine public
KAYKIT = os.environ.get('KAYKIT', '/tmp/kk/a/addons/kaykit_character_pack_adventures/Characters/gltf/Barbarian.glb')
CACHE = '/tmp/cuits'


def liste():
    import heros
    l = {'zaya': heros.zaya, 'marteline': heros.marteline}
    for f in ('foule', 'betes', 'decors', 'signes'):
        try:
            l.update(__import__(f).liste())
        except ModuleNotFoundError as e:
            if e.name != f:
                raise
    for n in ('himil', 'ancre', 'modeste', 'pelle', 'pain'):
        if hasattr(heros, n):
            l[n] = getattr(heros, n)
    return l


def cuit(nom):
    t = time.time()
    r = liste()[nom]().cuit()
    r['nom'] = nom
    pickle.dump(r, open(f'{CACHE}/{nom}.pkl', 'wb'))
    return nom, len(r['p']), len(r['t']), round(time.time() - t, 1)


def tout(noms, sortie, paire=2):
    os.makedirs(CACHE, exist_ok=True)
    l = liste()
    faire = [n for n in l if n in noms or not os.path.exists(f'{CACHE}/{n}.pkl')]
    with ProcessPoolExecutor(paire) as ex:
        for x in ex.map(cuit, faire):
            print(*x, flush=True)
    rest, anims = paquet.clips(KAYKIT)
    R = [pickle.load(open(f'{CACHE}/{n}.pkl', 'rb')) for n in l]
    z, d = paquet.range_(R, rest, anims, sortie)
    print('total', round(z / 1024), 'Ko', {k: v[1] for k, v in d.items() if k in noms})


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('-')]
    ou = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'static', 'jeu')
    os.makedirs(ou, exist_ok=True)
    tout(a, os.path.join(ou, 'modeles.bin'))
