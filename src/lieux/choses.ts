/* Ce qu'on trouve au bord du Nil : palmiers, maisons, buttes, barques, jalon. */
import { hasard } from '../moteur/calcul.ts';
import { bloc, CL, numero, ovale, roche, Tas, tour, tube, type Forme } from '../moteur/formes.ts';
import { fois, plus, type V3 } from '../moteur/maths.ts';

export const COUL = {
  ocre: '#D9A048', sable: '#E8C583', brique: '#B98A55', lin: '#F2EAD6', peau: '#8A5230', noir: '#2B2238', bleu: '#1F5FA8', vert: '#4E8C5A',
  rouge: '#E03A1E', terre: '#5A3B2E', granit: '#A8808A', levee: '#8A6A48', limon: '#5B4038', limonSec: '#3D2C33', eau: '#2A6BA8',
} as const;

/** Palmier : un tronc qui penche, treize palmes qui retombent. Les palmes n'ont pas de trait, seulement deux tons. */
export function palmier(T: Tas, x: number, y: number, z: number, h: number, g = 0, L = 3.1, n = 13) {
  const q = hasard(g + 50),
    ga = () => (q() + q() + q() - 1.5) * 0.9,
    pen = [ga() * 0.07 * h, ga() * 0.07 * h],
    P = [...Array(8)].map((_, t): V3 => [x + pen[0]! * (t / 7) ** 2, y + pen[1]! * (t / 7) ** 2, z + (h * t) / 7]);
  T.aj(tube(P, P.map((_, i) => 0.21 - 0.013 * i), 7), '#8C6239', { id: numero() });
  const s = P[7]!,
    V: V3[] = [],
    F: number[][] = [],
    id = numero(),
    E: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + q() * 0.5,
      m = -0.25 + 1.05 * (((i * 7) % n) / n),
      l = L * (0.85 + 0.3 * q()),
      K = 11,
      u: V3 = [Math.cos(a), Math.sin(a), 0],
      w: V3 = [-Math.sin(a), Math.cos(a), 0],
      pts: V3[] = [];
    for (let k = 0; k <= K; k++) {
      const t = k / K;
      pts.push(plus(plus(s, u, l * t * 0.98 * (1 - 0.12 * t * m)), [0, 0, 1], l * (m * t - (0.62 + 0.3 * m) * t * t)));
    }
    for (let k = 1; k <= K; k++) {
      const t = k / K,
        e = 0.46 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.12)) ** 0.7,
        av = fois(plus(pts[k]!, pts[k - 1]!, -1), 1.15);
      for (const d of [-1, 1]) {
        const o = pts[k - 1]!,
          b = plus(o, av, 0.62),
          f = plus(plus(plus(o, av), w, d * e * 0.95), [0, 0, 1], -0.3 * e),
          j = V.length;
        V.push(o, b, f);
        E.push(t * 255, t * 255, Math.min(255, t * 255 + 40));
        F.push([j, j + 1, j + 2]);
      }
    }
  }
  T.aj({ V, F }, '#5B8F4A', { id, cl: CL.plante, ext: (_, i) => [E[i]!, 0] });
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
  tour([[r * 1.28, 0], [r * 1.12, h * 0.55], [r, h], [0.05, h + 0.05]], 22, x, y, z);
/** Barque à la proue relevée, posée à l'origine, l'avant vers +x. */
export function barque(T: Tas, L = 7, voile = false, c = '#B07A3E') {
  const V: V3[] = [],
    F: number[][] = [],
    N = 17,
    K = 9,
    id = numero();
  for (let i = 0; i < N; i++) {
    const t = (i / (N - 1)) * 2 - 1,
      lar = L * 0.14 * (1 - Math.abs(t) ** 2.4) + 0.05,
      bas = 0.02 + L * 0.155 * Math.abs(t) ** 3.1 + 0.05 * L * Math.max(0, t - 0.7),
      h = L * 0.075 * (1 - 0.3 * Math.abs(t));
    for (let k = 0; k < K; k++) {
      const a = (Math.PI * k) / (K - 1);
      V.push([(t * L) / 2, -lar * Math.cos(a), bas - 0.25 * h + h * (1 - Math.sin(a)) * 1.25]);
    }
  }
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < K - 1; k++) F.push([i * K + k, i * K + k + 1, (i + 1) * K + k + 1, (i + 1) * K + k]);
  T.aj({ V, F }, c, { id, lisse: true });
  const pont: number[][] = [];
  for (let i = 0; i < N - 1; i++) pont.push([i * K, (i + 1) * K, (i + 1) * K + K - 1, i * K + K - 1]);
  T.aj({ V: V.map(([x, y, z]): V3 => [x, y, z - 0.1]), F: pont }, '#8C5E30', { id });
  if (!voile) return;
  const mh = L * 0.75;
  T.aj(tube([[L * 0.06, 0, 0.2], [L * 0.06, 0, mh]], 0.07, 8), '#7A5230', { id: numero() });
  const n = 8,
    W: V3[] = [],
    G: number[][] = [],
    lv = L * 0.62,
    hv = L * 0.58;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) W.push([L * 0.06 + 0.07 + 0.55 * Math.sin((Math.PI * j) / n), -lv / 2 + (lv * i) / n, mh - 0.3 - (hv * j) / n]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) G.push([j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i]);
  T.aj({ V: W, F: G }, COUL.lin, { id: numero(), lisse: true });
}
/** Le jalon rouge, planté à l'origine. Le fanion ondule : on le refait à chaque image. */
export function jalon(T: Tas, h: number, g: number, t: number, vent = 1, r = 0.045) {
  T.aj(tube([[0, 0, -0.3], [0, 0, h]], (r * g) / 2, 9), COUL.rouge);
  T.aj(tour([[r * g * 0.9, 0], [r * g * 0.9, 0.1 * g], [0.001, 0.22 * g]], 9, 0, 0, h), COUL.rouge);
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
export const rocher = (T: Tas, x: number, y: number, z: number, r: number, c: string = COUL.granit, ap = 0.7, g = 0) => T.aj(roche(x, y, z, r, ap, g), c, { id: numero() });
export { ovale };
