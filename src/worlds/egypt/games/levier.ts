/* Le levier : glisser la pierre d'appui, puis peser sur la poutre. Trop loin, on ne soulève rien ; trop près, ça ne monte pas assez. */
import { Color, DirectionalLight, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { Engine, Stage } from '../../../engine/core/engine.ts';
import { clamp, damp, rng } from '../../../engine/core/math.ts';
import { Mesher } from '../../../engine/geo/mesher.ts';
import { U, worldMat } from '../../../engine/gfx/materials.ts';
import { makeSky } from '../../../engine/gfx/sky.ts';
import { game } from '../../../engine/game/play.ts';
import { save } from '../../../engine/game/state.ts';
import * as A from '../../../engine/char/anim.ts';
import { Person } from '../../../engine/char/person.ts';
import { sfx } from '../../../engine/audio/audio.ts';
import * as E from '../props.ts';
import { BEAM, leverForce, leverOk, leverRise, MAN, RUT, WEIGHT } from '../physics.ts';

export interface Lever {
  d: number;
  men: number;
  rise: number;
  p: number;
  msg: string;
  done: boolean;
  free: boolean;
  quit: () => void;
}
export class LeverLab implements Stage {
  scene = new Scene();
  camera = new PerspectiveCamera(36, 1, 0.05, 900);
  expo = 1.25;
  private g: Engine;
  private end: (ok: boolean) => void;
  private free: boolean;
  private sun = new DirectionalLight('#ffdba6', 4.5);
  private beam: Group = new Group();
  private slabs: Mesh[] = [];
  private yr = 1.1;
  private hand = new Vector3();
  private sled = new Group();
  private me: Person;
  private d = 1.15;
  private press = 0;
  private want = 0;
  private mode: 'stone' | 'beam' | null = null;
  private msg = 'lev_1';
  private done = false;
  private wedge: Mesh;
  private tried = false;
  private bend = 0;
  private k = 0;
  private reuse: boolean;
  constructor(g: Engine, free: boolean, end: (ok: boolean) => void, reuse = false) {
    this.g = g;
    this.end = end;
    this.free = free;
    this.reuse = reuse;
    if (reuse) {
      this.msg = 't_lever';
      this.d = 1.6;
    }
    const s = this.sun;
    s.position.set(-4, 7, 6);
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    const c = s.shadow.camera;
    c.left = c.bottom = -5;
    c.right = c.top = 5;
    c.far = 30;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.03;
    this.scene.add(
      s,
      s.target,
      new HemisphereLight('#b7c9ee', '#b98d5c', 1.6),
      makeSky({ zenith: '#2f6fb0', mid: '#86b4d6', horizon: '#e8dcc3', cloud: 0.7 }),
    );
    const R = rng(8),
      m = new Mesher();
    m.color(reuse ? '#e2d6bd' : '#cbb188')
      .mat(reuse ? 'soil' : 'sand')
      .grid(-9, -14, 9, 5, 60, 60, (x, z) => {
        const r = Math.exp(-(((x + 0.95) / 0.42) ** 2)) * Math.exp(-(((z - 0.05) / 0.5) ** 2));
        return -0.2 * r + 0.03 * Math.sin(x * 2 + z);
      });
    for (let i = 0; i < 24; i++) {
      const x = R.range(-7, 7),
        z = R.range(-9, -1.6);
      m.at(x, 0, z, 0, () => E.rock(m, R.range(0.06, 0.4), R));
    }
    for (const x of [-4.6, 3.2]) m.at(x, 0, -5 - x * 0.2, 0.2, () => E.block(m, 1.4, 0.95, 1.2, E.PAL.tura));
    if (reuse) {
      for (let i = 0; i < 5; i++)
        m.color(i % 2 ? '#fdf5e4' : '#efe3ca')
          .mat('stone', 3)
          .push()
          .move(-14 + i * 7, -0.5, -13 - (i % 2) * 2)
          .box(7.6, 7 + (i % 3) * 2.4, 5, { bevel: 0.3, sub: 4 })
          .pop();
      m.at(-3.4, 0, -4, 0.3, () => E.block(m, 1.5, 1, 1.4, E.PAL.tura));
      m.at(2.6, 0, 3.0, 0, () => E.ropeCoil(m, 0.3));
    }
    const st = new Mesh(m.build(), worldMat());
    st.receiveShadow = st.castShadow = true;
    this.scene.add(st);
    const k = new Mesher();
    if (reuse) k.at(0.42, 0, 0, 0, () => E.block(k, 1.75, 1.05, 1.5, E.PAL.tura, 0.4));
    else {
      k.rotY(Math.PI / 2);
      E.sledge(k, 2.7, 1.3);
      k.at(0, 0.24, -0.1, 0, () => E.block(k, 1.2, 0.95, 1.7, E.PAL.tura, 0.4));
    }
    const sl = new Mesh(k.build(), worldMat());
    sl.castShadow = sl.receiveShadow = true;
    this.sled.add(sl);
    sl.position.set(-1.35, 0, 0);
    this.sled.position.set(-0.7, 0, -0.35);
    this.scene.add(this.sled);
    const b = new Mesher();
    b.push()
      .move(BEAM / 2, 0, 0)
      .call(() => E.beam(b, BEAM + 0.16, 0.062, 0.05))
      .pop();
    const bm = new Mesh(b.build(), worldMat());
    bm.castShadow = bm.receiveShadow = true;
    this.beam.add(bm);
    this.scene.add(this.beam);
    for (let i = 0; i < 5; i++) {
      const q = new Mesher(),
        z = rng(20 + i);
      q.color(['#b9a486', '#cbb795', '#a9946f', '#c2ab84', '#b7a07a'][i]!)
        .mat('stone')
        .push()
        .rotY(z.range(-0.3, 0.3))
        .box(0.6 - i * 0.055, 0.13, 0.5 - i * 0.04, { bevel: 0.035, sub: 2 })
        .pop();
      const e = new Mesh(q.build(), worldMat());
      e.castShadow = e.receiveShadow = true;
      this.slabs.push(e);
      this.scene.add(e);
    }
    const w = new Mesher();
    w.color('#d9c8a6').mat('stone').box(0.42, 0.12, 0.34, { bevel: 0.02 });
    this.wedge = new Mesh(w.build(), worldMat());
    this.wedge.castShadow = true;
    this.wedge.visible = false;
    this.scene.add(this.wedge);
    this.me = new Person(save.value!.look, 256);
    this.me.rotation.y = -Math.PI / 2;
    this.me.play((p) => A.press(p, clamp(this.k), Math.sin(performance.now() * 0.03) * this.bend * 1.6), 0);
    this.me.position.set(2.4, 0, 0.15);
    this.scene.add(this.me);
    this.me.update(0.001);
    this.me.updateMatrixWorld(true);
    this.yr = this.grip().y;
    this.push();
  }
  private push() {
    game.value = {
      n: 'levier',
      s: {
        d: this.d,
        men: Math.max(0.1, leverForce(this.d) / MAN),
        rise: leverRise(this.d),
        p: this.press,
        msg: this.msg,
        done: this.done,
        free: this.free,
        quit: () => this.end(this.done),
      } satisfies Lever as unknown as Record<string, unknown>,
    };
  }
  /** Convertit l'écran en position le long de la poutre. */
  private at(x: number, y: number) {
    const v = new Vector3((x / this.g.w) * 2 - 1, -(y / this.g.h) * 2 + 1, 0.5)
        .unproject(this.camera)
        .sub(this.camera.position)
        .normalize(),
      t = (0.15 - this.camera.position.z) / v.z;
    return { x: this.camera.position.x + v.x * t + 0.95, y: this.camera.position.y + v.y * t };
  }
  down(x: number, y: number) {
    if (this.done) return true;
    const p = this.at(x, y);
    this.mode = p.x > BEAM * 0.6 ? 'beam' : 'stone';
    if (this.mode === 'stone' && this.press < 0.05) this.d = clamp(p.x, 0.14, 1.75);
    this.y0 = y;
    sfx('touche', { v: 0.15 });
    return true;
  }
  private y0 = 0;
  drag(x: number, y: number) {
    if (this.done) return;
    if (this.mode === 'stone' && this.press < 0.05) {
      this.d = clamp(this.at(x, y).x, 0.14, 1.75);
      if (this.msg === 'lev_1') this.msg = 'lev_2';
    } else if (this.mode === 'beam') this.want = clamp((y - this.y0) / (this.g.h * 0.16));
  }
  up() {
    if (this.mode === 'beam' && !this.done) {
      if (this.want > 0.6) {
        const F = leverForce(this.d),
          r = leverRise(this.d);
        this.tried = true;
        this.msg = F > WEIGHT ? 'lev_loin' : r < RUT ? 'lev_pres' : 'lev_ok';
      }
      this.want = 0;
    }
    this.mode = null;
    this.push();
  }
  /** Milieu des deux mains. */
  private grip() {
    const a = this.me.bone('handL').getWorldPosition(new Vector3()),
      b = this.me.bone('handR').getWorldPosition(this.hand);
    return b.add(a).multiplyScalar(0.5);
  }
  resize(w: number, h: number) {
    this.camera.fov = h > w ? 50 : 34;
  }
  update(dt: number) {
    const F = leverForce(this.d),
      max = F <= WEIGHT ? 1 : clamp((WEIGHT / F) ** 2 * 0.18),
      goal = this.done ? 1 : Math.min(this.want, max);
    this.bend = this.want > max + 0.05 ? 1 : 0;
    this.press = damp(this.press, goal, 7, dt);
    this.k = this.done ? damp(this.k, 0, 2, dt) : damp(this.k, this.want * (F <= WEIGHT ? 1 : 0.55), 7, dt);
    const rise = leverRise(this.d) * this.press;
    if (!this.done && this.want > 0.92 && this.press > 0.93 && leverOk(this.d)) {
      this.done = true;
      this.msg = this.reuse ? 'lev_fin2' : 'lev_fin';
      this.wedge.visible = true;
      sfx('choc', { v: 0.4 });
      sfx('gagne', { v: 0.45, wet: 0.4, at: 0.3 });
    }
    if (this.bend && Math.random() < dt * 3) sfx('craque', { v: 0.18 });
    /* la poutre passe par la pierre d'appui et par les mains : on pose l'appui à la hauteur que la géométrie impose */
    this.me.update(dt);
    this.me.updateMatrixWorld(true);
    const h = this.grip().y,
      y0 = 0.02,
      yf = y0 + ((this.yr - y0) * this.d) / BEAM,
      x = -0.95 + this.d,
      ang = Math.atan2(h - yf, BEAM - this.d) - (this.bend ? 0.012 * Math.sin(performance.now() * 0.04) : 0);
    this.beam.rotation.z = ang;
    this.beam.position.set(x - Math.cos(ang) * this.d, yf - Math.sin(ang) * this.d - 0.06, 0.15);
    this.slabs.forEach((q, i) => {
      const top = yf - 0.07,
        y = i * 0.13;
      q.visible = y < top - 0.02;
      q.position.set(x, y - 0.02, 0.15);
      q.scale.y = Math.min(1, Math.max(0.2, (top - y + 0.02) / 0.13));
    });
    this.me.position.x = -0.95 + BEAM * Math.cos(ang) + 0.5;
    const lift = this.done ? RUT + 0.06 : rise;
    if (this.reuse) this.sled.rotation.z = lift / 1.75;
    else this.sled.rotation.z = Math.atan2(-0.09 + lift, 2.6);
    this.wedge.position.set(-1.02, this.reuse ? -0.02 : -0.06, 0.1);

    const tall = this.g.h > this.g.w;
    this.camera.position.set(tall ? -3.1 : -0.6, tall ? 2.6 : 1.7, tall ? 6.8 : 5.6);
    this.camera.lookAt(tall ? 0.6 : 0.9, tall ? 0.3 : 0.62, 0);
    this.camera.updateProjectionMatrix();
    this.sun.target.position.set(0, 0, 0);
    if (this.mode || Math.abs(goal - this.press) > 0.01) this.push();
    void this.tried;
  }
  enter() {
    this.dir = U.uSunDir.value.clone();
    U.uSunDir.value.copy(this.sun.position).normalize();
  }
  private dir = new Vector3();
  exit() {
    U.uSunDir.value.copy(this.dir);
    game.value = null;
    this.me.dispose();
    void Color;
  }
}
