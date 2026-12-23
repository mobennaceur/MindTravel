"""Icônes et écran de démarrage : photos de Grelot prises dans l'atelier du jeu (src/dev/lab.ts).
Usage : python3 tools/art/icones.py   (Playwright, Pillow)"""
import io, subprocess
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

R = Path(__file__).resolve().parents[2]
JS = """
const {at,cut,group,bake}=l.forms, o=group(), rays=group();
for(let i=0;i<18;i++) if(i%2) rays.add(at(cut([[-0.02,0],[0.02,0],[1.75,20],[-1.75,20]],0.05,"#37cfc2","#37cfc2",0),0,0,0,0,0,i/18*Math.PI*2));
at(rays,0,RAYY,-5.8); const b=bake(rays); b.castShadow=b.receiveShadow=false; o.add(b);
const g=new l.cast.Grelot(); g.root.rotation.z=-0.12; g.root.position.set(-0.07,-0.02,0); g.feel("rire",true); o.add(g.root);
return {o, tick:(d)=>g.tick(d)}"""


def shot(b, side, view, cy, ray):
    g = b.new_page(viewport={'width': side, 'height': side})
    g.set_content('<style>body{margin:0}</style>')
    g.add_script_tag(path=str(R / 'build/lab.js'))
    o = dict(w=side, h=side, view=view, cy=cy, pitch=0.06, sky=['#12a79f', '#1fb9ae', '#58d3c2'], t=1)
    g.evaluate('(o)=>lab.show((l)=>{' + JS.replace('RAYY', str(ray)) + '},o)', o)
    im = Image.open(io.BytesIO(g.screenshot())).convert('RGB')
    g.close()
    return im


subprocess.run(['npx', 'esbuild', 'src/dev/lab.ts', '--bundle', '--format=iife', '--outfile=build/lab.js', '--log-level=error'], cwd=R, check=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    big = shot(b, 1024, 2.4, 0.99, 1.2)
    mask = shot(b, 1024, 3.0, 0.99, 1.2)
    b.close()
I = R / 'static/icons'
big.save(R / 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
for n, s in (('icon-512', 512), ('icon-192', 192), ('icon-180', 180)):
    big.resize((s, s), Image.LANCZOS).save(I / f'{n}.png')
mask.resize((512, 512), Image.LANCZOS).save(I / 'icon-512-mask.png')
# démarrage : le volet du jeu, à peine ouvert sur Grelot
N, r = 2732, 400
splash = Image.new('RGB', (N, N), '#33204f')
hole = Image.new('L', (N, N), 0)
ImageDraw.Draw(splash).ellipse([N / 2 - r - 34, N / 2 - r - 34, N / 2 + r + 34, N / 2 + r + 34], fill='#f4553f')
ImageDraw.Draw(hole).ellipse([N / 2 - r, N / 2 - r, N / 2 + r, N / 2 + r], fill=255)
face = mask.resize((2 * r, 2 * r), Image.LANCZOS)
full = Image.new('RGB', (N, N))
full.paste(face, (N // 2 - r, N // 2 - r))
splash.paste(full, (0, 0), hole)
splash = splash.quantize(160).convert('RGB')
for n in ('', '-1', '-2'):
    splash.save(R / f'ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732{n}.png')
print({q.name: q.stat().st_size // 1024 for q in I.glob('*.png')})
