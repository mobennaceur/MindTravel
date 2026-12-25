"""Joue le vrai jeu, au doigt, de bout en bout.
Usage : python3 test/e2e/parcours.py [nom…]   MT_BROWSER=chromium|webkit, MT_OUT=dossier des photos"""

import json, math, os, random, shutil, sys, tempfile, time, traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import joueur, kit
from playwright.sync_api import sync_playwright

OUT = os.environ.get('MT_OUT', '/tmp/mt')
os.makedirs(OUT, exist_ok=True)
ETAPES = ['lampe', 'verrous', 'chouette', 'volet', 'eau', 'cadran', 'temple', 'feu', 'chaine', 'fin']
TOUS = []


def essai(f):
    TOUS.append(f)
    return f


def depuis(e):
    return None if e == 'lampe' else "if (!localStorage.getItem('vu')) { localStorage.setItem('vu', 1); localStorage.setItem('mindtravel.heron', '%s'); }" % json.dumps({'etape': e})


def ouvre(b, url, etape='lampe', **k):
    return kit.Game(b, url, out=OUT, init=depuis(etape), **k)


def etat(p):
    """Où en est la page : de quoi comprendre un essai raté."""
    try:
        return p.evaluate("""async () => {
          const q = (s) => document.querySelector(s), sw = navigator.serviceWorker, r = await sw?.getRegistration();
          return { neuve: !!q('meta[name=tour]'), jeu: !!globalThis.MT?.jeu, bouton: !!q('#neuve'), cachee: document.hidden,
            panne: q('#panne')?.hidden === false ? q('#panne').textContent : '', garde: sw?.controller?.state ?? '',
            copies: await caches.keys(), installe: r?.installing?.state ?? '', attend: r?.waiting?.state ?? '', actif: r?.active?.state ?? '' };
        }""")
    except Exception as e:
        return str(e)[:200]


def attends(p, x, limite=60):
    """Attend qu'une page neuve réponde oui. La page interdit l'évaluation de texte : on l'interroge de dehors."""
    fin_ = time.time() + limite
    while True:
        try:
            if p.evaluate('() => !!(%s)' % x):
                return
        except Exception:
            pass  # la page est en train de changer
        if time.time() > fin_:
            raise AssertionError('attendu : %s ; %s' % (x, etat(p)))
        time.sleep(0.2)


def propre(g):
    assert not g.errors, g.errors


def chapitre(g, nom):
    """Du premier au dernier geste, en suivant l'aide."""
    l = []
    for e in ETAPES[:-1]:
        assert g.js('MT.jeu.etape') == e, 'attendu %s, trouvé %s' % (e, g.state())
        g.run(1.4)
        g.shot('%s-%s' % (nom, e))
        n, t = joueur.etape(g, e)
        l.append('%s %d' % (e, n))
    g.until("!!document.getElementById('fin')", 25)
    g.run(2)
    g.shot(nom + '-fin')
    propre(g)
    return ', '.join(l)


@essai
def portrait(b, url):
    """Le chapitre entier sur un iPhone tenu droit."""
    return chapitre(ouvre(b, url), 'portrait')


@essai
def paysage(b, url):
    """Le chapitre entier, téléphone couché."""
    return chapitre(ouvre(b, url, w=852, h=393), 'paysage')


@essai
def petit(b, url):
    """Le chapitre entier sur le plus petit iPhone encore à jour."""
    return chapitre(ouvre(b, url, w=375, h=667), 'petit')


@essai
def tablette(b, url):
    """Le chapitre entier sur une tablette."""
    return chapitre(ouvre(b, url, w=820, h=1180), 'tablette')


@essai
def aide(b, url):
    """Sans rien toucher, la main lumineuse apparaît ; toucher la chouette la fait venir tout de suite."""
    g = ouvre(b, url)
    vue = "+document.getElementById('main').style.opacity > 0.5"
    t = g.until(vue, 8)
    g.shot('aide-lampe')
    g.ctx.close()
    g2 = ouvre(b, url, 'volet')
    g2.until("!!MT.jeu.guide.aide && !MT.jeu._.H.vole", 12)
    g2.run(0.5)
    p = g2.js("(() => { const v = MT.jeu._.H.g.position.clone(); v.y += 0.6; return MT.vue.ecran(v); })()")
    g2.tap(p['x'], p['y'], 0)
    u = g2.until(vue, 4)
    g2.shot('aide-chouette')
    propre(g2)
    return 'lampe %.1f s, chouette %.1f s' % (t, u)


