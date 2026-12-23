/* Objets de l'Égypte de Khéops, construits par le code. Dimensions en mètres. */
import { Mesher, type V3 } from '../../engine/geo/mesher.ts';
import { lerp, rng, type Rng } from '../../engine/core/math.ts';

export const PAL = {
  limestone: '#d8c7a4',
  tura: '#efe7d6',
  mud: '#a98560',
  mudDark: '#8d6a48',
  plaster: '#c9ab82',
  plasterLight: '#dcc7a2',
  wood: '#7a5233',
  woodDark: '#573821',
  woodPale: '#a67c50',
  reed: '#b99a5b',
  linen: '#efe5cf',
  pot: '#b5653c',
  potPale: '#c98d5e',
  sand: '#cdb58d',
  soil: '#b89a70',
  green: '#5f7a3a',
  palm: '#6b8a3e',
  rope: '#b79b68',
  ochre: '#a5432b',
  copper: '#b8683c',
  char: '#3a2e27',
} as const;
const TAU = Math.PI * 2;

/* ---------- végétation ---------- */
export function palm(m: Mesher, h: number, r: Rng, lod = 0) {
  const bx = r.range(-0.16, 0.16) * h * 0.5,
    bz = r.range(-0.16, 0.16) * h * 0.5,
    P = (t: number): V3 => [bx * t * t, h * t, bz * t * t];
  m.color('#8b7355', 0.1)
    .mat('palm')
    .sway(0)
    .tube(
      Array.from({ length: 9 }, (_, i) => P(i / 8)),
      Array.from({ length: 9 }, (_, i) => lerp(0.21, 0.135, i / 8) * (i === 0 ? 1.35 : 1)),
      8,
      false,
    );
  const [tx, ty, tz] = P(1),
    n = lod ? 12 : 19;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU * (lod ? 1.62 : 2.62) + r.range(-0.15, 0.15),
      up = lerp(1.12, -0.32, i / (n - 1)) + r.range(-0.1, 0.1),
      L = lerp(1.7, 2.75, Math.min(1, i / 8)) * r.range(0.9, 1.1),
      dead = i > n - 4,
      k = lod ? 4 : 7,
      ca = Math.cos(a),
      sa = Math.sin(a),
      pts: V3[] = [];
    for (let j = 0; j <= k; j++) {
      const t = j / k,
        d = L * t * Math.cos(up * (1 - t * 0.25)) * (1 - 0.1 * t),
        y = L * (Math.sin(up) * t - (dead ? 1.0 : 0.62) * t * t);
      pts.push([tx + ca * d, ty + y, tz + sa * d]);
    }
    m.color(dead ? '#a08a55' : i % 3 ? '#6f8f42' : '#829a4c', 0.12).mat('flat');
    for (let j = 1; j <= k; j++) {
      const p = pts[j]!,
        q = pts[j - 1]!,
        t = j / k,
        w = 0.62 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.7,
        dx = p[0] - q[0],
        dy = p[1] - q[1],
        dz = p[2] - q[2];
      m.sway(0.25 + 0.75 * t);
      for (const s of [1, -1])
        for (const o of lod ? [0] : [0, 0.5]) {
          const bx0 = q[0] + dx * o,
            by0 = q[1] + dy * o,
            bz0 = q[2] + dz * o,
            ex = bx0 + dx * 0.95 - sa * s * w,
            ey = by0 + dy * 0.95 - w * 0.34,
            ez = bz0 + dz * 0.95 + ca * s * w,
            A: V3 = [bx0, by0, bz0],
            B: V3 = [bx0 + dx * 0.5, by0 + dy * 0.5, bz0 + dz * 0.5],
            C: V3 = [ex, ey, ez];
          leaf(m, A, B, C, t);
        }
    }
  }
  m.sway(0);
  if (r() < 0.6)
    for (let i = 0; i < 3; i++) {
      const a = r.range(0, TAU);
      m.color('#8a4a22')
        .mat('pot')
        .push()
        .move(tx + Math.cos(a) * 0.26, ty - 0.42, tz + Math.sin(a) * 0.26)
        .ball(0.13, 0.3, 0.13, 7, 5);
      m.pop();
    }
}
/** Feuille : triangle vu des deux côtés, éclairé comme une surface tournée vers le ciel. */
function leaf(m: Mesher, a: V3, b: V3, c: V3, t = 0.5) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2];
  let nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  const s = ny < 0 ? -1 : 1;
  nx = (nx / l) * s * 0.6;
  ny = (ny / l) * s * 0.6 + 0.4;
  nz = (nz / l) * s * 0.6;
  const k = 0.72 + 0.34 * t,
    i = m.vert(a[0], a[1], a[2], nx, ny, nz, 0, 0, k * 0.82),
    j = m.vert(b[0], b[1], b[2], nx, ny, nz, 0, 0, k * 0.88),
    q = m.vert(c[0], c[1], c[2], nx, ny, nz, 0, 0, k * 1.16);
  m.tri(i, j, q);
  m.tri(i, q, j);
}
export function tree(m: Mesher, h: number, r: Rng, col = '#6d7f3c') {
  // acacia, sycomore : houppier en touffes de feuilles
  const br = 5;
  m.color('#7d6348', 0.1)
    .mat('wood')
    .sway(0)
    .tube(
      [
        [0, 0, 0],
        [0.06 * h, h * 0.24, 0.02 * h],
        [0.03 * h, h * 0.46, -0.03 * h],
      ],
      [0.075 * h, 0.055 * h, 0.045 * h],
      8,
      false,
    );
  for (let i = 0; i < br; i++) {
    const a = (i / br) * TAU + r.range(-0.4, 0.4),
      d = h * r.range(0.24, 0.4),
      y = h * r.range(0.62, 0.86),
      ex = Math.cos(a) * d,
      ez = Math.sin(a) * d;
    m.color('#7d6348')
      .mat('wood')
      .sway(0)
      .tube(
        [
          [0.03 * h, h * 0.42, -0.03 * h],
          [ex * 0.5, h * 0.58, ez * 0.5],
          [ex, y, ez],
        ],
        [0.034 * h, 0.022 * h, 0.01 * h],
        6,
        false,
      );
    tuft(m, ex, y, ez, h * r.range(0.2, 0.28), 78, r, col);
  }
  tuft(m, 0.02 * h, h * 0.86, 0, h * 0.27, 110, r, col);
  m.sway(0);
}
function tuft(m: Mesher, x: number, y: number, z: number, R: number, n: number, r: Rng, col: string) {
  m.color(col, 0.22).mat('flat').sway(0.35);
  for (let i = 0; i < n; i++) {
    const u = r.range(-1, 1),
      a = r.range(0, TAU),
      q = Math.sqrt(1 - u * u),
      d = R * r.range(0.55, 1),
      px = x + q * Math.cos(a) * d * 1.25,
      py = y + u * d * 0.62,
      pz = z + q * Math.sin(a) * d * 1.25,
      s = R * r.range(0.16, 0.3),
      b = r.range(0, TAU),
      t = r.range(-0.7, 0.7),
      nx = q * Math.cos(a) * 0.7,
      ny = u * 0.6 + 0.55,
      nz = q * Math.sin(a) * 0.7,
      l = Math.hypot(nx, ny, nz),
      k = 0.66 + 0.4 * (u * 0.5 + 0.5) + r.range(-0.08, 0.08),
      c = Math.cos(b) * s,
      e = Math.sin(b) * s;
    const v = [
      [px - c, py - t * s * 0.5, pz - e],
      [px + e * 0.6, py + s * 0.35, pz - c * 0.6],
      [px + c, py + t * s * 0.5, pz + e],
      [px - e * 0.6, py - s * 0.2, pz + c * 0.6],
    ].map(([X, Y, Z]) => m.vert(X!, Y!, Z!, nx / l, ny / l, nz / l, 0, 0, k));
    m.tri(v[0]!, v[1]!, v[2]!);
    m.tri(v[0]!, v[2]!, v[3]!);
    m.tri(v[0]!, v[2]!, v[1]!);
    m.tri(v[0]!, v[3]!, v[2]!);
  }
}
export function reeds(m: Mesher, n: number, R: number, h: number, r: Rng, papyrus = 0.4) {
  for (let i = 0; i < n; i++) {
    const a = r.range(0, TAU),
      d = R * Math.sqrt(r()),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      H = h * r.range(0.65, 1.1),
      lx = r.range(-0.22, 0.22) * H,
      lz = r.range(-0.22, 0.22) * H,
      w = 0.02;
    m.color(r.pick(['#7f9446', '#90a052', '#a3a35c']), 0.15)
      .mat('flat')
      .sway(0);
    const b0 = m.vert(x - w, -0.3, z, 0, 0.5, 0.87, 0, 0, 0.62),
      b1 = m.vert(x + w, -0.3, z + w, 0, 0.5, 0.87, 0, 0, 0.62);
    m.sway(0.8);
    const t = m.vert(x + lx, H, z + lz, 0, 0.8, 0.6, 0, 0, 1.15);
    m.tri(b0, b1, t);
    m.tri(b0, t, b1);
    if (r() < papyrus) {
      m.color('#93a857', 0.1);
      for (let k = 0; k < 7; k++) {
        const q = (k / 7) * TAU,
          s = 0.24 * r.range(0.8, 1.1);
        leaf(
          m,
          [x + lx, H - 0.02, z + lz],
          [x + lx + Math.cos(q + 0.4) * s * 0.4, H + s * 0.46, z + lz + Math.sin(q + 0.4) * s * 0.4],
          [x + lx + Math.cos(q) * s, H + s * 0.32, z + lz + Math.sin(q) * s],
          0.9,
        );
      }
    }
  }
  m.sway(0);
}
export function rock(m: Mesher, s: number, r: Rng, col = '#c5ab82') {
  const k = r.range(0, 9);
  m.color(col, 0.12)
    .mat('stone')
    .loft(
      Array.from({ length: 6 }, (_, j) => {
        const p = lerp(-0.5, Math.PI / 2 - 0.02, j / 5);
        return Array.from({ length: 9 }, (_, i) => {
          const a = -(i / 9) * TAU,
            q = 1 + 0.26 * Math.sin(a * 2 + k + j) + 0.18 * Math.sin(a * 3.7 + k * 2 - j);
          return [
            Math.cos(a) * Math.cos(p) * s * q,
            Math.sin(p) * s * 0.72,
            Math.sin(a) * Math.cos(p) * s * q * 0.8,
          ] as V3;
        });
      }),
      { closeU: true },
    );
}

