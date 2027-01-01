/* Ta ville, de nos jours, sous la pluie : la vanne au premier plan, et derrière elle la grue, l'horloge, l'antenne et la halle.
   La rivière coule vers nous, au pied de la vanne. L'axe y s'éloigne. */
import { hasard } from '../moteur/calcul.ts';
import type { Encre, Lot } from '../moteur/encre.ts';
import { bloc, bruit, CL, grille, numero, roche, Tas, tour, tube, type Forme } from '../moteur/formes.ts';
import { pose, type M4, type V3 } from '../moteur/maths.ts';
import { barque, rocher } from './choses.ts';

const MURS = ['#C9A27A', '#B98A6A', '#8FA2B8', '#D8C3A0', '#A9707A', '#7F93AE', '#C7B08A', '#9C8AA8'],
  ETEINT = '#2B3560',
  CHAUD = ['#FFD36A', '#FFC04E', '#FFE3A0', '#FFB45A'];
/** Les quartiers qui s'allument et s'éteignent ensemble. */
export const QUARTIER = { ville: 0, signe: 1, force: 2, ciel: 3, vivres: 4, eau: 5, toi: 6, milieu: 7 } as const;
export const ROUE: V3 = [-3.5, -3.4, 20.9],
  R_ROUE = 2.5,
  JALON_V: V3 = [12.2, -0.7, -1];
