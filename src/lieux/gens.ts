/* Les habitants : de petits corps articulés. Chaque membre est une tige ; une pose dit où vont les mains, les pieds et le dos. */
import type { Encre, Essaim } from '../moteur/encre.ts';
import { borne } from '../moteur/calcul.ts';
import { bloc, CL, coul, ovale, Tas, tour, tube } from '../moteur/formes.ts';
import { moins, plus, tige, unit, vec, vers, long, fois, type V3 } from '../moteur/maths.ts';

export type Pose = 'attend' | 'marche' | 'court' | 'creuse' | 'pend' | 'joie' | 'peur' | 'tire' | 'assis' | 'montre' | 'porte' | 'nage';
export type Quelquun = {
  p: V3;
  az: number;
  ech: number;
  pose: Pose;
  ph: number;
  id: number;
  peau: V3;
  pagne: V3;
  cheveux: V3;
  robe: boolean;
  enfant: boolean;
  outil: 'houe' | 'jarre' | 'torche' | 'rame' | null;
  vu: boolean;
  /** Mélange vers une nouvelle pose, pour éviter les sauts. */
  _a?: Articul;
  _t?: number;
  _pose?: Pose;
};
type Articul = { h: V3; c: V3; t: V3; mg: V3; md: V3; pg: V3; pd: V3 };
const PEAUX = ['#8A5230', '#7A4528', '#94603A', '#6E3E26'].map(coul),
  TISSUS = ['#F2EAD6', '#EADFC4', '#F6F0E2', '#E3D3AE'].map(coul),
  NOIR = coul('#2B2238');
