/* Niveau 1 : le bloc impossible.
   Un levier obéit à deux longueurs. Près du bloc, la pierre d'appui rend fort mais lève peu ; loin du bloc, elle envoie haut mais demande un gros poids.
   Le joueur découvre la première moitié en poussant, la seconde avec un hippopotame. */
import { type Group, type Mesh, type Object3D, Vector3 } from 'three';
import { Spring } from '../../core/flow.ts';
import { clamp, damp, easeOut, lerp, smooth } from '../../core/math.ts';
import { Level, type LevelStart } from '../../game/level.ts';
import { cmd, tools } from '../../game/play.ts';
import { loop, sfx, tone } from '../../sound/audio.ts';
import { Goose, Grelot, Hippo, Peg, Sun, type Toy } from '../../toy/cast.ts';
import { at, bake, box, cyl, group, rope } from '../../toy/forms.ts';
import { C, stone } from '../../toy/paint.ts';
import { cloud, ghost, hill, palm, pyramid, Rock, stand, Tip, V, wedge } from '../../toy/props.ts';

const L = 5.7,
  TIPX = -1.4,
  HF = 0.85,
  PL = 0.35,
  TH = 0.2,
  TOWER = -3.75,
  BLOCKX = -1.6,
  PLINTH = 0.9,
  BH = 1.9,
  /** Le plus près possible du bloc, puis hors de la planche. */ NEAR = 1.12,
  FAR = 6.05;

export class Levier extends Level {
  readonly id = 'levier';
  readonly of = 3;
  grelot = new Grelot();
  hippo = new Hippo();
  goose = new Goose();
  crew = [new Peg({ beard: true }), new Peg({ skin: C.peau3, band: C.corail, belly: 0.05 })];
  tower: Rock[] = [];
  block: Toy | null = null;
  stone: Object3D;
  beam: Mesh;
  /** Distance de la pierre au bout glissé sous le bloc. */ dx = FAR;
  private dxTo = FAR;
  /** Appui du doigt, de 0 à 1, et ce que la planche en fait. */ private press = 0;
  private bend = new Spring(0, 520, 9);
  private phi = 0;
  /** Hauteur déjà gagnée : planches glissées sous le bloc et sous la pierre. */ private base = 0;
  private lift = 0;
  private piles: Group = group();
  private planks = 0;
  private weight = 0.75;
  private busy = true;
  private rider: Toy | null = null;
  private aloft = false;
  private strain = 0;
  private creak: ReturnType<typeof loop> | null = null;
  private slide: ReturnType<typeof loop> | null = null;
  private fails = 0;
  private seesaw = false;
  private solved: (() => void) | null = null;
  private need = PLINTH;
  private slot: Object3D;
  private board: Object3D;
  private sunny = new Sun();
  private rel: Float32Array;

  constructor(o: LevelStart) {
    super(['#1fb0c4', '#8fdcc9', '#ffe08f', '#ffb877'], { x: 0.28, y: 2.9, w: 10.6, h: 9.7 }, o);
    this.tune = 'chantier';
    const back = group();
    back.add(
      at(pyramid(15, 8.6, '#ffcf7a', '#f2b257'), 5.4, -0.2, -5.6),
      at(pyramid(9.5, 5.4, '#ff9f6b', '#f0854f'), -4.6, -0.2, -5),
      at(
        hill(
          [
            [-18, -1.4],
            [-11, 0.9],
            [-5, 0.5],
            [1, 1.25],
            [7, 0.55],
            [13, 1.2],
            [19, -1.4],
          ],
          C.dune,
        ),
        0,
        0,
        -4.2,
      ),
      at(palm(3.6, 8, 0.14), 6.4, 0, -3),
      at(palm(2.7, 7, -0.16), -6.7, 0, -2.6),
      at(palm(2.2, 7, 0.1), -7.6, 0, -1.4),
    );
    this.add(bake(back));
    this.add(stand());
    this.add(at(cloud(3.2, C.platre, 9), -3.6, 10.2, -4.4));
    this.add(at(cloud(2.3, C.menthe, 9), 3.2, 12, -4.8));
    this.add(this.sunny).put(3.4, 8.9, -4.9);
    this.sunny.feel('calme', true);
    this.add(bake(group(at(box(2.35, PLINTH, 2.2, [C.pierre, C.dune], 0.08), TOWER, PLINTH / 2, 0)), stone));
    // la pierre d'appui, avec une grosse prise corail pour qu'on ait envie de la saisir
    this.stone = this.add(wedge(HF));
    this.beam = this.add(box(L, TH, 0.78, C.cuir, 0.07));
    // la planche plie : on garde la forme de départ de chaque sommet
    this.beam.frustumCulled = false;
    this.beam.geometry = plank();
    this.rel = (this.beam.geometry.getAttribute('position').array as Float32Array).slice();
    this.add(this.piles);
    this.slot = this.add(ghost(2.0, BH));
    this.slot.position.set(TOWER, PLINTH, 1.1);
    this.add(this.grelot).put(1.2, 0, 0.6);
    this.crew.forEach((p, i) => this.add(p).put(0.5 + i * 1.3, 0, -2 - i * 0.3));
    this.board = this.add(diving());
    this.board.visible = false;
    this.add(this.hippo).put(20, 0, 0);
    this.add(this.goose).put(20, 0, 0);
    this.grabs.push(
      {
        at: () => V(this.stone.position.x, this.base + 0.4, 0.6),
        r: 1.25,
        on: () => !this.busy,
        down: (p) => {
          this.grip = this.stone.position.x - p.x;
          this.slide ??= loop('glisse', 0);
          sfx('toc', { v: 0.4 });
        },
        move: (p) => (this.dxTo = clamp(p.x + this.grip - TIPX, NEAR, this.seesaw ? L - 1 : FAR)),
        up: () => sfx('toc', { v: 0.3, r: 0.8 }),
      },
      {
        at: () => (this.rider ? this.rider.root.position.clone().add(V(0, 0.75, 0.5)) : V(99)),
        r: 1.2,
        on: () => !this.busy && !!this.rider && !this.seesaw,
        down: (p) => {
          this.grip = p.y;
          this.rider?.squash(-3);
          sfx('grelot', { v: 0.3 });
          this.creak ??= loop('craque', 0);
        },
        move: (p) => (this.press = clamp((this.grip - p.y) / Math.max(0.8, this.rest().y - this.base - 0.35))),
        up: () => this.letGo(),
      },
      {
        at: () => this.jumper.root.position.clone().add(V(0, 0.9, 1)),
        r: 1.5,
        on: () => !this.busy && this.seesaw,
        down: () => void this.dive(),
      },
    );
    this.pose(0);
  }
  private grip = 0;
  private jumper: Toy = this.hippo;

