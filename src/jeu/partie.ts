/* Une partie : tout ce qui vit dans un niveau, et les règles. L'image est faite ailleurs (vue), les écrans aussi (ui). */
import * as T from 'three';
import { borne, entre, suit, TAU } from '../moteur/calcul.ts';
import { couleur, EMAUX, Effets } from '../moteur/effets.ts';
import { Lot } from '../moteur/lot.ts';
import { lumiere } from '../moteur/matiere.ts';
import type { Vue } from '../moteur/vue.ts';
import { Allie } from './allies.ts';
import { Chemin } from './chemin.ts';
import { mods, PALIERS, tire as tireDons, type Don } from './dons.ts';
import { Geant, GEANTS } from './geants.ts';
import { ALLIES, parRang, type Hero, type Metier } from './heros.ts';
import { Joueur } from './joueur.ts';
import { Monde } from './monde.ts';
import { NIVEAUX, type Niveau } from './niveaux.ts';
import { Stele } from './steles.ts';
import { Terne, TERNES, type Genre } from './ternes.ts';
import { Tirs } from './tirs.ts';

export type Etat = 'arrive' | 'joue' | 'don' | 'perd' | 'gagne' | 'fini';
export type Cible = {
  x: number;
  z: number;
  r: number;
  mort: boolean;
  touche(p: Partie, d: number, dx?: number, dz?: number, recul?: number): boolean;
};
export type Proie = {
  x: number;
  z: number;
  r: number;
  vx: number;
  vz: number;
  touche(p: Partie, d: number, dx?: number, dz?: number, recul?: number): void;
};
export type Bilan = {
  niveau: number;
  gagne: boolean;
  part: number;
  amis: number;
  amisMax: number;
  tesselles: number;
  etoiles: [boolean, boolean, boolean];
  temps: number;
  tues: number;
};
/** Ce que la partie raconte au reste de l'application. */
export type Ecoute = {
  don(l: Don[]): void;
  fin(b: Bilan): void;
  avis(quoi: string, x?: number): void;
  son(nom: string, o?: { v?: number; x?: number; n?: number }): void;
};
/** Part de la mosaïque à repeindre avant la fin pour la troisième étoile. */
export const partDe = (n: Niveau) => n.part ?? 0.9;
const OR = couleur('#ffd23f'),
  ROUGE = couleur('#ff4a5e'),
  BLANC = couleur('#ffffff');
type Butin = {
  k: 't' | 'c';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  c: T.Color;
  a: number;
};
export type But = { x: number; z: number; k: 'stele' | 'treuil' | 'geant' };

export class Partie {
  readonly n: Niveau;
  readonly monde: Monde;
  readonly scene = new T.Group();
  readonly fx: Effets;
  readonly tirs = new Tirs();
  readonly h: Joueur;
  readonly allies: Allie[] = [];
  readonly steles: Stele[] = [];
  ternes: Terne[] = [];
  geant: Geant | null = null;
  readonly chemin: Chemin;
  private versBut: Chemin;
  mods = mods();
  pris: Record<string, number> = {};
  etat: Etat = 'arrive';
  /** Temps du monde (s'arrête quand on choisit un don ou qu'on met en pause). */
  t = 0;
  /** Temps depuis le début de l'état en cours, en secondes réelles. */
  te = 0;
  temps = 0;
  points = 0;
  niveau = 0;
  tesselles = 0;
  tues = 0;
  degats = 0;
  /** Distance parcourue : le premier niveau attend que l'on bouge. */
  chemine = 0;
  serie = 0;
  private serieT = 0;
  private butins: Butin[] = [];
  private lots: Record<string, Lot>;
  private pains = new Lot('pain', 24);
  private tard: { t: number; f: () => void }[] = [];
  private vagues: { x: number; z: number; l: string }[] = [];
  private cib: Cible[] = [];
  private pro: Proie[] = [];
  private quandChemin = 0;
  private gele = 0;
  /** Vitesse du temps : 1 d'ordinaire. */
  ralenti = 1;
  veutRalenti = 1;
  private dons = 0;
  /** Les trois cartes en ce moment. */
  offre: Don[] = [];
  private tourne = 0;
  but: But | null = null;
  private fleche = 0;
  private notes = 0;
  private notesT = 0;
  private atterri = false;
  readonly depart: { x: number; z: number };
  readonly forceEnnemis: number;
  readonly forceAllies: number;

