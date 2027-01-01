/* « La nuit des marques ». Neuf personnes sur des toits, une barque de trois places, une eau qui monte d'autant à chaque voyage.
   On tire la barque au doigt ; à chaque retour, l'eau laisse une marque sur la stèle, et le jalon dit où sera la suivante. */
import type { Ecran, Outils } from '../ecran.ts';
import { barque, jalon } from '../lieux/choses.ts';
import { Foule, quelquun, type Quelquun } from '../lieux/gens.ts';
import { STELE, Village } from '../lieux/village.ts';
import { JUSTE } from '../savoirs.ts';
import { borne, sortie, suit, tourne } from '../moteur/calcul.ts';
import { Fil } from '../moteur/fil.ts';
import { Camera, type Cadrage } from '../moteur/camera.ts';
import { tape, type Doigt } from '../moteur/doigt.ts';
import { PALETTE, scene, type Lot, type Scene } from '../moteur/encre.ts';
import { GAGNE, noye, TOITS } from './nuit.ts';
import { CL, numero, Tas } from '../moteur/formes.ts';
import { pose, vers, type V3 } from '../moteur/maths.ts';
import { icone } from '../ui/icones.ts';
import { mot } from '../ui/mots.ts';

type Etape = 'eveil' | 'rame' | 'debarque' | 'stele' | 'prevoit' | 'noyade' | 'aube';
type Gens = { q: Quelquun; toit: number; ou: 'toit' | 'barque' | 'quai' | 'saute'; s: number; de: V3; t: number; vers: 'barque' | 'quai'; place: V3 };
const QUAI: V3 = [-1.9, -2.6, 0],
  PAUME = 4; // quatre paumes dans une marque
