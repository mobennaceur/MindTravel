"""Joue la vraie application, avec de vrais touchers : première ouverture, sept niveaux, défaite, héros, réglages, retour, hors ligne, écrans.
Usage : python3 test/e2e/parcours.py [nom d'essai…]     MT_BROWSER=chromium|webkit   MT_OUT=dossier des images"""

import json, math, os, re, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

SORTIE = os.environ.get('MT_OUT', '/tmp/essais')
os.makedirs(SORTIE, exist_ok=True)
WEBKIT = os.environ.get('MT_BROWSER', 'chromium') == 'webkit'
ROBOT = open(os.path.join(RACINE, 'test', 'robot.js')).read()
NEUF = None
DEBUT = dict(tesselles=0, rangs=dict(zaya=1, himil=0, modeste=0), choisi='zaya', niveaux=[None] * 7, vus=['debut', 'appris', 'coup'])


def sauve(finis=0, **k):
    s = json.loads(json.dumps(DEBUT))
    for i in range(finis):
        s['niveaux'][i] = dict(e=[True, i % 2 == 0, i % 3 == 0], part=0.8, t=70)
    s.update(k)
    return s


def garde_ok(g, quoi=''):
    assert not g.erreurs, (quoi, g.erreurs[:4])


def dehors(g):
    """Les boutons qui débordent de l'écran ou qu'un autre élément couvre."""
    g.calme()
    return g.js(
        """() => [...document.querySelectorAll('#ui button[data-a]')].filter((b) => {
        if (b.classList.contains('fond') || b.classList.contains('touche') || b.closest('.defile') || !b.offsetParent && getComputedStyle(b).position !== 'fixed') return false;
        const r = b.getBoundingClientRect(); if (!r.width) return false;
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return true;
        const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(e && (b.contains(e) || e.closest('.voile') || e.closest('.lecon')));
      }).map((b) => b.dataset.a + ' ' + JSON.stringify(b.getBoundingClientRect()))"""
    )


def coupe(g):
    """Les textes qui dépassent de leur case."""
    return g.js(
        """() => [...document.querySelectorAll('#ui b, #ui strong, #ui em, #ui p, #ui h1, #ui h2, #ui span')].filter((e) => e.offsetParent && e.textContent.trim() && !e.closest('[hidden], #annonces, .licences') &&
        (() => { const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(); return q.width && (q.left < -2 || q.right > innerWidth + 2); })()).map((e) => e.textContent.trim().slice(0, 40))"""
    )