  /* ---------- la planche ---------- */
  /** Pente de la planche au repos : posée sur la pierre, un bout au ras du sol sous le bloc. */
  private slope() {
    const h = HF * smooth(L + 0.5, L - 0.55, this.dx);
    return Math.atan2(h, Math.min(this.dx, L - 0.3));
  }
  private along() {
    return Math.hypot(this.dx, HF);
  }
  private end(phi: number, s = L - 0.5) {
    const a = this.along(),
      f = this.flat();
    return f
      ? V(TIPX + s, this.base + TH)
      : V(TIPX + this.dx + Math.cos(phi) * (s - a), this.base + HF + Math.sin(phi) * (s - a) + TH);
  }
  private flat() {
    return this.dx > L + 0.4;
  }
  private rest() {
    return this.end(this.slope());
  }
  /** Levée maximale du bloc quand l'autre bout touche terre. */
  private reach() {
    const a = this.along();
    return (HF * L) / (L - a);
  }
  /** Force du bras de levier : longueur côté Grelot sur longueur côté bloc. */
  private power(dx = this.dx) {
    const a = Math.hypot(dx, HF);
    return dx > L + 0.4 ? 0 : Math.max(0, (L - a) / a);
  }
  /** La pierre est assez près du bloc : il ne reste qu'à appuyer. */
  private ready() {
    return this.power(this.dxTo) >= this.weight * 1.02;
  }
  private pose(dt: number) {
    const phi0 = this.slope(),
      a = this.along(),
      low = -Math.asin(clamp((HF - 0.06) / Math.max(0.9, L - a), 0, 0.95)),
      can = this.power() >= this.weight,
      q = this.busy && !this.seesaw ? 0 : this.press;
    if (!this.seesaw) {
      const to = this.flat() ? 0 : can ? lerp(phi0, low, q) : lerp(phi0, phi0 - 0.05, q);
      this.phi = dt ? damp(this.phi, to, this.held ? 22 : 9, dt) : to;
      this.bend.to = this.flat() ? 0 : can ? -0.1 * Math.min(1, q * 5) * Math.min(2, this.weight) : -0.95 * q;
    }
    const b = this.bend.tick(dt),
      p = this.beam.geometry.getAttribute('position'),
      R = this.rel,
      f = this.flat(),
      px = TIPX + this.dx,
      py = this.base + HF,
      phi = this.phi;
    this.beam.position.set(0, 0, 0);
    const ox = f ? TIPX : px,
      oy = f ? this.base + 0.02 : py,
      c = Math.cos(f ? 0 : phi),
      s = Math.sin(f ? 0 : phi);
    for (let i = 0; i < p.count; i++) {
      const x = R[i * 3]! + L / 2 - (f ? 0 : a),
        u = f ? 0 : x > 0 ? x / Math.max(1, L - a) : x / Math.max(1, a),
        y = R[i * 3 + 1]! + TH / 2 + b * u * u;
      p.setXYZ(i, ox + x * c - y * s, oy + x * s + y * c, R[i * 3 + 2]!);
    }
    p.needsUpdate = true;
    this.beam.geometry.computeVertexNormals();
    this.stone.position.set(px, this.base, 0);
    // le bout sous le bloc
    if (!this.seesaw) this.lift = f || !can ? 0 : clamp(HF - a * Math.sin(phi), 0, this.reach());
    const e = this.end(phi);
    if (this.rider && !this.aloft) {
      this.rider.root.position.set(e.x - Math.sin(phi) * 0.05, e.y + b, 0);
      this.rider.root.rotation.z = phi * 0.6;
    }
  }
  /** Relâché trop tôt ou trop lourd : la planche se détend et Grelot s'envole. */
  private letGo() {
    const can = this.power() >= this.weight,
      q = this.press;
    this.press = 0;
    if (!can && q > 0.45 && !this.flat()) void this.catapult();
    else if (can && !this.busy) void this.settle();
  }
  private async catapult() {
    if (this.aloft || !this.rider) return;
    const r = this.rider;
    this.aloft = true;
    this.busy = true;
    this.fails++;
    this.release();
    this.press = 0;
    this.creak?.set(0);
    this.bend.v = 9;
    sfx('boing', { v: 0.8 });
    this.block?.feel('malin');
    r.feel('peur');
    sfx('ouh', { v: 0.5, at: 0.05 });
    const x = r.root.position.x,
      y = r.root.position.y,
      H = 5.6;
    await this.flow.tween(
      1.25,
      (k) => {
        r.root.position.y = y + 4 * H * k * (1 - k);
        r.root.position.x = x + Math.sin(k * Math.PI) * 0.35;
        r.root.rotation.z = -k * Math.PI * 2;
      },
      (t) => t,
    );
    r.root.rotation.z = 0;
    r.squash(-9);
    this.bend.v = -6;
    this.grelot.push(3.4);
    this.shake(4);
    this.fx.dust(x, y, 0.8, 6);
    sfx('choc', { v: 0.6 });
    sfx('tinte', { v: 0.5 });
    if (this.block) sfx('rire', { v: 0.35, r: 0.72 });
    this.aloft = false;
    this.busy = false;
    await this.flow.wait(0.7);
    if (!this.busy) {
      this.block?.feel('dodo');
      r.feel('calme');
    }
    if (!this.ready()) this.say('l1_pres');
  }
  /** Le bloc repose sur ses planches ; la pierre monte à son tour, prête pour un nouveau coup. */
  private async settle() {
    if (this.planks * PL <= this.base + 0.01) return;
    this.busy = true;
    const from = this.base,
      to = this.planks * PL;
    if (to >= this.need - 0.05) {
      this.solved?.();
      return;
    }
    await this.flow.wait(0.16);
    const n = Math.round((to - from) / PL);
    for (let i = 0; i < n; i++) {
      void this.plank(TIPX + this.dx, from + i * PL, 1.5);
      sfx('planche', { v: 0.35, r: 1.1 + i * 0.05 });
      await this.flow.tween(0.09, (k) => (this.base = from + (i + k) * PL), easeOut);
    }
    this.busy = false;
  }
  /** Une planche glisse en place depuis le fond de la scène. */
  private async plank(x: number, y: number, w: number) {
    const b = box(w, PL - 0.03, 1.5, this.planks % 2 ? C.bois : C.sable, 0.05);
    this.piles.add(at(b, x, y + PL / 2, 0));
    await this.flow.tween(0.13, (k) => (b.position.z = -3.4 * (1 - k)), easeOut);
  }

