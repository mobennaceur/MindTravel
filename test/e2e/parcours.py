"""Essais du jeu, de bout en bout : python3 test/e2e/parcours.py [noms des essais]
Chaque essai part d'un navigateur neuf. Une erreur dans la console, un fichier manquant ou un texte absent le font échouer.
"""

import json, math, os, re, sys, time, traceback

sys.path.insert(0, os.path.dirname(__file__))
from kit import *

SIGNS = json.load(open(os.path.join(ROOT, 'content', 'signes.json')))
OUT = os.environ.get('MT_OUT', os.path.join(ROOT, 'build', 'essais'))
UI, FAUX = (json.load(open(os.path.join(ROOT, 'content', n + '.json'), encoding='utf-8')) for n in ('ui', 'egypte'))
FAUX = FAUX['faux']
os.makedirs(OUT, exist_ok=True)
CLUES = {
    'piste': [(-37.4, -9.4), (-37, -12.2), (-35.2, -12.6)],
    'orniere': [(-29.8, -11.8), (-27.6, -14.6), (-27.6, -18.4), (-32.4, -18.2), (-32.7, -17)],
    'poutre': [(-30.6, -18.1)],
    'trace': [(-27, -18.4), (-23, -16.6)],
    'jarres': [(-23.4, -12.6), (-25.6, -12)],
}


def ouverture(b, U):
    """Titre, ouverture, création, premiers pas au doigt, passage de la porte."""
    g = Game(b, U, out=OUT)
    voice = json.load(open(os.path.join(ROOT, 'content', 'voix.json')))['intro']['fr']
    g.run(1)
    g.tap('Commencer', 1)
    said = []  # la voix dit le texte phrase par phrase
    while g.js("MT.where.value !== 'creer'") and len(said) < 9:
        x = g.js("document.querySelector('.sous.haut')?.innerText ?? ''")
        if x and x not in said:
            said.append(x)
            len(said) == 2 and g.shot('texte')
        g.run(0.25)
    assert len(said) == 3, said
    said = ' '.join(said)
    norm = lambda s: re.sub(r'[\s\u202f\u00a0]+', ' ', s.replace('\u2019', "'")).strip()
    assert norm(said) == norm(voice), said
    g.until("MT.where.value === 'creer'", 40)
    g.run(0.6)
    g.tap('Partir')
    assert g.js("MT.where.value === 'creer'"), 'un prénom vide ne doit pas passer'
    g.p.locator('#prenom').fill('Ben')
    g.p.get_by_role('tab', name='Tenue').tap()
    g.run(0.3)
    g.p.get_by_role('radio', name='Tunique').tap()
    g.run(0.3)
    g.tap('Partir', 2.5)
    s = g.js("MT.save.value")
    assert s['name'] == 'Ben' and s['look']['top'] == 'tunique'
    g.until("!!MT.play.dial.value", 10)
    L = g.talk()
    assert len(L) == 3 and 'Ben' in L[0], L
    g.run(0.4)
    a = g.pos()
    stop = g.drag((90, 700), (90, 630), 0.3, 1.6, up=False)
    assert g.js("!!document.querySelector('.manche:not(.repos)')"), 'le joystick doit apparaître sous le pouce'
    stop()
    g.run(0.4)
    c = g.pos()
    assert math.dist(a, c) > 1.2 and c[1] < a[1], 'le joystick fait avancer : %s vers %s' % (a, c)
    g.run(0.8)
    d = g.pos()
    assert math.dist(c, d) < 0.6, 'relâcher arrête la marche'
    y = g.js('MT.dir.lib.yaw')
    g.drag((300, 400), (200, 400), 0.3)
    g.run(0.2)
    assert abs(g.js('MT.dir.lib.yaw') - y) > 0.3, 'la caméra suit le doigt'
    g.path((2.4, 3), (2.4, -3), (0.2, -7.2), (0, -9.9))
    g.act('v_ouvrir:egypte', 1.6)
    g.load(0.5)
    g.until("MT.where.value === 'gizeh' && !MT.play.door.value", 30)
    g.until("!!MT.play.goal.value", 20)
    assert g.step() == ('m1', 0)
    g.run(5)
    g.shot('ouverture')
    a = g.pos()
    g.drag((90, 700), (90, 640), 0.3, 1.2)
    g.run(0.3)
    c = g.pos()
    assert 1 < math.dist(a, c) < 9, 'le pouce fait marcher à Gizeh : %s vers %s' % (a, c)
    y = g.js('MT.dir.giza.yaw')
    g.drag((300, 400), (220, 420), 0.3)
    g.run(0.2)
    assert abs(g.js('MT.dir.giza.yaw') - y) > 0.2 and math.dist(c, g.pos()) < 0.8, 'tourner la tête ne déplace pas'
    return g


def _clues(g):
    for k, w in CLUES.items():
        g.path(*w)
        g.act('v_voir:' + k, 1.1)
        g.tap('C\u2019est noté', 0.9)
        assert g.flag('i:' + k)


def _link(g):
    g.until("MT.play.top.value?.n === 'relier'", 12)
    g.run(0.6)
    box = {
        k: g.p.locator('.idx').nth(i).bounding_box()
        for i, k in enumerate(['piste', 'jarres', 'trace', 'orniere', 'poutre'])
    }
    c = lambda k: (box[k]['x'] + box[k]['width'] / 2, box[k]['y'] + box[k]['height'] / 2)
    for a, z, ok in [
        ('piste', 'jarres', None),
        ('trace', 'jarres', 'eau'),
        ('piste', 'trace', 'sable'),
        ('orniere', 'poutre', 'levier'),
    ]:
        g.drag(c(a), c(z), 0.1, on='.relier', n=2)
        g.run(0.2)
        if ok:
            assert g.flag('l:' + ok), 'lien %s-%s' % (a, z)
        else:
            assert not any(g.flag('l:' + k) for k in ('eau', 'sable', 'levier')), 'un lien faux ne doit rien valider'
    g.tap('Fermer', 1.4)


def _sand(g):
    def pull():
        up = g.drag((200, 330), (200, 660), 0.5, 1.6, up=False)
        up()
        g.run(0.8)
        return g.js("(() => { const s = MT.play.game.value.s; return [s.pts.at(-1)[1], s.msg]; })()")

    n, m = pull()
    assert n > 40 and m == 'sable_sec', (n, m)
    g.hold('.tenir', 2.2)
    n, m = pull()
    assert n < 32 and m == 'sable_bon', (n, m)
    g.hold('.tenir', 1.2)
    n, m = pull()
    assert n > 33 and m == 'sable_trop', (n, m)
    g.tap('Terminer', 1.8)


def _lever(g):
    P = lambda d, y: g.project(d - 0.95, y, 0.15)[:2]
    end = P(2.85, 0.95)
    st = lambda: g.js("MT.play.game.value.s.msg")
    push = lambda: (g.drag(end, (end[0], end[1] + 190), 0.4, 1.3), g.run(0.4))
    cur = g.js("MT.play.game.value.s.d")
    push()
    assert st() == 'lev_loin', st()
    g.drag(P(cur, 0.3), P(0.18, 0.05), 0.5)
    push()
    assert st() == 'lev_pres', st()
    g.drag(P(0.18, 0.05), P(0.33, 0.08), 0.5)
    push()
    assert st() in ('lev_fin', 'lev_fin2'), st()
    g.tap('Terminer', 1.8)