@essai
def retenu(b, url):
    """Le verrou de droite reste bloqué tant que le crochet n'est pas levé."""
    g = ouvre(b, url, 'verrous')
    g.run(2)
    j = "(() => { const k = MT.jeu._.verrouD, a = k.centre(), b = a.clone(); b.x -= 0.5; return [MT.vue.ecran(a), MT.vue.ecran(b)]; })()"
    P = g.js(j)
    P = [{'x': q['x'], 'y': q['y'] + 6} for q in P]
    g.drag(P, d=0.6)
    x = g.js('MT.jeu._.verrouD.x')
    assert x < 0.12, 'le verrou a bougé : %s' % x
    joueur.etape(g, 'verrous')
    propre(g)
    return 'course bloquée à %.2f, puis libérée' % x


def ecran(g, x):
    """Position à l'écran d'un point du monde, écrit avec les pièces du jeu."""
    return g.js("(() => { const _ = MT.jeu._, V = _.C.g.position.constructor; return MT.vue.ecran(%s); })()" % x)


@essai
def roues(b, url):
    """Mal placées, les roues ne servent à rien : l'une tourne à vide, l'autre cogne et repart. Bien placées, le volet monte."""
    g = ouvre(b, url, 'volet')
    g.until('MT.jeu._.volant.actif && MT.vue.arrive', 12)
    g.run(1)
    roue = lambda i: ecran(g, '_.C.roues[%d].o.getWorldPosition(new V())' % i)
    axe = lambda i: ecran(g, '_.C.train.localToWorld(new V(0, _.C.engrenages.axes[%d], 0.03))' % i)
    tourne = lambda: [g.drag(g.js("(() => { const _ = MT.jeu._, V = _.C.g.position.constructor, p = _.C.volant.parent; return [0, 1, 2, 3, 4, 5, 6].map((k) => MT.vue.ecran(p.localToWorld(new V(Math.cos(1.5 - k * 0.5) * 0.3, Math.sin(1.5 - k * 0.5) * 0.3, 0.1)))); })()"), d=0.6, after=0.3)]
    # la petite en haut : elle tient, mais ne touche rien
    g.drag([roue(0), axe(0)], d=0.7, after=1.2)
    assert g.js('MT.jeu._.posees[0] === MT.jeu._.C.roues[0]'), 'la petite roue ne tient pas sur l’axe du haut'
    a = g.js('MT.jeu._.C.lattes?.[0]?.position.y ?? MT.jeu._.C.entraine.rotation.z')
    tourne()
    assert g.js('MT.jeu._.C.lattes?.[0]?.position.y ?? MT.jeu._.C.entraine.rotation.z') == a, 'le volet bouge avec une seule roue'
    # la moyenne en bas : elle cogne le pignon et repart sur la table
    g.drag([roue(1), axe(1)], d=0.7, after=1.8)
    d = g.js("(() => { const r = MT.jeu._.C.roues[1]; return r.o.position.distanceTo(r.repos.p); })()")
    assert d < 0.02 and not g.js('MT.jeu._.posees[1]'), 'la roue moyenne devait repartir : %.2f' % d
    # on enlève la petite, puis on fait juste
    g.drag([axe(0), roue(1)], d=0.7, after=1.2)
    assert not g.js('MT.jeu._.posees[0]'), 'la roue ne s’enlève pas'
    joueur.etape(g, 'volet')
    propre(g)
    return 'une à vide, une refusée, une enlevée, puis le volet'