# ---------------------------------------------------------------- essais
def premiere(b, u):
    """Première ouverture : on joue tout de suite, le pouce dirige, le niveau s'apprend et se gagne sans lire de page."""
    g = Jeu(b, u, sauve=NEUF, horloge=False, entre=False)
    # un premier toucher ouvre le jeu et réveille le son ; rien ne part avant lui
    assert g.js("document.querySelector('#attente.pret b').textContent") == 'Touche pour jouer'
    time.sleep(0.8)
    t = g.js('[MT.app.partie.t, MT.son.etatSon()]')
    time.sleep(0.6)
    assert g.js('[MT.app.partie.t, MT.son.etatSon()]') == t and t[1] == 'aucun', ('le niveau n’attend pas', t)
    g.p.screenshot(path=SORTIE + '/00-touche-pour-jouer.jpg', type='jpeg', quality=88)
    g.entre()
    g.attend("MT.son.etatSon() === 'running'", 5, 'le premier toucher donne le son')
    g.attend('MT.app.partie.t > %f' % (t[0] + 0.1), 5, 'le niveau part')
    g.js('MT.main = true')
    g.horloge = True
    assert g.js("document.getElementById('ui').textContent.length") < 80, 'trop de texte au premier écran'
    g.pas(230)
    p = g.partie
    assert p['etat'] == 'joue', p
    assert g.js("document.querySelector('.lecon b').textContent") == 'Glisse ton pouce'
    g.photo(SORTIE + '/01-premier-ecran.jpg')
    # un vrai doigt, posé n'importe où, tiré vers le haut puis vers la gauche
    g.pose(210, 640)
    g.tire(0, -60)
    g.pas(45)
    q = g.partie
    assert q['z'] < p['z'] - 1 and abs(q['x'] - p['x']) < 0.6, ('le pouce vers le haut fait monter', p, q)
    assert g.js("!document.querySelector('.manche').hidden"), 'le manche se voit'
    g.tire(-60, 0)
    g.pas(12)
    r = g.partie
    assert r['x'] < q['x'] - 0.6, 'le pouce vers la gauche fait aller à gauche'
    g.leve()
    g.pas(30)
    s = g.partie
    g.pas(30)
    assert abs(g.partie['x'] - s['x']) < 0.02, "doigt levé, le héros s'arrête"
    assert s['part'] > p['part'], 'la course repeint'
    # le robot tient le doigt : chaque direction passe par l'écran, chaque bouton est touché
    g.p.evaluate('(s) => { (0, eval)(s); }', ROBOT)
    g.js("(() => { globalThis.R = robot(MT.app.partie, { soin: 0.6, complet: true, graine: 2 }); })()")
    vus, tours, dons = set(), 0, 0
    g.pose(210, 640)
    while tours < 1200:
        tours += 1
        p = g.partie
        l = g.js("(() => { const e = document.querySelector('.lecon'); return e && !e.hidden ? e.querySelector('b').textContent : '' })()")
        if l:
            vus.add(l)
        if p['etat'] == 'don':
            g.leve()
            time.sleep(0.5)
            if not dons:
                g.photo(SORTIE + '/02-don.jpg')
            g.touche('.dons .carte')
            dons += 1
            g.attend("MT.app.partie.etat === 'joue'", quoi='le don est pris')
            g.pose(210, 640)
            continue
        if p['etat'] != 'joue':
            break
        x, z, c = g.js('R()')
        if c or l == 'Appuie\u00a0!':
            g.leve()
            avant = p['charge']
            m = g.js("""(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), b = r('#ui button.coup'), d = r('.lecon .doigt'), t = r('.lecon b');
              return { pret: document.querySelector('#ui button.coup').classList.contains('pret'), main: [d.left + d.width / 2 - b.left - b.width / 2, d.top - b.top - b.height / 2], mot: [innerWidth - t.right, b.top - t.bottom] } })()""")
            assert m['pret'], 'le bouton du grand coup ne s’allume pas quand il est prêt'
            # la main se pose sur le bouton, la phrase est juste au-dessus de lui
            assert l != 'Appuie\u00a0!' or (abs(m['main'][0]) < 20 and abs(m['main'][1]) < 35 and m['mot'][0] < 40 and 0 <= m['mot'][1] < 60), m
            g.touche('.coup')
            g.pas(3)
            assert g.partie['charge'] < avant, 'le grand coup part quand on touche son bouton'
            g.pose(210, 640)
            continue
        g.tire(x * 60, z * 60)
        g.pas(6)
        if tours == 40:
            g.photo(SORTIE + '/03-combat.jpg')
    g.leve()
    print('   leçons vues :', sorted(vus), '; dons :', dons, '; durée', round(g.partie['temps']), 's')
    assert g.partie['etat'] in ('gagne', 'fini'), g.partie
    assert {'Glisse ton pouce', 'Zaya frappe toute seule', 'Appuie\u00a0!'} & vus and 'Appuie\u00a0!' in vus, vus
    g.pas(40)
    g.photo(SORTIE + '/04-la-couleur-deferle.jpg')
    g.pas(280)
    g.attend("!!document.querySelector('.fin .feuille')", quoi='feuille de victoire')
    time.sleep(2.6)
    g.pas(60)
    g.photo(SORTIE + '/05-victoire.jpg')
    assert g.js("document.querySelectorAll('.grandes .oui').length") >= 1
    s = json.loads(g.js("localStorage.getItem('mindtravel.5.partie')"))
    assert s['niveaux'][0] and s['tesselles'] > 0, s
    assert not dehors(g), dehors(g)
    g.touche('[data-a=continue]')
    g.rideau()
    g.attend("document.querySelectorAll('.ile canvas').length === 7", quoi='la carte')
    time.sleep(0.6)
    g.photo(SORTIE + '/06-carte.jpg')
    garde_ok(g)
    g.ferme()


