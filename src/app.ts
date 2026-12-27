/* L'application : relie le doigt, la cité, l'histoire, la scène et l'interface. */
import * as son from './son/son.ts';
import { effacePartie, gardePartie, gardeReglages, lisPartie, reglages } from './memoire.ts';
import { altitude, FLEUVE, N, px, py, zone } from './monde/carte.ts';
import { DEFS, RES, type Prix, type Type } from './monde/batiments.ts';
import { Cite, cle, CRUES, MUR, PYR, type Bat, type Fait } from './monde/cite.ts';
import { Foule } from './monde/foule.ts';
import { ETAGE, Histoire, MISSIONS, type Mission } from './monde/histoire.ts';
import { SAVOIRS } from './monde/savoirs.ts';
import { Camera } from './rendu/camera.ts';
import type { Peintre } from './rendu/peintre.ts';
import { BLANC, BOUE, BRIQUE, EAU, FETE, OCRE, OR, PAILLE } from './rendu/poudre.ts';
import { Scene } from './rendu/scene.ts';
import { signes } from './rendu/signes.ts';
import { COUCHE, lance, type Epreuve, type Nom } from './ui/epreuves.ts';
import { Geste } from './ui/geste.ts';
import { mot, type Mot } from './ui/mots.ts';
import { Ui, type Etat } from './ui/ui.ts';