/* ---------- récipients et objets du quotidien ---------- */
export function jar(
  m: Mesher,
  h = 0.55,
  col: string = PAL.pot,
  o: { band?: string; lid?: boolean; seg?: number } = {},
) {
  const s = o.seg ?? 13,
    k = h / 0.55;
  m.color(col, 0.08)
    .mat('pot')
    .lathe(
      [
        [0.02, 0],
        [0.075, 0.015],
        [0.125, 0.1],
        [0.165, 0.24],
        [0.17, 0.33],
        [0.135, 0.43],
        [0.085, 0.485],
        [0.078, 0.51],
        [0.1, 0.545],
        [0.088, 0.55],
        [0.066, 0.52],
      ].map(([r, y]) => [r! * k, y! * k] as const),
      s,
    );
  if (o.band)
    m.color(o.band).lathe(
      [
        [0.1715, 0.3],
        [0.1725, 0.335],
        [0.166, 0.365],
      ].map(([r, y]) => [r! * k, y! * k] as const),
      s,
    );
  m.color(o.lid ? '#c9a77a' : '#2a1d15')
    .mat(o.lid ? 'plaster' : 'flat')
    .push()
    .move(0, (o.lid ? 0.52 : 0.515) * k, 0);
  if (o.lid) m.ball(0.092 * k, 0.05 * k, 0.092 * k, s, 5);
  else m.cyl(0.07 * k, 0.07 * k, 0.001, s);
  m.pop();
}
/** Bedja : moule à pain en cloche. */
export function bedja(m: Mesher, s = 1, flip = false) {
  m.color('#9b5a38', 0.14).mat('pot');
  const p = [
    [0.075, 0],
    [0.105, 0.02],
    [0.125, 0.13],
    [0.165, 0.24],
    [0.15, 0.245],
  ] as const;
  if (flip) m.lathe(p.map(([r, y]) => [r * s, (0.245 - y) * s] as const).reverse(), 11, { capTop: true });
  else
    m.lathe(
      p.map(([r, y]) => [r * s, y * s] as const),
      11,
      { capBottom: true },
    );
}
export function loaf(m: Mesher, s = 1) {
  m.color('#c58a48', 0.12)
    .mat('plaster', 0.3)
    .lathe(
      [
        [0.02, 0],
        [0.1, 0.01],
        [0.118, 0.05],
        [0.09, 0.16],
        [0.045, 0.245],
        [0.01, 0.262],
      ].map(([r, y]) => [r! * s, y! * s] as const),
      11,
    );
}
export function flatbread(m: Mesher, s = 1) {
  m.color('#cf9a56', 0.12)
    .mat('plaster', 0.3)
    .lathe(
      [
        [0.13, 0],
        [0.145, 0.018],
        [0.12, 0.036],
        [0.01, 0.042],
      ].map(([r, y]) => [r! * s, y! * s] as const),
      12,
    );
}
export function basket(m: Mesher, rad = 0.26, h = 0.24, fill?: string, r?: Rng) {
  m.color(PAL.reed, 0.1)
    .mat('reed', 0.5)
    .lathe(
      [
        [rad * 0.72, 0],
        [rad * 0.93, h * 0.35],
        [rad, h * 0.8],
        [rad * 1.05, h],
        [rad * 0.98, h * 1.01],
        [rad * 0.94, h * 0.8],
      ],
      15,
      { capBottom: false },
    );
  if (fill) {
    m.color(fill, 0.2)
      .mat('chips', 0.4)
      .push()
      .move(0, h * 0.78, 0)
      .ball(rad * 0.92, h * 0.34, rad * 0.92, 13, 6);
    m.pop();
    if (r)
      for (let i = 0; i < 16; i++) {
        const a = r.range(0, TAU),
          d = rad * 0.75 * Math.sqrt(r());
        m.color(fill, 0.35)
          .mat('flat')
          .push()
          .move(Math.cos(a) * d, h * (1.1 - 0.35 * (d / rad) ** 2), Math.sin(a) * d)
          .ball(0.042, 0.038, 0.042, 7, 5);
        m.pop();
      }
  }
}
export function mat(m: Mesher, w: number, d: number, col: string = PAL.reed) {
  m.color(col, 0.06).mat('reed').push().move(0, 0.012, 0).box(w, 0.018, d, { sub: 0.6 });
  m.pop();
}
export function onions(m: Mesher, r: Rng) {
  for (let i = 0; i < 7; i++) {
    m.push().move(r.range(-0.16, 0.16), 0.03, r.range(-0.1, 0.1)).rotY(r.range(0, 6)).rotX(1.3);
    m.color('#efe8d4').mat('flat').ball(0.028, 0.04, 0.028, 7, 5);
    m.color('#7f9c4a').tube(
      [
        [0, 0.03, 0],
        [0.01, 0.16, 0.01],
        [0.03, 0.3, 0],
      ],
      [0.011, 0.009, 0.003],
      5,
    );
    m.pop();
  }
}
export function fish(m: Mesher, s = 1, col = '#8f9aa0') {
  m.color(col, 0.12)
    .mat('pot', 0.5)
    .loft(
      [
        [-0.17, 0.012, 0.02],
        [-0.12, 0.026, 0.045],
        [-0.03, 0.034, 0.062],
        [0.06, 0.028, 0.05],
        [0.13, 0.012, 0.022],
        [0.16, 0.008, 0.018],
      ].map(([z, rx, ry]) =>
        Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * TAU;
          return [Math.cos(a) * ry! * s, 0.03 * s + Math.sin(a) * rx! * s, z! * s] as V3;
        }),
      ),
      { closeU: true, capStart: true, capEnd: true },
    );
  m.flat3([0, 0.03 * s, 0.14 * s], [-0.07 * s, 0.03 * s, 0.24 * s], [0.07 * s, 0.03 * s, 0.24 * s]).flat3(
    [0, 0.031 * s, 0.14 * s],
    [0.07 * s, 0.031 * s, 0.24 * s],
    [-0.07 * s, 0.031 * s, 0.24 * s],
  );
}
export function clothPile(m: Mesher, n: number, r: Rng) {
  const c = ['#efe5cf', '#e3d3b0', '#f4eddc', '#d8b46a', '#c8d0c0'];
  for (let i = 0; i < n; i++) {
    const w = 0.24 + r.range(-0.012, 0.012),
      d = 0.165 + r.range(-0.01, 0.01),
      h = 0.031;
    m.color(r.pick(c), 0.05)
      .mat('cloth')
      .push()
      .move(r.range(-0.014, 0.014), i * 0.054 + h, r.range(-0.012, 0.012))
      .rotY(r.range(-0.07, 0.07));
    /* pli rond en façade et derrière, lisières nettes sur les côtés, dessus à peine bombé */
    m.loft(
      Array.from({ length: 5 }, (_, j) => {
        const x = -w + (j / 4) * 2 * w,
          b = 1 + 0.1 * Math.sin((j / 4) * Math.PI);
        return Array.from({ length: 12 }, (_, k) => {
          const a = (k / 12) * Math.PI * 2 + Math.PI / 12,
            q = Math.cos(a),
            s = -Math.sin(a);
          return [x, Math.sign(s) * Math.abs(s) ** 0.8 * h * b, Math.sign(q) * Math.abs(q) ** 0.34 * d] as V3;
        });
      }),
      { closeU: true, capStart: true, capEnd: true },
    );
    m.pop();
  }
}
export function sandals(m: Mesher) {
  for (const s of [-1, 1]) {
    m.push()
      .move(s * 0.07, 0, 0)
      .rotY(s * 0.1)
      .color('#c9a96a')
      .mat('reed', 0.3)
      .box(0.09, 0.016, 0.25, { bevel: 0.006 });
    m.color('#8a6a3a')
      .mat('flat')
      .tube(
        [
          [-0.036, 0.016, 0],
          [-0.008, 0.045, 0.04],
          [0, 0.018, 0.09],
          [0.008, 0.045, 0.04],
          [0.036, 0.016, 0],
        ],
        0.005,
        5,
      );
    m.pop();
  }
}

