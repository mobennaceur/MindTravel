/* La troupe : des jouets de bois tourné, tous bâtis sur la même base. Chacun s'écrase, s'étire, penche et change d'humeur. */
import { Group, Object3D } from 'three';
import { type Flow, Spring } from '../core/flow.ts';
import { clamp, easeInOut } from '../core/math.ts';
import { at, bake, ball, box, cut, cyl, grow, group, pill, type Pt, rope, turn } from './forms.ts';
import { Face, type FaceSpec, type Mood } from './face.ts';
import { C } from './paint.ts';

export class Toy {
  root = group();
  /** Tout ce qui s'écrase et penche ensemble, depuis le sol. */ body = group();
  face!: Face;
  /** Étirement : positif vers le haut, négatif écrasé. */ sq = new Spring(0, 340, 12);
  lean = new Spring(0, 130, 9);
  turn = new Spring(0, 120, 16);
  constructor() {
    this.root.add(this.body);
  }
  protected addFace(f: FaceSpec, y: number, z: number, to: Object3D = this.body) {
    this.face = new Face(f);
    at(this.face.root, 0, y, z);
    to.add(this.face.root);
  }
  feel(m: Mood, now = false) {
    this.face.feel(m, now);
    return this;
  }
  squash(v = -5) {
    this.sq.v += v;
  }
  put(x: number, y = 0, z = 0) {
    this.root.position.set(x, y, z);
    return this;
  }
  tick(dt: number) {
    const s = clamp(this.sq.tick(dt), -0.6, 0.7);
    this.body.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    this.body.rotation.z = this.lean.tick(dt);
    this.root.rotation.y = this.turn.tick(dt);
    this.face?.tick(dt);
  }
  /** Saut en cloche jusqu'à un point. */
  async hop(f: Flow, x: number, y: number, h = 0.8, s = 0.42, z = this.root.position.z) {
    const p = this.root.position,
      a = p.clone();
    this.sq.v = 4;
    await f.tween(
      s,
      (k) => {
        p.x = a.x + (x - a.x) * k;
        p.z = a.z + (z - a.z) * k;
        p.y = a.y + (y - a.y) * k + 4 * h * k * (1 - k);
      },
      (t) => t,
    );
    this.sq.v = -6;
  }
  /** Avance par petits bonds, comme un jouet qu'on tient par la tête. */
  async walk(f: Flow, x: number, speed = 3, step = 0.55, h = 0.22, y = this.root.position.y, on?: () => void) {
    const n = Math.max(1, Math.round(Math.abs(x - this.root.position.x) / step)),
      x0 = this.root.position.x,
      y0 = this.root.position.y;
    for (let i = 1; i <= n; i++) {
      this.lean.v += i % 2 ? 1.6 : -1.6;
      on?.();
      await this.hop(f, x0 + ((x - x0) * i) / n, y0 + ((y - y0) * i) / n, h, Math.abs(x - x0) / n / speed);
    }
  }
}

