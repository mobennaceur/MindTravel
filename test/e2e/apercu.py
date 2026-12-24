"""Images de présentation, prises dans le vrai jeu. Usage : python3 test/e2e/apercu.py  (après npm run build)"""

import json, os
from PIL import Image
from kit import ROOT, Game, browser, serve, sync_playwright
from joueur import copie, finis, geste

OUT = os.environ.get('MT_OUT', '/tmp/mt')
os.makedirs(OUT, exist_ok=True)


def pose(g):
    g.js('document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime < 1e9 && a.finish()); void 0;')


def prises(b, U):
    g = Game(b, U, dpr=2, out=OUT)
    vues = {}

    def photo(n):
        pose(g)
        vues[n] = Image.open(g.shot('apercu-' + n)).convert('RGB')

    g.run(6)  # la Terre s'arrête sur les mondes ouverts
    photo('titre')
    g.js('MT.V.atlas(); void 0;')
    g.run(1.2)
    photo('atlas')
    g.play('traineau', 1)
    x, y = g.px((60, 210))
    g.p.mouse.move(x, y)
    g.p.mouse.down()
    g.run(1.2)
    photo('traineau')
    g.p.mouse.up()
    g.play('cartouche', 1)
    g.run(3)
    photo('cartouche')
    g.play('canaux', 1)
    for _ in range(2):
        m = geste(g)
        copie(g, m) if m else g.run(1)
        g.run(1.6)
    photo('canaux')
    g.play('caverne', 1)
    copie(g, geste(g))
    g.run(2.6)
    copie(g, geste(g))
    g.run(0.2)
    photo('caverne')
    g.play('anticythere', 2)
    for _ in range(3):
        copie(g, geste(g))
        g.run(0.4)
    m = geste(g)
    P = m['p']
    g.p.mouse.move(P[0]['x'], P[0]['y'])
    g.p.mouse.down()
    for q in P[:14]:
        g.p.mouse.move(q['x'], q['y'])
        g.run(0.03)
    photo('anticythere')
    g.p.mouse.up()
    # dix heures à Syène : la lumière descend dans le puits
    g.play('eratosthene', 0)
    P = geste(g)['p']
    x0, x1, y = P[0]['x'], P[-1]['x'], P[0]['y']
    g.p.mouse.move(x0, y)
    g.p.mouse.down()
    for k in range(1, 13):
        g.p.mouse.move(x0 + (x1 - x0) * 0.76 * k / 12, y)
        g.run(0.03)
    photo('eratosthene')
    g.p.mouse.up()
    g.play('aqueduc', 2)
    while not g.js('MT.moteur.scene.pause'):
        m = geste(g)
        copie(g, m) if m else g.run(0.3)
    g.run(0.3)
    photo('aqueduc')
    g.play('voute', 1)
    while g.js("MT.moteur.scene.phase !== 'essai'"):
        copie(g, geste(g))
    g.run(2.9)
    photo('voute')
    g.play('fontaines', 2)
    for _ in range(3):
        copie(g, geste(g))
        g.run(1)
    photo('fontaines')
    g.js("MT.save.value = { v: 3, done: {}, found: %s }; MT.V.musee(); void 0;" % json.dumps([d['id'] for d in json.load(open(os.path.join(ROOT, 'content/decouvertes.json'), encoding='utf-8'))][:8]))
    g.run(1.2)
    photo('musee')
    assert not g.errors, g.errors
    g.ctx.close()
    return vues


def planche(l, w, bord, fond, par):
    I = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in l]
    h, n = I[0].height, -(-len(I) // par)
    P = Image.new('RGB', (par * w + (par + 1) * bord, n * h + (n + 1) * bord), fond)
    for k, i in enumerate(I):
        P.paste(i, (bord + (k % par) * (w + bord), bord + (k // par) * (h + bord)))
    return P


if __name__ == '__main__':
    with sync_playwright() as p:
        s = serve()
        b = browser(p)
        v = prises(b, 'http://127.0.0.1:%d/' % s.server_port)
        # lien partagé : quatre écrans côte à côte, au format des messageries
        l = [v[n] for n in ('titre', 'caverne', 'voute', 'anticythere')]
        A = Image.new('RGB', (1200, 630), '#0f2230')
        for k, i in enumerate(l):
            j = i.resize((290, round(i.height * 290 / i.width)), Image.LANCZOS)
            y = min(j.height - 610, 26) if k else 0
            A.paste(j.crop((0, y, 290, y + 610)), (8 + k * 298, 10))
        A.save(os.path.join(ROOT, 'static/icons/apercu.jpg'), quality=86)
        noms = ('titre', 'atlas', 'traineau', 'cartouche', 'canaux', 'eratosthene', 'caverne', 'anticythere', 'aqueduc', 'voute')
        planche([v[n] for n in noms], 300, 10, '#0f2230', 5).save(os.path.join(ROOT, 'docs/images/apercu.webp'), quality=84)
        envoi = os.environ.get('MT_ENVOI')
        if envoi:
            planche([v[n] for n in ('titre', 'atlas', 'traineau', 'cartouche', 'canaux', 'eratosthene', 'caverne', 'anticythere', 'aqueduc', 'voute', 'fontaines', 'musee')], 420, 14, '#0f2230', 4).save(envoi)
        b.close()