/* ---------- chantier ---------- */
export function block(m: Mesher, w: number, h: number, d: number, col: string = PAL.limestone, sub?: number) {
  m.color(col, 0.1).mat('stone').box(w, h, d, { bevel: 0.035, sub });
}
/** Traîneau de bois : deux patins relevés à l'avant (vers +z), traverses. */
export function sledge(m: Mesher, L = 2.6, W = 1.25) {
  m.color(PAL.wood, 0.08).mat('wood');
  for (const s of [-1, 1]) {
    const pts: [number, number][] = [
      [-L / 2, 0.02],
      [-L / 2 + 0.1, 0],
      [L / 2 - 0.45, 0],
      [L / 2 - 0.16, 0.06],
      [L / 2 + 0.03, 0.2],
      [L / 2 + 0.12, 0.38],
    ];
    m.loft(
      pts.map(([z, y]) => {
        const t = 0.16,
          w = 0.075,
          tilt = z > L / 2 - 0.3 ? 0.05 : 0;
        return [
          [(s * W) / 2 - w, y + t, z - tilt],
          [(s * W) / 2 - w, y, z + tilt],
          [(s * W) / 2 + w, y, z + tilt],
          [(s * W) / 2 + w, y + t, z - tilt],
        ] as V3[];
      }),
      { closeU: true, capStart: true, capEnd: true, uv: (i, j) => [j * 0.12, i * 0.5] },
    );
  }
  for (let i = 0; i < 4; i++)
    m.push()
      .move(0, 0.13, -L / 2 + 0.3 + (i * (L - 0.75)) / 3)
      .rotZ(Math.PI / 2)
      .move(0, -W / 2 - 0.08, 0)
      .cyl(0.06, 0.06, W + 0.16, 8, { bottom: true })
      .pop();
  m.color(PAL.rope).mat('rope');
  for (const s of [-1, 1])
    m.tube(
      [
        [(s * W) / 2, 0.17, L / 2 - 0.42],
        [(s * W) / 2, 0.3, L / 2 - 0.3],
        [s * 0.3, 0.42, L / 2 + 0.35],
      ],
      0.025,
      6,
    );
}
export function beam(m: Mesher, L: number, r0 = 0.07, r1 = 0.055) {
  m.color(PAL.woodPale, 0.08)
    .mat('wood')
    .push()
    .rotZ(Math.PI / 2)
    .move(0, -L / 2, 0)
    .cyl(r0, r1, L, 9, { bottom: true });
  m.pop();
}
export function ropeCoil(m: Mesher, R = 0.3) {
  m.color(PAL.rope, 0.05).mat('rope');
  for (let k = 0; k < 4; k++)
    m.tube(
      Array.from({ length: 19 }, (_, i) => {
        const a = (i / 18) * TAU,
          q = R * (1 - k * 0.07);
        return [Math.cos(a) * q, 0.03 + k * 0.045, Math.sin(a) * q] as V3;
      }),
      0.026,
      6,
      false,
    );
}
/** Ciseau de cuivre, tranchant vers +x : tête écrasée par le maillet, tige carrée, lame évasée. */
export function chiselTool(m: Mesher) {
  m.color(PAL.copper)
    .mat('metal')
    .loft(
      (
        [
          [-0.132, 0.013, 0.013],
          [-0.128, 0.0175, 0.018],
          [-0.12, 0.0165, 0.0165],
          [-0.108, 0.0115, 0.012],
          [0.02, 0.0105, 0.0115],
          [0.08, 0.0072, 0.0165],
          [0.122, 0.0024, 0.0225],
          [0.131, 0.0006, 0.0232],
        ] as const
      ).map(([x, h, w]) =>
        Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2 + Math.PI / 8,
            q = Math.cos(a),
            u = -Math.sin(a);
          return [x, Math.sign(u) * Math.abs(u) ** 0.6 * h, Math.sign(q) * Math.abs(q) ** 0.6 * w] as V3;
        }),
      ),
      { closeU: true, capStart: true, capEnd: true },
    );
}
export function mallet(m: Mesher) {
  m.color(PAL.woodPale)
    .mat('wood')
    .lathe(
      [
        [0.018, -0.16],
        [0.02, 0],
        [0.052, 0.04],
        [0.066, 0.12],
        [0.06, 0.17],
        [0.03, 0.185],
      ],
      10,
      { capTop: true, capBottom: true },
    );
}

