/* Niveau 5 : le défi des bâtisseurs.
   Trois façons de tenir debout : une base large, un contrepoids, une forme qui s'emboîte. Les blocs obéissent à une vraie physique de solides. */
import { type Body, Box, Vec2, World } from 'planck';
import { type Object3D, Vector3 } from 'three';
import { clamp, damp, easeBack, easeOut, lerp } from '../../core/math.ts';
import { Level, type LevelStart } from '../../game/level.ts';
import { cmd, tools } from '../../game/play.ts';
import { sfx, tone } from '../../sound/audio.ts';
import { Goose, Grelot, Hippo, Peg } from '../../toy/cast.ts';
import { at, bake, ball, box, cut, cyl, group, type Pt } from '../../toy/forms.ts';
import { C, stone } from '../../toy/paint.ts';
import { cloud, ghost, hill, palm, pyramid, Rock, stand, star, Tip, V } from '../../toy/props.ts';

const PIT = -1.55;
interface Bloc {
  toy: Rock;
  w: number;
  h: number;
  body: Body | null;
  home: Pt;
  st: 'pend' | 'main' | 'libre' | 'attente';
  rope: Object3D;
  /** Depuis quand il est tombé. */ out: number;
}
export class Pyramide extends Level {
  readonly id = 'pyramide';
  readonly of = 3;
  phys = new World(new Vec2(0, -21));
  blocs: Bloc[] = [];
  private rigid: { b: Body; w: number; h: number }[] = [];
  private acc = 0;
  private ghostly: Object3D | null = null;
  private set: Object3D[] = [];
  goose = new Goose();
  hippo = new Hippo();
  grelot = new Grelot();
  private crew = [new Peg({ beard: true }), new Peg({ robe: C.malachite, long: true, skin: C.peau3, band: C.corail })];
  private goal: Object3D;
  goalY = 0;
  private ok: (() => void) | null = null;
  private testing = false;
  private falls = 0;
  private offset = new Vector3();
  private calm = 0;

  constructor(o: LevelStart) {
    super(['#4b2f8f', '#c2508f', '#ff8f5f', '#ffd27a'], { x: 0, y: 4.9, w: 9.9, h: 14.4 }, o);
    this.tune = 'sommet';
    this.sun.color.set('#ffdfb8');
    this.hemi.color.set('#e6c8ff');
    this.hemi.groundColor.set('#ff8f76');
    const back = group(
      at(pyramid(13, 7.4, '#ff9a5c', '#ef7f4c'), 5.6, PIT - 0.4, -6),
      at(pyramid(8, 4.4, '#e0628a', '#cc5080'), -5.4, PIT - 0.4, -5.4),
      at(
        hill(
          [
            [-18, -1.4],
            [-10, 1.1],
            [-3, 0.5],
            [3, 1.2],
            [9, 0.6],
            [15, 1.3],
            [19, -1.4],
          ],
          '#ffb35c',
        ),
        0,
        PIT,
        -4.6,
      ),
      at(palm(3.4, 8, 0.12), -6.6, PIT, -3),
      at(palm(2.6, 7, -0.12), 6.5, PIT, -2.4),
    );
    this.add(bake(back));
    this.add(at(stand({ front: C.prune, frieze: [C.pivoine, C.turquoise, C.soleil] }), 0, PIT, 0));
    this.add(at(cloud(3, '#ffc6b8', 9), -3.4, 12.6, -5));
    this.add(at(cloud(2.4, '#e2b4f0', 9), 3.6, 10.4, -5.2));
    this.goal = this.add(star(0.62));
    this.goal.visible = false;
    this.add(this.goose).put(9, 9, 0);
    this.add(this.hippo).put(20, PIT, 0);
    this.add(this.grelot).put(-4.0, PIT, 1.6);
    this.crew.forEach((p, i) =>
      this.add(p)
        .put(3.9 + i * 0.95, PIT, 0.4 + i * 1.1)
        .turn.set(-0.4),
    );
  }

