/* Gizeh, an 27 de Khéops, saison de la crue. Est : +x, sud : +z. Le port est à l'est, le plateau à l'ouest.
   Les distances entre le port, le village et la pyramide sont raccourcies pour le jeu ; la pyramide est à l'échelle 1. */
import { Zone } from '../../engine/world/zone.ts';
import type { Layer, Mesher, V3 } from '../../engine/geo/mesher.ts';
import { clamp, fbm, lerp, noise2, rng, smooth } from '../../engine/core/math.ts';
import * as E from './props.ts';

export const RAMP = { x0: -50, z0: -16, x1: -132, z1: -34, y0: 0, y1: 10.2, w: 4.6 };
export const PYR = { cx: -296, cz: -186, y: 10.6, half: 115.2, top: 99 };
const rectD = (x: number, z: number, x0: number, z0: number, x1: number, z1: number) => {
  const dx = Math.max(x0 - x, x - x1),
    dz = Math.max(z0 - z, z - z1);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};
/** Relief naturel, sans quais ni rampes. */
export function terrain(x: number, z: number) {
  const town = 1.12 + 1.15 * smooth(-4, -52, x) + 0.05 * fbm(x * 0.16, z * 0.16, 3),
    north = smooth(50, 74, Math.abs(z));
  let h = lerp(town, -1.7 + 0.8 * fbm(x * 0.03, z * 0.03, 3), north * smooth(-74, -56, x));
  const cl = -64 + 5 * noise2(z * 0.07, 3) + (z < -6 ? -10 * smooth(-6, -16, z) : 0),
    e = smooth(cl, cl - 15, x),
    st = e + 0.05 * Math.sin(e * 22) * (e > 0 && e < 1 ? 1 : 0);
  h += st * (8.4 + 0.5 * fbm(x * 0.05, z * 0.05, 3));
  if (x < -150) h += smooth(-420, -900, x) * 26 * (0.6 + 0.4 * fbm(x * 0.004, z * 0.004, 3));
  const q = rectD(x, z, -205, 24, -118, 120);
  h -= 6.5 * smooth(3, -9, q) + (q < -9 ? 2.2 * smooth(-10, -14, q) : 0); // carrière
  const b = rectD(x, z, 5.4, -44, 70, 44),
    d = smooth(z > -27 && z < 27 && x < 7 ? 0.2 : 7, -3, b);
  h = lerp(h, -2.6, d);
  if (x > 66) h = lerp(-2.6, h, 0);
  return h;
}
const isle = (x: number, z: number) => {
  let m = 0;
  for (const [ix, iz, r, k] of [
    [150, -120, 46, 2.6],
    [215, 60, 62, 2.4],
    [120, 190, 50, 2.2],
    [330, -30, 70, 2.8],
    [90, -210, 60, 2.2],
    [300, 230, 80, 2.8],
    [260, -260, 90, 2.6],
  ] as const) {
    const d = Math.hypot((x - ix) * 0.8, z - iz) / r;
    m = Math.max(m, k * smooth(1, 0.55, d + 0.12 * fbm(x * 0.03, z * 0.03, 2)));
  }
  return m;
};

