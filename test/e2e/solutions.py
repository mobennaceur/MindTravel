"""Un joueur pour chaque niveau : il comprend, se trompe, recommence, réussit. Tout passe par le doigt, posé là où l'image montre les choses."""

G = lambda x, y: (x, 0.1, -y)  # point au sol, pour le niveau du Nil
PIERRE = 's.stone.position.clone().add({x:0,y:.4,z:.8})'
PASSAGER = 's.rider.root.position.clone().add({x:0,y:.8,z:.6})'
HIPPO = 's.hippo.root.position.clone().add({x:0,y:.9,z:1})'
OBJET = 's.held_.o.position.clone().add({x:0,y:.5,z:0})'


def etape(g):
    return g.js('MT.play.steps.value.n')


def consigne(g, k, limit=30):
    return g.until("MT.play.tip.value==='%s'" % k, limit)


def fini(g, n, limit=30):
    g.until('MT.play.steps.value&&MT.play.steps.value.n>=%d' % n, limit)


# ---------- 1. le levier ----------
def tirer(g, px, hold=0.1):
    x, y = g.px(PASSAGER)
    g.drag(PASSAGER, {'x': x, 'y': min(y + px, g.p.viewport_size['height'] - 4)}, hold=hold)


def levier(g, t, rate=True):
    if t == 0:
        consigne(g, 'l1_glisse')
        g.run(0.6)
        if rate:  # la pierre trop loin du bloc : la planche plie et envoie Grelot en l'air
            g.drag(PIERRE, (2.6, 0.4, 0.8))
            g.run(0.3)
            tirer(g, 160, 0.9)
            g.run(0.3)
            assert g.js('MT.dir.stage.fails') >= 1, 'une pierre trop loin doit faire décoller Grelot'
            assert etape(g) == 0
            g.run(2.4)
        g.drag(PIERRE, (-0.1, 0.4, 0.8))
        g.run(0.3)
        tirer(g, 260)
        fini(g, 1)
    elif t == 1:
        consigne(g, 'l1_appuie')
        g.run(0.5)
        if rate:  # trop lourd à cette distance
            tirer(g, 130, 0.9)
            consigne(g, 'l1_pres', 12)
            g.run(1)
        g.drag(PIERRE, (-2, 0.4, 0.8))
        for _ in range(8):
            if not g.js('!!MT.dir.stage.rider') or etape(g) > 1:
                break
            tirer(g, 300)
            g.run(0.6)
        fini(g, 2)
    else:
        consigne(g, 'l1_saute')
        g.run(0.5)
        if rate:  # la pierre trop près : le bloc ne monte pas assez haut
            g.tap(HIPPO)
            g.run(1)
            g.until('!MT.dir.stage.busy', 15)
            assert etape(g) == 2
        g.drag(PIERRE, (2.4, 0.4, 0.8))
        g.run(0.3)
        g.tap(HIPPO)
        fini(g, 3)


# ---------- 2. les signes ----------
def tourner(g, dy, dp, n=12):
    g.drag((-dy / 1.24, 2.6 + dp / 1.1, 3.4), (dy / 1.24, 2.6 - dp / 1.1, 3.4), steps=n)


def ombre(g, id, essais=7):
    """Tourne le jouet vers la pose la plus proche, comme on corrige à l'œil : on regarde l'ombre, on ajuste."""
    g.until("MT.dir.stage.sign&&MT.dir.stage.sign.id==='%s'&&!!MT.dir.stage.found" % id, 25)
    g.run(0.5)
    n = etape(g)
    for _ in range(essais):
        d = g.js(
            """(() => { const s = MT.dir.stage, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); if (!s.sign || s.sign.id !== '%s' || !s.found) return null;
            return s.sign.want.map(([p, y]) => [w(y - s.yaw.x), w(p - s.pitch.x)]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]; })()"""
            % id
        )
        if d is None or etape(g) != n:
            return
        d = [max(-2.0, min(2.0, x)) for x in d]
        tourner(g, *d)
        g.run(0.5)