  /* ---------- solides ---------- */
  private solid(x: number, y: number, w: number, h: number, friction = 0.9) {
    const b = this.phys.createBody({ position: new Vec2(x, y) });
    b.createFixture({ shape: new Box(w / 2, h / 2), friction });
    this.rigid.push({ b, w, h });
    return b;
  }
  private bloc(w: number, h: number, home: Pt, c: string, dark: string, d = 1.7): Bloc {
    const toy = this.add(new Rock(w, h, c, dark, d)),
      rope = bake(
        group(at(cyl(0.035, 0.035, 9, C.sable, 0.004, 8), 0, h, 0), at(ball(0.12, C.corail), 0, h + 0.04, 0)),
      );
    toy.root.add(rope);
    toy.put(home[0], home[1] + 9, 0);
    const b: Bloc = { toy, w, h, body: null, home, st: 'pend', rope, out: 0 };
    this.blocs.push(b);
    this.grabs.push({
      at: () =>
        toy.root.position
          .clone()
          .add(V(-Math.sin(toy.root.rotation.z) * h * 0.5, Math.cos(toy.root.rotation.z) * h * 0.5, d / 2)),
      r: Math.min(1.15, w * 0.62),
      on: () => !this.testing && (b.st === 'pend' || b.st === 'libre'),
      down: (p) => {
        if (b.body) this.phys.destroyBody(b.body);
        b.body = null;
        b.st = 'main';
        b.rope.visible = false;
        this.offset.set(toy.root.position.x - p.x, toy.root.position.y - p.y + 0.35, 0);
        toy.feel('oh').squash(4);
        sfx('pop', { v: 0.4, r: 1.2 - w * 0.12 });
      },
      move: (p) => {
        toy.root.position.x = clamp(p.x + this.offset.x, -4.9 + w * 0.3, 4.9 - w * 0.3);
        toy.root.position.y = Math.max(PIT + 0.2, p.y + this.offset.y);
      },
      up: () => this.let(b),
    });
    return b;
  }
  /** Hauteur où le bloc se poserait, juste dessous. */
  private below(b: Bloc) {
    const x = b.toy.root.position.x,
      y = b.toy.root.position.y;
    let top = PIT;
    const look = (B: Body) => {
      for (let f = B.getFixtureList(); f; f = f.getNext()) {
        const a = f.getAABB(0);
        if (
          a.upperBound.x > x - b.w / 2 + 0.06 &&
          a.lowerBound.x < x + b.w / 2 - 0.06 &&
          (a.lowerBound.y < y + b.h * 0.7 || a.upperBound.y < y + 0.1)
        )
          top = Math.max(top, a.upperBound.y);
      }
    };
    for (const r of this.rigid) look(r.b);
    for (const o of this.blocs) if (o !== b && o.body) look(o.body);
    return top;
  }
  private let(b: Bloc) {
    const p = b.toy.root.position,
      y = Math.max(p.y, this.below(b) + 0.02);
    b.st = 'libre';
    b.out = 0;
    const B = (b.body = this.phys.createBody({
      type: 'dynamic',
      position: new Vec2(p.x, y + b.h / 2),
      angularDamping: 0.6,
      linearDamping: 0.05,
    }));
    B.createFixture({ shape: new Box(b.w / 2 - 0.01, b.h / 2 - 0.01), density: 1, friction: 0.85, restitution: 0.02 });
    b.toy.feel('peur');
    this.calm = 0;
  }
  private physics(dt: number) {
    this.acc = Math.min(0.1, this.acc + dt);
    while (this.acc > 1 / 120) {
      this.acc -= 1 / 120;
      this.phys.step(1 / 120, 8, 4);
    }
    const t = this.flow.time;
    for (const b of this.blocs) {
      const r = b.toy.root;
      if (b.st === 'pend') {
        r.position.x = damp(r.position.x, b.home[0], 7, dt);
        r.position.y = damp(r.position.y, b.home[1], 7, dt);
        r.position.z = damp(r.position.z, 0, 8, dt);
        r.rotation.z = Math.sin(t * 1.4 + b.home[0]) * 0.05;
        continue;
      }
      if (b.st === 'attente') continue;
      if (b.st === 'main') {
        r.rotation.z = damp(r.rotation.z, 0, 14, dt);
        r.position.z = damp(r.position.z, 0.5, 14, dt);
        continue;
      }
      const B = b.body!,
        p = B.getPosition(),
        a = B.getAngle(),
        v = B.getLinearVelocity().length(),
        w = Math.abs(B.getAngularVelocity());
      r.position.set(p.x + Math.sin(a) * (b.h / 2), p.y - Math.cos(a) * (b.h / 2), damp(r.position.z, 0, 16, dt));
      r.rotation.z = a;
      const was = r.userData.v ?? 0;
      if (was > 2.2 && v < was * 0.4) {
        const k = clamp(was / 9);
        sfx(b.w > 2.6 ? 'boum' : 'choc', { v: 0.25 + k * 0.6, r: 1.25 - b.w * 0.09 });
        b.toy.squash(-4 * k - 1);
        this.shake(3 + k * 5);
        this.fx.dust(p.x, p.y - b.h / 2, 1, 5, 0.22);
      }
      r.userData.v = v;
      if (w > 0.5 || Math.abs(a) > 0.16) b.toy.feel('peur');
      else if (v < 0.1 && b.toy.face.mood === 'peur') b.toy.feel('joie');
      // tombé dans le sable : la corde le remonte
      if (p.y - b.h / 2 < -0.35 && !this.testing) {
        b.out += dt;
        if (b.out > 0.7 || p.y < PIT - 3) this.reel(b);
      }
    }
  }
  private reel(b: Bloc) {
    if (b.body) this.phys.destroyBody(b.body);
    b.body = null;
    b.st = 'pend';
    b.out = 0;
    b.rope.visible = true;
    b.toy.feel('triste');
    sfx('fuse', { v: 0.25 });
    void this.flow.wait(0.8).then(() => b.st === 'pend' && b.toy.feel('calme'));
    this.falls++;
    this.fell();
  }
  /** Un bloc est tombé : conseil au bout de quelques essais. */
  private fell: () => void = () => {};
  private clear() {
    for (const b of this.blocs) {
      if (b.body) this.phys.destroyBody(b.body);
      this.drop(b.toy);
    }
    for (const r of this.rigid) this.phys.destroyBody(r.b);
    for (const o of this.set) this.drop(o);
    this.blocs = [];
    this.rigid = [];
    this.set = [];
    this.grabs = [];
    this.falls = 0;
    this.fell = () => {};
    this.solid(0, PIT - 1, 40, 2);
  }
  private still() {
    return this.blocs.every(
      (b) =>
        b.st !== 'main' &&
        (!b.body || (b.body.getLinearVelocity().length() < 0.09 && Math.abs(b.body.getAngularVelocity()) < 0.09)),
    );
  }
  private topOf() {
    let y = 0,
      T: Bloc | null = null;
    for (const b of this.blocs) {
      if (b.st !== 'libre' || !b.body) continue;
      let q = -9;
      for (let f = b.body.getFixtureList(); f; f = f.getNext()) q = Math.max(q, f.getAABB(0).upperBound.y);
      if (q > y) {
        y = q;
        T = b;
      }
    }
    return { y, b: T };
  }
  /** Montre le premier bloc qui n'est pas à sa place, et où le poser. Si un autre occupe cette place, on l'enlève d'abord : il tombe, et sa corde le remonte. */
  private guide(plan: { b: Bloc; x: number; y: number; /** écart toléré */ d: number }[], away: (b: Bloc) => number) {
    const good: Bloc[] = [];
    for (const { b, x, y, d } of plan) {
      const p = b.body?.getPosition();
      if (p && Math.abs(p.x - x) < d && Math.abs(p.y - y) < 0.3) {
        good.push(b);
        continue;
      }
      const taken = this.blocs
          .filter((o) => {
            const q = o.body?.getPosition();
            return q && o !== b && !good.includes(o) && Math.abs(q.x - x) < (o.w + b.w) / 2 - 0.1 && q.y > y - b.h / 2;
          })
          .sort((m, n) => n.body!.getPosition().y - m.body!.getPosition().y)[0],
        o = taken ?? b;
      return this.gesture(
        [
          () => o.toy.root.position.clone().add(V(0, o.h / 2, 0.9)),
          taken ? V(away(o), y + 1.4, 0.9) : V(x, y + 0.15, 0.9),
        ],
        1,
      );
    }
    return Promise.resolve();
  }
  private preview() {
    const b = this.blocs.find((q) => q.st === 'main');
    if (!b) {
      if (this.ghostly) this.drop(this.ghostly);
      this.ghostly = null;
      return;
    }
    if (!this.ghostly) {
      this.ghostly = this.add(ghost(b.w, b.h));
      this.ghostly.position.z = 0.9;
    }
    this.ghostly.position.x = b.toy.root.position.x;
    this.ghostly.position.y = this.below(b);
  }
  protected override tick(dt: number) {
    this.physics(dt);
    this.preview();
    if (this.goal.visible) {
      this.goal.rotation.z = Math.sin(this.flow.time * 2) * 0.16;
      this.goal.position.y = this.goalY + 0.55 + Math.sin(this.flow.time * 3) * 0.08;
    }
    this.each(dt);
  }
  private each: (dt: number) => void = () => {};