  protected override tick(dt: number) {
    const old = this.dx;
    this.dx = damp(this.dx, this.dxTo, 20, dt);
    const v = Math.abs(this.dx - old) / Math.max(dt, 1e-3);
    this.slide?.set(clamp(v * 0.09, 0, 0.5), 0.8 + clamp(v * 0.05, 0, 0.5));
    this.pose(dt);
    if (this.seesaw) return;
    const pushing = this.press > 0.12 && !this.busy,
      can = this.power() >= this.weight;
    this.creak?.set(pushing ? 0.12 + (can ? 0.12 : 0.4) * this.press : 0, can ? 1 : 0.8 + this.press * 0.7);
    if (this.rider && pushing) this.rider.feel(can ? 'joie' : 'effort');
    // le bloc monte avec le bout de la planche, et les planches se glissent dessous dès qu'il y a la place
    const b = this.block;
    if (b && !this.busy) {
      const y = Math.max(this.planks * PL, this.base + this.lift);
      b.root.position.y = y;
      b.lean.to = 0;
      while ((this.planks + 1) * PL <= y + 0.02 && this.planks * PL < this.need - 0.05) {
        void this.plank(BLOCKX - 0.75, this.planks * PL, 0.62);
        void this.plank(BLOCKX + 0.75, this.planks * PL, 0.62);
        this.planks++;
        tone(62 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, this.planks - 1)]!, 0.4);
        sfx('planche', { v: 0.5, r: 0.9 + this.planks * 0.04 });
        b.squash(1.4);
        b.feel(this.planks > 1 ? 'oh' : 'calme');
      }
      if (!can && pushing) {
        b.root.position.x = BLOCKX + Math.sin(this.flow.time * 60) * 0.012 * this.press;
        if (this.press > 0.3 && b.face.mood === 'dodo') b.feel('malin');
      }
      if (this.planks * PL >= this.need - 0.05) this.solved?.();
    }
    if (!can && pushing && this.press > 0.9) {
      this.strain += dt;
      if (this.strain > 0.55) {
        this.strain = 0;
        void this.catapult();
      }
    } else this.strain = 0;
  }

  /* ---------- tableaux ---------- */
  private async sleeper(b: Rock) {
    this.block = b;
    this.add(b).put(BLOCKX, 0, 0).feel('dodo', true);
    this.planks = 0;
    this.base = 0;
    this.piles.clear();
    await this.fall(b.root, 12, 0.62);
    sfx('boum', { v: 0.8 });
    this.shake(9);
    b.squash(-5);
    this.fx.dust(BLOCKX, 0.1, 1.2, 12, 0.34);
    this.zzz(b);
  }
  /** Coupe le ronflement en cours. */ private snore = () => {};
  private zzz(b: Toy) {
    let t = 0.4;
    const stop = this.flow.every((dt) => {
      if (this.block !== b) return void stop();
      t -= dt;
      if (t > 0 || b.face.mood !== 'dodo') return;
      t = 3.1;
      sfx('ronfle', { v: 0.22 });
      this.snore = this.bubble('Zzz', () => b.root.position.clone().add(V(0.9, 2.3, 0.8)), 1.7);
    });
  }
  protected override async intro() {
    const g = this.grelot,
      b = new Rock(2.1);
    this.dx = this.dxTo = FAR;
    this.beam.visible = this.stone.visible = false;
    // de tout près : on voit les mines, puis la scène s'élargit quand la planche arrive
    Object.assign(this.view, { x: -0.1, y: 2.3, w: 7.2, h: 6.6 });
    this.aim();
    g.put(5.4, 0, 0.5).feel('joie', true);
    void this.sleeper(b);
    await this.flow.wait(0.5);
    // Grelot arrive tout content, fonce, et rebondit sur le bloc
    await g.walk(this.flow, 0.3, 5.2, 0.8, 0.5, 0, () => sfx('grelot', { v: 0.35 }));
    g.feel('effort');
    g.lean.to = 0.35;
    await this.flow.wait(0.28);
    sfx('hop', { v: 0.4 });
    await g.hop(this.flow, -0.02, 0.1, 0.25, 0.18);
    sfx('choc', { v: 0.8 });
    sfx('tinte', { v: 0.6 });
    this.shake(5);
    this.fx.shine(-0.7, 1, 1, 8);
    g.feel('oh');
    g.push(-7);
    g.lean.to = 0;
    b.feel('malin');
    this.snore();
    void this.flow.wait(1.2).then(() => this.block === b && b.feel('dodo'));
    await g.hop(this.flow, 1.9, 0, 1.1, 0.5);
    g.feel('triste');
    await this.flow.wait(0.5);
    await this.deliver();
  }
  /** La planche et la pierre tombent du ciel : à toi de jouer. */
  private async deliver() {
    const g = this.grelot;
    this.beam.visible = true;
    if (this.view.w < 10) void this.frame({ x: 0.28, y: 2.9, w: 10.6, h: 9.7 }, 0.9);
    let h = 9;
    const fly = this.flow.every(() => (this.beam.position.y = h));
    g.feel('oh');
    void g.hop(this.flow, 3.2, 0, 0.7, 0.4, 1.7);
    await this.flow.tween(
      0.42,
      (k) => (h = 9 * (1 - k)),
      (t) => t * t,
    );
    fly();
    this.beam.position.y = 0;
    sfx('planche', { v: 0.8 });
    sfx('clac', { v: 0.6 });
    this.fx.dust(1.4, 0.1, 0.8, 8);
    this.stone.visible = true;
    const s = this.stone;
    let y = 8;
    const drop = this.flow.every(() => (s.position.y = y));
    await this.flow.tween(
      0.36,
      (k) => (y = 8 * (1 - k)),
      (t) => t * t,
    );
    drop();
    sfx('choc', { v: 0.7 });
    this.fx.dust(TIPX + FAR, 0.1, 0.8, 6);
    await this.mount();
  }
  private async mount() {
    const g = this.grelot,
      e = this.end(this.slope());
    g.root.rotation.z = 0;
    sfx('hop', { v: 0.4 });
    await g.hop(this.flow, e.x, e.y, 1, 0.42, 0);
    sfx('grelot', { v: 0.5 });
    g.feel('calme');
    this.rider = g;
  }
  protected async tableau(i: number) {
    if (i < 2) await this.push(i);
    else await this.launch();
  }
  private async push(i: number) {
    this.weight = i ? 2.25 : 0.75;
    this.need = i ? PLINTH + BH : PLINTH;
    this.slot.visible = true;
    this.slot.position.y = this.need;
    if (i) {
      // on arrive ici directement en reprenant une partie
      if (!this.tower.length) this.stack(1);
      if (!this.rider) {
        this.dx = this.dxTo = 3.2;
        this.pose(0);
        await this.mount();
      }
      this.dxTo = 3.2;
      await this.sleeper(new Rock(2.1, BH, C.granite, '#b9604f'));
    }
    this.busy = false;
    this.fails = 0;
    const done = new Promise<void>((ok) => (this.solved = ok));
    this.say(i ? 'l1_appuie' : 'l1_glisse');
    // la main montre ce qui manque : la pierre plus près, ou le poids de Grelot. Le deuxième bloc laisse d'abord essayer pour rien.
    const pull = () => (i > 0 && !this.fails) || this.ready();
    this.demo = () =>
      pull()
        ? this.gesture(
            [() => this.rider!.root.position.clone().add(V(0, 0.8, 0.8)), () => V(this.end(0).x, this.base + 0.4, 0.8)],
            0.8,
          )
        : this.gesture([
            () => this.stone.position.clone().add(V(0, 0.4, 0.8)),
            () => V(TIPX + (i ? NEAR + 0.1 : 2.2), this.base + 0.4, 0.8),
          ]);
    const watch = this.flow.every(() => {
      if (!this.held && !this.busy && !this.aloft && pull()) this.say('l1_appuie');
    });
    await done;
    watch();
    this.solved = null;
    this.busy = true;
    this.release();
    await this.house(i);
  }
  /** Le bloc est à la bonne hauteur : un coup de tête, et il se range. */
  private async house(i: number) {
    const b = this.block as Rock,
      g = this.grelot,
      y = this.need;
    this.creak?.set(0);
    this.press = 0;
    b.root.position.y = Math.max(b.root.position.y, y);
    await this.flow.wait(0.12);
    this.rider = null;
    this.aloft = false;
    g.feel('malin');
    sfx('hop', { v: 0.5 });
    await g.hop(this.flow, BLOCKX + 2.1, y + 0.4, 1.6, 0.5, 0.2);
    b.feel('peur');
    sfx('hein', { v: 0.5, r: 0.7 });
    sfx('choc', { v: 0.8 });
    this.shake(5);
    g.push(-4);
    void g.hop(this.flow, 2.6, 0, 1.4, 0.6, 0.9).then(() => sfx('tinte', { v: 0.4 }));
    sfx('glisse', { v: 0.5, r: 1.3 });
    await this.flow.tween(
      0.36,
      (k) => b.put(lerp(BLOCKX, TOWER, k), b.root.position.y + (y - b.root.position.y) * k),
      (t) => t * t,
    );
    sfx('clac', { v: 0.9 });
    sfx('boum', { v: 0.45 });
    b.squash(-6);
    this.shake(8);
    this.slot.visible = false;
    this.fx.dust(TOWER, y + 0.1, 1.3, 10);
    this.tower.push(b);
    this.block = null;
    this.tower.forEach((r) => r.feel('rire'));
    g.feel('rire');
    this.crew.forEach((p) => p.cheer());
    sfx('youpi', { v: 0.5 });
    // les planches repartent d'où elles viennent
    const P = [...this.piles.children];
    P.forEach(
      (p, k) =>
        void this.flow.wait(0.25 + (P.length - k) * 0.03).then(() =>
          this.flow
            .tween(
              0.2,
              (q) => (p.position.z = -4 * q),
              (t) => t * t,
            )
            .then(() => p.removeFromParent()),
        ),
    );
    await this.bravo(TOWER, y + 1.4, 1.4);
    this.base = this.planks = 0;
    this.phi = this.slope();
    this.tower.forEach((r) => r.feel('calme'));
    this.crew.forEach((p) => p.feel('calme').reach(0.18));
    if (i < 1) {
      g.feel('calme');
      await this.mount();
    }
  }
  private stack(n: number) {
    for (let i = 0; i < n; i++) {
      const b = i ? new Rock(2.1, BH, C.granite, '#b9604f') : new Rock(2.1);
      this.tower.push(b);
      this.add(b).put(TOWER, PLINTH + i * BH, 0);
    }
    if (this.dx > 5) this.dx = this.dxTo = 3;
    this.grelot.put(2.6, 0, 0.9);
  }

  /* ---------- la catapulte ---------- */
  private async launch() {
    if (this.tower.length < 2) this.stack(2);
    const g = this.grelot,
      h = this.hippo;
    this.rider = null;
    this.slot.visible = false;
    void this.frame({ x: 0.1, y: 5.1, h: 14, w: 10.1 }, 1.2);
    this.board.visible = true;
    void this.rise(this.board, 11, 0.9);
    void g.hop(this.flow, 3.1, 0, 0.6, 0.4, -2.3);
    this.seesaw = true;
    this.phi = -this.slope() * 0 + this.tilt();
    this.dxTo = Math.max(this.dxTo, 1.6);
    await this.flow.wait(0.4);
    const t = new Tip();
    this.block = t;
    this.add(t);
    await this.perch(t, 9);
    h.put(8.2, 7.72, 0.2).turn.set(-1.2);
    h.feel('joie', true);
    await h.walk(this.flow, 3.75, 4, 0.9, 0.3, 7.72, () => {
      sfx('choc', { v: 0.35 });
      this.shake(2);
    });
    h.turn.to = -0.5;
    sfx('hippo', { v: 0.6 });
    h.jaw.v = 9;
    this.busy = false;
    this.say('l1_saute');
    this.aimAt = this.dxTo;
    this.demo = () =>
      this.tries && Math.abs(this.dxTo - this.aimAt) < 0.35
        ? this.gesture([() => this.stone.position.clone().add(V(0, 0.4, 0.8)), () => V(TIPX + 3.9, 0.4, 0.8)], 1)
        : this.gesture([() => h.root.position.clone().add(V(0, 1, 1.2))]);
    const watch = this.flow.every(() => {
      if (!this.held && !this.busy && this.tries && Math.abs(this.dxTo - this.aimAt) >= 0.35) this.say('l1_saute');
    });
    await new Promise<void>((ok) => (this.solved = ok));
    watch();
    this.solved = null;
  }
  private tries = 0;
  /** Place de la pierre au dernier saut manqué : il faut en changer avant de ressayer. */ private aimAt = 0;
  /** Planche penchée du côté du projectile, qui pèse dessus. */
  private tilt() {
    return Math.asin(clamp(HF / this.along(), 0, 0.9));
  }
  private seat() {
    const a = this.along(),
      s = 0.7;
    return V(TIPX + this.dx + Math.cos(this.phi) * (s - a), this.base + HF + Math.sin(this.phi) * (s - a) + TH);
  }
  private async perch(t: Toy, from: number) {
    this.phi = this.tilt();
    const stop = this.flow.every(() => {
        this.phi = this.busy ? this.phi : damp(this.phi, this.tilt(), 14, 1 / 60);
        const p = this.seat();
        t.put(p.x, p.y + off, 0.1);
        t.root.rotation.z = this.phi * 0.8;
      }),
      s = { v: from };
    let off = from;
    this.unperch = stop;
    await this.flow.tween(
      0.4,
      (k) => (off = s.v * (1 - k)),
      (q) => q * q,
    );
    off = 0;
    t.squash(-5);
    sfx('clac', { v: 0.6 });
    this.fx.dust(this.seat().x, 0.4, 0.8, 5);
  }
  private unperch: () => void = () => {};
  /** Hauteur atteinte : le poids qui tombe, sa distance à la pierre et celle du projectile décident de tout. */
  private apex(M: number, m: number, drop: number) {
    const a = this.along() - 0.7,
      b = L - 0.6 - this.along(),
      r = a / Math.max(0.3, b),
      v = (M * r) / (M + m * r * r);
    return drop * v * v;
  }
  protected mass = { up: 1, down: 6 };
  private async dive() {
    if (this.busy) return;
    this.busy = true;
    const again = this.demo;
    this.demo = null;
    this.say(null);
    this.release();
    const h = this.jumper,
      t = this.block!,
      home = h.root.position.clone(),
      e = this.end(this.phi, L - 0.6);
    this.tries++;
    h.feel('joie');
    h.sq.v = -5;
    sfx('hein', { v: 0.4, r: 0.6 });
    await this.flow.wait(0.2);
    h.feel('peur');
    sfx('tombe', { v: 0.35 });
    await this.flow.tween(
      0.66,
      (k) => {
        h.root.position.set(
          lerp(home.x, e.x, Math.min(1, k * 1.3)),
          home.y + 1.1 * 4 * k * (1 - k) * 0.6 + (e.y - home.y) * k * k,
          lerp(home.z, 0.1, k),
        );
        h.root.rotation.z = Math.sin(k * 3) * 0.25;
      },
      (q) => q,
    );
    h.root.rotation.z = 0;
    // l'impact
    const H = this.apex(this.mass.down, this.mass.up, Math.max(3, home.y - e.y)),
      from = this.phi,
      a = this.along(),
      low = -Math.asin(clamp((HF - 0.05) / Math.max(0.8, L - a), 0, 0.95));
    sfx('boum', { v: 1 });
    this.shake(12);
    h.squash(-8);
    this.fx.dust(e.x, 0.2, 1.4, 14, 0.4);
    this.bend.v = -8;
    await this.flow.tween(0.09, (k) => {
      this.phi = lerp(from, low, k);
      const q = this.end(this.phi, L - 0.6);
      h.root.position.set(q.x, q.y, 0.1);
    });
    this.unperch();
    h.feel('oh');
    await this.flight(t, H);
    if (this.solved || this.o.free) {
      await this.back(h, home);
      if (!this.flow.over) {
        await this.perch(t, 0.6);
        t.feel('calme');
        this.busy = false;
        if (!this.o.free) {
          this.aimAt = this.dxTo;
          this.demo = again;
          this.say(H < 2.2 ? 'l1_loin' : 'l1_encore');
        }
      }
    }
  }
  private async back(h: Toy, home: Vector3) {
    sfx('fuse', { v: 0.3 });
    h.feel('calme');
    await h.hop(this.flow, home.x, home.y, 2, 0.6, home.z);
    sfx('choc', { v: 0.4 });
    h.squash(-5);
  }
  /** Le projectile monte, puis retombe : sur la tour, contre elle, ou là d'où il vient. */
  private async flight(t: Toy, H: number) {
    const p = t.root.position,
      x0 = p.x,
      y0 = p.y,
      top = this.o.free ? -1 : PLINTH + 2 * BH,
      win = top > 0 && y0 + H > top + 0.35,
      g = 21,
      v = Math.sqrt(2 * g * H),
      drop = win ? Math.sqrt((2 * (y0 + H - top)) / g) : Math.sqrt((2 * H) / g),
      T = v / g + drop,
      hit = !win && top > 0 && H > 2.4,
      vx = win ? (TOWER - x0) / T : 0;
    t.feel(H > 1.5 ? 'peur' : 'oh');
    if (H > 1.5) {
      sfx('fuse', { v: 0.5 });
      sfx('ouh', { v: 0.4, r: 1.3, at: 0.1 });
    } else sfx('hein', { v: 0.4, r: 1.2 });
    await this.flow.tween(
      T,
      (k) => {
        const q = k * T;
        p.y = y0 + v * q - (g * q * q) / 2;
        p.x = x0 + vx * q + (hit ? -1.1 * Math.sin(Math.min(1, k * 2) * Math.PI * 0.5) * (k < 0.5 ? 1 : 2 - 2 * k) : 0);
        t.root.rotation.z = H > 1.5 ? k * Math.PI * 2 * (win ? 1 : Math.round(H / 4)) : Math.sin(k * 6) * 0.12;
        this.follow(p.y);
        if (hit && Math.abs(k - 0.5) < 0.02) sfx('choc', { v: 0.5 });
      },
      (q) => q,
    );
    t.root.rotation.z = 0;
    t.squash(-8);
    this.shake(7);
    this.fx.dust(p.x, p.y + 0.1, 1, 9);
    sfx('clac', { v: 0.8 });
    if (this.o.free) {
      this.record(H, (n) => (n * 0.5).toFixed(1).replace('.', ',') + ' m');
      return;
    }
    if (!win) {
      sfx('rate', { v: 0.4 });
      this.tower.forEach((b) => b.feel('rire'));
      t.feel('triste');
      await this.flow.wait(0.7);
      this.tower.forEach((b) => b.feel('calme'));
      return;
    }
    p.set(TOWER, top, 0);
    t.feel('rire');
    this.tower.forEach((b) => b.feel('rire'));
    this.hippo.feel('rire');
    this.grelot.feel('rire');
    this.crew.forEach((c) => c.cheer());
    this.block = null;
    this.unperch();
    const ok = this.solved!;
    this.solved = null;
    sfx('youpi', { v: 0.6 });
    await this.bravo(TOWER, top + 1, 1.6, true);
    ok();
  }
  /** La caméra suit ce qui monte trop haut. */
  protected follow(_y: number) {}
  protected override async finale() {
    const g = this.grelot;
    this.busy = true;
    for (let i = 0; i < 3; i++) {
      this.tower.forEach((b, k) => void this.flow.wait(k * 0.1).then(() => b.squash(4)));
      sfx('grelot', { v: 0.5 });
      this.crew.forEach((c) => c.cheer());
      this.hippo.squash(4);
      await g.hop(this.flow, 3.1 + (i % 2 ? -0.5 : 0.5), 0, 1.1, 0.42);
    }
    await this.flow.wait(0.3);
  }

  /* ---------- bac à sable : le concours de lancer ---------- */
  protected override async libre() {
    const jumpers: [string, Toy, number][] = [
        ['hippo', this.hippo, 6],
        ['homme', this.crew[0]!, 2],
        ['oie', this.goose, 0.7],
      ],
      ups: [string, () => Toy, number][] = [
        ['pointe', () => new Tip(), 1],
        ['grelot', () => new Grelot(), 0.7],
        ['bloc', () => new Rock(1.7, 1.4), 2.6],
      ];
    let j = 0,
      u = 0;
    this.view = { x: 0.1, y: 5.1, w: 10.1, h: 14 };
    this.aim();
    this.slot.visible = false;
    this.board.visible = true;
    this.seesaw = true;
    this.dx = this.dxTo = 3.2;
    this.grelot.put(20);
    this.drop(this.grelot);
    this.crew[1]!.put(-4.3, PLINTH, 0);
    const high = V(3.75, 7.72, 0.2),
      show = () =>
        (tools.value = [
          ...jumpers.map(([k], i) => ({ k: 'j' + i, icon: k, on: i === j })),
          ...ups.map(([k], i) => ({ k: 'u' + i, icon: k, on: i === u })),
        ]),
      choose = () => {
        this.jumper = jumpers[j]![1];
        this.mass = { down: jumpers[j]![2], up: ups[u]![2] };
        jumpers.forEach(([, t], i) => {
          t.root.position.copy(i === j ? high : V(1.2 + i * 1.3, 0, -2.4));
          t.turn.to = i === j ? -0.5 : -0.3;
          t.feel('calme');
        });
        show();
      },
      load = async () => {
        if (this.block) this.drop(this.block);
        this.unperch();
        this.block = this.add(ups[u]![1]());
        await this.perch(this.block, 7);
      };
    choose();
    this.busy = true;
    await load();
    this.busy = false;
    this.record(0, (n) => (n * 0.5).toFixed(1).replace('.', ',') + ' m');
    this.demo = () => this.gesture([() => this.jumper.root.position.clone().add(V(0, 0.9, 1.2))]);
    cmd.tool = (k) => {
      if (this.busy) return;
      sfx('tap');
      if (k[0] === 'j') j = +k[1]!;
      else u = +k[1]!;
      choose();
      this.busy = true;
      void (k[0] === 'u' ? load() : this.flow.wait(0.1)).then(() => (this.busy = false));
    };
    this.follow = (y) => {
      const e = Math.max(0, y - 9);
      this.view.y = 5.1 + e;
      this.aim();
    };
    await new Promise<void>(() => {});
  }
  override dispose() {
    this.creak?.stop();
    this.slide?.stop();
    super.dispose();
  }
}

