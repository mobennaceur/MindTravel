/* Les mosaïques : une par niveau, dessinées au trait puis posées tesselle par tesselle. On ne les voit entières qu'à la fin. */
import { PAR_METRE } from '../moteur/tapis.ts';

type C = CanvasRenderingContext2D;
export const EMAIL = {
  creme: '#fbe7c2',
  blanc: '#fff8e8',
  sable: '#f0c987',
  ocre: '#f0a63a',
  or: '#ffc93c',
  cuite: '#d9633a',
  rouge: '#c5352b',
  rose: '#ff9fa8',
  brun: '#7d4226',
  nuit: '#2b2350',
  bleu: '#2556b8',
  azur: '#3f97e8',
  turq: '#1db8ae',
  mer: '#0f7f93',
  vert: '#4aa64b',
  pourpre: '#8f2fa5',
  lilas: '#c58be0',
  gris: '#8c86a8',
} as const;
type Email = keyof typeof EMAIL;
const PAL = Object.values(EMAIL).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));

const T = 0.42; // l'épaisseur d'un trait : un peu plus d'une tesselle
const trait = (c: C, k: Email, l = 1) => {
  c.strokeStyle = EMAIL[k];
  c.lineWidth = l * T * 1.15;
  c.lineJoin = c.lineCap = 'round';
};
function forme(c: C, d: string, plein?: Email, bord?: Email, l = 1) {
  const p = new Path2D(d);
  if (plein) {
    c.fillStyle = EMAIL[plein];
    c.fill(p);
  }
  if (bord) {
    trait(c, bord, l);
    c.stroke(p);
  }
}
const rond = (c: C, x: number, y: number, r: number, plein?: Email, bord?: Email, l = 1) =>
  forme(c, `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`, plein, bord, l);
function en(c: C, x: number, y: number, e: number, a: number, f: () => void, miroir = false) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(miroir ? -e : e, e);
  f();
  c.restore();
}

