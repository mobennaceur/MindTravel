/* Niveau 3 : le Nil et ses secrets.
   On creuse, l'eau suit. La terre noire la garde, le sable la boit. C'est toute l'Égypte : une bande de limon le long d'un fleuve. */
import { Color, InstancedMesh, Matrix4, type Object3D, Quaternion, Vector3 } from 'three';
import { Spring } from '../../core/flow.ts';
import { clamp, easeBack, rng } from '../../core/math.ts';
import { Level, type LevelStart } from '../../game/level.ts';
import { cmd, tools } from '../../game/play.ts';
import { lang } from '../../game/state.ts';
import { loop, sfx, tone } from '../../sound/audio.ts';
import { Croc, Goose, Grelot, Hippo, Peg } from '../../toy/cast.ts';
import { at, bake, ball, blob, box, cut, cyl, group, type Pt, rope, turn } from '../../toy/forms.ts';
import { C, stone, wood } from '../../toy/paint.ts';
import { palm, V } from '../../toy/props.ts';
import { Eau, GH, sol, Terre } from './eau.ts';

const G = (x: number, y: number, h = 0) => new Vector3(x, h, -y);

/* ---------- ce qui pousse ---------- */
const m4 = new Matrix4(),
  q0 = new Quaternion(),
  up = new Vector3(0, 1, 0),
  sc = new Vector3();
/** Une plantation : beaucoup de pousses identiques, chacune avec son ressort. */
export class Pousses {
  im: InstancedMesh;
  l: { x: number; y: number; a: number; s: Spring }[] = [];
  cap: number;
  constructor(o: Object3D, cap: number) {
    this.cap = cap;
    this.im = new InstancedMesh((bake(o) as { geometry: InstancedMesh['geometry'] }).geometry, wood, cap);
    this.im.castShadow = this.im.receiveShadow = true;
    this.im.frustumCulled = false;
    this.im.count = 0;
    for (let i = 0; i < cap; i++) this.im.setColorAt(i, new Color().setHSL(0, 0, 0.88 + Math.random() * 0.12));
  }
  add(x: number, y: number, s: number, now = false) {
    if (this.l.length >= this.cap) return;
    const p = { x, y, a: Math.random() * 6, s: new Spring(now ? s : 0, 190, 9) };
    p.s.to = s;
    this.l.push(p);
    return p;
  }
  tick(dt: number, t: number) {
    this.l = this.l.filter((p) => p.s.to > 0 || p.s.x > 0.02);
    this.l.forEach((p, i) => {
      const s = Math.max(0.001, p.s.tick(dt));
      q0.setFromAxisAngle(up, p.a + Math.sin(t * 1.6 + p.x) * 0.12);
      this.im.setMatrixAt(i, m4.compose(sc.set(p.x, 0, -p.y).clone(), q0, sc.set(s, s, s)));
    });
    this.im.count = this.l.length;
    this.im.instanceMatrix.needsUpdate = true;
  }
}
export const ble = () => {
  const g = group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2,
      x = i ? Math.cos(a) * 0.15 : 0,
      z = i ? Math.sin(a) * 0.15 : 0,
      h = i ? 0.62 : 0.8;
    g.add(at(cyl(0.028, 0.02, h, [C.malachite, C.pousse], 0.004, 6), x, 0, z, z * 1.1, 0, -x * 1.1));
    g.add(
      at(
        turn(
          [
            [0, 0],
            [0.075, 0.07],
            [0.06, 0.24],
            [0, 0.36],
          ],
          [C.or, C.soleil],
          8,
        ),
        x * 2,
        h - 0.06,
        z * 2,
        z * 1.6,
        0,
        -x * 1.6,
      ),
    );
  }
  for (let i = 0; i < 4; i++)
    g.add(
      at(
        ball(0.17, C.pousse, 0.24, 1.5, 0.1, 8),
        Math.cos(i * 1.6) * 0.12,
        0.22,
        Math.sin(i * 1.6) * 0.12,
        Math.sin(i * 1.6) * 0.5,
        0,
        -Math.cos(i * 1.6) * 0.5,
      ),
    );
  return g;
};
const herbe = () => {
  const g = group();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    g.add(
      at(
        cyl(0.05, 0.004, 0.34 + (i % 3) * 0.1, [C.malachite, C.pousse], 0.002, 5),
        Math.cos(a) * 0.09,
        0,
        Math.sin(a) * 0.09,
        Math.sin(a) * 0.45,
        0,
        -Math.cos(a) * 0.45,
      ),
    );
  }
  return g;
};
const fleur = (c: string, d: string) => {
  const g = herbe();
  g.add(at(cyl(0.028, 0.028, 0.5, C.malachite, 0.004, 6), 0, 0, 0));
  for (let i = 0; i < 6; i++)
    g.add(
      at(
        ball(0.13, c, 0.5, 1, 0.3, 8),
        Math.cos(i * 1.047) * 0.12,
        0.56,
        Math.sin(i * 1.047) * 0.12,
        Math.sin(i * 1.047) * 0.9,
        -i * 1.047 + Math.PI / 2,
        0,
      ),
    );
  g.add(at(ball(0.09, d, 1, 0.8, 1, 10), 0, 0.56, 0));
  return g;
};

