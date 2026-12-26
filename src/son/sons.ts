/* Les bruits du jeu, calculés sur l'appareil. Aucun enregistrement. Chaque recette remplit un tampon : pierre, émail, cloches, souffle, voix. */
import { hasard } from '../moteur/calcul.ts';

const R = hasard(11);
type X = Float32Array;
type Mode = readonly [hz: number, force: number, duree: number];
const TAU = Math.PI * 2;
/** Un corps frappé : des modes qui s'éteignent et un claquement. */
function choc(x: X, sr: number, modes: readonly Mode[], bruit = 0.5, db = 0.008, lp = 1, t0 = 0) {
  const o = Math.floor(t0 * sr);
  for (const [hz, a, d] of modes) {
    const w = (TAU * hz) / sr,
      k = Math.exp(-1 / (d * sr)),
      p = R() * 0.6;
    let e = a;
    for (let i = o; i < x.length && e > 1e-4; i++) {
      x[i] += Math.sin(w * (i - o) + p) * e * Math.min(1, (i - o) / 20);
      e *= k;
    }
  }
  let y = 0;
  for (let i = o; i < x.length; i++) {
    const e = Math.exp(-(i - o) / sr / db);
    if (e < 1e-3) break;
    y += ((R() * 2 - 1) * bruit * e - y) * lp;
    x[i] += y;
  }
}
/** Une hauteur qui glisse. f(t) en hertz, g(t) force ; forme : 0 ronde, 1 cuivrée. */
function glisse(x: X, sr: number, f: (t: number) => number, g: (t: number) => number, forme = 0, t0 = 0, d = 9) {
  let p = 0;
  const o = Math.floor(t0 * sr),
    n = Math.min(x.length, o + Math.floor(d * sr));
  for (let i = o; i < n; i++) {
    const t = (i - o) / sr;
    p += f(t) / sr;
    const q = p % 1,
      s = Math.sin(TAU * p);
    x[i] += (forme ? s * (1 - forme) + (2 * q - 1) * forme : s) * g(t);
  }
}
/** Du souffle passé dans un filtre qui bouge. */
function air(x: X, sr: number, f: (t: number) => number, g: (t: number) => number, q = 1.2, t0 = 0) {
  let b = 0,
    l = 0;
  for (let i = Math.floor(t0 * sr); i < x.length; i++) {
    const t = i / sr - t0,
      w = Math.min(1.2, 2 * Math.sin((Math.PI * Math.min(f(t), sr * 0.16)) / sr)),
      h = R() * 2 - 1 - l - b / q;
    b += w * h;
    l += w * b;
    x[i] += b * g(t);
  }
}
/** Des formants : une voix. */
function voix(x: X, sr: number, F: readonly (readonly [number, number])[]) {
  const y = x.slice();
  x.fill(0);
  for (const [f, r] of F) {
    const c = 2 * r * Math.cos((TAU * f) / sr),
      g = (1 - r) * 6;
    let a = 0,
      b = 0;
    for (let i = 0; i < y.length; i++) {
      const v = y[i] * g + c * a - r * r * b;
      b = a;
      a = v;
      x[i] += v;
    }
  }
}
const exp = (d: number) => (t: number) => Math.exp(-t / d);
const cloche = (hz: number, a = 1, d = 0.5): Mode[] => [
  [hz, a, d],
  [hz * 2.01, a * 0.45, d * 0.6],
  [hz * 3.02, a * 0.22, d * 0.35],
  [hz * 5.4, a * 0.12, d * 0.15],
];
const eclats = (x: X, sr: number, n: number, f0: number, f1: number, d: number, a = 0.6) => {
  for (let i = 0; i < n; i++)
    choc(x, sr, [[f0 + R() * (f1 - f0), a * (0.4 + R() * 0.6), 0.02 + R() * 0.05]], 0.25 * a, 0.002, 1, R() ** 1.6 * d);
};
/** Durée, force d'écoute, recette. */
export const RECETTES: Record<string, readonly [number, number, (x: X, sr: number) => void]> = {
  // ---- frapper
  jet: [
    0.12,
    0.3,
    (x, sr) =>
      air(
        x,
        sr,
        (t) => 900 + t * 16000,
        (t) => Math.sin(Math.PI * Math.min(1, t / 0.11)),
        1.6,
      ),
  ],
  fauche: [
    0.26,
    0.55,
    (x, sr) =>
      air(
        x,
        sr,
        (t) => 380 + 2600 * Math.sin(Math.PI * Math.min(1, t / 0.24)),
        (t) => Math.sin(Math.PI * Math.min(1, t / 0.25)) ** 2,
        1.5,
      ),
  ],
  lobe: [
    0.2,
    0.4,
    (x, sr) => {
      air(
        x,
        sr,
        (t) => 500 + t * 5000,
        (t) => Math.sin(Math.PI * Math.min(1, t / 0.18)) * 0.8,
        1.4,
      );
      glisse(
        x,
        sr,
        (t) => 210 + t * 900,
        (t) => 0.5 * exp(0.05)(t),
      );
    },
  ],
  touche: [
    0.16,
    0.55,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 90 + 210 * exp(0.018)(t),
        (t) => exp(0.035)(t),
      );
      choc(
        x,
        sr,
        [
          [1250, 0.3, 0.012],
          [2350, 0.22, 0.01],
        ],
        0.7,
        0.004,
      );
    },
  ],
  casse: [
    0.5,
    0.75,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 130 + 240 * exp(0.02)(t),
        (t) => 0.8 * exp(0.045)(t),
      );
      choc(x, sr, [], 0.9, 0.018, 0.7);
      eclats(x, sr, 14, 1500, 6200, 0.26);
    },
  ],
  cassegros: [
    0.8,
    0.95,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 60 + 190 * exp(0.035)(t),
        (t) => 1.2 * exp(0.1)(t),
      );
      choc(x, sr, [], 1, 0.05, 0.4);
      eclats(x, sr, 26, 900, 5200, 0.45, 0.7);
    },
  ],
  pierre: [
    0.2,
    0.55,
    (x, sr) =>
      choc(
        x,
        sr,
        [
          [640, 0.8, 0.035],
          [1580, 0.5, 0.028],
          [2870, 0.3, 0.02],
          [210, 0.6, 0.04],
        ],
        0.7,
        0.004,
      ),
  ],
  geanttouche: [
    0.24,
    0.6,
    (x, sr) =>
      choc(
        x,
        sr,
        [
          [180, 1, 0.06],
          [420, 0.7, 0.05],
          [1190, 0.4, 0.035],
          [2600, 0.2, 0.02],
        ],
        0.7,
        0.006,
      ),
  ],
  pain: [
    0.36,
    0.7,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 70 + 230 * exp(0.03)(t),
        (t) => exp(0.07)(t),
      );
      choc(x, sr, [], 0.9, 0.05, 0.25);
      eclats(x, sr, 10, 400, 1800, 0.12, 0.4);
    },
  ],
  onde: [
    1.3,
    1.15,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 42 + 210 * exp(0.045)(t),
        (t) => 1.5 * exp(0.2)(t),
      );
      choc(x, sr, [], 1, 0.12, 0.22);
      eclats(x, sr, 26, 1400, 6000, 0.7, 0.4);
      [587, 740, 880, 1175].forEach((f, i) => choc(x, sr, cloche(f, 0.32, 0.4), 0, 0.001, 1, 0.05 + i * 0.05));
    },
  ],
  coup: [
    0.6,
    0.8,
    (x, sr) => {
      air(
        x,
        sr,
        (t) => 260 + 3400 * (t / 0.5) ** 2,
        (t) => Math.min(1, t * 6) * Math.max(0, 1 - t / 0.55),
        2,
      );
      glisse(
        x,
        sr,
        (t) => 220 + 700 * t,
        (t) => 0.35 * Math.min(1, t * 10) * Math.max(0, 1 - t / 0.5),
        0.5,
      );
    },
  ],
  choc: [
    0.6,
    1,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 48 + 150 * exp(0.03)(t),
        (t) => 1.3 * exp(0.11)(t),
      );
      choc(
        x,
        sr,
        [
          [320, 0.5, 0.05],
          [870, 0.35, 0.04],
        ],
        1,
        0.03,
        0.4,
      );
    },
  ],
  // ---- subir
  aie: [
    0.24,
    0.75,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 330 - 420 * t,
        (t) => Math.min(1, t * 60) * Math.max(0, 1 - t / 0.2),
        0.8,
      );
      voix(x, sr, [
        [760, 0.985],
        [1250, 0.98],
        [2600, 0.97],
      ]);
      choc(x, sr, [[140, 0.5, 0.05]], 0.3, 0.01, 0.4);
    },
  ],
  petrifie: [
    1.1,
    0.9,
    (x, sr) => {
      for (let i = 0; i < 9; i++) choc(x, sr, cloche(1760 * 2 ** (-i / 6), 0.35, 0.12), 0.2, 0.002, 1, i * 0.055);
      choc(
        x,
        sr,
        [
          [130, 1, 0.16],
          [260, 0.6, 0.1],
        ],
        0.9,
        0.09,
        0.25,
        0.42,
      );
      eclats(x, sr, 10, 500, 2200, 0.5, 0.4);
    },
  ],
  // ---- les Ternes
  toc: [
    0.09,
    0.5,
    (x, sr) =>
      choc(
        x,
        sr,
        [
          [290, 0.9, 0.018],
          [760, 0.6, 0.014],
          [1700, 0.25, 0.009],
        ],
        0.5,
        0.003,
      ),
  ],
  nait: [
    0.5,
    0.6,
    (x, sr) => {
      choc(x, sr, [[95, 0.9, 0.12]], 0.8, 0.14, 0.12);
      eclats(x, sr, 9, 300, 1300, 0.3, 0.5);
    },
  ],
  vise: [
    0.34,
    0.5,
    (x, sr) =>
      glisse(
        x,
        sr,
        (t) => (t < 0.15 ? 520 : 780),
        (t) => (t % 0.17 < 0.13 ? 0.7 : 0),
        0.35,
      ),
  ],
  charge: [
    0.6,
    0.8,
    (x, sr) => {
      air(
        x,
        sr,
        (t) => 300 + 900 * t,
        (t) => Math.min(1, t * 9) * Math.max(0, 1 - t / 0.58),
        1.1,
      );
      glisse(
        x,
        sr,
        (t) => 120 - 40 * t,
        (t) => 0.6 * Math.max(0, 1 - t / 0.5),
        0.9,
      );
    },
  ],
  crache: [
    0.26,
    0.7,
    (x, sr) => {
      air(
        x,
        sr,
        (t) => 1500 * exp(0.06)(t) + 180,
        (t) => exp(0.06)(t),
        1.4,
      );
      glisse(
        x,
        sr,
        (t) => 130 + 320 * exp(0.03)(t),
        (t) => 0.8 * exp(0.05)(t),
      );
    },
  ],
  tombe: [
    0.4,
    0.75,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 55 + 170 * exp(0.03)(t),
        (t) => exp(0.08)(t),
      );
      choc(x, sr, [], 0.8, 0.06, 0.2);
      eclats(x, sr, 7, 300, 1500, 0.12, 0.5);
    },
  ],
  souffle: [
    0.9,
    0.55,
    (x, sr) => {
      air(
        x,
        sr,
        (t) => 900 * exp(0.3)(t) + 120,
        (t) => Math.min(1, t * 8) * Math.max(0, 1 - t / 0.85),
        2.2,
      );
      glisse(
        x,
        sr,
        (t) => 92 - 30 * t,
        (t) => 0.5 * Math.max(0, 1 - t / 0.8),
        0.4,
      );
    },
  ],
  eveil: [
    1.2,
    0.8,
    (x, sr) => {
      glisse(
        x,
        sr,
        () => 73.4,
        (t) => 0.7 * Math.min(1, t * 5) * Math.max(0, 1 - t / 1.1),
        0.8,
      );
      glisse(
        x,
        sr,
        () => 77.8,
        (t) => 0.7 * Math.min(1, t * 5) * Math.max(0, 1 - t / 1.1),
        0.8,
      );
      voix(x, sr, [
        [220, 0.99],
        [520, 0.985],
        [900, 0.97],
      ]);
    },
  ],
  stele: [
    1.7,
    1.2,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 36 + 200 * exp(0.06)(t),
        (t) => 1.6 * exp(0.28)(t),
      );
      choc(x, sr, [], 1.1, 0.16, 0.25);
      eclats(x, sr, 46, 700, 6500, 0.9, 0.6);
      [440, 554, 659, 880, 1109, 1319].forEach((f, i) =>
        choc(x, sr, cloche(f, 0.34, 0.5), 0, 0.001, 1, 0.12 + i * 0.07),
      );
    },
  ],
  // ---- les géants
  barrit: [
    1.5,
    1,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => (260 + 420 * Math.min(1, t * 3.2) - 190 * Math.max(0, t - 0.85)) * (1 + 0.035 * Math.sin(t * 46)),
        (t) => Math.min(1, t * 14) * Math.max(0, 1 - t / 1.4) ** 0.6,
        1,
      );
      air(
        x,
        sr,
        () => 2200,
        (t) => 0.3 * Math.min(1, t * 10) * Math.max(0, 1 - t / 1.3),
        1,
      );
      voix(x, sr, [
        [820, 0.98],
        [1500, 0.978],
        [2900, 0.97],
      ]);
    },
  ],
  hurle: [
    1.5,
    1,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 95 + 60 * Math.sin(Math.min(1, t) * Math.PI) + 6 * Math.sin(t * 31),
        (t) => Math.min(1, t * 10) * Math.max(0, 1 - t / 1.45) * (0.65 + 0.35 * Math.sin(t * 190)),
        1,
      );
      air(
        x,
        sr,
        () => 700,
        (t) => 0.35 * Math.max(0, 1 - t / 1.3),
        1,
      );
      voix(x, sr, [
        [420, 0.985],
        [1050, 0.98],
        [2100, 0.97],
      ]);
    },
  ],
  grogne: [
    0.5,
    0.7,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 78 + 30 * t,
        (t) => Math.max(0, 1 - t / 0.5) * (0.6 + 0.4 * Math.sin(t * 210)),
        1,
      );
      voix(x, sr, [
        [380, 0.985],
        [900, 0.98],
        [1700, 0.97],
      ]);
    },
  ],
  aboie: [
    0.3,
    1.1,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 260 * exp(0.16)(t) + 70,
        (t) => Math.min(1, t * 90) * Math.max(0, 1 - t / 0.22) ** 1.4,
        1,
      );
      air(
        x,
        sr,
        () => 1300,
        (t) => 0.7 * exp(0.05)(t),
        1.1,
      );
      voix(x, sr, [
        [620, 0.975],
        [1180, 0.97],
        [2400, 0.96],
      ]);
    },
  ],
  inspire: [
    0.7,
    0.6,
    (x, sr) =>
      air(
        x,
        sr,
        (t) => 260 + 1900 * (t / 0.7) ** 2,
        (t) => (t / 0.7) ** 1.2 * Math.min(1, (0.7 - t) * 12),
        2,
      ),
  ],
  ecrase: [
    1,
    1.25,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 32 + 120 * exp(0.05)(t),
        (t) => 1.7 * exp(0.22)(t),
      );
      choc(x, sr, [], 1.2, 0.14, 0.2);
      eclats(x, sr, 18, 250, 1900, 0.5, 0.6);
    },
  ],
  pas: [
    0.4,
    0.8,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 38 + 70 * exp(0.03)(t),
        (t) => 1.2 * exp(0.09)(t),
      );
      choc(x, sr, [], 0.5, 0.05, 0.12);
    },
  ],
  // ---- la couleur
  tesselle: [
    0.4,
    0.34,
    (x, sr) =>
      choc(
        x,
        sr,
        [
          [880, 0.8, 0.09],
          [2640, 0.35, 0.045],
          [4750, 0.14, 0.02],
        ],
        0.25,
        0.002,
      ),
  ],
  ramasse: [
    0.3,
    0.4,
    (x, sr) => {
      choc(x, sr, cloche(1568, 0.6, 0.07), 0.2, 0.002);
      choc(x, sr, cloche(2349, 0.6, 0.11), 0, 0.002, 1, 0.045);
    },
  ],
  reveil: [
    1.1,
    0.8,
    (x, sr) => {
      [440, 554.4, 659.3, 880].forEach((f, i) => choc(x, sr, cloche(f, 0.6, 0.35), 0.15, 0.003, 1, i * 0.075));
      eclats(x, sr, 10, 2000, 6000, 0.4, 0.25);
    },
  ],
  deferle: [
    3,
    0.9,
    (x, sr) => {
      const g = [0, 1, 4, 5, 7, 8, 10, 12];
      for (let i = 0; i < 46; i++)
        choc(
          x,
          sr,
          cloche(293.7 * 2 ** ((g[i % 8] + 12 * Math.floor(i / 16)) / 12), 0.26, 0.3),
          0.1,
          0.002,
          1,
          (i / 46) ** 0.8 * 2.1,
        );
      air(
        x,
        sr,
        (t) => 300 + 1500 * Math.sin(Math.min(1, t / 2.6) * Math.PI),
        (t) => 0.55 * Math.sin(Math.min(1, t / 2.8) * Math.PI) ** 1.5,
        0.9,
      );
    },
  ],
  atterrit: [
    0.7,
    1,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 50 + 230 * exp(0.03)(t),
        (t) => 1.3 * exp(0.1)(t),
      );
      choc(x, sr, [], 0.8, 0.06, 0.3);
      [587, 880].forEach((f, i) => choc(x, sr, cloche(f, 0.3, 0.3), 0, 0.001, 1, 0.04 + i * 0.07));
    },
  ],
  // ---- objets
  amphore: [
    0.6,
    0.85,
    (x, sr) => {
      choc(
        x,
        sr,
        [
          [310, 0.9, 0.05],
          [720, 0.7, 0.045],
          [1460, 0.5, 0.04],
        ],
        1,
        0.012,
        0.8,
      );
      eclats(x, sr, 20, 900, 4200, 0.34, 0.7);
    },
  ],
  caisse: [
    0.5,
    0.85,
    (x, sr) => {
      for (const t of [0, 0.03, 0.07, 0.12])
        choc(
          x,
          sr,
          [
            [170 + R() * 120, 0.9, 0.05],
            [430 + R() * 200, 0.6, 0.035],
            [980 + R() * 500, 0.3, 0.02],
          ],
          0.7,
          0.006,
          1,
          t,
        );
    },
  ],
  cran: [
    0.12,
    0.6,
    (x, sr) =>
      choc(
        x,
        sr,
        [
          [520, 0.7, 0.02],
          [1430, 0.5, 0.016],
          [2600, 0.3, 0.012],
        ],
        0.6,
        0.003,
      ),
  ],
  grille: [
    1.5,
    0.9,
    (x, sr) => {
      for (let i = 0; i < 22; i++)
        choc(
          x,
          sr,
          [
            [900 + R() * 1500, 0.4, 0.03],
            [240 + R() * 80, 0.6, 0.04],
          ],
          0.35,
          0.004,
          1,
          0.05 + i * 0.05 + R() * 0.02,
        );
      glisse(
        x,
        sr,
        (t) => 62 + 10 * t,
        (t) => 0.5 * Math.sin(Math.min(1, t / 1.3) * Math.PI),
        0.9,
      );
      choc(x, sr, [[70, 1.4, 0.18]], 0.9, 0.05, 0.3, 1.18);
    },
  ],
  mange: [
    0.7,
    0.75,
    (x, sr) => {
      for (const t of [0, 0.09, 0.17]) choc(x, sr, [[380, 0.3, 0.02]], 0.9, 0.022, 0.35, t);
      [523, 659, 784].forEach((f, i) => choc(x, sr, cloche(f, 0.35, 0.3), 0, 0.001, 1, 0.16 + i * 0.05));
    },
  ],
  tambour: [
    0.5,
    0.9,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 92 + 90 * exp(0.02)(t),
        (t) => 1.1 * exp(0.13)(t),
      );
      choc(x, sr, [], 0.4, 0.01, 0.4);
    },
  ],
  pret: [
    0.8,
    0.8,
    (x, sr) => [659.3, 987.8, 1318.5].forEach((f, i) => choc(x, sr, cloche(f, 0.6, 0.4), 0.1, 0.002, 1, i * 0.08)),
  ],
  don: [
    1.4,
    0.8,
    (x, sr) => {
      [293.7, 370, 440, 587.3, 740, 880, 1174.7].forEach((f, i) =>
        choc(x, sr, cloche(f, 0.42, 0.5), 0.1, 0.002, 1, i * 0.055),
      );
      air(
        x,
        sr,
        (t) => 1000 + 5000 * t,
        (t) => 0.25 * Math.sin(Math.min(1, t / 0.7) * Math.PI),
        1.5,
      );
    },
  ],
  // ---- interface
  bouton: [
    0.16,
    0.6,
    (x, sr) =>
      choc(
        x,
        sr,
        [
          [740, 0.8, 0.03],
          [1480, 0.5, 0.025],
          [2960, 0.2, 0.015],
        ],
        0.4,
        0.003,
      ),
  ],
  non: [
    0.28,
    0.5,
    (x, sr) =>
      glisse(
        x,
        sr,
        (t) => (t < 0.12 ? 196 : 165),
        (t) => (t % 0.13 < 0.1 ? 0.6 : 0),
        0.4,
      ),
  ],
  compte: [0.06, 0.3, (x, sr) => choc(x, sr, [[2093, 0.6, 0.014]], 0.3, 0.001)],
  etoile0: [0.9, 0.8, (x, sr) => etoile(x, sr, 659.3)],
  etoile1: [0.9, 0.85, (x, sr) => etoile(x, sr, 784)],
  etoile2: [
    1.4,
    0.95,
    (x, sr) => {
      etoile(x, sr, 987.8);
      choc(x, sr, cloche(1318.5, 0.5, 0.6), 0, 0.001, 1, 0.12);
    },
  ],
  // ---- instruments
  doum: [
    0.5,
    1,
    (x, sr) => {
      glisse(
        x,
        sr,
        (t) => 74 + 70 * exp(0.018)(t),
        (t) => 1.1 * exp(0.12)(t),
      );
      choc(x, sr, [], 0.3, 0.006, 0.4);
    },
  ],
  tak: [
    0.14,
    0.7,
    (x, sr) =>
      choc(
        x,
        sr,
        [
          [640, 0.7, 0.02],
          [1730, 0.7, 0.018],
          [3150, 0.5, 0.012],
        ],
        0.7,
        0.004,
      ),
  ],
  riq: [
    0.12,
    0.35,
    (x, sr) => {
      for (const f of [5200, 6700, 7900, 9100]) choc(x, sr, [[f, 0.4, 0.022]], 0.25, 0.006);
    },
  ],
  corde: [2.4, 0.8, (x, sr) => corde(x, sr, 146.83, 0.9965)],
  basse: [1.4, 0.95, (x, sr) => corde(x, sr, 73.42, 0.993)],
};
const etoile = (x: X, sr: number, f: number) => {
  choc(x, sr, cloche(f, 0.8, 0.45), 0.3, 0.003);
  choc(x, sr, cloche(f * 1.5, 0.4, 0.35), 0, 0.001, 1, 0.05);
  eclats(x, sr, 7, 3000, 7000, 0.3, 0.2);
};
/** Une corde pincée : un petit retard qui se referme sur lui-même. */
function corde(x: X, sr: number, hz: number, tenue: number) {
  const n = Math.round(sr / hz),
    l = Float32Array.from({ length: n }, () => R() * 2 - 1);
  let q = 0;
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) l[i] = q += (l[i] - q) * 0.42;
  // le plectre près du chevalet
  const p = Math.round(n * 0.14),
    m = l.slice();
  for (let i = 0; i < n; i++) l[i] = m[i] - m[(i + p) % n] * 0.9;
  for (let i = 0; i < x.length; i++) {
    const j = i % n;
    x[i] = l[j];
    l[j] = (l[j] * 0.52 + l[(j + 1) % n] * 0.48) * tenue;
  }
}
