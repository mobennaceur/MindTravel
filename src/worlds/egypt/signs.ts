/* Signes égyptiens peints ou gravés : tracés de la police Noto Sans Egyptian Hieroglyphs (licence OFL), posés sur la pierre. */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, SRGBColorSpace } from 'three';
import { Mesher } from '../../engine/geo/mesher.ts';
import { worldMat } from '../../engine/gfx/materials.ts';
import { rng } from '../../engine/core/math.ts';

/** Signes utilisés. Le poussin et la vipère regardent à gauche dans la police : lecture de gauche à droite. */
export const G = {
  kh: '𓐍',
  w: '𓅱',
  f: '𓆑',
  r: '𓂋',
  n: '𓈖',
  m: '𓅓',
  t: '𓏏',
  house: '𓉐',
  sun: '𓇳',
  man: '𓀀',
  boat: '𓊛',
  sail: '𓊝',
  crown: '𓋑',
  falcon: '𓅃',
  open: '𓍹',
  close: '𓍺',
} as const;
export const signFont = () => document.fonts.load('80px Hiero', '𓐍𓅱𓆑𓊛𓊝');

/** Dessine un signe, éventuellement retourné. h : hauteur en pixels ; rend la largeur occupée. */
export function drawSign(
  c: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  h: number,
  flip = false,
  mode: 'fill' | 'stroke' = 'fill',
) {
  c.save();
  c.font = `${h}px Hiero`;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  const w = c.measureText(s).width;
  c.translate(x + (flip ? w : 0), y);
  if (flip) c.scale(-1, 1);
  if (mode === 'fill') c.fillText(s, 0, 0);
  else c.strokeText(s, 0, 0);
  c.restore();
  return w;
}
/** Couronne blanche : absente du sous-ensemble de la police, tracée à la main. */
export function crown(c: CanvasRenderingContext2D, x: number, y: number, h: number, flip = false) {
  c.save();
  c.translate(x, y);
  c.scale((flip ? -1 : 1) * h, h);
  if (flip) c.translate(-0.62, 0);
  c.beginPath();
  c.moveTo(0.06, 0);
  c.bezierCurveTo(0.02, -0.2, 0.1, -0.36, 0.2, -0.52);
  c.bezierCurveTo(0.26, -0.64, 0.24, -0.76, 0.27, -0.88);
  c.bezierCurveTo(0.29, -1, 0.42, -1, 0.43, -0.88);
  c.bezierCurveTo(0.45, -0.7, 0.5, -0.5, 0.56, -0.34);
  c.bezierCurveTo(0.6, -0.2, 0.58, -0.08, 0.54, 0);
  c.closePath();
  c.fill();
  c.restore();
  return 0.62 * h;
}