def _haul(g, limit=150):
    t = 0
    on = False
    while g.js("MT.play.game.value?.n === 'halage'") and t < limit:
        w = g.js("MT.play.game.value.s.w")
        want = w < 3.9 or (on and w < 5.8)
        if want != on:
            g.js("((o) => MT.play.game.value?.s.on(o))", want)
            on = want
        g.run(0.25)
        t += 0.25
    assert t < limit, 'le halage n\u2019arrive pas au bout'
    return t


def bibliotheque(b, U):
    """La bibliothèque : chaque meuble ouvre ce qu'il promet, la voûte et les socles aussi."""
    g = Game(b, U, out=OUT).newcomer()
    g.js(
        "(() => { const s = structuredClone(MT.save.value); for (const k of Object.keys(MT.play.FACTS)) s.know[k] = { s: 2, at: 1, seen: 1 }; s.museum = ['traineau', 'cartouche']; MT.save.value = s; })()"
    )
    g.run(0.5)
    for spot, page, pts in [
        ('v_voir:frise', 'frise', [(3, 5.4), (6.4, 1.6), (7.2, 0.4)]),
        ('v_voir:labo', 'labo', [(6.5, 2.7)]),
        ('carte:0', 'carte', [(1.6, 1.2)]),
        ('v_voir:journal', 'savoirs', [(-2, 3), (-6.7, 2.7)]),
        ('v_voir:m4.0-6.3', 'musee', [(-2, 3), (-3, -3), (3.2, -5.2)]),
    ]:
        g.path(*pts)
        g.act(spot, 0.8)
        assert g.js('MT.play.top.value?.n') == page, (spot, g.state())
        g.js('MT.play.closeAll(); void 0;')
        g.run(0.4)
        if page == 'frise':
            g.shot('cadran')
    g.path((-3, -3), (-2, 3), (0, 5.2))
    g.act('v_voir:ciel', 3)
    assert g.js('MT.play.top.value?.n') == 'ciel', g.state()
    g.js('MT.play.closeAll(); void 0;')
    g.run(1)
    assert not g.js('MT.dir.input.locked'), 'on redescend de la voûte'
    return g


def mission1(b, U):
    """Le mystère des bâtisseurs, du premier mot au dernier savoir."""
    g = Game(b, U, out=OUT).newcomer().giza()
    g.run(5)
    g.path((-3, 1), (-14, 0.2), (-24, -0.6), (-30, -4), (-33.7, -9.3))
    g.act('v_parler:kai')
    g.talk()
    g.run(1.2)
    assert g.step() == ('m1', 1)
    _clues(g)
    _link(g)
    assert g.step() == ('m1', 3)
    g.path((-28.4, -9.6), (-33.7, -9.3))
    g.act('v_parler:kai')
    g.talk()
    g.run(1.2)
    g.path((-31, -3), (-30, 1.4), (-41.4, 2.2), (-42.2, 3.4))
    g.act('v_parler:khenout')
    g.talk(leave=False)
    assert g.know('rations')
    g.run(1)
    g.path((-38, 1.4), (-22, 1.6), (-21, 14), (-21.8, 19))
    g.act('v_parler:hesy', 2)
    g.talk()
    g.run(2.2)
    assert g.step() == ('m1', 5)
    g.path((-21, 14), (-22, 1), (-31, -4), (-33.7, -9.3))
    g.act('v_parler:kai')
    g.talk()
    g.run(1.2)
    g.path((-29, -9.4), (-27, -15), (-28, -20), (-33.4, -21.6))
    g.act('main:essai', 1.2)
    g.load(0.3)
    g.until("MT.play.game.value?.n === 'sable'", 10)
    g.run(0.6)
    _sand(g)
    assert g.know('sable') == 2 and g.step() == ('m1', 7), g.state()
    g.path((-28, -20), (-27, -15), (-28.4, -9.8), (-33.7, -9.3))
    g.act('v_parler:kai')
    g.talk()
    g.run(1.2)
    g.path((-29.6, -10.4), (-27.4, -14.6), (-27.4, -18.4), (-31.6, -17.8))
    g.act('main:levier', 1.2)
    g.until("MT.play.game.value?.n === 'levier'", 10)
    g.run(0.6)
    _lever(g)
    assert g.know('levier') == 2 and g.step() == ('m1', 9)
    g.path((-27.4, -18.4), (-27.4, -14.6), (-29.6, -10.4), (-33.7, -9.3))
    g.act('v_parler:kai')
    g.talk()
    g.run(1.2)
    g.path((-34, -10.9))
    g.act('main:signal', 0.8)
    g.tap_css('.jeu .fin', after=2)
    assert g.step() == ('m1', 9), 'quitter le halage ramène au signal'
    g.path((-34, -10.9))
    g.act('main:signal', 0.8)
    g.shot('halage')
    _haul(g)
    g.until("!!MT.play.dial.value", 20)
    g.talk()
    g.run(1)
    for _ in range(3):
        g.tap('Suivant')
    g.tap('Terminer', 3)
    assert g.step() == ('m2', 0), g.state()
    assert all(g.know(k) == 2 for k in ('friction', 'sable', 'levier', 'pente'))
    assert set(g.js("MT.save.value.museum")) >= {'traineau', 'levier', 'ciseau'}
    g.run(8)
    g.shot('mission1')
    return g


def _trace(g):
    for k in ('kh', 'w', 'f', 'sail'):
        g.js(
            """((q) => { const c = document.querySelector('.sablier'), r = c.getBoundingClientRect(); c.setPointerCapture = () => {}; const ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'touch', clientX: r.x + x * r.width, clientY: r.y + y * r.height, buttons: 1 })); let l = null; for (const [x, y] of q) { if (!l || Math.hypot(x - l[0], y - l[1]) > .09) { if (l) ev('pointerup', ...l); ev('pointerdown', x, y); } else ev('pointermove', x, y); l = [x, y]; } ev('pointerup', ...l); })""",
            SIGNS[k]['pts'],
        )
        g.run(0.3)
        g.tap('Suivant', 0.4)


def _read(g, i, order):
    g.act('v_voir:marque%d' % i)
    [g.tap_css('.boucle button', k, 0.15) for k in order]