/** Planche assez découpée pour plier. */
function plank() {
  const g = group(),
    n = 22;
  for (let i = 0; i < n; i++)
    g.add(
      at(
        box(L / n + 0.001, TH, 0.78, i % 2 ? C.cuir : '#c17a45', i === 0 || i === n - 1 ? 0.06 : 0),
        -L / 2 + (i + 0.5) * (L / n),
        0,
        0,
      ),
    );
  for (const x of [-L / 2 + 0.34, L / 2 - 0.5]) g.add(at(box(0.2, TH + 0.05, 0.84, C.soleil, 0.02), x, 0, 0));
  return bake(g).geometry;
}
/** Le plongeoir de l'hippopotame. */
function diving() {
  const g = group(),
    X = 4.35,
    Z = -1.3;
  for (const [x, z] of [
    [-0.75, -0.7],
    [0.75, -0.7],
    [-0.75, 0.5],
    [0.75, 0.5],
  ] as const)
    g.add(at(cyl(0.12, 0.1, 7.5, C.acajou, 0.03, 12), X + x, 0, Z + z));
  for (let i = 0; i < 5; i++) {
    g.add(at(box(1.7, 0.16, 0.12, i % 2 ? C.corail : C.soleil, 0.04), X, 0.9 + i * 1.45, Z + 0.55));
    g.add(
      rope(
        [
          [X - 0.75, 0.95 + i * 1.45, Z + 0.52],
          [X + 0.75, 2.2 + i * 1.45, Z + 0.52],
        ],
        0.045,
        C.sable,
        6,
      ),
    );
  }
  g.add(
    at(box(3.6, 0.22, 2, C.turquoise, 0.08), X - 0.55, 7.6, Z + 1.35),
    at(box(3.6, 0.1, 2.06, C.platre, 0.04), X - 0.55, 7.52, Z + 1.35),
  );
  return bake(g);
}
