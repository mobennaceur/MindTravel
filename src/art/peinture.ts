/* La main du jeu : ciels, reliefs, lumières, silhouettes. Tout est dessiné ici, sans image importée.
   Les décors fixes sont peints une fois sur une toile à part, puis recopiés à chaque image. */
import { TAU, clamp, fbm, lerp, rng } from '../core/math.ts';
import type { G } from '../core/scene.ts';

export const C = {
  encre: '#0f2230',
  nuit: '#17303f',
  papier: '#f4ecdd',
  or: '#e0ab5b',
  cuivre: '#c67c4e',
  egypte: '#d9a35a',
  grece: '#5c93b8',
  rome: '#b85a3f',
};
const toiles = new Map<string, HTMLCanvasElement>();
let net = 2;
/** Finesse des décors peints d'avance, fixée par l'écran. */
export const finesse = (d: number) => {
  net = d;
};
/** Rend la mémoire d'une toile tout de suite : les téléphones la comptent. */
const rend = (k: string) => {
  const c = toiles.get(k)!;
  c.width = c.height = 0;
  toiles.delete(k);
};
/** Un décor peint une seule fois par taille d'écran. */
export function fond(g: G, key: string, w: number, h: number, f: (g: G) => void, x = 0, y = 0) {
  const d = net,
    k = `${key}|${w | 0}|${h | 0}|${d.toFixed(2)}`;
  let c = toiles.get(k);
  if (!c) {
    for (const o of [...toiles.keys()]) if (o.startsWith(key + '|')) rend(o);
    if (toiles.size > 9) rend(toiles.keys().next().value!);
    c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * d));
    c.height = Math.max(1, Math.round(h * d));
    const q = c.getContext('2d')!;
    q.scale(d, d);
    f(q);
    toiles.set(k, c);
  }
  g.drawImage(c, x, y, w, h);
}
export function degrade(g: G, y0: number, y1: number, ...s: [number, string][]) {
  const l = g.createLinearGradient(0, y0, 0, y1);
  for (const [k, c] of s) l.addColorStop(k, c);
  return l;
}
export function ciel(g: G, w: number, h: number, ...s: [number, string][]) {
  g.fillStyle = degrade(g, 0, h, ...s);
  g.fillRect(0, 0, w, h);
}
/** Halo d'une source de lumière. a : force. */
export function halo(g: G, x: number, y: number, r: number, c: string, a = 1) {
  const l = g.createRadialGradient(x, y, 0, x, y, r);
  l.addColorStop(0, rgba(c, a));
  l.addColorStop(0.35, rgba(c, a * 0.42));
  l.addColorStop(1, rgba(c, 0));
  g.fillStyle = l;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
export function rgba(c: string, a: number) {
  const n = parseInt(c.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
export function mix(a: string, b: string, t: number) {
  const x = parseInt(a.slice(1), 16),
    y = parseInt(b.slice(1), 16),
    f = (s: number) => Math.round(lerp((x >> s) & 255, (y >> s) & 255, clamp(t)));
  return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1);
}
/** Ligne de relief : hauteur du sol en x. */
export const relief =
  (seed: number, y: number, amp: number, pas: number, oct = 4) =>
  (x: number) =>
    y - fbm(x / pas + seed * 13.7, seed * 3.1, oct) * amp * 2;
export function colline(g: G, w: number, h: number, f: (x: number) => number, c: string | CanvasGradient) {
  g.beginPath();
  g.moveTo(-2, h);
  for (let x = -2; x <= w + 4; x += 4) g.lineTo(x, f(x));
  g.lineTo(w + 4, h);
  g.closePath();
  g.fillStyle = c;
  g.fill();
}
/** Grain fin : il évite les dégradés trop lisses. */
let tile: HTMLCanvasElement | null = null;
export function grain(g: G, w: number, h: number, a = 0.06) {
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = tile.height = 128;
    const q = tile.getContext('2d')!,
      d = q.createImageData(128, 128),
      r = rng(5);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = r() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 255;
    }
    q.putImageData(d, 0, 0);
  }
  g.save();
  g.globalAlpha = a;
  g.globalCompositeOperation = 'overlay';
  g.fillStyle = g.createPattern(tile, 'repeat')!;
  g.fillRect(0, 0, w, h);
  g.restore();
}
export function etoiles(
  g: G,
  w: number,
  h: number,
  n: number,
  seed = 3,
  t = 0,
  ou?: (x: number, y: number) => boolean,
) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w,
      y = r() * h,
      m = r() ** 3,
      b = r();
    if (ou && !ou(x, y)) continue;
    g.fillStyle = `rgba(255,244,222,${(0.18 + m * 0.7) * (0.75 + 0.25 * Math.sin(t * (0.6 + b) + i))})`;
    g.beginPath();
    g.arc(x, y, 0.5 + m * 1.1, 0, 7);
    g.fill();
  }
}
/** Rectangle aux coins arrondis. */
export function boite(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}
export function ligne(g: G, l: readonly (readonly [number, number])[], ferme = false) {
  g.beginPath();
  l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (ferme) g.closePath();
}
/** Silhouette humaine. h : taille, k : phase de marche, tire : penchée vers l'avant. */
export function passant(
  g: G,
  x: number,
  y: number,
  h: number,
  o: {
    k?: number;
    sens?: number;
    tire?: number;
    c?: string;
    pagne?: string | null;
    robe?: string | null;
    bras?: [number, number] | null;
    /** Cheveux et barbe, pour une figure en robe. */ barbe?: string | null;
  } = {},
) {
  const { k = 0, sens = 1, tire = 0, c = '#5b3524', pagne = '#efe3cb', robe = null, bras = null, barbe = null } = o,
    u = h / 100,
    a = Math.sin(k) * 13,
    b = Math.sin(k + Math.PI) * 13;
  g.save();
  g.translate(x, y);
  g.scale(sens * u, u);
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = c;
  const hx = tire * 15,
    ep = [tire * 32, -78 + tire * 7] as const;
  if (!robe)
    for (const q of [a, b]) {
      g.lineWidth = 8.5;
      ligne(g, [
        [hx, -48],
        [hx + q * 0.45 + 3, -25],
        [hx * 0.3 + q - tire * 5, -1],
      ]);
      g.stroke();
      g.lineWidth = 5;
      ligne(g, [
        [hx * 0.3 + q - tire * 5, -1.5],
        [hx * 0.3 + q - tire * 5 + 6, -1.5],
      ]);
      g.stroke();
    }
  g.fillStyle = robe ?? c;
  if (robe) {
    g.beginPath();
    g.moveTo(-10, -82);
    g.quadraticCurveTo(-15, -40, -13, 0);
    g.lineTo(14 + a * 0.2, 0);
    g.quadraticCurveTo(13, -45, 10, -82);
    g.closePath();
    g.fill();
  } else {
    ligne(
      g,
      [
        [ep[0] - 11, ep[1]],
        [ep[0] + 11, ep[1]],
        [hx + 6, -47],
        [hx - 6, -47],
      ],
      true,
    );
    g.fill();
    if (pagne) {
      g.fillStyle = pagne;
      ligne(
        g,
        [
          [hx - 7, -52],
          [hx + 7, -52],
          [hx + 11, -30],
          [hx - 8, -31],
        ],
        true,
      );
      g.fill();
    }
  }
  const s = robe ? ([0, -80] as const) : ep;
  g.strokeStyle = c;
  g.lineWidth = 6.5;
  const m = bras ?? (tire ? [ep[0] + 27, ep[1] + 13] : [s[0] + b * 0.7, s[1] + 34]);
  ligne(g, [s, [(s[0] + m[0]) / 2 + (bras ? 0 : -2), (s[1] + m[1]) / 2 + (bras ? 5 : 3)], m as [number, number]]);
  g.stroke();
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(s[0] + tire * 5 + 1, s[1] - 13, 7, 8.6, 0.1, 0, TAU);
  g.fill();
  if (robe && barbe) {
    // un pli du manteau, les cheveux, la barbe
    g.strokeStyle = 'rgba(96,70,48,.35)';
    g.lineWidth = 2.6;
    for (const [i, j] of [
      [-6, -9],
      [3, -1],
      [8, 7],
    ] as const) {
      ligne(g, [
        [i, -74],
        [j, -5],
      ]);
      g.stroke();
    }
    g.fillStyle = barbe;
    g.beginPath();
    g.ellipse(-1, -96, 7.8, 7.4, 0.1, Math.PI * 0.7, Math.PI * 1.88);
    g.fill();
    g.beginPath();
    g.moveTo(-1.5, -90);
    g.quadraticCurveTo(1, -80.5, 7.5, -83);
    g.lineTo(8, -89);
    g.closePath();
    g.fill();
  }
  if (!robe) {
    // nez, puis coiffe courte et noire
    g.beginPath();
    g.moveTo(s[0] + tire * 5 + 7.2, s[1] - 15);
    g.lineTo(s[0] + tire * 5 + 10.2, s[1] - 11.4);
    g.lineTo(s[0] + tire * 5 + 7, s[1] - 10.4);
    g.fill();
    g.fillStyle = '#1d1411';
    g.beginPath();
    g.ellipse(s[0] + tire * 5 - 0.6, s[1] - 15.4, 7.6, 7.8, 0.1, Math.PI * 0.62, Math.PI * 1.9);
    g.quadraticCurveTo(s[0] + tire * 5 + 1, s[1] - 15.5, s[0] + tire * 5 - 2.4, s[1] - 8.4);
    g.fill();
  }
  g.restore();
}
/** Un roi de pierre assis sur son trône, de profil. (x, y) : arrière du socle ; 100 unités de long, 165 de haut. */
export function colosse(g: G, x: number, y: number, k = 1) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineJoin = g.lineCap = 'round';
  const l = g.createLinearGradient(8, 0, 100, -30);
  l.addColorStop(0, '#957a65');
  l.addColorStop(0.45, '#cdb697');
  l.addColorStop(1, '#fdf2dc');
  const om = 'rgba(96,66,48,.5)',
    ct = 'rgba(96,66,48,.75)';
  // trône et socle
  g.fillStyle = l;
  g.beginPath();
  g.moveTo(8, 0);
  g.lineTo(8, -72);
  g.quadraticCurveTo(14, -76, 18, -72);
  g.lineTo(20, -60);
  g.lineTo(66, -60);
  g.lineTo(66, -7);
  g.lineTo(106, -7);
  g.lineTo(106, 0);
  g.closePath();
  g.fill();
  g.strokeStyle = om;
  g.lineWidth = 1.6;
  g.strokeRect(14, -54, 44, 46);
  g.strokeRect(14, -29, 19, 21);
  // jambes
  g.fillStyle = l;
  g.beginPath();
  g.moveTo(26, -58);
  g.bezierCurveTo(30, -78, 60, -80, 84, -75);
  g.bezierCurveTo(95, -73, 97, -64, 94, -54);
  g.bezierCurveTo(92, -40, 91, -26, 92, -17);
  g.quadraticCurveTo(103, -14, 105, -7);
  g.lineTo(76, -7);
  g.bezierCurveTo(78, -24, 74, -40, 76, -56);
  g.lineTo(26, -56);
  g.closePath();
  g.fill();
  g.strokeStyle = ct;
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(76, -8);
  g.bezierCurveTo(78, -24, 74, -40, 76, -57);
  g.lineTo(66, -58);
  g.stroke();
  // buste
  g.fillStyle = l;
  g.beginPath();
  g.moveTo(24, -62);
  g.bezierCurveTo(20, -84, 20, -104, 24, -116);
  g.bezierCurveTo(32, -126, 50, -126, 58, -116);
  g.bezierCurveTo(62, -106, 56, -92, 56, -74);
  g.closePath();
  g.fill();
  // perruque tombant aux épaules, visage, barbe courte : un gouverneur, sans la coiffe rayée des rois
  g.beginPath();
  g.moveTo(50, -159);
  g.bezierCurveTo(40, -168, 26, -164, 22, -150);
  g.bezierCurveTo(19, -138, 15, -126, 14, -112);
  g.lineTo(30, -110);
  g.lineTo(44, -104);
  g.lineTo(48, -122);
  g.closePath();
  g.fill();
  g.fillStyle = '#f3e3c6';
  g.beginPath();
  g.moveTo(47, -159);
  g.quadraticCurveTo(55, -156, 55, -149);
  g.lineTo(60, -141);
  g.quadraticCurveTo(57, -139, 57.5, -136);
  g.quadraticCurveTo(58, -132, 54, -129.5);
  g.lineTo(55.5, -120);
  g.lineTo(51, -120);
  g.lineTo(49.5, -128);
  g.quadraticCurveTo(42, -132, 42, -141);
  g.closePath();
  g.fill();
  g.strokeStyle = om;
  g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(26 + i * 3.1, -157 - Math.sin((i / 5) * Math.PI) * 3.2);
    g.bezierCurveTo(22.5 + i * 3.5, -142, 19.5 + i * 4.2, -128, 18 + i * 4.9, -112 + i * 1.1);
    g.stroke();
  }
  g.fillStyle = 'rgba(70,44,32,.8)';
  g.beginPath();
  g.ellipse(51.5, -146.5, 2.7, 1.1, 0.1, 0, TAU);
  g.fill();
  // bras posé sur le genou
  g.strokeStyle = 'rgba(96,66,48,.42)';
  g.lineWidth = 13.5;
  g.beginPath();
  g.moveTo(37, -108);
  g.quadraticCurveTo(34, -88, 45, -80);
  g.lineTo(82, -76);
  g.stroke();
  g.strokeStyle = '#dcc7a6';
  g.lineWidth = 11;
  g.stroke();
  g.strokeStyle = 'rgba(255,248,228,.6)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(40, -108);
  g.quadraticCurveTo(38, -90, 47, -83.5);
  g.lineTo(82, -79.5);
  g.stroke();
  g.restore();
}
/** Reflets qui courent sur l'eau. */
export function reflets(g: G, x: number, y: number, w: number, h: number, t: number, c: string, n = 26, seed = 1) {
  const r = rng(seed),
    fondu = g.globalAlpha;
  g.strokeStyle = c;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const q = r(),
      yy = y + q * h,
      l = (8 + r() * 26) * (0.4 + q),
      xx = x + ((r() * (w + 60) + t * (6 + 10 * q)) % (w + 60)) - 30;
    g.globalAlpha = fondu * (0.25 + 0.5 * r()) * (0.5 + 0.5 * Math.sin(t * 1.3 + i));
    g.lineWidth = 1 + q * 1.2;
    g.beginPath();
    g.moveTo(xx - l / 2, yy);
    g.lineTo(xx + l / 2, yy);
    g.stroke();
  }
  g.globalAlpha = fondu;
}
/** Un feu : trois langues emboîtées dont la pointe ondule. */
export function flamme(g: G, x: number, y: number, h: number, t: number) {
  for (const [k, c, l] of [
    [1, '#d4501f', 0.5],
    [0.74, '#f08a34', 0.38],
    [0.48, '#ffd27a', 0.25],
  ] as const)
    for (const [d, q, s] of [
      [-0.34, 0.62, 1.3],
      [0.36, 0.55, 2.1],
      [0, 1, 0],
    ] as const) {
      const H = h * k * q * (1 + 0.1 * Math.sin(t * 9 + s * 3)),
        w = h * l * (0.5 + q * 0.5) * 0.62,
        px = x + d * h * 0.62 * k,
        tx = px + Math.sin(t * 6.3 + s * 2 + k) * h * 0.09;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(px, y);
      g.bezierCurveTo(px - w * 1.25, y - H * 0.12, px - w * 0.5, y - H * 0.55, tx, y - H);
      g.bezierCurveTo(px + w * 0.25, y - H * 0.62, px + w * 1.25, y - H * 0.2, px, y);
      g.fill();
    }
}
/** Oiseaux lointains. */
export function oiseaux(g: G, x: number, y: number, n: number, t: number, c = 'rgba(30,40,50,.6)') {
  g.strokeStyle = c;
  g.lineWidth = 1.4;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = x + i * 13 + Math.sin(t * 0.3 + i) * 6 + ((i * 7) % 5),
      b = y + ((i * 11) % 17) + Math.sin(t * 0.5 + i * 2) * 3,
      f = Math.sin(t * 5 + i * 1.7) * 2.6;
    g.beginPath();
    g.moveTo(a - 5, b - f);
    g.quadraticCurveTo(a - 2, b - 1.5, a, b);
    g.quadraticCurveTo(a + 2, b - 1.5, a + 5, b - f);
    g.stroke();
  }
}
export const texte = (
  g: G,
  s: string,
  x: number,
  y: number,
  px: number,
  c: string,
  o: { f?: 't' | 'c' | 'b' | 'h' | 'g'; a?: CanvasTextAlign; esp?: number } = {},
) => {
  g.font = `${o.f === 'b' ? 600 : 400} ${px}px ${o.f === 'h' ? 'Hiero' : o.f === 'g' ? 'Grec' : o.f === 'c' || o.f === 'b' ? 'Instrument' : 'Marcellus'}, sans-serif`;
  g.textAlign = o.a ?? 'center';
  g.textBaseline = 'middle';
  g.fillStyle = c;
  g.fillText(s, x, y);
};
