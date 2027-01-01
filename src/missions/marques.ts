/* « La nuit des marques ». Trois familles sur trois toits, une barque de trois places, une eau qui monte d'autant à chaque voyage.
   On touche un toit, la barque y va ; on touche le quai, elle rentre. À chaque retour l'eau laisse une marque sur la stèle, et le jalon rouge dit où sera la suivante.
   Personne n'est perdu : un toit noyé trop tôt se repêche encore, mais les siens rentrent trempés.
   Aucun toucher n'est perdu non plus : la barque ne part jamais à moitié chargée, et elle se souvient de ce qu'on lui a demandé. */
import type { Ecran, Outils } from '../ecran.ts';
import { barque, jalon } from '../lieux/choses.ts';
import { Foule, quelquun, type Quelquun } from '../lieux/gens.ts';
import { QUAI, STELE, Village } from '../lieux/village.ts';
import { borne, rebond, sortie, suit, tourne } from '../moteur/calcul.ts';
import { Camera, type Cadrage } from '../moteur/camera.ts';
import { accoste, chemin, distance, pousse, type P2 } from '../moteur/chemin.ts';
import { tape, type Doigt } from '../moteur/doigt.ts';
import { PALETTE, scene, type Lot, type Scene } from '../moteur/encre.ts';
import { Fil } from '../moteur/fil.ts';
import { CL, numero, Tas } from '../moteur/formes.ts';
import { pose, vers, type V3 } from '../moteur/maths.ts';
import { JUSTE } from '../savoirs.ts';
import { icone } from '../ui/icones.ts';
import { mot } from '../ui/mots.ts';
import { APPELS, GAGNE, noye, PLACES, TOITS } from './nuit.ts';

type Etape = 'eveil' | 'rame' | 'debarque' | 'monte' | 'prevoit' | 'aube';
type Gens = {
  q: Quelquun;
  toit: number;
  ou: 'toit' | 'eau' | 'saute' | 'barque' | 'quai';
  s: number;
  de: V3;
  t: number;
  vers: 'barque' | 'quai';
  place: V3;
  trempe: boolean;
  /** Le moment où cette personne monte sur son toit ; avant, on ne la voit pas. */
  monte: number;
};
/** Là où la barque va : un toit, le quai, ou un point de l'eau. */
type Cap = { toit: number; p: P2; a: number | null };
const PAUME = 4, // quatre paumes dans une marque
  LONG = 7.2, // la barque
  MARGE = 1.45, // de l'axe de la barque au mur
  QUAI_ = -1,
  LIBRE = -2,
  TAILLE = 1.42,
  LUNE: V3 = [0.13, 1, 0.038];
