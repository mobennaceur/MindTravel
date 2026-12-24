/* Niveau 4 : le marché antique.
   Personne ne parle : chacun montre ce qui lui manque. Celui qui a mal aux pieds veut des sandales, l'affamé du pain. On échange de proche en proche.
   Le babouin gardien, lui, est vrai : il est gravé dans une tombe de Saqqara, la main sur la jambe d'un voleur. */
import { Group, type Object3D, Vector3 } from 'three';
import { damp, easeBack, easeOut, rng } from '../../core/math.ts';
import { Level, type LevelStart } from '../../game/level.ts';
import { lang } from '../../game/state.ts';
import { sfx, tone, warm } from '../../sound/audio.ts';
import { Baboon, Grelot, Peg, type PegSpec } from '../../toy/cast.ts';
import { at, bake, ball, box, cut, cyl, group, grow, pill, type Pt, rope, turn } from '../../toy/forms.ts';
import { C } from '../../toy/paint.ts';
import { cloud, palm, pyramid, stand, V } from '../../toy/props.ts';

/* ---------- marchandises ---------- */
const GOODS = {
  sandales: () => {
    const g = group();
    for (const s of [-1, 1]) {
      const f: Pt[] = [
        [-0.16, -0.36],
        [0.02, -0.42],
        [0.16, -0.3],
        [0.19, 0.1],
        [0.16, 0.4],
        [0, 0.5],
        [-0.15, 0.38],
        [-0.13, 0.05],
      ];
      g.add(
        at(
          cut(
            f.map(([x, y]) => [x * s, y] as const),
            0.12,
            C.sable,
            C.cuir,
            0.03,
          ),
          s * 0.25,
          0.36,
          0.05 * s,
          -0.35,
          0,
          -s * 0.12,
        ),
      );
      g.add(
        at(
          rope(
            [
              [-0.17, 0, 0.05],
              [-0.06, 0.1, 0.17],
              [0.07, 0.1, 0.17],
              [0.17, 0, 0.05],
            ],
            0.04,
            C.corail,
            6,
          ),
          s * 0.25,
          0.4,
          0.05 * s,
          -0.35,
          0,
          -s * 0.12,
        ),
      );
    }
    return g;
  },
  pain: () => {
    const g = group(
      at(
        turn(
          [
            [0, 0],
            [0.34, 0.03],
            [0.38, 0.12],
            [0.3, 0.42],
            [0.14, 0.74],
            [0, 0.82],
          ],
          ['#d9813a', '#f2b45e'],
          22,
        ),
        0,
        0,
        0,
      ),
    );
    for (let i = 0; i < 3; i++)
      g.add(
        at(box(0.3 - i * 0.07, 0.045, 0.05, '#fbe0a4', 0.02), 0, 0.24 + i * 0.17, 0.335 - i * 0.085, -0.35, 0, 0.35),
      );
    return g;
  },
  eventail: () => {
    const g = group(at(cyl(0.045, 0.045, 0.62, C.acajou, 0.01, 10), 0, 0, 0));
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.36;
      g.add(
        at(
          grow(ball(0.27, i % 2 ? C.turquoise : C.platre, 1, 1, 1, 12), 0.42, 1, 0.2),
          Math.sin(a) * 0.34,
          0.58 + Math.cos(a) * 0.34,
          i % 2 ? 0.02 : 0,
          0,
          0,
          -a,
        ),
        at(ball(0.07, C.corail, 1, 1, 0.5, 8), Math.sin(a) * 0.5, 0.58 + Math.cos(a) * 0.5, 0.06),
      );
    }
    g.add(at(ball(0.13, C.soleil, 1, 1, 0.7, 14), 0, 0.6, 0.06));
    return g;
  },
  poisson: () => {
    const g = group(
      at(ball(0.33, ['#e9f0d8', C.azur], 1.35, 0.86, 0.42, 20), 0, 0.42, 0),
      at(
        cut(
          [
            [0, 0],
            [0.36, 0.28],
            [0.28, 0],
            [0.36, -0.28],
          ],
          0.08,
          C.lapis,
          C.azur,
          0.02,
        ),
        0.36,
        0.42,
        0,
      ),
      at(
        cut(
          [
            [-0.24, 0],
            [-0.1, 0.24],
            [0.26, 0.14],
            [0.3, 0],
          ],
          0.07,
          C.lapis,
          C.azur,
          0.02,
        ),
        0,
        0.64,
        0,
      ),
      at(ball(0.07, C.blanc, 1, 1, 0.5, 10), -0.27, 0.5, 0.115),
      at(ball(0.036, C.prune, 1, 1, 0.6, 8), -0.28, 0.5, 0.15),
    );
    for (let i = 0; i < 3; i++)
      g.add(at(box(0.03, 0.3 - i * 0.05, 0.03, C.lapis, 0.01), -0.02 + i * 0.12, 0.42, 0.13 - i * 0.02));
    return g;
  },
  jarre: () =>
    group(
      at(
        turn(
          [
            [0, 0],
            [0.15, 0.02],
            [0.33, 0.26],
            [0.35, 0.46],
            [0.2, 0.7],
            [0.15, 0.78],
            [0.2, 0.88],
          ],
          [
            [0, C.brique],
            [0.34, C.platre],
            [0.42, C.brique],
            [0.5, C.platre],
            [0.56, C.brique],
          ],
          24,
        ),
        0,
        0,
        0,
      ),
      at(cyl(0.17, 0.17, 0.05, C.azur, 0.01, 16), 0, 0.82, 0),
    ),
  flute: () => {
    const g = group(at(cyl(0.065, 0.065, 1.15, C.sable, 0.02, 14), -0.4, 0.12, 0, 0, 0, -0.75));
    for (let i = 0; i < 5; i++)
      g.add(
        at(
          ball(0.036, C.prune, 1, 1, 0.5, 8),
          -0.4 + Math.sin(0.75) * (0.4 + i * 0.14),
          0.12 + Math.cos(0.75) * (0.4 + i * 0.14),
          0.062,
        ),
      );
    for (const k of [0.12, 1.0])
      g.add(
        at(
          cyl(0.078, 0.078, 0.09, C.corail, 0.01, 14),
          -0.4 + Math.sin(0.75) * k,
          0.12 + Math.cos(0.75) * k,
          0,
          0,
          0,
          -0.75,
        ),
      );
    return g;
  },
  perruque: () => {
    const g = group(
      at(cyl(0.2, 0.07, 0.3, C.acajou, 0.03, 14), 0, 0, 0),
      at(
        turn(
          [
            [0.36, 0.26],
            [0.39, 0.5],
            [0.3, 0.72],
            [0, 0.8],
          ],
          C.prune,
          24,
        ),
        0,
        0,
        0,
      ),
    );
    for (let i = 0; i < 9; i++) {
      const a = -2.3 + i * 0.575;
      g.add(
        at(cyl(0.075, 0.09, 0.42, C.prune, 0.03, 10), Math.sin(a) * 0.32, 0.12, -Math.cos(a) * 0.32),
        at(cyl(0.085, 0.085, 0.05, C.soleil, 0.01, 10), Math.sin(a) * 0.32, 0.14, -Math.cos(a) * 0.32),
      );
    }
    g.add(
      at(
        turn(
          [
            [0.38, 0.5],
            [0.4, 0.55],
            [0.375, 0.6],
          ],
          C.soleil,
          24,
          false,
        ),
        0,
        0,
        0,
      ),
    );
    return g;
  },
  figues: () => {
    const g = group(
      at(
        turn(
          [
            [0, 0],
            [0.3, 0.02],
            [0.42, 0.3],
            [0.44, 0.34],
            [0.4, 0.34],
          ],
          [C.cuir, C.sable],
          22,
          false,
        ),
        0,
        0,
        0,
      ),
    );
    for (let i = 0; i < 8; i++) {
      const a = i * 0.9,
        r = i < 5 ? 0.24 : 0.1;
      g.add(
        at(
          turn(
            [
              [0, 0],
              [0.12, 0.05],
              [0.13, 0.14],
              [0.05, 0.25],
              [0, 0.29],
            ],
            ['#7a3f8f', '#a85fb8'],
            12,
          ),
          Math.cos(a) * r,
          i < 5 ? 0.28 : 0.42,
          Math.sin(a) * r,
          Math.sin(a) * 0.4,
          0,
          -Math.cos(a) * 0.4,
        ),
      );
    }
    return g;
  },
  grelot: () =>
    group(
      at(ball(0.34, C.soleil), 0, 0.36, 0),
      at(cyl(0.35, 0.35, 0.06, C.or, 0.02, 26), 0, 0.33, 0),
      at(box(0.075, 0.34, 0.71, C.prune, 0.02), 0, 0.17, 0),
      at(ball(0.085, C.prune, 1, 1, 1, 12), 0, 0.3, 0.32),
      at(cyl(0.09, 0.09, 0.1, C.or, 0.02, 14), 0, 0.68, 0),
    ),
};
type Good = keyof typeof GOODS;
const good = (k: Good, s = 1) => grow(bake(GOODS[k]()), s);

