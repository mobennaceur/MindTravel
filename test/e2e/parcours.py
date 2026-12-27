"""Joue la vraie application, avec de vrais touchers : première mission au doigt, partie entière, épreuves, gestes, sauvegarde, hors ligne, écrans.
Usage : python3 test/e2e/parcours.py [nom d'essai…]     MT_BROWSER=chromium|webkit   MT_OUT=dossier des images"""

import json, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

SORTIE = os.environ.get('MT_OUT', '/tmp/essais')
os.makedirs(SORTIE, exist_ok=True)
WEBKIT = os.environ.get('MT_BROWSER', 'chromium') == 'webkit'


def garde_ok(g, quoi=''):
    assert not g.erreurs, (quoi, g.erreurs[:4])


def dehors(g):
    """Les boutons qui débordent de l'écran ou qu'un autre élément couvre."""
    g.calme()
    return g.js(
        """() => [...document.querySelectorAll('#ui button')].filter((b) => {
        if (!b.offsetParent && getComputedStyle(b).position !== 'fixed') return false;
        const voile = document.querySelector('#dessus .voile, .epreuve');
        if (voile && !document.getElementById('dessus').contains(b)) return false;
        // une fiche, ou l'étal, prend la place de la barre du bas
        if (b.closest('.bas') && document.querySelector('.fiche, .etal')) return false;
        const r = b.getBoundingClientRect(); if (!r.width) return false;
        const f = b.closest('.fil, .frise, .feuille'); if (f) { const q = f.getBoundingClientRect(); if (r.left > q.right - 8 || r.right < q.left + 8 || r.top > q.bottom - 8 || r.bottom < q.top + 8 || r.left < q.left || r.right > q.right || r.bottom > q.bottom) return f.matches('.feuille') && f.scrollHeight <= f.clientHeight + 2; }
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return true;
        const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e && (b.contains(e) || e.closest('.voile') || e.closest('.main')));
      }).map((b) => (b.dataset.a ?? b.className) + ' ' + JSON.stringify(b.getBoundingClientRect()))"""
    )


def coupe(g):
    """Les textes qui dépassent de l'écran, ou de leur bouton."""
    return g.js(
        """() => [...document.querySelectorAll('#ui b, #ui strong, #ui em, #ui p, #ui h1, #ui h2, #ui small, #ui .but > span')].filter((e) => e.offsetParent && e.textContent.trim() && !e.closest('[hidden], .licences, .frise, .fil') &&
        (() => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), b = e.closest('.c')?.getBoundingClientRect(); return q.width && (q.left < -2 || q.right > innerWidth + 2 || (b && (q.left < b.left - 1 || q.right > b.right + 1))); })()).map((e) => e.textContent.trim().slice(0, 50))"""
    )


def cases_libres(g):
    return g.js("MT.app.s.fantome ? [MT.app.s.fantome.x, MT.app.s.fantome.y, MT.app.s.fantome.ok] : null")


def tire_vers(g, x, y, n=3):
    """Fait glisser le bâtiment tenu jusqu'à cette case, comme un doigt : on le prend par le milieu."""
    f = cases_libres(g)
    a, b = g.case(f[0] + n / 2, f[1] + n / 2), g.case(x + n / 2, y + n / 2)
    g.glisse(a, b)
    g.pas(0.3)
    f = cases_libres(g)
    assert abs(f[0] - x) <= 1 and abs(f[1] - y) <= 1, ('le bâtiment suit le doigt', f, (x, y))


def entre(g):
    g.touche('[data-a=entre]')
    g.rideau()
    assert g.etat['ecran'] == 'cite'


