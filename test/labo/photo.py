"""Photographie le banc de dessin. photo.py sortie.png "parametres" [largeur hauteur]"""
import sys, subprocess, os, functools, http.server, threading, time
from playwright.sync_api import sync_playwright
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); D = os.path.join(R, 'build', 'labo'); os.makedirs(D, exist_ok=True)
subprocess.run(['npx', 'esbuild', 'test/labo/%s.ts' % os.environ.get('LABO', 'labo'), '--bundle', '--outfile=' + D + '/labo.js', '--log-level=warning'], cwd=R, check=True)
open(D + '/index.html', 'w').write('<!DOCTYPE html><meta charset="utf-8"><style>*{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><script src="labo.js"></script>')
class M(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(M, directory=D)); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    for k in range(1, len(sys.argv) - 1, 2):
        if not sys.argv[k].endswith('.png'): break
        g = b.new_page(viewport={'width': int(os.environ.get('W', 430)), 'height': int(os.environ.get('H', 932))}, device_scale_factor=2); g.on('console', lambda m: print(m.text[:900])); g.on('pageerror', lambda e: print('ERREUR', str(e)[:1500])); t = time.time()
        g.goto('http://127.0.0.1:%d/?%s' % (s.server_port, sys.argv[k + 1])); g.wait_for_function('window.PRET===1', timeout=90000); g.wait_for_timeout(150); g.screenshot(path=sys.argv[k]); print(sys.argv[k], '%.1f s' % (time.time() - t)); g.close()
    b.close()