def mission2(b, U):
    """Les secrets des hiéroglyphes : tracer, lire dans le bon sens, composer un nom."""
    g = Game(b, U, out=OUT).newcomer().giza(mission='m2', step=0, done=['m1'], pos=[-3, 2.6, -12])
    g.run(5.5)
    g.path((-4, -17.6), (-6.4, -18.4))
    g.act('v_parler:dedi')
    g.talk()
    g.run(1.6)
    assert g.js("MT.play.game.value?.n") == 'tracer'
    _trace(g)
    g.until("!!MT.play.dial.value", 10)
    g.talk()
    g.run(1)
    assert g.step() == ('m2', 2) and g.know('sons') == 2
    g.path((-14, -20.4), (-24, -20.6), (-24.4, -25), (-26.4, -28.2))
    _read(g, 3, [3])
    assert 'Vers où regarde' in g.p.locator('.dire').inner_text()
    [g.tap_css('.boucle button', k, 0.15) for k in (0, 1, 2, 3)]
    assert 'veut rien dire' in g.p.locator('.dire').inner_text()
    g.tap('Chercher ailleurs', 1)
    assert g.step() == ('m2', 2)
    g.path((-29, -26.8), (-34.6, -25.4), (-37.4, -25.6))
    _read(g, 2, [3, 2, 1, 0])
    assert 'Khoufou' in g.p.locator('.dire').inner_text()
    g.shot('marque')
    g.tap('Noter dans le journal', 1.2)
    assert g.step() == ('m2', 3) and g.know('sens') == 2
    g.path((-38, -21.4), (-22, -20.6), (-8, -18.4))
    g.act('v_parler:dedi')
    assert 'couronne blanche' in ' '.join(g.talk())
    g.run(1)
    g.path((-20, -20.6), (-28.4, -27.5), (-28.5, -32.6))
    g.act('main:graver')
    put = lambda *k: [g.tap_css('.plateau button', i, 0.1) for i in k]
    dire = lambda: g.p.locator('.dire').inner_text()
    put(3, 1, 0, 4)
    g.tap('Relire')
    assert 'tourne le dos' in dire(), dire()
    g.tap('Tout retirer')
    put(1, 0, 4, 2)
    g.tap('Relire')
    assert 'signe de trop' in dire(), dire()
    g.tap('Tout retirer')
    put(1, 0, 4, 3)
    [g.tap_css('.grav button', k, 0.1) for k in (0, 1, 2)]
    g.shot('cartouche')
    g.tap('Relire')
    assert 'Khoufou' in dire(), dire()
    g.tap('Faire graver', 5)
    assert g.step() == ('m2', 5) and g.know('cartouche') == 2
    g.path((-28.4, -27.5), (-20, -20.6), (-8, -18.4))
    g.act('v_parler:dedi')
    g.talk()
    g.run(2)
    assert g.step() == ('m3', 0), g.state()
    assert set(g.js("MT.save.value.museum")) >= {'fragment', 'cartouche'}
    return g


def _look(g, id, pts, also=()):
    """Va voir quelque chose à la Lentille, en tournant le regard comme le ferait le joueur."""
    g.path(*pts)
    g.tap_css('.verre', after=0.4)
    at = "((id) => { const s = MT.dir.giza, l = s.looks.find((x) => x.id === id), v = l.at.clone(); if (l.follow) { l.follow.getWorldPosition(v); v.add(l.at); } const p = s.me.position, d = Math.hypot(v.x - p.x, v.z - p.z), q = v.clone(); s.screen(q, q); return [q.x, q.y, q.z, d]; })"
    W, H = g.js('[innerWidth, innerHeight]')
    for _ in range(40):  # la Lentille poussée vers un bord fait tourner le regard
        x, y, z, d = g.js(at, id)
        if z < 1 and 30 < x < W - 30 and 60 < y < H - 90:
            break
        side = W - 21 if (z < 1 and x > W / 2) or z >= 1 else 21
        g.js(
            "(([x, y]) => MT.cmd.lensMove(x, y))",
            [side, H * 0.4 if 0 < y < H or z >= 1 else (H - 61 if y >= H else 41)],
        )
        g.run(0.2)
    for _ in range(3):
        x, y, z, d = g.js(at, id)
        g.js("(([x, y]) => MT.cmd.lensMove(x, y))", [x, y])
        g.run(0.15)
    hit = g.js("MT.play.lens.value?.hit?.id")
    assert hit in (id, *also), 'la Lentille voit %s au lieu de %s' % (hit, id)
    g.js("MT.cmd.lensTake(); void 0;")
    g.run(0.3)
    assert g.js("MT.play.lens.value?.card?.id") in (id, *also)


def _trade(g, who, give, take, pts, ok=True):
    N = {
        'pain': 'Miche',
        'biere': 'Bière',
        'poisson': 'Poisson',
        'lentille': 'Lentilles',
        'aiguille': 'Aiguilles',
        'lin': 'Lot de lin',
    }
    g.path(*pts)
    g.act('v_parler:' + who)
    for k, n in take.items():
        [(g.p.locator('.bien.off', has_text=N[k]).first.tap(), g.run(0.05)) for _ in range(n)]
    for k, n in give.items():
        [(g.p.locator('.reserve .bien', has_text=N[k]).first.tap(), g.run(0.05)) for _ in range(n)]
    d = g.p.locator('.dire').inner_text()
    off = g.button('Échanger').is_disabled()
    assert off != ok, (who, d)
    if ok:
        g.tap('Échanger', 0.3)
    g.tap_css('.jeu .fin', after=0.9)
    return d


def _sail(g, sud, limit=260):
    BARS = [
        (70, -0.42),
        (128, 0.5),
        (176, -0.05),
        (236, -0.55),
        (288, 0.22),
        (345, 0.62),
        (392, -0.35),
        (446, 0.1),
        (500, -0.6),
    ]
    mid = lambda z: 24 * math.sin(z * 0.0085) + 11 * math.sin(z * 0.021 + 1)
    half = lambda z: 40 + 8 * math.sin(z * 0.013 + 1)
    t = 0
    while t < limit:
        q = g.js("(() => { const n = MT.dir.g.stage; return n.phase === 'nav' ? [n.x, n.z, n.h] : null; })()")
        if not q:
            return t
        x, z, h = q
        near = sorted((abs(b0 - z), u) for b0, u in BARS if (0 < b0 - z < 62 if sud else 0 < z - b0 < 62))
        u = (0.74 if near[0][1] < 0 else -0.74) if near else (0.6 if sud else 0.0)
        tx = mid(z + (30 if sud else -30)) + u * half(z)
        goal = math.atan2(tx - x, 34) * (1 if sud else -1)
        e = goal - (h if sud else h - math.pi)
        g.js("((w) => { MT.dir.g.stage.want = w; })", max(-1, min(1, -e * 2.2)))
        g.run(0.25)
        t += 0.25
    raise AssertionError('le bateau n\u2019arrive pas : %s' % q)


