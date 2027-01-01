/* Les bassins en gradins au bord du Nil. Le fleuve est devant nous ; chaque rangée de bassins monte d'une marche vers le fond.
   Une marque vaut un demi-mètre. Le décor est fixe ; les digues, l'eau et les semis bougent. */
import { borne, hasard } from '../moteur/calcul.ts';
import type { Encre, Lot } from '../moteur/encre.ts';
import { auBord, bloc, bruit, CL, grille, numero, plaque, Tas, tour, type Forme } from '../moteur/formes.ts';
import { pose, vers, type V3 } from '../moteur/maths.ts';
import { MARCHE, passages, TIENT } from '../missions/eau.ts';
import { barque, butte, COUL, maison, palmier, rocher } from './choses.ts';

export const MARQUE = 0.5;
type P2 = [number, number];
export type Bassin = { i: number; col: number; rang: number; fond: number; P: P2[]; c: P2; eau: Lot; semis: Lot; nFond: number };
export type Digue = {
  k: number;
  a: number;
  b: number; // du bassin a vers le bassin b ; b = -1 : le fleuve
  P: P2[];
  lot: Lot;
  id: number;
  milieu: V3;
  ouvert: number;
  dessine: number;
  chute: Lot;
  n: P2;
  zs: number;
  larg: number;
  hautA: number;
  hautB: number;
  crete: number;
  rompue: number;
};
export type Plan = { cols: 1 | 2; rangs: number; graine: number; village?: number };
const LY = 15;