export function buildGiza(): Zone {
  const Z = new Zone(),
    S = Z.space,
    R = rng(20260),
    T = terrain;
  RAMP.y0 = T(RAMP.x0, RAMP.z0) - 0.02;
  S.terrain = T;
  /* limites de marche : eau, falaise, clôtures */
  const ra = Math.atan2(RAMP.x1 - RAMP.x0, RAMP.z1 - RAMP.z0),
    rl = Math.hypot(RAMP.x1 - RAMP.x0, RAMP.z1 - RAMP.z0),
    rc = { x: (RAMP.x0 + RAMP.x1) / 2, z: (RAMP.z0 + RAMP.z1) / 2 };
  const onRamp = (x: number, z: number) => {
      const dx = x - RAMP.x0,
        dz = z - RAMP.z0,
        u = (dx * (RAMP.x1 - RAMP.x0) + dz * (RAMP.z1 - RAMP.z0)) / rl,
        v = (dx * (RAMP.z1 - RAMP.z0) - dz * (RAMP.x1 - RAMP.x0)) / rl;
      return u > -3 && u < rl + 2 && Math.abs(v) < RAMP.w - 0.35;
    },
    top = (x: number, z: number) => rectD(x, z, -152, -50, -130, -22) < 0;
  S.inside = (x, z) => (x > -57 && x < 5.7 && Math.abs(z) < 45.5) || onRamp(x, z) || top(x, z);
  S.deck(1.8, 0, 4.2, 27, 0, 1.24);
  S.deck(rc.x, rc.z, RAMP.w, rl / 2, ra, RAMP.y0, RAMP.y1);
  S.deck(-141, -36, 11, 14, 0, RAMP.y1);

  /* ---------- sol ---------- */
  const track = (x: number, z: number) => smooth(2.6, 1.5, Math.abs(z + 14)) * smooth(-52, -49, x) * smooth(6, 2, x),
    street = (x: number, z: number) =>
      Math.max(
        smooth(4.6, 2.2, Math.abs(z + 0.4 + 1.2 * Math.sin(x * 0.11))) * smooth(-50, -40, x),
        smooth(3.2, 1.4, Math.abs(x + 21 + 1.5 * Math.sin(z * 0.2))) * smooth(-24, -18, z) * smooth(44, 38, z),
        smooth(3, 1.3, Math.abs(x + 1.5)) * smooth(-28, -24, z) * smooth(28, 24, z),
      ),
    yard = (x: number, z: number) => smooth(1, -4, rectD(x, z, -51, -45, -22, -19) + 1.4 * noise2(x * 0.3, z * 0.3));
  const ground = (x: number, z: number, y: number, sl: number): { c: string; l: Layer; k?: 'none'; t?: number } => {
    const n = fbm(x * 0.09, z * 0.09, 3),
      t = 1 + 0.1 * n;
    if (y < 0.42) return { c: y < -0.1 ? '#6d5a3f' : '#86704d', l: 'soil', t };
    if (sl > 0.75) return { c: '#c9ad82', l: 'stone', t: 0.94 + 0.12 * noise2(x * 0.5, y * 1.4) };
    if (track(x, z) > 0.5) return { c: '#d3bd95', l: 'sand', t };
    if (yard(x, z) > 0.5) return { c: '#dccbaa', l: 'chips', t };
    if (street(x, z) > 0.5) return { c: '#bfa074', l: 'soil', t: t * 1.02 };
    if (x < -70) return { c: '#d2b88d', l: 'sand', t };
    return { c: n > 0.12 && Math.abs(z) > 30 ? '#b3a06c' : '#c6aa7e', l: 'soil', t };
  };
  for (let i = -4; i < 2; i++)
    for (let j = -2; j < 2; j++) {
      const x0 = i * 44,
        z0 = j * 44;
      Z.chunk(x0 + 1, z0 + 1).grid(x0, z0, x0 + 44, z0 + 44, x0 >= -88 ? 38 : 24, x0 >= -88 ? 38 : 24, T, ground);
    }
  const farM = Z.named('loin', true);
  farM.ao(0.92).grid(
    -1100,
    -900,
    600,
    900,
    68,
    72,
    (x, z) =>
      x > -178 && x < 90 && Math.abs(z) < 90
        ? -9
        : x > 60
          ? isle(x, z) - 2.6
          : T(x, z) - 0.25 + (x > -70 ? 0 : 0.9 * fbm(x * 0.012, z * 0.012, 3)),
    (x, _z, y, sl) =>
      x > 60
        ? { c: y > 0.4 ? '#7f9250' : '#8d7a52', l: 'soil' }
        : y < 0.5
          ? { c: '#7d8a4e', l: 'soil' }
          : { c: sl > 0.4 ? '#c8ab7e' : '#d4bb92', l: 'sand' },
  );

  /* ---------- quai ---------- */
  {
    const m = Z.chunk(1, 1),
      n = Z.chunk(1, -1);
    for (const [q, z0, z1] of [
      [m, 0, 27],
      [n, -27, 0],
    ] as const) {
      for (let z = z0; z < z1 - 0.1; z += 1.8) {
        for (let y = 0; y < 3; y++) {
          const o = y % 2 ? 0.45 : 0;
          q.color(y === 2 ? '#dccaa6' : '#c4ad84', 0.12)
            .mat('stone')
            .push()
            .move(5.35 + 0.05 * y * -1, -1.3 + y * 0.84, z + 0.9 + o * 0)
            .box(1.25, 0.84, 1.76, { bevel: 0.05, sub: 0.9 })
            .pop();
        }
      }
      for (let z = z0; z < z1 - 0.1; z += 1.5)
        for (let x = -2.2; x < 4.6; x += 1.7)
          q.color('#d6c39c', 0.13)
            .mat('stone')
            .push()
            .move(x + 0.85, 0.94, z + 0.75)
            .box(1.66, 0.3, 1.46, { bevel: 0.03, sub: 0.9 })
            .pop();
    }
    for (const z of [-19, -8.5, 2, 12, 21]) {
      E.block;
      Z.put(5.2, z, 0, (k) => {
        k.color('#7a5233', 0.1).mat('wood').cyl(0.16, 0.14, 0.75, 10);
        k.color(E.PAL.rope)
          .mat('rope')
          .push()
          .move(0, 0.36, 0)
          .lathe(
            [
              [0.165, 0],
              [0.19, 0.04],
              [0.19, 0.12],
              [0.165, 0.16],
            ],
            12,
          )
          .pop();
      });
      S.disc(5.2, z, 0.22, 0, 3);
    }
  }
  /* ---------- rampe : briques, gravats, traverses de bois ---------- */
  {
    const N = 14,
      dirx = (RAMP.x1 - RAMP.x0) / rl,
      dirz = (RAMP.z1 - RAMP.z0) / rl,
      px = dirz,
      pz = -dirx,
      P = (t: number, s: number, y: number): V3 => [
        lerp(RAMP.x0, RAMP.x1, t) + px * s,
        y,
        lerp(RAMP.z0, RAMP.z1, t) + pz * s,
      ];
    for (let i = 0; i < N; i++) {
      const t0 = i / N,
        t1 = (i + 1) / N,
        y0 = lerp(RAMP.y0, RAMP.y1, t0),
        y1 = lerp(RAMP.y0, RAMP.y1, t1),
        c = P((t0 + t1) / 2, 0, 0),
        m = Z.chunk(c[0], c[2]),
        w = RAMP.w;
      m.color('#cbb18a', 0.03)
        .mat('sand')
        .quad(P(t0, w, y0), P(t1, w, y1), P(t1, -w, y1), P(t0, -w, y0), 6, 8);
      const g = (t: number, s: number) => {
        const q = P(t, s, 0);
        return T(q[0], q[2]) - 0.6;
      };
      m.color('#a9835c', 0.03).mat('brick');
      m.quad(P(t1, w, g(t1, w)), P(t1, w, y1), P(t0, w, y0), P(t0, w, g(t0, w)), 4, 6).quad(
        P(t0, -w, g(t0, -w)),
        P(t0, -w, y0),
        P(t1, -w, y1),
        P(t1, -w, g(t1, -w)),
        4,
        6,
      );
      for (const s of [-1, 1]) {
        m.color('#b08c64', 0.05).mat('plaster');
        const a = P(t0, s * (w - 0.18), y0),
          b = P(t1, s * (w - 0.18), y1);
        m.push()
          .move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.05, (a[2] + b[2]) / 2)
          .rotY(ra)
          .rotX(-Math.atan2(y1 - y0, rl / N))
          .box(0.36, 0.42, rl / N + 0.05, { bevel: 0.07, sub: 1 })
          .pop();
      }
      for (let k = 0; k < 4; k++) {
        const t = lerp(t0, t1, (k + 0.5) / 4),
          q = P(t, 0, lerp(RAMP.y0, RAMP.y1, t));
        m.color('#7d5938', 0.15)
          .mat('wood')
          .push()
          .move(q[0], q[1] - 0.045, q[2])
          .rotY(ra)
          .rotX(-0.1)
          .rotZ(Math.PI / 2)
          .move(0, -1.75, 0)
          .cyl(0.085, 0.085, 3.5, 8)
          .pop();
      }
    }
    for (const s of [-1, 1])
      S.box(rc.x + px * s * (RAMP.w - 0.15), rc.z + pz * s * (RAMP.w - 0.15), 0.2, rl / 2 + 0.2, ra, -5, 14, 'soft');
    const m = Z.chunk(-141, -36);
    m.color('#cbb189')
      .mat('soil')
      .push()
      .move(-141, RAMP.y1 - 0.02, -36)
      .box(22, 0.02, 28, { sub: 1.6 })
      .pop();
    m.color('#a9835c')
      .mat('brick')
      .push()
      .move(-141, 4, -36)
      .box(22, RAMP.y1 - 4.03, 28, { sub: 2 })
      .pop();
  }

  /* ---------- pyramides ---------- */
  const pyr = (
    m: Mesher,
    cx: number,
    y: number,
    cz: number,
    half: number,
    full: number,
    topY: number,
    cased: number,
    sub: number,
  ) => {
    const ch = 0.975,
      n = Math.floor(topY / ch);
    for (let i = 0; i < n; i++) {
      const a = half * (1 - (i * ch) / full),
        y0 = y + i * ch,
        y1 = y0 + ch,
        b = half * (1 - ((i + 1) * ch) / full),
        j = 0.35 * noise2(i * 7.1, 2),
        cs = y0 - y < cased;
      m.color(cs ? '#fbefd6' : '#dcbf8c', cs ? 0.03 : 0.09).mat('brick', 6);
      const A = a + (cs ? 0 : j * 0.3),
        k = sub;
      const side = (p: V3, q: V3, r: V3, s: V3) => {
        m.ao(0.9);
        m.quad(p, q, r, s, k, 1);
      };
      side([cx - A, y0, cz + A], [cx + A, y0, cz + A], [cx + A, y1, cz + A], [cx - A, y1, cz + A]);
      side([cx + A, y0, cz + A], [cx + A, y0, cz - A], [cx + A, y1, cz - A], [cx + A, y1, cz + A]);
      m.ao(1)
        .color(cs ? '#fff4de' : '#e6cc98', 0.04)
        .mat('stone', 3);
      m.quad([cx - A, y1, cz + A], [cx + A, y1, cz + A], [cx + b, y1, cz + b], [cx - b, y1, cz + b], k, 1).quad(
        [cx + A, y1, cz + A],
        [cx + A, y1, cz - A],
        [cx + b, y1, cz - b],
        [cx + b, y1, cz + b],
        k,
        1,
      );
    }
    const b = half * (1 - (n * ch) / full),
      yt = y + n * ch;
    m.color('#d9c49b')
      .mat('stone', 3)
      .quad([cx - b, yt, cz + b], [cx + b, yt, cz + b], [cx + b, yt, cz - b], [cx - b, yt, cz - b], 6, 6);
  };
  const pm = Z.named('pyramide', true);
  pm.cert('etabli');
  pyr(pm, PYR.cx, PYR.y, PYR.cz, PYR.half, 146.6, PYR.top, 58, 8);
  const rp = Z.named('reines', true);
  rp.cert('etabli');
  pyr(rp, -134, 10.4, -128, 23.5, 30, 29.5, 22, 3);
  pyr(rp, -134, 10.4, -190, 23.5, 30, 24, 0, 3);
  pyr(rp, -134, 10.4, -250, 23, 29, 15, 0, 3);
  rp.cert('none');
  /* rampes de la pyramide : hypothèse, montrée comme telle par la Lentille */
  {
    pm.cert('debattu').color('#b08a62', 0.03).mat('brick', 2);
    const seg = (
      x0: number,
      z0: number,
      y0: number,
      x1: number,
      z1: number,
      y1: number,
      nx: number,
      nz: number,
      w: number,
    ) => {
      const f = (t: number, o: number): [number, number, number] => [
        lerp(x0, x1, t) + nx * o,
        lerp(y0, y1, t),
        lerp(z0, z1, t) + nz * o,
      ];
      const A = f(0, w),
        B = f(1, w),
        a = f(0, -9),
        b = f(1, -9),
        low = (p: V3): V3 => [p[0] + nx * 2.5, PYR.y - 1, p[2] + nz * 2.5];
      const s = nz > 0 ? 1 : -1;
      void s;
      pm.mat('brick', 2).quad(low(A), low(B), B, A, 14, 6);
      pm.quad(low(B), low(A), A, B, 14, 6);
      pm.color('#cdb38a').mat('sand').quad(A, B, b, a, 14, 1);
      pm.quad(a, b, B, A, 14, 1);
      pm.color('#b08a62');
    };
    const h = PYR.half,
      at = (y: number) => h * (1 - y / 146.6);
    seg(PYR.cx + h + 26, PYR.cz + h + 6, 0 + PYR.y, PYR.cx - h * 0.2, PYR.cz + at(20) + 4, 21 + PYR.y, 0, 1, 7);
    seg(PYR.cx + at(0) + 6, PYR.cz + h, 4 + PYR.y, PYR.cx + at(34) + 5, PYR.cz - h * 0.7, 36 + PYR.y, 1, 0, 6);
    pm.cert('none');
  }

  /* ---------- falaises et rive est (Toura) ---------- */
  {
    const m = Z.named('falaises', true),
      N = 46,
      rowsC: V3[][] = [[], [], [], [], []];
    for (let i = 0; i <= N; i++) {
      const z = lerp(-950, 950, i / N),
        H = 74 + 34 * fbm(i * 0.22, 4, 4) + 16 * noise2(i * 0.9, 9),
        x = 560 + 60 * noise2(i * 0.17, 1);
      rowsC[0]!.push([x - 60, -3, z]);
      rowsC[1]!.push([x - 26, H * 0.24, z]);
      rowsC[2]!.push([x + 4, H * 0.62, z]);
      rowsC[3]!.push([x + 20, H, z]);
      rowsC[4]!.push([x + 240, H * 1.12, z]);
    }
    m.color('#dcc39b')
      .mat('stone', 26)
      .loft(rowsC, { tint: (i, j) => (i === 0 ? 0.86 : 1) * (0.93 + 0.12 * noise2(j * 1.7, i)) });
    m.cert('etabli').color('#fbf3e2').mat('stone', 12);
    for (const [z, w, h] of [
      [120, 60, 34],
      [215, 44, 26],
      [20, 38, 22],
    ] as const) {
      const p = (dz: number, y: number, k: number): V3 => [560 - 40 + k, y, z + dz];
      m.quad(p(-w, 2, -4), p(w, 2, -4), p(w * 0.8, h, 22), p(-w * 0.8, h, 22), 4, 3);
    }
    m.cert('none');
  }

  /* ---------- maisons, entrepôts, enceinte ---------- */
  const H = (x: number, z: number, a: number, o: E.House) => {
    Z.put(x, z, a, (m) => {
      m.push().move(0, -0.12, 0);
      m.cert('hypothese');
      E.house(m, o, R);
      m.cert('none');
      m.pop();
    });
    S.box(x, z, o.w / 2 + 0.05, o.d / 2 + 0.05, a, -5, 6);
    if (o.stairs) {
      const u = o.w / 2 + 0.42,
        c = Math.cos(a),
        s = Math.sin(a);
      S.box(x + u * c, z - u * s, 0.45, o.d / 2, a, -5, 4);
    }
    if (o.awning) {
      const w = Math.min(o.w, 3),
        dx = (o.door ?? 0) * (o.w / 2 - 0.9),
        dz = o.d / 2 + 1.0 + 0.95 - 0.08;
      for (const k of [-1, 1]) {
        const u = dx + k * (w / 2 - 0.08),
          c = Math.cos(a),
          s = Math.sin(a);
        S.disc(x + u * c + dz * s, z - u * s + dz * c, 0.09);
      }
    }
  };
  H(-8.6, 12.6, Math.PI, { w: 6, d: 5, h: 2.95, door: 0.3, awning: true });
  H(-15.6, 13.3, Math.PI + 0.04, { w: 5, d: 5.4, h: 3.3, stairs: true, door: -0.4 });
  H(-27.6, 12.8, Math.PI - 0.03, { w: 6.4, d: 5, h: 2.8, door: 0.2 });
  H(-35.4, 13.6, Math.PI, { w: 5.2, d: 5.6, h: 3.1, stairs: true });
  H(-7.4, 23.2, 0.05, { w: 5.6, d: 5, h: 3.1, stairs: true, door: 0.3 });
  H(-14.9, 23.6, 0, { w: 5.4, d: 4.8, h: 2.8, door: -0.2, awning: true });
  H(-27.4, 23.6, 0, { w: 6, d: 5.4, h: 3.2, door: 0.5 });
  H(-35.8, 23.4, 0.03, { w: 5.6, d: 5, h: 2.8, stairs: true });
  H(-8.8, 36.6, Math.PI / 2, { w: 6, d: 5.4, h: 2.9 });
  H(-15.4, 38.4, Math.PI, { w: 5, d: 4.8, h: 2.7, door: 0.2 });
  H(-29.6, 37.6, Math.PI, { w: 6.4, d: 5.2, h: 3, stairs: true });
  H(-9.6, -25.4, 0, { w: 9.4, d: 6, h: 3.5, col: '#dfcba6', door: 0, awning: true });
  H(-19.4, -26.2, 0, { w: 7, d: 5.4, h: 3, door: 0.4 }); // maison des scribes, entrepôt
  for (const [x, z] of [
    [-43.4, 29.4],
    [-46.6, 29],
    [-43.8, 33],
    [-47, 32.6],
    [-44.2, 36.6],
  ] as const) {
    Z.put(x, z, R.range(-0.5, 0.5), (m) => {
      m.cert('etabli');
      E.silo(m, 1.28, R.range(2.6, 2.95));
      m.cert('none');
    });
    S.disc(x, z, 1.32);
  }
  E.wallLine(
    Z.chunk(-20, 46),
    [
      [4.4, 46.4],
      [-14, 46.8],
    ],
    2.5,
    1.1,
    T,
  );
  E.wallLine(
    Z.chunk(-30, 46),
    [
      [-14, 46.8],
      [-38, 46.6],
      [-57, 45.2],
    ],
    2.5,
    1.1,
    T,
  );
  E.wallLine(
    Z.chunk(-20, -46),
    [
      [4.4, -46.4],
      [-20, -46.8],
    ],
    2.4,
    1.0,
    T,
  );
  E.wallLine(
    Z.chunk(-48, -46),
    [
      [-20, -46.8],
      [-44, -46.6],
      [-66, -45.4],
    ],
    2.4,
    1.0,
    T,
  );

  /* ---------- végétation ---------- */
  const palms: [number, number, number][] = [
    [-2.8, 29.5, 7.6],
    [-1.6, 33.4, 6.2],
    [2.2, 31.6, 8.4],
    [3.4, 37.5, 6.8],
    [-0.4, 41.5, 7.4],
    [-20.8, 30.8, 7.2],
    [-22.6, 42.4, 6.6],
    [-39.4, 41.4, 8],
    [-51.6, 21, 6.8],
    [-53.4, 14.4, 7.6],
    [-1.6, -31.6, 7.4],
    [2.6, -34.4, 8.6],
    [-3.6, -39.6, 6.6],
    [3.4, -41, 7.2],
    [-27.4, -30.8, 6.6],
    [-50.4, 6.2, 7.2],
    [-12.4, 30.2, 6.4],
  ];
  for (const [x, z, h] of palms) {
    Z.put(x, z, R.range(0, 6), (m) => E.palm(m, h, R), -0.1);
    S.disc(x, z, 0.26);
  }
  for (const [x, z, h] of [
    [-21.2, 18.4, 5.2],
    [-43.6, 19.6, 6],
    [-3.6, 17.4, 4.8],
  ] as const) {
    Z.put(x, z, R.range(0, 6), (m) => E.tree(m, h, R), -0.1);
    S.disc(x, z, 0.4);
  }
  for (let i = 0; i < 74; i++) {
    const north = i % 2 ? 1 : -1,
      x = i < 40 ? R.range(-54, 66) : R.range(68, 74),
      z = i < 40 ? north * R.range(56, 88) : R.range(-60, 60),
      y = Math.max(T(x, z), -0.1),
      k = i % 3;
    Z.copy(
      'palme' + k,
      (m) => E.palm(m, 6 + k * 1.3, rng(40 + k), 1),
      x,
      y - 0.3,
      z,
      R.range(0, 6),
      R.range(0.9, 1.15),
    );
  }
  for (const [ix, iz, r, n] of [
    [150, -120, 26, 13],
    [215, 60, 34, 16],
    [120, 190, 28, 12],
    [330, -30, 40, 13],
    [90, -210, 30, 10],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = R.range(0, 6.3),
        d = r * Math.sqrt(R()),
        x = ix + Math.cos(a) * d,
        z = iz + Math.sin(a) * d,
        y = isle(x, z) - 2.7,
        k = i % 3;
      if (i % 5 === 0) {
        const m = Z.named('iles', true);
        m.at(x, y, z, a, () => E.house(m, { w: R.range(5, 9), d: 5, h: 3 }, R));
      } else Z.copy('palme' + k, (m) => E.palm(m, 6 + k * 1.3, rng(40 + k), 1), x, y, z, a, R.range(1.1, 1.5));
    }
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1,
      x = R.range(7, 60),
      z = s * R.range(40.5, 45);
    Z.chunk(x, z).at(x, -0.35, z, R.range(0, 6), () => E.reeds(Z.chunk(x, z), 34, 1.7, R.range(1.8, 2.7), R));
  }
  for (let i = 0; i < 9; i++) {
    const z = R.range(29, 40) * (i % 2 ? 1 : -1),
      x = R.range(5.4, 8.6);
    Z.chunk(x, z).at(x, -0.4, z, 0, () => E.reeds(Z.chunk(x, z), 30, 1.3, 2.3, R));
  }
  for (let i = 0; i < 60; i++) {
    const z = R.range(-44, 45),
      x = -64 - R.range(0, 13) - (z < -6 ? 10 : 0) + 5 * noise2(z * 0.07, 3);
    if (onRamp(x, z) || Math.abs(z + 20) < 9) continue;
    Z.chunk(x, z).at(x, T(x, z) - 0.25, z, R.range(0, 6), () =>
      E.rock(Z.chunk(x, z), R.range(0.35, 1.5), R, '#cdb189'),
    );
  }

  /* ---------- chantier : pierres, outils, atelier ---------- */
  const B = (x: number, z: number, a: number, w = 1.25, h = 0.9, d = 1.15, dy = 0, col: string = E.PAL.tura) => {
    Z.put(
      x,
      z,
      a,
      (m) => {
        m.cert('etabli');
        E.block(m, w, h, d, col, 0.7);
        m.cert('none');
      },
      dy - 0.03,
    );
    if (dy < 1.2) S.box(x, z, w / 2, d / 2, a, -5, T(x, z) + dy + h);
  };
  for (const [x, z] of [
    [-44.5, -39.5],
    [-42.9, -39.4],
    [-41.3, -39.6],
    [-44.4, -38],
    [-42.8, -37.9],
    [-33.4, -41.6],
    [-31.7, -41.5],
    [-30.1, -41.7],
    [-28.4, -41.6],
  ] as const) {
    B(x, z, R.range(-0.06, 0.06));
    if (R() < 0.6) B(x + R.range(-0.1, 0.1), z + R.range(-0.1, 0.1), R.range(-0.1, 0.1), 1.2, 0.85, 1.1, 0.9);
  }
  B(-46.4, -31.6, 0.3, 1.5, 0.95, 1.2, 0, '#e3d2ae');
  B(-37.6, -33.4, -0.2, 1.4, 0.9, 1.2);
  B(-41.6, -28.4, 0.5, 1.35, 0.85, 1.15);
  B(-28.6, -35.6, 0.1, 2.6, 0.7, 1.1, 0, '#f0e8d8'); // la longue dalle attend son inscription
  Z.put(-33.8, -24.6, 0, (m) => {
    m.cert('hypothese');
    E.awning(m, 0, 0, 5.4, 3.6, 2.5, R, '#e3d3ac');
    m.cert('none');
    m.at(-1.2, 0, 0.1, 1.5, () => E.sledge(m));
    m.at(1.5, 0, -0.7, 0.2, () => E.beam(m, 2.6));
    m.at(1.5, 0.13, -0.5, 0.15, () => E.beam(m, 2.4));
    m.at(1.9, 0, 0.9, 0, () => E.ropeCoil(m));
  });
  for (const [dx, dz] of [
    [-2.62, -1.72],
    [2.62, -1.72],
    [-2.62, 1.72],
    [2.62, 1.72],
  ] as const)
    S.disc(-33.8 + dx, -24.6 + dz, 0.09);
  S.box(-35, -24.5, 1.3, 0.7, 0, -5, 3);
  S.box(-32.3, -25.2, 1.4, 0.3, 0, -5, 2.8);
  for (let i = 0; i < 16; i++) {
    const x = R.range(-50, -24),
      z = R.range(-44, -21);
    Z.put(x, z, R.range(0, 6), (m) => E.rock(m, R.range(0.1, 0.26), R, '#e2d3b2'), -0.04);
  }
  /* boulangerie */
  for (const [x, z] of [
    [-41.8, 9.2],
    [-44.2, 10.2],
    [-46.4, 9.4],
  ] as const) {
    Z.put(x, z, R.range(-0.3, 0.3) + Math.PI, (m) => {
      m.cert('etabli');
      E.oven(m);
      m.cert('none');
    });
    S.disc(x, z, 0.7);
  }
  Z.put(-44, 5.4, 0, (m) => {
    E.awning(m, 0, 0, 4.6, 3, 2.35, R, '#d9c08a');
    m.cert('etabli');
    for (let i = 0; i < 14; i++)
      m.at(-2.7 + (i % 7) * 0.4, 0, 2.2 + Math.floor(i / 7) * 0.42, 0, () => E.bedja(m, 1, i % 3 === 0));
    for (let i = 0; i < 9; i++) m.at(1.2 + (i % 3) * 0.3, 0.04, -0.6 + Math.floor(i / 3) * 0.3, 0, () => E.loaf(m));
    m.cert('none');
    E.mat(m, 0, 0);
    m.at(1.5, 0, -0.3, 0, () => E.mat(m, 1.3, 1.2));
    m.at(-1.7, 0, -0.9, 0, () => E.jar(m, 0.75, E.PAL.potPale));
    m.at(-1.1, 0, -1.0, 0, () => E.jar(m, 0.62));
    m.at(-2.0, 0, 0.1, 0, () => E.basket(m, 0.32, 0.26, '#d9bb74', R));
  });
  for (const [dx, dz] of [
    [-2.2, -1.4],
    [2.2, -1.4],
    [-2.2, 1.4],
    [2.2, 1.4],
  ] as const)
    S.disc(-44 + dx, 5.4 + dz, 0.09);
  S.disc(-45.6, 4.5, 0.45);

  /* ---------- marché : une natte, un auvent, un métier ---------- */
  const stall = (x: number, z: number, a: number, col: string | undefined, fn: (m: Mesher) => void) => {
    Z.put(x, z, a, (m) => {
      E.awning(m, 0, 0, 3, 2.2, 2.25, R, col);
      m.cert('etabli');
      m.at(0, 0, 0.45, 0, () => E.mat(m, 2.5, 1.15));
      fn(m);
      m.cert('none');
    });
    const c = Math.cos(a),
      s = Math.sin(a);
    for (const [u, v] of [
      [-1.42, -1.02],
      [1.42, -1.02],
      [-1.42, 1.02],
      [1.42, 1.02],
    ] as const)
      S.disc(x + u * c + v * s, z - u * s + v * c, 0.08);
    S.box(x + 0.45 * s, z + 0.45 * c, 1.2, 0.55, a, -5, T(x, z) + 0.6);
  };
  stall(-7.4, -4.9, 0, '#b9573a', (m) => {
    for (let i = 0; i < 7; i++)
      m.at(-0.95 + i * 0.31, 0.03, 0.3 + (i % 2) * 0.24, R.range(-0.3, 0.3), () =>
        E.fish(m, 1.05, i % 3 ? '#93a0a6' : '#b7a888'),
      );
    m.at(-0.9, 0, -0.5, 0, () => E.basket(m, 0.3, 0.26, '#9aa7ac', R));
    m.color(E.PAL.woodDark)
      .mat('wood')
      .push()
      .move(0.2, 1.55, -0.95)
      .rotZ(Math.PI / 2)
      .move(0, -1.1, 0)
      .cyl(0.025, 0.025, 2.2, 6)
      .pop();
    for (let i = 0; i < 6; i++)
      m.push()
        .move(-0.7 + i * 0.36, 1.5, -0.95)
        .rotX(1.45)
        .call(() => E.fish(m, 0.95, '#a88a6a'))
        .pop();
  });
  stall(-12.4, -5.1, 0.05, '#e6d6ae', (m) => {
    m.at(-0.75, 0.03, 0.42, 0, () => E.clothPile(m, 6, R));
    m.at(0.05, 0.03, 0.4, 0.1, () => E.clothPile(m, 4, R));
    m.at(0.8, 0.03, 0.46, 0, () => E.sandals(m));
    m.at(0.86, 0.03, 0.12, 0.2, () => E.sandals(m));
    m.color('#d8b46a')
      .mat('cloth')
      .sway(0.2)
      .push()
      .move(-0.4, 1.0, -0.98)
      .quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1.05, 0], [-0.5, 1.05, 0], 3, 4)
      .quad([0.5, 0, -0.01], [-0.5, 0, -0.01], [-0.5, 1.05, -0.01], [0.5, 1.05, -0.01], 3, 4)
      .pop();
    m.sway(0);
  });
  stall(-26.6, -4.8, -0.04, undefined, (m) => {
    m.at(-0.85, 0, 0.5, 0, () => E.basket(m, 0.32, 0.24, '#d8b46a', R));
    m.at(-0.12, 0, 0.56, 0, () => E.basket(m, 0.3, 0.24, '#8fa05a', R));
    m.at(0.6, 0, 0.5, 0, () => E.basket(m, 0.28, 0.22, '#7a3a2a', R));
    m.at(0.95, 0.02, 0.2, 0.4, () => E.onions(m, R));
    m.at(0.3, 0.02, 0.2, 1.2, () => E.onions(m, R));
  });
  stall(-9.4, 4.9, Math.PI, '#dcbf83', (m) => {
    for (let i = 0; i < 9; i++)
      m.at(-0.9 + (i % 5) * 0.42, 0.02, 0.25 + Math.floor(i / 5) * 0.36, 0, () => (i % 2 ? E.loaf(m) : E.flatbread(m)));
    m.at(-1.0, 0, -0.55, 0, () => E.jar(m, 0.7, E.PAL.potPale, { lid: true }));
    m.at(-0.6, 0, -0.6, 0, () => E.jar(m, 0.62, E.PAL.pot, { lid: true }));
  });
  stall(-15.6, 5.1, Math.PI + 0.05, undefined, (m) => {
    for (let i = 0; i < 6; i++)
      m.at(-0.95 + i * 0.38, 0, 0.35 + (i % 2) * 0.25, 0, () =>
        E.jar(m, 0.34 + 0.1 * (i % 3), i % 2 ? E.PAL.pot : E.PAL.potPale, {
          band: i % 3 === 0 ? '#3a2e27' : undefined,
        }),
      );
    m.at(-0.8, 0, -0.5, 0, () => E.jar(m, 0.85, E.PAL.pot));
  });
  stall(-31.6, 5, Math.PI - 0.04, '#cfa86a', (m) => {
    m.at(-0.7, 0.03, 0.4, 0.2, () => E.chiselTool(m));
    m.at(-0.3, 0.03, 0.5, 0.1, () => E.chiselTool(m));
    m.at(0.1, 0.03, 0.42, 0.3, () => E.chiselTool(m));
    m.push()
      .move(0.6, 0.1, 0.4)
      .rotZ(1.5)
      .call(() => E.mallet(m))
      .pop();
    m.color('#7f8a80').mat('stone').push().move(-0.8, 0, -0.5).ball(0.16, 0.12, 0.16, 9, 6).pop();
    m.at(0.9, 0, -0.4, 0, () => E.basket(m, 0.26, 0.2, '#9a6a44', R));
  });
  for (const [x, z, a] of [
    [-20.6, -8.6, 1.9],
    [-39.2, 2.6, -0.8],
  ] as const) {
    Z.put(x, z, a, (m) => {
      m.cert('etabli');
      E.donkey(m, true, R);
      m.cert('none');
    });
    S.disc(x, z, 0.55);
  }
  for (const [x, z, a] of [
    [-37.6, 33.2, 0.4],
    [-39, 32, 2.2],
    [-38.2, 30.6, 4],
  ] as const) {
    Z.put(x, z, a, (m) => E.goat(m, R.pick(['#cbb79a', '#8a6b4c', '#e3d6c0'])));
    S.disc(x, z, 0.35);
  }
  for (const [x, z0, z1, w, c] of [
    [-6, -3.4, 9.8, 3.4, '#e9dcc0'],
    [-20.8, -3.2, 10.4, 3, '#c9573f'],
    [-29.4, -3.4, 10, 3.6, '#e2c98e'],
    [-38.6, 3.8, 11, 3, '#efe3c8'],
  ] as const) {
    const m = Z.chunk(x, 1),
      nx = 6,
      nz = 12,
      y0 = T(x, 0) + 3.15;
    m.cert('hypothese')
      .color(c, 0.03)
      .mat('cloth', 4)
      .sway(0.22)
      .loft(
        Array.from({ length: nz + 1 }, (_, j) =>
          Array.from({ length: nx + 1 }, (_, i) => {
            const u = i / nx,
              v = j / nz,
              e = Math.sin(v * Math.PI);
            return [
              x + (0.5 - u) * w * (1 - 0.16 * e),
              y0 - 0.62 * e - 0.1 * Math.sin(u * Math.PI) * e,
              lerp(z0, z1, v),
            ] as V3;
          }),
        ),
        { twoSided: true, tint: (_j, i) => (i % 2 ? 1 : 0.95) },
      );
    m.sway(0).color(E.PAL.woodDark).mat('wood');
    for (const k of [-1, 1]) {
      m.push()
        .move(x + (k * w) / 2, T(x, z0), z0)
        .cyl(0.06, 0.045, 3.2, 7)
        .pop();
      S.disc(x + (k * w) / 2, z0, 0.09);
      m.color(E.PAL.rope)
        .mat('rope')
        .tube(
          [
            [x + (k * w) / 2, y0, z1],
            [x + (k * w) / 2, y0 - 0.1, z1 + 0.5],
          ],
          0.014,
          5,
        )
        .color(E.PAL.woodDark)
        .mat('wood');
    }
    m.cert('none');
  }
  /* jarres et paniers contre les murs */
  for (const [x, z] of [
    [-5.2, 9.7],
    [-11.9, 10],
    [-12.6, 10.3],
    [-18.7, 10.1],
    [-24, 10.2],
    [-31.2, 10],
    [-4.4, 21.2],
    [-18, 20.8],
    [-24, 20.6],
    [-32.6, 20.6],
    [-14.6, -21.8],
    [-15.4, -22],
    [-4.6, -22],
    [-3.9, -22.4],
    [-22.6, -23],
  ] as const) {
    const k = R();
    Z.put(x, z, R.range(0, 6), (m) => {
      m.cert('etabli');
      if (k < 0.65) E.jar(m, R.range(0.5, 0.85), R.pick([E.PAL.pot, E.PAL.potPale, '#a86a48']), { lid: R() < 0.4 });
      else E.basket(m, 0.3, 0.26, R.pick(['#d8b46a', '#8a4a22']), R);
      m.cert('none');
    });
    S.disc(x, z, 0.26);
  }
  for (let i = 0; i < 150; i++) {
    const x = R.range(-56, 1),
      z = R.range(-44, 44);
    if (street(x, z) > 0.2 || track(x, z) > 0.1 || yard(x, z) > 0.1) continue;
    Z.put(
      x,
      z,
      R.range(0, 6),
      (m) => (i % 3 ? E.rock(m, R.range(0.05, 0.17), R) : E.reeds(m, 9, 0.22, R.range(0.2, 0.5), R, 0)),
      -0.03,
    );
  }
  return Z;
}
/** Nappe d'eau : bassin du port, fleuve en crue. La profondeur sert à la couleur et à l'écume. */
export function waterGeo(m: Mesher) {
  const dep = (x: number, z: number) =>
    clamp((0 - (x > 62 && (x > 90 || Math.abs(z) < 88) ? Math.max(isle(x, z) - 2.6, -2.6) : terrain(x, z))) / 2.6);
  const g = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const X = [lerp(x0, x1, i / nx), lerp(x0, x1, (i + 1) / nx)],
          Zz = [lerp(z0, z1, j / nz), lerp(z0, z1, (j + 1) / nz)],
          d = [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ].map(([a, b]) => dep(X[a!]!, Zz[b!]!));
        if (Math.max(...d) <= 0) continue;
        const v = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([a, b], k) => m.vert(X[a!]!, 0, Zz[b!]!, 0, 1, 0, X[a!]!, Zz[b!]!, 1, d[k]!));
        m.tri(v[0]!, v[2]!, v[1]!);
        m.tri(v[0]!, v[3]!, v[2]!);
      }
  };
  g(4, -90, 90, 90, 43, 90);
  g(-70, -90, 4, -48, 24, 14);
  g(-70, 48, 4, 90, 24, 14);
  g(90, -900, 620, 900, 26, 72);
  g(-60, -900, 90, -90, 8, 30);
  g(-60, 90, 90, 900, 8, 30);
  return m;
}
