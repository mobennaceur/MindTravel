/* Le héros que l'on dirige : il court où va le pouce, repeint sous ses pas, frappe seul la cible la plus proche. Un bouton : son grand coup. */
import * as T from 'three';
import { borne, suit, suitAngle, tourne } from '../moteur/calcul.ts';
import { couleur, EMAUX } from '../moteur/effets.ts';
import { Figure } from '../moteur/figure.ts';
import { HEROS, parRang, type Fiche, type Hero } from './heros.ts';
import type { Cible, Partie } from './partie.ts';

const VERT = couleur('#5be36a'),
  JAUNE = couleur('#ffc93c'),
  ROUGE = couleur('#ff4a5e'),
  OR = couleur('#ffd23f'),
  EAU = couleur('#8ff4ff');
export class Joueur {
  readonly fiche: Fiche;
  readonly f: Figure;
  readonly r = 0.4;
  readonly teinte: T.Color;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vz = 0;
  a = 0;
  vie: number;
  recent = 1;
  /** Grand coup : prêt à 1. */
  charge = 0;
  /** Presque arrêté : les alliés en profitent pour viser. */
  lent = true;
  mort = false;
  inv = 0;
  private recharge = 0.2;
  private depuis = 9;
  private ec = 0;
  private mal = 0;
  private coup: Generator<void, void, number> | null = null;
  private suite = 0;
  private suiteT = 0;
  private pas = 0;
  private cible: Cible | null = null;