def sept(b, u):
    """Les sept niveaux d'affilée, par les vrais écrans : chacun se finit, ouvre le suivant et réveille les héros prévus."""
    g = Jeu(b, u, sauve=sauve(rangs=dict(zaya=5, himil=0, modeste=0)))
    g.p.evaluate('(s) => { (0, eval)(s); }', ROBOT)
    g.touche('[data-a=jouer]')
    g.rideau()
    for i in range(7):
        for essai in range(6):
            assert g.js('MT.app.partie.i') == i
            g.js('(() => { globalThis.R = robot(MT.app.partie, { soin: 0.75, complet: %s, graine: %d }); globalThis.N = 0; })()' % ('true' if essai % 2 == 0 else 'false', essai + 1))
            # par tranches : la page garde la main entre deux, comme dans une vraie partie
            for _ in range(20):
                t = g.js(
                    """(() => { const p = MT.app.partie; let k = 0;
                    while (p.etat !== 'fini' && k++ < 700) { N++; if (p.etat === 'don') { const l = p.offre; p.choisit(l[N % l.length]); MT.app.ui.ferme(); continue; } const [x, z, c] = R(); if (c) p.h.lance(p); MT.pas(1, x, z, 1 / 30); if (p.etat === 'joue' && document.querySelector('#ui button.coup').classList.contains('pret') !== p.h.charge >= 1) globalThis.FAUX = (globalThis.FAUX ?? 0) + 1; }
                    return { n: N, etat: p.etat, mort: p.h.mort, temps: p.temps } })()"""
                )
                if t['etat'] == 'fini':
                    break
            assert t['etat'] == 'fini', (i, t)
            if not t['mort']:
                break
            print('   niveau %d perdu en %d s, nouvel essai' % (i + 1, t['temps']))
            g.touche('[data-a=recommence]')
            g.rideau()
        assert not t['mort'], 'niveau %d jamais gagné' % (i + 1)
        assert not g.js('globalThis.FAUX ?? 0'), 'le bouton du grand coup ment : %s images' % g.js('FAUX')
        if i in (3, 6):
            # où que soit le héros, le géant qui bondit sur lui retombe tout entier sur le sol
            sauts = g.js("""(() => { const p = MT.app.partie, m = p.monde, r = p.geant.r, bon = []; let n = 0, k = 0;
              for (let x = 0; x < m.L; x += 0.5) for (let z = 0; z < m.H; z += 0.5) if (m.ouvert(x, z)) { k++; if (m.tient(x, z, r)) bon.push({ x, z }); }
              const sur = bon[bon.length >> 1];
              for (let x = 0; x < m.L; x += 0.5) for (let z = 0; z < m.H; z += 0.5) if (m.ouvert(x, z)) { const q = m.retombe(x, z, r, sur); if (!m.tient(q.x, q.z, r * 0.8)) n++; }
              return [k, bon.length, n]; })()""")
            assert sauts[0] > 500 and sauts[1] and not sauts[2], ('le géant sort de l’arène', sauts)
        print('   niveau %d gagné en %d s' % (i + 1, t['temps']))
        g.attend("!!document.querySelector('.fin .feuille')")
        g.pose_('.fin .feuille')
        g.pas(90)
        g.photo(SORTIE + '/niveau-%d.jpg' % (i + 1))
        assert not dehors(g), dehors(g)
        g.touche('[data-a=continue]')
        g.rideau()
        if i in (1, 4):
            g.attend("document.getElementById('ecran').className === 'nouveau'", quoi='nouveau héros')
            g.pas(130)
            time.sleep(1.8)
            g.photo(SORTIE + '/heros-niveau-%d.jpg' % (i + 1))
            g.touche('[data-a=prend]')
            g.rideau()
            assert g.js("JSON.parse(localStorage.getItem('mindtravel.5.partie')).choisi") == ('himil' if i == 1 else 'modeste')
        g.attend("document.getElementById('ecran').className === 'voyage'")
        if i < 6:
            g.attend("document.querySelector('.ile.ici')?.dataset.v === '%d'" % (i + 1), quoi='niveau suivant ouvert')
            time.sleep(0.4)
            g.touche('.ile[data-v="%d"] .plaque' % (i + 1))
            g.touche('.feuille [data-a=jouer]')
            g.rideau()
    s = json.loads(g.js("localStorage.getItem('mindtravel.5.partie')"))
    assert all(s['niveaux']) and s['rangs']['himil'] and s['rangs']['modeste'], s
    garde_ok(g)
    g.ferme()


def defaite(b, u):
    """Perdre, recommencer, partir ; la pause ; ce qui est ramassé reste acquis."""
    g = Jeu(b, u, sauve=sauve(1, tesselles=10))
    g.touche('[data-a=jouer]')
    g.rideau()
    g.pas(230)
    # sans toucher à rien au milieu d'une embuscade, on perd vraiment
    g.js("(() => { const p = MT.app.partie; p.tesselles = 7; for (let i = 0; i < 9; i++) p.nait('t', p.h.x + 2.4 * Math.cos(i), p.h.z + 2.4 * Math.sin(i)); for (const m of p.ternes) m.vie = m.vieMax = 9999; })()")
    g.pas(1500, 0, 0)
    assert g.partie['etat'] == 'fini', g.partie
    g.attend("!!document.querySelector('.perdu .feuille')", quoi='feuille de défaite')
    g.pose_('.perdu .feuille')
    g.photo(SORTIE + '/07-defaite.jpg')
    assert not dehors(g), dehors(g)
    assert g.js("JSON.parse(localStorage.getItem('mindtravel.5.partie')).tesselles") >= 17
    g.touche('[data-a=recommence]')
    g.rideau()
    g.pas(230)
    p = g.partie
    assert p['etat'] == 'joue' and p['vie'] == p['vieMax'] and p['tesselles'] == 0, p
    # pause : rien ne bouge ; reprendre ; quitter
    g.pas(30, 0, -1)
    g.touche('[data-a=pause]')
    g.attend("!!document.querySelector('.feuille [data-a=reprend]')")
    t = g.partie['t']
    g.pas(60, 0, -1)
    assert g.partie['t'] == t, 'la pause arrête le temps'
    time.sleep(0.4)
    g.photo(SORTIE + '/08-pause.jpg')
    assert not dehors(g), dehors(g)
    for n in ('son', 'musique'):
        avant = g.js("JSON.parse(localStorage.getItem('mindtravel.5.reglages') ?? '{}').%s ?? true" % n)
        g.touche('.feuille [data-a=%s]' % n)
        g.attend("JSON.parse(localStorage.getItem('mindtravel.5.reglages')).%s === %s" % (n, 'false' if avant else 'true'))
    g.touche('[data-a=reprend]')
    g.pas(10, 0, -1)
    assert g.partie['t'] > t
    g.js("(() => { MT.app.partie.tesselles = 5 })()")
    a = g.js("JSON.parse(localStorage.getItem('mindtravel.5.partie')).tesselles")
    g.touche('[data-a=pause]')
    g.touche('[data-a=quitte]')
    g.rideau()
    assert g.js('MT.app.partie === null') and g.js("document.getElementById('ecran').className") == 'accueil'
    assert g.js("JSON.parse(localStorage.getItem('mindtravel.5.partie')).tesselles") == a + 5
    # tomber à l'instant où la dernière stèle cède : c'est gagné, debout ; mais une défaite affichée ne se renverse plus
    for retard, attendu in ((3, 'gagne'), (200, 'fini')):
        g.touche('[data-a=jouer]')
        g.rideau()
        g.pas(230)
        etat = g.js(
            """(() => { const p = MT.app.partie; p.steles.forEach((s, i) => i && (s.mort = true)); p.h.inv = 0; p.h.touche(p, 9999); const a = p.etat; MT.pas(%d, 0, 0);
            const s = p.steles[0]; s.touche(p, 99999); return [a, p.etat, p.h.mort, p.h.vie > 0]; })()"""
            % retard
        )
        assert etat == ['perd', attendu, attendu == 'fini', attendu == 'gagne'], etat
        g.pas(300, 0, 0)
        g.attend("!!document.querySelector('%s')" % ('.fin:not(.perdu) .feuille' if attendu == 'gagne' else '.perdu .feuille'), quoi='la bonne feuille de fin')
        g.touche('[data-a=continue]' if attendu == 'gagne' else '[data-a=quitte]')
        g.rideau()
        if attendu == 'gagne':
            g.attend("document.getElementById('ecran').className !== ''")
            if g.js("document.getElementById('ecran').className") == 'nouveau':
                g.touche('[data-a=prend]')
                g.rideau()
            g.touche('[data-a=accueil]')
            g.rideau()
    # l'application passe derrière une autre : la partie se met en pause
    g.touche('[data-a=jouer]')
    g.rideau()
    g.pas(230)
    g.js("(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); })()")
    assert g.js('MT.app.enPause'), 'quitter des yeux met en pause'
    garde_ok(g)
    g.ferme()


