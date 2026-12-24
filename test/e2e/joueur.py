"""Un joueur qui ne sait rien : il ne fait que recopier le geste montré par le jeu. S'il finit, tout joueur attentif peut finir."""


def geste(g):
    """Le geste utile maintenant, en pixels, ou None."""
    return g.js(
        '(() => { const s = MT.moteur.scene, m = s.pause ? null : s.montre(); return m && { s: m.s ?? 1.4, p: m.path.map((q) => s.px(q)) }; })()'
    )


def copie(g, m):
    """Refait le geste au doigt, au rythme où il est montré."""
    P, d = m['p'], m['s']
    g.p.mouse.move(P[0]['x'], P[0]['y'])
    g.p.mouse.down()
    n = max(4, min(26, int(d / 0.06)))
    for i in range(1, n + 1):
        q = i / n * (len(P) - 1)
        a, b, f = P[int(q)], P[min(len(P) - 1, int(q) + 1)], q - int(q)
        g.p.mouse.move(a['x'] + (b['x'] - a['x']) * f, a['y'] + (b['y'] - a['y']) * f)
        g.run(d / n)
    g.run(0.12)
    g.p.mouse.up()
    g.run(0.15)


def finis(g, id, limite=240):
    """Joue l'expérience en cours jusqu'à la découverte. Rend le temps de jeu, manche par manche."""
    t0, temps, m0 = g.js('MT.moteur.scene.t'), [], 0
    while g.js('MT.finie.value') != id:
        t = g.js('MT.moteur.scene.t')
        if t - t0 > limite:
            raise AssertionError('%s : pas fini en %d s ; %s' % (id, limite, g.state()))
        n = g.js('MT.moteur.scene.manche')
        if n != m0:
            temps.append(round(t - t0))
            m0 = n
        m = geste(g)
        if m:
            copie(g, m)
        else:
            g.run(0.3)
    temps.append(round(g.js('MT.moteur.scene.t') - t0))
    return temps
