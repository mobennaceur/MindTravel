/* Les deux géants. Ils sont gris et furieux : chaque coup fait tomber une plaque d'Oubli et leur rend leur couleur. À zéro, ils redeviennent des amis.
   Leur esprit s'écrit comme une suite d'actes : « yield » attend l'image suivante. */
import * as T from 'three';
import { borne, entre, suit, suitAngle, tourne, TAU } from '../moteur/calcul.ts';
import { couleur, EMAUX } from '../moteur/effets.ts';
import { Figure } from '../moteur/figure.ts';
import type { Partie } from './partie.ts';
import type { Genre } from './ternes.ts';

type Acte = Generator<void, void, number>;
const ROUGE = couleur('#ff4a5e'),
  JAUNE = couleur('#ffe45c'),
  SPECTRE = couleur('#b79bff');
export const GEANTS = {
  elephant: {
    nom: ['Le colosse gris', 'The Grey Colossus'],
    vrai: ['Hanno', 'Hanno'],
    vie: 1500,
    r: 1.85,
    vitesse: 2.6,
    h: 5.2,
  },
  chien: {
    nom: ['Le gardien de cendre', 'The Ash Guardian'],
    vrai: ['Cavé', 'Cave'],
    vie: 1750,
    r: 1.4,
    vitesse: 4.6,
    h: 4.9,
  },
} as const;

