/* Les trois lieux de cette version, chacun avec son heure et sa matière : l'aube sur le Nil, la nuit bleue de l'Égée, le soir sur la campagne romaine. */
import { lerp, rng, smooth } from '../core/math.ts';
import type { G } from '../core/scene.ts';
import {
  ciel,
  colline,
  degrade,
  etoiles,
  fond,
  grain,
  halo,
  ligne,
  mix,
  oiseaux,
  reflets,
  relief,
  rgba,
} from './peinture.ts';

export function palmier(g: G, x: number, y: number, h: number, c: string, seed = 1) {
  const r = rng(seed),
    p = (r() - 0.5) * h * 0.28,
    tx = x + p,
    ty = y - h;
  g.strokeStyle = c;
  g.lineCap = 'round';
  g.lineWidth = h * 0.045;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + p * 0.1, y - h * 0.6, tx, ty);
  g.stroke();
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * (0.02 + (i / 10) * 0.96) + (r() - 0.5) * 0.2,
      l = h * (0.34 + r() * 0.12),
      ex = tx + Math.cos(a) * l,
      ey = ty + Math.sin(a) * l * 0.55 + l * 0.42;
    g.lineWidth = h * 0.022;
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + Math.cos(a) * l * 0.6, ty + Math.sin(a) * l * 0.75, ex, ey);
    g.stroke();
    g.lineWidth = h * 0.05;
    g.globalAlpha *= 0.55;
    g.beginPath();
    g.moveTo(tx + Math.cos(a) * l * 0.3, ty + Math.sin(a) * l * 0.4);
    g.quadraticCurveTo(tx + Math.cos(a) * l * 0.65, ty + Math.sin(a) * l * 0.68, ex, ey);
    g.stroke();
    g.globalAlpha /= 0.55;
  }
}
/** Falaise calcaire de Moyenne-Égypte : un plateau coupé par des ravins, un éboulis, des portes de tombes. Le dessin se raccorde en L. */
export function falaise(g: G, L: number, H: number) {
  const per = relief(21, 0, 7, 46),
    /** Ravins : place, demi-largeur. */ ravins = [
      [0.02, 0.05],
      [0.36, 0.035],
      [0.7, 0.06],
      [1.02, 0.05],
    ] as const,
    creux = (x: number, marge: number) => {
      let k = 0;
      for (const [a, b] of ravins) k = Math.max(k, smooth(b * L + marge, b * L * 0.45, Math.abs(x - a * L)));
      return k;
    },
    raccord = (x: number) => lerp(per(x), per(x - L), smooth(L * 0.8, L, x)),
    haut = (x: number) => lerp(H * 0.56 + raccord(x), H * 0.9, creux(x, 26)),
    pied = (x: number) => lerp(H * 0.77 + raccord(x * 1.7) * 0.6, H * 0.9, creux(x, 52));
  // le plateau, plus loin, dans la brume de chaleur
  colline(
    g,
    L,
    H,
    (x) => H * 0.63 + lerp(per(x * 0.5 + 90), per((x - L) * 0.5 + 90), smooth(L * 0.8, L, x)) * 0.8,
    degrade(g, H * 0.6, H * 0.95, [0, '#ecd2a2'], [1, '#e5c18d']),
  );
  colline(g, L, H, haut, degrade(g, H * 0.54, H * 0.95, [0, '#e9c594'], [0.35, '#dbae7e'], [1, '#c39468']));
  // bancs de roche et coulées d'érosion
  g.save();
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= L; x += 3) g.lineTo(x, haut(x));
  g.lineTo(L, H);
  g.clip();
  g.strokeStyle = 'rgba(128,78,52,.2)';
  for (const [d, e] of [
    [0.045, 2],
    [0.095, 1.2],
    [0.15, 1.6],
  ] as const) {
    g.lineWidth = e;
    g.beginPath();
    for (let x = 0; x <= L; x += 6) g.lineTo(x, H * (0.56 + d) + raccord(x) * 0.7);
    g.stroke();
  }
  const r = rng(12);
  for (let i = 0; i < 70; i++) {
    const x = r() * L,
      y = haut(x) + 3;
    g.fillStyle = i % 3 ? 'rgba(122,74,52,.1)' : 'rgba(255,232,190,.16)';
    g.fillRect(x, y, 1.5 + r() * 4, H * (0.05 + r() * 0.16));
  }
  g.restore();
  colline(g, L, H, pied, degrade(g, H * 0.74, H * 0.95, [0, '#d5a674'], [1, '#c99a66']));
  // les portes, alignées sur la même terrasse
  const y = H * 0.745;
  g.fillStyle = 'rgba(255,236,200,.4)';
  g.fillRect(L * 0.43, y, L * 0.2, 1.6);
  for (const [k, x] of [0.44, 0.475, 0.52, 0.57, 0.61].entries()) {
    const l = k === 2 ? 15 : 6;
    g.fillStyle = '#5a3a30';
    g.fillRect(L * x, y - 10, l, 10);
    if (k !== 2) continue;
    // une façade à deux colonnes
    g.fillStyle = '#e8c797';
    g.fillRect(L * x + 4, y - 10, 1.8, 10);
    g.fillRect(L * x + 9.2, y - 10, 1.8, 10);
  }
}
export function pyramide(g: G, x: number, y: number, b: number, a: string, o: string) {
  const h = b * 0.636;
  ligne(
    g,
    [
      [x - b / 2, y],
      [x + b * 0.12, y],
      [x, y - h],
    ],
    true,
  );
  g.fillStyle = o;
  g.fill();
  ligne(
    g,
    [
      [x + b * 0.12, y],
      [x + b / 2, y],
      [x, y - h],
    ],
    true,
  );
  g.fillStyle = a;
  g.fill();
}
export function temple(g: G, x: number, y: number, w: number, c: string, ombre: string, n = 6) {
  const h = w * 0.3,
    m = w * 0.045;
  g.fillStyle = mix(c, ombre, 0.35);
  for (let i = 0; i < 3; i++)
    g.fillRect(x - w / 2 - (2 - i) * m * 0.7, y - m * 0.5 * (i + 1), w + (4 - 2 * i) * m * 0.7, m * 0.55);
  const y0 = y - m * 1.5;
  g.fillStyle = ombre;
  g.fillRect(x - w * 0.42, y0 - h, w * 0.84, h);
  for (let i = 0; i < n; i++) {
    const cx = x - w * 0.46 + (w * 0.92 * i) / (n - 1),
      cw = w * 0.066,
      l = g.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
    l.addColorStop(0, mix(c, ombre, 0.6));
    l.addColorStop(0.6, c);
    l.addColorStop(1, mix(c, '#ffffff', 0.25));
    g.fillStyle = l;
    ligne(
      g,
      [
        [cx - cw / 2, y0],
        [cx + cw / 2, y0],
        [cx + cw * 0.4, y0 - h],
        [cx - cw * 0.4, y0 - h],
      ],
      true,
    );
    g.fill();
    g.fillRect(cx - cw * 0.7, y0 - h - m * 0.35, cw * 1.4, m * 0.4);
  }
  g.fillStyle = c;
  g.fillRect(x - w / 2, y0 - h - m * 1.5, w, m * 1.2);
  g.fillStyle = mix(c, ombre, 0.25);
  ligne(
    g,
    [
      [x - w * 0.53, y0 - h - m * 1.5],
      [x + w * 0.53, y0 - h - m * 1.5],
      [x, y0 - h - m * 1.5 - w * 0.13],
    ],
    true,
  );
  g.fill();
}
export function pin(g: G, x: number, y: number, h: number, c: string, clair: string) {
  g.strokeStyle = c;
  g.lineCap = 'round';
  g.lineWidth = h * 0.05;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + h * 0.05, y - h * 0.4, x + h * 0.02, y - h * 0.74);
  g.moveTo(x + h * 0.04, y - h * 0.48);
  g.lineTo(x + h * 0.2, y - h * 0.76);
  g.moveTo(x + h * 0.035, y - h * 0.42);
  g.lineTo(x - h * 0.16, y - h * 0.74);
  g.stroke();
  for (const [dx, dy, rx, ry, q] of [
    [0, -0.8, 0.43, 0.13, c],
    [-0.13, -0.85, 0.25, 0.1, c],
    [0.15, -0.86, 0.24, 0.09, c],
    [0.12, -0.885, 0.2, 0.045, clair],
    [-0.14, -0.88, 0.18, 0.04, clair],
  ] as const) {
    g.fillStyle = q;
    g.beginPath();
    g.ellipse(x + h * dx, y + h * dy, h * rx, h * ry, 0, 0, 7);
    g.fill();
  }
}
export function cypres(g: G, x: number, y: number, h: number, c: string) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(x, y - h);
  g.bezierCurveTo(x + h * 0.13, y - h * 0.55, x + h * 0.12, y - h * 0.1, x + h * 0.03, y);
  g.lineTo(x - h * 0.03, y);
  g.bezierCurveTo(x - h * 0.12, y - h * 0.1, x - h * 0.13, y - h * 0.55, x, y - h);
  g.fill();
}
/** Rangée d'arches. y : dessus du canal, pied : sol sous chaque pile. */
export function arches(
  g: G,
  x0: number,
  x1: number,
  y: number,
  pied: (x: number) => number,
  pas: number,
  c: string,
  o: string,
  ep = 0.26,
) {
  const n = Math.max(1, Math.round((x1 - x0) / pas)),
    p = (x1 - x0) / n;
  g.fillStyle = c;
  g.fillRect(x0, y, x1 - x0, p * 0.2);
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * p,
      b = pied(x),
      w = p * ep;
    g.fillStyle = c;
    if (b > y) g.fillRect(x - w / 2, y, w, b - y);
    g.fillStyle = o;
    if (b > y) g.fillRect(x - w / 2, y + p * 0.2, w * 0.28, Math.max(0, b - y - p * 0.2));
    if (i < n) {
      const r = (p - w) / 2,
        cx = x + p / 2,
        cy = y + p * 0.2 + r;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(cx - r, y + p * 0.18);
      g.lineTo(cx + r, y + p * 0.18);
      g.lineTo(cx + r, cy);
      g.arc(cx, cy, r, 0, Math.PI, true);
      g.closePath();
      g.fill();
    }
  }
}

