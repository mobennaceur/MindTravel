/* Ta ville. La première fois, elle s'arrête sous tes yeux. Ensuite c'est l'accueil : la ville est au trait, sous la pluie, et ce que tu sais lui rend ses couleurs. */
import type { Ecran, Outils } from './ecran.ts';
import { Cite, LAMPES, PANNES, R_ROUE, ROUE, JALON_V } from './lieux/cite.ts';
import { jalon } from './lieux/choses.ts';
import { Foule, quelquun } from './lieux/gens.ts';
import { CHAMPS } from './missions/eau.ts';
import { borne, suit, tourne } from './moteur/calcul.ts';
import { Camera, type Cadrage } from './moteur/camera.ts';
import { tape, type Doigt } from './moteur/doigt.ts';
import { PALETTE, scene, type Lot, type Scene } from './moteur/encre.ts';
import { Fil } from './moteur/fil.ts';
import { bloc, CL, coul, numero, Tas, tour, tube } from './moteur/formes.ts';
import { pose, type V3 } from './moteur/maths.ts';
import type { Partie } from './memoire.ts';
import { pages } from './ui/pages.ts';
import { mot } from './ui/mots.ts';

type Etape = 'vit' | 'eteint' | 'roue' | 'bloque' | 'part' | 'accueil';
/** L'ordre des pannes, et la zone de chacune. */
const ZONES: [number, number, number, number][] = [
  [0, 130, 40, 330],
  [17, 73, 55, 62],
  [20, 100, 75, 80],
  [-17.5, 47, 42, 62],
  [18, 9, 11, 40],
];
/** Où poser le nom de chaque panne, à côté de ce qu'il désigne. */
const MOTS = { eau: [-3.5, -3, 5], force: [9.5, 99, 90], ciel: [-6.5, 46, 62], signe: [7.5, 73, 64], vivres: [19.5, 9, 15.6] } as const;
/** La suite de l'aventure. */
export const suite = (p: Partie) => (!p.faits.includes('marques') ? 'marques' : p.champ < CHAMPS.length ? 'bassins' : null);
export class Ville implements Ecran {
  scene: Scene;
  cam: Camera;
  doigt: Doigt;
  etape: Etape;
  private c: Cite;
  private foule: Foule;
  private lj: Lot;
  private tj = new Tas(numero(), CL.jalon);
  private para: Lot;
  private fil = new Fil();
  private te = 0;
  private r = 0;
  private vr = 0;
  private eau = 0;
  private eauBut = 0;
  private zones: number[] = [];
  private prise = false;
  private a0 = 0;
  private r0 = 0;
  private coups = 0;
  private guide = 0;
  private gate = 0;
  private cran = 0;
  private loin: Cadrage = { de: [-1.5, -92, 17], a: [-1.5, 40, 33.5], f: 24, large: 52 };
  constructor(private o: Outils) {
    const { e, partie, ui } = o;
    this.c = new Cite(e);
    this.foule = new Foule(e);
    this.scene = scene({
      soleil: [-0.62, -0.55, 0.5],
      ombres: { c: [0, 55, 20], r: 125, cv: [0, 0, 8], rv: 30 },
      essaims: this.foule.essaims,
      pluie: 1,
      lampeC: '#FFC766',
      pal: {
        ...PALETTE,
        ombre: '#251F55',
        encre: '#17122F',
        air: '#2F4C86',
        dist: [150, 330],
        nuit: '#161937',
        nuitAir: '#222858',
        ciel: ['#16265E', '#27488A', '#4F7DB0'],
        horizon: [0.42, 0.1],
        zref: 95,
        force: 0.74,
        pasN: 6.6,
      },
    });
    // toi, sur le quai, un parapluie à la main
    const toi = quelquun({ p: [8.0, 0.9, 6.4], az: -0.35, ech: 1.55, robe: true, pagne: coul('#3A4A7C'), peau: coul('#C08A62'), pose: 'attend' });
    this.foule.gens = [toi];
    const P = new Tas();
    P.aj(
      tube(
        [
          [0.42, 0, 1.4],
          [0.42, 0, 4.1],
        ],
        0.05,
        6,
      ),
      '#2B2238',
      { id: numero() },
    );
    P.aj(
      tour(
        [
          [1.75, 0],
          [1.2, 0.5],
          [0.05, 0.85],
        ],
        10,
        0.42,
        0,
        3.4,
      ),
      '#F2A72E',
      { id: numero() },
    );
    P.aj(bloc(0.42, 0, 4.2, 0.08, 0.08, 0.3), '#2B2238', { id: numero() });
    this.para = e.lot(P);
    pose([8.0, 0.9, 6.4], 0, 1, this.para.MO);
    this.lj = e.lot();
    this.scene.fixes = this.c.fixes;
    this.scene.vifs = [...this.c.vifs, this.lj, this.para];
    this.cam = new Camera(this.loin);
    this.doigt = { debut: (x, y) => this.debut(x, y), bouge: (x, y) => this.bouge(x, y), fin: () => this.lache() };
    ui.vide();
    if (partie.vu) {
      this.etape = 'accueil';
      this.accueil();
    } else {
      this.etape = 'vit';
      this.zones = ZONES.map((z) => z[3]);
      this.gate = 60;
      this.cam.pose({ de: [2, -70, 9], a: [-1, 40, 22], f: 24, large: 44 });
      this.cam.va(this.loin, 5.2);
      pages.logo(ui, '');
    }
  }
  ferme() {
    this.fil.vide();
    pages.ferme();
    this.o.son.pluie(0);
    for (const l of [...this.scene.fixes, ...this.scene.vifs]) l.jette();
  }
  // ——— l'accueil
  private accueil() {
    const { ui, partie } = this.o,
      n = suite(partie),
      k = partie.faits.includes('bassins') ? 2 : partie.faits.includes('marques') ? 1 : 0;
    this.gate = [9, 14, 21][k]!;
    this.eau = this.eauBut = 2.6;
    pages.logo(ui, mot((['ville0', 'ville1', 'ville2'] as const)[k]!));
    pages.accueil(ui, this.o, { t: mot('repartir'), f: () => (n ? this.embarque(n) : void ui.noir(() => this.o.va('vallee'))) });
  }
  private embarque(n: 'marques' | 'bassins') {
    if (this.etape === 'part') return;
    const { ui, son } = this.o;
    this.etape = 'part';
    pages.ferme();
    ui.boutons([]);
    ui.titre('', '');
    son.souffle(900, 1.5, 0.35, 0, 0.6, 180);
    this.cam.va({ de: [-3.5, -30, this.eau + 1.4], a: [-3.5, 0, this.eau + 0.6], f: 24, large: 16 }, 1.5);
    this.fil.apres(1.0, () => void ui.noir(() => this.o.va(n)));
  }
  // ——— l'ouverture
  private debut(x: number, y: number) {
    this.o.son.reveille();
    if (this.etape === 'vit' && this.te < 2.4) {
      this.te = 2.4;
      return;
    }
    if (this.etape !== 'roue' && this.etape !== 'bloque') return;
    const c = this.cam.ecran([ROUE[0], ROUE[1], ROUE[2]]),
      b = this.cam.ecran([ROUE[0] + R_ROUE, ROUE[1], ROUE[2]]);
    if (Math.hypot(x - c[0], y - c[1]) > Math.max(70, (b[0] - c[0]) * 2.6)) return;
    this.prise = true;
    this.a0 = Math.atan2(-(y - c[1]), x - c[0]);
    this.r0 = this.r;
    tape(6);
  }
  private bouge(x: number, y: number) {
    if (!this.prise) return;
    const c = this.cam.ecran(ROUE),
      a = Math.atan2(-(y - c[1]), x - c[0]),
      v = this.r0 + tourne(a - this.a0),
      L = 0.75;
    this.r = borne(v, -L, L);
    const k = Math.round(this.r * 9);
    if (k !== this.cran) {
      this.cran = k;
      this.o.son.grince(Math.abs(this.r));
      tape(3);
    }
    if (Math.abs(v) > L + 0.12) {
      this.prise = false;
      this.coince();
    }
  }
  private lache() {
    this.prise = false;
  }
  private coince() {
    const { son, ui } = this.o;
    this.coups++;
    this.cam.secousse = 0.22;
    son.bloque();
    tape(70);
    this.vr = -Math.sign(this.r) * 9;
    if (this.etape === 'bloque') return;
    this.etape = 'bloque';
    this.te = 0;
    ui.oublie('main');
    ui.titre(mot('bloquee'), mot('bloqueeDit'));
    this.fil.apres(2.7, () => this.appel());
  }
  private appel() {
    const { ui, partie, garde } = this.o;
    if (this.etape !== 'bloque' && this.etape !== 'roue') return;
    this.etape = 'bloque';
    partie.vu = true;
    garde();
    ui.oublie('main');
    ui.titre(mot('bloquee'), mot('eux'));
    ui.boutons([{ t: mot('rejoindre'), c: 'c1', f: () => this.embarque('marques') }]);
  }
  avance(dt: number, t: number) {
    const { ui, son } = this.o,
      s = this.scene;
    this.te += dt;
    this.fil.avance(dt);
    if (this.etape === 'vit' && this.te > 2.9) {
      this.etape = 'eteint';
      this.te = 0;
      this.cran = 0;
      pages.logo(ui, null);
    }
    if (this.etape === 'eteint') {
      // les quartiers s'éteignent l'un après l'autre
      const k = Math.min(5, Math.floor(this.te / 0.52));
      if (k > this.cran) {
        this.cran = k;
        son.eteint(k);
        this.cam.secousse = 0.12;
        tape(18);
      }
      if (this.te > 2.2) this.eauBut = 2.6;
      if (this.te > 3.1) {
        this.etape = 'roue';
        this.te = 0;
        this.cran = 0;
        ui.titre(mot('arrete'), mot('arreteDit'));
        this.cam.va({ de: [-3.4, -66, 15], a: [-3.4, 20, 20], f: 24, large: 37 }, 1.1);
      }
    }
    if (this.etape === 'vit') s.jour = 1;
    else {
      s.jour = 0;
      if (this.zones.length) this.zones = this.zones.map((r, i) => (this.etape === 'eteint' && this.te < i * 0.52 + 0.12 ? r : suit(r, 0, 7, dt)));
      if (this.etape === 'eteint' && this.te > 2.5) this.gate = suit(this.gate, 17, 3, dt);
    }
    if (this.etape === 'roue' && !this.prise && this.te > 0.5) {
      // la main montre le tour à faire
      this.guide += dt / 2.3;
      const c = this.cam.ecran(ROUE),
        b = this.cam.ecran([ROUE[0] + R_ROUE, ROUE[1], ROUE[2]]),
        R = Math.max(30, b[0] - c[0]),
        u = this.guide % 1,
        A = (v: number): [number, number] => [c[0] + R * Math.cos(v), c[1] - R * Math.sin(v)];
      const e = borne((u - 0.2) / 0.5, 0, 1),
        a = 2.3 - 1.9 * e * e * (3 - 2 * e),
        p = A(a);
      ui.main(p, p, u);
      if (this.te > 9) this.appel();
    } else if (this.etape === 'roue') ui.oublie('main');
    if (!this.prise) {
      this.vr += (-this.r * 60 - this.vr * 7) * dt;
      this.r += this.vr * dt;
    }
    this.eau = suit(this.eau, this.eauBut, 0.6, dt);
    this.c.pose(this.eau + 0.1 * Math.sin(t * 0.8), this.r, 0.9 * this.r * 0.4, t);
    s.foyers = [
      [PANNES.eau[0], PANNES.eau[1], PANNES.eau[2] + 3, this.gate],
      ...this.zones.map((r, i): [number, number, number, number] => [ZONES[i]![0], ZONES[i]![1], ZONES[i]![2], r]).filter((z) => z[3] > 0.5),
    ];
    const L = LAMPES.slice(1, 4).map((x): [number, number, number, number] => [x + 0.55, 1.9, 12, 2.6 + 0.1 * Math.sin(t * 7 + x)]);
    s.lampes = this.etape === 'vit' ? L : this.gate > 12 ? [L[0]!, L[1]!] : [];
    this.tj.vide();
    jalon(this.tj, 11.4, 7.5, t, 1, 0.045);
    this.lj.charge(this.tj, true);
    pose(JALON_V as V3, 0, 1, this.lj.MO);
    this.foule.anime(t, dt);
    son.pluie(this.etape === 'part' ? 0.3 : 1);
    son.eau(0.15);
    if (this.etape === 'accueil')
      pages.place((k) => {
        const p = this.cam.ecran([...MOTS[k]] as V3);
        return [p[0], p[1]];
      });
  }
  etat() {
    const c = this.cam.ecran(ROUE),
      b = this.cam.ecran([ROUE[0] + R_ROUE, ROUE[1], ROUE[2]]);
    return { etape: this.etape, te: this.te, roue: [c[0], c[1], b[0] - c[0]], r: this.r, coups: this.coups };
  }
}