export class Marques implements Ecran {
  scene: Scene;
  cam: Camera;
  doigt: Doigt;
  etape: Etape = 'eveil';
  /** La hauteur de l'eau, et celle qu'elle avait à chaque retour. */
  L = 0;
  marques: number[] = [0];
  voyage = 0;
  prevu: number | null = null;
  private v: Village;
  private foule: Foule;
  private gens: Gens[] = [];
  private meryt: Quelquun;
  private bateau: Lot;
  private mousse: Lot;
  private b = { x: QUAI[0] - 0.35, y: QUAI[1] + 0.9, a: 0, vx: 0, vy: 0 };
  private cap: Cap | null = null;
  private route: P2[] = [];
  private tr = 0;
  private lj: Lot;
  private tj = new Tas(numero(), CL.jalon);
  private te = 0;
  private y0 = 0;
  private h0 = 0;
  private tire = false;
  /** Le doigt a glissé, au lieu de toucher seulement. */
  private bouge = false;
  /** On a demandé le quai pendant que les gens montaient à bord. */
  private presse = false;
  private vie = 0;
  private sillage: [number, number, number, number][] = [];
  private feux: number[] = TOITS.map(() => 0);
  private fil = new Fil();
  /** Une nuit rejouée ne prouve plus rien : on en connaît les hauteurs. */
  private deja = false;
  private guide = 0;
  private oisif = 0;
  /** Pendant ce temps-là, la main montre ce qu'il faut toucher. */
  private rappel = 0;
  private pas = 0;
  private suivi: P2 = [0, 0];
  private large: Cadrage = { de: [0, -20.5, 12.2], a: [0.2, 14, 1.9], f: 24, large: 19.4 };
  private pres: Cadrage = { de: [STELE[0] - 1.2, STELE[1] - 8.6, 3.0], a: [STELE[0] - 0.05, STELE[1], 1.5], f: 24, large: 4.6 };
  constructor(private o: Outils) {
    const { e, ui } = o;
    this.deja = o.partie.faits.includes('marques');
    this.v = new Village(e, TOITS);
    this.foule = new Foule(e);
    this.scene = scene({
      soleil: [-0.55, -0.42, 0.6],
      ombres: { c: [0, 9, 0], r: 27, cv: [0, 8, 1], rv: 24 },
      essaims: this.foule.essaims,
      nuit: 1,
      astre: LUNE,
      disque: 0.028,
      miroir: 0,
      lampeC: '#FFA347',
      pal: {
        ...PALETTE,
        ombre: '#3A2C66',
        zref: 27,
        dist: [46, 300],
        air: '#F3C79A',
        etoiles: 1,
        ciel: ['#4E8FC4', '#F0B98C', '#FFE6A8'],
        haut: 0.24,
      },
    });
    const B = new Tas();
    barque(B, LONG, false, 0.125);
    this.bateau = e.lot(B);
    this.mousse = e.lot(ecumeBarque());
    this.mousse.ombre = false;
    this.lj = e.lot();
    this.lj.ombre = false; // le fanion ondule trop près de la pierre : son ombre y ferait des taches
    this.scene.fixes = [...this.v.fixes];
    this.scene.vifs = [...this.v.vifs, this.bateau, this.mousse, this.lj];
    this.meryt = quelquun({ p: [0, 0, 0], robe: true, ech: 1.42, outil: 'torche', pose: 'montre', peau: [138, 82, 48], pagne: [242, 234, 214] });
    TOITS.forEach(([, , , n], i) => {
      for (let k = 0; k < n; k++) {
        const j = this.gens.length,
          q = quelquun({ p: [0, 0, 0], az: Math.PI, ech: TAILLE, robe: (i + k) % 2 === 0, enfant: k === 1, pose: 'peur' });
        this.gens.push({
          q,
          toit: i,
          ou: 'toit',
          s: 0,
          de: [0, 0, 0],
          t: 0,
          vers: 'barque',
          place: [-4.3 + (j % 5) * 1.3 + (j > 4 ? 0.6 : 0), -8.75 - Math.floor(j / 5) * 1.1, 1.96],
          trempe: false,
          monte: APPELS[0]!.includes(i) ? -1 : Infinity,
        });
      }
    });
    this.gens.forEach((g) => (g.q.p = this.chez(g)));
    this.foule.gens = [this.meryt, ...this.gens.map((g) => g.q)];
    this.cam = new Camera({ de: [0.4, -14, 7.4], a: [0, 10, 2.2], f: 24, large: 13 });
    this.doigt = { debut: (x, y) => this.debut(x, y), bouge: (x, y) => this.glisse(x, y), fin: () => this.fin() };
    ui.vide();
    ui.sortie(() => void ui.noir(() => o.va('ville')));
    this.feux[0] = 1;
    this.fil.apres(0.5, () => this.commence());
  }
  ferme() {
    this.o.ui.sortie(null);
    this.fil.vide();
    for (const l of [...this.scene.fixes, ...this.scene.vifs]) l.jette();
  }
  /** Qui appelle en ce moment : les toits de ce voyage où il reste du monde, ou à défaut tous ceux où il en reste. */
  private get appels() {
    const R = TOITS.map((_, i) => i).filter((i) => this.restent(i).length),
      A = R.filter((i) => APPELS[this.voyage]?.includes(i));
    return A.length ? A : R;
  }
  private restent(i: number) {
    return this.gens.filter((g) => g.toit === i && (g.ou === 'toit' || g.ou === 'eau'));
  }
  private get aBord() {
    return this.gens.filter((g) => g.ou === 'barque' || (g.ou === 'saute' && g.vers === 'barque')).length;
  }
  private get plein() {
    return this.aBord > 0 && (this.aBord >= PLACES || !this.appels.some((i) => i === this.charge));
  }
  /** Le toit où l'on embarque. */
  private charge = -1;
  /** La place de quelqu'un sur son toit, ou dans l'eau à côté. */
  private chez(g: Gens): V3 {
    const r = this.v.toits[g.toit]!,
      L = this.gens.filter((o) => o.toit === g.toit),
      u = (L.indexOf(g) - (L.length - 1) / 2) * 1.45,
      w = g.ou === 'eau' ? -r.p / 2 - 1.5 : -r.p / 2 + 1.05 + (L.indexOf(g) % 2) * 0.55,
      c = Math.cos(r.a),
      s = Math.sin(r.a);
    return [r.x + u * c - w * s, r.y + u * s + w * c, g.ou === 'eau' ? this.L * 0.5 - 0.62 : r.h * 0.5 + 0.05];
  }
  // ——— le doigt
  private debut(x: number, y: number) {
    this.o.son.reveille();
    if (this.etape === 'rame') {
      this.tire = true;
      this.vise(x, y, true);
      tape(6);
    } else if (this.etape === 'prevoit') {
      this.tire = true;
      this.bouge = false;
      this.y0 = y;
    } else if (this.etape === 'monte' && this.marques.length > this.voyage && this.te > 2.9) this.apres();
    else if (this.etape === 'aube' && this.te > 2.4) this.fil.avance(9);
  }
  private glisse(x: number, y: number) {
    if (!this.tire) return;
    if (this.etape === 'rame') this.vise(x, y);
    if (this.etape === 'prevoit') {
      if (!this.bouge) {
        // un doigt qui tremble ne déplace rien
        if (Math.abs(y - this.y0) < 8) return;
        this.bouge = true;
        this.h0 = this.prevu ?? this.L;
      }
      const m = this.cam.ecran(this.v.stele(0, 1)),
        n = this.cam.ecran(this.v.stele(0, 2));
      this.place(this.h0 + (this.y0 - y) / Math.max(20, m[1] - n[1]), 0.16);
    }
  }
  /** Le jalon à cette hauteur. Les marques le retiennent un peu, et il ne descend pas sous l'eau. */
  private place(h: number, aimant: number) {
    const b = borne(h, this.L, 5.2),
      e = Math.round(b),
      k = Math.abs(b - e) < aimant ? e : b;
    if (Math.round((this.prevu ?? this.L) * PAUME) !== Math.round(k * PAUME)) {
      this.o.son.cran();
      tape(3);
    }
    this.prevu = k;
  }
  private fin() {
    if (this.etape === 'prevoit' && this.tire) {
      // un simple toucher plante le jalon là où est le doigt
      if (!this.bouge) {
        let a = 0,
          b = 5.2;
        for (let i = 0; i < 18; i++) {
          const m = (a + b) / 2;
          if (this.cam.ecran(this.v.stele(0, m))[1] > this.y0) a = m;
          else b = m;
        }
        this.place(a, 0.25);
      }
      this.o.son.plante();
      tape(14);
      this.o.ui.boutons([{ t: mot('partir'), f: () => this.part(), pulse: true }]);
    }
    this.tire = false;
  }
  private vise(x: number, y: number, net = false) {
    this.oisif = 0;
    const { ui } = this.o,
      quai = y > this.cam.ecran([QUAI[0], QUAI[1] + 0.2, this.L * 0.5])[1];
    // tant que les gens montent, la barque attend ; demander le quai, c'est partir dès que tout le monde est là
    if (this.aBord && !this.plein) {
      if (quai) this.presse = true;
      return;
    }
    // le toit qui appelle le plus proche du doigt
    let toit = -1,
      d0 = 1;
    for (const i of this.appels) {
      const r = this.v.toits[i]!,
        c = this.cam.ecran([r.x, r.y, r.h * 0.5 + 1]),
        b = this.cam.ecran([r.x + r.l / 2, r.y, r.h * 0.5 + 1]),
        R = Math.max(36, b[0] - c[0] + 16),
        d = Math.max(Math.abs(x - c[0]) / R, Math.abs(y - c[1]) / (R * 0.95));
      if (d < d0) [toit, d0] = [i, d];
    }
    if (this.plein ? toit >= 0 : quai && toit < 0) {
      // rien à faire là pour l'instant : Méryt le dit, et la main montre où toucher
      if (net) {
        ui.parle('meryt', this.plein ? 'nuit2' : 'nuit1');
        this.rappel = 3;
        this.o.son.note(196, 0.12, 0.07);
      }
      return;
    }
    if (toit >= 0) return this.vers(toit);
    if (quai) return this.vers(QUAI_);
    const p = this.cam.sol(x, y, this.L * 0.5),
      P: P2 = [borne(p[0], -9, 9), borne(p[1], QUAI[1] + 0.6, 27)];
    for (const m of this.v.murs.concat(this.v.toits)) {
      const d = pousse(m, P[0], P[1], MARGE);
      if (d) [P[0], P[1]] = d;
    }
    this.cap = { toit: LIBRE, p: P, a: null };
    this.rappel = 0;
    this.tr = 0;
  }
  private vers(i: number) {
    if (this.cap?.toit === i) return;
    this.rappel = 0;
    const b = this.b,
      nage = i >= 0 && this.restent(i).some((g) => g.ou === 'eau'),
      // ceux qui nagent attendent devant leur maison : on les rejoint par là
      d =
        i < 0
          ? { p: [QUAI[0] - 0.35, QUAI[1] + 0.9] as P2, a: 0 }
          : accoste(this.v.toits[i]!, b.x, b.y, MARGE + 0.08, nage ? [0, 60, 30, 30] : [0, 60, 2, 2]);
    this.cap = { toit: i, p: d.p, a: d.a };
    this.tr = 0;
    this.o.son.note(i < 0 ? 392 : 523, 0.14, 0.08);
  }
  // ——— le déroulé
  private commence() {
    this.etape = 'rame';
    this.te = 0;
    this.cam.va(this.large, 1.7);
    this.o.ui.titre(mot('nuit'), mot('nuitBut'));
    this.tetes();
    this.fil.apres(0.9, () => this.etape === 'rame' && !this.voyage && !this.aBord && this.o.ui.parle('meryt', 'nuit1'));
  }
  private tetes() {
    this.o.ui.jetons(this.gens.length, this.gens.filter((g) => g.ou === 'quai').length, 'gens');
  }
  private rentre() {
    this.etape = 'debarque';
    this.te = 0;
    this.pas = 0;
    this.cap = null;
    this.tire = false;
    this.o.ui.tais();
  }
  /** L'eau monte sous nos yeux, devant la stèle. */
  private montre() {
    this.etape = 'monte';
    this.te = 0;
    this.voyage++;
    const { ui } = this.o;
    ui.titre('', '');
    ui.jetons(0, 0, 'gens');
    this.cam.va(this.pres, 0.8);
  }
  private apres() {
    // un toit que l'eau a passé : les siens nagent
    for (const g of this.gens)
      if (g.ou === 'toit' && noye(this.L, TOITS[g.toit]![2])) {
        g.ou = 'eau';
        g.trempe = true;
        g.q.p = this.chez(g);
        this.foule.pose(g.q, 'nage');
      }
    if (this.gens.every((g) => g.ou === 'quai')) this.leve();
    else this.prevoit();
  }
  private prevoit() {
    const { ui } = this.o;
    this.etape = 'prevoit';
    this.te = 0;
    this.prevu = null;
    this.bouge = false;
    ui.ecart(null);
    ui.sansTraits();
    ui.titre(mot('ouEau'), mot('ouEauBut'));
  }
  private part() {
    if (this.etape !== 'prevoit' || this.prevu === null) return;
    const { ui } = this.o;
    this.etape = 'rame';
    this.te = 0;
    this.oisif = 0;
    this.charge = -1;
    this.presse = false;
    ui.boutons([]);
    ui.sansTraits();
    const nage = this.gens.some((g) => g.ou === 'eau');
    ui.titre(mot('nuit'), mot(nage ? 'nuitNage' : this.voyage === 1 ? 'nuitBut2' : 'nuitBut3'));
    this.tetes();
    this.cam.va(this.large, 0.9);
    // l'eau est entrée chez eux : d'autres familles montent sur leur toit
    let n = 0;
    for (const g of this.gens)
      if (g.monte === Infinity && this.appels.includes(g.toit)) {
        const k = n++;
        g.monte = this.vie + 0.55 + k * 0.13;
        this.fil.apres(0.55 + k * 0.13, () => this.o.son.note(392 + 46 * k, 0.1, 0.07));
      }
    for (const g of this.gens) if (g.ou === 'toit') this.foule.pose(g.q, this.appels.includes(g.toit) ? 'peur' : 'attend');
    if (this.voyage === 1)
      this.fil.apres(1.0, () => this.etape === 'rame' && !this.aBord && ui.parle('meryt', this.menace().length ? 'nuit3' : 'nuit3b', 'haut', 7));
  }
  /** Les toits que la ligne rouge dépasse. */
  private menace() {
    return this.prevu === null ? [] : this.appels.filter((i) => noye(this.prevu!, TOITS[i]![2]));
  }
  // ——— l'aube
  private leve() {
    const { ui, son, partie } = this.o,
      secs = this.gens.filter((g) => !g.trempe).length;
    this.etape = 'aube';
    this.te = 0;
    ui.ecart(null);
    ui.sansTraits();
    ui.titre('', '');
    ui.jetons(0, 0, 'gens');
    this.prevu = null;
    this.cam.va({ de: [-0.6, -21, 6.6], a: [0.2, 14, 5.0], f: 24, large: 15 }, 2.2);
    for (const g of this.gens) this.foule.pose(g.q, 'joie');
    son.fete();
    if (!partie.faits.includes('marques')) partie.faits.push('marques');
    this.o.garde();
    this.fil.apres(2.2, () => ui.titre(mot(secs === 9 ? 'neufSecs' : 'neufSauves'), secs === 9 ? '' : mot('neufTrempes', { a: 9 - secs })));
    this.fil.apres(4.2, () => {
      son.juste();
      ui.parle('meryt', 'nuit5', 'bas');
    });
    this.fil.apres(6.4, () =>
      ui.boutons([
        { t: mot('arreter'), c: 'c2', f: () => void ui.noir(() => this.o.va('ville')) },
        { t: mot('continuer'), c: 'r c1', f: () => void ui.noir(() => this.o.va('bassins', this.o.partie.champ > 3 ? 0 : undefined)) },
      ]),
    );
  }
  // ——— image après image
  avance(dt: number, t: number) {
    this.te += dt;
    this.vie += dt;
    this.fil.avance(dt);
    const { son } = this.o,
      s = this.scene,
      B = this.b;
    for (const g of this.gens) {
      const k = (this.vie - g.monte) / 0.42;
      g.q.vu = k > 0;
      g.q.ech = TAILLE * (k < 1 ? Math.max(0.05, rebond(k)) : 1);
    }
    this.navigue(dt);
    this.sautent(dt);
    if (this.etape === 'debarque') {
      if (!this.gens.some((g) => g.ou === 'barque' || g.ou === 'saute')) {
        if (this.te > 0.45) this.montre();
      } else if (this.te > 0.24) {
        const g = this.gens.find((g) => g.ou === 'barque');
        if (g) {
          g.ou = 'saute';
          g.vers = 'quai';
          g.de = g.q.p;
          g.t = 0;
          this.te = 0;
          son.note(330 + 60 * this.pas++, 0.2, 0.12);
        }
      }
    } else if (this.etape === 'monte') {
      const A = this.marques[this.voyage - 1]!,
        C = A + GAGNE,
        u = borne((this.te - 0.8) / 1.3, 0, 1);
      this.L = A + (C - A) * u * u * (3 - 2 * u);
      if (this.te > 2.15 && this.marques.length === this.voyage) {
        this.marques.push(C);
        son.souffle(2100, 0.25, 0.3, 0, 3, 1500);
        if (this.prevu !== null) this.mesure(C);
      }
      if (this.te > (this.prevu === null ? 3.4 : 4.2)) this.apres();
    }
    this.v.monte(this.L);
    this.v.anneaux(this.etape === 'rame' ? this.prevu : null, (i) => this.restent(i).some((g) => g.ou === 'toit'));
    s.miroir = this.L * 0.5;
    this.lumieres(dt, t);
    this.sousLeau();
    this.jalonDessine(t);
    this.reperes(dt);
    // la barque et ceux qu'elle porte
    const c = Math.cos(B.a),
      d = Math.sin(B.a),
      ro = Math.sin(t * 1.3) * 0.05,
      z = this.L * 0.5;
    pose([B.x, B.y, z + 0.18 + ro], B.a, 1, this.bateau.MO);
    pose([B.x, B.y, z + 0.035], B.a, 1, this.mousse.MO);
    this.meryt.p = [B.x + c * 2.05, B.y + d * 2.05, z + 0.52 + ro];
    this.meryt.az = B.a - Math.PI / 2;
    for (const g of this.gens)
      if (g.ou === 'barque') {
        const u = 0.95 - g.s * 1.12;
        g.q.p = [B.x + c * u, B.y + d * u, z + 0.4 + ro];
        g.q.az = B.a - Math.PI / 2;
      } else if (g.ou === 'eau') {
        const p = this.chez(g);
        g.q.p = [p[0], p[1], p[2] + Math.sin(t * 2.2 + g.q.ph) * 0.09];
      }
    this.foule.anime(t, dt);
    s.ecumes = this.sillage;
    son.eau(borne(Math.hypot(B.vx, B.vy) / 14 + (this.etape === 'monte' && this.te > 0.8 && this.te < 2.1 ? 0.6 : 0), 0, 1));
  }
  private mesure(B: number) {
    const e = Math.abs(this.prevu! - B) * PAUME,
      { ui, son, partie } = this.o,
      n = Math.round(e),
      sous = this.cam.ecran(this.v.stele(0, 0))[1] + 16; // sous la plus basse des marques
    partie.preuves.push({ s: 'marque', m: 'marques', e: Math.round(e * 100) / 100, neuf: !this.deja, aide: false, t: Date.now() });
    this.o.garde();
    if (e < 0.5) {
      ui.ecart({ n: mot('doigt'), t: '' }, sous);
      son.juste();
      tape(30);
    } else {
      ui.ecart({ n: String(n), t: mot(n < 2 ? 'paume' : 'paumes') }, sous);
      if (e <= JUSTE.marque) son.presque();
      else son.rate();
    }
  }
  private navigue(dt: number) {
    const b = this.b,
      M = this.v.murs.concat(this.v.toits);
    let reste = Infinity;
    // le premier monté, la barque se range contre ce toit jusqu'au dernier
    if (this.etape === 'rame' && this.aBord && !this.plein && this.cap?.toit !== this.charge) this.vers(this.charge);
    if (this.etape === 'rame' && this.cap) {
      this.tr -= dt;
      if (this.tr <= 0) {
        this.tr = 0.15;
        this.route = chemin(M, [b.x, b.y], this.cap.p, MARGE, (p) => p[1] > QUAI[1] && Math.abs(p[0]) < 11);
      }
      while (this.route.length > 1 && Math.hypot(this.route[0]![0] - b.x, this.route[0]![1] - b.y) < 0.9) this.route.shift();
      reste = 0;
      let p: P2 = [b.x, b.y];
      for (const w of this.route) {
        reste += Math.hypot(w[0] - p[0], w[1] - p[1]);
        p = w;
      }
      const w = this.route[0]!,
        dx = w[0] - b.x,
        dy = w[1] - b.y,
        L = Math.hypot(dx, dy) || 1,
        v = reste < 0.06 ? 0 : Math.min(9.5, 0.6 + reste * 2.5);
      if (this.cap.toit === LIBRE && reste < 0.3 && !this.tire) this.cap = null;
      b.vx = suit(b.vx, (dx / L) * v, 5.5, dt);
      b.vy = suit(b.vy, (dy / L) * v, 5.5, dt);
    } else {
      const k = this.etape === 'debarque' || this.etape === 'rame' ? 3.5 : 8;
      b.vx = suit(b.vx, 0, k, dt);
      b.vy = suit(b.vy, 0, k, dt);
    }
    if (this.etape === 'debarque' || this.etape === 'monte') {
      b.x = suit(b.x, QUAI[0] - 0.35, 5, dt);
      b.y = suit(b.y, QUAI[1] + 0.9, 5, dt);
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const V = Math.hypot(b.vx, b.vy),
      range = this.cap?.a ?? (this.etape === 'debarque' ? 0 : null);
    if (range !== null && (reste < 2.6 || this.etape === 'debarque')) {
      // on se range le long du mur, dans le sens le plus court
      let d = tourne(range - b.a);
      if (Math.abs(d) > Math.PI / 2) d = tourne(d + Math.PI);
      b.a += d * Math.min(1, dt * 6);
    } else if (V > 0.5) b.a += tourne(Math.atan2(b.vy, b.vx) - b.a) * Math.min(1, dt * 5);
    // ni l'avant ni l'arrière ne passent dans un mur
    for (let n = 0; n < 2; n++)
      for (const m of M)
        for (const k of [0, -0.36, 0.36]) {
          const x = b.x + Math.cos(b.a) * k * LONG,
            y = b.y + Math.sin(b.a) * k * LONG,
            d = pousse(m, x, y, k ? 0.5 : 1.1);
          if (!d) continue;
          b.x += d[0] - x;
          b.y += d[1] - y;
        }
    b.y = Math.max(b.y, QUAI[1] + 0.85);
    this.sillage = V > 1 ? [[b.x - Math.cos(b.a) * 2.4, b.y - Math.sin(b.a) * 2.4, 1.5 + V * 0.12, borne(V / 11, 0, 0.8)]] : [];
    if (this.etape !== 'rame') return;
    this.embarque(V);
    if (this.aBord && !this.gens.some((g) => g.ou === 'saute') && V < 3.4 && Math.hypot(b.x - QUAI[0], b.y - QUAI[1] - 0.9) < 0.9) this.rentre();
  }
  /** On saute à bord dès que la barque est rangée, tant qu'il y a de la place. */
  private embarque(V: number) {
    const b = this.b,
      place = [0, 1, 2].find((s) => !this.gens.some((g) => (g.ou === 'barque' || (g.ou === 'saute' && g.vers === 'barque')) && g.s === s));
    if (place === undefined || V > 3 || this.gens.some((g) => g.ou === 'saute' && g.t < 0.45)) return;
    for (const i of this.appels) {
      if (this.cap && this.cap.toit !== i && this.cap.toit !== LIBRE) continue;
      const r = this.v.toits[i]!,
        g = this.restent(i)[0]!,
        pres = distance(r, b.x, b.y) < MARGE + 0.7 || (g.ou === 'eau' && Math.hypot(g.q.p[0] - b.x, g.q.p[1] - b.y) < 4);
      if (!pres) continue;
      this.charge = i;
      g.ou = 'saute';
      g.vers = 'barque';
      g.s = place;
      g.de = g.q.p;
      g.t = 0;
      this.o.son.note(440 + 70 * place, 0.2, 0.13);
      tape(8);
      this.o.ui.tais();
      return;
    }
  }
  private sautent(dt: number) {
    for (const g of this.gens) {
      if (g.ou !== 'saute') continue;
      g.t = Math.min(1, g.t + dt / 0.44);
      const u = 0.95 - g.s * 1.12,
        a: V3 = g.vers === 'barque' ? [this.b.x + Math.cos(this.b.a) * u, this.b.y + Math.sin(this.b.a) * u, this.L * 0.5 + 0.4] : g.place,
        p = vers(g.de, a, g.t);
      g.q.p = [p[0], p[1], p[2] + Math.sin(g.t * Math.PI) * 1.5];
      this.foule.pose(g.q, 'pend');
      if (g.t < 1) continue;
      g.ou = g.vers;
      if (g.ou === 'barque') {
        this.foule.pose(g.q, 'assis');
        if (this.plein) this.pleine();
      } else {
        g.q.az = 0;
        this.foule.pose(g.q, 'joie');
        this.tetes();
        this.o.son.pose();
      }
    }
  }
  /** La barque est chargée : il ne reste qu'une chose à faire. */
  private pleine() {
    this.oisif = 0;
    if (this.cap?.toit !== QUAI_) this.cap = null;
    if (this.presse) this.vers(QUAI_);
    this.presse = false;
    if (!this.voyage && !this.cap) this.o.ui.parle('meryt', 'nuit2');
  }
  /** Ce qu'il y a à faire, toujours visible : une bulle sur les toits qui appellent, ou sur le quai quand la barque est chargée. */
  private reperes(dt: number) {
    const { ui } = this.o,
      rame = this.etape === 'rame' && this.te > 0.8,
      retour = rame && this.plein,
      z = this.L * 0.5;
    this.v.toits.forEach((r, i) => {
      const la = this.restent(i),
        ici = rame && !retour && this.appels.includes(i) && la.length > 0;
      if (!ici) return ui.balise('t' + i, null);
      const h = la[0]!.ou === 'eau' ? z + 2.3 : r.h * 0.5 + 3.4,
        p = this.cam.ecran([r.x, r.y - r.p * 0.2, h]);
      ui.balise('t' + i, [p[0], p[1]], icone('gens', 19).repeat(la.length), this.menace().includes(i) || la[0]!.ou === 'eau' ? 'danger' : '');
    });
    if (retour) {
      const p = this.cam.ecran([QUAI[0], QUAI[1] - 1, z + 1.2]);
      ui.balise('quai', [p[0], p[1]], icone('quai', 19) + mot('auQuai'), 'va');
    } else ui.balise('quai', null);
    // la main revient si personne ne bouge
    this.oisif += this.tire || this.cap ? -this.oisif : dt;
    this.rappel -= dt;
    const charge = this.aBord > 0 && !retour,
      doit = rame && !charge && (this.rappel > 0 || this.oisif > (this.voyage ? 6 : retour ? 1.6 : 1.1));
    if (doit) {
      const r = this.v.toits[this.appels[0] ?? 0]!,
        p = retour ? this.cam.ecran([QUAI[0] + 0.5, QUAI[1] - 1.8, z + 0.5]) : this.cam.ecran([r.x + 0.6, r.y - r.p * 0.3, r.h * 0.5 + 0.4]);
      ui.toucheIci([p[0], p[1]]);
    } else ui.toucheIci(null);
    if (doit) ui.oublie('main');
    else if (this.etape === 'prevoit' && this.prevu === null && this.te > (this.voyage > 1 ? 5 : 0.7) && !this.tire) {
      // la main monte et descend le long de la pierre : elle montre le geste, pas la hauteur à choisir
      this.guide += dt / 2.6;
      const a = this.cam.ecran(this.v.stele(-0.3, this.L + 0.1)),
        b = this.cam.ecran(this.v.stele(-0.3, this.L + 2.4)),
        u = this.guide % 1,
        M = u < 0.5;
      ui.main([(M ? a : b)[0], (M ? a : b)[1]], [(M ? b : a)[0], (M ? b : a)[1]], 0.2 + 0.5 * (M ? u * 2 : u * 2 - 1));
    } else ui.oublie('main');
    // la caméra accompagne un peu la barque
    if (rame && !this.cam.enRoute) {
      const k: P2 = [this.b.x * 0.16, borne((this.b.y - 6) * 0.2, 0, 3)];
      this.suivi = [suit(this.suivi[0], k[0], 1.6, dt), suit(this.suivi[1], k[1], 1.6, dt)];
      const { de, a } = this.large;
      this.cam.c = {
        ...this.large,
        de: [de[0] + this.suivi[0], de[1] + this.suivi[1], de[2]],
        a: [a[0] + this.suivi[0], a[1] + this.suivi[1], a[2]],
      };
    } else if (!rame) this.suivi = [0, 0];
  }
  private lumieres(dt: number, t: number) {
    const s = this.scene,
      M = this.meryt.p,
      v = (i: number) => 1 + 0.05 * Math.sin(t * 9 + i * 2.1) + 0.03 * Math.sin(t * 23 + i),
      c = Math.cos(this.b.a),
      d = Math.sin(this.b.a),
      aube = this.etape === 'aube' ? borne(this.te / 4.5, 0, 1) : 0,
      k = aube * aube * (3 - 2 * aube);
    this.v.toits.forEach((r, i) => {
      const a = this.appels.includes(i) && this.restent(i).some((g) => g.ou === 'toit' && this.vie > g.monte);
      this.feux[i] = suit(this.feux[i]!, a ? 1 : 0, a ? 4 : 1.2, dt);
      r.flamme.vu = this.feux[i]! > 0.3;
    });
    s.nuit = 1 - k;
    s.pal.etoiles = 1 - k;
    if (this.etape === 'aube') {
      s.soleil = [-0.55 + 0.75 * k, -0.42 + 0.95 * k, 0.6 - 0.28 * k];
      // la lune se couche, le soleil sort de l'eau
      s.astre = k < 0.35 ? [LUNE[0], 1, LUNE[2] - 0.3 * k] : [0.06, 1, -0.07 + 0.2 * (k - 0.35)];
      s.disque = k < 0.35 ? 0.028 : 0.05;
      if (this.te < 4.6) this.o.e.ombresSales = true;
    }
    const f = 1 - k;
    s.lampes = [
      [M[0] + c * 0.8, M[1] + d * 0.8, M[2] + 2.7, 3.6 * v(0) * f],
      ...this.v.quai.map((p, i): [number, number, number, number] => [p[0], p[1], p[2], 3.1 * v(i + 1) * f]),
      ...this.v.toits.flatMap((r, i): [number, number, number, number][] =>
        this.feux[i]! > 0.03 ? [[r.feu[0], r.feu[1], r.feu[2], 3.5 * v(i + 3) * this.feux[i]! * f]] : [],
      ),
    ].filter((l) => l[3]! > 0.05) as [number, number, number, number][];
  }
  /** Sous l'eau, la stèle et ses traits restent visibles ; entre les deux premiers, ce que l'eau gagne en un voyage. */
  private sousLeau() {
    const { ui } = this.o,
      E = (u: number, h: number): [number, number] => {
        const p = this.cam.ecran(this.v.stele(u, h, 0.1));
        return [p[0], p[1]];
      };
    if (this.etape !== 'monte' && this.etape !== 'prevoit') {
      if (!this.vus) return;
      for (let i = 0; i < this.vus; i++) ui.oublie('m' + i);
      for (const n of ['gain', 'gainT']) ui.oublie(n);
      this.vus = 0;
      return;
    }
    const loin = this.etape === 'monte' ? borne((this.te - 0.45) / 0.35, 0, 1) : 1;
    if (!loin) return;
    this.vus = Math.max(this.vus, this.marques.length);
    this.marques.forEach((m, i) => {
      const k = i === this.marques.length - 1 && this.etape === 'monte' && i ? sortie((this.te - 2.15) / 0.3) : 1;
      if (k > 0) ui.ligne('m' + i, [E(-0.9, m), E(-0.9 + 1.8 * k, m)], '#FFF6DC', false, 3.5);
    });
    const n = this.marques.length;
    if (n > 1 && !(this.etape === 'monte' && (this.te < 2.4 || this.prevu !== null))) {
      const [a, b] = [E(1.08, this.marques[n - 2]!), E(1.08, this.marques[n - 1]!)];
      ui.mesure('gain', a, b, '#FFF6DC');
      ui.ecrit('gainT', [a[0] - 14, (a[1] + b[1]) / 2 + 1], mot('unVoyage'), '#FFF6DC', 'end', 20);
    }
  }
  private vus = 0;
  private jalonDessine(t: number) {
    const montre = this.etape === 'prevoit' || ((this.etape === 'monte' || this.etape === 'rame') && this.prevu !== null),
      h = this.prevu ?? this.L,
      { ui } = this.o;
    this.lj.vu = montre;
    if (!montre) return ui.oublie('prevu');
    this.tj.vide();
    jalon(this.tj, 1.5, 1.25, t, 1, 0.05);
    this.lj.charge(this.tj, true);
    pose(this.v.stele(-0.7, h, 0.25), 0, this.etape === 'prevoit' ? rebond(this.te / 0.4) || 0.01 : 1, this.lj.MO);
    const L = (v: number): [number, number][] =>
      [-1.27, -0.4, 0.4, 1.27].map((u) => {
        const p = this.cam.ecran(this.v.stele(u, v, 0.1));
        return [p[0], p[1]];
      });
    if (this.etape !== 'rame' && !(this.etape === 'prevoit' && this.prevu === null)) ui.ligne('prevu', L(h), '#F03E1D', true, 5);
    else ui.oublie('prevu');
    if (this.etape === 'monte' && this.te > 2.15 && this.prevu !== null) {
      ui.ligne('eau', L(this.L), '#FFF6DC', false, 4);
      const k = sortie((this.te - 2.3) / 0.35),
        a = this.cam.ecran(this.v.stele(0.85, h, 0.1)),
        b = this.cam.ecran(this.v.stele(0.85, h + (this.L - h) * k, 0.1));
      if (Math.abs(h - this.L) > 0.1 && k > 0) ui.mesure('ecart', [a[0], a[1]], [b[0], b[1]]);
    }
  }
  etat() {
    const E = (p: V3) =>
      this.cam
        .ecran(p)
        .slice(0, 2)
        .map((x) => Math.round(x));
    return {
      etape: this.etape,
      L: +this.L.toFixed(2),
      voyage: this.voyage,
      prevu: this.prevu,
      aBord: this.aBord,
      plein: this.plein,
      sauves: this.gens.filter((g) => g.ou === 'quai').length,
      trempes: this.gens.filter((g) => g.trempe).length,
      barque: E([this.b.x, this.b.y, this.L * 0.5 + 0.6]),
      b: [+this.b.x.toFixed(2), +this.b.y.toFixed(2), +this.b.a.toFixed(2)],
      appels: this.appels,
      toits: this.v.toits.map((r, i) => ({ p: E([r.x, r.y, r.h * 0.5 + 0.6]), n: this.restent(i).length })),
      quai: E([QUAI[0], QUAI[1] - 1.6, this.L * 0.5]),
      marque: [E(this.v.stele(0, this.L)), E(this.v.stele(0, this.L + 1))],
      route: this.cam.enRoute,
    };
  }
}
/** L'écume qui entoure la coque. */
function ecumeBarque() {
  const T = new Tas(numero(), CL.ecume),
    n = 26,
    P = [...Array(n)].map((_, i): [number, number] => {
      const a = (i * 2 * Math.PI) / n;
      return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.9 * LONG * 0.49, Math.sin(a) * LONG * 0.13];
    }),
    V: V3[] = [],
    F: number[][] = [];
  P.forEach(([x, y]) => {
    const d = Math.hypot(x / 9, y) || 1;
    V.push([x * 0.94, y * 0.7, 0], [x + (x / 9 / d) * 0.45, y + (y / d) * 0.55, 0]);
  });
  for (let i = 0; i < n; i++) F.push([2 * i, 2 * i + 1, 2 * ((i + 1) % n) + 1, 2 * ((i + 1) % n)]);
  T.aj({ V, F }, '#FFFFFF', { ext: (_, i) => [i % 2 ? 255 : 0, 0] });
  return T;
}