def heros(b, u):
    """La page des héros : on compare, on améliore, on choisit ; un héros figé ne se choisit pas."""
    g = Jeu(b, u, sauve=sauve(2, tesselles=130, rangs=dict(zaya=1, himil=1, modeste=0)))
    g.pas(120)
    time.sleep(0.6)
    g.photo(SORTIE + '/09-accueil.jpg')
    assert not dehors(g), dehors(g)
    g.touche('[data-a=heros]')
    g.rideau()
    g.pas(60)
    g.photo(SORTIE + '/10-zaya.jpg')
    vie = lambda: int(g.js("document.querySelector('.jauges b').textContent"))
    v = vie()
    g.touche('[data-a=monter]')
    g.attend("JSON.parse(localStorage.getItem('mindtravel.5.partie')).rangs.zaya === 2")
    assert vie() > v and g.js("document.querySelector('.bourse b').textContent") == '70', 'le rang se paie et se voit'
    # plus assez pour le rang suivant : le bouton le dit et ne prend rien
    assert g.js("document.querySelector('[data-a=monter]').hasAttribute('aria-disabled')")
    g.touche('[data-a=monter]')
    g.attend("!!document.querySelector('.bulle')", quoi='explication')
    assert g.js("JSON.parse(localStorage.getItem('mindtravel.5.partie')).rangs.zaya") == 2
    g.touche('[data-v=himil]')
    g.pas(60)
    g.photo(SORTIE + '/11-himil.jpg')
    g.touche('[data-a=choisir]')
    g.attend("JSON.parse(localStorage.getItem('mindtravel.5.partie')).choisi === 'himil'")
    g.touche('[data-v=modeste]')
    g.pas(60)
    time.sleep(0.3)
    g.photo(SORTIE + '/12-modeste-fige.jpg')
    assert g.js("!document.querySelector('[data-a=choisir]') && !document.querySelector('[data-a=monter]')"), 'un héros figé ne se choisit pas'
    assert 'boulangers' in g.js("document.querySelector('.fiche .clos').textContent")
    g.touche('[data-a=accueil]')
    g.rideau()
    g.touche('[data-a=jouer]')
    g.rideau()
    assert g.js('MT.app.partie.h.k') == 'himil', 'on joue avec le héros choisi'
    garde_ok(g)
    g.ferme()


def reglages(b, u):
    """Réglages, langue, installation, crédits, effacement ; un niveau fermé reste fermé."""
    g = Jeu(b, u, sauve=sauve(2, tesselles=77))
    g.touche('[data-a=reglages]')
    time.sleep(0.4)
    g.photo(SORTIE + '/13-reglages.jpg')
    assert not dehors(g), dehors(g)
    g.touche('[data-a=langue]')
    g.attend("document.querySelector('.feuille h2').textContent === 'Settings' && document.documentElement.lang === 'en'")
    g.touche('[data-a=installe]')
    g.attend("document.querySelector('.etapes')?.textContent.includes('Add to Home Screen')")
    g.touche('.feuille [data-a=ferme]')
    g.touche('[data-a=reglages]')
    g.touche('[data-a=credits]')
    g.attend("document.querySelector('.feuille')?.textContent.includes('KayKit')")
    g.touche('[data-a=licences]')
    g.attend("document.querySelector('.licences').textContent.length > 9000", quoi='licences')
    for q in ('SIL OPEN FONT LICENSE', 'three', 'CC0'):
        assert g.js("document.querySelector('.licences').textContent.includes(%s)" % json.dumps(q)), q
    g.touche('.feuille [data-a=reglages]')
    g.touche('[data-a=efface]')
    g.touche('.feuille [data-a=reglages]')  # « garder »
    assert g.js("JSON.parse(localStorage.getItem('mindtravel.5.partie') ?? 'null')?.tesselles ?? 77") == 77
    g.a_cote()
    g.attend("!document.querySelector('.feuille')", quoi='toucher à côté ferme la feuille')
    g.touche('[data-a=voyage]')
    g.rideau()
    g.js("(() => { document.querySelector('.ile[data-v=\"5\"]').scrollIntoView({ block: 'center' }) })()")
    g.touche('.ile[data-v="5"]')
    g.attend("!!document.querySelector('.bulle')", quoi='niveau fermé')
    assert not g.js("!!document.querySelector('.feuille')")
    g.touche('[data-a=accueil]')
    g.rideau()
    g.touche('[data-a=reglages]')
    g.touche('[data-a=efface]')
    g.touche('[data-a=effaceOui]')
    g.rideau()
    s = json.loads(g.js("localStorage.getItem('mindtravel.5.partie')"))
    assert s['tesselles'] == 0 and not any(s['niveaux'])
    garde_ok(g)
    g.ferme()


