/* Niveau 2 : les hiéroglyphes mystérieux.
   Un signe est un objet vu sous son meilleur côté : on tourne le jouet jusqu'à ce que son ombre remplisse le creux du mur.
   Puis les signes prennent vie, crient leur son et s'échappent : à remettre dans l'ordre pour écrire le nom du roi. */
import {
  AmbientLight,
  Color,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PointLight,
  Quaternion,
  Vector3,
} from 'three';
import { Spring } from '../../core/flow.ts';
import { clamp, damp, easeBack, easeOut } from '../../core/math.ts';
import { lang } from '../../game/state.ts';
import { Level, type LevelStart } from '../../game/level.ts';
import { nom } from '../../game/play.ts';
import { sfx, speak, tone } from '../../sound/audio.ts';
import { Chick, Grelot, Sieve, Toy, Viper } from '../../toy/cast.ts';
import { at, bake, ball, box, cut, cyl, group, grow, type Pt, rope, turn } from '../../toy/forms.ts';
import { C, glow, stone } from '../../toy/paint.ts';
import { star, V } from '../../toy/props.ts';

/** Maison : quatre murs et une porte. Vue du ciel, c'est le signe. */
export class House extends Toy {
  constructor() {
    super();
    const g = group(),
      w = 1.7,
      d = 1.15,
      t = 0.17,
      h = 0.72;
    g.add(
      at(box(w, h, t, C.platre, 0.03), 0, h / 2, -d / 2 + t / 2),
      at(box(t, h, d, C.platre, 0.03), -w / 2 + t / 2, h / 2, 0),
      at(box(t, h, d, C.platre, 0.03), w / 2 - t / 2, h / 2, 0),
    );
    for (const s of [-1, 1]) g.add(at(box(0.62, h, t, C.platre, 0.03), s * (w / 2 - 0.31), h / 2, d / 2 - t / 2));
    g.add(
      at(box(w, 0.07, t + 0.002, C.corail, 0.02), 0, h, -d / 2 + t / 2),
      at(box(t + 0.002, 0.07, d, C.corail, 0.02), -w / 2 + t / 2, h, 0),
      at(box(t + 0.002, 0.07, d, C.corail, 0.02), w / 2 - t / 2, h, 0),
    );
    for (const s of [-1, 1])
      g.add(
        at(box(0.62, 0.07, t + 0.002, C.corail, 0.02), s * (w / 2 - 0.31), h, d / 2 - t / 2),
        at(box(0.2, 0.2, 0.03, C.lapis, 0.01), s * 0.56, 0.42, d / 2),
      );
    this.body.add(bake(g));
  }
}
interface Sign {
  id: 'kh' | 'ou' | 'f' | 'per';
  make: () => Toy;
  /** Centre du jouet, pour qu'il tourne sur lui-même. */ mid: [number, number];
  k: number;
  want: [number, number][];
  from: [number, number];
}
const SIGNS: Record<Sign['id'], Sign> = {
  kh: {
    id: 'kh',
    make: () => new Sieve(),
    mid: [0, 0.5],
    k: 4.3,
    want: [
      [0, 0],
      [0, Math.PI],
    ],
    from: [0.25, 1.42],
  },
  ou: { id: 'ou', make: () => new Chick(), mid: [0.05, 0.62], k: 3.7, want: [[0, Math.PI]], from: [-0.35, 0.5] },
  f: { id: 'f', make: () => new Viper(), mid: [0.02, 0.4], k: 2.15, want: [[0, Math.PI]], from: [0.9, 1.7] },
  per: { id: 'per', make: () => new House(), mid: [0, 0.36], k: 2.7, want: [[Math.PI / 2, 0]], from: [0.18, 0.5] },
};
const say = (id: Sign['id']) =>
  id === 'kh' ? 'KH' : id === 'f' ? 'F' : id === 'per' ? 'PER' : lang.value === 'fr' ? 'OU' : 'U';
const voice = (id: Sign['id'], v = 0.7) => (id === 'per' ? sfx('toc', { v }) : sfx(id, { v }));

const q = new Quaternion(),
  q2 = new Quaternion(),
  e = new Euler(),
  m4 = new Matrix4(),
  WALL = -1.2,
  /** Ce que tourne le jouet pour un pas du doigt, à plat puis en hauteur. */ TURN = 0.62,
  TIP = 0.55;
