/* La boîte : une pyramide de bois à cinq pièces. Elle sert de menu, de progression et de musée.
   Une natte fermée, c'est à venir ; une natte qui remue, c'est maintenant ; une pièce ouverte, c'est à toi. */
import { type Object3D, Path, Shape, Vector3 } from 'three';
import { Spring } from '../core/flow.ts';
import { easeBack, easeOut } from '../core/math.ts';
import { world } from '../worlds/index.ts';
import { edit, lang, save } from '../game/state.ts';
import { Theatre } from '../game/theatre.ts';
import { music, sfx, tone, warm } from '../sound/audio.ts';
import { Baboon, Chick, Goose, Grelot, Hippo, type Toy } from '../toy/cast.ts';
import { at, bake, ball, box, cut, cyl, group, grow, type Pt } from '../toy/forms.ts';
import { letter, width } from '../toy/letters.ts';
import { C, glow, stone } from '../toy/paint.ts';
import { cloud, palm, pyramid, Rock, stand, star, Tip, V } from '../toy/props.ts';

const B = 5.5,
  H = 10.4,
  TOP = 7.95,
  D = 1.7;
/** Une pièce par niveau, de bas en haut : on construit en jouant. */
const PLAN: [number, number, number, number, string][] = [
  [-2.02, 0.45, 3.4, 2.35, '#ffcf6b'],
  [2.02, 0.45, 3.4, 2.35, '#8a6fd0'],
  [-1.28, 3.25, 2.3, 2.1, '#7fd4e8'],
  [1.28, 3.25, 2.3, 2.1, '#ff9db0'],
  [0, 5.8, 2.35, 1.75, '#ff9a5e'],
];
interface Room {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  st: 'ferme' | 'toc' | 'ouvert';
  mat: Object3D;
  roll: Object3D;
  open: Spring;
  bump: Spring;
  mini: ((dt: number, t: number) => void) | null;
}
export class Home extends Theatre {
  grelot = new Grelot();
  rooms: Room[] = [];
  /** Écran couché : le titre passe à gauche de la pyramide. */ private wide = false;
  private banner = group();
  private letters: { o: Object3D; s: Spring; y: Spring; x: number; h: number }[] = [];
  private pick: (id: string) => void;
  private going = false;
  private knock = 0.6;
  private first: boolean;
  constructor(pick: (id: string) => void) {
    super(['#2f1d63', '#7a3f98', '#f0688a', '#ffb070'], { x: 0, y: 6.5, w: 9.9, h: 16, low: 0.1 });
    this.pick = pick;
    const S = save.value,
      done = world.levels.map((l) => (S.done[l.id] ?? 0) >= l.of),
      all = done.every(Boolean);
    this.first = !S.done[world.levels[0]!.id];
    this.sun.color.set('#ffe0bd');
    this.hemi.color.set('#e2ccff');
    this.hemi.groundColor.set('#ff8f80');
    this.add(
      bake(
        group(
          at(pyramid(9, 5.2, '#b0508f', '#96407c'), -6.4, -0.3, -6),
          at(pyramid(11, 7, '#d8607c', '#c24f6d'), 7, -0.3, -6.6),
          at(palm(3.2, 8, 0.12), -6.3, 0, 0),
          at(palm(2.8, 7, -0.12), 6.4, 0, 0.4),
        ),
      ),
    );
    this.add(stand({ w: 66, front: C.lapis, frieze: [C.turquoise, C.corail, C.soleil] }));
    this.add(at(cloud(2.6, '#e6a0c4', 9), -3.9, 11.6, -5));
    this.add(at(cloud(2.1, '#c79ae0', 9), 4, 9.7, -5.4));
    // un ciel piqué d'étoiles
    const sky = group();
    for (let i = 0; i < 26; i++)
      sky.add(
        at(
          grow(star(0.13 + (i % 3) * 0.05, '#ffe7a6', 0.05), 1),
          ((i * 37) % 100) / 5 - 10,
          12 + ((i * 53) % 90) / 10,
          -8,
          0,
          0,
          i,
        ),
      );
    this.add(bake(sky, glow)).castShadow = false;
    this.build();
    world.levels.forEach((l, i) => {
      const st = done[i] ? 'ouvert' : i === 0 || done[i - 1] ? 'toc' : 'ferme';
      this.room(l.id, i, st);
    });
    // la pointe : promise, puis gagnée
    if (all) {
      const t = this.add(new Tip(2.45, 2.35));
      t.put(0, TOP, -0.15).feel('joie', true);
      this.tip = t;
      if (!S.best.fete) void this.crown(t);
    } else {
      const g = this.add(ghostTip());
      g.position.set(0, TOP + 0.04, 0.2);
    }
    this.title();
    const next = this.rooms.find((r) => r.st === 'toc');
    this.add(this.grelot).put(next ? Math.max(-3.3, Math.min(3.3, next.x + (next.x > 0 ? -2.6 : 2.6))) : 0, 0, 2.6);
    this.grelot.root.visible = !this.first;
    this.grelot.feel(all ? 'rire' : 'calme', true);
    this.free = { down: (p) => this.touch(p), move: (p) => this.look(p) };
    this.patience = this.first ? 2.2 : 5;
    this.demo = () => (next ? this.gesture([V(next.x + 0.3, next.y + next.h * 0.45, D)]) : Promise.resolve());
    music('boite');
    warm(all ? 3 : 1);
  }
  private tip: Toy | null = null;
  /** La première fois que tout est fini : la pointe dorée tombe du ciel et le quartier fait la fête. */
  private async crown(t: Toy) {
    edit((s) => {
      s.best.fete = 1;
    });
    const y = t.root.position.y;
    t.root.position.y = 40;
    t.feel('peur', true);
    await this.flow.wait(1.1);
    sfx('tombe', { v: 0.5 });
    await this.flow.tween(
      0.55,
      (k) => (t.root.position.y = y + 14 * (1 - k)),
      (k) => k * k,
    );
    sfx('clac', { v: 1 });
    sfx('boum', { v: 0.6 });
    this.shake(12);
    t.squash(-9);
    t.feel('rire');
    this.fx.shine(0, y + 1.2, 1.4, 26, 0.3);
    this.letters.forEach((l, i) => {
      l.s.v = i % 2 ? 4 : -4;
      l.y.v = 3;
    });
    sfx('gagne', { v: 0.9 });
    for (let i = 0; i < 4; i++) {
      this.fx.party((i % 2 ? 1 : -1) * (1.2 + i * 0.7), 6 + i * 2.2, 2, 60);
      this.grelot.push(i % 2 ? 4 : -4);
      this.grelot.squash(5);
      this.rooms.forEach((r) => (r.bump.v = 6));
      await this.flow.wait(0.55);
    }
  }

