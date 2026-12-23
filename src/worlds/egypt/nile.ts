/* Le Nil : aller à Toura à la voile, contre le courant ; revenir chargé, sans voile, porté par le fleuve. */
import { DirectionalLight, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { Engine, Stage } from '../../engine/core/engine.ts';
import type { Input } from '../../engine/core/input.ts';
import { clamp, damp, fbm, lerp, noise2, rng, smooth, wrapPi } from '../../engine/core/math.ts';
import { Mesher, type V3 } from '../../engine/geo/mesher.ts';
import { Particles } from '../../engine/gfx/particles.ts';
import { U, worldMat } from '../../engine/gfx/materials.ts';
import { makeWater } from '../../engine/gfx/water.ts';
import { makeSky } from '../../engine/gfx/sky.ts';
import { Zone } from '../../engine/world/zone.ts';
import { dim, game, learn, place, sub as caption, wait } from '../../engine/game/play.ts';
import { save } from '../../engine/game/state.ts';
import { t } from '../../engine/game/i18n.ts';
import { ambience, loop, music, sfx } from '../../engine/audio/audio.ts';
import * as A from '../../engine/char/anim.ts';
import { Crowd, record } from '../../engine/char/crowd.ts';
import { Person } from '../../engine/char/person.ts';
import * as E from './props.ts';
import { CAST } from './cast.ts';
import { currentAt, thrust } from './physics.ts';
import { LeverLab } from './games/levier.ts';
import { LoadLab } from './games/charge.ts';
import type { Nile as NileUi } from '../../ui/games.tsx';

const Z0 = -40,
  Z1 = 560,
  SCALE = 3.1;
export const mid = (z: number) => 24 * Math.sin(z * 0.0085) + 11 * Math.sin(z * 0.021 + 1),
  half = (z: number) => 40 + 8 * Math.sin(z * 0.013 + 1);
/** Obstacles : [z, position en travers (-1 à 1), rayon, espèce]. */
const BARS: [number, number, number, 'sable' | 'hippo'][] = [
  [70, -0.42, 9, 'sable'],
  [128, 0.5, 8, 'sable'],
  [176, -0.05, 6, 'hippo'],
  [236, -0.55, 10, 'sable'],
  [288, 0.22, 7, 'hippo'],
  [345, 0.62, 10, 'sable'],
  [392, -0.35, 8, 'sable'],
  [446, 0.1, 6, 'hippo'],
  [500, -0.6, 9, 'sable'],
];
const land = (x: number, z: number) => {
  const d = (Math.abs(x - mid(z)) - half(z)) / 9,
    e = smooth(-1.4, 1.1, d);
  let h = lerp(-2.4, 0.95 + 0.25 * fbm(x * 0.04, z * 0.04, 2), e);
  for (const [bz, bu, r, k] of BARS)
    if (k === 'sable') {
      const q = Math.hypot((x - mid(bz) - bu * half(bz)) * 1.25, (z - bz) * 0.62) / r;
      h = Math.max(h, 0.22 - 2.4 * smooth(0.55, 1.35, q));
    }
  h += smooth(-150, -260, x) * 15 * (0.8 + 0.3 * fbm(x * 0.01, z * 0.01, 2));
  h += smooth(120, 172, x) * (52 + 20 * fbm(z * 0.011, 3, 3)) * (0.86 + 0.14 * noise2(x * 0.08, z * 0.05));
  return h;
};
export class Nile implements Stage {
  scene = new Scene();
  camera = new PerspectiveCamera(50, 1, 0.1, 2600);
  expo = 1.25;
  private g: Engine;
  private input: Input;
  private end: (ok: boolean) => void;
  private sun = new DirectionalLight('#ffd9a2', 4.7);
  private boat = new Group();
  private hullTilt = new Group();
  private sail: Mesh;
  private cargo: Mesh;
  private x = mid(0);
  private z = 0;
  private h = 0;
  private rud = 0;
  private want = 0;
  private hoist = 0;
  private sailOn = false;
  private leg: 'sud' | 'nord' = 'sud';
  private phase: 'ordre' | 'nav' | 'pause' = 'ordre';
  private msg = 'nil_gouv';
  private time = 0;
  private wrong = 0;
  private x0 = 0;
  private bump = 0;
  private me: Person;
  private merer: Person;
  private rowers: Crowd;
  private wake = new Particles(260);
  private streaks: Mesh;
  private hip: Group[] = [];
  private cam = new Vector3();
  private first = true;
  private wash = loop('fleuve', 0, 'amb');
  private good = 0;
  private hits = 0;
  constructor(g: Engine, input: Input, end: (ok: boolean) => void) {
    this.g = g;
    this.input = input;
    this.end = end;
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    const c = s.shadow.camera;
    c.left = c.bottom = -16;
    c.right = c.top = 16;
    c.near = 1;
    c.far = 120;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.05;
    this.scene.add(
      s,
      s.target,
      new HemisphereLight('#adc4f0', '#b98d5c', 1.5),
      makeSky({ zenith: '#2a69ad', mid: '#84b3d8', horizon: '#ecdfc4', cloud: 0.75 }),
      this.wake.mesh,
    );
    const R = rng(31),
      std = worldMat(),
      Zn = new Zone();
    for (let i = -7; i < 7; i++)
      for (let j = -9; j < 23; j++) {
        const x0 = i * 44,
          z0 = j * 44;
        if (x0 > 220) continue;
        Zn.named(`${i},${j}`, true).grid(x0, z0, x0 + 44, z0 + 44, 15, 15, land, (x, z, y, sl) =>
          y < 0.35
            ? { c: '#cbb287', l: 'sand', t: y < 0 ? 0.8 : 1 }
            : x > 124
              ? { c: sl > 0.5 ? '#dcc49a' : '#e2cda5', l: 'stone' }
              : x < -170
                ? { c: '#d3b98d', l: 'sand' }
                : {
                    c: noise2(x * 0.03, z * 0.05) > -0.1 ? '#7f9850' : '#a6985f',
                    l: 'soil',
                    t: 1 + 0.1 * noise2(x * 0.2, z * 0.2),
                  },
        );
      }
    for (let i = 0; i < 230; i++) {
      const z = R.range(-240, 860),
        sd = R.sign(),
        x = mid(z) + sd * (half(z) + R.range(7, i % 3 ? 26 : 80)),
        y = land(x, z);
      if (y < 0.5 || x > 118 || x < -170) continue;
      const k = i % 3;
      Zn.copy(
        'palme' + k,
        (m) => E.palm(m, 6 + k * 1.3, rng(40 + k), 1),
        x,
        y - 0.3,
        z,
        R.range(0, 6),
        R.range(0.9, 1.3),
      );
    }
    for (let i = 0; i < 46; i++) {
      const z = R.range(-120, 640),
        sd = R.sign(),
        x = mid(z) + sd * (half(z) + R.range(-1, 4)),
        m = Zn.named(`r${Math.floor(z / 90)}`, true);
      m.at(x, -0.3, z, 0, () => E.reeds(m, 26, 2.2, R.range(1.8, 2.9), R));
    }
    for (const [z, sd] of [
      [60, 1],
      [150, -1],
      [262, 1],
      [330, -1],
      [430, -1],
    ] as const)
      for (let i = 0; i < 5; i++) {
        const x = mid(z) + sd * (half(z) + 20 + R.range(0, 26)),
          zz = z + R.range(-22, 22),
          m = Zn.named(`v${z}`, true);
        m.at(x, land(x, zz) - 0.1, zz, R.range(0, 6), () =>
          E.house(m, { w: R.range(4.5, 7), d: 4.8, h: R.range(2.6, 3.4), stairs: i % 2 === 0 }, R),
        );
      }
    {
      const m = Zn.named('toura', true);
      for (const [z, w, h] of [
        [548, 44, 40],
        [628, 34, 30],
        [478, 26, 24],
      ] as const)
        for (let k = 0; k < 4; k++)
          m.color(k % 2 ? '#fdf5e4' : '#f1e5cc')
            .mat('stone', 9)
            .push()
            .move(150 + k * 10, k * h * 0.24, z)
            .box(26, h * 0.27, w * (1 - k * 0.1), { bevel: 0.6, sub: 6 })
            .pop();
      const zq = 566,
        xq = mid(zq) + half(zq);
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 4; j++)
          m.color('#e0d2b2', 0.1)
            .mat('stone')
            .push()
            .move(xq - 4 + j * 2.4, -1.2, zq - 12 + i * 2.6)
            .box(2.3, 2.3, 2.5, { bevel: 0.05 })
            .pop();
      for (let i = 0; i < 12; i++)
        m.at(xq + 4 + (i % 4) * 1.7, 0.9, zq - 6 + Math.floor(i / 4) * 2.4, R.range(-0.1, 0.1), () =>
          E.block(m, 1.3, 0.9, 1.2, E.PAL.tura),
        );
    }
    {
      const m = Zn.named('gizeh', true),
        P = (cx: number, cz: number, hf: number, full: number, topY: number, cs: number) => {
          const n = Math.floor(topY / 1.95);
          for (let i = 0; i < n; i++) {
            const a = hf * (1 - (i * 1.95) / full),
              b = hf * (1 - ((i + 1) * 1.95) / full),
              y0 = 14 + i * 1.95,
              y1 = y0 + 1.95,
              w = i * 1.95 < cs;
            m.color(w ? '#fbefd6' : '#dcbf8c', 0.06).mat('brick', 12);
            m.quad([cx - a, y0, cz + a], [cx + a, y0, cz + a], [cx + a, y1, cz + a], [cx - a, y1, cz + a], 4, 1).quad(
              [cx + a, y0, cz + a],
              [cx + a, y0, cz - a],
              [cx + a, y1, cz - a],
              [cx + a, y1, cz + a],
              4,
              1,
            );
            m.quad([cx - a, y1, cz + a], [cx + a, y1, cz + a], [cx + b, y1, cz + b], [cx - b, y1, cz + b]).quad(
              [cx + a, y1, cz + a],
              [cx + a, y1, cz - a],
              [cx + b, y1, cz - b],
              [cx + b, y1, cz + b],
            );
          }
        };
      P(-330, -330, 115, 146.6, 99, 58);
      P(-190, -330, 23.5, 30, 29, 22);
      P(-190, -395, 23.5, 30, 22, 0);
      for (let i = 0; i < 9; i++) {
        const z = -44 + R.range(-20, 26),
          x = mid(z) - half(z) - R.range(8, 34);
        m.at(x, land(x, z) - 0.1, z, R.range(0, 6), () => E.house(m, { w: 5.5, d: 5, h: 3 }, R));
      }
      for (let i = 0; i < 14; i++)
        m.color('#dccaa6', 0.1)
          .mat('stone')
          .push()
          .move(mid(-40) - half(-40) - 1, -1.2, -64 + i * 3.4)
          .box(5, 2.4, 3.3, { bevel: 0.06 })
          .pop();
    }
    this.scene.add(Zn.build(std));
    const wm = new Mesher();
    for (let j = 0; j < 80; j++)
      for (let i = 0; i < 16; i++) {
        const z0 = -300 + j * 15,
          z1 = z0 + 15,
          X = (a: number, z: number) => mid(z) + (a / 8 - 1) * (half(z) + 16),
          v: V3[] = [
            [X(i, z0), 0, z0],
            [X(i + 1, z0), 0, z0],
            [X(i + 1, z1), 0, z1],
            [X(i, z1), 0, z1],
          ],
          d = v.map((p) => clamp(-land(p[0], p[2]) / 2.4)),
          q = v.map((p, k) => wm.vert(p[0], 0, p[2], 0, 1, 0, p[0], p[2], 1, d[k]!));
        wm.tri(q[0]!, q[2]!, q[1]!);
        wm.tri(q[0]!, q[3]!, q[2]!);
      }
    this.scene.add(
      makeWater(wm.build(), {
        deep: '#1d5862',
        shallow: '#93a274',
        sky: '#5f9ac4',
        horizon: '#d9d7c4',
        flow: [0, -1.1],
      }),
    );
    /* fils d'écume : ils filent plus vite au milieu, le courant se voit */
    {
      const m = new Mesher();
      m.color('#eef4ee').mat('flat');
      for (let i = 0; i < 90; i++) {
        const u = R.range(-0.95, 0.95),
          z = R.range(0, 200),
          l = lerp(1.6, 5, 1 - Math.abs(u));
        m.push();
        const a = m.vert(u, 0.03, z, 0, 1, 0, u, z),
          b = m.vert(u, 0.03, z + l, 0, 1, 0, u, z),
          c2 = m.vert(u, 0.03, z + l * 0.5, 0, 1, 0, u, z);
        m.tri(a, b, c2);
        m.pop();
      }
      this.streaks = new Mesh(m.build(), std);
      this.streaks.frustumCulled = false;
      this.streaks.visible = false;
    }
    this.scene.add(this.streaks);
    for (const [bz, bu, , k] of BARS)
      if (k === 'hippo') {
        const g = new Group();
        for (let i = 0; i < 3; i++) {
          const m = new Mesher();
          m.color('#7b6a68', 0.03)
            .mat('flat')
            .push()
            .move(0, -0.25, 0)
            .ball(0.8, 0.62, 1.5, 12, 8)
            .pop()
            .push()
            .move(0, 0.05, 1.7)
            .ball(0.5, 0.42, 0.72, 12, 8)
            .pop();
          for (const sd of [-1, 1])
            m.push()
              .move(sd * 0.3, 0.46, 1.35)
              .ball(0.09, 0.13, 0.06, 6, 5)
              .pop()
              .push()
              .move(sd * 0.22, 0.42, 1.75)
              .ball(0.08, 0.08, 0.1, 6, 5)
              .pop();
          const h = new Mesh(m.build(), std);
          h.position.set((i - 1) * 2.4, 0, i * 1.7 - 1.7);
          h.rotation.y = i * 1.4 + 0.4;
          h.castShadow = true;
          g.add(h);
        }
        g.position.set(mid(bz) + bu * half(bz), 0, bz);
        this.scene.add(g);
        this.hip.push(g);
      }
    const b = new Mesher();
    E.boat(b, 17, 4.4, {});
    const bm = new Mesh(b.build(), std);
    bm.castShadow = bm.receiveShadow = true;
    this.hullTilt.add(bm);
    this.boat.add(this.hullTilt);
    this.scene.add(this.boat);
    const sm = new Mesher();
    E.sail(sm, 1.7, 1.1);
    this.sail = new Mesh(sm.build(), std);
    this.sail.castShadow = true;
    this.hullTilt.add(this.sail);
    const cm = new Mesher();
    for (const [c1, r1] of [
      [-1, -1],
      [1, -1],
      [-1, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
    ] as const)
      for (const [a, e, h] of [
        [-0.24, -0.34, 0],
        [0.24, -0.34, 0],
        [-0.24, 0.34, 0],
        [0.24, 0.34, 0],
        [0, 0, 0.38],
      ] as const)
        cm.at(c1 * 0.95 + a, 0.42 + h, r1 * 1.55 - 0.6 + e, 0, () => E.block(cm, 0.46, 0.38, 0.66, E.PAL.tura));
    this.cargo = new Mesh(cm.build(), std);
    this.cargo.castShadow = true;
    this.cargo.visible = false;
    this.hullTilt.add(this.cargo);
    this.me = new Person(save.value!.look, 256);
    this.me.position.set(0.3, 0.75, -6.1);
    this.me.play((p, tt) => {
      A.steer(p, tt, this.rud);
    }, 0);
    this.hullTilt.add(this.me);
    this.merer = new Person(CAST.find((q) => q.id === 'merer')!.look, 256);
    this.merer.position.set(-0.6, 0.5, 4.6);
    this.merer.play((p, tt) => {
      A.idle(p, tt, 3);
    }, 0);
    this.hullTilt.add(this.merer);
    const rec = record('rame', { build: 0.4 }, 20, (p, ph) => {
      A.row(p, ph);
    });
    this.rowers = new Crowd(
      rec,
      Array.from({ length: 8 }, (_, i) => ({
        x: (i % 2 ? 1 : -1) * 1.45,
        y: 0.42,
        z: -3.6 + Math.floor(i / 2) * 1.05 + (i > 5 ? 3.4 : 0),
        ry: Math.PI,
        ph: 0,
        speed: 0.55,
      })),
    );
    this.rowers.mesh.castShadow = false;
    this.hullTilt.add(this.rowers.mesh);
  }
  private ask() {
    place.value = null;
    this.phase = 'ordre';
    const sign = this.leg === 'sud' ? 'sail' : 'boat';
    game.value = {
      n: 'nil',
      s: {
        sail: this.sailOn,
        msg: '',
        left: 0,
        to: 'toura',
        toggle: () => {},
        quit: () => this.end(false),
        ask: {
          sign,
          pick: (up: boolean) => {
            this.sailOn = up;
            if (up === (this.leg === 'sud')) this.good++;
            sfx(up ? 'voile' : 'bois', { v: 0.5 });
            this.phase = 'nav';
            this.time = 0;
            this.wrong = 0;
            this.msg = 'nil_gouv';
            this.push();
          },
        },
      } satisfies NileUi as unknown as Record<string, unknown>,
    };
  }
  private push() {
    if (this.phase !== 'nav') return;
    const left = this.leg === 'sud' ? this.z / Z1 : 1 - this.z / Z1;
    game.value = {
      n: 'nil',
      s: {
        sail: this.sailOn,
        msg: this.msg,
        left,
        to: this.leg === 'sud' ? 'toura' : 'gizeh',
        toggle: () => {
          this.sailOn = !this.sailOn;
          this.wrong = 0;
          sfx(this.sailOn ? 'voile' : 'bois', { v: 0.5 });
          this.push();
        },
        quit: () => {
          this.phase = 'pause';
          game.value = null;
          this.end(false);
        },
        ask: null,
      } satisfies NileUi as unknown as Record<string, unknown>,
    };
  }
  down(x: number) {
    if (this.phase !== 'nav') return false;
    this.x0 = x;
    return true;
  }
  drag(x: number) {
    this.want = clamp((x - this.x0) / (this.g.w * 0.24), -1, 1);
  }
  up() {
    this.want = 0;
  }
  resize(w: number, h: number) {
    this.camera.fov = h > w ? 60 : 44;
  }
  update(dt: number) {
    this.time += dt;
    const k = this.input.keys,
      key = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0),
      nav = this.phase === 'nav',
      want = nav ? key || this.want : 0;
    this.rud = damp(this.rud, want, 5, dt);
    this.hoist = damp(this.hoist, this.sailOn ? 1 : 0, 2.2, dt);
    this.sail.scale.set(1, Math.max(0.02, this.hoist), 1);
    this.sail.position.y = (1 - this.hoist) * 1.0;
    this.sail.visible = this.hoist > 0.03;
    if (nav) {
      const goal = this.leg === 'sud' ? 0 : Math.PI;
      this.h += -this.rud * (this.leg === 'sud' ? 1 : 1) * dt * 0.62;
      this.h += wrapPi(goal - this.h) * (1 - Math.exp(-(Math.abs(this.rud) < 0.1 ? 0.5 : 0.12) * dt));
      this.h = goal + clamp(wrapPi(this.h - goal), -0.95, 0.95);
      const u = (this.x - mid(this.z)) / half(this.z),
        th = thrust(this.hoist, this.h),
        cur = currentAt(u);
      let vx = Math.sin(this.h) * th * SCALE,
        vz = (Math.cos(this.h) * th - cur) * SCALE;
      if (this.bump > 0) {
        this.bump -= dt;
        vx *= 0.3;
        vz *= 0.3;
      }
      this.x += vx * dt;
      this.z += vz * dt;
      if (this.z < Z0 + 2) this.z = Z0 + 2;
      const lim = half(this.z) - 5.5,
        off = this.x - mid(this.z);
      if (Math.abs(off) > lim) {
        this.x = mid(this.z) + Math.sign(off) * lim;
        if (Math.abs(vx) > 1.5 && this.bump <= 0) this.knock('nil_sable');
      }
      for (const [bz, bu, r, kd] of BARS) {
        const dx = this.x - mid(bz) - bu * half(bz),
          dz = this.z - bz,
          q = Math.hypot(dx * (kd === 'sable' ? 1.25 : 1), dz * (kd === 'sable' ? 0.62 : 1));
        if (q < r * (kd === 'sable' ? 0.92 : 0.95) && this.bump <= 0) {
          this.knock(kd === 'sable' ? 'nil_sable' : 'nil_hippo');
        }
        if (q < r) {
          const l = Math.hypot(dx, dz) || 1;
          this.x += (dx / l) * dt * 7 + (Math.abs(dx) < 0.4 ? dt * 6 : 0);
        }
      }
      const back = this.leg === 'sud' ? vz < 0.6 : vz > -0.6;
      this.wrong = back && this.bump <= 0 ? this.wrong + dt : 0;
      if (this.wrong > 2.4) this.msg = this.leg === 'sud' ? 'nil_rate_s' : 'nil_rate_n';
      else if (this.bump <= 0 && this.wrong === 0)
        this.msg =
          this.time < 5
            ? 'nil_gouv'
            : this.time < 14
              ? this.leg === 'sud'
                ? 'nil_bord'
                : 'nil_milieu'
              : this.msg.startsWith('nil_rate') || this.time < 14.5
                ? 'nil_vide'
                : this.msg;
      if (this.time > 14 && this.bump <= 0 && this.wrong === 0) this.msg = 'nil_vide';
      this.wash.set(clamp(Math.abs(vz) / 12) * 0.5 + 0.1);
      if (Math.random() < dt * 40)
        for (const s of [-1, 1]) {
          const c = Math.cos(this.h),
            sn = Math.sin(this.h);
          this.wake.add({
            x: this.x + sn * 7 + c * s * 1.2,
            y: 0.05,
            z: this.z + c * 7 - sn * s * 1.2,
            vx: c * s * 1.1 - vx * 0.1,
            vz: -sn * s * 1.1 - cur * 1.5,
            size: 0.16,
            grow: 0.5,
            life: 1.8,
            color: '#eef5f0',
            alpha: 0.3,
            drag: 0.6,
          });
        }
      if (this.leg === 'sud' && this.z > Z1) void this.arrive();
      else if (this.leg === 'nord' && this.z < 4) void this.home();
      this.push();
    }
    const T = this.time;
    this.boat.position.set(this.x, 0.05 + Math.sin(T * 1.1) * 0.05 - (this.cargo.visible ? 0.28 : 0), this.z);
    this.boat.rotation.y = this.h;
    this.hullTilt.rotation.set(Math.sin(T * 0.8) * 0.012, 0, -this.rud * 0.05 + Math.sin(T * 0.9) * 0.014);
    this.me.update(dt);
    this.merer.update(dt);
    this.rowers.mesh.visible = true;
    const row = this.hoist < 0.4 && nav ? 0.62 : 0.0;
    for (let i = 0; i < 8; i++) this.rowers.anim.setXYZW(i, row ? (T * row) % 1 : 0.05, 0, 0, 0);
    this.rowers.anim.needsUpdate = true;
    this.wake.update(dt);
    this.hip.forEach((g, i) => {
      g.position.y = -0.06 + Math.sin(this.g.time * 0.7 + i) * 0.1;
    });
    void this.streaks;
    const tall = this.g.h > this.g.w,
      k0 = this.hoist,
      d = (tall ? 19 : 17) + k0 * 3,
      up = tall ? 8.8 + k0 * 8 : 6.8 + k0 * 6,
      h = this.h;
    /* voile hissée, la caméra monte : il faut voir les bancs de sable par-dessus */ v.set(
      this.x - Math.sin(h) * d,
      up,
      this.z - Math.cos(h) * d,
    );
    if (this.first) {
      this.cam.copy(v);
      this.first = false;
    }
    this.cam.x = damp(this.cam.x, v.x, 2.2, dt);
    this.cam.y = damp(this.cam.y, v.y, 3, dt);
    this.cam.z = damp(this.cam.z, v.z, 4, dt);
    this.camera.position.copy(this.cam);
    this.camera.lookAt(this.x + Math.sin(h) * 14, tall ? 2.6 - k0 * 1.6 : 2.2 - k0, this.z + Math.cos(h) * 14);
    this.sun.target.position.set(this.x, 0, this.z);
    this.sun.position.copy(U.uSunDir.value).multiplyScalar(60).add(this.sun.target.position);
  }
  private knock(m: string) {
    this.bump = 1.1;
    this.msg = m;
    this.hits++;
    sfx('choc', { v: 0.4 });
    if (m === 'nil_hippo') sfx('eau', { v: 0.5 });
  }
  private async cutTo(fn: () => void | Promise<void>) {
    dim.value = true;
    await wait(0.4);
    await fn();
    await wait(0.12);
    dim.value = false;
    await wait(0.3);
  }
  private lab(make: (end: (ok: boolean) => void) => Stage) {
    return new Promise<boolean>((res) => {
      void this.cutTo(async () => {
        let over = false;
        await this.g.sub(
          make((ok) => {
            if (over) return;
            over = true;
            void this.cutTo(() => {
              this.g.unsub();
            }).then(() => res(ok));
          }),
        );
      });
    });
  }
  /** Toura : soulever la pierre, charger, repartir. */
  private async arrive() {
    this.phase = 'pause';
    game.value = null;
    this.want = 0;
    music('calme', 0.8);
    caption.value = { text: t('t_arrive') };
    await wait(3);
    caption.value = null;
    while (!(await this.lab((end) => new LeverLab(this.g, false, end, true)))) await wait(0.2);
    learn('levier', 3);
    while (!(await this.lab((end) => new LoadLab(this.g, false, end)))) await wait(0.2);
    await this.cutTo(() => {
      this.cargo.visible = true;
      this.sailOn = true;
      this.hoist = 1;
      this.leg = 'nord';
      this.h = Math.PI;
      this.z = Z1 - 6;
      this.x = mid(this.z) + 6;
      this.first = true;
    });
    music('nil');
    this.ask();
  }
  private async home() {
    this.phase = 'pause';
    game.value = null;
    if (this.good === 2) learn('sons', 3);
    sfx('gagne', { v: 0.5, wet: 0.4 });
    await wait(1.2);
    this.end(true);
  }
  enter() {
    U.uFog.value.set(0.0011, 0.012, 0, 1);
    U.uFogCool.value.set('#c4ced2');
    U.uFogWarm.value.set('#f8dcab');
    U.uSunDir.value.set(-14, 30, 20).normalize();
    music('nil');
    ambience({ vent: 0.4 });
    if (this.time === 0) {
      place.value = { t: t('lieu_nil'), x: t('lieu_nil_x') };
      setTimeout(() => {
        place.value = null;
      }, 5000);
      setTimeout(() => this.ask(), 4200);
    }
  }
  back() {
    this.enter();
  }
  exit() {
    this.wash.stop();
    game.value = null;
    this.me.dispose();
    this.merer.dispose();
  }
}
const v = new Vector3();
