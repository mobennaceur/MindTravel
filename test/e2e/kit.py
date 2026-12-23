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
LOOK = {
    'sex': 'm',
    'skin': '#9a6844',
    'hair': 'court',
    'hairColor': '#1a1310',
    'eyes': '#3a2417',
    'top': 'veste',
    'topColor': '#2f5b6b',
    'bottom': 'pantalon',
    'bottomColor': '#5f5342',
    'shoes': 'bottes',
    'bag': 'sacoche',
    'bagColor': '#7c5231',
    'accent': '#7a4b2a',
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
        elif (m.type == 'error' and 'Failed to load resource' not in m.text) or 'éclairage précalculé ignoré' in m.text:
            self.errors.append(m.text)
        elif m.type == 'warning' and not any(
            k in m.text
            for k in ('GPU stall', 'GL Driver', 'Service Worker registration blocked', 'swiftshader', 'SwiftShader')
        ):
            print('   [page]', m.text[:300])

    def open(self, url=None):
        """Ouvre la page et attend l'écran titre. L'horloge est ensuite figée : elle n'avance que par run()."""
        p = self.p
        self.clocked and getattr(self, '_paused', False) and p.clock.resume()
        p.goto(url or self.url)
        end = time.time() + 120
        while not p.evaluate(
            "() => !!globalThis.MT && MT.where.value === 'titre'"
        ):  # wait_for_function serait refusé par la politique de sécurité de la page
            if time.time() > end:
                raise AssertionError('le jeu ne démarre pas : %s' % self.errors)
            time.sleep(0.1)
        if self.clocked:
            self._quiet()
            p.clock.pause_at(p.evaluate('Date.now()') / 1000 + 2)
            self._paused = True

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

    def load(self, s=1.0):
        """Laisse arriver un fichier ou un module demandé par la page, puis reprend."""
        time.sleep(s if self.clocked else 0)
        self.run(s)

    def until(self, x, limit=60, step=0.25):
        t = 0
        lag = 0
        while t < limit:
            if self.js(x):
                return t
            self.run(step)
            t += step
            lag += 1
            if lag % 8 == 0:
                time.sleep(0.05)
        raise AssertionError('attendu : %s ; état : %s' % (x, self.state()))

    def state(self):
        return self.js(
            "(() => { const s = MT.save.value, w = s && s.worlds.egypte; return JSON.stringify({ lieu: MT.where.value, mission: w && w.mission, etape: w && w.step, but: MT.play.goal.value && MT.play.goal.value.text, jeu: MT.play.game.value && MT.play.game.value.n, dialogue: MT.play.dial.value && MT.play.dial.value.text, ecran: MT.play.top.value && MT.play.top.value.n, verrou: MT.dir.input.locked }); })()"
        )

    def step(self):
        return tuple(self.js("(() => { const w = MT.save.value.worlds.egypte; return [w.mission, w.step]; })()"))

    def flag(self, k):
        return self.js("((k) => MT.save.value.worlds.egypte.flags[k] ?? 0)", k)

    def know(self, k):
        return self.js("((k) => MT.save.value.know[k]?.s ?? 0)", k)

    def shot(self, name, draw=True):
        if draw and self.clocked:
            self.js("MT.dir.g._draw(); void 0;")
        f = os.path.join(self.out, name + '.png')
        self.p.screenshot(path=f, animations='allow')
        return f

    def button(self, name):
        return self.p.get_by_role('button', name=name).first

    def tap(self, name, after=0.2):
        self.button(name).tap(timeout=8000)
        self.run(after)

    def tap_css(self, q, n=0, after=0.2):
        self.p.locator(q).nth(n).tap(timeout=8000, force=True)
        self.run(after)

    # ---- se déplacer, parler, agir ----
    def pos(self):
        return self.js("(() => { const p = MT.dir.g.stage.me.position; return [p.x, p.z]; })()")

    def walk(self, x, z, near=0.45, limit=45):
        """Marche vers un point, comme avec les commandes simplifiées."""
        self.js(
            "(([x, z]) => { const s = MT.dir.g.stage; s.go(s.me.position.clone().set(x, s.space.ground(x, z), z)); })",
            [x, z],
        )
        t = 0
        d = None
        while t < limit:
            self.run(0.25)
            t += 0.25
            d = self.js(
                "(([x, z]) => { const s = MT.dir.g.stage, p = s.me.position; return [Math.hypot(p.x - x, p.z - z), !!s.goal, p.x, p.z]; })",
                [x, z],
            )
            if d[0] < near:
                self.js("MT.dir.g.stage.goal = null; void 0;")
                return
            if not d[1]:
                break
        raise AssertionError('chemin bloqué vers (%s, %s) : arrêt en (%.1f, %.1f)' % (x, z, d[2], d[3]))

    def path(self, *pts):
        for p in pts:
            self.walk(*p)
        self.run(0.3)

    def spot(self):
        return self.js("MT.walk.active.value && MT.walk.active.value.id")

    def act(self, want, after=1.2):
        """Appuie sur le bouton d'action, qui doit proposer ce qu'on attend."""
        got = self.spot()
        assert got == want, 'action proposée : %s, attendue : %s, en %s' % (
            got,
            want,
            [round(v, 1) for v in self.pos()],
        )
        self.p.locator('.agir').tap(timeout=8000)
        self.run(after)

    def talk(self, pick=0, limit=80, leave=True):
        """Lit un dialogue jusqu'au bout. pick : réponse choisie ; leave : quitte les listes de questions."""
        n = 0
        lines = []
        assert self.js("!!MT.play.dial.value"), 'aucun dialogue : %s' % self.state()
        while self.js("!!MT.play.dial.value") and n < limit:
            d = self.js(
                "(() => { const d = MT.play.dial.value; return { n: d.n, t: d.text, c: d.choices, l: !!d.leave }; })()"
            )
            n += 1
            if d['c']:
                i = len(d['c']) - 1 if d['l'] and leave else min(pick, len(d['c']) - 1)
                self.p.locator('.choix button').nth(i).tap(force=True)
            else:
                lines.append(d['t'])
                self.run(0.2)
                self.p.locator('.dial .suite').tap(force=True)
                self.run(0.05)
                if self.js("((n) => MT.play.dial.value?.n === n)", d['n']):
                    self.p.locator('.dial .suite').tap(force=True)
            self.run(0.15)
        assert n < limit, 'dialogue sans fin'
        return lines

    def hold(self, sel, sec, step=0.1):
        """Garde un bouton appuyé."""
        self.js(
            "((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); e.setPointerCapture = () => {}; e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, clientX: r.x + 9, clientY: r.y + 9, buttons: 1 })); })",
            sel,
        )
        self.run(sec, step)
        self.js(
            "((q) => document.querySelector(q)?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9 })))",
            sel,
        )

    def drag(self, a, b, sec=0.4, stay=0.0, n=8, up=True, on='#jeu', ident=5):
        """Glisse un doigt, de a vers b, en pixels."""
        ev = lambda t, x, y: self.js(
            "(([q, t, x, y, id]) => { const c = document.querySelector(q); c.setPointerCapture = () => {}; (q === '#jeu' ? c : document.elementFromPoint(x, y) ?? c).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, buttons: 1 })); })",
            [on, t, x, y, ident],
        )
        ev('pointerdown', *a)
        for i in range(1, n + 1):
            ev('pointermove', a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)
            self.run(sec / n, 1)
        if stay:
            self.run(stay, 0.25)
        if up:
            ev('pointerup', *b)
        return lambda: ev('pointerup', *b)

    def project(self, x, y, z):
        return self.js(
            "(([x, y, z]) => { const s = MT.dir.g.stage, v = s.camera.position.clone().set(x, y, z).project(s.camera); return [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight, v.z]; })",
            [x, y, z],
        )

    # ---- raccourcis d'arrivée ----
    def newcomer(self, name='Ben'):
        """Un voyageur tout neuf, dans la bibliothèque, accueil lu."""
        self.p.locator('.seuil .b').first.tap()
        self.run(1)
        self.tap_css('.passer')
        self.until("MT.where.value === 'creer'", 40)
        self.js("(([n, l]) => MT.cmd.create(n, l, 0, 'sacoche'))", [name, LOOK])
        self.until("MT.where.value === 'biblio' && !!MT.play.dial.value", 20)
        self.talk()
        return self

    def giza(self, **st):
        """Voyage vers Gizeh, éventuellement à une étape précise."""
        self.js(
            "((s) => { const v = structuredClone(MT.save.value); Object.assign(v.worlds.egypte, s); Object.assign(v.seen, { lens: 1, tuto_but: 1, tuto_lent: 1 }); MT.save.value = v; })",
            st,
        )
        self.js("MT.cmd.travel('egypte'); void 0;")
        self.run(1.6)
        self.load(0.4)
        self.until("MT.where.value === 'gizeh' && !MT.play.door.value", 30)
        self.run(1)
        return self

    def close(self):
        self.ctx.close()