  /* ---------- la pyramide ---------- */
  private build() {
    const s = new Shape(),
      hw = (y: number) => B * (1 - y / H);
    s.moveTo(-B, 0);
    s.lineTo(B, 0);
    s.lineTo(hw(TOP), TOP);
    s.lineTo(-hw(TOP), TOP);
    s.closePath();
    for (const [x, y, w, h] of PLAN) {
      const p = new Path();
      p.moveTo(x - w / 2, y);
      p.lineTo(x - w / 2, y + h);
      p.lineTo(x + w / 2, y + h);
      p.lineTo(x + w / 2, y);
      p.closePath();
      s.holes.push(p);
    }
    const front = cut(s, D, '#ffd994', '#e0a35a', 0.05);
    front.position.z = D / 2 - 0.6;
    const g = group(front);
    // assises, entre les pièces
    for (let i = 0; i < 15; i++) {
      const y = 0.25 + i * 0.52,
        X = hw(y) - 0.12,
        cuts = PLAN.filter(([, py, , ph]) => y > py - 0.12 && y < py + ph + 0.12)
          .map(([px, , pw]) => [px - pw / 2 - 0.16, px + pw / 2 + 0.16] as const)
          .sort((a, b) => a[0] - b[0]);
      let from = -X;
      for (const [a, b] of [...cuts, [X, X] as const]) {
        const to = Math.min(a, X);
        if (to - from > 0.14) g.add(at(box(to - from, 0.045, 0.04, '#e3ab5f', 0), (from + to) / 2, y, D - 0.59));
        from = b;
      }
    }
    const F = [C.turquoise, C.corail, C.lapis, C.pivoine, C.malachite];
    PLAN.forEach(([x, y, w, h], i) => {
      const c = F[i]!;
      g.add(
        at(box(w + 0.32, 0.17, 0.26, c, 0.05), x, y + h + 0.07, D - 0.58),
        at(box(w + 0.44, 0.15, 0.36, C.soleil, 0.05), x, y - 0.06, D - 0.56),
      );
      for (const k of [-1, 1]) g.add(at(box(0.16, h, 0.26, c, 0.05), x + k * (w / 2 + 0.07), y + h / 2, D - 0.58));
    });
    this.add(bake(g, stone));
    const back = group();
    PLAN.forEach(([x, y, w, h, c]) =>
      back.add(
        at(box(w + 0.1, h + 0.1, 0.1, c, 0), x, y + h / 2, -0.62),
        at(box(w + 0.1, 0.06, D, C.bois, 0), x, y - 0.0, D / 2 - 0.6),
      ),
    );
    this.add(bake(back)).castShadow = false;
  }
  private room(id: string, i: number, st: Room['st']) {
    const [x, y, w, h] = PLAN[i]!,
      mat = group(),
      n = Math.round(h / 0.17),
      live = st !== 'ferme';
    for (let k = 0; k < n; k++)
      mat.add(
        at(
          cyl(
            0.085,
            0.085,
            w - 0.04,
            live ? (k % 5 === 2 ? C.corail : k % 2 ? C.sable : '#e9b866') : k % 2 ? '#b98a5c' : '#a67a50',
            0.01,
            10,
          ),
          -w / 2 + 0.02,
          -(k + 0.5) * (h / n),
          0,
          0,
          0,
          -Math.PI / 2,
        ),
      );
    for (const s of [-0.3, 0.3]) mat.add(at(box(0.07, h, 0.2, live ? C.brique : C.acajou, 0.02), s * w, -h / 2, 0));
    const M = at(group(bake(mat)), x, y + h, D - 0.78),
      roll = at(
        group(
          at(cyl(0.13, 0.13, w + 0.1, live ? C.brique : C.acajou, 0.03, 16), -w / 2 - 0.05, 0, 0, 0, 0, -Math.PI / 2),
        ),
        x,
        y,
        D - 0.74,
      );
    this.add(M);
    this.add(bakeKeep(roll));
    const r: Room = {
      id,
      x,
      y,
      w,
      h,
      st,
      mat: M,
      roll,
      open: new Spring(st === 'ouvert' ? 1 : 0, 70, 9),
      bump: new Spring(0, 300, 9),
      mini: null,
    };
    this.add(r.roll);
    if (st === 'ouvert') r.mini = this.furnish(id, r);
    if (st !== 'ferme') {
      // de la lumière derrière la natte
      const l = this.add(bake(group(at(box(w, h, 0.04, '#fff0b8', 0), x, y + h / 2, -0.5)), glow));
      l.castShadow = false;
      l.visible = st === 'toc';
      r.roll.userData.light = l;
    }
    this.rooms.push(r);
  }
  /** Le petit monde de chaque pièce gagnée. */
  private furnish(id: string, r: Room): Room['mini'] {
    const g = this.add(at(group(), r.x, r.y + 0.04, -0.05)),
      put = <T extends Toy>(t: T, x: number, y: number, z: number, s: number, turn = 0) => {
        this.add(t, g);
        t.put(x, y, z);
        t.root.scale.setScalar(s);
        t.turn.set(turn);
        return t;
      };
    if (id === 'levier') {
      const b = group(at(box(2.7, 0.1, 0.4, C.cuir, 0.03), 0, 0, 0)),
        beam = at(bake(b), 0, 0.42, 0.1),
        k = put(new Rock(1.05, 0.9), 0, 0, 0.1, 0.72),
        e = put(new Grelot(), 0, 0, 0.1, 0.46);
      g.add(
        beam,
        bake(
          at(
            group(
              at(
                cut(
                  [
                    [-0.4, 0],
                    [-0.1, 0.4],
                    [0.1, 0.4],
                    [0.4, 0],
                  ],
                  0.5,
                  '#8a7fb0',
                  '#73689c',
                  0.04,
                ),
                0,
                0,
                0,
              ),
            ),
            0,
            0,
            0.1,
          ),
          stone,
        ),
      );
      k.feel('joie', true);
      return (_d, t) => {
        const a = Math.sin(t * 1.5) * 0.24;
        beam.rotation.z = a;
        k.root.position.set(-1.05 * Math.cos(a), 0.47 - 1.05 * Math.sin(a), 0.1);
        k.root.rotation.z = a;
        e.root.position.set(1.05 * Math.cos(a), 0.47 + 1.05 * Math.sin(a), 0.1);
        e.root.rotation.z = a;
      };
    }
    if (id === 'signes') {
      const wall = bake(
        group(
          at(box(3.0, 1.0, 0.1, '#6b4fa8', 0.05), 0, 1.45, -0.3),
          ...[-1, -0.33, 0.33, 1].map((x, i) =>
            at(grow(star(0.2, i % 2 ? C.corail : C.soleil, 0.06), 1), x, 1.5, -0.2),
          ),
        ),
      );
      g.add(wall);
      const a = put(new Chick(), 0, 0, 0.2, 0.72),
        l = at(ball(0.12, C.soleil, 0.7, 1.4, 0.7), 1.35, 0.72, 0.3);
      l.material = glow;
      l.castShadow = false;
      g.add(
        l,
        bake(
          at(
            group(
              at(cyl(0.2, 0.1, 0.1, C.brique, 0.02), 0, 0, 0),
              at(cyl(0.06, 0.06, 0.5, C.brique, 0.01), 0, 0.05, 0),
              at(cyl(0.1, 0.2, 0.1, C.corail, 0.02), 0, 0.5, 0),
            ),
            1.35,
            0,
            0.3,
          ),
        ),
      );
      a.run = 1;
      return (_d, t) => {
        const x = Math.sin(t * 0.8);
        a.root.position.x = x * 1.0 - 0.15;
        a.turn.to = Math.cos(t * 0.8) > 0 ? 0 : Math.PI;
        l.scale.y = 1 + Math.sin(t * 13) * 0.14;
      };
    }
    if (id === 'nil') {
      const w = bake(
          group(
            at(
              cut(
                [
                  [-1.2, 0],
                  ...Array.from({ length: 13 }, (_, i) => [-1.2 + i * 0.2, 0.34 + (i % 2 ? 0.07 : -0.05)] as Pt),
                  [1.2, 0],
                ],
                0.2,
                C.turquoise,
                C.lagon,
                0.02,
              ),
              0,
              0,
              0.42,
            ),
          ),
        ),
        w2 = bake(
          group(
            at(
              cut(
                [
                  [-1.2, 0],
                  ...Array.from({ length: 13 }, (_, i) => [-1.2 + i * 0.2, 0.5 + (i % 2 ? -0.05 : 0.07)] as Pt),
                  [1.2, 0],
                ],
                0.2,
                C.lapis,
                C.azur,
                0.02,
              ),
              0,
              0,
              -0.1,
            ),
          ),
        ),
        h = put(new Hippo(), 0.1, -0.35, 0.12, 0.5, 0.2);
      g.add(w, w2);
      h.feel('joie', true);
      return (_d, t) => {
        w.position.x = Math.sin(t * 1.3) * 0.08;
        w2.position.x = Math.sin(t * 1.1 + 2) * 0.1;
        h.root.position.y = -0.35 + Math.sin(t * 1.2) * 0.14;
        h.root.position.x = Math.sin(t * 0.5) * 0.4;
        h.turn.to = Math.cos(t * 0.5) * 0.6;
      };
    }
    if (id === 'marche') {
      const b = put(new Baboon(), 0.05, 0, 0.1, 0.78, -0.15);
      b.feel('malin', true);
      return (_d, t) => {
        b.lean.to = Math.sin(t * 2) * 0.1;
        if (Math.sin(t * 0.9) > 0.995) b.squash(3);
      };
    }
    const p = put(new Goose(), 0.52, 0, 0.35, 0.62, -0.7),
      m = at(bake(group(at(pyramid(1.75, 1.15, C.soleil, C.or, 0.4), 0, 0, 0))), -0.2, 0, -0.1);
    g.add(m);
    let n = 2;
    return (d, t) => {
      p.turn.to = Math.sin(t * 0.7) > 0 ? 0.7 : -0.7;
      n -= d;
      if (n < 0) {
        n = 3 + Math.random() * 3;
        p.honk();
      }
    };
  }

