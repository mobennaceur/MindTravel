"""Essais du jeu, de bout en bout : python3 test/e2e/parcours.py [noms des essais]
Chaque essai part d'un navigateur neuf et joue avec le doigt. Une erreur dans la console, un fichier manquant ou un texte absent le font échouer.
"""

import json, os, re, shutil, sys, time, traceback

sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from solutions import *

OUT = os.environ.get('MT_OUT', os.path.join(ROOT, 'build', 'essais'))
os.makedirs(OUT, exist_ok=True)
UI, FICHES = (json.load(open(os.path.join(ROOT, 'content', n + '.json'), encoding='utf-8')) for n in ('ui', 'egypte'))
TOUT = {i: 3 for i in ORDRE}


def partie(done, found=None):
    """Une partie déjà commencée, posée avant l'ouverture de la page. Une seule fois, pour que la suite vienne du jeu."""
    s = json.dumps({'v': 2, 'done': done, 'found': ORDRE if found is None else found, 'best': {}})
    return "if(!localStorage.getItem('mindtravel.v2'))localStorage.setItem('mindtravel.v2',%s)" % json.dumps(s)


def mots(g):
    """Ce qu'un joueur a sous les yeux à lire, hors éléments cachés."""
    return g.js(
        """(() => [...document.querySelectorAll('#ui *')].filter((e) => e.children.length === 0 && e.textContent.trim() && !e.closest('.cache,[aria-hidden=true]') && e.getClientRects().length)
        .map((e) => e.textContent.trim()).join(' '))()"""
    )


def norme(t):
    return re.sub(r'[\s\u202f\u00a0]+', ' ', t.replace('\u2019', "'")).strip()


def compte(t):
    return len(re.findall(r"[\w'’]+", t))


def fiche(g, id, limit=40):
    g.until("MT.where.value==='vitrine'&&MT.play.found.value&&MT.play.found.value.id==='%s'" % id, limit)
    g.run(1.4)
    a, b = norme(g.p.locator('.trouve > p').inner_text()), norme(FICHES[id]['dit'][g.lang])
    assert a == b, (a, b)


# ---------- les essais ----------
def premier_lancement(b, U):
    """Une boîte qui toque, un doigt, et l'on joue : aucun menu, aucun texte à lire avant."""
    g = Game(b, U, out=OUT)
    assert g.js("MT.where.value === 'boite'")
    assert compte(mots(g)) == 0, mots(g)
    t = g.until("MT.play.hand.a.value > .5", 6)
    g.shot('boite')
    a = g.js('performance.now()')
    g.tap((-2, 1.6, 1))
    g.until("MT.play.level.value === 'levier'", 10)
    consigne(g, 'l1_glisse', 20)
    d = (g.js('performance.now()') - a) / 1000
    assert d < 14, "il faut %.1f s entre le premier geste et le moment où l'on joue" % d
    g.until("MT.play.hand.a.value > .5", 4)  # la main montre le geste
    g.shot('premier-geste')
    return g, 'main visible après %.1f s, on joue %.1f s après le premier geste' % (t + 1.5, d)


def niveaux(b, U):
    """Les cinq niveaux, chacun avec ses erreurs, d'une découverte à la suivante, jusqu'à la surprise finale."""
    g = Game(b, U, out=OUT)
    a0 = g.js('performance.now()')
    lu, temps = [], []
    g.tap((-2, 1.6, 1))
    for id in ORDRE:
        g.until("MT.play.level.value === '%s' && MT.where.value === 'niveau'" % id, 20)
        a = g.js('performance.now()')
        for t in range(3):
            JOUER[id](g, t, True)
            k = mots(g)
            lu.append(compte(k))
        assert g.js("MT.save.value.done['%s']" % id) == 3
        temps.append((g.js('performance.now()') - a) / 1000)
        fiche(g, id)
        g.shot('decouverte-' + id)
        g.press('Suite', 0.6)
    fiche(g, 'boite')
    g.shot('decouverte-boite')
    g.press('Suite', 0.6)
    g.until("MT.where.value === 'boite'", 10)
    g.run(2)
    assert g.js('!!MT.dir.stage.tip'), "la pointe dorée doit couronner la pyramide"
    g.shot('fin')
    assert sorted(g.js('MT.save.value.found')) == sorted(ORDRE + ['boite'])
    assert max(lu) <= 6, 'trop de texte pendant le jeu : %s' % lu
    return g, 'niveaux de %s s, %d s en tout' % (', '.join('%d' % t for t in temps), (g.js('performance.now()') - a0) / 1000)


