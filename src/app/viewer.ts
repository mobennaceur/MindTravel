/* Vitrine : montre un objet en 3D, qu'on tourne au doigt. Sert aussi aux vignettes du musée. */
import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { Engine, Stage } from '../engine/core/engine.ts';
import { clamp, damp, rng } from '../engine/core/math.ts';
import { Mesher, type V3 } from '../engine/geo/mesher.ts';
import { U, worldMat } from '../engine/gfx/materials.ts';
import * as E from '../worlds/egypt/props.ts';
import { decal, markCanvas, papyrusCanvas, signFont, texture } from '../worlds/egypt/signs.ts';

const TAU = Math.PI * 2;
let shared: ReturnType<typeof worldMat> | null = null;
export const stdMat = () => (shared ??= worldMat());
const make = (fn: (m: Mesher) => void) => {
  const m = new Mesher();
  fn(m);
  const k = new Mesh(m.build(), stdMat());
  k.castShadow = k.receiveShadow = true;
  return k;
};
export function camel(m: Mesher) {
  const c = '#c39a63';
  m.color(c, 0.03).mat('flat').push().move(0, 1.32, 0).ball(0.33, 0.36, 0.78, 14, 10).pop();
  m.push().move(0, 1.72, -0.02).ball(0.2, 0.34, 0.34, 12, 9).pop();
  m.tube(
    [
      [0, 1.3, 0.66],
      [0, 1.22, 0.98],
      [0, 1.52, 1.26],
      [0, 1.95, 1.34],
      [0, 2.08, 1.42],
    ],
    [0.21, 0.16, 0.115, 0.095, 0.1],
    10,
  );
  m.push().move(0, 2.08, 1.55).rotX(1.32).ball(0.1, 0.22, 0.105, 10, 8).pop();
  m.color('#a57c48').push().move(0, 2.02, 1.72).ball(0.075, 0.062, 0.07, 9, 6).pop();
  for (const s of [-1, 1]) {
    m.color(c)
      .push()
      .move(s * 0.085, 2.2, 1.44)
      .rotZ(-s * 0.5)
      .ball(0.02, 0.055, 0.03, 6, 5)
      .pop();
    m.color('#17100c')
      .push()
      .move(s * 0.088, 2.13, 1.58)
      .ball(0.016, 0.016, 0.02, 6, 5)
      .pop();
    for (const z of [0.52, -0.5]) {
      m.color(c).tube(
        [
          [s * 0.17, 1.2, z],
          [s * 0.17, 0.66, z + (z < 0 ? -0.08 : 0.02)],
          [s * 0.17, 0.1, z],
        ],
        [0.13, 0.068, 0.05],
        8,
      );
      m.color('#8a683c')
        .push()
        .move(s * 0.17, 0, z + 0.03)
        .ball(0.085, 0.075, 0.11, 8, 6)
        .pop();
    }
  }
  m.color(c).tube(
    [
      [0, 1.4, -0.74],
      [0, 1.1, -0.86],
      [0, 0.84, -0.84],
    ],
    [0.045, 0.026, 0.045],
    6,
  );
  m.color('#8e2f3c').mat('cloth').push().move(0, 1.5, -0.02).ball(0.37, 0.2, 0.42, 14, 8).pop();
  m.color('#d9a441')
    .push()
    .move(0, 1.34, -0.02)
    .lathe(
      [
        [0.36, 0],
        [0.385, 0.03],
        [0.36, 0.06],
      ],
      16,
    )
    .pop();
}
/** Pièce d'or frappée d'une chouette, à la manière d'Athènes : c'est ce que copient les premières monnaies d'Égypte. */
export function coin(m: Mesher, r = 0.5) {
  const h = r * 0.17,
    /* relief : x vers la droite, y vers le haut de la pièce, e l'épaisseur au-dessus du champ */
    bump = (x: number, y: number, rx: number, ry: number, e: number, a = 0, seg = 14) =>
      m
        .push()
        .move(x * r, h * 0.86, -y * r)
        .rotY(a)
        .ball(rx * r, e * r, ry * r, seg, 7)
        .pop();
  m.color('#d9a336')
    .mat('metal', 5)
    .push()
    .rotX(Math.PI / 2)
    .scale(1, 1, 0.96)
    .lathe(
      [
        [0.001, 0],
        [r * 0.93, 0],
        [r * 0.99, h * 0.22],
        [r, h * 0.6],
        [r * 0.96, h * 0.95],
        [r * 0.9, h],
        [r * 0.84, h * 0.86],
        [0.001, h * 0.86],
      ],
      44,
    );
  m.color('#deaa3f');
  bump(0.08, -0.12, 0.27, 0.44, 0.075, -0.2, 20);
  bump(0.02, 0.34, 0.27, 0.23, 0.085, 0, 20);
  m.color('#c58a26');
  bump(0.2, -0.16, 0.12, 0.38, 0.095, -0.26, 16);
  for (const x of [-0.09, 0.13]) {
    m.color('#edc05a');
    bump(x, 0.37, 0.1, 0.1, 0.105, 0, 16);
    m.color('#7a4d10');
    bump(x, 0.37, 0.045, 0.045, 0.118, 0, 10);
  }
  m.color('#edc05a');
  bump(0.02, 0.25, 0.028, 0.075, 0.125, 0, 8);
  m.color('#deaa3f');
  for (const x of [-0.04, 0.12]) {
    bump(x, -0.6, 0.04, 0.12, 0.07, 0, 8);
    bump(x - 0.03, -0.71, 0.09, 0.032, 0.06, 0, 8);
  }
  /* rameau d'olivier */
  bump(-0.52, 0.34, 0.02, 0.26, 0.045, -0.5, 8);
  for (const [x, y, a] of [
    [-0.6, 0.5, 0.5],
    [-0.42, 0.46, -1.1],
    [-0.6, 0.3, 0.9],
  ] as const)
    bump(x, y, 0.042, 0.13, 0.05, a, 10);
  m.pop();
}
export function wheel(m: Mesher, R = 0.5) {
  m.color('#8a5a34')
    .mat('wood')
    .push()
    .rotX(Math.PI / 2);
  const ring = (r: number, t: number, w: number, c: string) => {
    m.color(c);
    m.loft(
      Array.from({ length: 37 }, (_, i) => {
        const a = (i / 36) * TAU;
        return [
          [Math.cos(a) * (r - t), -w, Math.sin(a) * (r - t)],
          [Math.cos(a) * r, -w, Math.sin(a) * r],
          [Math.cos(a) * r, w, Math.sin(a) * r],
          [Math.cos(a) * (r - t), w, Math.sin(a) * (r - t)],
        ] as V3[];
      }),
      { closeU: true },
    );
    m.loft(
      Array.from({ length: 37 }, (_, i) => {
        const a = -(i / 36) * TAU;
        return [
          [Math.cos(a) * (r - t), -w, Math.sin(a) * (r - t)],
          [Math.cos(a) * r, -w, Math.sin(a) * r],
          [Math.cos(a) * r, w, Math.sin(a) * r],
          [Math.cos(a) * (r - t), w, Math.sin(a) * (r - t)],
        ] as V3[];
      }),
      { closeU: true },
    );
  };
  ring(R, R * 0.13, R * 0.07, '#7d4f2b');
  m.color('#a9703f').lathe(
    [
      [R * 0.05, -R * 0.24],
      [R * 0.13, -R * 0.2],
      [R * 0.17, 0],
      [R * 0.13, R * 0.2],
      [R * 0.05, R * 0.24],
    ],
    14,
    { capTop: true, capBottom: true },
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    m.color('#c08a52').tube(
      [
        [Math.cos(a) * R * 0.1, 0, Math.sin(a) * R * 0.1],
        [Math.cos(a) * R * 0.5, 0, Math.sin(a) * R * 0.5],
        [Math.cos(a) * R * 0.9, 0, Math.sin(a) * R * 0.9],
      ],
      [R * 0.05, R * 0.034, R * 0.045],
      7,
    );
  }
  m.pop();
}
export function pickaxe(m: Mesher) {
  m.color('#8a6038').mat('wood').push().rotZ(0.5).cyl(0.026, 0.021, 0.86, 8, { bottom: true }).pop();
  m.push().rotZ(0.5).move(0, 0.83, 0);
  m.color('#7f8894')
    .mat('metal')
    .loft(
      [
        [-0.34, -0.09, 0.006, 0.006],
        [-0.2, -0.018, 0.02, 0.018],
        [0, 0.02, 0.036, 0.034],
        [0.2, -0.012, 0.02, 0.022],
        [0.32, -0.07, 0.008, 0.04],
      ].map(
        ([x, y, a, b]) =>
          [
            [x!, y! - a!, b!],
            [x!, y! - a!, -b!],
            [x!, y! + a!, -b!],
            [x!, y! + a!, b!],
          ] as V3[],
      ),
      { closeU: true, capStart: true, capEnd: true },
    );
  m.pop();
}
export function maize(m: Mesher, L = 0.24) {
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 10; i++) {
      const a = ((i + (j % 2) * 0.5) / 10) * TAU,
        t = j / 8,
        r = L * 0.13 * (1 - 0.55 * t * t);
      m.color('#f2c230', 0.2)
        .mat('flat')
        .push()
        .move(Math.cos(a) * r, L * (0.12 + t * 0.78), Math.sin(a) * r)
        .ball(L * 0.044, L * 0.046, L * 0.044, 6, 4)
        .pop();
    }
  /* spathes : elles tiennent à la base, épousent l'épi, puis s'ouvrent */
  m.color('#7d9440')
    .mat('flat')
    .push()
    .move(0, -L * 0.14, 0)
    .cyl(L * 0.045, L * 0.07, L * 0.18, 8, { bottom: true })
    .pop();
  for (let i = 0; i < 6; i++) {
    const k = i % 2 ? 0.74 : 1;
    m.color(i % 2 ? '#9db35c' : '#84a047', 0.1)
      .push()
      .rotY((i / 6) * TAU + 0.3);
    m.loft(
      [
        [0.05, -0.02, 0.1],
        [0.17, 0.1, 0.16],
        [0.2, 0.28, 0.165],
        [0.24, 0.46, 0.14],
        [0.33, 0.62, 0.09],
        [0.47, 0.73, 0.01],
      ].map(([x, y, w]) => {
        const X = x! * L * (0.94 + 0.06 * k),
          Y = y! * L * k;
        return [
          [X * 0.8, Y, -w! * L],
          [X * 0.96, Y, -w! * L * 0.5],
          [X * 1.02, Y, 0],
          [X * 0.96, Y, w! * L * 0.5],
          [X * 0.8, Y, w! * L],
        ] as V3[];
      }),
      { twoSided: true },
    ).pop();
  }
}
export function oar(m: Mesher, L = 3.4) {
  m.color('#9a6f42').mat('wood').cyl(0.034, 0.045, L, 9, { bottom: true });
  m.loft(
    [
      [-0.02, 0.03, 0.03],
      [-0.25, 0.115, 0.016],
      [-0.75, 0.15, 0.013],
      [-0.98, 0.1, 0.01],
    ]
      .map(
        ([y, w, t]) =>
          [
            [-w!, y!, t!],
            [w!, y!, t!],
            [w!, y!, -t!],
            [-w!, y!, -t!],
          ] as V3[],
      )
      .reverse(),
    { closeU: true, capStart: true, capEnd: true },
  );
  m.color('#a5432b')
    .mat('flat')
    .push()
    .move(0, L * 0.84, 0)
    .lathe(
      [
        [0.04, 0],
        [0.041, 0.08],
      ],
      9,
    )
    .pop();
  m.color(E.PAL.rope)
    .mat('rope')
    .push()
    .move(0, 0.04, 0)
    .lathe(
      [
        [0.05, 0],
        [0.056, 0.05],
        [0.05, 0.12],
      ],
      9,
    )
    .pop();
}

