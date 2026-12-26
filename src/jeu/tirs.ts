/* Tout ce qui vole : tesselles, pains, amphores, crachats, vagues, os. Droit devant, ou en cloche avec un cercle au sol qui dit où ça tombe. */
import * as T from 'three';
import { entre } from '../moteur/calcul.ts';
import { couleur, EMAUX } from '../moteur/effets.ts';
import { Lot } from '../moteur/lot.ts';
import type { Cible, Partie } from './partie.ts';

export type Vol = 'email' | 'vague' | 'son' | 'pain' | 'amphore' | 'crachat' | 'os';
type Tir = {
  g: Vol;
  ami: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  /** Départ et arrivée des tirs en cloche. */
  x0: number;
  y0: number;
  z0: number;
  bx: number;
  bz: number;
  haut: number;
  t: number;
  d: number;
  degats: number;
  rayon: number;
  s: number;
  c: T.Color;
  ric: number;
  /** Part des dégâts qui touche aussi les voisins. */
  eclat: number;
  deja: unknown[];
  a: number;
};
const ROUGE = couleur('#ff4a5e'),
  BLANC = couleur('#ffffff'),
  CHAUD = couleur('#ffb347'),
  EAU = couleur('#7ff0ff'),
  SPECTRE = couleur('#b79bff'),
  GRIS = ['#6b658e', '#8e88b2', '#474166'].map((h) => new T.Color(h));

