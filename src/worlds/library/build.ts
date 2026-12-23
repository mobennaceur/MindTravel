/* La bibliothèque : une rotonde, huit portes, chacune bâtie dans la matière de sa civilisation. Lieu imaginaire. */
import { BoxGeometry, BufferAttribute, Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { Mesher, type Layer, type V3 } from '../../engine/geo/mesher.ts';
import { lerp, rng, smooth } from '../../engine/core/math.ts';
import { Space } from '../../engine/world/collide.ts';
import { worldMat } from '../../engine/gfx/materials.ts';

export const RAD_IN = 12.4,
  DOORS = ['egypte', 'grece', 'rome', 'bagdad', 'afrique', 'japon', 'science', 'industrie'] as const;
export const doorAngle = (i: number) => [0, 1, -1, 2, -2, 3, -3, 4][i]! * (Math.PI / 4);
/** Angle 0 = nord (-z). */
export const polar = (a: number, r: number) => ({ x: Math.sin(a) * r, z: -Math.cos(a) * r });
const TAU = Math.PI * 2;

function frame(m: Mesher, id: string) {
  // cadre de porte, ouverture 1,9 x 3,2, face vers +z (le centre de la salle)
  const w = 0.95,
    h = 3.2;
  m.ao(0.95);
  switch (id) {
    case 'egypte':
      m.color('#e2cda3', 0.05).mat('stone');
      for (const s of [-1, 1])
        m.push()
          .move(s * (w + 0.42), 0, 0)
          .box(0.84, h + 0.1, 0.9, { bevel: 0.03, taper: 0.06, sub: 0.6 })
          .pop();
      m.push().move(0, h, 0).box(3.7, 0.62, 0.92, { bevel: 0.03, sub: 0.6 }).pop();
      m.loft(
        [
          [0, 0.46],
          [0.16, 0.5],
          [0.34, 0.6],
          [0.5, 0.78],
          [0.56, 0.86],
          [0.7, 0.86],
        ].map(
          ([y, d]) =>
            [
              [-1.86 - (d! - 0.46), h + 0.62 + y!, d!],
              [1.86 + (d! - 0.46), h + 0.62 + y!, d!],
            ] as V3[],
        ),
      );
      m.push()
        .move(0, h + 0.62, -0.3)
        .box(4.4, 0.7, 0.9)
        .pop();
      m.color('#c8472e')
        .mat('flat')
        .push()
        .move(0, h + 0.31, 0.47)
        .rotX(Math.PI / 2)
        .cyl(0.2, 0.2, 0.05, 22)
        .pop();
      for (const s of [-1, 1]) {
        m.color('#2f7f86')
          .push()
          .move(s * 0.34, h + 0.27, 0.465)
          .box(0.34, 0.055, 0.03)
          .pop();
        m.color('#d9a441')
          .push()
          .move(s * 0.72, h + 0.285, 0.465)
          .box(0.38, 0.035, 0.03)
          .pop();
      }
      break;
    case 'grece':
      m.color('#eceae2', 0.03).mat('marble');
      for (const s of [-1, 1]) {
        const x = s * (w + 0.36);
        m.push().move(x, 0, 0.1).box(0.78, 0.16, 0.78, { bevel: 0.02 }).pop();
        const R: V3[][] = Array.from({ length: 6 }, (_, j) =>
          Array.from({ length: 32 }, (_, i) => {
            const a = -(i / 32) * TAU,
              r = lerp(0.31, 0.255, j / 5) * (i % 2 ? 0.93 : 1);
            return [x + Math.cos(a) * r, 0.16 + (j / 5) * (h - 0.5), 0.1 + Math.sin(a) * r];
          }),
        );
        m.loft(R, { closeU: true });
        m.push()
          .move(x, h - 0.34, 0.1)
          .lathe(
            [
              [0.26, 0],
              [0.38, 0.14],
              [0.4, 0.18],
            ],
            18,
            { capTop: true },
          )
          .pop()
          .push()
          .move(x, h - 0.16, 0.1)
          .box(0.86, 0.16, 0.86, { bevel: 0.02 })
          .pop();
      }
      m.push().move(0, h, 0.05).box(3.6, 0.5, 0.86, { bevel: 0.02, sub: 0.8 }).pop();
      m.color('#3b5b9c').mat('flat');
      for (let i = -4; i <= 4; i++)
        m.push()
          .move(i * 0.38, h + 0.12, 0.485)
          .box(0.13, 0.26, 0.03)
          .pop();
      m.color('#eceae2')
        .mat('marble')
        .flat3([-1.95, h + 0.5, 0.5], [1.95, h + 0.5, 0.5], [0, h + 1.3, 0.5]);
      for (const s of [-1, 1])
        m.push()
          .move(s * 0.98, h + 0.88, 0.1)
          .rotZ(-s * 0.386)
          .box(2.18, 0.14, 0.95, { bevel: 0.02 })
          .pop();
      m.push()
        .move(0, h + 0.44, 0.1)
        .box(4.0, 0.12, 0.98, { bevel: 0.02 })
        .pop();
      break;
    case 'rome':
      for (const s of [-1, 1])
        m.color('#b0573a', 0.06)
          .mat('brick', 0.8)
          .push()
          .move(s * (w + 0.42), 0, 0)
          .box(0.84, h - 0.7, 0.86, { bevel: 0.02, sub: 0.7 })
          .pop();
      for (let i = 0; i < 13; i++) {
        const a0 = Math.PI * (i / 13),
          a1 = Math.PI * ((i + 1) / 13),
          P = (a: number, r: number, z: number): V3 => [Math.cos(a) * r, h - 0.7 + Math.sin(a) * r, z];
        m.color(i % 2 ? '#c9b18a' : '#b5613f', 0.05).mat(i % 2 ? 'stone' : 'brick', 0.6);
        m.quad(P(a0, w, 0.44), P(a0, 1.8, 0.44), P(a1, 1.8, 0.44), P(a1, w, 0.44));
        m.quad(P(a1, w, 0.44), P(a1, w, -0.4), P(a0, w, -0.4), P(a0, w, 0.44));
        m.quad(P(a0, 1.8, 0.44), P(a0, 1.8, -0.4), P(a1, 1.8, -0.4), P(a1, 1.8, 0.44));
      }
      m.color('#d8c39c')
        .mat('stone')
        .push()
        .move(0, h + 0.2, 0.05)
        .box(0.42, 1.0, 1.0, { bevel: 0.03 })
        .pop();
      break;
    case 'bagdad': {
      const P = (t: number, r: number): [number, number] => {
        const s = t < 0.5 ? -1 : 1,
          u = t < 0.5 ? t * 2 : 2 - t * 2,
          x = -s * -1 * r * Math.cos((u * Math.PI) / 2) ** 0.8,
          y = h - 1.15 + (r / 0.95) * 1.35 * Math.sin((u * Math.PI) / 2) ** 0.86;
        return [x, y];
      };
      for (const s of [-1, 1]) {
        m.color('#1f8f97', 0.1)
          .mat('metal')
          .push()
          .move(s * (w + 0.42), 0, 0)
          .box(0.84, h - 1.15, 0.86, { bevel: 0.02, sub: 0.4 })
          .pop();
      }
      for (let i = 0; i < 22; i++) {
        const a = P(i / 22, 0.95),
          b = P((i + 1) / 22, 0.95),
          c = P((i + 1) / 22, 1.42),
          d = P(i / 22, 1.42);
        m.color(['#1f8f97', '#e8d9b0', '#2456a0'][i % 3]!, 0.06)
          .mat('metal')
          .quad([a[0], a[1], 0.45], [b[0], b[1], 0.45], [c[0], c[1], 0.45], [d[0], d[1], 0.45])
          .quad([d[0], d[1], 0.45], [c[0], c[1], 0.45], [b[0], b[1], 0.45], [a[0], a[1], 0.45]);
      }
      m.color('#2456a0', 0.05)
        .mat('metal')
        .push()
        .move(0, h - 1.15, -0.02)
        .box(3.56, 2.0, 0.82, { sub: 0.5 })
        .pop();
      m.color('#e8d9b0')
        .push()
        .move(0, h + 0.85, 0.02)
        .box(3.7, 0.16, 0.95, { bevel: 0.02 })
        .pop();
      break;
    }
    case 'afrique':
      m.color('#b9814f', 0.04).mat('plaster');
      for (const s of [-1, 1])
        m.push()
          .move(s * (w + 0.46), 0, 0)
          .box(0.92, h + 1.1, 0.95, { bevel: 0.16, taper: 0.16, sub: 0.5 })
          .pop();
      m.push().move(0, h, 0).box(2.5, 0.95, 0.85, { bevel: 0.12, sub: 0.5 }).pop();
      for (const s of [-1, 0, 1])
        m.push()
          .move(s * 1.32, h + 0.9, 0)
          .lathe(
            [
              [0.26, 0],
              [0.2, 0.35],
              [0.05, 0.72],
            ],
            10,
          )
          .pop();
      m.color('#5d3f28', 0.1).mat('wood');
      for (const y of [1.2, 2.3, 3.4])
        for (const s of [-1, 1])
          for (const k of [-0.22, 0.2])
            m.push()
              .move(s * (w + 0.46) + k, y, 0.3)
              .rotX(Math.PI / 2)
              .cyl(0.045, 0.04, 0.55, 7)
              .pop();
      break;
    case 'japon':
      m.color('#4b2f22', 0.06).mat('wood');
      for (const s of [-1, 1])
        m.push()
          .move(s * (w + 0.22), 0, 0)
          .box(0.36, h + 0.3, 0.4, { bevel: 0.02, sub: 0.8 })
          .pop();
      m.push()
        .move(0, h + 0.1, 0)
        .box(3.4, 0.34, 0.5, { bevel: 0.02 })
        .pop();
      m.loft(
        [
          [-2.3, 0.36],
          [-1.4, 0.12],
          [0, 0.04],
          [1.4, 0.12],
          [2.3, 0.36],
        ].map(
          ([x, y]) =>
            [
              [x!, h + 0.62 + y!, 0.75],
              [x!, h + 0.78 + y!, 0.75],
              [x!, h + 0.95 + y!, 0],
              [x!, h + 0.78 + y!, -0.6],
              [x!, h + 0.62 + y!, -0.6],
            ] as V3[],
        ),
        { closeU: true, capStart: true, capEnd: true },
      );
      m.color('#e9e2cf').mat('cloth', 3);
      for (const s of [-1, 1])
        m.push()
          .move(s * (w + 0.78), 0.2, 0)
          .box(0.72, h - 0.3, 0.06)
          .pop();
      m.color('#3a241a').mat('wood');
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          m.push()
            .move(s * (w + 0.44 + i * 0.22), 0.2, 0.04)
            .box(0.03, h - 0.3, 0.04)
            .pop();
        for (let j = 0; j < 7; j++)
          m.push()
            .move(s * (w + 0.78), 0.3 + j * 0.44, 0.04)
            .box(0.72, 0.03, 0.04)
            .pop();
      }
      break;
    case 'science':
      m.color('#6b4326', 0.05).mat('polish');
      for (const s of [-1, 1])
        m.push()
          .move(s * (w + 0.36), 0, 0)
          .box(0.7, h + 0.2, 0.72, { bevel: 0.05, sub: 0.8 })
          .pop();
      m.push().move(0, h, 0).box(3.4, 0.55, 0.76, { bevel: 0.05, sub: 0.8 }).pop();
      m.color('#d6a548').mat('metal');
      for (const [r, t] of [
        [0.72, 0.035],
        [0.56, 0.025],
        [0.4, 0.02],
      ] as const)
        m.push()
          .move(0, h + 1.15, 0.1)
          .rotX(Math.PI / 2 - 0.3 - r)
          .tube(
            Array.from({ length: 33 }, (_, i) => {
              const a = (i / 32) * TAU;
              return [Math.cos(a) * r, 0, Math.sin(a) * r] as V3;
            }),
            t,
            7,
            false,
          )
          .pop();
      m.push()
        .move(0, h + 1.15, 0.1)
        .ball(0.16, 0.16, 0.16, 14, 10)
        .pop();
      m.push()
        .move(0, h + 0.5, 0.1)
        .cyl(0.06, 0.03, 0.24, 9)
        .pop();
      for (const s of [-1, 1])
        m.push()
          .move(s * (w + 0.36), 0.3, 0.37)
          .box(0.4, h - 0.5, 0.03, { bevel: 0.01 })
          .pop();
      break;
    default:
      m.color('#4c525c', 0.05).mat('metal');
      for (const s of [-1, 1])
        m.push()
          .move(s * (w + 0.4), 0, 0)
          .box(0.78, h + 0.3, 0.8, { bevel: 0.03, sub: 0.8 })
          .pop();
      m.push().move(0, h, 0).box(3.5, 0.7, 0.84, { bevel: 0.03, sub: 0.8 }).pop();
      m.color('#7c8390');
      for (const s of [-1, 1])
        for (let j = 0; j < 7; j++)
          for (const k of [-0.28, 0.28])
            m.push()
              .move(s * (w + 0.4) + k, 0.25 + j * 0.5, 0.4)
              .ball(0.045, 0.045, 0.035, 7, 5)
              .pop();
      m.color('#a8683a');
      {
        const R = 0.62,
          n = 14;
        m.push()
          .move(0, h + 1.2, 0.1)
          .rotX(Math.PI / 2);
        m.loft(
          [-0.09, 0.09].map((y) =>
            Array.from({ length: n * 4 }, (_, i) => {
              const a = -(i / (n * 4)) * TAU,
                r = R * (i % 4 < 2 ? 1 : 0.84);
              return [Math.cos(a) * r, y, Math.sin(a) * r] as V3;
            }),
          ),
          { closeU: true, capStart: true, capEnd: true },
        );
        m.color('#d2965e').move(0, 0.1, 0).cyl(0.2, 0.2, 0.06, 16);
        m.pop();
      }
  }
  m.ao(1);
}
/** Vantail fermé, terni, avec un filet de lumière au centre. */
function leaf(m: Mesher, id: string) {
  const c: Record<string, string> = {
    egypte: '#6b5236',
    grece: '#8b8f98',
    rome: '#5b3a2a',
    bagdad: '#2b4a63',
    afrique: '#5b3d26',
    japon: '#3b2a22',
    science: '#4a3322',
    industrie: '#3b4049',
  };
  for (const s of [-1, 1]) {
    m.color(c[id]!, 0.05)
      .mat(id === 'industrie' || id === 'bagdad' ? 'metal' : 'wood')
      .ao(0.7)
      .push()
      .move(s * 0.48, 0.02, -0.12)
      .box(0.93, 3.2, 0.12, { bevel: 0.03, sub: 0.7 })
      .pop();
    for (const y of [0.55, 1.6, 2.65])
      m.color('#2a2f45')
        .mat('metal')
        .push()
        .move(s * 0.48, y, -0.05)
        .box(0.86, 0.08, 0.04, { bevel: 0.01 })
        .pop();
  }
  m.ao(1);
}

