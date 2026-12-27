/* La scène : à chaque image, elle lit la cité et la foule, et dit au peintre quoi poser où. */
import { altitude, N, pose, px, py, rive, versCase, zone } from '../monde/carte.ts';
import { DEFS, type Type } from '../monde/batiments.ts';
import { ALT, CHAUME, cle, MUR, SEC, SEME, VERT, type Bat, type Bete, type Cite } from '../monde/cite.ts';
import type { Etre, Foule } from '../monde/foule.ts';
import type { Camera } from './camera.ts';
import { FIN, type Img, type Peintre, type Pose } from './peintre.ts';
import { Poudre } from './poudre.ts';

export const ARBRES = [
  'palmier1',
  'palmier2',
  'buisson1',
  'acacia',
  'rocher1',
  'fleurs1',
  'papyrus1',
  'papyrus2',
  'rocher2',
  'touffe1',
];
const VENT: Record<string, number> = {
  palmier1: 0.5,
  palmier2: 0.5,
  palmier3: 0.6,
  buisson1: 0.5,
  acacia: 0.35,
  papyrus1: 1,
  papyrus2: 1,
  touffe1: 1.4,
  touffe2: 1.4,
  fleurs1: 1.2,
  fleurs2: 1.2,
};
/** Hauteur d'un bâtiment, en pixels : pour savoir si le doigt le touche. */
const TETE: Partial<Record<Type, number>> = {
  maison: 110,
  briqueterie: 90,
  grenier: 150,
  potier: 130,
  boulangerie: 120,
  port: 90,
  carriere: 170,
  scribes: 140,
  champ: 26,
  palmier: 150,
  acacia: 130,
  fleurs: 20,
  lotus: 20,
  pyramide: 0,
};
const DIRS = ['se', 's', 'se', 'e', 'ne', 'n', 'ne', 'e'],
  MIR = [false, false, true, true, true, false, false, false];
const melange = (a: readonly number[], b: readonly number[], k: number) => a.map((x, i) => x + (b[i]! - x) * k);
/** La lumière de chaque saison. */
const JOUR = [
  [0.95, 0.99, 1.05],
  [1, 1, 1],
  [1.05, 0.99, 0.91],
];
export type Fantome = {
  t: Type;
  x: number;
  y: number;
  ok: boolean;
  bas: boolean;
  id: number;
  n: number;
  dx: number;
  dy: number;
};
type Vue = { ne: number; saut: number; flash: number; part: number };
export type Bateau = { nom: string; u: number; d: number; v: number; m: boolean };