# ---------------------------------------------------------------- essais
def premiere(b, u):
    """Première ouverture, première mission, entièrement au doigt : placer, sauver les gens, moissonner, creuser. Avec un refus et une seconde chance."""
    g = Jeu(b, u)
    assert g.js("[...document.querySelectorAll('.civ')].length") == 8
    assert g.js("[...document.querySelectorAll('.civ [data-a=entre]')].length") == 1, 'une seule civilisation est jouable'
    g.photo(SORTIE + '/1-accueil.png', False)
    # les flèches font défiler les escales, et le ciel suit
    ici = "[...document.querySelectorAll('.temps i')].findIndex((e) => e.classList.contains('ici'))"
    for n in (1, 2):
        g.touche('.fleche.d')
        g.attend('%s === %d' % (ici, n), quoi='escale suivante')
        time.sleep(0.5)
    assert g.js("getComputedStyle(document.querySelector('.fleche.g')).display") != 'none'
    for n in (1, 0):
        g.touche('.fleche.g')
        g.attend('%s === %d' % (ici, n), quoi='escale d’avant')
        time.sleep(0.5)
    entre(g)
    g.pas(3)
    g.photo(SORTIE + '/2-territoire.png')
    # le menu met le champ en avant ; ce qui n'est pas encore permis ne se choisit pas
    g.touche('[data-a=batir]')
    assert g.js("document.querySelector('.lot.voulu')?.dataset.v") == 'champ'
    assert g.js("document.querySelectorAll('.lot.ferme').length") > 6
    g.touche('.lot[data-v=champ]')
    g.pas(0.6)
    # d'abord une mauvaise place : dans le fleuve
    f = cases_libres(g)
    q = g.js('MT.app.s.cible')
    g.glisse(g.case(f[0] + 1.5, f[1] + 1.5), g.case(q['x'] + 6, q['y'] + 7))
    g.pas(0.2)
    assert not cases_libres(g)[2], 'on ne cultive pas le fleuve'
    n = len(g.etat['bats'])
    g.touche('[data-a=valide]')
    assert len(g.etat['bats']) == n, 'rien ne se pose au mauvais endroit'
    tire_vers(g, q['x'], q['y'])
    assert cases_libres(g)[2]
    g.touche('[data-a=valide]')
    assert g.etat['bats'][-1] == 'champ1' and g.etat['res']['ble'] == 10
    g.jusqua("MT.app.h.etape?.id === 'abri'", 8, 'le champ est prêt')
    g.pas(2.2)
    # la crue : trois personnes à appeler
    for i in range(3):
        e = g.js("(() => { const e = MT.app.f.l.find((e) => e.attend); return e && [e.x, e.y]; })()")
        if not e:
            break
        g.pointe(*g.case(e[0], e[1], 30))
        g.pas(0.2)
    g.jusqua("MT.app.h.etape?.id === 'terre'", 20, 'tout le monde est à l’abri')
    g.pas(3)
    g.photo(SORTIE + '/3-crue.png')
    g.jusqua('MT.app.s.signes.length > 0', 60, 'la terre noire apparaît')
    g.pas(1)
    s = g.js("(() => { MT.dessine(); const q = MT.app.s.bulles.find((q) => q.quoi === 'limon'); return [q.x, q.y]; })()")
    g.pointe(*s)
    g.pas(1.2)
    assert g.etat['voile'] and 'limon' in g.etat['savoirs']
    g.photo(SORTIE + '/4-decouverte.png')
    g.touche('[data-a=plus]')
    assert g.js("!document.querySelector('.feuille .petit').hidden")
    g.touche('[data-a=su]')
    # la moisson, en glissant
    g.jusqua("MT.app.c.bats.some((b) => b.k && b.k.every((k) => k === 4))", 60, 'le blé mûrit')
    g.pas(0.5)
    g.photo(SORTIE + '/5-moisson.png')
    a = g.js("(() => { const b = MT.app.c.bats.find((b) => b.k); return [b.x, b.y]; })()")
    ble = g.etat['res']['ble']
    g.glisse(*[g.case(a[0] + x, a[1] + y) for x, y in ((0.4, 0.5), (2.6, 0.5), (2.6, 1.5), (0.4, 1.5), (0.4, 2.5), (2.6, 2.5))], pas=8)
    assert g.etat['res']['ble'] == ble + 18, ('neuf épis coupés au doigt', g.etat['res'])
    g.pas(2)
    assert g.etat['e'] == 'haut'
    # le second champ, trop haut pour la crue
    g.touche('[data-a=batir]')
    g.touche('.lot[data-v=champ]')
    g.pas(1)
    q = g.js('MT.app.s.cible')
    tire_vers(g, q['x'], q['y'])
    g.touche('[data-a=valide]')
    g.jusqua("MT.app.h.etape?.id === 'canal'", 8)
    g.pas(1.4)
    # le canal : du fleuve au champ, d'un seul geste
    g.touche('[data-a=batir]')
    assert g.js("document.querySelector('.lot.voulu')?.dataset.v") == 'canal'
    g.touche('.lot[data-v=canal]')
    g.pas(1.2)
    r = g.js(
        """(() => { const c = MT.app.c, b = c.bats.at(-1); let m = null;
        for (let y = b.y; y < 54; y++) for (let x = b.x + 3; x < 54; x++) if (c.creusable(x, y)) { const d = Math.hypot(x - b.x - 3, y - b.y - 1.5) + Math.abs(x - b.x - 3 - (y - b.y - 1)) * 0.6; if (!m || d < m[2]) m = [x + 0.5, y + 0.5, d]; } return [m, [b.x + 3.5, b.y + 1.5]]; })()"""
    )
    g.glisse(g.case(*r[0][:2]), g.case(*r[1]), pas=60)
    assert g.etat['canaux'] > 4, 'le doigt creuse'
    g.jusqua("MT.app.c.savoirs.includes('canal')", 10, 'l’eau arrive au champ')
    g.pas(1.6)
    g.touche('[data-a=su]')
    g.pas(2)
    g.photo(SORTIE + '/6-canal.png')
    # la récolte suivante termine la mission
    for _ in range(60):
        g.js("(() => { for (const b of MT.app.c.bats) if (b.k) for (let i = 0; i < 9; i++) MT.app.c.coupe(b, i); })()")
        g.pas(3)
        if g.js("!!document.querySelector('[data-a=suite]')"):
            break
    g.photo(SORTIE + '/7-mission.png')
    g.touche('[data-a=suite]')
    g.pas(1)
    assert g.etat['m'] == 1 and g.etat['e'] == 'briqueterie'
    garde_ok(g)
    g.ferme()


