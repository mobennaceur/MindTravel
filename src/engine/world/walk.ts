/* Scène à pied : joueur, caméra, points d'interaction, habitants, plans de caméra. La bibliothèque et Gizeh en héritent. */
import { signal } from '@preact/signals';
import { DirectionalLight, HemisphereLight, Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';
import { clamp, damp, dampAngle, easeInOut, lerp, wrapPi } from '../core/math.ts';
import type { Engine, Stage } from '../core/engine.ts';
import type { Input } from '../core/input.ts';
import { settings } from '../game/state.ts';
import type { Txt } from '../game/i18n.ts';
import * as A from '../char/anim.ts';
import { Person, type Move } from '../char/person.ts';
import type { Look } from '../char/body.ts';
import { Particles } from '../gfx/particles.ts';
import { U } from '../gfx/materials.ts';
import { Space } from './collide.ts';

export interface Spot {
  id: string;
  at: Vector3;
  r?: number;
  verb: Txt;
  name?: Txt;
  on: () => void;
  when?: () => boolean;
  prio?: number;
  h?: number;
  quiet?: boolean;
  follow?: Object3D;
}
/** Ce que la Lentille sait dire d'un endroit. */
export interface Glass {
  id: string;
  at: Vector3;
  r: number;
  follow?: Object3D;
  when?: () => boolean;
}
export class Stop extends Error {
  constructor() {
    super('scène quittée');
  }
}

/* Ce que l'interface affiche par-dessus la scène. */
export const active = signal<Spot | null>(null);
export const marks = signal<{ id: string; x: number; y: number; k: number; on: boolean }[]>([]);
/** Une mise en scène est en cours : l'interface s'efface. */
export const cinema = signal(false);
export const bubbles = signal<{ id: string; x: number; y: number; text: string; a: number }[]>([]);

const v = new Vector3(),
  v2 = new Vector3(),
  REST_MOVE: Move = (p, t) => {
    A.idle(p, t);
  };
export class WalkStage implements Stage {
  scene = new Scene();
  camera = new PerspectiveCamera(50, 1, 0.08, 2400);
  walk = true;
  space = new Space();
  me!: Person;
  people: Npc[] = [];
  spots: Spot[] = [];
  glasses: Glass[] = [];
  dust = new Particles(160);
  glow = new Particles(120, true);
  sun = new DirectionalLight('#fff', 4);
  sky = new HemisphereLight('#fff', '#a87', 1.5);
  expo = 1.25;
  g: Engine;
  input: Input;
  dead = false;
  yaw = 0;
  pitch = 0.16;
  dist = 4.4;
  private vel = 0;
  private ph = 0;
  private heading = 0;
  private free = 0;
  private camPos = new Vector3();
  private look = new Vector3();
  private near = 1;
  private waits: { ok: () => boolean; yes: () => void; no: (e: Error) => void }[] = [];
  private shot: {
    p0: Vector3;
    t0: Vector3;
    f0: number;
    p: Vector3;
    t: Vector3;
    f: number;
    d: number;
    k: number;
    done: () => void;
  } | null = null;
  private hold = false;
  goal: Vector3 | null = null;
  private step = 0;
  speedK = 1;
  range = 26;
  shadowR = 26;
  /** Cache le joueur pendant un gros plan. */ ghost = false;
  /** Vue à hauteur d'yeux, pour la Lentille. */ eye = false;
  private bark = 0;
  onStep: (hard: boolean) => void = () => {};
  solid = false;
  constructor(g: Engine, input: Input) {
    this.g = g;
    this.input = input;
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(
      settings.value.quality === 'basse' ? 1024 : 2048,
      settings.value.quality === 'basse' ? 1024 : 2048,
    );
    s.shadow.bias = -0.00012;
    s.shadow.normalBias = 0.022;
    this.scene.add(s, s.target, this.sky, this.dust.mesh, this.glow.mesh);
  }
  hero(look: Look, x: number, z: number, ry: number) {
    if (this.me) {
      this.scene.remove(this.me);
      this.me.dispose();
    }
    this.me = new Person(look, 256);
    this.me.play(REST_MOVE, 0);
    this.scene.add(this.me);
    this.warp(x, z, ry);
  }
  warp(x: number, z: number, ry: number) {
    this.me.position.set(x, this.space.ground(x, z), z);
    this.me.rotation.y = this.heading = ry;
    this.yaw = ry + Math.PI;
    this.vel = 0;
    this.goal = null;
    this.snap();
  }
  private snap() {
    this.aim(v, v2);
    this.camPos.copy(v);
    this.look.copy(v2);
    this.camera.position.copy(v);
    this.camera.lookAt(v2);
  }
  /** Position idéale de la caméra et point visé. */
  private aim(p: Vector3, t: Vector3) {
    if (this.eye) {
      const c = Math.cos(this.pitch);
      p.copy(this.me.position);
      p.y += 1.58 * this.me.h;
      t.set(p.x - Math.sin(this.yaw) * c, p.y - Math.sin(this.pitch), p.z - Math.cos(this.yaw) * c);
      return;
    }
    const tall = this.g.h > this.g.w,
      h = this.me.h;
    t.copy(this.me.position);
    t.y += (tall ? 1.42 : 1.3) * h;
    const d = this.dist * this.near,
      c = Math.cos(this.pitch);
    p.set(t.x + Math.sin(this.yaw) * c * d, t.y + Math.sin(this.pitch) * d + 0.12, t.z + Math.cos(this.yaw) * c * d);
  }
  resize(w: number, h: number) {
    this.camera.fov = h > w ? 62 : 46;
    this.camera.updateProjectionMatrix();
  }

  /* ---- attente et mise en scène ---- */
  until(ok: () => boolean) {
    return new Promise<void>((yes, no) => {
      if (this.dead) no(new Stop());
      else this.waits.push({ ok, yes, no });
    });
  }
  sleep(s: number) {
    let t = s;
    return this.until(() => (t -= this.lastDt) <= 0);
  }
  private lastDt = 0;
  /** Plan de caméra : rejoint une position et un regard. La caméra y reste jusqu'à release(). */
  cut(p: Vector3 | [number, number, number], t: Vector3 | [number, number, number], d = 1.2, fov?: number) {
    const P = Array.isArray(p) ? new Vector3(...p) : p.clone(),
      T = Array.isArray(t) ? new Vector3(...t) : t.clone();
    this.hold = true;
    if (d <= 0) {
      this.camPos.copy(P);
      this.look.copy(T);
      if (fov) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
      this.shot = null;
      return Promise.resolve();
    }
    return new Promise<void>((done) => {
      this.shot = {
        p0: this.camPos.clone(),
        t0: this.look.clone(),
        f0: this.camera.fov,
        p: P,
        t: T,
        f: fov ?? this.camera.fov,
        d,
        k: 0,
        done,
      };
    });
  }
  release(d = 0.9) {
    if (!this.hold) return;
    this.aim(v, v2);
    const f = this.g.h > this.g.w ? 62 : 46;
    if (d <= 0) {
      this.hold = false;
      this.camera.fov = f;
      this.camera.updateProjectionMatrix();
      this.snap();
      return;
    }
    void this.cut(v, v2, d, f).then(() => {
      this.hold = false;
    });
  }
  get staged() {
    return this.hold;
  }
  /** Plan de dialogue : au-dessus de l'épaule, visage de l'interlocuteur dans le haut de l'image. */
  face(n: Person, d = 0.8) {
    const a = this.me.position,
      b = n.position,
      dx = b.x - a.x,
      dz = b.z - a.z,
      l = Math.hypot(dx, dz) || 1,
      ux = dx / l,
      uz = dz / l,
      tall = this.g.h > this.g.w,
      hy = b.y + 1.56 * n.h,
      k = tall ? 1.92 : 1.85,
      side = 0.46;
    const p: [number, number, number] = [b.x - ux * k + uz * side, hy + 0.1, b.z - uz * k - ux * side],
      t: [number, number, number] = [
        b.x + uz * (tall ? 0.02 : 0.32),
        hy - (tall ? 0.27 : 0.12),
        b.z - ux * (tall ? 0.02 : 0.32),
      ];
    return this.cut(p, t, d, tall ? 42 : 34);
  }

  tap(x: number, y: number) {
    // toucher un repère, ou marcher vers un point en commandes simplifiées
    let best: Spot | null = null,
      bd = 54;
    for (const s of this.spots) {
      if (s.when && !s.when()) continue;
      const q = this.screen(this.where(s, v), v2);
      if (q.z > 1) continue;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (best && !this.input.locked) {
      const d = this.where(best, v).distanceTo(this.me.position);
      if (d < (best.r ?? 2.1) + 0.9) {
        this.use(best);
        return;
      }
      if (settings.value.simple) {
        this.go(v, best);
        return;
      }
    }
    if (settings.value.simple && !this.input.locked) {
      const p = this.pick(x, y);
      if (p) {
        this.go(p);
        this.glow.add({ x: p.x, y: p.y + 0.1, z: p.z, size: 0.2, grow: 0.9, life: 0.6, color: '#ffd98a', alpha: 0.8 });
      }
    }
  }
  private goalSpot: Spot | null = null;
  private legs: [number, number][] = [];
  private again = 0;
  /** Marche seul jusqu'à un point, ou jusqu'à quelqu'un pour lui parler, en contournant les obstacles. */
  go(p: Vector3, spot: Spot | null = null) {
    this.goal = p.clone();
    this.goalSpot = spot;
    this.again = this.turns = 0;
    this.plan();
  }
  private plan() {
    this.legs = this.space.route(
      this.me.position,
      this.goal!,
      0.32,
      this.people
        .filter((n) => n.solid && n.p.position.distanceTo(this.goal!) > 1)
        .map((n) => ({ x: n.p.position.x, z: n.p.position.z, r: 0.3 })),
    );
  }
  use(s: Spot) {
    this.goal = null;
    this.input.used++;
    const p = this.where(s, v);
    if (!s.quiet) {
      this.heading = Math.atan2(p.x - this.me.position.x, p.z - this.me.position.z);
    }
    s.on();
  }
  where(s: { at: Vector3; follow?: Object3D; h?: number }, o: Vector3) {
    if (s.follow) {
      s.follow.getWorldPosition(o);
      o.add(s.at);
    } else o.copy(s.at);
    return o;
  }
  screen(p: Vector3, o: Vector3) {
    o.copy(p).project(this.camera);
    o.x = (o.x * 0.5 + 0.5) * this.g.w;
    o.y = (-o.y * 0.5 + 0.5) * this.g.h;
    return o;
  }
  /** Point du sol sous un point de l'écran. */
  pick(x: number, y: number) {
    v.set((x / this.g.w) * 2 - 1, -(y / this.g.h) * 2 + 1, 0.5)
      .unproject(this.camera)
      .sub(this.camera.position)
      .normalize();
    const o = this.camera.position;
    for (let t = 1; t < 60; t += 0.2) {
      const X = o.x + v.x * t,
        Y = o.y + v.y * t,
        Z = o.z + v.z * t;
      if (Y <= this.space.ground(X, Z, this.me.position.y + 1.5))
        return new Vector3(X, this.space.ground(X, Z, this.me.position.y + 1.5), Z);
    }
    return null;
  }

  update(dt: number) {
    this.lastDt = dt;
    const S = settings.value,
      I = this.input,
      m = this.me;
    for (const w of [...this.waits])
      if (w.ok()) {
        this.waits.splice(this.waits.indexOf(w), 1);
        w.yes();
      }
    /* marche */
    const d = I.locked || this.hold ? { x: 0, y: 0 } : I.dir();
    let sp = Math.hypot(d.x, d.y),
      dir = 0;
    if (sp > 0.02) {
      this.goal = null;
      dir = Math.atan2(d.x, d.y) + this.yaw;
    } else if (this.goal && !I.locked && !this.hold) {
      const s = this.goalSpot,
        gd = Math.hypot(this.goal.x - m.position.x, this.goal.z - m.position.z),
        r = s?.r ?? 2.1;
      while (
        this.legs.length &&
        Math.hypot(this.legs[0]![0] - m.position.x, this.legs[0]![1] - m.position.z) <
          (this.legs.length > 1 ? 0.5 : 0.3)
      )
        this.legs.shift();
      const q = this.legs[0];
      if (!q || gd < (s ? Math.max(1.5, r - 0.5) : 0.3)) {
        this.goal = null;
        this.goalSpot = null;
        if (s && gd < r + 0.9 && (!s.when || s.when())) this.use(s);
      } else {
        const gx = q[0] - m.position.x,
          gz = q[1] - m.position.z;
        sp = gd > 4 ? 1 : 0.55;
        this.sideT -= dt;
        dir = Math.atan2(gx, gz) + (this.sideT > 0 ? this.side : 0) + this.dodge(Math.atan2(gx, gz), gd);
      }
    }
    const target = sp < 0.02 ? 0 : (sp < 0.62 ? 0.7 + sp * 1.9 : lerp(1.88, 4.7, (sp - 0.62) / 0.38)) * this.speedK;
    this.vel = damp(this.vel, target, target > this.vel ? 7 : 11, dt);
    if (sp > 0.02) this.heading = dampAngle(this.heading, dir, 11, dt);
    m.rotation.y = dampAngle(m.rotation.y, this.heading, 14, dt);
    if (this.vel > 0.04) {
      const px = m.position.x,
        pz = m.position.z,
        st = this.vel * dt;
      m.position.x += Math.sin(m.rotation.y) * st;
      m.position.z += Math.cos(m.rotation.y) * st;
      this.space.resolve(m.position, 0.29);
      for (const n of this.people)
        if (n.solid) {
          const dx = m.position.x - n.p.position.x,
            dz = m.position.z - n.p.position.z,
            l = Math.hypot(dx, dz);
          if (l < 0.58 && l > 1e-3 && Math.abs(m.position.y - n.p.position.y) < 1.5) {
            /* on contourne les gens au lieu de buter dessus */ const h = m.rotation.y,
              w = Math.sin(h) * dz - Math.cos(h) * dx >= 0 ? -1 : 1,
              q = st * 0.7;
            m.position.x = n.p.position.x + (dx / l) * 0.58 + (dz / l) * w * q;
            m.position.z = n.p.position.z + (dz / l) * 0.58 - (dx / l) * w * q;
          }
        }
      if (!this.space.inside(m.position.x, m.position.z)) {
        if (this.space.inside(m.position.x, pz)) m.position.z = pz;
        else if (this.space.inside(px, m.position.z)) m.position.x = px;
        else {
          m.position.x = px;
          m.position.z = pz;
        }
      }
      const real = Math.hypot(m.position.x - px, m.position.z - pz) / dt;
      if (this.goal && real < this.vel * 0.4) {
        this.stuck += dt;
        if (this.stuck > 0.2) {
          this.stuck = 0;
          if (++this.turns > 5) {
            this.turns = 0;
            if (++this.again > 3) this.goal = null;
            else this.plan();
          } else {
            this.side = (this.turns % 2 ? 1 : -1) * 1.25;
            this.sideT = 0.3 + this.turns * 0.16;
          }
        }
      } else {
        this.stuck = 0;
        if (this.sideT < -1.5) this.turns = 0;
      }
      const run = clamp((this.vel - 2) / 2.4),
        stride = lerp(1.32, 2.5, run);
      this.ph += (Math.min(real, this.vel) * dt) / (stride * m.h);
      const k = Math.floor(this.ph * 2 + 0.06);
      if (k !== this.step) {
        this.step = k;
        this.onStep(this.solid);
        if (run > 0.3 && !this.solid && !S.calm)
          for (let i = 0; i < 2; i++)
            this.dust.add({
              x: m.position.x + (Math.random() - 0.5) * 0.2,
              y: m.position.y + 0.06,
              z: m.position.z + (Math.random() - 0.5) * 0.2,
              vx: -Math.sin(m.rotation.y) * 0.5,
              vy: 0.35,
              vz: -Math.cos(m.rotation.y) * 0.5,
              size: 0.08,
              grow: 0.5,
              life: 0.7,
              alpha: 0.22,
              drag: 2,
            });
      }
    }
    if (this.playing === 'walk') {
      if (this.vel > 0.12) {
        const self = this;
        m.play(
          (this.moveWalk ??= (p) => A.gait(p, self.ph, clamp((self.vel - 2) / 2.4), clamp(self.vel / 1.1, 0.25, 1))),
          0.2,
        );
      } else m.play(REST_MOVE, 0.32);
    }
    const gy = this.space.ground(m.position.x, m.position.z, m.position.y);
    m.position.y = damp(m.position.y, gy, 16, dt);
    m.update(dt);
    /* caméra */
    if (!this.hold) {
      const tall = this.g.h > this.g.w,
        sens = 0.0052 * S.sens;
      if (I.lookX || I.lookY) {
        this.yaw -= I.lookX * sens;
        this.pitch = clamp(this.pitch + I.lookY * sens * 0.8, -0.32, 1.05);
        this.free = 1.6;
      }
      this.dist = clamp(this.dist * I.zoom, 2.4, 7.5);
      this.free -= dt;
      if ((this.free < 0 || S.simple) && this.vel > 0.8) {
        const back = wrapPi(m.rotation.y + Math.PI - this.yaw);
        if (Math.abs(back) < 2.5) this.yaw += back * (1 - Math.exp(-(S.simple ? 1.6 : 0.75) * dt));
        this.pitch = damp(this.pitch, 0.15, 0.6, dt);
      }
      this.near = 1;
      this.aim(v, v2);
      if (!this.eye) {
        const f = this.space.clear(v2.x, v2.z, v.x, v.z, v2.y - 0.1, 0.2, v.y);
        this.near = Math.max(0.24, Math.min(1, f - 0.04));
        this.aim(v, v2);
        const fl = this.space.ground(v.x, v.z, v.y + 0.5) + 0.28;
        if (v.y < fl) v.y = fl;
      }
      void tall;
      const kk = this.near < 0.96 ? 16 : 11;
      this.camPos.set(
        damp(this.camPos.x, v.x, kk, dt),
        damp(this.camPos.y, v.y, kk, dt),
        damp(this.camPos.z, v.z, kk, dt),
      );
      this.look.set(damp(this.look.x, v2.x, 15, dt), damp(this.look.y, v2.y, 12, dt), damp(this.look.z, v2.z, 15, dt));
    } else if (this.shot) {
      const s = this.shot;
      s.k = Math.min(1, s.k + dt / s.d);
      const e = easeInOut(s.k);
      this.camPos.lerpVectors(s.p0, s.p, e);
      this.look.lerpVectors(s.t0, s.t, e);
      this.camera.fov = lerp(s.f0, s.f, e);
      this.camera.updateProjectionMatrix();
      if (s.k >= 1) {
        this.shot = null;
        s.done();
      }
    }
    I.lookX = I.lookY = 0;
    I.zoom = 1;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
    m.visible = !this.ghost && (this.hold || this.camPos.distanceTo(this.look) > 0.95);
    for (const n of this.people) n.update(dt, this);
    this.dust.update(dt);
    this.glow.update(dt);
    this.light();
    this.scan();
  }
  private stuck = 0;
  /** Détour en cours quand un obstacle barre le chemin (commandes simplifiées). */ private side = 0;
  private sideT = 0;
  private turns = 0;
  playing: 'walk' | 'own' = 'walk';
  private moveWalk?: (p: import('../char/rig.ts').Pose) => void;
  /** Angle à ajouter pour passer à côté de quelqu'un qui se tient sur le chemin. */
  private dodge(dir: number, far: number) {
    let o = 0;
    for (const n of this.people) {
      if (!n.solid) continue;
      const dx = n.p.position.x - this.me.position.x,
        dz = n.p.position.z - this.me.position.z,
        d = Math.hypot(dx, dz);
      if (d > 1.7 || d > far) continue;
      const a = wrapPi(Math.atan2(dx, dz) - dir);
      if (Math.abs(a) < 1.2) o -= (a >= 0 ? 1 : -1) * (1.2 - Math.abs(a)) * Math.min(1, (1.9 - d) / 0.9);
    }
    return clamp(o, -1.3, 1.3);
  }
  /** Le soleil et sa carte d'ombre suivent le joueur, par pas entiers pour que les ombres ne tremblent pas. */
  light() {
    const R = this.shadowR,
      c = this.sun.shadow.camera,
      s = (2 * R) / this.sun.shadow.mapSize.x,
      f = v.set(this.camera.position.x, this.me.position.y, this.camera.position.z);
    this.camera.getWorldDirection(v2);
    f.x += v2.x * R * 0.55;
    f.z += v2.z * R * 0.55;
    f.x = Math.round(f.x / (s * 8)) * s * 8;
    f.z = Math.round(f.z / (s * 8)) * s * 8;
    if (c.right !== R) {
      c.left = c.bottom = -R;
      c.right = c.top = R;
      c.near = 1;
      c.far = 160;
      c.updateProjectionMatrix();
    }
    this.sun.target.position.copy(f);
    this.sun.position.copy(U.uSunDir.value).multiplyScalar(80).add(f);
  }
  /** Cherche l'interaction la plus proche et place les repères à l'écran. */
  private scan() {
    const busy = this.input.locked || this.hold;
    if (cinema.value !== busy) cinema.value = busy;
    if (busy) {
      if (active.value) active.value = null;
      if (marks.value.length) marks.value = [];
      return;
    }
    let best: Spot | null = null,
      bs = 1e9;
    const list: { id: string; x: number; y: number; k: number; on: boolean }[] = [],
      m = this.me.position;
    for (const s of this.spots) {
      if (s.when && !s.when()) continue;
      this.where(s, v);
      const dx = v.x - m.x,
        dz = v.z - m.z,
        d = Math.hypot(dx, dz);
      if (d > 15) continue;
      const R = s.r ?? 2.1,
        a = Math.abs(wrapPi(Math.atan2(dx, dz) - this.me.rotation.y)),
        sc = d + a * 0.5 - (s.prio ?? 0);
      if (d < R && Math.abs(v.y - m.y) < 3.4 && sc < bs) {
        bs = sc;
        best = s;
      }
      this.screen(v, v2);
      if (v2.z < 1 && v2.x > -20 && v2.x < this.g.w + 20 && v2.y > 0 && v2.y < this.g.h)
        list.push({ id: s.id, x: v2.x, y: v2.y, k: clamp((15 - d) / 9), on: false });
    }
    if (best) for (const l of list) if (l.id === best.id) l.on = true;
    if (active.value !== best) active.value = best;
    marks.value = list;
    this.bark++;
  }
  spot(s: Spot) {
    this.spots.push(s);
    return s;
  }
  unspot(id: string) {
    this.spots = this.spots.filter((s) => s.id !== id);
  }
  exit() {
    this.dead = true;
    for (const w of this.waits.splice(0)) w.no(new Stop());
    active.value = null;
    marks.value = [];
    bubbles.value = [];
  }
}

/** Habitant : une activité, parfois un trajet, un regard pour qui s'approche. */
export interface NpcSpec {
  id: string;
  look: Look;
  x: number;
  z: number;
  ry: number;
  act?: (p: import('../char/rig.ts').Pose, t: number, me: Person) => void;
  path?: [number, number, number?][];
  speed?: number;
  walkAs?: (p: import('../char/rig.ts').Pose, ph: number, mv?: number) => unknown;
  barks?: Txt[];
  solid?: boolean;
  curious?: boolean;
  name?: Txt;
  face?: number;
}
export class Npc {
  p: Person;
  s: NpcSpec;
  solid: boolean;
  private i = 0;
  private wait = 0;
  private ph = Math.random();
  private moving = false;
  private sayT = 4 + Math.random() * 14;
  private said = '';
  private sayLeft = 0;
  busy = false;
  private walkMove?: (p: import('../char/rig.ts').Pose) => void;
  home: { x: number; z: number; ry: number };
  constructor(s: NpcSpec, st: WalkStage) {
    this.s = s;
    this.p = new Person(s.look, s.face ?? 128, true);
    this.solid = s.solid !== false;
    this.home = { x: s.x, z: s.z, ry: s.ry };
    this.p.position.set(s.x, st.space.ground(s.x, s.z), s.z);
    this.p.rotation.y = s.ry;
    this.p.play(s.act ?? ((p, t) => A.idle(p, t, this.p.seed)), 0);
    st.scene.add(this.p);
    st.people.push(this);
  }
  say(t: string, s = 3.2) {
    this.said = t;
    this.sayLeft = s;
  }
  update(dt: number, st: WalkStage) {
    const p = this.p,
      dx = st.me.position.x - p.position.x,
      dz = st.me.position.z - p.position.z,
      d = Math.hypot(dx, dz),
      cam = p.position.distanceTo(st.camera.position);
    p.visible = cam < 95 && !(st.eye && cam < 2.1); // un passant collé à l'œil cacherait ce que la Lentille doit montrer
    if (cam >= 95) return;
    p.detail(cam);
    if (this.s.path && !this.busy) {
      if (this.wait > 0) {
        this.wait -= dt;
        if (this.moving) {
          this.moving = false;
          p.play(this.s.act ?? ((q, t) => A.idle(q, t, p.seed)), 0.35);
        }
      } else {
        const [tx, tz, w] = this.s.path[this.i]!,
          gx = tx - p.position.x,
          gz = tz - p.position.z,
          gd = Math.hypot(gx, gz);
        if (gd < 0.25) {
          this.i = (this.i + 1) % this.s.path.length;
          this.wait = w ?? 0;
        } else {
          const block = d < 0.95 && gx * dx + gz * dz > 0;
          const sp = block ? 0 : (this.s.speed ?? 1.15);
          if (!this.moving && sp) {
            this.moving = true;
            const self = this,
              W = this.s.walkAs ?? A.gait;
            this.walkMove = (q) => {
              if (W === A.gait) A.gait(q, self.ph, 0, 0.92);
              else W(q, self.ph, 1);
            };
            p.play(this.walkMove, 0.3);
          }
          if (block && this.moving) {
            this.moving = false;
            p.play((q, t) => A.idle(q, t, p.seed), 0.3);
          }
          p.rotation.y = dampAngle(p.rotation.y, Math.atan2(gx, gz), 5, dt);
          const st2 = Math.min(gd, sp * dt);
          p.position.x += (gx / gd) * st2;
          p.position.z += (gz / gd) * st2;
          this.ph += st2 / (1.28 * p.h);
        }
      }
      p.position.y = damp(p.position.y, st.space.ground(p.position.x, p.position.z, p.position.y + 0.3), 14, dt);
    }
    p.target =
      (this.s.curious !== false && d < 3.6) || this.busy
        ? v.set(st.me.position.x, st.me.position.y + 1.55 * st.me.h, st.me.position.z).clone()
        : null;
    if (cam < 42 || Math.random() < 0.34) p.update(cam < 42 ? dt : dt * 3);
    if (this.s.barks && d < 7 && !st.input.locked) {
      this.sayT -= dt;
      if (this.sayT < 0) {
        this.sayT = 11 + Math.random() * 15;
        const b = this.s.barks[Math.floor(Math.random() * this.s.barks.length)]!;
        this.say(b[settings.value.lang], 3.4);
      }
    }
    this.bubble(dt, st, d);
  }
  private bubble(dt: number, st: WalkStage, d: number) {
    const l = bubbles.value,
      k = l.findIndex((b) => b.id === this.s.id);
    if (this.sayLeft <= 0 || d > 11 || st.input.locked) {
      if (k >= 0) bubbles.value = l.filter((b) => b.id !== this.s.id);
      this.sayLeft = Math.min(this.sayLeft, 0);
      return;
    }
    this.sayLeft -= dt;
    this.p.talking = this.sayLeft > 0.4 ? 1 : 0;
    this.p.bone('head').getWorldPosition(v);
    v.y += 0.36;
    st.screen(v, v2);
    const b = { id: this.s.id, x: v2.x, y: v2.y, text: this.said, a: v2.z < 1 ? Math.min(1, this.sayLeft * 3) : 0 };
    bubbles.value = k >= 0 ? l.map((q, i) => (i === k ? b : q)) : [...l, b];
  }
}