def retour(b, u):
    """Fermer et rouvrir : tout est là. La 3D perdue en pleine partie : la page se relance et reprend le niveau."""
    g = Jeu(b, u, sauve=sauve(3, tesselles=50))
    g.p.reload()
    g.attend_pret()
    assert g.js("document.querySelector('.bourse b').textContent") == '50'
    g.touche('[data-a=jouer]')
    g.rideau()
    g.pas(230)
    g.js("(() => { MT.app.partie.tesselles = 9; window.AVANT = 1; })()")
    g.js("(() => { MT.vue.rendu.getContext().getExtension('WEBGL_lose_context').loseContext() })()")
    fin = time.time() + 60
    while True:
        try:
            if g.js('!globalThis.AVANT && !!globalThis.MT'):
                break
        except Exception:
            pass
        assert time.time() < fin, 'la page ne se relance pas'
        time.sleep(0.1)
    g.js('MT.main = true')
    assert g.js('MT.app.partie?.i') == 3, 'le niveau reprend'
    assert g.js("JSON.parse(localStorage.getItem('mindtravel.5.partie')).tesselles") == 59
    garde_ok(g)
    g.ferme()


def horsligne(b, u):
    """Une fois ouvert, le jeu se rouvre et se joue sans réseau."""
    s = sert()
    v = 'http://127.0.0.1:%d/' % s.server_address[1]
    g = Jeu(b, v, sauve=sauve(1), sw='allow', horloge=False)
    g.attend("navigator.serviceWorker.controller?.state === 'activated'", 60, 'copie gardée')
    time.sleep(1)
    s.shutdown()
    s.server_close()
    g.erreurs.clear()
    g.p.goto(v)
    g.attend_pret()
    g.touche('[data-a=jouer]')
    g.attend("MT.app.partie?.etat === 'joue' && MT.app.partie.temps > 0.3", 60, 'la partie avance sans réseau')
    assert g.js('MT.etat.horsLigne')
    # le navigateur demande de lui-même si le jeu a changé : sans réseau, cette seule demande échoue
    g.erreurs[:] = [e for e in g.erreurs if not e.endswith('/sw.js')]
    garde_ok(g)
    g.ferme()


# Tous les dons, pour chacun des trois héros, trois par trois : le texte qui approche à moins de 8 points du bord de sa carte.
DONS = """(() => {
  const r = [], p = MT.app.partie, h = p.h, k0 = h.k;
  for (const k of ['zaya', 'himil', 'modeste']) {
    const l = MT.dons.filter((d) => d.sauf !== k);
    h.k = k;
    for (let i = 0; i < l.length; i += 3) {
      MT.app.ui.dons([0, 1, 2].map((j) => l[(i + j) % l.length]), p);
      for (const c of document.querySelectorAll('.dons .carte')) {
        c.style.animation = 'none';
        const q = c.getBoundingClientRect();
        for (const e of c.querySelectorAll('b, span')) {
          const g = document.createRange();
          g.selectNodeContents(e);
          const t = g.getBoundingClientRect();
          if (Math.min(t.left - q.left, q.right - t.right, q.bottom - t.bottom) < 8) r.push(e.textContent);
        }
      }
    }
  }
  h.k = k0;
  MT.app.ui.dons(p.offre, p);
  return [...new Set(r)];
})()"""


