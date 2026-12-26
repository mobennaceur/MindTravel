/* Les Ternes : des tesselles mortes qui éteignent la mosaïque. Quatre façons de se battre, chacune annoncée avant de faire mal. */
import * as T from 'three';
import { borne, entre, suitAngle, TAU } from '../moteur/calcul.ts';
import { couleur, EMAUX } from '../moteur/effets.ts';
import { Lot } from '../moteur/lot.ts';
import type { Partie } from './partie.ts';

export type Genre = 't' | 'c' | 'b' | 'e';
export const TERNES: Record<
  Genre,
  { vie: number; degats: number; r: number; h: number; butin: number; points: number; lot: string }
> = {
  t: { vie: 20, degats: 8, r: 0.42, h: 0.95, butin: 2, points: 7, lot: 'terne' },
  c: { vie: 40, degats: 12, r: 0.48, h: 1.55, butin: 4, points: 13, lot: 'cracheur' },
  b: { vie: 80, degats: 18, r: 0.68, h: 1.6, butin: 6, points: 22, lot: 'belier' },
  e: { vie: 135, degats: 15, r: 0.66, h: 2.3, butin: 8, points: 28, lot: 'eteignoir' },
};
const GRIS = ['#6b658e', '#8e88b2', '#474166', '#ff3f6e'].map((h) => new T.Color(h)),
  ROUGE = couleur('#ff4a5e'),
  Y = new T.Vector3(0, 1, 0),
  AX = new T.Vector3(),
  Q = new T.Quaternion(),
  M = new T.Matrix4(),
  V = new T.Vector3(),
  E = new T.Vector3();