export class Geant {
  readonly f: Figure;
  readonly r: number;
  a = 0;
  y = 0;
  vie: number;
  vieMax: number;
  recent = 1;
  mort = false;
  eveil = false;
  sonne = 0;
  private t = 0;
  private pas = 0;
  private allure = 0;
  private ec = 0;
  private acte: Acte;
  private mordu = 0;
  private fache = false;
  private p!: Partie;
  /** Poses voulues, suivies par ressort : pattes avant levées, tête, trompe, gueule. */
  private veut = { cabre: 0, tete: 0, cote: 0, trompe: 0, gueule: 0, tasse: 0, roule: 0 };
  private est = { ...this.veut };
  constructor(
    readonly k: 'elephant' | 'chien',
    public x: number,
    public z: number,
    force: number,
  ) {
    const g = GEANTS[k];
    this.r = g.r;
    this.vie = this.vieMax = g.vie * (force / 1.6);
    this.f = new Figure(k, [], { TACHES: '' });
    this.f.objet.scale.setScalar(k === 'elephant' ? 1.42 : 1.45);
    this.f.humeur = 'rage';
    this.f.mat.uniforms.colere.value = 0;
    this.f.vie = 0;
    this.f.objet.position.set(x, 0, z);
    this.acte = this[k]();
  }
  touche(p: Partie, d: number) {
    if (this.mort || !this.eveil) return false;
    const fort = this.sonne > 0;
    if (fort) d *= 1.7;
    this.vie -= d;
    this.ec = 1;
    this.f.tape(-0.9);
    p.fx.chiffre(
      this.x,
      this.y + 4.4,
      this.z + 0.6,
      String(Math.round(d)),
      fort ? JAUNE : undefined,
      fort ? 1.35 : 1.05,
    );
    p.fx.eclate(this.x + entre(-1, 1), this.y + entre(1.2, 2.6), this.z + 0.8, 2, 3.8, EMAUX, 0.9);
    p.son('geanttouche', { x: this.x, v: 0.55 });
    if (this.vie > 0) return false;
    this.vie = 0;
    this.mort = true;
    this.y = 0;
    this.sonne = 0;
    p.fx.eclate(this.x, 2, this.z, 46, 9, EMAUX, 1.6);
    p.fx.bille('etoile', this.x, 2, this.z, { d: 0.34, s0: 3.5, s1: 8.5, c: couleur('#fff0b0'), add: 0.7 });
    p.vue.secoue(1);
    p.fige(0.14);
    p.son('stele');
    this.f.humeur = 'joie';
    p.geantLibre();
    return true;
  }
  avance(p: Partie, dt: number) {
    this.p = p;
    this.t += dt;
    this.ec = Math.max(0, this.ec - dt * 7);
    this.f.eclat(this.ec * 0.16);
    this.recent += (borne(this.vie / this.vieMax, 0, 1) - this.recent) * Math.min(1, dt * 3);
    this.f.vie = suit(this.f.vie, this.mort ? 1 : (1 - this.vie / this.vieMax) * 0.92, this.mort ? 3 : 6, dt);
    this.f.mat.uniforms.colere.value = suit(
      this.f.mat.uniforms.colere.value as number,
      this.eveil && !this.mort ? 1 : 0,
      4,
      dt,
    );
    this.mordu -= dt;
    this.sonne = Math.max(0, this.sonne - dt);
    const x = this.x,
      z = this.z;
    if (this.mort) {
      this.a = suitAngle(this.a, Math.atan2(p.h.x - this.x, p.h.z - this.z), 3, dt);
      Object.assign(this.veut, {
        cabre: 0,
        tete: -0.25 + Math.sin(this.t * 5) * 0.12,
        cote: Math.sin(this.t * 3) * 0.25,
        trompe: -1,
        gueule: 0.6,
        tasse: 0,
        roule: 0,
      });
      if (p.monde.tapis.vif(this.x, this.z) === false) p.monde.tapis.retourne(this.x, this.z, 3, true);
    } else if (p.etat === 'joue') {
      this.acte.next(dt);
      if (this.eveil && this.mordu <= 0 && this.y < 0.6 && this.sonne <= 0)
        for (const c of p.proies()) {
          const dx = c.x - this.x,
            dz = c.z - this.z,
            d = Math.hypot(dx, dz) || 1;
          if (d > this.r + c.r + 0.05) continue;
          c.touche(p, 9 * p.forceEnnemis, dx / d, dz / d, 2);
          this.mordu = 0.8;
        }
    }
    const v = Math.hypot(this.x - x, this.z - z) / Math.max(dt, 1e-3);
    this.allure = suit(this.allure, this.y > 0.1 ? 0 : v, 10, dt);
    this.pas += dt * (this.k === 'elephant' ? 2.2 + this.allure * 1.05 : 2.6 + this.allure * 1.5);
    this.anime(p, dt);
  }
  private anime(p: Partie, dt: number) {
    const o = this.f.os,
      e = this.est,
      w = this.veut,
      gros = this.k === 'elephant';
    for (const k of Object.keys(e) as (keyof typeof e)[]) e[k] = suit(e[k], w[k], k === 'cabre' ? 13 : 9, dt);
    const m = borne(this.allure / 3, 0, 1),
      q = this.pas;
    o.corps.position.y =
      (gros ? 1.85 : 1.45) + Math.abs(Math.sin(q)) * 0.09 * m - e.tasse * 0.5 + Math.sin(this.t * 2) * 0.02;
    o.corps.rotation.set(-e.cabre * 0.62 + e.tasse * 0.05, 0, Math.sin(q) * 0.05 * m + e.roule);
    const cy: [string, number, number][] = gros
      ? [
          ['fl', 0, 1],
          ['br', 0.25, 1],
          ['fr', 0.5, 1],
          ['bl', 0.75, 1],
        ]
      : [
          ['fl', 0, 1],
          ['fr', 0.15, 1],
          ['bl', 0.5, 1],
          ['br', 0.65, 1],
        ];
    for (const [n, d] of cy) {
      const a = q + d * TAU,
        av = n[0] === 'f',
        s = Math.sin(a) * (gros ? 0.42 : 0.72) * m;
      o['patte.' + n].rotation.x = s + (av ? -e.cabre * 0.75 : e.cabre * 0.6) + e.tasse * (av ? -0.5 : 0.65);
      o['bas.' + n].rotation.x =
        Math.max(0, Math.cos(a)) * (gros ? 0.5 : 0.8) * m + (av ? e.cabre * 1.1 : 0) + e.tasse * (av ? 0.8 : -0.9);
    }
    o.tete.rotation.set(
      e.tete + e.cabre * 0.35 + Math.sin(this.t * 1.7) * 0.03,
      e.cote,
      Math.sin(q) * 0.05 * m + (this.sonne ? Math.sin(this.t * 6) * 0.14 : 0),
    );
    o.machoire.rotation.x = e.gueule * 0.55;
    for (const [s, k] of [
      ['l', 1],
      ['r', -1],
    ] as const) {
      const b = Math.sin(this.t * (this.mort ? 7 : 2.4) + (k > 0 ? 0 : 0.4)) * (gros ? 0.16 : 0.08);
      if (gros) o['oreille.' + s].rotation.y = k * (b - 0.15 * e.cabre - (this.fache ? 0.2 : 0));
      else o['oreille.' + s].rotation.set(this.allure > 5 ? -0.6 : b, 0, -k * b);
    }
    if (gros)
      for (let i = 0; i < 5; i++)
        o['trompe' + i].rotation.set(
          e.trompe * (i ? 0.42 : 0.5) + Math.sin(this.t * 1.9 - i * 0.7) * 0.07,
          0,
          Math.sin(this.t * 1.3 - i * 0.8) * 0.09 * (1 + (this.mort ? 1 : 0)),
        );
    if (!gros) o.cou.rotation.x = e.tete * 0.5 - e.cabre * 0.1;
    const nq = gros ? 2 : 3;
    for (let i = 0; i < nq; i++)
      o['queue' + i].rotation.set(
        gros ? 0.1 : -0.1,
        0,
        Math.sin(this.t * (this.mort ? 13 : 3) - i * 0.6) * (this.mort ? 0.5 : 0.18),
      );
    this.f.regard.set(borne(tourne(Math.atan2(p.h.x - this.x, p.h.z - this.z) - this.a), -1, 1), -0.35);
    this.f.objet.position.set(this.x, this.y, this.z);
    this.f.objet.rotation.y = this.a;
    this.f.avance(dt);
    p.fx.trace(6, this.x, this.z, 0, this.r * 4.4, this.r * 4.4, 0, couleur0, 0.4);
    if (this.sonne > 0.2)
      for (let i = 0; i < 4; i++) {
        const a = this.t * 4 + (i * TAU) / 4;
        p.fx.signe(
          'brille',
          this.x + Math.sin(this.a) * 1.3 + Math.cos(a) * 1.1,
          this.y + GEANTS[this.k].h,
          this.z + Math.cos(this.a) * 1.3 + Math.sin(a) * 1.1,
          0.75,
          JAUNE,
        );
      }
  }

