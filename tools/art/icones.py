"""Icônes et écran de démarrage, peints par le code du jeu (tools/art/icone.ts).
Usage : python3 tools/art/icones.py   (Playwright, Pillow)"""
import base64, io, subprocess
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

R = Path(__file__).resolve().parents[2]
subprocess.run(['npx', 'esbuild', 'tools/art/icone.ts', '--bundle', '--format=iife', '--outfile=build/icone.js', '--log-level=error'], cwd=R, check=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    g = b.new_page()
    g.add_script_tag(path=str(R / 'build/icone.js'))

    def dessin(t, z=1.0):
        d = g.evaluate("([t, z]) => { const c = document.createElement('canvas'); c.width = c.height = t; icone(c.getContext('2d'), t, z); return c.toDataURL('image/png'); }", [t, z])
        return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')

    grand, masque = dessin(1024), dessin(1024, 0.8)
    b.close()
I = R / 'static/icons'
grand.save(R / 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
for n, s in (('icon-512', 512), ('icon-192', 192), ('icon-180', 180)):
    grand.resize((s, s), Image.LANCZOS).save(I / f'{n}.png')
masque.resize((512, 512), Image.LANCZOS).save(I / 'icon-512-mask.png')
# démarrage : le même soleil, dans un médaillon, sur l'encre du jeu
N, r = 2732, 330
splash = Image.new('RGB', (N, N), '#0f2230')
trou = Image.new('L', (N, N), 0)
ImageDraw.Draw(trou).ellipse([N / 2 - r, N / 2 - r, N / 2 + r, N / 2 + r], fill=255)
plein = Image.new('RGB', (N, N))
plein.paste(grand.resize((2 * r, 2 * r), Image.LANCZOS), (N // 2 - r, N // 2 - r))
splash.paste(plein, (0, 0), trou)
splash = splash.quantize(200).convert('RGB')
for n in ('', '-1', '-2'):
    splash.save(R / f'ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732{n}.png')
print({q.name: q.stat().st_size // 1024 for q in I.glob('*.png')})
