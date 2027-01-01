/* Le village noyé. Trois maisons dont le toit dépasse encore, un quai de pierre, une stèle où l'eau laisse sa marque.
   Une marque vaut un demi-mètre. L'eau est à zéro quand on ouvre les yeux. */
import { borne, hasard } from '../moteur/calcul.ts';
import type { Encre, Lot } from '../moteur/encre.ts';
import { bloc, bruit, CL, grille, numero, Tas, tour, tube, type Forme } from '../moteur/formes.ts';
import { pose, type V3 } from '../moteur/maths.ts';
import type { Toit } from '../missions/nuit.ts';
import { COUL, palmier } from './choses.ts';

/** Un obstacle pour la barque : un rectangle au sol, tourné de `a`. */
export type Mur = { x: number; y: number; l: number; p: number; a: number };
export type Logis = Mur & { h: number; anneau: Lot; lisere: Lot; flamme: Lot; feu: V3 };
export const STELE: V3 = [4.15, -2.3, 0];
/** Le pied des marches, là où la barque accoste. */
export const QUAI: V3 = [-0.9, 0.2, 0];
const HAUT = 1.9,
  LARGE = 2.35,
  MARCHE = 0.3,
  GIRON = 0.84,
  TETE = -8.0; // où commencent les marches

/** L'écume autour d'un contour : un ruban posé sur l'eau, du mur vers le large. */
function ruban(T: Tas, P: [number, number][], dedans: number, dehors: number, ferme = true) {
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
/** Les quatre coins d'un rectangle tourné, coupés pour que l'écume tourne rond. */
const contour = ({ x, y, l, p, a }: Mur, c = 0.35): [number, number][] =>
  (
    [
      [-l / 2 + c, -p / 2],
      [l / 2 - c, -p / 2],
      [l / 2, -p / 2 + c],
      [l / 2, p / 2 - c],
      [l / 2 - c, p / 2],
      [-l / 2 + c, p / 2],
      [-l / 2, p / 2 - c],
      [-l / 2, -p / 2 + c],
    ] as const
  ).map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);
const rond = (x: number, y: number, r: number, n = 12): [number, number][] =>
  [...Array(n)].map((_, i) => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)]);

const jarre = (x: number, y: number, z: number, e: number): Forme =>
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
const panier = (x: number, y: number, z: number, e = 1): Forme =>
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
/** Une lampe sur son pied : la flamme est une petite forme qui éclaire d'elle-même. */
function lampe(T: Tas, x: number, y: number, z: number, h: number, G = T): V3 {
  T.aj(
    tube(
      [
        [x, y, z],
        [x, y, z + h],
      ],
      0.07,
      7,
    ),
    '#5A3B2E',
    { id: numero() },
  );
  T.aj(
    tour(
      [
        [0.08, 0],
        [0.27, 0.16],
        [0.25, 0.22],
      ],
      12,
      x,
      y,
      z + h,
    ),
    '#A3502E',
    { id: numero() },
  );
  const id = numero();
  G.aj(
    tour(
      [
        [0.05, 0],
        [0.19, 0.16],
        [0.13, 0.42],
        [0.01, 0.72],
      ],
      9,
      x,
      y,
      z + h + 0.16,
    ),
    '#FFC24A',
    { id, cl: CL.lueur },
  );
  G.aj(
    tour(
      [
        [0.03, 0],
        [0.11, 0.12],
        [0.01, 0.42],
      ],
      8,
      x,
      y - 0.12,
      z + h + 0.18,
    ),
    '#FFF1B8',
    { id, cl: CL.lueur },
  );
  return [x, y, z + h + 0.75];
}

