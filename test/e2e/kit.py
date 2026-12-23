"""Joue la vraie application dans un navigateur, au rythme voulu par le test.
L'horloge de la page est pilotée : une minute de jeu passe en quelques secondes, et l'image n'est dessinée que lorsqu'on veut la regarder."""
import functools, http.server, os, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TYPES = {'.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.webp': 'image/webp'}

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}
    def log_message(self, *a): pass

def serve(folder=None):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=folder or os.path.join(ROOT, 'dist', 'pwa')))
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s

class Game:
    """Une partie ouverte dans une page."""
    def __init__(self, browser, url, w=393, h=852, dpr=1, lang='fr-FR', touch=True, clock=True, settings=None, out='/tmp', sw='block'):
        self.out, self.errors, self.clocked = out, [], clock
        self.ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, locale=lang, has_touch=touch, is_mobile=touch and browser.browser_type.name != 'firefox', service_workers=sw); self.p = p = self.ctx.new_page()
        p.on('requestfailed', lambda r: self.errors.append('requête échouée ' + r.url)); p.on('response', lambda r: r.status >= 400 and not r.url.endswith('.ao') and self.errors.append('%s %s' % (r.status, r.url)))
        p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else print('   [page]', m.text[:300]) if m.type == 'warning' and 'GPU stall' not in m.text and 'GL Driver' not in m.text else None); p.on('pageerror', lambda e: self.errors.append(str(e) + '\n' + (e.stack or '')))
        if settings: p.add_init_script("if(!localStorage.getItem('mindtravel.settings'))localStorage.setItem('mindtravel.settings',%r)" % settings)
        if clock: p.clock.install()
        p.goto(url); end = time.time() + 90
        while not p.evaluate("() => !!globalThis.MT && MT.where.value === 'titre'"):  # wait_for_function serait refusé par la politique de sécurité de la page
            if time.time() > end: raise AssertionError('le jeu ne démarre pas : %s' % self.errors)
            time.sleep(0.1)
        if clock: p.evaluate("() => { const g = MT.dir.g; g._draw = g.draw.bind(g); g.draw = () => {}; }"); p.clock.pause_at(p.evaluate('Date.now()') + 50)
    def js(self, x, arg=None): return self.p.evaluate(x if x.lstrip().startswith(('(', 'async')) else '() => { %s }' % x if ';' in x else '() => (%s)' % x, arg)
    def run(self, s, step=0.5):
        """Fait passer s secondes de jeu."""
        if not self.clocked: time.sleep(s); return
        while s > 1e-6: d = min(s, step); self.p.clock.run_for(int(d * 1000)); s -= d
    def until(self, x, limit=60, step=0.25):
        t = 0
        while t < limit:
            if self.js(x): return t
            self.run(step); t += step
        raise AssertionError('attendu : %s ; état : %s' % (x, self.state()))
    def state(self): return self.js("(() => { const s = MT.save.value, w = s && s.worlds.egypte; return JSON.stringify({ lieu: MT.where.value, mission: w && w.mission, step: w && w.step, but: MT.play.goal.value && MT.play.goal.value.text, jeu: MT.play.game.value && MT.play.game.value.n, dial: MT.play.dial.value && MT.play.dial.value.text, ecran: MT.play.top.value && MT.play.top.value.n, verrou: MT.dir.input.locked }); })()")
    def shot(self, name, draw=True):
        if draw and self.clocked: self.js("MT.dir.g._draw(); void 0;")
        f = os.path.join(self.out, name + '.png'); self.p.screenshot(path=f, animations='allow'); return f
    def tap(self, sel, **k): self.p.locator(sel).first.tap(**k) if k.pop('touch', True) else self.p.locator(sel).first.click(**k)
    def text(self, s): return self.p.get_by_text(s, exact=False).first
    def button(self, name): return self.p.get_by_role('button', name=name).first
    def walk(self, x, z, near=0.6, limit=40):
        """Marche tout droit vers un point, comme avec les commandes simplifiées."""
        self.js("(([x, z]) => { const s = MT.dir.g.stage; s.goal = s.me.position.clone().set(x, s.space.ground(x, z), z); })", [x, z]); t = 0
        while t < limit:
            self.run(0.25); t += 0.25; d = self.js("(([x, z]) => { const p = MT.dir.g.stage.me.position; return [Math.hypot(p.x - x, p.z - z), !!MT.dir.g.stage.goal, p.x, p.z]; })", [x, z])
            if d[0] < near: self.js("MT.dir.g.stage.goal = null; void 0;"); return
            if not d[1]: break
        raise AssertionError('chemin bloqué vers (%s, %s) : arrêt en (%.1f, %.1f)' % (x, z, d[2], d[3]))
    def path(self, *pts):
        for p in pts: self.walk(*p)
    def talk(self, pick=0, limit=60, leave=True):
        """Lit un dialogue jusqu'au bout. pick : réponse choisie ; leave : quitte les listes de questions."""
        n = 0; lines = []
        while self.js("!!MT.play.dial.value") and n < limit:
            d = self.js("(() => { const d = MT.play.dial.value; return { t: d.text, c: d.choices, l: !!d.leave }; })()"); n += 1
            if d['c']: i = len(d['c']) - 1 if d['l'] and leave else min(pick, len(d['c']) - 1); self.p.locator('.choix button').nth(i).tap()
            else: lines.append(d['t']); self.run(0.2); self.p.locator('.dial .suite').tap(force=True); self.run(0.05); (self.js("!!MT.play.dial.value && MT.play.dial.value.text") == d['t']) and self.p.locator('.dial .suite').tap(force=True)
            self.run(0.15)
        return lines
    def close(self): self.ctx.close()

def browser(p, name=None):
    name = name or os.environ.get('MT_BROWSER', 'chromium')
    return p.webkit.launch() if name == 'webkit' else p.chromium.launch(args=['--use-gl=angle', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