  constructor(
    readonly vue: Vue,
    scene: T.Scene,
    readonly i: number,
    hero: Hero,
    rang: number,
    readonly ecoute: Ecoute,
    /** Première partie de la vie du joueur. */
    readonly premiere = false,
  ) {
    const n = (this.n = NIVEAUX[i]);
    lumiere.temps.value = 0;
    this.monde = new Monde(n);
    this.monde.sert(scene);
    this.fx = new Effets();
    this.h = new Joueur(hero, rang);
    this.ecran();
    this.forceEnnemis = 1 + (n.force - 1) * 0.75;
    this.forceAllies = 1 + (n.force - 1) * 0.8;
    const pt = this.monde.points,
      d = pt.find((q) => q.c === '@')!;
    this.depart = d;
    for (const q of pt) {
      if (q.c === 'S') {
        const s = new Stele(q.x, q.z, n.stele);
        this.steles.push(s);
        this.monde.bloque(s);
      } else if (q.c in ALLIES) this.allies.push(new Allie(q.c as Metier, q.x, q.z, this.forceAllies));
      else if (n.vagues[q.c] && q.c !== 'K') this.vagues.push({ x: q.x, z: q.z, l: n.vagues[q.c] });
      else if (q.c === 'G') this.geant = new Geant(n.geant!, q.x, q.z, n.force);
    }
    this.lots = {
      terne: new Lot('terne', 44),
      'terne-face': new Lot('terne-face', 44, {}, false),
      cracheur: new Lot('cracheur', 18),
      belier: new Lot('belier', 12),
      eteignoir: new Lot('eteignoir', 10),
      stele: new Lot('stele', 6),
      eclat: new Lot('eclat', 36),
    };
    for (const l of Object.values(this.lots)) this.scene.add(l.o);
    this.scene.add(
      this.monde.groupe,
      this.h.f.objet,
      this.fx.groupe,
      this.tirs.groupe,
      this.pains.o,
      ...this.allies.map((a) => a.f.objet),
    );
    if (this.geant) this.scene.add(this.geant.f.objet);
    scene.add(this.scene);
    this.monde.refais();
    this.chemin = new Chemin(this.monde.L, this.monde.H, (x, z) => this.monde.passe(x, z));
    this.versBut = new Chemin(this.monde.L, this.monde.H, (x, z) => this.monde.passe(x, z));
    this.chemin.calcule(d.x, d.z);
    Object.assign(this.h, { x: d.x, z: d.z, y: 14, a: Math.PI });
    this.h.vieMax = this.h.vieMaxDe(this);
    this.choisitBut();
    const b = this.but!;
    vue.but.set(b.x, 0.8, b.z + 1.2);
    vue.largeur = this.geant ? 10 : 7.5;
    vue.incline = 0.78;
    vue.tour = 0;
    vue.saute();
    // toutes les poses de départ, pour la première image
    for (const a of this.allies) a.f.avance(0.01);
  }

