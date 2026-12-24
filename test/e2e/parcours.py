"""Joue Mind Travel de bout en bout, comme le ferait un joueur : au doigt, sur plusieurs écrans, dans les deux langues.
Usage : python3 test/e2e/parcours.py [nom d'essai…]   (MT_BROWSER=webkit pour le moteur de Safari, MT_OUT pour les images)"""

import json, os, random, re, shutil, sys, time, traceback
from kit import DIST, ROOT, Game, browser, serve, sync_playwright
from joueur import copie, finis, geste

OUT = os.environ.get('MT_OUT', '/tmp/mt')
os.makedirs(OUT, exist_ok=True)
J = lambda n: json.load(open(os.path.join(ROOT, 'content', n + '.json'), encoding='utf-8'))
DECS, UI, GENS = J('decouvertes'), J('ui'), J('gens')
ORDRE = [d['id'] for d in DECS]
TOUT = {'done': {i: 3 for i in ORDRE}, 'found': ORDRE}


ESPION = """(() => { globalThis.LU = new Set(); const f = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { LU.add(s); return f.call(this, s, ...a); }; })()"""


def partie(done=None, found=None):
    """Une partie déjà commencée."""
    return "if (!localStorage.getItem('mindtravel.v3')) localStorage.setItem('mindtravel.v3', %s)" % json.dumps(
        json.dumps({'v': 3, 'done': done or {}, 'found': found or []})
    )


def pose(g):
    """Laisse finir les apparitions : les animations de la page suivent l'heure réelle, pas l'horloge pilotée."""
    g.js('document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime < 1e9 && a.finish()); void 0;')


def lieu(g, l, limite=12):
    g.until("MT.V.lieu.value === '%s' && !MT.moteur.occupe.value" % l, limite)
    g.run(0.3)
    pose(g)


def premier_lancement(b, U):
    """Première ouverture : un titre, un bouton, et le jeu commence aussitôt, avec le geste montré."""
    g = Game(b, U, out=OUT)
    pose(g)
    assert g.p.locator('h1').inner_text() == 'Mind Travel'
    g.shot('titre')
    g.press('Commencer', 1.2)
    lieu(g, 'jeu')
    assert g.js('MT.V.jeu.value') == ORDRE[0]
    d = DECS[0]
    assert g.p.locator('.carton').inner_text().split('\n')[0] == d['lieu']['fr'], 'le lieu et l’époque ouvrent l’expérience'
    t = g.until('!!MT.moteur.scene.doigt()', 4, 0.1)
    assert t < 2.2, 'le geste se montre trop tard : %.1f s' % t
    g.until("document.querySelector('.consigne:not(.carton)')?.textContent === '%s'" % UI['traineau_1']['fr'], 3)
    return g, 'jeu ouvert en une touche, geste montré %.1f s après' % t