def ecrans(b, u):
    """Du petit téléphone à l'ordinateur : rien ne déborde, rien ne se couvre."""
    for n, w, h in (('petit', 320, 568), ('se', 375, 667), ('pro', 402, 874), ('max', 440, 956), ('ipad', 820, 1180), ('paysage', 874, 402), ('ordinateur', 1280, 800)):
        for l in ('fr-FR', 'en-GB'):
            g = Jeu(b, u, w=w, h=h, langue=l, sauve=sauve(2, tesselles=340, rangs=dict(zaya=3, himil=1, modeste=0)))
            g.pas(130)
            time.sleep(0.8)
            pb = [('accueil', dehors(g), coupe(g))]
            if l == 'fr-FR':
                g.photo(SORTIE + '/ecran-%s-accueil.jpg' % n)
            g.touche('[data-a=heros]')
            g.rideau()
            g.pas(40)
            pb.append(('heros', dehors(g), coupe(g)))
            if l == 'fr-FR':
                g.photo(SORTIE + '/ecran-%s-heros.jpg' % n)
            g.touche('[data-v=modeste]')
            pb.append(('figé', dehors(g), coupe(g)))
            g.touche('[data-a=accueil]')
            g.rideau()
            g.touche('[data-a=reglages]')
            time.sleep(0.4)
            pb.append(('réglages', dehors(g), coupe(g)))
            g.a_cote()
            g.attend("!document.querySelector('.feuille')")
            g.touche('[data-a=jouer]')
            g.rideau()
            g.pas(260)
            time.sleep(0.3)
            pb.append(('jeu', dehors(g), coupe(g)))
            if l == 'fr-FR':
                g.photo(SORTIE + '/ecran-%s-jeu.jpg' % n)
            g.js("(() => { const p = MT.app.partie; p.points = 60; p.niveau = 1; p.dons = 1; })()")
            g.pas(2)
            time.sleep(0.6)
            pb.append(('dons', dehors(g), coupe(g)))
            pb.append(('tous les dons', g.js(DONS), []))
            if l == 'fr-FR':
                g.photo(SORTIE + '/ecran-%s-dons.jpg' % n)
            g.touche('.dons .carte')
            g.attend("MT.app.partie.etat === 'joue'")
            g.js("(() => { const p = MT.app.partie; for (const s of p.steles) { s.eveil = true; s.vie = 1; s.touche(p, 9); } })()")
            g.pas(330)
            g.attend("!!document.querySelector('.fin .feuille')")
            time.sleep(0.6)
            g.pas(60)
            pb.append(('victoire', dehors(g), coupe(g)))
            if l == 'fr-FR':
                g.photo(SORTIE + '/ecran-%s-victoire.jpg' % n)
            pb = [x for x in pb if x[1] or x[2]]
            assert not pb, (n, l, pb)
            garde_ok(g, n)
            g.ferme()
        print('   ', n, w, 'x', h)


# Chaque texte affiché : dans l'écran, dans son cadre ou son bouton. La feuille : entière à l'écran, sans défilement de côté.
TEXTES = """(ou) => {
  const r = [], ui = document.getElementById('ui'), w = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT);
  const plein = (c) => c.backgroundImage !== 'none' || !/rgba\\(0, 0, 0, 0\\)/.test(c.backgroundColor) || parseFloat(c.borderLeftWidth) > 2;
  for (let n; (n = w.nextNode()); ) {
    const e = n.parentElement, t = n.textContent.trim().slice(0, 40), g = document.createRange();
    if (!t || !e.offsetParent || e.closest('[hidden], #annonces, .licences')) continue;
    g.selectNodeContents(n);
    const q = g.getBoundingClientRect();
    if (!q.width) continue;
    if (q.left < 1 || q.right > innerWidth - 1) r.push(ou + ' : « ' + t + ' » sort de l’écran');
    let p = e;
    while (p !== ui && !plein(getComputedStyle(p))) p = p.parentElement;
    if (p === ui || p.classList.contains('voile')) continue;
    const z = p.getBoundingClientRect();
    if (Math.min(q.left - z.left, z.right - q.right) < 2) r.push(ou + ' : « ' + t + ' » sort de ' + (p.dataset.a ?? p.className));
  }
  const f = document.querySelector('.feuille'), z = f?.getBoundingClientRect();
  if (f && (z.top < 0 || z.bottom > innerHeight + 1 || f.scrollWidth > f.clientWidth + 1)) r.push(ou + ' : la feuille dépasse');
  return r;
}"""


def textes(b, u):
    """Tous les textes du jeu, un par un, dans les deux langues, sur cinq tailles d'écran : aucun ne sort de son cadre."""
    fige = "(() => { const s = document.createElement('style'); s.textContent = '*{animation:none!important;transition:none!important}'; document.head.append(s); })()"
    pb = []
    for w, h in ((320, 568), (375, 667), (402, 874), (428, 926), (874, 402)):
        for l in ('fr-FR', 'en-GB'):
            tard = sauve(6, tesselles=9999, rangs=dict(zaya=9, himil=10, modeste=9))
            tot = sauve(1, tesselles=3, rangs=dict(zaya=1, himil=0, modeste=0))
            for s in (tard, tot):
                g = Jeu(b, u, w=w, h=h, langue=l, sauve=s)
                g.js(fige)
                bilan = "{niveau:%d,etoiles:[true,true,true],amis:5,amisMax:5,part:1,tesselles:388,temps:599}"
                vues = [('heros %s' % q, "heros('%s')" % q) for q in ('zaya', 'himil', 'modeste')]
                if s is tard:
                    vues += [('niveau %d' % (i + 1), 'niveau(%d)' % i) for i in range(7)]
                    vues += [(q, q + '()') for q in ('reglages', 'installe', 'credits', 'efface')]
                    vues += [('victoire %d' % (i + 1), 'victoire(%s,{neuves:3,prime:60,heros:null,premiere:true})' % (bilan % i)) for i in range(7)]
                    vues += [('défaite %s' % q, "defaite(%s,'%s')" % (bilan % 3, q)) for q in ('zaya', 'himil', 'modeste')]
                    vues += [('nouveau %s' % q, "ferme(),MT.app.ui.nouveau('%s')" % q) for q in ('himil', 'modeste')]
                    vues += [('voyage', 'voyage()'), ('mise à jour', 'majPrete()')]
                for ou, v in vues:
                    g.js('(MT.app.ui.%s, 0)' % v)
                    pb += ['%d %s %s' % (w, l[:2], x) for x in g.p.evaluate(TEXTES, ou)]
                garde_ok(g, (w, l))
                g.ferme()
    assert not pb, pb[:20]