/** Construit l'objet demandé, à sa taille naturelle. */
export function model(id: string): Group {
  const g = new Group(),
    add = (fn: (m: Mesher) => void) => {
      g.add(make(fn));
      return g;
    };
  const R = rng(12);
  switch (id) {
    case 'traineau':
      return add((m) => {
        E.sledge(m, 2.6, 1.25);
        m.at(0, 0.24, -0.12, 0, () => E.block(m, 1.15, 0.85, 1.6, E.PAL.tura, 0.5));
        m.color(E.PAL.rope).mat('rope');
        for (const z of [-0.5, 0.3])
          m.tube(
            [
              [-0.62, 0.2, z],
              [-0.6, 1.1, z],
              [0.6, 1.1, z],
              [0.62, 0.2, z],
            ],
            0.028,
            6,
          );
      });
    case 'levier':
      return add((m) => {
        m.push()
          .move(0, 0.42, 0)
          .rotZ(0.16)
          .call(() => E.beam(m, 2.6, 0.075, 0.06))
          .pop();
        m.color('#4d3020')
          .mat('flat')
          .push()
          .move(-0.72, 0.31, 0)
          .rotZ(0.16)
          .rotZ(Math.PI / 2)
          .cyl(0.079, 0.079, 0.1, 10)
          .pop();
        m.at(-0.72, 0, 0, 0.4, () => E.rock(m, 0.34, R));
      });
    case 'ciseau':
      return add((m) => {
        m.push()
          .move(0.02, 0, 0.13)
          .rotY(-0.45)
          .rotZ(0.42)
          .rotX(1.05)
          .scale(3.3)
          .call(() => E.chiselTool(m))
          .pop();
        m.push()
          .move(0.02, 0, -0.1)
          .rotY(-0.45)
          .rotZ(0.95)
          .scale(1.75)
          .call(() => E.mallet(m))
          .pop();
      });
    case 'bedja':
      return add((m) => {
        E.bedja(m, 1.3);
        m.at(0.36, 0, 0.1, 0, () => E.bedja(m, 1, true));
        m.at(-0.3, 0, 0.18, 0, () => E.loaf(m, 1.05));
      });
    case 'fragment': {
      add((m) => E.block(m, 1.3, 0.72, 0.6, E.PAL.tura, 0.3));
      const d = decal(markCanvas({ signs: ['kh', 'w', 'f', 'w'], cart: true, flip: true, before: 'crown' }), 1.2, 0.45);
      d.position.set(0, 0.36, 0.303);
      g.add(d);
      return g;
    }
    case 'cartouche': {
      add((m) => E.block(m, 1.6, 0.74, 0.24, '#f3ead8', 0.3));
      const d = decal(markCanvas({ signs: ['kh', 'w', 'f', 'w'], cart: true, carved: true, flip: true }), 1.5, 0.5625);
      d.position.set(0, 0.37, 0.122);
      g.add(d);
      return g;
    }
    case 'papyrus': {
      const m = new Mesher();
      m.color('#ffffff')
        .mat('flat')
        .loft(
          Array.from({ length: 2 }, (_, j) =>
            Array.from({ length: 21 }, (_, i) => {
              const u = i / 20;
              return [
                (u - 0.5) * 1.5,
                j * 1,
                0.05 * Math.sin(u * 7) + 0.16 * (Math.exp(-u * 16) + Math.exp(-(1 - u) * 16)),
              ] as V3;
            }),
          ),
          { twoSided: true, uv: (j, i) => [i / 20, j] },
        );
      const mat = worldMat();
      mat.map = texture(papyrusCanvas());
      mat.alphaTest = 0.5;
      const k = new Mesh(m.build(), mat);
      k.castShadow = true;
      g.add(k);
      return g;
    }
    case 'lin':
      return add((m) => {
        m.scale(1.6);
        E.clothPile(m, 5, R);
        m.color('#b9573a').mat('cloth').push().move(0, -0.002, 0).box(0.06, 0.285, 0.35, { bevel: 0.01 });
        m.pop();
      });
    case 'barge':
      return add((m) => E.boat(m, 17, 4.4, { sail: true, cabin: true }));
    case 'gouvernail':
      return add((m) => {
        m.rotZ(0.5);
        oar(m);
      });
    case 'a_dromadaire':
      return add(camel);
    case 'a_piece':
      return add((m) => coin(m));
    case 'a_roue':
      return add((m) => wheel(m));
    case 'a_fer':
      return add(pickaxe);
    case 'a_mais':
      return add((m) => {
        maize(m);
        m.at(0.12, 0, 0.05, 1, () => {
          m.rotZ(-0.5);
          maize(m, 0.2);
        });
      });
  }
  return add((m) => E.jar(m));
}