def mission3(b, U):
    """Le commerce sur le Nil : observer, échanger, naviguer, charger, se resservir de ce qu'on sait."""
    g = Game(b, U, out=OUT).newcomer().giza(mission='m3', step=0, done=['m1', 'm2'], pos=[-2, 1.4, -4])
    g.run(5.5)
    g.path((0.4, -7))
    g.act('v_parler:merer')
    g.talk()
    g.run(1.2)
    assert g.step() == ('m3', 1)
    for id, pts in [
        ('t:scribe', [(-4, -13), (-5.2, -18)]),
        ('t:lin', [(-3, -2), (-11.8, -1.8)]),
        ('t:sceau', [(-8.6, 2)]),
        ('t:mesure', [(-16, 0.4), (-26.6, -1.8)]),
        ('t:moules', [(-38, 1.6), (-41, 5.2)]),
    ]:
        _look(g, id, pts)
        id == 't:moules' and g.shot('lentille')
        g.tap_css('.fiche .b', after=0.3)
        g.tap_css('.lent > .rondb', after=0.4)
        assert g.flag(id), id
    assert g.step() == ('m3', 2)
    g.path((-37, 1.6), (-14, 0.4), (-2, -3), (0.4, -7))
    g.act('v_parler:merer')
    g.talk()
    g.run(1.2)
    assert g.step() == ('m3', 3) and g.flag('g:pain') == 6
    d = _trade(g, 'nofret', {'biere': 2}, {'lin': 1}, [(-3, -2), (-12.2, -3.2)], ok=False)
    assert 'pas assez' in d, d
    d = _trade(g, 'iti', {'pain': 6, 'poisson': 1}, {'lentille': 4}, [(-16, 0.4), (-26, -2.8)])
    assert 'juste' in d, d
    d = _trade(g, 'nofret', {'lentille': 4, 'biere': 2}, {'lin': 2}, [(-14, 0.4), (-12.2, -3.2)])
    assert g.flag('g:lin') == 2 and g.step() == ('m3', 4), d
    g.path((-11, -0.4), (-3, -2), (-1.6, -18), (1.4, -21.2))
    g.act('v_parler:ouni')
    g.talk()
    g.run(1)
    assert g.js("MT.save.value.bag") == ['rame']
    g.path((-1, -14), (0.4, -7.6))
    g.act('v_parler:merer')
    g.talk()
    g.run(1.2)
    g.path((2.8, -9.6))
    g.act('main:barre', 1.5)
    g.until("MT.play.game.value?.s.ask", 15)
    g.run(0.4)
    g.tap('Amener la voile')
    g.until("MT.play.game.value?.s.msg === 'nil_rate_s'", 30)
    assert g.js("MT.dir.g.stage.z") < 5, 'sans voile, on ne remonte pas le Nil'
    g.tap('Hisser la voile')
    g.run(6)
    g.shot('nil')
    _sail(g, True)
    g.until("MT.play.game.value?.n === 'levier'", 15)
    g.run(1)
    _lever(g)
    g.until("MT.play.game.value?.n === 'charge'", 15)
    g.run(1)
    T = lambda c, r: (
        g.p.touchscreen.tap(*g.project(c * 1.42, 0.86 + g.js('MT.dir.g.stage.y'), r * 2.5)[:2]),
        g.run(0.8),
    )
    G = lambda: g.js("MT.play.game.value.s")
    for r in (0, 1, -1):
        T(-1, r)
    assert G()['n'] == 3 and G()['msg'] == 'ch_gite' and not G()['ok'], G()
    g.shot('gite')
    for r in (0, 1, -1):
        T(1, r)
    assert G()['ok'], G()
    g.shot('barge')
    g.tap('Partir', 2.5)
    g.until("MT.play.game.value?.s.ask", 15)
    g.tap('Hisser la voile')
    g.until("MT.play.game.value?.s.msg === 'nil_rate_n'", 30)
    g.tap('Amener la voile')
    _sail(g, False)
    g.until("MT.save.value.worlds.egypte.step === 7", 15)
    g.run(1)
    assert g.know('levier') == 3 and g.know('vent') == 2 and g.know('poussee') == 2
    g.path((1.2, -11.7))
    g.act('main:pousser', 5)
    assert g.step() == ('m3', 7)
    g.path((-1, -10.6), (-5, -10.2))
    g.act('main:jarre', 13)
    assert g.step() == ('m3', 8) and g.know('friction') == 3, g.state()
    g.path((-2, -9), (0.4, -7))
    g.act('v_parler:merer')
    g.talk()
    g.run(9)
    assert g.step() == ('libre', 0) and g.js("MT.save.value.worlds.egypte.done") == ['m1', 'm2', 'm3']
    assert len(g.js("MT.save.value.museum")) == 5
    g.path((-2, -3), (-1, 8), (2.2, 19))
    g.act('v_ouvrir:retour', 1.6)
    g.until("MT.where.value === 'biblio' && !!MT.play.dial.value", 30)
    g.talk()
    g.shot('retour')
    return g


def anachronismes(b, U):
    """Les cinq objets hors de leur temps : repérés de près, vus à la Lentille, rangés dans la frise et le musée."""
    g = Game(b, U, out=OUT).newcomer().giza(mission='libre', step=0, done=['m1', 'm2', 'm3'], pos=[-3, 1.4, -3])
    g.run(2)
    for id, pts in [
        ('a_piece', [(-14, 0.4), (-14.6, 2.6)]),
        ('a_mais', [(-24, 0.4), (-25.6, -2.4)]),
        ('a_roue', [(-22, 1), (-22.6, 8)]),
        ('a_dromadaire', [(-22, 1.4), (-40, 1.6), (-47.6, 13.6)]),
        ('a_fer', [(-40, 1.6), (-31, -3), (-28.6, -9.8), (-27, -15), (-28, -21), (-38, -21.4), (-40.4, -25)]),
    ]:
        g.path(*pts)
        g.run(0.8)
        assert g.js('MT.play.lensAlert.value'), '%s : la Lentille doit prévenir' % id
        _look(g, id, [])
        g.tap('Renvoyer chez lui', 3)
        assert id in g.js('MT.save.value.ana'), id
    g.js("MT.play.open('frise')")
    g.run(0.6)
    assert g.p.locator('.frisev li.su').count() == 5
    g.js("MT.play.closeAll(); MT.play.open('musee'); void 0;")
    g.run(0.6)
    g.load(1.2)
    assert g.p.locator('.grille button').count() == 5
    who = g.p.locator('.page').inner_text()
    assert all(n in who for n in ('Khéops', 'Hémiounou', 'Ânkhhaf')), 'les biographies de ceux qui ont existé'
    g.shot('musee', draw=False)
    g.tap('Pièce d\u2019or', 1)
    g.shot('objet')
    assert '360' in g.p.locator('.vue').inner_text()
    return g


def phrases(b, U):
    """Après les missions : cinq idées reçues, chacune réfutée par ce que montre la Lentille."""
    g = Game(b, U, out=OUT).newcomer().giza(mission='libre', step=0, done=['m1', 'm2', 'm3'], pos=[-14, 1.4, 1])
    g.run(2.4)
    assert 'Cinq phrases fausses' in g.p.locator('.lieu').inner_text()
    done = lambda: sum(k.startswith('e:') for k in g.js('Object.keys(MT.save.value.worlds.egypte.flags)'))
    _look(g, 'toura', [])
    typo = lambda k, i: FAUX[i][k]['fr'].replace("'", '\u2019')
    assert typo('f', 0) in g.p.locator('.fiche').inner_text(), 'la phrase reste sous les yeux'
    g.tap('Voilà la preuve', 0.4)
    assert 'ne contredit pas' in g.p.locator('.annonces').inner_text() and done() == 0
    g.tap_css('.lent > .rondb', after=0.4)
    for i, (id, pts) in enumerate(
        [
            ('four', [(-22, 1.2), (-40, 1.6)]),
            ('barge', [(-22, 1.2), (-3, -2)]),
            ('toura', [(0.4, -3)]),
            ('tailleurs', [(-3, -2), (-14, 0.4), (-31, -3), (-28.6, -9.8), (-27, -15), (-28, -21), (-36.4, -29.6)]),
            ('rampe_pyr', []),
        ]
    ):
        far = g.js(
            "(() => { const s = MT.dir.giza, w = s.guide(), R = s.space.route(s.me.position, w), e = R.at(-1) ?? [s.me.position.x, s.me.position.z]; return Math.hypot(e[0] - w.x, e[1] - w.z); })()"
        )
        assert far < 3.2, 'phrase %d : la lueur mène à %.1f m du but' % (i + 1, far)
        _look(g, id, pts, FAUX[i]['hit'])  # un tailleur de pierre prouve autant que son atelier
        g.tap('Voilà la preuve', 1)
        assert g.js('MT.play.game.value?.n') == 'rature', g.state()
        t = g.p.locator('.rature').inner_text()
        assert typo('f', i) in t and typo('v', i) in t, t
        if i == 1:
            time.sleep(2.4)  # la craie finit son trait
            g.shot('rature')
        g.tap_css('.rature .b', after=1.2)
        assert done() == i + 1 and g.know(FAUX[i]['id']) == 2, (i, g.state())
        if i == 2:  # on ferme le jeu au milieu : l'enquête reprend à la quatrième phrase
            pos = g.pos()
            g.js('MT.dir.leaveGiza(); void 0;')
            g.giza()
            g.run(2)
            assert typo('f', 3) in g.js('MT.play.goal.value.text'), g.state()
    g.run(1.5)
    assert 'est juste' in g.p.locator('.lieu').inner_text()
    g.run(7)
    assert 'est ouverte' in g.js('MT.play.goal.value.text') and not g.js('MT.play.claim.value')
    return g


