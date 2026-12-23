/* Un niveau : quelques tableaux courts, une seule idée. Chacun écrit son histoire dans tableau() ; tout le reste est ici. */
import { easeOut } from '../core/math.ts';
import { music, sfx, type Tune, warm } from '../sound/audio.ts';
import { cmd, score, steps, tools } from './play.ts';
import { edit, save } from './state.ts';
import { Theatre, type View } from './theatre.ts';

export interface LevelInfo {
  id: string;
  /** Tableaux du niveau. */ of: number;
  make: (o: LevelStart) => Level;
}
export interface LevelStart {
  /** Tableau de départ. */ from: number;
  /** Bac à sable : la même matière, sans but. */ free: boolean;
  /** Niveau fini. */ done: () => void;
}
export abstract class Level extends Theatre {
  abstract readonly id: string;
  abstract readonly of: number;
  protected tune: Tune = 'chantier';
  o: LevelStart;
  stage = 0;
  constructor(sky: readonly string[], view: View, o: LevelStart) {
    super(sky, view);
    this.o = o;
    this.stage = o.from;
  }
  /** Lancé par le directeur une fois la scène à l'écran. */
  async run() {
    music(this.tune);
    warm(this.o.free ? 2 : 1);
    if (this.o.free) {
      steps.value = null;
      await this.libre();
      return;
    }
    steps.value = { n: this.stage, of: this.of };
    if (this.stage === 0) await this.intro();
    for (; this.stage < this.of;) {
      warm(1 + this.stage);
      await this.tableau(this.stage);
      if (this.flow.over) return;
      this.demo = null;
      this.say(null);
      this.stage++;
      steps.value = { n: this.stage, of: this.of };
      edit((s) => {
        s.done[this.id] = Math.max(s.done[this.id] ?? 0, this.stage);
      });
      if (this.stage < this.of) await this.between(this.stage);
    }
    warm(3);
    await this.finale();
    if (!this.flow.over) this.o.done();
  }
  protected async intro() {}
  protected abstract tableau(i: number): Promise<void>;
  /** Passage d'un tableau au suivant. */
  protected async between(_i: number) {}
  protected async finale() {}
  protected async libre() {}
  /** La petite fête d'un tableau réussi. */
  protected async bravo(x: number, y: number, z = 1.2, big = false) {
    sfx(big ? 'gagne' : 'tableau', { v: 0.75 });
    this.fx.party(x, y, z, big ? 90 : 46);
    this.fx.shine(x, y, z, 10);
    await this.flow.wait(big ? 1.6 : 1.1);
  }
  /** Bac à sable : note un score et garde le meilleur. */
  protected record(v: number, text: (n: number) => string) {
    const old = save.value.best[this.id] ?? 0,
      hot = v > old;
    if (hot)
      edit((s) => {
        s.best[this.id] = v;
      });
    score.value = { v: text(v), best: text(Math.max(v, old)), hot };
    if (hot && old > 0) {
      sfx('gagne', { v: 0.6 });
      const c = this.world(this.w / 2, this.h * 0.35);
      this.fx.party(c.x, c.y, 1.5, 60);
    }
  }
  /** Fait tomber un décor en place, avec un rebond de bois. */
  async fall(o: { position: { y: number } }, from = 9, s = 0.5, wait = 0) {
    const y = o.position.y;
    o.position.y = y + from;
    if (wait) await this.flow.wait(wait);
    await this.flow.tween(
      s,
      (k) => (o.position.y = y + from * (1 - k)),
      (t) => (t < 0.7 ? (t / 0.7) ** 2 : 1 - 0.09 * Math.sin(((t - 0.7) / 0.3) * Math.PI)),
    );
  }
  async rise(o: { position: { y: number } }, by = 6, s = 0.7) {
    const y = o.position.y;
    o.position.y = y - by;
    await this.flow.tween(s, (k) => (o.position.y = y - by * (1 - k)), easeOut);
  }
  override dispose() {
    super.dispose();
    score.value = null;
    tools.value = [];
    cmd.tool = () => {};
  }
}
