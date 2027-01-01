/* Ce qu'on trouve au bord du Nil : palmiers, maisons, buttes, barques, jalon. */
import { hasard } from '../moteur/calcul.ts';
import { bloc, CL, numero, ovale, roche, Tas, tour, tube, type Forme } from '../moteur/formes.ts';
import { plus, type V3 } from '../moteur/maths.ts';

export const COUL = {
  ocre: '#D9A048',
  sable: '#E8C583',
  brique: '#B98A55',
  lin: '#F2EAD6',
  peau: '#8A5230',
  noir: '#2B2238',
  bleu: '#1F5FA8',
  vert: '#4E8C5A',
  rouge: '#E03A1E',
  terre: '#5A3B2E',
  granit: '#A8808A',
  levee: '#8A6A48',
  limon: '#5B4038',
  limonSec: '#3D2C33',
  eau: '#2A6BA8',
} as const;

/** Palmier : un tronc qui penche, des palmes pleines qui retombent, dentelées au bord. Elles n'ont pas de trait, seulement deux tons. */
export function palmier(T: Tas, x: number, y: number, z: number, h: number, g = 0, L = 3.1, n = 11) {
  const q = hasard(g + 50),
    ga = () => (q() + q() + q() - 1.5) * 0.9,
    pen = [ga() * 0.07 * h, ga() * 0.07 * h],
    P = [...Array(8)].map((_, t): V3 => [x + pen[0]! * (t / 7) ** 2, y + pen[1]! * (t / 7) ** 2, z + (h * t) / 7]);
  T.aj(
    tube(
      P,
      P.map((_, i) => 0.23 - 0.013 * i),
      7,
    ),
    '#8C6239',
    { id: numero() },
  );
  const s = P[7]!,
    V: V3[] = [],
    F: number[][] = [],
    E: number[] = [],
    K = 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + q() * 0.5,
      m = -0.25 + 1.05 * (((i * 7) % n) / n),
      l = L * (0.88 + 0.26 * q()),
      u: V3 = [Math.cos(a), Math.sin(a), 0],
      w: V3 = [-Math.sin(a), Math.cos(a), 0],
      pts = [...Array(K + 1)].map((_, k): V3 => {
        const t = k / K;
        return plus(plus(s, u, l * t * 0.98 * (1 - 0.12 * t * m)), [0, 0, 1], l * (m * t - (0.62 + 0.3 * m) * t * t));
      });
    for (let k = 1; k <= K; k++) {
      const t = k / K,
        e = 0.235 * L * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.1)) ** 0.75,
        o = pts[k - 1]!,
        b = pts[k]!,
        av = plus(b, o, -1);
      for (const d of [-1, 1]) {
        const j = V.length;
        // une dent : sa base tient toute la nervure, sa pointe file vers le bout de la palme
        V.push(o, k < K ? plus(b, av, 0.3) : b, plus(plus(plus(o, av, 1.15), w, d * e), [0, 0, 1], -0.34 * e));
        E.push(t * 220, t * 255, Math.min(255, t * 255 + 30));
        F.push([j, j + 1, j + 2]);
      }
    }
  }
  T.aj({ V, F }, '#5B8F4A', { id: numero(), cl: CL.plante, ext: (_, i) => [E[i]!, 0] });
}
/** Une touffe de papyrus : des tiges fines qui s'ouvrent en éventail. */
export function papyrus(T: Tas, x: number, y: number, z: number, n: number, g = 0) {
  const q = hasard(g + 210),
    V: V3[] = [],
    F: number[][] = [],
    E: number[] = [],
    aj = (a: V3, b: V3, c: V3, e: [number, number, number]) => {
      const j = V.length;
      V.push(a, b, c);
      E.push(...e);
      F.push([j, j + 1, j + 2]);
    };
  for (let i = 0; i < n; i++) {
    const a = q() * 6.28,
      r = 1.5 * Math.sqrt(q()),
      h = 3 + q() * 1.9,
      b: V3 = [x + r * Math.cos(a), y + 0.55 * r * Math.sin(a), z],
      s: V3 = [b[0] + (r * 0.35 + 0.1) * Math.cos(a), b[1] + 0.2 * r * Math.sin(a), z + h],
      w = 0.055;
    for (const [u, v] of [
      [w, 0],
      [0, w],
    ] as const) {
      aj([b[0] - u, b[1] - v, b[2]], [b[0] + u, b[1] + v, b[2]], [s[0] + u, s[1] + v, s[2]], [0, 0, 170]);
      aj([b[0] - u, b[1] - v, b[2]], [s[0] + u, s[1] + v, s[2]], [s[0] - u, s[1] - v, s[2]], [0, 170, 170]);
    }
    for (let k = 0; k < 11; k++) {
      const t = (k * 6.28) / 11 + q(),
        l = 0.62 + 0.25 * q(),
        m = 0.12 + 0.5 * ((k * 5) % 11) * 0.1;
      aj(
        s,
        [s[0] + l * Math.cos(t - 0.16), s[1] + l * Math.sin(t - 0.16), s[2] + m],
        [s[0] + l * Math.cos(t + 0.16), s[1] + l * Math.sin(t + 0.16), s[2] + m],
        [170, 220, 220],
      );
    }
  }
  T.aj({ V, F }, '#6FA046', { id: numero(), cl: CL.plante, ext: (_, i) => [E[i]!, 0] });
}
/** Maison de brique crue, toit plat, porte sombre. */
export function maison(T: Tas, x: number, y: number, z: number, l: number, p: number, h: number, a = 0, c: string = '#C99A62') {
  const id = numero(),
    f = (u: number, v: number): [number, number] => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
  T.aj(bloc(x, y, z, l, p, h, 0.1, a), c, { id });
  T.aj(bloc(x, y, z + h, l * 0.98, p * 0.98, 0.22, -0.02, a), c, { id });
  const id2 = numero(),
    d = f(-l * 0.12, -p / 2),
    w = f(l * 0.28, -p / 2);
  T.aj(bloc(d[0], d[1], z, 0.62, 0.16, 1.25, 0.03, a), '#3A2740', { id: id2 });
  T.aj(bloc(w[0], w[1], z + h * 0.58, 0.34, 0.14, 0.3, 0, a), '#3A2740', { id: id2 });
}
export const butte = (x: number, y: number, z: number, r: number, h: number): Forme =>
  tour(
    [
      [r * 1.28, 0],
      [r * 1.12, h * 0.55],
      [r, h],
      [0.05, h + 0.05],
    ],
    22,
    x,
    y,
    z,
  );