def reprise(b, U):
    """Fermer le jeu à n'importe quelle étape : on la retrouve, avec son objectif et une direction à suivre."""
    g = Game(b, U, out=OUT).newcomer()
    n = {'m1': 11, 'm2': 6, 'm3': 9}
    done = []
    for m, k in n.items():
        for i in range(k):
            fl = (
                {'relie': 1, **{'i:' + c: 1 for c in CLUES}}
                if m == 'm1' and i > 2
                else (
                    {'i:' + c: 1 for c in CLUES}
                    if m == 'm1' and i == 2
                    else {'g:lin': 2} if m == 'm3' and i == 4 else {}
                )
            )
            g.giza(mission=m, step=i, done=list(done), flags=fl, pos=[-3, 1.4, -4])
            g.until("!!MT.play.goal.value || MT.save.value.worlds.egypte.mission !== '%s'" % m, 12)
            g.run(0.5)
            s = g.step()
            assert s == (m, i), '%s étape %d devient %s' % (m, i, s)
            w = g.js(
                "(() => { const s = MT.dir.giza, v = typeof s.guide === 'function' ? s.guide() : s.guide; s.showWay(); return v && [v.x, v.y, v.z]; })()"
            )
            assert w and all(math.isfinite(v) for v in w), (m, i, w)
            far = g.js(
                "((w) => { const s = MT.dir.giza, R = s.space.route(s.me.position, { x: w[0], z: w[2] }), e = R.at(-1) ?? [s.me.position.x, s.me.position.z]; return Math.hypot(e[0] - w[0], e[1] - w[2]); })",
                w,
            )
            assert far < 3.2, '%s étape %d : le but est hors d\u2019atteinte, à %.1f m' % (m, i, far)
            g.run(1)
            g.js("MT.play.closeAll(); void 0;")
            g.js("MT.dir.leaveGiza(); void 0;")
            assert not g.errors, (m, i, g.errors)
        done.append(m)
    return g


def installation(b, U):
    """Sur un iPhone : la page propose de s'installer et nomme les mots du téléphone ; la version installée ne le propose plus."""
    ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 %s'
    g = Game(b, U, w=402, h=874, out=OUT, ua=ua % 'Safari/604.1')
    g.run(1)
    names = [x.inner_text() for x in g.p.locator('.seuil .pile .b').all()]
    assert names == ['Installer sur l\u2019iPhone', 'Commencer'], names
    g.shot('titre-iphone')
    g.tap('Installer sur l\u2019iPhone', 0.6)
    page = g.p.locator('.page').inner_text()
    for w in ('trois points', 'Partager', 'Sur l\u2019écran d\u2019accueil', 'Ajouter'):
        assert w in page, w
    assert 'Ouvre cette page dans Safari' not in page
    g.shot('etapes-iphone')
    g.close()
    g = Game(b, U, w=402, h=874, out=OUT, ua=(ua % 'Safari/604.1').replace('Version/26.2', 'CriOS/143.0'))
    g.tap('Installer sur l\u2019iPhone', 0.6)
    assert 'Ouvre cette page dans Safari' in g.p.locator('.page').inner_text(), 'dans Chrome, il faut passer par Safari'
    g.close()
    g = Game(
        b,
        U,
        w=402,
        h=874,
        out=OUT,
        ua=ua % 'Safari/604.1',
        init="Object.defineProperty(navigator, 'standalone', { get: () => true })",
    )
    names = [x.inner_text() for x in g.p.locator('.seuil .pile .b').all()]
    assert names == ['Commencer'], names
    return g


def sauvegarde(b, U):
    """La progression survit au rechargement, se copie dans un fichier, se reprend, et chaque voyageur garde la sienne."""
    g = Game(b, U, out=OUT).newcomer('Lina').giza(mission='m1', step=1, pos=[-33.4, 2.6, -8.4])
    g.js("MT.play.learn('traineau', 1); void 0;")
    g.run(6)
    g.open()
    g.run(0.8)
    g.tap('Reprendre le voyage', 1.8)
    g.load(0.5)
    g.until("MT.where.value === 'gizeh' && !MT.play.door.value", 30)
    g.run(1)
    assert g.step() == ('m1', 1) and g.know('traineau') == 1
    p = g.pos()
    assert math.dist(p, (-33.4, -8.4)) < 3, p
    g.js("MT.play.open('reglages')")
    g.run(0.5)
    with g.p.expect_download() as d:
        g.js("(() => { navigator.canShare = undefined; })()")
        g.p.locator('.lig', has_text='Copier ma sauvegarde').tap()
        g.run(0.3)
    f = os.path.join(OUT, 'sauvegarde.json')
    d.value.save_as(f)
    o = json.load(open(f))
    assert o['app'] == 'mindtravel' and o['save']['name'] == 'Lina'
    g.p.locator('input[type=file]').set_input_files(f)
    g.load(0.6)
    g.run(1.5)
    g.until("MT.where.value === 'titre'", 20)
    assert (
        g.js(
            "MT.play && JSON.parse(localStorage.getItem('mindtravel.v1')).saves && Object.keys(JSON.parse(localStorage.getItem('mindtravel.v1')).saves).length"
        )
        == 2
    )
    open(f, 'w').write('{"rien":1}')
    g.js("MT.play.open('reglages')")
    g.run(0.5)
    g.p.locator('input[type=file]').set_input_files(f)
    g.load(0.4)
    assert g.p.get_by_text('pas une sauvegarde').count(), 'un mauvais fichier doit être refusé'
    g.js("MT.play.closeAll(); void 0;")
    g.run(0.3)
    g.js("localStorage.removeItem('mindtravel.v1')")
    g.open()
    g.run(0.8)
    assert g.js("MT.save.value?.name") == 'Lina', 'la copie de secours doit rendre la partie'
    g.tap('Voyageurs', 0.5)
    g.p.locator('.lig .rondb').first.tap()
    g.run(0.2)
    g.tap('Oui', 0.3)
    assert g.js("Object.keys(JSON.parse(localStorage.getItem('mindtravel.v1')).saves).length") == 1
    return g


def horsligne(b, U):
    """Une fois chargé, le jeu s'ouvre et se joue sans réseau."""
    site = serve()
    U = 'http://127.0.0.1:%d/' % site.server_port
    g = Game(b, U, out=OUT, clock=False, sw='allow')
    g.until("MT.offline.value === 'oui'", 40, 0.5)
    site.shutdown()
    site.server_close()  # le site n'existe plus : tout doit venir de la copie gardée par le navigateur
    assert g.js(
        "(async () => { try { await fetch('rien-de-tel?' + Date.now()); return false; } catch { return true; } })()"
    )
    g.errors.clear()
    g.open()
    assert g.js("navigator.serviceWorker.controller !== null")
    g.errors.clear()
    g.p.locator('.seuil .b').first.tap()
    time.sleep(1.5)
    g.tap_css('.passer')
    g.until("MT.where.value === 'creer'", 60)
    g.js("(([n, l]) => MT.cmd.create(n, l, 0, 'sacoche'))", ['Ben', LOOK])
    g.until("!!MT.play.dial.value", 40)
    time.sleep(1)
    assert g.js("MT.dir.lib.B.total") > 1000
    g.js(
        "(async () => { while (MT.play.dial.value) { MT.play.dial.value.pick(0); await new Promise((r) => setTimeout(r, 60)); } MT.cmd.travel('egypte'); })()"
    )
    g.until("MT.where.value === 'gizeh'", 90)
    time.sleep(1)
    return g


