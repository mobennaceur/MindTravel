"""Joue le vrai jeu, au doigt, de bout en bout.
Usage : python3 test/e2e/parcours.py [nom…]   MT_BROWSER=chromium|webkit, MT_OUT=dossier des photos"""

import json, os, random, sys, time, traceback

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


def attends(p, x, limite=60):
    """Attend qu'une page neuve réponde oui. La page interdit l'évaluation de texte : on l'interroge de dehors."""
    fin_ = time.time() + limite
    while True:
        try:
            if p.evaluate('() => !!(%s)' % x):
                return
        except Exception:
            pass  # la page est en train de changer
        assert time.time() < fin_, 'attendu : ' + x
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


@essai
def roues(b, url):
    """La petite et la grande roue sont refusées et retournent sur la table ; la bonne reste."""
    g = ouvre(b, url, 'volet')
    g.until('!!MT.jeu.guide.aide', 12)
    g.run(1.5)
    for i in (0, 2):
        P = g.js("((i) => { const { C } = MT.jeu._, r = C.roues[i].o, V = r.position.constructor; return [r.getWorldPosition(new V()), C.train.localToWorld(new V(0, 0.92, 0.03))].map((p) => MT.vue.ecran(p)); })", i)
        g.drag(P, d=0.7, after=0.2)
        g.run(1.6)
        d = g.js("((i) => { const r = MT.jeu._.C.roues[i]; return r.o.position.distanceTo(r.repos.p); })", i)
        assert d < 0.02, 'la roue %d ne revient pas : %s' % (i, d)
    joueur.etape(g, 'volet')
    propre(g)
    return 'deux refus, une bonne'


@essai
def piece(b, url):
    """La pièce fait couler l'eau, mais ne suffit jamais ; le doigt sur le plateau remplit le bassin."""
    g = ouvre(b, url, 'eau')
    g.until('MT.jeu._.piece.actif', 12)
    g.run(0.4)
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
    return 'trois pièces : %.0f %% ; le doigt : plein' % (haut * 100)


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
    for e in ('verrous', 'volet', 'eau', 'cadran', 'chaine'):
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