interface Champ {
  x: number;
  y: number;
  w: number;
  h: number;
  need: number;
  got: number;
  spots: Pt[];
  up: number;
  dry: Object3D;
  drop: Object3D;
  man: Peg;
  done: boolean;
}

export class Nil extends Level {
  readonly id = 'nil';
  readonly of = 3;
  terre = new Terre();
  eau = new Eau(this.terre);
  private time = { value: 0 };
  private wheat = new Pousses(ble(), 60);
  private weeds = [
    new Pousses(herbe(), 46),
    new Pousses(fleur(C.pivoine, C.soleil), 24),
    new Pousses(fleur(C.platre, C.or), 24),
  ];
  fields: Champ[] = [];
  private props: Object3D[] = [];
  private folk: Peg[] = [];
  private croc: Croc | null = null;
  private drunk = 0;
  private lost = 0;
  grelot = new Grelot();
  private boat: Object3D;
  private hippo = new Hippo();
  private goose = new Goose();
  private rows: Object3D[] = [];
  private last: Vector3 | null = null;
  private dug = 0;
  private flowing = 0;
  private river: ReturnType<typeof loop> | null = null;
  trunk: Object3D | null = null;
  /** Inclinaison du tronc : -1 vers la gauche, 1 vers la droite. */ tilt = new Spring(-1, 90, 9);
  private won: (() => void) | null = null;
  private mode: 'pelle' | 'terre' | 'goutte' = 'pelle';
  private emit = 0;
  private sprout = 0;

  constructor(o: LevelStart) {
    super(['#1c7fb0', '#35b7c9'], { x: 0, y: 8, w: 9.9, h: 16.6, pitch: 0.98, low: 0.02 }, o);
    this.tune = 'fleuve';
    this.ground = true;
    this.sun.intensity = 2.9;
    this.hemi.groundColor.set('#ffb98f');
    this.add(sol(this.terre, this.eau, this.time));
    // le fleuve : des vagues de contreplaqué qui coulissent, comme au théâtre
    const nappe = at(box(60, 0.1, 18, '#2a6fd0', 0), 0, 0.02, -GH - 9);
    nappe.castShadow = false;
    this.add(nappe);
    [
      C.turquoise,
      '#3d9be0',
      C.lagon,
      C.lapis,
      C.turquoise,
      '#3d9be0',
      C.lapis,
      C.turquoise,
      '#3d9be0',
      C.lapis,
    ].forEach((c, i) => {
      const p: Pt[] = [[-24, -0.4]];
      for (let k = 0; k <= 96; k++) p.push([-24 + k * 0.5, 0.42 + (k % 2 ? 0.2 : -0.12)]);
      p.push([24, -0.4]);
      const w = this.add(at(cut(blob(p, 3), 0.24, c, C.lagon, 0.04), 0, 0.05, -GH - 0.5 - i * 0.95));
      this.rows.push(w);
    });
    this.boat = this.add(at(bake(barque()), 1.6, 0.15, -GH - 1));
    this.add(this.grelot, this.boat).put(0, 0.32, 0);
    this.add(this.hippo).put(-3.2, -0.75, -GH - 2.4);
    this.hippo.root.scale.setScalar(0.8);
    this.hippo.turn.set(0.35);
    this.add(this.goose).put(30, 0, 0);
    // vus d'en haut, les jouets se penchent en arrière pour montrer leur visage
    this.grelot.root.rotation.x = -0.62;
    this.hippo.root.rotation.x = -0.5;
    this.goose.root.scale.setScalar(0.8);
    for (const p of [this.wheat, ...this.weeds]) this.add(p.im);
    const side = group(
      at(palm(2.6, 7, 0.12), -6.3, 0, -9.5),
      at(palm(3, 8, -0.1), 6.4, 0, -6.5),
      at(palm(2.2, 7, 0.1), -6.6, 0, -3),
      at(palm(2.6, 7, 0.1), 7.2, 0, -10.5),
    );
    this.add(bake(side));
    this.river = loop('fleuve', 0, 'sfx');
    this.free = {
      down: (p) => {
        this.last = p;
        this.scoop(p, p);
      },
      move: (p) => {
        this.scoop(this.last ?? p, p);
        this.last = p;
      },
      up: () => (this.last = null),
    };
  }