def langues(b, U):
    """Tout le jeu en anglais : aucune clé manquante, aucun mot français oublié dans l'interface."""
    g = Game(b, U, out=OUT, lang='en-GB')
    assert g.p.get_by_role('button', name='Begin').count()
    g.p.locator('.seg button', has_text='Français').tap()
    g.run(0.2)
    assert g.p.get_by_role('button', name='Commencer').count()
    g.p.locator('.seg button', has_text='English').tap()
    g.run(0.2)
    g.newcomer('Ann').giza(mission='m1', step=1, pos=[-33.4, 2.6, -8.4])
    g.run(2)
    g.js(
        "(() => { const s = structuredClone(MT.save.value); for (const k of Object.keys(MT.play.FACTS)) s.know[k] = { s: 2, at: 1, seen: 1 }; s.museum = Object.keys(MT.play.ITEMS); s.bag = ['rame', 'lin2']; for (const k of ['kai', 'merer', 'dedi']) s.seen['p:' + k] = 1; MT.save.value = s; })()"
    )
    ui = json.load(open(os.path.join(ROOT, 'content', 'ui.json')))
    fr = {v['fr'] for v in ui.values() if len(v['fr']) > 9 and v['fr'] != v['en'] and '{' not in v['fr']}
    txt = ''
    for n, a in [
        ('carnet', None),
        ('savoirs', None),
        ('sac', None),
        ('musee', None),
        ('ciel', None),
        ('carte', None),
        ('frise', None),
        ('labo', None),
        ('reglages', None),
        ('installer', None),
        ('credits', None),
        ('profils', None),
        ('relier', None),
    ] + [('savoir', k) for k in g.js('Object.keys(MT.play.FACTS)')]:
        g.js("(([n, a]) => { MT.play.screen.value = [{ n, arg: a ?? undefined }]; })", [n, a])
        g.run(0.4)
        txt += '\n' + g.p.locator('#ui').inner_text()
    txt = txt.replace('\u2019', "'").replace('\u202f', ' ')
    left = [f for f in fr if f in txt]
    assert not left, left
    assert 'undefined' not in txt and 'NaN' not in txt
    return g


def clavier(b, U):
    """Sur un ordinateur : marcher, agir, ouvrir le carnet et la Lentille sans la souris."""
    g = Game(b, U, w=1280, h=800, out=OUT, touch=False)
    g.p.locator('.seuil .b').first.click()
    g.run(1)
    g.p.locator('.passer').click(force=True)
    g.until("MT.where.value === 'creer'", 40)
    g.js("(([n, l]) => MT.cmd.create(n, l, 0, 'sacoche'))", ['Ben', LOOK])
    g.until("MT.where.value === 'biblio' && !!MT.play.dial.value", 20)
    while g.js("!!MT.play.dial.value"):
        g.js("MT.play.dial.value.pick(0)")
        g.run(0.2)
    g.giza(mission='m1', step=0, pos=[-28, 2.4, -6])
    g.run(6)
    a = g.pos()
    g.p.keyboard.down('ArrowUp')
    g.run(1)
    g.p.keyboard.up('ArrowUp')
    g.run(0.4)
    assert math.dist(a, g.pos()) > 1, 'les flèches font marcher'
    key = lambda k: (g.p.keyboard.press(k), g.run(0.5))
    key('c')
    assert g.js("MT.play.top.value?.n") == 'carnet'
    key('Escape')
    assert not g.js("!!MT.play.top.value")
    key('l')
    assert g.js("!!MT.play.lens.value"), 'L ouvre la Lentille'
    key('Escape')
    assert not g.js("!!MT.play.lens.value")
    g.path((-31, -5), (-33.7, -9.3))
    key('e')
    g.until("!!MT.play.dial.value", 4)  # E parle à la personne la plus proche
    g.shot('ordinateur')
    return g


def simplifiees(b, U):
    """Commandes simplifiées : toucher le sol pour marcher, toucher quelqu'un pour lui parler."""
    g = (
        Game(b, U, out=OUT, settings={'simple': True, 'lang': 'fr'})
        .newcomer()
        .giza(mission='m1', step=0, pos=[-28, 2.4, -6])
    )
    g.run(6)
    assert not g.p.locator('.manche').count(), 'pas de joystick dans ce mode'
    a = g.pos()
    W, H = g.js('[innerWidth, innerHeight]')
    g.p.touchscreen.tap(W * 0.5, H * 0.62)
    g.run(2.5)
    assert math.dist(a, g.pos()) > 0.8, 'toucher le sol fait marcher'
    g.js(
        "(() => { const s = MT.dir.giza, k = s.npc.kai.p.position, m = s.me.position; s.warp(-30.5, -6.4, Math.atan2(k.x + 30.5, k.z + 6.4)); })()"
    )
    g.run(0.8)
    q = g.js(
        "(() => { const s = MT.dir.giza, v = s.npc.kai.p.position.clone(); v.y += 1.78; s.screen(v, v); return [v.x, v.y, v.z]; })()"
    )
    assert q[2] < 1
    g.p.touchscreen.tap(q[0], q[1])
    g.until("!!MT.play.dial.value", 15)
    g.talk()
    return g


# La carte : chaque nom est entier à l'écran, sauf le Japon qui attend plus à l'est, et aucun n'en couvre un autre.
MAP = """() => {
  const P = [...document.querySelectorAll('.cartev .pt')].filter((e) => !e.classList.contains('v-japon')),
    R = P.map((e) => e.querySelector('b').getBoundingClientRect()), I = P.map((e) => e.querySelector('i').getBoundingClientRect()), bad = [],
    hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  P.forEach((e, i) => {
    if (R[i].left < 0 || R[i].right > innerWidth) bad.push('nom coupé : ' + e.innerText);
    P.forEach((o, j) => { if (j > i && hit(R[i], R[j])) bad.push(e.innerText + ' sur ' + o.innerText); if (j !== i && hit(R[i], I[j])) bad.push(e.innerText + ' sur le point de ' + o.innerText); });
  });
  return bad;
}"""


