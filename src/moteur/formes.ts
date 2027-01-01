/* Les formes : blocs, tours, tubes, terrains, rassemblés en tas de triangles prêts pour la carte graphique. */
import { hasard } from './calcul.ts';
import { fois, long, moins, plus, pt, unit, vec, type V3 } from './maths.ts';

export type Forme = { V: V3[]; F: number[][] };
/** Ce que le dessin sait d'une matière. */
export const CL = { pierre: 0, plante: 1, gens: 2, eau: 3, chute: 4, jalon: 5, lueur: 6, lisse: 7, terre: 8, ecume: 9, vitre: 10 } as const;
export const coul = (c: string): V3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as V3;

let num = 0;
/** Un numéro par objet : deux numéros voisins font un contour. */
export const numero = () => (num = (num % 60000) + 1);

export type Option = {
  id?: number;
  cl?: number;
  lisse?: boolean;
  /** Deux réglages libres entre 0 et 255, par sommet : bord et fond pour l'eau, souplesse pour les plantes. */
  ext?: (p: V3, i: number) => [number, number];
};
/** Plusieurs pièces dans une même forme. Chaque sommet tient sur 24 octets : place, normale, couleur et matière, numéro, réglages. */
export class Tas {
  n = 0;
  private b = new ArrayBuffer(24 * 4096);
  private f = new Float32Array(this.b);
  private u = new Uint8Array(this.b);
  private i8 = new Int8Array(this.b);
  private u16 = new Uint16Array(this.b);
  constructor(
    public id = numero(),
    public cl = 0,
  ) {}
  vide() {
    this.n = 0;
    return this;
  }
  private grandit(k: number) {
    if ((this.n + k) * 24 <= this.b.byteLength) return;
    const b = new ArrayBuffer(Math.max(this.b.byteLength * 2, (this.n + k) * 24));
    new Uint8Array(b).set(this.u);
    this.b = b;
    this.f = new Float32Array(b);
    this.u = new Uint8Array(b);
    this.i8 = new Int8Array(b);
    this.u16 = new Uint16Array(b);
  }
  sommet(p: V3, n: V3, c: V3, id: number, cl: number, a = 0, b = 0) {
    const o = this.n++ * 24;
    this.f[o / 4] = p[0];
    this.f[o / 4 + 1] = p[1];
    this.f[o / 4 + 2] = p[2];
    this.i8[o + 12] = Math.round(n[0] * 127);
    this.i8[o + 13] = Math.round(n[1] * 127);
    this.i8[o + 14] = Math.round(n[2] * 127);
    this.u[o + 16] = c[0];
    this.u[o + 17] = c[1];
    this.u[o + 18] = c[2];
    this.u[o + 19] = cl;
    this.u16[o / 2 + 10] = id;
    this.u[o + 22] = a;
    this.u[o + 23] = b;
  }
  aj({ V, F }: Forme, c: string | ((i: number) => string), o: Option = {}) {
    const id = o.id ?? this.id,
      cl = o.cl ?? this.cl,
      fixe = typeof c === 'string' ? coul(c) : null,
      N: V3[] | null = o.lisse ? V.map(() => [0, 0, 0]) : null,
      nf = F.map((f) => {
        // Newell : juste même pour une face à peine gauche
        let x = 0,
          y = 0,
          z = 0;
        for (let i = 0; i < f.length; i++) {
          const a = V[f[i]!]!,
            b = V[f[(i + 1) % f.length]!]!;
          x += (a[1] - b[1]) * (a[2] + b[2]);
          y += (a[2] - b[2]) * (a[0] + b[0]);
          z += (a[0] - b[0]) * (a[1] + b[1]);
        }
        if (N) for (const i of f) N[i] = [N[i]![0] + x, N[i]![1] + y, N[i]![2] + z];
        return unit([x, y, z]);
      });
    this.grandit(F.reduce((s, f) => s + (f.length - 2) * 3, 0));
    F.forEach((f, k) => {
      const q = fixe ?? coul((c as (i: number) => string)(k));
      for (let i = 1; i < f.length - 1; i++)
        for (const j of [f[0]!, f[i]!, f[i + 1]!]) {
          const p = V[j]!,
            [a, b] = o.ext ? o.ext(p, j) : [0, 0];
          this.sommet(p, N ? unit(N[j]!) : nf[k]!, q, id, cl, a, b);
        }
    });
    return this;
  }
  get donnees() {
    return new Uint8Array(this.b, 0, this.n * 24);
  }
}

