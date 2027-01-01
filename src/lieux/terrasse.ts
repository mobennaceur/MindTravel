/* Les bassins en gradins au bord du Nil, en plein jour. Le fleuve est devant nous ; chaque rangée de bassins monte d'une marche vers le fond.
   Une marque vaut un demi-mètre. Le décor est fixe ; les digues, l'eau et les semis bougent. */
import { borne, hasard } from '../moteur/calcul.ts';
import type { Encre, Lot } from '../moteur/encre.ts';
import { auBord, bloc, bruit, CL, grille, numero, plaque, Tas, tour } from '../moteur/formes.ts';
import { pose, vers, type V3 } from '../moteur/maths.ts';
import { MARCHE, passages, TIENT } from '../missions/eau.ts';
import { butte, COUL, maison, palmier, papyrus, ruban } from './choses.ts';

export const MARQUE = 0.5;
type P2 = [number, number];
/** Un côté de bassin : son chemin, et si l'eau du bassin touche la face amont de la digue (sinon, sa face aval). */
type Cote = { P: P2[]; n: P2; amont: boolean };
export type Bassin = {
  i: number;
  col: number;
  rang: number;
  fond: number;
  P: P2[];
  c: P2;
  cotes: Cote[];
  eau: Lot;
  bord: Lot;
  semis: Lot;
  niv: number;
};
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
export type Plan = { cols: 1 | 2; rangs: number; graine: number; village?: number; supporte?: number };
const LY = 15;
/** Hauteur de la butte du village. */
export const HAUT_VILLAGE = 3.05;
const TERRE = { flanc: '#AC7C4C', bord: '#C4955E', dessus: '#DDB67F' },
  EAUX = ['#2A78B4', '#3585BC', '#4292C2'];

