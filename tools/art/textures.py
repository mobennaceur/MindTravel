"""Textures de matière du jeu, calculées (aucune image externe).
Chaque couche est une tuile raccordable de 256 px : R = clarté (128 = neutre), G et B = relief (normale x, y).
Sortie : static/tex/detail.webp, une bande verticale lue comme un tableau de textures.   python3 tools/art/textures.py
"""

import numpy as np, cv2, os

N = 256
rng = np.random.default_rng(7)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N


def noise(beta=1.6, lo=1, hi=128, sx=1.0, sy=1.0, seed=None):
    """Bruit raccordable : spectre en 1/f^beta, étirable selon x ou y. Moyenne 0, écart-type 1."""
    r = np.random.default_rng(seed) if seed is not None else rng
    fx = np.fft.fftfreq(N) * N
    fy = np.fft.fftfreq(N) * N
    FX, FY = np.meshgrid(fx * sx, fy * sy)
    f = np.hypot(FX, FY)
    a = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, 1) ** beta, 0)
    s = np.fft.fft2(r.standard_normal((N, N))) * a
    n = np.real(np.fft.ifft2(s))
    return ((n - n.mean()) / (n.std() + 1e-9)).astype(np.float32)


def blur(h, s):
    return cv2.GaussianBlur(np.tile(h, (3, 3)), (0, 0), s)[N : 2 * N, N : 2 * N]


def pack(alb, h, k):
    """alb : clarté autour de 0 ; h : hauteur ; k : force du relief."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.clip(np.stack([128 + alb * 127, 128 + n[..., 0] * 127, 128 + n[..., 1] * 127], -1), 0, 255).astype(
        np.uint8
    )


def strokes(count, length, width, ang, spread, seed, amp=1.0):
    """Coups d'outil : traits courts, raccordables."""
    r = np.random.default_rng(seed)
    im = np.zeros((3 * N, 3 * N), np.float32)
    for _ in range(count):
        x, y = r.uniform(0, N, 2)
        a = ang + r.normal(0, spread)
        l = length * r.uniform(0.6, 1.3)
        v = amp * r.uniform(0.4, 1)
        for ox in (0, N, 2 * N):
            for oy in (0, N, 2 * N):
                p = (int(x + ox), int(y + oy))
                q = (int(x + ox + np.cos(a) * l), int(y + oy + np.sin(a) * l))
                cv2.line(im, p, q, float(v), width, cv2.LINE_AA)
    return im[N : 2 * N, N : 2 * N]


def dots(count, r0, r1, seed):
    r = np.random.default_rng(seed)
    im = np.zeros((3 * N, 3 * N), np.float32)
    for _ in range(count):
        x, y = r.uniform(0, N, 2)
        rad = r.uniform(r0, r1)
        v = r.uniform(0.4, 1)
        for ox in (0, N, 2 * N):
            for oy in (0, N, 2 * N):
                cv2.circle(im, (int((x + ox) * 8), int((y + oy) * 8)), int(rad * 8), float(v), -1, cv2.LINE_AA, 3)
    return im[N : 2 * N, N : 2 * N]


L = []
# 0 calcaire taillé : grain fin, coups de ciseau obliques, piqûres
c = strokes(260, 26, 1, 0.95, 0.16, 1)
p = dots(90, 0.6, 2.2, 2)
g = noise(1.1, 6, 120, seed=3)
L.append(
    pack(
        0.10 * noise(1.9, 1, 20, seed=4) + 0.055 * g - 0.16 * c - 0.22 * p,
        0.25 * noise(1.6, 2, 60, seed=5) + 0.06 * g - 0.55 * blur(c, 0.7) - 0.9 * blur(p, 0.7),
        1.5,
    )
)
# 1 briques crues : assises de 8 rangs
rows = 8
bh = N / rows
H = np.zeros((N, N), np.float32)
T = np.zeros((N, N), np.float32)
r = np.random.default_rng(11)
for i in range(rows):
    n = 4
    off = (i % 2) * N / n / 2
    for j in range(n):
        x0 = j * N / n + off + r.uniform(-3, 3)
        w = N / n - 4 + r.uniform(-2, 2)
        y0 = i * bh + 2 + r.uniform(-1, 1)
        h = bh - 4
        hh = r.uniform(0.75, 1)
        t = r.uniform(-1, 1)
        for o in (-N, 0, N):
            a, b = int(round(x0 + o)), int(round(x0 + o + w))
            ya, yb = int(y0), int(y0 + h)
            if b > 0 and a < N:
                H[ya:yb, max(a, 0) : min(b, N)] = hh
                T[ya:yb, max(a, 0) : min(b, N)] = t