/* ---------- les étals ---------- */
interface Booth {
  x: number;
  y: number;
  p: Peg;
  want: Good | null;
  give: Good | null;
  /** Ce qui est posé devant lui. */ show: Object3D | null;
  act: (b: Booth, dt: number, t: number) => void;
  /** Ce qui change quand il est servi. */ happy: (b: Booth) => void | Promise<void>;
  ok: boolean;
  c: number;
}
const COLS = [
  [C.corail, C.platre, '#ff9d6b'],
  [C.lapis, C.platre, '#8fb7f2'],
  [C.turquoise, C.platre, '#a8e6d6'],
  [C.pivoine, C.platre, '#ffc2cf'],
] as const;
const XS = [-2.45, 2.45, -2.45, 2.45],
  YS = [6.35, 6.35, 1.05, 1.05],
  BW = 4.6,
  BHT = 5.0,
  LOW = -2.3;

export class Marche extends Level {
  readonly id = 'marche';
  readonly of = 3;
  grelot = new Grelot();
  baboon = new Baboon();
  thief = this.robber();
  booths: Booth[] = [];
  held_: { k: Good; o: Object3D } | null = null;
  /** Position de la main du joueur, quand il porte quelque chose. */ private carry: Vector3 | null = null;
  private won: (() => void) | null = null;
  private curtain: Object3D | null = null;
  private wish: Object3D | null = null;
  private wants: Object3D | null = null;
  private hot: Booth | null = null;
  score_ = 0;

  constructor(o: LevelStart) {
    super(['#e0528a', '#ff8f7a', '#ffd08a', '#ffe7b0'], { x: 0, y: 4.75, w: 9.9, h: 14.6, low: 0.08 }, o);
    this.tune = 'marche';
    this.quick = 5;
    this.add(
      bake(
        group(
          at(pyramid(12, 9, '#ffc06e', '#f0a550'), 5.8, 2, -7),
          at(pyramid(9, 6.6, '#ff8f8a', '#ec7478'), -5.6, 2, -6.4),
          at(palm(4, 8, 0.1), -6.2, LOW, -2),
          at(palm(3.4, 8, -0.1), 6.6, LOW, -2.4),
        ),
      ),
    );
    this.add(at(cloud(3, C.platre, 9), -2.8, 14.3, -5));
    this.add(at(cloud(2.3, '#ffd9cf', 9), 3.4, 15.4, -5.4));
    this.add(at(stand({ front: C.brique, frieze: [C.soleil, C.turquoise, C.platre] }), 0, LOW, 0.4));
    const shop = group();
    for (let i = 0; i < 4; i++) shop.add(stall(XS[i]!, YS[i]!, i));
    // les étals ne portent pas d'ombre : on doit voir les visages
    this.add(bake(shop)).castShadow = false;
    this.add(bake(group(...basement()))).castShadow = false;
    this.add(at(bake(plateau()), 0.35, LOW, 2.1));
    this.add(this.grelot).put(-3.35, LOW, 2.2);
    this.grelot.root.scale.setScalar(1.15);
    this.add(this.baboon).put(30, LOW, 2);
    this.add(this.thief).put(30, LOW, 2);
    this.grabs.push({
      at: () => (this.held_ ? this.held_.o.position.clone().add(V(0, 0.5, 0)) : V(99)),
      r: 1.25,
      on: () => !!this.held_ && !this.carry && !!this.won,
      down: (p) => {
        this.carry = p.clone().add(V(0, 0.35, 0));
        sfx('pop', { v: 0.4 });
      },
      move: (p) => (this.carry = p.clone().add(V(0, 0.35, 0))),
      up: () => void this.offer(),
    });
  }
  private robber() {
    const p = new Peg({ skin: C.peau2, wig: null, kilt: '#6a5a8f', band: null });
    // un bandeau sur les yeux et un sac sur l'épaule : personne ne peut s'y tromper
    const m = at(
      bake(
        group(
          at(
            turn(
              [
                [0.325, -0.1],
                [0.335, 0],
                [0.325, 0.1],
              ],
              C.prune,
              26,
              false,
            ),
            0,
            0,
            0,
          ),
          at(
            cut(
              [
                [0, 0],
                [0.34, 0.12],
                [0.3, -0.1],
              ],
              0.05,
              C.prune,
              C.prune,
              0.01,
            ),
            0.26,
            0,
            -0.16,
            0,
            0.5,
            0,
          ),
        ),
      ),
      0,
      0.2,
      0,
    );
    p.head.add(m);
    p.face.root.position.z += 0.045;
    const sack = at(
      bake(
        group(
          at(
            turn(
              [
                [0, 0],
                [0.3, 0.06],
                [0.36, 0.3],
                [0.2, 0.56],
                [0.08, 0.62],
                [0.16, 0.72],
              ],
              [C.cuir, C.sable],
              18,
            ),
            0,
            0,
            0,
          ),
        ),
      ),
      0.34,
      0.86,
      -0.34,
      0,
      0,
      -0.2,
    );
    p.body.add(sack);
    return p;
  }

