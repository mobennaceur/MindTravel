/* Égypte, architecture : tirer un colosse sur le sable. Trop sec, il s'enfonce ; trop mouillé, il colle.
   Le frottement suit l'allure mesurée par Fall et ses collègues en 2014 ; les vitesses sont réglées pour le jeu. */
import { consigne, Experience, type G, type Pt } from '../../core/scene.ts';
import { clamp, lerp, rng, smooth } from '../../core/math.ts';
import {
  C,
  boite,
  ciel,
  colline,
  colosse,
  fond,
  grain,
  halo,
  ligne,
  mix,
  passant,
  relief,
  rgba,
} from '../../art/peinture.ts';
import { pyramide } from '../../art/paysages.ts';
import { bruit, note, son } from '../../sound/audio.ts';

const PAS = 5,
  SOL = 96,
  LONG = 118;
/** Frottement selon l'eau : 1 à sec, le plus bas pour la juste dose, plus haut que 1 une fois détrempé. */
export const frottement = (m: number) =>
  m < 1 ? lerp(1, 0.42, smooth(0, 0.85, m)) : lerp(0.42, 1.22, smooth(1.25, 2.1, m));

export class Traineau extends Experience {
  de = 3;
  eau = new Float32Array(1);
  /** Soif du sable, par case : le sable clair boit davantage. */ soif = new Float32Array(1);
  x = 0;
  v = 0;
  long = 900;
  temps = 0;
  limite = 60;
  verse = false;
  f = 1;
  pas = 0;
  gouttes: { x: number; y: number; vx: number; vy: number }[] = [];
  grains: { x: number; y: number; vx: number; vy: number; a: number }[] = [];
  nuit = false;
  private r = rng(4);
  manche_(n: number) {
    this.long = [820, 1180, 1500][n]!;
    this.limite = [54, 60, 66][n]!;
    const N = Math.ceil((this.long + 700) / PAS);
    this.eau = new Float32Array(N);
    this.soif = new Float32Array(N).fill(1);
    if (n)
      for (let i = 0; i < N; i++) {
        const b = Math.floor((i * PAS) / (n > 1 ? 150 : 210));
        this.soif[i] = [1, 1.9, 1, 0.55][b % (n > 1 ? 4 : 2)]!;
      }
    this.x = this.v = this.temps = 0;
    this.nuit = this.verse = false;
    this.gouttes = [];
    this.grains = [];
    consigne.value = n === 0 ? 'traineau_1' : n === 1 ? 'traineau_2' : 'traineau_3';
  }
  /** Avant du traîneau, où l'homme verse. */
  private get proue() {
    return this.x + LONG + 16;
  }
  private moyenne() {
    let s = 0;
    const a = Math.floor((this.x + 10) / PAS),
      b = Math.floor((this.x + LONG) / PAS);
    for (let i = a; i <= b; i++) s += frottement(this.eau[i]!);
    return s / (b - a + 1);
  }
  /** Eau devant la proue, là où elle vient de tomber. */
  devant() {
    return this.eau[Math.floor((this.proue - 6) / PAS)] ?? 0;
  }
  override down() {
    this.verse = true;
  }
  override up() {
    this.verse = false;
  }
  override update(dt: number) {
    if (this.nuit) this.verse = false;
    if (this.verse && !this.pause) {
      const c = this.proue / PAS,
        k = (1.5 + this.v * 0.062) * dt;
      for (let i = Math.floor(c - 3); i <= c + 3; i++)
        if (i >= 0 && i < this.eau.length)
          this.eau[i] = Math.min(2.2, this.eau[i]! + (k * (1 - Math.abs(i - c) / 4)) / this.soif[i]!);
      for (let n = 0; n < 2; n++)
        this.gouttes.push({
          x: this.proue - 7 + this.r() * 5,
          y: SOL - 42,
          vx: 12 + this.r() * 26,
          vy: 20 + this.r() * 20,
        });
    }
    bruit('eau', this.verse && !this.pause ? 0.5 : 0, 1500);
    for (const d of this.gouttes) {
      d.vy += 420 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.gouttes = this.gouttes.filter((d) => d.y < SOL);
    this.f = this.moyenne();
    const v = this.pause ? 0 : clamp((1.1 - this.f) * 100, 9, 68);
    this.v += (v - this.v) * Math.min(1, dt * 2.2);
    this.x += this.v * dt;
    this.pas += this.v * dt * 0.13;
    bruit('sable', clamp(this.v / 60) * 0.12 + (this.f > 0.85 && !this.pause ? 0.16 : 0), 320 + this.v * 5);
    if (!this.pause && this.f > 0.8 && this.r() < dt * 26)
      this.grains.push({
        x: this.x + LONG + this.r() * 8,
        y: SOL - 3,
        vx: 12 + this.r() * 20,
        vy: -20 - this.r() * 22,
        a: 1,
      });
    for (const d of this.grains) {
      d.vy += 130 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.a -= dt * 1.5;
    }
    this.grains = this.grains.filter((d) => d.a > 0);
    if (this.pause || this.nuit) return;
    this.temps += dt;
    if (this.x >= this.long) {
      note([62, 69, 74, 78], 0.5);
      void this.gagne(2);
    } else if (this.temps > this.limite) {
      this.nuit = true;
      consigne.value = 'traineau_nuit';
      son('non');
      void this.flow.wait(2.6).then(() => this.start(this.manche));
    }
  }
  override montre() {
    const p = { x: 60, y: 210 };
    return this.verse || this.nuit || this.devant() > 0.7 ? null : { path: [p, p], s: this.v > 30 ? 0.9 : 0.6 };
  }
  draw(g: G) {
    const { w, h } = this,
      hor = this.oy + SOL * this.s,
      jour = clamp(this.temps / this.limite);
    fond(g, 'traineau', w, h, (q) => {
      ciel(q, w, h, [0, '#6d9bb0'], [0.35, '#c9c9b4'], [0.58, '#f2d9a6'], [1, '#e7bd80']);
      grain(q, w, h, 0.08);
    });
    // plans lointains, à des vitesses différentes
    const lo = (key: string, k: number, H: number, f: (q: G, L: number, H: number) => void) => {
      const L = w * 2,
        d = (this.x * k * this.s) % L;
      for (const i of [0, 1]) fond(g, key, L, H, (q) => f(q, L, H), i * L - d, hor - H + 2);
    };
    lo('tr-loin', 0.05, h * 0.3, (q, L, H) => {
      pyramide(q, L * 0.33, H * 0.94, w * 0.42, '#e3bd8c', '#bd9478');
      pyramide(q, L * 0.5, H * 0.94, w * 0.28, '#e6c391', '#c49b7c');
      const per = relief(3, H * 0.9, 8, 120);
      colline(q, L, H, (x) => lerp(per(x), per(x - L), smooth(L * 0.8, L, x)), '#dcb27c');
    });
    lo('tr-pres', 0.3, h * 0.12, (q, L, H) => {
      const per = relief(8, H * 0.62, 11, 100);
      colline(q, L, H, (x) => lerp(per(x), per(x - L), smooth(L * 0.8, L, x)), '#d3a062');
    });
    this.inBox(g, () => {
      const W = w / this.s / 2 + 10,
        cam = this.x - 36,
        B = h / this.s;
      g.save();
      g.translate(-cam - 195, 0); // la caméra : le convoi garde sa place à l'écran
      const x0 = cam + 195 - W,
        x1 = x0 + W * 2 + 20;
      // sable en coupe
      const l = g.createLinearGradient(0, SOL, 0, SOL + 230);
      l.addColorStop(0, '#d9ab6b');
      l.addColorStop(0.25, '#c08a50');
      l.addColorStop(1, '#6e4a37');
      g.fillStyle = l;
      g.fillRect(x0, SOL, x1 - x0, B);
      // lentilles de sable clair, qui boit, et d'argile, qui retient
      if (this.manche) {
        const L = this.manche > 1 ? 150 : 210,
          k = this.manche > 1 ? 4 : 2;
        for (let b = Math.max(0, Math.floor(x0 / L)); b * L < x1; b++) {
          const so = [1, 1.9, 1, 0.55][b % k]!;
          if (so === 1) continue;
          g.fillStyle = so > 1 ? '#f2d8a3' : '#87593f';
          g.beginPath();
          g.moveTo(b * L, SOL);
          g.bezierCurveTo(b * L + L * 0.1, SOL + 46, (b + 1) * L - L * 0.1, SOL + 46, (b + 1) * L, SOL);
          g.fill();
        }
      }
      // l'eau descend dans le sable : tache douce, reflets quand il est noyé
      const e = this.eau,
        i0 = Math.max(0, Math.floor(x0 / PAS)),
        i1 = Math.min(e.length, Math.ceil(x1 / PAS)),
        moy = (i: number) => {
          let s = 0,
            n = 0;
          for (let q = -4; q <= 4; q++) {
            const p = 5 - Math.abs(q);
            s += (e[i + q] ?? 0) * p;
            n += p;
          }
          return s / n;
        };
      const prof = (m: number) => (m < 0.02 ? 0 : 6 + Math.min(m, 1.6) * 22);
      let m0 = moy(i0);
      for (let i = i0; i < i1; i++) {
        const m = m0;
        m0 = moy(i + 1);
        if (m < 0.02) continue;
        const x = i * PAS,
          noye = clamp((m - 1.25) * 1.5);
        g.fillStyle = rgba(mix('#7d4a2a', '#3d6468', noye), clamp(m * 1.1) * 0.42);
        for (const k of [1, 0.74, 0.46]) {
          ligne(
            g,
            [
              [x, SOL],
              [x + PAS + 0.3, SOL],
              [x + PAS + 0.3, SOL + prof(m0) * k],
              [x, SOL + prof(m) * k],
            ],
            true,
          );
          g.fill();
        }
        if (noye > 0.1) {
          g.fillStyle = `rgba(196,232,230,${noye})`;
          g.fillRect(x, SOL - 1.5, PAS + 0.4, 2.6);
        }
      }
      g.strokeStyle = 'rgba(110,70,44,.25)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        for (let x = x0; x < x1; x += 12) {
          const y = SOL + 48 + k * 36 + Math.sin(x * 0.012 + k * 2) * 8;
          if (x === x0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      // arrivée : un pylône
      const a = this.long + LONG + 230;
      if (a < x1 + 160) {
        for (const d of [0, 116]) {
          g.fillStyle = d ? '#c4925c' : '#d9aa70';
          ligne(
            g,
            [
              [a + d, SOL],
              [a + 12 + d, SOL - 190],
              [a + 78 + d, SOL - 190],
              [a + 90 + d, SOL],
            ],
            true,
          );
          g.fill();
          g.fillStyle = 'rgba(120,72,42,.35)';
          for (let k = 0; k < 4; k++) g.fillRect(a + 24 + d, SOL - 160 + k * 34, 42, 3);
          g.fillStyle = '#e6bd84';
          g.fillRect(a + 7 + d, SOL - 197, 76, 9);
        }
        g.fillStyle = '#a2703f';
        g.fillRect(a + 88, SOL - 128, 32, 14);
        halo(g, a + 104, SOL - 50, 70, '#fff0c0', 0.6);
      }
      this.drawConvoi(g);
      for (const d of this.gouttes) {
        g.fillStyle = 'rgba(206,238,240,.9)';
        g.fillRect(d.x, d.y, 1.8, 6);
      }
      for (const d of this.grains) {
        g.fillStyle = rgba('#e9c287', d.a);
        g.fillRect(d.x, d.y, 2.6, 2.6);
      }
      g.restore();
    });
    // le soleil baisse : il faut arriver avant la nuit
    const n = smooth(0.35, 1, jour);
    if (n > 0) {
      g.fillStyle = rgba('#7a2f2c', n * 0.26);
      g.fillRect(0, 0, w, h);
      g.fillStyle = rgba('#101d3a', smooth(0.7, 1, jour) * 0.6);
      g.fillRect(0, 0, w, h);
    }
    const q = 1 - jour,
      sx = w * (0.12 + 0.76 * jour),
      sy = this.oy - (150 + Math.sin(jour * Math.PI) * 70) * this.s;
    halo(g, sx, sy, 60, '#fff0bd', 0.7);
    g.fillStyle = mix('#ff9a55', '#fff6da', q);
    g.beginPath();
    g.arc(sx, sy, 15, 0, 7);
    g.fill();
    this.jauge(g);
  }
  /** L'état du sable sous le traîneau : la bonne dose est au milieu. */
  private jauge(g: G) {
    this.inBox(g, () => {
      const m = clamp(this.devant() / 2),
        y = 262,
        L = 220;
      g.fillStyle = 'rgba(40,24,18,.38)';
      boite(g, -L / 2 - 8, y - 11, L + 16, 22, 11);
      g.fill();
      const l = g.createLinearGradient(-L / 2, 0, L / 2, 0);
      l.addColorStop(0, '#f0cf96');
      l.addColorStop(0.42, '#a8693b');
      l.addColorStop(0.62, '#a8693b');
      l.addColorStop(1, '#4f7f86');
      g.fillStyle = l;
      boite(g, -L / 2, y - 4, L, 8, 4);
      g.fill();
      g.strokeStyle = C.papier;
      g.lineWidth = 2;
      boite(g, -L / 2 + L * 0.39, y - 8, L * 0.25, 16, 8);
      g.stroke();
      g.fillStyle = C.papier;
      g.beginPath();
      g.arc(-L / 2 + L * m, y, 7, 0, 7);
      g.fill();
    });
  }
  private drawConvoi(g: G) {
    const x = this.x,
      y = SOL + (this.f > 0.8 ? 3 : 0),
      tir = 0.55 + clamp(this.f) * 0.5;
    // ombre
    g.fillStyle = 'rgba(70,38,24,.28)';
    g.beginPath();
    g.ellipse(x + 60, SOL + 2, 82, 6, 0, 0, 7);
    g.fill();
    // bourrelet de sable sec
    if (this.f > 0.72) {
      g.fillStyle = '#dcb074';
      g.beginPath();
      g.ellipse(x + LONG + 6, SOL + 1, 18, 13 * smooth(0.72, 1, this.f) + 1, 0, Math.PI, 0);
      g.fill();
    }
    g.strokeStyle = '#54331f';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - 6, y - 5);
    g.lineTo(x + LONG - 16, y - 5);
    g.quadraticCurveTo(x + LONG + 4, y - 5, x + LONG + 8, y - 20);
    g.stroke();
    colosse(g, x + 2, y - 10, 0.94);
    // cordages
    g.strokeStyle = '#6f4d2e';
    g.lineWidth = 2.2;
    for (const [a, b, c, d] of [
      [0, -8, 14, -78],
      [106, -10, 74, -66],
    ] as const) {
      ligne(g, [
        [x + a, y + b],
        [x + c, y + d],
      ]);
      g.stroke();
    }
    // l'homme à la jarre
    passant(g, x + LONG - 8, y - 14, 50, { c: '#6b3f28', bras: this.verse ? [24, -58] : [18, -66] });
    g.save();
    g.translate(x + LONG + 4, y - 45);
    g.rotate(this.verse ? 1.75 : 0.1);
    g.fillStyle = '#b5623b';
    g.beginPath();
    g.ellipse(0, 0, 6, 8.5, 0, 0, 7);
    g.fill();
    g.fillRect(-3, -11, 6, 5);
    g.restore();
    // la corde et les haleurs
    const n = 5,
      fx = x + LONG + 66 + n * 27;
    g.strokeStyle = '#8c673f';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x + LONG + 6, y - 14);
    g.lineTo(fx, SOL - 37);
    g.stroke();
    for (let i = 0; i < n; i++)
      passant(g, x + LONG + 50 + i * 28, SOL, 60 - (i % 2) * 3, {
        k: this.pas + i * 1.1,
        tire: this.nuit || this.pause ? 0 : tir,
        c: i % 2 ? '#74452c' : '#633a26',
      });
  }
  /** Coordonnée affichée du seau, pour les essais. */
  seau(): Pt {
    return { x: 60, y: 210 };
  }
}
