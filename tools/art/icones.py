"""L'icône, l'écran de lancement et l'aperçu des liens partagés, dessinés par le moteur du jeu. python3 tools/art/icones.py (après npm run build)"""
import io, os, subprocess, sys
from PIL import Image, ImageFilter
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); sys.path.insert(0, os.path.join(R, 'test', 'e2e')); T = os.path.join(R, 'build', 'icones'); os.makedirs(T, exist_ok=True)
BASE = 'pierre=0&cz=2&jx=-0.9&r=0.05&tj=2.5&'
ICO = BASE + 'f=38&large=2.72&az=1.66&md=0.135&mx=0.008&mz=0.14&g=5.9&h=3.05'
def photo(nom, q, cote):
    f = os.path.join(T, nom + '.png'); subprocess.run([sys.executable, 'test/labo/photo.py', f, q], cwd=R, check=True, env={**os.environ, 'LABO': 'icone', 'W': str(cote), 'H': str(cote)}, stdout=subprocess.DEVNULL); return Image.open(f).convert('RGB')
i = photo('icone', ICO, 1024).resize((1024, 1024), Image.LANCZOS); i.save(os.path.join(R, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'), optimize=True)
for n in (512, 192, 180): i.resize((n, n), Image.LANCZOS).quantize(256, dither=Image.Dither.NONE).save(os.path.join(R, 'static/icons/icon-%d.png' % n), optimize=True)
# l'icône « à découper » garde tout dans un cercle de huit dixièmes
photo('masque', BASE + 'f=30&large=3.7&az=1.5&md=0.13&mz=0.14&mx=0&g=5.4&h=2.9', 512).resize((512, 512), Image.LANCZOS).quantize(256, dither=Image.Dither.NONE).save(os.path.join(R, 'static/icons/icon-512-mask.png'), optimize=True)
s = photo('lancement', BASE + 'f=14&large=10&az=1.9&md=0.11&mz=0.15&mx=0&g=5.4&h=2.9', 1366).resize((1366, 1366), Image.LANCZOS).filter(ImageFilter.MedianFilter(3)).quantize(256, dither=Image.Dither.FLOYDSTEINBERG)
for x in ('', '-1', '-2'): s.save(os.path.join(R, 'ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732%s.png' % x), optimize=True)
from essai import Jeu
j = Jeu(w=1200, h=630, dpr=1, sauve=dict(v=7, vu=True, faits=['marques', 'bassins'], champ=4, preuves=[], applique=[], lumieres=2)); j.p.evaluate('MT.ecran.zones = MT.ecran.but = [1, 1, 1, 1, 1, 1, 1, 1]'); j.av(1); j.p.add_style_tag(content='.pied,.logo p{display:none!important}.logo{top:44px!important;left:56px!important}'); j.photo(os.path.join(T, 'a.png')); j.fin()
Image.open(os.path.join(T, 'a.png')).convert('RGB').save(os.path.join(R, 'static/icons/apercu.jpg'), quality=86, optimize=True)
for f in ('static/icons/icon-512.png', 'static/icons/icon-180.png', 'static/icons/icon-512-mask.png', 'static/icons/apercu.jpg', 'ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png'): print(f, os.path.getsize(os.path.join(R, f)) // 1024, 'Ko')
