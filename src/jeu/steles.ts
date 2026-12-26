/* La stèle : le cœur de l'Oubli. Elle éteint le sol, fait sortir des Ternes, et rend tout son bout de monde quand elle éclate. */
import { borne, entre, TAU } from '../moteur/calcul.ts';
import { couleur, EMAUX } from '../moteur/effets.ts';
import type { Lot } from '../moteur/lot.ts';
import type { Partie } from './partie.ts';
import type { Genre, Terne } from './ternes.ts';

const VIOLET = couleur('#b79bff'),
  ROUGE = couleur('#ff5a72');
export class Stele {
  readonly r = 0.78;
  vie: number;
  vieMax: number;
  recent = 1;
  mort = false;
  eveil = false;
  eclat = 0;
  private t = entre(0, 2);
  private sort = 1.2;
  private pouls = 2.5;
  private petits: Terne[] = [];
  private ev = 0;
  private ecrase = 1;
  constructor(
    readonly x: number,
    readonly z: number,
    private quoi: { vie: number; quoi: string; tous: number; max: number },
  ) {
    this.vie = this.vieMax = quoi.vie;
  }
  touche(p: Partie, d: number) {
    if (this.mort) return false;
    this.vie -= d;
    this.eclat = 1;
    this.ev -= 3.5;
    p.fx.chiffre(this.x, 2.9, this.z, String(Math.round(d)), undefined, 1.05);
    p.fx.eclate(this.x + entre(-0.4, 0.4), entre(1, 2.2), this.z + 0.4, 2, 3.4, EMAUX, 0.8);
    p.son('pierre', { x: this.x, v: 0.7 });
    if (this.vie > 0) return false;
    this.meurt(p);
    return true;
  }
  private meurt(p: Partie) {
    this.mort = true;
    p.fx.eclate(this.x, 1.4, this.z, 34, 7.5, EMAUX, 1.35);
    // de l'or plutôt que du blanc : la mosaïque qui se retourne doit rester visible sous l'éclair
    p.fx.bille('etoile', this.x, 1.5, this.z, { d: 0.26, s0: 2.4, s1: 6, c: couleur('#fff0b0'), add: 0.7 });
    p.fx.bille('halo', this.x, 1.5, this.z, { d: 0.4, s0: 6.5, s1: 3, c: couleur('#ffc83a'), a: 0.6, add: 0.45 });
    p.fx.marque(2, this.x, this.z, 17, 17, 0.8, couleur('#ffd658'), { a: 0.85 });
    p.monde.tapis.retourne(this.x, this.z, 8.5, true, 0.075);
    p.vue.secoue(0.75);
    p.fige(0.09);
    p.son('stele', { x: this.x });
    for (const m of this.petits) if (!m.mort) p.plusTard(entre(0.1, 0.5), () => m.meurt(p));
    p.steleBrisee(this);
  }
  avance(p: Partie, dt: number) {
    if (this.mort) return;
    this.t += dt;
    this.eclat = Math.max(0, this.eclat - dt * 7);
    this.recent += (borne(this.vie / this.vieMax, 0, 1) - this.recent) * Math.min(1, dt * 5);
    this.ev += ((1 - this.ecrase) * 260 - this.ev * 13) * dt;
    this.ecrase = borne(this.ecrase + this.ev * dt, 0.7, 1.3);
    const d = Math.hypot(p.h.x - this.x, p.h.z - this.z);
    if (!this.eveil) {
      if (d > 9.5 || p.etat !== 'joue' || p.chemin.distance(this.x, this.z + 1) > 24) return;
      this.eveil = true;
      p.son('eveil', { x: this.x });
      p.fx.bille('alerte', this.x, 3.5, this.z, { d: 0.8, s0: 0.7, s1: 1.4, c: ROUGE, add: 0 });
    }
    if (d > 15) return;
    this.pouls -= dt;
    if (this.pouls <= 0) {
      this.pouls = 5.2;
      p.eteint(this.x, this.z, 3.2, 0.09);
      p.fx.marque(2, this.x, this.z, 7, 7, 0.6, VIOLET);
      p.son('souffle', { x: this.x, v: 0.7 });
      this.ev += 5;
    }
    this.sort -= dt;
    this.petits = this.petits.filter((m) => !m.mort);
    if (this.sort <= 0 && p.ternes.length < 26) {
      this.sort = this.quoi.tous;
      for (const g of this.quoi.quoi) {
        if (this.petits.length >= this.quoi.max) break;
        const a = Math.atan2(p.h.x - this.x, p.h.z - this.z) + entre(-1.3, 1.3),
          m = p.nait(g as Genre, this.x + Math.sin(a) * 1.9, this.z + Math.cos(a) * 1.9);
        if (m) this.petits.push(m);
      }
      this.ev += 4;
    }
  }
  dessine(l: Record<string, Lot>, p: Partie) {
    if (this.mort) return;
    const e = 1 / Math.sqrt(this.ecrase);
    l.stele.met(this.x, 0, this.z, 0, e, this.ecrase, 1, 0, 1, this.eclat * 0.8);
    for (let i = 0; i < 5; i++) {
      const a = this.t * 0.8 + (i * TAU) / 5;
      l.eclat.met(
        this.x + Math.cos(a) * 1.15,
        1.5 + Math.sin(this.t * 1.6 + i * 1.9) * 0.35,
        this.z + Math.sin(a) * 1.15,
        a * 2,
        1,
        1,
        1,
        0,
        1,
        0,
        a,
      );
    }
    p.fx.lueur(this.x, 1.7, this.z + 0.6, 1.9 + Math.sin(this.t * 3) * 0.25, ROUGE, 0.5);
    if (this.eveil || this.vie < this.vieMax)
      p.fx.barre(this.x, 3.25, this.z, 62, 9, this.vie / this.vieMax, this.recent, ROUGE);
  }
}
