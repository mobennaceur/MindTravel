"""Ouvre un niveau dans l'atelier et le regarde : with Atelier() as a: a.js('ouvre(0,"zaya",1)'); a.js('pas(60)'); a.photo('/tmp/n.jpg')"""
import base64, functools, http.server, os, subprocess, threading, time
from playwright.sync_api import sync_playwright
ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.join(ICI, '..', '..')


class Atelier:
    def __init__(s, w=402, h=874, e=2):
        d = s.d = '/tmp/atelier'
        os.makedirs(d, exist_ok=True)
        subprocess.run(['npx', 'esbuild', os.path.join(ICI, 'niveau.ts'), '--bundle', '--format=esm', '--target=es2022', '--outfile=' + d + '/n.js', '--log-level=error'], cwd=RACINE, check=True)
        open(d + '/niveau.html', 'w').write('<style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas id=c></canvas><script type=module src=n.js></script>')
        open(d + '/modeles.bin', 'wb').write(open(RACINE + '/static/jeu/modeles.bin', 'rb').read())

        class H(http.server.SimpleHTTPRequestHandler):
            def log_message(s, *a): pass
        s.s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=d))
        threading.Thread(target=s.s.serve_forever, daemon=True).start()
        s.pw = sync_playwright().start()
        s.b = s.pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        s.p = s.b.new_page(viewport=dict(width=w, height=h), device_scale_factor=e)
        s.e = []
        s.p.on('console', lambda m: s.e.append(m.text) if m.type in ('error', 'warning') else None)
        s.p.on('pageerror', lambda x: s.e.append(str(x)))
        s.p.goto('http://127.0.0.1:%d/niveau.html' % s.s.server_address[1])
        t = time.time()
        while s.p.title() != 'prêt':
            if time.time() - t > 60 or any('Error' in x for x in s.e): raise SystemExit('\n'.join(s.e)[:3000] or 'délai')
            time.sleep(0.1)

    def __enter__(s): return s
    def __exit__(s, *a):
        if s.e: print('\n'.join(dict.fromkeys(s.e))[:3500])
        s.b.close(); s.pw.stop(); s.s.shutdown()

    def js(s, c): return s.p.evaluate('() => { const r = (' + c + '); return r === undefined ? null : r }')

    def photo(s, f):
        t = time.time()
        r = s.p.evaluate("() => { const r = image(); return [r, document.getElementById('c').toDataURL('image/jpeg', .9)] }")
        open(f, 'wb').write(base64.b64decode(r[1].split(',')[1]))
        print(f, r[0], round(time.time() - t, 1), 's')
