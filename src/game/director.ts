/* Le directeur : il ouvre et ferme le volet, change de scène, et sait ce qui vient après. */
import { effect } from '@preact/signals';
import { Engine } from '../core/engine.ts';
import { Flow } from '../core/flow.ts';
import { easeInOut } from '../core/math.ts';
import { Home } from '../home/home.ts';
import { hush, music, sfx, speak, unlock } from '../sound/audio.ts';
import { info, world } from '../worlds/index.ts';
import { Vitrine } from '../worlds/egypt/vitrine.ts';
import { bubbles, cmd, found, hand, iris, level, sheet, steps, tip, where } from './play.ts';
import { edit, recover, save } from './state.ts';
import { inset, type Theatre } from './theatre.ts';
import type { Level } from './level.ts';

export class Director {
  g: Engine;
  /** Temps des changements de scène. */ clock = new Flow();
  private busy = false;
  constructor(canvas: HTMLCanvasElement, light = false) {
    this.g = new Engine(canvas, light);
    this.g.onFrame.push((dt) => this.clock.tick(dt));
    cmd.home = () => void this.home();
    cmd.play = (id) => void this.play(id);
    cmd.free = (id) => void this.play(id, 0, true);
    cmd.show = (id) => void this.show(id, false);
    cmd.next = () => void this.next();
    cmd.help = () => (this.g.stage as Theatre | null)?.help();
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
    const margins = () => {
      const c = getComputedStyle(document.documentElement),
        n = (k: string) => parseFloat(c.getPropertyValue(k)) || 0;
      inset.top = 92 + n('--sh');
      inset.bottom = 22 + n('--sb');
    };
    margins();
    addEventListener('resize', margins);
    effect(() => {
      this.g.paused = !!sheet.value;
    });
  }
  get stage() {
    return this.g.stage as Theatre;
  }
  async boot(from?: string) {
    await Promise.all([
      recover(),
      document.fonts.load('800 20px Grandstander', 'é'),
      document.fonts.load('600 20px Grandstander', 'é'),
    ]).catch(() => {});
    iris.r.value = 0;
    if (from && info(from)) this.enter(from, save.value.done[from] ?? 0, false);
    else this.box();
    this.g.start();
    await this.open();
  }
  private box() {
    where.value = 'boite';
    level.value = null;
    this.g.show(new Home((id) => this.pick(id)));
  }
  /** Une pièce touchée dans la boîte. */
  private pick(id: string) {
    const l = info(id);
    if (!l) return void this.show(id, false);
    if ((save.value.done[id] ?? 0) >= l.of) void this.show(id, false);
    else void this.play(id);
  }

  /* ---------- volet ---------- */
  private reach(x: number, y: number) {
    return Math.hypot(Math.max(x, this.g.w - x), Math.max(y, this.g.h - y)) + 20;
  }
  private async close(x = this.g.w / 2, y = this.g.h * 0.45) {
    iris.x.value = x;
    iris.y.value = y;
    const R = this.reach(x, y);
    sfx('volet', { v: 0.35 });
    await this.clock.tween(
      0.42,
      (k) => (iris.r.value = R * (1 - k)),
      (t) => t * t,
    );
  }
  private async open(x = this.g.w / 2, y = this.g.h * 0.5) {
    iris.x.value = x;
    iris.y.value = y;
    const R = this.reach(x, y);
    await this.clock.wait(0.12);
    // un premier trou, on regarde qui est là, puis tout s'ouvre
    await this.clock.tween(0.22, (k) => (iris.r.value = 70 * k), easeInOut);
    await this.clock.wait(0.12);
    await this.clock.tween(0.4, (k) => (iris.r.value = 70 + (R - 70) * k), easeInOut);
    iris.r.value = 9999;
  }
  private async swap(make: () => void, x?: number, y?: number) {
    if (this.busy) return;
    this.busy = true;
    hush();
    await this.close(x, y);
    tip.value = null;
    sheet.value = null;
    found.value = null;
    bubbles.value = [];
    hand.a.value = 0;
    make();
    await this.open();
    this.busy = false;
  }

  /* ---------- lieux ---------- */
  home() {
    return this.swap(() => this.box());
  }
  play(id: string, from = save.value.done[id] ?? 0, free = false) {
    const l = info(id);
    if (!l) return Promise.resolve();
    return this.swap(() => this.enter(id, from >= l.of ? 0 : from, free));
  }
  private enter(id: string, from: number, free: boolean) {
    const s: Level = info(id)!.make({ from, free, done: () => void this.show(id, true) });
    where.value = free ? 'libre' : 'niveau';
    level.value = id;
    steps.value = null;
    this.g.show(s);
    void s.run();
  }
  show(id: string, fresh: boolean) {
    return this.swap(() => {
      where.value = 'vitrine';
      level.value = id;
      this.g.show(new Vitrine(id));
      music('boite');
      found.value = { id, fresh };
      if (!save.value.found.includes(id)) edit((s) => s.found.push(id));
      void this.clock.wait(1.1).then(() => {
        if (found.value?.id === id) void speak(id);
      });
    });
  }
  /** Après une découverte : le niveau suivant, et tout à la fin, d'où viennent ces jouets. */
  next() {
    const id = found.value?.id,
      i = world.levels.findIndex((l) => l.id === id),
      n = world.levels[i + 1];
    if (n && (save.value.done[n.id] ?? 0) < n.of) return this.play(n.id);
    if (
      id !== world.bonus &&
      !save.value.found.includes(world.bonus) &&
      world.levels.every((l) => (save.value.done[l.id] ?? 0) >= l.of)
    )
      return this.show(world.bonus, true);
    return this.home();
  }
}
