"""Prend des images dans l'atelier : python3 tools/atelier/voir.py modeles.bin sortie.jpg '[...]' '{...}'"""
import base64, functools, http.server, json, os, subprocess, sys, threading, time
from playwright.sync_api import sync_playwright
ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.join(ICI, '..', '..')


def voir(bin_, vues, gl='swiftshader'):
    """vues : liste de (fichier, modèles, cadre)."""
    d = '/tmp/atelier'
    os.makedirs(d, exist_ok=True)
    subprocess.run(['npx', 'esbuild', os.path.join(ICI, 'atelier.ts'), '--bundle', '--format=esm', '--target=es2022', '--outfile=' + d + '/a.js', '--log-level=error'], cwd=RACINE, check=True)
    open(d + '/index.html', 'w').write('<canvas id=c></canvas><script type=module src=a.js></script>')
    if os.path.abspath(bin_) != d + '/modeles.bin':
        open(d + '/modeles.bin', 'wb').write(open(bin_, 'rb').read())
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=d))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        p = b.new_page()
        e = []
        p.on('console', lambda m: e.append(m.text) if m.type == 'error' else None)
        p.on('pageerror', lambda x: e.append(str(x)))
        p.goto('http://127.0.0.1:%d/' % s.server_address[1])
        t = time.time()
        while p.title() != 'prêt':
            if time.time() - t > 40 or e: raise SystemExit('\n'.join(e)[:3000] or 'délai')
            time.sleep(0.1)
        for f, l, v in vues:
            t = time.time()
            n = p.evaluate('([l,v]) => montre(l,v)', [l, v])
            u = p.evaluate("(t) => document.getElementById('c').toDataURL(t, .9)", 'image/png' if f.endswith('.png') else 'image/jpeg')
            open(f, 'wb').write(base64.b64decode(u.split(',')[1]))
            print(f, n, 'triangles', round(time.time() - t, 1), 's')
        if e: print('\n'.join(e)[:2500])
        b.close()
    s.shutdown()


if __name__ == '__main__':
    voir(sys.argv[1], [(sys.argv[2], json.loads(sys.argv[3]), json.loads(sys.argv[4]))])
