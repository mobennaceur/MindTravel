/* Les découvertes : une petite scène par idée. Elle se joue une fois toute seule, puis le doigt prend la suite. C'est aussi le musée. */
import { type Material, Mesh, MeshLambertMaterial, type Vector3 } from 'three';
import { Spring } from '../../core/flow.ts';
import { clamp, damp, easeBack, easeOut } from '../../core/math.ts';
import { card } from '../../game/play.ts';
import { lang } from '../../game/state.ts';
import { Theatre, type View } from '../../game/theatre.ts';
import { sfx, tone } from '../../sound/audio.ts';
import { Baboon, Chick, Grelot, Hippo, Peg, Sieve, type Toy, Viper } from '../../toy/cast.ts';
import { at, bake, ball, box, cut, cyl, group, grow, type Pt } from '../../toy/forms.ts';
import { C, stone } from '../../toy/paint.ts';
import { cloud, palm, pyramid, Rock, stand, star, V, wedge } from '../../toy/props.ts';
import { ble, Pousses } from './nil.ts';
import { cartouche } from './signes.ts';

const DAY = ['#1fb0c4', '#8fdcc9', '#ffe08f', '#ffb877'],
  DUSK = ['#2f1d63', '#7a3f98', '#f0688a', '#ffb070'],
  TOMB = ['#2a1a4e', '#4a2c74', '#8a4a86', '#d9788a'];
const SCENES: Record<string, { sky: string[]; view: View }> = {
  levier: { sky: DAY, view: { x: 0.1, y: 2.3, w: 10, h: 6.2, low: 0.35 } },
  signes: { sky: TOMB, view: { x: 0, y: 3.15, w: 9.9, h: 7, low: 0.4 } },
  nil: { sky: DAY, view: { x: 0, y: 2.7, w: 10.2, h: 6.6, low: 0.35 } },
  marche: { sky: ['#e0528a', '#ff8f7a', '#ffd08a', '#ffe7b0'], view: { x: 0, y: 3, w: 9.9, h: 7, low: 0.4 } },
  pyramide: { sky: DUSK, view: { x: 0.1, y: 4.45, w: 9.7, h: 9.6, low: 0.4 } },
  boite: { sky: TOMB, view: { x: 0, y: 2.9, w: 10.4, h: 6.8, low: 0.4 } },
};

export class Vitrine extends Theatre {
  private act: (dt: number, t: number) => void = () => {};
  constructor(id: string) {
    const s = SCENES[id] ?? SCENES.boite!;
    super(s.sky, { ...s.view });
    this.low = card.low;
    this.side = card.side;
    this.patience = 4.5;
    this.quick = 3;
    const go: Record<string, () => void> = {
      levier: () => this.levier(),
      signes: () => this.signes(),
      nil: () => this.nil(),
      marche: () => this.marche(),
      pyramide: () => this.pyramide(),
      boite: () => this.boite(),
    };
    (go[id] ?? go.boite!)();
  }
  protected override tick(dt: number) {
    if (card.low !== this.low || card.side !== this.side) {
      this.low = card.low;
      this.side = card.side;
      this.aim();
    }
    this.act(dt, this.flow.time);
  }
  private desert() {
    this.add(
      bake(
        group(
          at(pyramid(13, 7.4, '#ffcf7a', '#f2b257'), 5, -0.2, -5.6),
          at(pyramid(9, 5, '#ff9f6b', '#f0854f'), -4.8, -0.2, -5),
          at(palm(3.4, 8, 0.12), -6.4, 0, -2.4),
        ),
      ),
    );
    this.add(at(cloud(2.8, C.platre, 9), -3.2, 8.4, -4.6));
  }