def parcours_complet(b, U):
    """De « Commencer » au musée plein, par les seuls boutons du jeu et les seuls gestes qu'il montre."""
    g = Game(b, U, out=OUT)
    pose(g)
    g.press('Commencer', 1)
    temps, mondes = {}, []
    for n, id in enumerate(ORDRE):
        if g.js('MT.V.lieu.value') == 'monde':
            mondes.append(g.js('MT.V.monde.value'))
            pose(g)
            g.p.locator('.trois button').nth(n % 3).click()
        lieu(g, 'jeu')
        g.until("MT.V.jeu.value === '%s'" % id, 5)
        g.shot('jeu-' + id)
        temps[id] = finis(g, id)[-1]
        g.run(0.8)
        pose(g)
        assert g.js('MT.V.acquis(%s)' % json.dumps(id)), id
        g.shot('fin-' + id)
        g.press('Continuer', 1.2)
        g.until("MT.V.lieu.value !== 'voyage' && !MT.moteur.occupe.value", 8)
    lieu(g, 'musee')
    assert g.p.locator('.salle .verrou').count() == 0
    assert mondes == ['grece', 'rome'], mondes
    # tout est fait : l'accueil propose le musée
    g.js('MT.V.titre(); void 0;')
    lieu(g, 'titre')
    assert g.button('Musée').is_visible()
    s = sum(temps.values())
    assert max(temps.values()) < 180, temps
    return g, '%d min %02d s de gestes copiés ; %s' % (s // 60, s % 60, ', '.join('%s %d s' % x for x in temps.items()))


def ouverture(b, U):
    """La Terre tourne sous le doigt et revient d'elle-même ; chaque lumière mène à son monde ; de l'un à l'autre, on voit la route et les siècles."""
    g = Game(b, U, out=OUT, init=ESPION)
    pose(g)
    lon = lambda: g.js('MT.moteur.scene.lon')
    lumiere = lambda c: g.js("(() => { const p = MT.moteur.scene.lumiere('%s'); return [p.x, p.y]; })()" % c)
    g.run(6)
    assert abs(lon() - 21) < 8, lon()
    m = g.p.mouse
    m.move(150, 560)
    m.down()
    for x in range(160, 341, 20):
        m.move(x, 560)
        g.run(0.03, 0.03)
    m.up()
    assert lon() < 0, 'la Terre doit suivre le doigt : %.0f' % lon()
    g.run(12)
    assert abs(lon() - 21) < 8, 'la Terre doit revenir : %.0f' % lon()
    assert g.js('MT.V.lieu.value') == 'titre', 'tourner la Terre ne doit rien ouvrir'
    # une petite lumière : un monde en préparation, dit comme tel
    m.click(*lumiere('perse'))
    g.run(0.4)
    assert g.js('MT.V.feuille.value.id') == 'perse' and g.p.get_by_text('En préparation').first.is_visible()
    g.press('Fermer', 0.4)
    m.click(*lumiere('rome'))
    lieu(g, 'monde')
    assert g.js('MT.V.monde.value') == 'rome'
    # la traversée, avec les années qui défilent, puis la page du monde suivant
    trouve = lambda n: g.js('MT.save.value = { v: 3, done: {}, found: %s }; void 0;' % json.dumps(ORDRE[:n]))
    traverse = "MT.V.lieu.value === 'monde' && !MT.moteur.occupe.value"
    trouve(3)
    g.play('canaux', 2)
    g.js('LU.clear(); MT.V.poursuit(); void 0;')
    g.until("MT.V.lieu.value === 'voyage'", 3)
    lente = 0
    while not g.js(traverse):
        g.js('MT.moteur._draw(); void 0;')
        g.run(0.1, 0.05)
        lente += 0.1
        assert lente < 8, 'traversée sans fin'
        if 1.15 < lente < 1.25:
            g.shot('traversee')
    ans = [int(s.split()[0]) for s in g.js('[...LU]') if s.endswith('av. J.-C.')]
    assert g.js('MT.V.monde.value') == 'grece' and max(ans) == 3100 and min(ans) == 240 and len(ans) > 12, ans
    # toucher l'écran presse le pas ; sans animation demandée, on arrive aussitôt
    trouve(6)
    g.play('anticythere', 2)
    g.js('MT.V.poursuit(); void 0;')
    g.until("MT.V.lieu.value === 'voyage'", 3)
    g.run(0.5)
    m.click(200, 400)
    vite = 0.5 + g.until(traverse, 8)
    assert vite < lente - 0.5 and g.js('MT.V.monde.value') == 'rome', (lente, vite)
    g.p.emulate_media(reduced_motion='reduce')
    g.play('anticythere', 2)
    g.js("MT.V.poursuit(); globalThis.VOYAGE = 0; void 0;")
    for _ in range(12):
        g.run(0.2)
        assert g.js('MT.V.lieu.value') != 'voyage'
    lieu(g, 'monde')
    return g, 'traversée de %.1f s, %.1f s en touchant l’écran' % (lente, vite)


def echecs(b, U):
    """Se tromper est possible partout, se voit, et n'enferme jamais."""
    g = Game(b, U, out=OUT)
    # traîneau : sans eau, la nuit tombe et la manche reprend d'elle-même
    g.play('traineau')
    g.until("MT.consigne.value === 'traineau_nuit'", 60)
    g.until('MT.moteur.scene.x < 30 && !MT.moteur.scene.nuit', 8)
    # trop d'eau : le traîneau s'embourbe, il va moins vite qu'à la bonne dose
    x, y = g.px((60, 210))
    g.p.mouse.move(x, y)
    g.p.mouse.down()
    g.run(9)
    g.p.mouse.up()
    assert g.js('MT.moteur.scene.f') > 0.9, 'le sable noyé doit coller'
    # cartouche : une mauvaise lettre revient à sa place
    g.play('cartouche')
    a, c = g.js("(() => { const s = MT.moteur.scene, l = s.lettres.find((q) => q.s === 'M'), k = s.case(0); return [[l.x, l.y], [k.x, k.y + 34]]; })()")
    g.drag(a, c, after=1)
    assert g.js('MT.moteur.scene.su.size') == 0 and g.js('MT.moteur.scene.fautes') == 1
    # canaux : un canal qui mène au bas de l'écran ne nourrit personne, et « Recommencer » rebouche tout
    g.play('canaux', 0)
    g.drag((150, -262), (150, 270), steps=20, after=4)
    assert g.js('MT.moteur.scene.champs[0].recu') == 0 and g.js('MT.moteur.scene.creuse') > 100
    g.press('Recommencer', 0.5)
    assert g.js('MT.moteur.scene.creuse') == 0 and g.js('MT.moteur.scene.eau.n') == 0
    # caverne : l'ombre en miroir ne compte pas
    g.play('caverne', 0)
    g.js('MT.moteur.scene.objets[0].rot = Math.PI; void 0;')
    g.run(2)
    assert not g.js('MT.moteur.scene.pause')
    # machine : une roue trop grande est refusée, une roue trop petite se pose mais n'entraîne rien
    g.play('anticythere', 0)
    v = g.js("(() => { const s = MT.moteur.scene, a = s.axes[1]; return s.plateau.map((r) => [[r.x, r.y], [a.x, a.y + 26]]); })()")
    g.drag(*v[2], after=0.6)
    assert not g.js('MT.moteur.scene.plateau[2].sur'), 'la grande roue devait heurter'
    g.drag(*v[0], after=0.6)
    assert g.js('!!MT.moteur.scene.plateau[0].sur') and g.js('MT.moteur.scene.rapport()') == 0
    # aqueduc : tant que l'eau remonte, elle déborde
    g.play('aqueduc', 1)
    g.run(3)
    assert g.js('MT.moteur.scene.gouttes.length') > 3 and not g.js('MT.moteur.scene.pause')
    # voûte : un bloc droit, et tout s'effondre ; la manche repart sans repartir de zéro
    g.play('voute', 1)
    for i in range(7):
        q = g.js(
            """(([i]) => { const s = MT.moteur.scene, c = s.places().find((z) => z.id === i), t = i === 2 ? 'r' : 'v', p = s.pierres.find((z) => z.sur === null && z.t === t); return [[p.x, p.y], [c.x, c.y + 34]]; })""",
            [i],
        )
        g.drag(*q, steps=5, after=0.5)
    assert g.js('MT.moteur.scene.phase') == 'bois'
    cy = g.js('MT.moteur.scene.arc.cy')
    g.drag((0, cy - 20), (0, cy + 90), after=0.2)
    g.until("MT.moteur.scene.phase === 'chute'", 8)
    g.run(0.5)
    g.shot('chute')
    g.until("MT.moteur.scene.phase === 'pose'", 6)
    assert g.js('MT.moteur.scene.pierres.filter((q) => q.sur !== null).length') == 6
    # fontaines : mal placées, des maisons restent à sec
    g.play('fontaines', 1)
    for n in (0, 1, 2):
        q = g.js('(([n]) => { const s = MT.moteur.scene, f = s.fontaines.find((z) => z.n === null), c = s.noeud(n); return [[f.x, f.y], [c.x, c.y + 32]]; })', [n])
        g.drag(*q, after=0.4)
    g.until("MT.consigne.value === 'fontaines_soif'", 6)
    finis(g, 'fontaines')
    # après toutes ces fautes, chaque partie se termine encore
    for id in ('traineau', 'cartouche', 'canaux', 'anticythere', 'voute'):
        g.play(id)
        finis(g, id)
    return g, 'dix fautes, aucune impasse'


def atlas(b, U):
    """Six façons d'explorer. Un point jouable ouvre sa partie ; un point en préparation le dit."""
    g = Game(b, U, out=OUT)
    pose(g)
    g.press("Explorer l'atlas", 1)
    lieu(g, 'atlas')
    g.shot('atlas')
    n = 0
    for v in ('Lieux', 'Époques', 'Savoirs', 'Inventions', 'Personnes', 'Fils'):
        g.p.get_by_role('tab', name=v).click()
        g.run(0.3)
        pose(g)
        g.shot('atlas-' + v.lower())
        # rien ne dépasse, aucun texte coupé
        r = g.js(
            """(() => [...document.querySelectorAll('.pt, .groupe')].map((e) => e.getBoundingClientRect()).filter((r) => r.left < 0 || r.right > innerWidth + 1).length)()"""
        )
        assert r == 0, '%s : %d éléments débordent' % (v, r)
        n += g.p.locator('.pt, .civ').count()
    # suivre un fil d'une civilisation à l'autre : l'eau, du Nil à Pompéi
    g.p.locator('.groupe', has_text="Conduire l").get_by_role('button').click()
    suite = []
    for _ in range(3):
        g.run(0.8)
        lieu(g, 'jeu')
        id = g.js('MT.V.jeu.value')
        suite.append(id)
        finis(g, id)
        g.run(0.5)
        pose(g)
        g.press('Continuer', 1)
    assert suite == ['canaux', 'aqueduc', 'fontaines'], suite
    lieu(g, 'atlas')
    # un monde en préparation : une fiche, pas de faux bouton de jeu
    g.p.get_by_role('tab', name='Lieux').click()
    g.run(0.3)
    g.p.locator('.civ', has_text='Carthage').click()
    g.run(0.5)
    pose(g)
    f = g.p.locator('.feuille')
    assert 'En préparation' in f.inner_text() and f.get_by_role('button').count() == 1, f.inner_text()
    g.shot('en-preparation')
    g.press('Fermer', 0.3)
    g.p.locator('.civ', has_text='Grèce').click()
    g.run(1)
    lieu(g, 'monde')
    assert g.js('MT.V.monde.value') == 'grece'
    g.shot('monde')
    g.p.locator('.trois button').nth(1).click()
    g.run(1)
    lieu(g, 'jeu')
    assert g.js('MT.V.jeu.value') == 'caverne'
    g.press('Retour', 1)
    lieu(g, 'monde')
    return g, '%d points à toucher ; le fil de l’eau se suit de l’Égypte à Rome' % n


def musee(b, U):
    """Le musée garde les objets, leurs fiches et leurs liens ; le fil du temps les remet en jeu."""
    g = Game(b, U, out=OUT, init=partie({'traineau': 3, 'canaux': 3, 'aqueduc': 3, 'voute': 3}, ['traineau', 'canaux', 'aqueduc', 'voute']))
    g.js('MT.V.musee(); void 0;')
    lieu(g, 'musee')
    g.shot('musee')
    assert g.p.locator('.verrou').count() == 5
    assert g.p.locator('.lien-o').count() == 2, 'deux paires sont complètes'
    for d in DECS:
        g.js("MT.V.feuille.value = { k: 'fiche', id: '%s' }; void 0;" % d['id'])
        g.run(0.3)
        pose(g)
        t = g.p.locator('.feuille').inner_text()
        for k in ('titre', 'phrase', 'contexte', 'principe', 'importance', 'date', 'lieu'):
            assert d[k]['fr'] in t, (d['id'], k)
        assert t.count('Inventé pour le jeu') >= 1
        l = g.p.locator('.feuille a')
        gens = [GENS[k] for k in d['gens']]
        assert all(x['fr'] in t and x['qui']['fr'] in t for x in gens), (d['id'], 'portraits')
        assert l.count() == len({s for p in d['points'] + gens for s in p['s']})
        assert all(l.nth(i).get_attribute('href').startswith('https://') for i in range(l.count()))
        g.press('Fermer', 0.2)
    # le fil du temps, joué en recopiant
    g.p.locator('.fildt button').click()
    g.run(1)
    lieu(g, 'jeu')
    finis(g, 'fil', 90)
    g.run(0.8)
    pose(g)
    g.shot('fil-du-temps')
    ordre = g.js('[...MT.moteur.scene.perles].sort((a, b) => a.i - b.i).map((p) => p.d.annee)')
    assert ordre == sorted(ordre)
    g.press('Continuer', 1)
    lieu(g, 'musee')
    # rejouer depuis une fiche repart de la première manche, sans rien perdre
    g.p.locator('.salle button', has_text='colosse').first.click()
    g.run(0.3)
    g.press('Rejouer', 1)
    lieu(g, 'jeu')
    assert g.js('MT.moteur.scene.manche') == 0 and g.js('MT.save.value.done.traineau') == 3
    return g, ''


def reprise(b, U):
    """Fermer au milieu d'une expérience : on la retrouve à la même manche."""
    g = Game(b, U, out=OUT)
    g.play('fontaines')
    while g.js('MT.moteur.scene.manche') < 1:
        m = geste(g)
        copie(g, m) if m else g.run(0.3)
    g.open()
    assert g.js('MT.save.value.done.fontaines') == 1
    g.play('fontaines')
    assert g.js('MT.moteur.scene.manche') == 1
    # la sauvegarde principale effacée par le téléphone : la copie de secours prend le relais
    g.js("localStorage.removeItem('mindtravel.v3'); void 0;")
    g.open()
    g.until('MT.save.value.done.fontaines === 1', 6)
    # effacer sa progression demande confirmation
    g.press('Réglages', 0.3)
    g.press('Effacer ma progression', 0.2)
    g.press('Garder', 0.2)
    assert g.js('MT.save.value.done.fontaines') == 1
    g.press('Effacer ma progression', 0.2)
    g.p.locator('.feuille [role=alert] .or').click()
    g.run(1)
    assert g.js('Object.keys(MT.save.value.done).length') == 0
    lieu(g, 'titre')
    # la langue suit celle du téléphone, même changée après coup, jusqu'au jour où le joueur en choisit une
    reglages = lambda: g.js("localStorage.getItem('mindtravel.settings')")
    assert reglages() is None, reglages()
    g.p.add_init_script("Object.defineProperty(navigator, 'language', { get: () => localStorage.getItem('TELEPHONE') ?? 'fr-FR' })")
    telephone = lambda l: (g.js("localStorage.setItem('TELEPHONE', '%s'); void 0;" % l), g.open())
    telephone('en-GB')
    assert g.button('Begin').is_visible()
    telephone('fr-FR')
    assert g.button('Commencer').is_visible()
    g.press('Réglages', 0.3)
    g.p.get_by_role('button', name='English').click()
    assert json.loads(reglages()) == {'lang': 'en'}, reglages()
    telephone('fr-FR')
    assert g.button('Begin').is_visible(), 'le choix du joueur passe avant la langue du téléphone'
    return g, ''


def langues(b, U):
    """Aucun mot français en anglais, et l'inverse, y compris dans ce que dessine la toile."""

    def textes(o, l, r):
        if isinstance(o, dict):
            if 'fr' in o and 'en' in o:
                if o['fr'] != o['en']:
                    r.add(o[l])
            else:
                for v in o.values():
                    textes(v, l, r)
        elif isinstance(o, list):
            for v in o:
                textes(v, l, r)
        return r

    contenus = [J(n) for n in ('ui', 'civilisations', 'decouvertes', 'avenir', 'gens', 'themes', 'sources')]
    vus = {}
    for l, autre, loc in (('en', 'fr', 'en-GB'), ('fr', 'en', 'fr-FR')):
        interdits = textes(contenus, autre, set()) - textes(contenus, l, set())
        interdits |= {'fr': {'Syène', 'Alexandrie', 'Ptolémée', 'Cléopâtre', 'Alexandre'}, 'en': {'Syene', 'Alexandria', 'Ptolemy', 'Cleopatra', 'Alexander'}}[autre]
        g = Game(b, U, out=OUT, lang=loc, init=partie(**TOUT) + ';' + ESPION)
        assert g.js("document.documentElement.lang") == l
        lu = set()

        def lire(ou):
            t = g.js("[...document.querySelectorAll('#ui *')].flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).concat(e.ariaLabel || [])).filter(Boolean)")
            t += g.js('MT.moteur._draw(), [...LU]')
            faux = [x for x in t if x in interdits]
            assert not faux, '%s, %s : %s' % (l, ou, faux[:5])
            lu.update(t)

        lire('titre')
        for v in ('lieux', 'epoques', 'savoirs', 'inventions', 'gens', 'fils'):
            g.js("MT.vue.value = '%s'; MT.V.atlas(); void 0;" % v)
            lieu(g, 'atlas')
            lire(v)
        for c in ('egypte', 'grece', 'rome'):
            g.js("MT.V.versMonde('%s'); void 0;" % c)
            lieu(g, 'monde')
            lire(c)
        g.js('MT.V.musee(); void 0;')
        lieu(g, 'musee')
        lire('musée')
        for f in [{'k': 'fiche', 'id': i} for i in ORDRE] + [{'k': 'avenir', 'id': 'chine'}, {'k': 'avenir', 'id': 'zero'}, {'k': 'reglages'}, {'k': 'installer'}, {'k': 'credits'}]:
            g.js('MT.V.feuille.value = %s; void 0;' % json.dumps(f))
            g.run(0.2)
            lire(str(f))
        g.js('MT.V.feuille.value = null; void 0;')
        for id in ORDRE:
            for m in range(3):
                g.play(id, m)
                lire('%s %d' % (id, m))
        for id in ('cartouche', 'eratosthene'):
            g.play(id)
            finis(g, id)
            g.run(0.5)
            lire('fin ' + id)
        vus[l] = len(lu)
        assert not g.errors and not g.missing, (g.errors[:2], g.missing[:2])
        g.ctx.close()
    # changer de langue en jeu, sans recharger
    g = Game(b, U, out=OUT)
    g.press('Réglages', 0.3)
    g.press('English', 0.3)
    assert g.p.locator('.feuille h2').inner_text() == 'Settings'
    return g, '%(en)d textes lus en anglais, %(fr)d en français' % vus


ECRANS = [(320, 568, 'petit'), (375, 667, 'SE'), (393, 852, 'courant'), (430, 932, 'grand'), (852, 393, 'couché'), (820, 1180, 'tablette'), (1440, 900, 'ordinateur')]
MESURE = """(() => { const o = [], v = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width && r.height && s.visibility !== 'hidden' && s.display !== 'none'; };
  const dans = (e) => e.closest('.plan, .salles, .feuille, .vues');
  for (const e of document.querySelectorAll('#ui button, #ui h1, #ui p, #ui h2')) { if (!v(e) || e.closest('[inert]')) continue; const r = e.getBoundingClientRect(), n = (e.ariaLabel || e.textContent).trim().slice(0, 30);
    if (!dans(e) && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) o.push('hors écran : ' + n + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
    if (e.tagName === 'BUTTON' && (r.height < 43 || r.width < 43)) o.push('trop petit : ' + n + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') o.push('coupé : ' + n); }
  const b = [...document.querySelectorAll('.hud .rond, .barre .rond, .consigne, .trois button, .titre .bouton, .titre header, .nom, .atlas footer')].filter(v).filter((e) => !e.closest('[inert]')).map((e) => [e, e.getBoundingClientRect()]);
  for (const [e, r] of b) for (const [f, s] of b) { if (e === f || e.contains(f) || f.contains(e)) continue; const x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); if (x > 2 && y > 2) o.push('chevauche : ' + (e.ariaLabel || e.className) + ' / ' + (f.ariaLabel || f.className)); }
  return [...new Set(o)]; })()"""
ENCOCHE = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--sh:59px!important;--sb:34px!important}'; document.head.append(s); })"