export class Terne {
  vie: number;
  vieMax: number;
  recent = 1;
  readonly r: number;
  readonly degats: number;
  a: number;
  /** Naissance : il sort du sol. */
  ne = 0;
  mort = false;
  private t = 0;
  private etat: 'va' | 'vise' | 'frappe' | 'souffle' | 'sonne' = 'va';
  private roule = 1;
  private q = new T.Quaternion();
  private dx = 0;
  private dz = 0;
  private x0 = 0;
  private z0 = 0;
  private yaw0 = 0;
  eclat = 0;
  ecrase = 1;
  private ev = 0;
  private px = 0;
  private pz = 0;
  private recharge = entre(0.8, 2.2);
  private mordu = 0;
  private hauteur = 0;
  constructor(
    readonly g: Genre,
    public x: number,
    public z: number,
    force: number,
  ) {
    const s = TERNES[g];
    this.vie = this.vieMax = s.vie * (1 + (force - 1) * 0.75);
    this.degats = s.degats * (1 + (force - 1) * 0.6);
    this.r = s.r;
    this.a = entre(0, TAU);
    this.sur = { x, z };
  }
  /** Reçoit un coup. Rend vrai s'il en meurt. */
  touche(p: Partie, d: number, dx = 0, dz = 0, recul = 1) {
    if (this.mort || this.ne < 0.35) return false;
    this.vie -= d;
    this.eclat = 1;
    this.ev -= 5;
    const m = { t: 1, c: 0.7, b: 0.25, e: 0.18 }[this.g] * recul;
    this.px += dx * 5.5 * m;
    this.pz += dz * 5.5 * m;
    p.fx.chiffre(this.x, TERNES[this.g].h + 0.3, this.z, String(Math.round(d)));
    if (this.vie > 0) {
      p.son('touche', { v: 0.5, x: this.x });
      return false;
    }
    this.meurt(p);
    return true;
  }
  meurt(p: Partie, gain = true) {
    if (this.mort) return;
    this.mort = true;
    const s = TERNES[this.g],
      gros = this.g === 't' ? 1 : 1.6;
    p.fx.eclate(this.x, s.h * 0.5, this.z, this.g === 't' ? 9 : 16, 4.6 * gros ** 0.5, EMAUX, gros ** 0.4);
    p.fx.eclate(this.x, s.h * 0.5, this.z, 5, 3.4, GRIS);
    p.fx.bille('etoile', this.x, s.h * 0.5, this.z, { d: 0.2, s0: 1.3 * gros, s1: 2.5 * gros });
    p.fx.marque(2, this.x, this.z, 3.6 * gros, 3.6 * gros, 0.35, couleur('#fff2c4'));
    p.monde.tapis.retourne(this.x, this.z, 1.1 + 0.35 * gros, true, 0.07);
    p.son(this.g === 't' ? 'casse' : 'cassegros', { x: this.x });
    if (gain) p.tue(this);
  }
  private saute(p: Partie, bx: number, bz: number, v: number, dt: number) {
    // le cube bascule d'arête en arête : une pause, une bascule, un claquement
    this.roule += dt * v;
    if (this.roule >= 1) {
      this.finRoule(p);
      this.roule = 0;
      this.x0 = this.x;
      this.z0 = this.z;
      const a = Math.atan2(bx, bz);
      this.yaw0 = a - this.a;
      this.q.premultiply(Q.setFromAxisAngle(Y, this.yaw0));
      this.a = a;
      this.dx = bx;
      this.dz = bz;
      this.ecrase = 0.9;
    }
    const u = borne((this.roule - 0.12) / 0.78, 0, 1),
      ph = (u * u * (3 - 2 * u) * Math.PI) / 2,
      c = 0.4;
    const av = c - c * Math.cos(ph) + c * Math.sin(ph);
    this.x = this.x0 + this.dx * av;
    this.z = this.z0 + this.dz * av;
    this.hauteur = c * (Math.sin(ph) + Math.cos(ph)) - c;
  }
  private finRoule(p: Partie) {
    if (this.dx || this.dz) {
      this.q.premultiply(Q.setFromAxisAngle(AX.set(this.dz, 0, -this.dx), Math.PI / 2)).normalize();
      this.x = this.x0 + this.dx * 0.8;
      this.z = this.z0 + this.dz * 0.8;
      p.eteint(this.x, this.z, 0.55);
      p.fx.poussiere(this.x, this.z, 1, 0.35);
      p.son('toc', { v: 0.16, x: this.x });
      this.ev = -3.5;
    }
    this.hauteur = 0;
  }
  avance(p: Partie, dt: number) {
    this.t += dt;
    this.eclat = Math.max(0, this.eclat - dt * 7);
    this.recent += (borne(this.vie / this.vieMax, 0, 1) - this.recent) * Math.min(1, dt * 5);
    this.ev += ((1 - this.ecrase) * 260 - this.ev * 14) * dt;
    this.ecrase = borne(this.ecrase + this.ev * dt, 0.5, 1.6);
    if (this.ne < 1) {
      this.ne = Math.min(1, this.ne + dt * 1.9);
      if (this.ne >= 1) p.eteint(this.x, this.z, 0.8);
      return;
    }
    // recul des coups reçus
    if (this.px || this.pz) {
      const q = { x: this.x, z: this.z };
      p.monde.deplace(q, this.px * dt, this.pz * dt, this.r * 0.8);
      this.x0 += q.x - this.x;
      this.z0 += q.z - this.z;
      this.x = q.x;
      this.z = q.z;
      const f = Math.exp(-9 * dt);
      this.px *= f;
      this.pz *= f;
      if (Math.abs(this.px) + Math.abs(this.pz) < 0.05) this.px = this.pz = 0;
    }
    const but = p.proie(this.x, this.z),
      dx = but.x - this.x,
      dz = but.z - this.z,
      d = Math.hypot(dx, dz) || 1,
      vue = d < 9 && p.voit(this.x, this.z, but.x, but.z);
    this.mordu -= dt;
    if (p.braise && p.monde.tapis.vif(this.x, this.z) && Math.hypot(p.h.x - this.x, p.h.z - this.z) < 7) {
      const e = this.vie;
      this.vie -= p.braise * dt;
      if (Math.floor(e / 5) !== Math.floor(this.vie / 5))
        p.fx.bille('halo', this.x, 0.2, this.z, { vy: 1.6, d: 0.4, s0: 0.7, s1: 0.1, c: couleur('#ff9a3c') });
      if (this.vie <= 0) return this.meurt(p);
    }
    if (d < this.r + but.r + 0.22 && this.mordu <= 0 && this.etat !== 'sonne' && this.g !== 'b') {
      this.mordu = 0.95;
      but.touche(p, this.degats, dx / d, dz / d);
      this.ev -= 4;
    }
    let bx = dx / d,
      bz = dz / d;
    if (!vue) {
      const s = p.chemin.pente(this.x, this.z);
      if (s) [bx, bz] = s;
    }
    // les Ternes ne s'empilent pas
    for (const o of p.ternes) {
      if (o === this || o.mort) continue;
      const ex = this.x - o.x,
        ez = this.z - o.z,
        e = Math.hypot(ex, ez),
        m = this.r + o.r + 0.12;
      if (e < m && e > 1e-3) {
        const k = ((m - e) / e) * Math.min(1, dt * 7);
        if (!p.monde.ouvert(this.x + ex * k, this.z + ez * k)) continue;
        this.x += ex * k;
        this.z += ez * k;
        this.x0 += ex * k;
        this.z0 += ez * k;
      }
    }
    if (this.g === 't') {
      if (d > this.r + but.r + 0.05 || this.roule < 1) {
        const j = Math.sin(this.t * 1.7 + this.x0) * 0.35,
          n = Math.hypot(bx - bz * j, bz + bx * j) || 1;
        this.saute(p, (bx - bz * j) / n, (bz + bx * j) / n, 4 + p.i * 0.14 + Math.min(0.8, p.niveau * 0.1), dt);
      } else this.a = suitAngle(this.a, Math.atan2(bx, bz), 8, dt);
      const q = { x: this.x, z: this.z };
      if (p.monde.pousse(q, 0.34)) {
        if (!p.monde.ouvert(q.x, q.z)) Object.assign(q, this.sur);
        this.x0 += q.x - this.x;
        this.z0 += q.z - this.z;
        this.x = q.x;
        this.z = q.z;
      }
      if (p.monde.ouvert(this.x, this.z)) {
        this.sur.x = this.x;
        this.sur.z = this.z;
      }
      return;
    }
    if (this.g === 'c') return this.crache(p, dt, but, bx, bz, d, vue);
    if (this.g === 'b') return this.charge(p, dt, but, bx, bz, d, vue);
    this.eteins(p, dt, bx, bz, d);
  }
  private marche(p: Partie, bx: number, bz: number, v: number, dt: number, bond = 7) {
    p.monde.deplace(this, bx * v * dt, bz * v * dt, this.r);
    this.a = suitAngle(this.a, Math.atan2(bx, bz), 7, dt);
    const s = Math.sin(this.t * bond);
    this.hauteur = Math.abs(s) * 0.16;
    if (Math.sign(s) !== Math.sign(Math.sin((this.t - dt) * bond))) {
      this.ev -= 2.6;
      p.eteint(this.x, this.z, this.r + 0.25);
      if (this.g !== 'c') p.fx.poussiere(this.x, this.z, 1, 0.5);
    }
  }
  private crache(
    p: Partie,
    dt: number,
    but: { x: number; z: number; vx?: number; vz?: number },
    bx: number,
    bz: number,
    d: number,
    vue: boolean,
  ) {
    this.recharge -= dt;
    if (this.etat === 'vise') {
      this.a = suitAngle(this.a, Math.atan2(bx, bz), 9, dt);
      this.ecrase = 1 + Math.sin(Math.min(1, this.recharge2 / 0.5) * Math.PI) * 0.22;
      this.recharge2 += dt;
      if (this.recharge2 > 0.5) {
        this.etat = 'va';
        this.recharge = entre(2.3, 3.3);
        this.ev = 7;
        const k = 0.75;
        p.crache(
          this.x + bx * 0.5,
          0.95,
          this.z + bz * 0.5,
          but.x + (but.vx ?? 0) * k,
          but.z + (but.vz ?? 0) * k,
          this.degats,
        );
        p.son('crache', { x: this.x });
      }
      return;
    }
    if (vue && d < 7.6 && this.recharge <= 0) {
      this.etat = 'vise';
      this.recharge2 = 0;
      return;
    }
    const v = d < 3.6 ? -2 : d > 6.2 || !vue ? 2.1 : 0;
    if (v) this.marche(p, bx * Math.sign(v), bz * Math.sign(v), Math.abs(v), dt);
    if (v <= 0) this.a = suitAngle(this.a, Math.atan2(bx, bz), 7, dt);
    if (!v) this.hauteur *= 0.9;
  }
  private recharge2 = 0;
  /** Dernière place sûre. */
  private sur = { x: 0, z: 0 };
  private charge(
    p: Partie,
    dt: number,
    but: {
      x: number;
      z: number;
      r: number;
      touche: (p: Partie, d: number, dx: number, dz: number, r?: number) => void;
    },
    bx: number,
    bz: number,
    d: number,
    vue: boolean,
  ) {
    this.recharge -= dt;
    if (this.etat === 'vise') {
      if (this.recharge2 < 0.5) this.a = suitAngle(this.a, Math.atan2(bx, bz), 8, dt);
      this.recharge2 += dt;
      this.x += Math.sin(this.t * 60) * 0.02;
      this.dx = Math.sin(this.a);
      this.dz = Math.cos(this.a);
      p.fx.trace(
        1,
        this.x + this.dx * 4.6,
        this.z + this.dz * 4.6,
        this.a,
        1.5,
        8.4,
        this.recharge2 / 0.85,
        ROUGE,
        0.9,
      );
      if (this.recharge2 > 0.85) {
        this.etat = 'frappe';
        this.recharge2 = 0;
        p.son('charge', { x: this.x });
      }
      return;
    }
    if (this.etat === 'frappe') {
      const v = 13.5;
      this.recharge2 += dt;
      const mur = p.monde.deplace(this, this.dx * v * dt, this.dz * v * dt, this.r * 0.9);
      p.eteint(this.x, this.z, 0.9);
      if (Math.random() < 0.6) p.fx.poussiere(this.x, this.z, 1, 0.7);
      if (Math.hypot(but.x - this.x, but.z - this.z) < this.r + but.r + 0.2 && this.mordu <= 0) {
        this.mordu = 1;
        but.touche(p, this.degats, this.dx, this.dz, 2.4);
      }
      if (mur || this.recharge2 > 0.66) {
        this.etat = 'sonne';
        this.recharge2 = mur ? 1.7 : 0.7;
        if (mur) {
          p.son('choc', { x: this.x });
          p.vue.secoue(0.35);
          this.ev = -9;
        }
      }
      return;
    }
    if (this.etat === 'sonne') {
      this.recharge2 -= dt;
      if (this.recharge2 > 0.4)
        for (let i = 0; i < 3; i++) {
          const a = this.t * 5 + (i * TAU) / 3;
          p.fx.signe('brille', this.x + Math.cos(a) * 0.6, 1.95, this.z + Math.sin(a) * 0.6, 0.4, couleur('#ffe45c'));
        }
      if (this.recharge2 <= 0) {
        this.etat = 'va';
        this.recharge = entre(1, 1.8);
      }
      return;
    }
    if (vue && d < 7 && this.recharge <= 0) {
      this.etat = 'vise';
      this.recharge2 = 0;
      p.son('vise', { x: this.x });
      p.fx.bille('alerte', this.x, 2.3, this.z, { d: 0.6, s0: 0.5, s1: 1, c: ROUGE, add: 0 });
      return;
    }
    if (d > 2.6) this.marche(p, bx, bz, 2.5, dt, 9);
    else this.a = suitAngle(this.a, Math.atan2(bx, bz), 6, dt);
  }
  private eteins(p: Partie, dt: number, bx: number, bz: number, d: number) {
    this.recharge -= dt;
    if (this.recharge <= 0) {
      this.recharge = 4.4;
      this.ev = 8;
      p.eteint(this.x, this.z, 3.3, 0.09);
      p.fx.marque(2, this.x, this.z, 7, 7, 0.55, couleur('#b79bff'));
      p.son('souffle', { x: this.x });
    }
    if (d > 1.1) this.marche(p, bx, bz, 1.5, dt, 5);
  }
  /** Annonce de naissance, puis montée hors du sol. */
  dessine(l: Record<string, Lot>, p: Partie) {
    const s = TERNES[this.g],
      n = this.ne,
      y = n < 1 ? -s.h * (1 - n) ** 2 * 1.2 : 0;
    if (n < 1) p.fx.trace(6, this.x, this.z, 0, 1.8, 1.8, 0, couleur('#1a1024'), 0.6);
    const e = 1 / Math.sqrt(this.ecrase);
    if (this.g === 't') {
      const u = borne((this.roule - 0.12) / 0.78, 0, 1),
        ph = this.roule < 1 ? (u * u * (3 - 2 * u) * Math.PI) / 2 : 0;
      Q.setFromAxisAngle(AX.set(this.dz, 0, -this.dx), ph).multiply(this.q);
      M.compose(V.set(this.x, y + this.hauteur + 0.4 * this.ecrase, this.z), Q, E.set(e, this.ecrase, e));
      // le modèle est posé au sol : on le recentre avant de le faire tourner
      M.multiply(C);
      l.terne.metM(M, 1, 0, 1, this.eclat);
      const av = 0.4 * (Math.abs(Math.cos(ph)) + Math.abs(Math.sin(ph))) + 0.03,
        cx = Math.sin(this.a),
        cz = Math.cos(this.a);
      l['terne-face'].met(
        this.x + cx * av,
        y + this.hauteur + 0.42,
        this.z + cz * av,
        this.a,
        0.92,
        0.92 * this.ecrase,
        1,
        0,
        1,
        this.eclat,
      );
      return;
    }
    l[s.lot].met(
      this.x,
      y + this.hauteur,
      this.z,
      this.a,
      e,
      this.ecrase,
      1,
      0,
      1,
      this.eclat,
      this.etat === 'vise' && this.g === 'b' ? 0.12 : 0,
      this.etat === 'sonne' ? Math.sin(this.t * 9) * 0.08 : 0,
    );
  }
}
const C = new T.Matrix4().makeTranslation(0, -0.4, 0);