  /* ---------- tableaux ---------- */
  protected override async intro() {
    this.grelot.feel('joie');
    await this.flow.wait(0.3);
  }
  protected async tableau(i: number) {
    this.clear();
    if (i === 0) await this.tower();
    else if (i === 1) await this.roof();
    else await this.puzzle();
    this.each = () => {};
    this.release();
    this.grabs = [];
    this.demo = null;
    this.say(null);
  }
  private table(w: number) {
    const t = this.add(
      bake(
        group(
          at(box(w, -PIT - 0.1, 2.6, [C.turquoise, C.lagon], 0.1), 0, PIT / 2 - 0.05, 0),
          at(box(w + 0.3, 0.26, 2.9, C.soleil, 0.08), 0, -0.13, 0),
        ),
      ),
    );
    this.set.push(t);
    this.solid(0, PIT / 2, w + 0.3, -PIT);
    return t;
  }
  private async hang() {
    this.blocs.forEach((b, k) => {
      b.st = 'attente';
      void this.flow.wait(0.12 * k).then(() => {
        b.st = 'pend';
        sfx('hop', { v: 0.25, r: 0.8 + k * 0.08 });
      });
    });
    await this.flow.wait(0.6 + this.blocs.length * 0.12);
  }
  /** 1. Empiler : large en bas, étroit en haut. L'oie vient vérifier. */
  private async tower() {
    void this.fall(this.table(5.2), 8, 0.5);
    const H = 1.06;
    this.bloc(1.35, H, [-3.4, 8.1], '#ffd98a', '#e7b05a');
    this.bloc(3.9, H, [2.7, 10.2], C.calcaire, C.pierre);
    this.bloc(2.15, H, [0.1, 8.1], C.granite, '#b9604f');
    this.bloc(3.0, H, [-2.4, 10.2], '#b8a4e8', '#8b74c4');
    await this.hang();
    this.goalY = H * 4;
    this.goal.visible = true;
    this.goal.position.set(0, this.goalY + 0.5, -1.2);
    this.goal.scale.setScalar(0.01);
    void this.flow.tween(0.4, (k) => this.goal.scale.setScalar(Math.max(0.01, k)), easeBack);
    sfx('etoile', { v: 0.5 });
    this.say('l5_empile');
    this.demo = () => {
      // du plus large au plus étroit, chacun au milieu du précédent
      let x = 0;
      return this.guide(
        [...this.blocs]
          .sort((a, b) => b.w - a.w)
          .map((b, k) => {
            const p = { b, x, y: H * (k + 0.5), d: k ? 1.2 : 1 };
            if (b.body && Math.abs(b.body.getPosition().y - p.y) < 0.3) x = b.body.getPosition().x;
            return p;
          }),
        (b) => (b.body!.getPosition().x < x ? -4.4 : 4.4),
      );
    };
    this.fell = () => {
      if (this.falls >= 2) this.say('l5_large');
    };
    let seen = 0;
    this.each = (dt) => {
      const n = this.blocs.filter((b) => b.st === 'libre').length;
      if (n > seen) tone(62 + n * 4, 0.35);
      seen = n;
      if (this.testing || !this.still()) {
        this.calm = 0;
        return;
      }
      this.calm += dt;
      const { y, b } = this.topOf();
      if (y > this.goalY - 0.3 && b && this.calm > 0.55) void this.inspect(b);
    };
    await new Promise<void>((ok) => (this.ok = ok));
    this.each = () => {}; // une seule visite de l'oie
    await this.cheers(this.goalY);
  }
  /** L'oie se pose tout en haut, sans douceur. */
  private async inspect(b: Bloc) {
    this.testing = true;
    const again = this.demo;
    this.demo = null;
    const g = this.goose,
      B = b.body!,
      top = () => {
        const p = B.getPosition(),
          a = B.getAngle();
        return V(p.x - Math.sin(a) * (b.h / 2), p.y + Math.cos(a) * (b.h / 2), 0);
      };
    this.blocs.forEach((q) => q.toy.feel('peur'));
    g.flap = 1;
    g.turn.set(-1.1);
    g.put(6.5, this.goalY + 5, 0.4);
    sfx('coin', { v: 0.5, r: 1.2 });
    const s = g.root.position.clone();
    await this.flow.tween(
      1.05,
      (k) => g.root.position.lerpVectors(s, top(), k).add(V(0, Math.sin(k * Math.PI) * 1.2)),
      (t) => t * t * (3 - 2 * t),
    );
    g.flap = 0;
    g.squash(-6);
    g.honk();
    sfx('coin', { v: 0.8 });
    sfx('choc', { v: 0.6 });
    this.shake(7);
    B.setAwake(true);
    B.applyLinearImpulse(new Vec2(-0.55, -5.5), new Vec2(top().x - b.w * 0.16, top().y), true);
    const ride = this.flow.every(() => {
      const p = top();
      g.root.position.set(p.x, p.y, 0.2);
      g.root.rotation.z = B.getAngle();
    });
    await this.flow.wait(1.5);
    ride();
    g.root.rotation.z = 0;
    this.testing = false;
    if (this.topOf().y > this.goalY - 0.35) {
      this.blocs.forEach((q) => q.toy.feel('rire'));
      this.ok?.();
      return;
    }
    sfx('rate', { v: 0.4 });
    g.flap = 1;
    void g.hop(this.flow, 8, this.goalY + 6, 1, 0.9);
    this.calm = 0;
    this.demo = again;
  }
  private async cheers(y: number) {
    this.ok = null;
    this.goal.visible = false;
    this.fx.shine(0, y + 0.6, 1, 16, 0.24);
    sfx('etoile', { v: 0.7 });
    this.crew.forEach((c) => c.cheer());
    this.grelot.feel('rire').squash(5);
    sfx('youpi', { v: 0.5 });
    await this.bravo(0, y, 1.4);
    this.goose.flap = 1;
    void this.goose.hop(this.flow, 9, y + 6, 1, 0.9);
    this.crew.forEach((c) => c.feel('calme').reach(0.18));
    this.grelot.feel('calme');
    // tout s'écroule joyeusement
    for (const b of this.blocs)
      b.body?.applyLinearImpulse(new Vec2((Math.random() - 0.5) * 26 * b.w, 9 * b.w), b.body.getPosition(), true);
    sfx('ecroule', { v: 0.6 });
    this.testing = true;
    await this.flow.wait(0.75);
    this.testing = false;
  }