def ecrans(b, U):
    """Du plus petit téléphone à l'ordinateur, avec et sans encoche : rien ne dépasse, ne se couvre ni ne se coupe."""
    mal = []
    for w, h, nom in ECRANS + [(393, 852, 'encoche')]:
        g = Game(b, U, w, h, out=OUT, init=partie(**TOUT) + (';' + ENCOCHE if nom == 'encoche' else ''))

        def voir(ou, photo=False):
            pose(g)
            mal.extend('%s, %s : %s' % (nom, ou, x) for x in g.js(MESURE))
            if photo:
                g.shot('ecran-%s-%s' % (nom, ou))

        voir('titre', True)
        g.js("MT.vue.value = 'lieux'; MT.V.atlas(); void 0;")
        lieu(g, 'atlas')
        voir('atlas', True)
        for c in ('egypte', 'grece', 'rome'):
            g.js("MT.V.versMonde('%s'); void 0;" % c)
            lieu(g, 'monde')
            voir(c, c == 'rome')
        g.js('MT.V.musee(); void 0;')
        lieu(g, 'musee')
        voir('musee', True)
        g.js("MT.V.feuille.value = { k: 'fiche', id: 'anticythere' }; void 0;")
        g.run(0.3)
        voir('fiche', True)
        g.js("MT.V.feuille.value = { k: 'reglages' }; void 0;")
        g.run(0.3)
        voir('reglages')
        g.js('MT.V.feuille.value = null; void 0;')
        if nom == 'couché':
            g.play('traineau')
            assert g.p.locator('.paysage').is_visible(), 'le téléphone couché doit être signalé'
            g.ctx.close()
            continue
        for id in ORDRE:
            g.play(id, 2)
            g.run(0.5)
            voir(id, id in ('anticythere', 'fontaines'))
            # tout ce que le joueur doit saisir est à l'écran
            m = geste(g)
            assert m, id
            assert all(8 < p['x'] < w - 8 and 50 < p['y'] < h - 8 for p in m['p']), '%s, %s : geste hors de portée %s' % (nom, id, [m['p'][0], m['p'][-1]])
        assert not g.errors, g.errors[:3]
        g.ctx.close()
    assert not mal, '%d défauts\n%s' % (len(mal), '\n'.join(mal[:40]))
    return None, '%d écrans' % (len(ECRANS) + 1)


