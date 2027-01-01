/* « Cinquante jours d'eau ». L'eau de la crue dort sur les champs : il faut la rendre au fleuve, bassin après bassin, sans en faire déborder un seul.
   On touche une digue, une équipe l'ouvre ; on la retouche, elle la referme. Le temps ne passe que quand l'eau coule.
   Une digue qui déborde cède et se refait : on perd des jours, jamais la partie. Quatre champs, du bassin unique aux six bassins du village. */
import type { Ecran, Outils } from '../ecran.ts';
import { barque, jalon } from '../lieux/choses.ts';
import { Foule, quelquun, type Quelquun } from '../lieux/gens.ts';
import { HAUT_VILLAGE, MARQUE, Terrasse, type Bassin, type Digue } from '../lieux/terrasse.ts';
import { borne, sortie, suit } from '../moteur/calcul.ts';
import { Fil } from '../moteur/fil.ts';
import { Camera, type Cadrage } from '../moteur/camera.ts';
import { tape, type Doigt } from '../moteur/doigt.ts';
import { scene, type Lot, type Scene } from '../moteur/encre.ts';
import { Tas } from '../moteur/formes.ts';
import { pose, vers, type V3 } from '../moteur/maths.ts';
import { icone } from '../ui/icones.ts';
import { mot, type Mot } from '../ui/mots.ts';
import { CHAMPS, Eau, REFAIRE, type Champ } from './eau.ts';

