/* Banc d'essai : verser, tirer, noter. La courbe naît des essais du joueur. */
import { Color, DirectionalLight, HemisphereLight, Mesh, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { Engine, Stage } from '../../../engine/core/engine.ts';
import { clamp, damp, lerp, rng, smooth } from '../../../engine/core/math.ts';
import { Mesher, type V3 } from '../../../engine/geo/mesher.ts';
import { Particles } from '../../../engine/gfx/particles.ts';
import { U, worldMat } from '../../../engine/gfx/materials.ts';
import { game } from '../../../engine/game/play.ts';
import { loop, sfx } from '../../../engine/audio/audio.ts';
import * as E from '../props.ts';
import { men, mu, RAMP_SLOPE } from '../physics.ts';

export interface Sand {
  w: number;
  n: number | null;
  pts: [number, number, boolean][];
  slope: boolean;
  best: boolean;
  over: boolean;
  done: boolean;
  free: boolean;
  pour: (on: boolean) => void;
  dry: () => void;
  tilt: () => void;
  quit: () => void;
  msg: string;
}
const LEN = 4.4;
export class SandLab implements Stage {
  scene = new Scene();
  camera = new PerspectiveCamera(40, 1, 0.05, 60);
  expo = 1.3;
  private g: Engine;
  private sun = new DirectionalLight('#ffe0b0', 4.4);
  private drops = new Particles(120);
  private sledge!: Mesh;
  private bed!: Mesh;
  private pile!: Mesh;
  private rope!: Mesh;
  private z = -1.55;
  private v = 0;
  private w = 0;
  private shown = 0;
  private pouring = false;
  private grab: { y: number; f: number } | null = null;
  private slope = 0;
  private slopeT = 0;
  private root = new Mesh();
  private pts: Sand['pts'] = [];
  private msg = 'sable_1';
  private slide = loop('glisse');
  private water = loop('verse');
  private peak = 0;
  private moved = 0;
  private free: boolean;
  private end: (ok: boolean) => void;
  private ropeEnd = new Vector3(0, 0.3, 1.2);
  private acc = 0;
  private done = false;
  constructor(g: Engine, free: boolean, end: (ok: boolean) => void) {
    this.g = g;
    this.free = free;
    this.end = end;
    const s = this.sun;
    s.position.set(-3, 5, 2.5);
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    const c = s.shadow.camera;
    c.left = c.bottom = -4;
    c.right = c.top = 4;
    c.far = 20;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.03;
    this.scene.add(s, s.target, new HemisphereLight('#c4d2f2', '#b08858', 1.7), this.drops.mesh, this.root);
    this.scene.background = new Color('#c9b48c');
    const R = rng(4),
      m = new Mesher();
    m.color('#c2a67a').mat('soil').push().move(0, -0.42, 0).box(16, 0.3, 18, { sub: 2 }).pop();
    for (let i = 0; i < 26; i++)
      m.at(R.range(-4, 4), -0.13, R.range(-6, 5), 0, () => {
        if (Math.abs(m.m.elements[12]!) > 1.2) E.rock(m, R.range(0.05, 0.22), R);
      });
    m.at(-1.35, -0.12, 0.5, 0, () => E.jar(m, 0.62, E.PAL.potPale));
    m.at(-1.62, -0.12, 0.05, 0, () => E.jar(m, 0.5));
    m.at(1.5, -0.12, -0.7, 0, () => E.ropeCoil(m, 0.24));
    m.at(1.55, -0.12, 0.4, 0.4, () => E.basket(m, 0.24, 0.2, '#cbb48a', R));
    const st = new Mesh(m.build(), worldMat());
    st.receiveShadow = st.castShadow = true;
    this.scene.add(st);
    const b = new Mesher();
    b.color(E.PAL.wood, 0.1).mat('wood');
    for (const k of [-1, 1])
      b.push()
        .move(k * 0.66, -0.1, 0)
        .box(0.1, 0.24, LEN, { bevel: 0.02 })
        .pop();
    b.push()
      .move(0, -0.1, -LEN / 2)
      .box(1.42, 0.2, 0.1, { bevel: 0.02 })
      .pop()
      .push()
      .move(0, -0.1, LEN / 2)
      .box(1.42, 0.16, 0.1, { bevel: 0.02 })
      .pop();
    const tray = new Mesh(b.build(), worldMat());
    tray.castShadow = tray.receiveShadow = true;
    this.root.add(tray);
    const q = new Mesher();
    q.color('#d6bd92')
      .mat('sand', 0.5)
      .grid(
        -0.61,
        -LEN / 2 + 0.05,
        0.61,
        LEN / 2 - 0.05,
        20,
        60,
        (x, z) => 0.012 * Math.sin(x * 31 + z * 7) * Math.sin(z * 19),
      );
    this.bed = new Mesh(q.build(), worldMat());
    this.bed.receiveShadow = true;
    this.root.add(this.bed);
    const p = new Mesher();
    p.color('#e0c99f')
      .mat('sand', 0.4)
      .loft(
        Array.from({ length: 9 }, (_, i) =>
          Array.from({ length: 7 }, (_, j) => {
            const u = (i / 8 - 0.5) * 0.86,
              v = j / 6;
            return [u, Math.sin(v * Math.PI) * (1 - (u / 0.47) ** 2) * 0.13, (v - 0.2) * 0.34] as V3;
          }),
        ),
      );
    this.pile = new Mesh(p.build(), worldMat());
    this.pile.castShadow = this.pile.receiveShadow = true;
    this.root.add(this.pile);
    const k = new Mesher();
    k.scale(0.36);
    E.sledge(k, 2.6, 1.7);
    k.at(0, 0.24, -0.1, 0, () => E.block(k, 1.5, 1.15, 1.75, E.PAL.tura));
    this.sledge = new Mesh(k.build(), worldMat());
    this.sledge.castShadow = this.sledge.receiveShadow = true;
    this.root.add(this.sledge);
    this.rope = new Mesh(undefined, worldMat());
    this.rope.castShadow = true;
    this.root.add(this.rope);
    this.push();
  }
  private push() {
    const best = this.pts.some((p) => p[0] >= 3.8 && p[0] <= 6.2 && !p[2]),
      over = this.pts.some((p) => p[0] > 6.8);
    game.value = {
      n: 'sable',
      s: {
        w: this.w,
        n: this.grab ? men(this.w, this.slope) : null,
        pts: this.pts,
        slope: this.slopeT > 0,
        best,
        over,
        done: this.done,
        free: this.free,
        msg: this.msg,
        pour: (on: boolean) => {
          this.pouring = on;
          if (on) sfx('eau', { v: 0.2 });
        },
        dry: () => {
          this.w = 0;
          this.z = -1.55;
          this.msg = 'sable_2';
          sfx('signe', { v: 0.4 });
          this.push();
        },
        tilt: () => {
          this.slopeT = this.slopeT ? 0 : RAMP_SLOPE;
          this.z = -1.55;
          sfx('bois', { v: 0.4 });
          this.push();
        },
        quit: () => this.end(this.done),
      } satisfies Sand as unknown as Record<string, unknown>,
    };
  }
  down(_x: number, y: number) {
    this.grab = { y, f: 0 };
    this.peak = 0;
    this.moved = 0;
    sfx('touche', { v: 0.15 });
    return true;
  }
  drag(_x: number, y: number) {
    if (this.grab) this.grab.f = clamp((y - this.grab.y) / (this.g.h * 0.34), 0, 1.25);
  }
  up() {
    if (!this.grab) return;
    this.grab = null;
    if (this.moved > 0.35) this.record();
    this.push();
  }
  /** Note la mesure : dose d'eau, nombre d'hommes, à plat ou en pente. */
  private record() {
    const w = Math.round(this.w * 10) / 10,
      n = men(w, this.slopeT),
      sl = this.slopeT > 0;
    this.pts = [...this.pts.filter((p) => Math.abs(p[0] - w) > 0.35 || p[2] !== sl), [w, n, sl]];
    sfx('indice', { v: 0.4 });
    const P = this.pts,
      best = P.some((p) => p[0] >= 3.8 && p[0] <= 6.2),
      over = P.some((p) => p[0] > 6.8),
      dry = P.some((p) => p[0] < 1.4);
    this.msg =
      w > 6.8
        ? 'sable_trop'
        : best && over && dry
          ? 'sable_ok'
          : best
            ? 'sable_bon'
            : w < 1.4
              ? 'sable_sec'
              : 'sable_encore';
    if (best && over && dry && !this.done) {
      this.done = true;
      sfx('gagne', { v: 0.5, wet: 0.4 });
    }
  }
  resize(w: number, h: number) {
    this.camera.fov = h > w ? 46 : 34;
  }
  update(dt: number) {
    this.slope = damp(this.slope, this.slopeT * 1.7, 6, dt);
    this.root.rotation.x = this.slope;
    if (this.pouring && this.w < 10) {
      this.w = Math.min(10, this.w + dt * 2.3);
      this.water.set(0.3);
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * 0.9 - 0.45,
          z = this.z + 0.75 + Math.random() * 1.5;
        this.drops.add({ x: a, y: 0.95, z, vy: -1.4, g: 5, life: 0.42, size: 0.022, color: '#8fc3d6', alpha: 0.85 });
      }
    } else this.water.set(0);
    const need = mu(this.w) / 0.55,
      f = this.grab ? this.grab.f : 0,
      slip = f * 1.28 - need * 0.86 - Math.sin(this.slope) * 0.9;
    let a = 0;
    if (this.grab && slip > 0 && this.z < 1.25) a = 1.5 * slip + 0.12;
    this.v = damp(this.v, a, 9, dt);
    if (this.z > 1.25) this.v = 0;
    this.z += this.v * dt;
    this.moved += this.v * dt;
    if (this.grab) this.peak = Math.max(this.peak, f);
    if (!this.grab && this.z > 0.9) {
      this.z = damp(this.z, -1.56, 5, dt);
    }
    this.slide.set(clamp(this.v * 1.1, 0, 0.6), 0.9 + this.v * 0.3);
    this.shown = damp(this.shown, this.w, 6, dt);
    const wet = smooth(0, 5, this.shown),
      mud = smooth(6, 10, this.shown),
      c = (this.bed.material as unknown as { userData: { u: { uTintA: { value: Color } } } }).userData.u.uTintA.value;
    c.setRGB(lerp(1, 0.52, wet) - 0.1 * mud, lerp(1, 0.44, wet) - 0.1 * mud, lerp(1, 0.36, wet) - 0.08 * mud);
    (this.pile.material as unknown as { userData: { u: { uTintA: { value: Color } } } }).userData.u.uTintA.value.copy(
      c,
    );
    const j = this.grab && this.v < 0.05 && f > 0.1 ? Math.sin(performance.now() * 0.09) * 0.004 : 0;
    this.sledge.position.set(j, 0.005 - 0.045 * mud, this.z);
    this.pile.position.set(0, -0.01, this.z + 0.46);
    const h = (1 - wet) * (0.5 + Math.min(1.1, this.moved)) + mud * 0.7;
    this.pile.scale.set(1, Math.max(0.02, h), 0.6 + h * 0.5);
    this.pile.visible = h > 0.05;
    const tz = this.grab ? this.z + 0.62 + 0.5 + f * 0.9 : this.z + 1.25,
      ty = this.grab ? 0.42 + f * 0.1 : 0.05;
    this.ropeEnd.set(0, damp(this.ropeEnd.y, ty, 10, dt), damp(this.ropeEnd.z, tz, 14, dt));
    this.acc += dt;
    if (this.acc > 0.03) {
      this.acc = 0;
      const sag = this.grab ? 0.05 * (1 - f) : 0.1,
        m = new Mesher();
      m.color(E.PAL.rope).mat('rope');
      for (const s of [-1, 1])
        m.tube(
          [
            [s * 0.24, 0.12, this.z + 0.44],
            [s * 0.1, 0.16, this.z + 0.6],
          ],
          0.012,
          5,
        );
      m.tube(
        Array.from({ length: 9 }, (_, i) => {
          const t = i / 8;
          return [
            0,
            lerp(0.16, this.ropeEnd.y, t) - sag * Math.sin(t * Math.PI),
            lerp(this.z + 0.58, this.ropeEnd.z, t),
          ] as V3;
        }),
        0.016,
        6,
      );
      m.push()
        .move(0, this.ropeEnd.y, this.ropeEnd.z)
        .rotZ(Math.PI / 2)
        .move(0, -0.17, 0)
        .color('#8a5f38')
        .mat('wood')
        .cyl(0.026, 0.026, 0.34, 8, { bottom: true })
        .pop();
      this.rope.geometry.dispose();
      this.rope.geometry = m.build();
    }
    this.drops.update(dt);
    const tall = this.g.h > this.g.w;
    this.camera.position.set(tall ? 0.25 : -0.4, tall ? 3.5 : 2.5, tall ? 4.3 : 4.1);
    this.camera.lookAt(tall ? 0 : 1.15, tall ? -0.05 : 0.0, tall ? 0.55 : 0.25);
    if (!tall) this.camera.position.x = 0.9;
    this.camera.updateProjectionMatrix();
    this.sun.target.position.set(0, 0, 0);
    if (this.pouring || this.grab) this.push();
  }
  enter() {
    this.fog = U.uFog.value.w;
    U.uFog.value.w = 0;
    this.dir = U.uSunDir.value.clone();
    U.uSunDir.value.copy(this.sun.position).normalize();
  }
  private fog = 1;
  private dir = new Vector3();
  exit() {
    U.uFog.value.w = this.fog;
    U.uSunDir.value.copy(this.dir);
    this.slide.stop();
    this.water.stop();
    game.value = null;
  }
}