def aides(b, U):
    """Le bouton d'aide montre toujours un geste utile ; il se signale quand on cherche longtemps ; tout a un nom au lecteur d'écran."""
    g = Game(b, U, out=OUT)
    for id in ORDRE:
        for m in range(3):
            g.play(id, m)
            if m:
                g.run(3)
                assert not g.js('!!MT.moteur.scene.doigt()'), '%s %d : la solution se montre sans être demandée' % (id, m)
            if m == 1:
                g.until("!!document.querySelector('.appel')", 12)
            g.press('Montrer le geste', 0.5)
            assert g.js('!!MT.moteur.scene.doigt()'), '%s, manche %d : le bouton d’aide ne montre rien' % (id, m)
            assert not g.js("!!document.querySelector('.appel')")
    sans = g.js("[...document.querySelectorAll('button, a')].filter((b) => !(b.ariaLabel || b.textContent.trim())).length")
    assert sans == 0
    # au clavier : une feuille s'ouvre, garde le focus, se ferme par Échap et le rend
    g.press('Retour', 1.2)
    lieu(g, 'monde')
    g.js('MT.V.musee(); void 0;')
    lieu(g, 'musee')
    r = g.button('Réglages')
    r.focus()
    g.p.keyboard.press('Enter')
    g.run(0.3)
    for _ in range(12):
        g.p.keyboard.press('Tab')
        assert g.js("!!document.activeElement.closest('.feuille')"), 'le focus sort de la feuille'
    g.p.keyboard.press('Escape')
    g.run(0.3)
    assert g.js("document.querySelector('.feuille') === null && document.activeElement.ariaLabel === 'Réglages'")
    return g, ''