  /* ---------- étals ---------- */
  private booth(
    i: number,
    spec: PegSpec,
    want: Good | null,
    give: Good | null,
    act: Booth['act'],
    happy: Booth['happy'],
  ) {
    const p = this.add(new Peg(spec)),
      b: Booth = { x: XS[i]!, y: YS[i]!, p, want, give, show: null, act, happy, ok: false, c: i };
    p.root.scale.setScalar(1.55);
    p.put(b.x - 0.55, b.y, -0.55);
    if (give) {
      b.show = this.add(at(good(give, 1.2), b.x + 1.25, b.y + 0.66, 0.55));
      b.show.userData.y = b.y + 0.66;
    }
    this.booths.push(b);
    return b;
  }
  private async clear() {
    for (const b of this.booths) {
      this.drop(b.p);
      if (b.show) this.drop(b.show);
    }
    if (this.curtain) this.drop(this.curtain);
    if (this.held_) this.drop(this.held_.o);
    this.curtain = null;
    this.held_ = null;
    this.booths = [];
  }
  /** Pose un objet sur le plateau du joueur. */
  private give(k: Good, from: Vector3) {
    const o = this.add(good(k, 1.45));
    o.position.copy(from);
    this.held_ = { k, o };
    return o;
  }
  private spot() {
    return V(0.35, LOW + 0.72, 2.1);
  }
  protected override tick(dt: number) {
    const t = this.flow.time;
    for (const b of this.booths) {
      if (!b.ok) b.act(b, dt, t);
      if (b.show) {
        b.show.position.y = b.show.userData.y + Math.abs(Math.sin(t * 2.4 + b.c)) * 0.1;
        b.show.rotation.y = Math.sin(t * 1.3 + b.c) * 0.35;
      }
    }
    const h = this.held_;
    if (h && !h.o.userData.busy) {
      const to = this.carry
        ? this.carry.clone().setZ(3.2)
        : this.spot().add(V(0, Math.abs(Math.sin(t * 2.6)) * 0.1, 0));
      h.o.position.x = damp(h.o.position.x, to.x, this.carry ? 26 : 11, dt);
      h.o.position.y = damp(h.o.position.y, to.y - (this.carry ? 0.5 : 0), this.carry ? 26 : 11, dt);
      h.o.position.z = damp(h.o.position.z, to.z, 14, dt);
      h.o.rotation.y = damp(h.o.rotation.y, this.carry ? 0 : Math.sin(t * 1.5) * 0.4, 8, dt);
      // celui sous le doigt réagit déjà
      const u = this.carry ? this.over(this.carry) : null;
      if (u !== this.hot) {
        if (this.hot && !this.hot.ok) this.hot.p.reach(0.18);
        this.hot = u;
        if (u && !u.ok) {
          if (u.want === h.k) {
            u.p.feel('oh').reach(0.4, 0.4, 1.4);
            u.p.squash(3);
            sfx('hein', { v: 0.4, r: 1.3 });
          } else u.p.shake.v = 5;
        }
      }
    }
    if (this.wish) {
      this.wish.position.y = LOW + 3.5 + Math.sin(t * 2.4) * 0.08;
      this.wish.children[1]!.rotation.y = Math.sin(t * 2) * 0.5;
    }
    if (this.wants) this.wants.position.y = LOW + 3.35 + Math.sin(t * 2.4 + 1) * 0.08;
    this.each(dt);
  }
  private each: (dt: number) => void = () => {};
  private over(p: Vector3) {
    return (
      this.booths.find((b) => !b.ok && Math.abs(p.x - b.x) < BW / 2 && p.y > b.y - 0.5 && p.y < b.y + BHT - 0.4) ?? null
    );
  }
  private async offer() {
    const h = this.held_,
      p = this.carry;
    this.carry = null;
    if (!h || !p) return;
    if (this.wants && Math.hypot(p.x - this.baboon.root.position.x, p.y - LOW - 1) < 2 && h.k === 'figues')
      return void this.feed();
    const b = this.over(p);
    this.hot = null;
    if (!b) return;
    if (b.want !== h.k) {
      b.p.no();
      sfx('hein', { v: 0.35, r: 0.7 });
      sfx('rate', { v: 0.25, r: 1.2 });
      void this.flow.wait(0.8).then(() => {
        if (!b.ok) b.p.feel('triste');
      });
      return;
    }
    // échange : les deux objets se croisent
    b.ok = true;
    h.o.userData.busy = true;
    this.held_ = null;
    sfx('hop', { v: 0.5 });
    const a = h.o.position.clone(),
      to = V(b.x - 0.5, b.y + 1.5, 0.6),
      back = b.show,
      s = back?.position.clone();
    if (back) b.show = null;
    let next: Object3D | null = null;
    if (back && b.give) {
      this.drop(back);
      next = this.give(b.give, s!);
      next.userData.busy = true;
    }
    const end = this.spot();
    await this.flow.tween(0.42, (k) => {
      h.o.position.lerpVectors(a, to, k).add(V(0, Math.sin(k * Math.PI) * 0.8, 0));
      next?.position.lerpVectors(s!, end, k).add(V(0, Math.sin(k * Math.PI) * 1.2, k < 0.9 ? 1 : 0));
    });
    if (next) next.userData.busy = false;
    this.drop(h.o);
    sfx('clac', { v: 0.6 });
    sfx('etoile', { v: 0.45 });
    this.fx.shine(b.x - 0.5, b.y + 1.6, 0.9, 8, 0.16);
    this.trades++;
    tone(62 + this.trades * 3, 0.4);
    void b.happy(b);
    if (b.give === 'grelot') void this.crown();
  }
  private trades = 0;