def signes(g, t, rate=True):
    if t == 0:
        consigne(g, 'l2_tourne')
        if rate:  # à l'envers : rien ne s'emboîte
            g.until('!!MT.dir.stage.found', 20)
            tourner(g, 1.2, 0.8)
            g.run(0.8)
            assert etape(g) == 0
        ombre(g, 'kh')
        ombre(g, 'ou')
        fini(g, 1)
    elif t == 1:
        ombre(g, 'f')
        ombre(g, 'per')
        fini(g, 2)
    else:
        consigne(g, 'l2_attrape')
        g.run(1)

        def poser(k, slot):
            r = 's.runners[%d].t.root.position.clone().add({x:0,y:.55,z:0})' % k
            g.drag(r, (g.js('MT.dir.stage.slots[%d].x' % slot), 9.0, 3.4), steps=8, dt=0.02, after=0.4)

        if rate:  # le poussin dans la case du tamis
            k = g.js("MT.dir.stage.runners.findIndex(r=>r.s.id==='ou')")
            poser(k, 0)
            assert not g.js('MT.dir.stage.slots[0].ok'), 'un mauvais signe ne doit pas rester en place'
            g.run(1.2)
        for id in ('ou', 'f', 'ou', 'kh'):
            for _ in range(4):
                k = g.js("((w)=>MT.dir.stage.runners.findIndex(r=>r.s.id===w&&r.st==='sol'))", id)
                s = g.js('((w)=>MT.dir.stage.slots.findIndex(r=>r.id===w&&!r.ok))', id)
                if k < 0 or s < 0:
                    g.run(0.4)
                    continue
                poser(k, s)
                if g.js('MT.dir.stage.slots[%d].ok' % s):
                    break
        assert all(g.js('MT.dir.stage.slots.map(s=>s.ok)')), g.js('MT.dir.stage.slots.map(s=>s.ok)')
        fini(g, 3, 40)


# ---------- 3. le Nil ----------
def nil(g, t, rate=True):
    g.until('!!MT.dir.stage.demo', 25)
    g.run(1)
    if t == 0:
        consigne(g, 'l3_creuse')
        f = g.js('MT.dir.stage.fields.map(f=>[f.x,f.y,f.h])')[0]
        if rate:  # un bout de canal qui ne mène nulle part
            g.drag(G(-3, 9), G(-3, 7), steps=8)
            g.run(1.5)
            assert etape(g) == 0
        g.drag(G(f[0], 13.4), G(f[0], (13.4 + f[1]) / 2), G(f[0], f[1] + f[2] * 0.3), steps=12)
        fini(g, 1, 40)
    elif t == 1:
        if rate:  # le crocodile est sur le chemin : il boit tout
            g.drag(G(3, 13.4), G(2.4, 10), G(2, 8.2), steps=10)
            g.until('MT.dir.stage.drunk>=20', 40)
            g.run(1)
            assert etape(g) == 1
        g.drag(G(1, 13.4), G(1, 9), G(0.7, 5.6), G(-0.4, 4.6), G(-1.4, 3), steps=12)
        fini(g, 2, 50)
    else:
        g.drag(G(0.2, 13.4), G(0, 10), G(0, 7.4), steps=12)
        g.drag(G(-0.9, 5.6), G(-2.4, 4.4), G(-2.7, 2.6), steps=10)
        g.until('MT.dir.stage.fields.some(f=>f.done)', 50)
        assert etape(g) == 2
        g.tap(G(0, 6.75))  # le tronc bascule, l'eau part de l'autre côté
        g.drag(G(0.9, 5.6), G(2.4, 4.4), G(2.7, 2.6), steps=10)
        fini(g, 3, 50)


# ---------- 4. le marché ----------
def donner(g, i):
    b = g.js('((i)=>{const b=MT.dir.stage.booths[i];return [b.x,b.y]})', i)
    g.drag(OBJET, (b[0] - 0.4, b[1] + 1.6, 3.2), steps=8, dt=0.02, after=0.3)


def marche(g, t, rate=True):
    if t < 2:
        consigne(g, 'l4_donne' if t == 0 else 'l4_babouin', 30)
        g.run(1)
        if rate:  # la mauvaise personne : elle fait la grimace et rend l'objet
            k = g.js('MT.dir.stage.held_.k')
            g.js('window.FAUX = MT.dir.stage.booths.findIndex(b=>b.want&&b.want!==MT.dir.stage.held_.k); void 0;')
            donner(g, g.js('window.FAUX'))
            g.run(1.2)
            assert g.js('MT.dir.stage.held_.k') == k and etape(g) == t
        for _ in range(5):
            if etape(g) > t:
                break
            i = g.js("MT.dir.stage.held_?MT.dir.stage.booths.findIndex(b=>!b.ok&&b.want===MT.dir.stage.held_.k):-1")
            if i < 0:
                break
            donner(g, i)
            g.until('!MT.dir.stage.held_||!MT.dir.stage.held_.o.userData.busy', 5)
            g.run(0.8)
        if t == 1 and etape(g) == 1:
            g.drag(OBJET, 's.baboon.root.position.clone().add({x:0,y:1.2,z:1})', steps=8, dt=0.02)
        fini(g, t + 1, 30)
        return
    consigne(g, 'l4_voleur', 30)
    dehors = 'MT.dir.stage.thief.root.visible&&MT.dir.stage.thief.root.scale.y>1.3'
    if rate:  # on le laisse filer une fois
        g.until(dehors, 12, 0.05)
        g.run(1.6)
        assert etape(g) == 2
    for _ in range(14):
        if etape(g) > 2 or g.js('MT.play.tip.value') != 'l4_voleur':
            break
        try:
            g.until(dehors, 6, 0.05)
        except AssertionError:
            break
        g.tap('s.thief.root.position.clone().add({x:0,y:1.3,z:.6})', after=0.4)
    fini(g, 3, 30)