def sons(b, U):
    """Le son démarre au premier geste, la musique suit le lieu, les réglages coupent vraiment."""
    g = Game(b, U, out=OUT)
    pose(g)
    g.press('Commencer', 1.2)
    lieu(g, 'jeu')
    assert g.js('MT.audio.etat()') == 'running', g.js('MT.audio.etat()')
    assert g.js('MT.audio.monde()') == 'egypte'
    g.run(6)
    for id in ORDRE:
        g.play(id)
        for _ in range(3):
            m = geste(g)
            copie(g, m) if m else g.run(0.3)
    vus = g.js('MT.audio.vus')
    assert len(vus) >= 5, vus
    g.js('MT.V.feuille.value = { k: "reglages" }; void 0;')
    g.run(0.3)
    g.p.get_by_role('switch', name='Musique').click()
    g.p.get_by_role('switch', name='Bruits').click()
    g.run(0.2)
    assert g.js('MT.settings.value.music === 0 && MT.settings.value.sfx === 0')
    g.open()
    assert g.js('MT.settings.value.music === 0'), 'le réglage doit être gardé'
    return g, 'bruits entendus : %s' % ', '.join(sorted(vus))


def hors_ligne(b, U):
    """Une fois ouvert, le jeu tient sans réseau."""
    g = Game(b, U, out=OUT, sw='allow', clock=False)
    end = time.time() + 60
    while g.js('MT.offline.value') != 'oui':
        assert time.time() < end, 'copie hors ligne absente : ' + g.js('MT.offline.value')
        time.sleep(0.3)
    g.ctx.set_offline(True)
    g.open()
    g.js("MT.V.joue('voute'); void 0;")
    end = time.time() + 30
    while g.js("MT.V.jeu.value !== 'voute'"):
        assert time.time() < end
        time.sleep(0.2)
    r = g.js("async () => (await Promise.all(['fonts/hiero.woff2', 'fonts/marcellus.woff2', 'icons/icon-180.png', 'licenses/tout.txt'].map((f) => fetch(f)))).every((r) => r.ok)")
    assert r, 'fichiers absents de la copie'
    # sans réseau, la demande d'une nouvelle version échoue sans bruit : c'est attendu
    g.errors[:] = [e for e in g.errors if 'ERR_INTERNET_DISCONNECTED' not in e and not e.endswith('/sw.js')]
    return g, ''