type Dehors = { installe(): void; maj(): void };
export class App {
  readonly cam = new Camera();
  c = new Cite();
  f = new Foule(this.c);
  h = new Histoire(this.c, this.f);
  s!: Scene;
  readonly ui: Ui;
  readonly geste: Geste;
  epreuve: Epreuve | null = null;
  /** Bâtiment ouvert dans la fiche, ou case de canal. */
  private choisi: Bat | null = null;
  private canal: [number, number] | null = null;
  private prise = { x: 0, y: 0, sx: 0, sy: 0 };
  private file: string[] = [];
  private attendu = 0;
  private garde = 4;
  private oisif = 0;
  private cibleT = 0;
  private presse = false;
  private lus = 0;
  private bilan: { m: Mission; t: number } | null = null;
  private avertis = new Set<string>();
  private pleinT = 0;
  private dernierCoupe = { x: 0, y: 0 };
  /** Une partie existe déjà sur l'appareil. */
  private connue = false;
  private maj: (() => void) | null = null;
  t = 0;
  constructor(
    readonly p: Peintre,
    readonly toile: HTMLCanvasElement,
    boite: HTMLElement,
    readonly etat: Etat,
    private dehors: Dehors,
  ) {
    this.ui = new Ui(boite, this.actions(), (n) => son.joue(n), etat);
    this.ui.tire = (t, x, y) => this.sort(t, x, y);
    this.ui.tireFin = () => this.geste && this.majFantome();
    this.geste = new Geste(toile, this.cam, {
      debut: (x, y) => this.debut(x, y),
      suit: (q, x, y) => this.suit(q, x, y),
      fin: (q) => this.finGeste(q),
      touche: (x, y) => this.touche(x, y),
      premier: () => {
        this.oisif = 0;
        son.debloque();
      },
    });
    addEventListener('pointerdown', () => son.debloque(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.note();
      son.pause(document.hidden);
    });
    addEventListener('pagehide', () => this.note());
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.s.fantome || this.s.outil) this.annule();
      else if (!this.epreuve) this.ferme();
    });
  }
  get enCite() {
    return this.ui.nom === 'cite';
  }
  /** Gardées en mémoire, sinon le navigateur les oublie. */
  private portraits: HTMLImageElement[] = [];
  async prepare(avance: (k: number) => void) {
    // les images de l'interface partent en même temps que celles du monde : à la première ouverture, Zaya et les compteurs restaient vides un moment
    this.portraits = ['zaya', 'habitant', 'r_ble', 'v_champ', 'v_canal', 'champ_noir', 'maison1', 'briqueterie1'].map(
      (n) => {
        const i = new Image();
        i.src = `jeu/v/${n}.webp`;
        return i;
      },
    );
    await this.p.charge(avance);
    await Promise.race([
      Promise.all(this.portraits.slice(0, 3).map((i) => i.decode().catch(() => {}))),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
    const { c, o } = await signes();
    this.p.poseSignes(c, o);
    this.s = new Scene(this.p, this.cam, this.c, this.f);
    this.charge();
    this.taille();
  }
  private charge() {
    const p = lisPartie();
    let c: Cite | null = null;
    try {
      c = p ? Cite.relit(JSON.parse(p.cite)) : null;
    } catch {
      c = null; // illisible : une cité neuve
    }
    this.connue = !!c;
    this.c = c ?? new Cite();
    this.f = new Foule(this.c);
    this.h = c && p ? Histoire.relit(p.histoire, this.c, this.f) : new Histoire(this.c, this.f);
    this.s?.change(this.c, this.f);
    this.lus = this.c.savoirs.length;
    this.file = [];
    this.bilan = null;
    if (p?.cam?.length === 3) [this.cam.x, this.cam.y, this.cam.z] = p.cam as [number, number, number];
    this.absences = c && p ? this.c.absence(Math.min(14400, Math.max(0, (Date.now() - p.t) / 1000 - 60))) : [];
  }
  private absences: ReturnType<Cite['absence']> = [];
  /** Garde la cité. Appelée souvent : tout doit survivre à une fermeture brutale. */
  note() {
    if (!this.connue || !this.enCite) return;
    gardePartie({
      v: 1,
      t: Date.now(),
      cite: this.c.enTexte(),
      histoire: this.h.enTexte(),
      cam: [this.cam.x, this.cam.y, this.cam.z],
    });
  }
  commence() {
    this.ui.accueil(this.connue);
    son.musique('accueil');
    son.intensite(0.55);
  }
  taille() {
    this.p.taille();
    this.cam.taille(this.toile.clientWidth, this.toile.clientHeight);
  }
  /** La carte est visible : il faut la dessiner. */
  get visible() {
    return this.enCite && !this.epreuve?.plein;
  }
  neuve() {
    this.ui.majPrete();
  }

  // ------------------------------------------------------------ boutons
  private actions() {
    return {
      entre: () => void this.entre(),
      civs: () => void this.sort_(),
      defile: (v: string) => this.ui.defile(+v),
      reglages: () => this.ui.reglages(),
      ferme: () => this.ferme(),
      son: () => {
        reglages.son = !reglages.son;
        this.reregle();
      },
      musique: () => {
        reglages.musique = !reglages.musique;
        this.reregle();
      },
      langue: () => {
        reglages.langue = reglages.langue === 'fr' ? 'en' : 'fr';
        document.documentElement.lang = reglages.langue;
        gardeReglages();
        if (this.enCite) this.ui.cite();
        else this.ui.accueil(this.connue);
        this.ui.reglages();
      },
      installe: () => this.dehors.installe(),
      credits: () => this.ui.credits(),
      licences: () =>
        void fetch('licenses/tout.txt')
          .then((r) => r.text())
          .then((t) => this.ui.licences(t))
          .catch(() => {}),
      efface: () => this.ui.efface(),
      effaceOui: () => {
        effacePartie();
        this.connue = false;
        this.charge();
        this.ui.accueil(false);
      },
      maj: () => this.maj?.() ?? this.dehors.maj(),
      batir: () => {
        this.choisi = null;
        this.s.choisi = 0;
        this.ui.etal(this.c, this.h.ouverts, missionDe, this.h.etape?.bat);
      },
      choisit: (v: string) => (v === 'canal' ? this.outil() : this.place(v as Type)),
      'refus:choisit': () => {},
      annule: () => this.annule(),
      valide: () => this.valide(),
      vite: () => {
        this.presse = !this.presse && this.c.allure > 0;
      },
      but: () => this.regarde(true),
      livre: () => {
        this.lus = this.c.savoirs.length;
        this.ui.livrePlein(0);
        this.ui.livre(this.c);
      },
      relit: (v: string) => this.ui.decouverte(v, true),
      plus: () => this.ui.plus(),
      su: () => {
        this.ui.ferme();
        this.attendu = 0.25;
      },
      suite: () => this.suite(),
      choisi: () => this.choisi && this.ui.fiche(this.choisi, this.c),
      deplace: () => this.choisi && this.deplace(this.choisi),
      retire: () => this.choisi && this.ui.fiche(this.choisi, this.c, true),
      retireOui: () => this.retire(),
      monte: () => {
        const b = this.choisi;
        if (b && this.c.monte(b)) this.ferme();
      },
      'refus:monte': () => this.choisi && this.manque(this.c.prix(this.choisi.t, this.choisi.n + 1)),
      repare: () => {
        const b = this.choisi;
        if (b && this.c.repare(b)) this.ferme();
      },
      'refus:repare': () => this.manque({ brique: 4 }),
      navire: () => this.essaie('troc'),
      creuse: () => this.outil(),
      rebouche: () => {
        if (this.canal) this.c.rebouche(...this.canal);
        this.ferme();
      },
    } as Record<string, (v: string, e: HTMLElement) => void>;
  }
  private reregle() {
    gardeReglages();
    son.regle();
    this.ui.reglages();
  }
  /** Dit ce qui manque, et fait trembler les compteurs. */
  private manque(p: Prix) {
    const l = this.c.manque(p);
    if (!l.length) return;
    for (const r of l) this.ui.secoue(r, 'manque');
    this.ui.dit(mot(('h_' + l[0]) as Mot));
  }
  private ferme() {
    this.ui.ferme();
    this.choisi = null;
    this.canal = null;
    this.s.choisi = 0;
  }
  private async entre() {
    const neuf = !this.connue;
    await this.ui.rideau.ferme();
    this.connue = true;
    this.ui.cite();
    this.taille();
    son.musique('nil');
    if (neuf) {
      // on arrive par le plateau, et le regard descend jusqu'au fleuve
      this.cam.z = this.cam.zmin;
      this.cam.va(18, 18, this.cam.zmin, 0.01);
      this.cam.avance(1);
    }
    this.dessine();
    await this.ui.rideau.ouvre();
    if (neuf) {
      this.cam.va(33.5, 34.5, this.zoomBon, 2.4);
      this.ouvreMission();
    } else if (this.h.attend && !this.h.finie) this.ouvreMission();
    if (this.absences.length) {
      this.ui.absence(this.absences);
      this.absences = [];
    }
    this.note();
  }
  /** Le zoom de travail : une case mesure à peu près la largeur d'un doigt. */
  get zoomBon() {
    return Math.min(this.cam.zmax, Math.max(this.cam.zmin, Math.min(0.46, this.cam.w / 1060)));
  }
  private async sort_() {
    this.annule();
    this.note();
    await this.ui.rideau.ferme();
    this.ui.accueil(true);
    son.musique('accueil');
    son.intensite(0.55);
    await this.ui.rideau.ouvre();
  }

  // ------------------------------------------------------------ histoire
  private ouvreMission() {
    this.h.commence();
    this.ui.banniere(this.h.m, this.h.mission);
    son.joue('gong');
    this.cibleT = 0;
    setTimeout(() => this.regarde(), 1500);
  }
  private suite() {
    this.ui.ferme();
    if (this.h.finie) {
      this.h.attend = false;
      return;
    }
    this.ouvreMission();
  }
  /** Amène la caméra sur ce qu'il faut faire. */
  private regarde(force = false) {
    const e = this.h.etape;
    if (!e || !this.enCite || this.epreuve) return;
    let q = e.cible?.(this.h) ?? null;
    if (!q && e.id === 'abri') {
      const b = this.c.le('champ');
      if (b) q = { x: b.x, y: b.y, n: 3 };
    }
    if (!q && (e.id === 'briques' || e.id === 'jarres')) q = this.h.sur(e.id === 'briques' ? 'briqueterie' : 'potier');
    if (!q) return;
    const [x, y] = this.cam.ecran(px(q.x + q.n / 2, q.y + q.n / 2), py(q.x + q.n / 2, q.y + q.n / 2)),
      dedans = x > 60 && x < this.cam.w - 60 && y > 210 && y < this.cam.h - 210;
    if (force || !dedans)
      this.cam.va(q.x + q.n / 2, q.y + q.n / 2, q.n > 5 ? this.cam.zmin : Math.max(this.cam.z, this.zoomBon), 0.8);
  }
  private essaie(n: Nom) {
    this.ferme();
    this.annule();
    this.ui.hudEl.hidden = true;
    this.epreuve = lance(n, { ui: this.ui, c: this.c, h: this.h }, (ok, v) => {
      this.epreuve?.ferme();
      this.epreuve = null;
      this.ui.hudEl.hidden = false;
      if (ok) this.reussit(n, v);
    });
  }
  private reussit(n: Nom, v: any) {
    const p = this.c.le('pyramide'),
      milieu: [number, number] = [px(PYR.x + 4, PYR.y + 4), py(PYR.x + 4, PYR.y + 4)];
    if (n === 'troc') {
      this.c.part(v.offre, v.cedre);
      return;
    }
    if (n === 'base' && p) {
      p.e = 1;
      this.h.leve('base');
      this.s.poudre.poussiere(...milieu, 240, 26);
    } else if (n === 'pente') this.h.leve('pente', v);
    else if (n === 'halage' && p && this.c.peut(ETAGE)) {
      this.c.paie(ETAGE);
      p.e = Math.min(7, (p.e ?? 1) + 1);
      this.s.secoue(p, 1);
      this.s.poudre.poussiere(milieu[0], milieu[1] - p.e * 26, 230, 30, OCRE, 1.1);
      this.cam.secousse = 0.7;
      son.joue('pierre');
      this.c.decouvre('sable');
    } else this.h.leve({ compte: 'compter', corde: 'corde', merer: 'merer' }[n as 'compte'] ?? n);
    this.cam.va(
      n === 'compte' || n === 'corde'
        ? (this.c.le('scribes')?.x ?? 30)
        : n === 'merer'
          ? (this.c.le('port')?.x ?? 38)
          : PYR.x + 4,
      n === 'compte' || n === 'corde'
        ? (this.c.le('scribes')?.y ?? 28)
        : n === 'merer'
          ? (this.c.le('port')?.y ?? 38)
          : PYR.y + 4,
    );
  }

  // ------------------------------------------------------------ poser
  /** Un bâtiment tiré de l'étal : il naît sous le doigt. */
  private sort(t: string, x: number, y: number) {
    if (t) {
      if (t === 'canal') {
        this.outil();
        return;
      }
      this.place(t as Type, x, y - 40);
      return;
    }
    if (this.s.fantome) {
      this.prise.sx = x;
      this.prise.sy = y - 40;
      this.vaFantome(x, y - 40, false);
    }
  }
  place(t: Type, sx?: number, sy?: number, b?: Bat) {
    const n = DEFS[t].n,
      but = this.h.etape?.bat === t ? this.s.cible : null;
    this.ferme();
    this.s.outil = null;
    let [x, y] = this.s.caseSous(sx ?? this.cam.w / 2, sy ?? this.cam.h * 0.46);
    if (b) {
      x = b.x + n / 2;
      y = b.y + n / 2;
    } else if (sx === undefined) {
      if (but && !this.vu(but.x + but.n / 2, but.y + but.n / 2)) {
        this.cam.va(but.x + n / 2, but.y + n / 2, this.cam.z, 0.6);
        x = but.x + n / 2 + 2;
        y = but.y + n / 2 - 2;
      }
      const p = this.c.cherche(t, x, y);
      if (p) {
        x = p[0] + n / 2;
        y = p[1] + n / 2;
        if (!this.vu(x, y)) this.cam.va(x, y, this.cam.z, 0.6);
      }
    }
    this.s.fantome = {
      t,
      x: Math.round(x - n / 2),
      y: Math.round(y - n / 2),
      ok: true,
      bas: false,
      id: b?.id ?? 0,
      n: b?.n ?? 1,
      dx: 0,
      dy: 0,
    };
    this.prise = { x: 0, y: 0, sx: sx ?? 0, sy: sy ?? 0 };
    this.majFantome();
  }
  private vu(x: number, y: number) {
    const [a, b] = this.cam.ecran(px(x, y), py(x, y));
    return a > 40 && a < this.cam.w - 40 && b > 160 && b < this.cam.h - 190;
  }
  private vaFantome(sx: number, sy: number, tenu = true) {
    const f = this.s.fantome;
    if (!f) return;
    const n = DEFS[f.t].n,
      [x, y] = this.s.caseSous(sx, sy),
      X = Math.max(0, Math.min(N - n, Math.round(x - n / 2 - (tenu ? this.prise.x : 0)))),
      Y = Math.max(0, Math.min(N - n, Math.round(y - n / 2 - (tenu ? this.prise.y : 0))));
    if (X === f.x && Y === f.y) return;
    f.dx += px(f.x + n / 2, f.y + n / 2) - px(X + n / 2, Y + n / 2);
    f.dy += py(f.x + n / 2, f.y + n / 2) - py(X + n / 2, Y + n / 2);
    f.x = X;
    f.y = Y;
    son.joue('cran', { v: 0.4 });
    this.majFantome();
  }
  private majFantome() {
    const f = this.s.fantome;
    if (!f) return;
    const j = this.c.juge(f.t, f.x, f.y, f.id),
      p = this.c.prix(f.t),
      pauvre = !f.id && !this.c.peut(p);
    f.ok = j.ok && !pauvre;
    f.bas = j.mot === 'bas';
    this.ui.pose({
      ok: f.ok,
      bas: f.bas,
      dit: !j.ok
        ? mot(j.mot ?? 'place')
        : pauvre
          ? mot(('h_' + this.c.manque(p)[0]) as Mot)
          : j.mot === 'bas'
            ? mot('bas')
            : mot('bonne'),
    });
  }
  annule() {
    this.s.fantome = null;
    this.s.outil = null;
    if (this.enCite) this.ui.pose(null);
  }
  private valide() {
    const f = this.s.fantome;
    if (this.s.outil) {
      this.annule();
      return;
    }
    if (!f) return;
    if (f.id) {
      const b = this.c.bats.find((q) => q.id === f.id);
      if (b && this.c.deplace(b, f.x, f.y)) this.annule();
      return;
    }
    const b = this.c.pose(f.t, f.x, f.y);
    if (!b) {
      this.manque(this.c.prix(f.t));
      return;
    }
    this.annule();
    this.cibleT = 0;
  }
  private deplace(b: Bat) {
    this.place(b.t, undefined, undefined, b);
  }
  private retire() {
    const b = this.choisi;
    this.ferme();
    if (!b) return;
    this.c.retire(b);
    const n = DEFS[b.t].n;
    this.s.poudre.poussiere(px(b.x + n / 2, b.y + n / 2), py(b.x + n / 2, b.y + n / 2), n * 40, 16);
    son.joue('casse');
  }
  private outil() {
    this.ferme();
    this.s.fantome = null;
    this.s.outil = 'canal';
    this.ui.pose({ ok: true, dit: mot('creuse'), outil: true });
    const e = this.h.etape;
    if (e?.id === 'canal') {
      // le fleuve et le champ doivent tenir ensemble à l'écran
      const b = e.cible?.(this.h);
      if (b) this.cam.va(b.x + 3.4, b.y + 3.4, Math.min(this.cam.z, this.zoomBon), 0.6);
    }
  }

  /** Où une case se trouve à l'écran : les essais y posent leur doigt. */
  ou(x: number, y: number, z = 0): [number, number] {
    return this.cam.ecran(px(x, y), py(x, y) - z);
  }
  // ------------------------------------------------------------ doigt
  private debut(x: number, y: number): string | null {
    if (!this.enCite || this.epreuve) return 'rien';
    this.oisif = 0;
    const f = this.s.fantome,
      [cx, cy] = this.s.caseSous(x, y);
    if (f) {
      const n = DEFS[f.t].n,
        dx = cx - (f.x + n / 2),
        dy = cy - (f.y + n / 2);
      // la hauteur du bâtiment compte aussi : on le prend souvent par le toit
      const [hx, hy] = this.s.caseSous(x, y + 40);
      if (
        Math.max(Math.abs(dx), Math.abs(dy)) < n * 0.62 + 0.5 ||
        Math.max(Math.abs(hx - f.x - n / 2), Math.abs(hy - f.y - n / 2)) < n * 0.62
      ) {
        this.prise = { x: dx, y: dy, sx: x, sy: y };
        return 'fantome';
      }
      return null;
    }
    if (this.s.outil) {
      if (this.creuse(cx, cy)) {
        this.dernierCoupe = { x: cx, y: cy };
        return 'canal';
      }
      const k = this.c.canaux.has(cle(cx | 0, cy | 0)) || zone(cx, cy) === FLEUVE;
      if (k) {
        this.dernierCoupe = { x: cx, y: cy };
        return 'canal';
      }
      return null;
    }
    if (this.ui.ouverte && !this.choisi && !this.canal) this.ferme();
    if (this.fauche(x, y, true)) return 'moisson';
    return null;
  }
  private suit(q: string, x: number, y: number) {
    if (q === 'fantome') {
      this.prise.sx = x;
      this.prise.sy = y;
      this.vaFantome(x, y);
    } else if (q === 'moisson') this.fauche(x, y);
    else if (q === 'canal') {
      const [a, b] = this.s.caseSous(x, y),
        d = this.dernierCoupe,
        n = Math.ceil(Math.hypot(a - d.x, b - d.y) * 4);
      for (let i = 1; i <= n; i++) {
        const u = d.x + ((a - d.x) * i) / n,
          v = d.y + ((b - d.y) * i) / n;
        if (!this.creuse(u, v)) {
          // un pas en diagonale : on passe par un des deux coins
          const ox = Math.floor(d.x + ((a - d.x) * (i - 1)) / n),
            oy = Math.floor(d.y + ((b - d.y) * (i - 1)) / n);
          if (ox !== Math.floor(u) && oy !== Math.floor(v))
            (this.creuse(u, oy) || this.creuse(ox, v)) && this.creuse(u, v);
        }
      }
      this.dernierCoupe = { x: a, y: b };
    }
  }
  private finGeste(q: string) {
    if (q === 'fantome') this.majFantome();
  }
  private creuse(x: number, y: number) {
    return this.c.creuse(Math.floor(x), Math.floor(y));
  }
  /** Coupe les blés mûrs autour du doigt. */
  private fauche(sx: number, sy: number, debut = false) {
    const [x, y] = this.s.caseSous(sx, sy + 9);
    let n = 0;
    for (const b of this.c.bats) {
      if (!b.k || x < b.x - 1 || y < b.y - 1 || x > b.x + 4 || y > b.y + 4 || !b.k.includes(MUR)) continue;
      for (let i = 0; i < 9; i++) {
        const d = Math.hypot(b.x + (i % 3) + 0.5 - x, b.y + ((i / 3) | 0) + 0.5 - y);
        if (d < (debut ? 0.72 : 0.86) && this.c.coupe(b, i)) n++;
      }
      if (debut && !n && this.c.dans(b, x, y)) n = 1;
    }
    return n > 0;
  }
  private touche(x: number, y: number) {
    if (!this.enCite || this.epreuve || this.ui.voilee) return;
    const s = this.s,
      f = s.fantome;
    if (f) {
      this.vaFantome(x, y, false);
      return;
    }
    if (s.outil) return;
    // une bulle d'abord : c'est elle qui appelle le doigt
    for (const q of this.c.betes) {
      const [bx, by] = this.cam.ecran(px(q.x, q.y), py(q.x, q.y, 0) - 34);
      if (Math.hypot(bx - x, by - y) < 58 && this.c.chasse(q)) return;
    }
    for (const b of [...s.bulles].reverse())
      if (Math.hypot(b.x - x, b.y - y) < b.r) {
        this.bulle(b);
        return;
      }
    const [cx, cy] = s.caseSous(x, y + 22 * (s.cam.z / 0.39)),
      e = this.f.pres(cx, cy, 0.75);
    if (e) {
      if (!this.f.appelle(e)) {
        e.saut = 1;
        if (!e.route.length) {
          e.geste = 'joie';
          e.d = 1;
          e.reste = 1.4;
        }
        const w = e.b ? this.c.bats.find((q) => q.id === e.b) : undefined;
        this.f.dit(
          e,
          this.c.faim === this.c.an && this.c.faim
            ? 'b_ble'
            : w && DEFS[w.t].fait
              ? 'b_' + DEFS[w.t].fait!.r
              : w?.t === 'champ'
                ? 'b_ble'
                : 'b_coeur',
          1.8,
        );
      }
      son.joue('voix', { h: e.q === 'enfant' ? 1.5 : e.q === 'paysanne' ? 1.2 : 1 });
      this.ferme();
      return;
    }
    const b = s.touche(x, y);
    if (b) {
      this.ouvre(b);
      return;
    }
    const [gx, gy] = s.caseSous(x, y);
    if (this.c.canaux.has(cle(gx | 0, gy | 0))) {
      this.canal = [gx | 0, gy | 0];
      this.ui.ficheCanal();
      return;
    }
    this.ferme();
    const X = px(gx, gy),
      Y = py(gx, gy);
    if (altitude(gx, gy) < this.c.eau) {
      s.poudre.anneau(X, Y, 0.8, EAU, 0.7);
      s.poudre.gerbe('goutte', X, Y, 5, [EAU], { v: 50, h: 170, z: 0, s: 0.25, d: 0.5 });
      son.joue('plouf');
    } else s.poudre.poussiere(X, Y, 16, 4, OCRE, 0.32);
  }
  private bulle(b: Scene['bulles'][number]) {
    if (b.quoi === 'ramasse' && b.b) {
      this.c.ramasse(b.b);
      this.s.secoue(b.b, 0.3);
    } else if (b.quoi === 'eau' && b.b) {
      if (!this.c.repare(b.b)) {
        this.ouvre(b.b);
        this.manque({ brique: 4 });
      }
    } else if ((b.quoi === 'bras' || b.quoi === 'monte') && b.b) this.ouvre(b.b);
    else if (b.quoi === 'bete' && b.q) this.c.chasse(b.q);
    else if (b.quoi === 'etre' && b.e) {
      if (this.f.appelle(b.e)) son.joue('voix', { h: b.e.q === 'enfant' ? 1.5 : 1 });
    } else if (b.quoi in SAVOIRS) {
      this.s.signes = this.s.signes.filter((q) => q.id !== b.quoi);
      this.h.signe = null;
      this.c.decouvre(b.quoi);
    }
  }
  private ouvre(b: Bat) {
    const e = this.h.etape?.id,
      s = this.s;
    s.secoue(b, 0.25);
    son.joue('toc');
    if (b.t === 'pyramide') {
      if (e === 'base') this.essaie('base');
      else if (e === 'pente') this.essaie('pente');
      else if (e === 'etages') {
        if (this.c.peut(ETAGE)) this.essaie('halage');
        else this.manque(ETAGE);
      } else if (e === 'pointe') this.acheve(b);
      return;
    }
    if (b.t === 'scribes' && b.c <= 0 && (e === 'compter' || e === 'corde')) {
      this.essaie(e === 'corde' ? 'corde' : 'compte');
      return;
    }
    if (b.t === 'port' && b.c <= 0 && e === 'merer') {
      this.essaie('merer');
      return;
    }
    if (b.t === 'port' && b.c <= 0 && this.c.navire.e === 'quai' && !this.c.vide(b) && e === 'cedre') {
      this.essaie('troc');
      return;
    }
    this.choisi = b;
    s.choisi = b.id;
    this.ui.fiche(b, this.c);
    const n = DEFS[b.t].n / 2,
      [, Y] = this.cam.ecran(px(b.x + n, b.y + n), py(b.x + n, b.y + n));
    if (Y > this.cam.h - 300) this.cam.va(b.x + n, b.y + n, this.cam.z, 0.35, this.cam.h * 0.16);
  }
  /** La dernière pierre : la pointe descend, le calcaire s'allume. */
  private acheve(b: Bat) {
    b.e = 8;
    this.s.secoue(b, 1.4);
    const X = px(PYR.x + 4, PYR.y + 4),
      Y = py(PYR.x + 4, PYR.y + 4);
    this.s.poudre.etincelles(X, Y, 300, 420, 46, BLANC);
    this.s.poudre.etincelles(X, Y, 240, 420, 30, OR);
    this.cam.va(PYR.x + 3, PYR.y + 3, this.cam.zmin, 0.7);
    this.cam.secousse = 0.6;
    son.joue('gong');
    this.c.faits.push({ f: 'etage', b });
  }

  // ------------------------------------------------------------ le temps passe
  avance(dt: number) {
    this.t += dt;
    if (!this.enCite) return;
    this.depuis += dt;
    if (this.epreuve) {
      if (!COUCHE.matches) this.epreuve.avance(dt);
      return;
    }
    const s = this.s,
      c = this.c;
    this.cam.avance(dt);
    this.bordDeCarte(dt);
    const f = s.fantome;
    if (f) {
      const q = Math.exp(-dt * 16);
      f.dx *= q;
      f.dy *= q;
    }
    if (!this.ui.voilee) {
      this.oisif += dt;
      // pendant que l'on pose ou que l'on choisit, les saisons attendent
      c.hate = f || s.outil || this.ui.dessus.querySelector('.etal') ? 0 : this.presse ? 6 : 1;
      c.avance(dt);
      this.f.avance(dt);
      const l = c.faits.splice(0),
        r = this.h.avance(dt, l);
      for (const q of l) this.reagit(q);
      for (const q of c.faits.splice(0)) this.reagit(q);
      if (r.fini) {
        this.ui.coche();
        son.joue('etoile1');
        this.cibleT = 0.9;
        setTimeout(() => this.regarde(), 1100);
        if (s.outil && this.h.etape?.bat !== 'canal') setTimeout(() => this.s.outil && this.annule(), 900);
      }
      if (r.mission) this.bilan = { m: r.mission, t: 2.2 };
      if (this.h.rate) {
        this.ui.dit(mot('faimRate'));
        this.h.rate = '';
      }
      this.montre(dt);
    }
    s.avance(dt);
    this.guide();
    this.feuilles(dt);
    if ((this.garde -= dt) < 0) {
      this.garde = 5;
      this.note();
    }
  }
  /** Près du bord de l'écran, un bâtiment tenu entraîne la carte. */
  private bordDeCarte(dt: number) {
    const f = this.s.fantome;
    if (!f || !this.cam.tenue) return;
    const m = 54,
      { sx, sy } = this.prise,
      v = 620 * dt,
      dx = sx < m ? 1 : sx > this.cam.w - m ? -1 : 0,
      dy = sy < m + 60 ? 1 : sy > this.cam.h - m - 90 ? -1 : 0;
    if (!dx && !dy) return;
    this.cam.glisse(dx * v, dy * v);
    this.vaFantome(sx, sy);
  }
  /** Tient à jour les compteurs, le cadran, l'objectif et la flèche. */
  private montre(dt: number) {
    const c = this.c,
      h = this.h,
      ui = this.ui,
      e = h.etape;
    ui.jetons(c);
    const D = [18, 26, 30],
      scribes = c.bats.some((b) => b.t === 'scribes' && c.marche(b));
    ui.cadran(
      c.saison,
      Math.min(1, c.t / D[c.saison]!),
      this.presse || c.allure > 1.9,
      scribes ? (c.suivante < 0.6 ? 1 : c.suivante > 1 ? 3 : 2) : null,
    );
    ui.livrePlein(c.savoirs.length - this.lus);
    if ((this.cibleT -= dt) <= 0) {
      this.cibleT = 0.5;
      this.s.grandir = h.m > 2 || (h.m === 2 && e?.id === 'agrandir');
      // la musique s'étoffe avec la cité
      son.intensite(Math.min(1, 0.16 + c.hab / 38));
      this.s.cible = e?.cible?.(h) ?? null;
      ui.objectif(e, h.valeur);
      const b = e?.bat && e.bat !== 'canal' ? c.bats.some((q) => q.t === e.bat && q.c > 0) : false;
      ui.appelleBatir(
        !!e?.bat &&
          !b &&
          !this.s.fantome &&
          !this.s.outil &&
          this.oisif > 1.2 &&
          h.valeur < e.n &&
          (e.id !== 'reserve' || this.oisif > 12),
      );
    } else if (e) ui.objectif(e, h.valeur);
    // un savoir à toucher, posé par l'histoire
    const g = h.signe;
    this.s.signes = g ? [{ x: g.b.x + 1.5, y: g.b.y + 1.5, z: 40, nom: 'b_savoir', id: g.s }] : [];
    this.pleinT -= dt;
  }
  /** Le geste attendu, en points de l'écran : un seul point se touche, deux se relient. La main le montre, les essais le font. */
  aFaire(): [number, number][] {
    const e = this.h.etape,
      s = this.s,
      ec = (x: number, y: number, z = 0) => this.cam.ecran(px(x, y), py(x, y) - z);
    if (!e || this.ui.voilee || this.bilan) return [];
    const q = s.cible,
      f = s.fantome;
    if (f) {
      const n = DEFS[f.t].n / 2;
      return q && f.t === e.bat ? [ec(f.x + n, f.y + n), ec(q.x + n, q.y + n)] : [];
    }
    if (e.id === 'canal') return q && s.outil ? [ec(q.x + 9.4, q.y + 6.2), ec(q.x + 3.6, q.y + 1.6)] : [];
    const g = e.id === 'abri' ? this.f.l.find((v) => v.attend) : undefined;
    if (g) return [ec(g.x, g.y, 40)];
    const b = s.bulles.find(
      (v) => v.quoi in SAVOIRS || (v.quoi === 'ramasse' && (e.id === 'briques' || e.id === 'jarres')),
    );
    if (b) return [[b.x, b.y]];
    if (this.h.m || e.bat) return [];
    for (const m of this.c.bats) {
      const r = m.k ? m.k.indexOf(MUR) : -1;
      if (r >= 0) return [ec(m.x + 0.2, m.y + ((r / 3) | 0) + 0.5), ec(m.x + 2.8, m.y + ((r / 3) | 0) + 0.5)];
    }
    return [];
  }
  /** La main qui montre, quand le joueur ne fait rien. */
  private guide() {
    const [a, b] = this.oisif > 1.6 && !this.cam.enRoute && !this.s.fantome ? this.aFaire() : [];
    let p: { x: number; y: number; bas: boolean } | null = null;
    if (a && b) {
      const t = this.t % 2.2,
        u = Math.min(1, Math.max(0, (t - 0.35) / 1.35)),
        k = u * u * (3 - 2 * u);
      p = { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, bas: t > 0.3 && t < 1.75 };
    } else if (a) {
      const bas = Math.sin(this.t * 7) > 0;
      p = { x: a[0], y: a[1] + (bas ? 2 : 11), bas };
    }
    if (p && (p.x < 0 || p.x > this.cam.w || p.y < 0 || p.y > this.cam.h)) p = null;
    this.ui.doigt(p);
  }
  /** Découvertes et fins de mission s'ouvrent l'une après l'autre, jamais par-dessus autre chose. */
  private feuilles(dt: number) {
    if (this.ui.voilee || this.s.fantome) return;
    if ((this.attendu -= dt) > 0) return;
    const d = this.file.shift();
    if (d) {
      this.choisi = null;
      this.s.choisi = 0;
      this.annule();
      this.ui.decouverte(d);
      son.joue('don');
      this.attendu = 0.4;
      return;
    }
    if (this.bilan && (this.bilan.t -= dt) <= 0) {
      const { m } = this.bilan,
        fin = this.h.finie;
      this.bilan = null;
      this.annule();
      this.ui.finMission(m, fin ? [] : MISSIONS[this.h.m]!.ouvre, fin);
      son.phrase('gagne');
    }
  }
  private reagit(q: Fait) {
    const s = this.s,
      P = s.poudre,
      c = this.c,
      centre = (b: Bat): [number, number] => s.centre(b);
    switch (q.f) {
      case 'pose': {
        const n = DEFS[q.b.t].n;
        P.poussiere(...centre(q.b), n * 52, 8 + n * 5, q.b.t === 'champ' ? BOUE : OCRE);
        s.secoue(q.b, 0.2);
        son.joue(DEFS[q.b.t].decor ? 'feuilles' : 'atterrit');
        break;
      }
      case 'fini': {
        const n = DEFS[q.b.t].n,
          [X, Y] = centre(q.b);
        if (DEFS[q.b.t].decor || q.b.t === 'champ') break;
        P.poussiere(X, Y, n * 56, 12 + n * 4);
        P.etincelles(X, Y, n * 60, 190, 16);
        s.secoue(q.b, 1);
        son.joue('reveil');
        this.f.fete(q.b.x + n / 2, q.b.y + n / 2, 6);
        break;
      }
      case 'monte':
        P.poussiere(...centre(q.b), 100, 14);
        son.joue('marteau');
        break;
      case 'gagne': {
        const X = px(q.x, q.y),
          Y = py(q.x, q.y),
          [x, y] = this.cam.ecran(X, Y - 40);
        if (!q.n) break;
        P.mot('+' + q.n, X, Y - 60);
        this.ui.vole(q.r, q.n, x, y, () => son.joue(q.r === 'ble' ? 'compte' : 'ramasse', { v: 0.7 }));
        break;
      }
      case 'coupe': {
        const x = q.b.x + (q.i % 3) + 0.5,
          y = q.b.y + ((q.i / 3) | 0) + 0.5;
        P.gerbe('brin', px(x, y), py(x, y, 0), 9, [PAILLE, OR, PAILLE], { v: 110, h: 280, z: 30, s: 0.5 });
        son.joue('fauche', { v: q.main ? 0.8 : 0.3 });
        break;
      }
      case 'semis': {
        const x = q.b.x + (q.i % 3) + 0.5,
          y = q.b.y + ((q.i / 3) | 0) + 0.5;
        P.gerbe('bille', px(x, y), py(x, y, 0), 4, [PAILLE], { v: 40, h: 140, z: 50, s: 0.07, d: 0.5 });
        break;
      }
      case 'perdu':
        if (!this.avertis.has('perdu')) {
          this.avertis.add('perdu');
          son.joue('plouf');
        }
        break;
      case 'saison':
        this.presse = false;
        son.joue(['crue', 'pret', 'epis'][q.s]!, { v: 0.8 });
        break;
      case 'famille':
        this.f.famille(q.b, q.n);
        break;
      case 'repas':
        this.ui.dit(q.manque ? mot('faim', q.manque) : mot('repas', q.n));
        this.ui.secoue('ble', q.manque ? 'manque' : 'gagne');
        son.joue(q.manque ? 'non' : 'mange');
        break;
      case 'canal': {
        const X = px(q.x + 0.5, q.y + 0.5),
          Y = py(q.x + 0.5, q.y + 0.5);
        P.gerbe('bout', X, Y, 6, [BOUE, OCRE], { v: 90, h: 230, z: 4, s: 0.34, d: 0.55 });
        son.joue('pelle', { v: 0.7 });
        break;
      }
      case 'irrigue': {
        const [X, Y] = centre(q.b);
        P.etincelles(X, Y, 170, 60, 14, EAU);
        son.joue('source');
        break;
      }
      case 'noir':
        break;
      case 'plein':
        if (this.pleinT <= 0) {
          this.pleinT = 9;
          this.ui.dit(mot(this.h.ouverts.has('grenier') ? 'plein' : 'pleinSans'));
        }
        break;
      case 'savoir':
        this.file.push(q.s);
        this.attendu = Math.max(this.attendu, 0.9);
        break;
      case 'navire':
        if (q.e === 'part') son.joue('voile');
        if (q.e === 'byblos') this.ui.dit(mot('aByblos'));
        if (q.e === 'quai') {
          s.dernier = s.t;
          son.joue('caisse');
        }
        break;
      case 'bete': {
        const n = q.q.k;
        son.joue('grogne');
        if (!this.avertis.has(n)) {
          this.avertis.add(n);
          this.ui.dit(mot(n));
        }
        const [x, y] = this.cam.ecran(px(q.q.x, q.q.y), py(q.q.x, q.q.y, 0));
        if (x < 0 || x > this.cam.w || y < 0 || y > this.cam.h + 60)
          this.cam.va(q.q.but[0]![0], q.q.but[0]![1], this.cam.z, 0.8);
        break;
      }
      case 'chasse': {
        const X = px(q.q.x, q.q.y),
          Y = py(q.q.x, q.q.y, 0);
        P.gerbe('eclat', X, Y, 6, [BLANC, OR], { v: 120, h: 220, z: 60, s: 0.42, d: 0.45 });
        P.poussiere(X, Y, 50, 6);
        son.joue(q.q.vie > 0 ? 'grogne' : 'hurle', { h: 1.2 });
        break;
      }
      case 'broute':
        P.gerbe('brin', px(q.q.x, q.q.y), py(q.q.x, q.q.y, 0), 8, [PAILLE, [0.5, 0.8, 0.3]], {
          v: 90,
          h: 200,
          z: 40,
          s: 0.45,
        });
        son.joue('mange', { v: 0.6 });
        break;
      case 'partie':
        P.gerbe('goutte', px(q.q.x, q.q.y), py(q.q.x, q.q.y, 0), 16, [EAU], { v: 150, h: 330, z: 0, s: 0.42 });
        son.joue('plouf');
        break;
      case 'arbre':
        P.gerbe(
          'petale',
          px(q.a.x, q.a.y),
          py(q.a.x, q.a.y),
          7,
          [
            [0.5, 0.75, 0.25],
            [0.7, 0.85, 0.35],
          ],
          { v: 90, h: 240, z: 40, s: 0.4 },
        );
        break;
      case 'trempe': {
        const [X, Y] = centre(q.b);
        P.gerbe('goutte', X, Y, 14, [EAU], { v: 130, h: 300, s: 0.4 });
        son.joue('plouf');
        this.f.fete(-9, -9);
        if (!this.avertis.has('trempe')) {
          this.avertis.add('trempe');
          this.ui.dit(mot('trempe'));
        }
        break;
      }
      case 'repare':
        P.etincelles(...centre(q.b), 90, 130, 12);
        s.secoue(q.b, 0.6);
        son.joue('marteau');
        break;
      case 'etage':
        for (let i = 0; i < 40; i++)
          P.met({
            nom: 'petale',
            x: this.cam.x + (Math.random() - 0.5) * 900,
            y: this.cam.y + (Math.random() - 0.5) * 900,
            z: 500 + Math.random() * 300,
            vx: 20 - Math.random() * 40,
            vz: -130 - Math.random() * 90,
            s0: 0.5,
            s1: 0.5,
            vr: 3,
            c: FETE[i % 5]!,
            d: 4.2,
          });
        this.f.fete(30, 30, 40);
        break;
      default:
        break;
    }
    void c;
    void BRIQUE;
    void RES;
    void CRUES;
  }
  /** Quand regarder si le terrain est bien là, en secondes depuis l'entrée dans la cité. */
  private controles = [0.6, 2, 5, 12, 30];
  private depuis = 0;
  /** Juste après un dessin. Répond oui quand la carte était noire : son image n'était pas arrivée, elle est renvoyée. */
  controle() {
    if (!this.enCite || this.epreuve || this.depuis < (this.controles[0] ?? Infinity)) return false;
    this.controles.shift();
    if (!this.p.noir()) return false;
    this.controles.unshift(this.depuis + 3);
    void this.p.terrain(undefined, true).catch(() => {});
    return true;
  }
  dessine() {
    if (this.epreuve) {
      this.epreuve.dessine?.();
      if (this.epreuve.plein) return;
    }
    if (this.enCite) this.s.dessine();
  }
}
/** La mission qui ouvre un bâtiment, pour l'étiquette des cadenas. */
const missionDe = (t: string) => {
  if (t === 'canal') return 1;
  if (t === 'grenier') return 2;
  if (t === 'port') return 3;
  const i = MISSIONS.findIndex((m) => (m.ouvre as string[]).includes(t));
  return i < 0 ? 5 : i + 1;
};
