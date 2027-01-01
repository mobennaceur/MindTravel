"""Joue avec de vrais touchers dans un navigateur, en tenant l'horloge du jeu. Usage dans un script : from essai import *"""
import functools, http.server, os, threading, time, json
from playwright.sync_api import sync_playwright
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); TYPES = {'.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp'}
class M(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}
    def log_message(self, *a): pass
def sert(d=None):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(M, directory=d or os.path.join(R, 'dist', 'pwa'))); threading.Thread(target=s.serve_forever, daemon=True).start(); return s
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
class Jeu:
    ouverts = []
    def __init__(s, w=402, h=874, dpr=1, langue='fr-FR', sauve=None, tient=True, reglages=None, sw='block', avant=None):
        Jeu.ouverts.append(s); s.sorte = os.environ.get('MT_BROWSER', 'chromium'); s.pw = sync_playwright().start(); s.nav = s.pw.webkit.launch() if s.sorte == 'webkit' else s.pw.chromium.launch(args=ARGS); s.srv = sert(); s.err = []; s.tient = tient
        s.ctx = s.nav.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, locale=langue, has_touch=True, is_mobile=True, service_workers=sw); s.p = s.ctx.new_page()
        s.p.on('pageerror', lambda e: s.err.append(str(e) + '\n' + (e.stack or '')[:900])); s.p.on('console', lambda m: m.type == 'error' and s.err.append(m.text)); s.p.on('response', lambda r: r.status >= 400 and s.err.append('%s %s' % (r.status, r.url)))
        if avant: s.p.add_init_script(avant)
        for k, v in (('partie', sauve), ('reglages', reglages)):
            if v: s.p.add_init_script("if(!sessionStorage.p%s){sessionStorage.p%s=1;localStorage.setItem('mindtravel.7.%s',%s)}" % (k, k, k, json.dumps(json.dumps(v))))
        s.cdp = s.ctx.new_cdp_session(s.p) if s.sorte != 'webkit' else None; s.p.goto('http://127.0.0.1:%d/' % s.srv.server_port, wait_until='commit'); s.pret()
    def pret(s):
        # interroger la page plutôt que l'attendre : WebKit refuse à Playwright d'y déposer du code
        t = time.time()
        while True:
            try:
                if s.p.evaluate('!!(globalThis.MT||globalThis.PANNE)'): break
            except Exception as e:
                if 'navigation' not in str(e) and 'context' not in str(e): raise
            if time.time() - t > 120: raise AssertionError('le jeu ne démarre pas : %s' % s.err[:3])
            time.sleep(.05)
        if s.p.evaluate('globalThis.PANNE'): raise AssertionError(s.p.evaluate('globalThis.PANNE'))
        if s.tient: s.p.evaluate('MT.tiens()')
    def av(s, t, pas=1/60): s.p.evaluate('([t,p])=>MT.avance(t,p)', [t, pas]); s.p.wait_for_timeout(5)
    def e(s): return s.p.evaluate('MT.etat()')
    def photo(s, f): s.p.evaluate('MT.dessine()'); s.p.wait_for_timeout(420); s.p.screenshot(path=f)
    def t(s, sorte, x=0, y=0):
        if not s.cdp: # WebKit : la souris de l'essai produit les mêmes évènements de pointeur que le doigt
            if sorte != 'touchEnd': s.p.mouse.move(x, y)
            return s.p.mouse.down() if sorte == 'touchStart' else s.p.mouse.up() if sorte == 'touchEnd' else None
        s.cdp.send('Input.dispatchTouchEvent', {'type': sorte, 'touchPoints': [] if sorte == 'touchEnd' else [{'x': x, 'y': y}]})
    def glisse(s, a, b, n=8, garde=False, dt=.03):
        s.t('touchStart', *a); s.av(.02)
        for i in range(1, n + 1): s.t('touchMove', a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); s.av(dt)
        if not garde: s.t('touchEnd'); s.av(.02)
    def bouton(s, txt):
        a = b = None
        for _ in range(60):
            b = s.p.evaluate("t=>{const b=[...document.querySelectorAll('button')].find(b=>(b.textContent.trim()===t||b.getAttribute('aria-label')===t)&&b.offsetParent);if(!b)return null;const r=b.getBoundingClientRect();return r.top<innerHeight-10?[r.x+r.width/2,r.y+r.height/2]:null}", txt)
            if b and a and abs(a[1] - b[1]) < .5: break
            a = b; s.p.wait_for_timeout(70)
        if not b: raise AssertionError('bouton absent : ' + txt)
        s.p.touchscreen.tap(*b); s.p.wait_for_timeout(60)
    def va(s, nom, delai=15):
        """Le noir passe au temps réel ; on attend le nouvel écran."""
        t = time.time()
        while s.p.evaluate('MT.nom') != nom or s.p.evaluate("document.querySelector('.noir').classList.contains('la')"):
            assert time.time() - t < delai, 'écran attendu : %s, écran présent : %s' % (nom, s.p.evaluate('MT.nom')); s.p.wait_for_timeout(50)
        s.p.wait_for_timeout(60)
    def mots(s): s.p.wait_for_timeout(430); return s.p.evaluate("""[...document.querySelectorAll('#ui *, #traits text:not([aria-hidden])')].filter(e => { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return false; const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return false; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (+c.opacity < .5 || c.visibility === 'hidden' || c.display === 'none') return false; } return true; }).map(e => e.textContent.trim()).join(' ')""")
    def fin(s): Jeu.ouverts.remove(s); s.nav.close(); s.pw.stop(); return s.err