type Etape = 'arrive' | 'joue' | 'fini';
/** Une équipe : au repos au bord de la première digue (ou = -1), ou sur la digue qu'elle creuse ; `vol` va de 0 à 1 pendant qu'elle change de place. */
type Equipe = { g: Quelquun[]; ou: number; x: V3; de: V3; vol: number };
const TITRES: Mot[] = ['eau0', 'eau1', 'eau2', 'eau3'],
  BUTS: Mot[] = ['but0', 'but1', 'but2', 'but3'],
  /** Le bassin est presque plein : on le voit, on l'entend, et l'eau ralentit le temps de réagir. */
  ALERTE = 1.3;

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
  /** Les jours passés, et les digues qu'il a fallu refaire. */
  jours = 0;
  cede = 0;
  private foule: Foule;
  private badauds: Quelquun[] = [];
  private bateau: Lot;
  private batelier!: Quelquun;
  /** Où flotte la barque de Méryt : x, y, échelle. */
  private amarre: V3 = [-9, -9, 1];
  private large!: Cadrage;
  private tt = 0;
  private te = 0;
  /** Ce que le joueur a demandé, digue par digue. */
  private ouvert: boolean[] = [];
  private ecume: [number, number, number, number][] = [];
  private pousses: number[] = [];
  private alerte = -1;
  private aide = false;
  private vuAlerte = false;
  private touches = 0;
  private bip = 0;
  private dernierJour = -1;
  private fil = new Fil();
  constructor(
    private o: Outils,
    k?: number,
  ) {
    this.foule = new Foule(o.e);
    this.scene = scene({ essaims: this.foule.essaims, soleil: [-0.52, -0.5, 0.56] });
    const P = this.scene.pal;
    P.ciel = ['#1E62A4', '#5AA6CE', '#D6E6D2'];
    P.air = '#E3CDA8';
    P.dist = [90, 640];
    P.ombre = '#3A3A7A';
    P.zref = 34;
    this.cam = new Camera({ de: [0, -30, 30], a: [0, 20, 0], f: 15 });
    const B = new Tas();
    barque(B, 9);
    jalon(B, 4.4, 3, 0);
    this.bateau = o.e.lot(B);
    this.doigt = { debut: (x, y) => this.touche(x, y), ensemble: true };
    o.ui.lumiere(true);
    o.ui.sortie(() => void o.ui.noir(() => o.va('ville')));
    this.pose(k ?? Math.min(3, o.partie.champ));
  }
  ferme() {
    this.o.ui.sortie(null);
    this.o.ui.lumiere(false);
    this.o.ui.jour(null);
    this.fil.vide();
    this.vide();
    this.bateau.jette();
  }
  private vide() {
    for (const l of [...this.scene.fixes, ...this.scene.vifs]) if (l !== this.bateau) l.jette();
  }
  // ——— un champ
  pose(n: number) {
    const { o } = this,
      s = this.scene;
    if (this.ter) this.vide();
    this.fil.vide();
    this.n = n;
    this.c = CHAMPS[n]!;
    this.ter = new Terrasse(o.e, this.c);
    this.eau = new Eau(this.c);
    const H = this.c.rangs * 15;
    s.fixes = [...this.ter.fixes];
    s.vifs = [...this.ter.vifs, this.bateau];
    s.ombres = { c: [0, H / 2 + 4, 3], r: 34 + H * 0.7, cv: [0, H / 2 - 4, 3], rv: 14 + H * 0.62 };
    o.e.ombresSales = true;
    this.jours = this.cede = this.touches = 0;
    this.dernierJour = this.alerte = -1;
    this.aide = this.vuAlerte = false;
    this.pousses = this.ter.bassins.map(() => 0);
    this.ouvert = this.ter.digues.map(() => false);
    this.ecume = [];
    this.foule.gens = [];
    this.equipes = [...Array(this.c.equipes)].map((_, k) => {
      const g = [0, 1, 2].map(() => quelquun({ p: [0, 0, 0], outil: 'houe', robe: false })),
        x = this.repos(k);
      this.foule.gens.push(...g);
      return { g, ou: -1, x, de: x, vol: 1 };
    });
    this.peuple();
    this.cadre();
    this.niveaux();
    for (const d of this.ter.digues) {
      d.ouvert = d.rompue = 0;
      this.ter.trace(d);
      d.chute.vu = false;
    }
    this.etape = 'arrive';
    this.te = 0;
    const l = this.large;
    this.cam.pose({ ...l, de: [l.de[0], l.de[1] - 7, l.de[2] + 9], a: [l.a[0], l.a[1] + 7, l.a[2]] });
    this.cam.va(l, 1.5, () => {
      this.etape = 'joue';
      this.te = 0;
      if (n === 0) o.ui.parle('meryt', 'toucheDigue');
      else if (n === 1) o.ui.parle('meryt', 'parOu');
      else if (n === 3) o.ui.parle('khety', 'monVillage');
      if (n) this.fil.apres(4, () => o.ui.tais());
    });
    o.ui.vide();
    this.titre();
  }
  /** Où attend l'équipe k tant qu'on ne l'a pas appelée. */
  private repos(k: number): V3 {
    return this.ter.devant(this.c.equipes === 3 ? [0.08, 0.5, 0.92][k]! : k ? 0.86 : 0.15);
  }
  private titre() {
    this.o.ui.titre(mot(TITRES[this.n]!), mot(BUTS[this.n]!));
  }
  private peuple() {
    this.badauds = [];
    const ajoute = (p: V3, az: number, robe = false, enfant = false) => this.badauds.push(quelquun({ p, az, robe, enfant })),
      xg = this.ter.X[0]!,
      xd = this.ter.X[this.c.cols]!;
    ajoute([xg - 3.1, 4.6, 2.9], -1.4, true);
    ajoute([xg - 4.4, 5.8, 2.9], -1.5);
    ajoute([xg - 3.4, 6.9, 2.9], -1.3, false, true);
    ajoute([xd + 2.9, 7.4, 2.95], 1.5, true);
    ajoute([xd + 4, 6, 3], 1.3);
    if (this.c.village !== undefined) {
      const b = this.ter.bassins[this.c.village]!,
        [x, y] = this.ter.place(b),
        z = b.fond + HAUT_VILLAGE;
      for (const [u, v, r, k] of [
        [-0.6, -3.5, 1, 0],
        [0.9, -3.6, 0, 0],
        [-1.6, -3.3, 0, 1],
        [3.5, -2.2, 1, 0],
      ] as const)
        ajoute([x + u, y + v, z], Math.PI, !!r, !!k);
    }
    this.batelier = quelquun({ p: [0, 0, 0], robe: true });
    this.foule.gens.push(...this.badauds, this.batelier);
  }
  private cadre() {
    const { cols, rangs } = this.c;
    this.large = (
      [
        { de: [0, -18, 13], a: [0, 7.4, 2.2], f: 17.5, large: 23.5 },
        { de: [0, -19, 20], a: [0, 12.4, 3], f: 17.5, large: 23 },
        { de: [0, -19.5, 28], a: [0, 17, 4], f: 17, large: 23.5 },
      ] as Cadrage[]
    )[rangs - 1]!;
    if (cols === 2) this.large = { de: [0, -25, 31], a: [0, 19, 5.5], f: 16, large: 36.5 };
  }
  taille() {
    if (!this.cam.enRoute) this.cam.calcule(this.tt);
  }
  private ecranDe(p: V3): [number, number] {
    const [x, y] = this.cam.ecran(p);
    return [x, y];
  }
  // ——— ce que le joueur touche
  private touche(x: number, y: number) {
    this.o.son.reveille();
    if (this.etape !== 'joue') return;
    let m = 66,
      k = -1;
    for (const d of this.ter.digues) {
      const p = this.bouton(d),
        q = Math.hypot(p[0] - x, p[1] - y);
      if (q < m) {
        m = q;
        k = d.k;
      }
    }
    // toucher l'eau d'un bassin vaut pour la digue qui le vide
    if (k < 0) {
      const b = this.ter.bassins.find((b) => this.dans(b, x, y));
      if (b) k = this.eau.aval(b.i);
    }
    if (k >= 0) this.bascule(k);
  }
  private dans(b: Bassin, x: number, y: number) {
    const w = this.cam.sol(x, y, b.fond + this.eau.d[b.i]! * MARQUE);
    let ins = false;
    for (let i = 0, k = b.P.length - 1; i < b.P.length; k = i++) {
      const [xa, ya] = b.P[i]!,
        [xb, yb] = b.P[k]!;
      if (ya > w[1] !== yb > w[1] && w[0] < ((xb - xa) * (w[1] - ya)) / (yb - ya) + xa) ins = !ins;
    }
    return ins;
  }
  /** Ouvre ou referme une digue. */
  bascule(k: number) {
    const { son, ui } = this.o;
    if (this.eau.casse[k]) return;
    if (this.ouvert[k]) {
      this.ouvert[k] = false;
      son.pose();
      tape(12);
      if (this.vuAlerte) ui.tais();
      return;
    }
    const libre = (e: Equipe) => e.ou < 0 || !this.ouvert[e.ou] || Math.abs(this.eau.pousse(e.ou)) < 0.2,
      d = this.ter.digues[k]!,
      loin = (e: Equipe) => Math.hypot(e.x[0] - d.milieu[0], e.x[1] - d.milieu[1]),
      e = this.equipes.find((e) => e.ou === k) ?? this.equipes.filter(libre).sort((a, b) => loin(a) - loin(b))[0];
    if (!e) {
      // toutes creusent : on le dit, sans choisir à la place du joueur
      son.note(200, 0.16, 0.12, 0, 'triangle', 0.8);
      tape(30);
      ui.secoue();
      ui.parle(this.n === 3 ? 'khety' : 'meryt', 'toutesPrises');
      this.fil.apres(2.6, () => ui.tais());
      return;
    }
    if (e.ou !== k) {
      if (e.ou >= 0) this.ouvert[e.ou] = false;
      e.ou = k;
      e.de = e.x;
      e.vol = 0;
    }
    this.ouvert[k] = true;
    this.touches++;
    son.prend();
    tape(8);
    ui.tais();
  }
  // ——— le temps qui passe
  avance(dt: number, t: number) {
    this.tt = t;
    this.te += dt;
    this.fil.avance(dt);
    const { son, ui } = this.o;
    for (const e of this.equipes)
      if (e.vol < 1) {
        e.vol = Math.min(1, e.vol + dt / 0.5);
        if (e.vol >= 1) son.creuse();
      }
    if (this.etape === 'joue') this.coule(dt);
    else this.alerte = -1;
    this.niveaux();
    this.semis(dt);
    this.digues(dt);
    this.personnes(t);
    this.foule.anime(t, dt);
    this.signes();
    this.scene.ecumes = this.ecume;
    son.eau(
      borne(
        this.ecume.reduce((a, b) => a + b[3] * 0.4, 0),
        0,
        1,
      ),
    );
    const j = Math.floor(this.jours) + 1;
    if (j !== this.dernierJour && this.etape !== 'fini') {
      this.dernierJour = j;
      ui.jour(mot('jour', { a: j }));
    }
  }
  private coule(dt: number) {
    const { eau, ter } = this,
      { ui, son } = this.o,
      actif = ter.digues.map((d) => d.ouvert > 0.55),
      passe = ter.digues.some((d) => eau.casse[d.k] || (actif[d.k] && Math.abs(eau.pousse(d.k)) > 0.02));
    // un bassin presque plein, et qui monte encore
    this.alerte = -1;
    eau.d.forEach((h, i) => {
      if (h < eau.limite(i) - ALERTE) return;
      let q = 0;
      eau.P.forEach((p, k) => {
        if (!actif[k] && !eau.casse[k]) return;
        if (p.a === i) q -= eau.q[k]!;
        if (p.b === i) q += eau.q[k]!;
      });
      if (q > 0.05) this.alerte = i;
    });
    let v = passe ? 1 : 0;
    if (this.alerte >= 0) {
      v = 0.42;
      if (!this.vuAlerte) {
        // la première fois, le temps attend que le joueur referme
        if (this.n === 1) {
          v = 0;
          this.aide = true;
          if (!ui.ditQuelque) ui.parle('meryt', 'referme');
        } else this.vuAlerte = true;
      }
      if (this.tt > this.bip) {
        this.bip = this.tt + 0.42;
        son.note(660, 0.12, 0.1, 0, 'square', 0.9);
      }
    } else if (this.n === 1 && this.aide) this.vuAlerte = true;
    const avant = eau.ruptures.length;
    if (v) {
      eau.avance(dt * v, actif);
      this.jours += dt * v;
    }
    if (eau.ruptures.length > avant) this.rompt(eau.ruptures[avant]!);
    if (eau.fini) this.gagne();
  }
  private rompt(i: number) {
    const { ui, son } = this.o,
      village = i === this.c.village,
      n = this.eau.ruptures.length - this.cede;
    this.cede += n;
    this.jours += n * REFAIRE;
    this.cam.secousse = 0.55;
    son.rompt();
    tape(60);
    ui.tais();
    ui.titre(mot('deborde'), mot(village ? 'debordeVillage' : 'debordeDit', { a: n * REFAIRE }));
    for (const g of this.badauds) this.foule.pose(g, 'peur');
    this.fil.apres(3.2, () => {
      if (this.etape !== 'joue') return;
      this.titre();
      for (const g of this.badauds) this.foule.pose(g, 'attend');
    });
  }
  private gagne() {
    const { ui, son, partie } = this.o,
      m = 'champ' + this.n,
      j = Math.floor(this.jours) + 1,
      avant = partie.mieux[m];
    this.etape = 'fini';
    this.te = 0;
    this.ouvert = this.ouvert.map(() => false);
    ui.tais();
    ui.jour(null);
    ui.jetons(0, 0, 'houe');
    ui.titre(mot('semeJour', { a: j }), this.cede ? mot(this.cede > 1 ? 'digues' : 'digue1', { a: this.cede }) : mot('sansDeborder'));
    son.fete();
    tape(40);
    for (const g of this.foule.gens) this.foule.pose(g, 'joie');
    partie.preuves.push({
      s: 'bassin',
      m,
      e: this.cede,
      neuf: !partie.preuves.some((p) => p.m === m),
      aide: this.aide || this.n === 0,
      t: Date.now(),
    });
    partie.champ = Math.max(partie.champ, this.n + 1);
    partie.mieux[m] = Math.min(avant ?? 999, j);
    if (this.n === 3) {
      if (!partie.faits.includes('bassins')) partie.faits.push('bassins');
      // appliqué : les six bassins du village vidés sans qu'une digue cède
      if (!this.cede && !partie.applique.includes('bassin')) partie.applique.push('bassin');
    }
    this.o.garde();
    const l = this.large;
    this.cam.va({ ...l, de: [l.de[0], l.de[1] + 1, l.de[2] + 8], a: [l.a[0], l.a[1] - 4.2, l.a[2] - 1] }, 2.2);
    this.fil.apres(1.6, () => {
      if (this.etape !== 'fini') return;
      ui.parle(this.n === 3 ? 'khety' : 'meryt', avant && j < avant ? 'record' : (['sec1', 'sec2', 'sec3', 'sec4'] as const)[this.n]!, 'bas');
      ui.boutons([
        { t: mot('rejouer'), c: 'c2', f: () => void ui.noir(() => this.pose(this.n)) },
        this.n < 3
          ? { t: mot('continuer'), c: 'r c1', f: () => void ui.noir(() => this.pose(this.n + 1)) }
          : { t: mot('chezToi'), c: 'r c1', f: () => void ui.noir(() => this.o.va('ville')) },
      ]);
    });
  }
  // ——— ce qu'on voit
  private niveaux() {
    for (const b of this.ter.bassins) this.ter.eau(b, this.eau.d[b.i]!);
    this.ter.monte(this.eau.fleuve);
    this.scene.miroir = this.eau.fleuve * MARQUE;
  }
  private semis(dt: number) {
    this.ter.bassins.forEach((b, i) => {
      const but = this.eau.seme(i) ? 1 : 0,
        v = this.pousses[i]!;
      if (v === but) return;
      if (but && !v) {
        this.o.son.note(523 * 1.122 ** (i * 2), 0.5, 0.14, 0, 'triangle', 1);
        this.o.son.note(784 * 1.122 ** (i * 2), 0.6, 0.1, 0.09, 'triangle', 1);
      }
      this.pousses[i] = but ? Math.min(1, v + dt / 0.9) : 0;
      const k = this.pousses[i]!;
      this.ter.seme(b, sortie(k) * (1 + 0.3 * Math.sin(k * Math.PI)));
    });
  }
  private digues(dt: number) {
    this.ecume = [];
    const { eau } = this;
    for (const d of this.ter.digues) {
      const e = this.equipes.find((e) => e.ou === d.k),
        but = this.ouvert[d.k] && e && e.vol >= 1 ? 1 : 0;
      d.ouvert = Math.abs(d.ouvert - but) < 0.01 ? but : suit(d.ouvert, but, but ? 7 : 10, dt);
      const r = eau.casse[d.k] ? 1 : 0;
      d.rompue = Math.abs(d.rompue - r) < 0.01 ? r : suit(d.rompue, r, r ? 12 : 3, dt);
      this.ter.trace(d);
      const A = this.ter.bassins[d.a]!,
        B = d.b >= 0 ? this.ter.bassins[d.b]! : null,
        za = A.fond + eau.d[d.a]! * MARQUE,
        zb = B ? B.fond + eau.d[d.b]! * MARQUE : eau.fleuve * MARQUE,
        q = this.etape !== 'joue' ? 0 : eau.casse[d.k] ? 1.6 : d.ouvert > 0.5 ? eau.pousse(d.k) : 0,
        v = Math.abs(q);
      if (v < 0.04 || Math.abs(za - zb) < 0.06) {
        d.chute.vu = false;
        continue;
      }
      const [x, y] = this.ter.nappe(d, Math.max(za, zb), Math.min(za, zb), Math.min(1.6, v), q > 0 ? 1 : -1);
      if (this.ecume.length < 8) this.ecume.push([x, y, 2.4 + 1.6 * v, Math.min(1, v * 1.3)]);
    }
  }
  /** Où se pose le bouton d'une digue : sur son flanc, à côté de la chute quand elle est ouverte. */
  private bouton(d: Digue): [number, number] {
    const long = d.n[1] !== 0,
      cote = this.ouvert[d.k] ? 1 : 0;
    return this.ecranDe(
      long ? [d.milieu[0] + cote * 3.5, d.milieu[1] - 1.15, d.milieu[2] - 1.5] : [d.milieu[0], d.milieu[1] - cote * 3.1, d.milieu[2] + 0.4],
    );
  }
  private signes() {
    const { ui } = this.o,
      { eau } = this,
      joue = this.etape === 'joue';
    for (const d of this.ter.digues) {
      const f = eau.pousse(d.k),
        oui = this.ouvert[d.k]!,
        nom = 'd' + d.k;
      if (!joue || eau.casse[d.k] || (!oui && Math.abs(f) < 0.12) || (oui && Math.abs(f) < 0.05 && d.ouvert > 0.9)) {
        ui.balise(nom, null);
        continue;
      }
      const p = this.bouton(d),
        recoit = f > 0 ? d.b : d.a,
        chaud = oui && recoit >= 0 && recoit === this.alerte,
        tour = d.n[1] !== 0 ? 0 : f > 0 ? -90 : 90;
      ui.balise(
        nom,
        [p[0], p[1] + (oui ? 19 : 24)],
        oui ? icone('stop', 22) : `<b style="transform:rotate(${tour}deg)">${icone('descend', 26)}</b>`,
        'digue ' + (chaud ? 'danger' : oui ? 'oui' : ''),
      );
    }
    ui.balise('alerte', null);
    if (this.alerte >= 0 && joue) {
      const b = this.ter.bassins[this.alerte]!;
      ui.balise(
        'alerte',
        this.ecranDe([b.c[0] - (b.i === this.c.village ? 2.4 : 0), b.c[1] - 4.6, b.fond + eau.d[b.i]! * MARQUE + 0.6]),
        this.c.cols === 2 ? '!' : mot('presquePlein'),
        'danger',
      );
    }
    if (joue) {
      const libres = this.equipes.filter((e) => e.ou < 0 || !this.ouvert[e.ou]).length;
      ui.equipes(this.c.equipes, libres);
    }
    // la main, tant que le joueur n'a rien touché ; puis quand il faut refermer pour la première fois
    const d =
      this.n === 0 && !this.touches
        ? this.ter.digues[0]!
        : this.n === 1 && this.aide && !this.vuAlerte
          ? this.ter.digues.find((d) => this.ouvert[d.k] && d.b === this.alerte)
          : null;
    ui.toucheIci(joue && d ? this.bouton(d) : null);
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
  private personnes(t: number) {
    // la barque de Méryt attend en bas à gauche, quel que soit l'appareil
    const { cam } = this,
      zr = this.eau.fleuve * MARQUE;
    if (!cam.enRoute || this.etape === 'arrive') {
      const l = Math.min(cam.w * 0.17, cam.h * 0.1),
        x = Math.max(cam.w * 0.23, l + 8),
        g = cam.sol(x - l, cam.h * 0.925, zr),
        d = cam.sol(x + l, cam.h * 0.925, zr);
      if (this.etape !== 'fini') this.amarre = [(g[0] + d[0]) / 2, g[1], (d[0] - g[0]) / 9];
    }
    const [xb, yb, E] = this.amarre,
      ab = 0.2 + 0.03 * Math.sin(t * 0.7),
      zb = zr + 0.13 * E + Math.sin(t * 1.1) * 0.04;
    pose([xb, yb, zb], ab, E, this.bateau.MO);
    this.batelier.p = [xb - 1.5 * E * Math.cos(ab), yb - 1.5 * E * Math.sin(ab), zb + 0.35 * E];
    this.batelier.az = -0.5;
    this.batelier.ech = 1.35 * E;
    this.equipes.forEach((e, k) => {
      const d = e.ou >= 0 ? this.ter.digues[e.ou]! : null,
        but: V3 = d ? [...d.milieu] : this.repos(k),
        u = e.vol,
        en = u < 1;
      // elles sautent d'une digue à l'autre
      e.x = en ? (vers(e.de, but, u * u * (3 - 2 * u)) as V3) : but;
      if (en) e.x[2] += 5 * Math.sin(Math.PI * u) + 0.2;
      const travaille = d && (Math.abs(d.ouvert - (this.ouvert[d.k] ? 1 : 0)) > 0.02 || (this.ouvert[d.k] && this.etape === 'joue'));
      e.g.forEach((g, i) => {
        if (d && !en) {
          const [p, az] = this.place(d, i);
          g.p = p;
          g.az = az;
          g.outil = this.etape === 'fini' ? null : 'houe';
          g.ech = 1.5;
          this.foule.pose(g, this.etape === 'fini' ? 'joie' : this.eau.casse[d.k] ? 'peur' : travaille ? 'creuse' : 'attend');
        } else {
          g.p = [e.x[0] + (i - 1) * 0.95, e.x[1] - (i === 1 ? 0.35 : 0), e.x[2]];
          g.az = d ? 0 : Math.PI + (i - 1) * 0.3;
          g.outil = 'houe';
          g.ech = 1.5;
          this.foule.pose(g, d ? 'court' : this.etape === 'fini' ? 'joie' : 'attend');
        }
      });
    });
  }
  etat() {
    const E = (p: V3) => this.ecranDe(p).map((x) => Math.round(x));
    return {
      n: this.n,
      etape: this.etape,
      jours: +this.jours.toFixed(2),
      cede: this.cede,
      alerte: this.alerte,
      d: this.eau.d.map((x) => +x.toFixed(2)),
      fleuve: +this.eau.fleuve.toFixed(2),
      ouvert: this.ouvert.slice(),
      pousse: this.ter.digues.map((d) => +this.eau.pousse(d.k).toFixed(2)),
      equipes: this.equipes.map((e) => e.ou),
      digues: this.ter.digues.map((d) => this.bouton(d).map((x) => Math.round(x))),
      bassins: this.ter.bassins.map((b) => E([b.c[0], b.c[1], b.fond + this.eau.d[b.i]! * MARQUE])),
      route: this.cam.enRoute,
    };
  }
}
