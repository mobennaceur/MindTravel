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
        self.lang = lang[:2]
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
                "if(!localStorage.getItem('mindtravel.settings'))localStorage.setItem('mindtravel.settings',%s)"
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
        """Ouvre la page et attend la boîte. L'horloge est ensuite figée : elle n'avance que par run()."""
        p = self.p
        self.clocked and getattr(self, '_paused', False) and p.clock.resume()
        p.goto(url or self.url)
        end = time.time() + 120
        while not p.evaluate("() => !!globalThis.MT && MT.where.value !== ''"):
            if time.time() > end:
                raise AssertionError('le jeu ne démarre pas : %s' % self.errors)
            time.sleep(0.1)
        if self.clocked:
            self._quiet()
            p.clock.pause_at(p.evaluate('Date.now()') / 1000 + 1)
            self._paused = True
            self.run(1.5)

    def _quiet(self):
        """Le jeu continue de tourner sans dessiner : une image n'est calculée que pour une photo."""
        self.p.evaluate("() => { const g = MT.dir.g; g._draw = g.draw.bind(g); g.draw = () => {}; }")

    def reborn(self, limit=60):
        """Attend la page neuve, quand le jeu se recharge de lui-même. À préparer par js('window.AVANT = 1; void 0;')."""
        end = time.time() + limit
        while True:
            try:
                if self.p.evaluate('() => !globalThis.AVANT && !!globalThis.MT && !!MT.dir'):
                    break
            except Exception:
                pass  # la page est en train de changer
            assert time.time() < end, 'le jeu ne se relance pas'
            time.sleep(0.1)
        self._quiet()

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
            "(() => JSON.stringify({ lieu: MT.where.value, niveau: MT.play.level.value, pas: MT.play.steps.value, consigne: MT.play.tip.value, trouve: MT.play.found.value, fait: MT.save.value.done }))()"
        )

    def shot(self, name, draw=True):
        if draw and self.clocked:
            self.js("MT.dir.g._draw(); void 0;")
        f = os.path.join(self.out, name + '.png')
        self.p.screenshot(path=f, animations='allow')
        return f

    # ---- le doigt ----
    def px(self, p):
        """Un point de la scène (x, y, z), ou un point déjà en pixels {'x':..,'y':..}, ou une expression JS rendant un Vector3."""
        if isinstance(p, dict):
            return p['x'], p['y']
        if isinstance(p, str):
            q = self.js('(() => { const s = MT.dir.stage; return s.px(%s); })()' % p)
        else:
            q = self.js(
                '(([x, y, z]) => { const s = MT.dir.stage, v = s.camera.position.clone().set(x, y, z); return s.px(v); })',
                list(p) + [0] * (3 - len(p)),
            )
        return q['x'], q['y']

    def tap(self, p, after=0.1):
        x, y = self.px(p)
        self.p.mouse.move(x, y)
        self.p.mouse.down()
        self.run(0.05)
        self.p.mouse.up()
        self.run(after)

    def drag(self, *pts, steps=8, dt=0.03, hold=0.0, after=0.1, up=True):
        """Pose le doigt au premier point, passe par les autres, relâche."""
        P = [self.px(p) for p in pts]
        self.p.mouse.move(*P[0])
        self.p.mouse.down()
        self.run(0.04)
        for a, b in zip(P, P[1:]):
            for i in range(1, steps + 1):
                self.p.mouse.move(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps)
                self.run(dt)
        self.run(hold)
        if up:
            self.p.mouse.up()
            self.run(after)

    def lift(self, after=0.1):
        self.p.mouse.up()
        self.run(after)

    def button(self, name):
        return self.p.get_by_role('button', name=name.replace("'", '\u2019')).first

    def press(self, name, after=0.2):
        self.button(name).click(timeout=8000)
        self.run(after)

    def play(self, id, stage=0, free=False):
        """Entre directement dans un niveau, au tableau voulu."""
        self.until('!MT.dir.busy', 15)
        self.js("(([i, n, f]) => { MT.dir.play(i, n, f); })", [id, stage, free])
        self.until("MT.play.level.value === '%s' && MT.where.value !== 'vitrine'" % id)
        self.run(1.0)
        return self
