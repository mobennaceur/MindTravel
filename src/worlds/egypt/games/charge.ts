/* Charger la barge : elle s'enfonce, elle penche, elle répond à chaque lot posé. */
import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
} from 'three';
import type { Engine, Stage } from '../../../engine/core/engine.ts';
import { damp, rng } from '../../../engine/core/math.ts';
import { Mesher } from '../../../engine/geo/mesher.ts';
import { Particles } from '../../../engine/gfx/particles.ts';
import { U, worldMat } from '../../../engine/gfx/materials.ts';
import { makeWater } from '../../../engine/gfx/water.ts';
import { makeSky } from '../../../engine/gfx/sky.ts';
import { game } from '../../../engine/game/play.ts';
import { sfx } from '../../../engine/audio/audio.ts';
import * as E from '../props.ts';
import { draft, freeboard, lean, loadOk, SAFE, type Cargo } from '../physics.ts';
import type { Load } from '../../../ui/games.tsx';

const CX = 1.42,
  CZ = 2.5,
  DECK = 0.46;
export class LoadLab implements Stage {
  scene = new Scene();
  camera = new PerspectiveCamera(40, 1, 0.1, 900);
  expo = 1.25;
  private g: Engine;
  private lab: boolean;
  private end: (ok: boolean) => void;
  private sun = new DirectionalLight('#ffdba6', 4.6);
  private boat = new Group();
  private lots: { c: Cargo; m: Mesh; y: number }[] = [];
  private std = worldMat();
  private fx = new Particles(80);
  private y = 0;
  private r = 0;
  private p = 0;
  private t = 0;
  private msg = 'ch_1';
  private slots: Mesh;
  private over = false;
  constructor(g: Engine, lab: boolean, end: (ok: boolean) => void) {
    this.g = g;
    this.lab = lab;
    this.end = end;
    const s = this.sun;
    s.position.set(-6, 10, 8);
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    const c = s.shadow.camera;
    c.left = c.bottom = -12;
    c.right = c.top = 12;
    c.far = 50;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.04;
    this.scene.add(
      s,
      s.target,
      new HemisphereLight('#b7c9ee', '#b98d5c', 1.6),
      makeSky({ zenith: '#2f6fb0', mid: '#86b4d6', horizon: '#e8dcc3', cloud: 0.7 }),
      this.boat,
      this.fx.mesh,
    );
    const R = rng(6);
    const q = new Mesher();
    for (let z = -15; z < 15; z += 1.7)
      for (let x = -11; x < -3.4; x += 1.9)
        q.color('#e4d6b8', 0.1)
          .mat('stone')
          .push()
          .move(x, -1.2, z)
          .box(1.85, 2.15, 1.66, { bevel: 0.04, sub: 1 })
          .pop();
    for (let i = 0; i < 9; i++)
      q.at(-6.6 - (i % 3) * 1.5, 0.95, -5 + Math.floor(i / 3) * 4 + R.range(-0.3, 0.3), R.range(-0.1, 0.1), () => {
        E.block(q, 1.2, 0.85, 1.1, E.PAL.tura);
      });
    q.color('#f3e8d2').mat('stone', 5).push().move(-30, -2, 0).box(30, 26, 90, { bevel: 2, taper: 8, sub: 8 }).pop();
    const st = new Mesh(q.build(), this.std);
    st.castShadow = st.receiveShadow = true;
    this.scene.add(st);
    const wm = new Mesher();
    wm.grid(-60, -60, 60, 60, 20, 20, () => 0);
    const wg = wm.build();
    const wx = wg.getAttribute('ax');
    for (let i = 0; i < wx.count; i++) wx.setX(i, 235);
    this.scene.add(
      makeWater(wg, { deep: '#1f5a63', shallow: '#7f9a72', sky: '#5f9ac4', horizon: '#d9d7c4', flow: [0, -0.5] }),
    );
    const b = new Mesher();
    E.boat(b, 17, 5.2, { mast: false });
    const bm = new Mesh(b.build(), this.std);
    bm.castShadow = bm.receiveShadow = true;
    this.boat.add(bm);
    const sl = new Mesher();
    sl.mat('flat').color('#ffe2a4');
    for (const x of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        const w = 0.6,
          d = 1.08,
          X = x * CX,
          Z = z * CZ;
        for (const [x0, z0, x1, z1] of [
          [-w, -d, w, -d],
          [w, -d, w, d],
          [w, d, -w, d],
          [-w, d, -w, -d],
        ] as const)
          sl.tube(
            [
              [X + x0, DECK + 0.03, Z + z0],
              [X + x1, DECK + 0.03, Z + z1],
            ],
            0.025,
            4,
          );
      }
    this.slots = new Mesh(sl.build(), this.std);
    this.boat.add(this.slots);
    this.push();
  }
  private get cargo() {
    return this.lots.map((l) => l.c);
  }
  private push() {
    const l = lean(this.cargo),
      n = this.lots.length,
      f = freeboard(n),
      ok = loadOk(this.cargo);
    this.msg = !n
      ? 'ch_1'
      : f < SAFE
        ? 'ch_trop'
        : ok
          ? 'ch_ok'
          : n >= 3 && Math.abs(l.heel) > 2
            ? 'ch_gite'
            : n >= 4 && Math.abs(l.trim) > 1
              ? 'ch_nez'
              : 'ch_1';
    if (ok && !this.over) {
      this.over = true;
      sfx('gagne', { v: 0.45, wet: 0.4 });
    }
    if (!ok) this.over = false;
    game.value = {
      n: 'charge',
      s: {
        n,
        free: f,
        heel: l.heel,
        trim: l.trim,
        msg: this.msg,
        ok,
        lab: this.lab,
        end: () => this.end(true),
      } satisfies Load as unknown as Record<string, unknown>,
    };
  }
  tap(x: number, y: number) {
    const r = new Raycaster();
    r.setFromCamera(new Vector2((x / this.g.w) * 2 - 1, -(y / this.g.h) * 2 + 1), this.camera);
    const p = new Vector3();
    if (!r.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -(DECK + 0.4 + this.y)), p)) return;
    const c = Math.round(p.x / CX),
      q = Math.round(p.z / CZ);
    if (Math.abs(c) > 1 || Math.abs(q) > 1) return;
    const k = this.lots.findIndex((l) => l.c.c === c && l.c.r === q);
    if (k >= 0) {
      const [l] = this.lots.splice(k, 1);
      this.boat.remove(l!.m);
      l!.m.geometry.dispose();
      sfx('bois', { v: 0.35 });
    } else {
      const m = new Mesher(),
        R = rng(c * 7 + q * 3 + 40);
      for (const [a, b, h] of [
        [-0.3, -0.5, 0],
        [0.3, -0.5, 0],
        [-0.3, 0.5, 0],
        [0.3, 0.5, 0],
        [0, 0, 0.44],
      ] as const)
        m.at(a, h, b, R.range(-0.05, 0.05), () => {
          E.block(m, 0.56, 0.44, 0.92, E.PAL.tura);
        });
      const k2 = new Mesh(m.build(), this.std);
      k2.castShadow = k2.receiveShadow = true;
      k2.position.set(c * CX, DECK + 2.2, q * CZ);
      this.boat.add(k2);
      this.lots.push({ c: { c: c as -1, r: q as -1 }, m: k2, y: 2.2 });
      sfx('choc', { v: 0.35 });
    }
    this.push();
  }
  down() {
    return false;
  }
  resize(w: number, h: number) {
    this.camera.fov = h > w ? 52 : 34;
  }
  update(dt: number) {
    this.t += dt;
    const l = lean(this.cargo),
      n = this.lots.length;
    for (const q of this.lots) {
      q.y = Math.max(0, q.y - dt * 7);
      q.m.position.y = DECK + q.y;
    }
    this.y = damp(this.y, -(draft(n) - draft(0)) * 0.95, 2.4, dt);
    this.r = damp(this.r, (10 * Math.tanh(l.heel / 14) * Math.PI) / 180, 2.2, dt);
    this.p = damp(this.p, (5 * Math.tanh(l.trim / 6) * Math.PI) / 180, 2.2, dt);
    /* borné à l'image : au-delà, le bateau aurait déjà chaviré */ this.boat.position.y =
      0.12 + this.y + Math.sin(this.t * 0.9) * 0.03;
    this.boat.rotation.set(this.p, 0, -this.r + Math.sin(this.t * 0.7) * 0.008);
    if (freeboard(n) < SAFE && Math.random() < dt * 22) {
      const s = Math.random() < 0.5 ? -1 : 1;
      this.fx.add({
        x: s * 2.5,
        y: 0.2,
        z: (Math.random() - 0.5) * 7,
        vx: -s * 0.9,
        vy: 1.4,
        g: 5,
        life: 0.6,
        size: 0.09,
        color: '#cfe6ee',
        alpha: 0.7,
      });
    }
    this.fx.update(dt);
    const tall = this.g.h > this.g.w;
    this.camera.position.set(tall ? 6.4 : 8.4, tall ? 12.5 : 7.4, tall ? 11.5 : 9.4);
    this.camera.lookAt(0, tall ? -1.8 : -0.4, tall ? 0.6 : 0.2);
    this.camera.updateProjectionMatrix();
    this.sun.target.position.set(0, 0, 0);
  }
  enter() {
    this.keep = [U.uFog.value.w, U.uSunDir.value.clone()];
    U.uFog.value.w = 1;
    U.uSunDir.value.copy(this.sun.position).normalize();
  }
  private keep: [number, Vector3] = [1, new Vector3()];
  exit() {
    U.uFog.value.w = this.keep[0];
    U.uSunDir.value.copy(this.keep[1]);
    game.value = null;
    void Color;
  }
}
