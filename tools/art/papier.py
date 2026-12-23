"""Papier bleu vergé (carta azzurra), carreau de 512 px qui se répète. Usage : python3 tools/art/papier.py"""

import cv2, numpy as np

N = 512
R = np.random.default_rng(12)
f = np.zeros((N, N), np.float32)


def tile_noise(s, a):
    n = R.normal(size=(N, N)).astype(np.float32)
    F = np.fft.rfft2(n)
    y = np.fft.fftfreq(N)[:, None]
    x = np.fft.rfftfreq(N)[None]
    F *= np.exp(-((x * s) ** 2 + (y * s) ** 2) * 2)
    o = np.fft.irfft2(F, s=(N, N))
    return a * o / o.std()


f += tile_noise(60, 0.55) + tile_noise(14, 0.5) + tile_noise(3, 0.5)
yy = np.arange(N)[:, None]
xx = np.arange(N)[None]
f += 0.42 * np.sin(yy * 2 * np.pi * 64 / N) + 0.5 * np.exp(-((((xx % 128) - 64) / 2.2) ** 2))
fib = np.zeros((N * 3, N * 3), np.float32)
for _ in range(520):  # fibres claires et sombres, répétées aux bords
    x, y, a, l, c = R.uniform(0, N), R.uniform(0, N), R.uniform(0, np.pi), R.uniform(8, 34), R.choice([1, -1.2])
    p = [(x + np.cos(a + 0.5 * t) * l * t, y + np.sin(a + 0.5 * t) * l * t) for t in np.linspace(0, 1, 7)]
    for dx in (0, N, 2 * N):
        for dy in (0, N, 2 * N):
            cv2.polylines(
                fib, [np.int32([[(q[0] + dx) * 8, (q[1] + dy) * 8] for q in p])], False, float(c), 1, cv2.LINE_AA, 3
            )
f += 0.9 * fib[N : 2 * N, N : 2 * N]
f = np.clip(f, -4, 4)[..., None]
base = np.array([0x86, 0x4B, 0x3A], np.float32)
out = np.clip(base + f * np.array([5.2, 4.6, 4.2]), 0, 255).astype(np.uint8)
cv2.imwrite('static/img/papier.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 74])
print('papier ok')