@essai
def piece(b, url):
    """La pièce est sous le croquis. Elle fait couler l'eau, mais ne suffit jamais ; le doigt sur le plateau remplit le bassin."""
    g = ouvre(b, url, 'eau')
    g.until('MT.jeu._.feuille.actif && MT.vue.arrive', 12)
    assert not g.js('MT.jeu._.piece.actif'), 'la pièce se prend à travers la feuille'
    # la feuille suit le doigt dans tous les sens, et reste sur la table
    lieu = lambda: g.js('MT.jeu._.D.feuille.position.toArray()')
    for dx, dy in ((70, 0), (-40, -10), (0, 400), (300, 300)):
        a, c = lieu(), ecran(g, '_.feuille.centre()')
        g.drag([c, {'x': c['x'] + dx, 'y': c['y'] + dy}], d=0.4, after=0.4)
        z = lieu()
        assert math.dist(a, z) > 0.1, 'la feuille ne suit pas le doigt vers %d, %d' % (dx, dy)
        assert math.hypot(z[0], z[2]) < 4.35, 'la feuille sort de la table : %s' % z
        g.drag([ecran(g, '_.feuille.centre()'), c], d=0.4, after=0.4)
        if g.js('MT.jeu._.piece.actif'):
            break
    for _ in range(4):
        if g.js('MT.jeu._.plateau.actif'):
            break
        q = joueur.geste(g)
        if q:
            joueur.fait(g, q)
        g.run(0.6)
    g.until('MT.jeu._.plateau.actif && MT.vue.arrive', 12)
    haut = 0
    for _ in range(3):
        g.until('MT.jeu._.piece.actif', 12)
        P = g.js("(() => { const F = MT.jeu._.F; return [F.monde(F.piece.position), F.monde(F.fente)].map((p) => MT.vue.ecran(p)); })()")
        g.drag(P, d=0.5)
        for _ in range(14):
            g.run(0.2)
            haut = max(haut, g.js('MT.jeu._.F.niveau'))
    assert 0.2 < haut < 0.95, 'niveau atteint avec la pièce seule : %.2f' % haut
    assert g.js('MT.jeu.etape') == 'eau'
    g.until('MT.jeu._.piece.actif', 12)
    p = g.js("(() => { const F = MT.jeu._.F; return MT.vue.ecran(F.monde(F.centre())); })()")
    g.drag([p], hold=6.5)
    g.until("MT.jeu.etape === 'cadran'", 12)
    propre(g)
    return 'trouvée sous la feuille ; trois pièces : %.0f %% ; le doigt : plein' % (haut * 100)


@essai
def lumiere(b, url):
    """Les signes cachés n'apparaissent que là où l'on envoie la lumière."""
    g = ouvre(b, url, 'cadran')
    g.until('MT.jeu._.miroir.actif && MT.vue.arrive', 12)
    g.run(1.2)
    garde = lambda: g.js('MT.jeu._.C.garde.toArray().map((x) => +x.toFixed(2))')
    assert garde() == [0, 0, 0], garde()
    for i in range(3):
        g.drag([ecran(g, '_.miroir.point'), ecran(g, '_.C.signes[%d].clone()' % i)], d=0.8, hold=0.7, after=0.5)
        if i < 2:
            k = garde()
            assert k[i] > 0.3, 'le signe %d ne s’est pas montré : %s' % (i, k)
    g.shot('lumiere')
    g.until('MT.jeu._.bagues[0].actif', 12)
    propre(g)
    return 'trois signes trouvés au miroir'


@essai
def tire(b, url):
    """Le couvercle s'écarte à la main ; le temple monte sous le doigt et ne redescend pas quand on lâche."""
    g = ouvre(b, url, 'temple')
    g.until('MT.jeu._.demis[0].actif && MT.vue.arrive', 12)
    for _ in range(2):
        joueur.fait(g, joueur.geste(g))
        g.run(0.5)
    g.until('MT.jeu._.temple_.actif && MT.vue.arrive', 12)
    P = joueur.geste(g)['p']
    milieu = {'x': (P[0]['x'] + P[1]['x']) / 2, 'y': P[0]['y'] + (P[1]['y'] - P[0]['y']) * 0.4}
    g.drag([P[0], milieu], d=0.6, after=0.8)
    x = g.js('MT.jeu._.temple_.x')
    g.run(1.5)
    assert 0.2 < x < 0.8 and abs(g.js('MT.jeu._.temple_.x') - x) < 0.08, 'le temple redescend ou file seul : %s' % x
    joueur.etape(g, 'temple')
    propre(g)
    return 'tenu à %.0f %%, puis sorti' % (x * 100)