  // ---- actes communs
  private *dure(s: number, f?: (u: number, dt: number) => void): Acte {
    let t = 0;
    while (t < s) {
      const dt = yield;
      t += dt;
      f?.(Math.min(1, t / s), dt);
    }
  }
  private vers(v = 4, dt = 0.016) {
    this.a = suitAngle(this.a, Math.atan2(this.p.h.x - this.x, this.p.h.z - this.z), v, dt);
  }
  private get d() {
    return Math.hypot(this.p.h.x - this.x, this.p.h.z - this.z);
  }
  private *reveil(): Acte {
    while (this.d > 12.5) yield;
    this.eveil = true;
    this.p.geantEveille();
    yield* this.crie(1.5);
  }
  private *crie(s: number): Acte {
    const p = this.p;
    p.son(this.k === 'elephant' ? 'barrit' : 'hurle', { x: this.x });
    Object.assign(this.veut, { tete: -0.55, trompe: -1.35, gueule: 1 });
    let q = 0;
    yield* this.dure(s, (_, dt) => {
      this.vers(3, dt);
      p.vue.secoue(dt * 2.1);
      q -= dt;
      if (q < 0) {
        q = 0.28;
        p.fx.marque(2, this.x + Math.sin(this.a) * 1.6, this.z + Math.cos(this.a) * 1.6, 13, 13, 0.6, SPECTRE);
      }
    });
    Object.assign(this.veut, { tete: 0, trompe: 0, gueule: 0 });
  }
  private *marche(s: number, garde = 3.9): Acte {
    const p = this.p,
      v = GEANTS[this.k].vitesse * (this.fache ? 1.3 : 1),
      cote = Math.random() < 0.5 ? 1 : -1;
    let e = 0;
    yield* this.dure(s, (_, dt) => {
      this.vers(3.4, dt);
      const pres = this.d < garde,
        a = this.a + (pres ? cote * 1.5 : 0);
      const k = v * dt * (pres ? 0.5 : 1);
      p.monde.deplace(this, Math.sin(a) * k, Math.cos(a) * k, this.r * 0.85);
      e -= dt;
      if (e < 0) {
        e = this.k === 'elephant' ? 0.42 : 0.3;
        p.eteint(this.x, this.z, this.r + 0.4);
        if (this.k === 'elephant') {
          p.vue.secoue(0.09);
          p.son('pas', { x: this.x, v: 0.6 });
        }
        p.fx.poussiere(this.x, this.z, 2, 0.8);
      }
    });
  }
  private frappeRond(x: number, z: number, r: number, d: number, recul = 2.4) {
    const p = this.p;
    p.eteint(x, z, r + 1, 0.05);
    p.fx.marque(2, x, z, r * 2.3, r * 2.3, 0.45, SPECTRE);
    p.fx.poussiere(x, z, 10, 1.5);
    p.fx.eclate(x, 0.3, z, 14, 6, GRIS, 1.3);
    p.vue.secoue(0.6);
    p.brise(x, z, r);
    p.son('ecrase', { x });
    for (const c of p.proies()) {
      const dx = c.x - x,
        dz = c.z - z,
        q = Math.hypot(dx, dz);
      if (q < r + c.r * 0.4) c.touche(p, d * p.forceEnnemis, dx / (q || 1), dz / (q || 1), recul);
    }
  }
  private *appel(l: string): Acte {
    const p = this.p;
    yield* this.crie(0.8);
    for (const g of l) {
      if (p.ternes.length > 7) break;
      const a = entre(0, TAU);
      p.nait(g as Genre, p.h.x + Math.sin(a) * entre(4, 6), p.h.z + Math.cos(a) * entre(4, 6));
    }
  }
  private *assomme(s: number): Acte {
    this.sonne = s;
    this.veut.tasse = 0.7;
    this.veut.tete = 0.5;
    this.f.humeur = 'mal';
    this.p.avis('sonne');
    yield* this.dure(s);
    this.veut.tasse = this.veut.tete = 0;
    this.f.humeur = 'rage';
  }
  private *colere(l: string): Acte {
    if (this.fache || this.vie > this.vieMax * 0.5) return;
    this.fache = true;
    yield* this.crie(1.2);
    yield* this.appel(l);
  }
  /** Fonce droit devant après l'avoir montré. S'assomme contre un mur. */
  private *fonce(prepare: number, v: number, L: number, d: number): Acte {
    const p = this.p,
      gros = this.k === 'elephant';
    p.son('vise', { x: this.x });
    p.fx.bille('alerte', this.x, GEANTS[this.k].h + 0.7, this.z, { d: 0.7, s0: 1, s1: 1.7, c: ROUGE, add: 0 });
    this.veut.tasse = 0.35;
    this.veut.tete = 0.35;
    const l = this.r * 2 + 0.3;
    yield* this.dure(prepare, (u, dt) => {
      if (u < 0.62) this.vers(7, dt);
      p.fx.trace(
        1,
        this.x + (Math.sin(this.a) * L) / 2,
        this.z + (Math.cos(this.a) * L) / 2,
        this.a,
        l,
        L,
        u,
        ROUGE,
        0.95,
      );
      if (Math.random() < 0.3) p.fx.poussiere(this.x - Math.sin(this.a) * 1.6, this.z - Math.cos(this.a) * 1.6, 1, 1);
    });
    this.veut.tasse = 0;
    p.son('charge', { x: this.x });
    let fait = 0,
      mur = false;
    const deja: unknown[] = [];
    while (fait < L && !mur) {
      const dt = yield,
        s = v * dt;
      fait += s;
      mur = p.monde.deplace(this, Math.sin(this.a) * s, Math.cos(this.a) * s, this.r * 0.8) && fait > 2;
      p.eteint(this.x, this.z, this.r + 0.5);
      p.brise(this.x, this.z, this.r + 0.4);
      p.fx.poussiere(this.x, this.z, 1, 1.3);
      for (const c of p.proies()) {
        const dx = c.x - this.x,
          dz = c.z - this.z;
        if (deja.includes(c) || Math.hypot(dx, dz) > this.r + c.r + 0.25) continue;
        deja.push(c);
        const k = Math.sign(dx * Math.cos(this.a) - dz * Math.sin(this.a)) || 1;
        c.touche(p, d * p.forceEnnemis, Math.cos(this.a) * k, -Math.sin(this.a) * k, 3);
      }
    }
    this.veut.tete = 0;
    if (mur) {
      p.vue.secoue(0.9);
      p.son('choc', { x: this.x });
      p.fx.eclate(this.x + Math.sin(this.a) * 1.4, 1.6, this.z + Math.cos(this.a) * 1.4, 16, 6, GRIS, 1.4);
      yield* this.assomme(gros ? 2.7 : 2.2);
    }
  }