def entiere(b, u):
    """Les cinq missions dans l'application : un robot bâtit, la page montre tout, on touche chaque feuille, chaque épreuve se termine."""
    g = Jeu(b, u)
    g.p.evaluate(robot())
    entre(g)
    g.js('globalThis.R = new ROBOT.Robot(3, MT.app)')
    vus, t = [], time.time()
    while not (g.etat['fini'] and not g.etat['voile'] and g.js('!MT.app.bilan')):
        assert time.time() - t < 420, ('la partie n’avance plus', g.situation(), vus[-3:])
        r = g.js(
            """() => { const A = MT.app; for (let i = 0; i < 60; i++) { if (!A.ui.voilee && !A.epreuve && i % 15 === 0) R.joue(); A.avance(1 / 30); if (A.epreuve) { A.epreuve.robot(); A.epreuve.dessine?.(); } }
          return [A.h.m + '-' + (A.h.etape?.id ?? ''), document.querySelector('#dessus .voile') ? 1 : 0]; }"""
        )
        if r[0] not in vus:
            vus.append(r[0])
        if r[1]:
            g.touche('#dessus .c.large')
    assert len(vus) > 18, vus
    assert g.js("MT.app.c.le('pyramide').e") == 8
    g.js("(() => { const A = MT.app; A.cam.va(21, 21, A.cam.zmin, 0.01); A.avance(0.1); })()")
    g.pas(1)
    g.photo(SORTIE + '/8-pyramide.png')
    garde_ok(g, vus)
    # et tout cela survit à une fermeture
    a = g.etat
    g.js('MT.app.note()')
    g.p.goto(u)
    g.attend_pret()
    entre(g)
    z = g.etat
    assert z['fini'] and z['bats'] == a['bats'] and z['savoirs'] == a['savoirs'] and z['canaux'] == a['canaux'], (a, z)
    g.ferme()