export class Village {
  fixes: Lot[] = [];
  vifs: Lot[] = [];
  toits: Logis[] = [];
  /** Ce que la barque contourne. */
  murs: Mur[] = [];
  eau: Lot;
  /** Les deux lampes du quai. */
  quai: V3[] = [];
  /** Les maisons déjà noyées disparaissent l'une après l'autre. */
  private noyees: { lisere: Lot; z: number }[] = [];
  private lis: Lot;
  private bas: Lot;
  constructor(
    private e: Encre,
    toits: Toit[],
  ) {
    const T = new Tas(),
      A = new Tas(),
      E = new Tas(numero(), CL.ecume),
      q = hasard(5);
    toits.forEach((t, i) => this.toits.push(this.logis(T, t, i)));
    // maisons déjà noyées : il n'en reste qu'un bord de toit
    for (const [x, y, l, p, z, a, c] of [
      [-12.4, 12.5, 5.4, 4.4, 0.72, 0.24, '#A98258'],
      [12.6, 17.5, 5.2, 4.6, 0.86, -0.14, '#B58C62'],
      [-9.4, 21.5, 5.4, 4.6, 0.34, 0.14, '#A98258'],
      [-14.5, 29, 6, 5, 0.86, -0.2, '#B58C62'],
      [8.6, 29, 6, 5, 0.6, 0.16, '#A98258'],
      [-4.5, 36, 6, 5, 0.86, 0.05, '#B58C62'],
      [13, 41, 7, 5, 0.72, -0.1, '#A98258'],
      [-12, 47, 7, 5, 0.86, 0.2, '#B58C62'],
    ] as const) {
      const m = { x, y, l, p, a },
        B = new Tas(numero(), CL.ecume);
      this.terrasse(T, m, z, c, 0.36);
      ruban(B, contour(m), 0.3, 0.8);
      const lisere = e.lot(B);
      lisere.ombre = false;
      this.vifs.push(lisere);
      this.noyees.push({ lisere, z: z + 0.36 });
      if (y < 30) this.murs.push(m);
    }
    for (const [x, y, h, g] of [
      [-9.6, 2.6, 7.4, 3],
      [10.4, 5.2, 8.2, 8],
      [-12.6, 19.0, 7.6, 12],
      [9.4, 22.4, 7.8, 5],
      [-6.6, 29.4, 7.6, 14],
      [3.6, 31, 7.4, 21],
      [15.6, 25, 8, 9],
      [-16.5, 21, 8, 17],
      [6.4, 36.5, 8, 2],
      [-17, 37, 8.4, 6],
      [17.5, 41, 8.4, 11],
    ] as const) {
      palmier(A, x, y, -1.5, h, g, 3.5);
      ruban(E, rond(x, y, 0.24), 0.1, 0.5);
      if (y < 30) this.murs.push({ x, y, l: 0.5, p: 0.5, a: 0 });
    }
    this.berge(T, E, q);
    this.lointain(A, q);
    const arbres = e.lot(A);
    arbres.ombre = false;
    this.fixes.push(e.lot(T), arbres);
    // l'eau, et l'écume qui monte avec elle
    const W = new Tas(numero(), CL.eau);
    W.aj(
      grille(() => 0, -130, 130, -12, 80, 14, 10),
      '#1F63A6',
    );
    W.aj(
      grille(() => 0, -900, 900, 80, 1100, 8, 8),
      '#1F63A6',
    );
    this.eau = e.lot(W);
    this.lis = e.lot(E);
    const B = new Tas(numero(), CL.ecume);
    ruban(
      B,
      [
        [QUAI[0] + LARGE, 0],
        [QUAI[0] - LARGE, 0],
      ],
      0.1,
      0.75,
      false,
    );
    this.bas = e.lot(B);
    for (const l of [this.eau, this.lis, this.bas]) {
      l.ombre = false;
      this.vifs.push(l);
    }
    this.monte(0);
  }
  /** Un toit-terrasse : des murs qui penchent, un parapet, un sol de terre battue. */
  private terrasse(T: Tas, { x, y, l, p, a }: Mur, z: number, c: string, haut = 0.46) {
    const id = numero(),
      f = (u: number, v: number): [number, number] => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
    T.aj(bloc(x, y, -3, l + 0.3, p + 0.3, z + 3, 0.3, a), c, { id });
    T.aj(bloc(x, y, z, l - 0.72, p - 0.72, 0.05, 0, a), '#9C7A55', { id: numero() });
    const idp = numero();
    for (const [u, v, L, P] of [
      [0, -p / 2 + 0.2, l - 0.3, 0.36],
      [0, p / 2 - 0.2, l - 0.3, 0.36],
      [-l / 2 + 0.2, 0, 0.36, p - 0.3],
      [l / 2 - 0.2, 0, 0.36, p - 0.3],
    ] as const) {
      const g = f(u, v);
      T.aj(bloc(g[0], g[1], z - 0.06, L, P, haut + 0.06, 0.03, a), c, { id: idp });
    }
    return f;
  }
  /** Une maison habitée : fenêtres, bouts de poutres, échelle, jarres, lampe. */
  private logis(T: Tas, [x, y, h, n]: Toit, i: number): Logis {
    void n;
    const l = [6.4, 6.0, 6.8][i % 3]!,
      p = [5.0, 4.8, 5.2][i % 3]!,
      a = [0.13, -0.15, 0.1][i % 3]!,
      c = ['#D8AE74', '#E6CFA2', '#CF9C6A'][i % 3]!,
      z = h * 0.5,
      m = { x, y, l, p, a },
      f = this.terrasse(T, m, z, c, 0.52),
      B = (u: number, v: number, bz: number, L: number, P: number, H: number, coul: string, fr = 0) => {
        const g = f(u, v);
        T.aj(bloc(g[0], g[1], bz, L, P, H, fr, a), coul, { id: numero() });
      };
    // les bouts des poutres qui portent le toit
    for (let k = 0; k < 7; k++) {
      const u = -l / 2 + 0.7 + (k * (l - 1.4)) / 6,
        g = f(u, -p / 2 + 0.3),
        r = f(u, -p / 2 - 0.34);
      T.aj(
        tube(
          [
            [g[0], g[1], z - 0.3],
            [r[0], r[1], z - 0.3],
          ],
          0.085,
          7,
        ),
        '#6B4A2C',
        { id: numero() },
      );
    }
    // des fenêtres hautes, à claire-voie
    for (const u of [-l * 0.26, l * 0.22]) {
      B(u, -p / 2 - 0.02, z - 1.24, 0.86, 0.2, 0.62, '#3A2740');
      for (const d of [-0.2, 0, 0.2]) B(u + d, -p / 2 - 0.14, z - 1.24, 0.07, 0.07, 0.62, '#8C6239');
    }
    // un auvent de lin, sur deux des trois toits
    if (i !== 1) {
      const U = i ? l * 0.26 : -l * 0.24,
        V: V3[] = [];
      for (const [du, dv] of [
        [-1.25, 0.1],
        [1.25, 0.1],
        [1.25, p / 2 - 0.5],
        [-1.25, p / 2 - 0.5],
      ] as const) {
        const g = f(U + du, dv);
        T.aj(
          tube(
            [
              [g[0], g[1], z],
              [g[0], g[1], z + 2.95],
            ],
            0.06,
            6,
          ),
          '#6B4A2C',
          { id: numero() },
        );
        V.push([g[0], g[1], z + 2.9]);
      }
      const N = 6,
        W: V3[] = [],
        F: number[][] = [];
      for (let r = 0; r <= N; r++)
        for (let s = 0; s <= N; s++) {
          const u = s / N,
            v = r / N,
            X = (k: 0 | 1) => (V[0]![k] * (1 - u) + V[1]![k] * u) * (1 - v) + (V[3]![k] * (1 - u) + V[2]![k] * u) * v;
          W.push([X(0), X(1), z + 2.95 - 0.34 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)]);
        }
      for (let r = 0; r < N; r++)
        for (let s = 0; s < N; s++) F.push([r * (N + 1) + s, r * (N + 1) + s + 1, (r + 1) * (N + 1) + s + 1, (r + 1) * (N + 1) + s]);
      T.aj({ V: W, F }, '#EFE3C6', { id: numero(), lisse: true });
    } else {
      // la prise de vent, tournée vers le nord
      const g = f(-l * 0.28, p * 0.2);
      T.aj(bloc(g[0], g[1], z, 1.5, 1.5, 1.15, 0.06, a), c, { id: numero() });
      B(-l * 0.28, p * 0.2 - 0.74, z + 0.35, 0.9, 0.14, 0.5, '#3A2740');
    }
    // l'échelle, contre le mur de côté
    const s = x < 0 ? 1 : -1,
      M = (v: number, k: number): V3 => {
        const g = f(s * (l / 2 + 0.95 - 0.95 * k), v);
        return [g[0], g[1], -1.2 + (z + 2.0) * k];
      };
    for (const v of [-0.3, 0.3]) T.aj(tube([M(v, 0), M(v, 1)], 0.06, 6), '#7A5230', { id: numero() });
    for (let k = 1; k < 9; k++) T.aj(tube([M(-0.3, k / 9), M(0.3, k / 9)], 0.045, 5), '#7A5230', { id: numero() });
    const j = f(l * 0.34, p * 0.3),
      j2 = f(l * 0.2, p * 0.33),
      pa = f(-l * 0.06, p * 0.3);
    T.aj(jarre(j[0], j[1], z + 0.05, 0.95), '#B5613A', { id: numero(), lisse: true });
    T.aj(jarre(j2[0], j2[1], z + 0.05, 0.74), '#A3502E', { id: numero(), lisse: true });
    T.aj(panier(pa[0], pa[1], z + 0.05), '#C39A52', { id: numero() });
    const g = f(s * (l / 2 - 0.62), p / 2 - 0.66),
      G = new Tas(),
      feu = lampe(T, g[0], g[1], z, 1.5, G),
      flamme = this.e.lot(G);
    // la ligne qui montre où sera l'eau, et l'écume : chaque maison a les siennes
    const A = new Tas(numero(), CL.lueur),
      C = contour({ ...m, l: l + 0.24, p: p + 0.24 }, 0.02);
    for (const [u, v] of [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
    ] as const) {
      const P = C[u]!,
        Q = C[v]!,
        N = Math.round(Math.hypot(Q[0] - P[0], Q[1] - P[1]) / 0.95);
      for (let k = 0; k < N; k++) {
        const D = (t: number, e: number): V3 => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, e],
          t0 = (k + 0.14) / N,
          t1 = (k + 0.86) / N;
        A.aj({ V: [D(t0, -0.13), D(t1, -0.13), D(t1, 0.13), D(t0, 0.13)], F: [[0, 1, 2, 3]] }, COUL.rouge);
      }
    }
    const anneau = this.e.lot(A),
      R = new Tas(numero(), CL.ecume);
    ruban(R, contour({ ...m, l: l + 0.1, p: p + 0.1 }), 0.35, 0.95);
    const lisere = this.e.lot(R);
    anneau.vu = flamme.vu = false;
    anneau.ombre = lisere.ombre = flamme.ombre = false;
    this.vifs.push(anneau, lisere, flamme);
    return { ...m, h, anneau, lisere, feu, flamme };
  }
  /** Le quai, ses marches, ses lampes, et la stèle. */
  private berge(T: Tas, E: Tas, q: () => number) {
    const pierre = ['#DCC79A', '#D6BF90', '#E1CDA2', '#D9C395'];
    const g = QUAI[0] - LARGE,
      d = QUAI[0] + LARGE;
    T.aj(bloc((g - 22) / 2, -11.6, -3, g + 22, 15, HAUT + 2.94, 0), '#CDB584', { id: numero() });
    T.aj(bloc(QUAI[0] + 0.3, TETE - 6, -3, 2 * LARGE + 0.7, 12, HAUT + 2.94, 0), '#CDB584', { id: numero() });
    // le dallage
    for (let r = 0, y = -4.24; r < 9; r++) {
      const p = 1.0 + q() * 0.4,
        fin = y - p > TETE - 0.1 ? g - 0.02 : d + 0.5;
      for (let x = -15 + q(); x < fin - 0.3;) {
        const l = Math.min(1.4 + q() * 1.7, fin - x);
        T.aj(bloc(x + l / 2, y - p / 2, HAUT - 0.1, l - 0.05, p - 0.05, 0.13 + q() * 0.03, 0.02), pierre[Math.floor(q() * 4)]!, { id: numero() });
        x += l;
      }
      y -= p;
    }
    // les marches descendent dans l'eau
    for (let i = 0; i < 9; i++)
      T.aj(bloc(QUAI[0], TETE + (i + 0.5) * GIRON, -3, 2 * LARGE, GIRON + 0.02, 3 + HAUT - (i + 1) * MARCHE, 0), i % 2 ? '#DCC79A' : '#D3BC8C', {
        id: numero(),
      });
    for (const x of [g - 0.32, d + 0.32]) {
      T.aj(bloc(x, -4.8, -3, 0.62, 7.0, HAUT + 3.3, 0.03), '#E1CDA2', { id: numero() });
      T.aj(bloc(x, -1.55, HAUT + 0.34, 0.86, 0.86, 0.3, 0.05), '#CDB584', { id: numero() });
      this.quai.push(lampe(T, x, -1.55, HAUT + 0.6, 1.25));
    }
    // ce qu'on a sauvé des maisons
    for (const [x, y, e, c] of [
      [-5.0, -4.9, 1.15, '#A3502E'],
      [-4.2, -5.2, 0.95, '#B5613A'],
      [-5.3, -5.9, 0.85, '#A3502E'],
      [-7.1, -5.3, 1.1, '#A3502E'],
    ] as const)
      T.aj(jarre(x, y, HAUT, e), c, { id: numero(), lisse: true });
    for (const [x, y] of [
      [-6.2, -5.1],
      [-3.6, -6.2],
    ] as const)
      T.aj(panier(x, y, HAUT, 1.1), '#C39A52', { id: numero() });
    // la stèle, sur son socle
    const [sx, sy] = STELE,
      C: V3[] = [
        [sx + 1.3, sy, -3],
        [sx - 1.3, sy, -3],
      ],
      F: number[][] = [];
    for (let i = 0; i <= 14; i++) {
      const t = (Math.PI * i) / 14;
      C.push([sx - 1.3 * Math.cos(t), sy, 3.3 + 0.8 * Math.sin(t)]);
    }
    const n = C.length,
      V = [...C, ...C.map((p): V3 => [p[0], p[1] + 0.7, p[2]])];
    F.push([...Array(n).keys()].reverse());
    for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, n + ((i + 1) % n), n + i]);
    T.aj({ V, F }, '#EBDDB8', { id: numero() });
    T.aj(bloc(sx, sy + 0.35, -3, 3.5, 1.7, 2.5, 0.06), '#CDB584', { id: numero() });
    // un disque et deux plumes : le haut de la stèle est à un dieu
    const dq = tour(
      [
        [0.27, 0],
        [0.27, 0.06],
      ],
      20,
    );
    T.aj({ V: dq.V.map(([x, y, z]): V3 => [sx + x, sy - z, 3.5 + y]), F: dq.F }, '#B0623E', { id: numero() });
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++)
        T.aj(bloc(sx + s * (0.42 + k * 0.25), sy - 0.02, 3.44 - k * 0.05, 0.21, 0.06, 0.13), k % 2 ? '#1F5FA8' : '#B0623E', { id: numero() });
    // les grandes crues d'autrefois, gravées plus haut que toutes les autres
    const ida = numero();
    for (const [z, k] of [
      [3.02, 5],
      [2.76, 3],
      [2.48, 4],
    ] as const) {
      T.aj(bloc(sx, sy - 0.01, z, 1.9, 0.04, 0.055), '#8E3B22', { id: ida });
      for (let i = 0; i < k; i++) T.aj(bloc(sx - 0.85 + i * 0.13, sy - 0.01, z + 0.09, 0.05, 0.04, 0.12), '#8E3B22', { id: ida });
    }
    // l'écume au pied des pierres
    ruban(
      E,
      [
        [g - 0.65, -4.1],
        [-60, -4.1],
      ],
      0.1,
      0.8,
      false,
    );
    for (const x of [g - 0.32, d + 0.32]) ruban(E, contour({ x, y: -4.8, l: 0.62, p: 7.04, a: 0 }, 0.12), 0.1, 0.5);
    ruban(E, contour({ x: sx, y: sy + 0.35, l: 2.66, p: 0.72, a: 0 }, 0.1), 0.1, 0.5);
  }
  /** Au loin : l'autre rive, ses palmes, un temple, les falaises. */
  private lointain(T: Tas, q: () => number) {
    T.aj(
      grille(
        (x, y) => 1.2 * borne((y - 88 - 6 * bruit(x * 0.03, 1, 7)) / 7, -0.5, 1) + 0.3 * bruit(x * 0.05, y * 0.05, 4),
        -190,
        190,
        80,
        170,
        60,
        12,
      ),
      '#6E7A4C',
      { id: numero() },
    );
    for (let i = 0; i < 84; i++) {
      const x = -96 + i * 2.35 + q() * 2.2,
        y = 92 + q() * 26;
      if (x > 15 && x < 45 && y < 112) continue;
      palmier(T, x, y, 0.6, 8 + q() * 5, 100 + i, 4.2, 9);
    }
    for (const s of [-1, 1]) {
      const x = 30 + s * 6.2;
      T.aj(bloc(x, 108, 0, 10, 5, 17, 0.9), '#DDBF86', { id: numero() });
      T.aj(bloc(x, 108, 17, 9.2, 4, 0.9, -0.4), '#CFAE74', { id: numero() });
      T.aj(
        tube(
          [
            [x - s * 1.2, 105, 0],
            [x - s * 1.2, 105, 24],
          ],
          0.16,
          6,
        ),
        '#7A5230',
        { id: numero() },
      );
      T.aj(
        {
          V: [
            [x - s * 1.2, 105, 23.8],
            [x - s * 1.2 + 3.8, 104.9, 23.2],
            [x - s * 1.2, 105, 21.6],
          ],
          F: [[0, 1, 2]],
        },
        '#C8452C',
        { id: numero() },
      );
    }
    T.aj(bloc(30, 108, 0, 3.4, 4, 10), '#CDAA70', { id: numero() });
    T.aj(
      grille(
        (x, y) => {
          const r = 34 + 16 * bruit(x * 0.006, 3, 3) + 7 * bruit(x * 0.03, 8, 9);
          return r * borne((y - 300 - 26 * bruit(x * 0.012, 5, 2)) / 26, 0, 1) ** 0.55 * (1 + 0.12 * bruit(x * 0.02, y * 0.03, 6)) - 1;
        },
        -520,
        520,
        262,
        470,
        90,
        26,
      ),
      '#C9A070',
      { id: numero() },
    );
  }
  /** Où la pierre rencontre l'eau, sur les marches. */
  bord(h: number) {
    const i = Math.max(0, Math.ceil((HAUT - h * 0.5) / MARCHE - 1 - 1e-6));
    return TETE + i * GIRON;
  }
  monte(h: number) {
    pose([0, 0, h * 0.5], 0, 1, this.eau.MO);
    pose([0, 0, h * 0.5 + 0.03], 0, 1, this.lis.MO);
    pose([0, this.bord(h), h * 0.5 + 0.03], 0, 1, this.bas.MO);
    for (const n of this.noyees) {
      n.lisere.vu = h * 0.5 < n.z - 0.04;
      pose([0, 0, h * 0.5 + 0.03], 0, 1, n.lisere.MO);
    }
    for (const t of this.toits) {
      t.lisere.vu = h < t.h + 0.9;
      pose([0, 0, h * 0.5 + 0.03], 0, 1, t.lisere.MO);
    }
  }
  /** La ligne rouge : où le joueur pense que l'eau sera. */
  anneaux(h: number | null, vus: (i: number) => boolean = () => true) {
    this.toits.forEach((t, i) => {
      t.anneau.vu = h !== null && vus(i);
      if (h !== null) pose([0, 0, h * 0.5], 0, 1, t.anneau.MO);
    });
  }
  /** Un point sur la stèle, h en marques. */
  stele(u: number, h: number, av = 0.06): V3 {
    return [STELE[0] + u, STELE[1] - av, h * 0.5];
  }
}
