"""Range tous les dessins sur des planches de 2048 x 2048 et écrit static/jeu/planche*.webp, planches.json, sol*.webp, bruit.webp et les vignettes de l'interface."""
import json, glob, os, sys
import numpy as np, cv2
from PIL import Image

R, D = '/home/claude/rendus', '/home/claude/mindtravel/static/jeu'
C = 2048


def saigne(im, n=3):
    """Prolonge la couleur sous les bords transparents : pas de liseré sombre quand l'image est agrandie."""
    a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255; c = a[..., :3] * al; w = al.copy()
    for _ in range(n):
        c2, w2 = cv2.blur(c, (3, 3)), cv2.blur(w[..., 0], (3, 3))[..., None]; k = w > 0.02; c = np.where(k, c, c2); w = np.where(k, w, w2)
    out = np.dstack([np.clip(c / np.maximum(w, 1e-4), 0, 255), a[..., 3]]).astype(np.uint8)
    return Image.fromarray(out)


def range_(rects):
    """Rangement par étagères de hauteurs voisines, avec reprise des trous : simple et assez serré."""
    pages = []
    for k, w, h in sorted(rects, key=lambda r: (-r[2], -r[1])):
        fait = False
        for p in pages:
            for e in p['e']:
                if h <= e['h'] and e['x'] + w <= C and h > e['h'] * 0.62:
                    yield k, p['i'], e['x'], e['y']; e['x'] += w; fait = True; break
            if fait: break
            if p['y'] + h <= C:
                yield k, p['i'], 0, p['y']; p['e'].append(dict(x=w, y=p['y'], h=h)); p['y'] += h; fait = True; break
        if not fait:
            for p in pages:                      # dernière chance : une étagère plus haute
                for e in p['e']:
                    if h <= e['h'] and e['x'] + w <= C: yield k, p['i'], e['x'], e['y']; e['x'] += w; fait = True; break
                if fait: break
        if not fait:
            pages.append(dict(i=len(pages), y=h, e=[dict(x=w, y=0, h=h)])); yield k, pages[-1]['i'], 0, 0


