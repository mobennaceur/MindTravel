/* Gizeh jouable : décor, habitants, équipe de halage, Lentille, objets hors de leur temps. Les missions sont dans missions.ts. */
import {
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PerspectiveCamera,
  Vector3,
} from 'three';
import egypte from '../../../content/egypte.json';
import type { Engine, Stage } from '../../engine/core/engine.ts';
import type { Input } from '../../engine/core/input.ts';
import { clamp, damp, lerp, rng } from '../../engine/core/math.ts';
import { Mesher, type V3 } from '../../engine/geo/mesher.ts';
import { U, worldMat } from '../../engine/gfx/materials.ts';
import { makeSky } from '../../engine/gfx/sky.ts';
import { makeWater } from '../../engine/gfx/water.ts';
import { Crowd, record } from '../../engine/char/crowd.ts';
import * as A from '../../engine/char/anim.ts';
import { Npc, Stop, WalkStage } from '../../engine/world/walk.ts';
import { ambience, music, sfx } from '../../engine/audio/audio.ts';
import {
  announce,
  closeAll,
  dim,
  gain,
  game,
  ITEMS,
  knows,
  learn,
  lens,
  lensAlert,
  onSpeak,
  place,
  setGoal,
  talk,
  wait,
  claim,
  type GlassInfo,
} from '../../engine/game/play.ts';
import { edit, save, world } from '../../engine/game/state.ts';
import { t, tx, type Txt } from '../../engine/game/i18n.ts';
import { cmd } from '../../app/bus.ts';
import { camel, coin, maize, oar, pickaxe, wheel } from '../../app/viewer.ts';
import { buildGiza, PYR, terrain, waterGeo } from './giza.ts';
import * as E from './props.ts';
import { CAST, chiselTicks } from './cast.ts';
import { BLOCKS, clueView, goods, MISSIONS, ORDER, runMissions, seen, setGoods } from './missions.ts';
import { decal, markCanvas, signFont } from './signs.ts';
import type { Merchant } from './games/troc.ts';

const C = egypte as unknown as {
  glass: Record<string, { c: string; t: Txt; x: Txt; f?: string }>;
  trade: Record<string, { t: Txt; x: Txt }>;
  ana: Record<string, { h: Txt }>;
};
export const TRACK: [number, number][] = [
    [2, -14],
    [-32, -14],
    [-50, -16],
    [-132, -34],
  ],
  U0 = 34;
type P3 = [number, number, number];
const v = new Vector3(),
  v2 = new Vector3();
