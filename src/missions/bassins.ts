/* « Cinquante jours d'eau ». On pose des équipes sur les digues, on plante le jalon là où l'eau s'arrêtera, on lâche, on lit l'écart.
   Quatre champs, du bassin unique aux six bassins du village. */
import type { Ecran, Outils } from '../ecran.ts';
import { barque, jalon } from '../lieux/choses.ts';
import { Foule, quelquun, type Quelquun } from '../lieux/gens.ts';
import { MARQUE, Terrasse, type Bassin, type Digue } from '../lieux/terrasse.ts';
import { JUSTE } from '../savoirs.ts';
import { borne, sortie, suit } from '../moteur/calcul.ts';
import { Fil } from '../moteur/fil.ts';
import { Camera, type Cadrage } from '../moteur/camera.ts';
import { tape, type Doigt } from '../moteur/doigt.ts';
import { scene, type Lot, type Scene } from '../moteur/encre.ts';
import { CL, numero, Tas } from '../moteur/formes.ts';
import { pose, vers, type V3 } from '../moteur/maths.ts';
import { icone } from '../ui/icones.ts';
import { mot, type Mot } from '../ui/mots.ts';
import { CHAMPS, Eau, LACHER, TIENT, type Champ } from './eau.ts';

type Etape = 'arrive' | 'prepare' | 'coule' | 'mesure' | 'deborde' | 'perdu' | 'fini' | 'rembobine';
type Equipe = { g: Quelquun[]; ou: number; x: V3; vx: V3 };
const DUREE = 5; // secondes pour cinq jours
const TITRES: Mot[] = ['eau0', 'eau1', 'eau2', 'eau3'],
  BUTS: Mot[] = ['but0', 'but1', 'but2', 'but3'];