  /* ---------- pantomimes ---------- */
  /** Pieds nus sur des dalles brûlantes. */
  private burning(i: number) {
    let n = 0;
    return this.booth(
      i,
      { beard: true, belly: 0.03 },
      'sandales',
      'pain',
      (b, dt, t) => {
        b.p.root.position.y = b.y + Math.abs(Math.sin(t * 8)) * 0.42;
        b.p.root.rotation.z = Math.sin(t * 8) * 0.16;
        if (b.p.face.mood !== 'effort' && b.p.face.mood !== 'beurk' && b.p.face.mood !== 'oh') b.p.feel('effort');
        if (this.hot !== b) b.p.reach(1 + Math.sin(t * 16) * 0.5, 1 - Math.sin(t * 16) * 0.5);
        n += dt;
        if (n > 0.39) {
          n = 0;
          this.fx.burst('puff', 2, b.p.root.position.x, b.y + 0.1, 0, {
            v: 0.8,
            up: 1.6,
            s: 0.12,
            c: [C.platre, '#ffb199'],
            life: 0.5,
          });
          if (Math.random() < 0.3) sfx('aie', { v: 0.13, r: 1.1 + Math.random() * 0.2 });
        }
      },
      async (b) => {
        const p = b.p;
        p.root.rotation.z = 0;
        p.root.position.y = b.y;
        const s = group();
        for (const k of [-1, 1])
          s.add(
            at(ball(0.15, C.sable, 1, 0.32, 1.6, 12), k * 0.15, 0.02, 0.08),
            at(
              rope(
                [
                  [-0.12, 0.02, 0.1],
                  [0, 0.13, 0.12],
                  [0.12, 0.02, 0.1],
                ],
                0.025,
                C.corail,
                6,
              ),
              k * 0.15,
              0.01,
              0.06,
            ),
          );
        p.body.add(bake(s));
        p.feel('rire').reach(0.3);
        p.squash(-5);
        sfx('oh', { v: 0.5, r: 1.2 });
        await this.flow.wait(1);
        p.feel('joie');
      },
    );
  }
  /** Un ventre qui gargouille. */
  private hungry(i: number, want: Good, give: Good) {
    let n = 0.4;
    return this.booth(
      i,
      { skin: C.peau3, band: C.corail },
      want,
      give,
      (b, dt, t) => {
        const p = b.p;
        if (p.face.mood === 'calme') p.feel('triste');
        if (this.hot !== b) p.reach(0.05, 0.05, 0.5 + Math.sin(t * 5) * 0.12, 0.5 - Math.sin(t * 5) * 0.12);
        p.lean.to = Math.sin(t * 2) * 0.05;
        n -= dt;
        if (n < 0) {
          n = 2.7;
          sfx('hippo', { v: 0.14, r: 0.75 });
          this.bubble('Grrr…', () => p.root.position.clone().add(V(0.9, 1.9, 0.6)), 1.2);
          p.squash(-2.4);
        }
      },
      async (b) => {
        const p = b.p,
          o = this.add(at(good(want, 1), 0, 0, 0));
        p.feel('joie').reach(0.2, 0.2, 1.7);
        for (let k = 0; k < 3; k++) {
          o.position.set(b.x - 0.5, b.y + 1.7, 0.55);
          o.scale.setScalar(1 - k * 0.3);
          await this.flow.wait(0.26);
          p.nod.v = 5;
          sfx('craque', { v: 0.35, r: 1.9 });
          this.fx.burst('crumb', 5, b.x - 0.5, b.y + 1.9, 0.8, {
            v: 1.8,
            up: 1.5,
            s: 0.07,
            c: ['#f2b45e', '#fbe0a4'],
            life: 0.5,
          });
        }
        this.drop(o);
        p.lean.to = 0;
        p.feel('rire').reach(0.3);
        p.squash(4);
      },
    );
  }
  /** Écrasée de chaleur. */
  private melting(i: number, want: Good, give: Good) {
    let n = 0;
    return this.booth(
      i,
      { robe: '#f7e6c0', long: true, skin: C.peau, band: C.lapis },
      want,
      give,
      (b, dt, t) => {
        const p = b.p;
        p.face.heavy = 0.5;
        if (p.face.mood === 'calme') p.feel('triste');
        p.lean.to = 0.12 + Math.sin(t * 1.4) * 0.09;
        p.nod.to = 0.2;
        if (this.hot !== b) p.reach(0.15, 0.15);
        n -= dt;
        if (n < 0) {
          n = 0.42;
          this.fx.burst('drop', 1, p.root.position.x + (Math.random() - 0.5) * 0.6, b.y + 2.2, 0.2, {
            v: 0.7,
            up: 1.2,
            s: 0.09,
            c: [C.azur, C.lagon],
            life: 0.8,
          });
          if (Math.random() < 0.25) sfx('oh', { v: 0.12, r: 0.8 });
        }
      },
      (b) => {
        const p = b.p,
          f = good(want, 0.62);
        p.face.heavy = 0;
        p.nod.to = 0;
        p.lean.to = 0;
        p.feel('joie').reach(0.3, 0.7, 0, 1.6);
        at(f, 0, -0.5, 0.1, Math.PI * 0.6, 0, 0);
        p.hold(f, 1);
        this.flow.every((_d, t) => {
          f.rotation.z = Math.sin(t * 9) * 0.5;
          p.body.rotation.y = Math.sin(t * 9) * 0.03;
        });
      },
    );
  }
  /** Une poêle, un feu, et rien à cuire. */
  private cook(i: number) {
    let n = 0;
    const pan = at(
      bake(
        group(
          at(cyl(0.44, 0.36, 0.13, C.prune, 0.03, 24), 0, 0, 0),
          at(cyl(0.05, 0.05, 0.5, C.acajou, 0.01, 10), 0.4, 0.07, 0, 0, 0, -Math.PI / 2),
        ),
      ),
      XS[i]! + 0.35,
      YS[i]! + 0.72,
      0.75,
    );
    this.add(pan);
    this.extra.push(pan);
    return this.booth(
      i,
      { skin: C.peau2, belly: 0.09, band: null },
      'poisson',
      'jarre',
      (b, dt, t) => {
        const p = b.p;
        if (p.face.mood === 'calme') p.feel('triste');
        p.face.look(0.6, -0.8);
        if (this.hot !== b) p.reach(0.2, 0.6 + Math.sin(t * 6) * 0.2, 0, 1);
        pan.position.y = b.y + 0.72 + Math.max(0, Math.sin(t * 6)) * 0.12;
        n += dt;
        if (n > 0.6) {
          n = 0;
          this.fx.burst('puff', 1, pan.position.x, pan.position.y + 0.2, 0.8, {
            v: 0.3,
            up: 1.7,
            s: 0.15,
            c: ['#c9bfd6'],
            life: 0.8,
          });
        }
      },
      (b) => {
        const f = this.add(at(good('poisson', 0.85), pan.position.x, 0, 0.8));
        this.extra.push(f);
        b.p.face.look(0, 0);
        b.p.feel('rire');
        sfx('flamme', { v: 0.5 });
        this.flow.every((_d, t) => {
          const k = Math.abs(Math.sin(t * 3.2));
          f.position.y = pan.position.y + 0.05 + k * 0.9;
          f.rotation.z = t * 3.2 * 2;
          pan.position.y = b.y + 0.72 + (k < 0.2 ? 0.1 : 0);
        });
      },
    );
  }
  /** La langue pend. */
  private thirsty(i: number) {
    let n = 0;
    const tongue = pill(0.045, 0.1, C.pivoine, 8);
    return this.booth(
      i,
      { skin: C.peau3, wig: C.acajou, band: C.soleil },
      'jarre',
      'flute',
      (b, dt, t) => {
        const p = b.p;
        if (!tongue.parent) p.head.add(at(tongue, 0, -0.04, 0.33, 0.3));
        if (p.face.mood === 'calme') p.feel('beurk');
        p.sq.v += Math.sin(t * 9) * 0.35;
        tongue.scale.y = 1 + Math.sin(t * 9) * 0.35;
        p.face.heavy = 0.3;
        if (this.hot !== b) p.reach(0.1, 0.1, 0.2);
        n += dt;
        if (n > 1.5) {
          n = 0;
          sfx('hein', { v: 0.09, r: 0.6 });
        }
      },
      async (b) => {
        const p = b.p,
          o = this.add(at(good('jarre', 1), b.x - 0.5, b.y + 1.75, 0.6));
        tongue.removeFromParent();
        p.face.heavy = 0;
        p.nod.to = -0.35;
        p.reach(0.3, 0.3, 1.9);
        await this.flow.tween(0.4, (k) => ((o.rotation.x = -k * 0.4 + 0), (o.rotation.z = k * 1.5)));
        for (let k = 0; k < 3; k++) {
          sfx('glou', { v: 0.4, r: 1 + k * 0.1 });
          p.squash(2);
          await this.flow.wait(0.3);
        }
        this.drop(o);
        p.nod.to = 0;
        p.feel('oh').reach(0.2);
        await this.flow.wait(0.3);
        sfx('rot', { v: 0.6, r: 1.3 });
        this.bubble(
          lang.value === 'fr' ? 'Burp !' : 'Burp!',
          () => p.root.position.clone().add(V(0.4, 3.1, 0.6)),
          0.9,
          'gros',
        );
        p.feel('rire');
        p.squash(5);
      },
    );
  }
  /** Il joue d'un instrument qui n'est pas là. */
  private mime(i: number) {
    return this.booth(
      i,
      { robe: C.malachite, long: true, skin: C.peau, band: C.soleil },
      'flute',
      'perruque',
      (b, _dt, t) => {
        const p = b.p;
        if (p.face.mood === 'calme') p.feel('triste');
        if (this.hot !== b) p.reach(0.55 + Math.sin(t * 9) * 0.12, 0.2 + Math.cos(t * 9) * 0.12, 1.75, 1.75);
        p.lean.to = Math.sin(t * 3) * 0.12;
      },
      (b) => {
        const p = b.p,
          f = this.add(at(good('flute', 0.95), b.x - 0.42, b.y + 1.42, 0.72));
        f.rotation.z = 0.2;
        this.extra.push(f);
        warm(3);
        p.feel('joie').reach(0.5, 0.3, 1.8, 1.8);
        let n = 0,
          k = 0;
        this.flow.every((dt, t) => {
          p.lean.to = Math.sin(t * 4) * 0.16;
          f.rotation.z = 0.2 + Math.sin(t * 4) * 0.1;
          n -= dt;
          if (n < 0 && k < 9) {
            n = 0.26;
            k++;
            tone(74 + [0, 4, 5, 7, 8, 7, 5, 4, 0][k % 9]!, 0.2, 'kalimba');
            this.fx.burst('star', 1, b.x + 0.3, b.y + 2.2, 0.8, {
              v: 1,
              up: 2.4,
              s: 0.12,
              c: [C.soleil, C.pivoine, C.turquoise],
              life: 0.8,
            });
          }
        });
      },
    );
  }
  /** Un crâne qui brille au soleil. */
  private bald(i: number, give: Good) {
    let n = 0.5;
    return this.booth(
      i,
      { skin: C.peau3, wig: null, band: C.lapis, belly: 0.04 },
      'perruque',
      give,
      (b, dt, t) => {
        const p = b.p;
        if (p.face.mood === 'calme') p.feel('triste');
        if (this.hot !== b) p.reach(2.75 + Math.sin(t * 5) * 0.08, 2.75 - Math.sin(t * 5) * 0.08, 0.3, 0.3);
        n -= dt;
        if (n < 0) {
          n = 1.6;
          this.fx.burst('star', 3, p.root.position.x + 0.12, b.y + 2.75, 0.4, {
            v: 1.6,
            up: 0.6,
            s: 0.15,
            c: [C.blanc, C.soleil],
            life: 0.45,
          });
          sfx('grelot2', { v: 0.12, r: 1.7 });
        }
      },
      async (b) => {
        const p = b.p,
          w = at(
            bake(
              group(
                at(
                  turn(
                    [
                      [0.35, 0.26],
                      [0.385, 0.42],
                      [0.28, 0.58],
                      [0, 0.63],
                    ],
                    C.prune,
                    26,
                  ),
                  0,
                  0,
                  -0.02,
                ),
              ),
            ),
            0,
            0,
            0,
          ),
          locks = group();
        for (let k = 0; k < 10; k++) {
          const a = -2.35 + k * 0.522;
          locks.add(
            at(cyl(0.085, 0.1, 0.62, C.prune, 0.03, 10), Math.sin(a) * 0.32, -0.26, -Math.cos(a) * 0.32 - 0.02),
            at(cyl(0.1, 0.1, 0.06, C.soleil, 0.01, 10), Math.sin(a) * 0.32, -0.22, -Math.cos(a) * 0.32 - 0.02),
          );
        }
        const L = bake(locks);
        w.add(L);
        p.head.add(w);
        p.reach(0.3, 0.3);
        p.feel('oh');
        await this.flow.tween(0.35, (k) => (w.position.y = 1.4 * (1 - k)), easeBack);
        sfx('pop', { v: 0.5 });
        p.feel('malin').reach(0.9, 0.3);
        for (let k = 0; k < 2; k++) {
          p.shake.v = k ? -8 : 8;
          this.fx.shine(p.root.position.x, b.y + 2.6, 0.7, 5, 0.13);
          sfx('etoile', { v: 0.3, r: 1.2 });
          await this.flow.wait(0.45);
        }
      },
    );
  }
  private extra: Object3D[] = [];