/** Ceux qui travaillent assis : on leur parle de plus loin, par-dessus leur natte. */
const SEATED = ['dedi', 'nofret', 'mehi', 'iti', 'sabou', 'khenout'];
interface Look {
  id: string;
  at: Vector3;
  r: number;
  far?: number;
  follow?: Object3D;
  when?: () => boolean;
  info: () => GlassInfo;
}
export class Giza extends WalkStage {
  Z: ReturnType<typeof buildGiza>;
  npc: Record<string, Npc> = {};
  sled = new Group();
  sledIn = new Group();
  u = 0;
  tilt = 1;
  private ropes: Mesh;
  pullers: { strain: Crowd; haul: Crowd };
  hauling = false;
  heap: Mesh;
  looks: Look[] = [];
  ana: Record<string, { g: Group; at: Vector3; gone: number }> = {};
  private birds: Mesh;
  private clock = 0;
  barge = new Group();
  oarMesh!: Mesh;
  wet: Mesh | null = null;
  private farTeams: { c: Crowd; a: V3; b: V3; k: number; n: number }[] = [];
  guide: Vector3 | (() => Vector3) | null = null;
  private wisp: { p: Vector3; t: number; way: [number, number][] } | null = null;
  private alertT = 0;
  started = false;
  jammed = true;
  flow = false;
  onTick: ((dt: number) => void) | null = null;
  talkers: Record<string, () => void> = {};
  regoal: () => void = () => {};
  private std = worldMat();
  private patch: Mesh | null = null;
  private patches: [number, number][] = [];
  private slab: Mesh | null = null;
  private flowPh = 0;
  constructor(g: Engine, input: Input, bake: Uint8Array | null) {
    super(g, input);
    this.Z = buildGiza();
    this.space = this.Z.space;
    const mat = worldMat();
    this.scene.add(this.Z.build(mat, bake));
    const wm = new Mesher();
    waterGeo(wm);
    this.scene.add(
      makeWater(wm.build(), {
        deep: '#1f5a63',
        shallow: '#7f9a72',
        sky: '#5f9ac4',
        horizon: '#d9d7c4',
        flow: [0, -0.35],
      }),
    );
    this.scene.add(makeSky({ zenith: '#2a69ad', mid: '#84b3d8', horizon: '#ecdfc4', cloud: 0.75 }));
    this.sun.color.set('#ffd9a2');
    this.sun.intensity = 4.7;
    this.sky.color.set('#adc4f0');
    this.sky.groundColor.set('#b98d5c');
    this.sky.intensity = 1.5;
    this.shadowR = 27;
    const R = rng(3),
      std = worldMat();
    const mk = (fn: (m: Mesher) => void, sh = true) => {
      const m = new Mesher();
      fn(m);
      const k = new Mesh(m.build(), std);
      k.castShadow = k.receiveShadow = sh;
      return k;
    };
    /* traîneau, bloc, cordes, équipe */
    this.sledIn.add(
      mk((m) => {
        m.cert('etabli');
        E.sledge(m, 2.9, 1.45);
        m.at(0, 0.24, -0.14, 0, () => E.block(m, 1.3, 1.0, 1.75, E.PAL.tura, 0.5));
        m.color(E.PAL.rope).mat('rope');
        for (const z of [-0.6, 0.35])
          m.tube(
            [
              [-0.72, 0.2, z],
              [-0.68, 1.26, z],
              [0.68, 1.26, z],
              [0.72, 0.2, z],
            ],
            0.028,
            6,
          );
      }),
    );
    this.sled.add(this.sledIn);
    this.scene.add(this.sled);
    this.ropes = new Mesh(new BufferGeometry(), std);
    this.ropes.castShadow = true;
    this.scene.add(this.ropes);
    this.heap = mk((m) => {
      m.color('#dcc59a')
        .mat('sand', 0.6)
        .loft(
          Array.from({ length: 11 }, (_, i) =>
            Array.from({ length: 7 }, (_, j) => {
              const u = i / 10 - 0.5,
                w = j / 6;
              return [u * 1.9, Math.sin(w ** 0.7 * Math.PI) * (1 - (u * 2) ** 4) * 0.24 - 0.01, (w - 0.3) * 0.8] as V3;
            }),
          ),
        );
      m.color('#a98c5e')
        .mat('sand')
        .loft(
          Array.from({ length: 9 }, (_, i) =>
            Array.from({ length: 6 }, (_, j) => {
              const u = i / 8 - 0.5,
                w = j / 5;
              return [
                0.72 + (w - 0.5) * 0.34,
                0.035 + 0.075 * Math.abs(w - 0.5) * 2 * (1 - (u * 2) ** 4),
                -1.5 + u * 1.7,
              ] as V3;
            }),
          ),
        );
      m.at(0.72, -0.04, -0.52, 0.6, () => E.rock(m, 0.17, rng(5), '#b9a486'));
    });
    this.scene.add(this.heap);
    const strain = record('tension', { build: 0.4 }, 20, (p, ph) => {
        A.strain(p, (ph * 6.283) / 0.9, 0);
        p.r[3]! *= 1;
      }),
      haul = record('halage', { build: 0.4 }, 24, (p, ph) => {
        A.haul(p, ph, 1);
      }),
      list = Array.from({ length: 40 }, (_, i) => ({
        x: 0,
        y: 0,
        z: 0,
        ry: 0,
        ph: ((i * 7) % 11) / 90,
        speed: 0.75,
        s: 0.95 + ((i * 13) % 10) / 90,
      }));
    this.pullers = {
      strain: new Crowd(
        strain,
        list.map((e, i) => ({ ...e, ph: (i * 0.37) % 1, speed: 0.13 })),
      ),
      haul: new Crowd(haul, list),
    };
    this.pullers.haul.mesh.visible = false;
    this.scene.add(this.pullers.strain.mesh, this.pullers.haul.mesh);
    this.placeSled(U0);
    /* équipes au loin, sur les rampes de la pyramide */
    const loin = record('halage_loin', { build: 0.4, q: 0.3 }, 12, (p, ph) => {
        A.haul(p, ph, 1);
      }),
      h = PYR.half,
      team = (a: V3, b: V3, k: number) => {
        const n = 14,
          c = new Crowd(
            loin,
            Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, z: 0, ry: 0, ph: (i % 5) / 40, speed: 0.6 })),
          );
        c.mesh.castShadow = false;
        this.scene.add(c.mesh);
        this.farTeams.push({ c, a, b, k, n });
      };
    team(
      [PYR.cx + h + 26, PYR.y, PYR.cz + h + 3],
      [PYR.cx - h * 0.2, PYR.y + 21, PYR.cz + h * (1 - 20 / 146.6) + 2],
      0.15,
    );
    team(
      [PYR.cx + h + 26, PYR.y, PYR.cz + h + 3],
      [PYR.cx - h * 0.2, PYR.y + 21, PYR.cz + h * (1 - 20 / 146.6) + 2],
      0.62,
    );
    team([PYR.cx + h + 3, PYR.y + 4, PYR.cz + h], [PYR.cx + h * 0.77 + 2, PYR.y + 36, PYR.cz - h * 0.7], 0.4);
    /* bateaux au port */
    this.barge.add(
      mk((m) => {
        m.cert('hypothese');
        E.boat(m, 17, 4.4, { cabin: true });
        for (const [c, r] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
          [-1, -1],
          [1, 1],
        ] as const)
          m.at(c * 1.05, 0.42, r * 1.5 - 0.6, 0, () => E.block(m, 0.95, 0.7, 1.2, E.PAL.tura));
      }),
    );
    this.barge.position.set(8.45, 0, -9.5);
    this.barge.rotation.y = Math.PI;
    this.scene.add(this.barge);
    const b2 = mk((m) => {
      m.cert('hypothese');
      E.boat(m, 15, 4, { sail: false, col: '#7a5434' });
    });
    b2.position.set(8.2, 0, 14);
    b2.rotation.y = 0.02;
    this.scene.add(b2);
    for (const [x, z, a] of [
      [7.2, 25.4, 0.3],
      [12.4, 24, 1.9],
      [14, -30, 0.7],
    ] as const) {
      const k = mk((m) => {
        E.skiff(m);
      });
      k.position.set(x, 0.16, z);
      k.rotation.y = a;
      this.scene.add(k);
      this.floats.push(k);
    }
    const s1 = mk((m) => E.boat(m, 19, 4.6, { sail: true }), false);
    s1.position.set(120, 0, 40);
    this.sailer = s1;
    this.scene.add(s1);
    this.oarMesh = mk((m) => {
      m.push()
        .move(3.5, 1.32, -21.6)
        .rotZ(1.45)
        .call(() => oar(m))
        .pop();
      m.color('#7a5233').mat('wood');
      for (const z of [-22.3, -20.9]) m.push().move(2.2, 1.18, z).box(0.12, 0.62, 0.12).pop();
    });
    this.scene.add(this.oarMesh);
    /* objets de l'enquête */
    this.scene.add(
      mk((m) => {
        const y = (x: number, z: number) => terrain(x, z);
        for (const [x, z, a] of [
          [-27.4, -11.4, 0.4],
          [-26.6, -11.7, 1.1],
          [-27.1, -10.7, 2.2],
          [-26.2, -10.9, 0],
        ] as const) {
          m.push()
            .move(x, y(x, z) + 0.17, z)
            .rotY(a)
            .rotZ(Math.PI / 2 - 0.12)
            .call(() => E.jar(m, 0.72, E.PAL.potPale))
            .pop();
        }
        m.push()
          .move(-30.4, y(-30.4, -16.7) + 0.07, -16.9)
          .rotY(0.28)
          .call(() => E.beam(m, 3.1, 0.075, 0.06))
          .pop();
        m.color('#4d3020')
          .mat('flat')
          .push()
          .move(-29.7, y(-30, -16.7) + 0.07, -17.1)
          .rotY(0.28)
          .rotZ(Math.PI / 2)
          .cyl(0.079, 0.079, 0.1, 9)
          .pop();
        m.at(-29.0, y(-29, -17.6) - 0.03, -17.5, 0.4, () => E.rock(m, 0.26, rng(3), '#b9a486'));
        for (const x of [-22, -14, -6])
          m.at(x, y(x, -11.6), -11.6, x, () => {
            E.jar(m, 0.72, E.PAL.potPale);
          });
      }),
    );
    this.space.box(-30.2, -16.9, 1.5, 0.12, 0.28, -5, 2.2, 'soft');
    this.wet = mk((m) => {
      m.color('#8d7048').mat('sand').cert('hypothese');
      for (let i = 0; i < 22; i++) {
        const x = -23 + i * 1.1;
        m.quad(
          [x, terrain(x, -13.1) + 0.02, -13.05],
          [x + 1.12, terrain(x + 1.1, -13.1) + 0.02, -13.05],
          [x + 1.12, terrain(x + 1.1, -14.9) + 0.02, -14.95],
          [x, terrain(x, -14.9) + 0.02, -14.95],
          1,
          2,
        );
      }
      m.cert('none');
    }, false);
    this.wet.position.y = 0.012;
    this.scene.add(this.wet);
    /* objets hors de leur temps */
    const an = (
      id: string,
      x: number,
      z: number,
      ry: number,
      dy: number,
      s: number,
      fn: (m: Mesher) => void,
      r = 0,
    ) => {
      if (save.value?.ana.includes(id)) return;
      const g = new Group(),
        k = mk((m) => {
          m.cert('anachronisme');
          fn(m);
        });
      k.scale.setScalar(s);
      g.add(k);
      const y = this.space.ground(x, z) + dy;
      g.position.set(x, y, z);
      g.rotation.y = ry;
      this.scene.add(g);
      this.ana[id] = {
        g,
        at: new Vector3(x, y + (id === 'a_dromadaire' ? 1.3 : id === 'a_roue' ? 0.1 : 0.1), z),
        gone: 0,
      };
      if (r) {
        const o = this.space.disc(x, z, r);
        o.tag = id;
      }
    };
    an('a_dromadaire', -50.6, 17.2, 0.5, 0, 0.95, camel, 0.8);
    an('a_piece', -15.15, 4.28, 0.3, 0.09, 0.085, (m) => {
      m.rotX(-Math.PI / 2);
      coin(m);
    });
    an('a_roue', -24.35, 9.98, 0, 0.5, 1, (m) => {
      m.rotX(-0.2);
      wheel(m);
    });
    an('a_fer', -42.2, -26.9, 0.9, 0.05, 1.05, (m) => {
      m.rotZ(1.42).rotY(0.3);
      pickaxe(m);
    });
    an('a_mais', -25.95, -4.2, 0, 0.2, 1.15, (m) => {
      for (const [x, z, a] of [
        [0, 0, 1.2],
        [0.08, 0.05, 1.5],
        [-0.07, 0.04, 1.0],
      ] as const)
        m.push()
          .move(x, 0, z)
          .rotY(a * 2)
          .rotZ(a)
          .call(() => maize(m))
          .pop();
    });
    this.hero(save.value!.look, 1.6, 6.6, -Math.PI / 2 - 0.25);
    this.birds = this.flock();
    this.scene.add(this.birds);
    for (const s of CAST) this.npc[s.id] = new Npc(s, this);
    this.targets();
    void R;
    this.marked();
    for (const s of CAST)
      if (s.name)
        this.spot({
          id: 'v_parler:' + s.id,
          at: new Vector3(0, 1.78 * (s.look.age === 'enfant' ? 0.7 : 1), 0),
          follow: this.npc[s.id]!.p,
          r: SEATED.includes(s.id) ? 3.3 : 2.6,
          verb: { fr: 'Parler à {qui}', en: 'Talk to {qui}' },
          name: s.name,
          on: () => (this.talkers[s.id] ?? (() => void this.small(s.id)))(),
          when: () => !!this.talkers[s.id] || !!this.smallId(s.id),
        });
  }
  private floats: Mesh[] = [];
  private sailer!: Mesh;
  /** Point de la piste à une distance u du départ. */
  path(u: number) {
    let d = u;
    for (let i = 0; i < TRACK.length - 1; i++) {
      const [x0, z0] = TRACK[i]!,
        [x1, z1] = TRACK[i + 1]!,
        L = Math.hypot(x1 - x0, z1 - z0);
      if (d <= L || i === TRACK.length - 2) {
        const k = d / L,
          x = lerp(x0, x1, k),
          z = lerp(z0, z1, k);
        return { x, z, y: this.space.ground(x, z), a: Math.atan2(x1 - x0, z1 - z0), ramp: i > 1 };
      }
      d -= L;
    }
    return { x: 0, y: 0, z: 0, a: 0, ramp: false };
  }
  /** Place le traîneau, ses cordes et les quarante haleurs. */
  placeSled(u: number, sway = 0) {
    this.u = u;
    const p = this.path(u),
      q = this.path(u + 1.3),
      pitch = Math.atan2(q.y - p.y, 1.3);
    this.sled.position.set(p.x, p.y, p.z);
    this.sled.rotation.set(0, p.a, 0);
    this.sledIn.rotation.set(-pitch, 0, this.tilt * -0.055);
    this.sledIn.position.y = this.tilt * -0.04;
    this.heap.position.set(p.x + Math.sin(p.a) * 1.55, p.y - 0.02, p.z + Math.cos(p.a) * 1.55);
    this.heap.rotation.y = p.a;
    const m = new Mesher(),
      pts: Record<number, V3[]> = { [-1]: [], 1: [] };
    m.color(E.PAL.rope).mat('rope').cert('etabli');
    for (let i = 0; i < 40; i++) {
      const s = i % 2 ? 1 : -1,
        k = Math.floor(i / 2),
        du = 3.3 + k * 0.86,
        r = this.path(u + du),
        off = s * (0.74 + 0.08 * Math.sin(k * 1.7)),
        x = r.x + Math.cos(r.a) * off,
        z = r.z - Math.sin(r.a) * off,
        e = { x, y: this.space.ground(x, z, r.y + 1), z, ry: r.a + sway * 0.05 * s, s: 0.95 + ((i * 13) % 10) / 90 };
      this.pullers.strain.place(i, e);
      this.pullers.haul.place(i, e);
      if (k % 4 === 0 || k === 19)
        pts[s]!.push([r.x + Math.cos(r.a) * off * 0.72, e.y + 1.06, r.z - Math.sin(r.a) * off * 0.72]);
    }
    for (const s of [-1, 1]) {
      const f = this.path(u + 1.7);
      m.tube([[f.x + Math.cos(f.a) * s * 0.3, f.y + 0.46, f.z - Math.sin(f.a) * s * 0.3], ...pts[s]!], 0.024, 5);
    }
    this.ropes.geometry.dispose();
    this.ropes.geometry = m.build();
    this.ropes.geometry.boundingSphere!.radius += 30;
  }
  setHauling(on: boolean) {
    this.hauling = on;
    this.pullers.strain.mesh.visible = !on;
    this.pullers.haul.mesh.visible = on;
  }
  private flock() {
    const m = new Mesher();
    m.color('#f4f1ea').mat('flat');
    const R = rng(8);
    for (let i = 0; i < 11; i++) {
      const x = R.range(-5, 5) + i * 0.6,
        y = R.range(-1.5, 1.5),
        z = R.range(-4, 4);
      for (const s of [-1, 1]) {
        m.sway(0);
        const a = m.vert(x, y, z + 0.2, 0, 1, 0, 0, 0),
          b = m.vert(x, y, z - 0.22, 0, 1, 0, 0, 0);
        m.sway(1);
        const c = m.vert(x + s * 0.62, y + 0.08, z - 0.1, 0, 1, 0, 0, 0, 0.8);
        m.tri(a, b, c);
        m.tri(a, c, b);
      }
    }
    const g = m.build(),
      b = new Mesh(g, new MeshBasicMaterial({ color: new Color('#f1ede2') }));
    b.frustumCulled = false;
    b.userData.base = (g.getAttribute('position').array as Float32Array).slice();
    b.userData.ax = g.getAttribute('ax');
    return b;
  }

  /* ---- Lentille ---- */
  private targets() {
    const G = (
      id: string,
      x: number,
      y: number,
      z: number,
      r: number,
      far = 60,
      when?: () => boolean,
      follow?: Object3D,
    ) => {
      const g = C.glass[id]!;
      this.looks.push({
        id,
        at: new Vector3(x, y, z),
        r,
        far,
        when,
        follow,
        info: () => ({
          id,
          t: tx(g.t),
          x: tx(g.x),
          c: g.c,
          f: g.f,
          known: g.f ? knows(g.f) : false,
          pr: claim.value?.text,
        }),
      });
    };
    G('pyramide', -250, 48, -150, 62, 900);
    G('rampe_pyr', -215, 20, -70, 20, 900);
    G('reines', -128, 22, -128, 22, 900);
    G('toura', 545, 20, 120, 60, 2000);
    G('traineau', 0, 0.8, 0, 1.6, 50, undefined, this.sled);
    G('eau', -14, 1.4, -14, 2.4, 30);
    G('four', -44.2, 1.9 + 0.5, 9.4, 2.2, 45);
    G('silos', -45, 3.4, 32.6, 3.2, 70);
    G('maisons', -15.6, 3, 11, 3.6, 60);
    G('maisons', -8, 3, 21.4, 3.4, 60);
    G('tailleurs', -37.7, 2.9, -33.9, 1.5, 45);
    G('barge', 8.45, 1.6, -9.5, 4.6, 70);
    G('port', 22, 0, 6, 9, 120);
    G('marche', -7.4, 2.9, -4.9, 1.7, 40);
    G('marche', -15.6, 2.6, 5.1, 1.6, 40);
    const inTrade = () => world().mission === 'm3' && world().step === 1,
      T = (id: string, x: number, z: number, y = 0.3, r = 0.75) => {
        const g = C.trade[id]!;
        this.looks.push({
          id: 't:' + id,
          at: new Vector3(x, this.space.ground(x, z) + y, z),
          r,
          far: 26,
          when: inTrade,
          info: () => ({
            id: 't:' + id,
            t: tx(g.t),
            x: tx(g.x),
            c: 'etabli',
            tr: true,
            known: !!world().flags['t:' + id],
          }),
        });
      };
    T('mesure', -27.4, -4.3, 0.3, 0.6);
    T('moules', -45.4, 7.7, 0.3, 1);
    T('sceau', -8.4, 5.5, 0.6, 0.6);
    T('scribe', -7.1, -20.6, 0.8, 0.8);
    T('lin', -12.8, -4.7, 0.3, 0.7);
    for (const s of CAST) {
      const p = this.npc[s.id]!.p;
      this.looks.push({
        id: 'p:' + s.id,
        at: new Vector3(0, 1.1, 0),
        follow: p,
        r: 0.55,
        far: 24,
        info: () => {
          const w = (cmdPeople as Record<string, { n: Txt; r: Txt; x?: Txt; c: string }>)[s.id];
          return w
            ? { id: 'p:' + s.id, t: tx(w.n), x: w.x ? tx(w.x) : tx(w.r), c: w.c, pr: claim.value?.text }
            : { id: 'p:x', t: t('habitant'), x: t('habitant_x'), c: 'fiction', pr: claim.value?.text };
        },
      });
    }
    for (const id of Object.keys(this.ana)) {
      const a = this.ana[id]!;
      this.looks.push({
        id,
        at: a.at,
        r: id === 'a_dromadaire' ? 1.3 : 0.5,
        far: 40,
        when: () => !a.gone,
        info: () => ({ id, t: tx(ITEMS[id]!.t), x: tx(C.ana[id]!.h), c: 'ana', ana: true }),
      });
    }
  }
  /** Ce que la Lentille a sous elle, au plus près du centre. */
  aimLens(x: number, y: number, r: number): GlassInfo | null {
    let best: Look | null = null,
      bs = 1;
    const m = this.me.position;
    for (const l of this.looks) {
      if (l.when && !l.when()) continue;
      if (l.follow) {
        l.follow.getWorldPosition(v);
        v.add(l.at);
      } else v.copy(l.at);
      const d = v.distanceTo(m);
      if (d > (l.far ?? 60)) continue;
      this.screen(v, v2);
      if (v2.z > 1) continue;
      const dist = this.camera.position.distanceTo(v),
        px = ((l.r / dist) * this.g.h) / (2 * Math.tan((this.camera.fov * Math.PI) / 360)),
        q = Math.hypot(v2.x - x, v2.y - y),
        lim = Math.max(px, 26) + r * 0.34;
      if (q > lim) continue;
      const s =
        (q / lim) * 0.7 +
        Math.min(1, px / 260) * 0.5 -
        (l.id.startsWith('a_') ? 0.6 : l.id.startsWith('t:') || claim.value?.hit.includes(l.id) ? 0.4 : 0);
      if (s < bs) {
        bs = s;
        best = l;
      }
    }
    return best ? best.info() : null;
  }
  /** Renvoie un objet à son époque. */
  async sendHome(id: string) {
    const a = this.ana[id];
    if (!a || a.gone) return;
    a.gone = 0.001;
    sfx('ana', { v: 0.45, wet: 0.5 });
    lens.value = null;
    this.input.locked = true;
    const p = a.at;
    for (let i = 0; i < 26; i++)
      this.glow.add({
        x: p.x + (Math.random() - 0.5) * 0.6,
        y: p.y + Math.random() * 0.6,
        z: p.z + (Math.random() - 0.5) * 0.6,
        vy: 0.7 + Math.random(),
        size: 0.07,
        grow: 0.12,
        life: 1.4,
        color: '#ff8f7a',
        alpha: 0.9,
      });
    await this.sleep(1.5);
    this.scene.remove(a.g);
    for (const o of this.space.all) if (o.tag === id) o.on = false;
    edit((s) => {
      if (!s.ana.includes(id)) s.ana.push(id);
    }, true);
    gain(id, true);
    const n = save.value!.ana.length;
    announce('temps', t('ana_ok', { o: tx(ITEMS[id]!.t) }), t(n > 1 ? 'ana_fait2' : 'ana_fait', { n }));
    this.input.locked = false;
  }

  /* ---- vie de la scène ---- */
  enter() {
    const u = U;
    u.uFog.value.set(0.0008, 0.012, 0, 1);
    u.uFogCool.value.set('#c4ced2');
    u.uFogWarm.value.set('#f8dcab');
    u.uSunDir.value.set(-14, 30, 38).normalize();
    u.uGrade.value.set(0.46, 1.15, 1.03);
    u.uRim.value.set('#ffd9a0');
    u.uWind.value = 1;
    this.dead = false;
    music('gizeh');
    ambience({ vent: 0.32, foule: 0.2, fleuve: 0.0 });
  }
  back() {
    this.enter();
  }
  exit() {
    super.exit();
    game.value = null;
    this.onTick = null;
    closeAll();
    setGoal(null);
    lens.value = null;
    lensAlert.value = false;
    this.floats = [];
    chiselTicks.length = 0;
  }
  /** Arrivée par la porte de lumière, au bout du quai. */
  begin(first: boolean) {
    const p = world().pos;
    if (p && !first) this.warp(p[0], p[2], p[1]);
    this.pitch = 0.06;
    this.dist = 4.4;
    if (first) {
      place.value = { t: t('lieu_giza'), x: t('lieu_giza_x') };
      setTimeout(() => {
        place.value = null;
      }, 5400);
    }
    this.spot({
      id: 'v_ouvrir:retour',
      at: new Vector3(2.6, 2.5, 20.6),
      r: 2.8,
      verb: { fr: 'Rentrer à la bibliothèque', en: 'Back to the library' },
      on: () => cmd.home(),
    });
    this.portal(2.6, 20.6);
    this.started = true;
    void runMissions(this).catch((e) => {
      if (!(e instanceof Stop)) {
        console.error(e);
      }
    });
  }
  private portal(x: number, z: number) {
    const y = this.space.ground(x, z),
      k = this.glow;
    this.portalAt = new Vector3(x, y, z);
    void k;
  }
  private portalAt: Vector3 | null = null;
  /** Parle à un habitant : cadre, mouvements des lèvres, puis retour à la marche. */
  async chat(who: string, id: string) {
    const n = this.npc[who]!;
    this.input.locked = true;
    this.goal = null;
    n.busy = true;
    const p = n.p.position,
      m = this.me;
    m.rotation.y = Math.atan2(p.x - m.position.x, p.z - m.position.z);
    const act = n.p.playing,
      sit = SEATED.includes(who),
      ry = n.p.rotation.y;
    if (!sit && who !== 'hesy') {
      n.p.rotation.y = Math.atan2(m.position.x - p.x, m.position.z - p.z);
      n.p.play((q, t2) => {
        if (onSpeak.value === who) A.talk(q, t2, 1);
        else A.idle(q, t2, 1);
      }, 0.4);
    }
    const un = onSpeak.subscribe((w) => {
      n.p.talking = w === who ? 1 : 0;
      for (const o of Object.values(this.npc)) if (o !== n) o.p.talking = w === o.s.id ? 1 : 0;
    });
    if (sit || who === 'hesy') {
      this.ghost = true;
      const [c, l] = this.low(n);
      await this.cut(c, l, 0.8, this.g.h > this.g.w ? 42 : 34);
    } else await this.face(n.p);
    edit((s) => {
      s.seen['p:' + who] = 1;
    });
    const glow = n.p.lit;
    glow.value = 0.2;
    await talk(id);
    glow.value = 0;
    un();
    n.p.talking = 0;
    n.busy = false;
    if (!sit && who !== 'hesy') {
      n.p.play(act, 0.4);
      n.p.rotation.y = ry;
    }
    this.release(0.7);
    this.ghost = false;
    this.input.locked = false;
  }
  /** Caméra pour quelqu'un d'assis : du côté du joueur, à hauteur de visage. */
  private low(n: Npc): [P3, P3] {
    const h = n.p.bone('head').getWorldPosition(new Vector3()),
      m = this.me.position,
      tall = this.g.h > this.g.w,
      a = Math.atan2(m.x - h.x, m.z - h.z) + 0.22,
      d = tall ? 1.75 : 1.8;
    return [
      [h.x + Math.sin(a) * d, h.y + 0.3, h.z + Math.cos(a) * d],
      [h.x + (tall ? 0 : Math.cos(a) * -0.3), h.y - (tall ? 0.24 : 0.06), h.z + (tall ? 0 : Math.sin(a) * 0.3)],
    ];
  }
  update(dt: number) {
    this.clock += dt;
    super.update(dt);
    const T = this.clock,
      m = this.me.position;
    if (
      this.started &&
      Math.floor(T) % 4 === 0 &&
      Math.floor(T) !== Math.floor(T - dt) &&
      !this.input.locked &&
      !this.staged
    )
      edit((s) => {
        s.worlds.egypte!.pos = [m.x, this.me.rotation.y, m.z];
        s.played += 4;
      });
    this.barge.position.y = Math.sin(T * 0.7) * 0.035;
    this.barge.rotation.z = Math.sin(T * 0.55) * 0.012;
    this.floats.forEach((f, i) => {
      f.position.y = 0.16 + Math.sin(T * 0.9 + i * 2) * 0.03;
      f.rotation.z = Math.sin(T * 0.8 + i) * 0.025;
    });
    this.sailer.position.set(118 + Math.sin(T * 0.02) * 10, 0, ((T * 2.2 + 200) % 760) - 330);
    for (const f of this.farTeams) {
      f.k = (f.k + dt * 0.0045) % 1;
      if (Math.floor(T * 6) !== Math.floor((T - dt) * 6))
        for (let i = 0; i < f.n; i++) {
          const k = clamp(f.k - Math.floor(i / 2) * 0.0065),
            s = i % 2 ? 0.8 : -0.8,
            dx = f.b[0] - f.a[0],
            dz = f.b[2] - f.a[2],
            l = Math.hypot(dx, dz);
          f.c.place(i, {
            x: lerp(f.a[0], f.b[0], k) + (dz / l) * s,
            y: lerp(f.a[1], f.b[1], k),
            z: lerp(f.a[2], f.b[2], k) - (dx / l) * s,
            ry: Math.atan2(dx, dz),
          });
        }
    }
    const b = this.birds,
      base = b.userData.base as Float32Array,
      pa = b.geometry.getAttribute('position'),
      ax = b.userData.ax as { getW(i: number): number };
    b.position.set(30 + Math.sin(T * 0.05) * 60, 17 + Math.sin(T * 0.2) * 2, Math.cos(T * 0.05) * 50);
    b.rotation.y = T * 0.05 + Math.PI / 2 + Math.PI / 2;
    for (let i = 0; i < pa.count; i++)
      if (ax.getW(i) > 0) pa.setY(i, base[i * 3 + 1]! + Math.sin(T * 7 + Math.floor(i / 6) * 1.3) * 0.32);
    pa.needsUpdate = true;
    if (Math.random() < dt * 2.4)
      for (const [x, z] of [
        [-41.8, 9.2],
        [-44.2, 10.2],
        [-46.4, 9.4],
      ] as const)
        if (Math.random() < 0.5)
          this.dust.add({
            x: x + (Math.random() - 0.5) * 0.2,
            y: terrain(x, z) + 1.0,
            z,
            vx: 0.25,
            vy: 0.75,
            vz: 0.12,
            size: 0.16,
            grow: 0.42,
            life: 3.4,
            color: '#cfc6b8',
            alpha: 0.2,
          });
    for (const c of chiselTicks)
      if (c.hit) {
        c.hit = false;
        const p = c.at.position,
          d = p.distanceTo(m);
        if (d < 22) {
          sfx('burin', { v: 0.3 * (1 - d / 22) ** 1.6, r: 0.92 + Math.random() * 0.16, pan: this.pan(p) });
          const a = c.at.rotation.y;
          this.dust.add({
            x: p.x + Math.sin(a) * 0.6,
            y: p.y + 0.9,
            z: p.z + Math.cos(a) * 0.6,
            vy: 0.4,
            vx: (Math.random() - 0.5) * 0.6,
            size: 0.05,
            grow: 0.25,
            life: 0.6,
            color: '#efe6d2',
            alpha: 0.35,
          });
        }
      }
    if (this.portalAt) {
      const p = this.portalAt;
      if (Math.random() < dt * 26) {
        const a = Math.random() * 6.28,
          r = 0.55 + Math.random() * 0.2;
        this.glow.add({
          x: p.x + Math.cos(a) * r,
          y: p.y + Math.random() * 2.6,
          z: p.z + Math.sin(a) * r * 0.3,
          vy: 0.25,
          size: 0.09,
          grow: -0.02,
          life: 1.6,
          color: '#ffd98a',
          alpha: 0.55,
        });
      }
    }
    this.alertT -= dt;
    if (this.alertT < 0) {
      this.alertT = 0.5;
      let near = false;
      for (const id in this.ana) {
        const a = this.ana[id]!;
        if (!a.gone && a.at.distanceTo(m) < 7.5) near = true;
      }
      if (near && !lensAlert.value) sfx('lentille', { v: 0.12, r: 0.7 });
      lensAlert.value = near;
      const river = clamp(1 - Math.abs(m.x - 6) / 26),
        crowd = clamp(1 - Math.hypot(m.x + 16, m.z) / 36);
      ambience({ vent: 0.3, foule: 0.06 + 0.26 * crowd, fleuve: 0.42 * river });
      if (Math.random() < 0.05) sfx('oiseau', { v: 0.12, pan: Math.random() * 2 - 1, r: 0.8 + Math.random() * 0.5 });
      if (Math.random() < 0.008) sfx('ane', { v: 0.1, pan: 0.3 });
    }
    for (const id in this.ana) {
      const a = this.ana[id]!;
      if (a.gone > 0 && a.gone < 1) {
        a.gone = Math.min(1, a.gone + dt / 1.4);
        a.g.rotation.y += dt * 14 * a.gone;
        a.g.scale.setScalar(Math.max(0.001, 1 - a.gone ** 2));
        a.g.position.y += dt * 0.9;
      }
    }
    if (this.wisp) {
      const w = this.wisp,
        g = typeof this.guide === 'function' ? this.guide() : this.guide;
      w.t -= dt;
      if (!g || w.t < 0) this.wisp = null;
      else {
        while (w.way.length > 1 && Math.hypot(w.way[0]![0] - w.p.x, w.way[0]![1] - w.p.z) < 0.7) w.way.shift();
        const d = w.p.distanceTo(g),
          n = w.way.length > 1 ? w.way[0] : null;
        if (n) v.set(n[0], w.p.y, n[1]);
        else v.copy(g);
        const s = Math.min(v.distanceTo(w.p), dt * clamp(9 - (w.p.distanceTo(m) - 5) * 0.8, 2.2, 9));
        v.sub(w.p).normalize();
        w.p.addScaledVector(v, s);
        const gy = this.space.ground(w.p.x, w.p.z, w.p.y + 1) + 1.35;
        w.p.y = damp(w.p.y, Math.max(gy, lerp(gy, g.y, clamp(1 - d / 4))), 5, dt);
        for (let i = 0; i < 2; i++)
          this.glow.add({
            x: w.p.x + (Math.random() - 0.5) * 0.1,
            y: w.p.y + Math.sin(T * 5) * 0.08,
            z: w.p.z + (Math.random() - 0.5) * 0.1,
            vy: 0.08,
            size: 0.13,
            grow: -0.05,
            life: 1.1,
            color: '#ffd98a',
            alpha: 0.7,
          });
      }
    }
    this.heap.visible = this.jammed;
    this.onTick?.(dt);
    if (this.flow) this.stream(dt);
  }
  private pan(p: Vector3) {
    this.camera.getWorldDirection(v);
    const x = p.x - this.camera.position.x,
      z = p.z - this.camera.position.z,
      l = Math.hypot(x, z) || 1;
    return clamp((-v.z * x + v.x * z) / l, -0.9, 0.9) * -1 * -1;
  }
  /** Une luciole part du joueur et montre la direction du prochain objectif. */
  showWay() {
    const g = typeof this.guide === 'function' ? this.guide() : this.guide;
    if (!g) return;
    const m = this.me.position;
    this.wisp = { p: new Vector3(m.x, m.y + 1.4, m.z), t: 11, way: this.space.route(m, g) };
    sfx('lentille', { v: 0.18, r: 1.3 });
  }
  /* ---- outils des missions ---- */
  /** Passage au noir, le temps de déplacer les gens et les choses. */
  async fade(fn: () => Promise<void> | void) {
    dim.value = true;
    await wait(0.38);
    await fn();
    await wait(0.12);
    dim.value = false;
    await wait(0.3);
  }
  /** Ouvre une expérience dans sa propre scène. Rend vrai si elle est réussie. */
  sub(make: (end: (ok: boolean) => void) => Stage): Promise<boolean> {
    this.input.locked = true;
    return new Promise((res) => {
      void this.fade(async () => {
        let over = false;
        await this.g.sub(
          make((ok) => {
            if (over) return;
            over = true;
            void this.fade(() => {
              this.g.unsub();
            }).then(() => {
              this.input.locked = false;
              res(ok);
            });
          }),
        );
      });
    });
  }
  /** Affiche une énigme par-dessus la scène. */
  panel(n: string, s: Record<string, unknown> = {}): Promise<boolean> {
    this.input.locked = true;
    return new Promise((res) => {
      game.value = {
        n,
        s: {
          ...s,
          end: (ok = true) => {
            game.value = null;
            this.input.locked = false;
            res(ok);
          },
        },
      };
    });
  }
  /** Dessine un indice tel qu'on l'a vu, dans une petite image. */
  sketch(id: string) {
    const c = clueView(id);
    if (!c) return '';
    const W = 240,
      H = 160,
      r = this.g.r,
      d = r.getPixelRatio(),
      y = this.space.ground(c[1], c[2]),
      cam = new PerspectiveCamera(46, W / H, 0.08, 900),
      me = this.me.visible;
    cam.position.set(c[4][0], y + c[4][1], c[4][2]);
    cam.lookAt(c[5][0], y + c[5][1], c[5][2]);
    this.me.visible = false;
    r.setViewport(0, 0, W, H);
    r.setScissor(0, 0, W, H);
    r.setScissorTest(true);
    r.render(this.scene, cam);
    r.setScissorTest(false);
    r.setViewport(0, 0, this.g.w, this.g.h);
    this.me.visible = me;
    const k = document.createElement('canvas');
    k.width = W;
    k.height = H;
    k.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - H * d, W * d, H * d, 0, 0, W, H);
    return k.toDataURL('image/jpeg', 0.8);
  }
  async read(b: (typeof BLOCKS)[0]) {
    this.input.locked = true;
    this.ghost = true;
    const y = this.space.ground(b.x, b.z),
      s = Math.sin(b.a),
      c = Math.cos(b.a),
      tall = this.g.h > this.g.w,
      d = tall ? 3.9 : 2.6;
    void this.cut(
      [b.x + s * d, y + (tall ? 1.35 : 1.0), b.z + c * d],
      [b.x + (tall ? 0 : c * 0.2), y + (tall ? -0.12 : 0.1), b.z - (tall ? 0 : s * 0.2)],
      0.7,
      46,
    );
    const r = await this.panel('lire', { signs: b.signs, flip: b.flip, before: b.before });
    this.release(0.6);
    this.ghost = false;
    return r;
  }
  async forces() {
    return this.panel('forces');
  }
  async trade(w: Merchant) {
    const n = this.npc[w]!,
      p = n.p.position;
    this.input.locked = true;
    n.busy = true;
    this.ghost = true;
    const [c, l] = this.low(n),
      tall = this.g.h > this.g.w;
    void this.cut(
      [c[0] + (c[0] - p.x) * 0.35, c[1] + 0.35, c[2] + (c[2] - p.z) * 0.35],
      [l[0], l[1] - (tall ? 0.52 : 0.2), l[2]],
      0.7,
      tall ? 52 : 36,
    );
    n.p.lit.value = 0.2;
    await this.panel('troc', { who: w, bag: goods(), seen: seen(), save: setGoods });
    n.p.lit.value = 0;
    n.busy = false;
    this.ghost = false;
    this.release(0.6);
  }
  /** Brèves paroles, hors mission. */
  private smallId(w: string) {
    const d = world().done,
      m1 = d.includes('m1'),
      m2 = d.includes('m2'),
      m3 = d.includes('m3');
    switch (w) {
      case 'kai':
        return m1 ? 'kai_free' : null;
      case 'ipi':
        return m1 ? 'ipi_free' : 'ipi_1';
      case 'hesy':
        return m1 ? 'hesy_free' : null;
      case 'khenout':
        return 'khenout_free';
      case 'tepi':
        return 'tepi_1';
      case 'dedi':
        return m2 ? 'dedi_free' : null;
      case 'merer':
        return m3 ? 'merer_free' : m2 ? null : m1 ? 'merer_0b' : 'merer_0';
      case 'ouni':
        return null;
      default:
        return w + '_free';
    }
  }
  private async small(w: string) {
    const id = this.smallId(w);
    if (id) await this.chat(w, id);
  }
  /** Met la scène à l'image de l'étape en cours. */
  setup() {
    const w = world(),
      i = ORDER.indexOf(w.mission ?? 'm1'),
      st = w.mission === 'm1' ? (MISSIONS.m1![w.step]?.id ?? '') : '',
      after = w.done.includes('m1'),
      k = MISSIONS.m1!.map((q) => q.id),
      at = after ? 99 : k.indexOf(st);
    if (at > k.indexOf('hesy')) this.wakeHesy();
    this.tilt = at > k.indexOf('levier') ? 0 : 1;
    if (after) {
      this.jammed = false;
      this.setHauling(true);
      if (!this.flow) {
        this.flow = true;
        this.u = 20;
      }
    } else this.placeSled(U0);
    if (w.done.includes('m2') || (w.mission === 'm2' && w.step > 4)) this.carve(true);
    if (w.done.includes('m3') || (w.mission === 'm3' && w.step > 4)) this.oarMesh.visible = false;
    void i;
  }
  wakeHesy() {
    const n = this.npc.hesy!;
    n.p.position.set(-27.9, this.space.ground(-27.9, -12.3), -12.3);
    n.p.rotation.y = 2.4;
    n.p.play((p, t2) => {
      A.pour(p, t2, 0.5 + 0.5 * Math.sin(t2 * 0.9));
    }, 0);
    n.s.curious = true;
    this.water ??= this.handJar(n.p);
  }
  private water: (() => void) | null = null;
  atTop(again = false) {
    if (again && this.me.position.x < -120) return;
    this.jammed = false;
    this.tilt = 0;
    this.setHauling(false);
    this.pullers.strain.mesh.visible = true;
    this.placeSled(U0 + 88);
    const y = this.space.ground(-134, -29, 99),
      n = this.npc.kai!;
    n.p.position.set(-134.8, y, -31.2);
    n.p.rotation.y = 1.3;
    this.me.position.set(-133.6, y, -29.2);
    this.me.rotation.y = 1.4;
    this.warp(-133.6, -29.2, 1.4);
    this.me.position.y = y;
  }
  /** Redescend de la pyramide, au pied du chantier. */
  descend() {
    const n = this.npc.kai!,
      h = n.home;
    n.p.position.set(h.x, this.space.ground(h.x, h.z), h.z);
    n.p.rotation.y = h.ry;
    this.warp(-46, -10.5, 1.2);
  }
  /** Une jarre dans les mains du joueur. Rend de quoi la retirer. */
  /** Une jarre dans les bras de quelqu'un. Rend de quoi la reposer. */
  handJar(who = this.me) {
    const m = new Mesher();
    E.jar(m, 0.5, E.PAL.potPale);
    const k = new Mesh(m.build(), this.std);
    k.castShadow = true;
    k.position.set(-0.16, -0.12, 0.12);
    k.rotation.set(1.9, 0, 0);
    who.bone('foreL').add(k);
    return () => {
      k.removeFromParent();
      k.geometry.dispose();
    };
  }
  /** Trace humide laissée derrière le traîneau. */
  trail(u: number, w: number) {
    const l = this.patches[this.patches.length - 1];
    if (l && u - l[0] < 0.7) return;
    this.patches.push([u, w]);
    if (this.patches.length > 90) this.patches.shift();
    const m = new Mesher();
    this.patches.forEach(([q, k]) => {
      const a = this.path(q + 1.2),
        b = this.path(q + 1.95),
        h = 0.92,
        d = clamp(k / 6),
        c = new Color('#d0b88e').lerp(new Color('#7d6140'), d);
      m.color('#' + c.getHexString()).mat('sand');
      const P = (r: typeof a, s: number): V3 => [r.x + Math.cos(r.a) * h * s, r.y + 0.022, r.z - Math.sin(r.a) * h * s];
      m.quad(P(a, 1), P(b, 1), P(b, -1), P(a, -1), 1, 2);
    });
    if (!this.patch) {
      this.patch = new Mesh(undefined, this.std);
      this.patch.receiveShadow = true;
      this.patch.frustumCulled = false;
      this.scene.add(this.patch);
    }
    this.patch.geometry.dispose();
    this.patch.geometry = m.build();
  }
  /** Blocs marqués de l'équipe, au chantier. */
  private marked() {
    void signFont().then(() => {
      for (const b of BLOCKS) {
        const m = new Mesher();
        m.cert('etabli');
        E.block(m, 1.35, 0.86, 1.0, E.PAL.tura, 0.5);
        const k = new Mesh(m.build(), this.std);
        k.castShadow = k.receiveShadow = true;
        const y = terrain(b.x, b.z) - 0.03;
        k.position.set(b.x, y, b.z);
        k.rotation.y = b.a;
        const d = decal(markCanvas({ signs: b.signs, cart: true, flip: b.flip, before: b.before }), 1.18, 0.4425);
        d.position.set(0, 0.45, 0.503);
        k.add(d);
        this.scene.add(k);
        this.space.box(b.x, b.z, 0.68, 0.5, b.a, -5, y + 0.86);
      }
      if (this.wantSlab) this.carve(true);
    });
  }
  private wantSlab = false;
  /** Le nom du roi, gravé sur la dalle. */
  carve(on: boolean) {
    this.wantSlab = on;
    if (!on || this.slab) return;
    this.slab = decal(markCanvas({ signs: ['kh', 'w', 'f', 'w'], cart: true, carved: true, flip: true }), 1.7, 0.6375);
    const a = 0.1;
    this.slab.position.set(-28.6 + Math.sin(a) * 0.555, terrain(-28.6, -35.6) + 0.33, -35.6 + Math.cos(a) * 0.555);
    this.slab.rotation.y = a;
    this.scene.add(this.slab);
  }
  /** Après la première mission, les traîneaux montent sans arrêt ; ils s'arrêtent si quelqu'un barre la piste. */
  private stream(dt: number) {
    const m = this.me.position;
    let block = false;
    for (let k = 0; k < 24; k += 1.5) {
      const q = this.path(this.u + k);
      if (Math.hypot(q.x - m.x, q.z - m.z) < 1.9) {
        block = true;
        break;
      }
    }
    const sp = block ? 0 : 1.05;
    this.flowPh = (this.flowPh + dt * (block ? 0 : 0.62)) % 1;
    for (let i = 0; i < this.pullers.haul.n; i++)
      this.pullers.haul.anim.setXYZW(i, this.flowPh + ((i * 7) % 11) / 90, 0, 0, 0);
    this.pullers.haul.anim.needsUpdate = true;
    this.u += sp * dt;
    if (this.u > U0 + 84) this.u = 4;
    this.placeSled(this.u, 0);
    const q = this.path(this.u),
      d = Math.hypot(m.x - q.x, m.z - q.z);
    if (d < 1.5 && d > 0.01) {
      m.x = q.x + ((m.x - q.x) / d) * 1.5;
      m.z = q.z + ((m.z - q.z) / d) * 1.5;
    }
    if (Math.random() < dt * 5)
      this.dust.add({
        x: q.x + (Math.random() - 0.5),
        y: q.y + 0.1,
        z: q.z + (Math.random() - 0.5),
        vy: 0.3,
        size: 0.14,
        grow: 0.5,
        life: 1.1,
        color: '#d9c39a',
        alpha: 0.22,
      });
  }
  /** La première pierre de Merer, coincée sur du sable sec, avec dix hommes. */
  quay(on: boolean) {
    this.flow = !on;
    this.jammed = on;
    this.tilt = 0;
    this.setHauling(!on);
    this.pullers.strain.mesh.count = on ? 10 : 40;
    this.pullers.haul.mesh.count = 40;
    if (on) this.placeSled(1.2);
  }
  async quayPour() {
    this.input.locked = true;
    const p = this.path(4.2);
    this.warp(p.x, p.z + 1.05, Math.PI);
    const off = this.handJar();
    this.playing = 'own';
    let k = 0;
    this.me.play((q, t2) => {
      A.pour(q, t2, k);
    }, 0.3);
    await this.cut([p.x - 4.6, p.y + 2.5, p.z + 4.4], [p.x + 0.6, p.y + 0.6, p.z], 0.8, this.g.h > this.g.w ? 54 : 40);
    let u = 2.4;
    this.onTick = (dt) => {
      k = Math.min(1, k + dt * 1.4);
      if (u < 9) {
        u += dt * 2.6;
        this.trail(u, 5);
        for (let i = 0; i < 2; i++)
          this.dust.add({
            x: p.x + (Math.random() - 0.5) * 1.4,
            y: p.y + 0.95,
            z: p.z + (Math.random() - 0.5) * 1.2,
            vy: -0.8,
            g: 6,
            life: 0.4,
            size: 0.03,
            color: '#9fcbdc',
            alpha: 0.8,
          });
      }
    };
    sfx('verse', { v: 0.4 });
    await this.sleep(2.7);
    sfx('glisse', { v: 0.4 });
    this.jammed = false;
    this.pullers.haul.mesh.count = 10;
    this.setHauling(true);
    this.me.play((q, t2) => {
      A.idle(q, t2);
    }, 0.4);
    let v = 0,
      ph = 0;
    this.onTick = (dt) => {
      v = Math.min(1.7, v + dt * 1.2);
      ph = (ph + dt * v * 0.55) % 1;
      for (let i = 0; i < 10; i++) this.pullers.haul.anim.setXYZW(i, ph + i * 0.03, 0, 0, 0);
      this.pullers.haul.anim.needsUpdate = true;
      this.placeSled(this.u + v * dt);
    };
    await this.sleep(4.4);
    this.onTick = null;
    off();
    this.playing = 'walk';
    this.release(0.8);
    this.pullers.haul.mesh.count = 40;
    this.flow = true;
    this.input.locked = false;
  }
  learnFrom(i: GlassInfo) {
    if (i.f) learn(i.f, 1);
  }
}
import cmdPeople from '../../../content/people.json';