  // ---- ce que les autres demandent
  son(nom: string, o?: { v?: number; x?: number; n?: number }) {
    this.ecoute.son(nom, o?.x === undefined ? o : { ...o, x: borne((o.x - this.vue.but.x) / 7, -1, 1) });
  }
  avis(q: string, x?: number) {
    this.ecoute.avis(q, x);
  }
  plusTard(s: number, f: () => void) {
    this.tard.push({ t: this.t + s, f });
  }
  /** Arrêt très bref : le coup se sent. */
  fige(s: number) {
    this.gele = Math.max(this.gele, s);
  }
  get braise() {
    return this.mods.braise * parRang(this.h.rang);
  }
  cibles() {
    return this.cib;
  }
  proies() {
    return this.pro;
  }
  proie(x: number, z: number): Proie {
    let m = 1e9,
      o: Proie = this.h;
    for (const p of this.pro) {
      const d = Math.hypot(p.x - x, p.z - z) * (p === this.h ? 0.8 : 1);
      if (d < m) ((m = d), (o = p));
    }
    return o;
  }
  voit(x0: number, z0: number, x1: number, z1: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4);
    for (let i = 1; i < n; i++) if (this.monde.mur(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false;
    return true;
  }
  /** La cible la plus proche à portée et en vue. */
  vise(x: number, z: number, portee: number, sauf?: Cible[], prefere?: Cible | null): Cible | null {
    let m = 1e9,
      o: Cible | null = null;
    for (const c of this.cib) {
      if (c.mort || sauf?.includes(c)) continue;
      const d = Math.hypot(c.x - x, c.z - z) - c.r;
      if (d > portee) continue;
      const v = d * (c === prefere ? 0.72 : 1) + (c instanceof Stele ? 1.5 : 0);
      if (v < m && this.voit(x, z, c.x, c.z)) ((m = v), (o = c));
    }
    return o;
  }
  tire(x: number, y: number, z: number, c: { x: number; z: number }, d: number, o: { couleur: string; s: number }) {
    const a = Math.atan2(c.x - x, c.z - z);
    this.tirs.droit('email', true, x + Math.sin(a) * 0.4, y, z + Math.cos(a) * 0.4, a, 15, 7, d, {
      c: new T.Color(o.couleur),
      s: o.s,
    });
    this.son('jet', { v: 0.3, x });
  }
  lobe(x: number, y: number, z: number, bx: number, bz: number, d: number, r: number, g: 'amphore' | 'pain') {
    this.tirs.cloche(g, true, x, y, z, bx, bz, 0.6, 2, d, r);
  }
  crache(x: number, y: number, z: number, bx: number, bz: number, d: number, duree = 1.0, r = 1.15) {
    this.tirs.cloche('crachat', false, x, y, z, bx, bz, duree, 2.6, d, r);
  }
  /** Dégâts en rond aux ennemis, avec recul. */
  zone(x: number, z: number, r: number, d: number, recul = 1) {
    for (const c of [...this.cib]) {
      if (c.mort) continue;
      const dx = c.x - x,
        dz = c.z - z,
        q = Math.hypot(dx, dz);
      if (q > r + c.r) continue;
      c.touche(this, d, dx / (q || 1), dz / (q || 1), recul);
    }
  }
  eteint(x: number, z: number, r: number, onde = 0.05) {
    if (this.etat === 'joue' || this.etat === 'arrive') this.monde.tapis.retourne(x, z, r, false, onde);
  }
  brise(x: number, z: number, r: number) {
    for (const f of this.monde.fragiles) {
      if (!f.intact || Math.hypot(f.x - x, f.z - z) > r + f.r) continue;
      f.intact = false;
      this.monde.debloque(f);
      this.monde.refais();
      this.quandChemin = 0;
      if (this.but) this.versBut.calcule(this.but.x, this.but.z);
      this.monde.poseFragiles();
      this.fx.eclate(f.x, 0.5, f.z, 10, 4.2, f.nom === 'amphore' ? CUITE : BOIS, 1.1);
      this.fx.poussiere(f.x, f.z, 4, 0.8);
      this.monde.tapis.retourne(f.x, f.z, 1.1, true, 0.05);
      this.son(f.nom === 'amphore' ? 'amphore' : 'caisse', { x: f.x });
      this.seme(f.x, f.z, f.nom === 'amphore' ? 3 : 5);
      if (Math.random() < (this.h.vie < this.h.vieMax * 0.7 ? 0.5 : 0.12)) this.seme(f.x, f.z, 1, 'c');
    }
  }
  seme(x: number, z: number, n: number, k: 't' | 'c' = 't') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = entre(1.6, 4);
      this.butins.push({
        k,
        x,
        y: 0.6,
        z,
        vx: Math.sin(a) * v,
        vy: entre(5, 8),
        vz: Math.cos(a) * v,
        t: 0,
        c: EMAUX[(Math.random() * EMAUX.length) | 0],
        a,
      });
    }
  }
  nait(g: Genre, x: number, z: number) {
    if (this.ternes.length > 34) return null;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * TAU,
        X = i ? x + Math.sin(a) * i * 0.35 : x,
        Z = i ? z + Math.cos(a) * i * 0.35 : z;
      if (!this.monde.ouvert(X, Z) || Math.hypot(X - this.h.x, Z - this.h.z) < 1.8) continue;
      const m = new Terne(g, X, Z, this.n.force);
      this.monde.pousse(m, m.r);
      this.ternes.push(m);
      this.son('nait', { x: X, v: 0.4 });
      this.fx.poussiere(X, Z, 4, 0.8);
      return m;
    }
    return null;
  }
  tue(m: Terne) {
    const s = TERNES[m.g];
    this.tues++;
    this.serie = this.serieT > 0 ? this.serie + 1 : 1;
    this.serieT = 1.6;
    if (this.serie === 4 || this.serie === 8 || this.serie === 13) this.avis('serie', this.serie);
    this.gagne(s.points);
    this.h.gagne(0.035 + s.points * 0.0016, this);
    this.seme(m.x, m.z, s.butin);
    if (Math.random() < (this.h.vie < this.h.vieMax * 0.45 ? 0.2 : 0.05)) this.seme(m.x, m.z, 1, 'c');
    if (this.mods.eclat) {
      const x = m.x,
        z = m.z,
        k = this.mods.eclat;
      this.plusTard(0.09, () => {
        this.fx.marque(2, x, z, 4 + k, 4 + k, 0.35, OR);
        this.fx.eclate(x, 0.5, z, 8, 5);
        this.monde.tapis.retourne(x, z, 1.7 + k * 0.4, true, 0.05);
        this.zone(x, z, 1.5 + k * 0.4, 13 * k * parRang(this.h.rang), 1);
      });
    }
  }
  peint(n: number) {
    this.gagne(n * 0.055);
  }
  tinte(v: number) {
    this.notes = this.notesT > 0 ? Math.min(14, this.notes + 1) : 0;
    this.notesT = 0.5;
    this.son('tesselle', { n: this.notes, v: 0.35 + v * 0.08 });
  }
  blesse(d: number) {
    this.degats += d;
    this.avis('blesse');
  }
  private gagne(v: number) {
    if (this.etat !== 'joue' || this.niveau >= PALIERS.length) return;
    this.points += v;
    if (this.points >= PALIERS[this.niveau]) {
      this.niveau++;
      this.dons++;
    }
  }
  /** Part du palier en cours, de 0 à 1. */
  get palier() {
    const a = this.niveau ? PALIERS[this.niveau - 1] : 0,
      b = PALIERS[this.niveau] ?? a + 1;
    return this.niveau >= PALIERS.length ? 1 : borne((this.points - a) / (b - a), 0, 1);
  }
  get part() {
    return this.monde.tapis.vives / this.monde.tapis.total;
  }
  get libres() {
    return this.allies.filter((a) => a.libre).length;
  }
  libere(a: Allie) {
    this.gagne(12);
    this.avis('ami:' + a.m);
  }
  choisit(d: Don) {
    d.fait(this.mods);
    this.pris[d.id] = (this.pris[d.id] ?? 0) + 1;
    this.h.vieMax = this.h.vieMaxDe(this);
    if (this.mods.soin) {
      this.h.soigne(this, this.mods.soin);
      this.mods.soin = 0;
    }
    this.etat = 'joue';
    this.h.inv = 0.7;
    this.ralenti = 0.25;
    this.zone(this.h.x, this.h.z, 2.8, 1, 2.4);
    this.monde.tapis.retourne(this.h.x, this.h.z, 3.2, true, 0.06);
    this.fx.marque(2, this.h.x, this.h.z, 7, 7, 0.5, OR);
    this.fx.eclate(this.h.x, 0.6, this.h.z, 14, 5);
    this.son('don');
  }
  steleBrisee(s: Stele) {
    this.monde.debloque(s);
    this.monde.refais();
    this.gagne(38);
    this.seme(s.x, s.z, 12);
    this.seme(s.x, s.z, 1, 'c');
    this.veutRalenti = 1;
    this.ralenti = 0.3;
    const reste = this.steles.filter((q) => !q.mort).length;
    if (!reste) this.victoire(s.x, s.z);
    else {
      this.avis('stele', reste);
      this.choisitBut();
    }
  }
  geantEveille() {
    this.avis('geant');
  }
  geantLibre() {
    this.seme(this.geant!.x, this.geant!.z, 26);
    this.victoire(this.geant!.x, this.geant!.z);
  }
  private partFin = 0;
  private victoire(x: number, z: number) {
    if (this.etat === 'fini' || this.etat === 'gagne') return;
    // tombé à l'instant où la dernière stèle cède : la couleur qui déferle le relève
    if (this.h.mort) this.h.releve();
    this.partFin = this.part;
    this.etat = 'gagne';
    this.te = 0;
    this.ralenti = 0.25;
    this.ternes.forEach((m, i) => this.plusTard(0.15 + i * 0.05, () => m.meurt(this, false)));
    this.tirs.vide();
    this.plusTard(0.25, () => {
      this.monde.tapis.retourne(x, z, 90, true, 0.05);
      for (let i = 1; i < 4; i++) this.fx.marque(2, x, z, 24 * i, 24 * i, 0.5 + i * 0.4, OR);
      this.son('deferle');
    });
    this.avis('gagne');
  }
  perd() {
    this.etat = 'perd';
    this.te = 0;
    this.ralenti = 0.22;
    this.fx.eclate(this.h.x, 1, this.h.z, 12, 4, GRIS);
    this.son('petrifie');
    this.avis('perd');
  }
  bilan(gagne: boolean): Bilan {
    const amis = this.libres;
    return {
      niveau: this.i,
      gagne,
      part: gagne ? this.partFin : this.part,
      amis,
      amisMax: this.allies.length,
      tesselles: this.tesselles,
      etoiles: [gagne, gagne && amis === this.allies.length, gagne && this.partFin >= partDe(this.n)],
      temps: this.temps,
      tues: this.tues,
    };
  }
  /** L'objectif : la stèle la plus proche que l'on peut atteindre ; sinon ce qui ouvre la route. */
  private choisitBut() {
    this.but = null;
    if (this.geant) this.but = { x: this.geant.x, z: this.geant.z, k: 'geant' };
    else {
      let m = 65535;
      for (const s of this.steles) {
        if (s.mort) continue;
        let d = 65535;
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          d = Math.min(d, this.chemin.distance(s.x + a, s.z + b));
        if (d < m) ((m = d), (this.but = { x: s.x, z: s.z, k: 'stele' }));
      }
      const t = this.monde.treuil;
      if (!this.but && t && this.monde.herse!.ouverte === 0) this.but = { x: t.x, z: t.z, k: 'treuil' };
      if (!this.but) {
        const s = this.steles.find((q) => !q.mort);
        if (s) this.but = { x: s.x, z: s.z, k: 'stele' };
      }
    }
    if (this.but && this.versBut) this.versBut.calcule(this.but.x, this.but.z);
  }

  /** À chaque changement de taille ou de finesse de l'image. */
  ecran() {
    this.fx.ecran(this.vue.w, this.vue.h);
    this.h.f.grain = 4.6 * this.vue.rendu.getPixelRatio();
  }
  // ---- une image
  avance(reel: number, sx: number, sz: number) {
    this.te += reel;
    this.ralenti = suit(this.ralenti, this.veutRalenti, this.etat === 'gagne' || this.etat === 'perd' ? 1.6 : 6, reel);
    let dt = reel * this.ralenti;
    if (this.gele > 0) {
      this.gele -= reel;
      dt *= 0.06;
    }
    if (this.etat === 'don') dt = 0;
    this.t += dt;
    lumiere.temps.value = this.t;
    const fini = this.fx.avance(dt, (x, z) => this.monde.surSol(x, z)),
      h = this.h,
      joue = this.etat === 'joue';
    // les listes du tour
    this.cib.length = 0;
    for (const m of this.ternes) if (!m.mort && m.ne > 0.35) this.cib.push(m);
    for (const s of this.steles) if (!s.mort && s.eveil) this.cib.push(s);
    if (this.geant && this.geant.eveil && !this.geant.mort) this.cib.push(this.geant);
    this.pro.length = 0;
    if (!h.mort) this.pro.push(h);
    for (const a of this.allies) if (a.reveille) this.pro.push(a);
    for (let i = this.tard.length; i--;) {
      const q = this.tard[i];
      if (q.t > this.t) continue;
      this.tard.splice(i, 1);
      q.f();
    }
    if (dt > 0 || this.etat !== 'don') {
      const x0 = h.x,
        z0 = h.z;
      if (joue) {
        this.temps += dt;
        h.avance(this, dt, sx, sz);
        this.chemine += Math.hypot(h.x - x0, h.z - z0);
      } else if (this.etat === 'arrive') this.arrive(dt);
      else if (this.etat === 'perd') this.petrifie(dt);
      else this.fete(dt);
      this.serieT -= dt;
      this.notesT -= dt;
      if (this.t > this.quandChemin) {
        this.quandChemin = this.t + 0.25;
        this.chemin.calcule(h.x, h.z);
      }
      let n = 0;
      for (const a of this.allies) if (a.reveille) n++;
      let r = 0;
      for (const a of this.allies) a.avance(this, dt, a.reveille ? r++ : 0, n);
      for (const m of this.ternes) if (!m.mort) m.avance(this, dt);
      if (this.ternes.some((m) => m.mort)) this.ternes = this.ternes.filter((m) => !m.mort);
      for (const s of this.steles) s.avance(this, dt);
      this.geant?.avance(this, dt);
      this.tirs.avance(this, dt);
      this.ramasse(dt);
      if (joue) this.regles(dt);
    } else h.pose(this, 0);
    this.monde.suis(this.t);
    this.monde.tapis.envoie();
    this.monde.etendue.vie(suit(this.vieMer, borne(this.part * 1.15, 0, 1), 2, dt));
    this.vieMer = borne(this.part * 1.15, 0, 1);
    this.dessine();
    fini();
    this.camera(reel);
  }
  private vieMer = 0;
  /** Part de l'écran libre au-dessus de la feuille de fin, et part de la largeur qu'elle prend quand elle est à droite. */
  libre = 0.54;
  /** Part cachée, en haut, par l'encoche et l'heure. */
  tete = 0;
  cote = 0;
  private regles(dt: number) {
    const h = this.h;
    // embuscades
    for (let i = this.vagues.length; i--;) {
      const v = this.vagues[i];
      if (Math.hypot(v.x - h.x, v.z - h.z) > 5.6 || this.chemin.distance(v.x, v.z) > 9) continue;
      this.vagues.splice(i, 1);
      this.vague(v.l, v.x, v.z);
    }
    // le treuil et sa grille
    const K = this.monde.treuil,
      D = this.monde.herse;
    if (K && D && D.ouverte < 1) {
      if (D.ouverte === 0) {
        const pres = Math.hypot(K.x - h.x, K.z - h.z) < 1.75;
        this.tourne = borne(this.tourne + (pres ? dt / 1.1 : -dt * 0.7), 0, 1);
        if (pres) {
          K.o.rotation.y += dt * 4;
          this.fx.trace(0, K.x, K.z, 0, 3, 3, this.tourne, OR, 0.95);
          if (Math.random() < dt * 9) this.son('cran', { x: K.x, v: 0.6 });
        }
        this.fx.trace(3, K.x, K.z, 0, 3, 3, this.t * 0.9, OR, 0.85);
        if (this.tourne >= 1) {
          D.ouverte = 0.001;
          this.son('grille', { x: D.x });
          this.avis('grille');
          this.vague(this.n.vagues.K ?? '', D.x, D.z + 4);
        }
      } else {
        D.ouverte = Math.min(1, D.ouverte + dt * 0.9);
        D.o.position.y = -2.9 * D.ouverte;
        K.o.rotation.y += dt * 6;
        this.vue.secoue(dt * 0.8);
        this.fx.poussiere(D.x + entre(-1.5, 1.5), D.z, 1, 0.7);
        if (D.ouverte >= 1) {
          this.monde.barre(false);
          this.monde.refais();
          this.chemin.calcule(h.x, h.z);
          this.choisitBut();
        }
      }
    }
    // la flèche au sol montre la route quand l'objectif est loin
    const b = this.but;
    if (b) {
      if (this.geant) Object.assign(b, { x: this.geant.x, z: this.geant.z });
      const loin = Math.hypot(b.x - h.x, b.z - h.z);
      this.fleche = suit(this.fleche, loin > 6.5 && this.ternes.length < 3 ? 1 : 0, 5, dt);
      const p = loin > 6.5 ? this.versBut.pente(h.x, h.z) : null;
      if (p && this.fleche > 0.02) this.cap = p;
      if (this.fleche > 0.02) {
        const a = Math.atan2(this.cap[0], this.cap[1]),
          e = 1.95 + Math.sin(this.t * 6) * 0.14;
        this.fx.trace(5, h.x + this.cap[0] * e, h.z + this.cap[1] * e, a, 1.75, 1.75, 0, NUIT, this.fleche * 0.85);
        this.fx.trace(5, h.x + this.cap[0] * e, h.z + this.cap[1] * e, a, 1.3, 1.3, 0, OR, this.fleche);
      }
    }
    if (this.dons && !h.occupe && !this.gele) {
      const l = tireDons(this.pris, this.libres, this.h.k);
      this.dons--;
      if (l.length) {
        this.etat = 'don';
        this.te = 0;
        this.offre = l;
        this.ecoute.don(l);
      }
    }
  }
  private cap: [number, number] = [0, -1];
  private vague(l: string, x: number, z: number) {
    if (l) this.avis('embuscade');
    [...l].forEach((g, i) => {
      const a = (i / l.length) * TAU + 0.6,
        r = 1.2 + (i % 3) * 0.7;
      this.plusTard(i * 0.12, () => this.nait(g as Genre, x + Math.sin(a) * r, z + Math.cos(a) * r));
    });
  }
  private ramasse(dt: number) {
    const h = this.h,
      R = 2.2 * this.mods.aimant,
      fete = this.etat === 'gagne' && this.te > 0.6;
    for (let i = this.butins.length; i--;) {
      const b = this.butins[i];
      b.t += dt;
      const dx = h.x - b.x,
        dz = h.z - b.z,
        d = Math.hypot(dx, dz) || 1;
      if (b.t > 0.35 && !h.mort && (d < R || fete)) {
        const v = Math.min(22, 7 + b.t * 9);
        b.vx = suit(b.vx, (dx / d) * v, 9, dt);
        b.vz = suit(b.vz, (dz / d) * v, 9, dt);
        b.vy = suit(b.vy, (0.9 - b.y) * 6, 9, dt);
      } else {
        b.vy -= 24 * dt;
        if (b.y < 0.16 && this.monde.surSol(b.x, b.z)) {
          b.y = 0.16;
          b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.45 : 0;
          b.vx *= 0.7;
          b.vz *= 0.7;
        }
        if (b.y < -1.5) {
          // rien ne se perd à la mer
          b.x = h.x;
          b.z = h.z;
          b.y = 1.5;
          b.vx = b.vz = 0;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.t > 0.35 && d < 0.55 && !h.mort) {
        this.butins.splice(i, 1);
        if (b.k === 't') {
          this.tesselles++;
          this.son('ramasse', { v: 0.45 });
          this.fx.bille('brille', b.x, b.y + 0.3, b.z, { d: 0.22, s0: 0.7, s1: 0.1, c: b.c });
          this.avis('tesselle');
        } else {
          h.soigne(this, h.vieMax * 0.22);
          this.son('mange');
        }
        continue;
      }
      if (b.k === 't') {
        this.fx.cube(b.x, b.y + Math.sin(this.t * 4 + b.a) * 0.05, b.z, 1.15, 0.5, this.t * 3 + b.a, b.c, 0.08);
        if ((this.t * 1.3 + b.a) % 2.2 < 0.12) this.fx.signe('brille', b.x, b.y + 0.2, b.z, 0.55, BLANC, 0.9, 1);
      } else {
        this.pains.met(b.x, b.y + 0.25 + Math.sin(this.t * 4) * 0.08, b.z, this.t * 2, 1.5, undefined, 1, 0, 1, 0, 0.5);
        this.fx.lueur(b.x, b.y + 0.35, b.z, 1.3, VERT, 0.45);
        this.fx.signe('coeur', b.x, b.y + 0.95 + Math.sin(this.t * 4) * 0.08, b.z, 0.42, ROUGE);
      }
    }
  }
  private arrive(dt: number) {
    const h = this.h,
      T0 = this.premiere ? 1.5 : 1.15,
      v = this.vue,
      d = this.depart;
    // un toucher passe le voyage
    if (this.te > T0) {
      v.but.set(d.x, 0.6, d.z - 1.2);
      v.largeur = LARGE;
      v.incline = INCLINE;
    }
    const t = this.te - T0 - 0.75;
    if (t > 0) {
      const y = Math.max(0, 14 - t * t * 62);
      h.y = y;
      h.f.joue('enlair', { fondu: 0.01 });
      if (y <= 0 && !this.atterri) {
        this.atterri = true;
        h.f.geste('retombe', { vitesse: 1.3, partiel: false });
        h.f.joue('repos');
        h.f.tape(-13);
        this.monde.tapis.retourne(h.x, h.z, 3.1, true, 0.09);
        this.fx.marque(2, h.x, h.z, 8, 8, 0.5, OR);
        this.fx.eclate(h.x, 0.3, h.z, 18, 5.5);
        this.fx.poussiere(h.x, h.z, 8, 1.1);
        v.secoue(0.6);
        this.son('atterrit');
        this.etat = 'joue';
        this.te = 0;
        this.avis('joue');
      }
    }
    h.f.objet.visible = t > 0;
    h.pose(this, dt);
  }
  passe() {
    if (this.etat === 'arrive' && this.te < (this.premiere ? 1.5 : 1.15) + 0.4) {
      this.te = (this.premiere ? 1.5 : 1.15) + 0.45;
      this.vue.but.set(this.depart.x, 0.6, this.depart.z - 1.2);
      this.vue.largeur = LARGE;
      this.vue.incline = INCLINE;
    }
  }
  private petrifie(dt: number) {
    const h = this.h;
    h.vx = h.vz = 0;
    h.f.humeur = 'surprise';
    h.f.vie = Math.max(0, 1 - this.te / 0.75);
    h.pose(this, this.te < 0.5 ? dt : 0);
    if (this.te > 1.9) {
      this.etat = 'fini';
      this.ecoute.fin(this.bilan(false));
    }
  }
  private fete(dt: number) {
    const h = this.h;
    h.y = Math.max(0, h.y - dt * 6);
    h.f.torse = suit(h.f.torse, 0, 8, dt);
    h.a = suit(h.a, h.a > Math.PI / 2 && h.a < Math.PI * 1.5 ? Math.PI * 2 * 0 : 0, 3, dt);
    h.f.humeur = 'joie';
    h.f.joue('bravo', { fondu: 0.2 });
    h.pose(this, dt);
    if (this.etat === 'gagne' && this.te > 4.3) {
      this.etat = 'fini';
      this.ecoute.fin(this.bilan(true));
    }
  }
  private camera(reel: number) {
    const v = this.vue,
      h = this.h;
    if (this.etat === 'joue' || this.etat === 'don') {
      const g = this.geant && this.geant.eveil ? this.geant : null;
      if (g) {
        v.but.set(h.x * 0.62 + g.x * 0.38, 0.6, h.z * 0.66 + g.z * 0.34 - 0.4);
        v.largeur = borne(9.9 + Math.hypot(g.x - h.x, g.z - h.z) * 0.36, 11.8, 14.8);
      } else {
        const L = this.monde.L;
        v.but.set(
          borne(h.x + h.vx * 0.16, Math.min(4.6, L / 2), Math.max(L - 4.6, L / 2)),
          0.6,
          h.z + h.vz * 0.2 - 1.3,
        );
        v.largeur = LARGE + (this.ternes.length > 5 ? 0.9 : 0);
      }
      v.incline = INCLINE;
    } else if (this.etat === 'perd') {
      v.but.set(h.x, 1, h.z + 0.3);
      v.largeur = 5;
      v.incline = 0.72;
    } else if ((this.etat === 'gagne' && this.te > 1.25) || this.etat === 'fini') {
      if (this.etat === 'fini' && this.h.mort) return void v.suis(reel, 3);
      // la mosaïque entière, vue du ciel
      const L = this.monde.L,
        H = this.monde.H,
        a = v.camera.aspect,
        haut = this.etat === 'fini' ? (this.libre - this.tete) * 0.95 : 0.9,
        h = Math.max((L - 0.5) / a / (this.etat === 'fini' ? 1 - this.cote : 1), (H + 0.6) / haut);
      v.largeur = v.pourHauteur(h);
      v.incline = 1.5;
      // à la fin, la mosaïque se range dans la place que laisse la feuille
      v.but.set(
        L / 2 + (this.etat === 'fini' ? (this.cote / 2) * h * a : 0),
        0,
        H / 2 + (this.etat === 'fini' ? ((1 - this.libre - this.tete) / 2) * h : 0),
      );
      v.suis(reel, 2.6);
      return;
    }
    v.suis(reel, this.etat === 'arrive' ? 4.2 : this.etat === 'perd' ? 2.5 : 7);
  }
  private dessine() {
    const l = this.lots;
    for (const k of Object.values(l)) k.debut();
    for (const m of this.ternes) {
      m.dessine(l, this);
      if (m.vie < m.vieMax && m.ne >= 1)
        this.fx.barre(m.x, TERNES[m.g].h + 0.35, m.z, m.g === 't' ? 30 : 42, 6, m.vie / m.vieMax, m.recent, ROUGE);
    }
    for (const s of this.steles) s.dessine(l, this);
    for (const k of Object.values(l)) k.fin();
    this.pains.fin();
    this.pains.debut();
    for (const a of this.allies) a.dessineBarre(this);
  }
  libere_() {
    this.h.libere();
    for (const a of this.allies) a.f.libere();
    this.geant?.libere();
    for (const k of Object.values(this.lots)) k.libere();
    this.pains.libere();
    this.tirs.libere();
    this.fx.libere();
    this.monde.libere();
    this.scene.removeFromParent();
  }
}
export const LARGE = 9.4,
  INCLINE = 0.93;
const VERT = couleur('#5be36a'),
  NUIT = couleur('#24103d'),
  CUITE = ['#d9633a', '#f0a63a', '#b8482a'].map((h) => new T.Color(h)),
  BOIS = ['#b0713a', '#8a5226', '#e0a860'].map((h) => new T.Color(h)),
  GRIS = ['#6b658e', '#8e88b2', '#474166'].map((h) => new T.Color(h));
export { GEANTS };