export class Viewer implements Stage {
  scene = new Scene();
  camera = new PerspectiveCamera(30, 1, 0.05, 200);
  private pivot = new Group();
  private ry = 0.5;
  private rx = 0.12;
  private vy = 0.25;
  private z = 1;
  private size = 1;
  id = '';
  lift = 0.2;
  expo = 1.3;
  private geos: BufferGeometry[] = [];
  private t = 0;
  private sun: DirectionalLight;
  private g: Engine;
  constructor(g: Engine) {
    this.g = g;
    const k = (this.sun = new DirectionalLight('#fff0d2', 4.2));
    k.position.set(2.5, 4, 3.5);
    k.castShadow = true;
    k.shadow.mapSize.set(1024, 1024);
    k.shadow.bias = -0.0008;
    k.shadow.normalBias = 0.02;
    const f = new DirectionalLight('#6f8cff', 1.6);
    f.position.set(-4, 1.5, -3);
    this.scene.add(k, k.target, f, new HemisphereLight('#b9c8ff', '#6a5a50', 1.5), this.pivot);
    this.scene.background = new Color('#141c48');
  }
  set(id: string) {
    this.id = id;
    for (const c of [...this.pivot.children]) this.pivot.remove(c);
    const o = model(id);
    o.updateMatrixWorld(true);
    const lo = new Vector3(1e9, 1e9, 1e9),
      hi = lo.clone().negate(),
      v = new Vector3();
    o.traverse((c) => {
      const m = c as Mesh;
      if (!m.isMesh) return;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!;
      for (const p of [b.min, b.max]) {
        v.copy(p).applyMatrix4(m.matrixWorld);
        lo.min(v);
        hi.max(v);
      }
      this.geos.push(m.geometry);
    });
    const c = lo.clone().add(hi).multiplyScalar(0.5);
    o.position.sub(c);
    this.size = hi.distanceTo(lo);
    this.pivot.add(o);
    const R = this.size * 0.75,
      s = this.sun.shadow.camera;
    s.left = s.bottom = -R;
    s.right = s.top = R;
    s.near = 0.1;
    s.far = this.size * 6;
    s.updateProjectionMatrix();
    this.sun.position
      .set(2.5, 4, 3.5)
      .normalize()
      .multiplyScalar(this.size * 2.4);
    this.ry = 0.5;
    this.rx = 0.16;
    this.z = 1;
  }
  drag(_x: number, _y: number, dx: number, dy: number) {
    this.ry += dx * 0.009;
    this.rx = clamp(this.rx + dy * 0.007, -0.9, 1.2);
    this.vy = dx * 0.4;
  }
  pinch(k: number) {
    this.z = clamp(this.z * k, 0.5, 1.6);
  }
  update(dt: number) {
    this.t += dt;
    this.vy = damp(this.vy, 0.22, 1.2, dt);
    this.ry += this.vy * dt;
    this.pivot.rotation.set(this.rx, this.ry, 0, 'XYZ');
    const a = Math.min(1, this.camera.aspect * 1.25),
      d = (this.size * 1.32 * this.z) / a / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.camera.position.set(0, 0, d);
    const off = d * Math.tan((this.camera.fov * Math.PI) / 360) * 2 * this.lift;
    this.camera.position.y = -off;
    this.camera.lookAt(0, -off, 0);
    this.camera.near = d * 0.05;
    this.camera.far = d * 4;
    this.camera.updateProjectionMatrix();
    void this.g;
  }
  enter() {
    this.save = [U.uFog.value.w, U.uSunDir.value.clone()];
    U.uFog.value.w = 0;
    U.uSunDir.value.copy(this.sun.position).normalize();
  }
  exit() {
    if (this.save) {
      U.uFog.value.w = this.save[0];
      U.uSunDir.value.copy(this.save[1]);
    }
  }
  private save: [number, Vector3] | null = null;
  clean() {
    for (const g of this.geos) g.dispose();
    this.geos = [];
  }
}

/* ---- vignettes ---- */
const shots = new Map<string, string>();
let eng: Engine | null = null,
  vw: Viewer | null = null;
export const useEngine = (e: Engine) => {
  eng = e;
};
export async function thumb(id: string) {
  const c = shots.get(id);
  if (c || !eng) return c ?? '';
  await signFont();
  await new Promise((r) => setTimeout(r, 0));
  const r = eng.r,
    v = (vw ??= new Viewer(eng)),
    S = 220,
    d = r.getPixelRatio();
  v.set(id);
  v.lift = 0;
  v.camera.aspect = 1;
  v.enter();
  v.update(0);
  const e0 = r.toneMappingExposure;
  r.toneMappingExposure = v.expo;
  r.setViewport(0, 0, S, S);
  r.setScissor(0, 0, S, S);
  r.setScissorTest(true);
  r.render(v.scene, v.camera);
  r.setScissorTest(false);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  cv.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - S * d, S * d, S * d, 0, 0, S, S);
  r.setViewport(0, 0, eng.w, eng.h);
  r.toneMappingExposure = e0;
  v.exit();
  const u = cv.toDataURL('image/jpeg', 0.86);
  shots.set(id, u);
  return u;
}
export async function preloadSigns() {
  await signFont();
}