def epreuves(b, u):
    """Les épreuves au doigt : on les rate, elles se recommencent, on les réussit."""
    g = Jeu(b, u)
    entre(g)
    W, H = 402, 874
    pas = lambda s: g.js('() => { for (let i = 0; i < %d; i++) { MT.app.avance(1 / 30); MT.app.epreuve?.dessine?.(); } }' % round(s * 30))
    lance = lambda n: (g.js("MT.app.essaie('%s')" % n), pas(0.1), time.sleep(0.4))
    ouverte = lambda: g.js('!!MT.app.epreuve')
    # la pente : trop raide, elle tombe ; à bonne pente, elle tient
    lance('pente')
    L, sol = min(W * 0.84, 460), H * 0.72
    haut = lambda d: sol - 8 - __import__('math').tan(__import__('math').radians(d)) * L / 2
    for d, reste in ((66, True), (30, True), (52, False)):
        g.p.mouse.move(W / 2, sol - 60)
        g.p.mouse.down()
        pas(0.05)
        g.p.mouse.move(W / 2, haut(d), steps=6)
        pas(0.1)
        g.p.mouse.up()
        g.touche('[data-a=va]')
        pas(2)
        g.photo(SORTIE + '/9-pente-%d.png' % d, False)
        pas(3)
        assert ouverte() == reste, (d, 'degrés')
    assert g.js("MT.app.h.drap('pente')") == 52
    # le halage : sans eau, l'équipe s'épuise ; au bon rythme, elle passe
    g.js("(() => { const c = MT.app.c; c.met('pyramide', 15, 15, true).e = 1; c.res.pierre = c.res.pain = 9; })()")
    lance('halage')
    pas(14)
    assert ouverte() and g.js("MT.app.c.le('pyramide').e") == 1, 'à sec, on n’arrive pas'
    bas = False
    for i in range(400):
        if not ouverte():
            break
        # un joueur regarde le curseur : il verse en dessous du vert, il lève au-dessus
        e = g.js('MT.app.epreuve.eau()')
        if e < 0.48 and not bas:
            g.p.mouse.move(W / 2, H / 2)
            g.p.mouse.down()
            bas = True
        elif e > 0.6 and bas:
            g.p.mouse.up()
            bas = False
        pas(0.12)
    g.p.mouse.up()
    assert not ouverte() and g.js("MT.app.c.le('pyramide').e") == 2 and g.etat['res']['pierre'] == 4, 'un étage de plus, payé'
    # sa découverte s'ouvre ensuite
    pas(1.5)
    g.touche('[data-a=su]')
    # le troc : pas assez, puis assez
    g.js("(() => { const c = MT.app.c; c.met('port', ...c.cherche('port', 41, 37), true); c.hab = 20; c.res.ble = 60; c.res.pot = 9; c.savoirs.push('troc'); })()")
    lance('troc')
    assert g.js("document.querySelector('[data-a=echange]').hasAttribute('aria-disabled')")
    for i in range(9):
        g.touche('.etalage [data-v=pot]')
    for i in range(3):
        g.touche('.etalage [data-v=ble]')
    time.sleep(0.6)
    g.photo(SORTIE + '/9-troc.png', False)
    g.touche('[data-a=echange]')
    pas(0.2)
    assert not ouverte() and g.js('MT.app.c.navire.e') == 'part' and g.etat['res']['pot'] == 0, g.etat['res']
    g.jusqua("MT.app.c.navire.e === 'quai'", 30, 'le navire revient')
    assert g.etat['res']['cedre'] == 6
    # compter : les signes s'additionnent, un signe de trop se retire
    lance('compte')
    for i in range(3):
        n = int(g.js("document.querySelector('.tas b').textContent.replace(/\\D/g, '')"))
        g.touche('.signes [data-v="1"]')
        g.touche('.feuillet button')
        for v in (1000, 100, 10, 1):
            for _ in range(n // v):
                g.touche('.signes [data-v="%d"]' % v)
            n %= v
        time.sleep(1.4)
    assert not ouverte() and g.js("MT.app.h.drap('compter')") == 1
    garde_ok(g)
    for n in ('base', 'corde', 'merer'):
        lance(n)
        pas(0.5)
        g.photo(SORTIE + '/9-%s.png' % n, False)
        # la croix ramène toujours à la cité
        g.touche('[data-a=sortE]')
        pas(0.1)
        assert not ouverte() and g.js("!MT.app.ui.hudEl.hidden"), n
        lance(n)
        for _ in range(200):
            if not ouverte():
                break
            g.js('MT.app.epreuve?.robot()')
            pas(0.3)
        assert not ouverte() and g.js("MT.app.h.drap('%s')" % n) == 1, n
    garde_ok(g)
    g.ferme()


def gestes(b, u):
    """La carte sous le doigt : glisser, pincer, toucher un habitant, ouvrir, déplacer et retirer un bâtiment, chasser un hippopotame."""
    g = Jeu(b, u)
    entre(g)
    g.pas(3)
    cam = lambda: g.js('[MT.app.cam.x, MT.app.cam.y, MT.app.cam.z]')
    a = cam()
    g.glisse((300, 440), (120, 640))
    z = cam()
    assert z[0] > a[0] + 100 and z[1] < a[1] - 60, ('la carte suit le doigt', a, z)
    if not WEBKIT:
        c = g.ctx.new_cdp_session(g.p)
        t = lambda k, d: c.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [{'x': 200 - d, 'y': 450, 'id': 0}, {'x': 200 + d, 'y': 450, 'id': 1}] if k != 'touchEnd' else []})
        t('touchStart', 50)
        for d in range(55, 95, 5):
            t('touchMove', d)
        t('touchEnd', 0)
        assert cam()[2] > z[2] * 1.3, ('deux doigts agrandissent', z, cam())
    g.js("(() => { const A = MT.app; A.cam.va(30, 32, A.zoomBon, 0.01); A.avance(0.1); A.c.res.brique = 40; A.c.res.pot = 9; })()")
    e = g.js("(() => { const e = MT.app.f.l.find((e) => !e.route.length) ?? MT.app.f.l[0]; e.route = []; e.reste = 9; const p = MT.app.f.passe(31.5, 33.5); e.x = 31.5; e.y = 33.5; return [e.id, p]; })()")
    g.pointe(*g.case(31.5, 33.5, 34))
    g.pas(0.1)
    assert g.js('MT.app.f.l.find((e) => e.id === %d).bulle' % e[0]), 'l’habitant répond'
    m = g.js("(() => { const b = MT.app.c.bats[0]; return [b.x, b.y, b.id]; })()")
    g.pointe(*g.case(m[0] + 1, m[1] + 1, 40))
    g.attend("!!document.querySelector('.fiche')", quoi='la fiche de la maison')
    g.touche('[data-a=monte]')
    g.jusqua('MT.app.c.bats[0].n === 2 && MT.app.c.bats[0].c <= 0', 9, 'la maison grandit')
    g.jusqua('MT.app.c.hab === 7', 9, 'de nouveaux habitants arrivent')
    g.pointe(*g.case(m[0] + 1, m[1] + 1, 40))
    g.touche('[data-a=deplace]')
    g.pas(0.3)
    tire_vers(g, m[0] + 3, m[1] - 2, 2)
    g.touche('[data-a=valide]')
    g.pas(0.2)
    n = g.js("(() => { const b = MT.app.c.bats[0]; return [b.x, b.y]; })()")
    assert n != m[:2], 'la maison a bougé'
    g.pointe(*g.case(n[0] + 1, n[1] + 1, 40))
    g.touche('[data-a=retire]')
    g.touche('[data-a=choisi]')
    assert g.etat['bats'][0] == 'maison2', 'garder ne retire rien'
    g.touche('button[data-a=ferme]')
    # l'hippopotame : quatre touchers, il repart
    g.js("(() => { const c = MT.app.c, p = c.cherche('champ', 36, 34), b = c.met('champ', ...p, true); b.k = b.k.map(() => 3); b.g = b.g.map(() => 0.5); c.saison = 1; c.t = 12; c.allure = 0; c.attire('hippo'); MT.app.cam.va(b.x, b.y, MT.app.zoomBon, 0.01); })()")
    g.jusqua("MT.app.c.betes[0]?.e === 'reste'", 20, 'il arrive au champ')
    g.pas(3)
    assert g.js('MT.app.c.bats.at(-1).k.filter((k) => k === 1).length') > 0, 'il mange'
    for i in range(4):
        q = g.js('(() => { const q = MT.app.c.betes[0]; return [q.x, q.y]; })()')
        g.pointe(*g.case(q[0], q[1], 30))
        g.pas(0.4)
    g.jusqua('MT.app.c.betes.length === 0', 12, 'il repart')
    # la flèche verte : ce bâtiment peut grandir, et la toucher ouvre sa fiche
    g.js("(() => { const A = MT.app, c = A.c; A.h.m = 3; A.h.e = 0; A.h.attend = false; c.res.brique = 90; c.res.pot = c.res.cedre = 40; const b = c.bats[0]; A.cam.va(b.x + 1, b.y + 1, A.zoomBon, 0.01); })()")
    g.pas(1.2)
    g.js('MT.dessine()')
    q = g.js("(() => { const q = MT.app.s.bulles.find((q) => q.quoi === 'monte'); return q && [q.x, q.y]; })()")
    assert q, 'la flèche verte se montre'
    g.pointe(*q)
    g.attend("!!document.querySelector('.fiche [data-a=monte]')", quoi='sa fiche s’ouvre')
    garde_ok(g)
    g.ferme()