export class Bassins implements Ecran {
  scene: Scene;
  cam: Camera;
  doigt: Doigt;
  etape: Etape = 'arrive';
  /** Le champ en cours, de 0 à 3. */
  n = 0;
  c!: Champ;
  eau!: Eau;
  ter!: Terrasse;
  equipes: Equipe[] = [];
  /** La prévision : un bassin, une hauteur en marques. */
  jal: { b: number; h: number } | null = null;
  lacher = 0;
  private foule: Foule;
  private badauds: Quelquun[] = [];
  private bateau: Lot;
  private bat: V3 = [0, -9, 0];
  private batE = 1;
  private lj: Lot;
  private tj = new Tas(numero(), CL.jalon);
  private xj: V3 = [0, 0, 0];
  private large!: Cadrage;
  private prise: { q: 'equipe'; k: number } | { q: 'jalon'; b: number; y0: number; h0: number; t: number } | null = null;
  private x = 0;
  private y = 0;
  private cible = -1;
  private tt = 0;
  private te = 0;
  private hist: { eau: Eau; ou: number[] }[] = [];
  private ouvert: boolean[] = [];
  private foyer = 0;
  private foyerBut = 0;
  private ecume: [number, number, number, number][] = [];
  private brise = -1;
  private seme: number[] = [];
  private guide = 0; // où en est la main qui montre, au premier champ
  private dernier: { b: number; h: number; d: number } | null = null;
  private retour: (() => void) | null = null;
  private fil = new Fil();
  constructor(
    private o: Outils,
    k?: number,
  ) {
    this.foule = new Foule(o.e);
    this.scene = scene({ essaims: this.foule.essaims });
    this.cam = new Camera({ de: [0, -30, 30], a: [0, 20, 0], f: 22.5 });
    const B = new Tas();
    barque(B, 16);
    this.bateau = o.e.lot(B);
    this.lj = o.e.lot();
    this.doigt = { debut: (x, y) => this.debut(x, y), bouge: (x, y) => this.bouge(x, y), fin: () => this.lacheDoigt() };
    o.ui.sortie(() => void o.ui.noir(() => o.va('ville')));
    this.pose(k ?? Math.min(3, o.partie.champ));
  }
  ferme() {
    this.o.ui.sortie(null);
    this.fil.vide();
    this.vide();
    this.bateau.jette();
    this.lj.jette();
  }
  private vide() {
    for (const l of [...this.scene.fixes, ...this.scene.vifs]) if (l !== this.bateau && l !== this.lj) l.jette();
  }
  // ——— un champ
  pose(n: number) {
    const { o } = this;
    if (this.ter) this.vide();
    this.n = n;
    this.c = CHAMPS[n]!;
    this.ter = new Terrasse(o.e, { cols: this.c.cols, rangs: this.c.rangs, graine: this.c.graine, village: this.c.village });
    this.eau = new Eau(this.c);
    const H = this.c.rangs * 15,
      s = this.scene;
    s.fixes = [...this.ter.fixes, this.ter.echelles()];
    s.vifs = [...this.ter.vifs, this.bateau, this.lj];
    s.ombres = { c: [0, H / 2, 3], r: Math.max(34, 20 + H * 0.75), cv: [0, H / 2 - 4, 3], rv: 12 + H * 0.62 };
    o.e.ombresSales = true;
    this.hist = [];
    this.lacher = 0;
    this.jal = null;
    this.dernier = null;
    this.seme = this.ter.bassins.map(() => 0);
    this.ouvert = this.ter.digues.map(() => false);
    this.ecume = [];
    this.brise = -1;
    this.foule.gens = [];
    this.equipes = [...Array(this.c.equipes)].map(() => {
      const g = [0, 1, 2].map(() => quelquun({ p: [0, 0, 0], outil: 'houe', robe: false }));
      this.foule.gens.push(...g);
      return { g, ou: -1, x: [0, -9, 2] as V3, vx: [0, 0, 0] as V3 };
    });
    this.badauds = [];
    const ajoute = (p: V3, az: number, robe = false, enfant = false) => this.badauds.push(quelquun({ p, az, robe, enfant }));
    const xg = this.ter.X[0]!,
      xd = this.ter.X[this.c.cols]!;
    ajoute([xg - 3.2, 5, 3], -1.4, true);
    ajoute([xg - 4.6, 6.4, 3], -1.5);
    ajoute([xg - 3.6, 7.4, 3], -1.3, false, true);
    ajoute([xd + 3, 7, 3.3], 1.5, true);
    ajoute([xd + 4.2, 5.6, 3.4], 1.3);
    if (this.c.village !== undefined) {
      const b = this.ter.bassins[this.c.village]!,
        x = b.c[0] + 1.2,
        y = b.c[1] + 1.4,
        z = b.fond + 3.05;
      for (const [u, v, r, k] of [
        [-0.6, -3.5, 1, 0],
        [0.9, -3.6, 0, 0],
        [-1.6, -3.3, 0, 1],
        [3.5, -2.2, 1, 0],
      ] as const)
        ajoute([x + u, y + v, z], Math.PI, !!r, !!k);
    }
    this.foule.gens.push(...this.badauds);
    this.cadre();
    this.foyer = 0;
    this.foyerBut = this.c.cols === 2 ? 31 : 12 + H * 0.55;
    s.jour = 0;
    this.niveaux();
    for (const d of this.ter.digues) {
      d.ouvert = d.rompue = 0;
      this.ter.trace(d);
      d.chute.vu = false;
    }
    this.ter.bassins.forEach((b) => {
      b.semis.vu = false;
    });
    this.soleil(0.22);
    this.etape = 'arrive';
    this.te = 0;
    const l = this.large;
    this.cam.pose({ ...l, de: [l.de[0] - 6, l.de[1] - 16, l.de[2] + 26], a: [l.a[0], l.a[1] + 26, l.a[2] + 2] });
    this.cam.va(l, 2.1, () => {
      this.etape = 'prepare';
      this.te = 0;
      this.annonce();
    });
    o.ui.vide();
    this.titre();
  }
  private titre() {
    this.o.ui.titre(mot(TITRES[this.n]!), mot(BUTS[this.n]!));
    this.affiche();
  }
  private cadre() {
    const { cols, rangs } = this.c,
      L = cols === 2 ? 33 : 23;
    this.large = (
      [
        { de: [0, -27, 23], a: [0, 7.5, 1.2], f: 23, large: L },
        { de: [0, -31, 30], a: [0, 14.5, 2.4], f: 23, large: L + 1 },
        { de: [0, -35, 38], a: [0, 21, 3.4], f: 23, large: L + 4 },
      ] as Cadrage[]
    )[rangs - 1]!;
    if (cols === 2) this.large = { de: [0, -38, 42], a: [0, 23, 3.2], f: 23, large: L + 6 };
  }
  taille() {
    if (!this.cam.enRoute) this.cam.calcule(this.tt);
  }
  private annonce() {
    const { ui } = this.o;
    if (this.n === 0 && this.lacher === 0) ui.parle('meryt', 'poseEquipe');
    else if (this.n === 0 && this.lacher === 1) ui.parle('khety', 'regle');
  }
  private affiche() {
    const { ui } = this.o;
    ui.soleils(this.c.lachers, this.lacher, (i) => this.remonte(i));
  }
  // ——— ce que le joueur touche
  private ecranDe(p: V3): [number, number] {
    const [x, y] = this.cam.ecran(p);
    return [x, y];
  }
  /** Ce qui est sous le doigt : une équipe, ou le jalon. */
  private debut(x: number, y: number) {
    this.o.son.reveille();
    this.x = x;
    this.y = y;
    if (this.etape === 'mesure' && this.te > 0.5) {
      this.te = 99;
      return;
    }
    if (this.etape !== 'prepare') return;
    let m = 64,
      q = null as typeof this.prise;
    const j = this.ecranDe([this.xj[0], this.xj[1], this.xj[2] + 2.2]),
      dj = Math.hypot(j[0] - x, (j[1] - y) * 0.8);
    if (dj < m) {
      m = dj;
      q = { q: 'jalon', b: -1, y0: y, h0: 0, t: 0 };
    }
    this.equipes.forEach((e, k) => {
      const p = this.ecranDe([e.x[0], e.x[1], e.x[2] + 1.2]),
        d = Math.hypot(p[0] - x, (p[1] - y) * 0.9);
      if (d < m) {
        m = d;
        q = { q: 'equipe', k };
      }
    });
    if (!q) return;
    this.prise = q;
    this.cible = -1;
    this.o.son.prend();
    tape();
    const pr = this.prise as NonNullable<typeof this.prise>;
    if (pr.q === 'equipe') this.equipes[pr.k]!.ou = -1;
    else this.jal = null;
    this.o.ui.boutons([]);
  }
  private bouge(x: number, y: number) {
    this.x = x;
    this.y = y;
    const p = this.prise;
    if (!p) return;
    if (p.q === 'equipe') {
      // le doigt est revenu sur la barque : l'équipe y remonte, même si une digue est proche
      let m = y > this.ecranDe([this.bat[0], this.bat[1], this.bat[2] + 1.6])[1] - 14 ? -1 : 86,
        c = -1;
      this.ter.digues.forEach((d) => {
        if (this.equipes.some((e, k) => k !== p.k && e.ou === d.k)) return;
        const e = this.ecranDe(d.milieu),
          q = Math.hypot(e[0] - x, e[1] - (y - 34));
        if (q < m) {
          m = q;
          c = d.k;
        }
      });
      if (c !== this.cible) {
        this.cible = c;
        if (c >= 0) tape();
      }
      return;
    }
    if (p.b < 0) {
      // le jalon entre dans un bassin : la caméra s'approche du mur, et le doigt règle la hauteur
      const b = this.ter.bassins.find((b) => this.dans(b, x, y - 20));
      if (b) {
        p.b = b.i;
        p.y0 = y;
        p.h0 = this.eau.d[b.i]!;
        p.t = this.tt;
        this.jal = { b: b.i, h: Math.round(p.h0 * 2) / 2 };
        this.cam.va(this.pres(b), 0.42);
        this.o.son.cran();
        // devant le mur, une seule question
        this.o.ui.titre(mot('ouEau5'), '');
        this.o.ui.soleils(0, 0);
        if (this.n === 0 && this.lacher === 0) this.o.ui.parle('meryt', 'hautBas');
      }
      return;
    }
    if (y > this.cam.h * 0.93) return;
    const h = borne(Math.round((p.h0 + (p.y0 - y) / 27) * 2) / 2, 0, TIENT);
    if (this.jal && h !== this.jal.h) {
      this.jal.h = h;
      this.o.son.cran();
      tape(4);
    }
  }
  private dans(b: Bassin, x: number, y: number) {
    const w = this.cam.sol(x, y, b.fond + this.eau.d[b.i]! * MARQUE);
    let ins = false;
    for (let i = 0, k = b.P.length - 1; i < b.P.length; k = i++) {
      const [xa, ya] = b.P[i]!,
        [xb, yb] = b.P[k]!;
      if (ya > w[1] !== yb > w[1] && w[0] < ((xb - xa) * (w[1] - ya)) / (yb - ya) + xa) ins = !ins;
    }
    if (ins) return true;
    // le mur du fond compte aussi
    const a = this.ecranDe(this.ter.mur(b, 0.1, 0)),
      c = this.ecranDe(this.ter.mur(b, 0.9, TIENT));
    return x > a[0] && x < c[0] && y < a[1] && y > c[1];
  }
  private lacheDoigt() {
    const p = this.prise;
    this.prise = null;
    if (!p) return;
    if (p.q === 'equipe') {
      const e = this.equipes[p.k]!;
      e.ou = this.cible;
      if (e.ou >= 0) {
        this.o.son.pose();
        tape(14);
      } else this.o.son.note(300, 0.12, 0.08, 0, 'sine', 0.7);
      this.cible = -1;
      if (this.n === 0 && this.lacher === 0 && e.ou >= 0 && !this.jal) this.o.ui.parle('meryt', 'poseJalon');
    } else if (p.b >= 0) {
      this.o.son.plante();
      tape(14);
      this.titre();
      this.retour = () => this.cam.va(this.large, 0.6);
      this.fil.apres(0.42, () => {
        if (this.etape === 'prepare' && !this.prise) this.retour?.();
        this.retour = null;
      });
      if (this.n === 0 && this.lacher === 0) this.o.ui.parle('meryt', 'vasy');
    }
    this.pret();
  }
  private pret() {
    if (this.etape !== 'prepare') return;
    this.o.ui.boutons(
      this.jal && !(this.n === 0 && this.lacher === 0 && !this.equipes.some((e) => e.ou >= 0))
        ? [{ t: mot('lacher'), f: () => this.lache(), i: icone('main', 30), pulse: true }]
        : [],
    );
  }
  /** Où se plante le jalon le long du mur ; les maisons du village en cachent la moitié. */
  private coin(i: number) {
    return i === this.c.village ? 0.16 : 0.4;
  }
  private pres(b: Bassin): Cadrage {
    const m = this.ter.mur(b, this.coin(b.i) + 0.12, 3.2);
    return { de: [m[0] * 0.96, m[1] - 10.5, b.fond + 7.6], a: [m[0], m[1], b.fond + 1.1], f: 23, large: 8.6 };
  }
  // ——— le lâcher
  lache() {
    if (this.etape !== 'prepare' || !this.jal) return;
    const { ui, son } = this.o;
    ui.boutons([]);
    ui.tais();
    son.reveille();
    son.creuse();
    this.retour = null;
    this.hist[this.lacher] = { eau: this.eau.copie(), ou: this.equipes.map((e) => e.ou) };
    this.hist.length = this.lacher + 1;
    this.ouvert = this.ter.digues.map((d) => this.equipes.some((e) => e.ou === d.k));
    this.etape = 'coule';
    this.te = 0;
    this.eau.deborde = -1;
    if (!this.cam.enRoute || this.cam.c !== this.large) this.cam.va(this.large, 0.6);
    for (const e of this.equipes) if (e.ou >= 0) for (const g of e.g) this.foule.pose(g, 'creuse');
  }
  private finit() {
    // cinq jours ont passé
    this.eau.d = this.eau.d.map((d, i) => (this.eau.sec(i) ? 0 : d));
    this.lacher++;
    this.affiche();
    const j = this.jal!,
      d = this.eau.d[j.b]!,
      e = Math.abs(j.h - d),
      neuf = true;
    this.dernier = { b: j.b, h: j.h, d };
    this.o.partie.preuves.push({ s: 'bassin', m: 'bassins' + this.n, e: Math.round(e * 100) / 100, neuf, aide: false, t: Date.now() });
    this.o.garde();
    this.etape = 'mesure';
    this.te = 0;
    this.cam.va(this.pres(this.ter.bassins[j.b]!), 0.7);
  }
  private ditEcart() {
    const e = Math.abs(this.dernier!.h - this.dernier!.d),
      { ui, son } = this.o,
      q = Math.round(e * 2) / 2;
    if (e <= 0.3) {
      ui.ecart({ n: mot('doigt'), t: '' });
      son.juste();
      tape(30);
    } else {
      const n = q < 1 ? '½' : Math.floor(q) + (q % 1 ? '½' : '');
      ui.ecart({ n, t: mot(q < 2 ? 'marque' : 'marques') });
      if (e <= JUSTE.bassin) son.presque();
      else son.rate();
    }
    for (const g of this.badauds) this.foule.pose(g, e <= JUSTE.bassin ? 'joie' : 'attend');
  }
  private suite() {
    const { ui } = this.o;
    ui.ecart(null);
    ui.sansTraits();
    for (const g of this.badauds) this.foule.pose(g, 'attend');
    this.jal = null;
    this.cam.va(this.large, 0.7);
    const S = this.eau.secs,
      N = this.ter.bassins.length;
    if (S === N || (this.lacher >= this.c.lachers && S >= this.c.but)) return this.gagne();
    if (this.lacher >= this.c.lachers) {
      this.etape = 'perdu';
      ui.titre(mot('plusDeJours'), '');
      ui.parle('khety', 'plusDeJoursDit');
      this.o.son.rate();
      return;
    }
    this.etape = 'prepare';
    this.te = 0;
    this.annonce();
  }
  /** La caméra se relève : la couleur gagne toute la vallée. */
  private ample(): Cadrage {
    const l = this.large;
    return { de: [l.de[0] - 2, l.de[1] - 4, l.de[2] + 5], a: [0, l.a[1] + 34, l.a[2] + 2], f: 23, large: l.large! + 8 };
  }
  private gagne() {
    const { ui, son, partie } = this.o,
      S = this.eau.secs;
    this.etape = 'fini';
    this.te = 0;
    ui.titre('', '');
    ui.soleils(0, 0);
    son.fete();
    tape(40);
    for (const g of this.foule.gens) this.foule.pose(g, 'joie');
    for (const e of this.equipes) for (const g of e.g) g.outil = null;
    this.foyerBut = 900;
    this.cam.va(this.ample(), 2.4);
    partie.champ = Math.max(partie.champ, this.n + 1);
    if (this.n === 3) {
      if (!partie.faits.includes('bassins')) partie.faits.push('bassins');
      if (!partie.applique.includes('bassin')) partie.applique.push('bassin');
    }
    this.o.garde();
    this.fil.apres(1.5, () => {
      if (this.etape !== 'fini') return;
      ui.parle(
        this.n === 3 ? 'khety' : 'meryt',
        this.n === 0 ? 'sec1' : this.n === 1 ? 'sec2' : this.n === 2 ? 'sec3' : S === 6 ? 'sec4' : 'sec5',
        'haut',
      );
      ui.boutons(
        this.n < 3
          ? [
              { t: mot('arreter'), c: 'c2', f: () => void ui.noir(() => this.o.va('ville')) },
              { t: mot('continuer'), c: 'c1', f: () => void ui.noir(() => this.pose(this.n + 1)) },
            ]
          : [{ t: mot('chezToi'), c: 'c1', f: () => void ui.noir(() => this.o.va('ville')) }],
      );
    });
  }
  // ——— quand ça déborde
  private rompt(i: number) {
    const { ui, son } = this.o,
      H = this.hist[this.lacher]!;
    this.etape = 'deborde';
    this.te = 0;
    ui.sansTraits();
    this.cam.secousse = 0.5;
    son.rompt();
    tape(60);
    const village = i === this.c.village;
    this.brise = village ? -1 : (this.ter.digues.find((d) => d.a === i && d.b < i && d.n[1] === -1)?.k ?? -1);
    for (const g of this.badauds) this.foule.pose(g, 'peur');
    // combien arrivait, combien tenait : la raison, en deux nombres
    const d0 = H.eau.d[i]!,
      lim = H.eau.limite(i),
      m = this.ter.digues.filter((d) => this.ouvert[d.k] && (d.b === i || (d.a === i && d.b < 0 && H.eau.fleuve > d0))).length * LACHER;
    ui.titre(mot('deborde'), '');
    const b = this.ter.bassins[i]!;
    this.cam.va({ de: [b.c[0] * 0.7, b.c[1] - 25, b.fond + 20], a: [b.c[0], b.c[1] - 1, b.fond], f: 23, large: 20 }, 0.5);
    this.fil.apres(1.1, () => {
      if (this.etape !== 'deborde') return;
      ui.parle(village ? 'khety' : 'meryt', village ? 'villageDit' : { texte: mot('debordeDit', { a: Math.round(m), b: Math.round(lim - d0) }) });
      ui.boutons([{ t: mot('reprendre'), c: 'c1', i: icone('rembobine', 28), f: () => this.remonte(this.lacher) }]);
    });
  }
  /** Remonte le temps jusqu'au matin du lâcher i. */
  remonte(i: number) {
    const H = this.hist[i];
    if (!H || (this.etape !== 'prepare' && this.etape !== 'deborde' && this.etape !== 'perdu')) return;
    const { ui, son } = this.o;
    son.rembobine();
    ui.boutons([]);
    ui.tais();
    ui.titre(mot(TITRES[this.n]!), mot(BUTS[this.n]!));
    const de = this.eau,
      a = H.eau.copie();
    this.etape = 'rembobine';
    this.te = 0;
    this.de = { d: de.d.slice(), f: de.fleuve };
    this.eau = a;
    this.lacher = i;
    this.hist.length = i;
    this.jal = null;
    this.dernier = null;
    this.brise = -1;
    this.ouvert = this.ouvert.map(() => false);
    H.ou.forEach((ou, k) => {
      if (this.equipes[k]) this.equipes[k]!.ou = ou;
    });
    for (const g of this.badauds) this.foule.pose(g, 'attend');
    this.affiche();
    this.cam.va(this.large, 0.6);
  }
  private de: { d: number[]; f: number } | null = null;
  // ——— le temps qui passe
  private soleil(u: number) {
    const a = (((u % 1) + 1) % 1) * Math.PI;
    this.scene.soleil = [-Math.cos(a) * 0.75, -0.42, 0.2 + 0.5 * Math.sin(a)];
    const p = ((u % 1) + 1) % 1,
      n = Math.max(0, 1 - Math.min(p, 1 - p) / 0.1);
    this.scene.voile = 0.42 * n * n * (3 - 2 * n);
  }
  private niveaux(k = 1) {
    const de = this.de,
      m = (a: number, b: number) => b + (a - b) * (1 - k);
    this.ter.bassins.forEach((b) => this.ter.eau(b, de ? m(de.d[b.i]!, this.eau.d[b.i]!) : this.eau.d[b.i]!));
    this.ter.monte(de ? m(de.f, this.eau.fleuve) : this.eau.fleuve);
  }
  avance(dt: number, t: number) {
    this.tt = t;
    this.te += dt;
    this.fil.avance(dt);
    const { e, ui, son } = this.o,
      s = this.scene;
    if (this.etape === 'coule') {
      const avant = this.eau.deborde;
      if (this.te > 0.55) {
        const u = borne((this.te - 0.55) / DUREE, 0, 1),
          reste = Math.max(0, Math.min(dt, DUREE + 0.55 - (this.te - dt))) * (LACHER / DUREE);
        this.eau.avance(reste, this.ouvert);
        this.soleil(0.22 + u * 5);
        e.ombresSales = true;
        if (avant < 0 && this.eau.deborde >= 0) this.rompt(this.eau.deborde);
        else if (u >= 1) {
          this.soleil(0.22);
          this.finit();
        }
      }
      this.niveaux();
    } else if (this.etape === 'deborde') {
      // la digue cède : le bassin se vide d'un coup dans ce qu'il y a dessous
      const i = this.eau.deborde,
        d = this.brise >= 0 ? this.ter.digues[this.brise]! : null;
      this.soleil(0.22);
      if (d && this.te < 2.6) {
        const q = Math.min(this.eau.d[i]! - 2.4, 5.2 * dt);
        if (q > 0) {
          this.eau.d[i]! -= q;
          if (d.b >= 0) this.eau.d[d.b] = Math.min(TIENT + 0.3, this.eau.d[d.b]! + q * 0.9);
        }
      } else if (!d && this.te < 1.6) this.eau.d[i]! += dt * 0.5;
      this.niveaux();
    } else if (this.etape === 'rembobine') {
      const u = sortie(this.te / 0.75);
      this.niveaux(u);
      if (this.te >= 0.75) {
        this.de = null;
        this.niveaux();
        this.etape = 'prepare';
        this.te = 0;
        this.o.ui.boutons([]);
      }
    } else if (this.etape === 'mesure') {
      if (this.te > 0.75 && this.te - dt <= 0.75) this.ditEcart();
      if (this.te > 2.5) this.suite();
    } else if (this.etape === 'fini') {
      this.ter.bassins.forEach((b, i) => {
        if (this.eau.d[i]! > 0) return;
        const k = borne((this.te - 0.25 - i * 0.16) / 0.7, 0, 1);
        this.seme[i] = Math.max(this.seme[i]!, sortie(k) * (1 + 0.25 * Math.sin(k * Math.PI)));
        this.ter.seme(b, this.seme[i]!);
      });
    }
    // un bassin sec en cours de partie est semé tout de suite
    if (this.etape !== 'fini' && this.etape !== 'arrive')
      this.ter.bassins.forEach((b, i) => {
        const but = this.eau.d[i]! <= 0 && this.etape !== 'coule' && this.etape !== 'deborde' ? 1 : this.eau.d[i]! > 0.02 ? 0 : this.seme[i]!;
        if (this.seme[i] !== but) {
          this.seme[i] = Math.abs(this.seme[i]! - but) < 0.01 ? but : suit(this.seme[i]!, but, but ? 5 : 14, dt);
          this.ter.seme(b, this.seme[i]!);
        }
      });
    this.digues(dt);
    this.personnes(dt, t);
    this.couleurs(dt);
    this.jalonDessine(t);
    this.foule.anime(t, dt);
    s.ecumes = this.ecume;
    son.eau(
      borne(
        this.ecume.reduce((a, b) => a + b[3] * 0.4, 0),
        0,
        1,
      ),
    );
    if (this.etape === 'prepare') this.montre(dt);
    else if (this.etape !== 'mesure') ui.sansTraits();
  }
  private digues(dt: number) {
    this.ecume = [];
    for (const d of this.ter.digues) {
      const coule = (this.etape === 'coule' || this.etape === 'deborde') && this.ouvert[d.k] && this.te > 0.45,
        but = coule ? 1 : 0;
      d.ouvert = Math.abs(d.ouvert - but) < 0.01 ? but : suit(d.ouvert, but, but ? 7 : 9, dt);
      const r = this.brise === d.k ? 1 : 0;
      d.rompue = Math.abs(d.rompue - r) < 0.01 ? r : suit(d.rompue, r, r ? 9 : 14, dt);
      this.ter.trace(d);
      const A = this.ter.bassins[d.a]!,
        B = d.b >= 0 ? this.ter.bassins[d.b]! : null,
        za = A.fond + this.eau.d[d.a]! * MARQUE,
        zb = B ? B.fond + this.eau.d[d.b]! * MARQUE : this.eau.fleuve * MARQUE,
        q = d.rompue > 0.4 ? 1.5 : d.ouvert > 0.5 && this.etape === 'coule' ? this.eau.q[d.k]! : 0,
        v = Math.abs(q);
      if (v < 0.04 || Math.abs(za - zb) < 0.12) {
        d.chute.vu = false;
        continue;
      }
      const sens = q > 0 ? 1 : -1;
      this.ter.nappe(d, Math.max(za, zb), Math.min(za, zb), Math.min(1.6, v), sens);
      const av = (sens > 0 ? 0.35 + (d.crete - d.hautB) * 0.11 : 0.6 + (d.crete - d.hautA) * 0.14) + 2.2;
      if (this.ecume.length < 8)
        this.ecume.push([d.P[12]![0] + d.n[0] * sens * av, d.P[12]![1] + d.n[1] * sens * av, 2.2 + 1.4 * v, Math.min(1, v * 1.3)]);
    }
  }
  /** Où se tient une équipe sur sa digue, de part et d'autre du passage. */
  private place(d: Digue, i: number): [V3, number] {
    const a = d.P[9]!,
      b = d.P[15]!,
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / L,
      uy = (b[1] - a[1]) / L,
      u = [-2.15, 2.2, -3.25][i]!,
      m = d.milieu,
      k = borne(12 + (u / L) * 6, 0, 24),
      j = Math.min(23, Math.floor(k)),
      p = vers([...d.P[j]!, 0] as V3, [...d.P[j + 1]!, 0] as V3, k - j),
      s = u < 0 ? 1 : -1;
    return [[p[0], p[1], m[2] + 0.08], Math.atan2(-ux * s, uy * s)];
  }
  private personnes(dt: number, t: number) {
    const { cam } = this,
      zr = this.eau.fleuve * MARQUE,
      w = cam.w,
      h = cam.h,
      loin = cam.c !== this.large;
    if (!loin && this.etape !== 'fini') {
      // la barque des équipes attend au bas de l'écran, quel que soit l'appareil
      const l = Math.min(w * 0.38, h * 0.2),
        a = cam.sol(w / 2 - l, h * 0.845, zr),
        b = cam.sol(w / 2 + l, h * 0.845, zr);
      this.bat = [(a[0] + b[0]) / 2, a[1], zr];
      this.batE = (b[0] - a[0]) / 16;
    }
    const roule = Math.sin(t * 1.1) * 0.06,
      E = this.batE;
    this.bat[2] = zr + roule;
    pose(this.bat, 0, [E, E * 1.15, E * 1.1], this.bateau.MO);
    const n = this.equipes.length;
    this.equipes.forEach((e, k) => {
      const tenue = this.prise?.q === 'equipe' && this.prise.k === k,
        d = e.ou >= 0 ? this.ter.digues[e.ou]! : null;
      let but: V3;
      if (tenue) {
        const c = this.cible >= 0 ? this.ter.digues[this.cible]! : null,
          z = c ? c.milieu[2] + 1.3 : this.ter.haut * 0.55 + 2,
          p = cam.sol(this.x, this.y - 46, z);
        but = c ? [p[0] * 0.35 + c.milieu[0] * 0.65, p[1] * 0.35 + c.milieu[1] * 0.65, z] : p;
      } else if (d) but = [d.milieu[0], d.milieu[1], d.milieu[2]];
      else but = [this.bat[0] + E * ((k - (n - 1) / 2) * 3.6 - 1.4), this.bat[1], this.bat[2] + 0.55 * E];
      const v = tenue ? 16 : 11;
      e.x = [suit(e.x[0], but[0], v, dt), suit(e.x[1], but[1], v, dt), suit(e.x[2], but[2], v, dt)];
      const arrive = Math.hypot(e.x[0] - but[0], e.x[1] - but[1], e.x[2] - but[2]) < 0.5;
      e.g.forEach((g, i) => {
        if (d && arrive && !tenue) {
          const [p, az] = this.place(d, i),
            q = this.etape === 'coule' && this.te < 0.7 ? 'creuse' : this.etape === 'fini' ? 'joie' : this.etape === 'deborde' ? 'peur' : 'attend';
          g.p = [suit(g.p[0], p[0], 14, dt), suit(g.p[1], p[1], 14, dt), p[2]];
          g.az = az;
          g.outil = this.etape === 'fini' || this.etape === 'deborde' ? null : 'houe';
          g.ech = 1.5;
          this.foule.pose(g, q);
        } else {
          const u = (i - 1) * 1.15 * (tenue ? 1 : E);
          g.p = [e.x[0] + u, e.x[1] - (i === 1 ? 0.45 : 0), e.x[2] + (tenue ? Math.sin(t * 7 + i * 2) * 0.12 - 1.2 : 0)];
          g.az = tenue ? Math.PI + Math.sin(t * 5 + i) * 0.3 : Math.PI + (i - 1) * 0.3;
          g.outil = tenue ? null : 'houe';
          g.ech = tenue ? 1.9 : 1.75 * Math.max(1, E);
          this.foule.pose(g, tenue || !arrive ? 'pend' : this.etape === 'fini' ? 'joie' : 'attend');
        }
      });
    });
    const c = this.cible >= 0 && this.prise?.q === 'equipe' ? this.ter.digues[this.cible]! : null;
    this.scene.vif = c ? c.id : 0;
    this.scene.vifC = [1, 0.9, 0.62, 0.45 + 0.15 * Math.sin(t * 8)];
  }
  private couleurs(dt: number) {
    const s = this.scene,
      H = this.c.rangs * 15;
    if (this.foyerBut > 500) this.foyer += dt * (30 + this.foyer * 2.2);
    else this.foyer = suit(this.foyer, this.etape === 'arrive' && this.te < 0.5 ? 0 : this.foyerBut, 2.4, dt);
    s.foyers = [[0, H * 0.42 - 2, 2, Math.max(0.01, this.foyer)]];
    s.jour = this.foyer > 900 ? 1 : 0;
  }
  private jalonDessine(t: number) {
    const j = this.jal,
      p = this.prise,
      E = this.batE;
    let but: V3,
      h = 4.6,
      g = 3.4;
    if (j) {
      const m = this.ter.mur(this.ter.bassins[j.b]!, this.coin(j.b), j.h, 0.35);
      but = m;
      h = 3.4;
      g = 3;
    } else if (p?.q === 'jalon') but = this.cam.sol(this.x, this.y - 30, this.ter.haut * 0.5 + 1);
    else if (this.etape === 'coule' || this.etape === 'deborde') {
      but = [this.bat[0] + 6.1 * E, this.bat[1], this.bat[2] + 0.7 * E];
      h = 4.2 * E;
      g = 3 * E;
    } else {
      but = [this.bat[0] + 6.1 * E, this.bat[1], this.bat[2] + 0.7 * E];
      h = 4.2 * E;
      g = 3 * E;
    }
    this.xj = but;
    this.tj.vide();
    jalon(this.tj, h, g, t);
    this.lj.charge(this.tj, true);
    pose(but, 0, 1, this.lj.MO);
    const regle = p?.q === 'jalon' && j && !this.cam.enRoute ? Math.round((j.h - this.eau.d[j.b]!) * 2) / 2 : null;
    if (regle === null) this.o.ui.etiquette(null);
    else {
      const q = this.ecranDe(this.ter.mur(this.ter.bassins[j!.b]!, this.coin(j!.b), j!.h, 0.35)),
        v = Math.abs(regle),
        n = (v < 1 && v > 0 ? '' : String(Math.floor(v))) + (v % 1 ? '½' : '');
      this.o.ui.etiquette([q[0] - 16, q[1]], regle === 0 ? '=' : (regle < 0 ? '−' : '+') + n);
    }
    // la ligne prévue sur le mur, et la ligne d'eau quand on mesure
    const { ui } = this.o;
    if (j && (this.etape === 'prepare' || this.etape === 'coule' || this.etape === 'mesure')) {
      const b = this.ter.bassins[j.b]!,
        L = (v: number) => [...Array(15)].map((_, i) => this.ecranDe(this.ter.mur(b, 0.1 + (0.8 * i) / 14, v, 0.1)));
      if (this.etape !== 'coule') ui.ligne('prevu', L(j.h), '#F03E1D', true, this.cam.c === this.large ? 3 : 5);
      else ui.oublie('prevu');
      if (this.etape === 'mesure' && this.te > 0.45) {
        const d = this.dernier!.d;
        ui.ligne('eau', L(d), '#FFF6DC', false, 4);
        const k = sortie((this.te - 0.7) / 0.35),
          x = this.coin(j.b) + 0.14,
          a = this.ecranDe(this.ter.mur(b, x, j.h, 0.1)),
          c = this.ecranDe(this.ter.mur(b, x, j.h + (d - j.h) * k, 0.1));
        if (Math.abs(d - j.h) > 0.3 && k > 0) ui.mesure('ecart', a, c);
      }
    } else {
      ui.oublie('prevu');
      ui.oublie('eau');
      ui.oublie('ecart');
    }
  }
  /** Pendant la préparation : le sens de l'eau sur les digues tenues ; et la main qui montre, au tout début. */
  private montre(dt: number) {
    const { ui } = this.o,
      loin = this.cam.c === this.large || !!this.cam.enRoute;
    for (const d of this.ter.digues) {
      const tenu = this.equipes.some((e) => e.ou === d.k) || this.cible === d.k,
        nom = 'fl' + d.k,
        f = this.eau.pousse(d.k);
      if (!tenu || !loin || (this.jal && this.prise?.q === 'jalon') || Math.abs(f) < 0.1) {
        ui.oublie(nom);
        continue;
      }
      const s = f > 0 ? 1 : -1,
        z = d.milieu[2] + 0.5,
        k = 3.4,
        a = this.ecranDe([d.milieu[0] - d.n[0] * s * k, d.milieu[1] - d.n[1] * s * k, z]),
        b = this.ecranDe([d.milieu[0] + d.n[0] * s * k * 1.25, d.milieu[1] + d.n[1] * s * k * 1.25, z - 0.8]);
      ui.chevrons(nom, a, b, this.tt, 0.95);
    }
    if (this.n || this.lacher || this.prise) {
      ui.oublie('main');
      this.guide = 0;
      return;
    }
    this.guide += dt / 2.3;
    const u = this.guide % 1,
      e = this.equipes[0]!;
    if (e.ou < 0) ui.main(this.ecranDe([e.x[0], e.x[1], e.x[2] + 1.2]), this.plusBas(this.ecranDe(this.ter.digues[0]!.milieu), 30), u);
    else if (!this.jal)
      ui.main(this.ecranDe([this.xj[0], this.xj[1], this.xj[2] + 2]), this.ecranDe(this.ter.mur(this.ter.bassins[0]!, 0.45, 4)), u, 46);
    else ui.oublie('main');
  }
  private plusBas(p: [number, number], d: number): [number, number] {
    return [p[0], p[1] + d];
  }
  etat() {
    const E = (p: V3) => this.ecranDe(p).map((x) => Math.round(x));
    return {
      n: this.n,
      etape: this.etape,
      lacher: this.lacher,
      d: this.eau.d.map((x) => +x.toFixed(2)),
      fleuve: +this.eau.fleuve.toFixed(2),
      jal: this.jal,
      dernier: this.dernier,
      equipes: this.equipes.map((e) => ({ ou: e.ou, p: E([e.x[0], e.x[1], e.x[2] + 1.2]) })),
      digues: this.ter.digues.map((d) => E(d.milieu)),
      bassins: this.ter.bassins.map((b) => E([b.c[0], b.c[1], b.fond + this.eau.d[b.i]! * MARQUE])),
      jalon: E([this.xj[0], this.xj[1], this.xj[2] + 2]),
      route: this.cam.enRoute,
    };
  }
}