def ecrans(b, U):
    """Toutes les pages, en cinq tailles : rien ne dépasse, tout se touche du pouce, tout se lit."""
    P = [
        ('carnet', None),
        ('savoirs', None),
        ('savoir', 'rampes'),
        ('sac', None),
        ('musee', None),
        ('ciel', None),
        ('carte', None),
        ('frise', None),
        ('labo', None),
        ('reglages', None),
        ('installer', None),
        ('credits', None),
        ('relier', None),
        ('objet', 'traineau'),
    ]
    G = [
        ('forces', '{ end() {} }'),
        ('graver', '{ end() {} }'),
        ('lire', "{ signs: ['kh', 'w', 'f', 'w'], flip: true, before: 'crown', end() {} }"),
        ('troc', "{ who: 'nofret', bag: { pain: 6, biere: 2, poisson: 1 }, seen: ['lin'], save() {}, end() {} }"),
        (
            'nil',
            "{ sail: false, msg: '', left: 0, to: 'toura', toggle() {}, quit() {}, ask: { sign: 'sail', pick() {} } }",
        ),
        ('halage', "{ w: 4.6, v: 1, at: .4, msg: 'hal_1', on() {}, quit() {} }"),
        ('charge', "{ n: 6, free: .4, heel: 0, trim: 0, msg: 'ch_ok', ok: true, lab: false, end() {} }"),
        ('levier', "{ d: 1.1, men: 9, rise: .5, p: 0, msg: 'lev_1', done: true, free: false, quit() {} }"),
        (
            'rature',
            "{ f: '%s', v: '%s', c: 'hypothese', n: 2, m: 5, end() {} }" % tuple(FAUX[1][k]['fr'] for k in 'fv'),
        ),
    ]
    goals = [(k, None) for k in UI if k.startswith('o_') and k != 'o_faux'] + [('o_faux', q['f']['fr']) for q in FAUX]
    CHECK = """() => { const W = innerWidth, H = innerHeight, bad = []; const scroll = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p); if (/(auto|scroll)/.test(c.overflowX) || /(auto|scroll)/.test(c.overflowY)) return p; } return null; };
      for (const e of document.querySelectorAll('#ui *')) { const c = getComputedStyle(e); if (c.visibility === 'hidden' || +c.opacity === 0 || !e.getClientRects().length || e.closest('.hud, .voile, .noir, .porte, [aria-hidden=true], .cache, .annonces')) continue; const r = e.getBoundingClientRect(), own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()), s = scroll(e), t = String(e.innerText || e.getAttribute('aria-label') || e.getAttribute('class') || e.tagName).slice(0, 40);
        if (own && (r.left < -1 || r.right > W + 1) && !(s && s.scrollWidth > s.clientWidth + 1 && s.matches('.natte, .reserve, .cartev, .opts'))) bad.push('dépasse : ' + t + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); if (own && parseFloat(c.fontSize) < 13) bad.push('texte trop petit : ' + t + ' ' + c.fontSize); if (own && !s && (r.top < -1 || r.bottom > H + 1)) bad.push('hors écran : ' + t);
        if (/^(BUTTON|INPUT)$/.test(e.tagName) && !e.disabled && e.type !== 'file') { const w = Math.max(r.width, e.closest('label')?.getBoundingClientRect().width ?? 0), h = Math.max(r.height, e.closest('label')?.getBoundingClientRect().height ?? 0); if (w < 42 || h < 42) bad.push('cible trop petite : ' + t + ' ' + Math.round(w) + 'x' + Math.round(h)); } } return [...new Set(bad)]; }"""
    fails = []
    for w, h, k in [(320, 568, 1.15), (375, 667, 1), (393, 852, 1.32), (852, 393, 1), (820, 1180, 1)]:
        g = Game(b, U, w=w, h=h, out=OUT, settings={'text': k, 'lang': 'fr'})
        bad = g.p.evaluate(CHECK)
        fails += ['%dx%d titre : %s' % (w, h, x) for x in bad]
        g.newcomer('Maximilienne').giza(mission='m1', step=1, pos=[-33.4, 2.6, -8.4])
        g.js(
            "(() => { const s = structuredClone(MT.save.value); for (const k of Object.keys(MT.play.FACTS)) s.know[k] = { s: 2, at: 1, seen: 1 }; s.museum = ['traineau', 'cartouche', 'a_piece']; s.bag = ['rame']; MT.save.value = s; })()"
        )
        g.run(0.5)
        for n, a in P:
            g.js("(([n, a]) => { MT.play.screen.value = [{ n, arg: a ?? undefined }]; })", [n, a])
            g.run(0.6)
            fails += ['%dx%d %s : %s' % (w, h, n, x) for x in g.p.evaluate(CHECK)]
        g.js("MT.play.closeAll(); void 0;")
        g.run(0.3)
        for n, s in G:
            g.js("MT.play.game.value = { n: '%s', s: %s }; void 0;" % (n, s))
            g.run(0.4)
            fails += ['%dx%d %s : %s' % (w, h, n, x) for x in g.p.evaluate(CHECK)]
        g.js("MT.play.game.value = null; MT.play.open('carte'); void 0;")
        g.run(0.3)
        end = time.time() + 6  # la carte glisse du Japon à l'Égypte, au rythme du navigateur
        while g.p.evaluate(MAP) and time.time() < end:
            time.sleep(0.25)
        fails += ['%dx%d carte : %s' % (w, h, x) for x in g.p.evaluate(MAP)]
        g.js('MT.play.closeAll(); void 0;')
        for n, q in goals:  # une annonce ne cache jamais l'objectif
            g.js(
                "(([k, p]) => { MT.play.setGoal(k, { n: 3, p }); MT.play.announce('ok', 'Le frottement', 'Nouvelle étoile'); })",
                [n, q],
            )
            g.run(0.1)
            over = g.js(
                "(() => { const [a, b] = ['.but span', '.annonces'].map((q) => document.querySelector(q).getBoundingClientRect()); return a.bottom > b.top + 1 && a.right > b.left ? Math.round(a.bottom - b.top) : 0; })()"
            )
            fails += ['%dx%d %s : l\u2019annonce cache l\u2019objectif de %d px' % (w, h, n, over)] if over else []
        assert not g.errors, g.errors
        g.close()
    assert not fails, '\n'.join(fails[:40])
    return g


def contexte(b, U):
    """Le téléphone reprend la mémoire graphique : s'il la rend, l'image est la même ; sinon, le jeu se relance seul au même endroit."""
    g = Game(b, U, out=OUT).newcomer().giza(mission='m1', step=1, pos=[-33.4, 2.6, -8.4])
    g.run(2)
    see = lambda: g.js(
        "(() => { const e = MT.dir.g, c = document.createElement('canvas'); c.width = c.height = 24; e._draw(); const x = c.getContext('2d'); x.drawImage(e.canvas, 0, 0, 24, 24); return [...x.getImageData(0, 0, 24, 24).data]; })()"
    )
    a = see()
    assert max(a[0::4]) - min(a[0::4]) > 40, 'l\u2019image doit avoir du relief'
    g.js(
        "(() => { window.PERTE = MT.dir.g.r.getContext().getExtension('WEBGL_lose_context'); PERTE.loseContext(); MT.dir.g._draw(); })()"  # une image demandée pendant la perte
    )
    time.sleep(0.5)
    assert g.js('MT.dir.g.lost'), 'la perte est vue'
    g.js("PERTE.restoreContext(); void 0;")
    time.sleep(1)
    assert not g.js('MT.dir.g.lost'), 'le retour est vu'
    g.errors = [e for e in g.errors if 'Context Lost' not in e]
    c = see()
    d = sum(abs(x - y) for x, y in zip(a, c)) / len(a)
    assert d < 4, 'image différente après le retour : écart moyen %.1f' % d
    g.js("MT.dir.g.r.getContext().getExtension('WEBGL_lose_context').loseContext(); window.AVANT = 1; void 0;")
    time.sleep(0.5)
    g.run(3)
    assert g.js('window.AVANT && MT.dir.g.lost'), 'le jeu laisse sa chance au téléphone'
    g.run(1.5)
    g.reborn()
    g.until("MT.where.value === 'gizeh' && !MT.play.door.value", 60)
    g.run(1)
    assert g.js('MT.dir.g.light && !MT.dir.g.r.getContext().getContextAttributes().antialias'), 'relance allégée'
    assert g.step() == ('m1', 1) and 'reprend à ton dernier pas' in g.p.locator('.annonces').inner_text(), g.state()
    c = see()
    assert max(c[0::4]) - min(c[0::4]) > 40, 'l\u2019image est revenue'
    g.errors = [e for e in g.errors if 'Context Lost' not in e]
    return g