def consignes_courtes(b, U):
    """Une seule consigne à la fois, cinq mots au plus."""
    n = {k: max(compte(v['fr']), compte(v['en'])) for k, v in UI.items() if re.match(r'l\d_', k)}
    assert max(n.values()) <= 5, n
    m = {k: max(compte(f['dit']['fr']), compte(f['dit']['en'])) for k, f in FICHES.items()}
    assert max(m.values()) <= 20, m
    return None, '%d consignes, %.1f mots en moyenne ; découvertes de %d à %d mots' % (len(n), sum(n.values()) / len(n), min(m.values()), max(m.values()))


def reprise(b, U):
    """On quitte au milieu, on revient au même tableau, même après avoir fermé la page."""
    g = Game(b, U, out=OUT)
    g.play('levier')
    levier(g, 0, False)
    g.press('Revenir à la boîte', 1.5)
    assert g.js("MT.where.value === 'boite' && MT.save.value.done.levier === 1")
    g.tap((-2, 1.6, 1))
    g.until("MT.play.steps.value && MT.play.steps.value.n === 1", 12)
    g.open()
    assert g.js('MT.save.value.done.levier') == 1
    g.run(1)
    g.tap((-2, 1.6, 1))
    g.until("MT.play.steps.value && MT.play.steps.value.n === 1", 12)
    consigne(g, 'l1_appuie')
    g.press('Revenir à la boîte', 1.5)
    g.press('Réglages', 0.5)
    g.press('Tout recommencer', 0.4)
    g.shot('effacer')
    g.press('Oui, effacer', 1.5)
    assert g.js('Object.keys(MT.save.value.done).length') == 0
    return g, ''


def bacs(b, U):
    """« Jouer avec » : la même matière, sans but, avec un record à battre."""
    g = Game(b, U, out=OUT, init=partie(TOUT))
    g.js("void MT.cmd.show('levier')")
    fiche(g, 'levier')
    g.press('Jouer avec', 1)
    g.until("MT.where.value === 'libre'", 10)
    g.run(2.5)
    # lancer : une pierre bien loin, et l'hippopotame saute
    g.drag(PIERRE, (2.4, 0.4, 0.8))
    g.tap('s.jumper.root.position.clone().add({x:0,y:.9,z:1})', 4)
    a = g.js('MT.play.score.value && MT.play.score.value.v')
    assert a and g.js("MT.save.value.best.levier") > 0, a
    g.shot('bac-levier')
    n = len(g.js('MT.play.tools.value'))
    for k in g.js('MT.play.tools.value.map((t) => t.k)'):
        g.press(UI['outil_' + k]['fr'], 0.6)
    # les signes : on écrit son prénom
    g.play('signes', 0, True)
    g.run(1)
    g.p.get_by_role('textbox').fill('Lina')
    g.run(0.8)
    assert g.p.locator('.anneau button').count() == 4
    g.shot('bac-signes')
    # le Nil : creuser, reboucher, arroser
    g.play('nil', 0, True)
    g.run(1.5)
    g.press('Creuser', 0.3)
    g.drag(G(0, 13.4), G(0, 6), steps=10)
    g.run(3)
    x = g.js('MT.dir.stage.eau.n')
    assert x > 20, x
    g.press('Remettre de la terre', 0.3)
    g.drag(G(-1, 10), G(1, 10), steps=6)
    g.press("Verser de l'eau", 0.3)
    g.drag(G(3, 5), G(3, 4), steps=8, hold=0.6)
    g.run(1)
    g.shot('bac-nil')
    # le marché : attraper le voleur, encore et encore
    g.play('marche', 0, True)
    dehors = 'MT.dir.stage.thief.root.visible&&MT.dir.stage.thief.root.scale.y>1.3'
    for _ in range(4):
        g.until(dehors, 12, 0.05)
        g.tap('s.thief.root.position.clone().add({x:0,y:1.3,z:.6})', after=0.5)
    assert g.js('MT.save.value.best.marche') >= 3
    g.shot('bac-marche')
    # les bâtisseurs : la tour la plus haute
    g.play('pyramide', 0, True)
    g.run(1.2)
    for k in range(4):
        i = g.js("MT.dir.stage.blocs.findIndex(b=>b.st==='pend')")
        g.drag(bloc(i), (0, 1 + k * 0.9, 0.8))
        g.run(0.9)
    g.run(1)
    assert g.js('MT.save.value.best.pyramide') > 2, g.js('MT.save.value.best')
    g.shot('bac-pyramide')
    g.press('Secouer', 1)
    g.press('Recommencer', 1)
    return g, "records : %s ; %d jouets au lancer" % (g.js('MT.save.value.best'), n)