export class Scene {
  t = 0;
  poudre = new Poudre();
  fantome: Fantome | null = null;
  choisi = 0;
  /** Une case à montrer du doigt. */
  cible: { x: number; y: number; n: number } | null = null;
  /** Cases que l'on peut creuser, montrées pendant l'outil canal. */
  outil: 'canal' | null = null;
  /** L'histoire a montré comment agrandir : les bâtiments qui le peuvent portent une flèche. */
  grandir = false;
  private vues = new Map<number, Vue>();
  private sols = new Uint8Array(N * N * 2);
  private sdf = new Uint8Array(N * N * FIN * FIN * 2);
  private solsT = 0;
  private canS = '';
  private plein = new Map<number, number>();
  private limon = 0;
  private jour = [1, 1, 1];
  bateaux: Bateau[] = [];
  private betes: { nom: string; u: number; e: number; v: number; t: number; m: boolean }[] = [];
  /** Place des bulles à l'écran, pour le doigt. */
  bulles: { x: number; y: number; r: number; b?: Bat; e?: Etre; q?: Bete; quoi: string }[] = [];
  /** Bulle posée par l'histoire : un savoir à toucher. */
  signes: { x: number; y: number; z: number; nom: string; id: string }[] = [];
  constructor(
    readonly p: Peintre,
    readonly cam: Camera,
    public c: Cite,
    public f: Foule,
  ) {
    for (let i = 0; i < 5; i++)
      this.betes.push({
        nom: i % 2 ? 'canard1' : 'canard2',
        u: -14 + i * 7,
        e: 2.2 + (i % 3) * 1.5,
        v: 0.25 + (i % 3) * 0.08,
        t: i * 3,
        m: i % 2 === 0,
      });
  }
  change(c: Cite, f: Foule) {
    this.c = c;
    this.f = f;
    this.vues.clear();
    this.plein.clear();
    this.canS = '';
    this.solsT = 0;
    this.bateaux = [];
    this.signes = [];
    this.fantome = null;
    this.choisi = 0;
    this.cible = null;
    this.poudre.l = [];
  }
  vue(b: Bat) {
    let v = this.vues.get(b.id);
    if (!v) this.vues.set(b.id, (v = { ne: b.c > 0 ? this.t : -9, saut: 0, flash: 0, part: 0 }));
    return v;
  }
  /** Le bâtiment sous le doigt, en tenant compte de sa hauteur. */
  touche(sx: number, sy: number): Bat | null {
    const [X, Y] = this.cam.monde(sx, sy);
    let m: Bat | null = null,
      mk = -1;
    for (const b of this.c.bats) {
      const n = DEFS[b.t].n,
        ax = px(b.x + n / 2, b.y + n / 2),
        ay = py(b.x + n / 2, b.y + n / 2),
        k = b.x + b.y + n;
      if (k <= mk) continue;
      const h = b.t === 'pyramide' ? (b.e ?? 0) * 46 : (TETE[b.t] ?? 0);
      for (let z = 0; z <= h; z += 10)
        if (Math.abs(X - ax) / (n * 72) + Math.abs(Y + z - ay) / (n * 48) < 1) {
          m = b;
          mk = k;
          break;
        }
    }
    return m;
  }
  caseSous(sx: number, sy: number): [number, number] {
    return versCase(...this.cam.monde(sx, sy));
  }
  // ------------------------------------------------------------ terrain vivant
  private majSols() {
    const c = this.c,
      s = this.sols;
    for (let i = 0; i < N * N; i++) {
      s[i * 2] = c.verdure[i]! * 255;
      s[i * 2 + 1] = c.humide[i]! * 255;
    }
    for (const b of c.bats)
      if (b.t !== 'champ')
        for (let j = 0, n = DEFS[b.t].n; j < n; j++) for (let i = 0; i < n; i++) s[cle(b.x + i, b.y + j) * 2 + 1] = 0;
    this.p.envoieSols(s);
  }
  private majCanaux(dt: number) {
    const c = this.c,
      s = c.canaux.size + ':' + c.mouille.size;
    let bouge = s !== this.canS;
    for (const [k, d] of c.mouille) {
      const v = this.plein.get(k) ?? 0;
      if (v >= 1) continue;
      // une case se remplit quand celle d'avant est presque pleine
      const x = k % N,
        y = (k - x) / N,
        av =
          d === 1 ||
          [k + 1, k - 1, k + N, k - N].some((q) => (c.mouille.get(q) ?? 99) < d && (this.plein.get(q) ?? 0) > 0.75);
      if (!av) continue;
      this.plein.set(k, Math.min(1, v + dt * 6));
      bouge = true;
      if (v === 0)
        this.poudre.gerbe('goutte', px(x + 0.5, y + 0.5), py(x + 0.5, y + 0.5), 3, [[0.65, 0.93, 1]], {
          v: 40,
          h: 120,
          z: 0,
          s: 0.24,
          d: 0.5,
        });
    }
    for (const k of [...this.plein.keys()])
      if (!c.mouille.has(k)) {
        this.plein.delete(k);
        bouge = true;
      }
    if (!bouge) return;
    this.canS = s;
    const D = this.sdf,
      M = N * FIN,
      seg: [number, number, number, number][] = [];
    D.fill(0);
    for (const k of c.canaux) {
      const x = k % N,
        y = (k - x) / N,
        // les bords par où l'eau entre et sort ; vers le fleuve, le canal va jusqu'à l'eau
        b: [number, number][] = [];
      for (const [i, j] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const) {
        const riv = zone(x + i, y + j) === 5;
        if (riv) seg.push([x + 0.5 + i * 0.5, y + 0.5 + j * 0.5, x + 0.5 + i * 1.6, y + 0.5 + j * 1.6]);
        if (riv || c.canaux.has(cle(x + i, y + j))) b.push([x + 0.5 + i * 0.5, y + 0.5 + j * 0.5]);
      }
      // deux bords : le canal coupe le coin, et une suite de cases en escalier devient une ligne
      if (b.length === 2) seg.push([b[0]![0], b[0]![1], b[1]![0], b[1]![1]]);
      else {
        seg.push([x + 0.5, y + 0.5, x + 0.5, y + 0.5]);
        for (const [u, v] of b) seg.push([x + 0.5, y + 0.5, u, v]);
      }
    }
    for (const [x0, y0, x1, y1] of seg) {
      const a = Math.max(0, Math.floor((Math.min(x0, x1) - 1.3) * FIN)),
        b = Math.min(M - 1, Math.ceil((Math.max(x0, x1) + 1.3) * FIN)),
        e = Math.max(0, Math.floor((Math.min(y0, y1) - 1.3) * FIN)),
        f = Math.min(M - 1, Math.ceil((Math.max(y0, y1) + 1.3) * FIN)),
        dx = x1 - x0,
        dy = y1 - y0,
        l = dx * dx + dy * dy || 1;
      for (let j = e; j <= f; j++)
        for (let i = a; i <= b; i++) {
          const X = (i + 0.5) / FIN - x0,
            Y = (j + 0.5) / FIN - y0,
            t = Math.min(1, Math.max(0, (X * dx + Y * dy) / l)),
            d = Math.hypot(X - t * dx, Y - t * dy) - 0.29,
            v = Math.round((0.5 - Math.max(-1, Math.min(1, d)) * 0.5) * 255),
            q = (j * M + i) * 2;
          if (v > D[q]!) D[q] = v;
        }
    }
    // l'eau : pleine ou pas, étalée autour de la case
    for (const [k, v] of this.plein) {
      const x = k % N,
        y = (k - x) / N,
        m = c.mouille.get(k) === 1 ? FIN * 2 : 2;
      for (let j = -m; j < FIN + m; j++)
        for (let i = -m; i < FIN + m; i++) {
          const X = x * FIN + i,
            Y = y * FIN + j;
          if (X < 0 || Y < 0 || X >= M || Y >= M) continue;
          const q = (Y * M + X) * 2 + 1,
            bord = m === 2 && (i < 0 || j < 0 || i >= FIN || j >= FIN);
          D[q] = Math.max(D[q]!, v * (bord ? 150 : 255));
        }
    }
    this.p.envoieCanaux(D);
  }
  // ------------------------------------------------------------ une image
  avance(dt: number) {
    this.t += dt;
    const c = this.c;
    for (const v of this.vues.values()) {
      v.saut = Math.max(0, v.saut - dt * 2.6);
      v.flash = Math.max(0, v.flash - dt * 2.2);
    }
    if ((this.solsT -= dt) <= 0) {
      this.solsT = c.saison < 2 ? 0.1 : 0.5;
      this.majSols();
    }
    this.majCanaux(dt);
    this.poudre.avance(dt);
    const crue = c.saison === 0 ? Math.min(1, c.t / 6) : c.saison === 1 ? Math.max(0, 1 - c.t / 9) : 0;
    this.limon += (crue - this.limon) * Math.min(1, dt * 1.5);
    const j = JOUR[c.saison]!,
      k = Math.min(1, dt * 0.8);
    this.jour = melange(this.jour, j, k);
    // le navire
    const n = c.navire;
    for (const b of this.bateaux) b.u += b.v * dt;
    for (const b of this.betes) {
      b.t += dt;
      b.u += b.v * dt * (b.m ? -1 : 1);
      if (Math.abs(b.u) > 16) b.m = b.u > 0;
    }
    void n;
  }
  private met(o: Img | undefined, x: number, y: number, k: number, q?: Pose, z?: number) {
    this.p.objets.met(o, px(x, y), py(x, y, z ?? pose(x, y)), k, q);
  }
  private bat(b: Bat) {
    const d = DEFS[b.t],
      I = this.p.img,
      m = d.n / 2,
      x = b.x + m,
      y = b.y + m,
      k = x + y,
      v = this.vue(b),
      t = this.t,
      X = px(x, y),
      Y = py(x, y);
    // rebond quand on touche, quand c'est fini
    const s = v.saut,
      sx = 1 + Math.sin(s * 9.5) * 0.07 * s,
      sy = 1 - Math.sin(s * 9.5) * 0.09 * s,
      eau = b.eau ? 0.72 : 1,
      fl = v.flash * 0.7 + (this.choisi === b.id ? 0.1 + 0.08 * Math.sin(t * 5) : 0);
    if (b.t === 'champ') {
      this.champ(b, fl);
      return;
    }
    if (b.t === 'pyramide') {
      // rien tant que la base n'est pas tracée
      if (b.e)
        this.p.objets.met(I['pyr' + (b.e - 1)], X, Y, b.e > 1 ? k : k - 8, {
          sx: 1 + (sx - 1) * 0.3,
          sy: 1 + (sy - 1) * 0.3,
          flash: fl,
        });
      return;
    }
    if (d.decor) {
      const nom =
          b.t === 'palmier' ? 'palmier1' : b.t === 'acacia' ? 'acacia' : b.t === 'fleurs' ? 'fleurs2' : 'bassin',
        ne = Math.min(1, (t - v.ne) / 0.45),
        g = v.ne > 0 ? 1 + 2.2 * (ne - 1) ** 3 + 1.2 * (ne - 1) ** 2 : 1;
      this.p.objets.met(I[nom], X, Y, k, { sx: sx * g, sy: sy * g, vent: VENT[nom] ?? 0, flash: fl });
      return;
    }
    const nom = I[b.t + b.n] ? b.t + b.n : I[b.t + '1'] ? b.t + '1' : 'maison1';
    if (b.c > 0) {
      // le bâtiment sort de terre derrière son échafaudage
      const total = d.s + (b.n > 1 ? 1 : 0),
        f = 1 - b.c / total,
        p = Math.max(0, (f - 0.22) / 0.78),
        ec = I[d.n === 2 ? 'chantier2' : 'chantier3'],
        e = d.n === 4 ? 1.3 : 1;
      if (b.n > 1) this.p.objets.met(I[I[b.t + (b.n - 1)] ? b.t + (b.n - 1) : b.t + '1'], X, Y, k - 0.02, {});
      if (p > 0) this.p.objets.met(I[nom], X, Y, k, { part: p });
      this.p.objets.met(ec, X, Y, k + 0.01, { sx: e, sy: e, a: f > 0.92 ? (1 - f) / 0.08 : 1 });
      const h = 118 + d.n * 26;
      this.p.dessus.met(I.barre, X, Y - h, 0, {});
      this.p.dessus.met(I.jauge, X - 60, Y - h, 0, { sx: Math.max(0.05, f) });
      return;
    }
    const vide = this.c.vide(b);
    this.p.objets.met(I[nom], X, Y, k, {
      sx,
      sy,
      flash: fl,
      r: eau * (vide ? 0.86 : 1),
      v: (b.eau ? 0.8 : 1) * (vide ? 0.85 : 1),
      b: (b.eau ? 0.95 : 1) * (vide ? 0.92 : 1),
    });
    if (b.t === 'port') this.quai(b, x, y, k);
    // la fumée des fours
    if (
      !vide &&
      !b.eau &&
      (b.t === 'potier' || b.t === 'boulangerie') &&
      ((t * 60) | 0) % 26 === b.id % 26 &&
      this.p.images % 2
    )
      this.poudre.met({
        nom: 'fumee',
        x: X - 52,
        y: Y - 10,
        z: 118,
        vx: 6,
        vz: 34,
        s0: 0.16,
        s1: 0.55,
        c: [0.93, 0.88, 0.86],
        a: 0.55,
        d: 2.4,
        vr: 0.5,
      });
  }
  private champ(b: Bat, fl: number) {
    const I = this.p.img,
      x = b.x + 1.5,
      y = b.y + 1.5,
      X = px(x, y),
      Y = py(x, y, 0),
      k = b.k!,
      v = this.vue(b),
      f = b.c > 0 ? 1 - b.c / DEFS.champ.s : 1,
      secs = k.filter((q) => q === SEC).length;
    this.p.sous.met(I.champ_sec, X, Y, 0, { a: Math.min(1, f * 1.4), flash: fl });
    if (secs < 9) this.p.sous.met(I.champ_noir, X, Y, 0, { a: ((9 - secs) / 9) * Math.min(1, f * 1.4), flash: fl });
    const s = v.saut;
    for (let i = 0; i < 9; i++) {
      const e = k[i]!;
      if (e < SEME) continue;
      const cx = b.x + (i % 3) + 0.5,
        cy = b.y + ((i / 3) | 0) + 0.5,
        g = b.g![i]!,
        nom = e === SEME ? 'ble_pousse' : e === VERT ? 'ble_vert' : e === MUR ? 'ble_or' : 'ble_chaume',
        h = e === SEME ? 0.35 + (g / 0.42) * 0.65 : e === VERT ? 0.72 + ((g - 0.42) / 0.58) * 0.28 : 1,
        o = Math.sin(s * 9 + i) * 0.1 * s;
      this.met(
        I[nom],
        cx,
        cy,
        cx + cy,
        {
          sx: 1 + o * 0.5,
          sy: h + o,
          vent: e === CHAUME ? 0 : e === SEME ? 0.6 : 1.3,
          flash: e === MUR ? 0.07 + 0.07 * Math.sin(this.t * 3 + i * 1.3) + fl : fl,
        },
        0,
      );
    }
  }
  private quai(b: Bat, x: number, y: number, k: number) {
    const n = this.c.navire,
      I = this.p.img,
      u = x - y,
      // le navire se range devant le quai, puis suit le fil du fleuve
      a =
        n.e === 'quai' ? 0 : n.e === 'part' ? (n.t / 6) ** 2 : n.e === 'byblos' ? 1 : 1 - (1 - (1 - n.t / 6) ** 2) * 1,
      loin = n.e === 'revient' ? (1 - n.t / 6) ** 2 : a;
    if (n.e === 'byblos') return;
    const U = u + 24 * loin,
      V = x + y + 4.9 + loin * 1.2,
      bx = (U + V) / 2,
      by = (V - U) / 2,
      im =
        I[n.e === 'revient' || (n.e === 'quai' && this.dernier > this.t - 5) ? 'bateau_cedre' : 'bateau_jarres'] ??
        I.bateau_cedre;
    this.p.objets.met(im, px(bx, by), py(bx, by, 0) + Math.sin(this.t * 1.7) * 3, k + 5, {
      m: n.e === 'revient',
      tourne: Math.sin(this.t * 1.3) * 0.012,
    });
  }
  private bete(q: Bete) {
    const I = this.p.img,
      t = this.t,
      eau = altitude(q.x, q.y) < this.c.eau || this.c.canaux.has(cle(q.x | 0, q.y | 0)),
      bouge = q.but.length > 0,
      dx = bouge ? q.but[0]![0] - q.but[0]![1] - (q.x - q.y) : 0,
      nom = q.k === 'hippo' ? 'hippo' : 'crocodile',
      gueule = q.coup > 0.4 || (!bouge && Math.sin(t * (q.k === 'hippo' ? 5 : 1.6)) > 0.2),
      s = 1.05 + q.coup * 0.12,
      saut = q.coup * 20 + (bouge ? Math.abs(Math.sin(t * 9)) * 5 : 0);
    this.met(
      I[nom + (gueule ? 2 : 1)],
      q.x,
      q.y,
      // dans un champ, les épis de devant le cacheraient
      q.x +
        q.y +
        (this.c.bats.some((b) => b.k && q.x > b.x - 0.5 && q.x < b.x + 3.5 && q.y > b.y - 0.5 && q.y < b.y + 3.5)
          ? 2.6
          : 0.3),
      {
        m: dx < -0.2,
        sx: s,
        sy: s * (1 - q.coup * 0.1),
        flash: q.coup * 0.5,
        tourne: bouge ? Math.sin(t * 9) * 0.04 : 0,
      },
      (saut - (eau ? 12 : 0)) / 75.9,
    );
    if (eau && this.p.images % 16 === 0) this.poudre.anneau(px(q.x, q.y), py(q.x, q.y, 0), 0.9, [0.9, 1, 1], 0.8);
  }
  /** Quand le dernier navire est rentré : il garde sa cargaison à bord un instant. */
  dernier = -99;
  private etre(e: Etre) {
    const I = this.p.img,
      z = pose(e.x, e.y),
      X = px(e.x, e.y),
      Y = py(e.x, e.y, z),
      saut = Math.abs(Math.sin(e.saut * 6.28)) * 22 * e.saut,
      b = e.dedans ? this.c.bats.find((q) => q.id === e.dedans) : undefined,
      k = b ? Math.max(e.x + e.y, b.x + b.y + DEFS[b.t].n + 0.05 + (e.x + e.y) * 0.001) : e.x + e.y,
      bouge = e.route.length > 0,
      repos = e.geste === 'repos';
    let g = repos ? 'marche' : e.geste,
      d = e.d,
      im: Img | undefined;
    const nom = e.q + '_' + g;
    im = I[`${nom}_${DIRS[d]}`];
    if (!im) {
      // ce geste n'existe que dans certaines directions : la plus proche
      const l = [0, 2, 1, 4, 6, 7].find(
        (q) => I[`${nom}_${DIRS[q]}`] && (q === 0 || q === 2 ? d < 4 || d === 7 : true),
      );
      if (l !== undefined) {
        d = l;
        im = I[`${nom}_${DIRS[d]}`];
      }
    }
    if (!im) {
      g = 'marche';
      im = I[`${e.q}_marche_${DIRS[e.d]}`];
      d = e.d;
    }
    const vit = bouge ? 10.5 * e.vite : g === 'marche' ? 0 : g === 'joie' ? 11 : 7.5,
      i = repos || (g === 'marche' && !bouge) ? 0 : Math.floor(e.t * vit) % 8,
      resp = repos ? 1 + Math.sin(e.t * 2.4) * 0.012 : 1,
      nage = e.trempe > 0.5;
    this.p.objets.met(I.ombre, X, Y, k - 0.001, { sx: 0.42, sy: 0.42, a: nage ? 0 : 0.9 });
    this.p.objets.met(im, X, Y - saut + (nage ? 12 : 0), k, { i, m: MIR[d], sy: resp * 1.2, sx: (2 - resp) * 1.2 });
    if (nage && this.p.images % 14 === e.id % 14) this.poudre.anneau(X, Y + 4, 0.5, [0.9, 1, 1], 0.6);
  }
  dessine() {
    const c = this.c,
      I = this.p.img,
      p = this.p,
      t = this.t,
      cam = this.cam,
      // ce qui se voit, avec une marge pour les choses hautes
      a = cam.w / 2 / cam.z + 90,
      h = cam.h / 2 / cam.z,
      vu = (x: number, y: number, m = 0) => {
        const X = px(x, y) - cam.x,
          Y = (x + y) * 48 - cam.y;
        return Math.abs(X) < a + m && Y > -h - 80 - m && Y < h + 330 + m;
      };
    this.bulles = [];
    for (const q of c.arbres) {
      if (!vu(q.x, q.y)) continue;
      const nom = ARBRES[q.k]!;
      this.met(I[nom], q.x, q.y, q.x + q.y, { sx: q.s, sy: q.s, vent: VENT[nom] ?? 0, m: (q.x * 7 + q.y * 3) % 2 > 1 });
    }
    const f = this.fantome;
    for (const b of c.bats) {
      const n = DEFS[b.t].n;
      if ((f && f.id === b.id) || !vu(b.x + n / 2, b.y + n / 2, n * 72)) continue;
      this.bat(b);
    }
    for (const e of this.f.l) if (vu(e.x, e.y)) this.etre(e);
    for (const b of this.betes) {
      const v = rive(b.u) + b.e,
        x = (b.u + v) / 2,
        y = (v - b.u) / 2;
      this.met(I[b.nom], x, y + 0, x + y, { m: b.m }, Math.sin(b.t * 2.2) * 0.02 - 0.02);
    }
    for (const q of c.betes) this.bete(q);
    for (const b of this.bateaux) {
      const v = rive(0) + b.d,
        x = (b.u + v) / 2,
        y = (v - b.u) / 2;
      this.met(
        I[b.nom],
        x,
        y,
        x + y,
        { m: b.m, tourne: Math.sin(t * 1.3 + b.d) * 0.012 },
        Math.sin(t * 1.7 + b.d) * 0.03,
      );
    }
    if (this.outil) this.grille();
    if (f) this.esquisse(f);
    if (this.cible) {
      const q = this.cible,
        s = 1 + 0.12 * Math.sin(t * 5);
      for (let j = 0; j < q.n; j++)
        for (let i = 0; i < q.n; i++)
          this.met(I.case, q.x + i + 0.5, q.y + j + 0.5, -1, {
            a: 0.55 + 0.25 * Math.sin(t * 5),
            r: 1,
            v: 0.86,
            b: 0.3,
          });
      if (!f)
        p.dessus.met(
          I.fleche,
          px(q.x + q.n / 2, q.y + q.n / 2),
          py(q.x + q.n / 2, q.y + q.n / 2) - 30 - Math.abs(Math.sin(t * 4)) * 26,
          0,
          { sx: s * 0.9, sy: s * 0.9 },
        );
    }
    this.poudre.dessine(p);
    this.lesBulles(vu);
    p.peint(cam, t, c.eau, this.limon, this.jour);
  }
  private grille() {
    // les cases d'où l'eau peut partir
    const c = this.c,
      a = 0.42 + 0.22 * Math.sin(this.t * 4.5);
    for (let y = 20; y < N; y++)
      for (let x = 20; x < N; x++) {
        if (ALT[cle(x, y)]! > 1.45 || !c.creusable(x, y)) continue;
        this.met(this.p.img.case, x + 0.5, y + 0.5, -1, { a, r: 0.45, v: 0.9, b: 1, sx: 0.94, sy: 0.94 });
      }
  }
  private esquisse(f: Fantome) {
    const d = DEFS[f.t],
      I = this.p.img,
      m = d.n / 2,
      col = f.ok ? (f.bas ? [1, 0.75, 0.25] : [0.55, 1, 0.45]) : [1, 0.35, 0.3];
    for (let j = 0; j < d.n; j++)
      for (let i = 0; i < d.n; i++)
        this.met(I.case, f.x + i + 0.5, f.y + j + 0.5, -1, { r: col[0], v: col[1], b: col[2], a: 0.95 });
    const nom =
        f.t === 'champ'
          ? 'champ_noir'
          : f.t === 'palmier'
            ? 'palmier1'
            : f.t === 'fleurs'
              ? 'fleurs2'
              : f.t === 'lotus'
                ? 'bassin'
                : f.t === 'pyramide'
                  ? 'pyr0'
                  : f.t === 'acacia'
                    ? 'acacia'
                    : f.t + f.n,
      x = f.x + m,
      y = f.y + m,
      h = 10 + 5 * Math.sin(this.t * 5);
    this.p.dessus.met(I[nom] ?? I[f.t + '1'], px(x, y) + f.dx, py(x, y) + f.dy - h, 0, {
      a: 0.92,
      r: f.ok ? 1 : 1,
      v: f.ok ? 1 : 0.62,
      b: f.ok ? 1 : 0.58,
      flash: f.ok ? 0.12 : 0,
    });
  }
  private lesBulles(vu: (x: number, y: number, m?: number) => boolean) {
    const c = this.c,
      I = this.p.img,
      t = this.t,
      // les bulles gardent la même taille à l'écran, à peu près
      s0 = Math.min(1.25, Math.max(0.55, 0.3 / this.cam.z)) * 0.98,
      bulle = (
        nom: string,
        x: number,
        y: number,
        h: number,
        o: { b?: Bat; e?: Etre; q?: Bete; quoi: string; s?: number },
      ) => {
        const b = Math.sin(t * 3 + x * 1.7) * 4,
          X = px(x, y),
          Y = py(x, y) - h + b,
          s = s0 * (o.s ?? 1) * (1 + 0.03 * Math.sin(t * 3 + x));
        this.p.dessus.met(I[nom], X, Y, 0, { sx: s, sy: s });
        const [sx, sy] = this.cam.ecran(X, Y - 98 * s);
        this.bulles.push({ x: sx, y: sy, r: Math.max(24, 72 * s * this.cam.z), b: o.b, e: o.e, q: o.q, quoi: o.quoi });
      };
    let fleches = 0;
    for (const b of c.bats) {
      const d = DEFS[b.t],
        x = b.x + d.n / 2,
        y = b.y + d.n / 2;
      if (!vu(x, y, 60) || b.c > 0 || (this.fantome && this.fantome.id === b.id)) continue;
      const h = (TETE[b.t] ?? 60) + 16;
      if (b.eau) bulle('b_eau', x, y, h, { b, quoi: 'eau' });
      else if (d.fait && b.stock >= Math.ceil(d.fait.max[b.n - 1]! / 3))
        bulle('b_' + d.fait.r, x, y, h, { b, quoi: 'ramasse', s: b.stock >= d.fait.max[b.n - 1]! ? 1.12 : 0.94 });
      else if (c.vide(b)) bulle('b_bras', x, y, h, { b, quoi: 'bras', s: 0.86 });
      else if (this.grandir && !this.outil && !this.fantome && fleches < 3 && c.montable(b)) {
        fleches++;
        bulle('b_monte', x, y, h - 14, { b, quoi: 'monte', s: 0.6 });
      }
    }
    for (const e of this.f.l)
      if (e.bulle && vu(e.x, e.y))
        bulle(e.bulle, e.x, e.y, 88, { e, quoi: 'etre', s: e.attend ? 1 + 0.08 * Math.sin(t * 7) : 0.62 });
    for (const q of c.betes)
      if (q.e !== 'fuit') bulle('b_alerte', q.x, q.y, 96, { q, quoi: 'bete', s: 0.95 + 0.07 * Math.sin(t * 8) });
    for (const g of this.signes) bulle(g.nom, g.x, g.y, g.z, { quoi: g.id, s: 1.25 + 0.06 * Math.sin(t * 5) });
  }
  /** Le bâtiment réagit au doigt. */
  secoue(b: Bat, flash = 0.5) {
    const v = this.vue(b);
    v.saut = 1;
    v.flash = Math.max(v.flash, flash);
  }
  centre(b: Bat): [number, number] {
    const m = DEFS[b.t].n / 2;
    return [px(b.x + m, b.y + m), py(b.x + m, b.y + m)];
  }
}