let suite = 0;
export function quelquun(o: Partial<Quelquun> & { p: V3 }): Quelquun {
  const k = suite++;
  return {
    az: 0,
    ech: 1.5,
    pose: 'attend',
    ph: (k * 2.399) % 6.28,
    id: 30000 + (k % 9000),
    peau: PEAUX[k % 4]!,
    pagne: TISSUS[(k * 3) % 4]!,
    cheveux: NOIR,
    robe: k % 3 === 2,
    enfant: false,
    outil: null,
    vu: true,
    ...o,
  };
}
const { sin, cos, abs, max, PI } = Math;
/** Où sont les articulations, dans le repère du corps : x à droite, y devant, z en haut. */
function articule(q: Quelquun, t: number): Articul {
  const f = t * 1 + q.ph,
    r = (h: V3, c: V3, te: V3, mg: V3, md: V3, pg: V3, pd: V3): Articul => ({ h, c, t: te, mg, md, pg, pd });
  switch (q.pose) {
    case 'marche': {
      const w = f * 6.2,
        s = sin(w),
        b = abs(cos(w)) * 0.025;
      return r(
        [0, 0, 0.86 + b],
        [0, 0.03, 1.38 + b],
        [0, 0.05, 1.5 + b],
        [-0.25, -0.2 * s + 0.05, 0.95],
        [0.25, 0.2 * s + 0.05, 0.95],
        [-0.09, 0.24 * s, 0.05 + max(0, cos(w)) * 0.1],
        [0.09, -0.24 * s, 0.05 + max(0, -cos(w)) * 0.1],
      );
    }
    case 'court': {
      const w = f * 10,
        s = sin(w),
        b = abs(cos(w)) * 0.06;
      return r(
        [0, 0, 0.84 + b],
        [0, 0.14, 1.34 + b],
        [0, 0.2, 1.46 + b],
        [-0.3, -0.3 * s + 0.15, 1.15],
        [0.3, 0.3 * s + 0.15, 1.15],
        [-0.09, 0.36 * s, 0.06 + max(0, cos(w)) * 0.22],
        [0.09, -0.36 * s, 0.06 + max(0, -cos(w)) * 0.22],
      );
    }
    case 'creuse': {
      const u = (f * 0.95) % 1,
        k = u < 0.55 ? sin((u / 0.55) * PI * 0.5) : 1 - ((u - 0.55) / 0.45) ** 2 * 1,
        a = k * 0.9; // lever lentement, frapper vite
      return r(
        [0, -0.05, 0.8],
        [0, 0.3 - 0.18 * a, 1.22 + 0.1 * a],
        [0, 0.4 - 0.2 * a, 1.32 + 0.12 * a],
        [-0.1, 0.5 - 0.12 * a, 0.78 + 0.62 * a],
        [0.12, 0.64 - 0.3 * a, 0.62 + 1.0 * a],
        [-0.16, 0.14, 0.05],
        [0.16, -0.2, 0.05],
      );
    }
    case 'pend': {
      const w = f * 9,
        s = sin(w);
      return r(
        [0, 0.02 * s, 0.84],
        [0, 0, 1.36],
        [0, 0.03, 1.48],
        [-0.16, 0.05, 1.86],
        [0.16, 0.05, 1.86],
        [-0.1, 0.22 * s, 0.16 + 0.08 * cos(w)],
        [0.1, -0.22 * s, 0.16 - 0.08 * cos(w)],
      );
    }
    case 'joie': {
      const w = f * 7,
        b = max(0, sin(w)) * 0.22,
        s = sin(w * 1.0 + 0.6) * 0.1;
      return r(
        [0, 0, 0.86 + b],
        [0, 0, 1.38 + b],
        [0, 0.02, 1.5 + b],
        [-0.34 - s, 0.05, 1.86 + b],
        [0.34 - s, 0.05, 1.86 + b],
        [-0.11, 0, 0.05 + b],
        [0.11, 0.02, 0.05 + b],
      );
    }
    case 'peur': {
      const w = f * 13,
        s = sin(w) * 0.05;
      return r(
        [0, 0, 0.82],
        [0, 0.02, 1.33],
        [0, 0.03, 1.44],
        [-0.28 + s, 0.16, 1.72 - s],
        [0.28 + s, 0.16, 1.72 + s],
        [-0.12, 0.05, 0.05],
        [0.12, -0.03, 0.05],
      );
    }
    case 'tire': {
      const w = f * 3.4,
        a = 0.5 + 0.5 * sin(w);
      return r(
        [0, -0.1 - 0.12 * a, 0.74],
        [0, -0.32 - 0.16 * a, 1.2],
        [0, -0.34 - 0.16 * a, 1.32],
        [-0.08, 0.22 - 0.1 * a, 1.02],
        [0.1, 0.34 - 0.1 * a, 0.98],
        [-0.14, 0.2, 0.05],
        [0.14, -0.14, 0.05],
      );
    }
    case 'assis':
      return r(
        [0, 0, 0.22],
        [0, 0.02, 0.74 + 0.01 * sin(f * 1.6)],
        [0, 0.05, 0.86 + 0.01 * sin(f * 1.6)],
        [-0.2, 0.34, 0.42],
        [0.2, 0.34, 0.42],
        [-0.16, 0.5, 0.06],
        [0.16, 0.46, 0.06],
      );
    case 'montre':
      return r(
        [0, 0, 0.86],
        [0, 0, 1.38],
        [0, 0.03, 1.5],
        [-0.26, 0.05, 0.92],
        [0.24, 0.6 + 0.03 * sin(f * 4), 1.44],
        [-0.11, 0.04, 0.05],
        [0.11, -0.03, 0.05],
      );
    case 'porte':
      return r([0, 0, 0.84], [0, -0.03, 1.36], [0, -0.01, 1.48], [-0.16, 0.3, 1.12], [0.16, 0.3, 1.12], [-0.1, 0.05, 0.05], [0.1, -0.03, 0.05]);
    case 'nage': {
      const w = f * 5;
      return r(
        [0, -0.1, 0.1],
        [0, 0.1, 0.55],
        [0, 0.13, 0.67],
        [-0.4, 0.25 + 0.1 * sin(w), 0.62 + 0.14 * cos(w)],
        [0.4, 0.25 - 0.1 * sin(w), 0.62 - 0.14 * cos(w)],
        [-0.1, -0.2, -0.5],
        [0.1, -0.25, -0.5],
      );
    }
    default: {
      const s = sin(f * 1.7) * 0.012,
        b = sin(f * 0.6) * 0.02;
      return r(
        [b, 0, 0.86],
        [b * 0.6, 0, 1.38 + s],
        [b * 0.4, 0.02, 1.5 + s],
        [-0.25, 0.05, 0.9 + s],
        [0.25, 0.05, 0.9 + s],
        [-0.1, 0.03, 0.05],
        [0.1, -0.02, 0.05],
      );
    }
  }
}
/** Le coude ou le genou : à longueur fixe, du côté qu'on veut. */
function plie(a: V3, b: V3, l: number, cote: V3): V3 {
  const d = moins(b, a),
    L = borne(long(d), 0.01, 2 * l * 0.999),
    m = vers(a, b, 0.5),
    k = Math.sqrt(max(0, l * l - (L / 2) ** 2)),
    u = unit(d);
  let w = moins(cote, fois(u, cote[0] * u[0] + cote[1] * u[1] + cote[2] * u[2]));
  w = unit(w);
  return plus(m, w, k);
}
export class Foule {
  gens: Quelquun[] = [];
  essaims: Essaim[];
  private E: Record<'membre' | 'pied' | 'torse' | 'pagne' | 'robe' | 'tete' | 'cheveux' | 'main' | 'houe' | 'jarre' | 'torche' | 'rame', Essaim>;
  constructor(e: Encre) {
    const f = (g: (T: Tas) => void) => {
        const T = new Tas(1, CL.gens);
        g(T);
        return e.essaim(T);
      },
      L = { lisse: true };
    this.E = {
      membre: f((T) =>
        T.aj(
          tour(
            [
              [0.62, -1],
              [0.78, -0.62],
              [1, -0.1],
              [0.8, 0],
            ],
            7,
          ),
          '#fff000',
          L,
        ),
      ),
      pied: f((T) =>
        T.aj(
          ovale(
            [
              [0, 0.05, 0, 0.05, 0.13],
              [0, 0.03, 0.06, 0.04, 0.08],
            ],
            8,
          ),
          '#fff000',
          L,
        ),
      ),
      // torse : du cou (0) aux hanches (-1)
      torse: f((T) =>
        T.aj(
          ovale(
            [
              [0, 0, -1, 0.14, 0.105],
              [0, 0, -0.72, 0.15, 0.105],
              [0, 0, -0.34, 0.2, 0.115],
              [0, 0, -0.1, 0.175, 0.095],
              [0, 0, 0, 0.06, 0.06],
            ],
            12,
          ),
          '#fff000',
          L,
        ),
      ),
      pagne: f((T) =>
        T.aj(
          ovale(
            [
              [0, 0.01, -1, 0.2, 0.17],
              [0, 0, -0.4, 0.17, 0.135],
              [0, 0, 0, 0.15, 0.115],
            ],
            12,
          ),
          '#fff000',
          L,
        ),
      ),
      robe: f((T) =>
        T.aj(
          ovale(
            [
              [0, 0.01, -1, 0.2, 0.18],
              [0, 0, -0.6, 0.175, 0.15],
              [0, 0, -0.34, 0.172, 0.135],
              [0, 0, 0.1, 0.13, 0.105],
              [0, 0.01, 0.4, 0.16, 0.12],
              [0, 0.005, 0.5, 0.13, 0.09],
            ],
            14,
          ),
          '#fff000',
          L,
        ),
      ),
      tete: f((T) =>
        T.aj(
          ovale(
            [
              [0, 0, -0.02, 0.055, 0.055],
              [0, 0.01, 0.06, 0.055, 0.06],
              [0, 0.03, 0.08, 0.075, 0.085],
              [0, 0.03, 0.16, 0.09, 0.105],
              [0, 0.02, 0.24, 0.065, 0.08],
            ],
            11,
          ),
          '#fff000',
          L,
        ),
      ),
      cheveux: f((T) =>
        T.aj(
          ovale(
            [
              [0, -0.03, 0.08, 0.09, 0.085],
              [0, -0.015, 0.16, 0.102, 0.112],
              [0, -0.005, 0.23, 0.08, 0.095],
              [0, 0, 0.275, 0.03, 0.04],
            ],
            11,
          ),
          '#fff000',
          L,
        ),
      ),
      main: f((T) =>
        T.aj(
          ovale(
            [
              [0, 0, -0.05, 0.022, 0.026],
              [0, 0, -0.01, 0.036, 0.034],
              [0, 0, 0.03, 0.022, 0.022],
            ],
            7,
          ),
          '#fff000',
          L,
        ),
      ),
      houe: f((T) => {
        T.aj(
          tube(
            [
              [0, 0, 0.35],
              [0, 0, -1],
            ],
            0.024,
            6,
          ),
          '#6B4A2C',
        );
        T.aj(bloc(0, 0.16, -1.02, 0.15, 0.36, 0.05), '#4A3320');
      }),
      jarre: f((T) =>
        T.aj(
          tour(
            [
              [0.05, -0.2],
              [0.15, -0.08],
              [0.16, 0.05],
              [0.07, 0.18],
              [0.09, 0.22],
            ],
            11,
          ),
          '#B5552F',
          L,
        ),
      ),
      torche: f((T) => {
        T.aj(
          tube(
            [
              [0, 0, -0.2],
              [0, 0, 0.3],
            ],
            [0.02, 0.03],
            7,
          ),
          '#6B4A2C',
        );
        T.aj(
          tour(
            [
              [0.05, 0.28],
              [0.09, 0.38],
              [0.05, 0.52],
              [0.005, 0.68],
            ],
            8,
          ),
          '#FFD36A',
          { cl: CL.lueur, lisse: true },
        );
      }),
      rame: f((T) => {
        T.aj(
          tube(
            [
              [0, 0, 0.7],
              [0, 0, -0.9],
            ],
            0.02,
            6,
          ),
          '#8C6239',
        );
        T.aj(bloc(0, 0, -1.45, 0.17, 0.03, 0.6), '#8C6239');
      }),
    };
    this.essaims = Object.values(this.E);
  }
  pose(q: Quelquun, p: Pose) {
    if (q.pose === p) return;
    q.pose = p;
    q._t = 0;
  }
  anime(t: number, dt: number) {
    for (const e of this.essaims) e.vide();
    const E = this.E;
    for (const q of this.gens) {
      if (!q.vu) continue;
      let a = articule(q, t);
      if (q._a && (q._t ?? 1) < 1) {
        q._t = Math.min(1, (q._t ?? 0) + dt * 6);
        const k = q._t,
          b = q._a;
        a = {
          h: vers(b.h, a.h, k),
          c: vers(b.c, a.c, k),
          t: vers(b.t, a.t, k),
          mg: vers(b.mg, a.mg, k),
          md: vers(b.md, a.md, k),
          pg: vers(b.pg, a.pg, k),
          pd: vers(b.pd, a.pd, k),
        };
      }
      q._a = a;
      const s = q.ech * (q.enfant ? 0.66 : 1),
        c = cos(q.az),
        d = sin(q.az),
        W = (v: V3): V3 => [q.p[0] + s * (v[0] * c - v[1] * d), q.p[1] + s * (v[0] * d + v[1] * c), q.p[2] + s * v[2]],
        D = (v: V3): V3 => [v[0] * c - v[1] * d, v[0] * d + v[1] * c, v[2]],
        av = D([0, 1, 0]),
        dos = unit(moins(a.c, a.h)),
        av2 = D(unit(moins([0, 1, 0], fois(dos, dos[1])))),
        dr = vec(moins(a.c, a.h), [0, -1, 0]),
        x = unit(dr[0] < 0 ? fois(dr, -1) : dr),
        id = q.id;
      const cou = W(plus(a.c, dos, 0.05)),
        han = W(a.h);
      E.torse.aj(tige(cou, han, s, av2), q.robe ? q.pagne : q.peau, id);
      if (q.robe)
        E.robe.aj(
          tige(han, W([a.h[0] * 0.6 + (a.pg[0] + a.pd[0]) * 0.2, (a.pg[1] + a.pd[1]) * 0.35 + a.h[1] * 0.3, max(0.22, a.h[2] - 0.62)]), s, av),
          q.pagne,
          id,
        );
      else E.pagne.aj(tige(W(plus(a.h, dos, 0.1)), W([a.h[0], a.h[1] + (a.pg[1] + a.pd[1]) * 0.12, a.h[2] - 0.34]), s, av), q.pagne, id);
      const te = tige(W(plus(a.t, [0, 0, 0], 1)), W(moins(a.t, plus(fois(dos, 0.5), [0, -0.02, 0.5]))), s, av);
      for (const i of [8, 9, 10]) te[i]! *= s / (Math.hypot(te[8]!, te[9]!, te[10]!) || 1);
      E.tete.aj(te, q.peau, id);
      E.cheveux.aj(te, q.cheveux, id);
      for (const [m, k] of [
        [a.mg, -1],
        [a.md, 1],
      ] as const) {
        const ep = plus(plus(a.c, x, k * 0.19), dos, -0.03),
          co = plie(ep, m, 0.29, [k * 0.6, -0.5, -0.6]),
          A = W(ep),
          B = W(co),
          M = W(m);
        E.membre.aj(tige(A, B, 0.05 * s), q.peau, id);
        E.membre.aj(tige(B, M, 0.04 * s), q.peau, id);
        E.main.aj(tige(M, plus(M, [0, 0, -s])!, s), q.peau, id);
      }
      for (const [p, k] of [
        [a.pg, -1],
        [a.pd, 1],
      ] as const) {
        const hh = plus(a.h, x, k * 0.08),
          ge = plie(hh, p, 0.43, [k * 0.1, 1, 0.1]),
          A = W(hh),
          B = W(ge),
          M = W(p);
        E.membre.aj(tige(A, B, 0.075 * s), q.peau, id);
        E.membre.aj(tige(B, M, 0.055 * s), q.peau, id);
        E.pied.aj(tige(plus(M, [0, 0, -0.05 * s]), plus(M, [0, 0, -1.05 * s]), s, av), q.peau, id);
      }
      if (q.outil === 'houe') {
        const g = W(a.mg),
          m = W(a.md),
          u = unit(moins(m, g));
        const T = tige(g, plus(g, u, s * 1.05), s, D([0, -1, 0]));
        E.houe.aj(T, null, id);
      } else if (q.outil === 'jarre') E.jarre.aj(tige(W(vers(a.mg, a.md, 0.5)), W(plus(vers(a.mg, a.md, 0.5), [0, 0, -1])), s, av), null, id);
      else if (q.outil === 'torche') E.torche.aj(tige(W(a.md), W(plus(a.md, [0, -0.1, -1])), s, av), null, id);
      else if (q.outil === 'rame') {
        const g = W(a.mg),
          m = W(a.md),
          u = unit(moins(g, m));
        E.rame.aj(tige(vers(g, m, 0.5), plus(vers(g, m, 0.5), u, s), s, av), null, id);
      }
    }
  }
}