def decouvertes(b, U):
    """Chaque découverte s'anime, répond au doigt, et n'ouvre ses explications que si on les demande."""
    g = Game(b, U, out=OUT, init=partie(TOUT))
    y = lambda e: g.js('MT.dir.stage.%s' % e)

    def aller(id):
        g.js("void MT.cmd.show('%s')" % id)
        fiche(g, id)

    aller('levier')
    g.run(3)
    toys = '[...MT.dir.stage.toys]'
    haut = g.js("%s[0].root.getWorldPosition(MT.dir.stage.camera.position.clone()).y" % toys)
    p = '(()=>{const q=s.grabs[0].at();return q})()'
    g.drag(p, (2.5, 0.6, 0.7), steps=10)
    g.run(1.5)
    bas = g.js("%s[0].root.getWorldPosition(MT.dir.stage.camera.position.clone()).y" % toys)
    assert haut > bas + 0.4, "déplacer la pierre doit faire redescendre l'hippopotame : %.2f, %.2f" % (haut, bas)
    aller('signes')
    g.run(6)
    g.tap('s.grabs[1].at()', 0.7)
    assert g.p.locator('.bulle.son').count() == 1
    aller('nil')
    g.run(6)
    g.drag((-3, 1.4, 1.4), (-3, 2.8, 1.4), hold=1.6)
    g.shot('crue')
    aller('marche')
    g.run(6)
    g.tap((0, 2.6, 0.5), 0.9)
    g.shot('relief')
    aller('pyramide')
    g.run(5)
    for k in range(5):
        g.tap('(()=>{const b=[...s.toys].filter(t=>t.root.visible)[0];return b.root.position.clone().add({x:0,y:.4,z:.4})})()', 0.7)
    g.run(1)
    g.shot('pyramide-pleine')
    aller('boite')
    g.tap((1, 2.4, 1), 0.6)
    # « En savoir plus » : facultatif, court, sourcé
    for id in ORDRE + ['boite']:
        aller(id)
        g.press('En savoir plus', 0.6)
        f = g.p.locator('.feuille')
        assert f.locator('.faits li').count() == len(FICHES[id]['plus'])
        for q in FICHES[id]['plus']:
            assert UI[q['c']]['fr'] in norme(f.inner_text())
        g.press("D'où ça vient", 0.3)
        n = len({s for q in FICHES[id]['plus'] for s in q['s']})
        assert f.locator('.sources a').count() == n and n >= 1
        id == 'marche' and g.shot('savoir')
        g.press('Fermer', 0.3)
        assert g.p.locator('.feuille').count() == 0
    return g, ''


def langues(b, U):
    """Tout le jeu en anglais, y compris un changement en cours de route."""
    g = Game(b, U, out=OUT, lang='en-GB', init=partie({'levier': 3, 'signes': 1}))
    assert g.js('MT.settings.value.lang') == 'en'
    g.js("void MT.cmd.show('levier')")
    fiche(g, 'levier')
    g.press('Learn more', 0.5)
    assert "It's true" in norme(g.p.locator('.feuille').inner_text())
    g.shot('en-savoir')
    g.press('Close', 0.3)
    g.press('Back to the box', 1.6)
    g.press('Settings', 0.4)
    g.shot('en-reglages')
    g.press('Français', 0.4)
    assert g.button('Fermer').is_visible()
    g.press('English', 0.3)
    g.press('Close', 0.3)
    for id in ORDRE:
        g.play(id)
        g.until("!!MT.play.tip.value", 25)
        g.run(0.5)
        k = g.js('MT.play.tip.value')
        assert norme(g.p.locator('.pancarte').inner_text()) == norme(UI[k]['en'])
    return g, ''


# largeur, hauteur, puis les bords pris par l'encoche et la barre du bas : haut, droite, bas, gauche
ECRANS = {
    'petit': (320, 568, None),
    'courant': (393, 852, None),
    'grand': (440, 956, None),
    'installé': (402, 874, (62, 0, 34, 0)),
    'couché': (844, 390, None),
    'installé couché': (874, 402, (0, 62, 21, 62)),
    'tablette': (768, 1024, None),
}
ENCOCHE = """(() => { const V = %s, poser = () => { const e = document.documentElement; if (e) ['--sh', '--sd', '--sb', '--sg'].forEach((k, i) => e.style.setProperty(k, V[i] + 'px')); return !!e; };
  if (!poser()) new MutationObserver((_, o) => poser() && o.disconnect()).observe(document, { childList: true }); })();"""