  /** 2. Fermer un toit sans poutre : chaque dalle dépasse un peu, retenue par son propre poids. */
  private async roof() {
    const W = 2.35,
      G = 3.05,
      y = 2.6,
      /** Une petite dalle posée là dépasse juste assez. */ X = 1.95;
    for (const s of [-1, 1]) {
      const g = group();
      for (let i = 0; i < 3; i++)
        g.add(
          at(
            box(W, 1.36, 2.4, i % 2 ? [C.pierre, C.calcaire] : ['#c99a62', C.pierre], 0.1),
            0,
            PIT + 0.7 + i * 1.385,
            0,
          ),
        );
      const o = this.add(at(bake(g, stone), s * (G / 2 + W / 2), 0, 0));
      this.set.push(o);
      void this.rise(o, 7, 0.6);
      this.solid(s * (G / 2 + W / 2), (PIT + y) / 2, W, y - PIT);
    }
    const g = this.grelot;
    void g.hop(this.flow, 0, PIT, 1.6, 0.6, 0);
    this.bloc(2.7, 0.62, [0, 6.5], C.soleil, C.or, 1.9);
    this.bloc(2.0, 0.62, [-2.9, 8.3], C.granite, '#b9604f', 1.9);
    this.bloc(2.0, 0.62, [2.9, 8.3], '#b8a4e8', '#8b74c4', 1.9);
    await this.hang();
    // il pleut des cailloux sur Grelot
    let t = 0.3,
      dry = false;
    const covered = () => {
      const c =
        this.topOf().y > y + 0.9 &&
        this.blocs.some(
          (b) =>
            b.w > 2.4 &&
            b.st === 'libre' &&
            b.body &&
            Math.abs(b.body.getPosition().x) < 0.6 &&
            b.body.getPosition().y > y + 0.4 &&
            Math.abs(b.body.getAngle()) < 0.12,
        );
      return c;
    };
    this.each = (dt) => {
      t -= dt;
      if (t < 0 && !dry) {
        t = 0.75;
        void this.pebble(covered);
      }
      if (this.testing || !this.still()) {
        this.calm = 0;
        return;
      }
      this.calm += dt;
      if (covered() && this.calm > 0.5) void walk();
    };
    this.say('l5_toit');
    this.demo = () => {
      // une petite de chaque côté, selon celles qui y sont déjà, puis la grande par-dessus
      const [big, a, b] = this.blocs as [Bloc, Bloc, Bloc],
        far = (o: Bloc, x: number) => (o.body ? Math.abs(o.body.getPosition().x - x) : 0),
        s = far(a, X) + far(b, -X) < far(a, -X) + far(b, X) ? 1 : -1,
        low = y + a.h / 2;
      return this.guide(
        [
          { b: a, x: s * X, y: low, d: 0.3 },
          { b, x: -s * X, y: low, d: 0.3 },
          { b: big, x: 0, y: low + a.h, d: 0.5 },
        ],
        () => 0,
      );
    };
    this.fell = () => {
      if (this.falls >= 1) this.say('l5_court');
      const p = this.grelot.root.position;
      if (Math.abs(p.x) < 1) {
        this.grelot.feel('beurk').push(3);
        this.grelot.squash(-6);
        sfx('aie', { v: 0.45 });
        void this.flow.wait(0.9).then(() => this.grelot.feel('triste'));
      }
    };
    const walk = async () => {
      this.testing = true;
      const again = this.demo;
      this.demo = null;
      this.say(null);
      g.feel('oh');
      const h = this.hippo;
      h.root.scale.setScalar(0.72);
      h.put(7, y, 0).turn.set(-1.35);
      h.feel('joie', true);
      const step = () => {
        this.shake(4);
        sfx('choc', { v: 0.4, r: 0.8 });
        const x = h.root.position.x;
        for (const b of this.blocs)
          if (b.body && Math.abs(b.body.getPosition().x - x) < b.w / 2)
            b.body.applyLinearImpulse(new Vec2(0, -0.9), new Vec2(x, b.body.getPosition().y), true);
      };
      const lvl = () => {
        const x = h.root.position.x;
        let q = y;
        for (const b of this.blocs)
          if (b.body && Math.abs(b.body.getPosition().x - x) < b.w / 2 + 0.25)
            q = Math.max(q, b.body.getPosition().y + b.h / 2);
        return q;
      };
      let fine = true;
      for (let k = 0; k < 9 && fine; k++) {
        const x = 5 - k * 1.25;
        h.root.position.y = lvl();
        await h.hop(this.flow, x, h.root.position.y, 0.42, 0.3);
        h.root.position.y = lvl();
        step();
        await this.flow.wait(0.05);
        fine = covered();
      }
      this.testing = false;
      if (!fine) {
        sfx('hippo', { v: 0.6 });
        h.feel('peur');
        await h.hop(this.flow, 8, PIT, 2, 0.7);
        h.put(20);
        this.calm = -1;
        this.demo = again;
        this.say('l5_court');
        return;
      }
      dry = true;
      void h.hop(this.flow, -8, y, 0.8, 0.5).then(() => h.put(20, PIT, 0));
      this.ok?.();
    };
    await new Promise<void>((ok) => (this.ok = ok));
    this.each = () => {};
    this.grelot.feel('rire');
    this.crew.forEach((c) => c.cheer());
    sfx('youpi', { v: 0.5 });
    await this.bravo(0, y + 1.4, 1.5);
    this.ok = null;
    this.crew.forEach((c) => c.feel('calme').reach(0.18));
    this.grelot.feel('calme');
    void this.grelot.hop(this.flow, -4.0, PIT, 2.4, 0.7, 1.6);
    await this.flow.wait(0.3);
  }
  private async pebble(covered: () => boolean) {
    const p = this.add(ball(0.16, ['#8b74c4', '#c5b5ee'], 1.1, 0.9, 1, 10)),
      x = (Math.random() - 0.5) * 1.6,
      stop = covered() ? 4.0 : PIT + 1.35;
    await this.flow.tween(
      0.6,
      (k) => p.position.set(x, lerp(12, stop, k), 0.1),
      (t) => t * t,
    );
    if (this.flow.over) return;
    if (stop < 3) {
      this.grelot.push((x > 0 ? 1 : -1) * 1.4);
      this.grelot.squash(-3);
      this.grelot.feel('triste');
      sfx('toc', { v: 0.35, r: 1.4 });
      sfx('grelot2', { v: 0.25 });
    } else sfx('toc', { v: 0.25, r: 0.9 });
    const y0 = p.position.y,
      d = Math.random() < 0.5 ? -1 : 1;
    await this.flow.tween(
      0.5,
      (k) => {
        p.position.set(x + d * 2.2 * k, y0 + 1.6 * k - 5 * k * k, 0.1 + k * 2);
        p.scale.setScalar(1 - k * 0.7);
      },
      (t) => t,
    );
    this.drop(p);
  }