  constructor(
    readonly k: Hero,
    readonly rang: number,
  ) {
    const f = (this.fiche = HEROS[k]);
    this.f = new Figure(k, f.flotte, { TACHES: '' }).transparait(f.teinte);
    this.f.tient(f.arme);
    this.f.objet.scale.setScalar(f.taille);
    this.f.joue('repos');
    this.vie = f.vie * parRang(rang);
    this.teinte = couleur(f.teinte);
  }
  vieMaxDe(p: Partie) {
    return this.fiche.vie * parRang(this.rang) + p.mods.vie;
  }
  vieMax = 1;
  get occupe() {
    return !!this.coup;
  }
  soigne(p: Partie, v: number, dit = true) {
    if (this.mort) return;
    const a = this.vie;
    this.vie = Math.min(this.vieMax, this.vie + v);
    if (dit && this.vie - a >= 1) {
      p.fx.chiffre(this.x, 2.4, this.z, '+' + Math.round(this.vie - a), VERT, 0.95);
      for (let i = 0; i < 3; i++)
        p.fx.bille('plus', this.x + (i - 1) * 0.45, 0.8 + i * 0.3, this.z, {
          vy: 1.8,
          d: 0.6,
          s0: 0.42,
          s1: 0.2,
          c: VERT,
          add: 0.2,
        });
    }
  }
  touche(p: Partie, d: number, dx = 0, dz = 0, recul = 1) {
    if (this.mort || this.inv > 0 || p.etat !== 'joue') return;
    this.vie -= d;
    this.inv = 0.3;
    this.depuis = 0;
    this.ec = 1;
    this.mal = 0.35;
    this.vx += dx * 5 * recul;
    this.vz += dz * 5 * recul;
    this.f.tape(-5);
    p.fx.chiffre(this.x, 2.3, this.z, '-' + Math.round(d), ROUGE, 1.1);
    p.fx.impact(this.x, 1, this.z, ROUGE, 0.9);
    p.vue.secoue(0.22 + Math.min(0.3, d / 60));
    p.son('aie', { v: 0.9 });
    p.blesse(d);
    if (this.vie > 0) return;
    this.vie = 0;
    this.mort = true;
    this.coup = null;
    this.y = 0;
    p.perd();
  }
  /** La couleur revient à temps : il se remet debout. */
  releve() {
    this.mort = false;
    this.vie = this.vieMax * 0.25;
    this.f.vie = 1;
  }
  /** Le grand coup, si la jauge est pleine. */
  lance(p: Partie) {
    if (this.charge < 1 || this.coup || this.mort || p.etat !== 'joue') return false;
    this.charge = 0;
    this.f.cesse();
    this.coup = this[this.k](p);
    this.coup.next();
    p.son('coup');
    return true;
  }
  gagne(v: number, p: Partie) {
    const a = this.charge;
    this.charge = Math.min(1, this.charge + v * p.mods.charge);
    if (a < 1 && this.charge >= 1) {
      p.son('pret');
      p.fx.marque(2, this.x, this.z, 4, 4, 0.5, OR);
    }
  }
  avance(p: Partie, dt: number, sx: number, sz: number) {
    const f = this.fiche,
      m = p.mods;
    this.vieMax = this.vieMaxDe(p);
    this.recent += (borne(this.vie / this.vieMax, 0, 1) - this.recent) * Math.min(1, dt * 4);
    this.inv = Math.max(0, this.inv - dt);
    this.ec = Math.max(0, this.ec - dt * 6);
    this.mal = Math.max(0, this.mal - dt);
    this.depuis += dt;
    this.suiteT -= dt;
    if (this.suiteT < 0) this.suite = 0;
    this.f.eclat(this.ec * 0.75, 0xff5a5a);
    if (this.coup) {
      if (this.coup.next(dt).done) {
        this.coup = null;
        this.y = 0;
      }
      this.pose(p, dt);
      return;
    }
    const vif = p.monde.tapis.vif(this.x, this.z),
      v = f.vitesse * m.vitesse * (vif ? 1.08 : 0.95),
      n = Math.hypot(sx, sz);
    this.lent = n < 0.12;
    this.vx = suit(this.vx, sx * v, 15, dt);
    this.vz = suit(this.vz, sz * v, 15, dt);
    p.monde.deplace(this, this.vx * dt, this.vz * dt, this.r);
    p.brise(this.x, this.z, this.r + 0.16);
    if (vif && this.depuis > 2.6 && this.vie < this.vieMax) this.soigne(p, this.vieMax * 0.018 * dt, false);
    this.peint(p, f.rayon + m.rayon);
    // la cible : la plus proche, avec une préférence pour celle déjà visée
    this.recharge -= dt * m.cadence;
    const c = (this.cible = p.vise(this.x, this.z, f.portee, undefined, this.cible)),
      court = Math.hypot(this.vx, this.vz);
    if (c && this.recharge <= 0) {
      this.recharge = f.cadence;
      this.frappe(p, c);
    }
    const ac = c ? Math.atan2(c.x - this.x, c.z - this.z) : this.a;
    if (court > 0.7 && n > 0.05) {
      this.a = suitAngle(this.a, Math.atan2(this.vx, this.vz), 16, dt);
      this.f.joue('court', { vitesse: borne(court / 4.4, 0.55, 1.6), fondu: 0.09 });
      this.f.torse = suit(this.f.torse, c ? borne(tourne(ac - this.a), -1.9, 1.9) : 0, 18, dt);
      this.pas += court * dt;
      if (this.pas > 1.5) {
        this.pas = 0;
        p.fx.poussiere(
          this.x - this.vx * 0.05,
          this.z - this.vz * 0.05,
          1,
          0.42,
          vif ? couleur('#fff2d6') : undefined,
          0.45,
        );
      }
    } else {
      this.f.joue(c ? 'garde' : 'repos', { fondu: 0.16 });
      if (c) this.a = suitAngle(this.a, ac, 16, dt);
      this.f.torse = suit(this.f.torse, 0, 14, dt);
    }
    this.f.humeur =
      this.mal > 0
        ? 'mal'
        : c
          ? this.f.occupe
            ? 'effort'
            : 'rage'
          : this.vie < this.vieMax * 0.3
            ? 'surprise'
            : n > 0.1
              ? 'joie'
              : 'calme';
    this.pose(p, dt);
  }
  private peint(p: Partie, r: number) {
    const n = p.monde.tapis.retourne(this.x, this.z, r, true, 0.07);
    if (!n) return;
    p.peint(n);
    this.gagne(n * 0.0015, p);
    this.suite += n;
    this.suiteT = 0.6;
    if (this.suite > 5) {
      p.tinte(Math.min(5, this.suite / 6));
      this.suite = 0.01;
    }
  }
  pose(p: Partie, dt: number) {
    const o = this.f.objet;
    o.position.set(this.x, this.y, this.z);
    o.rotation.y = this.a;
    this.f.avance(dt);
    if (this.mort) return;
    const q = this.vie / this.vieMax,
      pret = this.charge >= 1;
    p.fx.trace(6, this.x, this.z, 0, 1.5, 1.5, 0, couleur0, this.y > 0.2 ? 0.55 : 0.28);
    p.fx.trace(3, this.x, this.z, 0, 1.75, 1.75, p.t * (pret ? 3 : 0.7), pret ? OR : this.teinte, pret ? 1 : 0.8);
    if (pret) p.fx.lueur(this.x, 0.9, this.z, 2.4 + Math.sin(p.t * 9) * 0.25, OR, 0.3);
    if (p.etat === 'joue')
      p.fx.barre(this.x, this.y + 2.35, this.z, 58, 10, q, this.recent, q > 0.5 ? VERT : q > 0.25 ? JAUNE : ROUGE);
  }

