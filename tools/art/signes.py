"""Points à suivre pour tracer chaque signe : squelette du dessin de la police, échantillonné. Sortie : content/signes.json"""

import json, sys, io, numpy as np, cv2
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

f = TTFont('static/fonts/hiero.woff2')
f.flavor = None
b = io.BytesIO()
f.save(b)
N = 512
out = {}
for k, ch, fit in [('kh', '𓐍', 0.74), ('w', '𓅱', 0.84), ('f', '𓆑', 0.86), ('sail', '𓊝', 0.84)]:
    b.seek(0)
    fs = 400
    ft = ImageFont.truetype(io.BytesIO(b.getvalue()), fs)
    x0, y0, x1, y1 = ft.getbbox(ch, anchor='ls')
    adv = ft.getlength(ch)
    s = fit * N / max(x1 - x0, y1 - y0)
    size = fs * s
    ft = ImageFont.truetype(io.BytesIO(b.getvalue()), size)
    x0, y0, x1, y1 = ft.getbbox(ch, anchor='ls')
    adv = ft.getlength(ch)
    base = N / 2 - (y0 + y1) / 2
    left = N / 2 - adv / 2
    dx = N / 2 - ((x0 + x1) / 2 + left)
    im = Image.new('L', (N, N), 0)
    ImageDraw.Draw(im).text((left + dx, base), ch, font=ft, fill=255, anchor='ls')
    a = np.array(im)
    sk = cv2.ximgproc.thinning(((a > 110) * 255).astype(np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(sk, connectivity=8)
    pts = np.argwhere(sk > 0)[:, ::-1].astype(float)
    keep = np.array([st[lab[int(y), int(x)], cv2.CC_STAT_AREA] > 46 for x, y in pts])
    pts = pts[keep]
    sel = []
    for p in pts:
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > (N * 0.031) ** 2 for q in sel):
            sel.append(p)
    out[k] = {
        'size': round(size / N, 4),
        'base': round(base / N, 4),
        'dx': round(dx / N, 4),
        'pts': [[round(x / N, 3), round(y / N, 3)] for x, y in sel],
    }
    print(k, len(sel), out[k]['size'], out[k]['base'], out[k]['dx'])
    v = cv2.cvtColor(a, cv2.COLOR_GRAY2BGR) // 3
    for x, y in sel:
        cv2.circle(v, (int(x), int(y)), 4, (80, 200, 255), -1)
    cv2.imwrite(f'/tmp/sg_{k}.png', v)
json.dump(out, open('content/signes.json', 'w'))
cv2.imwrite('/tmp/sg.png', np.concatenate([cv2.imread(f'/tmp/sg_{k}.png') for k in out], 1))
