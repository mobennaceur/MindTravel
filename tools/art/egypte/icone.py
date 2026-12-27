"""L'icône, l'image partagée et l'écran de lancement : Zaya, le soleil et la pyramide. python3 icone.py [rendu]"""
import math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(ICI, '..', '..', '..'); R = '/home/claude/rendus/icone'; PRUNE = (36, 16, 61)
H = lambda s: tuple(int(s[k:k + 2], 16) for k in (1, 3, 5))


def rendus():
    sys.path.insert(0, ICI)
    import civs, studio, random
    from civs import neuf, lisse, prend
    os.makedirs(R, exist_ok=True)
    neuf(30); studio.R = random.Random(4); lisse(0, 0, 3.0, 2.8, 33); prend('pyramide', 4, 3.2, marge=0.3, e=3.2, ombre=0, dossier=R)


def ciel(w, h, cx, cy, r):
    """Le ciel de l'accueil : bleu, turquoise, or, et le soleil en cercles nets."""
    i = Image.new('RGB', (w, h)); d = ImageDraw.Draw(i); T = [(0, H('#1f6f8c')), (0.42, H('#7cc0b0')), (0.8, H('#ffd58a')), (1, H('#ffc46a'))]
    for y in range(h):
        k = y / h; j = next(n for n in range(1, 4) if k <= T[n][0]); (a, A), (b, B) = T[j - 1], T[j]; q = (k - a) / (b - a); d.line([(0, y), (w, y)], fill=tuple(int(u + (v - u) * q) for u, v in zip(A, B)))
    for e, a in ((1.75, 56), (1.35, 110), (1, 255)):
        m = Image.new('L', (w * 2, h * 2), 0); ImageDraw.Draw(m).ellipse([(cx - r * e) * 2, (cy - r * e) * 2, (cx + r * e) * 2, (cy + r * e) * 2], fill=a); i.paste(H('#fff1b8'), (0, 0), m.resize((w, h), Image.LANCZOS))
    return i.convert('RGBA')


def dune(o, pts, c):
    """Une dune : une courbe douce, remplie jusqu'en bas."""
    w, h = o.size; m = Image.new('L', (w * 2, h * 2), 0); n = 80; q = []
    for i in range(n + 1):
        x = i / n * (len(pts) - 1); j = min(int(x), len(pts) - 2); t = x - j; t = t * t * (3 - 2 * t); q.append((i / n * w * 2, (pts[j] + (pts[j + 1] - pts[j]) * t) * h * 2))
    ImageDraw.Draw(m).polygon(q + [(w * 2, h * 2), (0, h * 2)], fill=255); o.paste(H(c), (0, 0), m.resize((w, h), Image.LANCZOS))


def cerne(p, e):
    """Cerné de prune, comme les lettres du logo."""
    a = p.split()[3]; g = a.resize((a.width // 2, a.height // 2)).filter(ImageFilter.MaxFilter(max(3, e | 1))).resize(a.size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: min(255, max(0, (v - 90) * 3)))
    o = Image.new('RGBA', p.size, PRUNE + (0,)); o.putalpha(g); o.alpha_composite(p); return o


def met(o, im, h, x, y, e=0):
    """Pose une image de hauteur h, son pied au point (x, y)."""
    im = im.crop(im.getbbox()); im = im.resize((round(im.width * h / im.height), round(h)), Image.LANCZOS)
    if e: b = Image.new('RGBA', (im.width + 4 * e, im.height + 4 * e)); b.paste(im, (2 * e, 2 * e)); im = cerne(b, e)
    x, y = round(x - im.width / 2), round(y - im.height); c = im.crop((max(0, -x), max(0, -y), min(im.width, o.width - x), min(im.height, o.height - y))); o.alpha_composite(c, (max(0, x), max(0, y)))


def icone(n=1024, marge=0.0):
    k = 1 - marge; u = lambda v: n / 2 + (v - 0.5) * n * k
    o = ciel(n, n, u(0.60), u(0.40), n * 0.30 * k); dune(o, [0.80, 0.74, 0.82, 0.78], '#eda85a')
    met(o, Image.open(R + '/pyramide.png').convert('RGBA'), n * 0.74 * k, u(0.70), u(0.98), max(3, n // 170)); dune(o, [0.93, 0.965, 0.93, 0.955], '#d9853f')
    z = Image.open(ICI + '/zaya.png').convert('RGBA'); z = z.crop((0, 0, 1100, 905))           # le buste seul
    met(o, z, n * 0.93 * k, u(0.375), n * 1.01 if not marge else u(1.0) + n * marge / 2 + n * 0.01, max(4, n // 100))
    return o.convert('RGB')


def lance(w, h):
    """L'image partagée : le logo sur les bords du Nil, la maquette de l'Égypte."""
    sys.path.insert(0, os.path.join(ICI, '..')); from logo import logo
    o = ciel(w, h, int(w * 0.69), int(h * 0.44), h * 0.34); dune(o, [0.72, 0.62, 0.70, 0.60], '#eda85a'); dune(o, [0.86, 0.80, 0.90, 0.78], '#d9853f')
    c = Image.open('/home/claude/rendus/civs/civ_egypte.png').convert('RGBA'); met(o, c, h * 0.92, w * 0.71, h * 0.985)
    l = logo(); l = l.resize((int(w * 0.40), int(w * 0.40 * l.height / l.width)), Image.LANCZOS); o.alpha_composite(l, (int(w * 0.03), int(h * 0.26))); return o.convert('RGB')


if __name__ == '__main__':
    if 'rendu' in sys.argv or not os.path.exists(R + '/pyramide.png'): rendus()
    D = os.path.join(RAC, 'static/icons'); i = icone(1024); i.save('/tmp/icone.png')
    for t in (180, 192, 512): i.resize((t, t), Image.LANCZOS).save(f'{D}/icon-{t}.png')
    icone(1024, 0.16).resize((512, 512), Image.LANCZOS).save(f'{D}/icon-512-mask.png'); lance(1200, 630).save(f'{D}/apercu.jpg', quality=88)
    sys.path.insert(0, os.path.join(ICI, '..')); from logo import logo
    A = os.path.join(RAC, 'ios/App/App/Assets.xcassets'); i.save(f'{A}/AppIcon.appiconset/AppIcon-512@2x.png')
    s = ciel(2732, 2732, 1366, 1500, 520).convert('RGB'); l = logo().resize((1080, 555), Image.LANCZOS); s.paste(l, (826, 760), l)
    for n in ('', '-1', '-2'): s.save(f'{A}/Splash.imageset/splash-2732x2732{n}.png')