H = blur(H, 1.6)
st = strokes(150, 9, 1, 0, 2, 12)
L.append(
    pack(
        0.13 * T * (H > 0.4) - 0.30 * (1 - H) + 0.07 * noise(1.4, 3, 90, seed=13) + 0.10 * st,
        H * 1.6 + 0.10 * noise(1.5, 4, 90, seed=14),
        1.6,
    )
)
# 2 enduit de limon : ondulations de la main, paille, fissures fines
sw = noise(2.2, 1, 14, sx=0.6, seed=21)
st = strokes(230, 10, 1, 0.2, 0.9, 22)
cr = np.abs(noise(1.8, 2, 26, seed=23))
cr = np.exp(-((cr / 0.028) ** 2)) * (noise(2, 1, 5, seed=24) > 0.35)
L.append(
    pack(
        0.11 * sw + 0.05 * noise(1.2, 8, 120, seed=25) + 0.13 * st - 0.24 * blur(cr, 0.6),
        0.8 * sw + 0.10 * noise(1.4, 6, 90, seed=26) - 0.5 * blur(cr, 0.8),
        1.1,
    )
)
# 3 bois : fil dans le sens v (y)
w = noise(1.5, 1, 110, sx=1, sy=9, seed=31)
rings = np.sin((xx * 9 + 0.28 * noise(2.2, 1, 8, sy=4, seed=32)) * 2 * np.pi)
L.append(pack(0.16 * w + 0.13 * rings, 0.22 * w + 0.12 * rings, 1.5))
# 4 toile de lin
wv = np.sin(xx * 2 * np.pi * 42) * (np.sin(yy * 2 * np.pi * 21) > 0) + np.sin(yy * 2 * np.pi * 42) * (
    np.sin(yy * 2 * np.pi * 21) <= 0
)
L.append(pack(0.07 * wv + 0.06 * noise(1.3, 2, 60, sy=0.3, seed=41), 0.16 * wv, 0.8))
# 5 sable : rides du vent, grain
rp = np.sin((yy * 9 + 0.22 * noise(2.3, 1, 7, seed=51)) * 2 * np.pi)
g = noise(0.5, 20, 128, seed=52)
am = np.clip(0.55 + 0.4 * noise(2.2, 1, 6, seed=54), 0.05, 1.2)
L.append(pack(0.032 * rp * am + 0.085 * g + 0.075 * noise(2, 1, 10, seed=53), 0.30 * rp * am + 0.07 * g, 1.0))
# 6 terre cuite : lignes de tour
ln = noise(1.0, 2, 90, sx=14, sy=1, seed=61)
p = dots(60, 0.5, 1.6, 62)
L.append(pack(0.10 * ln + 0.07 * noise(1.8, 1, 18, seed=63) - 0.2 * p, 0.22 * ln, 1.2))
# 7 natte de roseau : chevrons
u = (xx * 16) % 1
v = (yy * 16) % 1
ch = (np.floor(xx * 16) + np.floor(yy * 16)) % 2
m = np.where(ch > 0, np.sin(u * np.pi), np.sin(v * np.pi))
fib = np.where(ch > 0, np.sin(u * np.pi * 8), np.sin(v * np.pi * 8))
L.append(pack(-0.26 * (1 - m) + 0.06 * fib + 0.09 * noise(1.2, 2, 50, seed=71) + 0.07, 0.9 * m + 0.08 * fib, 1.4))
# 8 corde : torsade
t = np.sin((xx * 4 + yy * 8) * 2 * np.pi)
f = np.sin((xx * 28 + yy * 8) * 2 * np.pi)
L.append(pack(0.20 * t + 0.06 * f, 0.8 * t + 0.1 * f, 1.4))
# 9 tronc de palmier : écailles
rw = 10
v = yy * rw
i = np.floor(v)
fv = v - i
a = np.abs(((xx * 7 + (i % 2) * 0.5) % 1) - 0.5) * 2
sc = np.clip(1.15 - fv - 0.55 * (1 - a), 0, 1)
L.append(pack(0.42 * (sc - 0.5) + 0.08 * noise(1.2, 4, 90, sy=2, seed=91), 1.5 * blur(sc, 1.2), 1.4))
# 10 sol battu : cailloux, traces
p = dots(170, 1, 3.6, 101)
p2 = dots(500, 0.5, 1.3, 102)
ld = noise(2.1, 1, 16, seed=103)
L.append(
    pack(
        0.10 * ld + 0.13 * blur(p, 0.5) + 0.07 * noise(0.8, 10, 128, seed=104) - 0.10 * p2,
        0.5 * ld + 0.8 * blur(p, 1) + 0.08 * noise(0.8, 10, 128, seed=105),
        1.0,
    )
)
# 11 neutre
L.append(pack(np.zeros((N, N), np.float32), np.zeros((N, N), np.float32), 1))
# 12 éclats de calcaire (sol du chantier)
p = dots(260, 1.4, 5.5, 121)
q = dots(700, 0.5, 1.6, 122)
L.append(
    pack(0.26 * (blur(p, 0.4) - 0.3) + 0.10 * q + 0.06 * noise(1, 6, 128, seed=123), 1.2 * blur(p, 0.9) + 0.3 * q, 1.1)
)
# 13 bois ciré de la bibliothèque : fil fin, reflets doux
w = noise(1.7, 1, 80, sx=1, sy=14, seed=131)
L.append(pack(0.10 * w + 0.05 * np.sin((xx * 5 + 0.3 * noise(2.4, 1, 6, sy=5, seed=132)) * 2 * np.pi), 0.07 * w, 1))
# 14 métal martelé
d = np.zeros((N, N), np.float32)
r = np.random.default_rng(141)
pts = r.uniform(0, N, (150, 2))
D = np.full((N, N), 1e9, np.float32)
for ox in (-N, 0, N):
    for oy in (-N, 0, N):
        for px, py in pts:
            D = np.minimum(D, (xx * N - px - ox) ** 2 + (yy * N - py - oy) ** 2)
L.append(pack(0.05 * noise(1.5, 2, 60, seed=142), np.sqrt(D) * 0.09, 1.1))
# 15 dalles de marbre : veines
vn = np.abs(noise(2.1, 1, 40, seed=151))
vn = np.exp(-((vn / 0.09) ** 2))
L.append(pack(-0.13 * vn + 0.05 * noise(2, 1, 16, seed=152), 0.03 * noise(1.5, 4, 60, seed=153), 1))

out = np.concatenate(L, 0)
os.makedirs('static/tex', exist_ok=True)
cv2.imwrite('static/tex/detail.webp', out[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 88])
print(out.shape, os.path.getsize('static/tex/detail.webp') // 1024, 'Ko')
cv2.imwrite(
    '/tmp/detail_preview.png',
    np.concatenate(
        [np.concatenate([np.repeat(L[a * 8 + b][..., :1], 3, 2) for b in range(8)], 1) for a in range(2)], 0
    ),
)