  /* ---------- le titre ---------- */
  override resize(w: number, h: number) {
    this.wide = w > h * 1.2;
    this.view = this.wide ? { x: -4.6, y: 5.35, w: 21, h: 12.2, low: 0 } : { x: 0, y: 6.5, w: 9.9, h: 16, low: 0.1 };
    at(this.banner, this.wide ? -9.6 : 0, this.wide ? -12.6 : 0, this.wide ? 0.4 : 0);
    grow(this.banner, this.wide ? 1.5 : 1);
    super.resize(w, h);
  }
  private title() {
    this.add(this.banner);
    const lines: [string, number, number][] = [
        ['MIND', 13.05, 1.95],
        ['TRAVEL', 11.35, 1.75],
      ],
      cols = [C.soleil, C.corail, C.lagon, C.pivoine, C.platre, C.azur, C.soleil, C.pousse, C.corail, C.lagon];
    let k = 0;
    for (const [w, y, s] of lines) {
      const W = [...w].reduce((a, c) => a + width(c) * s * 1.05, 0);
      let x = -W / 2;
      for (const c of w) {
        const adv = width(c) * s * 1.05,
          o = group(),
          m = letter(c, s, cols[k]!, C.bois);
        // la lettre pend à sa ficelle : elle tourne autour du point d'attache
        const h = s * 0.74;
        m.position.y = -h;
        o.add(bake(group(m, at(cyl(0.022, 0.022, 7, C.sable, 0.002, 6), 0, -0.1, -0.05))));
        at(o, x + adv / 2, y + h, -0.4);
        this.banner.add(o);
        const L = {
          o,
          s: new Spring(0, 26, 1.1),
          y: new Spring(k * 0.0 + 6 + k * 0.5, 60, 9),
          x: x + adv / 2,
          h: y + h,
        };
        L.y.to = 0;
        L.s.v = (Math.random() - 0.5) * 2;
        const n = k;
        this.letters.push(L);
        this.grabs.push({
          at: () => this.banner.localToWorld(V(L.x, y + h * 0.5, 0)),
          r: adv * (this.wide ? 0.8 : 0.6),
          down: () => {
            tone(62 + [0, 1, 4, 5, 7, 8, 10, 12, 13, 16][n]!, 0.6);
            L.s.v = (Math.random() < 0.5 ? -1 : 1) * 3.4;
            L.y.v = 2.4;
          },
        });
        x += adv;
        k++;
      }
    }
  }