  // ---- l'éléphant
  private *elephant(): Acte {
    while (!this.p) yield;
    yield* this.reveil();
    let n = 0;
    for (;;) {
      yield* this.marche(entre(1, 1.8) * (this.fache ? 0.6 : 1));
      yield* this.colere('tttc');
      n++;
      if (this.d < 5.8 && Math.random() < 0.75) yield* this.pietine();
      else if (n % 2) {
        yield* this.fonce(this.fache ? 0.75 : 1, 14, 13, 20);
        if (this.fache && !this.sonne) yield* this.fonce(0.6, 15, 13, 20);
      } else if (Math.random() < 0.72 || this.p.ternes.length > 5) yield* this.souffle();
      else yield* this.appel('ttt');
    }
  }
  private *pietine(): Acte {
    const p = this.p,
      D = this.fache ? 0.7 : 0.95;
    p.son('vise', { x: this.x });
    this.veut.cabre = 1;
    this.veut.trompe = -1.2;
    let x = 0,
      z = 0;
    yield* this.dure(D, (u, dt) => {
      if (u < 0.5) this.vers(4, dt);
      x = this.x + Math.sin(this.a) * 2;
      z = this.z + Math.cos(this.a) * 2;
      p.fx.trace(0, x, z, 0, 8, 8, u, ROUGE, 0.95);
    });
    this.veut.cabre = -0.1;
    this.veut.trompe = 0;
    yield* this.dure(0.09);
    this.frappeRond(x, z, 4, 22);
    yield* this.dure(0.35);
    this.veut.cabre = 0;
  }
  private *souffle(): Acte {
    const p = this.p,
      n = this.fache ? 3 : 2;
    this.veut.trompe = 0.9;
    this.veut.tete = 0.2;
    p.son('inspire', { x: this.x });
    yield* this.dure(0.6, (_, dt) => this.vers(6, dt));
    for (let k = 0; k < n; k++) {
      this.veut.trompe = -0.75;
      p.son('crache', { x: this.x });
      const a = this.a,
        L = this.d;
      for (let i = -2; i <= 2; i++) {
        const b = a + i * 0.3 + entre(-0.05, 0.05),
          l = i ? L + entre(-1, 1.4) : L;
        p.crache(
          this.x + Math.sin(a) * 3.2,
          2.9,
          this.z + Math.cos(a) * 3.2,
          this.x + Math.sin(b) * l,
          this.z + Math.cos(b) * l,
          13 * p.forceEnnemis,
          0.95,
          1.2,
        );
      }
      yield* this.dure(0.45, (_, dt) => this.vers(5, dt));
      this.veut.trompe = 0.6;
      yield* this.dure(0.3, (_, dt) => this.vers(5, dt));
    }
    this.veut.trompe = this.veut.tete = 0;
    yield* this.dure(0.5);
  }