/** Bloc dont les murs penchent : fruit = retrait en haut. */
export function bloc(x: number, y: number, z: number, l: number, p: number, h: number, fruit = 0, a = 0): Forme {
  const ca = Math.cos(a),
    sa = Math.sin(a),
    Q = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const,
    V: V3[] = [];
  for (const k of [0, 1])
    for (const [i, j] of Q) {
      const u = i * (l / 2 - fruit * k),
        v = j * (p / 2 - fruit * k);
      V.push([x + u * ca - v * sa, y + u * sa + v * ca, z + h * k]);
    }
  return {
    V,
    F: [
      [3, 2, 1, 0],
      [4, 5, 6, 7],
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7],
    ],
  };
}
/** Solide de révolution : profil = [rayon, hauteur]… */
export function tour(prof: [number, number][], n = 20, x = 0, y = 0, z = 0, ferme = true): Forme {
  const V: V3[] = [],
    F: number[][] = [];
  for (const [r, h] of prof)
    for (let i = 0; i < n; i++) V.push([x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n), z + h]);
  for (let k = 0; k < prof.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      F.push([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i]);
    }
  if (ferme) {
    const s = [...Array(n).keys()];
    F.push(
      s.slice().reverse(),
      s.map((i) => (prof.length - 1) * n + i),
    );
  }
  return { V, F };
}
/** Tube le long d'un chemin ; r : rayon, ou un rayon par point. */
export function tube(P: V3[], r: number | number[], n = 8, bouts = true): Forme {
  const V: V3[] = [],
    F: number[][] = [];
  let prec: V3 | null = null;
  P.forEach((p, k) => {
    const t = unit(moins(P[Math.min(k + 1, P.length - 1)]!, P[Math.max(k - 1, 0)]!));
    let u: V3 = prec ?? (Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
    u = unit(moins(u, fois(t, pt(u, t))));
    const w = vec(t, u),
      q = typeof r === 'number' ? r : r[k]!;
    prec = u;
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      V.push(plus(plus(p, w, q * Math.cos(a)), u, q * Math.sin(a)));
    }
  });
  for (let k = 0; k < P.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      F.push([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i]);
    }
  if (bouts) {
    const s = [...Array(n).keys()];
    F.push(
      s.slice().reverse(),
      s.map((i) => (P.length - 1) * n + i),
    );
  }
  return { V, F };
}
/** Volume par tranches : [x, y, z, rayon x, rayon y]… ; plis(k, a) déforme le bord. */
export function ovale(P: number[][], n = 16, plis?: (k: number, a: number) => number): Forme {
  const V: V3[] = [],
    F: number[][] = [];
  P.forEach(([x, y, z, a, b], k) => {
    for (let i = 0; i < n; i++) {
      const u = (2 * Math.PI * i) / n,
        f = plis ? plis(k, u) : 1;
      V.push([x! + a! * f * Math.cos(u), y! + b! * f * Math.sin(u), z!]);
    }
  });
  for (let k = 0; k < P.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      F.push([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i]);
    }
  const s = [...Array(n).keys()];
  F.push(
    s.slice().reverse(),
    s.map((i) => (P.length - 1) * n + i),
  );
  return { V, F };
}
/** Terrain : z = f(x, y). `garde` : ne garder que certaines mailles. */
export function grille(
  f: (x: number, y: number) => number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  nx: number,
  ny: number,
  garde?: (x: number, y: number) => boolean,
): Forme {
  const V: V3[] = [],
    F: number[][] = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + ((x1 - x0) * i) / (nx - 1),
        y = y0 + ((y1 - y0) * j) / (ny - 1);
      V.push([x, y, f(x, y)]);
    }
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      if (garde) {
        const p = V[a]!,
          q = V[a + nx + 1]!;
        if (!garde((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
      }
      F.push([a, a + 1, a + nx + 1, a + nx]);
    }
  return { V, F };
}
const h2 = (i: number, j: number, g: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7 + g * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Bruit lisse, plusieurs octaves, entre -1 et 1 environ. */
export function bruit(x: number, y: number, g = 0, oct = 4) {
  let s = 0,
    a = 1;
  for (let o = 0; o < oct; o++) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      su = u * u * (3 - 2 * u),
      sv = v * v * (3 - 2 * v),
      q = g + o * 0.26;
    s += a * ((h2(i, j, q) * (1 - su) + h2(i + 1, j, q) * su) * (1 - sv) + (h2(i, j + 1, q) * (1 - su) + h2(i + 1, j + 1, q) * su) * sv - 0.5) * 2;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s / 1.9;
}
/** Une boule à facettes : points et triangles d'un icosaèdre divisé. */
function icosphere(n: number): Forme {
  const t = (1 + Math.sqrt(5)) / 2;
  let V = (
      [
        [-1, t, 0],
        [1, t, 0],
        [-1, -t, 0],
        [1, -t, 0],
        [0, -1, t],
        [0, 1, t],
        [0, -1, -t],
        [0, 1, -t],
        [t, 0, -1],
        [t, 0, 1],
        [-t, 0, -1],
        [-t, 0, 1],
      ] as V3[]
    ).map(unit),
    F = [
      [0, 11, 5],
      [0, 5, 1],
      [0, 1, 7],
      [0, 7, 10],
      [0, 10, 11],
      [1, 5, 9],
      [5, 11, 4],
      [11, 10, 2],
      [10, 7, 6],
      [7, 1, 8],
      [3, 9, 4],
      [3, 4, 2],
      [3, 2, 6],
      [3, 6, 8],
      [3, 8, 9],
      [4, 9, 5],
      [2, 4, 11],
      [6, 2, 10],
      [8, 6, 7],
      [9, 8, 1],
    ];
  for (let k = 1; k < n; k++) {
    const m = new Map<string, number>(),
      mi = (a: number, b: number) => {
        const c = a < b ? a + '.' + b : b + '.' + a;
        let i = m.get(c);
        if (i === undefined) m.set(c, (i = V.push(unit(plus(V[a]!, V[b]!))) - 1));
        return i;
      };
    V = V.slice();
    F = F.flatMap(([a, b, c]) => {
      const x = mi(a!, b!),
        y = mi(b!, c!),
        z = mi(c!, a!);
      return [
        [a!, x, z],
        [b!, y, x],
        [c!, z, y],
        [x, y, z],
      ];
    });
  }
  return { V, F };
}
const ICO = [icosphere(1), icosphere(2), icosphere(3)];
/** Bloc de roche : une boule à facettes, aplatie, cabossée. */
export function roche(x: number, y: number, z: number, r: number, ap = 0.7, g = 0, n = 1): Forme {
  const q = hasard(g * 7 + 3),
    ga = () => Math.sqrt(-2 * Math.log(1 - q() * 0.999)) * Math.cos(6.283 * q()),
    an = q() * 6.3,
    ca = Math.cos(an),
    sa = Math.sin(an),
    D = [...Array(9)].map(() => ({ u: unit([ga(), ga(), ga() * 0.7]), k: 0.66 + 0.24 * q() }));
  return {
    V: ICO[n]!.V.map((v) => {
      let p = v;
      for (const { u, k } of D) {
        const s = pt(p, u);
        if (s > k) p = plus(p, u, -(s - k) * 0.93);
      }
      const a = p[0] * r * (0.9 + 0.07 * q()),
        b = p[1] * r * 0.86;
      return [x + a * ca - b * sa, y + a * sa + b * ca, z + p[2] * r * ap];
    }),
    F: ICO[n]!.F,
  };
}
/** Une face plate en éventail autour de son centre : pour les contours un peu creux. */
export function plaque(P: V3[], c?: V3): Forme {
  const m =
    c ??
    fois(
      P.reduce((a, b) => plus(a, b), [0, 0, 0] as V3),
      1 / P.length,
    );
  return { V: [...P, m], F: P.map((_, i) => [i, (i + 1) % P.length, P.length]) };
}
export const deplace = (f: Forme, g: (p: V3) => V3): Forme => ({ V: f.V.map(g), F: f.F });
/** Distance d'un point du sol au bord d'un contour, négative au-dehors. */
export function auBord(P: [number, number][], x: number, y: number) {
  let d = 1e9,
    ins = false;
  for (let i = 0, k = P.length - 1; i < P.length; k = i++) {
    const [xa, ya] = P[i]!,
      [xb, yb] = P[k]!,
      t = Math.max(0, Math.min(1, ((x - xa) * (xb - xa) + (y - ya) * (yb - ya)) / ((xb - xa) ** 2 + (yb - ya) ** 2 || 1)));
    d = Math.min(d, Math.hypot(x - xa - t * (xb - xa), y - ya - t * (yb - ya)));
    if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) ins = !ins;
  }
  return ins ? d : -d;
}
export { long };