  /* ---------- levier ---------- */
  /** Le même hippopotame, la même planche. Seule la pierre bouge. */
  private levier() {
    this.desert();
    this.add(stand());
    const L = 4.4,
      P = 1.05,
      XH = -3.2,
      XG = 3.85,
      K = 4,
      beam = this.add(
        bake(
          group(
            ...Array.from({ length: 12 }, (_, i) =>
              at(box((L * 2) / 12, 0.2, 0.9, i % 2 ? C.cuir : '#c17a45', 0), -L + (i + 0.5) * ((L * 2) / 12), 0, 0),
            ),
            at(box(0.22, 0.25, 0.96, C.soleil, 0.02), -L + 0.2, 0, 0),
            at(box(0.22, 0.25, 0.96, C.soleil, 0.02), L - 0.2, 0, 0),
          ),
        ),
      ),
      rock = this.add(wedge(P - 0.1)),
      A = this.add(group()),
      B = this.add(group()),
      hippo = this.add(new Hippo(), A),
      g = this.add(new Grelot(), B);
    hippo.root.scale.setScalar(0.95);
    hippo.turn.set(0.35);
    hippo.feel('dodo', true);
    g.feel('oh', true);
    let f = 1.2,
      to = f,
      th = 0.16,
      w = 0,
      high = false;
    const slam = (left: boolean, v: number) => {
      if (v < 0.35) return;
      sfx('boum', { v: Math.min(0.6, v * 0.3) });
      this.shake(v * 3);
      this.fx.dust(left ? XH - 0.8 : XG, 0.1, 0.8, 5, 0.2);
      hippo.squash(left ? -4 : 5);
      g.squash(left ? 6 : -4);
      g.push(left ? 3 : -2);
      if (high === !left) return;
      high = !left;
      if (high) {
        hippo.feel('oh');
        hippo.jaw.v = 12;
        sfx('hippo', { v: 0.55, r: 1.15 });
        g.feel('rire');
        sfx('tinte', { v: 0.6 });
        this.fx.shine(XH, 3.4, 1, 8);
      } else {
        hippo.feel('malin');
        g.feel('peur');
        sfx('ouh', { v: 0.35, r: 1.2 });
      }
    };
    this.act = (dt) => {
      f = damp(f, to, 11, dt);
      const a = f - XH,
        b = XG - f,
        hi = Math.asin(Math.min(0.5, (P - 0.12) / (f + L))),
        lo = -Math.asin(Math.min(0.5, (P - 0.12) / (L - f)));
      w += (((K * a - b) * 17) / (K * a * a + b * b)) * Math.cos(th) * dt;
      th += w * dt;
      if (th > hi || th < lo) {
        slam(th > hi, Math.abs(w));
        th = clamp(th, lo, hi);
        w *= -0.2;
      }
      const c = Math.cos(th),
        s = Math.sin(th);
      rock.position.x = f;
      beam.position.set(f - f * c, P - f * s, 0);
      beam.rotation.z = th;
      for (const [o, x] of [
        [A, XH],
        [B, XG],
      ] as const) {
        o.position.set(f + (x - f) * c - 0.1 * s, P + (x - f) * s + 0.1 * c, 0);
        o.rotation.z = th;
      }
    };
    this.grabs.push({
      at: () => V(f, 0.6, 0.7),
      r: 1.1,
      down: () => sfx('toc', { v: 0.4 }),
      move: (p) => {
        const n = clamp(p.x, -2.55, 3);
        if (Math.abs(n - to) > 0.25) sfx('glisse', { v: 0.16 });
        to = n;
      },
    });
    this.poke([hippo, g]);
    void this.flow.wait(1.5).then(() => {
      if (this.held) return;
      sfx('glisse', { v: 0.4 });
      to = -2.55;
      this.demo = () => this.gesture([() => V(f, 0.5, 0.8), () => V(f < 0 ? 1.4 : -2.5, 0.5, 0.8)], 1);
    });
  }
  /** Toucher quelqu'un le fait réagir. */
  private poke(l: Toy[], y = 1) {
    for (const t of l)
      this.grabs.push({
        at: () => t.root.getWorldPosition(V(0)).add(V(0, y, 0)),
        r: 0.9,
        down: () => {
          t.squash(6);
          if (t instanceof Grelot) {
            t.push(4);
            sfx('tinte', { v: 0.6 });
          } else if (t instanceof Hippo) {
            t.jaw.v = 14;
            sfx('hippo', { v: 0.5 });
          } else sfx('pop', { v: 0.4 });
        },
      });
  }

