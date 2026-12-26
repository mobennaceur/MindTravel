"""Fait jouer le robot sur les niveaux, plusieurs fois, et résume. python3 tools/atelier/equilibre.py [niveaux] [heros:rang] [soin] [essais]"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jouer import Atelier, RACINE

"""Sans rang (« zaya:0 »), prend celui qu'un joueur a d'ordinaire en arrivant à ce niveau."""
ATTENDU = [1, 2, 3, 4, 4, 5, 6]
niveaux = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '0123456')]
qui = [q.split(':') for q in (sys.argv[2] if len(sys.argv) > 2 else 'zaya:1').split(',')]
soins = [float(x) for x in (sys.argv[3] if len(sys.argv) > 3 else '0.3,0.7').split(',')]
N = int(sys.argv[4]) if len(sys.argv) > 4 else 4
with Atelier(200, 420, 1) as a:
    a.p.add_script_tag(path=os.path.join(RACINE, 'test', 'robot.js'))
    for i in niveaux:
        for h, r in qui:
            for s in soins:
                t = time.time()
                l = []
                for k in range(N):
                    l.append(a.js('''(() => { ouvre(%d, "%s", %s); const o = { soin: %f, complet: %s, graine: %d }; globalThis.offre = (l) => { o.dons = l; }; const b = joueSeul(p, o); return b })()''' % (i, h, r if r != '0' else ATTENDU[i], s, 'true' if k % 2 == 0 else 'false', k + 1)))
                g = [x for x in l if x['gagne']]
                print('niveau %d %s rang %s soin %.1f : %d/%d gagnés ; temps %s ; plus bas %s ; mosaïque %s ; tesselles %s ; dons %s ; tués %s ; %s  (%.0f s)' % (
                    i + 1, h, r if r != '0' else ATTENDU[i], s, len(g), N, [round(x['temps']) for x in l], [x['bas'] for x in l], [round(x['part'], 2) for x in l], [x['tesselles'] for x in l], [x['niveau'] for x in l], [x['tues'] for x in l], [x['etat'] for x in l if x['etat'] != 'fini'], time.time() - t), flush=True)