  // ---- le chien
  private *chien(): Acte {
    while (!this.p) yield;
    yield* this.reveil();
    let n = 0;
    for (;;) {
      yield* this.marche(entre(0.7, 1.3) * (this.fache ? 0.6 : 1), 4);
      yield* this.colere('ttcc');
      n++;
      const k = n % 4;
      if (k === 1) {
        for (let i = 0; i < (this.fache ? 4 : 3); i++) yield* this.bond();
        yield* this.assomme(this.fache ? 1.6 : 2);
      } else if (k === 2) yield* this.aboie();
      else if (k === 3) yield* this.fonce(this.fache ? 0.6 : 0.8, 17, 14, 18);
      else if (Math.random() < 0.6 || this.p.ternes.length > 5) yield* this.os();
      else yield* this.appel('tttt');
    }
  }
  private *bond(): Acte {
    const p = this.p,
      x0 = this.x,
      z0 = this.z;
    this.veut.tasse = 0.8;
    p.son('grogne', { x: this.x });
    const D = this.fache ? 0.42 : 0.55;
    // jamais hors du sol, même quand le héros longe le bord
    const { x: bx, z: bz } = p.monde.retombe(p.h.x + p.h.vx * 0.25, p.h.z + p.h.vz * 0.25, this.r, this);
    yield* this.dure(D, (u, dt) => {
      this.a = suitAngle(this.a, Math.atan2(bx - this.x, bz - this.z), 12, dt);
      p.fx.trace(0, bx, bz, 0, 5, 5, u * 0.55, ROUGE, 0.95);
    });
    this.veut.tasse = 0;
    this.veut.gueule = 1;
    this.veut.cabre = 0.5;
    yield* this.dure(0.42, (u) => {
      this.x = x0 + (bx - x0) * u;
      this.z = z0 + (bz - z0) * u;
      this.y = 2.6 * 4 * u * (1 - u);
      p.fx.trace(0, bx, bz, 0, 5, 5, 0.55 + u * 0.45, ROUGE, 0.95);
    });
    this.y = 0;
    this.veut.cabre = this.veut.gueule = 0;
    this.f.tape(-5);
    this.frappeRond(bx, bz, 2.5, 17);
    yield* this.dure(0.22);
  }
  private *aboie(): Acte {
    const p = this.p;
    for (let k = 0; k < (this.fache ? 4 : 3); k++) {
      this.veut.tete = 0.25;
      yield* this.dure(this.fache ? 0.3 : 0.42, (u, dt) => {
        this.vers(6, dt);
        p.fx.trace(4, this.x, this.z, this.a, 17, 17, u, ROUGE, 0.75);
      });
      this.veut.tete = -0.3;
      this.veut.gueule = 1;
      p.son('aboie', { x: this.x });
      p.vue.secoue(0.3);
      for (let i = -2; i <= 2; i++)
        p.tirs.droit(
          'son',
          false,
          this.x + Math.sin(this.a) * 1.6,
          1,
          this.z + Math.cos(this.a) * 1.6,
          this.a + i * 0.27,
          8.4,
          9.5,
          11 * p.forceEnnemis,
          { rayon: 0.55 },
        );
      yield* this.dure(0.2);
      this.veut.gueule = 0;
    }
    this.veut.tete = 0;
    yield* this.dure(0.5);
  }
  private *os(): Acte {
    const p = this.p;
    yield* this.crie(0.6);
    for (let i = 0; i < (this.fache ? 12 : 8); i++) {
      const a = entre(0, TAU),
        r = i % 3 ? entre(0.6, 3.6) : 0,
        x = p.h.x + p.h.vx * 0.5 + Math.sin(a) * r,
        z = p.h.z + p.h.vz * 0.5 + Math.cos(a) * r;
      p.tirs.cloche('os', false, x + 2, 12, z - 3, x, z, 0.95, 0.01, 14 * p.forceEnnemis, 1.25, { s: 1.5 });
      yield* this.dure(0.17, (_, dt) => this.vers(3, dt));
    }
    yield* this.dure(0.5);
  }
  libere() {
    this.f.libere();
  }
}
const GRIS = ['#6b658e', '#8e88b2', '#474166'].map((h) => new T.Color(h)),
  couleur0 = couleur('#1a1024');
