"""Joue la vraie application dans un navigateur, au rythme voulu par le test.
L'horloge de la page est pilotée : une minute de jeu passe en quelques secondes, et l'image n'est dessinée que lorsqu'on veut la regarder.
"""

import functools, http.server, json, os, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIST = os.environ.get('MT_DIST', os.path.join(ROOT, 'dist', 'pwa'))
TYPES = {
    '.webmanifest': 'application/manifest+json',
    '.js': 'text/javascript',
    '.m4a': 'audio/mp4',
    '.woff2': 'font/woff2',
    '.webp': 'image/webp',
}
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def log_message(self, *a):
        pass


def serve(folder=None):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=folder or DIST))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def browser(p, name=None):
    name = name or os.environ.get('MT_BROWSER', 'chromium')
    return (
        p.webkit.launch()
        if name == 'webkit'
        else p.chromium.launch(
            args=[
                '--use-gl=angle',
                '--ignore-gpu-blocklist',
                '--enable-unsafe-swiftshader',
                '--autoplay-policy=no-user-gesture-required',
            ]
        )
    )


class Game:
    """Une partie ouverte dans une page."""

    def __init__(
        self,
        browser,
        url,
        w=393,
        h=852,
        dpr=1,
        lang='fr-FR',
        touch=True,
        clock=True,
        settings=None,
        out='/tmp',
        sw='block',
        ua=None,
        init=None,
    ):
        self.out, self.url, self.errors, self.missing, self.clocked = out, url, [], [], clock
        self.lang, self.w, self.h = lang[:2], w, h
        self.ctx = browser.new_context(
            viewport={'width': w, 'height': h},
            device_scale_factor=dpr,
            locale=lang,
            has_touch=touch,
            is_mobile=touch,
            service_workers=sw,
            accept_downloads=True,
            **({'user_agent': ua} if ua else {}),
        )
        self.p = p = self.ctx.new_page()
        p.on('requestfailed', lambda r: self.errors.append('requête échouée ' + r.url))
        p.on('response', lambda r: r.status >= 400 and self.errors.append('%s %s' % (r.status, r.url)))
        p.on('console', self._console)
        p.on('pageerror', lambda e: self.errors.append(str(e) + '\n' + (e.stack or '')))
        if settings:
            p.add_init_script(
                "if(!localStorage.getItem('mindtravel.reglages'))localStorage.setItem('mindtravel.reglages',%s)"
                % json.dumps(json.dumps(settings) if isinstance(settings, dict) else settings)
            )
        if init:
            p.add_init_script(init)
        if clock:
            p.clock.install()
        self.open()

    def _console(self, m):
        if 'texte manquant' in m.text:
            self.missing.append(m.text)
        elif (m.type == 'error' and 'Failed to load resource' not in m.text):
            self.errors.append(m.text)
        elif m.type == 'warning' and not any(
            k in m.text
            for k in ('GPU stall', 'GL Driver', 'Service Worker registration blocked', 'swiftshader', 'SwiftShader')
        ):
            print('   [page]', m.text[:300])

    def open(self, url=None):
        """Ouvre la page et attend la machine. L'horloge est ensuite figée : elle n'avance que par run()."""
        p = self.p
        self.clocked and getattr(self, '_paused', False) and p.clock.resume()
        p.goto(url or self.url)
        end = time.time() + 120
        while True:
            try:
                if p.evaluate('() => !!globalThis.MT && !!MT.jeu'):
                    break
            except Exception:
                pass  # le jeu se relance de lui-même : la page est en train de changer
            if time.time() > end:
                raise AssertionError('le jeu ne démarre pas : %s' % self.errors)
            time.sleep(0.1)
        if self.clocked:
            self._quiet()
            p.clock.pause_at(p.evaluate('Date.now()') / 1000 + 1)
            self._paused = True
            self.run(1.5)

    def _quiet(self):
        """Le jeu continue de tourner sans dessiner : une image n'est calculée que pour une photo. Les positions, elles, restent à jour, car le doigt s'en sert."""
        self.p.evaluate("() => { MT.dessine = () => MT.vue.scene.updateMatrixWorld(); }")

    def reborn(self, limit=60):
        """Attend la page neuve, quand le jeu se recharge de lui-même. À préparer par js('window.AVANT = 1; void 0;')."""
        self.clocked and self.p.clock.resume()
        end = time.time() + limit
        while True:
            try:
                if self.p.evaluate('() => !globalThis.AVANT && !!globalThis.MT && !!MT.jeu'):
                    break
            except Exception:
                pass  # la page est en train de changer
            assert time.time() < end, 'le jeu ne se relance pas'
            time.sleep(0.1)
        self._quiet()
        if self.clocked:
            self.p.clock.pause_at(self.p.evaluate('Date.now()') / 1000 + 1)

    def js(self, x, arg=None):
        return self.p.evaluate(
            x if x.lstrip().startswith(('(', 'async')) else '() => { %s }' % x if ';' in x else '() => (%s)' % x, arg
        )

    def run(self, s, step=0.5):
        """Fait passer s secondes de jeu."""
        if not self.clocked:
            time.sleep(s)
            return
        while s > 1e-6:
            d = min(s, step)
            self.p.clock.run_for(int(d * 1000))
            s -= d

    def until(self, x, limit=30, step=0.2):
        t = 0
        while t < limit:
            if self.js(x):
                return t
            self.run(step)
            t += step
        raise AssertionError('attendu : %s ; état : %s' % (x, self.state()))

    def state(self):
        return self.js(
            "(() => JSON.stringify({ etape: MT.jeu.etape, aide: !!MT.jeu.guide.aide, tient: !!MT.jeu.doigt.tient, vue: MT.vue.cadre }))()"
        )

    def shot(self, name, draw=True):
        if draw and self.clocked:
            self.js("MT.vue.rendu.shadowMap.needsUpdate = true; MT.vue.dessine(); void 0;")
        f = os.path.join(self.out, name + '.png')
        self.p.screenshot(path=f, animations='allow')
        return f

    # ---- le doigt ----
    def tap(self, x, y, after=0.1):
        self.p.mouse.move(x, y)
        self.p.mouse.down()
        self.run(0.05)
        self.p.mouse.up()
        self.run(after)

    def drag(self, P, d=0.6, hold=0.0, after=0.1, up=True, step=0.034):
        """Pose le doigt au premier point, suit les autres en d secondes, tient, relâche."""
        self.p.mouse.move(P[0]['x'], P[0]['y'])
        self.p.mouse.down()
        self.run(0.05)
        n = max(2, int(d / step)) if len(P) > 1 else 0
        for i in range(1, n + 1):
            k = i / n * (len(P) - 1)
            j = min(int(k), len(P) - 2)
            a, b, f = P[j], P[j + 1], k - j
            self.p.mouse.move(a['x'] + (b['x'] - a['x']) * f, a['y'] + (b['y'] - a['y']) * f)
            self.run(step, step)
        if hold:
            self.run(hold)
        if up:
            self.p.mouse.up()
            self.run(after)

    def button(self, name):
        return self.p.get_by_role('button', name=name).first

    def press(self, name, after=0.2):
        self.button(name).click(timeout=8000)
        self.run(after)