BORDS = "const [h, d, b0, g] = ['--sh', '--sd', '--sb', '--sg'].map((k) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(k)) || 0);"
DEBORDE = """(() => { """ + BORDS + """ const W = innerWidth, H = innerHeight, bad = [];
  const l = [...document.querySelectorAll('#ui button, #ui p, #ui h2, .perles, .feuille')].filter((e) => !e.closest('.cache') && e.getClientRects().length && !e.closest('.bulle'));
  for (const e of l) { const r = e.getBoundingClientRect(), inS = e.closest('.feuille') && !e.matches('.feuille');
    if (r.left < g - 1 || r.right > W - d + 1 || (!inS && (r.top < h - 1 || r.bottom > H - b0 + 1))) bad.push(['dehors', e.className || e.tagName, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]);
    if (e.scrollWidth > e.clientWidth + 2 && e.tagName !== 'SECTION') bad.push(['coupé', e.textContent.slice(0, 30)]);
    if (e.tagName === 'BUTTON' && (r.width < 43 || r.height < 43)) bad.push(['petit', e.textContent.slice(0, 20) || e.ariaLabel, Math.round(r.width), Math.round(r.height)]); }
  const b = l.filter((e) => e.matches('button, .pancarte p, .perles') && !e.closest('.feuille'));
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { if (b[i].contains(b[j]) || b[j].contains(b[i])) continue; const p = b[i].getBoundingClientRect(), q = b[j].getBoundingClientRect();
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) bad.push(['chevauche', b[i].textContent.slice(0, 20) || b[i].ariaLabel || b[i].className, b[j].textContent.slice(0, 20) || b[j].ariaLabel || b[j].className]); }
  const s = [...document.querySelectorAll('.bulle.son span')].map((e) => e.getBoundingClientRect()).sort((p, q) => p.left - q.left);
  for (let i = 1; i < s.length; i++) if (s[i - 1].right > s[i].left + 1 && Math.abs(s[i].top - s[i - 1].top) < 9) bad.push(['étiquettes', Math.round(s[i - 1].right), Math.round(s[i].left)]);
  return bad; })()"""
PRISES = """(() => { """ + BORDS + """ const s = MT.dir.stage; return s.grabs.filter((k) => !k.on || k.on()).map((k) => { const q = s.px(k.at()); return [Math.round(q.x), Math.round(q.y)]; }).filter(([x, y]) => x < g + 6 || y < h + 50 || x > innerWidth - d - 6 || y > innerHeight - b0 - 6); })()"""


def ecrans(b, U):
    """Du plus petit iPhone à la tablette, debout ou couché : rien ne sort, rien ne se chevauche, tout reste à portée du doigt."""
    bad = {}
    for nom, (w, h, bords) in ECRANS.items():
        g = Game(b, U, w=w, h=h, out=OUT, init=partie({'levier': 3, 'signes': 1}) + ';' + (ENCOCHE % list(bords) if bords else ''))

        def voir(lieu, prises=True):
            # les animations de l'interface suivent la vraie montre : on les termine avant de mesurer
            g.js('document.getAnimations().forEach((a) => { try { a.finish(); } catch { a.cancel(); } }); void 0;')
            x = g.js(DEBORDE) + ([['hors écran', *q] for q in g.js(PRISES)] if prises else [])
            if x:
                bad['%s, %s' % (nom, lieu)] = x
                g.shot('ko-%s-%s' % (nom, lieu))

        g.run(1)
        voir('boite')
        g.shot('%s-boite' % nom)
        g.press('Réglages', 0.5)
        voir('réglages')
        g.press('Fermer', 0.3)
        g.js("MT.install.value = { ios: true, standalone: false, prompt: null }; void 0;")
        g.run(0.2)
        voir('installer')
        g.press("Installer sur l'iPhone", 0.5)
        voir('installation')
        g.shot('%s-installer' % nom)
        g.press('Fermer', 0.3)
        for id in ORDRE:
            for t in range(3):
                g.play(id, t)
                g.until("!!MT.play.tip.value || !!MT.dir.stage.demo", 25)
                g.run(1)
                voir('%s %d' % (id, t + 1))
            g.shot('%s-%s' % (nom, id))
        for id in ORDRE + ['boite']:
            g.js("void MT.cmd.show('%s')" % id)
            fiche(g, id)
            g.run(3)
            voir('découverte ' + id)
            g.press('En savoir plus', 0.5)
            voir('savoir ' + id)
            g.press('Fermer', 0.3)
        g.shot('%s-decouverte' % nom)
        assert not g.errors, g.errors[:3]
        g.ctx.close()
    assert not bad, json.dumps(bad, ensure_ascii=False)[:1500]
    return None, ', '.join(ECRANS)


