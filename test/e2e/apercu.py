"""Compose docs/images/apercu.webp, l'image du README, à partir du jeu lui-même : python3 test/e2e/apercu.py"""

import os, sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from kit import *

OUT = '/tmp/apercu'
os.makedirs(OUT, exist_ok=True)
S = []


def add(g, name):
    S.append(cv2.imread(g.shot(name)))


with sync_playwright() as p:
    s = serve()
    b = browser(p)
    U = 'http://127.0.0.1:%d/' % s.server_port
    g = Game(b, U, dpr=2, out=OUT)
    g.run(1.5)
    add(g, 'titre')
    g.newcomer('Lina').giza(mission='m1', step=0, pos=[-28.5, 2.4, -5.5])
    g.run(6)
    g.path((-31, -5), (-33.7, -9.3))
    g.act('v_parler:kai', 2)
    g.run(1.5)
    add(g, 'kai')
    g.close()
    g = (
        Game(b, U, dpr=2, out=OUT)
        .newcomer('Lina')
        .giza(mission='m3', step=1, done=['m1', 'm2'], pos=[-19.5, 1.9, -3.4])
    )
    g.run(6)
    g.tap_css('.verre', after=0.6)
    g.js("(([x, y]) => MT.cmd.lensMove(x, y))", [190, 400])
    g.run(0.4)
    add(g, 'lentille')
    g.close()
    g = Game(b, U, dpr=2, out=OUT).newcomer('Lina').giza(mission='m1', step=6, pos=[-33, 2.4, -20])
    g.js("MT.cmd.lab('sable')")
    g.load(0.6)
    g.until("MT.play.game.value?.n === 'sable'", 15)
    for wet in (0, 1.1, 1.1):
        if wet:
            g.hold('.tenir', wet)
        g.drag((200, 330), (200, 660), 0.5, 1.6)
        g.run(0.8)
    add(g, 'sable')
    g.close()
    g = Game(b, U, dpr=2, out=OUT).newcomer('Lina').giza(mission='m3', step=6, done=['m1', 'm2'], pos=[2.8, 1.4, -9.6])
    g.run(5)
    g.path((2.8, -9.6))
    g.act('main:barre', 1.5)
    g.until("MT.play.game.value?.s.ask", 15)
    g.run(0.4)
    g.tap('Hisser la voile')
    g.run(9)
    add(g, 'nil')
    b.close()

h, w = 1100, int(1100 * 393 / 852)
gap, r = 26, 34
mask = np.zeros((h, w), np.uint8)
cv2.rectangle(mask, (r, 0), (w - r, h), 255, -1)
cv2.rectangle(mask, (0, r), (w, h - r), 255, -1)
for x, y in ((r, r), (w - r, r), (r, h - r), (w - r, h - r)):
    cv2.circle(mask, (x, y), r, 255, -1, cv2.LINE_AA)
sheet = np.zeros((h, len(S) * w + (len(S) - 1) * gap, 4), np.uint8)
for i, im in enumerate(S):
    x = i * (w + gap)
    sheet[:, x : x + w, :3] = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    sheet[:, x : x + w, 3] = mask
os.makedirs(os.path.join(ROOT, 'docs', 'images'), exist_ok=True)
f = os.path.join(ROOT, 'docs', 'images', 'apercu.webp')
cv2.imwrite(f, sheet, [cv2.IMWRITE_WEBP_QUALITY, 86])
print(f, sheet.shape, os.path.getsize(f) // 1024, 'Ko')