export function buildLibrary() {
  const m = new Mesher(),
    S = new Space(),
    R = rng(77),
    N = 64;
  S.inside = (x, z) => Math.hypot(x, z) < RAD_IN - 0.95;
  /* sol : rose des vents incrustée */
  /* toutes les couronnes ont le même découpage, en 192 pas : leurs bords coïncident, sans jour entre elles */
  const vein = rng(31),
    ring = (r0: number, r1: number, n: number, col: (i: number) => string, mat: Layer = 'marble') => {
      const k = 192 / n,
        J = Math.max(1, Math.round((r1 - r0) / 1.4));
      for (let i = 0; i < n; i++) {
        const u = vein() * 3,
          v = vein() * 3,
          P = Array.from({ length: J + 1 }, (_, j) =>
            Array.from({ length: k + 1 }, (_, q) => {
              const a = ((i + q / k) / n) * TAU,
                r = r0 + ((r1 - r0) * j) / J;
              return [Math.sin(a) * r, 0, -Math.cos(a) * r] as V3;
            }),
          );
        m.color(col(i), 0.05)
          .mat(mat)
          .ao(r1 > 11 ? 0.72 : 1)
          .loft(P, { uv: (j, q) => [P[j]![q]![0] + u, P[j]![q]![2] + v] });
      }
    };
  ring(0.01, 2.6, 32, () => '#26335f');
  ring(2.6, 2.8, 64, () => '#d6a548', 'metal');
  ring(2.8, 6.4, 32, (i) => ((i + 1) % 4 < 2 ? '#d9d3c4' : '#2f3d6b'));
  ring(6.4, 6.55, 64, () => '#d6a548', 'metal');
  ring(6.55, 9.6, 48, (i) => (i % 2 ? '#c9c2b2' : '#d8d2c3'));
  ring(9.6, 9.8, 64, () => '#d6a548', 'metal');
  ring(9.8, 13.6, 64, () => '#28345c');
  /* portes et murs de livres */
  const books: {
      x: number;
      y: number;
      z: number;
      ry: number;
      w: number;
      h: number;
      d: number;
      c: string;
      near: number;
    }[] = [],
    BC = ['#7a2f2a', '#2f4a7a', '#8a6a2f', '#3f5f45', '#5a3a63', '#a3763f', '#2c3350', '#6b3a22', '#c0a678', '#40606b'];
  for (let i = 0; i < 8; i++) {
    const a = doorAngle(i),
      p = polar(a, RAD_IN + 0.25);
    m.at(p.x, 0, p.z, -a, () => {
      frame(m, DOORS[i]!);
      if (i > 0) leaf(m, DOORS[i]!);
      m.color('#1a2350').mat('flat').ao(0.4).push().move(0, 0, -0.5).box(3.6, 3.6, 0.1).pop();
      m.ao(1);
    });
    S.box(p.x, p.z, 2, 0.5, -a, -1, 5);
    const b = a + Math.PI / 8,
      q = polar(b, RAD_IN + 0.1),
      W = 4.3;
    S.box(q.x, q.z, W / 2 + 0.3, 0.55, -b, -1, 9);
    for (const [y0, H, dr] of [
      [0, 4.5, 0],
      [5.1, 3.9, 0.35],
    ] as const) {
      const pp = polar(b, RAD_IN + 0.1 + dr);
      m.at(pp.x, y0, pp.z, -b, () => {
        m.color('#5a3a24', 0.05).mat('polish');
        for (const s of [-1, 0, 1])
          m.push()
            .move(s * (W / 2), 0, 0)
            .box(0.17, H, 0.62, { bevel: 0.02, sub: 1.2 })
            .pop();
        m.color('#241a16').mat('flat').ao(0.35).push().move(0, 0, -0.26).box(W, H, 0.06, { sub: 1.5 }).pop();
        m.ao(1);
        const n = Math.floor(H / 0.44);
        for (let k = 0; k <= n; k++)
          m.color('#6b4629', 0.04)
            .mat('polish')
            .push()
            .move(0, k * 0.44, 0)
            .box(W, 0.045, 0.56, { sub: 1.4 })
            .pop();
        m.color('#7a5130')
          .push()
          .move(0, H - 0.05, 0.04)
          .box(W + 0.4, 0.2, 0.74, { bevel: 0.05 })
          .pop();
        for (let k = 0; k < n; k++)
          for (const s of [-1, 1]) {
            let x = s < 0 ? -W / 2 + 0.12 : 0.12;
            const end = x + W / 2 - 0.26;
            while (x < end) {
              if (R() < 0.05) {
                x += R.range(0.08, 0.3);
                continue;
              }
              const w = R.range(0.04, 0.095),
                h = R.range(0.25, 0.375),
                d = R.range(0.26, 0.38),
                c = Math.cos(-b),
                sn = Math.sin(-b),
                lx = x + w / 2,
                lz = 0.24 - d / 2;
              books.push({
                x: pp.x + lx * c + lz * sn,
                y: y0 + k * 0.44 + 0.045 + h / 2,
                z: pp.z - lx * sn + lz * c,
                ry: -b,
                w: w * 0.93,
                h,
                d,
                c: R.pick(BC),
                near: Math.abs(b) + (y0 ? 0.8 : 0) + R() * 1.1,
              });
              x += w;
            }
          }
      });
    }
  }
  /* galerie haute, colonnes, coupole */
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU,
      a1 = ((i + 1) / N) * TAU,
      P = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, -Math.cos(a) * r];
    m.color('#6b4629').mat('polish').ao(0.8);
    m.quad(P(a1, 11.3, 4.62), P(a0, 11.3, 4.62), P(a0, 11.3, 4.98), P(a1, 11.3, 4.98)).quad(
      P(a0, 11.3, 4.98),
      P(a0, 13.4, 4.98),
      P(a1, 13.4, 4.98),
      P(a1, 11.3, 4.98),
    );
    m.color('#3f2a1b')
      .ao(0.35)
      .quad(P(a0, 11.3, 4.62), P(a1, 11.3, 4.62), P(a1, 13.4, 4.62), P(a0, 13.4, 4.62));
    m.color('#d6a548')
      .mat('metal')
      .ao(1)
      .tube([P(a0, 11.36, 5.95), P(a1, 11.36, 5.95)], 0.03, 6, false);
    m.push()
      .move(...P(a0, 11.36, 4.98))
      .cyl(0.017, 0.017, 0.97, 5)
      .pop();
  }
  for (let i = 0; i < 16; i++) {
    const a = Math.floor(i / 2) * (Math.PI / 4) + (i % 2 ? 0.222 : -0.222),
      p = polar(a, 11.35);
    m.color('#cfc6b2', 0.03)
      .mat('marble')
      .push()
      .move(p.x, 0, p.z)
      .lathe(
        [
          [0.3, 0],
          [0.3, 0.14],
          [0.22, 0.22],
          [0.19, 0.5],
          [0.165, 4.1],
          [0.23, 4.35],
          [0.29, 4.5],
          [0.29, 4.62],
        ],
        16,
      )
      .pop();
    m.push()
      .move(p.x, 4.98, p.z)
      .lathe(
        [
          [0.17, 0],
          [0.13, 0.3],
          [0.12, 4.2],
          [0.2, 4.5],
        ],
        12,
      )
      .pop();
    S.disc(p.x, p.z, 0.3, -1, 5);
  }
  ring2(m, 9.4, 13.6, 9.5, 9.5, '#28345f');
  ring2(m, 9.4, 9.4, 9.5, 9.95, '#d6b262');
  /* table du monde */
  m.color('#5a3a24')
    .mat('polish')
    .lathe(
      [
        [1.0, 0],
        [1.05, 0.08],
        [0.5, 0.2],
        [0.34, 0.46],
        [0.5, 0.68],
        [1.32, 0.78],
        [1.36, 0.86],
        [1.3, 0.9],
      ],
      36,
    );
  m.color('#27406b').mat('flat').push().move(0, 0.885, 0).cyl(1.28, 1.28, 0.01, 40).pop();
  m.color('#d6a548')
    .mat('metal')
    .push()
    .move(0, 0.9, 0)
    .lathe(
      [
        [1.28, 0],
        [1.34, 0.02],
        [1.34, 0.06],
        [1.28, 0.07],
      ],
      40,
    )
    .pop();
  S.disc(0, 0, 1.38, -1, 1.2);
  /* pupitre du journal, établi du laboratoire */
  {
    const p = polar(-1.95, 8.6);
    m.at(p.x, 0, p.z, 1.95 + Math.PI * 0, () => {
      m.rotY(Math.PI);
      m.color('#5a3a24')
        .mat('polish')
        .lathe(
          [
            [0.36, 0],
            [0.34, 0.06],
            [0.08, 0.16],
            [0.07, 0.95],
            [0.12, 1.02],
          ],
          16,
        );
      m.push().move(0, 1.02, 0).rotX(0.42).box(0.78, 0.05, 0.56, { bevel: 0.015 });
      m.color('#e9e2cf')
        .mat('cloth', 3)
        .push()
        .move(-0.17, 0.05, 0)
        .box(0.32, 0.03, 0.44, { bevel: 0.01 })
        .pop()
        .push()
        .move(0.17, 0.05, 0)
        .box(0.32, 0.03, 0.44, { bevel: 0.01 })
        .pop();
      m.pop();
    });
    S.disc(p.x, p.z, 0.42, -1, 1.4);
  }
  {
    const p = polar(1.95, 8.5);
    m.at(p.x, 0, p.z, -1.95, () => {
      m.color('#6b4629').mat('polish');
      m.push().move(0, 0.8, 0).box(2.1, 0.09, 0.9, { bevel: 0.02, sub: 0.6 }).pop();
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          m.push()
            .move(sx * 0.95, 0, sz * 0.36)
            .cyl(0.05, 0.05, 0.8, 8)
            .pop();
      m.color('#d8bd90').mat('sand', 0.4).push().move(-0.45, 0.89, 0).box(0.9, 0.07, 0.5, { bevel: 0.01 }).pop();
      m.color('#7a5233').mat('wood').push().move(-0.3, 0.96, 0).box(0.34, 0.05, 0.2).pop();
      m.color('#efe7d6').mat('stone').push().move(-0.3, 1.01, 0).box(0.24, 0.18, 0.16, { bevel: 0.01 }).pop();
      m.color('#d6a548').mat('metal').push().move(0.55, 0.89, 0).cyl(0.05, 0.02, 0.4, 9).pop();
      m.push()
        .move(0.55, 1.29, 0)
        .rotZ(Math.PI / 2)
        .move(0, -0.4, 0)
        .cyl(0.012, 0.012, 0.8, 7)
        .pop();
      for (const s of [-1, 1])
        m.push()
          .move(0.55 + s * 0.38, 1.02, 0)
          .lathe(
            [
              [0.02, 0],
              [0.11, 0.02],
              [0.13, 0.06],
            ],
            14,
          )
          .pop();
    });
    S.box(p.x, p.z, 1.05, 0.45, -1.95, -1, 1.4);
  }
  /* cadran solaire : la frise du temps */
  {
    const p = polar(Math.PI / 2, 8.6);
    m.at(p.x, 0, p.z, -Math.PI / 2, () => {
      m.color('#cfc6b2', 0.03)
        .mat('marble')
        .lathe(
          [
            [0.4, 0],
            [0.4, 0.1],
            [0.28, 0.16],
            [0.16, 0.3],
            [0.13, 0.84],
            [0.22, 0.94],
            [0.26, 1.0],
          ],
          20,
        );
      m.push().move(0, 1.0, 0.02).rotX(0.42);
      m.lathe(
        [
          [0.3, -0.02],
          [0.5, 0],
          [0.52, 0.03],
          [0.5, 0.07],
          [0.01, 0.07],
        ],
        36,
        { capBottom: true },
      );
      m.color('#d6a548').mat('metal').push().move(0, 0.071, 0);
      m.lathe(
        [
          [0.4, 0],
          [0.4, 0.014],
          [0.46, 0.014],
          [0.46, 0],
        ].reverse() as [number, number][],
        44,
      );
      for (let i = -4; i <= 4; i++)
        m.push()
          .rotY(i * 0.36)
          .move(0, 0, 0.33)
          .box(i ? 0.014 : 0.024, 0.014, 0.1)
          .pop();
      const G: V3[] = [
        [0, 0, 0.2],
        [0, 0, -0.26],
        [0, 0.34, -0.26],
      ];
      m.loft(
        [-0.011, 0.011].map((x) => G.map(([, y, z]) => [x, y, z] as V3)),
        { closeU: true, capStart: true, capEnd: true },
      );
      m.pop().pop();
    });
    S.disc(p.x, p.z, 0.48, -1, 1.5);
  }
  /* socles du musée */
  const plinths: { x: number; y: number; z: number; ry: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const k = i % 8,
      out = i < 8,
      a = (k + 0.5) * (Math.PI / 4) + (out ? 0.17 : -0.17),
      p = polar(a, 7.5);
    if (Math.abs(Math.abs(a > Math.PI ? a - TAU : a) - 1.95) < 0.42) continue;
    m.color('#cfc6b2', 0.03)
      .mat('marble')
      .push()
      .move(p.x, 0, p.z)
      .rotY(-a)
      .box(0.6, 0.12, 0.6, { bevel: 0.02 })
      .move(0, 0.12, 0)
      .box(0.46, 0.8, 0.46, { bevel: 0.015, sub: 0.4 })
      .move(0, 0.8, 0)
      .box(0.58, 0.08, 0.58, { bevel: 0.02 })
      .pop();
    S.disc(p.x, p.z, 0.4, -1, 1.5);
    plinths.push({ x: p.x, y: 1.0, z: p.z, ry: -a });
  }
  const g = new Group(),
    mat = worldMat(),
    me = new Mesh(m.build(), mat);
  me.castShadow = me.receiveShadow = true;
  g.add(me);
  /* livres : une seule boîte, des milliers de copies ; les rayons se remplissent avec les découvertes */
  books.sort((a, b) => b.near - a.near);
  const bg = new BoxGeometry(1, 1, 1),
    nv = bg.getAttribute('position').count,
    tone = new Uint8Array(nv * 4).fill(255),
    ax = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    ax[i * 4] = 205;
    ax[i * 4 + 1] = 11;
  }
  bg.setAttribute('tone', new BufferAttribute(tone, 4, true));
  bg.setAttribute('ax', new BufferAttribute(ax, 4));
  const im = new InstancedMesh(bg, mat, books.length),
    M = new Matrix4(),
    Q = new Quaternion(),
    up = new Vector3(0, 1, 0),
    v = new Vector3(),
    s = new Vector3(),
    c = new Color();
  books.forEach((b, i) => {
    im.setMatrixAt(i, M.compose(v.set(b.x, b.y, b.z), Q.setFromAxisAngle(up, b.ry), s.set(b.w, b.h, b.d)));
    const k = R.range(0.75, 1.15);
    c.set(b.c);
    const o = { r: 0, g: 0, b: 0 };
    c.getRGB(o, 'srgb');
    im.setColorAt(i, c.setRGB(Math.min(1, o.r * k), Math.min(1, o.g * k), Math.min(1, o.b * k)));
  });
  im.computeBoundingSphere();
  im.receiveShadow = true;
  g.add(im);
  void smooth;
  return { group: g, space: S, books: im, total: books.length, plinths };
}
function ring2(m: Mesher, r0: number, r1: number, y0: number, y1: number, col: string) {
  for (let i = 0; i < 64; i++) {
    const a0 = (i / 64) * TAU,
      a1 = ((i + 1) / 64) * TAU,
      P = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, -Math.cos(a) * r];
    m.color(col)
      .mat('polish')
      .ao(0.8)
      .quad(P(a0, r1, y1), P(a0, r0, y0), P(a1, r0, y0), P(a1, r1, y1))
      .quad(P(a1, r1, y1), P(a1, r0, y0), P(a0, r0, y0), P(a0, r1, y1));
  }
  m.ao(1);
}
