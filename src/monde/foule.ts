/* Les habitants : ils marchent, travaillent, portent, se reposent, fuient l'eau. Leur nombre vient de la cité ; leurs gestes la racontent. */
import { altitude, CHAUSSEE, FALAISE, FLEUVE, HORS, N, zone } from './carte.ts';
import { cle, MUR, NOIR, ORDRE, type Bat, type Cite } from './cite.ts';
import { DEFS, type Type } from './batiments.ts';

export type Qui = 'paysan' | 'paysanne' | 'macon' | 'scribe' | 'enfant' | 'marchand';
export type Etre = {
  id: number;
  q: Qui;
  x: number;
  y: number;
  /** Direction au sol, huitièmes de tour : 0 vers le bas-droite, 1 le bas, 2 le bas-gauche… */
  d: number;
  geste: string;
  t: number;
  /** Trajet qui reste. */
  route: [number, number][];
  vite: number;
  /** Bâtiment où il travaille. */
  b: number;
  /** Ce qu'il fera en arrivant : geste, durée, direction. */
  apres: { g: string; s: number; d?: number } | null;
  reste: number;
  etape: number;
  charge: string;
  saut: number;
  bulle: string;
  tb: number;
  /** Attend qu'on le touche. */
  attend: boolean;
  /** Dans un bâtiment : passe devant lui à l'écran. */
  dedans: number;
  trempe: number;
  fuit: boolean;
  parti?: boolean;
};
type Poste = { x: number; y: number; g: string; d: number };
/** Où l'on travaille, en cases depuis le coin du fond de l'empreinte. */
const POSTES: Partial<Record<Type, { q: Qui; p: Poste[]; porte?: string }>> = {
  briqueterie: {
    q: 'macon',
    p: [
      { x: 2.05, y: 2.5, g: 'frappe', d: 0 },
      { x: 2.62, y: 1.5, g: 'frappe', d: 2 },
      { x: 1.2, y: 2.72, g: 'frappe', d: 0 },
    ],
    porte: 'briques',
  },
  grenier: { q: 'paysanne', p: [{ x: 2.6, y: 2.2, g: 'joie', d: 1 }], porte: 'panier' },
  potier: {
    q: 'paysanne',
    p: [
      { x: 2.35, y: 2.4, g: 'petrit', d: 2 },
      { x: 1.5, y: 2.7, g: 'petrit', d: 0 },
      { x: 2.7, y: 1.4, g: 'petrit', d: 2 },
    ],
    porte: 'jarre',
  },
  boulangerie: {
    q: 'paysanne',
    p: [
      { x: 1.8, y: 2.35, g: 'petrit', d: 0 },
      { x: 2.6, y: 1.9, g: 'petrit', d: 2 },
    ],
    porte: 'panier',
  },
  port: {
    q: 'macon',
    p: [
      { x: 1.9, y: 2.3, g: 'briques', d: 1 },
      { x: 2.4, y: 1.4, g: 'briques', d: 1 },
    ],
    porte: 'briques',
  },
  carriere: {
    q: 'macon',
    p: [
      { x: 1.55, y: 2.9, g: 'frappe', d: 6 },
      { x: 2.7, y: 1.9, g: 'frappe', d: 6 },
      { x: 3.4, y: 2.6, g: 'frappe', d: 2 },
      { x: 2.2, y: 3.5, g: 'frappe', d: 0 },
    ],
  },
  scribes: {
    q: 'scribe',
    p: [
      { x: 1.55, y: 2.68, g: 'ecrit', d: 0 },
      { x: 2.7, y: 2.2, g: 'ecrit', d: 2 },
    ],
  },
};
const LIBRES: Qui[] = ['paysanne', 'enfant', 'paysan', 'paysanne', 'enfant', 'paysan'];
export const MAX_VUS = 30;
const VIT = 1.15;

export class Foule {
  l: Etre[] = [];
  private nid = 1;
  private bouche = new Uint8Array(N * N);
  private signature = '';
  /** Le jeu demande que des paysans restent dans la plaine jusqu'à ce qu'on les appelle. */
  veille = false;
  private c: Cite;
  private r: () => number;
  constructor(c: Cite, r = Math.random) {
    this.c = c;
    this.r = r;
  }