export function dauphin(c: C, x: number, y: number, e: number, a: number, miroir = false, corps: Email = 'bleu') {
  en(
    c,
    x,
    y,
    e,
    a,
    () => {
      forme(
        c,
        'M-5.2 1.6C-4 -2.4 0.5 -4 4.2 -1.4C5.4 -0.7 6.2 0.2 6.4 1C5.2 0.9 4.2 1.1 3.4 1.4C1 2.2 -1.6 1.4 -3.4 2.8L-4.4 4.6C-5 4.2 -5.2 3.6 -5.1 3C-6 3 -6.8 2.6 -7.2 2Z',
        corps,
        'nuit',
      );
      forme(c, 'M5.4 0.7C3.2 0.2 0.4 1.6 -2.6 1.3C-1 2.1 1.4 2 3.2 1.3Z', 'blanc');
      forme(c, 'M0.2 -2.9L1.6 -4.9L2.6 -2.5Z', 'cuite', 'nuit', 0.8);
      forme(c, 'M1 1.4L0.4 3.4L2.4 1.7Z', 'cuite', 'nuit', 0.8);
      rond(c, 3.9, -0.4, 0.42, 'blanc');
      rond(c, 3.95, -0.4, 0.22, 'nuit');
    },
    miroir,
  );
}
export function poisson(
  c: C,
  x: number,
  y: number,
  e: number,
  a: number,
  miroir = false,
  k: Email = 'cuite',
  k2: Email = 'or',
) {
  en(
    c,
    x,
    y,
    e,
    a,
    () => {
      forme(c, 'M-3 0C-1.6 -1.9 1.4 -1.9 3 0C1.4 1.9 -1.6 1.9 -3 0L-4.6 -1.5L-4.6 1.5Z', k, 'nuit');
      forme(c, 'M0.2 -1.3C-0.5 -0.4 -0.5 0.4 0.2 1.3L-0.7 1.3C-1.3 0.4 -1.3 -0.4 -0.7 -1.3Z', k2);
      rond(c, 1.8, -0.3, 0.32, 'blanc');
    },
    miroir,
  );
}
export function pieuvre(c: C, x: number, y: number, e: number) {
  en(c, x, y, e, 0, () => {
    for (const [s, l] of [
      [1, 'pourpre'],
      [-1, 'pourpre'],
    ] as [number, Email][]) {
      const b = (d: string) => {
        c.save();
        c.scale(s, 1);
        const p = new Path2D(d);
        trait(c, 'nuit', 2.7);
        c.stroke(p);
        trait(c, l, 1.5);
        c.stroke(p);
        c.restore();
      };
      b('M1.2 0.6C3.4 0.4 5.4 -1 6 -3C6.4 -4.4 5 -5 4.4 -4');
      b('M1.4 1.2C4 1.6 6.6 1.4 7.4 3C8 4.4 6.4 5 6 3.9');
      b('M1.1 1.8C3 3 4.4 4.4 4.4 6.2C4.4 7.6 2.8 7.4 3.1 6.2');
      b('M0.5 2C1.2 4 1.4 6 0.9 7.8');
    }
    forme(c, 'M-2.1 1.2C-3.4 -1.6 -2.6 -5 0 -5C2.6 -5 3.4 -1.6 2.1 1.2C1 2.4 -1 2.4 -2.1 1.2Z', 'pourpre', 'nuit', 1.1);
    for (const s of [1, -1]) {
      rond(c, s * 0.95, -0.7, 0.72, 'blanc', 'nuit', 0.7);
      rond(c, s * 0.8, -0.6, 0.3, 'nuit');
    }
    for (const [a, b] of [
      [0, -3.6],
      [-1.1, -3],
      [1.1, -3],
    ])
      rond(c, a, b, 0.32, 'lilas');
  });
}
export function navire(c: C, x: number, y: number, e: number) {
  en(c, x, y, e, 0, () => {
    forme(c, 'M-0.3 1.6L-0.3 -5.4L0.3 -5.4L0.3 1.6Z', 'brun');
    forme(
      c,
      'M-3.4 -4.8C-1.2 -5.2 1.2 -5.2 3.4 -4.8C3.9 -2.8 3.7 -1 3 0.4C1 0.9 -1 0.9 -3 0.4C-3.7 -1 -3.9 -2.8 -3.4 -4.8Z',
      'pourpre',
      'nuit',
    );
    forme(c, 'M-1.5 -4.9L-1.2 0.6L-0.2 0.7L-0.4 -5ZM1.5 -4.9L1.2 0.6L0.2 0.7L0.4 -5Z', 'lilas');
    forme(
      c,
      'M-6 -0.6C-5.4 1.4 -4.8 2 -4 2.4L5.4 2.4C6.4 1.4 6.8 -0.4 6.4 -2.4L5.6 -2.4C5.6 -0.8 5 0.8 3.8 1L-4.2 1C-5 0.8 -5.4 0.2 -6 -0.6Z',
      'cuite',
      'nuit',
    );
    forme(c, 'M-4.6 1.2L4.6 1.2L4.4 1.8L-4.2 1.8Z', 'or');
    rond(c, 4.7, 1.5, 0.5, 'blanc', 'nuit', 0.6);
    for (let i = -3; i <= 3; i++) forme(c, `M${i} 2.2L${i - 1} 4.4`, undefined, 'brun', 0.8);
  });
}
export function etoile(c: C, x: number, y: number, r: number, n: number, k: Email, k2: Email, a = 0, creux = 0.45) {
  en(c, x, y, 1, a, () => {
    const p = (R: number, q: number) =>
      Array.from(
        { length: n * 2 },
        (_, i) =>
          `${Math.sin((i * Math.PI) / n) * (i % 2 ? R * q : R)} ${-Math.cos((i * Math.PI) / n) * (i % 2 ? R * q : R)}`,
      ).join('L');
    forme(c, 'M' + p(r, creux) + 'Z', k, 'nuit');
    forme(c, 'M' + p(r * 0.6, creux) + 'Z', k2);
  });
}
export function soleil(c: C, x: number, y: number, r: number) {
  etoile(c, x, y, r, 12, 'or', 'ocre', 0, 0.66);
  rond(c, x, y, r * 0.52, 'or', 'brun');
  for (const s of [1, -1]) {
    rond(c, x + s * r * 0.19, y - r * 0.08, r * 0.075, 'nuit');
    forme(c, `M${x + s * r * 0.08} ${y - r * 0.24}L${x + s * r * 0.32} ${y - r * 0.24}`, undefined, 'brun', 0.8);
  }
  forme(
    c,
    `M${x - r * 0.2} ${y + r * 0.17}C${x - r * 0.1} ${y + r * 0.3} ${x + r * 0.1} ${y + r * 0.3} ${x + r * 0.2} ${y + r * 0.17}`,
    undefined,
    'rouge',
    1,
  );
}
export function rosace(c: C, x: number, y: number, r: number, n = 8, k: Email[] = ['rouge', 'creme', 'turq', 'or']) {
  rond(c, x, y, r, 'nuit');
  rond(c, x, y, r * 0.93, k[1]);
  for (let i = 0; i < n; i++)
    en(c, x, y, r, (i * Math.PI * 2) / n, () =>
      forme(c, 'M0 -0.12C0.24 -0.4 0.2 -0.7 0 -0.88C-0.2 -0.7 -0.24 -0.4 0 -0.12Z', k[i % 2 ? 0 : 2]),
    );
  rond(c, x, y, r * 0.22, k[3], 'nuit', 0.8);
}
export function elephant(c: C, x: number, y: number, e: number) {
  en(c, x, y, e, 0, () => {
    forme(
      c,
      'M-6 4.8L-6 0.4C-6 -3 -3 -4.4 0 -4C2 -5.4 5.4 -5 6.4 -2.4C7.4 0 7.2 2.6 7.8 4.4C8.2 5.2 9 5 9 4.2L9.8 4.4C9.8 6 8 6.8 7 5.6C6 4.4 6 2.6 5.4 1.8C4.8 2.4 4 2.6 3.2 2.4L3.2 4.8L1 4.8L1 2.4L-2 2.4L-2 4.8L-4 4.8L-4 2.6L-4.2 4.8Z',
      'azur',
      'nuit',
      1.1,
    );
    forme(c, 'M1.6 -3.4C0 -1.6 0.2 1 2 1.8C3.8 1 4 -1.6 3 -3.2Z', 'bleu', 'nuit', 0.8);
    forme(c, 'M-4.4 -2.8C-2.6 -3.8 -0.8 -3.8 0.4 -3.4L0.2 0.6L-4.2 0.6Z', 'pourpre', 'or', 0.9);
    forme(c, 'M-3.4 -1.2L-2 -2.6L-0.8 -1.2L-2 0Z', 'turq');
    forme(c, 'M5.6 1.4C6.4 2.4 8 2.2 8.8 1C8.8 2.6 6.8 3.6 5.2 2.4Z', 'blanc', 'nuit', 0.7);
    rond(c, 4.8, -1.6, 0.42, 'blanc');
    rond(c, 4.9, -1.6, 0.22, 'nuit');
    forme(c, 'M-6 0C-7 1 -7 2 -6.6 3', undefined, 'nuit', 1);
  });
}
export function chien(c: C, x: number, y: number, e: number) {
  en(c, x, y, e, 0, () => {
    forme(c, 'M4.2 -2.4C2.4 1.2 -1.4 3.2 -7.6 2.6', undefined, 'or', 1.1);
    forme(c, 'M-5.4 -1.4C-7.6 -2.4 -8.4 -4.6 -7.2 -6.6', undefined, 'nuit', 2.4);
    forme(
      c,
      'M-6 -1.6C-4.6 -3 -1 -3 1.2 -2.6C2 -3.4 2.2 -4.4 2.4 -5.4L2.6 -7.6L4 -6.4C4.8 -6.6 5.4 -6.2 5.8 -5.7L8.2 -5.2L8.5 -4.4L7.9 -4L6 -3.9L5.8 -3.4L7.5 -2.7L7.1 -2L5.2 -2.1C4.8 -1.2 4.7 -0.4 4.6 0.6L5.4 3.9L6.7 4.5L6.6 5.2L4.1 5.2L3 1.7L2.5 1.6L2.4 4.2L3.3 4.6L3.2 5.2L1 5.2L0.9 1.3L-2.3 0.9L-1.9 2.8L-2.6 4.2L-1.7 4.6L-1.8 5.2L-4.1 5.2L-3.8 3.2L-4.4 1.9L-5.4 2.8L-5.7 4.2L-4.9 4.6L-5 5.2L-7.3 5.2L-6.6 2.6Z',
      'nuit',
      'nuit',
      0.5,
    );
    forme(c, 'M-4.8 -1.6C-3 -2.2 -0.6 -2 0.8 -1.6C0 -0.6 -3 -0.4 -4.8 -1.6Z', 'gris');
    forme(c, 'M5.9 -3.75L8 -3.75L7.4 -2.9L6 -3.2Z', 'rouge');
    for (const k of [6.3, 7, 7.7]) rond(c, k, -3.95, 0.2, 'blanc');
    forme(c, 'M2 -4.4L4.8 -2.6L4.4 -1.5L1.5 -3.1Z', 'rouge');
    for (const k of [0, 1, 2]) rond(c, 2.2 + k * 0.95, -3.3 + k * 0.58, 0.24, 'or');
    rond(c, 5.1, -5.35, 0.5, 'blanc');
    rond(c, 5.25, -5.3, 0.24, 'rouge');
  });
}
export function masque(c: C, x: number, y: number, e: number, rit: boolean) {
  en(c, x, y, e, 0, () => {
    forme(c, 'M-3.4 -3.6C-1.4 -5 1.4 -5 3.4 -3.6C4 0 3 4 0 5C-3 4 -4 0 -3.4 -3.6Z', rit ? 'or' : 'creme', 'nuit', 1.1);
    forme(
      c,
      'M-3.8 -3.4C-2.6 -5.8 2.6 -5.8 3.8 -3.4C2.4 -4 1.4 -3.4 0 -3.6C-1.4 -3.4 -2.4 -4 -3.8 -3.4Z',
      'cuite',
      'nuit',
      0.7,
    );
    for (const s of [1, -1]) {
      rond(c, s * 1.45, -1.1, 0.72, 'nuit');
      forme(c, rit ? `M${s * 0.7} -2.2L${s * 2.4} -2.5` : `M${s * 0.7} -2.7L${s * 2.4} -2`, undefined, 'brun', 1);
    }
    forme(
      c,
      rit
        ? 'M-2 1.2C-1.2 1.7 1.2 1.7 2 1.2C1.6 3.6 -1.6 3.6 -2 1.2Z'
        : 'M-1.7 3.2C-1.2 1.2 1.2 1.2 1.7 3.2C0.8 2.5 -0.8 2.5 -1.7 3.2Z',
      'nuit',
    );
  });
}
export function colombe(c: C, x: number, y: number, e: number, miroir = false) {
  en(
    c,
    x,
    y,
    e,
    0,
    () => {
      forme(
        c,
        'M-4 1.8L-1.8 0.4C-1.6 -1.4 0.2 -2.2 1.6 -2C2 -3.2 3.6 -3.2 4 -2.2L5 -1.8L3.9 -1.5C3.8 0.6 2.2 2.2 0 2.2C-1.4 2.2 -2.6 1.8 -4 1.8Z',
        'blanc',
        'nuit',
      );
      forme(c, 'M-1.4 0.6C0 -0.8 1.4 -0.8 2 0.2C1 1.4 -0.4 1.4 -1.4 0.6Z', 'azur');
      rond(c, 3.1, -2.2, 0.2, 'nuit');
      forme(c, 'M0.4 2.2L0.4 3.2M1.2 2.1L1.2 3.2', undefined, 'rouge', 0.7);
    },
    miroir,
  );
}
/** Lettres au trait, assez grasses pour se lire en tesselles. */
const TRAITS: Record<string, string> = {
  A: 'M0 1L.5 0L1 1M.22 .66L.78 .66',
  C: 'M.95 .16C.7 -.06 .1 -.06 .04 .5C.1 1.06 .7 1.06 .95 .84',
  E: 'M.9 0L.08 0L.08 1L.9 1M.08 .5L.72 .5',
  M: 'M0 1L.1 0L.5 .7L.9 0L1 1',
  N: 'M.06 1L.06 0L.94 1L.94 0',
  V: 'M0 0L.5 1L1 0',
};
export function mots(c: C, x: number, y: number, h: number, t: string, k: Email, l = 2, ecart = 1.42) {
  const e = h * 0.78,
    pas = e * ecart;
  [...t].forEach((q, i) => {
    c.save();
    c.translate(x + (i - (t.length - 1) / 2) * pas - e / 2, y - h / 2);
    const p = new Path2D(),
      m = new DOMMatrix([e, 0, 0, h, 0, 0]);
    p.addPath(new Path2D(TRAITS[q]), m);
    trait(c, k, l);
    c.lineCap = 'butt';
    c.lineJoin = 'miter';
    c.stroke(p);
    c.restore();
  });
}
export function semis(c: C, W: number, H: number, pas: number, f: (x: number, y: number, i: number) => void) {
  let i = 0;
  for (let y = pas / 2, r = 0; y < H; y += pas, r++) for (let x = r % 2 ? pas : pas / 2; x < W; x += pas) f(x, y, i++);
}
/** Petites lignes de mer, comme sur les sols d'Afrique. */
export function vagues(c: C, W: number, H: number, k: Email, pas = 2.6) {
  semis(c, W, H, pas, (x, y) =>
    forme(
      c,
      `M${x - 0.8} ${y}C${x - 0.4} ${y - 0.7} ${x} ${y - 0.7} ${x} ${y}C${x} ${y - 0.7} ${x + 0.5} ${y - 0.7} ${x + 0.8} ${y}`,
      undefined,
      k,
      0.62,
    ),
  );
}