export class Terrasse {
  bassins: Bassin[] = [];
  digues: Digue[] = [];
  /** Digues du pourtour, sans passage. */
  fixes: Lot[] = [];
  vifs: Lot[] = [];
  fleuve: Lot;
  private lisere: Lot;
  /** Niveau du fleuve, en marques au-dessus du fond le plus bas. */
  niveau = 3;
  X: number[];
  Y: number[];
  private n: P2[][] = [];
  /** Le dernier mur, tout au fond, par colonne. */
  private dos: P2[][] = [];
  private T = new Tas();
  private B = new Tas(numero(), CL.ecume);
  /** Toutes les digues portent le même numéro : pas de trait entre elles, la terre est d'un seul tenant. */
  private nDigue = numero();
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
        const cotes: Cote[] = [
          { P: H[i]![j]!, n: [0, -1], amont: true },
          { P: V[i + 1]![j]!, n: [1, 0], amont: true },
          { P: H[i]![j + 1]!.slice().reverse(), n: [0, 1], amont: j === rangs - 1 },
          { P: V[i]![j]!.slice().reverse(), n: [-1, 0], amont: i === 0 },
        ];
        this.bassins.push({ i: num(i, j), col: i, rang: j, fond: fond(j), P, c, cotes, eau: e.lot(), bord: e.lot(), semis: e.lot(), niv: -9 });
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
        id: this.nDigue,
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
    this.lisere = e.lot();
    this.decor(H, V);
    for (const d of this.digues) {
      this.trace(d);
      this.vifs.push(d.lot, d.chute);
      d.chute.ombre = false;
    }
    for (const b of this.bassins) {
      b.eau.ombre = b.bord.ombre = b.semis.ombre = false;
      b.semis.vu = false;
      this.vifs.push(b.eau, b.bord, b.semis);
    }
    this.fleuve.ombre = this.lisere.ombre = false;
    this.vifs.push(this.fleuve, this.lisere);
  }
  /** Le fond d'un bassin, un peu bosselé : quand l'eau baisse, le limon apparaît par îlots. */
  sol(b: Bassin, x: number, y: number) {
    return b.fond + 0.09 * bruit(x * 0.32, y * 0.32, b.i + 3, 3) - 0.05;
  }
  private decor(H: P2[][][], V: P2[][][]) {
    const { e, plan } = this,
      { cols, rangs } = plan,
      T = new Tas(),
      A = new Tas(),
      q = hasard(plan.graine + 9),
      xg = this.X[0]!,
      xd = this.X[cols]!,
      yf = this.Y[rangs]!,
      M = MARCHE * MARQUE,
      pente = (y: number) => 2.9 + borne(y / yf, 0, 1) * (rangs - 1) * M;
    // fonds, avec leur relief
    for (const b of this.bassins) {
      const x = b.P.map((p) => p[0]),
        y = b.P.map((p) => p[1]);
      T.aj(
        grille((u, v) => this.sol(b, u, v), Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y), 26, 24),
        COUL.limon,
        { id: numero(), lisse: true, cl: CL.lisse },
      );
    }
    // les digues du pourtour
    const bord = (P: P2[], n: P2, dedans: number, dehors: number) =>
      this.levee(T, P, n, dedans, dehors, dedans + TIENT * MARQUE + 0.25, this.nDigue, null);
    for (let j = 0; j < rangs; j++) {
      bord(V[0]![j]!, [-1, 0], j * M, -1);
      bord(V[cols]![j]!, [1, 0], j * M, -1);
    }
    for (let i = 0; i < cols; i++) bord(H[i]![rangs]!, [0, 1], (rangs - 1) * M, 2);
    // les croisements : la même terre, tassée en rond, qui cache les raccords
    for (let i = 0; i <= cols; i++)
      for (let j = 0; j <= rangs; j++) {
        const z = Math.min(j, rangs - 1) * M + TIENT * MARQUE + 0.25,
          p = this.n[i]![j]!,
          F = tour(
            [
              [2.1, -5 - j * 3.5],
              [1.22, -0.06],
              [1.0, 0.13],
              [0.02, 0.15],
            ],
            16,
            p[0],
            p[1],
            z,
          );
        T.aj(F, (k) => (k < 16 ? TERRE.flanc : TERRE.dessus), { id: this.nDigue, cl: CL.terre });
      }
    // ——— la terre autour : d'un seul tenant, trouée sous les bassins ; le trou se cache dans l'épaisseur des digues
    const idp = numero(),
      C: P2[] = [
        ...H.flatMap((h) => h[0]!),
        ...V[cols]!.flatMap((v) => v),
        ...H.slice()
          .reverse()
          .flatMap((h) => h[rangs]!.slice().reverse()),
        ...V[0]!
          .slice()
          .reverse()
          .flatMap((v) => v.slice().reverse()),
      ],
      sable = (y: number) => xd + 5.5 + 1.8 * bruit(y * 0.09, 3, 5) + Math.max(0, y - yf) * 0.42,
      doux = (t: number) => t * t * (3 - 2 * t),
      rive = (x: number) => 1.5 * bruit(x * 0.07, 9, 2) * borne((Math.abs(x) - xd - 1) / 5, 0, 1),
      f = (x: number, y: number) => {
        const d = doux(borne((y - rive(x) + 1.5) / 3, 0, 1)),
          s = x - sable(y),
          plat = borne(1 - (y - yf - 8) / 26, 0, 1),
          z =
            pente(y) +
            1.2 * borne((xg - 3 - x) / 30, 0, 1) * plat +
            0.16 * bruit(x * 0.3, y * 0.3, 2) * plat +
            1.5 * borne(s / 9, 0, 1) +
            7.5 * doux(borne((s - 9) / 17, 0, 1)) * borne((yf + 120 - y) / 60, 0.25, 1);
        return z * d - 4.6 * (1 - d);
      },
      // des mailles serrées près des bassins, de plus en plus larges vers l'horizon
      axe = (a: number, b: number, pas: number, loinA: number, loinB: number) => {
        const L: number[] = [];
        for (let v = a; v <= b; v += pas) L.push(v);
        for (let v = L.at(-1)!, p = pas; v < loinB;) L.push((v += p *= 1.22));
        for (let v = a, p = pas; v > loinA;) L.unshift((v -= p *= 1.22));
        return L;
      },
      nappe = (
        xs: number[],
        ys: number[],
        z: (x: number, y: number) => number,
        ou: (i: number, y: number) => number,
        garde?: (x: number, y: number) => boolean,
      ) => {
        const P: V3[] = [],
          F: number[][] = [],
          n = xs.length;
        for (const y of ys)
          for (let i = 0; i < n; i++) {
            const x = ou(i, y);
            P.push([x, y, z(x, y)]);
          }
        for (let j = 0; j < ys.length - 1; j++)
          for (let i = 0; i < n - 1; i++) {
            const a = j * n + i,
              u = P[a]!,
              w = P[a + n + 1]!;
            if (!garde || garde((u[0] + w[0]) / 2, (u[1] + w[1]) / 2)) F.push([a, a + 1, a + n + 1, a + n]);
          }
        return { V: P, F };
      },
      ys = axe(-4, yf + 9, 1.05, -5, 700),
      xs = axe(xg - 7, xd + 3, 1.05, -700, xd + 3),
      nx = xs.length,
      bout = xs.at(-1)!;
    T.aj(
      // à droite, les dernières colonnes suivent la lisière du désert
      nappe(
        [...xs, 1, 2, 3, 4, 5, 6],
        ys,
        f,
        (i, y) => (i < nx ? xs[i]! : bout + ((sable(y) + 0.6 - bout) * (i - nx + 1)) / 6),
        // rien derrière la première digue : elle s'ouvre, et l'on verrait la terre au travers
        (x, y) => auBord(C, x, y) < 0.3 && !(y < 4 && x > xg + 0.3 && x < xd - 0.3),
      ),
      '#86A653',
      { id: idp, lisse: true, cl: CL.lisse },
    );
    const ss = axe(0, 16, 1.6, -0.5, 700);
    T.aj(
      nappe(
        ss,
        ys,
        (x, y) => f(x, y) + 0.09,
        (i, y) => sable(y) + ss[i]!,
      ),
      '#E9C07E',
      { id: idp, lisse: true, cl: CL.lisse },
    );
    // ——— les champs des autres : des parcelles de toutes les couleurs, sans trait
    const zh = pente(yf),
      champ = (x0: number, x1: number, y0: number, y1: number, c: string, n: number) => {
        const k = [q(), q(), q(), q()].map((v) => (v - 0.5) * 0.9 * Math.min(2, (y1 - y0) / 7));
        const P: V3[] = [],
          F: number[][] = [];
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const u = i / (n - 1),
              v = j / (n - 1),
              x = (x0 + k[0]! * (1 - v) + k[1]! * v) * (1 - u) + (x1 + k[1]! * (1 - v) + k[2]! * v) * u,
              y = (y0 + k[2]! * (1 - u) + k[3]! * u) * (1 - v) + (y1 + k[3]! * (1 - u) + k[0]! * u) * v;
            P.push([x, y, f(x, y) + 0.07]);
          }
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) F.push([j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i]);
        T.aj({ V: P, F }, c, { id: idp, lisse: true, cl: CL.lisse });
      },
      VERTS = ['#6F9349', '#A7BF63', '#7FA650', '#C9BC6C', '#93B159', '#5F8745', '#B4C76C'];
    for (let y = 3.5; y < yf + 4; y += 7.5)
      for (let x = xg - 11; x > xg - 90; x -= 9 + q() * 4) if (q() < 0.86) champ(x - 7.6, x, y, y + 6.6, VERTS[(q() * 7) | 0]!, 5);
    for (let y = yf + 7; y < 560;) {
      const p = 7 * (1 + (y - yf) / 46);
      for (let x = -80 - (y - yf) * 1.3; x < sable(y) - 4;) {
        const l = Math.min((7 + q() * 8) * (1 + (y - yf) / 70), sable(y) - 2 - x);
        if (q() < 0.8) champ(x + 0.5, x + l - 0.5, y + 0.4, y + p - 0.4, q() < 0.13 ? '#4E93C4' : VERTS[(q() * 7) | 0]!, y < yf + 40 ? 4 : 2);
        x += l;
      }
      y += p;
    }
    // ——— au loin : un bras du fleuve, les falaises, une pyramide
    T.aj(
      plaque([
        [-900, yf + 150, zh + 0.3],
        [-120, yf + 150, zh + 0.3],
        [-96, yf + 230, zh + 0.3],
        [-170, yf + 420, zh + 0.3],
        [-150, 900, zh + 0.3],
        [-900, 900, zh + 0.3],
      ]),
      '#4B8FC0',
      { id: idp, cl: CL.lisse },
    );
    for (const [x0, x1, y0, h, g] of [
      [-760, -40, 560, 58, 3],
      [70, 760, 430, 66, 8],
    ] as const)
      A.aj(
        grille(
          (x, y) => {
            const r =
              h *
              (0.78 + 0.42 * bruit(x * 0.006, 3, g) + 0.16 * bruit(x * 0.03, 8, g)) *
              borne(g === 3 ? (x1 - x) / 150 : (x - x0) / 130, 0, 1) ** 0.6;
            return r * borne((y - y0 - 30 * bruit(x * 0.012, 5, g)) / 34, 0, 1) ** 0.5 * (1 + 0.1 * bruit(x * 0.02, y * 0.03, 6)) + zh - 1;
          },
          x0,
          x1,
          y0 - 34,
          y0 + 150,
          110,
          24,
        ),
        '#D9AC7C',
        { id: numero() },
      );
    A.aj(bloc(62, 520, zh - 1, 96, 96, 62, 47.9, 0.35), '#D9AC70', { id: numero() });
    // ——— arbres, maisons, roseaux
    for (const [x, y, h] of [
      [xg - 5.2, 8, 7],
      [xg - 4.2, 15, 7.8],
      [xg - 8.5, 12, 8.2],
      [xg - 6.4, 25, 7],
      [xg - 5, 34, 7.4],
      [xg - 13, 21, 7.6],
      [xg - 19, 9, 7.8],
      [xg - 17, 33, 7.4],
      [xg - 29, 24, 8],
      [xd + 4.4, 4, 7.4],
      [xd + 3.8, 12, 7],
      [xd + 4.6, 27, 7.4],
      [xd + 3.9, 38, 7.2],
      [xg + 2, yf + 9, 7.2],
      [xg - 11, yf + 12, 7.8],
      [xd - 1, yf + 11, 7.2],
      [xd + 5, yf + 8, 7],
      [1, yf + 22, 7.8],
      [xg - 22, yf + 27, 8],
      [13, yf + 30, 8],
      [-26, yf + 46, 8.4],
      [26, yf + 50, 8.4],
      [-9, yf + 62, 8.4],
      [-52, yf + 70, 9],
      [44, yf + 84, 9],
    ] as const)
      if (y > yf || y < yf - 2) palmier(A, x, y, f(x, y) - 0.3, h, Math.round(x * 3 + y), 3.6);
    for (let i = 0; i < 46; i++) {
      // une palmeraie ferme la plaine
      const x = -150 + i * 6.4 + q() * 5,
        y = yf + 128 + q() * 34;
      if (x < sable(y) - 6) palmier(A, x, y, f(x, y) - 0.3, 9 + q() * 4, 300 + i, 5, 8);
    }
    for (const [i, x, y, l] of [
      [4, -4, yf + 15, 3.6],
      [5, 1.4, yf + 17.5, 3.2],
      [6, -8.6, yf + 18.5, 3],
      [7, xg - 24, 14, 3.4],
      [8, xg - 27.5, 18, 3],
    ] as const)
      maison(T, x, y, f(x, y) - 0.25, l, l * 0.8, 2.4, 0.15 * ((i % 3) - 1), i % 2 ? '#E2B980' : '#D3A66C');
    for (const [x, y, n, g] of [
      [xg - 4.4, -1.2, 11, 1],
      [xg - 6.6, -0.6, 9, 2],
      [xg - 9, -1.4, 12, 3],
      [xg - 14, -0.9, 10, 4],
      [xg - 21, -1.3, 12, 5],
      [xd + 4.5, -1.1, 10, 6],
      [xd + 7, -0.7, 12, 7],
      [xd + 10.5, -1.3, 9, 8],
      [xd + 17, -1, 12, 9],
    ] as const)
      papyrus(A, x, y + rive(x), -1.4, n, g);
    // le fleuve, et l'écume au pied de la première digue
    const W = new Tas(numero(), CL.eau);
    W.aj(
      grille(() => 0, xg - 500, xd + 500, -120, 3.4, 12, 5),
      '#1F6DB0',
    );
    this.fleuve.charge(W);
    const L = new Tas(numero(), CL.ecume);
    for (let i = 0; i < cols; i++)
      ruban(
        L,
        H[i]![0]!.slice()
          .reverse()
          .map(([x, y]): P2 => [x, y - 1.62]),
        0.3,
        0.85,
        false,
      );
    this.lisere.charge(L);
    // la ligne rouge : l'eau ne doit pas la passer
    const R = new Tas(this.nDigue, CL.lueur),
      tirets = (p: (t: number, h: number) => V3, long: number) => {
        const N = Math.round(long / 1.25);
        for (let k = 0; k < N; k++) {
          const q = (t: number, h: number) => p((k + t) / N, h);
          for (const [u, v] of [
            [0.14, 0.5],
            [0.5, 0.86],
          ] as const)
            R.aj({ V: [q(u, -0.11), q(v, -0.11), q(v, 0.11), q(u, 0.11)], F: [[0, 1, 2, 3]] }, COUL.rouge);
        }
      };
    for (const b of this.bassins) {
      const haut = this.limite(b.i) * MARQUE;
      tirets((t, h) => this.mur(b, 0.1 + 0.8 * t, haut / MARQUE + h / MARQUE - 0.22, 0.05), (this.X[1]! - this.X[0]!) * 0.8);
      if (b.i === plan.village) {
        const [x, y] = this.place(b);
        // de face seulement : autour de la butte
        tirets((t, h) => {
          const a = Math.PI * (1.02 + 0.96 * t),
            r = 4.42 + 0.3 * (HAUT_VILLAGE - haut);
          return [x + r * Math.cos(a), y + r * Math.sin(a), b.fond + haut - 0.11 + h];
        }, 13);
      }
    }
    // le village, sur sa butte, au milieu d'un bassin
    if (plan.village !== undefined) {
      const b = this.bassins[plan.village]!,
        [x, y] = this.place(b),
        h = HAUT_VILLAGE;
      T.aj(butte(x, y, b.fond - 0.2, 4.3, h + 0.2), '#C79A62', { id: numero() });
      (
        [
          [-1.7, 0.7, 2.6, 2, 1.7, 0.1],
          [1.5, 1.4, 2.3, 2.1, 2.3, -0.1],
          [0.3, -1.4, 2.4, 1.8, 1.5, 0.05],
          [-2, -1.9, 1.7, 1.6, 1.3, 0.2],
          [2.6, -0.9, 1.6, 1.6, 1.6, -0.2],
          [-0.4, 2.7, 2.2, 1.7, 1.6, 0],
        ] as const
      ).forEach(([dx, dy, l, p, k, a], i) => maison(T, x + dx, y + dy, b.fond + h, l, p, k, a, i % 2 ? '#E2B980' : '#D3A66C'));
      palmier(A, x + 3.4, y + 2.2, b.fond + h - 0.5, 5.4, 5, 2.8);
    }
    const rouge = e.lot(R);
    rouge.ombre = false;
    this.fixes.push(e.lot(T), e.lot(A), rouge);
  }
  private limite(i: number) {
    return i === this.plan.village ? (this.plan.supporte ?? TIENT) : TIENT;
  }
  /** Un point sur le dessus de la première digue, t de gauche à droite : les équipes y attendent. */
  devant(t: number): V3 {
    const { cols } = this.plan,
      u = borne(t * cols, 0, cols - 1e-4),
      P = this.digues[Math.floor(u)]!.P,
      p = P[Math.round((u % 1) * (P.length - 1))]!;
    return [p[0], p[1], TIENT * MARQUE + 0.36];
  }
  /** Où se dresse le village dans son bassin. */
  place(b: Bassin): P2 {
    return [b.c[0] + 1.2, b.c[1] + 1.4];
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
      const ri = this.amont(crete - zi),
        re = this.avalr(crete - ze),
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
    T.aj({ V, F }, (k) => (k % 5 === 2 ? TERRE.dessus : k % 5 === 1 || k % 5 === 3 ? TERRE.bord : TERRE.flanc), { id, cl: CL.terre });
  }
  private amont = (h: number) => 0.55 + h * 0.14;
  private avalr = (h: number) => 0.35 + h * 0.11;
  /** Un point au pied du mur du fond d'un bassin : t le long du mur, h en marques au-dessus du fond. */
  mur(b: Bassin, t: number, h: number, avance = 0.06): V3 {
    const d = this.digues.find((x) => x.b === b.i && x.n[1] === -1),
      P = d ? d.P : this.dos[b.col]!,
      u = borne(t, 0, 1) * (P.length - 1),
      i = Math.min(P.length - 2, Math.floor(u)),
      p = vers([...P[i]!, 0] as V3, [...P[i + 1]!, 0] as V3, u - i),
      z = b.fond + h * MARQUE;
    // au dernier rang, le mur du fond penche vers nous ; aux autres, c'est le devant de la marche suivante
    const crete = d ? d.crete : b.fond + TIENT * MARQUE + 0.25,
      r = d ? this.avalr(crete - b.fond) : this.amont(crete - b.fond),
      k = borne((crete - z) / (crete - b.fond), 0, 1);
    return [p[0], p[1] - 0.78 - r * k - avance, z];
  }
  /** Redessine une digue si son passage a bougé. */
  trace(d: Digue) {
    const o = Math.max(d.ouvert, d.rompue);
    if (Math.abs(o - d.dessine) < 0.004) return;
    d.dessine = o;
    const T = this.T.vide();
    this.levee(T, d.P, d.n, d.hautA, d.hautB, d.crete, d.id, { z: d.zs, l: d.rompue ? 5.5 : d.larg, o });
    d.lot.charge(T, true);
  }
  /** Remet l'eau d'un bassin à sa place, et son liseré d'écume au pied des digues. d : hauteur d'eau, en marques. */
  eau(b: Bassin, d: number) {
    if (!b.eau.n)
      b.eau.charge(
        new Tas(numero(), CL.eau).aj(
          plaque(
            b.P.map(([x, y]): V3 => [x, y, 0]),
            [b.c[0], b.c[1], 0],
          ),
          EAUX[Math.min(2, b.rang)]!,
        ),
      );
    b.eau.vu = b.bord.vu = d > 0.02;
    if (!b.eau.vu || Math.abs(d - b.niv) < 0.004) return;
    b.niv = d;
    const z = b.fond + d * MARQUE,
      B = this.B.vide(),
      V: V3[] = [],
      F: number[][] = [];
    pose([0, 0, z], 0, 1, b.eau.MO);
    for (const { P, n, amont } of b.cotes) {
      // où la face de la digue coupe l'eau : elle penche, donc le bord s'écarte quand l'eau descend
      const crete = n[1] === 1 && !amont ? b.fond + MARCHE * MARQUE + TIENT * MARQUE + 0.25 : b.fond + TIENT * MARQUE + 0.25,
        r = amont
          ? this.amont(crete - b.fond) * ((crete - z) / (crete - b.fond + 0.5))
          : this.avalr(crete - b.fond) * ((crete - z) / (crete - b.fond)),
        o = 0.78 + r,
        j0 = V.length;
      P.forEach(([x, y], i) => {
        const a = P[Math.max(0, i - 1)]!,
          c = P[Math.min(P.length - 1, i + 1)]!,
          l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        let nx = (c[1] - a[1]) / l,
          ny = -(c[0] - a[0]) / l;
        if (nx * n[0] + ny * n[1] > 0) [nx, ny] = [-nx, -ny];
        V.push([x + nx * (o - 0.12), y + ny * (o - 0.12), z + 0.03], [x + nx * (o + 0.5), y + ny * (o + 0.5), z + 0.03]);
      });
      for (let i = 0; i < P.length - 1; i++) F.push([j0 + 2 * i, j0 + 2 * i + 1, j0 + 2 * i + 3, j0 + 2 * i + 2]);
    }
    B.aj({ V, F }, '#FFFFFF', { cl: CL.ecume, ext: (_, i) => [i % 2 ? 255 : 0, 0] });
    b.bord.charge(B, true);
  }
  seme(b: Bassin, k: number) {
    if (!b.semis.n) {
      const T = new Tas(numero(), CL.plante),
        q = hasard(b.i + 5),
        V: V3[] = [],
        F: number[][] = [],
        x = b.P.map((p) => p[0]),
        y = b.P.map((p) => p[1]),
        [vx, vy] = this.place(b);
      for (let u = Math.min(...x) + 1.2; u < Math.max(...x) - 1; u += 0.86)
        for (let v = Math.min(...y) + 1; v < Math.max(...y) - 1; v += 0.6) {
          const a = u + (q() - 0.5) * 0.16,
            c = v + (q() - 0.5) * 0.2;
          if (auBord(b.P, a, c) < 1.9) continue;
          if (this.plan.village === b.i && Math.hypot(a - vx, c - vy) < 5.8) continue;
          for (let d = 0; d < 3; d++) {
            const w = d * 2.1 + u,
              j = V.length,
              z = this.sol(b, a, c) - b.fond;
            V.push(
              [a - 0.13 * Math.sin(w), c + 0.13 * Math.cos(w), z],
              [a + 0.4 * Math.cos(w), c + 0.4 * Math.sin(w), z + 0.78],
              [a + 0.13 * Math.sin(w), c - 0.13 * Math.cos(w), z],
            );
            F.push([j, j + 1, j + 2]);
          }
        }
      // dessous, un tapis de jeunes feuilles, rang par rang
      const tapis = grille(
        (u, v) => this.sol(b, u, v) - b.fond + 0.1,
        Math.min(...x),
        Math.max(...x),
        Math.min(...y),
        Math.max(...y),
        26,
        44,
        (u, v) => auBord(b.P, u, v) > 1.5 && (this.plan.village !== b.i || Math.hypot(u - vx, v - vy) > 5.2),
      );
      T.aj(tapis, (k) => (Math.floor(tapis.V[tapis.F[k]![0]!]![1] / 0.7) % 2 ? '#5E9F3C' : '#6DB046'), { lisse: true });
      T.aj({ V, F }, '#9AD65A', { ext: (_, i) => [i % 3 === 1 ? 150 : 0, 0] });
      b.semis.charge(T);
    }
    b.semis.vu = k > 0.01;
    pose([0, 0, b.fond], 0, [1, 1, k], b.semis.MO);
  }
  monte(niveau: number) {
    this.niveau = niveau;
    pose([0, 0, niveau * MARQUE], 0, 1, this.fleuve.MO);
    pose([0, 0, niveau * MARQUE + 0.03], 0, 1, this.lisere.MO);
  }
  /** La nappe qui tombe par une brèche : de l'eau haute à l'eau basse. q : débit, de 0 à 1. Rend l'endroit où elle tombe. */
  nappe(d: Digue, zHaut: number, zBas: number, q: number, sens: 1 | -1): P2 {
    d.chute.vu = true;
    const V: V3[] = [],
      E: P2[] = [],
      F: number[][] = [],
      n = 16,
      m = 7,
      l = d.rompue > 0.4 ? 5.3 : d.larg * (0.55 + 0.4 * q),
      [nx, ny] = [d.n[0] * sens, d.n[1] * sens],
      [x, y] = d.P[12]!,
      tx = -ny,
      ty = nx,
      av = sens > 0 ? 0.35 + (d.crete - d.hautB) * 0.11 + 0.9 : 1.9,
      zs = Math.max(d.zs + 0.12, zHaut - 0.1),
      h = Math.max(0, zs - zBas),
      fin = av + Math.min(2.2, h * 0.28);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        u = -0.45 + (fin + 0.45) * t,
        k = borne((u - 0.35) / (fin - 0.35), 0, 1),
        z = zs - (h + 0.25) * k * k * (1.15 - 0.15 * k) + 0.03;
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
    return [x + nx * (fin - 0.15), y + ny * (fin - 0.15)];
  }
}