# ---------- 5. les bâtisseurs ----------
def bloc(i):
    return '(()=>{const b=s.blocs[%d];return b.toy.root.position.clone().add({x:0,y:b.h*.5,z:.85})})()' % i


B, T, R1, R2 = 4.55, 7.0, 2.3, 4.45
_a = lambda y: B * (1 - y / T)
FORMES = [
    [(-B, 0), (-1.5, 0), (-1.5, R1), (-_a(R1), R1)],
    [(-1.5, 0), (1.5, 0), (1.5, R1), (-1.5, R1)],
    [(1.5, 0), (B, 0), (_a(R1), R1), (1.5, R1)],
    [(-_a(R1), R1), (0, R1), (0, R2), (-_a(R2), R2)],
    [(0, R1), (_a(R1), R1), (_a(R2), R2), (0, R2)],
]
LIEUX = [(3.1, 9.6), (-3.1, 9.7), (-0.2, 11.6), (0.2, 9.0), (-3.1, 12.1)]


def pyramide(g, t, rate=True):
    if t == 0:
        consigne(g, 'l5_empile')
        g.run(1)
        if rate:  # le petit d'abord : tout s'écroule
            g.drag(bloc(0), (0, 1.4, 0.8))
            g.run(1)
            g.drag(bloc(1), (0.9, 2.6, 0.8), after=1.1)
            g.run(3.2)
            assert etape(g) == 0
            if g.js("MT.dir.stage.blocs[0].st") == 'libre':
                g.drag(bloc(0), (4.4, 3, 0.8))
                g.run(3)
        for i, y in ((1, 1.2), (3, 2.4), (2, 3.5), (0, 4.6)):
            g.drag(bloc(i), (0.05, y, 0.8))
            g.run(0.9)
        fini(g, 1)
    elif t == 1:
        consigne(g, 'l5_toit')
        g.run(1)
        if rate:  # la grande dalle seule ne tient pas
            g.drag(bloc(0), (0, 3.6, 0.9))
            g.run(4)
            assert etape(g) == 1
        g.drag(bloc(1), (-1.95, 3.2, 0.9))
        g.run(0.8)
        g.drag(bloc(2), (1.95, 3.2, 0.9))
        g.run(0.8)
        g.drag(bloc(0), (0, 4, 0.9))
        fini(g, 2)
    else:
        consigne(g, 'l5_place')
        g.run(1)

        def morceau(i):
            x, y = sum(q[0] for q in FORMES[i]) / 4, sum(q[1] for q in FORMES[i]) / 4 - 1.55
            g.drag((*LIEUX[i], 1.4), (x, y - 0.3, 1.4))
            g.run(0.6)

        if rate:  # rien dessous : le morceau retombe
            morceau(3)
            g.run(1.5)
        for i in (1, 0, 2, 3, 4):
            morceau(i)
        consigne(g, 'l5_oie')
        g.run(1)
        oie = 'Math.abs(MT.dir.stage.goose.root.position.x)'
        if rate:  # lâchée trop loin, la pointe glisse le long de la pente
            g.until(oie + '>2.4', 10, 0.05)
            g.tap((0, 6, 0))
            g.run(2.6)
            assert etape(g) == 2
        g.until(oie + '<.3', 14, 0.03)
        g.tap((0, 6, 0))
        fini(g, 3)