/* ---------- architecture ---------- */
export interface House {
  w: number;
  d: number;
  h: number;
  door?: number;
  roof?: 'plat' | 'terrasse';
  col?: string;
  stairs?: boolean;
  awning?: boolean;
}
/** Maison de brique crue enduite, murs en léger fruit, toit-terrasse, porte sur +z. */
export function house(m: Mesher, o: House, r: Rng) {
  const { w, d, h } = o,
    col = o.col ?? r.pick([PAL.plaster, PAL.plasterLight, '#c4a27a', '#d0b48a']),
    dw = 0.92,
    dh = 1.85,
    dx = (o.door ?? 0) * (w / 2 - 0.9),
    t = 0.34,
    tp = 0.07 * h * 0.5,
    sub = 0.8;
  m.color(col, 0.05).mat('plaster');
  const wall = (len: number, fn: () => void) => {
    m.push();
    fn();
    m.box(len, h, t, { bevel: 0.06, sub, taper: 0 });
    m.pop();
  };
  wall(w, () => m.move(0, 0, -d / 2 + t / 2));
  wall(d - 0.02, () => m.move(-w / 2 + t / 2, 0, 0).rotY(Math.PI / 2));
  wall(d - 0.02, () => m.move(w / 2 - t / 2, 0, 0).rotY(Math.PI / 2));
  void tp;
  const l = w / 2 + dx - dw / 2,
    q = w / 2 - dx - dw / 2;
  m.push()
    .move(-w / 2 + l / 2, 0, d / 2 - t / 2)
    .box(l, h, t, { bevel: 0.05, sub });
  m.pop();
  m.push()
    .move(w / 2 - q / 2, 0, d / 2 - t / 2)
    .box(q, h, t, { bevel: 0.05, sub });
  m.pop();
  m.push()
    .move(dx, dh, d / 2 - t / 2)
    .box(dw + 0.04, h - dh, t, { sub });
  m.pop();
  m.color(PAL.wood, 0.08)
    .mat('wood')
    .push()
    .move(dx, dh - 0.06, d / 2 - t / 2 + 0.02)
    .box(dw + 0.5, 0.13, t + 0.05, { bevel: 0.015 });
  m.pop();
  m.color('#1d1511')
    .mat('flat')
    .ao(0.35)
    .push()
    .move(dx, 0, d / 2 - t - 0.02)
    .quad([-dw / 2, 0, 0], [dw / 2, 0, 0], [dw / 2, dh, 0], [-dw / 2, dh, 0]);
  m.pop();
  m.ao(1);
  if (r() < 0.7) {
    m.color(r.pick(['#8c5a3a', '#6f7d6b', '#b79a62', '#a86a48']))
      .mat('reed')
      .sway(0.12)
      .push()
      .move(dx, 0.12, d / 2 - t + 0.09)
      .box(dw - 0.05, dh - 0.2, 0.025, { sub: 0.4 });
    m.pop();
    m.sway(0);
  }
  m.color(col, 0.05).mat('plaster');
  m.push()
    .move(0, h - 0.34, 0)
    .box(w - t, 0.12, d - t, { sub: 1.2 });
  m.pop();
  for (const sx of [-1, 1])
    if (r() < 0.8) {
      const x = sx * w * 0.3 + (Math.abs(sx * w * 0.3 - dx) < 0.8 ? sx * 0.5 : 0);
      if (Math.abs(x) < w / 2 - 0.4) {
        m.color('#1f1713')
          .mat('flat')
          .ao(0.4)
          .push()
          .move(x, h * 0.66, d / 2 + 0.004)
          .box(0.34, 0.3, 0.01);
        m.pop();
        m.ao(1).color(PAL.woodDark).mat('wood');
        for (const k of [-0.1, 0, 0.1])
          m.push()
            .move(x + k, h * 0.66, d / 2 + 0.012)
            .box(0.026, 0.3, 0.03)
            .pop();
      }
    }
  for (let i = 0; i < Math.floor(w / 0.7); i++)
    m.color(PAL.woodDark, 0.1)
      .mat('wood')
      .push()
      .move(-w / 2 + 0.45 + i * 0.7, h - 0.3, d / 2 + 0.03)
      .rotX(Math.PI / 2)
      .move(0, -0.1, 0)
      .cyl(0.05, 0.05, 0.22, 7)
      .pop();
  if (o.stairs)
    for (let i = 0; i < 9; i++)
      m.color(col, 0.05)
        .mat('plaster')
        .push()
        .move(w / 2 + 0.42, 0, d / 2 - 0.25 - i * 0.29)
        .box(0.8, ((i + 1) * (h - 0.25)) / 9, 0.3, { bevel: 0.02 })
        .pop();
  if (o.awning) awning(m, dx, d / 2 + 1.0, Math.min(w, 3), 1.9, 2.25, r);
  m.push().move(0, h - 0.2, 0);
  for (let i = 0, n = r.int(2, 5); i < n; i++) {
    m.push().move(r.range(-w / 2 + 0.7, w / 2 - 0.7), 0, r.range(-d / 2 + 0.7, d / 2 - 0.7));
    const k = r();
    if (k < 0.45) jar(m, r.range(0.4, 0.6), r.pick([PAL.pot, PAL.potPale]));
    else if (k < 0.7) basket(m, 0.28, 0.2, r.pick(['#8a4a22', '#d8b46a', '#b7a04a']));
    else {
      m.color(PAL.reed, 0.1).mat('reed');
      m.push()
        .rotX(Math.PI / 2)
        .rotY(0)
        .cyl(0.1, 0.1, 1.1, 9, { bottom: true })
        .pop();
    }
    m.pop();
  }
  m.pop();
}
export function awning(m: Mesher, x: number, z: number, w: number, d: number, h: number, r: Rng, col?: string) {
  m.push().move(x, 0, z);
  m.color(PAL.woodDark, 0.12).mat('wood');
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      m.push()
        .move(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08))
        .rotZ(sx * 0.03)
        .cyl(0.045, 0.035, h + (sz < 0 ? 0.18 : 0), 7)
        .pop();
  const c = col ?? r.pick(['#e6d9b8', '#d9c392', '#c9b07a', '#b9573a', '#e8dcc0']);
  const nx = 8,
    nz = 5;
  m.color(c, 0.05)
    .mat(col ? 'cloth' : 'reed')
    .sway(0.1)
    .loft(
      Array.from({ length: nz + 1 }, (_, j) =>
        Array.from({ length: nx + 1 }, (_, i) => {
          const u = i / nx,
            v = j / nz,
            sag = 0.13 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
          return [(0.5 - u) * (w + 0.3), h + 0.17 - 0.17 * v - sag, (v - 0.5) * (d + 0.3)] as V3;
        }),
      ),
      { twoSided: true },
    );
  m.sway(0).pop();
}
/** Silo à grain : coupole de brique. */
export function silo(m: Mesher, R = 1.25, h = 2.7) {
  m.color(PAL.plasterLight, 0.05)
    .mat('plaster')
    .lathe(
      [
        [R, 0],
        [R * 1.0, h * 0.35],
        [R * 0.93, h * 0.6],
        [R * 0.74, h * 0.82],
        [R * 0.42, h * 0.96],
        [R * 0.16, h],
      ],
      20,
      { capTop: true },
    );
  m.color(PAL.woodDark)
    .mat('wood')
    .push()
    .move(0, h * 0.62, R * 0.9)
    .rotX(-0.32)
    .box(0.42, 0.42, 0.06, { bevel: 0.01 });
  m.pop();
}
export function oven(m: Mesher) {
  m.color('#8a6547', 0.08)
    .mat('plaster')
    .lathe(
      [
        [0.62, 0],
        [0.64, 0.3],
        [0.55, 0.62],
        [0.36, 0.86],
        [0.26, 0.9],
        [0.24, 0.8],
      ],
      15,
    );
  m.color('#ff8a3a').mat('flat').push().move(0, 0.6, 0).cyl(0.26, 0.26, 0.01, 12).pop();
  m.color('#1b1310').push().move(0, 0.05, 0.6).box(0.34, 0.3, 0.09, { bevel: 0.03 }).pop();
}
/** Mur d'enceinte sinueux ou droit, sur une ligne brisée. */
export function wallLine(
  m: Mesher,
  pts: readonly (readonly [number, number])[],
  h: number,
  t: number,
  gy: (x: number, z: number) => number,
  col: string = PAL.mud,
) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i]!,
      [x1, z1] = pts[i + 1]!,
      L = Math.hypot(x1 - x0, z1 - z0),
      a = Math.atan2(x1 - x0, z1 - z0),
      y = Math.min(gy(x0, z0), gy(x1, z1)) - 0.3;
    m.color(col, 0.04)
      .mat('brick')
      .push()
      .move((x0 + x1) / 2, y, (z0 + z1) / 2)
      .rotY(a)
      .box(t, h + 0.3, L + t * 0.7, { bevel: 0.05, sub: 1.1, taper: 0.1 });
    m.color(PAL.plaster)
      .mat('plaster')
      .move(0, h + 0.28, 0)
      .box(t * 0.95, 0.12, L + t * 0.7, { bevel: 0.05, sub: 1.5 });
    m.pop();
  }
}