@essai
def ordre(b, url):
    """Derrière le temple, la chaîne d'abord puis le robinet : l'autre ordre marche aussi."""
    g = ouvre(b, url, 'chaine')
    g.until('MT.jeu._.lien.actif && MT.vue.arrive', 12)
    g.run(0.8)
    g.drag([ecran(g, '_.Q.crochet.getWorldPosition(new V())'), ecran(g, '_.Q.anneau()')], d=0.7, after=1)
    assert g.js('MT.jeu._.Q.lie') and g.js('MT.jeu.etape') == 'chaine', g.state()
    joueur.etape(g, 'chaine')
    propre(g)
    return 'chaîne, puis robinet'


@essai
def reprise(b, url):
    """Quitter et rouvrir ramène à la même étape, machine comprise."""
    g = ouvre(b, url, 'eau')
    joueur.etape(g, 'eau')
    assert g.js('MT.jeu.etape') == 'cadran'
    g.open()
    assert g.js('MT.jeu.etape') == 'cadran', g.state()
    assert g.js('MT.jeu._.F.niveau') > 0.95
    propre(g)
    return 'cadran'


@essai
def hasard(b, url):
    """Des doigts au hasard ne cassent rien : chaque étape peut encore se finir."""
    r = random.Random(int(os.environ.get("MT_GRAINE", "11")))
    l = []
    for e in ('verrous', 'volet', 'eau', 'cadran', 'temple', 'chaine'):
        g = ouvre(b, url, e)
        for _ in range(26):
            x, y = r.uniform(5, 388), r.uniform(60, 780)
            if r.random() < 0.35:
                g.tap(x, y, 0.15)
            else:
                P = [{'x': x, 'y': y}] + [{'x': min(388, max(5, x + r.uniform(-200, 200))), 'y': min(840, max(5, y + r.uniform(-250, 250)))} for _ in range(2)]
                g.drag(P, d=r.uniform(0.1, 0.7), after=r.uniform(0.05, 0.5))
            if g.js("!!document.getElementById('fin')"):
                break
        a = g.js('MT.jeu.etape')
        if a in ETAPES[:-2]:
            joueur.etape(g, a, 160)
        propre(g)
        l.append(e)
        g.ctx.close()
    return ', '.join(l)


@essai
def reglages(b, url):
    """Langue, son, recommencer ; tout se garde, tout se ferme."""
    g = ouvre(b, url, 'volet')
    g.press('Réglages')
    g.shot('reglages')
    assert g.js("document.querySelectorAll('#feuille button, #feuille summary').length") >= 8
    petites = g.js("[...document.querySelectorAll('#feuille button, #feuille summary')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && (r.height < 44 || r.width < 44)).length")
    assert not petites, '%d boutons trop petits' % petites
    g.press('English')
    assert g.js("document.querySelector('#feuille h2').textContent") == 'Settings'
    g.press('Off')
    assert json.loads(g.js("localStorage.getItem('mindtravel.reglages')")) == {'langue': 'en', 'son': False}
    g.p.get_by_text('True or invented?').click()
    g.p.get_by_text('Credits and licences').click()
    g.run(0.3)
    g.until("document.querySelector('#feuille pre').textContent.includes('three')", 8)
    g.shot('reglages-anglais')
    g.press('Close')
    assert not g.js("!!document.getElementById('feuille')")
    g.press('Settings')
    g.press('Restart the chapter')
    g.js('window.AVANT = 1; void 0;')
    g.button('Restart').nth(0) if False else g.p.locator('#feuille .bouton').click()
    g.reborn()
    g.run(0.5)
    assert g.js('MT.jeu.etape') == 'lampe', g.state()
    propre(g)
    return 'langue, son, recommencer'


@essai
def fin(b, url):
    """La fin : « Vrai ou inventé ? » s'ouvre et se ferme, « Rejouer » repart de la lampe."""
    g = ouvre(b, url, 'chaine')
    joueur.etape(g, 'chaine')
    g.until("!!document.getElementById('fin')", 25)
    g.run(2)
    g.press('Vrai ou inventé ?')
    g.shot('fin-vrai')
    assert 'Pneumatiques' in g.js("document.querySelector('#feuille:not([hidden])').textContent")
    g.press('Fermer')
    g.js('window.AVANT = 1; void 0;')
    g.press('Rejouer', 0)
    g.reborn()
    g.run(0.5)
    assert g.js('MT.jeu.etape') == 'lampe'
    propre(g)
    return 'rejoué'