const orient = (o: Quaternion, p: number, y: number) => o.setFromEuler(e.set(p, y, 0, 'XYZ'));
/** Le même jouet, aplati contre le mur. depth : 0 pour une ombre, davantage pour un bas-relief. */
class Print {
  root = new Group();
  k: number;
  mid: [number, number];
  constructor(t: Toy, k: number, mid: [number, number], mat: MeshBasicMaterial | null) {
    this.k = k;
    this.mid = mid;
    t.root.updateMatrixWorld(true);
    const inv = t.root.matrixWorld.clone().invert();
    t.root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const c = new Mesh(o.geometry, mat ?? o.material);
      c.matrixAutoUpdate = false;
      c.matrix.multiplyMatrices(inv, o.matrixWorld);
      c.receiveShadow = !mat;
      this.root.add(c);
    });
    this.root.matrixAutoUpdate = false;
  }
  put(x: number, y: number, z: number, r: Quaternion, depth = 0.0004, k = this.k) {
    this.root.matrix
      .makeTranslation(x, y, z)
      .multiply(m4.makeScale(k, k, k * depth))
      .multiply(m4.makeRotationFromQuaternion(r))
      .multiply(m4.makeTranslation(-this.mid[0], -this.mid[1], 0));
    this.root.matrixWorldNeedsUpdate = true;
  }
}

interface Runner {
  t: Toy;
  s: Sign;
  x: number;
  v: number;
  /** Dans la main, en l'air, au sol. */ st: 'sol' | 'main' | 'vol';
  wait: number;
}

export class Signes extends Level {
  readonly id = 'signes';
  readonly of = 3;
  grelot = new Grelot();
  private turner = new Group();
  private toy: Toy | null = null;
  private sign: Sign | null = null;
  pitch = new Spring(0, 90, 14);
  yaw = new Spring(0, 90, 14);
  private shadow: Print | null = null;
  private hollow: Print[] = [];
  private hollowMat = new MeshBasicMaterial({ color: '#67488a' });
  private room = group();
  private lamp: PointLight;
  private flame: Object3D;
  private found: (() => void) | null = null;
  private near = 0;
  private spun = 0;
  private cy = 7.7;
  slots: { id: Sign['id']; x: number; ok: boolean; off: () => void }[] = [];
  runners: Runner[] = [];
  private table: Object3D;
  private reliefs: Print[] = [];

  constructor(o: LevelStart) {
    super(['#170c2e', '#33204f', '#4a2a5c'], { x: 0, y: 6.1, w: 9.8, h: 12.4, pitch: 0.15, low: 0.12 }, o);
    this.tune = 'tombeau';
    // la lampe éclaire d'en bas, à gauche ; le reste est nuit
    this.sun.color.set('#ffc98a');
    this.sun.intensity = 1.55;
    this.hemi.color.set('#a99ae0');
    this.hemi.groundColor.set('#c26a5a');
    this.hemi.intensity = 1.3;
    this.lamp = new PointLight('#ffae5e', 40, 0, 1.7);
    this.lamp.position.set(-3.1, 2.7, 3.2);
    this.scene.add(this.lamp, new AmbientLight('#6a4a9a', 0.35));
    this.add(this.room);
    this.room.add(bake(chamber(), stone));
    this.table = at(bake(turntable()), 0, 0, 2.2);
    this.room.add(this.table);
    this.flame = this.add(
      at(
        turn(
          [
            [0, 0],
            [0.12, 0.1],
            [0.13, 0.24],
            [0.05, 0.46],
            [0, 0.6],
          ],
          [C.soleil, C.platre],
          14,
        ),
        -3.1,
        1.42,
        2.6,
      ),
    );
    (this.flame as Mesh).material = glow;
    this.flame.castShadow = false;
    this.room.add(at(bake(oilLamp()), -3.1, 0, 2.6));
    this.add(this.turner);
    this.turner.position.set(0, 2.95, 2.4);
    this.add(this.grelot).put(2.9, 0, 2.5);
    this.grelot.turn.set(-0.5);
    this.free = {
      on: () => !!this.toy && !!this.found,
      down: (p) => {
        this.last = p;
        this.near = 0;
        this.grips++;
        this.shown = false;
      },
      move: (p) => {
        if (!this.last) return;
        const dx = p.x - this.last.x,
          dy = p.y - this.last.y;
        this.last = p;
        this.yaw.to += dx * TURN;
        this.pitch.to = clamp(this.pitch.to - dy * TIP, -1.75, 1.75);
        this.spun += Math.abs(dx) + Math.abs(dy);
        if (this.spun > 0.55) {
          this.spun = 0;
          sfx('toc', { v: 0.13, r: 1.5 + Math.random() * 0.3 });
        }
      },
      up: () => (this.last = null),
    };
  }
  private last: Vector3 | null = null;
  /** Prises en main du jouet, et démonstration en cours : elle ne doit pas résoudre à la place du joueur. */ private grips = 0;
  private shown = false;