export function egypte(g: G, w: number, h: number, t: number) {
  const y = h * 0.56;
  fond(g, 'p-egypte', w, h, (q) => {
    ciel(q, w, h, [0, '#2d4a63'], [0.24, '#8a7d8a'], [0.42, '#e0a184'], [0.55, '#f6d29a'], [1, '#f6d29a']);
    halo(q, w * 0.7, y - h * 0.07, w * 0.9, '#fff0c4', 0.85);
    q.fillStyle = '#fff6da';
    q.beginPath();
    q.arc(w * 0.7, y - h * 0.075, w * 0.062, 0, 7);
    q.fill();
    const u = Math.min(w, h * 0.62);
    pyramide(q, w * 0.2, y + 14, u * 0.4, '#e2ae86', '#a9786c');
    pyramide(q, w * 0.47, y + 14, u * 0.31, '#e6b78c', '#b28473');
    pyramide(q, w * 0.63, y + 14, u * 0.13, '#e8bd90', '#ba8d78');
    colline(q, w, h, relief(2, y - 2, 7, 90), '#c98d63');
    // le fleuve
    q.fillStyle = degrade(q, y + h * 0.05, h * 0.86, [0, '#efc08c'], [0.3, '#9fa39a'], [1, '#2c6470']);
    q.beginPath();
    q.moveTo(0, y + h * 0.075);
    q.bezierCurveTo(w * 0.3, y + h * 0.05, w * 0.65, y + h * 0.09, w, y + h * 0.06);
    q.lineTo(w, h);
    q.lineTo(0, h);
    q.fill();
    for (let i = 0; i < 9; i++)
      palmier(
        q,
        w * (0.03 + i * 0.118 + (i % 3) * 0.012),
        y + h * (0.075 - Math.abs(i - 4) * 0.002),
        h * (0.05 + ((i * 7) % 5) * 0.008),
        '#6f4f48',
        i + 2,
      );
    colline(q, w, h, relief(9, h * 0.9, 16, 130), '#1d3f43');
    grain(q, w, h, 0.1);
  });
  reflets(g, 0, y + h * 0.1, w, h * 0.24, t, '#ffe3b0', 22, 4);
  // une voile
  const x = ((t * 5 + w * 0.3) % (w + 160)) - 80,
    b = y + h * 0.135,
    m = h * 0.06;
  g.fillStyle = '#3d3a3c';
  g.beginPath();
  g.moveTo(x - m * 0.75, b - m * 0.16);
  g.quadraticCurveTo(x, b + m * 0.22, x + m * 0.8, b - m * 0.2);
  g.quadraticCurveTo(x, b + m * 0.02, x - m * 0.75, b - m * 0.16);
  g.fill();
  g.fillStyle = '#fbeed2';
  g.beginPath();
  g.moveTo(x - m * 0.06, b - m * 0.1);
  g.quadraticCurveTo(x + m * 0.62, b - m * 0.55, x + m * 0.5, b - m * 1.45);
  g.quadraticCurveTo(x - m * 0.1, b - m * 0.9, x - m * 0.06, b - m * 0.1);
  g.fill();
  oiseaux(g, w * 0.3 + ((t * 4) % 80), h * 0.24, 5, t, 'rgba(45,50,66,.55)');
  // papyrus au premier plan
  g.strokeStyle = '#16322f';
  g.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const px = (i < 8 ? i * 0.045 : 0.62 + i * 0.027) * w,
      l = h * (0.1 + ((i * 5) % 7) * 0.013),
      a = Math.sin(t * 0.8 + i) * 4 + (i % 2 ? 6 : -4);
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(px, h * 0.96);
    g.quadraticCurveTo(px, h * 0.96 - l * 0.6, px + a, h * 0.94 - l);
    g.stroke();
    g.lineWidth = 1.3;
    for (let k = -3; k <= 3; k++) {
      g.beginPath();
      g.moveTo(px + a, h * 0.94 - l);
      g.quadraticCurveTo(px + a + k * 4, h * 0.94 - l - 14, px + a + k * 7, h * 0.94 - l - 8 + Math.abs(k) * 2);
      g.stroke();
    }
  }
}
export function grece(g: G, w: number, h: number, t: number) {
  const y = h * 0.6;
  fond(g, 'p-grece', w, h, (q) => {
    ciel(q, w, h, [0, '#0d1c3a'], [0.3, '#1c3f6e'], [0.5, '#4d7da3'], [0.6, '#c3b4a6'], [1, '#c3b4a6']);
    halo(q, w * 0.2, h * 0.385, w * 0.5, '#dfe9f4', 0.4);
    q.fillStyle = '#f3efe2';
    q.beginPath();
    q.arc(w * 0.2, h * 0.385, w * 0.05, 0, 7);
    q.fill();
    q.fillStyle = degrade(q, y, h, [0, '#8fa3ad'], [0.12, '#2f638b'], [1, '#0c2342']);
    q.fillRect(0, y, w, h - y);
    colline(q, w, y + 1, relief(4, y - h * 0.018, 14, 120), '#4a6d8c');
    colline(
      q,
      w,
      y + 1,
      (x) => relief(7, y + h * 0.02, 20, 90)(x) - Math.max(0, 1 - Math.abs(x - w * 0.05) / (w * 0.3)) * h * 0.06,
      '#345777',
    );
    // le cap et son temple
    q.beginPath();
    q.moveTo(w * 1.01, y + h * 0.1);
    q.lineTo(w * 1.01, y - h * 0.115);
    q.lineTo(w * 0.56, y - h * 0.105);
    q.bezierCurveTo(w * 0.5, y - h * 0.09, w * 0.52, y - h * 0.03, w * 0.45, y - h * 0.02);
    q.bezierCurveTo(w * 0.44, y + h * 0.03, w * 0.38, y + h * 0.02, w * 0.36, y + h * 0.05);
    q.bezierCurveTo(w * 0.6, y + h * 0.075, w * 0.8, y + h * 0.07, w * 1.01, y + h * 0.1);
    q.fillStyle = degrade(q, y - h * 0.11, y + h * 0.08, [0, '#40586b'], [1, '#14283f']);
    q.fill();
    halo(q, w * 0.79, y - h * 0.16, w * 0.3, '#f2cd8f', 0.4);
    temple(q, w * 0.79, y - h * 0.11, Math.min(w * 0.38, h * 0.2), '#f0e2c6', '#6d6470');
    grain(q, w, h, 0.09);
  });
  etoiles(g, w, h * 0.42, 70, 8, t);
  reflets(g, 0, y + h * 0.05, w, h * 0.35, t, '#cfe0ea', 30, 7);
  g.save();
  g.globalAlpha = 0.6;
  reflets(g, w * 0.13, y + h * 0.05, w * 0.14, h * 0.3, t, '#f3efe2', 16, 2);
  g.restore();
  // un olivier au premier plan
  fond(
    g,
    'p-olivier',
    w,
    h * 0.3,
    (q) => {
      const H = h * 0.3;
      colline(q, w, H, relief(5, H * 0.93, 12, 100), '#0a1a30');
      q.strokeStyle = '#0a1a30';
      q.lineCap = 'round';
      q.lineWidth = 11;
      q.beginPath();
      q.moveTo(w * 0.1, H);
      q.bezierCurveTo(w * 0.16, H * 0.75, w * 0.04, H * 0.6, w * 0.12, H * 0.42);
      q.stroke();
      const r = rng(12);
      for (let i = 0; i < 190; i++) {
        const a = r() * 6.3,
          d = Math.sqrt(r()),
          x = w * 0.1 + Math.cos(a) * d * w * 0.21,
          yy = H * 0.3 + Math.sin(a) * d * H * 0.23;
        q.fillStyle = r() < 0.3 ? '#36566a' : '#122a42';
        q.beginPath();
        q.ellipse(x, yy, 7, 2.1, r() * 3, 0, 7);
        q.fill();
      }
    },
    0,
    h * 0.7,
  );
}
export function rome(g: G, w: number, h: number, t: number) {
  const y = h * 0.6;
  fond(g, 'p-rome', w, h, (q) => {
    ciel(q, w, h, [0, '#54394f'], [0.25, '#a4545a'], [0.45, '#e58d5f'], [0.6, '#f7ca86'], [1, '#f7ca86']);
    halo(q, w * 0.3, y - h * 0.03, w * 0.8, '#ffe6ab', 0.9);
    q.fillStyle = '#fff1cc';
    q.beginPath();
    q.arc(w * 0.3, y - h * 0.045, w * 0.07, 0, 7);
    q.fill();
    colline(q, w, h, relief(3, y - h * 0.02, 22, 130), '#d38c69');
    colline(q, w, h, relief(6, y + h * 0.01, 16, 110), '#b66a57');
    const sol = relief(11, y + h * 0.07, 14, 140);
    arches(q, -10, w + 20, y - h * 0.055, sol, Math.max(26, w * 0.092), '#8e4b46', '#743b40');
    colline(q, w, h, sol, '#6d3f41');
    colline(q, w, h, relief(14, h * 0.76, 18, 150), '#4a3239');
    cypres(q, w * 0.12, h * 0.79, h * 0.19, '#33303a');
    cypres(q, w * 0.19, h * 0.8, h * 0.145, '#3a343d');
    pin(q, w * 0.84, h * 0.83, h * 0.31, '#2a2b33', '#5d4540');
    colline(q, w, h, relief(17, h * 0.88, 18, 160), '#2c2830');
    // une voie dallée
    q.beginPath();
    q.moveTo(w * 0.36, h);
    q.quadraticCurveTo(w * 0.52, h * 0.88, w * 0.5, h * 0.79);
    q.lineTo(w * 0.518, h * 0.79);
    q.quadraticCurveTo(w * 0.62, h * 0.88, w * 0.62, h);
    q.fillStyle = degrade(q, h * 0.79, h, [0, '#9a6456'], [1, '#574347']);
    q.fill();
    grain(q, w, h, 0.1);
  });
  oiseaux(g, w * 0.52 + ((t * 5) % 90), h * 0.3, 6, t, 'rgba(70,35,45,.6)');
  for (let i = 0; i < 12; i++) {
    const x = (((i * 71 + t * (3 + (i % 4))) % (w + 20)) + w + 20) % (w + 20),
      yy = h * (0.55 + ((i * 37) % 35) / 100) + Math.sin(t * 0.7 + i) * 8;
    g.fillStyle = `rgba(255,226,170,${0.25 + 0.25 * Math.sin(t + i * 2)})`;
    g.beginPath();
    g.arc(x, yy, 1.5, 0, 7);
    g.fill();
  }
}
/** Voile sombre en bas ou en haut, pour qu'un texte reste lisible sur le décor. */
export function voile(g: G, w: number, h: number, c: string, haut = 0.35, bas = 0.5) {
  g.fillStyle = degrade(g, 0, h * haut, [0, rgba(c, 0.72)], [1, rgba(c, 0)]);
  g.fillRect(0, 0, w, h * haut);
  g.fillStyle = degrade(g, h * (1 - bas), h, [0, rgba(c, 0)], [1, rgba(c, 0.8)]);
  g.fillRect(0, h * (1 - bas), w, h * bas);
}
export const PAYSAGES: Record<string, (g: G, w: number, h: number, t: number) => void> = { egypte, grece, rome };