/* ---------- Grelot ---------- */
/** Le culbuto voyageur. Un poids au fond, un grelot sur la tête : il tombe, il tinte, il se relève. */
export class Grelot extends Toy {
  bell = group();
  /** Roulis : un culbuto revient toujours droit. */ roll = new Spring(0, 52, 1.5);
  private ding = new Spring(0, 90, 2.2);
  private rock = group();
  static R = 0.62;
  constructor() {
    super();
    const shell = turn(
      [
        [0, 0],
        [0.3, 0.07],
        [0.51, 0.24],
        [0.61, 0.48],
        [0.62, 0.72],
        [0.575, 1.0],
        [0.47, 1.25],
        [0.29, 1.46],
        [0, 1.56],
      ],
      [
        [0, C.corail],
        [0.44, C.soleil],
        [0.53, C.platre],
        [1.2, C.lapis],
      ],
      36,
    );
    const g = group(shell);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      g.add(
        at(
          grow(ball(0.062, C.platre, 1, 1, 1, 10), 1, 1, 0.4),
          Math.sin(a) * 0.535,
          0.27,
          Math.cos(a) * 0.535,
          0.62,
          a,
          0,
        ),
      );
      const b = a + Math.PI / 9;
      g.add(
        at(
          grow(ball(0.05, C.soleil, 1, 1, 1, 10), 1, 1, 0.4),
          Math.sin(b) * 0.405,
          1.335,
          Math.cos(b) * 0.405,
          -0.75,
          b,
          0,
        ),
      );
    }
    const b = group(
      at(ball(0.2, C.soleil), 0, 0.19, 0),
      at(cyl(0.207, 0.207, 0.035, C.or, 0.01, 22), 0, 0.17, 0),
      at(box(0.045, 0.2, 0.42, C.prune, 0.01), 0, 0.08, 0),
      at(ball(0.05, C.prune, 1, 1, 1, 10), 0, 0.15, 0.19),
      at(cyl(0.05, 0.05, 0.06, C.or, 0.01, 12), 0, 0.37, 0),
    );
    this.bell.add(bake(b));
    this.bell.position.y = 1.54;
    this.rock.add(bake(g), this.bell);
    this.body.add(this.rock);
    this.addFace(
      { r: 0.175, gap: 0.215, skin: C.platre, R: 0.6, mw: 0.17, my: -0.29, mz: 0.05, cz: 0.05, brow: C.prune },
      0.99,
      0.575,
      this.rock,
    );
  }
  /** Bouscule le culbuto. */
  push(v: number) {
    this.roll.v += v;
  }
  override tick(dt: number) {
    super.tick(dt);
    const v0 = this.roll.v,
      a = this.roll.tick(dt);
    this.ding.v += (v0 - this.roll.v) * 0.9 + this.sq.v * 0.03;
    this.bell.rotation.z = clamp(this.ding.tick(dt), -1, 1);
    // il roule sur sa base ronde : le point de contact suit
    this.rock.position.set(
      -Math.sin(a) * 0 - a * Grelot.R + Math.sin(a) * Grelot.R,
      Grelot.R - Math.cos(a) * Grelot.R,
      0,
    );
    this.rock.rotation.z = a;
  }
}