/* ---------- bateaux ---------- */
/** Barge à voile de l'Ancien Empire : coque en cuiller, mât bipode, rames-gouvernails. Avant vers +z. */
export function boat(
  m: Mesher,
  L = 17,
  W = 4.4,
  o: { sail?: boolean; mast?: boolean; cabin?: boolean; col?: string } = {},
) {
  const N = 22,
    K = 9,
    hw = (t: number) => (W / 2) * Math.sin(Math.PI * Math.min(1, Math.max(0, 0.06 + t * 0.9))) ** 0.55,
    ky = (t: number) => -0.75 + 2.7 * Math.abs(t - 0.5) ** 3 * 8 * (t > 0.5 ? 0.9 : 1.15),
    gy = (t: number) => 0.62 + 1.9 * Math.abs(t - 0.5) ** 2.6 * 6 * (t > 0.5 ? 0.85 : 1.1);
  const row = (t: number, off = 0): V3[] => {
    const w = hw(t) + off,
      y0 = ky(t) - off,
      y1 = gy(t),
      z = (t - 0.5) * L;
    return Array.from({ length: K }, (_, i) => {
      const a = (i / (K - 1)) * Math.PI,
        c = Math.cos(a),
        s = Math.sin(a);
      return [-c * w * (1 - 0.12 * s), y1 - (y1 - y0) * s ** 0.72, z] as V3;
    });
  };
  const rows = Array.from({ length: N + 1 }, (_, i) => row(i / N));
  m.color(o.col ?? '#8c6239', 0.06)
    .mat('wood')
    .loft(
      rows.map((r) => [...r]),
      { uv: (i, j) => [j * 0.34, i * 0.8], tint: (_i, j) => (j === 0 || j === K - 1 ? 1.12 : 0.92 + 0.05 * (j % 2)) },
    );
  m.color('#5d3f26').loft(
    rows.map((r) => [...r].reverse().map(([x, y, z]) => [x * 0.955, y + 0.02, z] as V3)),
    { uv: (i, j) => [j * 0.34, i * 0.8] },
  );
  m.color('#a97f4f', 0.05)
    .mat('wood')
    .loft(
      Array.from({ length: 15 }, (_, i) => {
        const t = lerp(0.13, 0.87, i / 14),
          w = hw(t) * 0.955,
          z = (t - 0.5) * L,
          y = 0.42 + 0.1 * Math.abs(t - 0.5) * 2;
        return [
          [-w, y, z],
          [w, y, z],
        ] as V3[];
      }).reverse(),
      { uv: (i, j) => [j * W, i] },
    );
  for (const s of [-1, 1])
    m.color('#6b4527')
      .mat('wood')
      .tube(
        Array.from({ length: 17 }, (_, i) => {
          const t = i / 16;
          return [s * hw(t) * 0.99, gy(t) + 0.03, (t - 0.5) * L] as V3;
        }),
        0.06,
        6,
      );
  m.color('#c9a45a').mat('rope');
  for (const t of [0.1, 0.13, 0.88, 0.91])
    m.tube(
      row(t, 0.02).map((p) => p),
      0.035,
      5,
      false,
    );
  if (o.mast !== false) {
    const mz = L * 0.1;
    m.color('#9a7145').mat('wood');
    for (const s of [-1, 1])
      m.tube(
        [
          [s * 0.95, 0.45, mz],
          [s * 0.42, 5.2, mz - 0.06],
          [s * 0.05, 9.4, mz - 0.1],
        ],
        [0.1, 0.085, 0.055],
        8,
      );
    for (let i = 1; i < 6; i++) {
      const y = 0.45 + i * 1.4,
        w = lerp(0.95, 0.05, (y - 0.45) / 8.95) + 0.06;
      m.push()
        .move(0, y, mz - 0.04)
        .rotZ(Math.PI / 2)
        .move(0, -w, 0)
        .cyl(0.032, 0.032, w * 2, 6)
        .pop();
    }
    m.color(PAL.rope).mat('rope');
    for (const s of [-1, 1])
      for (const z of [-L * 0.42, -L * 0.3])
        m.tube(
          [
            [0, 9.2, mz],
            [s * hw(0.5 + z / L) * 0.9, gy(0.5 + z / L), z],
          ],
          0.018,
          5,
        );
    m.tube(
      [
        [0, 9.3, mz],
        [0, gy(0.97), L * 0.46],
      ],
      0.022,
      5,
    );
    if (o.sail) sail(m, mz);
  }
  if (o.cabin) {
    m.color('#c7a566', 0.06)
      .mat('reed')
      .push()
      .move(0, 0.45, -L * 0.2)
      .box(W * 0.55, 1.25, 2.3, { bevel: 0.08, sub: 0.7 });
    m.color('#a5432b')
      .mat('cloth')
      .move(0, 1.25, 0)
      .box(W * 0.6, 0.07, 2.5, { bevel: 0.03 });
    m.pop();
  }
  for (const s of [-1, 1])
    for (const k of [0, 1]) {
      const z = -L * 0.38 + k * 0.7;
      m.color('#8a5f38')
        .mat('wood')
        .tube(
          [
            [s * hw(0.12) * 0.8, 2.0, z + 0.4],
            [s * (hw(0.12) + 0.35), -0.35, z - 0.6],
          ],
          0.045,
          6,
        );
      m.push()
        .move(s * (hw(0.12) + 0.42), -0.75, z - 0.78)
        .rotX(0.35)
        .box(0.05, 0.95, 0.3, { bevel: 0.02 })
        .pop();
    }
}
/** Voile haute et étroite, plus large en haut qu'en bas. */
export function sail(m: Mesher, mz: number, fill = 0.9) {
  const R = 9,
    C = 9;
  m.color('#efe6cf', 0.03)
    .mat('cloth', 5)
    .sway(0.16)
    .loft(
      Array.from({ length: R + 1 }, (_, j) => {
        const v = j / R,
          w = lerp(1.9, 2.75, v),
          y = lerp(1.7, 8.7, v);
        return Array.from({ length: C + 1 }, (_, i) => {
          const u = i / C - 0.5;
          return [-u * 2 * w, y, mz - 0.25 - fill * Math.cos(u * Math.PI) * Math.sin(Math.PI * (0.12 + v * 0.8))] as V3;
        });
      }),
      { twoSided: true, tint: (j, i) => (i % 2 ? 1 : 0.965) - 0.05 * (j % 2) },
    );
  m.sway(0).color('#7a5233').mat('wood');
  for (const [y, w] of [
    [1.65, 2.05],
    [8.75, 2.95],
  ] as const)
    m.push()
      .move(0, y, mz - 0.22)
      .rotZ(Math.PI / 2)
      .move(0, -w, 0)
      .cyl(0.06, 0.045, w * 2, 7)
      .pop();
}
export function skiff(m: Mesher, L = 5) {
  const N = 14;
  m.color('#a9944f', 0.08)
    .mat('reed', 0.6)
    .loft(
      Array.from({ length: N + 1 }, (_, i) => {
        const t = i / N,
          w = 0.52 * Math.sin(Math.PI * (0.05 + 0.9 * t)) ** 0.6,
          u = Math.abs(t - 0.5) * 2,
          y = 0.02 + 0.95 * u ** 3.4,
          th = 0.24 * (1 - 0.6 * u * u),
          z = (t - 0.5) * L;
        return [
          [-w, y + th * 0.6, z],
          [-w * 0.9, y - th * 0.5, z],
          [0, y - th, z],
          [w * 0.9, y - th * 0.5, z],
          [w, y + th * 0.6, z],
          [w * 0.5, y + th * 0.35, z],
          [-w * 0.5, y + th * 0.35, z],
        ] as V3[];
      }),
      { closeU: true, capStart: true, capEnd: true },
    );
  m.color('#8a7238').mat('rope');
  for (const t of [0.15, 0.3, 0.5, 0.7, 0.85]) {
    const w = 0.54 * Math.sin(Math.PI * (0.05 + 0.9 * t)) ** 0.6,
      u = Math.abs(t - 0.5) * 2,
      y = 0.02 + 0.95 * u ** 3.4,
      th = 0.26 * (1 - 0.6 * u * u),
      z = (t - 0.5) * L;
    m.tube(
      [
        [-w, y + th * 0.6, z],
        [-w * 0.9, y - th * 0.5, z],
        [0, y - th, z],
        [w * 0.9, y - th * 0.5, z],
        [w, y + th * 0.6, z],
      ],
      0.022,
      5,
      false,
    );
  }
}