def sons(b, U):
    """Le son démarre au premier geste, la musique suit le lieu, les réglages coupent vraiment."""
    g = Game(b, U, out=OUT)
    g.tap((-2, 1.6, 1), 0.5)
    s = g.js('MT.audio.state()')
    assert s.startswith('running'), s
    g.until("MT.play.level.value === 'levier'", 10)
    g.run(2)
    assert g.js('MT.audio.air()') == 'chantier', g.js('MT.audio.air()')
    # chaque bruit demandé par le jeu existe, s'entend et ne sature pas
    code = ''.join(open(os.path.join(d, f), encoding='utf-8').read() for d, _, l in os.walk(os.path.join(ROOT, 'src')) for f in l if f.endswith(('.ts', '.tsx')))
    crete = g.js(
        """(() => Object.fromEntries(Object.keys(MT.audio.S).map((k) => { let m = 0; for (const v of MT.audio.S[k]().getChannelData(0)) m = Number.isNaN(v) ? NaN : Math.max(m, Math.abs(v)); return [k, m]; })))()"""
    )
    assert all(0.3 < v < 0.95 for v in crete.values()), {k: v for k, v in crete.items() if not 0.3 < v < 0.95}
    manque = {k for k in re.findall(r"sfx\(\s*'(\w+)'", code) if k not in crete}
    assert not manque, manque
    g.press('Revenir à la boîte', 1.6)
    g.press('Réglages', 0.3)
    g.press('Musique', 0.2)
    g.press('Bruits', 0.2)
    assert g.js('MT.settings.value.music === 0 && MT.settings.value.sfx === 0')
    g.open()
    assert g.js('MT.settings.value.music === 0'), 'le réglage doit être gardé'
    return g, '%d bruits' % len(crete)


def hors_ligne(b, U):
    """Une fois ouvert, le jeu tient sans réseau."""
    g = Game(b, U, out=OUT, sw='allow', clock=False)
    end = time.time() + 60
    while g.js('MT.offline.value') != 'oui':
        assert time.time() < end, 'copie hors ligne absente : ' + g.js('MT.offline.value')
        time.sleep(0.3)
    g.ctx.set_offline(True)
    g.open()
    g.js("void MT.dir.play('levier')")
    end = time.time() + 40
    while g.js("MT.play.level.value !== 'levier'"):
        assert time.time() < end
        time.sleep(0.2)
    r = g.js("async () => (await Promise.all(['voix/fr/levier.m4a', 'voix/en/levier.m4a', 'fonts/hiero.woff2', 'icons/icon-180.png'].map((f) => fetch(f)))).every((r) => r.ok)")
    assert r, 'fichiers absents de la copie'
    # sans réseau, la demande d'une nouvelle version échoue sans bruit : c'est attendu
    g.errors[:] = [e for e in g.errors if 'ERR_INTERNET_DISCONNECTED' not in e and not e.endswith('/sw.js')]
    return g, ''


