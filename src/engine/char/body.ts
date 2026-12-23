/* Corps humain construit par le code : silhouettes, coiffures, vêtements. Un seul maillage par personnage, donc un seul appel de dessin. */
import { BufferAttribute, type BufferGeometry } from 'three';
import { Mesher, type Layer, type V3 } from '../geo/mesher.ts';
import { clamp, lerp, noise2, smooth } from '../core/math.ts';
import { J, REST } from './rig.ts';

export type Hair =
  | 'rase'
  | 'court'
  | 'boucles'
  | 'afro'
  | 'queue'
  | 'tresses'
  | 'chignon'
  | 'foulard'
  | 'long'
  | 'perruque'
  | 'perruque_longue'
  | 'meche'
  | 'bandeau'
  | 'bonnet';
export type Top = 'nu' | 'chemise' | 'veste' | 'tunique' | 'robe' | 'echarpe';
export type Bottom = 'pagne' | 'pagne_long' | 'pantalon' | 'robe' | 'jupe';
export interface Look {
  sex: 'm' | 'f';
  age?: 'enfant' | 'adulte' | 'ancien';
  build?: number;
  height?: number;
  skin: string;
  hair: Hair;
  hairColor?: string;
  eyes?: string;
  beard?: 'aucune' | 'bouc' | 'courte';
  kohl?: number;
  top: Top;
  topColor?: string;
  bottom: Bottom;
  bottomColor?: string;
  accent?: string;
  shoes?: 'nus' | 'sandales' | 'bottes';
  shoeColor?: string;
  collar?: boolean;
  sash?: boolean;
  bag?: 'aucun' | 'sacoche' | 'sac' | 'etui';
  bagColor?: string;
  tool?: string;
  /** 1 : premier plan ; 0,5 : foule ; 0,3 : lointain. */ q?: number;
}
type W = readonly [number, number, number, number];