  /* ---------- vie ---------- */
  protected override tick(dt: number) {
    const t = this.flow.time;
    for (const l of this.letters) {
      l.o.rotation.z = l.s.tick(dt) * 0.16 + Math.sin(t * 0.9 + l.x) * 0.018;
      l.o.position.y = l.h + l.y.tick(dt);
    }
    for (const r of this.rooms) {
      const o = r.open.tick(dt),
        b = r.bump.tick(dt);
      r.mat.scale.y = Math.max(0.05, 1 - o * 0.93);
      r.mat.scale.z = 1 + o * 1.2;
      r.mat.position.x = r.x + b * 0.05;
      r.mat.rotation.x = -Math.max(0, b) * 0.09;
      r.roll.position.y = r.y + r.h * o * 0.93 + 0.02;
      r.roll.position.x = r.x + b * 0.05;
      r.roll.position.z = D - 0.74 + Math.max(0, b) * 0.2;
      r.roll.children[0]!.scale.set(1, 1 + o * 0.9, 1 + o * 0.9);
      if (r.st === 'ouvert') r.mini?.(dt, t);
    }
    if (this.going) return;
    const n = this.rooms.find((r) => r.st === 'toc');
    if (n) {
      this.knock -= dt;
      if (this.knock < 0) {
        this.knock = 2.7;
        void this.rap(n);
      }
    }
  }
  private async rap(r: Room) {
    this.bubble(
      lang.value === 'fr' ? 'TOC TOC' : 'KNOCK KNOCK',
      () => V(r.x + r.w * 0.18, r.y + r.h * 0.98, D + 0.3),
      1.25,
      'gros',
    );
    for (const w of [0, 0.17, 0.2]) {
      await this.flow.wait(w);
      if (this.going) return;
      r.bump.v = 11;
      sfx('toc', { v: 0.5, r: 0.85 });
      this.shake(1.6);
    }
  }
  private look(p: Vector3) {
    const q = this.grelot.root.position;
    this.grelot.face.look((p.x - q.x) / 4, (p.y - q.y - 1) / 5);
  }
  private touch(p: Vector3) {
    if (this.going) return;
    this.look(p);
    const g = this.grelot;
    if (g.root.visible && Math.hypot(p.x - g.root.position.x, p.y - 0.75) < 0.95) {
      g.push(p.x > g.root.position.x ? 5 : -5);
      g.feel('rire');
      sfx('tinte', { v: 0.7 });
      sfx('rire', { v: 0.3, r: 1.4 });
      void this.flow.wait(1.2).then(() => g.feel('calme'));
      return;
    }
    if (this.tip && Math.abs(p.x) < 1.35 && p.y > TOP - 0.1 && p.y < TOP + 2.5) {
      this.going = true;
      this.tip.squash(8);
      this.tip.feel('rire');
      sfx('etoile', { v: 0.6 });
      this.fx.shine(0, TOP + 1.2, 1.5, 12, 0.22);
      void this.flow.wait(0.35).then(() => this.pick(world.bonus));
      return;
    }
    const r =
      this.rooms.find((q) => Math.abs(p.x - q.x) < q.w / 2 + 0.15 && p.y > q.y - 0.2 && p.y < q.y + q.h + 0.2) ??
      (this.first && p.y < TOP + 1 ? this.rooms[0] : undefined);
    if (!r) return;
    if (r.st === 'ferme') {
      r.bump.v = 5;
      sfx('toc', { v: 0.35, r: 0.6 });
      const n = this.rooms.find((q) => q.st === 'toc');
      if (n) this.knock = Math.min(this.knock, 0.35);
      return;
    }
    void this.enter(r);
  }
  /** Ouvrir une pièce. La première fois, quelqu'un en sort. */
  async enter(r: Room) {
    this.going = true;
    this.demo = null;
    const g = this.grelot;
    if (r.st === 'ouvert') {
      sfx('ouvre', { v: 0.5 });
      this.pick(r.id);
      return;
    }
    sfx('fuse', { v: 0.45 });
    r.open.to = 1;
    r.open.v = 6;
    this.fx.dust(r.x, r.y + 0.3, D, 9, 0.24);
    (r.roll.userData.light as Object3D).visible = true;
    if (this.first) {
      g.root.visible = true;
      g.put(r.x, r.y + 0.3, 0.3).feel('rire', true);
      g.root.scale.setScalar(0.8);
      await this.flow.wait(0.16);
      sfx('youpi', { v: 0.6, r: 1.2 });
      sfx('tinte', { v: 0.7 });
      const p = g.root.position.clone();
      // il saute au nez du joueur
      await this.flow.tween(
        0.62,
        (k) => {
          g.root.position.set(p.x + (0 - p.x) * k, p.y * (1 - k) + 5.6 * 4 * k * (1 - k) * 0.55, 0.3 + 5.4 * k);
          g.root.scale.setScalar(0.8 + 0.7 * k);
          g.root.rotation.z = -k * Math.PI * 2;
        },
        (t) => t,
      );
      g.root.rotation.z = 0;
      g.squash(-9);
      g.push(6);
      sfx('choc', { v: 0.7 });
      sfx('tinte', { v: 0.9 });
      this.shake(9);
      this.fx.dust(0, 0.1, 6.2, 10, 0.3);
      this.fx.shine(0, 1.6, 6, 12, 0.24);
      g.feel('oh');
      await this.flow.wait(0.75);
      g.feel('joie');
      g.face.look(-0.8, 0.7);
      await this.flow.wait(0.4);
      sfx('hop', { v: 0.5 });
      const q = g.root.position.clone();
      await this.flow.tween(
        0.5,
        (k) => {
          g.root.position.set(
            q.x + (r.x - q.x) * k,
            q.y + (r.y + 0.1) * k + 2.6 * 4 * k * (1 - k) * 0.5,
            q.z + (0.2 - q.z) * k,
          );
          g.root.scale.setScalar(1.5 - 0.95 * k);
        },
        easeOut,
      );
    } else {
      g.feel('joie');
      sfx('grelot', { v: 0.6 });
      await g.hop(this.flow, r.x, r.y + 0.1, 2.2, 0.55, 0.2);
      void this.flow.tween(0.2, (k) => g.root.scale.setScalar(1 - 0.45 * k), easeBack);
    }
    if (!this.flow.over) this.pick(r.id);
  }
  /** Où se trouve une pièce à l'écran : le volet s'y referme. */
  spot(id: string) {
    const r = this.rooms.find((q) => q.id === id);
    return r ? this.px(V(r.x, r.y + r.h / 2, 0.3)) : null;
  }
}
/** Garde le groupe, mais colle ses pièces. */
function bakeKeep(g: Object3D) {
  const l = [...g.children];
  g.clear();
  g.add(bake(group(...l)));
  return g;
}
function ghostTip() {
  const g = group(),
    w = 1.28,
    h = 2.35,
    seg = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i + 0.2) / n,
          b = (i + 0.8) / n,
          dx = (x1 - x0) * (b - a),
          dy = (y1 - y0) * (b - a);
        g.add(
          at(
            cyl(0.05, 0.05, Math.hypot(dx, dy), C.platre, 0.01, 8),
            x0 + (x1 - x0) * a,
            y0 + (y1 - y0) * a,
            0,
            0,
            0,
            Math.atan2(dy, dx) - Math.PI / 2,
          ),
        );
      }
    };
  seg(-w, 0, 0, h, 5);
  seg(0, h, w, 0, 5);
  const b = bake(g);
  b.castShadow = false;
  return b;
}
