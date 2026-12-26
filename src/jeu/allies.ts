/* Les habitants : des statues grises que l'on réveille en les approchant, puis des alliés qui suivent et aident. Une statue ne meurt jamais. */
import { borne, entre, suit, suitAngle, tourne, TAU } from '../moteur/calcul.ts';
import { couleur } from '../moteur/effets.ts';
import { Figure } from '../moteur/figure.ts';
import { ALLIES, type Metier } from './heros.ts';
import type { Partie } from './partie.ts';

export class Allie {
  readonly f: Figure;
  readonly r = 0.36;
  vie: number;
  vieMax: number;
  recent = 1;
  a: number;
  vx = 0;
  vz = 0;
  reveille = false;
  /** Déjà réveillé une fois : compte pour l'étoile. */
  libre = false;
  private jauge = 0;
  private teinte = 0;
  private recharge = 0.4;
  private ec = 0;
  private place = 0;
  constructor(
    readonly m: Metier,
    public x: number,
    public z: number,
    force: number,
  ) {
    const s = ALLIES[m];
    this.vie = this.vieMax = s.vie * force;
    this.f = new Figure(s.modele, m === 'm' ? [['bonnet', 'bonnet1']] : []);
    this.f.tient(s.objet, s.os, m === 'p' ? 0.62 : 1, (o) => {
      if (m === 'p') o.position.set(0, 0.1, 0);
      if (m === 'm') o.rotation.y = Math.PI / 2;
    });
    this.a = entre(-0.5, 0.5);
    this.f.joue(m === 'f' ? 'garde' : 'repos', { boucle: true });
    this.f.humeur = 'surprise';
    for (let i = 0; i < 20; i++) this.f.avance(0.03);
    this.f.vie = 0;
    this.f.objet.position.set(x, 0, z);
    this.f.objet.rotation.y = this.a;
    this.f.objet.scale.setScalar(0.86);
  }
  touche(p: Partie, d: number, dx = 0, dz = 0) {
    if (!this.reveille) return;
    this.vie -= d;
    this.ec = 1;
    this.vx += dx * 5;
    this.vz += dz * 5;
    this.f.tape(-4);
    if (this.vie > 0) return;
    this.reveille = false;
    this.jauge = 0;
    this.f.humeur = 'mal';
    this.f.avance(0.1);
    p.son('petrifie', { x: this.x });
    p.fx.poussiere(this.x, this.z, 5, 0.8);
  }
  soigne(v: number) {
    if (this.reveille) this.vie = Math.min(this.vieMax, this.vie + v);
  }
  avance(p: Partie, dt: number, rang: number, n: number) {
    const h = p.h,
      s = ALLIES[this.m];
    this.ec = Math.max(0, this.ec - dt * 7);
    this.f.eclat(this.ec * 0.8);
    this.recent += (borne(this.vie / this.vieMax, 0, 1) - this.recent) * Math.min(1, dt * 5);
    this.teinte = suit(this.teinte, this.reveille ? 1 : 0, 9, dt);
    this.f.vie = this.teinte;
    if (!this.reveille) {
      const d = Math.hypot(h.x - this.x, h.z - this.z);
      this.jauge = borne(this.jauge + (d < 1.75 && p.etat === 'joue' ? dt / 0.55 : -dt), 0, 1);
      if (this.jauge >= 1) this.leve(p);
      p.fx.trace(3, this.x, this.z, 0, 2.6, 2.6, p.t * 0.9, couleur('#ffd23f'), 0.75);
      if (this.jauge > 0) p.fx.trace(0, this.x, this.z, 0, 2.6, 2.6, this.jauge, couleur('#ffd23f'), 0.9);
      else if (d < 12) p.fx.signe('coeur', this.x, 2.35 + Math.sin(p.t * 4) * 0.12, this.z, 0.6, couleur('#ff6b81'));
      return;
    }
    // la place dans la bande : en éventail derrière le héros
    const v = p.vise(this.x, this.z, s.portee),
      an = h.a + Math.PI + (n > 1 ? (rang / (n - 1) - 0.5) * 2.2 : 0.35),
      R = 1.35 + (rang % 2) * 0.35,
      bx = h.x + Math.sin(an) * R,
      bz = h.z + Math.cos(an) * R,
      dx = bx - this.x,
      dz = bz - this.z,
      d = Math.hypot(dx, dz);
    this.place = suit(this.place, d, 6, dt);
    const reste = v && d < 3.4 && h.lent,
      vit = reste ? 0 : borne((d - 0.25) * 3.4, 0, 6.6);
    if (d > 13 && p.monde.ouvert(bx, bz)) {
      this.x = bx;
      this.z = bz;
    }
    this.vx = suit(this.vx, d > 0.05 ? (dx / d) * vit : 0, 10, dt);
    this.vz = suit(this.vz, d > 0.05 ? (dz / d) * vit : 0, 10, dt);
    let ax = this.vx * dt,
      az = this.vz * dt;
    for (const o of p.allies) {
      if (o === this || !o.reveille) continue;
      const ex = this.x - o.x,
        ez = this.z - o.z,
        e = Math.hypot(ex, ez);
      if (e < 0.75 && e > 1e-3) {
        const k = ((0.75 - e) / e) * Math.min(1, dt * 8);
        ax += ex * k;
        az += ez * k;
      }
    }
    p.monde.deplace(this, ax, az, this.r);
    const court = Math.hypot(this.vx, this.vz);
    if (court > 0.6) {
      this.f.joue('court', { vitesse: borne(court / 4.6, 0.6, 1.5) });
      this.a = suitAngle(this.a, Math.atan2(this.vx, this.vz), 11, dt);
    } else {
      this.f.joue('repos', { fondu: 0.2 });
      if (v) this.a = suitAngle(this.a, Math.atan2(v.x - this.x, v.z - this.z), 9, dt);
    }
    this.f.torse =
      v && court > 0.6
        ? borne(tourne(Math.atan2(v.x - this.x, v.z - this.z) - this.a), -1.7, 1.7)
        : suit(this.f.torse, 0, 10, dt);
    this.recharge -= dt;
    if (this.recharge <= 0) this.agit(p, v);
    this.f.humeur = v ? 'effort' : p.etat === 'gagne' ? 'joie' : 'calme';
    this.f.objet.position.set(this.x, 0, this.z);
    this.f.objet.rotation.y = this.a;
    this.f.avance(dt);
  }
  private agit(p: Partie, v: { x: number; z: number } | null) {
    const s = ALLIES[this.m];
    if (this.m === 'm') {
      this.recharge = s.cadence;
      const blesse = p.h.vie < p.h.vieMax || p.allies.some((a) => a.reveille && a.vie < a.vieMax);
      this.f.geste('cogne', { vitesse: 1.8 });
      p.son('tambour', { v: 0.35, x: this.x });
      p.fx.marque(2, this.x, this.z, s.portee * 2, s.portee * 2, 0.6, couleur('#7dffb0'), { a: 0.7 });
      if (blesse && Math.hypot(p.h.x - this.x, p.h.z - this.z) < s.portee) p.h.soigne(p, 4 * p.mods.escorte);
      for (const a of p.allies) a.soigne(5 * p.mods.escorte);
      return;
    }
    if (!v) return;
    this.recharge = s.cadence * entre(0.9, 1.1);
    const d = s.degats * p.mods.escorte * p.forceAllies;
    this.f.geste(this.m === 'f' ? 'gifle' : 'lance', { vitesse: 2.3 });
    p.plusTard(this.m === 'f' ? 0.14 : 0.24, () => {
      if (!this.reveille) return;
      if (this.m === 'f') p.tire(this.x, 1.0, this.z, v, d, { couleur: '#ff8a1c', s: 0.62 });
      else p.lobe(this.x, 1.2, this.z, v.x, v.z, d, 1.25, 'amphore');
    });
  }
  private leve(p: Partie) {
    this.reveille = true;
    this.vie = this.vieMax;
    this.recent = 1;
    if (!this.libre) {
      this.libre = true;
      p.libere(this);
    }
    this.f.humeur = 'joie';
    this.f.geste('bravo', { vitesse: 1.5, partiel: false });
    this.f.tape(9);
    this.recharge = 1.1;
    p.monde.tapis.retourne(this.x, this.z, 2.4, true, 0.06);
    p.fx.eclate(this.x, 0.9, this.z, 16, 4.5);
    p.fx.marque(2, this.x, this.z, 5, 5, 0.45, couleur('#ffe9a0'));
    p.fx.bille('etoile', this.x, 1.1, this.z, { d: 0.25, s0: 1.5, s1: 3.2 });
    p.son('reveil', { x: this.x });
  }
  dessineBarre(p: Partie) {
    if (this.reveille && this.vie < this.vieMax)
      p.fx.barre(this.x, 2.15, this.z, 34, 6, this.vie / this.vieMax, this.recent, couleur('#4fd46a'));
  }
}
export const tourPlein = TAU;