def boutons(b, u):
    """Chaque bouton du programme mène quelque part."""
    g = Jeu(b, u, sauve=sauve(1))
    source = open(os.path.join(RACINE, 'src', 'ui', 'ui.ts')).read()
    noms = set(re.findall(r'data-a="([a-zA-Z]+)"', source)) | set(re.findall(r"\bb\('([a-zA-Z]+)'", source))
    connus = set(g.js('Object.keys(MT.app.actions())'))
    assert len(noms) > 20 and noms <= connus, noms - connus
    g.ferme()


def hasard(b, u):
    """Des doigts au hasard, partout, pendant plusieurs minutes de jeu : rien ne casse, rien ne se bloque."""
    import random

    r = random.Random(int(os.environ.get('MT_GRAINE', '7')))
    g = Jeu(b, u, sauve=sauve(4, tesselles=900, rangs=dict(zaya=3, himil=2, modeste=0)))
    vus, suite = {}, 0
    for k in range(260):
        n = g.js("document.getElementById('ecran').className || (MT.app.partie ? 'partie' : 'accueil')")
        vus[n] = vus.get(n, 0) + 1
        l = g.js(
            """() => [...document.querySelectorAll('#ui button[data-a]')].filter((b) => b.getClientRects().length && !/^(efface|effaceOui)$/.test(b.dataset.a)).map((b) => { const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }).filter(([x, y]) => x > 0 && y > 0 && x < innerWidth && y < innerHeight)"""
        )
        if l and r.random() < (0.12 if n == 'partie' else 0.8):
            g.p.touchscreen.tap(*r.choice(l))
        elif r.random() < 0.7:
            x, y = r.uniform(20, 380), r.uniform(120, 850)
            g.pose(x, y)
            for _ in range(r.randrange(1, 5)):
                g.tire(r.uniform(-90, 90), r.uniform(-90, 90))
                g.pas(r.randrange(10, 60))
            g.leve()
        else:
            g.p.touchscreen.tap(r.uniform(5, 397), r.uniform(5, 869))
        g.pas(r.randrange(1, 40))
        e = g.js("(() => { const p = MT.app.partie; return p ? [p.h.x, p.h.z, p.h.vie, p.part, p.vue.camera.position.x].every(Number.isFinite) && p.monde.passe(p.h.x, p.h.z) !== undefined : true; })()")
        assert e, (k, n, g.partie)
        garde_ok(g, (k, n))
    print('   écrans traversés :', vus)
    # après tout cela, le jeu répond encore
    for _ in range(12):
        if g.js("!MT.app.passage && !!document.querySelector('.accueil')"):
            break
        for sel in ('[data-a=ferme]', '[data-a=don]', '[data-a=quitte]', '[data-a=continue]', '[data-a=prend]', '[data-a=accueil]', '[data-a=pause]'):
            if g.js('(s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 }', sel):
                try:
                    g.touche(sel)
                except AssertionError:
                    pass  # le toucher d'avant l'avait déjà fermé
                break
        time.sleep(1.2)
        g.pas(200)
    assert g.js("!!document.querySelector('.accueil')"), 'plus de retour à l’accueil : ' + g.js("document.getElementById('ui').innerText.slice(0,200)")
    garde_ok(g)
    g.ferme()


PANNES = {
    'pas de son du tout': "delete window.AudioContext; delete window.webkitAudioContext;",
    'le contexte ne se crée pas': "window.AudioContext = class { constructor() { throw new Error('panne A') } };",
    'une pièce manque au montage': "AudioContext.prototype.createConvolver = function () { throw new Error('panne B') };",
    'un bruit ne part pas': "AudioContext.prototype.createBufferSource = function () { throw new Error('panne C') };",
    'une fréquence impossible': "AudioContext.prototype.createBuffer = function () { throw new Error('panne D') };",
}


def sourd(b, u):
    """Le son tombe en panne de cinq façons : le pouce et les boutons répondent toujours."""
    for quoi, init in PANNES.items():
        g = Jeu(b, u, sauve=NEUF, init=init)
        g.pas(260)
        z = g.partie['z']
        g.pose(180, 560)
        g.tire(0, -60)
        g.pas(60)
        g.leve()
        assert g.partie['z'] < z - 2, (quoi, 'le pouce ne dirige plus', z, g.partie)
        g.touche('[data-a=pause]')
        g.attend("!!document.querySelector('.feuille [data-a=quitte]')", 6, quoi + ' : la pause ne répond plus')
        g.touche('[data-a=quitte]')
        g.rideau()
        g.touche('[data-a=reglages]')
        g.touche('[data-a=installe]')
        g.attend("document.querySelector('.feuille').innerText.includes('Safari')", 6, quoi + ' : un bouton ne répond plus')
        assert not g.erreurs, (quoi, g.erreurs[:2])
        g.ferme()