  /* ---------- creuser ---------- */
  private scoop(a: Vector3, b: Vector3) {
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.2));
    let q = 0;
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        y = -(a.z + ((b.z - a.z) * i) / n);
      if (y > GH + 0.6 || y < -0.4) continue;
      if (this.mode === 'terre') {
        this.terre.fill(x, y, 0.5);
        for (let k = this.eau.n - 1; k >= 0; k--)
          if (Math.hypot(this.eau.x[k]! - x, this.eau.y[k]! - y) < 0.55) this.eau.kill(k);
        q += 0.4;
      } else if (this.mode === 'goutte') {
        this.terre.dig(x, y, 0.4);
        for (let k = 0; k < 3; k++) this.eau.add(x + (Math.random() - 0.5) * 0.4, y + (Math.random() - 0.5) * 0.4);
        q += 0.3;
      } else {
        const d = this.terre.dig(x, y, 0.5);
        q += d;
        if (!d && this.terre.solid(x, y) > 0.9) this.clink(x, y);
      }
      for (const w of this.weeds) for (const p of w.l) if (Math.hypot(p.x - x, p.y - y) < 0.55) p.s.to = 0;
    }
    if (this.worked <= 12 && this.worked + q > 12) this.since = this.flow.time;
    this.worked += q;
    this.dugAt = this.flow.time;
    if (q < 0.5) return;
    this.dug += q;
    if (this.dug > 9) {
      this.dug = 0;
      sfx('creuse', { v: 0.32, r: 0.85 + Math.random() * 0.4 });
      const sand = this.terre.sandy(b.x, -b.z) > 0.5;
      this.fx.burst('crumb', 4, b.x, 0.2, b.z, {
        v: 2.2,
        up: 3.4,
        s: 0.13,
        c: sand ? [C.sable, C.dune] : [C.limon, '#7a4c55', '#47303c'],
        life: 0.55,
      });
    }
  }
  /** Terre remuée dans ce tableau. */ private worked = 0;
  /** Point le plus bas atteint par l'eau, et dernier instant où elle a avancé ou nourri un champ. */ private front =
    GH;
  private since = 0;
  /** Dernier coup de pelle. */ private dugAt = 0;
  /** La terre se remet à neuf : un canal raté ne doit jamais bloquer le joueur. */
  private offer() {
    tools.value = [{ k: 'encore', icon: 'encore' }];
    cmd.tool = () => void this.redo();
  }
  private async redo() {
    if (!this.won) return;
    tools.value = [];
    this.release();
    this.last = null;
    this.fresh();
    sfx('glisse', { v: 0.4 });
    sfx('coin', { v: 0.3, r: 1.3 });
    this.fx.dust(0, 0.3, -GH / 2, 14, 0.5, [C.limon, '#7a4c55']);
    this.build(this.stage);
    await this.pop();
    this.since = this.flow.time;
  }
  private fresh() {
    this.worked = 0;
    this.front = GH;
    this.since = this.flow.time;
  }
  /** Depuis combien de temps l'eau n'avance plus. */
  private still() {
    return this.worked > 12 ? this.flow.time - this.since : 0;
  }
  private clinked = 0;
  private clink(x: number, y: number) {
    if (this.flow.time - this.clinked < 0.4) return;
    this.clinked = this.flow.time;
    sfx('toc', { v: 0.5, r: 1.3 });
    this.fx.burst('star', 4, x, 0.5, -y, { v: 3, up: 2, s: 0.12, c: [C.soleil], life: 0.4 });
  }

  /* ---------- chaque image ---------- */
  protected override tick(dt: number) {
    const e = this.eau,
      t = this.flow.time;
    this.time.value = t % 600;
    this.rows.forEach((w, i) => (w.position.x = Math.sin(t * (0.7 + i * 0.13) + i * 1.7) * 0.42));
    this.boat.rotation.z = Math.sin(t * 1.7) * 0.05;
    this.boat.position.y = 0.15 + Math.sin(t * 2.1) * 0.05;
    this.hippo.root.position.y = -0.75 + Math.sin(t * 1.1) * 0.1;
    // le fleuve entre partout où sa berge est ouverte
    const open: number[] = [];
    for (let x = -4.7; x <= 4.7; x += 0.2) if (this.terre.solid(x, GH - 0.12) < 0.35) open.push(x);
    if (open.length) {
      this.emit += dt * Math.min(190, 36 * open.length);
      while (this.emit > 1) {
        this.emit--;
        e.add(open[Math.floor(Math.random() * open.length)]! + (Math.random() - 0.5) * 0.12, GH - 0.05, 0, -2.4);
      }
      const x = open[open.length >> 1]!;
      this.boat.position.x += clamp(x + (x > 0 ? -1.5 : 1.5) - this.boat.position.x, -1, 1) * dt * 1.4;
    }
    if (this.trunk) {
      const a = this.tilt.tick(dt) * 0.52,
        L = 1.12,
        b = e.bars[0]!;
      b.x0 = -Math.cos(a) * L;
      b.y0 = this.ty + Math.sin(a) * L;
      b.x1 = Math.cos(a) * L;
      b.y1 = this.ty - Math.sin(a) * L;
      this.trunk.rotation.y = -a;
    }
    e.step(dt / 2);
    e.step(dt / 2);
    let v = 0,
      low = this.front;
    for (let i = e.n - 1; i >= 0; i--) {
      const x = e.x[i]!,
        y = e.y[i]!;
      v += Math.abs(e.vy[i]!);
      low = Math.min(low, y);
      if (y < -0.5) {
        e.kill(i);
        continue;
      }
      if (this.terre.sandy(x, y) > 0.5 && Math.random() < dt * 3.4) {
        this.drink(x, y);
        e.kill(i);
        continue;
      }
      const c = this.croc;
      if (c && Math.hypot(x - c.root.position.x + 0.75, y + c.root.position.z) < 0.75) {
        e.kill(i);
        this.gulp(c);
        continue;
      }
      for (const f of this.fields)
        if (!f.done && Math.abs(x - f.x) < f.w / 2 && Math.abs(y - f.y) < f.h / 2 && Math.random() < dt * 1.7) {
          e.kill(i);
          this.soak(f);
          break;
        }
    }
    if (low < this.front - 0.05) {
      this.front = low;
      this.since = t;
    }
    // l'eau s'est perdue : le bouton pour recommencer se montre, et repart si elle retrouve son chemin
    if (this.won && this.still() > 8 !== tools.value.length > 0) {
      if (tools.value.length) tools.value = [];
      else this.offer();
    }
    this.flowing += (clamp(v / 420) - this.flowing) * Math.min(1, dt * 3);
    this.river?.set(this.flowing * 0.5, 0.9 + this.flowing * 0.4);
    this.bloom(dt);
    for (const p of [this.wheat, ...this.weeds]) p.tick(dt, t);
    for (const f of this.fields) if (!f.done) f.drop.position.y = 1.5 + Math.abs(Math.sin(t * 3 + f.x)) * 0.45;
  }
  override before(r: Parameters<NonNullable<Level['before']>>[0]) {
    this.eau.draw(r);
  }
  /** Le long de l'eau, la terre noire se couvre d'herbe et de fleurs. */
  private bloom(dt: number) {
    this.sprout += dt;
    if (this.sprout < (this.o.free ? 0.05 : 0.09) || !this.eau.n) return;
    this.sprout = 0;
    const i = Math.floor(Math.random() * this.eau.n),
      a = Math.random() * Math.PI * 2,
      r = 0.6 + Math.random() * 0.6,
      x = this.eau.x[i]! + Math.cos(a) * r,
      y = this.eau.y[i]! + Math.sin(a) * r;
    if (y > GH - 0.5 || y < 0.2 || Math.abs(x) > 4.7 || this.terre.sandy(x, y) > 0.05) return;
    for (let k = 0; k < 6; k++) if (this.terre.solid(x + Math.cos(k) * 0.24, y + Math.sin(k) * 0.24) < 0.95) return;
    if (this.weeds.some((w) => w.l.some((p) => Math.hypot(p.x - x, p.y - y) < 0.42))) return;
    if (this.fields.some((f) => Math.abs(x - f.x) < f.w / 2 + 0.3 && Math.abs(y - f.y) < f.h / 2 + 0.3)) return;
    if (this.solidProps.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + 0.25)) return;
    const w = this.weeds[Math.random() < 0.62 ? 0 : Math.random() < 0.5 ? 1 : 2]!;
    if (!w.add(x, y, 0.75 + Math.random() * 0.5)) return;
    tone(72 + [0, 2, 4, 7, 9, 12, 14][Math.floor(Math.random() * 7)]!, 0.07, 'kalimba');
    if (this.o.free)
      this.record(
        this.weeds.reduce((n, p) => n + p.l.length, 0),
        (n) => String(n),
      );
  }
  private solidProps: [number, number, number][] = [];
  /** Le sable boit. */
  private drink(x: number, y: number) {
    this.lost++;
    if (this.lost % 5 === 0) {
      this.fx.burst('puff', 1, x, 0.2, -y, { v: 0.4, up: 1.6, s: 0.16, c: [C.platre], life: 0.6 });
      sfx('goutte', { v: 0.12, r: 0.6 });
    }
    if (this.lost === 26 && !this.o.free) this.say('l3_sable');
  }
  private gulp(c: Croc) {
    this.drunk++;
    if (this.drunk === 1) {
      c.feel('oh');
      sfx('hein', { v: 0.4, r: 0.55 });
    }
    c.jaw.to = 0.7;
    c.belly.to = Math.min(1.5, this.drunk / 40);
    if (this.drunk % 9 === 0) {
      sfx('glou', { v: 0.35, r: 0.8 });
      c.feel('malin');
    }
    if (this.drunk === 30 && !this.o.free) this.say('l3_croco');
    if (this.drunk >= 60) {
      // trop bu
      this.drunk = 1;
      c.belly.to = 0;
      c.belly.v = -6;
      c.jaw.v = 9;
      c.feel('rire');
      c.squash(6);
      sfx('rot', { v: 0.8 });
      this.shake(5);
      this.bubble(
        lang.value === 'fr' ? 'Burp !' : 'Burp!',
        () => c.root.position.clone().add(V(-0.9, 1.3, 0)),
        1.1,
        'gros',
      );
      this.fx.burst('drop', 26, c.root.position.x - 1, 0.6, c.root.position.z, {
        v: 3.5,
        up: 6,
        s: 0.13,
        c: [C.lagon, C.azur, C.turquoise],
        life: 0.9,
      });
      void this.flow.wait(1.4).then(() => c.feel('calme'));
    }
  }
  /** Une goutte de plus dans un champ. */
  private soak(f: Champ) {
    f.got++;
    this.since = this.flow.time;
    if (f.got === 1) {
      this.say(null);
      f.man.feel('oh').reach(1.2);
      f.man.face.heavy = 0;
      sfx('hein', { v: 0.4, r: 1.3 });
    }
    while (f.up < f.spots.length && f.got / f.need >= (f.up + 1) / f.spots.length) {
      const [x, y] = f.spots[f.up]!;
      this.wheat.add(x, y, 1);
      this.fx.burst('crumb', 3, x, 0.15, -y, { v: 1.6, up: 2.6, s: 0.1, c: [C.limon, C.pousse], life: 0.5 });
      sfx('pousse', { v: 0.3, r: 0.8 + f.up * 0.045 });
      f.up++;
    }
    if (f.got >= f.need) this.reap(f);
  }
  private reap(f: Champ) {
    f.done = true;
    f.dry.visible = false;
    this.drop(f.drop);
    f.man.cheer();
    this.fx.shine(f.x, 1.2, -f.y, 12, 0.2);
    this.fx.party(f.x, 1, -f.y, 30);
    sfx('tableau', { v: 0.6 });
    sfx('youpi', { v: 0.45, r: 1.05 });
    this.grelot.push(4);
    sfx('tinte', { v: 0.4 });
    const t = this.flow.every(() => {
      if (Math.sin(this.flow.time * 9) > 0.96) f.man.squash(2.4);
    });
    void this.flow.wait(3).then(t);
    if (this.fields.every((q) => q.done)) this.won?.();
  }

  /* ---------- décors ---------- */
  private put(o: Object3D, x: number, y: number, h = 0) {
    this.props.push(this.add(at(o, x, h, -y)));
    return o;
  }
  private rock(x: number, y: number, r: number, k = 0) {
    this.terre.rock(x, y, r);
    this.solidProps.push([x, y, r]);
    const R = rng(Math.round(x * 31 + y * 17) + 99),
      g = group(
        at(
          box(r * 1.7, r * 1.15, r * 1.6, ['#6d628f', k ? '#a99bcf' : '#9a8dc2'], r * 0.4),
          0,
          r * 0.4,
          0,
          R.range(-0.1, 0.1),
          R.range(0, 3),
          R.range(-0.1, 0.1),
        ),
      );
    if (r > 0.6)
      g.add(
        at(
          box(r * 0.9, r * 0.7, r * 0.8, ['#6d628f', '#b7a9dc'], r * 0.25),
          r * R.range(-0.8, 0.8),
          r * 0.25,
          r * 0.7,
          0,
          R.range(0, 3),
          0.1,
        ),
      );
    return this.put(bake(g, stone), x, y);
  }
  private field(
    x: number,
    y: number,
    w: number,
    h: number,
    need: number,
    mx: number,
    my: number,
    skin: string = C.peau,
  ): Champ {
    this.terre.basin(x, y, w, h);
    const spots: Pt[] = [],
      nx = Math.round(w / 0.62),
      ny = Math.round(h / 0.62);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        spots.push([x - w / 2 + ((i + 0.5) * w) / nx + (j % 2 ? 0.09 : -0.09), y - h / 2 + ((j + 0.5) * h) / ny]);
    const R = rng(7);
    spots.sort(() => R() - 0.5);
    const dry = group();
    for (const [a, b] of spots)
      dry.add(
        at(cyl(0.02, 0.012, 0.26, C.cuir, 0.002, 5), a - x, 0, y - b, 0.35, a * 9, 0.3),
        at(cyl(0.016, 0.01, 0.15, C.acajou, 0.002, 5), a - x + 0.05, 0.08, y - b, 0, 0, -0.9),
      );
    const d = this.put(bake(dry), x, y),
      drop = this.put(bake(goutte()), x, y, 1.5),
      _lean = (drop.rotation.x = -0.7),
      man = new Peg({ skin, belly: 0.03 });
    this.add(man).put(mx, 0, -my);
    man.feel('triste', true);
    man.face.heavy = 0.45;
    man.root.scale.setScalar(0.95);
    man.root.rotation.x = -0.62;
    this.folk.push(man);
    void _lean;
    return { x, y, w, h, need, got: 0, spots, up: 0, dry: d, drop, man, done: false };
  }
  private clearAll() {
    for (const o of this.props) this.drop(o);
    for (const p of this.folk) this.drop(p);
    if (this.croc) this.drop(this.croc);
    this.croc = null;
    this.trunk = null;
    this.props = [];
    this.folk = [];
    this.fields = [];
    this.solidProps = [];
    this.eau.bars = [];
    this.eau.n = 0;
    this.lost = this.drunk = 0;
    for (const w of [this.wheat, ...this.weeds]) w.l = [];
  }
  private ty = 6.75;
  private build(i: number) {
    this.clearAll();
    this.terre.fresh();
    if (i === 0) {
      this.rock(-3.7, 7.4, 0.75);
      this.rock(3.9, 9.2, 0.6, 1);
      this.rock(4.1, 5.2, 0.45);
      this.fields = [this.field(0.3, 2.5, 3.7, 2.5, 105, -2.75, 2.2)];
    } else if (i === 1) {
      for (const [x, y, r] of [
        [-3.6, 8.2, 1.75],
        [-1.7, 8, 1.6],
        [-0.6, 6.5, 1.25],
        [-3.2, 5.9, 1.4],
      ] as const)
        this.terre.sand(x, y, r);
      this.rock(1.5, 4.3, 0.72);
      this.rock(-4.3, 10.4, 0.55, 1);
      this.fields = [this.field(-1.9, 2.1, 3.6, 2.2, 105, 1.3, 1.4, C.peau3)];
      const c = (this.croc = this.add(new Croc()));
      c.put(3.0, 0, -7.9);
      c.root.rotation.x = -0.3;
      c.feel('dodo', true);
      this.terre.dig(1.95, 7.9, 0.6, true);
      this.terre.dig(2.3, 7.9, 0.55, true);
      this.solidProps.push([3.6, 7.9, 1.4], [4.6, 7.9, 0.6]);
      for (let x = 2.8; x < 5; x += 0.3) this.terre.rock(x, 7.9, 0.5);
      this.zzz(c);
    } else {
      this.ty = 6.75;
      for (const x of [-4.5, -3.3, -2.15, 2.15, 3.3, 4.5])
        this.rock(x, 7.0 + (Math.abs(x) > 3 ? 0.15 : 0), 0.68, Math.round(x * 3) % 2);
      for (const y of [4.9, 4.0, 3.1]) this.rock(0, y, 0.5, y > 4 ? 1 : 0);
      this.terre.dig(0, this.ty, 1.42, true);
      for (const s of [-1, 1]) this.terre.dig(s * 0.85, this.ty - 0.9, 0.7, true);
      this.trunk = this.put(bake(tronc()), 0, this.ty, 0.1);
      this.eau.bars = [{ x0: 0, y0: 0, x1: 0, y1: 0, r: 0.2 }];
      this.tilt.set(-1);
      this.fields = [
        this.field(-2.75, 1.9, 2.9, 2.1, 85, -4.2, 3.9, C.peau2),
        this.field(2.75, 1.9, 2.9, 2.1, 85, 4.2, 3.9, C.peau3),
      ];
    }
  }
  private zzz(c: Croc) {
    let t = 1;
    const stop = this.flow.every((dt) => {
      if (this.croc !== c) return void stop();
      t -= dt;
      if (t > 0 || c.face.mood !== 'dodo') return;
      t = 3;
      sfx('ronfle', { v: 0.16, r: 0.8 });
      this.bubble('Zzz', () => c.root.position.clone().add(V(-0.3, 1.2, 0)), 1.6);
    });
  }
  /** Le jardin sort de terre, pièce par pièce. */
  private async pop() {
    const l = [...this.props, ...this.folk.map((p) => p.root), ...(this.croc ? [this.croc.root] : [])];
    l.forEach((o) => {
      const s = o.scale.x;
      o.scale.setScalar(0.001);
      const y = -o.position.z;
      void this.flow.wait(0.1 + (GH - y) * 0.04).then(() => {
        sfx('pop', { v: 0.12, r: 0.8 + Math.random() * 0.5 });
        return this.flow.tween(0.32, (k) => o.scale.setScalar(Math.max(0.001, s * k)), easeBack);
      });
    });
    await this.flow.wait(0.95);
  }

  /* ---------- tableaux ---------- */
  protected override async intro() {
    this.grelot.feel('joie');
  }
  protected async tableau(i: number) {
    this.build(i);
    await this.pop();
    const f = this.fields[0]!;
    if (i === 0) {
      f.man.no();
      sfx('oh', { v: 0.4 });
    }
    this.say(i === 2 ? 'l3_tronc' : 'l3_creuse');
    const path: Record<number, () => (Vector3 | (() => Vector3))[]> = {
      0: () => [G(0.6, GH + 0.2, 0.2), G(-0.6, 9, 0.2), G(0.7, 6.4, 0.2), G(0.2, 3.8, 0.2)],
      1: () => [G(1, GH + 0.2, 0.2), G(1.05, 9, 0.2), G(0.95, 5.4, 0.2), G(0, 4.3, 0.2), G(-1.2, 3.2, 0.2)],
    };
    this.fresh();
    this.demo = async () => {
      // l'eau est en chemin : on la regarde arriver, mais pas éternellement si elle n'arrive qu'au goutte à goutte
      if (this.worked > 12 && this.still() < 1.6 && this.flow.time - this.dugAt < 8) return;
      if (this.still() > 11) {
        const b = document.querySelector('.outils button')?.getBoundingClientRect();
        if (b) return this.gesture([this.world(b.x + b.width / 2, b.y + b.height / 2)]);
      }
      if (i < 2) return this.gesture(path[i]!(), 1.8);
      const [l, r] = this.fields as [Champ, Champ];
      if (this.eau.n < 20) return this.gesture([G(0.2, GH + 0.2, 0.2), G(0, 8, 0.2)], 1.1);
      if (!l.done && l.got === 0 && this.tilt.to < 0) return this.gesture([G(-0.9, 5.7, 0.2), G(-2.5, 3, 0.2)], 1);
      if (!r.done && l.done && this.tilt.to < 0) return this.gesture([G(0, this.ty, 0.4)]);
      return this.gesture([G(0.9, 5.7, 0.2), G(2.5, 3, 0.2)], 1);
    };
    if (i === 2)
      this.grabs = [
        {
          at: () => G(0, this.ty, 0.3),
          r: 0.95,
          down: () => {
            this.tilt.to = -this.tilt.to;
            sfx('clac', { v: 0.7 });
            sfx('craque', { v: 0.3, r: 1.4 });
            this.fx.dust(0, 0.4, -this.ty, 4, 0.18);
          },
        },
      ];
    await new Promise<void>((ok) => (this.won = ok));
    this.won = null;
    tools.value = [];
    this.release();
    this.grabs = [];
    this.demo = null;
    this.say(null);
    this.folk.forEach((p) => p.cheer());
    void this.land(f);
    await this.flow.wait(1.5);
  }
  /** L'oie s'invite toujours quand il y a de l'eau. */
  private async land(f: Champ) {
    const g = this.goose;
    g.flap = 1;
    g.turn.set(0.9);
    g.put(-7, 5, -f.y - 3);
    const a = g.root.position.clone(),
      b = G(f.x - 0.2, f.y - 0.2);
    await this.flow.tween(1, (k) => g.root.position.lerpVectors(a, b, k).setY(5 * (1 - k) ** 1.6));
    g.flap = 0;
    g.squash(-5);
    g.honk();
    sfx('coin', { v: 0.6 });
    sfx('plouf', { v: 0.4 });
    this.fx.burst('drop', 14, b.x, 0.2, b.z, { v: 3, up: 4, s: 0.12, c: [C.lagon, C.azur], life: 0.7 });
  }
  protected override async between() {
    const g = this.goose;
    g.flap = 1;
    sfx('coin', { v: 0.4, r: 1.2 });
    void g.hop(this.flow, 8, 7, 1, 0.7, g.root.position.z - 2);
    const l = [...this.props, ...this.folk.map((p) => p.root), ...(this.croc ? [this.croc.root] : [])];
    void this.flow.tween(0.35, (k) => l.forEach((o) => o.scale.setScalar(Math.max(0.001, o.scale.x * (1 - k)))));
    this.eau.n = 0;
    sfx('glisse', { v: 0.4 });
    for (let y = GH; y >= 0; y -= 0.6) {
      for (let x = -4.8; x <= 4.8; x += 0.4) this.terre.fill(x, y, 0.5);
      await this.flow.wait(0.025);
    }
  }
  /** La crue : tout verdit d'un coup. */
  protected override async finale() {
    void this.frame({ y: 7.8, h: 17, w: 11 }, 1.6);
    sfx('gagne', { v: 0.7 });
    const R = rng(5);
    for (let i = 0; i < 90; i++) {
      const x = R.range(-4.7, 4.7),
        y = R.range(0.3, GH - 0.6);
      if (this.terre.solid(x, y) < 0.95 || this.solidProps.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + 0.2))
        continue;
      this.weeds[i % 5 < 3 ? 0 : i % 5 === 3 ? 1 : 2]!.add(x, y, 0.8 + R() * 0.6);
      if (i % 6 === 0) {
        tone(67 + [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.floor(i / 10)]!, 0.2, 'kalimba');
        await this.flow.wait(0.05);
      }
    }
    this.fx.party(0, 1, -6, 70);
    this.hippo.jaw.v = 10;
    sfx('hippo', { v: 0.5 });
    await this.flow.wait(1.7);
  }

  /* ---------- bac à sable ---------- */
  protected override async libre() {
    this.clearAll();
    this.terre.fresh();
    this.rock(-2.4, 6.2, 0.8);
    this.rock(2.8, 8.2, 0.7, 1);
    this.rock(1.9, 3.4, 0.6);
    this.terre.sand(3.6, 5, 1.1);
    this.record(0, String);
    await this.pop();
    this.demo = () => this.gesture([G(-0.6, GH + 0.2, 0.2), G(0.9, 8.6, 0.2), G(-1.1, 5, 0.2), G(0.4, 2, 0.2)], 1.8);
    const show = () =>
      (tools.value = (['pelle', 'terre', 'goutte'] as const).map((k) => ({ k, icon: k, on: this.mode === k })));
    cmd.tool = (k) => {
      sfx('tap');
      this.mode = k as typeof this.mode;
      show();
    };
    show();
    await new Promise<void>(() => {});
  }
  override dispose() {
    this.river?.stop();
    this.eau.dispose();
    this.terre.tex.dispose();
    super.dispose();
  }
}