export class Tirs {
  private l: Tir[] = [];
  readonly groupe = new T.Group();
  private lots = {
    pain: new Lot('pain', 40),
    amphore: new Lot('amphore', 24),
    crachat: new Lot('eclat', 60),
    os: new Lot('os', 24),
  };
  constructor() {
    for (const k of Object.values(this.lots)) this.groupe.add(k.o);
  }
  get n() {
    return this.l.length;
  }
  vide() {
    this.l = [];
  }
  droit(
    g: Vol,
    ami: boolean,
    x: number,
    y: number,
    z: number,
    a: number,
    v: number,
    portee: number,
    degats: number,
    o: Partial<Tir> = {},
  ) {
    if (this.l.length > 90) return;
    this.l.push({
      g,
      ami,
      x,
      y,
      z,
      vx: Math.sin(a) * v,
      vz: Math.cos(a) * v,
      x0: x,
      y0: y,
      z0: z,
      bx: 0,
      bz: 0,
      haut: 0,
      t: 0,
      d: portee / v,
      degats,
      rayon: 0.32,
      s: 1,
      c: EMAUX[(Math.random() * EMAUX.length) | 0],
      ric: 0,
      eclat: 0,
      deja: [],
      a,
      ...o,
    });
  }
  cloche(
    g: Vol,
    ami: boolean,
    x: number,
    y: number,
    z: number,
    bx: number,
    bz: number,
    d: number,
    haut: number,
    degats: number,
    rayon: number,
    o: Partial<Tir> = {},
  ) {
    if (this.l.length > 90) return;
    this.l.push({
      g,
      ami,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      x0: x,
      y0: y,
      z0: z,
      bx,
      bz,
      haut,
      t: 0,
      d,
      degats,
      rayon,
      s: 1,
      c: BLANC,
      ric: 0,
      eclat: 0,
      deja: [],
      a: entre(0, 6),
      ...o,
    });
  }
  avance(p: Partie, dt: number) {
    const fx = p.fx;
    for (const k of Object.values(this.lots)) k.debut();
    const l = this.l;
    // une victoire vide le ciel : on s'arrête là
    for (let i = l.length; i-- && l === this.l;) {
      const q = l[i];
      q.t += dt;
      const u = q.t / q.d;
      if (q.haut) {
        if (u >= 1) {
          l.splice(i, 1);
          this.tombe(p, q);
          continue;
        }
        q.x = q.x0 + (q.bx - q.x0) * u;
        q.z = q.z0 + (q.bz - q.z0) * u;
        q.y = q.y0 + (0.2 - q.y0) * u + q.haut * 4 * u * (1 - u);
        if (!q.ami) fx.trace(0, q.bx, q.bz, 0, q.rayon * 2, q.rayon * 2, u, ROUGE, 0.95);
        fx.trace(6, q.x, q.z, 0, 0.8, 0.8, 0, NOIR, 0.35);
        if (q.g === 'crachat') {
          this.lots.crachat.met(q.x, q.y, q.z, q.t * 9, 1.7, 1.7, 1, 0, 1, 0, q.t * 11);
          fx.lueur(q.x, q.y, q.z, 1.1, SPECTRE, 0.75);
          if (Math.random() < 0.5) fx.bille('halo', q.x, q.y, q.z, { d: 0.3, s0: 0.5, s1: 0.1, c: SPECTRE, a: 0.5 });
        } else {
          const l = this.lots[q.g as 'pain' | 'amphore' | 'os'];
          l.met(q.x, q.y, q.z, q.t * 6 + q.a, q.g === 'amphore' ? 0.62 : q.s, undefined, 1, 0, 1, 0, q.t * 9);
          if (q.g === 'pain') {
            fx.lueur(q.x, q.y, q.z, 0.95, CHAUD, 0.55);
            if (Math.random() < 0.6)
              fx.bille('halo', q.x, q.y, q.z, { d: 0.28, s0: 0.42, s1: 0.08, c: CHAUD, a: 0.7, vy: 0.6 });
          }
        }
        continue;
      }
      q.x += q.vx * dt;
      q.z += q.vz * dt;
      if (u >= 1 || p.monde.mur(q.x, q.z)) {
        l.splice(i, 1);
        if (q.ami && q.g === 'email') {
          p.monde.tapis.retourne(q.x, q.z, 0.55, true, 0.05);
          fx.bille('brille', q.x, q.y, q.z, { d: 0.2, s0: 0.6, s1: 0.1, c: q.c });
        }
        continue;
      }
      let fini = false;
      if (q.ami) {
        for (const c of p.cibles()) {
          if (c.mort || q.deja.includes(c)) continue;
          const dx = c.x - q.x,
            dz = c.z - q.z,
            m = c.r + q.rayon;
          if (dx * dx + dz * dz > m * m) continue;
          const v = Math.hypot(q.vx, q.vz);
          c.touche(p, q.degats, q.vx / v, q.vz / v, q.g === 'vague' ? 1.4 : 0.5);
          q.deja.push(c);
          fx.impact(q.x + dx * 0.4, q.y, q.z + dz * 0.4, BLANC, q.s);
          if (q.g === 'vague') continue;
          fx.eclate(q.x, q.y, q.z, 3, 3, [q.c], 0.7);
          p.monde.tapis.retourne(c.x, c.z, 0.7, true, 0.05);
          fini = true;
          if (q.eclat)
            for (const v2 of p.cibles()) {
              if (v2 === c || v2.mort) continue;
              const ex = v2.x - q.x,
                ez = v2.z - q.z,
                e = Math.hypot(ex, ez) || 1;
              if (e < v2.r + 0.95) v2.touche(p, q.degats * q.eclat, ex / e, ez / e, 0.4);
            }
          if (q.ric > 0) {
            const s = p.vise(q.x, q.z, 5.5, q.deja as Cible[]);
            if (s) {
              q.ric--;
              q.t = 0;
              q.a = Math.atan2(s.x - q.x, s.z - q.z);
              q.vx = Math.sin(q.a) * v;
              q.vz = Math.cos(q.a) * v;
              q.d = 6 / v;
              q.degats *= 0.75;
              fini = false;
            }
          }
          break;
        }
        if (!fini) p.brise(q.x, q.z, 0.3);
      } else
        for (const c of p.proies()) {
          const dx = c.x - q.x,
            dz = c.z - q.z,
            m = c.r + q.rayon;
          if (q.deja.includes(c) || dx * dx + dz * dz > m * m) continue;
          const v = Math.hypot(q.vx, q.vz);
          c.touche(p, q.degats, q.vx / v, q.vz / v, 0.7);
          q.deja.push(c);
          fini = q.g !== 'son';
        }
      if (fini) {
        l.splice(i, 1);
        continue;
      }
      if (q.g === 'email') {
        fx.cube(q.x, q.y, q.z, 1.25 * q.s, q.t * 16, q.a, q.c, 0.15);
        fx.lueur(q.x, q.y, q.z, 0.95 * q.s, q.c, 0.65);
        if (Math.random() < 0.7) fx.bille('halo', q.x, q.y, q.z, { d: 0.2, s0: 0.45 * q.s, s1: 0.05, c: q.c, a: 0.8 });
      } else if (q.g === 'vague') {
        p.monde.tapis.retourne(q.x, q.z, q.rayon, true, 0.03);
        fx.trace(
          7,
          q.x - Math.sin(q.a) * 0.9,
          q.z - Math.cos(q.a) * 0.9,
          q.a,
          2.7 * q.s,
          2.7 * q.s,
          0.62 + u * 0.3,
          EAU,
          0.95,
        );
      } else {
        p.eteint(q.x, q.z, q.rayon);
        fx.trace(7, q.x - Math.sin(q.a) * 0.7, q.z - Math.cos(q.a) * 0.7, q.a, 2.6, 2.6, 0.62 + u * 0.3, SPECTRE, 1);
      }
    }
    for (const k of Object.values(this.lots)) k.fin();
  }
  private tombe(p: Partie, q: Tir) {
    const fx = p.fx,
      x = q.bx,
      z = q.bz;
    if (q.ami) {
      const dur = q.g === 'pain' ? 1 : 0.8;
      p.monde.tapis.retourne(x, z, q.rayon + 0.25, true, 0.05);
      p.zone(x, z, q.rayon, q.degats, 0.9);
      fx.bille('etoile', x, 0.5, z, { d: 0.17, s0: q.rayon * 0.8, s1: q.rayon * 1.6, c: CHAUD, add: 0.6 });
      fx.marque(2, x, z, q.rayon * 2.2, q.rayon * 2.2, 0.32, CHAUD, { a: 0.8 });
      fx.eclate(x, 0.3, z, 6, 3.6 * dur, q.g === 'pain' ? MIE : EMAUX, 0.8);
      fx.poussiere(x, z, 2, 0.7, couleur('#ffe9c9'), 0.6);
      p.son(q.g === 'pain' ? 'pain' : 'casse', { x, v: 0.8 });
      if (q.ric > 0) {
        const s = p.vise(x, z, 5, []);
        const a = Math.atan2(x - q.x0, z - q.z0);
        const bx = s ? s.x : x + Math.sin(a) * 2.2,
          bz = s ? s.z : z + Math.cos(a) * 2.2;
        this.cloche(q.g, true, x, 0.4, z, bx, bz, 0.42, 1.5, q.degats * 0.6, q.rayon * 0.9, {
          ric: q.ric - 1,
          s: q.s * 0.85,
        });
      }
      return;
    }
    p.eteint(x, z, q.rayon + 0.2, 0.04);
    for (const c of p.proies()) {
      const dx = c.x - x,
        dz = c.z - z,
        d = Math.hypot(dx, dz);
      if (d < q.rayon + c.r * 0.5) c.touche(p, q.degats, dx / (d || 1), dz / (d || 1), 1);
    }
    p.brise(x, z, q.rayon * 0.7);
    fx.eclate(x, 0.3, z, 7, 3.6, GRIS);
    fx.marque(2, x, z, q.rayon * 2.2, q.rayon * 2.2, 0.3, SPECTRE);
    fx.poussiere(x, z, 3, 0.7);
    p.son('tombe', { x, v: 0.7 });
  }
  libere() {
    for (const k of Object.values(this.lots)) k.libere();
    this.groupe.removeFromParent();
  }
}
const NOIR = couleur('#1a1024'),
  MIE = ['#e0a04c', '#fff0d0', '#c77a2e'].map((h) => new T.Color(h));