/** Barque de roseaux et de bois, posée à l'origine, l'avant vers +x : deux pointes relevées, des bancs, un bordage. `cr` : largeur, en part de la longueur. */
export function barque(T: Tas, L = 7, voile = false, cr = 0.1, c = '#B8863F') {
  const N = 25,
    K = 9,
    id = numero(),
    dehors: V3[] = [],
    dedans: V3[] = [],
    F: number[][] = [],
    G: number[][] = [];
  const at = (t: number) => ({
    l: L * cr * (1 - Math.abs(t) ** 2.6) + 0.06,
    b: L * 0.02 + L * 0.13 * Math.abs(t) ** 3.4,
    h: L * 0.055 * (1 - 0.35 * Math.abs(t)),
  });
  for (let i = 0; i < N; i++) {
    const t = (i / (N - 1)) * 2 - 1,
      { l, b, h } = at(t);
    for (let k = 0; k < K; k++) {
      const a = (Math.PI * k) / (K - 1),
        x = (t * L) / 2;
      dehors.push([x, -l * Math.cos(a), b + h * 0.75 - h * 1.5 * Math.sin(a)]);
      dedans.push([x, -l * 0.82 * Math.cos(a), b + h * 0.75 - h * 1.0 * Math.sin(a) ** 0.8]);
    }
  }
  for (let i = 0; i < N - 1; i++)
    for (let k = 0; k < K - 1; k++) {
      F.push([i * K + k, i * K + k + 1, (i + 1) * K + k + 1, (i + 1) * K + k]);
      G.push([i * K + k, (i + 1) * K + k, (i + 1) * K + k + 1, i * K + k + 1]);
    }
  T.aj({ V: dehors, F }, c, { id, lisse: true });
  T.aj({ V: dedans, F: G }, '#8E5F2E', { id: numero(), lisse: true });
  // plats-bords : deux boudins clairs, ligaturés
  for (const s of [-1, 1]) {
    const P = [...Array(N)].map((_, i): V3 => {
      const t = (i / (N - 1)) * 2 - 1,
        { l, b, h } = at(t);
      return [(t * L) / 2, s * l * 0.94, b + h * 0.78];
    });
    T.aj(
      tube(
        P,
        P.map((_, i) => L * 0.0085 * (1 - 0.4 * Math.abs((i / (N - 1)) * 2 - 1))),
        7,
      ),
      '#D9AE62',
      { id: numero() },
    );
  }
  for (const t of [-0.52, -0.18, 0.18, 0.52]) {
    const { l, b, h } = at(t);
    T.aj(bloc((t * L) / 2, 0, b + h * 0.35, L * 0.03, l * 1.75, h * 0.16), '#C7954C', { id: numero() });
  }
  for (const s of [-1, 1]) {
    const { b, h } = at(s * 0.97);
    T.aj(
      tube(
        [
          [s * L * 0.485, 0, b + h * 0.5],
          [s * L * 0.505, 0, b + h * 1.5],
          [s * L * 0.49, 0, b + h * 2.5],
        ],
        [L * 0.012, L * 0.011, L * 0.016],
        8,
      ),
      '#1F5FA8',
      { id: numero() },
    );
  }
  if (!voile) return;
  const mh = L * 0.75,
    n = 8,
    W: V3[] = [],
    Q: number[][] = [],
    lv = L * 0.62,
    hv = L * 0.58;
  T.aj(
    tube(
      [
        [L * 0.06, 0, 0.2],
        [L * 0.06, 0, mh],
      ],
      0.07,
      8,
    ),
    '#7A5230',
    { id: numero() },
  );
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) W.push([L * 0.06 + 0.07 + 0.55 * Math.sin((Math.PI * j) / n), -lv / 2 + (lv * i) / n, mh - 0.3 - (hv * j) / n]);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) Q.push([j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i]);
  T.aj({ V: W, F: Q }, COUL.lin, { id: numero(), lisse: true });
}
/** Le jalon rouge, planté à l'origine. Le fanion ondule : on le refait à chaque image. */
export function jalon(T: Tas, h: number, g: number, t: number, vent = 1, r = 0.045) {
  T.aj(
    tube(
      [
        [0, 0, -0.3],
        [0, 0, h],
      ],
      (r * g) / 2,
      9,
    ),
    COUL.rouge,
  );
  T.aj(
    tour(
      [
        [r * g * 0.9, 0],
        [r * g * 0.9, 0.1 * g],
        [0.001, 0.22 * g],
      ],
      9,
      0,
      0,
      h,
    ),
    COUL.rouge,
  );
  const V: V3[] = [],
    F: number[][] = [],
    n = 13,
    L = 0.55 * g,
    H = 0.21 * g;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1),
      o = 0.1 * g * Math.sin(u * 7.5 - t * 6) * u ** 0.7,
      b = 0.05 * g * Math.sin(u * 7.5 - t * 6 + 0.6) * u;
    V.push([vent * u * L, o, h - 0.06 - 0.06 * u + b], [vent * u * L, o * 0.8, h - 0.06 - H * (1 - 0.72 * u) - 0.06 * u + b]);
  }
  for (let i = 0; i < n - 1; i++) F.push([2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1]);
  T.aj({ V, F }, COUL.rouge);
}
/** L'écume autour d'un contour : un ruban posé sur l'eau, du mur vers le large. */
export function ruban(T: Tas, P: [number, number][], dedans: number, dehors: number, ferme = true) {
  const n = P.length,
    V: V3[] = [],
    F: number[][] = [],
    N = P.map(([x, y], i): [number, number] => {
      const a = P[ferme ? (i + n - 1) % n : Math.max(0, i - 1)]!,
        b = P[ferme ? (i + 1) % n : Math.min(n - 1, i + 1)]!,
        u = (p: [number, number], q: [number, number]): [number, number] => {
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          return [(q[1] - p[1]) / d, -(q[0] - p[0]) / d];
        },
        s = ferme || i ? u(a, [x, y]) : u([x, y], b),
        t = ferme || i < n - 1 ? u([x, y], b) : s,
        m = [s[0] + t[0], s[1] + t[1]] as const,
        k = 2 / Math.max(0.6, m[0] ** 2 + m[1] ** 2);
      return [m[0] * k, m[1] * k];
    });
  P.forEach(([x, y], i) => V.push([x - N[i]![0] * dedans, y - N[i]![1] * dedans, 0], [x + N[i]![0] * dehors, y + N[i]![1] * dehors, 0]));
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const j = (i + 1) % n;
    F.push([2 * i, 2 * i + 1, 2 * j + 1, 2 * j]);
  }
  T.aj({ V, F }, '#FFFFFF', { cl: CL.ecume, ext: (_, i) => [i % 2 ? 255 : 0, 0] });
}
export const rond = (x: number, y: number, r: number, n = 12): [number, number][] =>
  [...Array(n)].map((_, i) => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)]);

export const jarre = (x: number, y: number, z: number, e: number): Forme =>
  tour(
    [
      [0.2 * e, 0],
      [0.4 * e, 0.28 * e],
      [0.43 * e, 0.6 * e],
      [0.22 * e, 0.96 * e],
      [0.27 * e, 1.08 * e],
    ],
    14,
    x,
    y,
    z,
  );
export const panier = (x: number, y: number, z: number, e = 1): Forme =>
  tour(
    [
      [0.42 * e, 0],
      [0.56 * e, 0.3 * e],
      [0.52 * e, 0.44 * e],
    ],
    14,
    x,
    y,
    z,
  );
export const rocher = (T: Tas, x: number, y: number, z: number, r: number, c: string = COUL.granit, ap = 0.7, g = 0) =>
  T.aj(roche(x, y, z, r, ap, g), c, { id: numero() });
export { ovale };