/** Barque de papyrus. */
function barque() {
  const g = group();
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 0.2;
    g.add(
      rope(
        [
          [-1.35, 0.62, z * 0.2],
          [-1.05, 0.28, z * 0.7],
          [-0.5, 0.08, z],
          [0.5, 0.08, z],
          [1.05, 0.3, z * 0.7],
          [1.3, 0.72, z * 0.2],
        ],
        0.15,
        i % 2 ? C.pousse : C.sable,
        8,
      ),
    );
  }
  for (const x of [-0.95, -0.35, 0.35, 0.95])
    g.add(at(box(0.1, 0.34, 1.06, C.corail, 0.04), x, 0.12 + Math.abs(x) * 0.14, 0));
  return g;
}
function goutte() {
  return group(
    at(
      turn(
        [
          [0, 0],
          [0.26, 0.08],
          [0.33, 0.3],
          [0.2, 0.6],
          [0.05, 0.84],
          [0, 0.9],
        ],
        [C.lapis, C.azur],
        20,
      ),
      0,
      0,
      0,
    ),
    at(ball(0.07, C.blanc, 1, 1.4, 0.5, 8), -0.14, 0.36, 0.27),
  );
}
/** Tronc de palmier creusé, sur son pivot. */
function tronc() {
  const g = group(at(cyl(0.34, 0.34, 0.36, C.acajou, 0.05, 20), 0, -0.05, 0));
  for (let i = 0; i < 9; i++)
    g.add(at(cyl(0.22, 0.25, 0.27, i % 2 ? C.bois : C.cuir, 0.04, 14), -1.2 + i * 0.27, 0.36, 0, 0, 0, -Math.PI / 2));
  g.add(at(ball(0.14, C.corail, 1, 0.8, 1, 14), 0, 0.62, 0));
  return g;
}