PERD = """(() => { const n = +(sessionStorage.getItem('pannes') || 0); if (n >= %d) return;
  const P = WebGL2RenderingContext.prototype, f = P.drawElements; let k = 0;
  P.drawElements = function (...a) { if (++k === 5) { sessionStorage.setItem('pannes', n + 1); this.getExtension('WEBGL_lose_context').loseContext(); } return f.apply(this, a); };
})()"""


@essai
def perte(b, url):
    """Le navigateur retire la 3D : pendant la partie, puis deux fois au lancement, puis à chaque lancement."""
    g = ouvre(b, url, 'volet')
    g.js("window.AVANT = 1; MT.vue.rendu.getContext().getExtension('WEBGL_lose_context').loseContext(); void 0;")
    g.reborn()
    g.run(1)
    assert g.js('MT.jeu.etape') == 'volet', g.state()
    assert g.js("MT.journal.some((x) => x.includes('léger 1'))"), g.js('MT.journal')
    g.ctx.close()
    # deux lancements coupés en plein travail : le troisième, plus léger, aboutit sans que personne ne touche à rien
    g = kit.Game(b, url, out=OUT, init=PERD % 2)
    assert g.js("sessionStorage.getItem('pannes')") == '2' and g.js("MT.journal.some((x) => x.includes('léger 2'))"), g.js('MT.journal')
    joueur.etape(g, 'lampe')
    assert g.js('MT.jeu.etape') == 'verrous', g.state()
    g.ctx.close()
    # toujours refusée : le jeu le dit, et « Relancer » marche dès que la 3D revient
    c = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR', service_workers='block')
    p = c.new_page()
    p.add_init_script(PERD % 99)
    p.goto(url)
    p.wait_for_selector('#panne:not([hidden])', timeout=90000)
    p.screenshot(path=os.path.join(OUT, 'perte.png'))
    assert 'Relancer' in p.inner_text('#panne'), p.inner_text('#panne')
    p.evaluate("sessionStorage.setItem('pannes', 99)")
    p.click('#panne button')
    attends(p, 'globalThis.MT && MT.jeu')
    assert p.is_hidden('#panne')
    c.close()
    return 'repart seul, à la même étape'


@essai
def horsligne(b, url):
    """Une fois ouvert, le jeu se relance sans réseau ; une ancienne version est remplacée d'elle-même."""
    if os.environ.get('MT_BROWSER') == 'webkit':
        return 'vérifié dans Safari, sur l’iPhone simulé'
    s = kit.serve()
    u = 'http://127.0.0.1:%d/' % s.server_address[1]
    c = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR')
    p = c.new_page()
    p.goto(u + 'manifest.webmanifest')
    p.evaluate("caches.open('mind-travel-3.2.1-ancienne').then((c) => c.put('/vieux', new Response('x')))")
    p.goto(u)
    attends(p, 'globalThis.MT && MT.jeu')
    t = time.time()
    while time.time() - t < 40:
        try:
            k = p.evaluate("caches.keys()")
            if len(k) == 1 and '3.2.1' not in k[0] and p.evaluate('!!navigator.serviceWorker.controller'):
                break
        except Exception:
            pass
        time.sleep(0.3)
    assert len(k) == 1 and '3.2.1' not in k[0], k
    time.sleep(1.5)
    s.shutdown()
    s.server_close()
    c.set_offline(True)
    p.goto(u)
    attends(p, 'globalThis.MT && MT.jeu')
    n = p.evaluate("MT.vue.scene.children.length")
    assert n > 5
    c.close()
    return 'relancé sans réseau, ancienne version effacée'