  /* ---------- histoire ---------- */
  private wishFor(k: Good, x: number, y = LOW + 3.5) {
    const g = new Group(),
      b = bake(
        group(
          at(cut(cloudy(1.5, 1.15), 0.12, C.blanc, C.platre, 0.03), 0, 0, 0),
          at(ball(0.16, C.blanc, 1, 1, 0.4, 12), -0.35, -0.95, 0),
          at(ball(0.09, C.blanc, 1, 1, 0.4, 10), -0.5, -1.25, 0),
        ),
      );
    b.castShadow = false;
    g.add(b, at(good(k, 0.95), 0, -0.38, 0.35));
    at(g, x, y, 2);
    this.add(g);
    g.scale.setScalar(0.01);
    void this.flow.tween(0.35, (q) => g.scale.setScalar(Math.max(0.01, q)), easeBack);
    sfx('pop', { v: 0.35 });
    return g;
  }
  private async steal(to: (() => Vector3) | null) {
    const t = this.thief,
      g = this.grelot;
    t.root.scale.setScalar(1.25);
    t.put(7, LOW, 2.9).turn.set(-1.3);
    t.feel('malin', true);
    t.reach(0.3, 0.3, 0.6);
    await t.walk(this.flow, -2.5, 6.5, 0.85, 0.35, LOW, () => sfx('toc', { v: 0.14 }));
    t.turn.to = -1.5;
    t.reach(0.2, 0.2, 2.2);
    await this.flow.wait(0.12);
    // clic, plus de grelot
    const bell = this.add(good('grelot', 0.62));
    g.bell.visible = false;
    sfx('pop', { v: 0.6 });
    sfx('tinte', { v: 0.5 });
    g.feel('oh').squash(4);
    const run = this.flow.every(() => {
      const p = t.root.position;
      bell.position.set(p.x + (t.turn.x > 0 ? 0.5 : -0.5), p.y + 1.9, p.z + 0.4);
    });
    sfx('rire', { v: 0.4, r: 0.85 });
    t.turn.to = 1.3;
    t.feel('rire');
    void this.flow.wait(0.35).then(() => {
      g.feel('triste');
      sfx('oh', { v: 0.5 });
    });
    if (to) {
      await t.walk(this.flow, 2.6, 7, 0.9, 0.4, LOW);
      run();
      const a = bell.position.clone(),
        b = to();
      sfx('fuse', { v: 0.3 });
      await this.flow.tween(0.45, (k) => bell.position.lerpVectors(a, b, k).add(V(0, Math.sin(k * Math.PI) * 1.2, 0)));
      this.drop(bell);
      sfx('clac', { v: 0.5 });
      void t.walk(this.flow, 8, 7, 0.9, 0.4, LOW).then(() => t.put(30, LOW, 2));
    } else {
      await t.walk(this.flow, 8, 7.5, 0.9, 0.4, LOW);
      run();
      this.drop(bell);
      t.put(30, LOW, 2);
    }
  }
  /** Le grelot est revenu sur sa tête. */
  private async crown() {
    const h = this.held_!,
      g = this.grelot;
    h.o.userData.busy = true;
    this.held_ = null;
    g.feel('oh');
    await this.flow.wait(0.25);
    const a = h.o.position.clone(),
      b = g.root.position.clone().add(V(0, 1.75, 0.1));
    await this.flow.tween(0.45, (k) => {
      h.o.position.lerpVectors(a, b, k).add(V(0, Math.sin(k * Math.PI) * 1.6, 0));
      h.o.scale.setScalar(1.45 - 0.75 * k);
    });
    this.drop(h.o);
    g.bell.visible = true;
    g.squash(-6);
    g.feel('rire');
    sfx('tinte', { v: 0.9 });
    if (this.wish) this.drop(this.wish);
    this.wish = null;
    this.booths.forEach((q) => q.ok && q.p.cheer());
    await this.bravo(g.root.position.x + 0.6, LOW + 2, 2.4);
    this.won?.();
  }
  private async feed() {
    const h = this.held_!,
      b = this.baboon;
    h.o.userData.busy = true;
    this.held_ = null;
    const a = h.o.position.clone(),
      to = b.root.position.clone().add(V(0, 1.3, 0.8));
    b.feel('oh');
    b.reachS.to = 1;
    await this.flow.tween(0.3, (k) => h.o.position.lerpVectors(a, to, k));
    if (this.wants) this.drop(this.wants);
    this.wants = null;
    for (let k = 0; k < 4; k++) {
      h.o.scale.setScalar(1.45 - k * 0.36);
      b.squash(3);
      sfx('craque', { v: 0.4, r: 1.7 });
      this.fx.burst('crumb', 5, to.x, to.y, to.z + 0.3, { v: 2, up: 2, s: 0.09, c: ['#7a3f8f', '#a85fb8'], life: 0.5 });
      await this.flow.wait(0.2);
    }
    this.drop(h.o);
    b.reachS.to = 0;
    b.feel('fache');
    b.squash(6);
    sfx('babouin', { v: 0.8 });
    this.shake(5);
    this.grelot.feel('joie');
    this.booths.forEach((q) => q.p.cheer());
    await this.bravo(b.root.position.x, LOW + 2.4, 2.4);
    this.won?.();
  }
  private async open() {
    this.booths.forEach((b, i) => {
      const y = b.p.root.position.y;
      b.p.root.position.y = y - 0.01;
      b.p.root.scale.setScalar(0.01);
      if (b.show) b.show.scale.setScalar(0.01);
      void this.flow.wait(0.1 + i * 0.1).then(async () => {
        sfx('pop', { v: 0.25, r: 0.9 + i * 0.1 });
        await this.flow.tween(
          0.3,
          (k) => {
            b.p.root.scale.setScalar(Math.max(0.01, 1.55 * k));
            b.show?.scale.setScalar(Math.max(0.01, 1.2 * k));
          },
          easeBack,
        );
      });
    });
    await this.flow.wait(0.75);
  }
  private hint(chain: Good[]) {
    this.demo = () => {
      const h = this.held_;
      if (!h) return Promise.resolve();
      if (h.k === 'figues' && this.wants)
        return this.gesture(
          [() => h.o.position.clone().add(V(0, 0.5, 0.4)), () => this.baboon.root.position.clone().add(V(0, 1.2, 1))],
          0.9,
        );
      const b = this.booths.find((q) => !q.ok && q.want === h.k);
      return b
        ? this.gesture([() => h.o.position.clone().add(V(0, 0.5, 0.4)), V(b.x - 0.4, b.y + 1.6, 1)], 1)
        : Promise.resolve();
    };
    void chain;
  }
  protected override async intro() {
    this.grelot.feel('joie');
    await this.flow.wait(0.4);
    this.grelot.squash(4);
    sfx('grelot', { v: 0.6 });
    await this.flow.wait(0.5);
  }
  protected async tableau(i: number) {
    await this.clear();
    this.extra.forEach((o) => this.drop(o));
    this.extra = [];
    if (i === 0) {
      this.burning(0);
      const m = this.melting(1, 'eventail', 'grelot');
      this.hungry(2, 'pain', 'eventail');
      // le dernier étal fait la sieste
      this.curtain = this.add(at(bake(drape()), XS[3]!, YS[3]!, 0.5));
      m.show!.visible = false;
      await this.open();
      await this.steal(() => {
        void this.flow.wait(0.44).then(() => (m.show!.visible = true));
        return m.show!.position.clone();
      });
      this.wish = this.wishFor('grelot', -3.0);
      const s = this.give('sandales', V(0.35, 9, 2.1));
      s.userData.busy = false;
      sfx('tombe', { v: 0.2 });
      this.say('l4_donne');
    } else if (i === 1) {
      this.cook(0);
      this.thirsty(1);
      this.mime(2);
      this.bald(3, 'figues');
      await this.open();
      await this.steal(null);
      this.grelot.feel('fache');
      const b = this.baboon;
      b.root.scale.setScalar(1.12);
      b.put(7, LOW, 2.2).turn.set(-0.6);
      b.feel('fache', true);
      await b.walk(this.flow, 3.75, 4, 0.8, 0.3, LOW, () => sfx('toc', { v: 0.2, r: 0.7 }));
      b.turn.to = -0.3;
      sfx('babouin', { v: 0.6 });
      this.wants = this.wishFor('figues', 3.75, LOW + 3.35);
      this.give('poisson', V(0.35, 9, 2.1));
      this.say('l4_babouin');
    } else {
      await this.chase(5, false);
      return;
    }
    this.trades = 0;
    this.patience = 6;
    this.hint([]);
    await new Promise<void>((ok) => (this.won = ok));
    this.won = null;
    this.release();
    this.carry = null;
    this.demo = null;
    this.say(null);
  }