def garde(b, u):
    """Fermer et rouvrir : la cité est là, et les ateliers ont travaillé pendant l'absence. Une sauvegarde abîmée ne bloque rien."""
    g = Jeu(b, u)
    entre(g)
    g.js("(() => { const A = MT.app, c = A.c, m = (t, x, y) => c.met(t, ...c.cherche(t, x, y), true); m('briqueterie', 34, 27); m('champ', 36, 34); m('maison', 31, 29); c.hab = 8; c.res.brique = 17; A.h.m = 1; A.h.e = 2; A.h.attend = false; c.decouvre('brique'); A.file = []; })()")
    g.pas(6)
    g.js("(() => { const A = MT.app; A.ui.ferme(); A.note(); })()")
    a = g.etat
    t = g.js("(() => { const p = JSON.parse(localStorage.getItem('mindtravel.6.egypte')); p.t -= 3600e3; localStorage.setItem('mindtravel.6.egypte', JSON.stringify(p)); return p.t; })()")
    assert t
    # la page garde en partant : on l'en empêche, pour simuler une vraie heure d'absence
    g.js("(() => { MT.app.note = () => {}; })()")
    g.p.goto(u)
    g.attend_pret()
    assert g.js("document.querySelector('[data-a=entre] strong').textContent") == 'Continuer'
    entre(g)
    z = g.etat
    assert z['bats'] == a['bats'] and z['m'] == 1 and z['e'] == 'maisons' and z['savoirs'] == a['savoirs'], (a, z)
    assert z['voile'] and 'absence' in g.js("document.querySelector('#dessus h2').textContent"), 'ce que les ateliers ont fait'
    g.touche('#dessus .c.large')
    assert g.js("MT.app.c.le('briqueterie').stock") >= 14
    garde_ok(g)
    g.ferme()
    for s in ('{"v":1,"cite":"cassé"}', 'pas du json', '{"v":1,"t":0,"cite":"{\\"bats\\":[{\\"t\\":\\"tour\\"}]}"}'):
        g = Jeu(b, u, sauve=s)
        entre(g)
        g.pas(2)
        assert g.etat['bats'] == ['maison1'], 'une cité neuve'
        garde_ok(g, s)
        g.ferme()