  /* ---------- l'ombre ---------- */
  private gap() {
    orient(q, this.pitch.x, this.yaw.x);
    return Math.min(...this.sign!.want.map(([p, y]) => 2 * Math.acos(clamp(Math.abs(q.dot(orient(q2, p, y)))))));
  }
  private best() {
    orient(q, this.pitch.x, this.yaw.x);
    return [...this.sign!.want].sort(
      (a, b) => Math.abs(q.dot(orient(q2, ...b))) - Math.abs(q.dot(orient(q2, ...a))),
    )[0]!;
  }
  protected override tick(dt: number) {
    const t = this.flow.time;
    this.flame.scale.set(1 + Math.sin(t * 17) * 0.07, 1 + Math.sin(t * 11) * 0.12, 1);
    this.flame.rotation.z = Math.sin(t * 7) * 0.07;
    this.lamp.intensity = 38 + Math.sin(t * 13) * 3 + Math.sin(t * 7.3) * 3;
    if (this.toy && this.sign && this.shadow) {
      if (!this.held && this.found && !this.shown) {
        // assez près, le jouet finit le geste tout seul
        const g = this.gap();
        if (g < 0.42) {
          const [p, y] = this.best(),
            n = Math.round((this.yaw.x - y) / (Math.PI * 2));
          this.pitch.to = damp(this.pitch.to, p, 6, dt);
          this.yaw.to = damp(this.yaw.to, y + n * Math.PI * 2, 6, dt);
        }
      }
      this.pitch.tick(dt);
      this.yaw.tick(dt);
      orient(this.turner.quaternion, this.pitch.x, this.yaw.x);
      const w = 1 + Math.sin(t * 9) * 0.006;
      this.shadow.put(0, this.cy, WALL + 0.12, this.turner.quaternion, 0.0004, this.sign.k * w);
      if (this.found) {
        const g = this.gap(),
          warm = clamp(1 - g / 1.1);
        this.hollowMat.color.set('#67488a').lerp(tmp.set(C.soleil), warm * warm * 0.75);
        this.grelot.feel(g < 0.5 ? 'oh' : 'calme');
        this.near = g < 0.13 && !this.shown ? this.near + dt : 0;
        if (this.near > 0.12) this.found();
      }
    }
    for (const r of this.runners) this.roam(r, dt);
  }
  private async reveal(id: Sign['id']) {
    const s = SIGNS[id],
      t = s.make();
    this.sign = s;
    this.toy = t;
    t.root.position.set(-s.mid[0], -s.mid[1], 0);
    this.turner.clear();
    this.turner.add(t.root);
    this.turner.scale.setScalar(0.001);
    this.pitch.set(s.from[0]);
    this.yaw.set(s.from[1]);
    t.root.traverse((o) => (o.castShadow = false));
    // le creux : une copie sombre, un filet clair en bas, un filet noir en haut
    const probe = s.make(),
      layers: [string, number, number, number][] = [
        ['#f3d9f0', 0.05, -0.05, 0.03],
        ['#45306a', -0.045, 0.045, 0.045],
      ];
    this.hollow = [
      ...layers.map(([c, x, y, z]) => ({
        p: new Print(probe, s.k, s.mid, new MeshBasicMaterial({ color: c })),
        x,
        y,
        z,
      })),
      { p: new Print(probe, s.k, s.mid, this.hollowMat), x: 0, y: 0, z: 0.06 },
    ].map(({ p, x, y, z }) => {
      p.put(x, this.cy + y, WALL + z, orient(q, ...s.want[0]!));
      this.room.add(p.root);
      return p;
    });
    this.shadow = new Print(t, s.k, s.mid, new MeshBasicMaterial({ color: '#2b1638' }));
    this.shadow.put(0, this.cy, WALL + 0.12, orient(q, ...s.from), 0.0004, 0.01);
    this.room.add(this.shadow.root);
    sfx('pop', { v: 0.5 });
    sfx('flamme', { v: 0.4 });
    this.grelot.feel('oh').squash(3);
    this.fx.dust(0, 2.4, 2.6, 6, 0.22);
    await this.flow.tween(0.5, (k) => this.turner.scale.setScalar(Math.max(0.001, 1.55 * k)), easeBack);
  }
  private async solve(id: Sign['id']) {
    const s = SIGNS[id];
    await this.reveal(id);
    this.near = 0;
    // la main tourne vraiment le jouet, et du bon côté : un bout du chemin d'abord, tout le chemin si le joueur hésite encore.
    // Elle le remet ensuite où il était : à lui de finir.
    let seen = 0;
    this.demo = async () => {
      const [p, y] = this.best(),
        p0 = this.pitch.to,
        y0 = this.yaw.to,
        part = seen++ ? 1 : 0.6,
        dp = (p - p0) * part,
        dy = (y + Math.round((y0 - y) / (Math.PI * 2)) * Math.PI * 2 - y0) * part,
        half = V(dy / TURN / 2, -dp / TIP / 2, 0),
        s = clamp(half.length() * 0.45, 0.7, 1.4),
        mid = V(0, 2.7, 0),
        grip = this.grips,
        mine = () => this.grips === grip && !!this.found,
        hand = this.gesture([mid.clone().sub(half), mid.clone().add(half)], s);
      await this.flow.wait(0.5);
      this.shown = mine();
      await this.flow.tween(s, (k) => {
        if (!mine()) return;
        this.pitch.to = p0 + dp * k;
        this.yaw.to = y0 + dy * k;
      });
      await this.flow.wait(0.5);
      if (mine()) {
        this.pitch.to = p0;
        this.yaw.to = y0;
      }
      await hand;
      await this.flow.wait(0.35);
      if (mine()) this.shown = false;
    };
    await new Promise<void>((ok) => (this.found = ok));
    this.found = null;
    this.release();
    this.demo = null;
    this.say(null);
    const w = this.best(),
      y0 = this.yaw.x,
      n = Math.round((y0 - w[1]) / (Math.PI * 2));
    this.pitch.set(w[0]);
    this.yaw.set(w[1] + n * Math.PI * 2);
    sfx('clac', { v: 0.9 });
    this.shake(5);
    // l'ombre devient bas-relief peint
    const r = new Print(s.make(), s.k, s.mid, null);
    this.room.add(r.root);
    this.shadow!.root.removeFromParent();
    this.shadow = null;
    this.fx.shine(0, this.cy, 0.4, 16, 0.24);
    sfx('etoile', { v: 0.6 });
    void this.flow.tween(0.3, (k) => this.turner.scale.setScalar(Math.max(0.001, 1.55 * (1 - k))), easeOut);
    await this.flow.tween(
      0.45,
      (k) =>
        r.put(0, this.cy, WALL + 0.1, orient(q, ...s.want[0]!), 0.16 * k, s.k * (1 + 0.12 * Math.sin(k * Math.PI))),
      easeOut,
    );
    this.grelot.feel('joie').squash(4);
    sfx('grelot', { v: 0.5 });
    await this.flow.wait(0.15);
    voice(id, 0.9);
    this.bubble(say(id), () => V(1.7, this.cy + 2.6, 1), 1.3, 'son');
    for (let i = 0; i < 2; i++) {
      await this.flow.tween(0.2, (k) =>
        r.put(0, this.cy, WALL + 0.1, orient(q, ...s.want[0]!), 0.16, s.k * (1 + 0.09 * Math.sin(k * Math.PI))),
      );
    }
    await this.flow.wait(0.75);
    // et saute du mur
    sfx('hop', { v: 0.5 });
    await this.flow.tween(
      0.32,
      (k) =>
        r.put(
          3.4 * k,
          this.cy - 9 * k * k + 2.4 * k,
          WALL + 0.1 + k * 2,
          orient(q, ...s.want[0]!),
          0.16 + 0.8 * k,
          s.k * (1 - 0.7 * k),
        ),
      (x) => x,
    );
    r.root.removeFromParent();
    for (const h of this.hollow) h.root.removeFromParent();
    this.hollow = [];
    this.toy = null;
  }

