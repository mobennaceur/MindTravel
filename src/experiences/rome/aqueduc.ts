/* Rome : conduire l'eau sans pompe. Une pente douce et continue, ni nulle ni brutale. Les pentes du jeu sont très exagérées :
   entre Uzès et Nîmes, l'eau descendait d'une douzaine de mètres en cinquante kilomètres. */
import { consigne, Experience, type G, type Pt } from '../../core/scene.ts';
import { clamp, damp, fbm, smooth } from '../../core/math.ts';
import { C, ciel, colline, fond, grain, halo, ligne, oiseaux, relief, rgba } from '../../art/peinture.ts';
import { cypres, pin } from '../../art/paysages.ts';
import { bruit, note, son } from '../../sound/audio.ts';

interface Plan {
  xs: number[];
  /** Hauteur imposée, ou null pour un pilier à régler. */ fixe: (number | null)[];
  depart: number[];
  min: number;
  max: number;
  sol: (x: number) => number;
}
const val = (c: number, l: number, p: number) => (x: number) => p * Math.exp(-(((x - c) / l) ** 2));
const v1 = val(-10, 106, 120),
  v2 = val(-40, 124, 190),
  v3a = val(-106, 46, 160),
  v3b = val(80, 50, 150);
export const PLANS: Plan[] = [
  {
    xs: [-172, -64, 44, 152],
    fixe: [-60, null, null, 0],
    depart: [-60, 40, -20, 0],
    min: 9,
    max: 32,
    sol: (x) => 10 + x * 0.2 + v1(x),
  },
  {
    xs: [-176, -111, -46, 20, 86, 152],
    fixe: [-90, null, null, null, null, -30],
    depart: [-90, -30, -110, 30, -60, -30],
    min: 6,
    max: 18,
    sol: (x) => -20 + x * 0.22 + v2(x),
  },
  {
    xs: [-178, -123, -68, -13, 42, 97, 152],
    fixe: [-100, null, null, -58, null, null, -36],
    depart: [-100, -40, -130, -58, 0, -90, -36],
    min: 4.5,
    max: 18,
    sol: (x) => -28 + x * 0.14 + v3a(x) + v3b(x),
  },
];
export class Aqueduc extends Experience {
  de = 3;
  plan = PLANS[0]!;
  y: number[] = [];
  /** Tête de l'eau : distance parcourue, en travées. */ tete = 0;
  prise = -1;
  private dy = 0;
  private flaque = 0;
  private gouttes: { x: number; y: number; vx: number; vy: number; a: number; p: boolean }[] = [];
  private cran = 0;
  manche_(n: number) {
    this.plan = PLANS[n]!;
    this.y = [...this.plan.depart];
    this.tete = this.flaque = 0;
    this.prise = -1;
    this.gouttes = [];
    consigne.value = n === 2 ? 'aqueduc_3' : 'aqueduc_1';
  }
  /** Pente de la travée i, positive vers l'aval, et son verdict. */
  etat(i: number): 'bon' | 'monte' | 'plat' | 'raide' {
    const d = this.y[i + 1]! - this.y[i]!,
      P = this.plan;
    return d < 0.5 ? 'monte' : d < P.min ? 'plat' : d > P.max ? 'raide' : 'bon';
  }
  /** Première travée fautive. */
  bloque() {
    for (let i = 0; i < this.y.length - 1; i++) if (this.etat(i) !== 'bon') return i;
    return this.y.length - 1;
  }
  override down(p: Pt) {
    let m = 34;
    this.prise = -1;
    this.plan.xs.forEach((x, i) => {
      if (this.plan.fixe[i] === null && Math.abs(x - p.x) < m) {
        m = Math.abs(x - p.x);
        this.prise = i;
      }
    });
    if (this.prise >= 0) {
      this.dy = this.y[this.prise]! - p.y;
      son('prend');
    }
  }
  override move(p: Pt) {
    const i = this.prise;
    if (i < 0) return;
    this.y[i] = clamp(p.y + this.dy, -190, this.plan.sol(this.plan.xs[i]!) - 8);
    const k = Math.floor(this.y[i]! / 9);
    if (k !== this.cran) son('pose');
    this.cran = k;
  }
  override up() {
    this.prise = -1;
  }
  override update(dt: number) {
    const b = this.bloque(),
      N = this.y.length - 1;
    if (this.tete > b + 0.02) this.tete = Math.max(b, this.tete - dt * 6);
    else this.tete = Math.min(b, this.tete + dt * 1.5);
    const e = this.tete >= b - 0.05 && b < N ? this.etat(b) : null;
    this.flaque = damp(this.flaque, e === 'plat' ? 1 : 0, 3, dt);
    const p = this.pos(this.tete);
    if (e === 'monte' && Math.random() < dt * 60)
      this.gouttes.push({
        x: p.x + 4,
        y: p.y - 3,
        vx: 10 + Math.random() * 24,
        vy: -30 * Math.random(),
        a: 1,
        p: false,
      });
    if (e === 'raide' && Math.random() < dt * 60) {
      const q = this.pos(b + 0.95);
      this.gouttes.push({
        x: q.x,
        y: q.y,
        vx: 30 + Math.random() * 60,
        vy: -60 * Math.random(),
        a: 1,
        p: Math.random() < 0.35,
      });
    }
    for (const d of this.gouttes) {
      d.vy += 260 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.a -= dt * 0.8;
    }
    this.gouttes = this.gouttes.filter((d) => d.a > 0 && d.y < 300);
    bruit('eau', this.pause ? 0.5 : e === 'monte' || e === 'raide' ? 0.4 : 0.16, e === 'raide' ? 1500 : 800);
    if (!this.pause && this.tete >= N - 0.01 && this.prise < 0) {
      note([60, 63, 67, 72], 0.5);
      void this.gagne(2.4);
    }
  }
  private pos(t: number) {
    const i = Math.min(this.y.length - 2, Math.floor(t)),
      f = t - i,
      X = this.plan.xs;
    return { x: X[i]! + (X[i + 1]! - X[i]!) * f, y: this.y[i]! + (this.y[i + 1]! - this.y[i]!) * f };
  }
  /** Hauteurs justes : en ligne droite entre les points imposés. */
  juste() {
    const F = this.plan.fixe,
      o = [...F] as number[];
    let a = 0;
    for (let i = 1; i < F.length; i++)
      if (F[i] !== null) {
        for (let k = a + 1; k < i; k++) o[k] = F[a]! + ((F[i]! - F[a]!) * (k - a)) / (i - a);
        a = i;
      }
    return o;
  }
  override montre() {
    const j = this.juste(),
      b = this.bloque(),
      F = this.plan.fixe;
    // le pilier qui rend la première travée fautive
    let i = F[b + 1] === null ? b + 1 : b;
    if (Math.abs(this.y[i]! - j[i]!) < 1) i = F.findIndex((q, k) => q === null && Math.abs(this.y[k]! - j[k]!) > 1);
    if (i < 0 || b >= this.y.length - 1) return null;
    const x = this.plan.xs[i]!,
      y = this.y[i]!;
    return {
      path: [
        { x, y: y + 18 },
        { x, y: j[i]! + 18 },
      ],
      s: 1.3,
    };
  }
  draw(g: G) {
    const { w, h } = this,
      hor = this.oy + 40 * this.s;
    fond(g, 'aqueduc', w, h, (q) => {
      ciel(q, w, h, [0, '#3f6a86'], [0.3, '#a5b9b4'], [0.55, '#f3dcae'], [1, '#e8b981']);
      halo(q, w * 0.82, h * 0.2, w * 0.7, '#fff3cf', 0.65);
      colline(q, w, h, relief(5, hor - 30, 30, 150), '#b9b69c');
      colline(q, w, h, relief(9, hor + 10, 26, 120), '#9aa181');
      cypres(q, w * 0.08, hor + 20, h * 0.08, '#6f7f64');
      cypres(q, w * 0.13, hor + 24, h * 0.06, '#74846a');
      grain(q, w, h, 0.08);
    });
    oiseaux(g, w * 0.3 + ((this.t * 5) % 100), h * 0.2, 5, this.t, 'rgba(50,60,70,.5)');
    this.inBox(g, () => {
      const P = this.plan,
        X = P.xs,
        W = w / this.s / 2 + 4,
        B = h / this.s;
      // terrain
      g.beginPath();
      g.moveTo(-W, B);
      for (let x = -W; x <= W; x += 4) g.lineTo(x, P.sol(x) + fbm(x * 0.05, 3, 3) * 5);
      g.lineTo(W, B);
      const l = g.createLinearGradient(0, -20, 0, 320);
      l.addColorStop(0, '#7f8a55');
      l.addColorStop(0.12, '#8a7650');
      l.addColorStop(1, '#4a3a36');
      g.fillStyle = l;
      g.fill();
      g.strokeStyle = 'rgba(40,28,24,.14)';
      g.lineWidth = 2;
      for (let k = 1; k < 7; k++) {
        g.beginPath();
        for (let x = -W; x <= W; x += 8) {
          const y = P.sol(x) + k * 26 + fbm(x * 0.03, k, 2) * 14;
          if (x === -W) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      this.pont(g);
      this.ville(g);
      this.eau(g);
      // repères de pente : une bulle par travée
      for (let i = 0; !this.pause && i < X.length - 1; i++) {
        const e = this.etat(i),
          x = (X[i]! + X[i + 1]!) / 2,
          y = Math.min(this.y[i]!, this.y[i + 1]!) - 27,
          d = this.y[i + 1]! - this.y[i]!,
          k = clamp((d - (P.min + P.max) / 2) / (P.max * 1.4), -1, 1);
        g.fillStyle = 'rgba(20,34,42,.62)';
        g.beginPath();
        g.roundRect(x - 19, y - 6, 38, 12, 6);
        g.fill();
        g.strokeStyle = 'rgba(244,236,221,.75)';
        g.lineWidth = 1.2;
        ligne(g, [
          [x - 6, y - 5],
          [x - 6, y + 5],
        ]);
        g.stroke();
        ligne(g, [
          [x + 6, y - 5],
          [x + 6, y + 5],
        ]);
        g.stroke();
        g.fillStyle = e === 'bon' ? '#8fe0c0' : '#f0a35e';
        g.beginPath();
        g.arc(x + k * 13, y, 4.4, 0, 7);
        g.fill();
      }
      X.forEach((x, i) => {
        if (P.fixe[i] !== null || this.pause) return;
        const on = this.prise === i,
          y = this.y[i]!;
        g.fillStyle = on ? '#ffe9b4' : C.papier;
        g.strokeStyle = '#7b4a35';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y + 18, on ? 14 : 12, 0, 7);
        g.fill();
        g.stroke();
        g.strokeStyle = '#7b4a35';
        g.lineWidth = 2.2;
        g.lineCap = 'round';
        for (const d of [-1, 1]) {
          ligne(g, [
            [x - 4, y + 18 + d * 2.5],
            [x, y + 18 + d * 6.5],
            [x + 4, y + 18 + d * 2.5],
          ]);
          g.stroke();
        }
      });
    });
    pin(g, w * 0.93, h * 0.99, h * 0.26, '#2a3430', '#4c5c45');
  }
  private pont(g: G) {
    const P = this.plan,
      X = P.xs,
      c = '#d9b98c',
      o = '#a87f5f',
      f = '#8d6650';
    X.forEach((x, i) => {
      const s = P.sol(x) + 8;
      if (s <= this.y[i]! + 6) return;
      g.fillStyle = c;
      g.fillRect(x - 11, this.y[i]!, 22, s - this.y[i]!);
      g.fillStyle = o;
      g.fillRect(x - 11, this.y[i]! + 8, 6, Math.max(0, s - this.y[i]! - 8));
      g.strokeStyle = 'rgba(90,55,40,.35)';
      g.lineWidth = 1;
      for (let y = this.y[i]! + 14; y < s; y += 9) {
        ligne(g, [
          [x - 11, y],
          [x + 11, y],
        ]);
        g.stroke();
      }
    });
    for (let i = 0; i < X.length - 1; i++) {
      const x0 = X[i]! + 11,
        x1 = X[i + 1]! - 11,
        y0 = this.y[i]!,
        y1 = this.y[i + 1]!,
        n = x1 - x0 > 70 ? 2 : 1,
        l = (x1 - x0) / n,
        bas = Math.max(y0, y1) + 9;
      g.save();
      g.beginPath();
      g.moveTo(x0, y0 + (y1 - y0) * 0.1);
      g.lineTo(x1, y0 + (y1 - y0) * 0.9);
      g.lineTo(x1, bas + l / 2);
      for (let k = n - 1; k >= 0; k--) {
        const a = x0 + k * l + 2.5,
          b = x0 + (k + 1) * l - 2.5,
          r = (b - a) / 2;
        g.lineTo(b, bas + l / 2);
        g.arc((a + b) / 2, bas + r + 1, r, 0, Math.PI, true);
        g.lineTo(a, bas + l / 2);
      }
      g.lineTo(x0, bas + l / 2);
      g.closePath();
      g.fillStyle = c;
      g.fill();
      g.strokeStyle = 'rgba(110,70,50,.5)';
      g.lineWidth = 1.3;
      g.stroke();
      if (n > 1) {
        // le petit pilier du milieu descend jusqu'au sol
        const m = (x0 + x1) / 2,
          s = P.sol(m) + 6;
        if (s > bas + l / 2) {
          g.fillStyle = c;
          g.fillRect(m - 5, bas + l / 2 - 1, 10, s - bas - l / 2);
          g.fillStyle = o;
          g.fillRect(m - 5, bas + l / 2 - 1, 3, s - bas - l / 2);
        }
      }
      g.restore();
    }
    // le canal
    g.strokeStyle = f;
    g.lineWidth = 13;
    g.lineJoin = 'round';
    ligne(
      g,
      X.map((x, i) => [x, this.y[i]!] as const),
    );
    g.stroke();
    g.strokeStyle = '#3d2f2e';
    g.lineWidth = 7;
    g.stroke();
  }
  private eau(g: G) {
    if (this.tete > 0.01) {
      const l: [number, number][] = [
        [-this.w / this.s, this.y[0]! - 6],
        [this.plan.xs[0]!, this.y[0]!],
      ];
      for (let i = 1; i < this.tete; i++) l.push([this.plan.xs[i]!, this.y[i]!]);
      const p = this.pos(this.tete);
      l.push([p.x, p.y]);
      g.strokeStyle = '#59b9bd';
      g.lineWidth = 6;
      g.lineCap = 'round';
      ligne(g, l);
      g.stroke();
      g.strokeStyle = 'rgba(232,255,250,.8)';
      g.lineWidth = 1.8;
      g.setLineDash([9, 15]);
      g.lineDashOffset = -this.t * 46;
      g.stroke();
      g.setLineDash([]);
      if (this.flaque > 0.05) {
        g.fillStyle = rgba('#7f9a4c', this.flaque * 0.9);
        g.beginPath();
        g.ellipse(p.x, p.y - 1, 17 * this.flaque, 5, 0, 0, 7);
        g.fill();
      }
    }
    for (const d of this.gouttes) {
      g.fillStyle = d.p ? rgba('#d9b98c', d.a) : rgba('#a9e2e2', d.a);
      if (d.p) g.fillRect(d.x, d.y, 5, 4);
      else {
        g.beginPath();
        g.arc(d.x, d.y, 2.2, 0, 7);
        g.fill();
      }
    }
  }
  /** Au bout, la ville et sa fontaine. */
  private ville(g: G) {
    const x = this.plan.xs.at(-1)! + 4,
      y = this.y.at(-1)!,
      s = this.plan.sol(x) + 10,
      k = smooth(0, 1, this.pause ? 1 : 0);
    g.fillStyle = '#c8a27a';
    g.fillRect(x - 14, y - 16, 60, s - y + 16);
    g.fillStyle = '#a4553d';
    ligne(
      g,
      [
        [x - 20, y - 16],
        [x + 16, y - 34],
        [x + 60, y - 16],
      ],
      true,
    );
    g.fill();
    g.fillStyle = '#5b3a30';
    g.beginPath();
    g.arc(x + 9, y + 12, 9, Math.PI, 0);
    g.fill();
    g.fillRect(x, y + 12, 18, 12);
    if (k) {
      halo(g, x + 9, y + 26, 60, '#bdf3ee', 0.5);
      g.strokeStyle = '#bdf0ee';
      g.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const a = (this.t * 1.6 + i / 7) % 1,
          d = (i - 3) * 5;
        g.globalAlpha = 1 - a;
        g.beginPath();
        g.arc(x + 9 + d * a * 1.6, y + 14 - Math.sin(a * Math.PI) * 24 + a * 16, 1.8, 0, 7);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
}