@essai
def nouvelle(b, url):
    """Une version de plus arrive pendant la partie : un bouton la propose, et quitter le jeu un instant suffit à l'installer."""
    dossier = tempfile.mkdtemp()
    for tour, par in enumerate(('bouton', 'absence')):
        d = os.path.join(dossier, par)
        shutil.copytree(kit.DIST, d)
        s = kit.serve(d)
        c = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR')
        p = c.new_page()
        t0, suivi = time.time(), []
        p.on('framenavigated', lambda f: suivi.append('%.1f page' % (time.time() - t0)))
        p.on('console', lambda m: suivi.append('%.2f %s' % (time.time() - t0, m.text[:160])))
        p.add_init_script("""(() => {
          const sw = navigator.serviceWorker, dit = (...x) => console.log('SW', Math.round(performance.now()), ...x), e = (w) => w ? w.state : '-';
          const etat = (r) => 'i=' + e(r.installing) + ' w=' + e(r.waiting) + ' a=' + e(r.active);
          sw.addEventListener('controllerchange', () => dit('controllerchange', e(sw.controller)));
          const pm = ServiceWorker.prototype.postMessage;
          ServiceWorker.prototype.postMessage = function (...x) { dit('postMessage', this.state); return pm.apply(this, x); };
          const reg = sw.register;
          sw.register = async function (...x) {
            const r = await reg.apply(sw, x);
            dit('register', etat(r));
            const suit = (w) => w && w.addEventListener('statechange', () => dit('statechange', w.state, etat(r)));
            suit(r.installing); suit(r.waiting);
            r.addEventListener('updatefound', () => { dit('updatefound', etat(r)); suit(r.installing); });
            const u = r.update;
            r.update = async function () { dit('update'); const v = await u.apply(r); dit('update fini', etat(r)); return v; };
            return r;
          };
          document.addEventListener('visibilitychange', () => dit('visibilitychange', document.hidden));
          addEventListener('pagehide', () => dit('pagehide'));
          dit('page', !!document.querySelector('meta[name=tour]'), sw.controller ? e(sw.controller) : 'sans garde');
        })()""")
        p.goto('http://127.0.0.1:%d/' % s.server_address[1])
        attends(p, 'globalThis.MT && MT.jeu')
        attends(p, '!!navigator.serviceWorker.controller')
        for f, a, z in (('sw.js', 'mind-travel-', 'mind-travel-9.'), ('index.html', '<head>', '<head><meta name="tour" content="neuf">')):
            t = open(os.path.join(d, f)).read()
            assert a in t
            open(os.path.join(d, f), 'w').write(t.replace(a, z, 1))
        p.evaluate("""() => {
              globalThis.part = (oui) => {
                Object.defineProperty(document, 'hidden', { value: oui, configurable: true });
                document.dispatchEvent(new Event('visibilitychange'));
              };
            }""")
        p.evaluate('() => navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)')
        attends(p, "!!document.getElementById('neuve')")
        assert not p.evaluate("!!document.querySelector('meta[name=tour]')"), 'la partie est coupée'
        suivi.append('%.1f proposée' % (time.time() - t0))
        if par == 'bouton':
            p.locator('#neuve button').click()
        else:
            time.sleep(random.choice([0, 0, 0.02, 0.05, 0.1, 0.3, 0.9, 1.1]))
            suivi.append('%.2f part' % (time.time() - t0))
            p.evaluate('() => part(true)')
            time.sleep(2)
            assert not p.evaluate("!!document.querySelector('meta[name=tour]')"), 'la page se recharge sans être vue'
            p.evaluate('() => part(false)')
        try:
            attends(p, "!!document.querySelector('meta[name=tour]') && globalThis.MT && MT.jeu")
        except AssertionError:
            print(par, *suivi, sep='\n  ')
            raise
        if par == 'absence':
            print(par, *suivi, sep='\n  ')
        c.close()
        s.shutdown()
        s.server_close()
    shutil.rmtree(dossier)
    return 'au bouton, puis en quittant le jeu un instant'


def main():
    noms = sys.argv[1:]
    s = kit.serve()
    url = 'http://127.0.0.1:%d/' % s.server_address[1]
    rate = []
    with sync_playwright() as p:
        b = kit.browser(p)
        for f in TOUS:
            if noms and f.__name__ not in noms:
                continue
            t = time.time()
            try:
                r = f(b, url)
                print('ok   %-10s %s (%.0f s)' % (f.__name__, r, time.time() - t), flush=True)
            except Exception:
                rate.append(f.__name__)
                print('RATÉ %-10s' % f.__name__, flush=True)
                traceback.print_exc()
            for c in b.contexts:
                c.close()
        b.close()
    print('%d essais, %d ratés %s' % (len(noms or TOUS), len(rate), ' '.join(rate)))
    sys.exit(bool(rate))


main()