  private carte() {
    const b = this.bouche;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const z = zone(x, y);
        b[cle(x, y)] = z === HORS || z === FALAISE || z === FLEUVE ? 1 : 0;
      }
    for (const q of this.c.bats) {
      const d = DEFS[q.t];
      if (q.t === 'champ' || (d.decor && d.n === 1) || (q.t === 'pyramide' && (q.e ?? 0) < 2)) continue;
      for (let j = 0; j < d.n; j++) for (let i = 0; i < d.n; i++) b[cle(q.x + i, q.y + j)] = 1;
    }
  }
  passe(x: number, y: number) {
    x |= 0;
    y |= 0;
    return (
      x >= 0 && y >= 0 && x < N && y < N && !this.bouche[cle(x, y)] && altitude(x + 0.5, y + 0.5) > this.c.eau + 0.02
    );
  }
  /** Plus court chemin sur la grille, puis coins arrondis. */
  chemin(x0: number, y0: number, x1: number, y1: number): [number, number][] | null {
    const s = cle(x0 | 0, y0 | 0);
    let bx = x1 | 0,
      by = y1 | 0,
      fin: [number, number] | null = null;
    if (!this.passe(bx, by)) {
      // le poste est dans un bâtiment : on vise la case libre la plus proche
      let m = 99;
      for (let j = -3; j <= 3; j++)
        for (let i = -3; i <= 3; i++)
          if (this.passe(bx + i, by + j)) {
            const d = Math.hypot(bx + i + 0.5 - x1, by + j + 0.5 - y1);
            if (d < m) {
              m = d;
              fin = [bx + i, by + j];
            }
          }
      if (!fin) return null;
      [bx, by] = fin;
    }
    const but = cle(bx, by);
    if (s === but) return [[x1, y1]];
    const g = new Float32Array(N * N).fill(1e9),
      de = new Int32Array(N * N).fill(-1),
      tas: [number, number][] = [[0, s]];
    g[s] = 0;
    let n = 0;
    while (tas.length && n++ < 2600) {
      // petit tas binaire
      const [, i] = tas[0]!,
        q = tas.pop()!;
      if (tas.length) {
        let k = 0;
        for (;;) {
          let f = k * 2 + 1;
          if (f >= tas.length) break;
          if (f + 1 < tas.length && tas[f + 1]![0] < tas[f]![0]) f++;
          if (tas[f]![0] >= q[0]) break;
          tas[k] = tas[f]!;
          k = f;
        }
        tas[k] = q;
      }
      if (i === but) break;
      const x = i % N,
        y = (i - x) / N;
      for (let a = 0; a < 8; a++) {
        const dx = DX[a]!,
          dy = DY[a]!,
          u = x + dx,
          v = y + dy;
        if (!this.passe(u, v) || (dx && dy && (!this.passe(u, y) || !this.passe(x, v)))) continue;
        const j = cle(u, v),
          w = g[i]! + (dx && dy ? 1.414 : 1) * (this.c.canaux.has(j) ? 2.4 : this.c.en(u, v)?.t === 'champ' ? 1.5 : 1);
        if (w >= g[j]!) continue;
        g[j] = w;
        de[j] = i;
        const p = w + Math.hypot(u - bx, v - by);
        let k = tas.push([p, j]) - 1;
        while (k > 0) {
          const h = (k - 1) >> 1;
          if (tas[h]![0] <= p) break;
          tas[k] = tas[h]!;
          k = h;
        }
        tas[k] = [p, j];
      }
    }
    if (de[but] < 0) return null;
    const pts: [number, number][] = [];
    for (let i = but; i !== s && i >= 0; i = de[i]!) pts.unshift([(i % N) + 0.5, Math.floor(i / N) + 0.5]);
    // on coupe les détours inutiles
    const o: [number, number][] = [];
    let a: [number, number] = [x0, y0],
      k = 0;
    while (k < pts.length) {
      let m = k;
      for (let j = Math.min(pts.length - 1, k + 9); j > k; j--)
        if (this.voit(a, pts[j]!)) {
          m = j;
          break;
        }
      o.push((a = pts[m]!));
      k = m + 1;
    }
    if (!fin && o.length) o[o.length - 1] = [x1, y1];
    else o.push([x1, y1]);
    return o;
  }
  private voit(a: [number, number], b: [number, number]) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 4);
    for (let i = 1; i < n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n,
        y = a[1] + ((b[1] - a[1]) * i) / n;
      for (const [u, v] of [
        [0.2, 0],
        [-0.2, 0],
        [0, 0.2],
        [0, -0.2],
      ] as const)
        if (!this.passe(x + u, y + v) || this.c.canaux.has(cle((x + u) | 0, (y + v) | 0))) return false;
    }
    return true;
  }
  va(e: Etre, x: number, y: number, apres: Etre['apres'] = null, vite = 1) {
    const r = this.chemin(e.x, e.y, x, y);
    if (!r) return false;
    e.route = r;
    e.apres = apres;
    e.vite = vite;
    e.dedans = 0;
    e.geste = e.charge || 'marche';
    return true;
  }
  ne(q: Qui, x: number, y: number): Etre {
    const e: Etre = {
      id: this.nid++,
      q,
      x,
      y,
      d: (this.r() * 8) | 0,
      geste: 'repos',
      t: this.r() * 9,
      route: [],
      vite: 1,
      b: 0,
      apres: null,
      reste: this.r() * 2,
      etape: 0,
      charge: '',
      saut: 0,
      bulle: '',
      tb: 0,
      attend: false,
      dedans: 0,
      trempe: 0,
      fuit: false,
    };
    this.l.push(e);
    return e;
  }
  /** Ceux d'une nouvelle maison arrivent à pied, par le bord du territoire. */
  famille(b: Bat, n: number) {
    const g = b.x - b.y < 0 ? -1 : 1;
    for (let i = 0; i < Math.min(n, 6) && this.l.length < MAX_VUS; i++) {
      const u = g * (15.6 - i * 0.5),
        v = 60 + (i % 3) * 0.9,
        x = (u + v) / 2,
        y = (v - u) / 2;
      if (!this.passe(x, y)) continue;
      const q = (['paysan', 'paysanne', 'enfant', 'enfant', 'paysanne', 'paysan'] as const)[i % 6]!,
        e = this.ne(q, x, y);
      e.charge = q === 'paysanne' ? 'panier' : '';
      this.va(e, b.x + 2.3 + this.r() * 0.6, b.y + 2.3 + this.r() * 0.6, { g: 'joie', s: 2.2, d: 1 }, 1.35);
      e.reste = 0;
    }
  }
  /** Fait correspondre les gens visibles aux métiers. */
  private range() {
    const c = this.c,
      s = c.bats.map((b) => b.id + (c.marche(b) ? '+' : '-') + b.n + (b.c > 0 ? 'c' : '')).join() + '|' + c.hab;
    if (s === this.signature) return;
    this.signature = s;
    this.carte();
    const postes: { b: Bat; q: Qui }[] = [];
    for (const b of c.bats) {
      const n = c.brasDe(b);
      if (!n || !c.marche(b)) continue;
      const q = b.t === 'champ' ? 'paysan' : (POSTES[b.t]?.q ?? 'macon');
      for (let i = 0; i < n; i++) postes.push({ b, q });
    }
    const libres = this.l.filter((e) => {
      const i = postes.findIndex((p) => p.b.id === e.b && p.q === e.q);
      if (i < 0) {
        if (e.b) {
          e.b = 0;
          e.reste = 0;
          e.charge = '';
        }
        return true;
      }
      postes.splice(i, 1);
      return false;
    });
    for (const p of postes) {
      let i = libres.findIndex((e) => e.q === p.q && !e.attend);
      if (i < 0) i = libres.findIndex((e) => !e.route.length && !e.attend && e.q !== 'enfant');
      if (i >= 0) {
        const e = libres.splice(i, 1)[0]!;
        e.q = p.q;
        e.b = p.b.id;
        e.reste = 0;
        e.charge = '';
      } else if (this.l.length < MAX_VUS && this.l.length < c.hab) {
        const m = this.maison(),
          e = this.ne(p.q, m[0], m[1]);
        e.b = p.b.id;
      }
    }
    while (this.l.length > Math.min(MAX_VUS, c.hab + c.enRoute) && libres.length)
      this.l.splice(this.l.indexOf(libres.pop()!), 1);
    while (this.l.length < Math.min(MAX_VUS, c.hab)) {
      const m = this.maison();
      this.ne(LIBRES[this.l.length % LIBRES.length]!, m[0], m[1]);
    }
  }
  private maison(): [number, number] {
    const m = this.c.bats.filter((b) => b.t === 'maison'),
      b = m[(this.r() * m.length) | 0];
    for (let i = 0; b && i < 12; i++) {
      const x = b.x - 0.8 + this.r() * 3.8,
        y = b.y - 0.8 + this.r() * 3.8;
      if (this.passe(x, y)) return [x, y];
    }
    return [29.5, 31.5];
  }
  private hors(e: Etre) {
    return altitude(e.x, e.y) < this.c.eau + 0.035;
  }
  /** Tous accourent en sautant de joie. */
  fete(x: number, y: number, r = 9) {
    for (const e of this.l)
      if (Math.hypot(e.x - x, e.y - y) < r && !e.attend) {
        e.route = [];
        e.geste = 'joie';
        e.d = 1;
        e.dedans = 0;
        e.reste = 2.4 + this.r();
        e.bulle = this.r() < 0.4 ? 'b_coeur' : '';
        e.tb = 2;
      }
  }
  dit(e: Etre, b: string, s = 2) {
    e.bulle = b;
    e.tb = s;
  }
  avance(dt: number) {
    this.range();
    for (const e of [...this.l]) this.vit(e, dt);
  }
  private vit(e: Etre, dt: number) {
    const c = this.c;
    e.t += dt;
    e.saut = Math.max(0, e.saut - dt * 2.4);
    if (e.tb > 0 && (e.tb -= dt) <= 0 && !e.attend) e.bulle = '';
    // l'eau monte : on file vers la butte
    const mouille = this.hors(e);
    e.trempe = Math.max(0, Math.min(1, e.trempe + (altitude(e.x, e.y) < c.eau ? dt * 4 : -dt)));
    if (mouille && !e.fuit && (!e.attend || altitude(e.x, e.y) < c.eau - 0.03)) {
      e.attend = false;
      e.fuit = true;
      e.bulle = 'b_eau';
      e.tb = 2.5;
      e.charge = '';
      e.dedans = 0;
      e.route = this.versLaButte(e);
      e.vite = 1.9;
      e.geste = 'marche';
      e.apres = { g: 'repos', s: 2 };
    }
    if (e.attend) {
      e.geste = 'joie';
      e.d = 1;
      return;
    }
    if (e.route.length) {
      const [x, y] = e.route[0]!,
        dx = x - e.x,
        dy = y - e.y,
        n = Math.hypot(dx, dy),
        p = dt * VIT * e.vite * (e.q === 'enfant' ? 1.15 : e.charge ? 0.85 : 1) * (e.trempe > 0.5 ? 0.7 : 1);
      if (n > 0.02) e.d = (Math.round((Math.atan2(dy, dx) / Math.PI) * 4) + 8) % 8;
      if (n <= p) {
        e.x = x;
        e.y = y;
        e.route.shift();
        if (!e.route.length) {
          e.fuit = false;
          const a = e.apres;
          e.geste = a?.g ?? 'repos';
          e.reste = a?.s ?? 1;
          if (a?.d !== undefined) e.d = a.d;
          e.apres = null;
          if (e.parti) this.l.splice(this.l.indexOf(e), 1);
          const b = c.en(e.x, e.y);
          e.dedans = b && b.t !== 'champ' && !DEFS[b.t].decor ? b.id : 0;
        }
      } else {
        e.x += (dx / n) * p;
        e.y += (dy / n) * p;
      }
      return;
    }
    if ((e.reste -= dt) > 0) return;
    e.etape++;
    const b = e.b ? c.bats.find((q) => q.id === e.b) : undefined;
    if (b?.t === 'champ' && c.peur(b)) {
      // il court se mettre à l'abri, et montre le danger
      this.dit(e, 'b_alerte', 1.6);
      this.flane(e);
      e.vite = 1.9;
    } else if (b?.t === 'champ') this.laboure(e, b);
    else if (b) this.travaille(e, b);
    else this.flane(e);
  }
  private versLaButte(e: Etre): [number, number][] {
    // tout droit vers le haut : l'eau empêche de suivre les chemins
    let x = e.x,
      y = e.y;
    const o: [number, number][] = [];
    for (let i = 0; i < 40; i++) {
      x -= 0.5;
      y -= 0.5;
      if (this.bouche[cle(x | 0, y | 0)]) x += 1;
      if (i % 3 === 2) o.push([x, y]);
      if (altitude(x, y) > Math.max(c1(this.c), 0.98) && this.passe(x, y)) break;
    }
    o.push([x, y]);
    return o;
  }
  private laboure(e: Etre, b: Bat) {
    const c = this.c,
      m =
        c.saison === 2
          ? ORDRE.find((i) => b.k![i] === MUR)
          : c.saison === 1
            ? ORDRE.find((i) => b.k![i] === NOIR)
            : undefined;
    e.charge = '';
    if (c.saison === 0 && c.t > 0.5) {
      // l'eau est sur les champs : on attend au village
      if (altitude(b.x + 1.5, b.y + 1.5) < c.crue + 0.08) {
        this.flane(e);
        return;
      }
    }
    const i = m ?? (this.r() * 9) | 0,
      x = b.x + (i % 3) + 0.62,
      y = b.y + ((i / 3) | 0) + 0.62,
      g = m !== undefined && c.saison === 2 ? 'moisson' : 'houe';
    if (this.va(e, x, y, { g, s: m !== undefined ? 1.6 : 3 + this.r() * 3, d: this.r() < 0.5 ? 0 : 2 })) return;
    e.reste = 1.5;
    e.geste = 'repos';
  }
  private travaille(e: Etre, b: Bat) {
    const q = POSTES[b.t],
      n = this.l.filter((o) => o.b === b.id).indexOf(e);
    if (!q) {
      this.flane(e);
      return;
    }
    if (q.porte && e.etape % 4 === 3) {
      // un tour dehors avec ce qu'il a fait, puis retour
      const m = this.maison();
      e.charge = q.porte;
      if (this.va(e, m[0], m[1], { g: 'repos', s: 0.6 })) return;
    }
    e.charge = '';
    const p = q.p[(n + (e.etape >> 2)) % q.p.length]!,
      g = p.g === 'joie' ? 'repos' : p.g === 'briques' ? 'briques' : p.g;
    if (Math.hypot(b.x + p.x - e.x, b.y + p.y - e.y) < 0.1) {
      e.geste = g;
      e.d = p.d;
      e.reste = 3 + this.r() * 4;
      e.dedans = b.id;
      return;
    }
    if (!this.va(e, b.x + p.x, b.y + p.y, { g, s: 5 + this.r() * 5, d: p.d })) {
      e.reste = 2;
      e.geste = 'repos';
    }
  }
  private flane(e: Etre) {
    const c = this.c,
      r = this.r();
    e.charge = '';
    let x: number, y: number;
    const ombre = c.bats.filter((b) => b.t === 'palmier' || b.t === 'acacia' || b.t === 'lotus' || b.t === 'fleurs');
    if (e.q === 'paysanne' && r < 0.4 && c.saison > 0) {
      // chercher de l'eau au fleuve
      const u = e.x - e.y + (this.r() - 0.5) * 6,
        v = 78.6 - this.r() * 0.8;
      x = (u + v) / 2;
      y = (v - u) / 2;
      e.charge = 'jarre';
    } else if (ombre.length && r < 0.6) {
      const b = ombre[(this.r() * ombre.length) | 0]!;
      x = b.x + 0.5 + (this.r() - 0.3) * 1.4;
      y = b.y + 1.2;
    } else [x, y] = this.maison();
    if (!this.va(e, x, y, { g: 'repos', s: 1.5 + this.r() * 3, d: 1 }, e.q === 'enfant' ? 1.5 : 1)) {
      e.reste = 1 + this.r();
      e.geste = 'repos';
    }
  }
  /** Le plus proche d'un point de la grille. */
  pres(x: number, y: number, r = 0.8) {
    let m: Etre | null = null,
      d = r;
    for (const e of this.l) {
      const q = Math.hypot(e.x - x, e.y - y);
      if (q < d) {
        d = q;
        m = e;
      }
    }
    return m;
  }
  /** On l'appelle : il court à l'abri. */
  appelle(e: Etre) {
    if (!e.attend) return false;
    e.attend = false;
    e.saut = 1;
    e.bulle = 'b_coeur';
    e.tb = 1.6;
    const m = this.maison();
    if (!this.va(e, m[0], m[1], { g: 'joie', s: 2, d: 1 }, 2.1)) e.route = this.versLaButte(e);
    e.vite = 2.1;
    return true;
  }
}
const c1 = (c: Cite) => c.eau + 0.1,
  DX = [1, -1, 0, 0, 1, 1, -1, -1],
  DY = [0, 0, 1, -1, 1, -1, 1, -1];
void CHAUSSEE;