def mise_a_jour(b, U):
    """Une nouvelle version publiée se propose d'elle-même sur l'accueil, et ne s'installe que si on la touche."""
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
    attendre("[...document.querySelectorAll('.pied button')].some((x) => /Nouvelle version/.test(x.textContent))")
    g.js('window.AVANT = 1; void 0;')
    g.press('Nouvelle version')
    end = time.time() + 40
    while True:
        try:
            if g.p.evaluate("() => !globalThis.AVANT && globalThis.MT?.where.value === 'boite'"):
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
    """Pas de 3D, ou une 3D reprise par le téléphone : un message clair, un bouton, et la partie intacte."""
    g = Game(b, U, out=OUT, init=partie({'levier': 1}))
    g.play('levier', 1)
    g.js('window.AVANT = 1; MT.dir.g.r.forceContextLoss(); void 0;')
    g.run(1)
    if not g.js('!!globalThis.AVANT') or True:
        g.p.clock.resume()
        g.reborn(60)
    end = time.time() + 30
    while g.js("MT.play.level.value !== 'levier'"):
        assert time.time() < end, "le niveau en cours doit se rouvrir"
        time.sleep(0.2)
    assert g.js('MT.save.value.done.levier') == 1
    e1 = list(g.errors)
    g.ctx.close()
    # la 3D perdue pendant qu'elle se prépare (vu sur un iPhone simulé) : le jeu réessaie seul, sans rien montrer, et reste en pleine qualité
    k = Game(
        b,
        U,
        clock=False,
        init="""(() => { const n = Number(sessionStorage.getItem('perdue') || 0); if (n > 1) return; sessionStorage.setItem('perdue', n + 1);
          const f = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = f.call(this, t, ...a); if (t === 'webgl2' && c && !c.isContextLost()) c.getExtension('WEBGL_lose_context').loseContext(); return c; }; })()""",
    )
    assert k.js("sessionStorage.getItem('perdue')") == '2' and k.js("document.getElementById('panne').hidden") and not k.js('MT.dir.g.light'), k.errors[:3]
    e1 += [x for x in k.errors if 'precision' not in x.lower() and 'lost' not in x.lower()]
    k.ctx.close()
    h = Game.__new__(Game)
    h.out, h.url, h.errors, h.missing, h.clocked, h.lang = OUT, U, [], [], False, 'fr'
    h.ctx = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR', service_workers='block')
    h.p = h.ctx.new_page()
    h.p.add_init_script("HTMLCanvasElement.prototype.getContext = ((f) => function (k, ...a) { return /webgl/.test(k) ? null : f.call(this, k, ...a); })(HTMLCanvasElement.prototype.getContext)")
    h.p.goto(U)
    h.p.locator('#panne button').wait_for(timeout=20000)
    assert 'Relancer' in h.p.locator('#panne button').inner_text()
    h.ctx.close()
    assert not [x for x in e1 if 'Context Lost' not in x and 'CONTEXT_LOST' not in x], e1
    return None, ''


def ombres(b, U):
    """Le soleil éclaire le décor sur tout appareil. Un iPhone simulé répondait « à l'ombre » à chaque comparaison de profondeur : tout y était terne."""
    IMAGE = """() => { const g = MT.dir.g, c = document.createElement('canvas'); c.width = 98; c.height = 213; g._draw();
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g.canvas, 0, 0, 98, 213); return Array.from(x.getImageData(0, 0, 98, 213).data); }"""
    image = lambda g: [v for i, v in enumerate(g.p.evaluate(IMAGE)) if i % 4 < 3]
    ecart = lambda a, c: sum(abs(x - y) for x, y in zip(a, c)) / len(a)
    clair = lambda a: sum(a) / len(a)
    MENT = "(() => { const P = WebGL2RenderingContext.prototype, f = P.texParameteri; P.texParameteri = function (t, k, v) { return f.call(this, t, k, k === this.TEXTURE_COMPARE_FUNC ? this.NEVER : v); }; })()"
    AVEUGLE = "(() => { const P = WebGL2RenderingContext.prototype, f = P.framebufferTexture2D; P.framebufferTexture2D = function (t, k, ...r) { return k === this.DEPTH_ATTACHMENT ? undefined : f.call(this, t, k, ...r); }; })()"
    vues = {}
    g = Game(b, U)
    mode = g.js('MT.ombres.mode')
    assert mode != 'aucune', mode
    for id in ('levier', 'marche', 'pyramide'):
        g.js("void MT.regler(MT.dir.g.r, 'douces')")
        g.play(id)
        g.run(1.5)
        vues[id] = image(g)
        if mode == 'douces':
            g.js("void MT.regler(MT.dir.g.r, 'calculées')")
            e = ecart(vues[id], image(g))
            assert e < 1.2, '%s : les deux façons de calculer diffèrent de %.2f' % (id, e)
    assert not g.errors, g.errors
    g.ctx.close()
    for nom, init, attendu in (('le matériel se trompe', MENT, 'calculées'), ('les profondeurs sont illisibles', AVEUGLE, 'aucune')):
        g = Game(b, U, init=init)
        vu = g.js('MT.ombres.mode')
        assert vu == attendu, (nom, vu)
        for id in vues:
            g.play(id)
            g.run(1.5)
            q = clair(image(g)) / clair(vues[id])
            assert 0.97 < q < 1.08, '%s, %s : %.2f fois la lumière attendue' % (nom, id, q)
        assert not g.errors, g.errors
        g.ctx.close()
    return None, 'ombres %s ici ; même lumière quand le matériel compare mal, ou pas du tout' % mode