/* ---------- les gens ---------- */
export interface PegSpec {
  skin?: string;
  /** Vêtement : pagne court, robe longue. */ robe?: string | null;
  kilt?: string;
  wig?: string | null;
  long?: boolean;
  band?: string | null;
  beard?: boolean;
  belly?: number;
}
export class Peg extends Toy {
  arms: Group[] = [];
  head = group();
  nod = new Spring(0, 150, 10);
  shake = new Spring(0, 150, 7);
  /** Bras gauche et droit : levée de côté, puis vers l'avant. */ a = [
    new Spring(0.18, 140, 11),
    new Spring(0.18, 140, 11),
    new Spring(0, 140, 11),
    new Spring(0, 140, 11),
  ];
  constructor(o: PegSpec = {}) {
    super();
    const skin = o.skin ?? C.peau,
      wig = o.wig === undefined ? C.prune : o.wig,
      k = o.belly ?? 0,
      g = group(
        at(ball(0.12, skin, 1, 0.55, 1.5, 12), -0.15, 0.06, 0.06),
        at(ball(0.12, skin, 1, 0.55, 1.5, 12), 0.15, 0.06, 0.06),
      );
    if (o.robe)
      g.add(
        turn(
          [
            [0, 0.05],
            [0.32, 0.05],
            [0.33, 0.12],
            [0.27, 0.5],
            [0.25, 0.8],
            [0.24, 1.0],
          ],
          o.robe,
          26,
        ),
      );
    else
      g.add(
        turn(
          [
            [0, 0.08],
            [0.34, 0.08],
            [0.35, 0.16],
            [0.28 + k, 0.62],
            [0.27 + k, 0.68],
            [0, 0.69],
          ],
          o.kilt ?? C.platre,
          26,
          false,
        ),
      );
    if (!o.robe) g.add(at(box(0.1, 0.36, 0.05, C.blanc, 0.02), 0, 0.42, 0.31 + k * 0.5, -0.13));
    g.add(
      turn(
        [
          [0.2, 0.6],
          [0.27 + k, 0.72],
          [0.3 + k * 0.4, 0.98],
          [0.25, 1.12],
          [0.1, 1.2],
          [0.09, 1.3],
        ],
        o.robe
          ? [
              [0.6, o.robe],
              [0.98, skin],
            ]
          : skin,
        26,
      ),
    );
    if (o.band !== null)
      g.add(
        turn(
          [
            [0.12, 1.2],
            [0.27, 1.12],
            [0.31, 1.03],
            [0.27, 1.02],
          ],
          [
            [1.02, o.band ?? C.turquoise],
            [1.09, C.corail],
            [1.13, C.soleil],
          ],
          26,
          false,
        ),
      );
    this.body.add(bake(g), at(this.head, 0, 1.3, 0));
    const h = group(
      at(ball(0.31, skin, 1, 1.02, 0.97), 0, 0.17, 0),
      at(ball(0.07, skin, 0.6, 1, 1, 10), -0.31, 0.15, 0),
      at(ball(0.07, skin, 0.6, 1, 1, 10), 0.31, 0.15, 0),
    );
    if (wig) {
      const low = o.long ? -0.3 : -0.06,
        w = turn(
          [
            [0.345, 0.29],
            [0.35, 0.38],
            [0.24, 0.5],
            [0, 0.54],
          ],
          wig,
          28,
        );
      h.add(at(grow(w, 1, 1, 1), 0, 0, -0.02));
      for (const s of [-1, 1])
        h.add(at(box(0.13, 0.36 - low, 0.36, wig, 0.05), s * 0.31, 0.14 + low / 2 + 0.05, -0.07));
      h.add(at(box(0.6, 0.36 - low, 0.16, wig, 0.07), 0, 0.14 + low / 2 + 0.05, -0.28));
    }
    if (o.beard)
      h.add(
        at(
          turn(
            [
              [0.05, -0.36],
              [0.07, -0.34],
              [0.045, -0.1],
            ],
            C.prune,
            10,
            false,
          ),
          0,
          0.03,
          0.25,
          0.18,
        ),
      );
    this.head.add(bake(h));
    this.addFace(
      { r: 0.094, gap: 0.128, skin, R: 0.31, mw: 0.1, my: -0.15, brow: wig ?? C.acajou, kohl: true, cheeks: null },
      0.2,
      0.3,
      this.head,
    );
    for (const s of [-1, 1]) {
      const arm = group(at(pill(0.068, 0.34, skin, 10), 0, -0.2, 0), at(ball(0.092, skin, 1, 1, 1, 12), 0, -0.45, 0));
      if (o.band !== null) arm.add(at(cyl(0.085, 0.085, 0.07, o.band ?? C.turquoise, 0.01, 14), 0, -0.36, 0));
      const A = at(group(bake(arm)), s * 0.3, 1.06, 0);
      A.rotation.order = 'XZY';
      this.arms.push(A);
      this.body.add(A);
    }
  }
  /** Bras : 0 le long du corps, 1,6 à l'horizontale, 3 en l'air. */
  reach(l: number, r = l, fl = 0, fr = fl) {
    [l, r, fl, fr].forEach((x, i) => (this.a[i]!.to = x));
    return this;
  }
  /** Point de la main, pour tenir un objet. */
  hold(o: Object3D, side: 0 | 1 = 1) {
    this.arms[side]!.add(o);
    return o;
  }
  cheer() {
    this.feel('rire').reach(2.8 + Math.random() * 0.3);
    this.squash(3 + Math.random() * 2);
  }
  no() {
    this.shake.v = 9;
    this.feel('beurk');
  }
  feel(m: Mood, now = false) {
    super.feel(m, now);
    return this;
  }
  override tick(dt: number) {
    super.tick(dt);
    const [l, r, fl, fr] = this.a.map((s) => s.tick(dt)) as [number, number, number, number];
    this.arms[0]!.rotation.set(-fl, 0, -l);
    this.arms[1]!.rotation.set(-fr, 0, r);
    this.head.rotation.set(this.nod.tick(dt), this.shake.tick(dt), 0);
  }
}

