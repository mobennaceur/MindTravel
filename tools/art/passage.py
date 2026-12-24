"""Photographie le décor de tools/art/passage.ts et l'écrit dans static/matieres/passage.webp et passage-vide.webp.
Usage : python3 tools/art/passage.py   (demande Playwright et son Chromium)"""
import base64, io, os, subprocess, sys, time
import cv2
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(R, 'test', 'e2e'))
import kit

D = '/tmp/passage'
os.makedirs(D, exist_ok=True)
subprocess.run(['npx', 'esbuild', 'tools/art/passage.ts', '--bundle', '--format=esm', '--outfile=%s/app.js' % D, '--log-level=warning'], cwd=R, check=True)
subprocess.run('rm -rf %s/matieres; cp -r %s/static/matieres %s/' % (D, R, D), shell=True, check=True)
open(D + '/index.html', 'w').write('<!DOCTYPE html><canvas id="jeu"></canvas><script type="module" src="app.js"></script>')
s = kit.serve(D)
with sync_playwright() as p:
    b = kit.browser(p)
    g = b.new_page()
    g.on('pageerror', lambda e: print(e))
    g.goto('http://127.0.0.1:%d/' % s.server_address[1])
    t = time.time()
    while not g.evaluate('!!globalThis.PRET') and time.time() - t < 200:
        time.sleep(0.2)
    vues = {n: Image.open(io.BytesIO(base64.b64decode(g.evaluate('photo(%s)' % v).split(',')[1]))).convert('RGB') for n, v in (('passage', 'true'), ('passage-vide', 'false'))}
for n, im in vues.items():
    a = (np.asarray(im, np.float32) / 255) ** 2.2
    # la lumière du soleil déborde un peu, comme dans un objectif
    a += cv2.GaussianBlur(np.clip(a - 0.5, 0, 1), (0, 0), 34) * 0.9 + cv2.GaussianBlur(np.clip(a - 0.62, 0, 1), (0, 0), 8) * 0.35
    t = (768, 1152) if n == 'passage' else (512, 768)
    a = cv2.resize(np.clip(a, 0, 1), t, interpolation=cv2.INTER_AREA)
    f = os.path.join(R, 'static', 'matieres', n + '.webp')
    Image.fromarray((a ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)).save(f, quality=86, method=6)
    print(n, os.path.getsize(f) // 1024, 'Ko')