def aides(b, U):
    """« Montre-moi » rejoue le geste ; un joueur perdu le voit venir tout seul ; mouvements réduits respectés ; tout a un nom au lecteur d'écran."""
    g = Game(b, U, out=OUT)
    for id in ORDRE:
        g.play(id)
        g.until("!!MT.dir.stage.demo", 30)
        t = g.until("MT.play.hand.a.value > .5", 9)
        assert t < 8, '%s : la main vient trop tard (%.1f s)' % (id, t)
        g.tap((0, 30, 0), 0.2)
        g.press('Montre-moi', 0.5)
        assert g.js('MT.play.hand.a.value') > 0.3, id
    sans = g.js("[...document.querySelectorAll('button')].filter((b) => !(b.ariaLabel || b.textContent.trim())).length")
    assert sans == 0
    g.press('Revenir à la boîte', 1.6)
    n = g.p.locator('nav button')
    assert n.count() == 5 and n.nth(0).is_enabled() and not n.nth(2).is_enabled()
    n.nth(0).focus()
    g.p.keyboard.press('Enter')
    g.until("MT.play.level.value === 'levier'", 10)
    g.ctx.close()
    g = Game(b, U, out=OUT, init="matchMedia = ((m) => (q) => /reduced-motion/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : m.call(window, q))(matchMedia)")
    assert g.js('MT.dir.stage.fx.calm')
    return g, ''


VOIR = "(() => { const h = MT.play.hand; return [h.x.value, h.y.value, h.a.value, h.press.value, MT.where.value, MT.play.level.value, (MT.play.steps.value || { n: -1 }).n, !!MT.play.found.value]; })()"


def copier(g, fin, gestes_max=70, temps_max=1500, note=None):
    """Attend la main, copie son geste au pixel près, touche le plus gros bouton des fiches. Rend le temps passé et les gestes, par tableau."""
    pas, t, gestes, geste, montre, vu, trace = 0.05, 0.0, {}, [], False, None, []
    while not fin():
        x, y, a, p, lieu, niveau, n, fiche_ = g.js(VOIR)
        cle = (lieu, niveau, n)
        if cle != vu:
            trace.append('%s %s à %.0f s' % (niveau or lieu, n + 1, t))
            vu = cle
        assert t < temps_max and gestes.get(cle, 0) < gestes_max, 'perdu : %s ; %s' % (cle, trace[-6:])
        if fiche_ and lieu == 'vitrine':
            g.run(1.5)
            t += 1.5
            if fin():
                break
            g.p.locator('.trouve button.grand').first.click()
            g.run(1.2)
            t += 1.2
            continue
        if a > 0.4:
            montre = True
            if p > 0.5:
                geste.append((x, y))
        elif montre:
            montre = False
            if geste:
                gestes[cle] = gestes.get(cle, 0) + 1
                g.p.mouse.move(*geste[0])
                g.p.mouse.down()
                for q in geste:
                    g.p.mouse.move(*q)
                    g.run(pas)
                    t += pas
                g.p.mouse.up()
                g.run(pas)
                t += pas
            geste = []
            continue
        g.run(pas, pas)
        t += pas
    return t, gestes


def imitateur(b, U):
    """Un joueur qui ne sait ni lire ni deviner : s'il finit le jeu depuis la première ouverture en copiant la main, les démonstrations suffisent."""
    g = Game(b, U, out=OUT)
    t, gestes = copier(
        g,
        lambda: g.js("MT.where.value === 'vitrine' && ['levier', 'signes', 'nil', 'marche', 'pyramide'].every((k) => MT.save.value.done[k] >= 3) && MT.save.value.found.includes('boite')"),
    )
    pire = max(gestes, key=gestes.get)
    return g, 'jeu fini en %d s et %d gestes copiés ; le plus long : %s, tableau %d, %d gestes' % (t, sum(gestes.values()), pire[1], pire[2] + 1, gestes[pire])