  /** 3. La grande pyramide : chaque morceau n'a qu'une place, et rien ne tient sans ce qu'il y a dessous. */
  private async puzzle() {
    const B = 4.55,
      T = 7.0,
      at_ = (y: number) => B * (1 - y / T),
      r1 = 2.3,
      r2 = 4.45,
      c1 = ['#ffe2a0', '#f7c873', '#ffd287', '#ffc46b', '#ffdb95'],
      shapes: { p: Pt[]; row: number; home: Pt }[] = [
        {
          p: [
            [-B, 0],
            [-1.5, 0],
            [-1.5, r1],
            [-at_(r1), r1],
          ],
          row: 0,
          home: [3.1, 9.6],
        },
        {
          p: [
            [-1.5, 0],
            [1.5, 0],
            [1.5, r1],
            [-1.5, r1],
          ],
          row: 0,
          home: [-3.1, 9.7],
        },
        {
          p: [
            [1.5, 0],
            [B, 0],
            [at_(r1), r1],
            [1.5, r1],
          ],
          row: 0,
          home: [-0.2, 11.6],
        },
        {
          p: [
            [-at_(r1), r1],
            [0, r1],
            [0, r2],
            [-at_(r2), r2],
          ],
          row: 1,
          home: [0.2, 9.0],
        },
        {
          p: [
            [0, r1],
            [at_(r1), r1],
            [at_(r2), r2],
            [0, r2],
          ],
          row: 1,
          home: [-3.1, 12.1],
        },
      ];
    // le chantier : une ombre claire, à remplir
    const base = this.add(
      at(
        cut(
          [
            [-B + 0.03, -0.05],
            [B - 0.03, -0.05],
            [0, T - 0.06],
          ],
          0.2,
          '#7a4a9c',
          '#8f5fb2',
          0.03,
        ),
        0,
        PIT,
        -0.85,
      ),
    );
    this.set.push(base);
    void this.rise(base, 9, 0.7);
    this.crew.forEach((c, i) => void c.hop(this.flow, 4.3 + i * 0.4, PIT, 0.4, 0.3, 2 - i * 3.6));
    void this.grelot.hop(this.flow, -4.35, PIT, 0.4, 0.3, 2.1);
    const placed = [false, false, false, false, false],
      pieces = shapes.map((s, i) => {
        const cx = s.p.reduce((a, q) => a + q[0], 0) / s.p.length,
          cy = s.p.reduce((a, q) => a + q[1], 0) / s.p.length,
          body = cut(
            s.p.map(([x, y]) => [x - cx, y - cy] as const),
            1.5,
            c1[i]!,
            '#d99a4e',
            0.09,
          ),
          g = group(body);
        // assises gravées
        const h = Math.max(...s.p.map((q) => q[1])) - Math.min(...s.p.map((q) => q[1]));
        for (let k = 1; k < 3; k++) {
          const y = -h / 2 + (h * k) / 3,
            Y = y + cy,
            L = Math.max(...(i === 1 ? [-1.5] : i === 0 ? [-at_(Y)] : i === 2 ? [1.5] : i === 3 ? [-at_(Y)] : [0])),
            R = i === 0 ? -1.5 : i === 1 ? 1.5 : i === 2 ? at_(Y) : i === 3 ? 0 : at_(Y);
          g.add(at(box(Math.max(0.1, R - L - 0.2), 0.05, 0.04, '#d99a4e', 0), (L + R) / 2 - cx, y, 0.76));
        }
        const o = this.add(bake(g, stone));
        o.position.set(s.home[0], s.home[1] + 8, 0.6);
        this.set.push(o);
        const rope = this.add(at(cyl(0.035, 0.035, 9, C.sable, 0.004, 8), 0, 0, 0));
        this.set.push(rope);
        return { o, rope, cx, cy: cy + PIT, h, s, st: 'pend' as 'pend' | 'main' | 'ok' | 'vol' };
      });
    pieces.forEach((q, i) => {
      this.grabs.push({
        at: () => q.o.position.clone().add(V(0, 0, 0.8)),
        r: 1.25,
        on: () => q.st === 'pend',
        down: (p) => {
          q.st = 'main';
          q.rope.visible = false;
          this.offset.set(q.o.position.x - p.x, q.o.position.y - p.y + 0.3, 0);
          sfx('pop', { v: 0.4 });
        },
        move: (p) => q.o.position.set(p.x + this.offset.x, Math.max(PIT + 0.4, p.y + this.offset.y), 1.4),
        up: () => void put(i),
      });
    });
    let left = 5;
    const put = async (i: number) => {
      const q = pieces[i]!,
        p = q.o.position,
        near = Math.hypot(p.x - q.cx, p.y - q.cy) < 1.15,
        // un voisin de même forme, retourné : presque
        held = q.s.row === 0 || (q.cx < 0 ? placed[0] && placed[1] : placed[1] && placed[2]);
      q.st = 'vol';
      if (near && held) {
        const a = p.clone(),
          b = V(q.cx, q.cy, 0);
        await this.flow.tween(0.16, (k) => p.lerpVectors(a, b, k), easeOut);
        placed[i] = true;
        q.st = 'ok';
        left--;
        sfx('clac', { v: 0.9 });
        sfx('boum', { v: 0.35, r: 1.3 });
        tone(62 + [0, 4, 7, 12, 16][4 - left]!, 0.5);
        this.shake(6);
        this.fx.dust(q.cx, q.cy - q.h / 2, 1.2, 9);
        this.fx.shine(q.cx, q.cy, 1.2, 7, 0.18);
        void this.flow.tween(0.25, (k) => q.o.scale.setScalar(1 + 0.05 * Math.sin(k * Math.PI)));
        this.grelot.feel('joie').squash(4);
        if (!left) this.ok?.();
        return;
      }
      // rien dessous, ou pas sa place : il glisse et remonte
      const floor = PIT + q.h / 2,
        y0 = p.y,
        s = Math.sqrt(Math.max(0.1, (2 * (y0 - floor)) / 30));
      await this.flow.tween(
        s,
        (k) => (p.y = lerp(y0, floor, k)),
        (t) => t * t,
      );
      sfx('choc', { v: 0.6 });
      sfx('rate', { v: 0.3 });
      this.shake(4);
      this.fx.dust(p.x, PIT + 0.1, 1.6, 7);
      this.grelot.feel('oh');
      await this.flow.wait(0.35);
      const a = p.clone(),
        b = V(q.s.home[0], q.s.home[1], 0.6);
      q.rope.visible = true;
      sfx('fuse', { v: 0.25 });
      await this.flow.tween(0.5, (k) => p.lerpVectors(a, b, k));
      q.st = 'pend';
    };
    this.each = (dt) => {
      for (const q of pieces) {
        if (q.st === 'pend') {
          q.o.position.x = damp(q.o.position.x, q.s.home[0], 7, dt);
          q.o.position.y = damp(q.o.position.y, q.s.home[1], 7, dt);
          q.o.rotation.z = Math.sin(this.flow.time * 1.3 + q.s.home[0]) * 0.05;
        } else q.o.rotation.z = 0;
        q.rope.position.set(q.o.position.x, q.o.position.y + q.h / 2 - 0.05, q.o.position.z);
      }
    };
    void this.frame({ y: 5.4, h: 15.4 }, 0.8);
    await this.flow.wait(1.1);
    this.say('l5_place');
    this.demo = () => {
      const q = pieces.find(
        (k, i) => k.st === 'pend' && (k.s.row === 0 || (i === 3 ? placed[0] && placed[1] : placed[1] && placed[2])),
      );
      return q
        ? this.gesture([() => q.o.position.clone().add(V(0, 0, 0.9)), V(q.cx, q.cy, 0.9)], 1)
        : Promise.resolve();
    };
    await new Promise<void>((ok) => (this.ok = ok));
    this.grabs = [];
    this.demo = null;
    sfx('tableau', { v: 0.6 });
    this.fx.party(0, PIT + r2, 1.4, 40);
    this.crew.forEach((c) => c.cheer());
    await this.flow.wait(0.9);
    await this.capstone(PIT + r2, at_(r2) * 2);
  }
  /** La pointe dorée : l'oie la porte, et ne la lâche qu'au bon moment. */
  private async capstone(y: number, w: number) {
    const g = this.goose,
      t = this.add(new Tip(w * 1.02, 2.6)),
      Y = y + 3.6;
    let on = true,
      T = 0;
    g.flap = 1;
    t.feel('peur', true);
    const fly = this.flow.every((dt) => {
      if (!on) return;
      T += dt;
      const x = Math.sin(T * 1.15) * 3.6;
      g.turn.to = Math.cos(T * 1.15) > 0 ? 1.2 : -1.2;
      g.root.position.set(x, Y + 1.9 + Math.sin(T * 5) * 0.1, 0.1);
      t.put(x, Y - 0.6 + Math.sin(T * 5) * 0.1, 0);
      t.root.rotation.z = -Math.cos(T * 1.15) * 0.16;
    });
    this.say('l5_oie');
    this.demo = () => this.gesture([() => g.root.position.clone().add(V(0, 0.5, 0.8))]);
    let tries = 0;
    for (;;) {
      await new Promise<void>((ok) => {
        const hit = () => {
          this.free = null;
          ok();
        };
        this.free = { down: hit };
      });
      if (this.flow.over) return;
      on = false;
      this.demo = null;
      g.honk();
      sfx('coin', { v: 0.8 });
      const p = t.root.position,
        x = p.x,
        y0 = p.y,
        win = Math.abs(x) < 0.62 + tries * 0.12;
      t.root.rotation.z = 0;
      sfx('tombe', { v: 0.3, r: 1.3 });
      const land = win ? y : Math.abs(x) < 4.4 ? PIT + 7.0 * (1 - Math.min(1, (Math.abs(x) + 0.2) / 4.55)) : PIT;
      await this.flow.tween(
        0.36,
        (k) => (p.y = lerp(y0, win ? y : Math.max(PIT, land - 0.4), k)),
        (q) => q * q,
      );
      if (win) {
        p.set(0, y, 0);
        t.squash(-6);
        break;
      }
      // elle glisse le long de la face comme sur un toboggan
      tries++;
      t.feel('oh');
      sfx('choc', { v: 0.6 });
      sfx('ouh', { v: 0.5 });
      const d = Math.sign(x) || 1,
        a = p.clone(),
        b = V(d * 5.4, PIT, 1.5);
      t.root.rotation.z = -d * 0.95;
      await this.flow.tween(
        0.75,
        (k) => {
          p.lerpVectors(a, b, k);
          p.z = 0.9 + k * 0.6;
        },
        (q) => q * q,
      );
      sfx('rate', { v: 0.35 });
      this.fx.dust(b.x - d, PIT + 0.1, 2, 8);
      t.root.rotation.z = 0;
      await this.flow.wait(0.3);
      sfx('coin', { v: 0.5, r: 1.3 });
      await t.hop(this.flow, Math.sin(T * 1.15) * 3.6, Y - 0.6, 1, 0.6, 0);
      t.feel('peur');
      on = true;
      this.demo = () => this.gesture([() => g.root.position.clone().add(V(0, 0.5, 0.8))]);
    }
    fly();
    this.say(null);
    sfx('clac', { v: 1 });
    sfx('boum', { v: 0.6 });
    this.shake(10);
    this.fx.shine(0, y + 1.4, 1.2, 26, 0.3);
    t.feel('rire');
    void g.hop(this.flow, -8, y + 8, 1, 1.2);
    // la pyramide s'allume
    const rays = this.add(at(bake(sunburst()), 0, y + 1, -4.4));
    (rays as Object3D).castShadow = false;
    void this.flow.every((dt) => (rays.rotation.z += dt * 0.12));
    void this.flow.tween(0.8, (k) => rays.scale.setScalar(Math.max(0.01, k)), easeBack);
    sfx('gagne', { v: 0.9 });
    this.fx.party(0, y + 1, 1.6, 100);
    await this.flow.wait(0.4);
  }
  protected override async finale() {
    const h = this.hippo;
    h.root.scale.setScalar(0.8);
    h.put(-9, PIT, 2.6).turn.set(0.6);
    h.feel('rire', true);
    void h.walk(this.flow, -2.2, 5, 1, 0.5, PIT, () => this.shake(2));
    void this.grelot.hop(this.flow, 0.6, PIT, 1.4, 0.5, 3.4);
    this.crew.forEach((c, i) => void c.hop(this.flow, 2.1 + i * 1.1, PIT, 1, 0.5, 3));
    await this.flow.wait(1.1);
    for (let i = 0; i < 5; i++) {
      this.crew.forEach((c) => c.cheer());
      h.squash(4);
      this.grelot.push(i % 2 ? 3 : -3);
      sfx('grelot', { v: 0.5 });
      if (i % 2 === 0) this.fx.party((i - 2) * 1.6, 5, 1.5, 34);
      void this.grelot.hop(this.flow, 0.6, PIT, 1, 0.4);
      await this.flow.wait(0.5);
    }
  }

