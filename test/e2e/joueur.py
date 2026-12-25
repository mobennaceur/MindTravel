"""Joue le chapitre comme un joueur qui suivrait l'aide : il recopie, au doigt, le geste que la main lumineuse montrerait à cet instant."""


def geste(g):
    return g.js('(() => MT.geste())()')


def fait(g, q, photo=None):
    """Recopie un geste ; photo(g) est appelée pendant l'appui."""
    P, tient = q['p'], q['tient']
    # une main humaine tient un peu plus longtemps que l'aide
    g.drag(P, d=max(0.25, q['d'] * 0.7), hold=tient * 1.35, after=0.35)
    if photo:
        photo(g)


def etape(g, nom, limite=90, photo=None):
    """Joue une étape jusqu'à la suivante. Rend le nombre de gestes et le temps passé."""
    n, t = 0, 0.0
    while g.js('MT.jeu.etape') == nom and t < limite:
        q = geste(g)
        # de loin, le cadran se touche pour s'approcher ; tout le reste attend que l'aide ramène la caméra
        loin = nom == 'cadran' and not g.js('MT.jeu._.miroir.actif')
        vu = q and (q['pres'] or loin) and all(0 < p['x'] < g.w and 0 < p['y'] < g.h for p in q['p'][:1])
        if not vu:
            g.run(0.25)
            t += 0.25
            continue
        if loin and not q['pres']:
            g.tap(q['p'][0]['x'], q['p'][0]['y'], 0.5)
            t += 0.5
            continue
        fait(g, q)
        n += 1
        t += q['d'] + q['tient'] + 0.4
        if photo:
            photo(g, nom, n)
    assert g.js('MT.jeu.etape') != nom or nom == 'fin', "l'étape %s ne se termine pas : %s" % (nom, g.state())
    return n, round(t, 1)
