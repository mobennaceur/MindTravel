/* L'aide, sans un mot : d'abord un éclat et le regard de la chouette, puis une main lumineuse qui fait le geste. */
import * as T from 'three';
import { clamp, easeInOut, smooth, wrapPi } from '../moteur/calcul.ts';
import type { Glissiere } from '../moteur/doigt.ts';
import type { Cadre, Vue } from '../moteur/vue.ts';

/** Un geste : par où passe le doigt, dans le monde, et combien de temps il tient. */
export interface Geste {
  p: T.Vector3[];
  /** Secondes d'appui immobile à la fin. */
  tient?: number;
  /** Durée du trajet. */
  d?: number;
}
export interface Aide {
  geste: () => Geste | null;
  /** D'où l'on voit le geste. */
  vue?: () => Cadre;
  /** Secondes avant la main lumineuse. */
  tot?: number;
}
export const surGlissiere = (g: Glissiere, axe: [number, number, number], course: number): Geste => {
  const a = g.centre(),
    p = g.o.parent!,
    d = new T.Vector3(...axe).transformDirection(p.matrixWorld);
  return { p: [a, a.clone().addScaledVector(d, course * 1.12)], d: 0.7 };
};
/** Un arc autour de l'axe z d'une pièce, ou d'un point de cette pièce. */
export const surArc = (o: T.Object3D, r: number, a0: number, da: number, z = 0, c = new T.Vector3()): Geste => {
  const n = Math.max(2, Math.ceil(Math.abs(da) / 0.16));
  return {
    p: Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + (da * i) / n;
      return o.localToWorld(new T.Vector3(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.z + z));
    }),
    d: clamp(Math.abs(da) * 0.5, 0.7, 2.6),
  };
};
export class Guide {
  aide: Aide | null = null;
  /** Point que la chouette regarde. */
  cible: T.Vector3 | null = null;
  eclat: ((p: T.Vector3) => void) | null = null;
  private depuis = 0;
  private repos = 0;
  private t = -1;
  private te = 0;
  private el: HTMLElement;
  private vue: Vue;
  private trace: { x: number; y: number }[] = [];
  private g: Geste | null = null;
  constructor(vue: Vue, el: HTMLElement) {
    this.vue = vue;
    this.el = el;
  }
  propose(a: Aide) {
    this.aide = a;
    this.depuis = this.te = 0;
    this.t = -1;
    this.cache();
  }
  retire() {
    this.aide = this.cible = null;
    this.t = -1;
    this.cache();
  }
  /** Le joueur touche l'écran : l'aide s'efface et attend. */
  contact() {
    this.repos = 0;
    this.t = -1;
    this.cache();
  }
  /** La main lumineuse est à l'écran. */
  get montre() {
    return this.t >= 0;
  }
  /** Il a demandé : tout de suite. */
  demande() {
    if (!this.aide) return false;
    if (this.aide.vue) this.vue.va(this.aide.vue());
    this.depuis = 99;
    this.repos = 2.4;
    return true;
  }
  /** Le geste se voit-il bien d'ici : assez près, et du bon côté ? Sinon l'aide y ramène d'abord la caméra. */
  get place() {
    const v = this.aide?.vue?.(),
      c = this.vue;
    // dans la vue elle-même, tout angle permis convient
    return (
      !v || (c.cadre.l <= v.l * 1.3 && Math.abs(wrapPi(c.azimut - v.az)) < (c.cadre === v ? 0.1 + (v.daz ?? 3) : 0.5))
    );
  }
  private cache() {
    this.el.style.opacity = '0';
  }
  avance(dt: number, touche: boolean) {
    const a = this.aide;
    if (!a) return;
    this.depuis += dt;
    this.repos = touche ? 0 : this.repos + dt;
    const tot = a.tot ?? 8;
    if (this.t < 0) {
      // un éclat de temps en temps, là où il y a quelque chose à faire
      this.te += dt;
      if (this.depuis > tot * 0.4 && this.repos > 1.6 && this.te > 2.3) {
        this.te = 0;
        const g = a.geste();
        if (g) {
          this.cible = g.p[0]!;
          this.eclat?.(g.p[0]!);
        }
      }
      if (this.depuis > tot && this.repos > 3.2) {
        const g = a.geste(),
          e = g && this.vue.ecran(g.p[0]!),
          v = a.vue?.(),
          dedans =
            !!e && e.z < 1 && e.x > 12 && e.x < this.vue.w - 12 && e.y > 30 && e.y < this.vue.h - 30 && this.place;
        if (!dedans && v) {
          this.vue.va(v, 0.8);
          this.repos = 1.4;
          return;
        }
        this.g = g;
        this.t = 0;
      }
      return;
    }
    const g = this.g;
    if (!g) {
      // rien à montrer pour l'instant (une pièce est en l'air) : on repassera
      this.contact();
      this.repos = 2.2;
      return;
    }
    this.t += dt;
    const d = g.d ?? 0.9,
      tient = g.tient ?? 0.12,
      t = this.t - 0.4,
      fin = d + tient;
    this.trace = g.p.map((p) => this.vue.ecran(p));
    const k = g.p.length > 1 ? easeInOut(clamp(t / d)) * (g.p.length - 1) : 0,
      i = Math.min(Math.floor(k), Math.max(0, g.p.length - 2)),
      u = this.trace[i]!,
      v = this.trace[i + 1] ?? u,
      f = k - i,
      x = u.x + (v.x - u.x) * f,
      y = u.y + (v.y - u.y) * f,
      o = smooth(-0.4, -0.05, t) * (1 - smooth(fin, fin + 0.4, t)),
      s = 1.25 - 0.25 * smooth(-0.2, 0.05, t) + 0.3 * smooth(fin, fin + 0.35, t);
    this.el.style.opacity = o.toFixed(3);
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(3)})`;
    if (t > fin + 1.5) {
      this.t = 0;
      this.g = a.geste();
    }
  }
}