  protected async tableau(i: number) {
    if (i < 2) {
      this.table.visible = true;
      this.say('l2_tourne');
      for (const id of i ? (['f', 'per'] as const) : (['kh', 'ou'] as const)) {
        await this.solve(id);
        if (this.flow.over) return;
      }
      sfx('tableau', { v: 0.6 });
      this.fx.party(0, 6, 1.5, 40);
      this.grelot.feel('rire');
      await this.flow.wait(0.7);
      this.grelot.feel('calme');
    } else await this.name();
  }

  /* ---------- le nom du roi ---------- */
  private frameY = 9.3;
  private async name() {
    this.table.visible = false;
    this.turner.clear();
    // le sol jusqu'au bord : les signes en fuite courent devant
    void this.frame({ y: 5.95, h: 14.8 }, 0.6);
    const c = this.add(at(bake(cartouche()), 0, this.frameY, WALL + 0.12)),
      door = portal();
    this.add(door.root);
    void this.fall(c, 9, 0.5);
    door.root.position.set(0, 0, WALL + 0.05);
    this.door = door;
    void this.rise(door.root, 7, 0.7);
    sfx('porte', { v: 0.35 });
    void this.grelot.hop(this.flow, 3.9, 0, 0.7, 0.4, 0.2);
    await this.flow.wait(0.75);
    sfx('choc', { v: 0.6 });
    this.shake(6);
    this.slots = (['kh', 'ou', 'f', 'ou'] as const).map((id, i) => {
      const x = (i - 1.5) * 1.95;
      return { id, x, ok: false, off: this.bubble(say(id), () => V(x, this.frameY + 1.42, 0.2), 0, 'son') };
    });
    const start: [Sign['id'], number, number][] = [
      ['ou', -3.4, 2.1],
      ['f', -1.1, -1.15],
      ['ou', 1.2, -2.5],
      ['kh', 3, 1.5],
    ];
    for (const [id, x, v] of start) {
      const s = SIGNS[id],
        t = this.add(s.make());
      t.put(x, 6, 1.7 + this.runners.length * 0.85);
      const r: Runner = { t, s, x, v, st: 'vol', wait: 0 };
      this.runners.push(r);
      this.face(r);
      void t.hop(this.flow, x, 0, 1.4, 0.5).then(() => (r.st = 'sol'));
      voice(id, 0.4);
      await this.flow.wait(0.12);
    }
    this.grelot.feel('peur');
    sfx('ouh', { v: 0.4, r: 1.2 });
    this.say('l2_attrape');
    this.grabs = [
      ...this.runners.map((r) => ({
        at: () => r.t.root.position.clone().add(V(0, 0.55, 0)),
        r: 1.05,
        on: () => r.st === 'sol',
        down: () => {
          r.st = 'main';
          voice(r.s.id, 0.8);
          this.bubble(say(r.s.id), () => r.t.root.position.clone().add(V(0, 1.75, 0.5)), 0.9, 'son');
          r.t.squash(4);
        },
        move: (p: Vector3) => r.t.root.position.set(p.x, Math.max(0, p.y - 0.5), 3.4),
        up: () => void this.release2(r),
      })),
      ...this.slots.map((s) => ({
        at: () => V(s.x, this.frameY, 0),
        r: 0.95,
        on: () => !s.ok,
        down: () => {
          voice(s.id, 0.8);
          sfx('tap', { v: 0.3 });
        },
      })),
    ];
    this.demo = () => {
      const r = this.runners.find((q) => q.st === 'sol'),
        s = r && this.slots.find((q) => !q.ok && q.id === r.s.id);
      if (!r || !s) return Promise.resolve();
      // montré du doigt, le signe se fige de peur : le temps de l'attraper
      r.wait = 4.6;
      r.t.squash(4);
      return this.gesture([() => r.t.root.position.clone().add(V(0, 0.6, 0)), V(s.x, this.frameY - 0.2, 1)], 1);
    };
    this.patience = 5;
    await new Promise<void>((ok) => (this.found = ok));
    this.found = null;
    this.demo = null;
    this.say(null);
    this.grabs = [];
    await this.read();
  }
  private door!: ReturnType<typeof portal>;
  private face(r: Runner) {
    r.t.turn.to = r.v > 0 ? 0 : Math.PI;
  }
  private roam(r: Runner, dt: number) {
    const t = r.t;
    if (r.st !== 'sol') {
      if (t instanceof Chick) t.run = damp(t.run, r.st === 'main' ? 1.3 : 0, 8, dt);
      return;
    }
    r.wait -= dt;
    if (r.wait > 0) {
      if (t instanceof Chick) t.run = damp(t.run, 0, 10, dt);
      return;
    }
    if (Math.random() < dt * 0.22) r.wait = 0.5 + Math.random() * 0.7;
    r.x += r.v * dt;
    if (Math.abs(r.x) > 4.1 && Math.sign(r.x) === Math.sign(r.v)) {
      r.v = -r.v;
      this.face(r);
      t.squash(-3);
    }
    t.root.position.x = r.x;
    const T = this.flow.time;
    if (t instanceof Chick) t.run = damp(t.run, 1, 8, dt);
    else if (r.s.id === 'kh') t.body.children[0]!.rotation.z = -r.x / 0.5;
    else t.body.children[0]!.scale.set(1 + Math.sin(T * 9) * 0.1, 1 + Math.cos(T * 9) * 0.08, 1);
    if (r.s.id === 'kh')
      t.body.children[0]!.position.set(Math.sin(r.x / 0.5) * -0.5, 0.5 - Math.cos(r.x / 0.5) * 0.5, 0);
  }
  private async release2(r: Runner) {
    const p = r.t.root.position,
      s = this.slots.find((k) => !k.ok && Math.abs(k.x - p.x) < 1.15 && Math.abs(this.frameY - p.y - 0.4) < 1.5);
    r.st = 'vol';
    if (s && s.id === r.s.id) {
      s.ok = true;
      s.off();
      sfx('clac', { v: 0.8 });
      this.shake(4);
      this.drop(r.t);
      this.runners = this.runners.filter((k) => k !== r);
      const S = SIGNS[s.id],
        k = s.id === 'f' ? 0.82 : s.id === 'kh' ? 1.32 : 1.24,
        b = new Print(S.make(), k, S.mid, null);
      this.add(b.root);
      this.reliefs.push(b);
      b.root.userData.x = s.x;
      b.root.userData.id = s.id;
      b.root.userData.k = k;
      this.fx.shine(s.x, this.frameY, 0.6, 9, 0.18);
      tone(62 + this.reliefs.length * 4, 0.5);
      await this.flow.tween(
        0.3,
        (u) => b.put(s.x, this.frameY, WALL + 0.34, orient(q, ...S.want[0]!), 0.2, k * (1 + 0.35 * (1 - u))),
        easeBack,
      );
      if (this.slots.every((z) => z.ok)) this.found?.();
      return;
    }
    if (s) {
      // pas le bon son : le mur le recrache
      sfx('rate', { v: 0.4 });
      voice(s.id, 0.5);
      this.grelot.feel('beurk');
    }
    r.x = clamp(p.x, -4, 4);
    await r.t.hop(this.flow, r.x, 0, s ? 1.6 : 0.4, s ? 0.55 : 0.3, 1.7 + Math.random() * 2.4);
    sfx('hop', { v: 0.3 });
    this.fx.dust(r.x, 0.1, 3, 4, 0.18);
    r.st = 'sol';
    if (this.grelot.face.mood === 'beurk') this.grelot.feel('peur');
  }
  /** Le mur lit tout haut, la porte s'ouvre… sur la plus petite statue du monde. */
  private async read() {
    this.grelot.feel('oh');
    await this.flow.wait(0.35);
    const L = [...this.reliefs].sort((a, b) => a.root.userData.x - b.root.userData.x);
    for (const b of L) {
      const { x, id, k } = b.root.userData as { x: number; id: Sign['id']; k: number };
      voice(id, 0.9);
      this.bubble(say(id), () => V(x, this.frameY + 1.75, 0.4), 0.55, 'son');
      await this.flow.tween(0.36, (u) =>
        b.put(
          x,
          this.frameY + Math.sin(u * Math.PI) * 0.25,
          WALL + 0.34,
          orient(q, ...SIGNS[id].want[0]!),
          0.2,
          k * (1 + 0.28 * Math.sin(u * Math.PI)),
        ),
      );
    }
    await this.flow.wait(0.1);
    void speak('khoufou');
    const off = this.bubble(
      lang.value === 'fr' ? 'KHOUFOU !' : 'KHUFU!',
      () => V(0, this.frameY + 1.7, 0.4),
      0,
      'gros',
    );
    await this.bravo(0, this.frameY, 1.2);
    off();
    // la porte
    sfx('porte', { v: 0.8 });
    this.shake(7);
    const { left, right } = this.door,
      shine = this.add(at(group(), 0, 0, 0));
    this.door.light.visible = true;
    void this.frame({ y: 3.1, h: 7, w: 6.4, low: 0.5 }, 1.8);
    await this.flow.tween(1.7, (k) => {
      left.position.x = -1.02 - 1.75 * k;
      right.position.x = 1.02 + 1.75 * k;
      this.fx.calm || (this.camera.position.x += Math.sin(this.flow.time * 70) * 0.012);
    });
    void shine;
    this.grelot.feel('oh');
    void this.grelot.hop(this.flow, 2.1, 0, 0.5, 0.35, 3);
    const st = this.door.statue.getWorldPosition(new Vector3());
    for (const [w, r] of [
      [3, 0.9],
      [1.35, 1.15],
      [0.46, 1.5],
    ] as const) {
      await this.flow.wait(0.42);
      sfx('toc', { v: 0.8, r });
      void this.frame({ x: st.x, y: st.y + (w < 1 ? 0.09 : w * 0.1), w, h: w * 0.9, low: 0.5 }, 0.32);
      await this.flow.wait(0.32);
    }
    sfx('etoile', { v: 0.7 });
    await this.flow.wait(0.9);
    sfx('rire', { v: 0.4, r: 1.25 });
    await this.flow.wait(0.9);
    void this.frame({ x: 0.6, y: 2.3, w: 4.6, h: 5, low: 0.5 }, 0.7);
    this.grelot.feel('rire');
    sfx('gagne', { v: 0.7 });
    this.fx.party(st.x, st.y + 1.2, 1.5, 60);
    await this.flow.wait(1.6);
  }

