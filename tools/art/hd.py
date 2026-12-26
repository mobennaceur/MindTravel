"""Les mêmes personnages, plus fins : pour l'icône et les images fixes seulement. Écrit /tmp/hd.bin."""
import os, pickle, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cuisine, paquet

NOMS = ['zaya', 'marteline', 'himil', 'ancre', 'modeste', 'pelle', 'elephant']


def fin(nom):
    r = cuisine.liste()[nom]().cuit(1.9, 1.0)
    r['nom'] = nom
    return r


if __name__ == '__main__':
    with ProcessPoolExecutor(2) as ex:
        R = list(ex.map(fin, NOMS))
    rest, anims = paquet.clips(cuisine.KAYKIT)
    print(paquet.range_(R, rest, anims, '/tmp/hd.bin'))