def reglages(b, u):
    """Langue, sons, crédits, effacer : chaque bouton fait ce qu'il dit."""
    g = Jeu(b, u, w=375, h=667)
    g.touche('[data-a=reglages]')
    g.touche('[data-a=langue]')
    assert g.js("document.querySelector('#dessus h2').textContent") == 'Settings' and g.js('document.documentElement.lang') == 'en'
    assert not coupe(g), coupe(g)
    g.touche('[data-a=son]')
    g.touche('[data-a=musique]')
    assert g.js("JSON.parse(localStorage.getItem('mindtravel.5.reglages'))") == dict(son=False, musique=False, langue='en')
    g.touche('[data-a=credits]')
    g.touche('[data-a=licences]')
    g.attend("(document.querySelector('.licences')?.textContent.length ?? 0) > 2000", quoi='les licences s’affichent')
    g.touche('#dessus [data-a=reglages]')
    g.touche('[data-a=installe]')
    assert g.js("document.querySelectorAll('.etapes li').length") >= 2
    # toucher à côté ferme la feuille
    g.a_cote()
    g.attend("!document.querySelector('#dessus .feuille')", quoi='toucher à côté ferme')
    entre(g)
    g.pas(1)
    assert 'field' in g.js("document.querySelector('.but').textContent")
    g.touche('[data-a=civs]')
    g.rideau()
    assert g.js("document.querySelector('[data-a=entre] strong').textContent") == 'Continue'
    g.touche('[data-a=reglages]')
    g.touche('[data-a=efface]')
    g.touche('[data-a=effaceOui]')
    assert g.js("localStorage.getItem('mindtravel.6.egypte')") is None and g.js("document.querySelector('[data-a=entre] strong').textContent") == 'Play'
    garde_ok(g)
    g.ferme()


