"""Icône : une porte entrouverte dans la nuit, sa lumière au sol, une étoile. Usage : python3 tools/art/icones.py"""

import math, os
import cairocffi as cairo, cv2, numpy as np


def hexa(h, a=1.0):
    return tuple(int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)) + (a,)


def lin(x0, y0, x1, y1, *st):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    for o, c in st:
        g.add_color_stop_rgba(o, *c)
    return g


def rad(x, y, r0, r1, *st):
    g = cairo.RadialGradient(x, y, r0, x, y, r1)
    for o, c in st:
        g.add_color_stop_rgba(o, *c)
    return g


def star(c, x, y, r):
    c.move_to(x, y - r)
    for i in range(4):
        a = i * math.pi / 2
        nx, ny = x + r * math.sin(a + math.pi / 2), y - r * math.cos(a + math.pi / 2)
        k = 0.12 * r
        c.curve_to(
            x + k * math.sin(a),
            y - k * math.cos(a) - 0.0,
            x + k * math.sin(a + math.pi / 2),
            y - k * math.cos(a + math.pi / 2),
            nx,
            ny,
        )
    c.close_path()


def door(c, x0, x1, top, bot):
    r = (x1 - x0) / 2
    c.move_to(x0, bot)
    c.line_to(x0, top + r)
    c.arc((x0 + x1) / 2, top + r, r, math.pi, 2 * math.pi)
    c.line_to(x1, bot)
    c.close_path()


def draw(n, k=1.0):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, n, n)
    c = cairo.Context(s)
    c.scale(n / 1024, n / 1024)
    c.set_source(rad(512, 640, 40, 860, (0, hexa('#34458c')), (0.5, hexa('#1c2660')), (1, hexa('#0c1130'))))
    c.paint()
    c.translate(512, 540)
    c.scale(k, k)
    c.translate(-512, -540)
    # rayonnages devinés de part et d'autre
    for sx in (-1, 1):
        for i in range(6):
            y = 330 + i * 88
            c.set_source_rgba(*hexa('#8d9bd0', 0.16))
            c.rectangle(512 + sx * 262 if sx > 0 else 0 - 200, y, 512 + 200, 7)
            c.fill()
            for j in range(9):
                h = 34 + ((i * 7 + j * 5 + (sx > 0) * 3) % 5) * 7
                w = 20 + (i + j * 3) % 3 * 6
                X = 512 + sx * (300 + j * 40) - w / 2
                c.set_source_rgba(*hexa(['#5b6fc0', '#8a5a5a', '#4b8a98', '#a98648'][(i + j) % 4], 0.34))
                c.rectangle(X, y - h, w, h)
                c.fill()
    # lumière au sol
    c.move_to(362, 792)
    c.line_to(662, 792)
    c.line_to(980, 1130)
    c.line_to(120, 1130)
    c.close_path()
    c.set_source(
        lin(0, 780, 0, 1080, (0, hexa('#ffe3a4', 0.95)), (0.55, hexa('#f0b55c', 0.42)), (1, hexa('#e2904c', 0)))
    )
    c.fill()
    # halo, encadrement, ouverture
    c.set_source(
        rad(520, 540, 60, 470, (0, hexa('#ffcf7a', 0.62)), (0.55, hexa('#ff9d4a', 0.2)), (1, hexa('#ff9d4a', 0)))
    )
    c.rectangle(0, 0, 1024, 1024)
    c.fill()
    door(c, 318, 706, 236, 800)
    c.set_source(lin(318, 0, 706, 0, (0, hexa('#6d7fd0')), (0.5, hexa('#a8b5ee')), (1, hexa('#5566b4'))))
    c.fill()
    door(c, 356, 668, 276, 800)
    c.set_source(lin(0, 276, 0, 800, (0, hexa('#fffbef')), (0.45, hexa('#ffe6ae')), (1, hexa('#f8b45a'))))
    c.fill()
    # battant entrouvert, en perspective
    c.save()
    door(c, 356, 668, 276, 800)
    c.clip()
    c.move_to(356, 240)
    c.line_to(486, 330)
    c.line_to(486, 846)
    c.line_to(356, 800)
    c.close_path()
    c.set_source(lin(356, 0, 486, 0, (0, hexa('#111741')), (0.86, hexa('#2c3b86')), (1, hexa('#ffdf9b'))))
    c.fill()
    c.restore()
    c.set_source_rgba(*hexa('#ffd98a'))
    c.arc(462, 588, 11, 0, 7)
    c.fill()
    # étoile
    c.set_source(
        rad(512, 132, 4, 150, (0, hexa('#ffe6ae', 0.75)), (0.4, hexa('#ffcf7a', 0.2)), (1, hexa('#ffcf7a', 0)))
    )
    c.arc(512, 132, 150, 0, 7)
    c.fill()
    star(c, 512, 132, 92)
    c.set_source_rgba(*hexa('#fff3cf'))
    c.fill()
    a = np.frombuffer(s.get_data(), np.uint8).reshape(n, n, 4)[..., :3].copy()
    return a


os.makedirs('static/icons', exist_ok=True)
big = draw(2048)
for n in (180, 192, 512):
    cv2.imwrite(f'static/icons/icon-{n}.png', cv2.resize(big, (n, n), interpolation=cv2.INTER_AREA))
cv2.imwrite('static/icons/icon-512-mask.png', cv2.resize(draw(2048, 0.78), (512, 512), interpolation=cv2.INTER_AREA))
os.makedirs('build/icones', exist_ok=True)
cv2.imwrite('build/icones/icon-1024.png', cv2.resize(big, (1024, 1024), interpolation=cv2.INTER_AREA))
print('icônes ok')
# projet Xcode : icône et écran de lancement
ios = 'ios/App/App/Assets.xcassets/'
if os.path.isdir(ios):
    cv2.imwrite(
        ios + 'AppIcon.appiconset/AppIcon-512@2x.png', cv2.resize(big, (1024, 1024), interpolation=cv2.INTER_AREA)
    )
    N = 2732
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, N, N)
    c = cairo.Context(s)
    c.set_source_rgba(*hexa('#10163a'))
    c.paint()
    c.set_source(
        rad(N / 2, N / 2, 6, 330, (0, hexa('#ffe6ae', 0.5)), (0.4, hexa('#ffcf7a', 0.12)), (1, hexa('#ffcf7a', 0)))
    )
    c.arc(N / 2, N / 2, 330, 0, 7)
    c.fill()
    star(c, N / 2, N / 2, 150)
    c.set_source_rgba(*hexa('#fff3cf'))
    c.fill()
    a = np.frombuffer(s.get_data(), np.uint8).reshape(N, N, 4)[..., :3].copy()
    for f in ('splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'):
        cv2.imwrite(ios + 'Splash.imageset/' + f, a)
    print('xcode ok')