def main():
    os.makedirs(D, exist_ok=True)
    M, I = {}, {}
    for f in glob.glob(R + '/*.json') + glob.glob(R + '/gens/*.json'):
        n = os.path.basename(f)[:-5]; M[n] = json.load(open(f)); I[n] = Image.open(f[:-5] + '.png').convert('RGBA')
    # les images de moins de 1 sur l'échelle gardent leur taille ; e dit au jeu de combien les agrandir
    m = 2
    places = {k: (p, x, y) for k, p, x, y in range_([(k, im.width + 2 * m, im.height + 2 * m) for k, im in I.items()])}
    np_ = max(p for p, _, _ in places.values()) + 1
    P = [Image.new('RGBA', (C, C), (0, 0, 0, 0)) for _ in range(np_)]; S = {}
    for k, (p, x, y) in places.items():
        P[p].paste(I[k], (x + m, y + m)); q = M[k]; n = q['n'] if '/gens/' in '' or k.count('_') >= 2 and 'w' in q and I[k].width == q['w'] * q['n'] and q['n'] > 1 else 1
        S[k] = [p, x + m, y + m, I[k].width // n, I[k].height, q['ax'], q['ay'], q['e'], n]
    for i, im in enumerate(P):
        saigne(im).save(f'{D}/planche{i}.webp', quality=86, alpha_quality=92, method=6, exact=True)
    for f in glob.glob(D + '/planche*.webp'):
        if int(''.join(c for c in os.path.basename(f) if c.isdigit())) >= np_: os.remove(f)
    json.dump(dict(n=np_, s=S), open(D + '/planches.json', 'w'), separators=(',', ':'))
    for q in ('sec', 'vert'):
        f = f'{R}/sol/{q}.png'
        if not os.path.exists(f): continue
        c = np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
        # le plateau était un peu gris : plus clair, plus chaud, et le tout un peu plus vif
        v = np.linspace(18 if q == 'sec' else 60, 90, c.shape[0])[:, None, None]; k = np.clip((57 - v) / 6, 0, 1) * np.clip((v - 25) / 3, 0, 1)
        c = c * (1.04 + k * np.array([0.05, 0.02, -0.05])); g = c.mean(-1, keepdims=True); c = np.clip(g + (c - g) * 1.14, 0, 1)
        Image.fromarray((c * 255 + 0.5).astype(np.uint8)).save(f'{D}/sol_{q}.webp', quality=84, method=6)
    # vignettes de l'interface
    os.makedirs(D + '/v', exist_ok=True)
    for k in ('maison1', 'maison2', 'maison3', 'briqueterie1', 'briqueterie2', 'grenier1', 'grenier2', 'potier1', 'potier2', 'port1', 'boulangerie1', 'carriere1', 'scribes1', 'pyr7', 'palmier1', 'acacia', 'fleurs2', 'bassin', 'v_champ', 'v_canal', 'champ_noir', 'champ_sec', 'bateau_cedre', 'bateau_pierre', 'pyr0', 'pyr1', 'pyr3', 'hippo1', 'papyrus1', 'rocher1'):
        if k not in I: continue
        im = I[k].copy(); im.thumbnail((240, 220), Image.LANCZOS); im.save(f'{D}/v/{k}.webp', quality=86, alpha_quality=92, method=6)
    # un champ de blé mûr, composé avec les images du jeu
    if 'ble_or' in I and 'champ_noir' in I:
        c = Image.new('RGBA', (560, 480), (0, 0, 0, 0)); pose = lambda k, x, y: c.alpha_composite(I[k], (int(280 + x - M[k]['ax']), int(300 + y - M[k]['ay'])))
        pose('champ_noir', 0, 0)
        for j in range(3):
            for i in range(3): pose('ble_or', (i - j) * 72, (i + j - 2) * 48)
        c = c.crop(c.getbbox()); c.thumbnail((240, 220), Image.LANCZOS); c.save(D + '/v/v_champ.webp', quality=86, alpha_quality=92, method=6)
    # les fonds des épreuves, pris dans le terrain du jeu : le plateau, le sable de la plaine, et la terre que la crue a noircie
    f = f'{D}/sol_sec.webp'
    if os.path.exists(f):
        t = Image.open(f).convert('RGB')
        t.crop((880, 300, 1400, 1140)).save(f'{D}/v/f_plateau.webp', quality=72, method=6); t.crop((640, 1300, 1660, 1640)).save(f'{D}/v/f_sable.webp', quality=72, method=6)
        n = np.asarray(t.crop((40, 1830, 560, 2420))).astype(np.float32) / 255; g = n.mean(-1, keepdims=True); n = np.clip((g + (n - g) * 0.62) * np.array([0.60, 0.43, 0.38]) - 0.02, 0, 1); Image.fromarray((n * 255).astype(np.uint8)).save(f'{D}/v/f_boue.webp', quality=72, method=6)
    # les maquettes de l'accueil, toutes dans le même cadre : l'ancre au même endroit, à la même échelle
    for f in glob.glob(R + '/civs/civ_*.png'):
        q = json.load(open(f[:-4] + '.json')); im = Image.open(f).convert('RGBA'); W, H, X, Y = 600, 528, 300, 336
        g = 1200 if 'egypte' in f else 960; e = g / W / q['e']; im = im.resize((round(im.width * e), round(im.height * e)), Image.LANCZOS)
        c = Image.new('RGBA', (g, round(H * g / W)), (0, 0, 0, 0)); x, y = round(X * g / W - q['ax'] * e), round(Y * g / W - q['ay'] * e)
        c.alpha_composite(im.crop((max(0, -x), max(0, -y), im.width, im.height)), (max(0, x), max(0, y))); c.save(f'{D}/v/{os.path.basename(f)[:-4]}.webp', quality=88, alpha_quality=92, method=6)
    # deux bandes de gestes pour l'épreuve du halage
    for k, q in (('paysan_marche_e', 's_paysan'), ('macon_tire_e', 's_tire'), ('scribe_joie_s', 's_scribe'), ('macon_joie_s', 's_joie'), ('scribe_ecrit_se', 's_ecrit')):
        if k in I: I[k].save(f'{D}/v/{q}.webp', quality=88, alpha_quality=92, method=6)
    print(np_, 'planches,', len(S), 'dessins,', sum(os.path.getsize(f) for f in glob.glob(D + '/*.*') + glob.glob(D + '/v/*.webp')) // 1024, 'Ko')


def bruits(n=512):
    """R, V : nuages doux ; B : reflets de l'eau. Tout se répète sans couture."""
    r = np.random.default_rng(3)
    def doux(c, oct_, g):
        q = np.random.default_rng(g); f = np.zeros((n, n), np.float32); a = 1
        for i in range(oct_):
            k = c * 2 ** i
            if k >= n: break
            b = q.random((k, k)).astype(np.float32); b = np.pad(b, 3, mode='wrap'); s = n // k
            f += a * cv2.resize(b, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)[3 * s:3 * s + n, 3 * s:3 * s + n]; a *= 0.55
        lo, hi = np.percentile(f, 0.5), np.percentile(f, 99.5); return np.clip((f - lo) / (hi - lo), 0, 1)
    p = r.random((46, 2)) * n; y, x = np.mgrid[0:n, 0:n].astype(np.float32); wx, wy = (doux(8, 3, 21) - .5) * 60, (doux(8, 3, 22) - .5) * 60; ds = []
    for a, b in p:
        dx, dy = np.abs(x + wx - a) % n, np.abs(y + wy - b) % n; ds.append(np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy)))
    ds = np.sort(np.stack(ds), 0)[:2]; k = 1 - np.clip((ds[1] - ds[0]) / 17, 0, 1)
    im = np.dstack([doux(8, 5, 11), doux(8, 5, 12), k ** 1.5])
    Image.fromarray((im * 255).astype(np.uint8)).save(D + '/bruit.png'); print('bruit', os.path.getsize(D + '/bruit.png') // 1024, 'Ko')


if __name__ == '__main__':
    if 'bruit' in sys.argv or not os.path.exists(D + '/bruit.png'): bruits()
    main()
