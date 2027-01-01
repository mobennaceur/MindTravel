/* La vallée du Nil, en réduction : le fleuve au milieu, et le long de ses rives les lieux de l'histoire. On remonte le courant en s'éloignant. */
import { borne, hasard } from '../moteur/calcul.ts';
import type { Encre, Lot } from '../moteur/encre.ts';
import { bloc, bruit, CL, grille, numero, Tas, tour, tube } from '../moteur/formes.ts';
import type { V3 } from '../moteur/maths.ts';
import { barque, butte, COUL, maison, palmier, rocher } from './choses.ts';

export type Lieu = { k: 'marques' | 'bassins' | 'colosse' | 'frontiere' | 'finale'; x: number; y: number };
/** Le fleuve passe toujours de l'autre côté du lieu. */
const lit = (y: number) => 5.8 * Math.cos((Math.PI * (y - 12)) / 34);
export const LIEUX: Lieu[] = (['marques', 'bassins', 'colosse', 'frontiere', 'finale'] as const).map((k, i) => ({
  k,
  x: i % 2 ? 9 : -9,
  y: 12 + i * 34,
}));
export class Nil {
  fixes: Lot[] = [];
  vifs: Lot[] = [];
  bateau: Lot;
  constructor(e: Encre, fini: (k: Lieu['k']) => boolean) {
    const T = new Tas(),
      q = hasard(11),
      Y0 = -46,
      Y1 = 196,
      loin = (x: number, y: number) => Math.abs(x - lit(y));
    const h = (x: number, y: number) => {
      const d = loin(x, y),
        b = borne((d - 4.1) / 0.9, 0, 1),
        r = Math.abs(x);
      return (
        -1.6 +
        2.3 * b * b * (3 - 2 * b) +
        borne((r - 19) / 5, 0, 1) * 1.4 +
        borne((r - 25) / 4, 0, 1) ** 0.6 * (7 + 2.5 * bruit(y * 0.05, x > 0 ? 3 : 9, 2)) +
        0.12 * bruit(x * 0.3, y * 0.3, 4)
      );
    };
    const vert = (x: number) => Math.abs(x) < 17.5;
    T.aj(
      grille(h, -60, 60, Y0, Y1, 110, 190, (x) => vert(x)),
      '#88A65E',
      { id: numero(), lisse: true, cl: CL.lisse },
    );
    T.aj(
      grille(h, -60, 60, Y0, Y1, 110, 190, (x) => !vert(x)),
      '#E0AC66',
      { id: numero(), lisse: true },
    );
    // des parcelles le long de l'eau
    for (let y = Y0 + 4; y < Y1 - 4; y += 5.2)
      for (const s of [-1, 1])
        for (let k = 0; k < 3; k++) {
          const x0 = lit(y) + s * (5.6 + k * 3.1),
            x1 = x0 + s * 2.8,
            m = (x0 + x1) / 2;
          if (Math.abs(x1) > 17 || q() < 0.34 || LIEUX.some((l) => Math.hypot(m - l.x, (y + 1.6 - l.y) * 0.9) < 8.4)) continue;
          const c = ['#6F9150', '#9DB36A', '#5D3F38', '#C2B46A', '#3E86B4', '#7FA85A', '#7C9B54'][(q() * 7) | 0]!,
            z = 0.78;
          T.aj(
            {
              V: [
                [Math.min(x0, x1), y, z],
                [Math.max(x0, x1), y, z],
                [Math.max(x0, x1), y + 4.7, z],
                [Math.min(x0, x1), y + 4.7, z],
              ],
              F: [[0, 1, 2, 3]],
            },
            c,
            { id: numero() },
          );
        }
    for (let i = 0; i < 34; i++) {
      const y = Y0 + 8 + i * 6.6,
        s = i % 2 ? 1 : -1,
        x = lit(y) + s * (5 + q() * 1.2);
      if (Math.abs(x) < 18) palmier(T, x, y, 0.5, 2.6 + q() * 0.9, i, 1.7, 9);
    }
    const [A, B, C, D, E2] = LIEUX as [Lieu, Lieu, Lieu, Lieu, Lieu],
      z = 0.7;
    // le village noyé et son temple
    for (const s of [-1, 1]) {
      T.aj(bloc(A.x + s * 2.5, A.y + 5.4, z, 4, 2.2, 5.6, 0.35), '#DDBF86', { id: numero() });
      T.aj(bloc(A.x + s * 2.5, A.y + 5.4, z + 5.6, 3.5, 1.7, 0.35, -0.15), '#CFAE74', { id: numero() });
    }
    T.aj(bloc(A.x, A.y + 5.4, z, 1.1, 1.6, 3.4), '#CDAA70', { id: numero() });
    T.aj(
      {
        V: [...Array(28)].map((_, i): V3 => {
          const a = (i * Math.PI * 2) / 28,
            r = 1 + 0.12 * Math.sin(a * 3 + 1);
          return [A.x + 6.4 * r * Math.cos(a), A.y - 2.2 + 4.6 * r * Math.sin(a), z + 0.14];
        }),
        F: [[...Array(28).keys()]],
      },
      '#2F78B8',
      { id: numero() },
    );
    for (const [dx, dy, l, k] of [
      [-3.4, -1.2, 2.3, 1.1],
      [0.4, -3.8, 2.1, 0.8],
      [3.3, -0.8, 2.2, 1.4],
      [0, 0.6, 1.9, 0.5],
    ] as const)
      T.aj(bloc(A.x + dx, A.y - 2.2 + dy, z, l, l * 0.85, k + 0.2, 0.05, 0.2), '#C99A62', { id: numero() });
    // les bassins
    const plein = !fini('bassins');
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 2; i++) {
        const x = B.x - 2.9 + i * 5.8,
          y = B.y - 5 + j * 4.6,
          zz = z + j * 1.1;
        T.aj(
          {
            V: [
              [x - 2.6, y - 2, zz + 0.5],
              [x + 2.6, y - 2, zz + 0.5],
              [x + 2.6, y + 2, zz + 0.5],
              [x - 2.6, y + 2, zz + 0.5],
            ],
            F: [[0, 1, 2, 3]],
          },
          plein ? '#2F78B8' : '#4B3431',
          { id: numero() },
        );
        if (!plein)
          for (let r = 0; r < 4; r++) T.aj(bloc(x, y - 1.35 + r * 0.9, zz + 0.5, 4.4, 0.22, 0.22), '#6F9F4E', { id: numero(), cl: CL.plante });
        const id = numero();
        T.aj(bloc(x, y - 2.3, zz - 1.2, 5.9, 0.6, 2.2, 0.06), COUL.levee, { id });
        for (const s of [-1, 1]) T.aj(bloc(x + s * 2.9, y, zz - 1.2, 0.6, 5, 2.2, 0.06), COUL.levee, { id: numero() });
        if (j === 2) T.aj(bloc(x, y + 2.3, zz - 1.2, 5.9, 0.6, 2.2, 0.06), COUL.levee, { id: numero() });
      }
    // le colosse sur son traîneau
    {
      const x = C.x,
        y = C.y,
        cl = '#EFE0BC',
        b = (dx: number, dy: number, dz: number, l: number, p: number, k: number, f = 0.05) =>
          T.aj(bloc(x + dx, y + dy, z + dz, l, p, k, f), cl, { id: numero() });
      for (const s of [-1, 1]) T.aj(bloc(x + s * 1.5, y - 0.4, z, 0.5, 8.6, 0.55), '#A5692F', { id: numero() });
      b(0, 0.4, 0.55, 3.6, 6, 0.6);
      b(0, 2.2, 1.15, 3.2, 2, 4.6);
      b(0, 0.9, 1.15, 3, 3, 2);
      b(0, 1.3, 3.15, 2.5, 1.5, 2.3, 0.2);
      for (const s of [-1, 1]) {
        b(s * 0.75, -0.9, 1.15, 1, 1, 2);
        b(s * 0.75, 0, 3.05, 1, 2.6, 0.55);
        b(s * 1.4, 0.9, 3.5, 0.5, 0.8, 1.6, 0.05);
      }
      b(0, 1.2, 5.45, 1.35, 1.3, 1.4, 0.15);
      T.aj(bloc(x, y + 1.5, z + 4.9, 2.1, 1.1, 2.1, 0.35), '#2F6FB0', { id: numero() });
      for (const s of [-1, 1])
        T.aj(
          tube(
            [
              [x + s * 0.5, y - 4.6, z + 0.5],
              [x + s * 1.1, y - 8.5, z + 0.9],
            ],
            0.07,
            5,
          ),
          '#F2EAD6',
          { id: numero() },
        );
      for (let i = 0; i < 8; i++) {
        const s = i % 2 ? 1 : -1,
          yy = y - 5.4 - (i >> 1) * 0.95;
        T.aj(bloc(x + s * (0.9 + (i >> 1) * 0.07), yy, z, 0.26, 0.22, 0.55), '#F2EAD6', { id: numero(), cl: CL.gens });
        T.aj(bloc(x + s * (0.9 + (i >> 1) * 0.07), yy + 0.1, z + 0.55, 0.24, 0.22, 0.6), '#7A4528', { id: numero(), cl: CL.gens });
      }
    }
    // Semna : deux forteresses au-dessus des rapides
    {
      const fort = (x: number, y: number, zz: number, l: number, p: number) => {
        const c = '#C08A5A';
        for (const [dx, dy, a, b] of [
          [0, -p / 2, l, 0.8],
          [0, p / 2, l, 0.8],
          [-l / 2, 0, 0.8, p],
          [l / 2, 0, 0.8, p],
        ] as const)
          T.aj(bloc(x + dx, y + dy, zz, a, b, 2.6, 0.06), c, { id: numero() });
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [0, -1],
        ] as const)
          T.aj(bloc(x + (i * l) / 2, y + (j * p) / 2, zz, 1.5, 1.5, 3.5, 0.12), '#CC9868', { id: numero() });
        T.aj(bloc(x + 0.3, y + 0.4, zz, l * 0.4, p * 0.4, 2), '#D8B07A', { id: numero() });
      };
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          r = 2 + (i % 5) * 1.25;
        rocher(T, D.x + r * Math.cos(a), D.y + r * 0.9 * Math.sin(a), 0.6 + (i % 3) * 0.5, 2.3, '#B58C8C', 0.75, i);
      }
      fort(D.x + 0.2, D.y + 0.6, 2.5, 7.4, 6.4);
      const ox = lit(D.y) - 7.4;
      for (let i = 0; i < 6; i++) rocher(T, ox + (i % 3) * 1.8 - 1.6, D.y + 2 + (i >> 1) * 1.7, 0.8, 1.9, '#A87F82', 0.75, 20 + i);
      fort(ox, D.y + 3.6, 1.9, 4.2, 4);
      for (let i = 0; i < 26; i++) {
        const y = D.y - 9 + q() * 20;
        rocher(T, lit(y) + (q() - 0.5) * 7.6, y, -0.1, 0.5 + q() * 0.75, '#B58C8C', 0.7, 40 + i);
      }
    }
    // trois villages sur leurs buttes
    for (const [dx, dy, r] of [
      [-3.6, -3.4, 3],
      [3.6, 0.2, 3.1],
      [-3, 4.8, 2.9],
    ] as const) {
      T.aj(butte(E2.x + dx, E2.y + dy, z - 0.2, r, 1.3), '#B98A5A', { id: numero() });
      for (const [u, v, l, k] of [
        [-0.9, 0.3, 1.4, 1.1],
        [0.8, 0.5, 1.2, 1.5],
        [0.1, -1, 1.3, 0.9],
      ] as const)
        maison(T, E2.x + dx + u, E2.y + dy + v, z + 1.1, l, l * 0.85, k, 0.1);
    }
    // au bout de la vue, les falaises et le ciel
    for (let i = 0; i < 24; i++) {
      const s = i % 2 ? 1 : -1;
      rocher(T, s * (23 + q() * 10), Y0 + 10 + q() * 220, 2 + q() * 3, 1.2 + q() * 2, '#D2A070', 0.75, 70 + i);
    }
    void tour;
    this.fixes.push(e.lot(T));
    const W = new Tas(numero(), CL.eau);
    W.aj(
      grille(() => 0, -13, 13, Y0, Y1, 30, 190),
      '#1E5FA0',
      { lisse: true, ext: (p) => [borne((4.9 - loin(p[0], p[1])) / 2.55, 0, 1) * 255, 255 * borne((6 + Math.min(0.2, h(p[0], p[1]))) / 16, 0, 1)] },
    );
    const w = e.lot(W);
    w.ombre = false;
    const N = new Tas();
    barque(N, 4.4, true, 0.13);
    this.bateau = e.lot(N);
    this.vifs.push(w, this.bateau);
  }
  static lit = lit;
}
