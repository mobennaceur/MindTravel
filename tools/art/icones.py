"""L'icône, l'aperçu partagé et l'écran de lancement, à partir des vrais personnages du jeu."""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', 'atelier')]
from voir import voir
from logo import logo
R = os.path.join(ICI, '..', '..')
F = {'zaya': [['natte00', 'natte01', 'natte02'], ['natte10', 'natte11', 'natte12'], ['natte20', 'natte21', 'natte22'], ['pan00', 'pan01', 'pan02'], ['pan10', 'pan11', 'pan12']], 'himil': [['barbe0', 'barbe1'], ['noeud0', 'noeud1']], 'modeste': []}
PRUNE = (36, 16, 61)


def rayons(w, h, cx, cy, t, a, b, n=9, graine=3):
    """Un soleil de tesselles : des rayons de deux tons, plus clairs au centre."""
    g = random.Random(graine)
    i = Image.new('RGB', (w, h), PRUNE)
    d = ImageDraw.Draw(i)
    H = lambda s: tuple(int(s[k:k + 2], 16) for k in (1, 3, 5))
    A, B = H(a), H(b)
    for y in range(-1, h // t + 2):
        for x in range(-1, w // t + 2):
            X, Y = (x + 0.5) * t, (y + 0.5) * t
            r = math.hypot(X - cx, Y - cy) / math.hypot(w, h)
            c = A if int((math.atan2(Y - cy, X - cx) / math.tau * n * 2) % 2) else B
            k = (1.16 - r * 0.62) * g.uniform(0.93, 1.07)
            c = tuple(min(255, int(v * k + 60 * max(0, 0.36 - r))) for v in c)
            m = t * 0.055
            jx, jy = g.uniform(-m, m) * 0.7, g.uniform(-m, m) * 0.7
            q = [x * t + m + jx, y * t + m + jy, (x + 1) * t - m + jx, (y + 1) * t - m + jy]
            d.rounded_rectangle(q, t * 0.13, fill=c)
            d.rectangle([q[0] + t * 0.12, q[1] + t * 0.07, q[2] - t * 0.12, q[1] + t * 0.15], fill=tuple(min(255, int(v * 0.72 + 72)) for v in c))
            d.rectangle([q[0] + t * 0.12, q[3] - t * 0.13, q[2] - t * 0.12, q[3] - t * 0.05], fill=tuple(int(v * 0.84) for v in c))
    return i


def cerne(p, e):
    """Le personnage, cerné de prune comme les lettres du logo."""
    a = p.split()[3]
    k = e * 2 + 1
    g = a.resize((a.width // 2, a.height // 2)).filter(ImageFilter.MaxFilter(max(3, (k // 2) | 1))).resize(a.size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: min(255, max(0, (v - 90) * 3)))
    o = Image.new('RGBA', p.size, PRUNE + (0,))
    o.putalpha(g)
    o.alpha_composite(p)
    return o


def rendus():
    base = dict(w=2048, h=2048, fond='rien', solY=False)
    import subprocess
    subprocess.run([sys.executable, os.path.join(ICI, 'hd.py')], check=True, stdout=subprocess.DEVNULL)
    voir('/tmp/hd.bin', [
        ('/tmp/ic-zaya.png', [dict(nom='zaya', geste='garde', t=0.4, ry=0.42, humeur='joie', flotte=F['zaya'], regard=[-0.35, 0.05], tient=['marteline', 'handslot.r', 1])], dict(base, cam=[0.25, 1.75, 3.2], but=[0.02, 1.52, 0], fov=30)),
        ('/tmp/ic-z.png', [dict(nom='zaya', geste='court', t=0.36, ry=0.35, humeur='joie', flotte=F['zaya'], tient=['marteline', 'handslot.r', 1])], dict(base, cam=[0, 1.5, 6.4], but=[0, 1.12, 0], fov=26)),
        ('/tmp/ic-h.png', [dict(nom='himil', geste='garde', t=0.5, ry=0.5, humeur='rage', flotte=F['himil'], tient=['ancre', 'handslot.r', 1])], dict(base, cam=[0, 1.5, 6.4], but=[0, 1.12, 0], fov=26)),
        ('/tmp/ic-m.png', [dict(nom='modeste', geste='bravo', t=0.55, ry=-0.4, humeur='joie', flotte=[], tient=['pelle', 'handslot.r', 1])], dict(base, cam=[0, 1.5, 6.4], but=[0, 1.12, 0], fov=26)),
        ('/tmp/ic-e.png', [dict(nom='elephant', ry=0.5, humeur='malice', vie=1)], dict(base, cam=[0, 2.6, 12.5], but=[0, 1.9, 0], fov=26)),
    ])


def icone(n=1024, marge=0.0):
    f = rayons(n, n, n * 0.5, n * 0.56, n // 13, '#19c9b8', '#0f9fb4')
    z = Image.open('/tmp/ic-zaya.png').convert('RGBA')
    k = int(n * (1.0 - marge))
    z = cerne(z.resize((k, k), Image.LANCZOS), max(4, n // 90))
    o = f.convert('RGBA')
    x, y = (n - k) // 2, n - k
    s = Image.new('RGBA', o.size, (0, 0, 0, 0))
    q = Image.new('RGBA', z.size, (10, 20, 60, 0))
    q.putalpha(z.split()[3].point(lambda v: v * 5 // 10))
    s.paste(q, (x, y + n // 40), q)
    o.alpha_composite(s.filter(ImageFilter.GaussianBlur(n // 55)))
    o.alpha_composite(z, (x, y))
    return o.convert('RGB')


def apercu(w, h):
    f = rayons(w, h, w * 0.5, h * 0.62, h // 13, '#2f9be8', '#1f78d2', 11)
    o = f.convert('RGBA')
    e = Image.open('/tmp/ic-e.png').convert('RGBA')
    def met(im, taille, x, y):
        im = cerne(im.crop(im.getbbox()).resize((int(taille * im.crop(im.getbbox()).width / im.crop(im.getbbox()).height), int(taille)), Image.LANCZOS), 5)
        o.alpha_composite(im, (int(x - im.width / 2), int(y - im.height)))
    met(e, h * 0.60, w * 0.5, h * 0.99)
    met(Image.open('/tmp/ic-h.png').convert('RGBA'), h * 0.54, w * 0.17, h * 0.985)
    met(Image.open('/tmp/ic-m.png').convert('RGBA'), h * 0.56, w * 0.84, h * 0.985)
    met(Image.open('/tmp/ic-z.png').convert('RGBA'), h * 0.50, w * 0.5, h * 1.0)
    l = logo()
    l = l.resize((int(w * 0.50), int(w * 0.50 * l.height / l.width)), Image.LANCZOS)
    o.alpha_composite(l, (int(w / 2 - l.width / 2), int(h * 0.0)))
    return o.convert('RGB')


if __name__ == '__main__':
    rendus()
    D = os.path.join(R, 'static/icons')
    i = icone(1024)
    i.save('/tmp/icone.png')
    for t in (180, 192, 512):
        i.resize((t, t), Image.LANCZOS).save(f'{D}/icon-{t}.png', optimize=True)
    icone(1024, 0.16).resize((512, 512), Image.LANCZOS).save(f'{D}/icon-512-mask.png', optimize=True)
    a = apercu(1200, 630)
    a.save(f'{D}/apercu.jpg', quality=86)
    A = os.path.join(R, 'ios/App/App/Assets.xcassets')
    i.save(f'{A}/AppIcon.appiconset/AppIcon-512@2x.png')
    s = Image.new('RGB', (2732, 2732), '#1c5fb8')
    d = ImageDraw.Draw(s)
    l = logo().resize((1080, 555), Image.LANCZOS)
    s.paste(l, (826, 1000), l)
    for n in ('', '-1', '-2'):
        s.save(f'{A}/Splash.imageset/splash-2732x2732{n}.png', optimize=True)