def mise_a_jour(b, U):
    """Une nouvelle version se propose d'elle-même hors des parties, et ne s'installe que si on la touche."""
    d = os.path.join(OUT, 'site')
    shutil.rmtree(d, ignore_errors=True)
    shutil.copytree(DIST, d)
    s = serve(d)
    g = Game(b, 'http://127.0.0.1:%d/' % s.server_port, out=OUT, sw='allow', clock=False)

    def attendre(x, n=60):
        end = time.time() + n
        while not g.js(x):
            assert time.time() < end, x
            time.sleep(0.3)

    attendre("MT.offline.value === 'oui'")
    f = os.path.join(d, 'sw.js')
    t = open(f, encoding='utf-8').read()
    open(f, 'w', encoding='utf-8').write(t.replace("KEY = 'mind-travel-", "KEY = 'mind-travel-suivante-"))
    g.open()
    attendre("!!document.querySelector('.maj')")
    g.js("MT.V.joue('caverne'); void 0;")
    attendre("MT.V.jeu.value === 'caverne'")
    assert not g.js("!!document.querySelector('.maj')"), 'pas de bandeau pendant une partie'
    g.js('MT.V.atlas(); void 0;')
    attendre("!!document.querySelector('.maj')")
    g.js('window.AVANT = 1; void 0;')
    g.p.get_by_role('button', name='Mettre à jour').click()
    end = time.time() + 40
    while True:
        try:
            if g.p.evaluate("() => !globalThis.AVANT && !!globalThis.MT?.moteur"):
                break
        except Exception:
            pass
        assert time.time() < end, 'la nouvelle version ne se charge pas'
        time.sleep(0.2)
    k = g.js('caches.keys()')
    assert len(k) == 1 and 'suivante' in k[0], k
    s.shutdown()
    return g, ''