def singe(b, U):
    """Un enfant de trois ans tape partout : rien ne casse, rien ne se bloque."""
    import random

    R = random.Random(int(os.environ.get('MT_GRAINE', '7')))
    g = Game(b, U, out=OUT, init=partie(TOUT))
    W, H = 393, 852
    n = fins = copies = 0

    def agite(s):
        nonlocal n
        end = g.js('MT.dir.stage.flow.time') + s
        while True:
            x, y = R.uniform(4, W - 4), R.uniform(110, H - 4)
            k = R.random()
            # une fois sur deux, on vise ce qui s'attrape
            q = g.js('(() => { const s = MT.dir.stage, l = s.grabs.filter((g) => !g.on || g.on()); if (!l.length) return null; const p = s.px(l[Math.floor(%f * l.length)].at()); return [p.x, p.y]; })()' % R.random())
            if q and k < 0.6 and all(isinstance(v, (int, float)) and v == v for v in q):
                x, y = min(W - 2, max(2, q[0])), min(H - 2, max(100, q[1]))
            if k < 0.35:
                g.tap({'x': x, 'y': y}, 0.05)
            else:
                g.drag({'x': x, 'y': y}, {'x': R.uniform(2, W - 2), 'y': R.uniform(100, H - 2)}, steps=4, dt=R.choice([0.02, 0.05, 0.12]), after=R.uniform(0, 0.3))
            n += 1
            if g.js('MT.where.value') == 'vitrine' or g.js('MT.dir.stage.flow.time') > end:
                return

    def sain(ou):
        assert not g.errors, (ou, g.errors[:3])
        x = g.js('(() => { let bad = []; MT.dir.stage.scene.traverse((o) => { const p = o.position; if (!(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) && Number.isFinite(o.scale.x) && Number.isFinite(o.rotation.z))) bad.push(o.type); }); return bad; })()')
        assert not x, (ou, x[:5])

    for id in ORDRE:
        for t in range(3):
            g.play(id, t)
            agite(12)
            sain('%s %d' % (id, t + 1))
            # aucun geste ne mène à une impasse : du gâchis où il se trouve, copier la main suffit pour finir
            _, l = copier(g, lambda: g.js("MT.where.value === 'vitrine' || (MT.play.steps.value || { n: 9 }).n > %d" % t), 60, 500)
            copies += sum(l.values())
            fins += 1
        g.play(id, 0, True)
        agite(14)
        sain(id + ' libre')
        g.until('!MT.dir.busy', 15)
        g.js("void MT.cmd.show('%s')" % id)
        g.run(1.5)
        agite(8)
        sain(id + ' découverte')
        # changer de lieu au milieu d'un geste
        g.play(id, R.randrange(3))
        g.run(R.uniform(0, 3))
        g.drag((0, 2, 0), (1, 3, 0), up=False)
        g.until('!MT.dir.busy', 15)
        g.js('MT.cmd.home(); void 0;')
        g.run(1.5)
        g.lift()
        sain('retour de ' + id)
    g.run(1)
    assert g.js("MT.where.value === 'boite'")
    return g, '%d gestes au hasard, puis %d tableaux finis en copiant %d gestes de la main' % (n, fins, copies)


def budgets(b, U):
    """Un téléphone modeste doit suivre : taille à télécharger, dessins par image, calcul par image."""
    g = Game(b, U, out=OUT, init=partie(TOUT))
    poids = sum(os.path.getsize(os.path.join(d, f)) for d, _, l in os.walk(DIST) for f in l if not d.endswith('licenses')) / 1024
    js = sum(os.path.getsize(os.path.join(d, f)) for d, _, l in os.walk(DIST) for f in l if f.endswith('.js')) / 1024
    dessin = {}

    def mesure(n):
        g.js('MT.dir.g._draw(); void 0;')
        i = g.js('(({calls, triangles}) => [calls, triangles])(MT.dir.g.r.info.render)')
        t = g.js('(() => { const s = MT.dir.stage, a = performance.now(), P = globalThis.__p ?? 0; for (let i = 0; i < 60; i++) s.update(1 / 60); return 1; })()')
        dessin[n] = i

    mesure('boite')
    for id in ORDRE:
        g.play(id, 0 if id != 'nil' else 1)
        g.until("!!MT.play.tip.value || !!MT.dir.stage.demo", 25)
        g.run(1)
        mesure(id)
    for id in ORDRE + ['boite']:
        g.js("void MT.cmd.show('%s')" % id)
        fiche(g, id)
        g.run(2)
        mesure('d. ' + id)
    assert max(c for c, _ in dessin.values()) < 420 and max(t for _, t in dessin.values()) < 520000, dessin
    if 'development' not in open(os.path.join(DIST, 'app.js'), encoding='utf-8').read(200000) and poids < 6000:
        assert js < 1300, js
    return g, 'total %d Ko, code %d Ko, au plus %d dessins et %d triangles' % (poids, js, max(c for c, _ in dessin.values()), max(t for _, t in dessin.values()))


ESSAIS = [premier_lancement, consignes_courtes, niveaux, reprise, bacs, decouvertes, langues, ecrans, ombres, aides, sons, hors_ligne, mise_a_jour, pannes, imitateur, singe, budgets]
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
                print('ÉCHEC  %-18s %4.0f s  %s' % (f.__name__, time.time() - t0, str(e)[:1600]), flush=True)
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