  // ---- frappes ordinaires
  private frappe(p: Partie, c: Cible) {
    const f = this.fiche,
      m = p.mods,
      d = f.degats * parRang(this.rang) * m.force,
      vit = f.gesteV * Math.min(1.7, Math.sqrt(m.cadence) * (m.cadence > 1.3 ? 1.12 : 1));
    this.f.geste(f.geste, { vitesse: vit });
    p.son(this.k === 'zaya' ? 'jet' : this.k === 'himil' ? 'fauche' : 'lobe', { v: 0.7 });
    p.plusTard((f.frappe * f.gesteV) / vit, () => {
      if (this.mort || this.coup) return;
      const vis = c.mort ? (p.vise(this.x, this.z, f.portee) ?? c) : c,
        a = Math.atan2(vis.x - this.x, vis.z - this.z);
      if (this.k === 'zaya') {
        const n = 1 + m.jets;
        for (let i = 0; i < n; i++) {
          const b = a + (i - (n - 1) / 2) * 0.24;
          p.tirs.droit(
            'email',
            true,
            this.x + Math.sin(a) * 0.55,
            1.0,
            this.z + Math.cos(a) * 0.55,
            b,
            17,
            f.portee + 1.4,
            d * (n > 1 ? 0.82 : 1),
            { ric: m.ricochet, s: 1 + m.force * 0.12, haut: 0, eclat: 0.45 },
          );
        }
        p.fx.bille('etoile', this.x + Math.sin(a) * 0.7, 1.05, this.z + Math.cos(a) * 0.7, {
          d: 0.12,
          s0: 0.5,
          s1: 1.1,
          c: OR,
        });
      } else if (this.k === 'himil') {
        const R = f.portee + 0.35;
        p.fx.marque(7, this.x, this.z, R * 2, R * 2, 0.24, couleur('#e9fbff'), {
          r: a,
          y: 0.6,
          suit: () => ({ x: this.x, z: this.z, r: a }),
        });
        let n = 0;
        for (const e of p.cibles()) {
          if (e.mort) continue;
          const dx = e.x - this.x,
            dz = e.z - this.z,
            q = Math.hypot(dx, dz) || 1;
          if (q > R + e.r || (q > e.r + 0.6 && Math.abs(tourne(Math.atan2(dx, dz) - a)) > 1.75)) continue;
          e.touche(p, d, dx / q, dz / q, 1.25);
          p.fx.impact(this.x + dx * 0.8, 0.9, this.z + dz * 0.8, undefined, 1.1);
          n++;
        }
        p.brise(this.x + Math.sin(a) * 1.3, this.z + Math.cos(a) * 1.3, 1.1);
        p.monde.tapis.retourne(this.x + Math.sin(a) * 1.2, this.z + Math.cos(a) * 1.2, 1.1, true, 0.05);
        if (n) {
          p.vue.secoue(0.1);
          p.fige(0.025);
        }
        for (let i = 0; i < m.jets; i++)
          p.tirs.droit('vague', true, this.x, 0.5, this.z, a + (i - (m.jets - 1) / 2) * 0.5, 11, 6.2, d * 0.6, {
            rayon: 0.75,
            c: EAU,
          });
      } else {
        const n = 1 + m.jets;
        for (let i = 0; i < n; i++) {
          const e = i ? 1.15 : 0,
            b = i * 2.1 + a;
          p.tirs.cloche(
            'pain',
            true,
            this.x + Math.sin(a) * 0.4,
            1.7,
            this.z + Math.cos(a) * 0.4,
            vis.x + Math.sin(b) * e,
            vis.z + Math.cos(b) * e,
            0.5 + i * 0.07,
            2.1,
            d * (i ? 0.7 : 1),
            1.3,
            { ric: m.ricochet },
          );
        }
      }
    });
  }