def pannes(b, U):
    """Sans dessin possible, un message clair et un bouton. Sans stockage, le jeu se joue et le dit."""
    h = Game.__new__(Game)
    h.ctx = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR', service_workers='block')
    h.p = h.ctx.new_page()
    h.p.add_init_script('HTMLCanvasElement.prototype.getContext = () => null')
    h.p.goto(U)
    h.p.locator('#panne button').wait_for(timeout=20000)
    assert 'Relancer' in h.p.locator('#panne button').inner_text() and 'problème' in h.p.locator('#panne').inner_text()
    h.ctx.close()
    g = Game(b, U, out=OUT, init="Object.defineProperty(window, 'localStorage', { get() { throw new Error('fermé'); } }); Object.defineProperty(window, 'indexedDB', { get() { throw new Error('fermé'); } });")
    g.play('caverne')
    finis(g, 'caverne')
    g.js('MT.V.feuille.value = { k: "reglages" }; void 0;')
    g.run(0.3)
    assert 'privée' in g.p.locator('.feuille').inner_text()
    return g, ''


def singe(b, U):
    """Un enfant de deux ans tape partout, sans suite. Ensuite, n'importe qui peut reprendre et finir."""
    g = Game(b, U, out=OUT)
    r = random.Random(7)
    for id in ORDRE:
        g.play(id, r.randrange(3))
        for _ in range(26):
            P = [{'x': r.uniform(10, 383), 'y': r.uniform(110, 840)} for _ in range(r.randint(2, 4))]
            g.drag(*P, steps=5, dt=0.03, after=r.choice([0.05, 0.3, 0.8]))
            if g.js('!!MT.finie.value'):
                break
        assert g.js('MT.V.lieu.value') == 'jeu', g.state()
        x = g.js("(() => { const s = MT.moteur.scene, n = []; for (const k of ['x', 'r', 'rot', 'tour', 'tete', 'char']) if (typeof s[k] === 'number' && !Number.isFinite(s[k])) n.push(k); return n; })()")
        assert not x, (id, x)
        if not g.js('!!MT.finie.value'):
            finis(g, id, 260)
    return g, 'neuf expériences malmenées puis finies'