def mains(b, u):
    """Les boutons répondent au doigt qui se lève : sans le clic du navigateur, avec un pouce déjà posé, et après un doigt parti sans le dire."""
    g = Jeu(b, u, init="addEventListener('click', (e) => e.stopImmediatePropagation(), true)")
    g.pas(200)
    g.touche('[data-a=pause]')
    g.attend("!!document.querySelector('[data-a=quitte]')", quoi='la pause s’ouvre sans clic')
    g.touche('[data-a=quitte]')
    g.rideau()
    for a, suite in (('reglages', 'installe'), ('installe', 'ferme')):
        g.touche('[data-a=%s]' % a)
        g.attend("!!document.querySelector('.feuille [data-a=%s]')" % suite, quoi=a)
    g.touche('.feuille [data-a=ferme]')
    g.attend('!MT.app.ui.feuilleOuverte', quoi='la feuille se ferme')
    g.touche('[data-a=jouer]')
    g.rideau()
    g.pas(260)
    # un doigt posé dont on n'a jamais su qu'il était parti : le suivant dirige quand même
    g.js("document.getElementById('jeu').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, isPrimary: true, pointerType: 'touch', clientX: 60, clientY: 500 }))")
    z = g.partie['z']
    g.pose(200, 600)
    g.tire(0, -60)
    g.pas(40)
    g.leve()
    assert g.partie['z'] < z - 1, ('un doigt perdu bloque le pouce', z, g.partie['z'])
    # le doigt glisse hors du bouton avant de se lever : rien ne part
    x, y = g.pose_('[data-a=pause]')
    g.pose(x, y)
    g.tire(-120, 90)
    g.leve()
    assert not g.js('MT.app.enPause'), 'le bouton part alors que le doigt l’a quitté'
    # le téléphone reprend le doigt aussitôt posé : c'était un toucher ; après un glissement, ce n'en est plus un
    envoi = """([sel, dx]) => { const c = document.querySelector(sel), r = c.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, o = { pointerId: 91, isPrimary: true, pointerType: 'touch', bubbles: true };
      c.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: x, clientY: y }));
      c.dispatchEvent(new PointerEvent('pointercancel', { ...o, clientX: x + dx, clientY: y })); }"""
    g.js(envoi, ['[data-a=pause]', 30])
    assert not g.js('MT.app.enPause'), 'un glissement ne met pas en pause'
    g.js(envoi, ['[data-a=pause]', 0])
    assert g.js('MT.app.enPause'), 'un toucher repris par le téléphone compte'
    g.touche('[data-a=reprend]')
    g.attend('!MT.app.enPause')
    refuse = "(s) => { const c = document.querySelector(s), e = new Event('touchstart', { bubbles: true, cancelable: true }); c.dispatchEvent(e); return e.defaultPrevented; }"
    assert g.js(refuse, '[data-a=pause]'), 'le téléphone garde ses gestes sur un bouton'
    assert not g.js("!!document.querySelector('.presse')"), 'un bouton reste enfoncé'
    if not WEBKIT:
        # un pouce court, l'autre main touche pause
        c = g.ctx.new_cdp_session(g.p)
        envoie = lambda t, *p: c.send('Input.dispatchTouchEvent', dict(type=t, touchPoints=[dict(x=a, y=b, id=i) for a, b, i in p]))
        envoie('touchStart', (200, 600, 1))
        envoie('touchMove', (200, 545, 1))
        g.pas(10)
        assert g.js('MT.app.doigt.tenu')
        envoie('touchStart', (x, y, 2))
        envoie('touchEnd', (x, y, 2))
        g.attend('MT.app.enPause', 5, 'pause avec un pouce posé')
        envoie('touchEnd', (200, 545, 1))
    g.pas(5)
    if g.js('MT.app.enPause'):
        g.touche('[data-a=quitte]')
    else:
        g.touche('[data-a=pause]')
        g.touche('[data-a=quitte]')
    g.rideau()
    g.touche('[data-a=voyage]')
    g.rideau()
    assert not g.js(refuse, '.ile'), 'la carte ne défile plus quand le doigt part d’une île'
    garde_ok(g)
    g.ferme()


ESSAIS = dict(premiere=premiere, sept=sept, defaite=defaite, heros=heros, reglages=reglages, retour=retour, horsligne=horsligne, ecrans=ecrans, textes=textes, boutons=boutons, hasard=hasard, sourd=sourd, mains=mains)

if __name__ == '__main__':
    choix = sys.argv[1:] or list(ESSAIS)
    s = sert()
    u = 'http://127.0.0.1:%d/' % s.server_address[1]
    rates = []
    with sync_playwright() as pw:
        for n in choix:
            b = navigateur(pw)
            t = time.time()
            print('==', n, ':', ESSAIS[n].__doc__.strip().split('\n')[0], flush=True)
            try:
                ESSAIS[n](b, u)
                print('   réussi en %.0f s' % (time.time() - t), flush=True)
            except Exception as e:
                rates.append(n)
                print('   ÉCHEC', type(e).__name__, str(e)[:900], flush=True)
                if os.environ.get('MT_TRACE'):
                    raise
            b.close()
    print('Tout est réussi.' if not rates else 'Échecs : ' + ', '.join(rates))
    sys.exit(1 if rates else 0)
