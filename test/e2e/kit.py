"""Ouvre la vraie application, telle qu'elle est publiée, et joue avec de vrais touchers.
L'essai tient l'horloge du jeu (`MT.main`) : une minute de partie passe en quelques secondes, et l'image n'est dessinée que pour une photo."""

import functools, http.server, json, os, threading, time
from playwright.sync_api import sync_playwright

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIST = os.environ.get('MT_DIST', os.path.join(RACINE, 'dist', 'pwa'))
TYPES = {'.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.bin': 'application/octet-stream'}


class Main(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def log_message(self, *a):
        pass


def sert(dossier=None):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Main, directory=dossier or DIST))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']


def navigateur(p, nom=None):
    nom = nom or os.environ.get('MT_BROWSER', 'chromium')
    return p.webkit.launch() if nom == 'webkit' else p.chromium.launch(args=ARGS)


class Jeu:
    """Une page de jeu. `sauve` et `reglages` : ce que l'appareil a déjà retenu."""

    def __init__(self, nav, url, w=402, h=874, dpr=1, langue='fr-FR', horloge=True, sauve=None, reglages=None, sw='block', init=None, attend=True, entre=True):
        self.url, self.erreurs, self.horloge, self.passages, self.touche_pour_jouer = url, [], horloge, 0, entre
        self.ctx = nav.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, locale=langue, has_touch=True, is_mobile=True, service_workers=sw)
        self.p = p = self.ctx.new_page()
        p.on('requestfailed', lambda r: self.erreurs.append('requête échouée ' + r.url))
        p.on('response', lambda r: r.status >= 400 and self.erreurs.append('%s %s' % (r.status, r.url)))
        p.on('console', lambda m: self.erreurs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        p.on('pageerror', lambda e: self.erreurs.append(str(e) + '\n' + (e.stack or '')))
        for k, v in (('partie', sauve), ('reglages', reglages)):
            if v is not None:
                p.add_init_script("if(!sessionStorage.getItem('pose-%s')){sessionStorage.setItem('pose-%s','1');localStorage.setItem('mindtravel.5.%s',%s)}" % (k, k, k, json.dumps(json.dumps(v))))
        if init:
            p.add_init_script(init)
        p.goto(url)
        if attend:
            self.attend_pret()

    def attend_pret(self, delai=120):
        fin = time.time() + delai
        while True:
            try:
                if self.p.evaluate('() => !!globalThis.MT'):
                    break
            except Exception:
                pass  # la page est en train de changer
            if time.time() > fin:
                raise AssertionError('le jeu ne démarre pas : %s' % self.erreurs)
            time.sleep(0.05)
        if self.horloge:
            self.js('MT.main = true')
        if self.touche_pour_jouer:
            self.entre()

    def entre(self):
        """Le niveau qui s'ouvre tout seul attend un premier toucher, que l'iPhone exige pour donner le son."""
        if self.js("!!document.querySelector('#attente.pret')"):
            self.p.touchscreen.tap(self.p.viewport_size['width'] / 2, self.p.viewport_size['height'] / 2)
            self.attend("!document.querySelector('#attente')", quoi='« Touche pour jouer » lance le niveau')

    def js(self, x, arg=None):
        return self.p.evaluate(x if x.lstrip().startswith(('(', 'async')) else '() => { const r = (%s); return r === undefined ? null : r; }' % x, arg)

    def attend(self, x, delai=15, quoi=''):
        fin = time.time() + delai
        while not self.js(x):
            if time.time() > fin:
                raise AssertionError('attendu en vain : ' + (quoi or x) + ' ; ' + str(self.erreurs[:3]) + ' ; ' + self.situation())
            time.sleep(0.04)

    def situation(self):
        """Ce que montre le jeu quand un essai échoue : écran, partie, relances après une perte de la 3D, journal du démarrage."""
        try:
            return str(
                self.js(
                    """() => [document.getElementById('ecran')?.className, document.getElementById('dessus')?.className, globalThis.MT?.app?.partie?.etat, Math.round(performance.now() / 1000) + ' s', JSON.stringify({ ...sessionStorage }).slice(0, 300), (globalThis.MT?.journal ?? []).join(' | ')]"""
                )
            )
        except Exception as e:
            return 'page injoignable : ' + str(e)[:120]

    def pas(self, n=1, x=None, z=0):
        """Avance de n images. Sans direction, c'est le doigt posé qui dirige."""
        self.js('MT.pas(%d)' % n if x is None else 'MT.pas(%d,%f,%f)' % (n, x, z))

    def pose(self, x, y):
        self.doigt = (x, y)
        self.p.mouse.move(x, y)
        self.p.mouse.down()

    def tire(self, dx, dy):
        self.p.mouse.move(self.doigt[0] + dx, self.doigt[1] + dy)

    def leve(self):
        self.p.mouse.up()

    def pose_(self, sel):
        """Attend que l'élément ne bouge plus, et répond son milieu."""
        # un joueur attend que la feuille soit posée ; une machine lente met plusieurs secondes à l'amener
        lit = """(s) => {
          const e = document.querySelector(s);
          if (!e) return null;
          for (let n = e; n; n = n.parentElement)
            for (const a of n.getAnimations()) if (a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity) return null;
          const r = e.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        }"""
        a, fin = self.js(lit, sel), time.time() + 12
        while True:
            time.sleep(0.05)
            b = self.js(lit, sel)
            if a and b and abs(a[0] - b[0]) + abs(a[1] - b[1]) < 0.6:
                return b
            if time.time() > fin:
                raise AssertionError('jamais posé : %s ; %s' % (sel, self.situation()))
            a = b

    def calme(self):
        """Attend la fin des entrées et des sorties à l'écran."""
        self.attend("!document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity)", quoi='écran posé')

    def touche(self, sel, attend=True):
        """Un vrai toucher au milieu de l'élément."""
        if attend:
            self.attend("!!document.querySelector(%s)" % json.dumps(sel), quoi=sel)
        b = self.pose_(sel)
        self.passages = self.js('globalThis.MT?.app?.ui.rideau.fois ?? 0')
        self.p.touchscreen.tap(*b)

    def a_cote(self):
        """Touche le fond, hors de la feuille."""
        self.p.touchscreen.tap(self.p.viewport_size['width'] / 2, 6)

    def rideau(self):
        """Attend le passage de tesselles demandé par le dernier toucher, puis sa fin. Une machine lente met parfois une seconde à le lancer."""
        self.attend("MT.app.ui.rideau.fois > %d" % self.passages, quoi='rideau lancé')
        self.attend("!MT.app.passage && document.querySelector('.rideau').hidden", quoi='rideau ouvert')
        if self.horloge:
            self.pas(2)

    def photo(self, f, dessine=True):
        if dessine:
            self.js('MT.app.visible && MT.dessine()')
        self.p.screenshot(path=f, type='jpeg' if f.endswith('.jpg') else 'png', **({'quality': 88} if f.endswith('.jpg') else {}))

    @property
    def partie(self):
        return self.js("(() => { const p = MT.app.partie; return p && { etat: p.etat, te: p.te, t: p.t, temps: p.temps, x: p.h.x, z: p.h.z, vie: p.h.vie, vieMax: p.h.vieMax, charge: p.h.charge, part: p.part, tesselles: p.tesselles, ternes: p.ternes.length, tues: p.tues, niveau: p.niveau, steles: p.steles.filter((s) => !s.mort).length, amis: p.libres } })()")

    def ferme(self):
        self.ctx.close()