def horsligne(b, u):
    """Une fois ouvert, le jeu se rouvre et se joue sans réseau."""
    s = sert()
    v = 'http://127.0.0.1:%d/' % s.server_address[1]
    g = Jeu(b, v, sw='allow', horloge=False)
    g.attend("navigator.serviceWorker.controller?.state === 'activated'", 60, 'copie gardée')
    time.sleep(1)
    s.shutdown()
    s.server_close()
    g.erreurs.clear()
    g.p.goto(v)
    g.attend_pret()
    g.touche('[data-a=entre]')
    g.attend("MT.app.enCite && MT.app.t > 1 && document.querySelector('.rideau').hidden", 60, 'la cité vit sans réseau')
    assert g.js('MT.etat.horsLigne')
    # le navigateur demande de lui-même si le jeu a changé : sans réseau, cette seule demande échoue
    g.erreurs[:] = [e for e in g.erreurs if not e.endswith('/sw.js')]
    garde_ok(g)
    g.ferme()


CITE = """() => { const A = MT.app, c = A.c, met = (t, x, y) => { const p = c.cherche(t, x, y); if (p) return c.met(t, ...p, true); };
  for (const [t, x, y] of [['briqueterie', 36, 26], ['grenier', 25, 34], ['potier', 38, 22], ['boulangerie', 21, 37], ['port', 41, 37], ['carriere', 24, 12], ['scribes', 28, 27], ['champ', 36, 32], ['champ', 32, 36]]) met(t, x, y);
  c.met('pyramide', 15, 15, true).e = 5; c.hab = 20; for (const r in c.res) c.res[r] = 88; c.res.ble = 120; for (const r in c.total) c.total[r] = 99; A.h.m = 4; A.h.e = 3; A.h.attend = false; A.h.ouvre('canal', 'maison', 'briqueterie', 'grenier', 'potier', 'port', 'boulangerie', 'carriere', 'scribes', 'palmier', 'acacia', 'fleurs', 'lotus'); }"""


def ecrans(b, u):
    """Du petit téléphone à l'ordinateur : rien ne déborde, rien ne se couvre."""
    for n, w, h in (('petit', 320, 568), ('se', 375, 667), ('pro', 402, 874), ('max', 440, 956), ('ipad', 820, 1180), ('paysage', 874, 402), ('ordinateur', 1280, 800)):
        g = Jeu(b, u, w=w, h=h)
        d = lambda quoi: (lambda l: not l or (_ for _ in ()).throw(AssertionError((n, quoi, l))))(dehors(g) + coupe(g))
        d('accueil')
        g.photo('%s/ecran-%s-accueil.png' % (SORTIE, n), False)
        g.touche('[data-a=reglages]')
        d('réglages')
        g.touche('button[data-a=ferme]')
        entre(g)
        g.js(CITE)
        g.pas(2)
        g.js("document.querySelectorAll('.banniere, .message').forEach((e) => e.remove())")
        d('cité')
        g.photo('%s/ecran-%s-cite.png' % (SORTIE, n))
        g.touche('[data-a=batir]')
        d('étal')
        g.photo('%s/ecran-%s-etal.png' % (SORTIE, n))
        g.touche('.lot[data-v=champ]')
        g.pas(0.5)
        d('pose')
        g.touche('[data-a=annule]')
        for t in ('maison', 'champ', 'port', 'scribes'):
            g.js("(() => { MT.app.choisi = MT.app.c.le('%s'); MT.app.ui.fiche(MT.app.choisi, MT.app.c); })()" % t)
            d('fiche ' + t)
        g.touche('button[data-a=ferme]')
        g.js("MT.app.ui.decouverte('sable')")
        g.touche('[data-a=plus]')
        d('découverte')
        g.js("(() => { MT.app.ui.ferme(); MT.app.c.savoirs = ['limon', 'canal']; })()")
        g.touche('[data-a=livre]')
        d('livre')
        g.touche('button[data-a=ferme]')
        for e in ('troc', 'compte', 'pente', 'halage', 'base', 'corde', 'merer'):
            g.js("MT.app.essaie('%s')" % e)
            time.sleep(0.35)
            g.js('(() => { MT.app.avance(0.05); MT.app.epreuve.dessine?.(); })()')
            if n == 'paysage':
                # couché, le téléphone demande qu'on le redresse, et la croix reste là
                assert g.js("getComputedStyle(document.querySelector('.tourne')).display") == 'grid'
            else:
                d('épreuve ' + e)
            if n in ('petit', 'paysage'):
                g.photo('%s/ecran-%s-%s.png' % (SORTIE, n, e), False)
            g.touche('[data-a=sortE]')
        garde_ok(g, n)
        g.ferme()