  /* ---------- bac à sable : la plus haute tour ---------- */
  protected override async libre() {
    this.clear();
    this.table(4.6);
    this.grelot.put(-4.1, PIT, 1.6);
    const cols = [
      [C.calcaire, C.pierre],
      [C.granite, '#b9604f'],
      ['#b8a4e8', '#8b74c4'],
      ['#ffd98a', '#e7b05a'],
      [C.lagon, C.turquoise],
    ] as const;
    let n = 0,
      base = 0;
    const next = () => {
      const [c, d] = cols[n % 5]!,
        w = 1.2 + ((n * 7) % 5) * 0.5,
        h = 0.75 + ((n * 3) % 4) * 0.17,
        b = this.bloc(w, h, [[-3, 0, 3][n % 3]!, 9 + (n % 3 === 1 ? 1.4 : 0)], c, d);
      b.toy.put(b.home[0], b.home[1] + 6, 0);
      n++;
    };
    for (let i = 0; i < 3; i++) next();
    this.record(0, (x) => x.toFixed(1).replace('.', ',') + ' m');
    this.demo = () =>
      this.gesture([() => this.blocs[0]!.toy.root.position.clone().add(V(0, 0.4, 0.9)), V(0, 0.8, 0.9)], 1);
    let best = 0;
    this.each = (dt) => {
      const hung = this.blocs.filter((b) => b.st === 'pend');
      if (hung.length < 3 && this.blocs.length < 26 && !this.blocs.some((b) => b.st === 'main')) next();
      this.calm = this.still() ? this.calm + dt : 0;
      const { y } = this.topOf();
      if (this.calm > 0.4 && Math.abs(y - best) > 0.05) {
        best = y;
        this.record(y, (x) => x.toFixed(1).replace('.', ',') + ' m');
      }
      // la caméra et les cordes montent avec la tour
      base = damp(base, Math.max(0, y - 4.2), 3, dt);
      this.view.y = 4.9 + base;
      this.aim();
      for (const b of this.blocs)
        if (b.st === 'pend') b.home = [b.home[0], 9 + base + (Math.abs(b.home[0]) < 1 ? 1.4 : 0)];
    };
    tools.value = [
      { k: 'trembler', icon: 'trembler' },
      { k: 'encore', icon: 'encore' },
    ];
    cmd.tool = (k) => {
      sfx('tap');
      if (k === 'trembler') {
        this.shake(16);
        sfx('ecroule', { v: 0.5 });
        for (const b of this.blocs)
          b.body?.applyLinearImpulse(new Vec2((Math.random() - 0.5) * 3 * b.w, 1.2 * b.w), b.body.getPosition(), true);
      } else {
        for (const b of [...this.blocs])
          if (b.st === 'libre') {
            if (b.body) this.phys.destroyBody(b.body);
            this.drop(b.toy);
          }
        this.blocs = this.blocs.filter((b) => b.st === 'pend');
        this.grabs = this.grabs.slice(-this.blocs.length);
        best = 0;
      }
    };
    await new Promise<void>(() => {});
  }
}
function sunburst() {
  const g = group();
  for (let i = 0; i < 14; i++)
    g.add(
      at(
        cut(
          [
            [-0.02, 0],
            [0.02, 0],
            [1.5, 13],
            [-1.5, 13],
          ],
          0.05,
          i % 2 ? C.soleil : '#ffe9a8',
          C.soleil,
          0,
        ),
        0,
        0,
        i % 2 ? 0 : 0.03,
        0,
        0,
        (i / 14) * Math.PI * 2,
      ),
    );
  return g;
}
