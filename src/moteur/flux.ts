/* Le temps du jeu : attendre, animer, enchaîner. Tout avance avec l'image, donc tout s'arrête quand la scène disparaît. */
import { easeInOut } from './calcul.ts';

interface Task {
  t: number;
  end: number;
  run?: ((k: number) => void) | undefined;
  ok: () => void;
}
export class Flow {
  private tasks = new Set<Task>();
  private always = new Set<(dt: number, t: number) => void>();
  time = 0;
  /** Vrai une fois la scène quittée : les suites déjà lancées ne doivent plus rien toucher. */
  over = false;
  wait(s: number) {
    return new Promise<void>((ok) => this.tasks.add({ t: 0, end: s, ok }));
  }
  tween(s: number, run: (k: number) => void, ease: (t: number) => number = easeInOut) {
    run(ease(0));
    return new Promise<void>((ok) => this.tasks.add({ t: 0, end: s, run: (k) => run(ease(k)), ok }));
  }
  /** Répété à chaque image, jusqu'à l'appel de la fonction rendue. */
  every(f: (dt: number, t: number) => void) {
    this.always.add(f);
    return () => this.always.delete(f);
  }
  /** Attend qu'une condition devienne vraie. */
  until(f: () => boolean) {
    return new Promise<void>((ok) => {
      const stop = this.every(() => {
        if (f()) {
          stop();
          ok();
        }
      });
    });
  }
  tick(dt: number) {
    this.time += dt;
    for (const f of [...this.always]) f(dt, this.time);
    for (const k of [...this.tasks]) {
      k.t += dt;
      k.run?.(k.end > 0 ? Math.min(1, k.t / k.end) : 1);
      if (k.t >= k.end) {
        this.tasks.delete(k);
        k.ok();
      }
    }
  }
  clear() {
    this.over = true;
    this.tasks.clear();
    this.always.clear();
  }
}