export type Dessin = { fond: Email; filets: Email[]; peint: (c: C, W: number, H: number) => void };

/** Pose le dessin : trois octets par tesselle. `bord` : distance au bord, en tesselles. */
export function pave(d: Dessin, W: number, H: number, sol: (x: number, z: number) => boolean) {
  const P = PAR_METRE,
    w = W * P,
    h = H * P,
    N = 8,
    t = document.createElement('canvas');
  t.width = w * N;
  t.height = h * N;
  const c = t.getContext('2d', { willReadFrequently: true })!;
  c.scale(N * P, N * P);
  c.fillStyle = EMAIL[d.fond];
  c.fillRect(0, 0, W, H);
  d.peint(c, W, H);
  const px = c.getImageData(0, 0, t.width, t.height).data,
    bord = new Uint8Array(w * h);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) bord[z * w + x] = sol(x, z) ? 99 : 0;
  for (let k = 1; k < 8; k++)
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) {
        if (bord[z * w + x] !== 99) continue;
        let m = false;
        for (let b = -1; b <= 1 && !m; b++)
          for (let a = -1; a <= 1; a++) {
            const X = x + a,
              Z = z + b;
            if (X < 0 || Z < 0 || X >= w || Z >= h || bord[Z * w + X] === k - 1) m = true;
          }
        if (m) bord[z * w + x] = k;
      }
  const o = new Uint8Array(w * h * 3);
  for (let z = 0; z < h; z++)
    for (let x = 0; x < w; x++) {
      const i = z * w + x,
        b = bord[i];
      let r = 0,
        g = 0,
        u = 0;
      const n = d.filets.length;
      if (b >= 1 && b <= n) {
        let k = d.filets[b - 1];
        // une rangée en damier, comme les dents de scie des bordures antiques
        if (b === 3 && ((x + z) & 3) < 2) k = d.filets[1];
        const q = EMAIL[k];
        r = parseInt(q.slice(1, 3), 16);
        g = parseInt(q.slice(3, 5), 16);
        u = parseInt(q.slice(5, 7), 16);
      } else {
        for (let b2 = 2; b2 < N - 2; b2++)
          for (let a = 2; a < N - 2; a++) {
            const k = ((z * N + b2) * t.width + x * N + a) * 4;
            r += px[k] / 16;
            g += px[k + 1] / 16;
            u += px[k + 2] / 16;
          }
        let m = 1e9,
          v = PAL[0];
        for (const q of PAL) {
          const e = (q[0] - r) ** 2 * 0.8 + (q[1] - g) ** 2 + (q[2] - u) ** 2 * 0.7;
          if (e < m) ((m = e), (v = q));
        }
        [r, g, u] = v;
      }
      o[i * 3] = r;
      o[i * 3 + 1] = g;
      o[i * 3 + 2] = u;
    }
  return o;
}