  /* ---------- signes ---------- */
  /** Le jouet entre dans le mur et devient son : kh, ou, f, ou. */
  private signes() {
    const wall = group(at(box(15, 11, 0.5, '#6b4fa8', 0.05), 0, 4.4, -1.75));
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 6; i++)
        if ((i * 5 + j * 3) % 4 < 2)
          wall.add(
            at(
              box(2.1, 0.9, 0.08, (i + j) % 3 ? '#7458b0' : '#5f4599', 0.05),
              -6.2 + i * 2.5 + (j % 2 ? 0.6 : -0.6),
              0.5 + j * 1.4,
              -1.5,
            ),
          );
    this.add(bake(wall, stone));
    this.add(stand({ top: C.lilas, front: '#4a2c74', frieze: [C.turquoise, C.corail, C.soleil] }));
    this.sun.color.set('#ffdca8');
    this.hemi.color.set('#c9b0ff');
    const Y = 4.55,
      S = 0.86,
      ring = grow(cartouche(), S);
    this.add(bake(at(ring, 0, Y, -1.25)));
    const kinds = [
        { id: 'kh', t: new Sieve(), k: 1.5, mid: 0.5, turn: 0 },
        { id: 'ou', t: new Chick(), k: 1.28, mid: 0.6, turn: Math.PI },
        { id: 'f', t: new Viper(), k: 0.72, mid: 0.42, turn: Math.PI },
        { id: 'ou', t: new Chick(), k: 1.28, mid: 0.6, turn: Math.PI },
      ] as const,
      busy = [false, false, false, false],
      say = (id: string) => (id === 'ou' && lang.value === 'en' ? 'U' : id.toUpperCase()),
      X = (i: number) => (i - 1.5) * 1.95 * S;
    const go = async (i: number, stay = 1.3) => {
      if (busy[i]) return;
      busy[i] = true;
      const q = kinds[i]!,
        r = q.t.root,
        a = r.position.clone(),
        b = V(X(i), Y - q.mid * q.k, -0.98),
        s0 = 1.15,
        fly = (from: Vector3, to: Vector3, k0: number, k1: number, z0: number, z1: number, h: number) =>
          this.flow.tween(
            0.34,
            (k) => {
              r.position.lerpVectors(from, to, k).y += Math.sin(k * Math.PI) * h;
              const s = k0 + (k1 - k0) * k;
              r.scale.set(s, s, s * (z0 + (z1 - z0) * k));
            },
            (t) => t,
          );
      sfx('hop', { v: 0.4, r: 1 + i * 0.06 });
      await fly(a, b, s0, q.k, 1, 0.12, 0.9);
      sfx('clac', { v: 0.4 });
      sfx(q.id, { v: 0.85 });
      this.fx.shine(b.x, Y, -0.6, 8, 0.15);
      this.bubble(say(q.id), () => V(b.x, Y + 1.25, 0), stay * 0.8, 'son');
      await this.flow.wait(stay);
      await fly(b, a, q.k, s0, 0.12, 1, 0.5);
      q.t.squash(-5);
      sfx('toc', { v: 0.25 });
      busy[i] = false;
    };
    kinds.forEach((q, i) => {
      this.add(q.t).put((i - 1.5) * 2.25, 0, 1);
      q.t.root.scale.setScalar(1.15);
      q.t.turn.set(q.turn);
      this.grabs.push({ at: () => q.t.root.position.clone().add(V(0, 0.6, 0)), r: 1.05, down: () => void go(i) });
    });
    void this.flow.wait(1.3).then(async () => {
      for (let i = 0; i < 4; i++) {
        void go(i, 2.6 - i * 0.5);
        await this.flow.wait(0.62);
      }
      await this.flow.wait(0.55);
      this.bubble(lang.value === 'fr' ? 'KHOUFOU !' : 'KHUFU!', () => V(0, Y + 2.1, 0), 1.5, 'gros');
      sfx('tableau', { v: 0.6 });
      this.demo = () => this.gesture([() => kinds[1].t.root.position.clone().add(V(0, 0.6, 0.6))]);
    });
  }

  /* ---------- le Nil ---------- */
  /** On monte l'eau, on la redescend : elle laisse la terre noire, et tout pousse. */
  private nil() {
    this.desert();
    this.add(stand({ front: C.turquoise, frieze: [C.lapis, C.corail, C.soleil] }));
    const D = 3.2,
      FLAT = 2,
      plan: Pt[] = [
        [-5.3, 0],
        [5.3, 0],
        [5.3, 3.15],
        [3.55, 3.15],
        [2.95, FLAT],
        [-0.95, FLAT],
        [-1.75, 0.45],
        [-5.3, 0.45],
      ];
    this.add(at(cut(plan, D, '#dd9a52', '#f3c074', 0.05), 0, 0, 0)).material = stone;
    const lines = group();
    for (let i = 0; i < 9; i++)
      lines.add(
        at(
          box(0.7 + (i % 3) * 0.5, 0.06, 0.03, '#c9843f', 0),
          -0.6 + ((i * 1.7) % 5.2),
          0.35 + (i % 4) * 0.4,
          D / 2 + 0.01,
        ),
      );
    this.add(bake(lines));
    const wave = (c: string, e: string, p: number) =>
        cut(
          [
            [-5.25, -4],
            ...Array.from({ length: 43 }, (_, i) => [-5.25 + i * 0.25, Math.sin(i * 0.72 + p) * 0.09] as Pt),
            [5.25, -4],
          ],
          0.2,
          c,
          e,
          0.02,
        ),
      sea = this.add(group()),
      W = [
        [C.turquoise, C.lagon, 1.15],
        [C.azur, C.blanc, 0],
        [C.lapis, C.azur, -1.15],
      ].map(([c, e, z], i) => {
        const m = at(wave(c as string, e as string, i * 2), 0, 0, z as number);
        m.castShadow = false;
        sea.add(m);
        return m;
      }),
      silt = this.add(at(box(3.98, 1, D - 0.12, [C.limon, '#6f4a55'], 0.06), 1.0, FLAT, 0)),
      soil = this.add(at(group(), 0, FLAT, 0)),
      corn = new Pousses(ble(), 40),
      hippo = this.add(new Hippo()),
      man = this.add(new Peg({ beard: true })),
      house = this.add(
        at(
          bake(
            group(
              at(box(1.05, 0.95, 1.1, C.platre, 0.06), 0, 0.47, 0),
              at(box(0.34, 0.55, 0.06, C.corail, 0.02), 0.1, 0.28, 0.55),
              at(box(1.15, 0.12, 1.2, C.lapis, 0.04), 0, 0.98, 0),
            ),
          ),
          4.75,
          3.13,
          -0.5,
        ),
      );
    void house;
    soil.add(corn.im);
    hippo.root.scale.setScalar(0.78);
    hippo.turn.set(0.3);
    man.put(3.95, 3.13, 0.55).feel('triste', true);
    man.root.scale.setScalar(0.92);
    const spots = Array.from({ length: 27 }, (_, i) =>
      corn.add(-0.62 + (i % 9) * 0.41, 0.95 - Math.floor(i / 9) * 0.95, 1.35)!,
    );
    spots.forEach((p) => (p.s.set(0.001), (p.s.to = 0.001)));
    const lvl = new Spring(1.3, 26, 8.6);
    let mud = 0,
      grown = 0,
      wet = false;
    this.act = (dt, t) => {
      const y = lvl.tick(dt),
        now = y > FLAT + 0.12;
      sea.position.y = y;
      W.forEach((m, i) => (m.position.x = Math.sin(t * (1.1 + i * 0.2) + i * 2) * 0.12));
      hippo.root.position.set(-3.45 + Math.sin(t * 0.6) * 0.3, y - 0.98 + Math.sin(t * 1.7) * 0.06, 0.55);
      if (now !== wet) {
        wet = now;
        sfx('plouf', { v: 0.45, r: now ? 0.8 : 1.1 });
        if (now) {
          man.feel('oh');
          man.squash(5);
          hippo.feel('joie');
        }
      }
      if (now) {
        mud = Math.min(1, mud + dt * 1.5);
        grown = 0;
      } else if (mud > 0.6 && y < FLAT - 0.15 && grown < 1) {
        const n = Math.floor(grown * spots.length);
        grown = Math.min(1, grown + dt * 0.75);
        if (Math.floor(grown * spots.length) > n) tone(62 + (n % 9) * 2, 0.13, 'kalimba');
        if (grown === 1) {
          man.cheer();
          sfx('youpi', { v: 0.45 });
          this.fx.party(1, 4.2, 1.6, 26);
          void this.flow.wait(1.8).then(() => man.feel('joie').reach(0.2));
        }
      }
      spots.forEach((p, i) => (p.s.to = grown * spots.length > i ? 1.35 : 0.001));
      silt.scale.y = Math.max(0.01, mud * 0.24);
      silt.position.y = FLAT + mud * 0.09;
      soil.position.y = FLAT + mud * 0.18;
      corn.tick(dt, t);
    };
    const pull = (p: Vector3) => (lvl.to = clamp(p.y, 1.2, 2.82));
    this.free = { down: pull, move: pull };
    void this.flow.wait(1.2).then(async () => {
      if (this.held) return;
      lvl.to = 2.75;
      await this.flow.wait(1.9);
      if (!this.held) lvl.to = 1.3;
      this.demo = async () => {
        const p = this.gesture([V(-3, 1.3, 1.4), V(-3, 2.9, 1.4), V(-3, 1.2, 1.4)], 2);
        await p;
      };
    });
  }

  /* ---------- le marché ---------- */
  /** Un mur de tombe : la pierre prend des couleurs, le babouin serre la jambe, puis tout redevient pierre. */
  private marche() {
    this.add(stand({ front: C.brique, frieze: [C.soleil, C.turquoise, C.platre] }));
    const slab = group(
      at(box(9.3, 5.7, 0.6, [C.pierre, C.calcaire], 0.1), 0, 2.95, -0.9),
      at(box(9.3, 0.3, 0.75, C.pierre, 0.06), 0, 0.5, -0.86),
      at(box(9.7, 0.45, 0.9, C.pierre, 0.08), 0, 5.85, -0.86),
    );
    for (const [x, y, r, l] of [
      [-3.9, 4.9, 0.5, 1],
      [-3.5, 4.55, -0.4, 0.7],
      [3.6, 1.2, 0.9, 0.9],
      [3.95, 1.6, -0.2, 0.6],
    ] as const)
      slab.add(at(box(0.045, l, 0.03, '#b8945f', 0), x, y, -0.6, 0, 0, r));
    this.add(bake(slab, stone));
    const G = this.add(at(group(), 0.2, 0.66, -0.6)),
      thief = this.add(new Peg({ skin: C.peau2, wig: null, kilt: C.platre, band: null }), G),
      b = this.add(new Baboon(), G),
      guard = this.add(new Peg({ skin: C.peau, band: C.turquoise }), G),
      stick = at(bake(group(at(cyl(0.04, 0.05, 1.7, C.acajou, 0.01, 8), 0, -0.9, 0))), 0, -0.45, 0.02, Math.PI * 0.9),
      rock = new MeshLambertMaterial({ color: '#ecd3a0' }),
      parts: [Mesh, Material][] = [];
    guard.hold(stick, 1);
    thief.put(-1.75, 0, 0).turn.set(0.5);
    b.put(-0.15, 0, 0).turn.set(-1.15);
    guard.put(2.35, 0, 0).turn.set(-0.6);
    thief.root.scale.setScalar(2.1);
    b.root.scale.setScalar(2);
    guard.root.scale.setScalar(2.2);
    const pose = () => {
      thief.feel('peur', true).reach(1.3, 2.5, 0.4, 0);
      thief.lean.set(0.16);
      b.feel('fache', true);
      b.reachS.set(1);
      guard.feel('calme', true).reach(0.25, 1.1, 0.4, 0.9);
    };
    pose();
    [thief, b, guard].forEach((o) => {
      for (let i = 0; i < 90; i++) o.tick(1 / 60);
      o.root.traverse((m) => m instanceof Mesh && parts.push([m, m.material as Material]));
    });
    const D = 0.13;
    let out = 0,
      busy = false;
    const dress = (on: boolean) => parts.forEach(([m, k]) => ((m.material = on ? k : rock), (m.castShadow = on)));
    const depth = (k: number) => {
      G.scale.z = D + (1 - D) * k;
      G.position.z = -0.6 + 1.5 * k;
    };
    dress(false);
    depth(0);
    const live = async () => {
      if (busy) return;
      busy = true;
      sfx('tombe', { v: 0.4 });
      this.fx.burst('puff', 16, 0, 3, 0.4, { v: 4.5, up: 0.5, s: 0.3, c: [C.calcaire, C.platre], life: 0.7, r: 2.6 });
      dress(true);
      sfx('babouin', { v: 0.8 });
      await this.flow.tween(0.35, (k) => depth(k), easeBack);
      out = 1;
      guard.reach(0.3, 2.7, 0, 0.6);
      guard.feel('rire');
      this.bubble(lang.value === 'fr' ? 'Aïe !' : 'Ow!', () => V(-1.7, 6.6, 1), 1.4, 'gros');
      for (let k = 0; k < 6; k++) {
        thief.lean.v = k % 2 ? 2.6 : -2.6;
        thief.squash(3);
        b.lean.v = k % 2 ? -2 : 2;
        b.squash(2);
        if (k % 2 === 0) sfx('aie', { v: 0.4, r: 0.9 + k * 0.05 });
        await this.flow.wait(0.27);
      }
      await this.flow.wait(0.9);
      pose();
      sfx('clac', { v: 0.6 });
      await this.flow.tween(0.22, (k) => depth(1 - k), easeOut);
      sfx('boum', { v: 0.35 });
      this.shake(4);
      dress(false);
      this.fx.burst('puff', 10, 0, 3, 0.4, { v: 3.5, up: 0.3, s: 0.24, c: [C.calcaire], life: 0.6, r: 2.6 });
      out = 0;
      busy = false;
    };
    void out;
    this.free = { down: () => void live() };
    void this.flow.wait(1.3).then(() => {
      void live();
      this.demo = () => (busy ? Promise.resolve() : this.gesture([V(-0.2, 2.6, 1)]));
    });
  }

  /* ---------- la pyramide ---------- */
  /** Dix pierres, dix parts égales. Cinq font un cinquième de la hauteur ; la dernière fait toute la moitié du haut. */
  private pyramide() {
    this.add(
      bake(
        group(
          at(pyramid(9, 5.2, '#b0508f', '#96407c'), -6.8, -0.3, -6),
          at(pyramid(11, 7, '#d8607c', '#c24f6d'), 7.4, -0.3, -6.6),
        ),
      ),
    );
    this.add(stand({ front: C.lapis, frieze: [C.turquoise, C.corail, C.soleil] }));
    const W = 7.4,
      H = 5,
      N = 25,
      X0 = -0.45,
      rows = Array.from({ length: N }, (_, i) => {
        const w = W * (1 - (i + 0.4) / N);
        return this.add(at(box(w, H / N, w * 0.55, i % 2 ? '#ffd994' : '#f3bf6f', 0.03), X0, 0, 0));
      });
    rows.forEach((r) => (r.material = stone));
    const line = group();
    for (let i = 0; i < 12; i++)
      for (const s of [-1, 1]) {
        const a = (i + 0.2) / 12,
          len = Math.hypot(W / 2, H) / 12;
        line.add(
          at(
            cyl(0.04, 0.04, len * 0.58, C.platre, 0.01, 6),
            s * (W / 2) * (1 - a),
            a * H,
            0,
            0,
            0,
            s * Math.atan2(W / 2, H),
          ),
        );
      }
    const L = this.add(at(bake(line), X0, 0, 0));
    L.castShadow = false;
    // une mire de géomètre : cinq morceaux égaux
    const pole = Array.from({ length: 5 }, (_, i) =>
      this.add(
        at(
          bake(group(at(cyl(0.13, 0.13, H / 5 - 0.03, i % 2 ? C.platre : C.corail, 0.02, 16), 0, 0, 0))),
          4.1,
          (i * H) / 5,
          0.6,
        ),
      ),
    );
    this.add(at(ball(0.2, C.soleil), 4.1, H + 0.12, 0.6));
    const blocs = Array.from({ length: 10 }, (_, i) => {
      const r = this.add(new Rock(1.05, 0.88)),
        s = this.add(at(cyl(0.02, 0.02, 9, C.sable, 0.003, 6), 0, 0, 0));
      return { r, s, x: ((i % 5) - 2) * 1.75, y: H + (i < 5 ? 1.0 : 2.75), on: true, drop: new Spring(0, 60, 8) };
    });
    blocs.forEach((b) => b.r.feel('dodo', true));
    let n = 0,
      busy = false;
    const top = (k: number) => 1 - Math.cbrt(1 - k / 10),
      lvl = new Spring(0, 90, 11);
    this.act = (dt, t) => {
      const h = clamp(lvl.tick(dt), 0, 1.06) * H;
      rows.forEach((r, i) => {
        const y = (i * H) / N,
          k = clamp((h - y) / (H / N), 0, 1);
        r.visible = k > 0.02;
        r.scale.y = Math.max(0.02, k);
        r.position.y = y + (k * H) / N / 2;
      });
      blocs.forEach((b, i) => {
        if (!b.on) return;
        const a = Math.sin(t * 1.3 + i * 1.7) * 0.05,
          y = b.y + b.drop.tick(dt);
        b.r.root.position.set(b.x + a, y, 0.2);
        b.r.root.rotation.z = -a;
        b.s.position.set(b.x, y + 0.86, 0.2);
        b.s.rotation.z = -a * 0.2;
      });
      const p = 1 + (n === 5 ? Math.abs(Math.sin(t * 4)) * 0.45 : 0);
      pole[0]!.scale.set(p, 1, p);
    };
    const reset = async () => {
      busy = true;
      sfx('fuse', { v: 0.4, r: 1.2 });
      n = 0;
      lvl.to = 0;
      for (const b of blocs) {
        b.on = b.r.root.visible = b.s.visible = true;
        b.drop.set(7);
        b.drop.to = 0;
        b.r.feel('dodo', true);
        await this.flow.wait(0.04);
      }
      await this.flow.wait(0.4);
      busy = false;
    };
    const fall = async (b = blocs.find((q) => q.on)) => {
      if (!b || !b.on) return;
      b.on = false;
      const k = ++n,
        y0 = b.r.root.position.y,
        x0 = b.x,
        y1 = lvl.to * H;
      b.r.feel('oh');
      sfx('clac', { v: 0.3, r: 1.4 });
      b.s.visible = false;
      await this.flow.tween(
        0.34,
        (q) => b.r.root.position.set(x0 + (X0 - x0) * q * 0.7, y0 + (y1 - y0) * q * q, 0.2),
        (t) => t,
      );
      b.r.root.visible = false;
      this.fx.dust(b.r.root.position.x, y1 + 0.2, 1.4, 7, 0.24, [C.calcaire, C.platre]);
      this.shake(k === 10 ? 9 : 3);
      sfx(k === 10 ? 'boing' : 'boum', { v: k === 10 ? 0.7 : 0.4 });
      tone(62 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 19][k - 1]!, 0.35);
      lvl.to = top(n);
      if (n === 5) {
        await this.flow.wait(0.35);
        sfx('etoile', { v: 0.5 });
        this.fx.shine(4.1, 0.5, 1.2, 9, 0.18);
      }
      if (n === 10) {
        await this.flow.wait(0.35);
        sfx('tableau', { v: 0.7 });
        this.fx.party(X0, H, 1.5, 50);
        this.fx.shine(X0, H, 1, 14, 0.22);
      }
    };
    this.free = {
      down: (p) => {
        if (busy) return;
        if (n >= 10) return void reset();
        void fall(blocs.find((b) => b.on && Math.hypot(b.x - p.x, b.y + 0.45 - p.y) < 0.95));
      },
    };
    void this.flow.wait(1.5).then(async () => {
      busy = true;
      while (n < 5) {
        void fall();
        await this.flow.wait(0.42);
      }
      busy = false;
      this.demo = () => {
        const b = blocs.find((q) => q.on);
        return this.gesture([b ? V(b.x, b.y + 0.4, 0.8) : V(X0, 2, 0.8)]);
      };
    });
  }

  /* ---------- les maquettes ---------- */
  /** D'où viennent tous ces jouets : une barque de bois peint et ses rameurs, comme on en posait dans les tombes. */
  private boite() {
    this.sun.color.set('#ffdca8');
    this.hemi.color.set('#c9b0ff');
    this.add(stand({ top: C.lilas, front: '#4a2c74', frieze: [C.soleil, C.corail, C.turquoise] }));
    const wall = group(at(box(15, 11, 0.5, '#5f4599', 0.05), 0, 4.4, -3.2));
    for (let i = 0; i < 9; i++)
      wall.add(at(grow(star(0.2, i % 2 ? C.lagon : C.soleil, 0.06), 1), -5 + i * 1.25, 7.2 + (i % 2) * 0.6, -2.9));
    this.add(bake(wall, stone));
    const boat = this.add(at(group(), 0, 0.55, 0)),
      hull = (z: number, d: number) =>
        at(
          cut(
            [
              [-4.75, 2.5],
              [-4.35, 1.35],
              [-3.2, 0.62],
              [0, 0.35],
              [3.2, 0.62],
              [4.35, 1.35],
              [4.85, 2.75],
              [4.45, 2.75],
              [3.75, 1.72],
              [2.6, 1.32],
              [0, 1.18],
              [-2.6, 1.32],
              [-3.75, 1.72],
              [-4.4, 2.5],
            ],
            d,
            C.malachite,
            C.bois,
            0.05,
          ),
          0,
          0,
          z,
        ),
      deck = group(
        hull(0.62, 0.22),
        hull(-0.62, 0.22),
        at(box(6.4, 0.16, 1.2, C.bois, 0.04), 0, 0.92, 0),
        at(box(0.34, 0.5, 1.5, C.soleil, 0.06), -4.6, 2.55, 0),
        at(ball(0.34, C.soleil, 0.7, 1.2, 1), 4.7, 2.95, 0),
      );
    for (let i = 0; i < 7; i++)
      deck.add(at(ball(0.13, i % 2 ? C.platre : C.soleil, 1, 1, 0.4, 12), -2.7 + i * 0.9, 0.86, 0.75));
    // la cabine et son auvent
    deck.add(
      at(cyl(0.07, 0.07, 2, C.corail, 0.01, 10), -2.95, 1, -0.45),
      at(cyl(0.07, 0.07, 2, C.corail, 0.01, 10), -1.45, 1, -0.45),
      at(box(2.1, 0.2, 1.3, C.platre, 0.08), -2.2, 3.05, -0.1),
      at(box(2.14, 0.08, 1.34, C.corail, 0.03), -2.2, 2.97, -0.1),
    );
    boat.add(bake(deck));
    const master = this.add(new Peg({ robe: C.platre, long: true, skin: C.peau, band: C.lapis }), boat),
      g = this.add(new Grelot(), boat),
      crew = [0, 1, 2, 3].map((i) =>
        this.add(new Peg({ skin: i % 2 ? C.peau2 : C.peau3, wig: C.prune, band: null, kilt: C.platre }), boat),
      );
    master.put(-2.2, 0.98, -0.05).feel('joie', true);
    master.root.scale.setScalar(1.05);
    const lotus = group(at(cyl(0.03, 0.03, 0.5, C.malachite, 0.01, 6), 0, -0.5, 0));
    for (let i = 0; i < 5; i++)
      lotus.add(
        at(ball(0.13, i % 2 ? C.pivoine : C.platre, 0.5, 1.3, 0.4, 8), (i - 2) * 0.07, 0.05, 0, 0, 0, -(i - 2) * 0.35),
      );
    master.hold(at(bake(lotus), 0, -0.55, 0.1, Math.PI), 1);
    master.reach(0.2, -0.25, 0, 2.05);
    g.put(3.55, 1.25, 0).feel('joie', true);
    g.root.scale.setScalar(0.82);
    const oars = crew.map((p, i) => {
      p.put(-0.75 + i * 0.98, 0.98, 0.12).turn.set(0.35);
      p.root.scale.setScalar(0.98);
      p.reach(0.35, 0.35, 1.2);
      const o = this.add(
        group(
          bake(
            group(
              at(cyl(0.045, 0.045, 2.5, C.acajou, 0.01, 8), 0, -1.7, 0),
              at(ball(0.2, C.corail, 0.9, 2.1, 0.3, 14), 0, -1.75, 0),
            ),
          ),
        ),
        boat,
      );
      at(o, -0.6 + i * 0.98, 1.95, 0.72, -0.16);
      return o;
    });
    const sea = [
      [C.turquoise, C.lagon, 1.75, 0.95],
      [C.lapis, C.azur, 1.25, 1.25],
      [C.lapis, C.azur, -1.3, 1.6],
    ].map(([c, e, z, y], j) => {
      const m = this.add(
        at(
          cut(
            [
              [-7.5, -1.6],
              ...Array.from({ length: 61 }, (_, i) => [-7.5 + i * 0.25, Math.sin(i * 0.63 + j * 2) * 0.12] as Pt),
              [7.5, -1.6],
            ],
            0.16,
            c as string,
            e as string,
            0.02,
          ),
          0,
          y as number,
          z as number,
        ),
      );
      m.castShadow = false;
      return m;
    });
    let pace = 1,
      ph = 0,
      last = 0;
    this.act = (dt, t) => {
      pace = damp(pace, 1, 0.5, dt);
      ph += dt * 2.6 * pace;
      const s = Math.sin(ph);
      oars.forEach((o) => (o.rotation.z = s * 0.42));
      crew.forEach((p) => {
        p.lean.to = -s * 0.13;
        p.reach(0.35, 0.35, 1.2 + s * 0.35);
      });
      const beat = Math.floor(ph / Math.PI);
      if (beat !== last) {
        last = beat;
        if (beat % 2 === 0) {
          sfx('plouf', { v: 0.14 * pace, r: 1.3 });
          oars.forEach((_o, i) =>
            this.fx.burst('drop', pace > 1.4 ? 3 : 1, -0.9 + i * 0.98, 1.0, 1.4, {
              v: 1.4,
              up: 3,
              s: 0.09,
              c: [C.azur, C.lagon],
              life: 0.6,
            }),
          );
        }
      }
      boat.position.y = 0.55 + Math.sin(t * 1.5) * 0.1;
      boat.rotation.z = Math.sin(t * 1.1) * 0.025;
      boat.position.x = damp(boat.position.x, (pace - 1) * 0.35, 3, dt);
      sea.forEach((m, j) => (m.position.x = -((ph * (0.32 - j * 0.06)) % 2.493)));
    };
    this.free = {
      down: () => {
        pace = Math.min(3.4, pace + 0.8);
        g.push(-4);
        g.squash(5);
        g.feel('rire');
        crew.forEach((p) => p.feel('effort'));
        tone(62 + [0, 1, 4, 5, 7, 8, 10, 12][Math.floor(Math.random() * 8)]!, 0.5);
        sfx('tinte', { v: 0.4 });
        void this.flow.wait(1.6).then(() => {
          g.feel('joie');
          crew.forEach((p) => p.feel('joie'));
        });
      },
    };
    this.demo = () => this.gesture([V(1, 2.4, 1.4)]);
  }
}
