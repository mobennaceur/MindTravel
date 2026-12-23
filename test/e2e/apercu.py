"""Images de présentation, prises dans le jeu : docs/images/apercu.webp (README) et static/icons/apercu.jpg (aperçu d'un lien partagé).
python3 test/e2e/apercu.py"""

import os, sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from parcours import partie, TOUT
from solutions import *

OUT = '/tmp/apercu'
os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    s = serve()
    b = browser(p)
    U = 'http://127.0.0.1:%d/' % s.server_port
    g = Game(b, U, dpr=2, out=OUT, init=partie({'levier': 3, 'signes': 3}))
    L = []

    def add(n):
        L.append(cv2.imread(g.shot(n)))

    g.run(1.2)
    add('boite')
    g.play('levier', 0)
    consigne(g, 'l1_glisse')
    g.drag(PIERRE, (2.6, 0.4, 0.8))
    g.run(0.3)
    x, y = g.px(PASSAGER)
    g.drag(PASSAGER, {'x': x, 'y': y + 160}, hold=0.75, up=False)
    g.run(0.22)
    add('levier')
    g.lift()
    g.play('signes', 0)
    g.until("MT.dir.stage.sign.id==='kh'&&!!MT.dir.stage.found", 20)
    ombre(g, 'kh')
    g.until("MT.dir.stage.sign.id==='ou'&&!!MT.dir.stage.found", 20)
    g.run(0.8)
    tourner(g, 1.9, 0.2)
    g.run(0.1)
    add('signes')
    g.play('nil', 1)
    g.until('!!MT.dir.stage.demo', 25)
    g.run(1)
    g.drag(G(1, 13.4), G(1, 9), G(0.7, 5.6), G(-0.4, 4.6), G(-1.4, 3), steps=12)
    g.run(3.4)
    add('nil')
    g.play('marche', 2)
    consigne(g, 'l4_voleur')
    g.until('MT.dir.stage.thief.root.visible&&MT.dir.stage.thief.root.scale.y>1.3', 12, 0.03)
    g.tap('s.thief.root.position.clone().add({x:0,y:1.3,z:.6})', after=0.2)
    add('marche')
    g.play('pyramide', 0)
    consigne(g, 'l5_empile')
    g.run(1)
    for i, y in ((1, 1.2), (3, 2.4), (2, 3.5)):
        g.drag(bloc(i), (0.05, y, 0.8))
        g.run(0.9)
    g.drag(bloc(0), (0.05, 6.2, 0.8), up=False)
    g.run(0.1)
    add('pyramide')
    h, w = 780, 360
    pad, r = 34, 40
    W = pad + len(L) * (w + pad)
    im = np.full((h + 2 * pad, W, 3), (0x4F, 0x20, 0x33), np.uint8)
    m = np.zeros((h, w), np.uint8)
    cv2.rectangle(m, (r, 0), (w - r, h), 255, -1)
    cv2.rectangle(m, (0, r), (w, h - r), 255, -1)
    for q in ((r, r), (w - r - 1, r), (r, h - r - 1), (w - r - 1, h - r - 1)):
        cv2.circle(m, q, r, 255, -1, cv2.LINE_AA)
    a = m[..., None].astype(np.float32) / 255
    for i, x in enumerate(L):
        x = cv2.resize(x, (w, h), interpolation=cv2.INTER_AREA)
        z = im[pad : pad + h, pad + i * (w + pad) : pad + i * (w + pad) + w]
        z[:] = (x * a + z * (1 - a)).astype(np.uint8)
    cv2.imwrite(os.path.join(ROOT, 'docs/images/apercu.webp'), im, [cv2.IMWRITE_WEBP_QUALITY, 82])
    q = Game(b, U, w=1200, h=630, out=OUT, touch=False, init=partie(TOUT).replace('"best": {}', '"best": {"fete": 1}').replace('\\"best\\": {}', '\\"best\\": {\\"fete\\": 1}'))
    q.js("document.querySelector('#ui').style.visibility = 'hidden'; void 0;")
    q.run(2)
    cv2.imwrite(os.path.join(ROOT, 'static/icons/apercu.jpg'), cv2.imread(q.shot('lien')), [cv2.IMWRITE_JPEG_QUALITY, 84])
    b.close()