  /* ---------- le voleur ---------- */
  /** Il surgit derrière un étal, nargue, disparaît. Un doigt dessus, et le babouin bondit. */
  private async chase(need: number, free: boolean) {
    const t = this.thief,
      b = this.baboon,
      g = this.grelot,
      R = rng(Math.floor(Math.random() * 1e6)),
      home = V(3.6, LOW, 2.2);
    if (!this.booths.length) {
      const say: PegSpec[] = [
        { beard: true },
        { robe: '#f7e6c0', long: true },
        { skin: C.peau3, band: C.corail },
        { skin: C.peau2, belly: 0.09 },
      ];
      say.forEach((s, i) => {
        const q = this.booth(
          i,
          s,
          null,
          null,
          () => {},
          () => {},
        );
        q.ok = true;
        q.p.put(XS[i]! + 1.25, YS[i]!, -0.6);
      });
      await this.open();
    }
    g.bell.visible = free;
    g.feel(free ? 'joie' : 'fache');
    b.root.scale.setScalar(1.12);
    if (b.root.position.x > 20) b.put(home.x, home.y, home.z);
    b.feel('fache');
    b.turn.set(-0.3);
    t.root.scale.setScalar(1.5);
    t.turn.set(0);
    this.say('l4_voleur');
    // il surgit de derrière le comptoir comme un diable de sa boîte
    const show = (k: number) => {
      t.root.visible = k > 0.04;
      t.root.scale.set(1.5, Math.max(0.05, 1.5 * k), 1.5);
    };
    show(0);
    let hits = 0,
      miss = 0,
      last = -1,
      up = false,
      hit: (() => void) | null = null;
    this.grabs.push({
      at: () => t.root.position.clone().add(V(0, 1.3, 0.6)),
      r: 1.6,
      on: () => up && !!hit,
      down: () => hit?.(),
    });
    this.patience = 2.6;
    this.demo = () => (up ? this.gesture([() => t.root.position.clone().add(V(0, 1.2, 0.8))]) : Promise.resolve());
    if (free) this.record(0, String);
    while (hits < need) {
      let i = Math.floor(R() * 4);
      if (i === last) i = (i + 1 + Math.floor(R() * 2)) % 4;
      last = i;
      const q = this.booths[i]!,
        x = XS[i]! - 0.85,
        y = YS[i]!,
        sp = free ? Math.min(2.4, 1 + hits * 0.09) : 1 + hits * 0.12;
      show(0);
      t.put(x, y, -0.5).feel('malin', true);
      t.reach(0.4, 2.6, 0, 0);
      await this.flow.wait((0.35 + R() * 0.4) / sp);
      if (this.flow.over) return;
      up = true;
      sfx('hop', { v: 0.4, r: 1.2 });
      q.p.feel('oh');
      let got = false;
      const wait = new Promise<void>((ok) => {
        hit = () => {
          got = true;
          hit = null;
          ok();
        };
        void this.flow
          .tween(0.2 / sp, show, easeBack)
          .then(() => {
            if (!got) {
              t.feel('rire');
              sfx('rire', { v: 0.3, r: 1.1 });
            }
            return this.flow.wait(1.25 / sp);
          })
          .then(ok);
      });
      await wait;
      hit = null;
      if (this.flow.over) return;
      if (!got) {
        up = false;
        await this.flow.tween(0.16, (k) => show(1 - k));
        q.p.feel('fache');
        void this.flow.wait(0.8).then(() => q.p.feel('calme'));
        if (free && ++miss >= 3) {
          miss = hits = 0;
          this.record(0, String);
          sfx('rate', { v: 0.5 });
          this.shake(5);
        }
        continue;
      }
      // le babouin bondit
      hits++;
      const p = t.root.position.clone();
      t.feel('peur');
      sfx('babouin', { v: 0.5, r: 1.2 });
      b.reachS.to = 1;
      await b.hop(this.flow, p.x + 0.5, y + 0.4, 1.4, 0.26, 1.2);
      sfx('choc', { v: 0.7 });
      sfx('aie', { v: 0.5, r: 0.9 });
      this.shake(7);
      this.fx.shine(p.x, y + 1.8, 1, 9, 0.2);
      this.fx.party(p.x, y + 1.8, 1, 16);
      tone(62 + Math.min(24, hits * 2), 0.5);
      t.squash(-9);
      if (free) this.record(hits, String);
      const good_ = this.add(good((['pain', 'poisson', 'jarre', 'figues', 'eventail'] as const)[hits % 5]!, 1));
      const a = V(p.x, y + 1.6, 0.8),
        c = q.p.root.position.clone().add(V(0, 1.4, 0.7));
      void this.flow
        .tween(0.5, (k) => {
          good_.position.lerpVectors(a, c, k).add(V(0, Math.sin(k * Math.PI) * 1.4, 0.3));
          good_.rotation.z = k * 6;
        })
        .then(() => {
          this.drop(good_);
          q.p.cheer();
          void this.flow.wait(0.7).then(() => q.p.feel('calme').reach(0.18));
        });
      up = false;
      await this.flow.tween(0.2, (k) => show(1 - k), easeOut);
      b.reachS.to = 0;
      void b.hop(this.flow, home.x, home.y, 0.8, 0.3, home.z);
      if (!free) await this.flow.wait(0.12);
    }
    this.demo = null;
    this.say(null);
    this.grabs.length = 1;
    await this.caught();
  }
  /** Comme sur le relief : la main du babouin sur la jambe du voleur. */
  private async caught() {
    const t = this.thief,
      b = this.baboon;
    t.root.visible = true;
    t.root.scale.setScalar(1.35);
    t.put(-7, LOW, 2.7).turn.set(1.2);
    t.feel('peur', true);
    t.reach(2.6);
    await this.flow.wait(0.35);
    sfx('ouh', { v: 0.5 });
    void t.walk(this.flow, 1.1, 8, 0.8, 0.35, LOW, () => sfx('toc', { v: 0.2 }));
    await this.flow.wait(0.62);
    b.turn.to = -1.2;
    b.reachS.to = 1;
    await b.hop(this.flow, 2.15, LOW, 0.9, 0.36, 3.0);
    sfx('clac', { v: 0.9 });
    sfx('babouin', { v: 0.8 });
    this.shake(9);
    t.turn.to = 0.2;
    t.feel('peur');
    this.booths.forEach((q) => q.p.cheer());
    for (let k = 0; k < 4; k++) {
      t.lean.v = k % 2 ? 3 : -3;
      t.squash(3);
      sfx('aie', { v: 0.35, r: 0.9 + k * 0.08 });
      await this.flow.wait(0.24);
    }
    // il rend tout
    const o = (this.held_ = { k: 'grelot' as Good, o: this.add(good('grelot', 1.45)) }).o;
    o.position.set(1.2, LOW + 2, 3.2);
    this.won = () => {};
    t.feel('triste');
    await this.crown();
    this.won = null;
  }
  protected override async finale() {
    warm(3);
    const all = this.booths.map((q) => q.p);
    for (let k = 0; k < 6; k++) {
      all.forEach((p, i) => {
        p.lean.to = (k + i) % 2 ? 0.16 : -0.16;
        p.cheer();
      });
      this.grelot.push(k % 2 ? 3 : -3);
      this.baboon.squash(4);
      if (k === 2) this.thief.cheer();
      sfx('grelot', { v: 0.4 });
      if (k % 2 === 0) this.fx.party((k - 2) * 1.5, 6, 1.5, 34);
      await this.flow.wait(0.5);
    }
  }
  protected override async libre() {
    this.grelot.bell.visible = true;
    await this.chase(Infinity, true);
  }
}

