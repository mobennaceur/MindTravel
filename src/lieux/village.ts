/* Le village noyé, la nuit. Quatre toits habités, un quai de pierre, une stèle où l'eau laisse sa marque ; et derrière nous, le pylône du temple.
   Une marque vaut un demi-mètre. L'eau est à zéro quand on ouvre les yeux. */
import { borne, hasard } from '../moteur/calcul.ts';
import type { Encre, Lot } from '../moteur/encre.ts';
import { bloc, bruit, CL, grille, numero, Tas, tour, tube, type Forme } from '../moteur/formes.ts';
import { pose, type V3 } from '../moteur/maths.ts';
import { COUL, palmier } from './choses.ts';

export type Toit = { x: number; y: number; l: number; p: number; a: number; h: number; n: number; r: number; anneau: Lot; id: number };
export const STELE: V3 = [4.5, -3.4, 0];
export class Village {
  fixes: Lot[] = [];
  vifs: Lot[] = [];
  toits: Toit[] = [];
  /** Maisons noyées : des obstacles. */
  murs: { x: number; y: number; r: number }[] = [];
  eau: Lot;
  /** h : hauteur des toits, en marques ; n : combien de gens. */
  constructor(
    private e: Encre,
    toits: [number, number, number, number][],
  ) {
    const T = new Tas(),
      q = hasard(5);
    // les maisons habitées : un toit-terrasse, un parapet, une échelle de bois, une lampe
    toits.forEach(([x, y, h, n], i) => {
      const l = 5.4 + (i % 2) * 0.9,
        p = 4.6 + ((i + 1) % 2) * 0.8,
        a = [0.12, -0.16, 0.2, -0.1][i]!,
        z = h * 0.5,
        id = numero(),
        c = ['#C99A62', '#BF8E58', '#D0A46E', '#C4955C'][i]!;
      T.aj(bloc(x, y, -4, l, p, z + 4, 0.25, a), c, { id });
      const f = (u: number, v: number): [number, number] => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
      for (const [u, v, L, P] of [
        [0, -p / 2 + 0.38, l - 0.5, 0.26],
        [0, p / 2 - 0.38, l - 0.5, 0.26],
        [-l / 2 + 0.38, 0, 0.26, p - 0.5],
        [l / 2 - 0.38, 0, 0.26, p - 0.5],
      ] as const) {
        const g = f(u, v);
        T.aj(bloc(g[0], g[1], z, L, P, 0.42, 0.02, a), c, { id });
      }
      const w = f(-l * 0.22, -p / 2 + 0.1),
        w2 = f(l * 0.24, -p / 2 + 0.1);
      for (const g of [w, w2]) T.aj(bloc(g[0], g[1], z - 1.15, 0.55, 0.16, 0.5, 0, a), '#3A2740', { id: numero() });
      const k = f(l * 0.3, p * 0.28);
      T.aj(
        tour(
          [
            [0.16, 0],
            [0.24, 0.3],
            [0.13, 0.5],
            [0.17, 0.56],
          ],
          9,
          k[0],
          k[1],
          z,
        ),
        '#A3502E',
        { id: numero(), lisse: true },
      );
      const A = new Tas(numero(), CL.lueur),
        m: [number, number][] = [
          f(-l / 2 - 0.1, -p / 2 - 0.1),
          f(l / 2 + 0.1, -p / 2 - 0.1),
          f(l / 2 + 0.1, p / 2 + 0.1),
          f(-l / 2 - 0.1, p / 2 + 0.1),
        ];
      for (let s = 0; s < 4; s++) {
        const [P, Q] = [m[s]!, m[(s + 1) % 4]!],
          N = 6;
        for (let j = 0; j < N; j++) {
          const t0 = (j + 0.18) / N,
            t1 = (j + 0.82) / N,
            B = (t: number, v: number): V3 => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, v];
          A.aj({ V: [B(t0, -0.19), B(t1, -0.19), B(t1, 0.19), B(t0, 0.19)], F: [[0, 1, 2, 3]] }, COUL.rouge);
        }
      }
      const anneau = e.lot(A);
      anneau.vu = false;
      anneau.ombre = false;
      this.vifs.push(anneau);
      this.toits.push({ x, y, l, p, a, h, n, r: Math.hypot(l, p) / 2, anneau, id });
    });
    // maisons déjà sous l'eau : il n'en reste que le haut des murs
    for (const [x, y, l, p, z, a] of [
      [-9.5, 13, 4.6, 4, 0.35, 0.3],
      [1.5, 24.5, 4.4, 4, 0.5, -0.2],
      [11, 17.5, 4.2, 4, 0.3, 0.1],
      [-12.5, 31, 5, 4, 0.6, 0.1],
      [13.5, 36, 5, 4.2, 0.9, 0.2],
      [0, 42, 5, 4, 0.7, 0],
      [-7, 48, 5, 4, 1, 0.3],
      [9, 52, 5, 4, 0.8, -0.1],
    ] as const) {
      const id = numero();
      T.aj(bloc(x, y, -4, l, p, 4 + z, 0.2, a), '#A97C4C', { id });
      T.aj(bloc(x, y, z, l - 0.8, p - 0.8, -0.4, 0, a), '#3A2740', { id: numero() });
      if (y < 30) this.murs.push({ x, y, r: 2.5 });
    }
    for (const [x, y, h] of [
      [-12.6, 15.5, 5.6],
      [-13, 20, 6.2],
      [13.4, 24, 5.8],
      [14.5, 11, 6.4],
      [-15.5, 7, 6],
      [5, 33, 6.4],
      [-5.5, 36, 6.2],
      [17, 27, 6.8],
      [-18, 34, 6.6],
      [2.5, 58, 7],
      [-14, 60, 7],
      [15, 62, 7],
    ] as const) {
      palmier(T, x, y, -1.5, h, Math.round(x * 7 + y));
      if (y < 30 && Math.abs(x) < 11) this.murs.push({ x, y, r: 0.5 });
    }
    // ce qui flotte
    for (let i = 0; i < 16; i++) {
      const x = -15 + q() * 30,
        y = 2 + q() * 34;
      T.aj(
        i % 3
          ? tube(
              [
                [x, y, 0.02],
                [x + 1.2 * (q() - 0.5), y + 0.5, 0.05],
              ],
              0.07,
              6,
            )
          : tour(
              [
                [0.18, -0.15],
                [0.26, 0.06],
                [0.2, 0.22],
              ],
              9,
              x,
              y,
              0,
            ),
        i % 3 ? '#7A5230' : '#C39A52',
        { id: numero() },
      );
    }
    // le quai : des marches qui descendent dans l'eau
    const pierre = '#DCC79A',
      idq = numero();
    T.aj(bloc(-8.5, -13.5, -4, 20, 11, 7.16), pierre, { id: idq });
    // le dallage : des pierres inégales, chacune sa teinte
    for (let r = 0, y = -8.06; r < 6; r++) {
      const p = 1.15 + q() * 0.5;
      for (let x = -18.4 + q(); x < 1.4;) {
        const l = Math.min(1.5 + q() * 1.9, 1.5 - x),
          c = ['#DCC79A', '#D6BF90', '#E1CDA2', '#D9C395'][Math.floor(q() * 4)]!;
        if (l > 0.5) T.aj(bloc(x + l / 2, y - p / 2, 3.14, l - 0.07, p - 0.07, 0.06 + q() * 0.03, 0.03), c, { id: numero() });
        x += l;
      }
      y -= p;
    }
    // ce qu'on a sauvé : des jarres, des paniers, un cordage
    for (const [x, y, e, c] of [
      [-13.4, -8.9, 1.15, '#A3502E'],
      [-12.5, -9.5, 0.95, '#B5613A'],
      [-13.8, -10.1, 0.85, '#A3502E'],
      [0.75, -8.8, 1.0, '#B5613A'],
      [0.2, -9.6, 0.8, '#A3502E'],
    ] as const)
      T.aj(
        tour(
          [
            [0.22 * e, 0],
            [0.42 * e, 0.3 * e],
            [0.44 * e, 0.62 * e],
            [0.24 * e, 0.98 * e],
            [0.28 * e, 1.1 * e],
          ],
          12,
          x,
          y,
          3.2,
        ),
        c,
        { id: numero(), lisse: true },
      );
    for (const [x, y] of [
      [-6.4, -9.0],
      [-14.9, -9.2],
    ] as const) {
      T.aj(
        tour(
          [
            [0.5, 0],
            [0.68, 0.34],
            [0.64, 0.5],
          ],
          14,
          x,
          y,
          3.2,
        ),
        '#C39A52',
        { id: numero() },
      );
      T.aj(
        tour(
          [
            [0.56, 0.42],
            [0.02, 0.62],
          ],
          12,
          x,
          y,
          3.2,
        ),
        '#E8C15E',
        { id: numero() },
      );
    }
    for (let i = 0; i < 9; i++) T.aj(bloc(-2.5, -7.72 + i * 0.72, -4, 6.4, 0.76, 7.2 - (i + 1) * 0.5), i % 2 ? pierre : '#D3BC8C', { id: numero() });
    for (const x of [-6.2, 1.1]) T.aj(bloc(x, -5.6, -4, 0.9, 5.4, 7.3, 0.06), '#CDB584', { id: numero() });
    // la stèle
    const [sx, sy] = STELE,
      S: V3[] = [],
      F: number[][] = [];
    for (let i = 0; i <= 12; i++) {
      const t = (Math.PI * i) / 12;
      S.push([sx - 1.5 * Math.cos(t), sy, 3.7 + 0.75 * Math.sin(t)]);
    }
    const con: V3[] = [[sx + 1.55, sy, -4], [sx - 1.55, sy, -4], ...S],
      n = con.length;
    F.push([...Array(n).keys()].reverse());
    const V = [...con, ...con.map((p): V3 => [p[0], p[1] + 0.9, p[2]])];
    for (let i = 0; i < n; i++) F.push([i, (i + 1) % n, n + ((i + 1) % n), n + i]);
    T.aj({ V, F }, '#E6D6AE', { id: numero() });
    T.aj(bloc(sx, sy + 0.45, -4, 4.4, 2.2, 3.35, 0.1), '#CDB584', { id: numero() });
    T.aj(bloc(sx, sy - 0.03, 3.42, 2.5, 0.06, 0.07), '#B0623E', { id: numero() });
    // soleil ailé, très simple, en haut de la stèle
    T.aj(
      tour(
        [
          [0.2, 0],
          [0.2, 0.06],
        ],
        14,
      ).V.length
        ? plat(
            tour(
              [
                [0.19, 0],
                [0.19, 0.05],
              ],
              14,
            ),
            [sx, sy - 0.05, 3.95],
          )
        : { V: [], F: [] },
      '#B0623E',
      { id: numero() },
    );
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++)
        T.aj(bloc(sx + s * (0.32 + k * 0.27), sy - 0.03, 3.9 - k * 0.03, 0.24, 0.06, 0.12), k % 2 ? '#1F5FA8' : '#B0623E', { id: numero() });
    // le pylône du temple, derrière nous
    for (const s of [-1, 1]) {
      const id = numero();
      T.aj(bloc(s * 9.4, -28, -2, 15.6, 6, 16.5, 1.1), '#DDBF86', { id });
      T.aj(bloc(s * 9.4, -28, 14.5, 13.9, 4.3, 0.9, -0.5), '#CFAE74', { id: numero() });
    }
    T.aj(bloc(0, -28, -2, 3.4, 4, 9.4), '#CDAA70', { id: numero() });
    T.aj(bloc(0, -25.9, 3.2, 2.2, 0.3, 4.2), '#3A2740', { id: numero() });
    for (const s of [-1, 1])
      T.aj(
        tube(
          [
            [s * 3.6, -24.6, 3.2],
            [s * 3.6, -24.6, 17.5],
          ],
          [0.2, 0.1],
          8,
        ),
        '#8C5A34',
        { id: numero() },
      );
    // au loin : des falaises basses, un bout de rive
    for (const s of [-1, 1])
      T.aj(
        grille(
          (x, y) =>
            20 * borne((y - 250 - 30 * bruit(x * 0.01, s * 3, 3)) / 22, 0, 1) ** 0.6 * borne(s < 0 ? (-16 - x) / 60 : (x - 26) / 60, 0, 1) ** 0.5 -
            1.5,
          s > 0 ? 20 : -300,
          s > 0 ? 300 : -14,
          190,
          320,
          70,
          26,
        ),
        '#C9A070',
        { id: numero() },
      );
    this.fixes.push(e.lot(T));
    const W = new Tas(numero(), CL.eau);
    W.aj(
      grille(() => 0, -90, 90, -11, 30, 60, 40),
      '#1E5FA0',
      { lisse: true, ext: (p) => [255, borne(((Math.min(1, this.fond(p[0], p[1])) + 6) / 16) * 255, 0, 255)] },
    );
    W.aj(
      grille(() => 0, -420, 420, 30, 330, 30, 40),
      '#1E5FA0',
      { lisse: true, ext: () => [255, 20] },
    );
    this.eau = e.lot(W);
    this.eau.ombre = false;
    this.vifs.push(this.eau);
  }
  /** Le fond, à peu près : il sert à l'écume au pied des murs. */
  private fond(x: number, y: number) {
    let z = -2;
    for (const t of this.toits) {
      const d = Math.hypot(x - t.x, y - t.y) - t.r;
      z = Math.max(z, -2 * borne(d / 1.5, 0, 1) - 0.1);
    }
    if (y < -1 && x > -5.7 && x < 0.7) z = Math.max(z, -2 * borne((y + 1) / 1.5 + 1, 0, 1) - 0.1);
    return z;
  }
  monte(h: number) {
    pose([0, 0, h * 0.5], 0, 1, this.eau.MO);
  }
  anneaux(h: number | null) {
    for (const t of this.toits) {
      t.anneau.vu = h !== null;
      if (h !== null) pose([0, 0, h * 0.5], 0, 1, t.anneau.MO);
    }
  }
  /** Un point sur la stèle, h en marques. */
  stele(u: number, h: number, av = 0.06): V3 {
    return [STELE[0] + u, STELE[1] - av, h * 0.5];
  }
  /** Les grandes crues d'autrefois, sur le pylône : des traits hauts, chacun avec son nombre d'années. */
  anciennes(): Lot {
    const T = new Tas(numero(), CL.pierre),
      y = -25 - 0;
    (
      [
        [6.2, 5.3, 3],
        [9.6, 6.7, 5],
        [7.4, 8.0, 2],
        [10.6, 9.3, 6],
        [8.2, 10.6, 4],
      ] as const
    ).forEach(([x, z, n]) => {
      const k = (z + 2) / 16.5,
        yy = y - 1.1 * k + 0.07,
        tr = (x0: number, x1: number, z0: number, z1: number) =>
          T.aj(
            {
              V: [
                [-x0, yy, z0],
                [-x1, yy, z0],
                [-x1, yy, z1],
                [-x0, yy, z1],
              ],
              F: [[0, 1, 2, 3]],
            },
            '#8E3B22',
          );
      tr(x - 2.2, x + 2.2, z, z + 0.16);
      tr(x - 2.2, x - 2.0, z - 0.3, z + 0.46);
      for (let i = 0; i < n; i++) tr(x - 1.5 + i * 0.34, x - 1.34 + i * 0.34, z + 0.34, z + 0.9);
    });
    return this.e.lot(T);
  }
}
const plat = (f: Forme, o: V3): Forme => ({ V: f.V.map(([x, y, z]): V3 => [o[0] + x, o[1] - z, o[2] + y]), F: f.F });