  // ---- grands coups. « yield » attend l'image suivante et rend sa durée
  private *zaya(p: Partie): Generator<void, void, number> {
    const f = this.f;
    f.geste('abat', { vitesse: 1.75, partiel: false });
    f.humeur = 'rage';
    this.inv = 1.2;
    f.tape(8);
    p.fx.poussiere(this.x, this.z, 6, 0.9);
    const c = p.vise(this.x, this.z, 6.5),
      ax = c ? borne((c.x - this.x) * 0.8, -4, 4) : this.vx * 0.5,
      az = c ? borne((c.z - this.z) * 0.8, -4, 4) : this.vz * 0.5;
    if (Math.hypot(ax, az) > 0.3) this.a = Math.atan2(ax, az);
    let t = 0;
    const D = 0.56;
    while (t < D) {
      const dt = yield;
      t += dt;
      const u = Math.min(1, t / D);
      this.y = 2.7 * (1 - (2 * u - 0.86) ** 2 / 1.3) * (u < 0.98 ? 1 : 0);
      this.y = Math.max(0, this.y);
      p.monde.deplace(this, (ax / D) * dt, (az / D) * dt, this.r);
      p.fx.bille('halo', this.x, this.y + 1, this.z, {
        d: 0.25,
        s0: 0.9,
        s1: 0.2,
        c: EMAUX[(Math.random() * 6) | 0],
        a: 0.6,
      });
    }
    this.y = 0;
    this.onde(p, 6.2, 52);
    f.tape(-12);
    yield* repos(0.2);
  }
  private *himil(p: Partie): Generator<void, void, number> {
    const f = this.f,
      c = p.vise(this.x, this.z, 9),
      a = c
        ? Math.atan2(c.x - this.x, c.z - this.z)
        : Math.hypot(this.vx, this.vz) > 0.5
          ? Math.atan2(this.vx, this.vz)
          : this.a;
    this.a = a;
    this.inv = 1.4;
    f.humeur = 'rage';
    f.joue('trotte', { vitesse: 2.2 });
    f.geste('fonce', { vitesse: 0.9, partiel: true });
    f.tape(6);
    let t = 0;
    const deja: Cible[] = [],
      d = 44 * parRang(this.rang) * p.mods.force;
    while (t < 0.62) {
      const dt = yield;
      t += dt;
      const v = 16.5;
      p.monde.deplace(this, Math.sin(a) * v * dt, Math.cos(a) * v * dt, this.r);
      p.monde.tapis.retourne(this.x, this.z, 1.7, true, 0.05);
      p.brise(this.x, this.z, 1.1);
      p.fx.trace(7, this.x, this.z, a, 4.2, 4.2, 0.7, EAU, 1);
      p.fx.poussiere(this.x, this.z, 1, 0.9, EAU, 0.7);
      for (const e of p.cibles()) {
        if (e.mort || deja.includes(e)) continue;
        const dx = e.x - this.x,
          dz = e.z - this.z;
        if (Math.hypot(dx, dz) > e.r + 1.25) continue;
        deja.push(e);
        const s = Math.sign(dx * Math.cos(a) - dz * Math.sin(a)) || 1;
        e.touche(p, d, Math.cos(a) * s * 0.8 + Math.sin(a) * 0.6, -Math.sin(a) * s * 0.8 + Math.cos(a) * 0.6, 3);
        p.fx.impact(e.x, 1, e.z, undefined, 1.5);
        p.vue.secoue(0.22);
        p.fige(0.035);
        p.son('choc', { x: e.x, v: 0.8 });
      }
    }
    f.geste('tourne', { vitesse: 2.1, partiel: false });
    this.onde(p, 3.4, 26);
    yield* repos(0.28);
  }
  private *modeste(p: Partie): Generator<void, void, number> {
    const f = this.f;
    f.joue('repos');
    f.geste('leve', { vitesse: 1.8, partiel: false });
    f.humeur = 'rit' in f.os ? 'joie' : 'joie';
    this.inv = 0.9;
    this.soigne(p, this.vieMax * 0.3);
    for (const a of p.allies) a.soigne(a.vieMax * 0.4);
    p.fx.marque(2, this.x, this.z, 7, 7, 0.6, VERT);
    const d = 26 * parRang(this.rang) * p.mods.force;
    yield* repos(0.28);
    for (let i = 0; i < 10; i++) {
      const l = p.cibles().filter((c) => !c.mort && Math.hypot(c.x - this.x, c.z - this.z) < 9),
        c = l.length ? l[(Math.random() * l.length) | 0] : null,
        b = Math.random() * 6.28,
        e = c ? Math.random() * 0.7 : 2 + Math.random() * 3.5,
        x = (c ? c.x : this.x) + Math.sin(b) * e,
        z = (c ? c.z : this.z) + Math.cos(b) * e;
      p.tirs.cloche('pain', true, x + 1.5, 11, z - 2.5, x, z, 0.5, 0.01, d, 1.7, { s: 1.5 });
      yield* repos(0.07);
    }
  }
  /** Frappe au sol : la couleur déferle et tout vole. */
  private onde(p: Partie, r: number, d: number) {
    const k = d * parRang(this.rang) * p.mods.force;
    p.monde.tapis.retourne(this.x, this.z, r, true, 0.07);
    p.zone(this.x, this.z, r * 0.78, k, 2.6);
    p.brise(this.x, this.z, r * 0.6);
    p.fx.marque(2, this.x, this.z, r * 2.3, r * 2.3, 0.55, couleur('#ffe9a0'));
    p.fx.marque(2, this.x, this.z, r * 1.5, r * 1.5, 0.4, this.teinte);
    p.fx.bille('etoile', this.x, 0.6, this.z, { d: 0.25, s0: 2.2, s1: 5 });
    p.fx.eclate(this.x, 0.3, this.z, 22, 6.5);
    p.fx.poussiere(this.x, this.z, 8, 1.2, couleur('#fff2d6'), 0.7);
    p.vue.secoue(0.6);
    p.fige(0.06);
    p.son('onde');
  }
  libere() {
    this.f.libere();
  }
}
function* repos(s: number): Generator<void, void, number> {
  let t = 0;
  while (t < s) t += yield;
}
const couleur0 = couleur('#1a1024');