/* ---------- animaux ---------- */
export function donkey(m: Mesher, load = true, r: Rng = rng(3)) {
  const c = '#8d7f73';
  const E = (x: number, y: number, z: number, a: number, b: number, k: number, rx = 0) =>
    m.push().move(x, y, z).rotX(rx).ball(a, b, k, 11, 8).pop();
  m.color(c, 0.03).mat('flat');
  E(0, 0.86, 0, 0.2, 0.23, 0.5);
  E(0, 0.93, 0.36, 0.165, 0.22, 0.2);
  m.tube(
    [
      [0, 0.98, 0.42],
      [0, 1.16, 0.62],
      [0, 1.3, 0.72],
    ],
    [0.14, 0.1, 0.09],
    9,
  );
  m.push().move(0, 1.28, 0.8).rotX(0.85).ball(0.082, 0.21, 0.09, 10, 8).pop();
  m.color('#ddd2c4').push().move(0, 1.17, 0.94).rotX(0.85).ball(0.063, 0.08, 0.062, 9, 6).pop();
  m.color(c);
  for (const s of [-1, 1]) {
    m.push()
      .move(s * 0.07, 1.42, 0.7)
      .rotZ(-s * 0.35)
      .rotX(-0.25)
      .ball(0.028, 0.15, 0.018, 7, 6)
      .pop();
    for (const z of [0.36, -0.36]) {
      m.color(c).tube(
        [
          [s * 0.11, 0.8, z],
          [s * 0.115, 0.42, z + (z < 0 ? -0.05 : 0.01)],
          [s * 0.115, 0.09, z],
        ],
        [0.075, 0.042, 0.032],
        7,
      );
      m.color('#2d2522')
        .push()
        .move(s * 0.115, 0, z + 0.01)
        .cyl(0.045, 0.036, 0.09, 7)
        .pop();
    }
    m.color('#14100e')
      .push()
      .move(s * 0.07, 1.33, 0.79)
      .ball(0.014, 0.018, 0.014, 6, 5)
      .pop();
  }
  m.color('#4a3f38')
    .mat('flat')
    .tube(
      [
        [0, 1.36, 0.66],
        [0, 1.24, 0.54],
        [0, 1.08, 0.36],
      ],
      [0.03, 0.038, 0.03],
      6,
    )
    .tube(
      [
        [0, 0.98, -0.46],
        [0, 0.75, -0.56],
        [0, 0.45, -0.55],
      ],
      [0.03, 0.02, 0.035],
      6,
    );
  if (load) {
    m.color('#b9573a')
      .mat('cloth')
      .push()
      .move(0, 0.86, -0.02)
      .rotX(Math.PI / 2)
      .move(0, -0.28, 0)
      .lathe(
        [
          [0.235, 0],
          [0.24, 0.56],
        ],
        14,
      )
      .pop();
    for (const s of [-1, 1])
      m.push()
        .move(s * 0.33, 0.68, -0.02)
        .scale(1, 1, 1.15)
        .call(() => basket(m, 0.2, 0.36, '#d8b46a', r))
        .pop();
  }
}
export function goat(m: Mesher, col = '#cbb79a') {
  m.color(col, 0.04).mat('flat').push().move(0, 0.55, 0).ball(0.13, 0.15, 0.32, 10, 7).pop();
  m.tube(
    [
      [0, 0.6, 0.24],
      [0, 0.76, 0.36],
      [0, 0.82, 0.42],
    ],
    [0.09, 0.06, 0.055],
    8,
  );
  m.push().move(0, 0.8, 0.48).rotX(1.0).ball(0.05, 0.11, 0.055, 9, 7).pop();
  for (const s of [-1, 1]) {
    m.color('#6f5a42').tube(
      [
        [s * 0.03, 0.88, 0.42],
        [s * 0.05, 1.0, 0.36],
        [s * 0.08, 1.04, 0.26],
      ],
      [0.016, 0.012, 0.004],
      6,
    );
    m.color(col)
      .push()
      .move(s * 0.07, 0.82, 0.4)
      .rotZ(-s * 1.2)
      .ball(0.014, 0.055, 0.02, 6, 5)
      .pop();
    for (const z of [0.2, -0.22])
      m.tube(
        [
          [s * 0.075, 0.5, z],
          [s * 0.078, 0.26, z],
          [s * 0.078, 0.0, z],
        ],
        [0.045, 0.022, 0.02],
        6,
      );
  }
  m.push().move(0, 0.64, -0.32).rotX(-0.7).ball(0.03, 0.06, 0.025, 6, 5).pop();
}