/** Les cinq pannes, et où les voir. */
export const PANNES = { eau: [-3.5, -2, 9], force: [27, 98, 76], ciel: [-17.5, 47, 54], signe: [17, 73, 62], vivres: [18, 9, 12] } as const;
export class Cite {
  fixes: Lot[] = [];
  vifs: Lot[] = [];
  eau: Lot;
  roue: Lot;
  panneau: Lot;
  charge: Lot;
  constructor(e: Encre) {
    const T = new Tas(),
      Q = new Tas(),
      q = hasard(21),
      entre = (a: number, b: number) => a + q() * (b - a),
      entier = (a: number, b: number) => Math.floor(entre(a, b + 0.999)),
      parmi = <X>(L: readonly X[]) => L[Math.floor(q() * L.length)]!;
    const immeuble = (
      x: number,
      y: number,
      z: number,
      l: number,
      p: number,
      h: number,
      o: { c?: string; pente?: boolean; a?: number; quartier?: number } = {},
    ) => {
      const c = o.c ?? parmi(MURS),
        a = o.a ?? 0,
        id = numero(),
        idf = numero(),
        ca = Math.cos(a),
        sa = Math.sin(a),
        et = 3.1,
        tr = 2.7;
      const f = (u: number, v: number): [number, number] => [x + u * ca - v * sa, y + u * sa + v * ca];
      T.aj(bloc(x, y, z, l, p, h, 0, a), c, { id });
      T.aj(bloc(x, y, z + h, l + 0.5, p + 0.5, 0.55, 0, a), q() < 0.5 ? '#D9D2C4' : c, { id: numero() });
      const nx = Math.max(1, Math.floor((l - 1) / tr)),
        nz = Math.max(1, Math.floor((h - 3.6) / et)),
        V = (A: [number, number], B: [number, number], k: number) => {
          const zz = z + 3.9 + k * et,
            lit = q() < 0.52;
          T.aj(
            {
              V: [
                [A[0], A[1], zz],
                [B[0], B[1], zz],
                [B[0], B[1], zz + 1.75],
                [A[0], A[1], zz + 1.75],
              ],
              F: [[0, 1, 2, 3]],
            },
            lit ? parmi(CHAUD) : ETEINT,
            lit ? { id: idf, cl: CL.vitre, ext: () => [o.quartier ?? 0, 0] } : { id: idf },
          );
        };
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          const u = ((i + 0.5) / nx - 0.5) * (l - 1.2),
            w = tr * 0.3;
          V(f(u - w, -p / 2 - 0.06), f(u + w, -p / 2 - 0.06), k);
        }
      // le côté tourné vers nous, et lui seul : l'autre ne se voit jamais
      const s = x > -1.5 ? -1 : 1,
        ny = Math.max(1, Math.floor((p - 1) / tr));
      for (let i = 0; i < ny; i++)
        for (let k = 0; k < nz; k++) {
          const v = ((i + 0.5) / ny - 0.5) * (p - 1.2),
            w = tr * 0.3;
          V(f(s * (l / 2 + 0.06), v - w * s), f(s * (l / 2 + 0.06), v + w * s), k);
        }
      if (o.pente) {
        const A = [f(-l / 2 - 0.4, -p / 2 - 0.4), f(l / 2 + 0.4, -p / 2 - 0.4), f(l / 2 + 0.4, p / 2 + 0.4), f(-l / 2 - 0.4, p / 2 + 0.4)],
          m1 = f(-l / 2 - 0.4, 0),
          m2 = f(l / 2 + 0.4, 0),
          zz = z + h + 0.5;
        T.aj(
          {
            V: [...A.map(([a, b]): V3 => [a, b, zz]), [m1[0], m1[1], zz + p * 0.42], [m2[0], m2[1], zz + p * 0.42]],
            F: [
              [0, 1, 5, 4],
              [2, 3, 4, 5],
              [0, 4, 3],
              [1, 2, 5],
            ],
          },
          '#7A4B52',
          { id: numero() },
        );
      } else
        for (let i = entier(1, 3); i > 0; i--) {
          const g = f(entre(-l * 0.3, l * 0.3), entre(-p * 0.3, p * 0.3));
          T.aj(bloc(g[0], g[1], z + h + 0.5, entre(1.4, 3), entre(1.4, 3), entre(1, 2.6), 0, a), '#8C93A6', { id: numero() });
        }
    };
    // la ville en gradins
    (
      [
        [26, 6.5, 13, 22],
        [48, 13, 16, 30],
        [74, 22, 20, 40],
        [104, 33, 20, 44],
        [140, 45, 16, 40],
      ] as const
    ).forEach(([y, z, h0, h1], r) => {
      for (let x = -46 - r * 9; x < 46 + r * 9;) {
        const l = entre(8, 14),
          m = x + l / 2;
        if (!(r === 0 && m > -12 && m < 13) && !(r === 1 && m > -26 && m < -9) && !(r === 2 && m > 9 && m < 25))
          immeuble(m, y + entre(-2, 2), z - 1, l - 0.8, entre(9, 13), entre(h0, h1), {
            pente: q() < 0.33,
            a: entre(-0.05, 0.05),
            quartier: r === 0 ? QUARTIER.eau : r === 1 ? QUARTIER.milieu : QUARTIER.ville,
          });
        x += l + entre(0.2, 2.2);
      }
      T.aj(
        {
          V: [
            [-160, y - 9, z],
            [160, y - 9, z],
            [160, y + 30, z],
            [-160, y + 30, z],
            [-160, y - 9, z - 16],
            [160, y - 9, z - 16],
          ],
          F: [
            [0, 1, 2, 3],
            [4, 5, 1, 0],
          ],
        },
        '#6F7690',
        { id: numero() },
      );
    });
    // le quai et les deux piles
    for (const [x0, x1] of [
      [-90, -10.5],
      [3.5, 90],
    ] as const)
      Q.aj(bloc((x0 + x1) / 2, 9, -8, x1 - x0, 18, 14.4, 0.3), '#B9AFA6', { id: numero() });
    Q.aj(
      {
        V: [
          [-90, 0, 6.4],
          [90, 0, 6.4],
          [90, 18, 6.4],
          [-90, 18, 6.4],
        ],
        F: [[0, 1, 2, 3]],
      },
      '#A79FA0',
      { id: numero() },
    );
    for (const x of [-12, 5]) {
      Q.aj(bloc(x, -1.2, -7, 4.6, 7, 25, 0.5), '#D9CDBB', { id: numero() });
      Q.aj(bloc(x, -1.2, 18, 5.6, 8, 1.4, 0.1), '#C9BBA6', { id: numero() });
      Q.aj(bloc(x, -1.2, 19.4, 3.6, 4.6, 3.2, 0.1), '#8FA2B8', { id: numero() });
    }
    Q.aj(bloc(-3.5, -1.2, 16.4, 13.4, 3.4, 2), '#C9BBA6', { id: numero() });
    for (const x of [-7.8, 0.8])
      Q.aj(
        tube(
          [
            [x, -1.6, 15.4],
            [x, -1.6, 24],
          ],
          0.28,
          8,
        ),
        '#2B3560',
        { id: numero() },
      );
    // l'échelle des hauteurs
    const ide = numero();
    for (let i = 0; i < 13; i++) Q.aj(bloc(9.6, -0.05, -0.8 + i * 0.56, i % 5 === 0 ? 1.5 : 0.8, 0.12, 0.11), '#FFF6DC', { id: ide });
    for (const x of LAMPES) {
      Q.aj(
        tube(
          [
            [x, 4, 6.4],
            [x, 4, 11.6],
            [x + 0.5, 3, 12.2],
          ],
          0.13,
          6,
        ),
        '#2B3560',
        { id: numero() },
      );
      Q.aj(
        tour(
          [
            [0.34, 0],
            [0.46, 0.3],
            [0.2, 0.55],
          ],
          8,
          x + 0.55,
          2.8,
          11.7,
        ),
        '#FFD98A',
        { id: numero(), cl: CL.vitre, ext: () => [x === LAMPES[LA_TIENNE] ? QUARTIER.toi : QUARTIER.eau, 0] },
      );
    }
    // deux feux sur la vanne
    for (const x of [-12, 5])
      Q.aj(bloc(x, -5.15, 13.2, 1.1, 0.5, 1.5, 0.08), '#FFD98A', { id: numero(), cl: CL.vitre, ext: () => [QUARTIER.eau, 0] });
    ([-19.6, -25, 29, 34] as const).forEach((x, i) => {
      Q.aj(
        tube(
          [
            [x, 8, 6.4],
            [x + 0.2, 8, 10],
          ],
          0.3,
          6,
        ),
        '#6B4A2C',
        { id: numero() },
      );
      rocher(Q, x, 8, 12.2, 3, '#4E8C5A', 0.9, 60 + i);
      rocher(Q, x + 1.6, 8.4, 11, 2.1, '#5E9C62', 0.9, 70 + i);
    });
    // la grue
    const [gx, gy, gz] = [2.5, 100, 30],
      idg = numero(),
      C = (x: number, y: number, z: number, r: number): V3[] => [
        [x - r, y - r, z],
        [x + r, y - r, z],
        [x + r, y + r, z],
        [x - r, y + r, z],
      ],
      OR = '#F2A72E',
      g = (f: Forme, c: string) => T.aj(f, c, { id: idg });
    for (let k = 0; k < 15; k++) {
      const A = C(gx, gy, gz + k * 4.6, 1.5),
        B = C(gx, gy, gz + (k + 1) * 4.6, 1.5);
      for (let i = 0; i < 4; i++) {
        g(tube([A[i]!, B[i]!], 0.26, 4), OR);
        if (i < 2) {
          g(tube([A[i]!, B[(i + 1) % 4]!], 0.17, 4), OR);
          g(tube([B[i]!, B[(i + 1) % 4]!], 0.17, 4), OR);
        }
      }
    }
    const zg = gz + 69;
    T.aj(bloc(gx + 2.4, gy - 1, zg - 3.6, 2.8, 2.8, 3.4, 0.1), '#D9D2C4', { id: numero() });
    g(
      tube(
        [
          [gx, gy, zg],
          [gx, gy, zg + 9],
        ],
        0.5,
        4,
      ),
      OR,
    );
    for (let k = 0; k < 17; k++) {
      const x0 = gx - 13 + k * 3,
        x1 = x0 + 3;
      g(
        tube(
          [
            [x0, gy - 1, zg],
            [x1, gy - 1, zg],
          ],
          0.24,
          4,
        ),
        OR,
      );
      g(
        tube(
          [
            [x0, gy, zg + 2.2],
            [x1, gy, zg + 2.2],
          ],
          0.24,
          4,
        ),
        OR,
      );
      g(
        tube(
          [
            [x0, gy - 1, zg],
            [(x0 + x1) / 2, gy, zg + 2.2],
            [x1, gy - 1, zg],
          ],
          0.15,
          4,
        ),
        OR,
      );
    }
    for (const x of [gx - 12, gx + 34])
      g(
        tube(
          [
            [gx, gy, zg + 9],
            [x, gy, zg + 2],
          ],
          0.13,
          4,
        ),
        '#8C93A6',
      );
    T.aj(bloc(gx - 11, gy, zg - 3.6, 3.6, 3, 3.4), '#8C93A6', { id: numero() });
    const feu = (x: number, y: number, z: number, r: number, c: string, k: number) =>
      T.aj(bloc(x, y, z, r, r, r, 0.05), c, { id: numero(), cl: CL.vitre, ext: () => [k, 0] });
    for (let k = 0; k < 6; k++) feu(gx - 9 + k * 8.6, gy - 1.5, zg - 1.5, 1.5, '#FFD36A', QUARTIER.force);
    feu(gx, gy, zg + 9, 1.9, '#FF6A3C', QUARTIER.force);
    const H = new Tas(numero());
    H.aj(
      tube(
        [
          [0, 0, 0],
          [0, 0, -20],
        ],
        0.15,
        4,
      ),
      '#8C93A6',
    );
    H.aj(
      tube(
        [
          [-3.5, 0, -23.2],
          [0, 0, -20],
          [3.5, 0, -23.2],
        ],
        0.13,
        4,
      ),
      '#8C93A6',
    );
    H.aj(bloc(0, 0, -26, 8, 3.4, 2.8), '#D9CDBB', { id: numero() });
    this.charge = e.lot(H);
    // l'horloge
    const [hx, hy, hz] = [-17.5, 47, 12];
    T.aj(bloc(hx, hy, hz, 9, 9, 37, 0.5), '#D2B48C', { id: numero() });
    T.aj(bloc(hx, hy, hz + 37, 10.4, 10.4, 1.4), '#E4D3B0', { id: numero() });
    T.aj(bloc(hx, hy, hz + 38.4, 8.6, 8.6, 9, 0.3), '#D2B48C', { id: numero() });
    T.aj(
      {
        V: [
          [hx - 5.2, hy - 5.2, hz + 47.4],
          [hx + 5.2, hy - 5.2, hz + 47.4],
          [hx + 5.2, hy + 5.2, hz + 47.4],
          [hx - 5.2, hy + 5.2, hz + 47.4],
          [hx, hy, hz + 61],
        ],
        F: [
          [0, 1, 4],
          [1, 2, 4],
          [2, 3, 4],
          [3, 0, 4],
        ],
      },
      '#3E6C8E',
      { id: numero() },
    );
    const face = tour(
        [
          [3.3, 0],
          [3.3, 0.3],
        ],
        30,
      ),
      ZC = hz + 42.9,
      idh = numero();
    T.aj({ V: face.V.map(([a, b, c]): V3 => [hx + a, hy - 4.55 - c, ZC + b]), F: face.F }, '#FFEFC4', {
      id: numero(),
      cl: CL.vitre,
      ext: () => [QUARTIER.ciel, 0],
    });
    T.aj(
      tube(
        [...Array(33)].map((_, i): V3 => [hx + 3.3 * Math.cos((i * Math.PI) / 16), hy - 4.9, ZC + 3.3 * Math.sin((i * Math.PI) / 16)]),
        0.24,
        6,
      ),
      '#2B2238',
      { id: numero() },
    );
    for (const [a, l, w] of [
      [2.2, 2.5, 0.16],
      [0.6, 1.7, 0.22],
    ] as const)
      T.aj(
        tube(
          [
            [hx, hy - 5.1, ZC],
            [hx + l * Math.cos(a), hy - 5.1, ZC + l * Math.sin(a)],
          ],
          w,
          5,
        ),
        '#2B2238',
        { id: idh },
      );
    for (let i = 0; i < 5; i++)
      T.aj(bloc(hx, hy - 4.6, hz + 8 + i * 5.4, 1.5, 0.3, 3), CHAUD[i % 4]!, { id: idh, cl: CL.vitre, ext: () => [QUARTIER.ciel, 0] });
    // l'antenne
    const [ax, ay, az] = [17, 73, 21],
      zt = az + 27.5,
      ida = numero();
    immeuble(ax, ay, az, 13, 11, 27, { c: '#8FA2B8', quartier: QUARTIER.signe });
    feu(ax, ay, zt + 49.4, 1.9, '#FF6A3C', QUARTIER.signe);
    feu(ax, ay - 1.6, zt + 21, 1.5, '#FF6A3C', QUARTIER.signe);
    for (let k = 0; k < 9; k++) {
      const A = C(ax, ay, zt + k * 4.4, 2.6 * (1 - k / 10)),
        B = C(ax, ay, zt + (k + 1) * 4.4, 2.6 * (1 - (k + 1) / 10));
      for (let i = 0; i < 4; i++) {
        T.aj(tube([A[i]!, B[i]!], 0.22, 4), k % 2 ? '#B5524A' : '#F2EAD6', { id: ida });
        if (i < 2) {
          T.aj(tube([A[i]!, B[(i + 1) % 4]!], 0.15, 4), '#8C93A6', { id: ida });
          T.aj(tube([B[i]!, B[(i + 1) % 4]!], 0.15, 4), '#8C93A6', { id: ida });
        }
      }
    }
    T.aj(
      tube(
        [
          [ax, ay, zt + 39],
          [ax, ay, zt + 50],
        ],
        0.22,
        5,
      ),
      '#F2EAD6',
      { id: ida },
    );
    for (const [dx, dz, r] of [
      [-3.4, 8, 2.1],
      [3.2, 15, 1.7],
      [-2.4, 22, 1.4],
    ] as const) {
      const d = tour(
        [
          [0.05, 0.8],
          [r * 0.6, 0.5],
          [r, 0],
        ],
        18,
        0,
        0,
        0,
        false,
      );
      T.aj({ V: d.V.map(([a, b, c]): V3 => [ax + dx + a, ay - 2.4 - (0.9 - c), zt + dz + b]), F: d.F }, '#E4E8F0', { id: numero() });
    }
    // la halle aux vivres
    for (let i = 0; i < 2; i++) {
      const x = 14.6 + i * 6.6,
        n = 14,
        R = 3.15,
        V: V3[] = [],
        F: number[][] = [];
      for (let k = 0; k < n; k++) {
        const t = (Math.PI * k) / (n - 1),
          z = 10 + 3.4 * Math.sin(t);
        V.push([x - R * Math.cos(t), 9, z], [x - R * Math.cos(t), 20, z]);
      }
      V.push([x - R, 9, 6.4], [x + R, 9, 6.4]);
      for (let k = 0; k < n - 1; k++) F.push([2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1]);
      F.push([2 * n, 2 * n + 1, ...[...Array(n).keys()].reverse().map((k) => 2 * k)]);
      Q.aj({ V, F }, '#7FA07A', { id: numero() });
      const idw = numero();
      for (const u of [-1.5, 0, 1.5])
        Q.aj(bloc(x + u, 8.95, 7, 0.9, 0.1, u ? 3.2 : 4), CHAUD[2]!, { id: idw, cl: CL.vitre, ext: () => [QUARTIER.vivres, 0] });
    }
    // des nuages lourds, plats dessous : des feuilles découpées, très loin
    for (const [y, z, l, h, s, x] of [
      [420, 118, 300, 26, 3, -40],
      [440, 160, 360, 30, 8, 60],
      [460, 205, 420, 34, 13, -20],
      [430, 88, 200, 13, 21, 70],
    ] as const) {
      const n = 60,
        V: V3[] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          b = Math.sin(Math.PI * u) ** 0.4;
        V.push(
          [x + (u - 0.5) * l, y, z + 1.5 * Math.sin(u * 9 + s)],
          [x + (u - 0.5) * l, y, z + 0.5 + h * b * (0.25 + 0.95 * Math.abs(bruit(u * 5.5, s, 3)) ** 0.8)],
        );
      }
      T.aj({ V, F: [...Array(n).keys()].map((i) => [2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1]) }, '#1E3A78', { id: numero(), cl: CL.lisse });
    }
    const fond = e.lot(T);
    fond.ombre = false;
    this.fixes.push(fond, e.lot(Q));
    // une péniche à l'amarre
    const P = new Tas();
    barque(P, 13, false, 0.15, '#7A4B52');
    P.aj(bloc(-1, 0, 1.3, 4.6, 2.2, 2.2, 0.1), '#E4D3B0', { id: numero() });
    this.peniche = e.lot(P);
    // la vanne et sa roue
    const v = new Tas(numero());
    v.aj(bloc(-3.5, -1.6, 0, 12.6, 1, 17.4, 0), '#3E7C8E');
    const idv = numero();
    for (let i = 0; i < 6; i++) v.aj(bloc(-3.5, -2.3, 0.9 + i * 2.6, 12.6, 0.55, 0.75), '#5AA0AE', { id: idv });
    for (let i = 0; i < 5; i++) v.aj(bloc(-9.1 + i * 2.8, -2.3, 0, 0.5, 0.5, 17.4), '#5AA0AE', { id: idv });
    this.panneau = e.lot(v);
    const R = new Tas(numero());
    R.aj(
      tube(
        [...Array(33)].map((_, i): V3 => [R_ROUE * Math.cos((i * Math.PI) / 16), 0, R_ROUE * Math.sin((i * Math.PI) / 16)]),
        0.38,
        8,
      ),
      OR,
    );
    for (let k = 0; k < 3; k++) {
      const t = (k * Math.PI) / 3,
        c = Math.cos(t) * R_ROUE * 0.95,
        s = Math.sin(t) * R_ROUE * 0.95;
      R.aj(
        tube(
          [
            [-c, 0, -s],
            [c, 0, s],
          ],
          0.25,
          6,
        ),
        OR,
      );
    }
    R.aj(
      tube(
        [
          [0, -0.5, 0],
          [0, 1.6, 0],
        ],
        0.5,
        9,
      ),
      '#C77F1E',
      { id: numero() },
    );
    this.roue = e.lot(R);
    const W = new Tas(numero(), CL.eau);
    W.aj(
      grille(() => 0, -400, 400, -130, -0.2, 10, 6),
      '#2A5E9C',
    );
    this.eau = e.lot(W);
    this.eau.ombre = false;
    this.vifs.push(this.eau, this.panneau, this.roue, this.charge, this.peniche);
    void roche;
  }
  private peniche: Lot;
  /** h : hauteur de l'eau en mètres ; r : angle de la roue ; o : ouverture de la vanne, en mètres ; t : le temps, pour ce qui se balance. */
  pose(h: number, r: number, o: number, t: number) {
    pose([0, 0, h], 0, 1, this.eau.MO);
    pose([0, 0, o], 0, 1, this.panneau.MO);
    const c = Math.cos(r),
      s = Math.sin(r);
    tourneY(this.roue.MO, c, s, ROUE);
    const b = 0.05 * Math.sin(t * 0.7) + 0.02 * Math.sin(t * 1.9);
    tourneY(this.charge.MO, Math.cos(b), Math.sin(b), [27.5, 100, 99]);
    pose([-31, -20, h + 0.1 + 0.08 * Math.sin(t * 1.1)], 0.15, 1, this.peniche.MO);
  }
}
/** Une rotation autour de l'axe qui s'éloigne, puis un déplacement. */
function tourneY(M: M4, c: number, s: number, p: V3) {
  M.fill(0);
  M[0] = c;
  M[2] = s;
  M[5] = 1;
  M[8] = -s;
  M[10] = c;
  M[12] = p[0];
  M[13] = p[1];
  M[14] = p[2];
  M[15] = 1;
}
export const LAMPES = [-22, -17.2, 9.4, 17.6, 24, 36] as const;
/** Le lampadaire près de toi : il ne s'éteint jamais. */
export const LA_TIENNE = 3;
