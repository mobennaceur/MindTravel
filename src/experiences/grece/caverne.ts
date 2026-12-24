/* Grèce, philosophie : une ombre ne dit pas tout de la chose. Le joueur tourne un objet sculpté devant le feu ;
   selon l'angle, le mur montre une image, puis une autre. L'objet est taillé pour tenir plusieurs silhouettes à la fois. */
import { consigne, Experience, type G, type Pt } from '../../core/scene.ts';
import { clamp, smooth, wrapPi } from '../../core/math.ts';
import { ciel, colline, flamme, fond, grain, halo, passant } from '../../art/peinture.ts';
import { bruit, note, son } from '../../sound/audio.ts';
import { SILHOUETTES, type Forme } from './silhouettes.ts';

const N = 120,
  LX = 600;
type Rang = [number, number][];
/** Lignes pleines d'une silhouette : pour chaque hauteur, les intervalles remplis, entre −0,5 et 0,5. */
const rangs = new Map<string, Rang[]>();
function lis(f: Forme): Rang[] {
  let r = rangs.get(f);
  if (r) return r;
  const c = document.createElement('canvas');
  c.width = LX;
  c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.scale(LX, N);
  g.fillStyle = '#000';
  SILHOUETTES[f](g);
  const d = g.getImageData(0, 0, LX, N).data;
  r = [];
  for (let y = 0; y < N; y++) {
    const l: Rang = [];
    let a = -1;
    for (let x = 0; x <= LX; x++) {
      const on = x < LX && d[(y * LX + x) * 4 + 3]! > 110;
      if (on && a < 0) a = x;
      if (!on && a >= 0) {
        l.push([a / LX - 0.5, x / LX - 0.5]);
        a = -1;
      }
    }
    r.push(l);
  }
  // une ligne vide couperait l'objet : on reprend la voisine
  for (let y = 1; y < N; y++) if (!r[y]!.length) r[y] = r[y - 1]!;
  for (let y = N - 2; y >= 0; y--) if (!r[y]!.length) r[y] = r[y + 1]!;
  rangs.set(f, r);
  return r;
}
interface Objet {
  face: Forme;
  cote: Forme;
  x: number;
  rot: number;
  /** Vrai s'il a trouvé sa place : il ne bouge plus. */ ok: boolean;
}
interface But {
  forme: Forme;
  /** Angle attendu pour chaque objet. */ rot: number[];
}
const PLANS: { objets: [Forme, Forme, number, number][]; buts: But[] }[] = [
  { objets: [['oiseau', 'amphore', 0, 1.35]], buts: [{ forme: 'oiseau', rot: [0] }] },
  {
    objets: [['cheval', 'bateau', 0, 0.75]],
    buts: [
      { forme: 'cheval', rot: [0] },
      { forme: 'bateau', rot: [Math.PI / 2] },
    ],
  },
  {
    objets: [
      ['chouetteG', 'amphore', -0.25, 1.2],
      ['chouetteD', 'colonne', 0.25, -1],
    ],
    buts: [{ forme: 'chouette', rot: [0, 0] }],
  },
];
export class Caverne extends Experience {
  de = 3;
  objets: Objet[] = [];
  buts: But[] = [];
  but = 0;
  private pris: Objet | null = null;
  private px0 = 0;
  private tenu = 0;
  eclat = 0;
  jour = 0;
  private cran = 0;
  manche_(n: number) {
    const p = PLANS[n]!;
    this.objets = p.objets.map(([face, cote, x, rot]) => ({ face, cote, x, rot, ok: false }));
    this.buts = p.buts;
    this.but = 0;
    this.eclat = 0;
    this.jour = 0;
    consigne.value = n === 2 ? 'caverne_3' : 'caverne_1';
  }
  /** Écart angulaire de l'objet i avec le but en cours. L'ombre est la même après un demi-tour, mais en miroir. */
  ecart(i: number) {
    return wrapPi(this.buts[this.but]!.rot[i]! - this.objets[i]!.rot);
  }
  /** Place de l'objet dans la boîte. */
  place(i: number): Pt {
    return { x: this.objets.length > 1 ? (i ? 78 : -78) : 0, y: 158 };
  }
  override down(p: Pt) {
    const l = this.objets.filter((o) => !o.ok);
    this.pris = l.length < 2 ? (l[0] ?? null) : (this.objets[p.x < 0 ? 0 : 1] ?? null);
    this.px0 = p.x;
  }
  override move(p: Pt) {
    if (!this.pris || this.pris.ok) return;
    this.pris.rot = wrapPi(this.pris.rot + (p.x - this.px0) * 0.0115);
    this.px0 = p.x;
    const k = Math.floor(this.pris.rot * 9);
    if (k !== this.cran) son('cran');
    this.cran = k;
  }
  override up() {
    this.pris = null;
  }
  override update(dt: number) {
    bruit('feu', this.jour ? 0 : 0.12 + Math.sin(this.t * 13) * 0.03, 420);
    this.eclat = Math.max(0, this.eclat - dt * 0.7);
    this.objets.forEach((o, i) => {
      if (o.ok || this.pause) {
        if (!this.jour) o.rot += this.ecart(i) * (1 - Math.exp(-9 * dt));
        return;
      }
      // près du but, l'objet se cale de lui-même quand le doigt se lève
      const e = this.ecart(i);
      if (Math.abs(e) < 0.12 && o !== this.pris) o.rot += e * (1 - Math.exp(-9 * dt));
    });
    if (this.pause) return;
    const bon = this.objets.map((_, i) => Math.abs(this.ecart(i)) < 0.085);
    if (this.objets.length > 1)
      this.objets.forEach((o, i) => {
        if (!o.ok && bon[i] && o !== this.pris) {
          o.ok = true;
          note([64 + i * 3], 0.4);
        }
      });
    this.tenu = bon.every(Boolean) ? this.tenu + dt : 0;
    if (this.tenu > 0.45) {
      this.tenu = 0;
      this.eclat = 1;
      this.pris = null;
      note([64, 67, 71, 74], 0.5);
      if (this.but + 1 < this.buts.length) {
        this.but++;
        consigne.value = 'caverne_2';
      } else void this.gagne(2);
    }
  }
  /** Dehors : le feu pâlit, la chose apparaît en pleine lumière. */
  override async finale() {
    bruit('feu', 0, 400);
    await this.flow.tween(1.8, (k) => (this.jour = k));
    this.flow.every((dt) =>
      this.objets.forEach((o, i) => (o.rot = this.objets.length > 1 ? Math.sin(this.t * 0.6 + i) * 0.7 : o.rot + dt)),
    );
  }
  override montre() {
    const i = this.objets.findIndex((o, j) => !o.ok && Math.abs(this.ecart(j)) > 0.085);
    if (i < 0) return null;
    const c = this.place(i),
      d = clamp(this.ecart(i) / 0.0115, -120, 120),
      x = this.objets.length > 1 ? c.x : 0,
      a = this.objets.length > 1 ? clamp(d, -56, 56) : d;
    return {
      path: [
        { x: x - a / 2, y: c.y + 10 },
        { x: x + a / 2, y: c.y + 10 },
      ],
      s: 1.3,
    };
  }
  /** Ombre : pour chaque hauteur, les coins des blocs projetés sur le mur. */
  private ombre(g: G, o: Objet, cx: number, y0: number, L: number, H: number) {
    const F = lis(o.face),
      S = lis(o.cote),
      c = Math.cos(o.rot),
      s = Math.sin(o.rot),
      e = H / N,
      dl = this.objets.length > 1 ? 0.5 : 1;
    g.beginPath();
    for (let y = 0; y < N; y++)
      for (const [a, b] of F[y]!)
        for (const [p, q] of S[y]!) {
          const m = ((a + b) / 2) * c + ((p + q) / 2) * dl * s,
            r = (Math.abs((b - a) * c) + Math.abs((q - p) * dl * s)) / 2;
          g.rect(cx + (m - r) * L, y0 + y * e, r * 2 * L, e + 0.7);
        }
    g.fill();
  }
  private contour(g: G, f: Forme, cx: number, y0: number, L: number, H: number) {
    g.fillStyle = 'rgba(255,238,200,.2)';
    g.beginPath();
    lis(f).forEach((r, y) => r.forEach(([a, b]) => g.rect(cx + a * L, y0 + (y * H) / N, (b - a) * L, H / N + 0.35)));
    g.fill();
  }
  private vues = new Map<string, { k: string; c: HTMLCanvasElement }>();
  /** Redessine seulement ce qui a tourné. */
  private reserve(g: G, nom: string, k: string, x: number, y: number, w: number, h: number, f: (q: G) => void) {
    let v = this.vues.get(nom);
    if (!v) this.vues.set(nom, (v = { k: '', c: document.createElement('canvas') }));
    const e = Math.min(3, (g.getTransform().a || 1) * 1);
    k += `|${e.toFixed(2)}`;
    if (v.k !== k) {
      v.k = k;
      const W = Math.ceil(w * e),
        H = Math.ceil(h * e);
      if (v.c.width !== W || v.c.height !== H) {
        v.c.width = W;
        v.c.height = H;
      }
      const q = v.c.getContext('2d')!;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.clearRect(0, 0, W, H);
      q.scale(e, e);
      q.translate(-x, -y);
      f(q);
    }
    g.drawImage(v.c, x, y, Math.ceil(w * e) / e, Math.ceil(h * e) / e);
  }
  private corps(g: G, o: Objet, c0: Pt, L: number, H: number) {
    const F = lis(o.face),
      S = lis(o.cote),
      c = Math.cos(o.rot),
      s = Math.sin(o.rot),
      e = H / N,
      dl = this.objets.length > 1 ? 0.5 : 1,
      J = this.jour,
      inc = 0.2;
    // de bas en haut, chaque tranche vue légèrement du dessus
    for (let y = N - 1; y >= 0; y -= 1) {
      const blocs: { z: number; p: [number, number][] }[] = [];
      for (const [a, b] of F[y]!)
        for (const [p, q] of S[y]!) {
          const co = [
            [a, p],
            [b, p],
            [b, q],
            [a, q],
          ].map(([X, Z]) => [X! * c + Z! * dl * s, -X! * s + Z! * dl * c] as [number, number]);
          blocs.push({ z: co.reduce((t, k) => t + k[1], 0), p: co });
        }
      blocs.sort((u, v) => u.z - v.z);
      const yy = c0.y - H / 2 + y * e,
        haut = y === 0 || F[y - 1] !== F[y];
      for (const b of blocs) {
        // flancs visibles
        for (let i = 0; i < 4; i++) {
          const [x1, z1] = b.p[i]!,
            [x2, z2] = b.p[(i + 1) % 4]!,
            nx = z2 - z1,
            nz = -(x2 - x1),
            l = Math.hypot(nx, nz) || 1;
          const dehors = (x1 + x2) / 2 - (b.p[0]![0] + b.p[2]![0]) / 2,
            dz = (z1 + z2) / 2 - (b.p[0]![1] + b.p[2]![1]) / 2,
            sg = nx * dehors + nz * dz > 0 ? 1 : -1;
          if (nz * sg <= 0.001) continue;
          const lu = clamp(0.42 + ((nx * sg) / l) * 0.5 + ((nz * sg) / l) * 0.18);
          const n = 74 + J * 52 + lu * 116;
          g.fillStyle = `rgb(${(n * 1.05) | 0},${(n * (0.7 + J * 0.2)) | 0},${(n * (0.42 + J * 0.34)) | 0})`;
          g.beginPath();
          g.moveTo(c0.x + x1 * L, yy + z1 * L * inc);
          g.lineTo(c0.x + x2 * L, yy + z2 * L * inc);
          g.lineTo(c0.x + x2 * L, yy + z2 * L * inc + e + 1.2);
          g.lineTo(c0.x + x1 * L, yy + z1 * L * inc + e + 1.2);
          g.fill();
        }
        if (haut) {
          g.fillStyle = J > 0.5 ? '#f1dfb9' : '#d39b57';
          g.beginPath();
          b.p.forEach(([X, Z], i) =>
            i ? g.lineTo(c0.x + X * L, yy + Z * L * inc) : g.moveTo(c0.x + X * L, yy + Z * L * inc),
          );
          g.fill();
        }
      }
    }
  }
  draw(g: G) {
    const { w, h } = this,
      v = 1 + Math.sin(this.t * 7) * 0.02 + Math.sin(this.t * 17.3) * 0.015;
    fond(g, 'caverne', w, h, (q) => {
      ciel(q, w, h, [0, '#1d1210'], [0.3, '#54301d'], [0.62, '#3a2018'], [1, '#150d0e']);
      for (let i = 0; i < 26; i++) {
        q.fillStyle = `rgba(${i % 2 ? '255,190,120' : '20,8,6'},.035)`;
        q.beginPath();
        q.ellipse(
          ((i * 97) % 100) * w * 0.01,
          ((i * 53) % 62) * h * 0.01,
          w * (0.1 + (i % 5) * 0.05),
          h * 0.05,
          i,
          0,
          7,
        );
        q.fill();
      }
      grain(q, w, h, 0.18);
    });
    const c = this.px({ x: 0, y: -118 });
    halo(g, c.x, c.y, 330 * this.s * v, '#ff9e4a', 0.62);
    halo(g, c.x, c.y, 190 * this.s * v, '#ffd08a', 0.4 + this.eclat * 0.4);
    this.inBox(g, () => {
      const L = 236,
        H = 236,
        y0 = -236;
      if (this.jour < 1) {
        g.save();
        g.globalAlpha = 1 - this.jour;
        this.contour(g, this.buts[this.but]!.forme, 0, y0, L, H);
        // réussie, l'ombre devient lumière un instant
        const e = this.eclat ** 0.6,
          al = g.globalAlpha;
        this.objets.forEach((o, i) => {
          const r = o.rot.toFixed(3),
            X = L * 0.78;
          g.save();
          g.translate(o.x * L + Math.sin(this.t * 9) * 0.7, 0);
          g.globalAlpha = al * 0.86 * (1 - e);
          this.reserve(g, 'ombre' + i, r, -X, y0, X * 2, H + 1, (q) => {
            q.fillStyle = '#160908';
            this.ombre(q, o, 0, y0, L, H);
          });
          if (e > 0) {
            g.globalAlpha = al * e;
            this.reserve(g, 'eclat' + i, r, -X, y0, X * 2, H + 1, (q) => {
              q.fillStyle = '#ffe2a0';
              this.ombre(q, o, 0, y0, L, H);
            });
          }
          g.restore();
        });
        // le muret derrière lequel on porte les objets
        g.fillStyle = '#1f1310';
        g.fillRect(-this.w / this.s, 36, (this.w / this.s) * 2, 26);
        g.fillStyle = '#6d4028';
        g.fillRect(-this.w / this.s, 32, (this.w / this.s) * 2, 7);
        // ceux qui ne voient que les ombres
        for (const [x, t] of [
          [-150, 44],
          [-112, 40],
          [122, 46],
          [160, 41],
        ] as const)
          passant(g, x, 40, t, { c: '#150b0b', robe: '#1b0f0d' });
        g.restore();
      }
      if (this.jour > 0) {
        const W = this.w / this.s,
          T = this.h / this.s;
        g.save();
        g.globalAlpha = smooth(0, 1, this.jour);
        const l = g.createLinearGradient(0, -T / 2, 0, T / 2);
        l.addColorStop(0, '#2f6f9f');
        l.addColorStop(0.42, '#bcd6d6');
        l.addColorStop(0.52, '#f3e2b8');
        l.addColorStop(1, '#d8bf8b');
        g.fillStyle = l;
        g.fillRect(-W, -T, W * 2, T * 2);
        halo(g, 86, -178, 250, '#fff6d8', 1);
        g.fillStyle = '#fffbea';
        g.beginPath();
        g.arc(86, -178, 24, 0, 7);
        g.fill();
        // la mer, les îles, le sol clair
        g.fillStyle = '#4f93ad';
        g.fillRect(-W, -6, W * 2, 40);
        g.save();
        g.translate(-W, 0);
        colline(
          g,
          W * 2,
          8,
          (x) => 8 - 26 * Math.exp(-(((x - W + 110) / 60) ** 2)) - 17 * Math.exp(-(((x - W - 20) / 44) ** 2)),
          '#6f9aa6',
        );
        g.restore();
        g.fillStyle = '#e3cb97';
        g.fillRect(-W, 30, W * 2, T);
        // la bouche de la caverne, derrière nous
        g.fillStyle = '#1d1210';
        g.beginPath();
        g.rect(-W, -T, W * 2, T * 2);
        const ex = W / 2 - 4,
          hy = T / 2 - 34,
          bord = Array.from({ length: 22 }, (_, i) => {
            const a = -(i / 22) * 6.283,
              r = 1 + 0.05 * Math.sin(i * 2.7 + 1) + 0.035 * Math.sin(i * 5.3);
            return [Math.cos(a) * ex * r * 1.08, Math.sin(a) * hy * r] as const;
          }),
          mi = (i: number) => {
            const p = bord[i % 22]!,
              q = bord[(i + 1) % 22]!;
            return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const;
          };
        g.moveTo(...mi(0));
        for (let i = 1; i <= 22; i++) g.quadraticCurveTo(...bord[i % 22]!, ...mi(i));
        g.closePath();
        g.fill('evenodd');
        g.restore();
      }
      // le feu, sous l'objet
      if (this.jour < 1) {
        g.save();
        g.globalAlpha = 1 - this.jour;
        halo(g, 0, 292, 200 * v, '#ff8a35', 0.75);
        flamme(g, 0, 318, 74, this.t);
        g.restore();
      }
      const up = this.jour * 150;
      this.objets.forEach((o, i) => {
        const p = this.place(i),
          k = this.objets.length > 1 ? 150 : 172;
        // socle qui tourne
        g.strokeStyle = this.jour > 0.5 ? 'rgba(70,50,30,.5)' : 'rgba(255,200,130,.5)';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(p.x, p.y + k / 2 - up + 8, k * 0.42, k * 0.1, 0, 0, 7);
        g.stroke();
        for (let n = 0; n < 12; n++) {
          const a = o.rot + (n / 12) * 6.283;
          g.beginPath();
          g.moveTo(p.x + Math.sin(a) * k * 0.42, p.y + k / 2 - up + 8 + Math.cos(a) * k * 0.1);
          g.lineTo(p.x + Math.sin(a) * k * 0.46, p.y + k / 2 - up + 8 + Math.cos(a) * k * 0.115);
          g.stroke();
        }
        g.save();
        g.translate(p.x, p.y - up);
        this.reserve(
          g,
          'corps' + i,
          `${o.rot.toFixed(3)}|${this.jour.toFixed(2)}`,
          -k * 0.8,
          -k * 0.68,
          k * 1.6,
          k * 1.4,
          (q) => this.corps(q, o, { x: 0, y: 0 }, k, k),
        );
        g.restore();
      });
    });
  }
}