export class Marques implements Ecran {
  scene: Scene;
  cam: Camera;
  doigt: Doigt;
  etape: Etape = 'eveil';
  L = 0;
  /** L'eau après chaque voyage. */
  marques: number[] = [0];
  voyage = 0;
  prevu: number | null = null;
  private v: Village;
  private foule: Foule;
  private gens: Gens[] = [];
  private meryt: Quelquun;
  private bateau: Lot;
  private b = { x: -2.6, y: -1.4, a: Math.PI / 2, vx: 0, vy: 0 };
  private but: [number, number] | null = null;
  private lj: Lot;
  private tj = new Tas(numero(), CL.jalon);
  private te = 0;
  private y0 = 0;
  private h0 = 0;
  private tire = false;
  private bouge = false;
  private sillage: [number, number, number, number][] = [];
  private avant: { L: number; M: number[]; ou: number[]; prevu: number | null } | null = null;
  private perdu = -1;
  private rayon = 0;
  private aube = 0;
  private anc: Lot;
  private fil = new Fil();
  private guide = 0;
  private pas = 0;
  private large: Cadrage = { de: [0, -19, 18], a: [0, 15.8, 0], f: 24, large: 24.4 };
  private pres: Cadrage = { de: [STELE[0] - 1.5, STELE[1] - 9, 2.9], a: [STELE[0] - 0.1, STELE[1], 1.15], f: 24, large: 4.7 };
  constructor(private o: Outils) {
    const { e, ui } = o;
    this.v = new Village(e, TOITS);
    this.foule = new Foule(e);
    this.scene = scene({
      soleil: [-0.5, -0.35, 0.62],
      ombres: { c: [0, 8, 0], r: 44, cv: [0, 8, 1], rv: 30 },
      essaims: this.foule.essaims,
      jour: 0,
      lampeC: '#FFB45A',
      pal: {
        ...PALETTE,
        ombre: '#232055',
        zref: 40,
        dist: [70, 330],
        air: '#C9B6B0',
        etoiles: 1,
        horizon: [0.8, 0.12],
        ciel: ['#2E5C94', '#D99A86', '#FFE0A0'],
      },
    });
    const B = new Tas();
    barque(B, 7.4, false, 0.125);
    this.bateau = e.lot(B);
    this.lj = e.lot();
    this.anc = this.v.anciennes();
    this.anc.vu = false;
    this.scene.fixes = [...this.v.fixes];
    this.scene.vifs = [...this.v.vifs, this.bateau, this.lj, this.anc];
    this.meryt = quelquun({ p: [0, 0, 0], robe: true, ech: 1.45, outil: 'torche', pose: 'montre', peau: [138, 82, 48], pagne: [242, 234, 214] });
    TOITS.forEach(([x, y, h, n], i) => {
      for (let k = 0; k < n; k++) {
        const u = n === 1 ? 0 : (k - (n - 1) / 2) * 1.5,
          p: V3 = [x + u, y - 0.6 + (k % 2) * 1.0, h * 0.5];
        const q = quelquun({ p, az: Math.PI + u * 0.2, ech: 1.4, robe: (i + k) % 2 === 0, enfant: n === 1 || (i === 3 && k === 1), pose: 'peur' });
        const j = this.gens.length;
        this.gens.push({
          q,
          toit: i,
          ou: 'toit',
          s: 0,
          de: p,
          t: 0,
          vers: 'barque',
          place: [-4.5 + (j % 5) * 1.1 + (j > 4 ? 0.55 : 0), -8.7 - Math.floor(j / 5) * 1.35, 3.24],
        });
      }
    });
    this.foule.gens = [this.meryt, ...this.gens.map((g) => g.q)];
    this.cam = new Camera({ de: [-3.4, -5.4, 2.5], a: [-2.4, 10, 2.2], f: 20 });
    this.doigt = { debut: (x, y) => this.debut(x, y), bouge: (x, y) => this.glisse(x, y), fin: () => this.fin() };
    this.v.monte(0);
    this.scene.voile = 1;
    ui.vide();
    ui.sortie(() => void ui.noir(() => o.va('ville')));
  }
  ferme() {
    this.o.ui.sortie(null);
    this.fil.vide();
    for (const l of [...this.scene.fixes, ...this.scene.vifs]) l.jette();
  }
  private debut(x: number, y: number) {
    this.o.son.reveille();
    if (this.etape === 'eveil' && this.te > 1.5) this.commence();
    if (this.etape === 'rame') {
      this.tire = true;
      this.vise(x, y);
      tape(6);
    }
    if (this.etape === 'prevoit') {
      this.tire = true;
      this.y0 = y;
      this.h0 = this.prevu ?? this.L;
    }
  }
  private glisse(x: number, y: number) {
    if (!this.tire) return;
    if (this.etape === 'rame') this.vise(x, y);
    if (this.etape === 'prevoit') {
      const m = this.cam.ecran(this.v.stele(0, 1)),
        n = this.cam.ecran(this.v.stele(0, 2)),
        h = borne(this.h0 + (this.y0 - y) / Math.max(20, m[1] - n[1]), 0, 6.4),
        a = Math.round((this.prevu ?? 0) * PAUME),
        b = Math.round(h * PAUME);
      if (a !== b) {
        this.o.son.cran();
        tape(3);
      }
      this.prevu = h;
      this.bouge = true;
      this.v.anneaux(h);
    }
  }
  private fin() {
    if (this.etape === 'prevoit' && this.tire && this.bouge) {
      this.o.son.plante();
      tape(14);
      this.o.ui.boutons([{ t: mot('partir'), f: () => this.part(), pulse: true }]);
    }
    this.tire = false;
  }
  private vise(x: number, y: number) {
    const p = this.cam.sol(x, y - 14, this.L * 0.5);
    this.but = [borne(p[0], -11, 11), borne(p[1], -2.6, 31)];
  }
  private commence() {
    if (this.etape !== 'eveil') return;
    this.etape = 'rame';
    this.te = 0;
    this.cam.va(this.large, 2.2);
    this.o.ui.titre(mot('nuit'), mot('nuitBut'));
    this.tetes();
    this.fil.apres(1.3, () => this.etape === 'rame' && !this.voyage && !this.aBord && this.o.ui.parle('meryt', 'nuit1'));
  }
  private tetes() {
    const n = this.gens.filter((g) => g.ou === 'quai').length;
    this.o.ui.soleils(this.gens.length, n, undefined, 'gens');
  }
  private get aBord() {
    return this.gens.filter((g) => g.ou === 'barque' || (g.ou === 'saute' && g.vers === 'barque')).length;
  }
  // ——— après un retour : l'eau monte, la marque se grave
  private rentre() {
    this.etape = 'debarque';
    this.te = 0;
    this.but = null;
    this.tire = false;
    this.o.ui.tais();
    this.pas = 0;
  }
  private monte() {
    this.etape = 'stele';
    this.te = 0;
    this.o.ui.titre('', '');
    this.o.ui.soleils(0, 0);
    this.cam.va(this.pres, 0.8);
  }
  private apres() {
    const noyes = this.gens.filter((g) => g.ou === 'toit' && noye(this.L, TOITS[g.toit]![2]));
    if (noyes.length) return this.noie(noyes[0]!.toit);
    if (this.gens.every((g) => g.ou === 'quai')) return this.leve();
    this.prevoit();
  }
  private prevoit() {
    const { ui } = this.o;
    this.etape = 'prevoit';
    this.te = 0;
    this.prevu = null;
    this.bouge = false;
    ui.ecart(null);
    ui.sansTraits();
    ui.titre(mot('ouEau'), this.voyage === 1 ? '' : mot('ouEauBut'));
    ui.soleils(0, 0);
    if (this.voyage === 1) ui.parle('meryt', 'nuit2', 'bas');
  }
  private part() {
    if (this.etape !== 'prevoit' || this.prevu === null) return;
    const { ui } = this.o;
    this.etape = 'rame';
    this.te = 0;
    ui.boutons([]);
    ui.tais();
    ui.sansTraits();
    ui.titre(mot('nuit'), mot('nuitBut'));
    this.tetes();
    this.cam.va(this.large, 0.9);
    this.avant = { L: this.L, M: this.marques.slice(), ou: this.gens.map((g) => (g.ou === 'quai' ? 1 : 0)), prevu: this.prevu };
    for (const g of this.gens) if (g.ou === 'toit') this.foule.pose(g.q, this.prevu > TOITS[g.toit]![2] + 0.2 ? 'peur' : 'attend');
    if (this.voyage === 1) this.fil.apres(1.1, () => this.etape === 'rame' && !this.aBord && this.o.ui.parle('meryt', 'nuit3', 'haut', 6));
  }
  private noie(t: number) {
    const { ui, son } = this.o;
    this.etape = 'noyade';
    this.te = 0;
    this.perdu = t;
    son.rompt();
    tape(60);
    ui.ecart(null);
    ui.sansTraits();
    ui.titre(mot('aLeau'), '');
    for (const g of this.gens) if (g.ou === 'toit' && g.toit === t) this.foule.pose(g.q, 'nage');
    const [x, y] = TOITS[t]!;
    this.cam.va({ de: [x * 0.6, y - 13, 8.5], a: [x, y, 0.5], f: 24, large: 9 }, 1);
    this.fil.apres(1.5, () => {
      if (this.etape !== 'noyade') return;
      ui.parle('meryt', (this.prevu ?? 0) > TOITS[t]![2] + 0.2 ? 'nuit4' : 'nuit4b');
      ui.boutons([{ t: mot('reprendre'), c: 'c1', i: icone('rembobine', 28), f: () => this.reprend() }]);
    });
  }
  private reprend() {
    const a = this.avant!,
      { ui, son } = this.o;
    son.rembobine();
    ui.boutons([]);
    ui.tais();
    this.L = a.L;
    this.marques = a.M;
    this.voyage--;
    this.gens.forEach((g, i) => {
      if (a.ou[i]) return;
      g.ou = 'toit';
      const [x, y, h, n] = TOITS[g.toit]!;
      void n;
      g.q.p = g.de[2] === h * 0.5 ? g.de : [x, y, h * 0.5];
      g.q.p = this.chez(g);
      this.foule.pose(g.q, 'attend');
    });
    this.b = { x: -2.6, y: -1.4, a: Math.PI / 2, vx: 0, vy: 0 };
    this.perdu = -1;
    this.cam.va(this.pres, 0.9);
    this.prevoit();
  }
  /** La place de quelqu'un sur son toit. */
  private chez(g: Gens): V3 {
    const [x, y, h, n] = TOITS[g.toit]!,
      L = this.gens.filter((o) => o.toit === g.toit),
      k = L.indexOf(g),
      u = n === 1 ? 0 : (k - (n - 1) / 2) * 1.5;
    return [x + u, y - 0.6 + (k % 2), h * 0.5];
  }
  // ——— l'aube
  private leve() {
    const { ui, son, partie } = this.o;
    this.etape = 'aube';
    this.te = 0;
    ui.ecart(null);
    ui.sansTraits();
    ui.titre('', '');
    ui.soleils(0, 0);
    this.v.anneaux(null);
    this.prevu = null;
    this.cam.va({ de: [-1, -24, 16], a: [0, 24, 3], f: 22, large: 26 }, 1.6);
    for (const g of this.gens) this.foule.pose(g.q, 'joie');
    son.fete();
    if (!partie.faits.includes('marques')) partie.faits.push('marques');
    this.o.garde();
    const dit = (t: number, f: () => void) => this.fil.apres(t, f);
    dit(4.6, () => {
      this.anc.vu = true;
      this.cam.va({ de: [-4.6, -0.5, 8.4], a: [-8.0, -25.6, 7.0], f: 24, large: 13 }, 2.6);
      for (const g of this.gens) {
        this.foule.pose(g.q, 'montre');
        g.q.az = Math.PI;
      }
    });
    dit(7.6, () => {
      son.juste();
      ui.parle('meryt', 'nuit5');
    });
    dit(11.6, () => ui.parle('khety', 'nuit6'));
    dit(13.2, () =>
      ui.boutons([
        { t: mot('arreter'), c: 'c2', f: () => void ui.noir(() => this.o.va('ville')) },
        { t: mot('continuer'), c: 'c1', f: () => void ui.noir(() => this.o.va('bassins', this.o.partie.champ > 3 ? 0 : undefined)) },
      ]),
    );
  }
  avance(dt: number, t: number) {
    this.te += dt;
    this.fil.avance(dt);
    const { son, ui } = this.o,
      s = this.scene,
      zw = this.L * 0.5;
    if (this.etape === 'eveil') {
      // les yeux s'ouvrent, l'eau à la taille
      s.voile = suit(s.voile, 0.16, 1.1, dt);
      if (this.te > 4.2) this.commence();
    } else s.voile = suit(s.voile, this.etape === 'aube' ? 0 : 0.16, 2, dt);
    if (this.etape === 'rame' && this.voyage === 0 && !this.but && this.te > 2.4) {
      this.guide += dt / 2.6;
      const a = this.cam.ecran([this.b.x, this.b.y, zw + 1]),
        b = this.cam.ecran([TOITS[0]![0] + 1, TOITS[0]![1] - 3, zw]);
      ui.main([a[0], a[1]], [b[0], b[1]], this.guide % 1);
    } else if (this.etape === 'prevoit' && this.prevu === null && this.te > 0.9 && !this.tire) {
      this.guide += dt / 2.4;
      const a = this.cam.ecran(this.v.stele(-0.4, this.L)),
        b = this.cam.ecran(this.v.stele(-0.4, this.L + 1.3));
      ui.main([a[0], a[1]], [b[0], b[1]], this.guide % 1);
    } else ui.oublie('main');
    this.rame(dt);
    this.sautent(dt);
    if (this.etape === 'debarque') {
      if (!this.gens.some((g) => g.ou === 'barque' || g.ou === 'saute')) {
        if (this.te > 0.6) {
          this.voyage++;
          this.monte();
        }
      } else if (this.te > 0.28) {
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
    } else if (this.etape === 'stele') {
      const A = this.marques[this.voyage - 1]!,
        B = A + GAGNE,
        u = borne((this.te - 0.9) / 1.5, 0, 1);
      this.L = A + (B - A) * u * u * (3 - 2 * u);
      if (this.te > 2.45 && this.marques.length === this.voyage) {
        this.marques.push(B);
        son.souffle(2100, 0.25, 0.3, 0, 3, 1500);
        if (this.prevu !== null) this.mesure(B);
      }
      if (this.te > (this.prevu === null ? 3.3 : 4.6)) this.apres();
    } else if (this.etape === 'noyade' && this.te > 1 && this.te - dt <= 1) son.rate();
    this.v.monte(this.L);
    this.lumieres(dt, t);
    this.sousLeau();
    this.jalonDessine(t);
    const M = this.meryt,
      L = this.b,
      c = Math.cos(L.a),
      d = Math.sin(L.a),
      ro = Math.sin(t * 1.3) * 0.05;
    pose([L.x, L.y, this.L * 0.5 + 0.18 + ro], L.a, 1, this.bateau.MO);
    M.p = [L.x + c * 2.3, L.y + d * 2.3, this.L * 0.5 + 0.55 + ro];
    M.az = L.a - Math.PI / 2;
    for (const g of this.gens)
      if (g.ou === 'barque') {
        const u = 0.95 - g.s * 1.15;
        g.q.p = [L.x + c * u, L.y + d * u, this.L * 0.5 + 0.42 + ro];
        g.q.az = L.a - Math.PI / 2;
      } else if (g.ou === 'toit' && this.etape === 'noyade' && g.toit === this.perdu)
        g.q.p = [g.q.p[0], g.q.p[1], this.L * 0.5 - 0.55 + Math.sin(t * 2 + g.toit) * 0.08];
    this.foule.anime(t, dt);
    s.ecumes = this.sillage;
    son.eau(borne(Math.hypot(L.vx, L.vy) / 16 + (this.etape === 'stele' && this.te > 0.9 && this.te < 2.4 ? 0.6 : 0), 0, 1));
  }
  private mesure(B: number) {
    const e = Math.abs(this.prevu! - B) * PAUME,
      { ui, son, partie } = this.o,
      n = Math.round(e);
    partie.preuves.push({ s: 'marque', m: 'marques', e: Math.round(e * 100) / 100, neuf: true, aide: false, t: Date.now() });
    this.o.garde();
    if (e < 0.5) {
      ui.ecart({ n: mot('doigt'), t: '' });
      son.juste();
      tape(30);
    } else {
      ui.ecart({ n: String(n), t: mot(n < 2 ? 'paume' : 'paumes') });
      if (e <= JUSTE.marque) son.presque();
      else son.rate();
    }
  }
  private rame(dt: number) {
    const b = this.b,
      arret = this.etape !== 'rame';
    if (this.but && !arret) {
      const dx = this.but[0] - b.x,
        dy = this.but[1] - b.y,
        L = Math.hypot(dx, dy),
        v = Math.min(11, L * 3.4);
      b.vx = suit(b.vx, L > 0.15 ? (dx / L) * v : 0, 5, dt);
      b.vy = suit(b.vy, L > 0.15 ? (dy / L) * v : 0, 5, dt);
      if (!this.tire && L < 0.5) this.but = null;
    } else {
      b.vx = suit(b.vx, 0, 4, dt);
      b.vy = suit(b.vy, 0, 4, dt);
    }
    if (this.etape === 'debarque') {
      b.x = suit(b.x, QUAI[0], 5, dt);
      b.y = suit(b.y, QUAI[1] + 0.4, 5, dt);
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    // les murs repoussent la barque, qui glisse le long
    for (const m of [...this.v.toits.map((t) => ({ x: t.x, y: t.y, r: t.r * 0.86 })), ...this.v.murs]) {
      const dx = b.x - m.x,
        dy = b.y - m.y,
        d = Math.hypot(dx, dy),
        r = m.r + 1.35;
      if (d < r && d > 0.01) {
        b.x = m.x + (dx / d) * r;
        b.y = m.y + (dy / d) * r;
      }
    }
    b.y = Math.max(b.y, -2.3);
    if (b.x > STELE[0] - 2.6 && b.y < -1) b.y = -1;
    const V = Math.hypot(b.vx, b.vy);
    if (V > 0.5) b.a += tourne(Math.atan2(b.vy, b.vx) - b.a) * Math.min(1, dt * 4.5);
    else if (this.etape === 'debarque') b.a += tourne(Math.PI - b.a) * Math.min(1, dt * 4);
    this.sillage = V > 1 ? [[b.x - Math.cos(b.a) * 2.4, b.y - Math.sin(b.a) * 2.4, 1.6 + V * 0.12, borne(V / 9, 0, 0.9)]] : [];
    if (this.etape !== 'rame') return;
    // embarquer
    const place = [0, 1, 2].filter((s) => !this.gens.some((g) => (g.ou === 'barque' || (g.ou === 'saute' && g.vers === 'barque')) && g.s === s));
    if (place.length && this.te > 0.3 && !this.gens.some((g) => g.ou === 'saute' && g.t < 0.22))
      for (const r of this.v.toits) {
        // on saute du toit vers lequel le doigt conduit, jamais d'un toit qu'on longe
        if (!this.but || Math.hypot(this.but[0] - r.x, this.but[1] - r.y) > r.r + 1.1 || Math.hypot(b.x - r.x, b.y - r.y) > r.r * 0.86 + 2.5)
          continue;
        const g = this.gens.find((g) => g.ou === 'toit' && g.toit === this.v.toits.indexOf(r));
        if (!g) continue;
        g.ou = 'saute';
        g.vers = 'barque';
        g.s = place[0]!;
        g.de = g.q.p;
        g.t = 0;
        this.o.son.note(440 + 70 * g.s, 0.2, 0.13);
        tape(8);
        this.o.ui.tais();
        break;
      }
    if (this.aBord && Math.hypot(b.x - QUAI[0], b.y - QUAI[1]) < 3.1) this.rentre();
  }
  private sautent(dt: number) {
    for (const g of this.gens) {
      if (g.ou !== 'saute') continue;
      g.t = Math.min(1, g.t + dt / 0.46);
      const c = Math.cos(this.b.a),
        d = Math.sin(this.b.a),
        u = 0.95 - g.s * 1.15,
        a: V3 = g.vers === 'barque' ? [this.b.x + c * u, this.b.y + d * u, this.L * 0.5 + 0.42] : g.place,
        p = vers(g.de, a, g.t);
      g.q.p = [p[0], p[1], p[2] + Math.sin(g.t * Math.PI) * 1.5];
      this.foule.pose(g.q, 'pend');
      if (g.t >= 1) {
        g.ou = g.vers;
        if (g.ou === 'barque') this.foule.pose(g.q, 'assis');
        else {
          g.q.az = 0;
          this.foule.pose(g.q, 'joie');
          this.tetes();
          this.o.son.pose();
        }
      }
    }
  }
  private lumieres(dt: number, t: number) {
    const s = this.scene,
      M = this.meryt.p,
      v = 1 + 0.03 * Math.sin(t * 9) + 0.02 * Math.sin(t * 23),
      c = Math.cos(this.b.a),
      d = Math.sin(this.b.a),
      tx: V3 = [M[0] + c * 0.9, M[1] + d * 0.9, M[2] + 2.6];
    this.rayon = suit(this.rayon, this.etape === 'eveil' && this.te < 1.2 ? 0 : 1, 1.6, dt);
    if (this.etape === 'aube') {
      this.aube += dt * (5 + this.aube * 1.5);
      s.pal.etoiles = Math.max(0, s.pal.etoiles - dt * 0.5);
      s.soleil = [
        -0.5 + 1.05 * borne(this.te / 2.5, 0, 1),
        0.35 * borne(this.te / 2.5, 0, 1) - 0.35 * (1 - borne(this.te / 2.5, 0, 1)),
        0.62 - 0.26 * borne(this.te / 2.5, 0, 1),
      ];
      if (this.te < 2.7) this.o.e.ombresSales = true;
    }
    s.foyers = [
      [M[0], M[1], 1, 7.2 * this.rayon * v + this.aube],
      [-3, -8, 2.5, 8.2 * this.rayon + this.aube * 1.1],
      [STELE[0], STELE[1], 1.5, 3.6 * this.rayon + this.aube],
    ];
    this.v.toits.forEach((r, i) => {
      if (this.gens.some((g) => g.toit === i && (g.ou === 'toit' || g.ou === 'saute')))
        s.foyers.push([r.x, r.y, r.h * 0.5, (3.3 + 0.15 * Math.sin(t * 3 + i)) * this.rayon + this.aube]);
    });
    s.jour = this.aube > 700 ? 1 : 0;
    s.lampes =
      this.etape === 'aube'
        ? []
        : [
            [tx[0], tx[1], tx[2], 4.4 * v * this.rayon + 0.01],
            [-9.1, -3.2, 5, 3 * v * this.rayon + 0.01],
          ];
  }
  /** Sous l'eau, la stèle et ses traits restent visibles ; entre les deux premiers, ce que l'eau gagne en un voyage. */
  private sousLeau() {
    const { ui } = this.o,
      E = (u: number, h: number): [number, number] => {
        const p = this.cam.ecran(this.v.stele(u, h, 0.1));
        return [p[0], p[1]];
      };
    if (this.etape !== 'stele' && this.etape !== 'prevoit') {
      if (this.vus) {
        for (let i = 0; i < this.vus; i++) ui.oublie('m' + i);
        ui.oublie('pierre');
        ui.oublie('gain');
        ui.oublie('gainT');
        this.vus = 0;
      }
      return;
    }
    const loin = this.etape === 'stele' ? borne((this.te - 0.45) / 0.35, 0, 1) : 1;
    if (!loin) return;
    ui.forme('pierre', [E(-1.55, this.L), E(1.55, this.L), E(1.55, -1.4), E(-1.55, -1.4)], '#FFF6DC', 0.2 * loin);
    this.vus = Math.max(this.vus, this.marques.length);
    this.marques.forEach((m, i) => {
      const k = i === this.marques.length - 1 && this.etape === 'stele' && i ? sortie((this.te - 2.45) / 0.3) : 1;
      if (k > 0) ui.ligne('m' + i, [E(-1.05, m), E(-1.05 + 2.1 * k, m)], '#FFF6DC', false, 3.5);
    });
    if (this.voyage === 1 && this.marques.length > 1 && !(this.etape === 'stele' && this.te < 2.7)) {
      const [a, b] = [E(1.3, this.marques[0]!), E(1.3, this.marques[1]!)];
      ui.mesure('gain', a, b, '#FFF6DC');
      ui.ecrit('gainT', [a[0] - 14, (a[1] + b[1]) / 2 + 1], mot('unVoyage'), '#FFF6DC', 'end', 20);
    }
  }
  private vus = 0;
  private jalonDessine(t: number) {
    const montre = this.etape === 'prevoit' || (this.etape === 'stele' && this.prevu !== null) || (this.etape === 'rame' && this.prevu !== null),
      h = this.prevu ?? this.L,
      { ui } = this.o;
    this.lj.vu = montre;
    if (!montre) {
      if (this.etape !== 'aube') ui.oublie('prevu');
      return;
    }
    this.tj.vide();
    jalon(this.tj, 1.5, 1.25, t, 1, 0.05);
    this.lj.charge(this.tj, true);
    pose(this.v.stele(-0.7, h, 0.25), 0, 1, this.lj.MO);
    const L = (v: number): [number, number][] =>
      [-1.5, -0.5, 0.5, 1.5].map((u) => {
        const p = this.cam.ecran(this.v.stele(u, v, 0.1));
        return [p[0], p[1]];
      });
    if (this.etape !== 'rame' && !(this.etape === 'prevoit' && this.prevu === null)) ui.ligne('prevu', L(h), '#F03E1D', true, 5);
    else ui.oublie('prevu');
    if (this.etape === 'stele' && this.te > 2.45 && this.prevu !== null) {
      ui.ligne('eau', L(this.L), '#FFF6DC', false, 4);
      const k = sortie((this.te - 2.6) / 0.35),
        a = this.cam.ecran(this.v.stele(1.05, h, 0.1)),
        b = this.cam.ecran(this.v.stele(1.05, h + (this.L - h) * k, 0.1));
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
      sauves: this.gens.filter((g) => g.ou === 'quai').length,
      barque: E([this.b.x, this.b.y, this.L * 0.5 + 0.6]),
      b: [+this.b.x.toFixed(1), +this.b.y.toFixed(1)],
      toits: this.v.toits.map((r, i) => ({ p: E([r.x, r.y, this.L * 0.5]), n: this.gens.filter((g) => g.toit === i && g.ou === 'toit').length })),
      quai: E([QUAI[0], QUAI[1], this.L * 0.5]),
      marque: [E(this.v.stele(0, this.L)), E(this.v.stele(0, this.L + 1))],
      route: this.cam.enRoute,
    };
  }
}
