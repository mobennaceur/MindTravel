"""Icônes, écran de démarrage et image de partage, photographiés dans le modèle 3D du jeu.
Usage : npm run build, puis python3 tools/art/icones.py   (Playwright, Pillow)"""
import base64, io, os, subprocess, sys, time
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

R = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(R / 'test/e2e'))
import kit

D = '/tmp/icone'
os.makedirs(D, exist_ok=True)
subprocess.run(['npx', 'esbuild', 'tools/art/icone.ts', '--bundle', '--format=esm', '--outfile=%s/app.js' % D, '--log-level=error'], cwd=R, check=True)
subprocess.run('rm -rf %s/matieres; cp -r %s/static/matieres %s/' % (D, R, D), shell=True, check=True)
open(D + '/index.html', 'w').write('<!DOCTYPE html><canvas id="jeu"></canvas><script type="module" src="app.js"></script>')
s, jeu = kit.serve(D), kit.serve()
with sync_playwright() as p:
    b = kit.browser(p)
    g = b.new_page()
    g.on('pageerror', lambda e: print(e))
    g.goto('http://127.0.0.1:%d/' % s.server_address[1])
    while not g.evaluate('!!globalThis.PRET'):
        time.sleep(0.2)
    photo = lambda z: Image.open(io.BytesIO(base64.b64decode(g.evaluate('photo(%s)' % z).split(',')[1]))).convert('RGB')
    grand, masque = photo(1.0), photo(1.3)
    # l'aperçu d'un lien partagé : la machine ouverte, le temple sorti
    q = kit.Game(b, 'http://127.0.0.1:%d/' % jeu.server_address[1], 1200, 630, out='/tmp', init="localStorage.setItem('mindtravel.heron', '{\"etape\":\"chaine\"}')")
    q.js("document.getElementById('ui').hidden = true; void 0;")
    q.js("(() => { const j = MT.jeu; j._.H.pose(j._.Q.faitage, 0.2); MT.vue.pose({ c: [0.5, 2.95, 0.4], l: 6, h: 6.7, az: 0.32, el: 0.2 }); j.avance(1 / 60); MT.vue.pose({ c: [0.5, 2.95, 0.4], l: 6, h: 6.7, az: 0.32, el: 0.2 }); MT.vue.avance(1 / 60); })()")
    Image.open(q.shot('apercu')).convert('RGB').save(R / 'static/icons/apercu.jpg', quality=86)
    b.close()
I = R / 'static/icons'
grand.save(R / 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
for n, t in (('icon-512', 512), ('icon-192', 192), ('icon-180', 180)):
    grand.resize((t, t), Image.LANCZOS).save(I / f'{n}.png')
masque.resize((512, 512), Image.LANCZOS).save(I / 'icon-512-mask.png')
# démarrage : la chouette dans un médaillon, sur la nuit du jeu
N, r = 2732, 330
splash = Image.new('RGB', (N, N), '#0b0706')
trou = Image.new('L', (N, N), 0)
ImageDraw.Draw(trou).ellipse([N / 2 - r, N / 2 - r, N / 2 + r, N / 2 + r], fill=255)
plein = Image.new('RGB', (N, N))
plein.paste(grand.resize((2 * r, 2 * r), Image.LANCZOS), (N // 2 - r, N // 2 - r))
splash.paste(plein, (0, 0), trou)
splash = splash.quantize(200).convert('RGB')
for n in ('', '-1', '-2'):
    splash.save(R / f'ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732{n}.png')
print({q.name: q.stat().st_size // 1024 for q in I.glob('*.*')})
