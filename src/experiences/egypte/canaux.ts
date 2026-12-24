/* Égypte, eau : creuser les canaux qui mènent la crue aux champs. */
import { consigne, Experience, type G, type Pt } from '../../core/scene.ts';
import { clamp, noise2, rng, smooth } from '../../core/math.ts';
import { boite, C, degrade, grain, fond, halo } from '../../art/peinture.ts';
import { palmier } from '../../art/paysages.ts';
import { bruit, note, son } from '../../sound/audio.ts';
import { Eau, GH, GW, N, Terre } from './eau.ts';

const U = 39,
  HAUT = -262,
  F = 20,
  IW = GW * F,
  IH = GH * F;
interface Champ {
  x: number;
  y: number;
  w: number;
  h: number;
  recu: number;
  veut: number;
  plein: number;
}
interface Plan {
  champs: [number, number][];
  rochers: [number, number, number][];
  sable: [number, number, number][];
}
const PLANS: Plan[] = [
  {
    champs: [[0, 4]],
    rochers: [
      [-2.6, 8.4, 1],
      [2.9, 6.6, 0.9],
    ],
    sable: [],
  },
  {
    champs: [
      [-2.7, 3.4],
      [2.7, 3.4],
    ],
    rochers: [
      [0, 7.4, 1.35],
      [-4.1, 7, 0.7],
    ],
    sable: [],
  },
  {
    champs: [
      [-3.1, 2.4],
      [0.2, 5],
      [3.1, 2.4],
    ],
    rochers: [
      [-1.9, 7.6, 0.8],
      [2.2, 8.6, 0.85],
    ],
    sable: [
      [-3.4, 5.4, 1.15],
      [3.5, 5.6, 1.05],
    ],
  },
];
export class Canaux extends Experience {
  de = 3;
  terre = new Terre();
  eau = new Eau(this.terre, 900);
  champs: Champ[] = [];
  plan = PLANS[0]!;
  private last: Pt | null = null;
  private acc = 0;
  private emis = 0;
  private humide = true;
  private bue = 0;
  private sol: HTMLCanvasElement;
  private lit: HTMLCanvasElement;
  private solImg: ImageData;
  private litImg: ImageData;
  /** Présence de l'eau, case par case : elle s'efface en une seconde quand plus rien ne coule. */
  private lame = new Float32Array(GW * N * (GH * N));
  /** Terre pleine sous chaque point de l'image. */ private plein = new Float32Array(IW * IH);
  /** Dernier progrès : eau qui descend plus bas, ou champ qui boit. */ progres = 0;
  private front = GH;
  creuse = 0;
  constructor(id: string) {
    super(id);
    const c = () => {
      const q = document.createElement('canvas');
      q.width = IW;
      q.height = IH;
      return q;
    };
    this.sol = c();
    this.lit = c();
    this.solImg = this.sol.getContext('2d')!.createImageData(IW, IH);
    this.litImg = this.lit.getContext('2d')!.createImageData(IW, IH);
  }
  manche_(n: number) {
    const p = (this.plan = PLANS[n]!);
    this.terre.fresh();
    this.eau.n = 0;
    this.lame.fill(0);
    this.front = GH;
    this.creuse = this.emis = this.bue = 0;
    this.progres = this.flow.time;
    for (const [x, y, r] of p.rochers) this.terre.rock(x, y, r);
    for (const [x, y, r] of p.sable) this.terre.sand(x, y, r, 1.5);
    this.champs = p.champs.map(([x, y]) => {
      const w = 2.7,
        h = 1.9;
      this.terre.basin(x, y, w, h);
      return { x, y, w, h, recu: 0, veut: 46, plein: 0 };
    });
    consigne.value = n === 2 ? 'canaux_3' : 'canaux_1';
  }
  /** Boîte vers terrain : x de −5 à 5, y de 0 en bas à 14 en haut. */
  private terrain(p: Pt): Pt {
    return { x: p.x / U, y: GH - (p.y - HAUT) / U };
  }
  versBoite(x: number, y: number): Pt {
    return { x: x * U, y: HAUT + (GH - y) * U };
  }
  override down(p: Pt) {
    this.last = this.terrain(p);
    this.coup(this.last);
  }
  override move(p: Pt) {
    const q = this.terrain(p),
      a = this.last ?? q,
      n = Math.max(1, Math.ceil(Math.hypot(q.x - a.x, q.y - a.y) / 0.16));
    for (let i = 1; i <= n; i++) this.coup({ x: a.x + ((q.x - a.x) * i) / n, y: a.y + ((q.y - a.y) * i) / n });
    this.last = q;
  }
  private coup(q: Pt) {
    const d = this.terre.dig(q.x, q.y, 0.46);
    if (d) {
      this.creuse += d;
      this.progres = Math.max(this.progres, this.flow.time - 3);
      if (this.creuse % 14 < d) son('creuse');
    }
  }
  override update(dt: number) {
    this.acc = Math.min(0.05, this.acc + dt);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      this.pasEau(1 / 60);
    }
    this.coule(dt);
    bruit('eau', clamp(this.eau.n / 260) * 0.3, 700);
    for (const c of this.champs) {
      const k = clamp(c.recu / c.veut);
      c.plein += (k - c.plein) * Math.min(1, dt * 3);
    }
    if (!this.pause && this.champs.every((c) => c.recu >= c.veut)) {
      note([62, 65, 69, 74], 0.5);
      void this.gagne(2.4);
    }
  }
  private pasEau(dt: number) {
    const e = this.eau,
      T = this.terre;
    // le fleuve entre partout où la rive est ouverte
    this.emis += dt * 130;
    while (this.emis > 1) {
      this.emis--;
      const x = (Math.random() - 0.5) * (GW - 0.6);
      if (T.solid(x, GH - 0.15) < 0.3 && T.solid(x, GH - 0.4) < 0.4) e.add(x, GH - 0.05, 0, -1.4);
    }
    e.step(dt);
    for (let i = e.n - 1; i >= 0; i--) {
      const x = e.x[i]!,
        y = e.y[i]!;
      if (y < this.front - 0.06) {
        this.front = y;
        this.progres = this.flow.time;
      }
      if (y < 0.05 || y > GH + 0.6) {
        e.kill(i);
        continue;
      }
      if (T.sandy(x, y) > 0.5 && Math.random() < dt * 2.6) {
        this.bue++;
        e.kill(i);
        continue;
      }
      for (const c of this.champs)
        if (Math.abs(x - c.x) < c.w / 2 - 0.05 && Math.abs(y - c.y) < c.h / 2 - 0.12) {
          if (c.recu < c.veut) {
            c.recu++;
            this.progres = this.flow.time;
          }
          e.kill(i);
          break;
        }
    }
  }
  /** Depuis combien de temps l'eau n'avance plus. */
  perdue() {
    return this.creuse > 8 && !this.pause && this.flow.time - this.progres > 7;
  }
  override montre() {
    if (this.creuse > 8 && this.flow.time - this.progres < 2) return null;
    const c = this.champs.find((q) => q.recu < q.veut);
    if (!c) return null;
    const but = { x: c.x, y: c.y + c.h * 0.2 },
      path = this.chemin(but).map((q) => this.versBoite(q.x, q.y));
    return { path, s: Math.max(1.6, path.length * 0.045) };
  }
  /** Le tracé le plus sûr du fleuve à un champ : il contourne rochers et sable, suit ce qui est déjà creusé, ne remonte jamais. */
  private chemin(but: Pt): Pt[] {
    const P = 0.4,
      nx = Math.floor((GW - 0.8) / P) + 1,
      ny = Math.ceil((GH - but.y) / P),
      X = (i: number) => -GW / 2 + 0.4 + i * P,
      Y = (j: number) => GH - 0.1 - j * P,
      prix = (i: number, j: number) => {
        const x = X(i),
          y = Y(j);
        let k = 1;
        for (const [rx, ry, r] of this.plan.rochers) k += Math.hypot(x - rx, y - ry) < r + 0.7 ? 400 : 0;
        for (const [rx, ry, r] of this.plan.sable) k += Math.hypot(x - rx, y - ry) < r + 0.65 ? 60 : 0;
        for (const q of this.champs)
          if (Math.abs(q.x - but.x) > 0.1 && Math.abs(x - q.x) < q.w / 2 + 0.5 && Math.abs(y - q.y) < q.h / 2 + 0.5)
            k += 200;
        return this.terre.solid(x, y) < 0.35 ? k * 0.45 : k;
      };
    const cout = new Float64Array(nx * ny).fill(1e9),
      de = new Int32Array(nx * ny).fill(-1);
    for (let j = 0; j < ny; j++) {
      const p = Array.from({ length: nx }, (_, i) => prix(i, j));
      for (let i = 0; i < nx; i++) {
        const n = j * nx + i;
        if (!j) cout[n] = p[i]! + Math.abs(X(i) - but.x) * 0.15;
        else
          for (const d of [-1, 0, 1]) {
            if (i + d < 0 || i + d >= nx) continue;
            const v = cout[n - nx + d]! + p[i]! * (d ? 1.42 : 1);
            if (v < cout[n]!) {
              cout[n] = v;
              de[n] = n - nx + d;
            }
          }
      }
    }
    let m = 0,
      best = 1e9;
    for (let i = 0; i < nx; i++) {
      const v = cout[(ny - 1) * nx + i]! + Math.abs(X(i) - but.x) * 2.6;
      if (v < best) {
        best = v;
        m = (ny - 1) * nx + i;
      }
    }
    const l: Pt[] = [];
    for (let n = m; n >= 0; n = de[n]!) l.unshift({ x: X(n % nx), y: Y(Math.floor(n / nx)) });
    // lissage léger, sans toucher au départ
    const o = l.map((q, i) => (i && i < l.length - 1 ? { x: (l[i - 1]!.x + q.x * 2 + l[i + 1]!.x) / 4, y: q.y } : q));
    return [...o, but];
  }
  private peinsSol() {
    const d = this.solImg.data,
      T = this.terre;
    T.neuf = false;
    const s = new Float32Array(IW * (IH + 1));
    for (let j = 0; j <= IH; j++)
      for (let i = 0; i < IW; i++) s[j * IW + i] = T.at((i + 0.5) / F - GW / 2, GH - (j + 0.5) / F, 0);
    for (let j = 0; j < IH; j++)
      for (let i = 0; i < IW; i++) {
        const x = (i + 0.5) / F - GW / 2,
          y = GH - (j + 0.5) / F,
          k = (this.plein[j * IW + i] = smooth(0.4, 0.6, s[j * IW + i]!)),
          haut = j > 2 ? smooth(0.4, 0.6, s[(j - 3) * IW + i]!) : 0,
          gau = i > 1 ? smooth(0.4, 0.6, s[j * IW + i - 2]!) : 1,
          n = noise2(x * 1.6, y * 1.6) * 0.6 + noise2(x * 6, y * 6) * 0.4,
          sa = smooth(0.35, 0.7, T.at(x, y, 1) + n * 0.12),
          sil = Math.sin(y * 9 + Math.sin(x * 1.3) * 1.2) * 0.04;
        // limon sombre en surface, terre humide au fond des tranchées
        const l = 1 + n * 0.1 + sil,
          R = (86 * (1 - sa) + 222 * sa) * l,
          V = (62 * (1 - sa) + 176 * sa) * l,
          B = (52 * (1 - sa) + 112 * sa) * l,
          om = 1 - 0.42 * haut - 0.18 * gau,
          r2 = (50 + 88 * sa) * om,
          v2 = (32 + 70 * sa) * om,
          b2 = (28 + 40 * sa) * om,
          bord = clamp((haut - k) * 1) * 0,
          q = (j * IW + i) * 4;
        d[q] = R * k + r2 * (1 - k) + bord;
        d[q + 1] = V * k + v2 * (1 - k);
        d[q + 2] = B * k + b2 * (1 - k);
        d[q + 3] = 255;
      }
    this.sol.getContext('2d')!.putImageData(this.solImg, 0, 0);
  }
  private coule(dt: number) {
    const L = this.lame,
      nx = GW * N,
      ny = GH * N,
      k = Math.exp(-dt / 0.8),
      e = this.eau;
    for (let i = 0; i < L.length; i++) L[i] = L[i]! * k;
    for (let q = 0; q < e.n; q++) {
      const cx = Math.floor((e.x[q]! + GW / 2) * N),
        cy = Math.floor((GH - e.y[q]!) * N);
      for (let j = cy - 3; j <= cy + 3; j++)
        for (let i = cx - 3; i <= cx + 3; i++) {
          if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
          const d = 1 - ((i - cx) ** 2 + (j - cy) ** 2) / 16;
          if (d > 0) L[j * nx + i] = Math.min(1, L[j * nx + i]! + d * dt * 9);
        }
    }
  }
  /** Rides de l'eau, tirées une fois pour toutes ; le courant les fait défiler. */
  private rides = (() => {
    const o = new Uint8Array(128 * 256),
      tau = Math.PI * 2;
    // le motif se raccorde en hauteur : on le lit sur un cylindre
    for (let j = 0; j < 256; j++)
      for (let i = 0; i < 128; i++) {
        const a = (j / 256) * tau,
          n =
            noise2(i * 0.17 + Math.cos(a) * 3.2 + 9, Math.sin(a) * 3.2 + 40) * 0.6 +
            noise2(i * 0.34 + Math.cos(a) * 6 + 50, Math.sin(a) * 6 + 80) * 0.4;
        o[j * 128 + i] = Math.round(smooth(0.1, 0.5, n) * 255);
      }
    return o;
  })();
  private peinsEau() {
    const d = this.litImg.data,
      rides = this.rides,
      L = this.lame,
      nx = GW * N,
      ny = GH * N,
      r = N / F,
      vite = Math.floor(this.t * 62);
    for (let j = 0; j < IH; j++) {
      const gy = Math.min(ny - 1.001, Math.max(0, (j + 0.5) * r - 0.5)),
        y0 = Math.floor(gy),
        fy = gy - y0;
      for (let i = 0; i < IW; i++) {
        const q = (j * IW + i) * 4,
          vide = 1 - this.plein[j * IW + i]!;
        if (vide < 0.05) {
          d[q + 3] = 0;
          continue;
        }
        const gx = Math.min(nx - 1.001, Math.max(0, (i + 0.5) * r - 0.5)),
          x0 = Math.floor(gx),
          fx = gx - x0,
          a = y0 * nx + x0,
          v = (L[a]! * (1 - fx) + L[a + 1]! * fx) * (1 - fy) + (L[a + nx]! * (1 - fx) + L[a + nx + 1]! * fx) * fy;
        if (v < 0.04) {
          d[q + 3] = 0;
          continue;
        }
        // des rides qui descendent le courant
        const e =
            (rides[((j - vite) & 255) * 128 + (i & 127)]! * 0.6 +
              rides[((j - (vite << 1)) & 255) * 128 + ((i + 61) & 127)]! * 0.4) /
            255,
          b = smooth(0.04, 0.4, v);
        d[q] = 40 + e * 84 + (1 - b) * 40;
        d[q + 1] = 124 + e * 70 + (1 - b) * 40;
        d[q + 2] = 134 + e * 60 + (1 - b) * 30;
        d[q + 3] = 244 * b * vide;
      }
    }
    this.lit.getContext('2d')!.putImageData(this.litImg, 0, 0);
  }
  draw(g: G) {
    const { w, h } = this;
    if (this.terre.neuf) this.peinsSol();
    if (this.eau.n || this.humide) this.peinsEau();
    this.humide = this.eau.n > 0;
    const hy = this.oy + HAUT * this.s;
    fond(g, 'canaux', w, h, (q) => {
      q.fillStyle = degrade(q, 0, h, [0, '#5b4136'], [1, '#3c2a26']);
      q.fillRect(0, 0, w, h);
      grain(q, w, h, 0.1);
      const r = rng(3);
      for (let i = 0; i < 500; i++) {
        q.fillStyle = `rgba(${r() < 0.5 ? '255,220,170' : '20,10,10'},.07)`;
        q.fillRect(r() * w, r() * h, 2 + r() * 6, 1.4);
      }
    });
    // le Nil
    g.fillStyle = degrade(g, 0, hy, [0, '#1f5a68'], [1, '#3f8d93']);
    g.fillRect(0, 0, w, hy + 3);
    g.strokeStyle = 'rgba(214,240,232,.35)';
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const y = (i * 37) % Math.max(20, hy - 6),
        x = ((i * 83 + this.t * (14 + (i % 5) * 4)) % (w + 60)) - 30;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 14 + (i % 4) * 7, y);
      g.stroke();
    }
    this.inBox(g, () => {
      g.save();
      g.imageSmoothingQuality = 'high';
      boite(g, -195, HAUT, 390, GH * U, 0);
      g.clip();
      g.drawImage(this.sol, -195, HAUT, 390, GH * U);
      for (const c of this.champs) this.champ(g, c);
      g.drawImage(this.lit, -195, HAUT, 390, GH * U);
      g.restore();
      const bas = HAUT + GH * U,
        f = g.createLinearGradient(0, bas - 46, 0, bas + 1);
      f.addColorStop(0, 'rgba(66,46,41,0)');
      f.addColorStop(1, 'rgba(66,46,41,1)');
      g.fillStyle = f;
      g.fillRect(-196, bas - 46, 392, 47);
      if (w / this.s > 394)
        for (const d of [-1, 1]) {
          const q = g.createLinearGradient(d * 172, 0, d * 196, 0);
          q.addColorStop(0, 'rgba(78,56,47,0)');
          q.addColorStop(1, 'rgba(78,56,47,1)');
          g.fillStyle = q;
          g.fillRect(d > 0 ? 172 : -196, HAUT, 24, GH * U);
        }
      for (const c of this.champs) this.epis(g, c);
      for (const [x, y, r] of this.plan.rochers) this.rocher(g, this.versBoite(x, y), r * U);
      // la rive
      g.fillStyle = 'rgba(232,214,170,.4)';
      for (let i = 0; i < 39; i++) {
        const x = -195 + i * 10;
        if (this.terre.solid(x / U + 0.12, GH - 0.2) > 0.5) {
          g.beginPath();
          g.ellipse(x + 5, HAUT + 1, 8, 2.6 + (i % 3), 0, 0, 7);
          g.fill();
        }
      }
      palmier(g, -172, HAUT + 26, 74, '#263a2c', 3);
      palmier(g, 168, HAUT + 34, 86, '#22362a', 8);
      if (this.perdue()) {
        const p = 0.5 + 0.5 * Math.sin(this.t * 4);
        halo(g, 0, HAUT - 10, 70, '#ffe6b0', 0.15 + p * 0.1);
      }
    });
  }
  private champ(g: G, c: Champ) {
    const p = this.versBoite(c.x - c.w / 2, c.y + c.h / 2);
    g.fillStyle = `rgba(52,40,30,${1 - c.plein * 0.5})`;
    boite(g, p.x + 3, p.y + 3, c.w * U - 6, c.h * U - 6, 9);
    g.fill();
    g.fillStyle = `rgba(74,150,150,${0.55 * smooth(0.02, 0.4, c.plein) * (1 - smooth(0.7, 1, c.plein) * 0.6)})`;
    g.fill();
  }
  private epis(g: G, c: Champ) {
    const r = rng(Math.round(c.x * 7 + 50)),
      k = c.plein;
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 13; i++) {
        const p = this.versBoite(
            c.x - c.w / 2 + 0.22 + (i * (c.w - 0.44)) / 12,
            c.y + c.h / 2 - 0.34 - (j * (c.h - 0.5)) / 4,
          ),
          l = (5 + r() * 4) * (0.35 + smooth(0.1 + r() * 0.3, 1, k) * 2.1),
          a = Math.sin(this.t * 1.7 + i * 0.6 + j) * l * 0.12;
        g.strokeStyle = k > 0.96 ? (r() < 0.5 ? '#d8bb5a' : '#b7b04f') : k > 0.12 ? '#7fae52' : '#8a7346';
        g.lineWidth = 1.7;
        g.beginPath();
        g.moveTo(p.x, p.y + 4);
        g.quadraticCurveTo(p.x, p.y - l * 0.5, p.x + a, p.y - l);
        g.stroke();
      }
    if (this.pause) return;
    const m = this.versBoite(c.x, c.y - c.h / 2);
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(20,12,10,.5)';
    boite(g, m.x - 30, m.y + 6, 60, 0.1, 0);
    g.beginPath();
    g.moveTo(m.x - 28, m.y + 9);
    g.lineTo(m.x + 28, m.y + 9);
    g.stroke();
    g.strokeStyle = C.papier;
    if (k > 0.02) {
      g.beginPath();
      g.moveTo(m.x - 28, m.y + 9);
      g.lineTo(m.x - 28 + 56 * k, m.y + 9);
      g.stroke();
    }
  }
  private rocher(g: G, p: Pt, r: number) {
    const q = rng(Math.round(p.x + 400)),
      l: Pt[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2,
        d = r * (0.92 + q() * 0.2);
      l.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.94 });
    }
    const trace = (dx: number, dy: number, s: number) => {
      g.beginPath();
      l.forEach((z, i) =>
        i
          ? g.lineTo(p.x + (z.x - p.x) * s + dx, p.y + (z.y - p.y) * s + dy)
          : g.moveTo(p.x + (z.x - p.x) * s + dx, p.y + (z.y - p.y) * s + dy),
      );
      g.closePath();
    };
    g.fillStyle = 'rgba(15,8,8,.4)';
    trace(4, 7, 1.03);
    g.fill();
    g.fillStyle = degrade(g, p.y - r, p.y + r, [0, '#b9a08a'], [1, '#6d5a50']);
    trace(0, 0, 1);
    g.fill();
    g.fillStyle = 'rgba(255,238,210,.3)';
    trace(-r * 0.1, -r * 0.16, 0.66);
    g.fill();
  }
}