def panne(b, U):
    """Le jeu ne peut pas démarrer, ou la 3D s'arrête sans cesse : un écran entier le dit et propose de relancer."""

    def page(lang='fr-FR', init='', sans=None):
        p = b.new_context(viewport={'width': 393, 'height': 852}, locale=lang, service_workers='block').new_page()
        p.add_init_script(init)
        if sans:
            p.route('**/' + sans, lambda r: r.abort())
        p.goto(U)
        return p, p.locator('#panne')

    def shown(p, e):
        e.wait_for(state='visible', timeout=30000)
        assert p.evaluate(
            "() => [0.1, 0.5, 0.9].every((y) => document.elementFromPoint(innerWidth / 2, innerHeight * y).closest('#panne'))"
        ), 'autre chose reste visible'
        return e.inner_text().replace('\u2019', "'")

    def title(p):
        end = time.time() + 60
        while not p.evaluate("() => !!globalThis.MT && MT.where.value === 'titre'"):
            assert time.time() < end, 'le jeu ne repart pas'
            time.sleep(0.2)

    sans_3d = "if (!sessionStorage.getItem('repare')) HTMLCanvasElement.prototype.getContext = () => null;"
    for lang, text, again in (
        ('en-GB', 'The game could not start', 'Restart the game'),
        ('fr-FR', "Le jeu n'a pas pu démarrer", 'Relancer le jeu'),
    ):
        p, e = page(lang, sans_3d)
        s = shown(p, e)
        assert text in s and again in s and 'WebGL' in s, s
    p.screenshot(path=os.path.join(OUT, 'panne.png'))
    p.evaluate("() => sessionStorage.setItem('repare', '1')")
    e.get_by_role('button').click()
    time.sleep(1)
    title(p)
    assert e.is_hidden(), 'le jeu est reparti'
    # quatrième arrêt de suite : le jeu cesse de se relancer seul
    p, e = page(
        init="sessionStorage.setItem('mindtravel.relance', JSON.stringify({ n: 3, t: Date.now(), go: false }));"
    )
    title(p)
    p.evaluate('() => MT.dir.g.stuck()')
    s = shown(p, e)
    assert "s'arrête sans cesse" in s and 'Relancer le jeu' in s, s
    # le programme du jeu n'arrive pas : la page parle dans les deux langues
    p, e = page(sans='app.js')
    s = shown(p, e)
    assert "n'a pas pu démarrer" in s and 'could not start' in s and 'Relancer' in s, s


def sons(b, U):
    """Chaque bruit et chaque musique, rendus hors temps réel : ni silence, ni saturation, des niveaux proches."""
    g = Game(b, U, out=OUT, clock=False)
    R = g.js(
        """(async () => { const A = MT.audio, out = { S: {}, M: {} }, lv = (L) => { let p = 0, e = 0, n = 0; for (const d of L) for (const v of d) { if (!Number.isFinite(v)) return { bad: true }; p = Math.max(p, Math.abs(v)); e += v * v; n++; } return { p, r: 10 * Math.log10(e / n + 1e-12) }; };
      const off = () => { const c = new OfflineAudioContext(2, 44100 * 26, 44100); Object.defineProperty(c, 'state', { get: () => 'running' }); return c; }; let c = off(); A.setup(c, c.destination); for (const [k, f] of [...Object.entries(A.S), ...Object.entries(A.AMB)]) out.S[k] = { ...lv([f().getChannelData(0)]), s: f().duration };
      for (const n of ['biblio', 'gizeh', 'nil', 'halage', 'calme']) { c = off(); A.setup(c, c.destination); A.volumes(); A.setTune(n); for (let t = 0.3; t < 25; t += 1) void c.suspend(t).then(() => { A.schedule(); void c.resume(); }); A.schedule(); const b = await c.startRendering(); out.M[n] = lv([b.getChannelData(0), b.getChannelData(1)]); } return out; })()"""
    )
    quiet = [k for k, v in R['S'].items() if v.get('bad') or v['p'] < 0.05 or v['p'] > 1]
    assert not quiet, quiet
    print('   ' + ' ; '.join('%s %.0f dB, crête %.2f' % (k, v['r'], v['p']) for k, v in R['M'].items()))
    M = R['M'].values()
    assert all(not v.get('bad') and v['p'] < 1 and -32 < v['r'] < -14 for v in M), R['M']
    return g


def budgets(b, U):
    """Poids, triangles et appels de dessin : ce qu'un téléphone de cinq ans tient sans chauffer."""
    D = DIST
    size = sum(os.path.getsize(os.path.join(r, f)) for r, _, F in os.walk(D) for f in F) / 1024
    js = sum(os.path.getsize(os.path.join(r, f)) for r, _, F in os.walk(D) for f in F if f.endswith('.js')) / 1024
    g = Game(b, U, out=OUT)
    g._r = lambda: g.js(
        "(() => { MT.dir.g._draw(); const i = MT.dir.g.r.info.render; return [i.calls, i.triangles]; })()"
    )
    R = {'titre': g._r()}
    g.newcomer()
    R['bibliothèque'] = g._r()
    g.giza(mission='m1', step=1, pos=[-33.4, 2.6, -8.4])
    R['traîneau'] = g._r()
    g.js("(() => { const s = MT.dir.giza; s.warp(-12, 0, -1.6); })()")
    g.run(0.6)
    R['marché'] = g._r()
    t = g.js("(() => { const g = MT.dir.g, n = 60, a = performance.now(); return n; })()")
    print(
        '   poids %d Ko, code %d Ko ;' % (size, js),
        ' ; '.join('%s %d appels %d k triangles' % (k, v[0], v[1] / 1000) for k, v in R.items()),
    )
    assert size < 4096, 'poids total %d Ko' % size
    assert js < 1200 or js > 4000, 'code %d Ko' % js
    assert all(v[0] < 150 and v[1] < 950000 for v in R.values()), R
    return g


ALL = [
    ouverture,
    bibliotheque,
    mission1,
    mission2,
    mission3,
    anachronismes,
    phrases,
    reprise,
    installation,
    sauvegarde,
    horsligne,
    langues,
    clavier,
    simplifiees,
    ecrans,
    contexte,
    panne,
    sons,
    budgets,
]
if __name__ == '__main__':
    want = sys.argv[1:]
    bad = 0
    with sync_playwright() as p:
        s = serve()
        b = browser(p)
        U = 'http://127.0.0.1:%d/' % s.server_port
        for f in ALL:
            if want and f.__name__ not in want:
                continue
            t = time.time()
            g = None
            try:
                g = f(b, U)
                e = (g.errors + g.missing) if g else []
                assert not e, '\n'.join(e[:5])
                print('ok     %-14s %5.0f s  %s' % (f.__name__, time.time() - t, f.__doc__.split('\n')[0]), flush=True)
            except Exception as x:
                bad += 1
                print('ÉCHEC  %-14s %5.0f s  %s' % (f.__name__, time.time() - t, x), flush=True)
                traceback.print_exc(limit=3)
            finally:
                for c in list(b.contexts):
                    c.close()
        b.close()
    print('%d échec(s)' % bad if bad else 'tout passe')
    sys.exit(1 if bad else 0)
