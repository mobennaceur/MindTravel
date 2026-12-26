"""L'image du README : le vrai jeu, joué par le joueur mécanique et photographié à huit moments.
Usage : npm run build && python3 tools/art/apercu.py [dossier des images séparées]"""

import os, sys, time

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(RACINE, 'test', 'e2e'))
from kit import *
from PIL import Image

SORTIE = sys.argv[1] if len(sys.argv) > 1 else '/tmp/apercu'
os.makedirs(SORTIE, exist_ok=True)
ROBOT = open(os.path.join(RACINE, 'test', 'robot.js')).read()
JOUE = """(() => { const p = MT.app.partie, r = robot(p, { soin: 0.9, complet: true, graine: %d }); let n = 0;
  const vu = () => p.etat === 'joue' && (%s);
  while (p.etat !== 'fini' && n++ < 9000 && !vu()) { if (p.etat === 'don') { p.choisit(p.offre[n %% p.offre.length]); MT.app.ui.ferme(); continue; }
    const [x, z, c] = r(); if (c) p.h.lance(p); p.h.vie = Math.max(p.h.vie, p.h.vieMax * 0.55); MT.pas(1, x, z); } return p.etat; })()"""


def sauve(heros, finis):
    return dict(tesselles=430, rangs=dict(zaya=4, himil=3, modeste=2), choisi=heros, niveaux=[dict(e=[True, i != 1, True], part=0.94, t=88) if i < finis else None for i in range(7)], vus=['debut', 'appris', 'coup'])


def scene(b, u, nom, heros, i, quand, graine=1, apres=0):
    g = Jeu(b, u, dpr=2, sauve=sauve(heros, max(i, 4)))
    g.p.evaluate('(s) => { (0, eval)(s); }', ROBOT)
    g.js("MT.app.ouvreNiveau(%d)" % i)
    g.pas(2)
    e = g.js(JOUE % (graine, quand))
    if apres:
        g.pas(apres)
    time.sleep(0.4)
    g.photo('%s/%s.png' % (SORTIE, nom))
    print(nom, e)
    g.ferme()


def ecran(b, u, nom, sel=None, heros='zaya', finis=4):
    g = Jeu(b, u, dpr=2, sauve=sauve(heros, finis))
    g.pas(150)
    if sel:
        g.touche(sel)
        g.rideau()
        g.pas(60)
    time.sleep(1.2)
    g.photo('%s/%s.png' % (SORTIE, nom))
    g.ferme()


if __name__ == '__main__':
    s = sert()
    u = 'http://127.0.0.1:%d/' % s.server_address[1]
    with sync_playwright() as pw:
        b = navigateur(pw)
        ecran(b, u, '1-accueil')
        scene(b, u, '2-pourpre', 'zaya', 1, 'p.part > 0.45 && p.ternes.length > 3 && p.libres > 0')
        scene(b, u, '3-colosse', 'himil', 3, 'p.geant && p.geant.vie < p.geant.vieMax * 0.45 && Math.hypot(p.geant.x - p.h.x, p.geant.z - p.h.z) < 6')
        ecran(b, u, '4-voyage', '[data-a=voyage]')
        scene(b, u, '5-boulangers', 'modeste', 4, 'p.part > 0.4 && p.ternes.length > 3 && p.libres > 0')
        scene(b, u, '6-port', 'himil', 2, 'p.part > 0.5 && p.ternes.length > 3')
        scene(b, u, '7-chien', 'zaya', 6, 'p.geant && p.geant.vie < p.geant.vieMax * 0.4 && Math.hypot(p.geant.x - p.h.x, p.geant.z - p.h.z) < 6.5')
        ecran(b, u, '8-heros', '[data-a=heros]', heros='modeste')
        b.close()
    l = [Image.open(os.path.join(SORTIE, f)).convert('RGB') for f in sorted(os.listdir(SORTIE)) if f.endswith('.png')]
    w, h, m = 402, 874, 14
    o = Image.new('RGB', (4 * w + 5 * m, 2 * h + 3 * m), '#1b0b30')
    for k, q in enumerate(l[:8]):
        o.paste(q.resize((w, h), Image.LANCZOS), (m + (k % 4) * (w + m), m + (k // 4) * (h + m)))
    o.save(os.path.join(RACINE, 'docs', 'images', 'apercu.webp'), quality=84)
    print('docs/images/apercu.webp', o.size)