def textes(b, u):
    """Chaque objectif, chaque découverte et chaque fiche tiennent sur le plus petit téléphone, dans les deux langues."""
    for langue in ('fr', 'en'):
        g = Jeu(b, u, w=320, h=568, reglages=dict(son=True, musique=True, langue=langue))
        g.p.evaluate(robot())
        entre(g)
        r = g.js(
            """() => { const o = [], A = MT.app;
            for (const m of ROBOT.MISSIONS) for (const e of m.etapes) {
              A.ui.objectif({ ...e, id: e.id + 'x' }, 0); const q = document.querySelector('.but > span').getBoundingClientRect(), d = document.querySelector('.cadran').getBoundingClientRect();
              if (q.right > innerWidth - 4 || q.height > 104 || (q.right > d.left && q.top < d.bottom)) o.push(e.id + ' ' + Math.round(q.right) + ' ' + Math.round(q.height)); }
            for (const s of ROBOT.LIVRE) { A.ui.decouverte(s); A.ui.plus(); const f = document.querySelector('.feuille'), b = document.querySelector('[data-a=su]').getBoundingClientRect(); if (f.scrollHeight > f.clientHeight + 2 && f.scrollHeight - f.clientHeight > 260) o.push(s + ' ' + f.scrollHeight); if (f.scrollWidth > f.clientWidth + 1) o.push(s + ' large'); }
            A.ui.ferme(); return o; }"""
        )
        assert not r, (langue, r)
        garde_ok(g)
        g.ferme()


def retour(b, u):
    """La puce graphique reprend le jeu : la page se relance seule et la cité est là."""
    g = Jeu(b, u, horloge=False)
    g.touche('[data-a=entre]')
    g.attend("MT.app.enCite && document.querySelector('.rideau').hidden && MT.app.t > 1", 30)
    g.js("(() => { const c = MT.app.c; c.pose('champ', ...c.cherche('champ', 36, 34)); })()")
    time.sleep(0.5)
    # un terrain arrivé noir sur la carte graphique (vu sur iOS 27) : le jeu s'en aperçoit et le renvoie
    g.js("""(() => { const v = MT.vue, gl = v.gl; for (const k of ['sec', 'vert']) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, v.tex[k]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); }
      MT.app.dessine(); MT.noir = v.noir(); MT.app.controles = [0]; })()""")
    assert g.js('MT.noir'), 'le terrain est bien noirci pour l’essai'
    g.attend("(() => { MT.app.dessine(); return !MT.vue.noir(); })()", 20, 'le terrain revient')
    g.js("(() => { MT.temoin = 1; MT.vue.gl.getExtension('WEBGL_lose_context').loseContext(); })()")
    g.attend('!globalThis.MT?.temoin && !!globalThis.MT', 40, 'la page se relance')
    g.touche('[data-a=entre]')
    g.attend("MT.app.enCite", 30)
    assert 'champ1' in g.etat['bats'], g.etat['bats']
    g.erreurs[:] = [e for e in g.erreurs if 'CONTEXT_LOST' not in e and 'context lost' not in e.lower()]
    garde_ok(g)
    g.ferme()


ESSAIS = [premiere, entiere, epreuves, gestes, garde, reglages, horsligne, ecrans, textes, retour]
if __name__ == '__main__':
    veut = sys.argv[1:]
    s = sert()
    u = 'http://127.0.0.1:%d/' % s.server_address[1]
    rate = []
    with sync_playwright() as p:
        for f in ESSAIS:
            if veut and f.__name__ not in veut:
                continue
            nav, t = navigateur(p), time.time()
            try:
                f(nav, u)
                print('ok   %-10s %5.1f s' % (f.__name__, time.time() - t), flush=True)
            except Exception as e:
                rate.append(f.__name__)
                print('RATÉ %-10s %s : %s' % (f.__name__, type(e).__name__, str(e)[:1500]), flush=True)
                try:
                    for c in nav.contexts:
                        for q in c.pages:
                            q.screenshot(path='%s/rate-%s.png' % (SORTIE, f.__name__))
                except Exception:
                    pass
            nav.close()
    print('Tout passe.' if not rate else 'Ratés : ' + ', '.join(rate))
    sys.exit(bool(rate))