# ---------- finir depuis n'importe quel état ----------
def terminer(g, id, t):
    """Un tableau mis sens dessus dessous doit rester possible. On repart de ce qui est à l'écran."""
    S = 'MT.dir.stage.'
    reste = lambda: g.js('MT.where.value') in ('niveau', 'libre') and g.js('(MT.play.steps.value||{n:9}).n') <= t
    att = lambda x, n=20: g.until('(%s)||(MT.play.steps.value||{n:9}).n>%d' % (x, t), n)
    for _ in range(12):
        if not reste():
            return
        if id == 'levier' and t < 2:
            att('!%sbusy&&!!%srider' % (S, S), 20)
            if not reste():
                return
            g.drag(PIERRE, (-0.1 if t == 0 else -2, 0.4, 0.8))
            g.run(0.4)
            if reste() and g.js('!!%srider' % S):
                tirer(g, 300)
            g.run(1)
        elif id == 'levier':
            att('!%sbusy' % S, 20)
            if not reste():
                return
            g.drag(PIERRE, (2.4, 0.4, 0.8))
            g.run(0.3)
            g.tap(HIPPO)
            g.run(4)
        elif id == 'signes' and t < 2:
            att('!%ssign||!!%sfound' % (S, S), 20)
            if not reste():
                return
            k = g.js('%ssign&&%ssign.id' % (S, S))
            if k and reste():
                ombre(g, k)
            g.run(1.5)
        elif id == 'signes':
            att('%sslots.length===4&&%srunners.length>=0' % (S, S), 20)
            if not reste():
                return
            g.run(1)
            q = g.js("""(() => { const s = MT.dir.stage; for (let k = 0; k < s.runners.length; k++) { const r = s.runners[k]; if (r.st !== 'sol') continue; const i = s.slots.findIndex((q) => q.id === r.s.id && !q.ok); if (i >= 0) return [k, s.slots[i].x]; } return null; })()""")
            if q:
                g.drag('s.runners[%d].t.root.position.clone().add({x:0,y:.55,z:0})' % q[0], (q[1], 9.0, 3.4), steps=8, dt=0.02, after=0.4)
            elif g.js('%sslots.every((q) => q.ok)' % S):
                fini(g, 3, 40)
        elif id == 'nil':
            if g.js('MT.play.tools.value.length'):
                g.press('Recommencer', 1.5)
            nil(g, t, False)
        elif id == 'marche' and t < 2:
            att('!%sheld_||!%sheld_.o.userData.busy' % (S, S), 8)
            if not reste():
                return
            i = g.js('%sheld_?%sbooths.findIndex(b=>!b.ok&&b.want===%sheld_.k):-1' % (S, S, S))
            if i >= 0:
                donner(g, i)
            elif g.js("%sheld_&&%sheld_.k==='figues'" % (S, S)):
                g.drag(OBJET, 's.baboon.root.position.clone().add({x:0,y:1.2,z:1})', steps=8, dt=0.02)
            g.run(1.2)
        elif id == 'marche':
            d = '%sthief.root.visible&&%sthief.root.scale.y>1.3' % (S, S)
            for _ in range(60):
                g.run(0.05)
                if g.js(d) or not reste():
                    break
            if reste():
                g.tap('s.thief.root.position.clone().add({x:0,y:1.3,z:.6})', after=0.5)
            g.run(0.6 if g.js('MT.play.tip.value') else 4)
        elif t < 2:
            # tout ce qui traîne repart à sa ficelle, puis on construit dans l'ordre
            for i in range(g.js('%sblocs.length' % S)):
                if g.js("%sblocs[%d]&&%sblocs[%d].st==='libre'" % (S, i, S, i)):
                    g.drag(bloc(i), (4.6 if t == 0 else 0, 7.5, 0.9), after=0.2)
                    g.run(1.2)
            att("%sblocs.every(b=>b.st==='pend')" % S, 25)
            if not reste():
                return
            if t == 0:
                for i, y in ((1, 1.2), (3, 2.4), (2, 3.5), (0, 4.6)):
                    g.drag(bloc(i), (0.05, y, 0.8))
                    g.run(0.9)
            else:
                for i, x, y in ((1, -1.95, 3.2), (2, 1.95, 3.2), (0, 0, 4)):
                    g.drag(bloc(i), (x, y, 0.9))
                    g.run(0.8)
            g.run(3)
        else:
            if g.js('MT.play.tip.value') != 'l5_oie':
                for i in (1, 0, 2, 3, 4):
                    x, y = sum(q[0] for q in FORMES[i]) / 4, sum(q[1] for q in FORMES[i]) / 4 - 1.55
                    g.drag((*LIEUX[i], 1.4), (x, y - 0.3, 1.4))
                    g.run(0.6)
                g.run(1.5)
            else:
                g.until('Math.abs(%sgoose.root.position.x)<.3&&!!%sfree' % (S, S), 14, 0.03)
                g.tap((0, 6, 0))
                g.run(3)
    assert not reste(), 'le tableau %s %d est bloqué : %s' % (id, t + 1, g.state())


JOUER = {'levier': levier, 'signes': signes, 'nil': nil, 'marche': marche, 'pyramide': pyramide}
ORDRE = list(JOUER)