export class Terrasse {
  bassins: Bassin[] = [];
  digues: Digue[] = [];
  /** Digues du pourtour, sans passage. */
  fixes: Lot[] = [];
  vifs: Lot[] = [];
  fleuve: Lot;
  /** Niveau du fleuve, en marques au-dessus du fond le plus bas. */
  niveau = 3;
  X: number[];
  Y: number[];
  private n: P2[][] = [];
  /** Le dernier mur, tout au fond, par colonne. */
  private dos: P2[][] = [];
  private T = new Tas();
  haut: number;
  constructor(
    private e: Encre,
    public plan: Plan,
  ) {
    const { cols, rangs, graine } = plan,
      q = hasard(graine),
      L = cols === 2 ? 13.2 : 16.5;
    this.X = cols === 2 ? [-L, 0, L] : [-L / 2, L / 2];
    this.Y = [...Array(rangs + 1)].map((_, j) => j * LY);
    this.haut = rangs * MARCHE * MARQUE + TIENT * MARQUE - MARCHE * MARQUE;
    for (let i = 0; i <= cols; i++) {
      this.n.push([]);
      for (let j = 0; j <= rangs; j++)
        this.n[i]!.push([this.X[i]! + (i > 0 && i < cols ? (q() - 0.5) * 2 : (q() - 0.5) * 0.8), this.Y[j]! + (j > 0 ? (q() - 0.5) * 1.6 : 0)]);
    }
    const chemin = (a: P2, b: P2, m: number): P2[] => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          nx = -(b[1] - a[1]) / l,
          ny = (b[0] - a[0]) / l,
          k = (q() - 0.5) * 1.3,
          f = (q() - 0.5) * 0.7;
        return [...Array(m)].map((_, i) => {
          const t = i / (m - 1),
            o = k * Math.sin(Math.PI * t) + f * Math.sin(2 * Math.PI * t);
          return [a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o];
        });
      },
      N = this.n,
      H: P2[][][] = [], // digues en travers, H[i][j]
      V: P2[][][] = []; // digues en long, V[i][j]
    for (let i = 0; i < cols; i++) H.push([...Array(rangs + 1)].map((_, j) => chemin(N[i]![j]!, N[i + 1]![j]!, 25)));
    for (let i = 0; i <= cols; i++) V.push([...Array(rangs)].map((_, j) => chemin(N[i]![j]!, N[i]![j + 1]!, 25)));
    for (let i = 0; i < cols; i++) this.dos.push(H[i]![rangs]!);
    const num = (i: number, j: number) => j * cols + i,
      fond = (j: number) => j * MARCHE * MARQUE;
    for (let j = 0; j < rangs; j++)
      for (let i = 0; i < cols; i++) {
        const P = [
            ...H[i]![j]!.slice(0, -1),
            ...V[i + 1]![j]!.slice(0, -1),
            ...H[i]![j + 1]!.slice().reverse().slice(0, -1),
            ...V[i]![j]!.slice().reverse().slice(0, -1),
          ],
          c: P2 = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
        this.bassins.push({ i: num(i, j), col: i, rang: j, fond: fond(j), P, c, eau: e.lot(), semis: e.lot(), nFond: numero() });
      }
    // les passages : vers le fleuve, de rangée en rangée, puis d'une colonne à l'autre (le même ordre que le calcul de l'eau)
    const passe = (a: number, b: number, P: P2[], n: P2, hautA: number, hautB: number) => {
      const m = P[12]!,
        crete = Math.max(hautA, hautB) + TIENT * MARQUE + 0.25;
      this.digues.push({
        k: this.digues.length,
        a,
        b,
        P,
        lot: e.lot(),
        id: numero(),
        milieu: [m[0], m[1], crete],
        ouvert: 0,
        dessine: -1,
        chute: e.lot(),
        n,
        zs: Math.max(hautA, hautB),
        larg: 2.5,
        hautA,
        hautB,
        crete,
        rompue: 0,
      });
    };
    for (const { a, b } of passages(plan)) {
      const i = a % cols,
        j = Math.floor(a / cols);
      if (b < 0) passe(a, b, H[i]![0]!, [0, -1], fond(0), -4);
      else if (b < a) passe(a, b, H[i]![j]!, [0, -1], fond(j), fond(j - 1));
      else passe(a, b, V[1]![j]!, [1, 0], fond(j), fond(j));
    }
    this.fleuve = e.lot();
    this.decor(H, V);
    for (const d of this.digues) {
      this.trace(d);
      this.vifs.push(d.lot, d.chute);
      d.chute.ombre = false;
    }
    for (const b of this.bassins) {
      b.eau.ombre = b.semis.ombre = false;
      b.semis.vu = false;
      this.vifs.push(b.eau, b.semis);
    }
    this.fleuve.ombre = false;
    this.vifs.push(this.fleuve);
  }
  /** Le fond d'un bassin, un peu bosselé : quand l'eau baisse, le limon apparaît par îlots. */
  sol(b: Bassin, x: number, y: number) {
    return b.fond + 0.09 * bruit(x * 0.32, y * 0.32, b.i + 3, 3) - 0.05;
  }
  private decor(H: P2[][][], V: P2[][][]) {
    const { e, plan } = this,
      { cols, rangs } = plan,
      T = new Tas(),
      q = hasard(plan.graine + 9),
      xg = this.X[0]!,
      xd = this.X[cols]!,
      yf = this.Y[rangs]!,
      pente = (y: number) => 2.9 + borne(y / yf, 0, 1.06) * (rangs - 1) * MARCHE * MARQUE;
    // fonds, avec leur relief
    for (const b of this.bassins) {
      const x = b.P.map((p) => p[0]),
        y = b.P.map((p) => p[1]);
      T.aj(
        grille((u, v) => this.sol(b, u, v), Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y), 26, 24),
        COUL.limon,
        { id: b.nFond, lisse: true, cl: CL.lisse },
      );
    }
    // pourtour
    const bord = (P: P2[], n: P2, dedans: number, dehors: number) =>
      this.levee(T, P, n, dedans, dehors, dedans + TIENT * MARQUE + 0.25, numero(), null);
    for (let j = 0; j < rangs; j++) {
      bord(V[0]![j]!, [-1, 0], j * MARCHE * MARQUE, -1);
      bord(V[cols]![j]!, [1, 0], j * MARCHE * MARQUE, -1);
    }
    for (let i = 0; i < cols; i++) bord(H[i]![rangs]!, [0, 1], (rangs - 1) * MARCHE * MARQUE, 2);
    // bornes rondes aux croisements : elles cachent les raccords
    for (let i = 0; i <= cols; i++)
      for (let j = 0; j <= rangs; j++) {
        const z = Math.min(j, rangs - 1) * MARCHE * MARQUE + TIENT * MARQUE + 0.25,
          p = this.n[i]![j]!;
        T.aj(
          tour(
            [
              [2.0, -5 - j * 3.5],
              [1.28, 0],
              [1.1, 0.16],
              [0.02, 0.2],
            ],
            14,
            p[0],
            p[1],
            z,
          ),
          COUL.levee,
          { id: numero(), cl: CL.terre },
        );
      }
    // berges : champs à gauche, désert à droite
    const idg = numero(),
      idd = numero(),
      idh = numero();
    T.aj(
      grille(
        (x, y) => {
          const d = borne((y + 1.5) / 3, 0, 1);
          return (pente(y) + borne((xg - 3 - x) / 30, 0, 1) * 1.5 + 0.14 * bruit(x * 0.3, y * 0.3, 2)) * d - 4.5 * (1 - d);
        },
        xg - 90,
        xg - 0.9,
        -2,
        yf + 14,
        44,
        40,
      ),
      '#7C9B54',
      { id: idg, lisse: true, cl: CL.lisse },
    );
    T.aj(
      grille(
        (x, y) => {
          const d = borne((y + 1.5) / 3, 0, 1);
          return (
            (pente(y) + borne((x - xd - 2) / 9, 0, 1) * 1.7 + borne((x - xd - 12) / 12, 0, 1) * 7 + 0.3 * bruit(x * 0.2, y * 0.2, 4)) * d -
            4.5 * (1 - d)
          );
        },
        xd + 0.9,
        xd + 110,
        -2,
        yf + 14,
        50,
        40,
      ),
      '#E0AC66',
      { id: idd, lisse: true, cl: CL.lisse },
    );
    const zh = pente(yf) + 0.2;
    T.aj(
      grille(
        (x, y) => zh + 0.12 * bruit(x * 0.2, y * 0.2, 7) + borne((x - xd - 12) / 12, 0, 1) * 7.5 * borne((130 - y) / 40, 0, 1),
        xg - 90,
        xd + 110,
        yf + 0.9,
        yf + 15,
        40,
        8,
      ),
      '#8AA35C',
      { id: idh, lisse: true, cl: CL.lisse },
    );
    // la vallée : parcelles rangées jusqu'à l'horizon
    T.aj(
      {
        V: [
          [-700, yf + 13, zh - 0.3],
          [700, yf + 13, zh - 0.3],
          [900, 1000, zh - 0.3],
          [-900, 1000, zh - 0.3],
        ],
        F: [[0, 1, 2, 3]],
      },
      '#8AA35C',
      { id: numero() },
    );
    let y = yf + 16;
    while (y < 620) {
      const p = 7 * (1 + (y - yf) / 90);
      let x = -70 - (y - yf) * 0.75;
      const fx = xd + 16 + (y - yf) * 0.42;
      while (x < fx) {
        const l = (6 + q() * 8) * (1 + (y - yf) / 130),
          c = ['#6F9150', '#9DB36A', '#5D3F38', '#C2B46A', '#3E86B4', '#7FA85A', '#7C9B54', '#88A65E'][(q() * 8) | 0]!;
        if (q() < 0.84)
          T.aj(
            {
              V: [
                [x + 0.4, y + 0.4, zh],
                [x + l - 0.4, y + 0.3, zh],
                [x + l - 0.5, y + p - 0.4, zh],
                [x + 0.5, y + p - 0.5, zh],
              ],
              F: [[0, 1, 2, 3]],
            },
            c,
            { id: numero() },
          );
        x += l;
      }
      y += p;
    }
    // le fleuve au loin, les falaises, la pyramide
    T.aj(
      plaque([
        [-900, yf + 120, zh + 0.1],
        [-95, yf + 120, zh + 0.1],
        [-78, yf + 190, zh + 0.1],
        [-150, yf + 420, zh + 0.1],
        [-130, 900, zh + 0.1],
        [-900, 900, zh + 0.1],
      ]),
      '#2F78B8',
      { id: numero() },
    );
    for (const s of [-1, 1])
      T.aj(
        grille(
          (x, v) =>
            46 *
              borne((v - (s > 0 ? 520 : 600) - 60 * bruit(x * 0.006, 5 * s, 3, 4) - Math.abs(x - 40) * 0.35) / 26, 0, 1) ** 0.55 *
              (1 + 0.12 * bruit(x * 0.02, v * 0.02, 6)) *
              borne(s < 0 ? (-60 - x) / 90 : (x - 38) / 40, 0, 1) ** 0.5 +
            zh -
            1,
          s > 0 ? 40 : -620,
          s > 0 ? 620 : -72,
          330,
          760,
          120,
          44,
        ),
        '#D8A878',
        { id: numero() },
      );
    T.aj(bloc(88, 470, zh, 88, 88, 52, 43.8, 0.3), '#C48F5E', { id: numero() });
    for (const [x, v, h] of [
      [xg - 4.5, 9, 6.2],
      [xg - 3.4, 14, 6.8],
      [xg - 7, 27, 5.8],
      [xg - 4, 33, 6.2],
      [xg - 11, 20, 6.6],
      [xg - 16, 6, 6.4],
      [xd + 4.6, 5, 6],
      [xd + 6, 9, 6.8],
      [xd + 5, 31, 6.2],
      [xg + 3, yf + 9, 6],
      [xg - 12, yf + 14, 6.6],
      [xd - 1, yf + 12, 6.4],
      [xd + 9, yf + 7, 6],
      [-3, yf + 24, 6.8],
      [xg - 20, yf + 30, 7],
      [12, yf + 40, 7],
      [xg - 34, 24, 6.6],
      [xg - 27, 37, 6.2],
      [28, yf + 30, 7.2],
      [-22, yf + 54, 7.4],
    ] as const)
      palmier(T, x, v, (v > yf ? zh : pente(v)) - 0.3, h, Math.round(x * 3 + v));
    for (const [i, x, v, l] of [
      [0, xd + 7.6, 16, 3.2],
      [1, xd + 11, 21, 2.6],
      [2, xg - 9.5, 30, 3],
      [3, xd + 9, 38, 3.2],
      [4, 7, yf + 22, 3.4],
      [5, 11.5, yf + 25, 2.8],
      [6, 3.5, yf + 27, 2.6],
    ] as const)
      maison(
        T,
        x,
        v,
        (v > yf ? zh : pente(v)) + (x > xd + 3 && v < yf ? 0.9 + borne((x - xd - 12) / 12, 0, 1) * 7 : 0),
        l,
        l * 0.8,
        2.1,
        0.15 * (i % 3),
        '#D3A66C',
      );
    for (let i = 0; i < 9; i++) rocher(T, xd + 2 + q() * 7, -2.6 + q() * 2.4, -1.5 + q() * 3, 0.9 + q() * 1.5, '#B58C8C', 0.7, i);
    // le lit du fleuve : des bancs de sable qui sortent quand l'eau baisse
    const lit = (x: number, v: number) =>
      -3.6 +
      2.5 * Math.exp(-(((x + 11) / 7) ** 2 + ((v + 13) / 4) ** 2)) +
      2.1 * Math.exp(-(((x - 15) / 8) ** 2 + ((v + 9) / 4.5) ** 2)) +
      0.25 * bruit(x * 0.25, v * 0.25, 8, 3);
    T.aj(grille(lit, xg - 90, xd + 90, -60, 0.6, 90, 44), '#C79A5E', { id: numero(), lisse: true, cl: CL.lisse });
    const F = new Tas(numero(), CL.eau);
    F.aj(
      grille(() => 0, xg - 90, xd + 90, -60, 0.4, 90, 44),
      '#1E5FA0',
      { lisse: true, ext: (p) => [borne((-p[1] - 1.15) / 2.55, 0, 1) * 255, borne(((lit(p[0], p[1]) + 6) / 16) * 255, 0, 255)] },
    );
    this.fleuve.charge(F);
    // le village, sur sa butte, au milieu d'un bassin
    if (plan.village !== undefined) {
      const b = this.bassins[plan.village]!,
        [x, v] = [b.c[0] + 1.2, b.c[1] + 1.4],
        h = 3.05;
      T.aj(butte(x, v, b.fond - 0.2, 4.3, h + 0.2), '#B98A5A', { id: numero() });
      (
        [
          [-1.7, 0.7, 2.6, 2, 1.7, 0.1],
          [1.5, 1.4, 2.3, 2.1, 2.3, -0.1],
          [0.3, -1.4, 2.4, 1.8, 1.5, 0.05],
          [-2, -1.9, 1.7, 1.6, 1.3, 0.2],
          [2.6, -0.9, 1.6, 1.6, 1.6, -0.2],
          [-0.4, 2.7, 2.2, 1.7, 1.6, 0],
        ] as const
      ).forEach(([dx, dy, l, p, k, a]) => maison(T, x + dx, v + dy, b.fond + h, l, p, k, a));
      palmier(T, x + 3.4, v + 2.2, b.fond + h - 0.5, 5.2, 5, 2.6);
    }
    this.fixes.push(e.lot(T));
  }
  /** Une levée de terre le long d'un chemin. n : vers le dehors (ou l'aval). passage : sa largeur, son seuil, son ouverture. */
  levee(T: Tas, P: P2[], n: P2, zi: number, ze: number, crete: number, id: number, passage: { z: number; l: number; o: number } | null) {
    const V: V3[] = [],
      F: number[][] = [],
      m = P.length,
      l = 0.78,
      K = 6;
    let S = 0;
    const s = P.map((p, i) => (i ? (S += Math.hypot(p[0] - P[i - 1]![0], p[1] - P[i - 1]![1])) : 0));
    for (let i = 0; i < m; i++) {
      const a = P[Math.max(0, i - 1)]!,
        b = P[Math.min(m - 1, i + 1)]!,
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let nx = (b[1] - a[1]) / L,
        ny = -(b[0] - a[0]) / L;
      if (nx * n[0] + ny * n[1] < 0) [nx, ny] = [-nx, -ny];
      let z = crete;
      if (passage) {
        const d = Math.abs(s[i]! - S / 2),
          k = borne((passage.l / 2 + 0.5 - d) / 0.55, 0, 1) * passage.o;
        z = crete + (passage.z + 0.04 - crete) * k * k * (3 - 2 * k);
      }
      const ri = 0.55 + (crete - zi) * 0.14,
        re = 0.35 + (crete - ze) * 0.11,
        [x, y] = P[i]!;
      for (const [d, h] of [
        [-l - ri, zi - 0.5],
        [-l, Math.max(z, zi - 0.5)],
        [-l * 0.3, z + (z > crete - 0.01 ? 0.1 : 0)],
        [l * 0.3, z + (z > crete - 0.01 ? 0.1 : 0)],
        [l, Math.max(z, ze)],
        [l + re, ze],
      ] as const)
        V.push([x + nx * d, y + ny * d, h]);
    }
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < K - 1; k++) F.push([i * K + k, i * K + k + 1, (i + 1) * K + k + 1, (i + 1) * K + k]);
    T.aj({ V, F }, COUL.levee, { id, cl: CL.terre });
  }
  /** Un point sur le mur du fond d'un bassin : t le long du mur, h en marques au-dessus du fond. */
  mur(b: Bassin, t: number, h: number, avance = 0.06): V3 {
    const d = this.digues.find((x) => x.b === b.i && x.n[1] === -1),
      P = d ? d.P : this.dos[b.col]!,
      u = borne(t, 0, 1) * (P.length - 1),
      i = Math.min(P.length - 2, Math.floor(u)),
      p = vers([...P[i]!, 0] as V3, [...P[i + 1]!, 0] as V3, u - i),
      z = b.fond + h * MARQUE;
    // au dernier rang, le mur du fond penche vers nous ; aux autres, c'est le devant de la marche suivante
    const crete = d ? d.crete : b.fond + TIENT * MARQUE + 0.25,
      r = d ? 0.35 + (crete - b.fond) * 0.11 : 0.55 + (crete - b.fond) * 0.14,
      k = borne((crete - z) / (crete - b.fond), 0, 1);
    return [p[0], p[1] - 0.78 - r * k - avance, z];
  }
  /** Redessine une digue si son passage a bougé, avec son échelle de marques. */
  trace(d: Digue) {
    const o = Math.max(d.ouvert, d.rompue);
    if (Math.abs(o - d.dessine) < 0.004) return;
    d.dessine = o;
    const T = this.T.vide();
    this.levee(T, d.P, d.n, d.hautA, d.hautB, d.crete, d.id, { z: d.zs, l: d.rompue ? 5.5 : d.larg, o });
    d.lot.charge(T, true);
  }
  /** Les échelles peintes : une bande claire, un trait par marque. */
  echelles() {
    const T = new Tas();
    const bande = (f: (u: number, h: number) => V3, h0: number, h1: number, id: number) => {
      const q = (u0: number, u1: number, a: number, b: number): Forme => ({ V: [f(u0, a), f(u1, a), f(u1, b), f(u0, b)], F: [[0, 1, 2, 3]] });
      T.aj(q(-0.85, 0.85, h0 + 0.1, h1), '#EADBB6', { id });
      for (let h = Math.ceil(h0 + 0.5); h < h1; h++) {
        const g = (u: number, a: number): V3 => {
            const p = f(u, a);
            return [p[0], p[1] - 0.03, p[2]];
          },
          l = h % 5 === 0 ? 0.85 : 0.42;
        T.aj({ V: [g(-0.85, h - 0.09), g(-0.85 + l * 2, h - 0.09), g(-0.85 + l * 2, h + 0.09), g(-0.85, h + 0.09)], F: [[0, 1, 2, 3]] }, '#3A2740', {
          id: id + 0,
        });
      }
    };
    for (const b of this.bassins) {
      const L = this.X[1]! - this.X[0]!;
      bande((u, h) => this.mur(b, 0.68 + u / L, h, 0.05), 0, TIENT, numero());
    }
    return this.e.lot(T);
  }
  /** Remet l'eau d'un bassin à sa place. d : hauteur d'eau, en marques. */
  eau(b: Bassin, d: number) {
    if (!b.eau.n) {
      const T = new Tas(numero(), CL.eau),
        x = b.P.map((p) => p[0]),
        y = b.P.map((p) => p[1]);
      T.aj(
        grille(
          () => 0,
          Math.min(...x) + 0.1,
          Math.max(...x) - 0.1,
          Math.min(...y) + 0.1,
          Math.max(...y) - 0.1,
          22,
          24,
          (u, v) => auBord(b.P, u, v) > -0.9,
        ),
        ['#2468A8', '#2F7FB6', '#3E90BE'][Math.min(2, b.rang)]!,
        {
          lisse: true,
          ext: (p) => [borne((auBord(b.P, p[0], p[1]) - 1.05) / 2.55, 0, 1) * 255, borne(((this.sol(b, p[0], p[1]) + 6) / 16) * 255, 0, 255)],
        },
      );
      b.eau.charge(T);
    }
    b.eau.vu = d > 0.02;
    pose([0, 0, b.fond + d * MARQUE], 0, 1, b.eau.MO);
  }
  seme(b: Bassin, k: number) {
    if (!b.semis.n) {
      const T = new Tas(numero(), CL.plante),
        q = hasard(b.i + 5),
        V: V3[] = [],
        F: number[][] = [],
        x = b.P.map((p) => p[0]),
        y = b.P.map((p) => p[1]);
      for (let u = Math.min(...x) + 1.2; u < Math.max(...x) - 1; u += 0.95)
        for (let v = Math.min(...y) + 1; v < Math.max(...y) - 1; v += 0.82) {
          const a = u + (q() - 0.5) * 0.2,
            c = v + (q() - 0.5) * 0.2;
          if (auBord(b.P, a, c) < 1.7) continue;
          if (this.plan.village === b.i && Math.hypot(a - b.c[0] - 1.2, c - b.c[1] - 1.4) < 5.8) continue;
          for (let d = 0; d < 3; d++) {
            const w = d * 2.1 + u,
              j = V.length,
              z = this.sol(b, a, c) - b.fond;
            V.push(
              [a, c, z],
              [a + 0.26 * Math.cos(w), c + 0.26 * Math.sin(w), z + 0.5],
              [a + 0.13 * Math.cos(w + 1), c + 0.13 * Math.sin(w + 1), z + 0.1],
            );
            F.push([j, j + 1, j + 2]);
          }
        }
      T.aj({ V, F }, '#7DB35A', { ext: (_, i) => [i % 3 === 1 ? 150 : 0, 0] });
      b.semis.charge(T);
    }
    b.semis.vu = k > 0.01;
    pose([0, 0, b.fond], 0, [1, 1, k], b.semis.MO);
  }
  monte(niveau: number) {
    this.niveau = niveau;
    pose([0, 0, niveau * MARQUE], 0, 1, this.fleuve.MO);
  }
  /** La nappe qui tombe par une brèche : de l'eau haute à l'eau basse. q : débit, de 0 à 1. */
  nappe(d: Digue, zHaut: number, zBas: number, q: number, sens: 1 | -1) {
    d.chute.vu = q > 0.02;
    if (!d.chute.vu) return;
    const V: V3[] = [],
      E: P2[] = [],
      F: number[][] = [],
      n = 16,
      m = 7,
      l = d.larg * (0.55 + 0.4 * q),
      [nx, ny] = [d.n[0] * sens, d.n[1] * sens],
      [x, y] = d.P[12]!,
      tx = -ny,
      ty = nx,
      av = sens > 0 ? 0.35 + (d.crete - d.hautB) * 0.11 + 0.9 : 1.9,
      zs = Math.max(d.zs + 0.12, zHaut - 0.1),
      h = Math.max(0, zs - zBas);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        fin = av + Math.min(2.2, h * 0.28),
        u = -0.45 + (fin + 0.45) * t,
        k = borne((u - 0.35) / (fin - 0.35), 0, 1),
        z = zs - h * k * k * (1.15 - 0.15 * k) + 0.03;
      for (let j = 0; j < m; j++) {
        const s = j / (m - 1) - 0.5,
          e = l * (1 + 0.45 * k * k);
        V.push([x + nx * u + tx * s * e, y + ny * u + ty * s * e, z + 0.05 * k * Math.cos(s * 6)]);
        E.push([(j / (m - 1)) * 255, borne(1 - (1 - t) * borne(h / 2.2, 0.5, 2.6), 0, 1) * 255 * (h > 0.9 ? 1 : 0.78)]);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) F.push([i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j]);
    const T = this.T.vide();
    T.aj({ V, F }, '#7FC0DC', { id: 60001 + d.k, cl: CL.chute, lisse: true, ext: (_, i) => E[i]! });
    d.chute.charge(T, true);
  }
}
export { barque };