export type Mark = {
  signs: (keyof typeof G)[];
  cart?: boolean;
  flip?: boolean;
  before?: 'crown' | 'falcon';
  col?: string;
  carved?: boolean;
};
/** Une inscription en ligne. flip : les signes regardent à droite, on lit de droite à gauche. */
export function markCanvas(m: Mark, W = 512, H = 192) {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!,
    order = m.flip ? [...m.signs].reverse() : m.signs,
    h = H * 0.44,
    base = H * 0.64;
  c.font = `${h}px Hiero`;
  const ws = order.map((s) => c.measureText(G[s]).width),
    gap = h * 0.13,
    inner = ws.reduce((a, b) => a + b, 0) + gap * (order.length - 1),
    cw = inner + h * 0.62,
    bw = m.before ? h * 0.8 : 0,
    tot = (m.cart ? cw + h * 0.2 : inner) + bw;
  let x = (W - tot) / 2;
  const paint = (dx: number, dy: number, col: string) => {
    let X = x + dx;
    c.fillStyle = c.strokeStyle = col;
    const put = () => {
      if (!m.before) return;
      if (m.before === 'crown') crown(c, X, base + dy, h * 0.95, m.flip);
      else drawSign(c, G.falcon, X, base + dy, h, m.flip);
      X += bw;
    };
    if (!m.flip) put();
    const x0 = X;
    if (m.cart) X += h * 0.34;
    order.forEach((s, i) => {
      drawSign(c, G[s], X, base + dy, h, m.flip);
      X += ws[i]! + gap;
    });
    if (m.cart) {
      c.lineWidth = h * 0.075;
      const y0 = base - h * 0.98 + dy,
        y1 = base + h * 0.3 + dy,
        r = h * 0.4,
        xe = x0 + cw;
      c.beginPath();
      c.roundRect(x0, y0, cw, y1 - y0, r);
      c.stroke();
      c.lineWidth = h * 0.085;
      c.beginPath();
      const e = m.flip ? x0 - h * 0.09 : xe + h * 0.09;
      c.moveTo(e, y0 + h * 0.08);
      c.lineTo(e, y1 - h * 0.08);
      c.stroke();
      X = xe + h * 0.2;
    }
    if (m.flip) put();
  };
  if (m.carved) {
    paint(2.2, 2.4, 'rgba(255,248,230,.95)');
    paint(-1.6, -1.8, 'rgba(70,48,30,.85)');
    paint(0, 0, '#a98a62');
  } else {
    paint(0, 0, m.col ?? '#9c3520');
    const r = rng(W + m.signs.length);
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) {
      c.globalAlpha = r.range(0.12, 0.6);
      c.beginPath();
      c.arc(r() * W, r() * H, r.range(0.5, 2.6), 0, 7);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }
  return cv;
}
export function texture(cv: HTMLCanvasElement) {
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  return t;
}
/** Plaque transparente à poser contre une face. Face vers +z, centrée. */
export function decal(cv: HTMLCanvasElement, w: number, h: number) {
  const m = new Mesher();
  m.color('#ffffff')
    .mat('flat')
    .push()
    .move(-w / 2, -h / 2, 0)
    .scale(w, h, 1)
    .quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0])
    .pop();
  const mat = worldMat();
  mat.map = texture(cv);
  mat.transparent = true;
  mat.depthWrite = false;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;
  const k = new Mesh(m.build(), mat);
  k.receiveShadow = true;
  k.renderOrder = 1;
  return k;
}
/** Page de papyrus : colonnes de lignes d'écriture cursive, titres rouges. Écriture évoquée, non lisible. */
export function papyrusCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 640;
  cv.height = 420;
  const c = cv.getContext('2d')!,
    r = rng(27);
  c.fillStyle = '#d9bd84';
  c.fillRect(0, 0, 640, 420);
  for (let i = 0; i < 640; i += 3) {
    c.fillStyle = `rgba(${120 + r.int(0, 60)},${90 + r.int(0, 40)},40,${r.range(0.03, 0.12)})`;
    c.fillRect(i, 0, 2, 420);
  }
  for (let j = 0; j < 420; j += 4) {
    c.fillStyle = `rgba(150,110,50,${r.range(0.02, 0.1)})`;
    c.fillRect(0, j, 640, 2);
  }
  c.lineCap = 'round';
  const row = (x: number, y: number, w: number, col: string) => {
    c.strokeStyle = col;
    let X = x;
    while (X < x + w) {
      c.lineWidth = r.range(1.4, 2.8);
      c.beginPath();
      c.moveTo(X, y + r.range(-4, 4));
      c.quadraticCurveTo(X + r.range(1, 9), y + r.range(-11, 8), X + r.range(5, 13), y + r.range(-5, 6));
      c.stroke();
      X += r.range(9, 17);
    }
  };
  for (let i = 0; i < 9; i++) {
    const x = 26 + i * 67;
    row(x, 30, 44, '#8f2f1c');
    c.strokeStyle = 'rgba(50,30,20,.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x - 9, 14);
    c.lineTo(x - 9, 404);
    c.stroke();
    for (let j = 0; j < 15; j++) if (r() < 0.9) row(x, 62 + j * 23, r.range(20, 48), '#2b1c14');
  }
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 60; i++) {
    const s = r.int(0, 3),
      t = r() * 640,
      u = r() * 420,
      q = r.range(4, 22);
    c.beginPath();
    c.arc(s < 2 ? t : s === 2 ? 0 : 640, s === 0 ? 0 : s === 1 ? 420 : u, q, 0, 7);
    c.fill();
  }
  return cv;
}