/* ---------- décor ---------- */
function stall(x: number, y: number, i: number) {
  const [a, b, wall] = COLS[i]!,
    g = group(
      at(box(BW, 0.3, 3, C.bois, 0.08), 0, -0.15, -0.2),
      at(box(BW - 0.3, BHT - 0.5, 0.2, wall, 0.04), 0, BHT / 2 - 0.2, -1.5),
      at(box(BW - 0.5, 0.62, 0.5, a, 0.08), 0, 0.3, 0.72),
      at(box(BW - 0.3, 0.12, 0.72, C.bois, 0.05), 0, 0.64, 0.72),
    );
  for (const s of [-1, 1])
    g.add(
      at(cyl(0.12, 0.12, BHT - 0.4, C.acajou, 0.03, 14), s * (BW / 2 - 0.16), 0, 1.0),
      at(box(0.2, BHT - 0.6, 2.4, wall, 0.04), s * (BW / 2 - 0.12), BHT / 2 - 0.2, -0.4),
    );
  for (let k = 0; k < 6; k++)
    g.add(
      at(
        cut(
          [
            [-0.13, 0],
            [0, 0.24],
            [0.13, 0],
          ],
          0.04,
          k % 2 ? C.soleil : b,
          C.bois,
          0.01,
        ),
        -1.75 + k * 0.7,
        0.18,
        0.99,
      ),
    );
  // auvent rayé, bord en festons
  const n = 8,
    w = (BW + 0.1) / n;
  for (let k = 0; k < n; k++) {
    const c = k % 2 ? b : a,
      X = -((n - 1) * w) / 2 + k * w;
    g.add(
      at(box(w + 0.002, 0.1, 1.9, c, 0), X, BHT - 0.42, 0.65, 0.42),
      at(
        cut(
          [
            [-w / 2, 0.02],
            [w / 2, 0.02],
            [w / 2, -0.2],
            [w * 0.32, -0.4],
            [0, -0.47],
            [-w * 0.32, -0.4],
            [-w / 2, -0.2],
          ],
          0.08,
          c,
          c,
          0.01,
        ),
        X,
        BHT - 0.8,
        1.52,
      ),
    );
  }
  return at(g, x, y, 0);
}
function drape() {
  const g = group(),
    n = 9,
    w = (BW - 0.5) / n;
  for (let k = 0; k < n; k++)
    g.add(
      at(
        cyl(w * 0.62, w * 0.56, BHT - 1.35, k % 2 ? '#8a63b8' : '#a07ad0', 0.04, 12),
        -((n - 1) * w) / 2 + k * w,
        0.68,
        0.25,
      ),
    );
  return g;
}
function plateau() {
  return group(
    at(cyl(1.25, 1.05, 0.34, C.turquoise, 0.08, 36), 0, 0, 0),
    at(cyl(1.4, 1.4, 0.2, C.soleil, 0.07, 40), 0, 0.34, 0),
    at(cyl(1.22, 1.22, 0.05, C.corail, 0.01, 40), 0, 0.52, 0),
  );
}
function cloudy(w: number, h: number): Pt[] {
  return Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2,
      k = 1 + 0.09 * Math.abs(Math.sin(a * 4));
    return [Math.cos(a) * w * 0.82 * k, Math.sin(a) * h * 0.82 * k] as const;
  });
}
/** Le mur de briques crues sous les étals. */
function basement() {
  const l: Object3D[] = [at(box(9.7, 3.2, 1.4, ['#c98350', '#e0a066'], 0.06), 0, LOW + 1.55, -0.7)];
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 9; i++)
      if ((i * 7 + j * 5) % 4 < 2)
        l.push(
          at(
            box(0.86, 0.36, 0.06, (i + j) % 3 ? '#d08f59' : '#b9713f', 0.03),
            -4.3 + i * 1.07 + (j % 2 ? 0.25 : -0.2),
            LOW + 0.42 + j * 0.48,
            0.0,
          ),
        );
  return l;
}