def budgets(b, U):
    """Un téléphone modeste doit suivre : poids à télécharger, calcul par image."""
    poids = sum(os.path.getsize(os.path.join(d, f)) for d, _, l in os.walk(DIST) for f in l if not d.endswith('licenses')) / 1024
    js = sum(os.path.getsize(os.path.join(d, f)) for d, _, l in os.walk(DIST) for f in l if f.endswith('.js')) / 1024
    g = Game(b, U, out=OUT, clock=False)
    # vingt secondes de jeu calculées d'une traite, l'eau des canaux comprise
    M = """(() => { const m = MT.moteur, s = m.scene; if (s.eau?.add) { const q = s.montre().path; s.down(q[0]); q.forEach((p) => s.move(p)); s.up(q.at(-1)); }
      const a = performance.now(); for (let i = 0; i < 1200; i++) s.tick(1 / 60); return (performance.now() - a) / 1200; })()"""
    calc = {}
    for id in ORDRE:
        g.js("MT.V.joue('%s', 2); void 0;" % id)
        end = time.time() + 15
        while g.js("MT.V.jeu.value !== '%s'" % id):
            assert time.time() < end
            time.sleep(0.1)
        calc[id] = g.js(M)
    assert max(calc.values()) < 6, calc
    assert poids < 1600, poids
    if 'development' not in open(os.path.join(DIST, 'app.js'), encoding='utf-8').read(200000):
        assert js < 600, js
    return g, 'total %d Ko, code %d Ko, calcul au plus %.2f ms par image (%s)' % (poids, js, max(calc.values()), max(calc, key=calc.get))


ESSAIS = [premier_lancement, ouverture, parcours_complet, echecs, atlas, musee, reprise, langues, ecrans, aides, sons, hors_ligne, mise_a_jour, pannes, singe, budgets]
if __name__ == '__main__':
    voulus = sys.argv[1:]
    ko = []
    with sync_playwright() as p:
        s = serve()
        b = browser(p)
        U = 'http://127.0.0.1:%d/' % s.server_port
        for f in ESSAIS:
            if voulus and f.__name__ not in voulus:
                continue
            t0 = time.time()
            try:
                g, note = f(b, U)
                if g:
                    assert not g.errors, 'erreurs : %s' % g.errors[:4]
                    assert not g.missing, g.missing[:4]
                    g.ctx.close()
                print('ok     %-18s %4.0f s  %s' % (f.__name__, time.time() - t0, note), flush=True)
            except Exception as e:
                ko.append(f.__name__)
                print('ÉCHEC  %-18s %4.0f s  %s' % (f.__name__, time.time() - t0, str(e)[:2600]), flush=True)
                traceback.print_exc()
                for c in b.contexts:
                    for q in c.pages:
                        try:
                            q.screenshot(path=os.path.join(OUT, 'echec-%s.png' % f.__name__), timeout=5000)
                        except Exception:
                            pass
                    c.close()
        b.close()
    print('%d essais, %d échecs' % (len(voulus or ESSAIS), len(ko)))
    sys.exit(1 if ko else 0)
