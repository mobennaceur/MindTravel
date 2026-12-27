"""Ouvre la vraie application, telle qu'elle est publiée, et joue avec de vrais touchers.
L'essai tient l'horloge du jeu (`MT.main`) : une année du Nil passe en quelques secondes, et l'image n'est dessinée que pour une photo."""

import functools, http.server, json, os, subprocess, tempfile, threading, time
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


def robot():
    """Le joueur mécanique de test/robot.ts, prêt à entrer dans la page."""
    f = os.path.join(tempfile.mkdtemp(), 'robot.js')
    subprocess.run(['npx', 'esbuild', 'test/robot.ts', '--bundle', '--format=iife', '--global-name=ROBOT', '--outfile=' + f, '--log-level=error'], cwd=RACINE, check=True)
    return '() => {' + open(f).read() + '; globalThis.ROBOT = ROBOT; }'


class Jeu:
    """Une page de jeu. `sauve` et `reglages` : ce que l'appareil a déjà retenu."""

    def __init__(self, nav, url, w=402, h=874, dpr=1, langue='fr-FR', horloge=True, sauve=None, reglages=None, sw='block', init=None, attend=True):
        self.url, self.erreurs, self.horloge, self.passages = url, [], horloge, 0
        self.ctx = nav.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, locale=langue, has_touch=True, is_mobile=True, service_workers=sw)
        self.p = p = self.ctx.new_page()
        p.on('requestfailed', lambda r: self.erreurs.append('requête échouée ' + r.url))
        p.on('response', lambda r: r.status >= 400 and self.erreurs.append('%s %s' % (r.status, r.url)))
        p.on('console', lambda m: self.erreurs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        p.on('pageerror', lambda e: self.erreurs.append(str(e) + '\n' + (e.stack or '')))
        for k, v in (('6.egypte', sauve), ('5.reglages', reglages)):
            if v is not None:
                p.add_init_script("if(!sessionStorage.getItem('pose-%s')){sessionStorage.setItem('pose-%s','1');localStorage.setItem('mindtravel.%s',%s)}" % (k, k, k, json.dumps(v if isinstance(v, str) else json.dumps(v))))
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

    def js(self, x, arg=None):
        return self.p.evaluate(x if x.lstrip().startswith(('(', 'async')) else '() => { const r = (%s); return r === undefined ? null : r; }' % x, arg)

    def essaie(self, x):
        """Comme js, mais une page en train de se recharger répond « pas encore »."""
        try:
            return self.js(x)
        except Exception as e:
            if 'navigation' in str(e) or 'context was destroyed' in str(e):
                return None
            raise

    def attend(self, x, delai=15, quoi=''):
        fin = time.time() + delai
        while not self.essaie(x):
            if time.time() > fin:
                raise AssertionError('attendu en vain : ' + (quoi or x) + ' ; ' + str(self.erreurs[:3]) + ' ; ' + self.situation())
            time.sleep(0.04)

    def situation(self):
        """Ce que montre le jeu quand un essai échoue : écran, partie, relances après une perte de la 3D, journal du démarrage."""
        try:
            return str(
                self.js(
                    """() => [globalThis.MT?.app?.ui?.nom, globalThis.MT?.app?.h?.m, globalThis.MT?.app?.h?.etape?.id, globalThis.MT?.app?.h?.valeur, document.querySelector('#dessus h2')?.textContent, Math.round(performance.now() / 1000) + ' s', JSON.stringify({ ...sessionStorage }).slice(0, 300), (globalThis.MT?.journal ?? []).join(' | ')]"""
                )
            )
        except Exception as e:
            return 'page injoignable : ' + str(e)[:120]

    def pas(self, s=1.0):
        """Le jeu avance de s secondes."""
        self.js('MT.pas(%d, 1 / 30)' % round(s * 30))

    def jusqua(self, x, s=60, quoi=''):
        """Le jeu avance jusqu'à ce que ce soit vrai, sans dépasser s secondes de jeu."""
        n = self.js('() => { for (let i = 0; i < %d; i++) { if (%s) return i; MT.pas(1, 1 / 30); } return -1; }' % (round(s * 30), x))
        assert n >= 0, ('jamais arrivé : ' + (quoi or x), self.situation(), self.erreurs[:3])
        return n / 30

    def pose(self, x, y):
        self.doigt = (x, y)
        self.p.mouse.move(x, y)
        self.p.mouse.down()

    def tire(self, dx, dy):
        self.p.mouse.move(self.doigt[0] + dx, self.doigt[1] + dy)

    def leve(self):
        self.p.mouse.up()

    def case(self, x, y, z=0):
        """Où est cette case à l'écran."""
        return self.js('MT.app.ou(%f, %f, %f)' % (x, y, z))

    def glisse(self, *pts, pas=14):
        """Pose le doigt au premier point, passe par les autres, le lève."""
        self.p.mouse.move(*pts[0])
        self.p.mouse.down()
        for q in pts[1:]:
            self.p.mouse.move(*q, steps=pas)
        self.p.mouse.up()

    def pointe(self, x, y):
        self.p.touchscreen.tap(x, y)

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
        # une feuille plus haute que l'écran se fait défiler, comme au doigt
        self.js("document.querySelector(%s).scrollIntoView({ block: 'nearest', inline: 'nearest' })" % json.dumps(sel))
        b = self.pose_(sel)
        self.passages = self.js('globalThis.MT?.app?.ui.rideau.fois ?? 0')
        self.p.touchscreen.tap(*b)

    def a_cote(self):
        """Touche le fond, hors de la feuille."""
        self.p.touchscreen.tap(self.p.viewport_size['width'] / 2, 6)

    def rideau(self):
        """Attend le passage de tesselles demandé par le dernier toucher, puis sa fin. Une machine lente met parfois une seconde à le lancer."""
        self.attend("MT.app.ui.rideau.fois > %d" % self.passages, quoi='rideau lancé')
        self.attend("document.querySelector('.rideau').hidden", quoi='rideau ouvert')
        if self.horloge:
            self.pas(0.1)

    def photo(self, f, dessine=True):
        if dessine:
            self.js('MT.app.enCite && MT.dessine()')
        self.p.screenshot(path=f, type='jpeg' if f.endswith('.jpg') else 'png', **({'quality': 88} if f.endswith('.jpg') else {}))

    @property
    def etat(self):
        return self.js(
            """(() => { const A = MT.app, h = A.h, c = A.c; return { ecran: A.ui.nom, m: h.m, e: h.etape?.id ?? '-', v: h.valeur, fini: h.finie, saison: c.saison, an: c.an, res: { ...c.res }, hab: c.hab, bats: c.bats.map((b) => b.t + b.n), canaux: c.canaux.size, savoirs: [...c.savoirs], voile: A.ui.voilee } })()"""
        )

    def ferme(self):
        self.ctx.close()