/* ---------- les bêtes ---------- */
/** Hippopotame de faïence bleue, avec des lotus peints sur les flancs. */
export class Hippo extends Toy {
  head = group();
  jaw = new Spring(0, 200, 14);
  private low: Object3D;
  constructor() {
    super();
    const skin = C.turquoise,
      g = group(at(ball(0.95, [C.turquoise, '#38cfc0'], 1, 0.86, 1.22, 30), 0, 0.98, -0.1));
    for (const [x, z] of [
      [-0.5, 0.55],
      [0.5, 0.55],
      [-0.5, -0.75],
      [0.5, -0.75],
    ] as const)
      g.add(at(cyl(0.27, 0.3, 0.5, skin, 0.06, 18), x, 0, z));
    g.add(at(ball(0.09, skin), 0, 1.15, -1.28));
    const lotus = (n: number) => {
      const q = group();
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.42;
        q.add(
          at(
            grow(ball(0.2, i % 2 ? C.lapis : C.prune, 1, 1, 1, 10), 0.36, 1, 0.16),
            Math.sin(a) * 0.2,
            Math.cos(a) * 0.2,
            0,
            0,
            0,
            -a,
          ),
        );
      }
      q.add(at(box(0.035, 0.42, 0.03, C.prune, 0.01), 0, -0.22, 0));
      return q;
    };
    for (const s of [-1, 1])
      g.add(
        at(grow(lotus(5), 1.15), s * 0.94, 1.06, -0.2, 0, (s * Math.PI) / 2, 0),
        at(grow(lotus(3), 0.8), s * 0.72, 1.5, 0.3, -0.5, (s * Math.PI) / 2.6, 0),
      );
    g.add(at(grow(lotus(5), 1), 0, 1.77, -0.25, -1.45, 0, 0));
    const h = group(
      at(ball(0.58, skin, 1.02, 0.95, 0.95, 26), 0, 0, 0),
      at(ball(0.5, ['#2cc4b6', '#4ad8c8'], 1.24, 0.72, 0.86, 26), 0, -0.14, 0.46),
    );
    for (const s of [-1, 1])
      h.add(
        at(ball(0.075, C.prune, 1, 0.8, 0.5, 12), s * 0.24, 0.05, 0.88),
        at(ball(0.13, skin, 1, 1.1, 0.6, 12), s * 0.42, 0.5, -0.1),
        at(ball(0.07, C.rose, 1, 1.1, 0.4, 10), s * 0.42, 0.5, -0.02),
      );
    const low = group(at(ball(0.44, C.turquoise, 1.2, 0.36, 0.86, 22), 0, 0, 0.42));
    for (const s of [-1, 1]) low.add(at(box(0.1, 0.14, 0.1, C.platre, 0.03), s * 0.3, 0.14, 0.68));
    this.low = bake(low);
    this.low.position.set(0, -0.42, 0);
    this.head.add(bake(h), this.low);
    this.body.add(bake(g), at(this.head, 0, 1.24, 1.0));
    this.addFace(
      { r: 0.13, gap: 0.26, skin, R: 0.56, mw: 0.001, my: -0.4, brow: C.prune, cheeks: null },
      0.34,
      0.42,
      this.head,
    );
  }
  override tick(dt: number) {
    super.tick(dt);
    const j = this.jaw.tick(dt);
    this.low.rotation.x = j * 0.7;
    this.head.rotation.x = -j * 0.42;
  }
}
/** Oie du Nil : elle se pose où il ne faut pas. */
export class Goose extends Toy {
  head = group();
  wings: Object3D[] = [];
  flap = 0;
  open = new Spring(0, 260, 14);
  private beak: Object3D;
  constructor() {
    super();
    const g = group(
      at(
        turn(
          [
            [0, -0.62],
            [0.2, -0.52],
            [0.36, -0.2],
            [0.37, 0.12],
            [0.24, 0.42],
            [0, 0.6],
          ],
          C.platre,
          24,
        ),
        0,
        0.62,
        0.02,
        Math.PI / 2 + 0.12,
      ),
      at(
        cut(
          [
            [-0.16, 0],
            [0, 0.42],
            [0.16, 0],
          ],
          0.08,
          C.prune,
          C.prune,
          0.02,
        ),
        0,
        0.68,
        -0.5,
        -Math.PI / 2 - 0.35,
      ),
      rope(
        [
          [0, 0.72, 0.42],
          [0, 0.98, 0.6],
          [0, 1.28, 0.55],
          [0, 1.44, 0.62],
        ],
        0.125,
        C.ocre,
        12,
      ),
      at(ball(0.28, C.ocre, 1, 1, 0.8, 16), 0, 0.72, 0.4),
    );
    for (const s of [-1, 1])
      g.add(
        at(cyl(0.035, 0.035, 0.32, C.corail, 0.005, 8), s * 0.15, 0.02, 0.02),
        at(ball(0.12, C.corail, 1, 0.22, 1.4, 12), s * 0.15, 0.03, 0.09),
      );
    const h = group(
      at(ball(0.2, C.platre, 0.95, 1, 1.08, 20), 0, 0, 0),
      at(ball(0.13, C.ocre, 0.4, 1, 1.1, 12), -0.16, 0.03, 0.04),
      at(ball(0.13, C.ocre, 0.4, 1, 1.1, 12), 0.16, 0.03, 0.04),
      at(ball(0.1, C.corail, 0.95, 0.5, 2.0, 14), 0, 0.0, 0.29),
    );
    this.beak = at(ball(0.085, C.brique, 0.95, 0.4, 1.9, 12), 0, -0.055, 0.26);
    this.head.add(bake(h), this.beak);
    this.body.add(bake(g), at(this.head, 0, 1.5, 0.64));
    this.addFace(
      { r: 0.062, gap: 0.115, skin: C.ocre, R: 0.2, mw: 0.001, brow: C.prune, cheeks: null },
      0.07,
      0.17,
      this.head,
    );
    for (const s of [-1, 1]) {
      const w = group(
        at(ball(0.34, C.ocre, 0.24, 0.62, 1.15, 18), s * 0.05, -0.06, -0.12),
        at(ball(0.26, C.turquoise, 0.3, 0.45, 1.05, 16), s * 0.07, -0.16, -0.2),
        at(ball(0.2, C.prune, 0.34, 0.36, 1.2, 14), s * 0.07, -0.22, -0.36),
      );
      const W = at(group(bake(w)), s * 0.3, 0.86, 0.02);
      this.wings.push(W);
      this.body.add(W);
    }
  }
  honk() {
    this.open.v = 16;
    this.sq.v += 3;
  }
  private t = 0;
  override tick(dt: number) {
    super.tick(dt);
    this.t += dt;
    const o = this.open.tick(dt);
    this.beak.rotation.x = clamp(o, 0, 0.8);
    this.head.rotation.x = -clamp(o, 0, 1) * 0.35;
    const w = this.flap * (0.7 + Math.sin(this.t * 22) * 0.9);
    this.wings[0]!.rotation.z = -w;
    this.wings[1]!.rotation.z = w;
  }
}
/** Babouin gardien du marché. */
export class Baboon extends Toy {
  arms: Group[] = [];
  reachS = new Spring(0, 160, 12);
  constructor() {
    super();
    const fur = '#8fa39a',
      fur2 = '#b9c9b8',
      sk = C.pivoine,
      g = group(
        at(ball(0.5, fur, 1, 1.12, 0.92, 24), 0, 0.62, 0),
        at(ball(0.36, fur2, 0.95, 1.12, 0.62, 18), 0, 0.62, 0.33),
        at(ball(0.2, C.corail, 1, 0.8, 0.6, 14), 0, 0.3, -0.42),
      );
    for (const s of [-1, 1])
      g.add(
        at(ball(0.24, fur, 0.85, 0.85, 1.25, 16), s * 0.34, 0.24, 0.18),
        at(ball(0.13, C.prune, 1, 0.5, 1.5, 12), s * 0.34, 0.07, 0.42),
      );
    g.add(
      rope(
        [
          [0, 0.3, -0.45],
          [0, 0.35, -0.85],
          [0.1, 0.8, -0.95],
          [0.05, 1.15, -0.8],
        ],
        0.05,
        fur,
        8,
      ),
      at(ball(0.09, fur, 1, 1, 1, 10), 0.05, 1.18, -0.78),
    );
    g.add(
      at(grow(ball(0.47, fur, 1.12, 0.92, 0.72, 24), 1), 0, 1.24, -0.12),
      at(cyl(0.32, 0.34, 0.1, C.soleil, 0.03, 22), 0, 0.98, 0.02),
    );
    g.add(
      at(ball(0.31, sk, 1, 1.05, 0.8, 20), 0, 1.28, 0.14),
      at(ball(0.2, sk, 0.95, 0.85, 1.25, 18), 0, 1.13, 0.4),
      at(ball(0.05, C.prune, 1.7, 0.8, 0.6, 10), 0, 1.22, 0.63),
    );
    for (const s of [-1, 1]) g.add(at(ball(0.09, sk, 0.5, 1, 0.8, 10), s * 0.46, 1.3, 0.02));
    this.body.add(bake(g));
    this.addFace(
      { r: 0.085, gap: 0.115, skin: sk, R: 0.32, mw: 0.12, my: -0.31, mz: 0.23, brow: fur, cheeks: null },
      1.4,
      0.36,
    );
    for (const s of [-1, 1]) {
      const A = at(
        group(
          bake(group(at(pill(0.09, 0.42, fur, 10), 0, -0.26, 0), at(ball(0.12, C.prune, 1, 1, 1, 12), 0, -0.55, 0))),
        ),
        s * 0.42,
        0.92,
        0.05,
      );
      this.arms.push(A);
      this.body.add(A);
    }
  }
  override tick(dt: number) {
    super.tick(dt);
    const r = this.reachS.tick(dt);
    this.arms[0]!.rotation.set(-r * 1.5 - 0.25, 0, -0.12);
    this.arms[1]!.rotation.set(-r * 1.5 - 0.25, 0, 0.12);
  }
}
/** Poussin de caille : le son « ou ». */
export class Chick extends Toy {
  legs: Object3D[] = [];
  run = 0;
  private t = Math.random() * 9;
  constructor() {
    super();
    const g = group(
      at(
        turn(
          [
            [0, -0.42],
            [0.2, -0.36],
            [0.33, -0.12],
            [0.33, 0.12],
            [0.2, 0.34],
            [0, 0.42],
          ],
          [C.sable, C.soleil],
          22,
        ),
        0,
        0.56,
        0,
        0,
        0,
        Math.PI / 2 + 0.35,
      ),
      at(ball(0.25, C.soleil, 1, 1, 1, 20), 0.36, 0.95, 0),
      at(
        turn(
          [
            [0, 0.26],
            [0.03, 0.2],
            [0.085, 0],
          ],
          C.corail,
          12,
          false,
        ),
        0.58,
        0.94,
        0,
        0,
        0,
        -Math.PI / 2,
      ),
      at(ball(0.2, C.ocre, 1.15, 0.7, 0.3, 14), -0.06, 0.6, 0.27, 0, 0, 0.35),
      at(ball(0.2, C.ocre, 1.15, 0.7, 0.3, 14), -0.06, 0.6, -0.27, 0, 0, 0.35),
      at(ball(0.11, C.ocre, 1.3, 0.6, 0.7, 12), -0.42, 0.44, 0, 0, 0, 0.5),
    );
    for (const s of [-1, 1])
      g.add(
        at(ball(0.052, C.prune, 1, 1.15, 0.5, 12), 0.44, 1.0, s * 0.205),
        at(ball(0.018, C.blanc, 1, 1, 1, 8), 0.455, 1.02, s * 0.23),
      );
    this.body.add(bake(g));
    for (const s of [-1, 1]) {
      const l = at(
        group(
          bake(
            group(
              at(cyl(0.028, 0.028, 0.3, C.corail, 0.005, 8), 0, -0.28, 0),
              at(box(0.2, 0.04, 0.12, C.corail, 0.015), 0.05, -0.27, 0),
            ),
          ),
        ),
        0.02,
        0.3,
        s * 0.12,
      );
      this.legs.push(l);
      this.body.add(l);
    }
  }
  override tick(dt: number) {
    this.t += dt * 26 * this.run;
    this.legs[0]!.rotation.z = Math.sin(this.t) * 0.9 * this.run;
    this.legs[1]!.rotation.z = -Math.sin(this.t) * 0.9 * this.run;
    this.body.position.y = Math.abs(Math.sin(this.t)) * 0.07 * this.run;
    super.tick(dt);
  }
}
/** Vipère à cornes : le son « f ». Le corps ondule vraiment. */
export class Viper extends Toy {
  constructor() {
    super();
    const p: [number, number, number][] = [
        [-1.0, 0.1, 0],
        [-0.72, 0.12, 0.1],
        [-0.42, 0.1, -0.12],
        [-0.1, 0.12, 0.12],
        [0.22, 0.12, -0.06],
        [0.46, 0.22, 0],
        [0.62, 0.46, 0],
        [0.78, 0.62, 0],
      ],
      g = group(
        rope(p, 0.105, C.ocre, 12),
        at(ball(0.105, C.ocre, 1.8, 0.8, 0.8, 12), -1.02, 0.09, 0),
        at(ball(0.18, C.ocre, 1.45, 0.86, 1.05, 18), 0.92, 0.66, 0),
      );
    for (let i = 0; i < 7; i++)
      g.add(at(ball(0.065, C.brique, 1.4, 0.5, 1, 8), -0.88 + i * 0.2, 0.2, (i % 2 ? 1 : -1) * 0.02));
    for (const s of [-1, 1])
      g.add(
        at(
          turn(
            [
              [0.045, 0],
              [0.02, 0.16],
              [0, 0.22],
            ],
            C.platre,
            8,
            false,
          ),
          0.88,
          0.78,
          s * 0.1,
          s * 0.25,
          0,
          0.2,
        ),
        at(ball(0.045, C.prune, 1, 1.1, 0.6, 10), 1.0, 0.71, s * 0.15),
        at(ball(0.016, C.blanc, 1, 1, 1, 6), 1.015, 0.725, s * 0.18),
      );
    g.add(at(box(0.2, 0.02, 0.03, C.corail, 0.005), 1.24, 0.6, 0));
    this.body.add(bake(g));
  }
}
/** Le tamis, ou ce que l'on croit être un tamis : le son « kh ». */
export class Sieve extends Toy {
  constructor() {
    super();
    const g = group(
      at(cyl(0.5, 0.5, 0.2, C.bois, 0.04, 34), 0, 0.5, -0.1, Math.PI / 2),
      at(cyl(0.42, 0.42, 0.24, C.sable, 0.02, 30), 0, 0.5, -0.12, Math.PI / 2),
    );
    for (let i = -2; i <= 2; i++) {
      const w = Math.sqrt(0.42 ** 2 - (i * 0.14) ** 2) * 2;
      g.add(
        at(box(w, 0.055, 0.05, C.acajou, 0.015), 0, 0.5 + i * 0.14, 0.125),
        at(box(w, 0.055, 0.05, C.acajou, 0.015), 0, 0.5 + i * 0.14, -0.125),
      );
    }
    this.body.add(bake(g));
  }
}
/** Un soleil de bois, au bout d'une ficelle. */
export class Sun extends Toy {
  private rays: Object3D;
  constructor() {
    super();
    const s: Pt[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2,
        r = i % 2 ? 0.86 : 1.16;
      s.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    this.rays = cut(s, 0.12, C.or, C.ocre);
    this.body.add(this.rays, at(cyl(0.78, 0.78, 0.2, C.soleil, 0.06, 36), 0, 0, 0.02, Math.PI / 2));
    this.addFace(
      { r: 0.13, gap: 0.25, skin: C.soleil, R: 60, mw: 0.2, my: -0.3, brow: null, cheeks: C.ocre },
      0.08,
      0.24,
    );
  }
  override tick(dt: number) {
    super.tick(dt);
    this.rays.rotation.z += dt * 0.16;
  }
}
export const ease = easeInOut;
/** Crocodile : couché de tout son long, il ouvre la gueule dès que quelque chose coule. Il regarde vers la gauche. */
export class Croc extends Toy {
  jaw = new Spring(0, 160, 10);
  belly = new Spring(0, 120, 9);
  private top = group();
  private gut: Object3D;
  constructor() {
    super();
    const g1 = '#57a84a',
      g2 = '#3f8a45',
      g = group(
        at(
          turn(
            [
              [0, 0],
              [0.16, 0.2],
              [0.3, 0.7],
              [0.4, 1.2],
            ],
            g1,
            18,
          ),
          2.55,
          0.32,
          0,
          0,
          0,
          Math.PI / 2,
        ),
        at(ball(0.42, g1, 1.5, 0.72, 1, 20), 0.85, 0.36, 0),
        at(ball(0.4, C.menthe, 1.35, 0.5, 0.94, 18), 0.85, 0.22, 0),
      );
    for (let i = 0; i < 8; i++)
      for (const s of [-1, 1])
        g.add(
          at(
            ball(0.1 - Math.abs(i - 2) * 0.008, g2, 1, 0.9, 0.55, 8),
            0.3 + i * 0.27,
            0.62 - Math.max(0, i - 3) * 0.055,
            s * 0.12,
          ),
        );
    for (const x of [0.4, 1.35])
      for (const s of [-1, 1])
        g.add(
          at(ball(0.16, g1, 1.3, 0.7, 1.3, 12), x, 0.12, s * 0.45),
          at(ball(0.1, g2, 1.4, 0.5, 1, 10), x - 0.14, 0.06, s * 0.58),
        );
    this.gut = ball(0.4, C.menthe, 1.35, 0.8, 1.1, 20);
    at(this.gut, 0.8, 0.34, 0);
    const jaw = (c: string, up: boolean) => {
      const q = group(
        at(ball(0.3, c, 1.5, 0.42, 1, 18), -0.32, 0, 0),
        at(ball(0.24, c, 1.6, 0.42, 1, 16), -0.82, up ? 0.02 : 0, 0),
        at(ball(0.27, C.corail, 1.7, 0.1, 0.8, 14), -0.55, up ? -0.09 : 0.09, 0),
      );
      for (let i = 0; i < 5; i++)
        for (const s of [-1, 1])
          q.add(
            at(
              cyl(0.042, 0.004, 0.13, C.blanc, 0.002, 6),
              -0.4 - i * 0.16,
              up ? -0.06 : 0.06,
              s * (0.24 - i * 0.012),
              up ? Math.PI : 0,
            ),
          );
      return bake(q);
    };
    this.top.add(jaw(g1, true));
    for (const s of [-1, 1])
      this.top.add(
        at(ball(0.045, g2, 1, 1, 1, 8), -1.14, 0.1, s * 0.08),
        at(ball(0.15, g1, 1, 1, 1, 12), -0.05, 0.16, s * 0.17),
      );
    this.body.add(bake(g), this.gut, at(group(jaw(C.pousse, false)), 0.16, 0.24, 0), at(this.top, 0.16, 0.36, 0));
    this.addFace({ r: 0.1, gap: 0.17, skin: g1, R: 60, mw: 0.001, brow: null, cheeks: null }, 0.24, 0.1, this.top);
    this.face.root.position.x = -0.05;
    this.face.root.rotation.x = -0.55;
  }
  override tick(dt: number) {
    super.tick(dt);
    this.top.rotation.z = -clamp(this.jaw.tick(dt), 0, 1.1);
    const b = Math.max(0, this.belly.tick(dt));
    this.gut.scale.set(1 + b * 0.35, 1 + b * 0.9, 1 + b * 0.75);
  }
}