  /* ---------- bac à sable : écrire son nom ---------- */
  protected override async libre() {
    this.table.visible = false;
    this.grelot.put(3.6, 0, 2.6);
    this.view = { x: 0, y: 6.1, w: 9.8, h: 12.4, pitch: 0.15, low: 0.12 };
    this.aim();
    const stop = nom.subscribe((x) => {
      if (!x) return;
      this.grelot.feel('joie').squash(2);
      this.grelot.push(1.5);
    });
    nom.value = '';
    this.undo = stop;
    await new Promise<void>(() => {});
  }
  private undo: () => void = () => {};
  override dispose() {
    this.undo();
    nom.value = null;
    super.dispose();
  }
}
const tmp = new Color();

/* ---------- décor ---------- */
/** La chambre : mur de plâtre, bandes peintes, plafond d'étoiles. */
function chamber() {
  const g = group(
    at(box(30, 22, 0.6, ['#c9a9d2', '#8d7cc6'], 0), 0, 9.5, WALL - 0.3),
    at(box(30, 0.6, 12, '#7a5068', 0.05), 0, -0.3, 3),
    at(box(30, 12, 0.4, '#4a2c58', 0), 0, -6.3, 5.4),
  );
  // soubassement et frise de couleurs, comme dans les tombes
  g.add(
    at(box(30, 0.9, 0.12, '#8f4538', 0.02), 0, 0.45, WALL + 0.04),
    at(box(30, 0.12, 0.16, C.soleil, 0.02), 0, 0.96, WALL + 0.05),
    at(box(30, 0.2, 0.14, C.prune, 0.02), 0, 1.12, WALL + 0.04),
  );
  const cols = [C.turquoise, C.platre, C.corail, C.platre, C.lapis, C.platre, C.soleil, C.platre];
  for (const s of [-1, 1])
    for (let i = 0; i < 20; i++)
      g.add(
        at(
          box(0.42, i % 2 ? 0.14 : 0.56, 0.12, cols[i % 8]!, 0.02),
          s * 4.62,
          1.5 + Math.floor(i / 2) * 0.76 + (i % 2 ? 0.38 : 0),
          WALL + 0.04,
        ),
      );
  const top = 12.2;
  g.add(at(box(30, 0.16, 0.18, C.soleil, 0.02), 0, top, WALL + 0.06));
  for (let i = -14; i <= 14; i++)
    g.add(
      at(
        cut(
          [
            [-0.2, 0],
            [-0.13, 0.42],
            [0, 0.6],
            [0.13, 0.42],
            [0.2, 0],
          ],
          0.1,
          i % 2 ? C.corail : C.turquoise,
          C.platre,
          0.02,
        ),
        i * 0.5,
        top + 0.1,
        WALL + 0.06,
      ),
    );
  g.add(at(box(30, 9, 0.2, '#22368f', 0), 0, top + 5.2, WALL + 0.02));
  for (let j = 0; j < 7; j++)
    for (let i = -8; i <= 8; i++)
      g.add(
        at(
          grow(star(0.2, C.soleil, 0.08), 1),
          i * 0.95 + (j % 2 ? 0.47 : 0),
          top + 1.3 + j * 0.85,
          WALL + 0.16,
          0,
          0,
          (i * 7 + j) * 0.3,
        ),
      );
  return g;
}
function turntable() {
  return group(
    at(cyl(1.0, 0.86, 0.5, C.acajou, 0.08, 32), 0, 0, 0),
    at(cyl(0.62, 0.7, 0.5, C.lapis, 0.06, 28), 0, 0.5, 0),
    at(cyl(1.15, 1.15, 0.2, C.turquoise, 0.06, 36), 0, 1.0, 0),
    at(cyl(1.0, 1.0, 0.06, C.soleil, 0.02, 36), 0, 1.18, 0),
  );
}
function oilLamp() {
  return group(
    at(cyl(0.34, 0.2, 0.2, C.brique, 0.05, 22), 0, 0, 0),
    at(cyl(0.12, 0.12, 0.9, C.brique, 0.03, 16), 0, 0.15, 0),
    at(
      turn(
        [
          [0, 0],
          [0.34, 0.06],
          [0.46, 0.26],
          [0.42, 0.34],
          [0.34, 0.28],
          [0, 0.26],
        ],
        C.corail,
        26,
      ),
      0,
      1.02,
      0,
    ),
  );
}
/** L'anneau de corde qui entoure le nom d'un roi. */
export function cartouche() {
  const w = 4.05,
    h = 1.0,
    p: Pt[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    p.push([w + Math.cos(a) * h * 0.85, Math.sin(a) * h]);
  }
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI / 2 + (i / 12) * Math.PI;
    p.push([-w + Math.cos(a) * h * 0.85, Math.sin(a) * h]);
  }
  const P = p.map(([x, y]) => [x * 0.94, y * 1.22, 0] as const),
    g = group(
      at(
        cut(
          p.map(([x, y]) => [x * 0.94, y * 1.22] as const),
          0.14,
          '#7d63a8',
          C.bois,
          0.02,
        ),
        0,
        0,
        -0.06,
      ),
      rope(P, 0.17, C.soleil, 10, true),
    );
  for (let i = 0; i < P.length; i += 1)
    g.add(at(ball(0.2, i % 2 ? C.corail : C.or, 1, 1, 1, 10), P[i]![0], P[i]![1], 0));
  g.add(at(box(0.26, 2.7, 0.3, C.soleil, 0.08), 4.95, 0, 0));
  for (let i = 0; i < 4; i++) g.add(at(box(1.55, 1.95, 0.1, '#67488a', 0.12), (i - 1.5) * 1.95, 0, 0.04));
  return g;
}
/** Une porte de géant. Derrière, une statuette. */
function portal() {
  const root = group(),
    f = group(
      at(box(0.7, 6.2, 1.3, C.lapis, 0.08), -2.45, 3.1, 0.6),
      at(box(0.7, 6.2, 1.3, C.lapis, 0.08), 2.45, 3.1, 0.6),
      at(box(6.1, 0.8, 1.5, C.turquoise, 0.1), 0, 6.4, 0.66),
      at(box(6.5, 0.3, 1.7, C.soleil, 0.08), 0, 6.9, 0.7),
    );
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1])
      f.add(at(box(0.5, 0.36, 0.06, i % 2 ? C.corail : C.soleil, 0.02), s * 2.45, 0.9 + i * 1.1, 1.26));
  f.add(at(cyl(0.34, 0.34, 0.16, C.corail, 0.05, 28), 0, 6.4, 1.4, Math.PI / 2));
  for (const s of [-1, 1])
    f.add(
      at(
        cut(
          [
            [0, -0.1],
            [1.7, 0.16],
            [1.9, 0.34],
            [1.5, 0.3],
            [0, 0.2],
          ],
          0.1,
          C.soleil,
          C.or,
          0.02,
        ),
        s * 0.3,
        6.38,
        1.44,
        0,
        s < 0 ? Math.PI : 0,
        0,
      ),
    );
  root.add(bake(f));
  const leaf = (s: number) => {
    const d = group(at(box(2.04, 6, 0.24, C.acajou, 0.04), 0, 3, 0));
    for (let i = 0; i < 4; i++) d.add(at(box(1.6, 0.2, 0.12, C.or, 0.04), 0, 0.8 + i * 1.45, 0.14));
    d.add(at(ball(0.16, C.soleil), -s * 0.72, 2.9, 0.24));
    return at(bake(d), s * 1.02, 0, 0.82);
  };
  const left = leaf(-1),
    right = leaf(1);
  const inside = group(at(box(4.2, 6, 0.1, '#ffdf8c', 0), 0, 3, 0.08));
  for (let i = -4; i <= 4; i++)
    inside.add(
      at(
        cut(
          [
            [-0.12, 0],
            [0.12, 0],
            [0.42, 6],
            [-0.42, 6],
          ],
          0.02,
          '#fff0bd',
          '#fff0bd',
          0,
        ),
        i * 0.35,
        0,
        0.15,
        0,
        0,
        -i * 0.13,
      ),
    );
  const light = bake(inside, glow);
  light.castShadow = light.receiveShadow = false;
  light.visible = false;
  const ped = bake(
    group(
      at(box(1.5, 0.4, 0.9, C.lapis, 0.06), 0, 0.2, 0),
      at(box(1.1, 1.3, 0.7, C.turquoise, 0.06), 0, 1.0, 0),
      at(box(1.5, 0.3, 0.9, C.soleil, 0.06), 0, 1.75, 0),
    ),
  );
  ped.position.z = 0.42;
  ped.scale.z = 0.55;
  const statue = at(grow(bake(khoufou()), 0.105), 0, 1.9, 0.44);
  root.add(light, left, right, ped, statue);
  return { root, left, right, light, statue };
}
/** Khéops, d'après la statuette d'ivoire d'Abydos : assis, couronne rouge, un fléau à la main. */
export function khoufou() {
  const iv = '#fff3da',
    d = '#d9b47c',
    g = group(
      at(box(0.9, 0.12, 1.1, d, 0.03), 0, 0.06, 0.1),
      at(box(0.72, 0.62, 0.62, d, 0.05), 0, 0.42, -0.08),
      at(box(0.72, 0.5, 0.14, d, 0.04), 0, 0.92, -0.34),
    );
  for (const s of [-1, 1])
    g.add(
      at(box(0.24, 0.56, 0.24, iv, 0.08), s * 0.16, 0.4, 0.34),
      at(box(0.26, 0.24, 0.62, iv, 0.09), s * 0.16, 0.76, 0.16),
      at(box(0.22, 0.1, 0.36, iv, 0.04), s * 0.16, 0.16, 0.5),
    );
  g.add(
    at(
      turn(
        [
          [0.2, 0],
          [0.24, 0.2],
          [0.34, 0.5],
          [0.22, 0.64],
          [0.12, 0.7],
          [0.11, 0.78],
        ],
        iv,
        24,
      ),
      0,
      0.82,
      -0.04,
    ),
  );
  g.add(
    at(ball(0.09, iv, 1, 2.3, 1), -0.33, 1.12, 0.02, 0.2),
    at(ball(0.09, iv, 1, 2.3, 1), 0.33, 1.12, 0.02, 0.2),
    at(box(0.3, 0.12, 0.12, iv, 0.05), 0.2, 1.16, 0.26, 0, 0.3, 0.5),
    at(cyl(0.03, 0.03, 0.62, d, 0.01, 8), 0.08, 1.1, 0.3, 0, 0, 0.5),
  );
  const h = group(
    at(ball(0.26, iv, 0.96, 1.05, 1), 0, 0, 0),
    at(ball(0.05, iv, 1, 1, 1.2), 0, -0.02, 0.26),
    at(ball(0.035, C.prune, 1.5, 1, 0.5), -0.1, 0.05, 0.235),
    at(ball(0.035, C.prune, 1.5, 1, 0.5), 0.1, 0.05, 0.235),
    at(box(0.12, 0.025, 0.03, '#a5663f', 0.01), 0, -0.115, 0.235),
  );
  for (const s of [-1, 1]) h.add(at(ball(0.07, iv, 0.5, 1.2, 1), s * 0.27, 0.02, 0));
  h.add(
    at(
      turn(
        [
          [0.27, 0.06],
          [0.3, 0.3],
          [0.25, 0.42],
          [0, 0.44],
        ],
        C.corail,
        24,
        false,
      ),
      0,
      0.02,
      0,
    ),
    at(
      cut(
        [
          [-0.2, 0],
          [0.2, 0],
          [0.12, 0.62],
          [-0.12, 0.62],
        ],
        0.1,
        C.corail,
        C.brique,
        0.03,
      ),
      0,
      0.36,
      -0.22,
    ),
  );
  g.add(at(h, 0, 1.84, 0.02));
  return g;
}