class Body extends Mesher {
  si: number[] = [];
  swt: number[] = [];
  face: number[] = [];
  /** Attache aux os les sommets créés par fn. */
  part(w: (x: number, y: number, z: number) => W, fn: () => void, face = 0) {
    const s = this.count;
    fn();
    const p = this.positions;
    for (let i = s; i < this.count; i++) {
      const [a, wa, b, wb] = w(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
      this.si.push(a, b, 0, 0);
      this.swt.push(wa, wb, 0, 0);
      if (!face) this.face.push(0);
    }
    return this;
  }
}
const TAU = Math.PI * 2;
/** Anneau elliptique, sens direct vu de dessus ; p > 2 : plus carré. */
const ring = (cx: number, y: number, cz: number, rx: number, rz: number, n: number, p = 2): V3[] =>
  Array.from({ length: n }, (_, i) => {
    const a = -(i / n) * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      e = 2 / p;
    return [cx + Math.sign(c) * Math.abs(c) ** e * rx, y, cz + Math.sign(s) * Math.abs(s) ** e * rz];
  });

/* Tête : ellipsoïde sculpté. a : azimut (0 = visage), p : latitude. Repère centré sur la tête. */
const g = (x: number, s: number) => Math.exp(-(x / s) * (x / s));
function headAt(a: number, p: number, off = 0, f = 0): [number, number, number] {
  const c = Math.cos(p),
    dx = c * Math.sin(a),
    dy = Math.sin(p),
    dz = c * Math.cos(a);
  let y = dy * 0.114,
    jaw = smooth(0.05, 1, -dy),
    x = dx * (0.0775 - f * 0.002) * (1 - (0.24 + 0.06 * f) * jaw),
    z = dz * (dz < 0 ? 0.103 - 0.02 * jaw : 0.093 - 0.004 * jaw);
  if (dz > 0) {
    const n =
      g(x, 0.0105 + 0.006 * smooth(0.01, -0.022, y)) *
      (y > -0.02 ? smooth(0.03, -0.018, y) : smooth(-0.034, -0.021, y));
    z += 0.0225 * n * (1 - 0.18 * f);
    z -= 0.0075 * g(Math.abs(x) - 0.031, 0.015) * g(y - 0.01, 0.012);
    z += 0.0035 * g(y - 0.034, 0.009) * g(x, 0.05) * (1 - 0.6 * f);
    z += 0.005 * g(x, 0.019) * g(y + 0.053, 0.009) + 0.008 * g(x, 0.022) * g(y + 0.092, 0.016);
    const ch = g(Math.abs(x) - 0.045, 0.02) * g(y + 0.012, 0.02);
    z += 0.005 * ch;
    x += Math.sign(x) * 0.002 * ch;
  }
  y -= 0.004 * jaw;
  return [x + dx * off, y + dy * off, z + dz * off];
}
export const FACE_W = 0.176,
  FACE_H = 0.24;

const mixW = (a: number, b: number, t: number): W => [a, 1 - t, b, t];
const torsoW = (_x: number, y: number): W =>
  y < 1.0
    ? [J.hips, 1, J.spine, 0]
    : y < 1.13
      ? mixW(J.hips, J.spine, smooth(1.0, 1.13, y))
      : y < 1.31
        ? mixW(J.spine, J.chest, smooth(1.13, 1.31, y))
        : y < 1.45
          ? [J.chest, 1, J.neck, 0]
          : mixW(J.chest, J.neck, smooth(1.45, 1.52, y));
const armW =
  (l: boolean) =>
  (x: number, y: number): W => {
    const a = l ? J.armL : J.armR,
      f = a + 1,
      h = a + 2;
    if (y > 1.35) return mixW(a, J.chest, smooth(1.37, 1.49, y) * 0.55 * smooth(0.2, 0.13, Math.abs(x)));
    if (y > 1.19) return [a, 1, f, 0];
    if (y > 1.1) return mixW(f, a, smooth(1.1, 1.19, y));
    if (y > 0.925) return [f, 1, h, 0];
    return mixW(h, f, smooth(0.875, 0.925, y));
  };
const legW =
  (l: boolean) =>
  (_x: number, y: number): W => {
    const a = l ? J.legL : J.legR,
      s = a + 1,
      f = a + 2;
    if (y > 0.8) return mixW(a, J.hips, smooth(0.84, 0.99, y));
    if (y > 0.56) return [a, 1, s, 0];
    if (y > 0.45) return mixW(s, a, smooth(0.45, 0.56, y));
    if (y > 0.12) return [s, 1, f, 0];
    return mixW(f, s, smooth(0.07, 0.13, y));
  };
/** Jupes et pagnes : chaque pan suit la jambe de son côté. */
const skirtW =
  (soft = 1) =>
  (x: number, y: number): W => {
    const k = smooth(0.97, 0.74, y) * 0.86 * soft,
      l = smooth(-0.07, 0.07, x),
      low = y < 0.5;
    if (low) {
      const q = smooth(0.52, 0.2, y) * 0.5;
      return x > 0 ? [J.legL, 1 - q, J.shinL, q] : [J.legR, 1 - q, J.shinR, q];
    }
    return k < 0.5 ? (l > 0.5 ? mixW(J.hips, J.legL, k) : mixW(J.hips, J.legR, k)) : mixW(J.legR, J.legL, l);
  };
const rigid = (b: number) => (): W => [b, 1, b, 0];

export function buildBody(L: Look): BufferGeometry {
  const m = new Body(),
    Q = L.q ?? 1,
    seg = (n: number) => Math.max(Q < 0.4 ? 5 : 6, Math.round(n * (Q < 0.4 ? 0.34 : Q < 1 ? 0.62 : 1))),
    fem = L.sex === 'f' ? 1 : 0,
    kid = L.age === 'enfant',
    b = (L.build ?? 0) + (kid ? -0.4 : 0),
    bw = 1 + 0.09 * b,
    skin = L.skin;
  const sh = (fem ? 0.9 : 1) * (kid ? 0.88 : 1),
    wa = (fem ? 0.86 : 1) * (1 + 0.1 * b),
    hp = fem ? 1.05 : 1,
    lb = (fem ? 0.9 : 1) * bw;

  /* torse : [y, demi-largeur, demi-profondeur, décalage z] */
  const T: [number, number, number, number][] = [
    [0.855, 0.105 * hp, 0.094, -0.004],
    [0.9, 0.15 * hp, 0.112, -0.008],
    [0.955, 0.162 * hp, 0.115 + 0.006 * fem, -0.012],
    [1.02, 0.15 * hp * lerp(1, wa, 0.5), 0.104, -0.004],
    [1.1, 0.132 * wa, 0.094 * wa, 0.004],
    [1.18, 0.141 * lerp(1, wa, 0.7), 0.1, 0.004],
    [1.26, 0.16 * sh, 0.113, 0.004],
    [1.33, 0.172 * sh, 0.116, 0.002],
    [1.39, 0.174 * sh, 0.106, -0.004],
    [1.425, 0.166 * sh, 0.09, -0.01],
    [1.452, 0.134 * sh, 0.076, -0.013],
    [1.476, 0.092, 0.066, -0.013],
    [1.5, 0.063, 0.058, -0.008],
    [1.54, 0.0525, 0.055, 0],
    [1.6, 0.053, 0.056, 0.006],
  ];
  if (Q < 1) T.splice(5, 1);
  const torso = (off: number, y0: number, y1: number, n = seg(18), k = 1): V3[][] =>
    T.filter((t) => t[0] >= y0 - 1e-3 && t[0] <= y1 + 1e-3).map(([y, rx, rz, cz]) =>
      ring(0, y, cz, (rx + off) * k, rz + off, n, y > 1.12 && y < 1.44 ? 2.35 : 2.1).map(([x, yy, z]) => {
        let zz = z;
        if (z > 0) {
          const bu =
            fem && !kid
              ? 0.03 * g(y - 1.29, 0.05) * g(Math.abs(x) - 0.062, 0.042)
              : 0.008 * g(y - 1.33, 0.045) * g(Math.abs(x) - 0.07, 0.05);
          zz += bu;
        } else zz -= 0.006 * g(y - 1.36, 0.05) * g(Math.abs(x) - 0.08, 0.05) - 0.006 * g(x, 0.03) * g(y - 1.25, 0.15);
        return [x, yy, zz] as V3;
      }),
    );
  const bare = L.top === 'nu' || L.top === 'echarpe' || L.top === 'robe';
  const body = torso(0, bare ? 0.85 : 1.3, 1.61, seg(24)),
    model = bare && !fem && Q === 1;
  m.color(skin).mat('flat');
  m.part(torsoW, () =>
    m.loft(body, {
      closeU: true,
      tint: model
        ? (i, j) => {
            const [x, y, z] = body[i]![j % body[i]!.length]!;
            return z > 0
              ? 1 -
                  0.13 * g(x, 0.018) * smooth(1.05, 1.15, y) * smooth(1.43, 1.36, y) -
                  0.15 * g(y - 1.268, 0.022) * g(Math.abs(x) - 0.075, 0.055) -
                  0.12 * g(y - 1.46, 0.02) * g(Math.abs(x) - 0.05, 0.03)
              : 1 - 0.14 * g(x, 0.02) * smooth(1.42, 1.3, y);
          }
        : undefined,
    }),
  );

  /* bras et mains */
  for (const s of [1, -1] as const) {
    const l = s > 0,
      X = (y: number) => s * (0.178 * (sh * 0.5 + 0.5) + (1.42 - y) * 0.117),
      A: [number, number, number, number][] = [
        [1.446, 0.022, 0.028, -0.05],
        [1.436, 0.043, 0.046, -0.024],
        [1.412, 0.0555, 0.057, -0.006],
        [1.375, 0.057, 0.059, 0],
        [1.32, 0.05, 0.055, 0.001],
        [1.26, 0.0445, 0.049, 0],
        [1.19, 0.039, 0.042, 0],
        [1.145, 0.0365, 0.039, 0],
        [1.09, 0.039, 0.0405, 0],
        [1.02, 0.035, 0.036, 0],
        [0.95, 0.027, 0.028, 0],
        [0.905, 0.0235, 0.026, 0],
      ];
    m.color(skin)
      .mat('flat')
      .part(armW(l), () =>
        m.loft(
          [...A]
            .reverse()
            .map(([y, rx, rz, dx]) =>
              ring(
                X(y) + s * dx,
                y,
                y < 1.1 ? lerp(0.012, -0.012, inv01(0.9, 1.1, y)) : -0.008,
                rx * lb,
                rz * lb,
                seg(10),
              ),
            ),
          { closeU: true, capEnd: true },
        ),
      );
    const hx = X(0.9),
      H: [number, number, number, number][] = [
        [0.912, 0.021, 0.025, 0.012],
        [0.885, 0.0225, 0.034, 0.014],
        [0.85, 0.021, 0.041, 0.016],
        [0.815, 0.019, 0.04, 0.018],
        [0.775, 0.0155, 0.034, 0.02],
        [0.74, 0.011, 0.024, 0.02],
      ];
    m.part(armW(l), () => {
      m.loft(
        [...H].reverse().map(([y, rx, rz, cz]) => ring(hx + s * 0.002, y, cz, rx, rz, seg(8), 2.4)),
        { closeU: true, capStart: true },
      );
      if (Q === 1)
        m.tube(
          [
            [hx - s * 0.004, 0.878, 0.04],
            [hx - s * 0.008, 0.85, 0.06],
            [hx - s * 0.01, 0.82, 0.066],
          ],
          [0.0125, 0.0115, 0.008],
          6,
        );
    });
  }
  /* jambes et pieds */
  const hem =
    L.bottom === 'pagne'
      ? 0.66
      : L.bottom === 'pagne_long'
        ? 0.42
        : L.bottom === 'robe' || L.bottom === 'jupe'
          ? 0.5
          : 9;
  for (const s of [1, -1] as const) {
    const l = s > 0,
      long = L.bottom === 'pantalon',
      X = (y: number) => s * (0.092 + (0.92 - y) * 0.008),
      G: [number, number, number, number][] = [
        [0.93, 0.074, 0.088, -0.004],
        [0.86, 0.0775, 0.09, -0.002],
        [0.76, 0.07, 0.081, 0],
        [0.64, 0.059, 0.067, 0.002],
        [0.55, 0.0495, 0.055, 0.002],
        [0.5, 0.047, 0.053, 0.004],
        [0.45, 0.0455, 0.05, 0],
        [0.37, 0.048, 0.0555, -0.012],
        [0.29, 0.043, 0.05, -0.013],
        [0.18, 0.031, 0.036, -0.012],
        [0.1, 0.0275, 0.034, -0.012],
        [0.055, 0.03, 0.038, -0.012],
      ];
    if (!long || L.shoes !== 'bottes')
      m.color(skin)
        .mat('flat')
        .part(legW(l), () =>
          m.loft(
            G.slice(long ? 8 : 0)
              .reverse()
              .map(([y, rx, rz, cz]) => {
                const s = y > hem ? 0.8 : 1;
                /* sous l'étoffe, la cuisse s'affine : elle ne la traverse plus quand la jambe se lève */ return ring(
                  X(y),
                  y,
                  cz,
                  rx * lb * (fem && y > 0.7 ? 1.06 : 1) * s,
                  rz * lb * s,
                  seg(10),
                );
              }),
            { closeU: true },
          ),
        );
    if (long)
      m.color(L.bottomColor ?? '#54616b', 0)
        .mat('cloth')
        .part(legW(l), () =>
          m.loft(
            G.slice(0, 10)
              .reverse()
              .map(([y, rx, rz, cz]) => {
                const f = 0.011 + 0.009 * smooth(0.6, 0.18, y);
                return ring(X(y), y === 0.18 ? 0.15 : y, cz, rx * lb + f, rz * lb + f, seg(11));
              }),
            { closeU: true },
          ),
        );
    const boot = L.shoes === 'bottes',
      e = boot ? 0.009 : 0,
      c = boot ? (L.shoeColor ?? '#5a3d28') : skin,
      fx = X(0.05),
      F: [number, number, number, number][] = [
        [-0.075, 0.026, 0.05, 0.036],
        [-0.05, 0.034, 0.062, 0.04],
        [0.0, 0.035, 0.062, 0.046],
        [0.05, 0.039, 0.047, 0.036],
        [0.095, 0.044, 0.034, 0.024],
        [0.135, 0.043, 0.026, 0.0175],
        [0.168, 0.032, 0.02, 0.013],
      ];
    m.color(c)
      .mat('flat')
      .part(legW(l), () =>
        m.loft(
          F.map(([z, rx, h, cy]) =>
            Array.from({ length: seg(9) }, (_, i) => {
              const n = seg(9),
                a = (i / n) * TAU,
                sy = Math.sin(a);
              return [fx + Math.cos(a) * (rx + e), Math.max(0.004, cy + sy * (h + e) * (sy < 0 ? 0.9 : 0.62)), z] as V3;
            }),
          ),
          { closeU: true, capStart: true, capEnd: true },
        ),
      );
    if (boot) {
      m.color(L.shoeColor ?? '#5a3d28')
        .mat('flat')
        .part(legW(l), () =>
          m.loft(
            [
              [0.05, 0.042, 0.052, -0.01],
              [0.12, 0.042, 0.05, -0.012],
              [0.2, 0.046, 0.054, -0.013],
              [0.27, 0.053, 0.062, -0.013],
              [0.3, 0.058, 0.066, -0.013],
              [0.302, 0.05, 0.058, -0.013],
            ].map(([y, rx, rz, cz]) => ring(X(y!), y!, cz!, rx! * lb, rz! * lb, seg(11))),
            { closeU: true },
          ),
        );
      m.color('#2c2019').part(legW(l), () =>
        m.loft(
          F.map(
            ([z, rx]) =>
              [
                [fx - rx! - 0.012, 0.014, z!],
                [fx - rx! - 0.012, 0, z!],
                [fx + rx! + 0.012, 0, z!],
                [fx + rx! + 0.012, 0.014, z!],
              ] as V3[],
          ),
          { closeU: true, capStart: true, capEnd: true },
        ),
      );
    }
    if (L.shoes === 'sandales') {
      m.color(L.shoeColor ?? '#c9a96a')
        .mat('reed', 0.3)
        .part(legW(l), () => {
          m.loft(
            F.map(
              ([z, rx]) =>
                [
                  [fx - rx! - 0.008, 0.012, z!],
                  [fx - rx! - 0.008, 0, z!],
                  [fx + rx! + 0.008, 0, z!],
                  [fx + rx! + 0.008, 0.012, z!],
                ] as V3[],
            ),
            { closeU: true, capStart: true, capEnd: true },
          );
          if (Q === 1) {
            m.mat('flat');
            m.tube(
              [
                [fx - 0.04, 0.02, 0.02],
                [fx - 0.012, 0.062, 0.062],
                [fx, 0.045, 0.1],
                [fx + 0.012, 0.062, 0.062],
                [fx + 0.04, 0.02, 0.02],
              ],
              0.0045,
              5,
            );
          }
        });
    }
  }
  clothes(m, L, torso, seg, { lb, hp, sh, fem, kid });
  head(m, L, seg, { fem, kid });

  const geo = m.build(),
    n = m.count,
    si = new Uint8Array(m.si),
    sw = new Float32Array(m.swt);
  geo.setAttribute('skinIndex', new BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new BufferAttribute(sw, 4));
  const ax = geo.getAttribute('ax') as BufferAttribute;
  for (let i = 0; i < n; i++) ax.setW(i, m.face[i]! ? 255 : 0);
  return geo;
}
const inv01 = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
type Dim = { lb: number; hp: number; sh: number; fem: number; kid: boolean };

function clothes(
  m: Body,
  L: Look,
  torso: (o: number, a: number, b: number, n?: number, k?: number) => V3[][],
  seg: (n: number) => number,
  D: Dim,
) {
  const { hp, lb, sh, fem } = D,
    bc = L.bottomColor ?? '#ece2cd',
    tc = L.topColor ?? '#ece2cd',
    ac = L.accent ?? '#2a7f86',
    n = seg(22),
    Q = L.q ?? 1;
  const sleeve = (y1: number, off: number, col: string, flare = 0) => {
    for (const s of [1, -1] as const) {
      const X = (y: number) => s * (0.178 * (sh * 0.5 + 0.5) + (1.42 - y) * 0.117),
        rows: [number, number, number, number][] = [
          [1.452, 0.022, 0.03, -0.054],
          [1.443, 0.044, 0.048, -0.026],
          [1.415, 0.056, 0.058, -0.007],
          [1.375, 0.058, 0.06, 0],
          [1.32, 0.051, 0.055, 0.001],
          [1.24, 0.044, 0.049, 0],
          [1.145, 0.039, 0.042, 0],
          [1.05, 0.038, 0.04, 0],
          [0.96, 0.031, 0.032, 0],
        ];
      const u = rows.filter((r) => r[0] > y1);
      u.push([y1, lerp(0.06, 0.03, inv01(1.4, 0.95, y1)), lerp(0.062, 0.031, inv01(1.4, 0.95, y1)), 0]);
      m.color(col)
        .mat('cloth')
        .part(armW(s > 0), () => {
          const R = u.map(([y, rx, rz, dx], i) => {
            const f = off + (i === u.length - 1 ? flare : 0);
            return ring(X(y) + s * dx, y, y < 1.1 ? 0.002 : -0.008, rx * lb + f, rz * lb + f, seg(11));
          });
          const last = R[R.length - 1]!;
          R.push(last.map(([x, y, z]) => [lerp(X(y), x, 0.8), y + 0.004, z * 0.8] as V3));
          m.loft(R.reverse(), { closeU: true });
        });
    }
  };
  const kilt = (y1: number, flare: number, col: string, pleats = 0.006, y0 = 1.035) => {
    m.color(col)
      .mat('cloth')
      .part(skirtW(), () => {
        const k = 7,
          R: V3[][] = [];
        for (let i = 0; i <= k; i++) {
          const t = i / k,
            y = lerp(y0, y1, t),
            w = Math.sqrt(t);
          const rx = lerp(0.149 * hp, 0.19 * hp + flare, w) + 0.008,
            rz = lerp(0.112, 0.15 + flare, w) + 0.008;
          R.push(
            ring(0, y, -0.004, rx, rz, n * 2, 2.25).map(([x, yy, z], q) => {
              const f = 1 + pleats * 3 * t * Math.sin(q * 1.9) * (z > 0 ? 1.2 : 0.6);
              return [
                x * f,
                yy + (z > 0 && Math.abs(x) < 0.05 ? -0.02 * t : 0),
                z * f + (z > 0 ? 0.02 * t * g(x, 0.07) : 0),
              ] as V3;
            }),
          );
        }
        R.reverse();
        m.loft(R, { closeU: true, tint: (i) => 0.86 + 0.14 * (i / k) });
        m.loft(
          [...R].reverse().map((r) => r.map(([x, y, z]) => [x * 0.965, y + 0.002, z * 0.965] as V3).reverse()),
          { closeU: true, tint: () => 0.55 },
        );
      });
  };
  const belt = (col: string, y = 1.022, h = 0.036, off = 0.0165) =>
    m
      .color(col)
      .mat('cloth')
      .part(torsoW, () =>
        m.loft(
          [y - h / 2, y + h / 2].map((yy) => ring(0, yy, -0.004, 0.15 * hp + off, 0.111 + off, n * 2, 2.25)),
          { closeU: true },
        ),
      );

  if (L.bottom === 'pagne') {
    kilt(0.6, 0.004, bc);
    belt(ac === '#2a7f86' ? '#d8caa6' : ac);
    if (Q === 1 && !fem)
      m.color(bc)
        .mat('cloth')
        .part(skirtW(0.7), () =>
          m.loft(
            [
              [1.03, 0.03, 0.128],
              [0.9, 0.042, 0.15],
              [0.76, 0.05, 0.168],
              [0.64, 0.046, 0.176],
            ]
              .map(
                ([y, w, z]) =>
                  [
                    [-w!, y!, z! - 0.012],
                    [-w! * 0.4, y!, z!],
                    [w! * 0.4, y!, z!],
                    [w!, y!, z! - 0.012],
                  ] as V3[],
              )
              .reverse(),
            { twoSided: true, tint: (i) => 0.92 + 0.03 * i },
          ),
        );
  }
  if (L.bottom === 'pagne_long') {
    kilt(0.32, 0.012, bc, 0.004);
    belt(ac);
  }
  if (L.bottom === 'jupe') {
    kilt(0.5, 0.03, bc, 0.01);
    belt(ac);
  }
  if (L.bottom === 'robe') {
    m.color(bc)
      .mat('cloth')
      .part(
        (x, y, z) => (y > 0.97 ? torsoW(x, y) : skirtW(0.92)(x, y)),
        () => {
          const up = torso(0.01, 1.01, L.top === 'robe' ? 1.27 : 1.4, n),
            low: V3[][] = [];
          for (let i = 0; i <= 8; i++) {
            const t = i / 8,
              y = lerp(0.17, 0.965, t);
            low.push(ring(0, y, -0.006, lerp(0.135, 0.172, smooth(0, 1, t)) * hp, lerp(0.125, 0.128, t), n, 2.2));
          }
          m.loft([...low, ...up], { closeU: true, tint: (i) => 0.84 + 0.16 * Math.min(1, i / 8) });
        },
      );
    if (L.top === 'robe')
      for (const s of [1, -1] as const)
        m.color(ac)
          .mat('cloth')
          .part(torsoW, () =>
            m.loft(
              [
                [0.066, 1.255, 0.142],
                [0.07, 1.32, 0.137],
                [0.078, 1.39, 0.108],
                [0.082, 1.437, 0.05],
                [0.082, 1.448, -0.01],
                [0.078, 1.425, -0.07],
                [0.07, 1.36, -0.112],
                [0.062, 1.27, -0.12],
              ].map(
                ([x, y, z]) =>
                  [
                    [s * (x! - 0.022), y!, z! + 0.002],
                    [s * (x! + 0.022), y!, z!],
                  ] as V3[],
              ),
              { twoSided: true },
            ),
          );
  }
  if (L.top === 'chemise' || L.top === 'veste' || L.top === 'tunique') {
    const v = L.top === 'veste',
      tu = L.top === 'tunique',
      o = v ? 0.02 : 0.013,
      inner = v ? '#e6dcc6' : tc;
    if (v)
      m.color(inner)
        .mat('cloth')
        .part(torsoW, () => m.loft(torso(0.009, 1.0, 1.45, n), { closeU: true }));
    m.color(tc)
      .mat('cloth')
      .part(
        (x, y, z) => (y > 0.97 ? torsoW(x, y) : skirtW(0.8)(x, y)),
        () => {
          const R = torso(o, 1.0, 1.475, n),
            hem = tu ? 0.7 : v ? 0.86 : 0.93,
            ex: V3[][] = [];
          for (let i = 0; i < 4; i++) {
            const t = i / 4,
              y = lerp(hem, 0.985, t);
            ex.push(
              ring(
                0,
                y,
                -0.006,
                (tu ? lerp(0.2, 0.164, t) : lerp(0.18, 0.168, t)) * hp + o * 0.6,
                (tu ? lerp(0.165, 0.122, t) : lerp(0.132, 0.122, t)) + o * 0.6,
                n,
                2.2,
              ),
            );
          }
          const all = [...ex, ...R];
          if (v)
            for (const r of all)
              for (let i = 0; i < r.length; i++) {
                const [x, y, z] = r[i]!;
                if (z > 0 && Math.abs(x) < 0.05 + 0.05 * smooth(1.2, 1.46, y)) {
                  const w = 0.05 + 0.05 * smooth(1.2, 1.46, y),
                    k = 1 - Math.abs(x) / w;
                  r[i] = [x + Math.sign(x || 1) * k * w * 0.9, y, z - 0.004 * k];
                }
              }
          m.loft(all, { closeU: true, tint: (i) => (i === 0 ? 0.78 : 1) });
        },
      );
    sleeve(tu ? 1.2 : v ? 1.0 : 1.12, o - 0.002, tc, tu ? 0.012 : 0.004);
    belt(L.accent ?? '#7a4b2a', tu ? 1.05 : 1.0, 0.036, o + (v ? 0.017 : 0.012));
    m.color(v ? tc : (L.accent ?? tc))
      .mat('cloth')
      .part(torsoW, () =>
        m.loft(
          [
            [1.452, 0.098, 0.074, -0.012],
            [1.485, 0.079, 0.07, -0.01],
            [1.515, 0.075, 0.072, -0.008],
            [1.517, 0.066, 0.063, -0.008],
          ].map(([y, rx, rz, cz]) => ring(0, y!, cz!, rx!, rz!, n)),
          { closeU: true },
        ),
      );
  }
  if (L.top === 'echarpe')
    m.color(tc)
      .mat('cloth')
      .part(torsoW, () =>
        m.loft(
          Array.from({ length: 15 }, (_, i) => {
            const a = (i / 14) * TAU,
              y = 1.27 + 0.165 * Math.cos(a - 0.5),
              t = (y - 1.1) / 0.35,
              rx = lerp(0.15, 0.168, t) + 0.016,
              z = Math.sin(a) >= 0 ? 0.134 : -0.13,
              x = Math.sin(a + Math.PI / 2 - 0.55) * rx * -1;
            return [
              [x, y + 0.03, z * Math.abs(Math.sin(a)) ** 0.35 * Math.sign(1)],
              [x, y - 0.03, z * Math.abs(Math.sin(a)) ** 0.35],
            ] as V3[];
          }),
          { twoSided: true },
        ),
      );
  if (L.collar) {
    const bands = ['#1f6f78', '#e0b04a', '#b5452c', '#2b5fa0', '#e0b04a', '#1f6f78'];
    m.mat('flat').part(
      (x, y) => torsoW(x, Math.min(y, 1.46)),
      () => {
        for (let i = 0; i < bands.length; i++) {
          m.color(bands[i]!);
          const R = [i, i + 1].map((k) => {
            const t = k / bands.length,
              y = lerp(1.488, 1.372, t ** 1.15),
              rx = lerp(0.07, 0.165, t ** 0.8),
              rz = lerp(0.066, 0.119, t ** 0.72);
            return ring(0, y + 0.004, lerp(-0.008, 0.004, t), rx, rz + (y < 1.42 ? 0.006 : 0), n, 2.1).map(
              ([x, yy, z]) => [x, yy + 0.028 * (Math.abs(x) / 0.165) ** 2 * t * 1.2, z] as V3,
            );
          });
          m.loft([R[1]!, R[0]!], { closeU: true });
        }
      },
    );
  }
  if (L.sash)
    m.color(ac)
      .mat('cloth')
      .part(torsoW, () =>
        m.loft(
          [1.0, 1.05].map((y) => ring(0, y, -0.003, 0.15 * hp + 0.022, 0.108 + 0.022, n, 2.15)),
          { closeU: true },
        ),
      );
  const bag = L.bag ?? 'aucun',
    gc = L.bagColor ?? '#7c5231',
    over = L.top === 'veste' ? 0.03 : 0.022;
  /** Sangle en travers du buste : on coupe le vêtement par un plan incliné, elle suit donc sa surface sans jamais s'y enfoncer. */
  const strap = (k: number, yc: number, w: number, col: string) => {
    const C = 32,
      R = torso(over, 0.855, 1.5, C),
      line: V3[] = [];
    for (let j = 0; j <= C; j++) {
      let hit: V3 | null = null;
      for (let i = 1; i < R.length && !hit; i++) {
        const a = R[i - 1]![j % C]!,
          b = R[i]![j % C]!,
          fa = a[1] - yc - k * a[0],
          fb = b[1] - yc - k * b[0];
        if (fa <= 0 && fb > 0) {
          const t = fa / (fa - fb);
          hit = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
        }
      }
      line.push(hit ?? R[R.length - 1]![j % C]!);
    }
    m.color(col)
      .mat('flat')
      .part(torsoW, () =>
        m.loft(
          line.map(
            ([x, y, z]) =>
              [
                [x, y + w, z],
                [x, y - w, z],
              ] as V3[],
          ),
          { twoSided: true },
        ),
      );
  };
  if (bag === 'sacoche') {
    m.color(gc)
      .mat('flat')
      .part(
        (x, y) => (y > 1.0 ? torsoW(x, y) : [J.hips, 0.72, J.legR, 0.28]),
        () => {
          m.push().move(-0.215, 0.82, 0.02).rotZ(0.06).box(0.075, 0.17, 0.2, { bevel: 0.018 });
          m.color(gc).move(-0.012, 0.075, 0).box(0.07, 0.1, 0.206, { bevel: 0.016 });
          m.color('#d9ad55').move(-0.036, 0.022, 0).box(0.008, 0.022, 0.028);
          m.pop();
        },
      );
    strap(2.05, 1.262, 0.03, '#5d3c22');
  }
  if (bag === 'sac') {
    m.color(gc)
      .mat('cloth')
      .part(rigid(J.chest), () => {
        m.push().move(0, 1.05, -0.185).box(0.25, 0.34, 0.125, { bevel: 0.035 });
        m.color(gc).move(0, 0.25, -0.012).box(0.258, 0.1, 0.14, { bevel: 0.03 });
        m.pop();
        m.color('#c9b48a')
          .push()
          .move(-0.17, 1.42, -0.2)
          .rotZ(-Math.PI / 2)
          .cyl(0.042, 0.042, 0.34, 10, { bottom: true });
        m.pop();
        for (const s of [1, -1])
          m.color('#5d3c22')
            .mat('flat')
            .loft(
              [
                [1.4, -0.14],
                [1.482, -0.05],
                [1.476, 0.03],
                [1.39, 0.128],
                [1.26, 0.15],
                [1.13, 0.13],
                [1.08, 0.02],
                [1.08, -0.11],
              ].map(
                ([y, z]) =>
                  [
                    [s * 0.096, y!, z!],
                    [s * 0.128, y!, z!],
                  ] as V3[],
              ),
              { twoSided: true },
            );
      });
  }
  if (bag === 'etui')
    (m
      .color(gc)
      .mat('flat')
      .part(rigid(J.chest), () => {
        m.push().move(0.13, 1.02, -0.165).rotZ(0.6).cyl(0.045, 0.045, 0.46, 10, { bottom: true });
        m.color('#d9ad55').move(0, 0.44, 0).cyl(0.048, 0.048, 0.03, 10);
        m.pop();
      }),
      strap(-2.05, 1.262, 0.026, '#5d3c22'));
}

function head(m: Body, L: Look, seg: (n: number) => number, D: { fem: number; kid: boolean }) {
  const f = D.fem,
    hs = D.kid ? 1.3 : 1.13,
    Q = L.q ?? 1,
    cy = 1.655 + (hs - 1) * 0.075,
    hc = L.hairColor ?? '#17110e',
    nu = Q < 0.4 ? 9 : Q < 1 ? 16 : 30,
    nv = Q < 0.4 ? 7 : Q < 1 ? 11 : 22;
  const at = ([x, y, z]: [number, number, number]): V3 => [x * hs, cy + y * hs, 0.012 + z * hs];
  const az = (i: number, n: number) => {
      const t = (i / n) * 2 - 1;
      return Math.sign(t) * Math.PI * Math.abs(t) ** 1.45;
    },
    la = (j: number) => {
      const t = j / nv;
      return -Math.PI / 2 + Math.PI * (t + 0.035 * Math.sin(t * TAU));
    };
  const hw = rigid(J.head),
    s0 = m.count;
  m.color(L.skin)
    .mat('flat')
    .part(
      (_x, y): W => (y < cy - 0.1 * hs ? mixW(J.head, J.neck, 0.25) : [J.head, 1, J.neck, 0]),
      () =>
        m.loft(
          Array.from({ length: nv + 1 }, (_, j) =>
            Array.from({ length: nu }, (_, i) => at(headAt(az(i, nu), la(j), 0, f))),
          ),
          { closeU: true, uv: () => [0, 0] },
        ),
      1,
    );
  /* zone peinte du visage : uv frontales */
  const p = m.positions,
    W0 = m as unknown as { u: { a: Float32Array } };
  for (let i = s0; i < m.count; i++) {
    const x = p[i * 3]! / hs,
      y = (p[i * 3 + 1]! - cy) / hs,
      z = (p[i * 3 + 2]! - 0.012) / hs,
      front = z > 0.012;
    m.face.push(front ? 1 : 0);
    W0.u.a[i * 2] = front ? 0.5 + x / FACE_W : 0;
    W0.u.a[i * 2 + 1] = front ? 0.5 + (y + 0.004) / FACE_H : 0;
  }
  if (Q === 1 && !['foulard', 'perruque', 'perruque_longue', 'long', 'bonnet'].includes(L.hair))
    for (const s of [1, -1])
      m.color(L.skin).part(hw, () => {
        m.push()
          .move(s * 0.0775 * hs, cy - 0.004 * hs, 0.004)
          .rotY(s * 0.35)
          .rotZ(-s * 0.12)
          .scale(hs)
          .ball(0.009, 0.0285, 0.018, 9, 7);
        m.pop();
      });
  if (L.beard === 'courte' || L.beard === 'bouc')
    m.color(hc)
      .mat('flat')
      .part(hw, () =>
        m.loft(
          Array.from({ length: 7 }, (_, j) =>
            Array.from({ length: 19 }, (_, i) => {
              const a = lerp(-1.35, 1.35, i / 18),
                pj = lerp(-1.25, -0.3, j / 6),
                y = Math.sin(pj) * 0.114,
                mth = g(Math.sin(a) * 0.07, 0.024) * g(y + 0.05, 0.011),
                top =
                  L.beard === 'bouc'
                    ? smooth(-0.052, -0.066, y) * g(a, 0.34)
                    : smooth(
                        lerp(-0.052, -0.004, inv01(0.45, 1.3, Math.abs(a))),
                        lerp(-0.062, -0.018, inv01(0.45, 1.3, Math.abs(a))),
                        y,
                      );
              return at(headAt(a, pj, -0.012 + 0.0195 * top - 0.02 * mth, f));
            }),
          ),
        ),
      );

  const shell = (
    hl: (a: number) => number,
    th: (a: number, y: number) => number,
    col = hc,
    lay: Layer = 'flat',
    nn = seg(30),
    rows = seg(15),
  ) =>
    m
      .color(col)
      .mat(lay)
      .part(hw, () =>
        m.loft(
          Array.from({ length: rows + 1 }, (_, j) =>
            Array.from({ length: nn }, (_, i) => {
              const a = ((i / nn) * 2 - 1) * Math.PI,
                pp = lerp(-0.85, Math.PI / 2 - 1e-3, j / rows),
                y = Math.sin(pp) * 0.114,
                k = smooth(hl(a) - 0.007, hl(a) + 0.011, y);
              return at(headAt(a, pp, -0.014 + (th(a, y) + 0.014) * k, f));
            }),
          ),
          { closeU: true },
        ),
      );
  const line = (fr: number, side: number, back: number) => (a: number) => {
    const q = Math.abs(a);
    return q < 1.15 ? lerp(fr, side, smooth(0.35, 1.15, q)) : lerp(side, back, smooth(1.15, 2.1, q));
  };
  const bumps = (amp: number, f1: number) => (a: number, y: number) =>
    amp * (0.75 + 0.5 * noise2(a * f1 + 9, y * f1 * 11));
  const lap = (s: number, w: number, y1: number, zf: number, col: string) =>
    m
      .color(col)
      .mat('flat')
      .part(
        (_x, y): W => mixW(J.head, J.chest, smooth(1.6, 1.44, y)),
        () =>
          m.loft(
            Array.from({ length: 7 }, (_, i) => {
              const t = i / 6,
                y = lerp(cy + 0.03, y1, t),
                x = s * lerp(0.08, 0.088, t) * hs,
                z = lerp(0.03, zf, smooth(0.1, 0.75, t));
              return ring(x, y, z, w * lerp(1, 0.86, t), 0.028, seg(8), 2.6);
            }).reverse(),
            { closeU: true, capStart: true, capEnd: true, tint: (i) => 0.86 + 0.05 * (i % 2) },
          ),
      );
  switch (L.hair) {
    case 'rase':
      break;
    case 'court':
      shell(line(0.058, 0.02, -0.052), bumps(0.008, 3));
      break;
    case 'boucles':
      shell(line(0.05, 0.012, -0.05), bumps(0.024, 5));
      break;
    case 'afro':
      shell(line(0.054, 0.0, -0.045), (a, y) => 0.052 * smooth(-0.07, 0.05, y) + 0.01 * noise2(a * 5, y * 60));
      break;
    case 'meche':
      m.color(hc).part(hw, () =>
        m.tube(
          [
            [-0.06, 0.04, -0.01],
            [-0.092, 0.03, 0],
            [-0.1, -0.03, 0.004],
            [-0.094, -0.1, 0.012],
            [-0.085, -0.15, 0.03],
          ].map((q) => at(q as [number, number, number])),
          [0.012, 0.02, 0.021, 0.016, 0.007],
          8,
        ),
      );
      break;
    case 'queue':
      shell(line(0.056, 0.026, -0.03), bumps(0.011, 3));
      m.color(hc).part(
        (_x, y): W => mixW(J.head, J.neck, smooth(1.62, 1.4, y) * 0.6),
        () =>
          m.tube(
            [
              [0, 0.05, -0.1],
              [0, 0.055, -0.135],
              [0, 0.01, -0.165],
              [0, -0.08, -0.155],
              [0, -0.17, -0.13],
            ].map((q) => at(q as [number, number, number])),
            [0.02, 0.031, 0.036, 0.029, 0.008],
            9,
          ),
      );
      m.color(L.accent ?? '#b5452c').part(hw, () =>
        m.tube(
          [
            [0, 0.052, -0.112],
            [0, 0.055, -0.13],
          ].map((q) => at(q as [number, number, number])),
          0.031,
          9,
        ),
      );
      break;
    case 'tresses':
      shell(line(0.056, 0.024, -0.045), bumps(0.01, 3));
      for (const s of [1, -1])
        m.color(hc).part(
          (_x, y): W => mixW(J.head, J.chest, smooth(1.6, 1.42, y) * 0.9),
          () =>
            m.tube(
              Array.from({ length: 9 }, (_, i) => {
                const t = i / 8;
                return at([s * lerp(0.07, 0.078, t), lerp(-0.03, -0.29, t), lerp(-0.02, 0.085, smooth(0, 0.6, t))]);
              }),
              Array.from({ length: 9 }, (_, i) => (i === 8 ? 0.008 : i % 2 ? 0.0145 : 0.0205)),
              7,
            ),
        );
      break;
    case 'chignon':
      shell(line(0.056, 0.024, -0.04), bumps(0.01, 3));
      m.color(hc).part(hw, () => {
        const [x, y, z] = at([0, 0.075, -0.1]);
        m.push()
          .move(x, y, z)
          .ball(0.045 * hs, 0.04 * hs, 0.042 * hs, seg(11), seg(8));
        m.pop();
      });
      break;
    case 'long':
      shell(line(0.054, 0.006, -0.09), bumps(0.016, 3));
      m.color(hc).part(
        (_x, y): W => mixW(J.head, J.chest, smooth(1.6, 1.42, y) * 0.8),
        () =>
          m.loft(
            Array.from({ length: 7 }, (_, i) => {
              const t = i / 6,
                y = lerp(0.02, -0.27, t);
              return Array.from({ length: 13 }, (_, k) => {
                const a = lerp(1.35, 2 * Math.PI - 1.35, k / 12),
                  r = lerp(0.094, 0.112, t);
                return at([Math.sin(a) * r * 0.98, y, Math.cos(a) * r * lerp(1.1, 0.92, t)]);
              });
            }).reverse(),
            { twoSided: true },
          ),
      );
      break;
    case 'foulard':
      shell(line(0.05, -0.02, -0.1), (_a, y) => 0.013 + 0.004 * Math.sin(y * 160), L.accent ?? '#2b5fa0', 'cloth');
      m.color(L.accent ?? '#2b5fa0')
        .mat('cloth')
        .part(
          (_x, y): W => mixW(J.head, J.chest, smooth(1.58, 1.46, y)),
          () =>
            m.loft(
              [
                [-0.02, 0.09, 0.098],
                [-0.075, 0.082, 0.09],
                [-0.12, 0.075, 0.08],
                [-0.17, 0.105, 0.09],
                [-0.2, 0.13, 0.1],
              ]
                .map(([y, rx, rz]) =>
                  ring(0, cy + y! * hs, -0.006, rx! * hs, rz! * hs, seg(20)).map(
                    ([x, yy, z]) =>
                      (yy > cy - 0.115 * hs && z > 0.02 ? [x * 0.98, yy, Math.min(z, 0.03)] : [x, yy, z]) as V3,
                  ),
                )
                .reverse(),
              { closeU: true },
            ),
        );
      break;
    case 'bandeau':
      shell(line(0.058, 0.02, -0.052), bumps(0.008, 3));
      m.color(L.accent ?? '#eee3cd')
        .mat('cloth')
        .part(hw, () =>
          m.loft(
            [0.044, 0.066].map((y) =>
              Array.from({ length: seg(26) }, (_, i) =>
                at(headAt((i / seg(26)) * TAU, Math.asin(y / 0.114), 0.0125, f)),
              ),
            ),
            { closeU: true },
          ),
        );
      break;
    case 'bonnet':
      shell(line(0.05, 0.0, -0.075), () => 0.012, L.accent ?? '#eee3cd', 'cloth');
      break;
    case 'perruque':
    case 'perruque_longue': {
      const lg = L.hair === 'perruque_longue',
        yb = lg ? -0.12 : -0.085,
        R = 13;
      m.color(hc)
        .mat('flat')
        .part(
          (_x, y): W => (lg ? mixW(J.head, J.chest, smooth(1.58, 1.46, y) * 0.7) : [J.head, 1, J.neck, 0]),
          () =>
            m.loft(
              Array.from({ length: R + 1 }, (_, j) => {
                const t = j / R,
                  y = lerp(yb, 0.134, t);
                return Array.from({ length: seg(34) }, (_, i) => {
                  const a = ((i / seg(34)) * 2 - 1) * Math.PI,
                    q = Math.abs(a),
                    open = 1 - smooth(0.62, 0.86, q),
                    yy = Math.max(y, lerp(yb, 0.046, open)),
                    k = yy > 0.0 ? Math.sqrt(Math.max(0, 1 - (yy / 0.1345) ** 2)) : 1 + 0.12 * (yy / yb),
                    rd = (j % 2 ? 0.003 : 0) * (t < 0.92 ? 1 : 0),
                    rx = (0.097 + rd) * k,
                    rz = (0.118 + rd) * k;
                  return at([Math.sin(a) * rx, yy, Math.cos(a) * rz * (Math.cos(a) > 0 ? 0.985 : 1) - 0.004]);
                });
              }),
              { closeU: true, tint: (j) => 0.82 + 0.3 * (j % 2) },
            ),
        );
      if (lg) {
        for (const s of [1, -1]) lap(s, 0.036, 1.3, 0.128, hc);
        m.color(hc).part(
          (_x, y): W => mixW(J.head, J.chest, smooth(1.6, 1.42, y)),
          () =>
            m.loft(
              Array.from({ length: 6 }, (_, i) => {
                const t = i / 5;
                return Array.from({ length: 9 }, (_, k) => {
                  const u = k / 8 - 0.5;
                  return [
                    -u * 0.2 * hs,
                    lerp(cy - 0.02, 1.3, t),
                    lerp(-0.1 * hs, -0.128, t) - 0.024 * Math.cos(u * Math.PI),
                  ] as V3;
                });
              }).reverse(),
              { twoSided: true, tint: (i) => 0.86 + 0.05 * (i % 2) },
            ),
        );
      }
      if (f && L.collar)
        m.color('#e0b04a')
          .mat('metal')
          .part(hw, () =>
            m.loft(
              [0.052, 0.063].map((y) =>
                Array.from({ length: seg(30) }, (_, i) => {
                  const a = (i / seg(30)) * TAU,
                    k = Math.sqrt(1 - (y / 0.1345) ** 2) * 1.03;
                  return at([Math.sin(a) * 0.1 * k, y, Math.cos(a) * 0.121 * k - 0.004]);
                }),
              ),
              { closeU: true },
            ),
          );
    }
  }
}
export const headHeight = (L: Look) => (REST[4]![1] + 0.1) * (L.age === 'enfant' ? 0.72 : (L.height ?? 1));
