/* Grèce, géométrie : mesurer la Terre avec un puits, un bâton et une ombre.
   Trois gestes : amener midi sur Syène, donner à la Terre la bonne taille, reporter l'angle autour du cercle. */
import { consigne, Experience, type G, type Pt } from '../../core/scene.ts';
import { RAD, TAU, clamp, damp, rng, smooth, wrapPi } from '../../core/math.ts';
import { C, ciel, degrade, etoiles, fond, grain, halo, ligne, rgba, texte } from '../../art/peinture.ts';
import { tx } from '../../game/i18n.ts';
import { note, son } from '../../sound/audio.ts';

/** Milliers séparés par une espace fine, que la police sait dessiner. */
const mille = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const A = 7.2 * RAD,
  ARC = 230;
export class Eratosthene extends Experience {
  de = 3;
  /** Manche 1 : angle entre le puits et le Soleil. */ rot = -1.2;
  /** Manche 2 : rayon de la Terre, l'arc entre les deux villes gardant sa longueur. */ r = 520;
  /** Manche 3 : parts reportées. */ parts = 0;
  private tenu = 0;
  private prev: Pt | null = null;
  private av = 0;
  private cran = 0;
  manche_(n: number) {
    this.tenu = 0;
    if (n === 0) this.rot = -1.25;
    if (n === 1) this.r = 720;
    if (n === 2) {
      this.parts = 1;
      this.av = 0;
    }
    consigne.value = `terre_${n + 1}`;
  }
  /** Angle au centre donné par la courbure choisie. */
  angle() {
    return ARC / this.r;
  }
  override down(p: Pt) {
    this.prev = p;
  }
  override move(p: Pt) {
    const a = this.prev!;
    this.prev = p;
    if (this.manche === 0) {
      const c = { x: -30, y: 40 };
      this.rot += wrapPi(Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(a.y - c.y, a.x - c.x));
      this.rot = wrapPi(this.rot);
    } else if (this.manche === 1) this.r = clamp(this.r * Math.exp((p.y - a.y) * 0.0052), 520, 4200);
    else {
      const c = { x: 0, y: 0 };
      if (Math.hypot(p.x, p.y) < 28) return;
      this.av += Math.abs(wrapPi(Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(a.y - c.y, a.x - c.x)));
      const n = Math.min(50, 1 + Math.floor(this.av / A));
      if (n > this.parts) {
        this.parts = n;
        son('tic');
        if (n % 5 === 0) note([60 + n / 5], 0.25);
      }
    }
    const k = Math.floor((this.manche === 0 ? this.rot * 14 : Math.log(this.r) * 12) || 0);
    if (this.manche < 2 && k !== this.cran) son('cran');
    this.cran = k;
  }
  override update(dt: number) {
    if (this.pause) {
      if (this.manche === 0) this.rot = damp(this.rot, 0, 6, dt);
      if (this.manche === 1) this.r = damp(this.r, ARC / A, 6, dt);
      return;
    }
    const juste =
      this.manche === 0
        ? Math.abs(this.rot) < 0.035
        : this.manche === 1
          ? Math.abs(this.angle() - A) < 0.35 * RAD
          : this.parts >= 50;
    this.tenu = juste ? this.tenu + dt : 0;
    if (this.tenu > (this.manche === 2 ? 0.2 : this.touching ? 0.55 : 0.2)) {
      note([64, 67, 71, 76], 0.5);
      void this.gagne(this.manche === 2 ? 2.4 : 1.7);
    }
  }
  override montre() {
    if (this.manche === 0) {
      const p: Pt[] = [];
      for (let i = 0; i <= 14; i++) {
        const a = this.rot * (1 - i / 14);
        p.push({ x: -30 + Math.cos(a) * 118, y: 40 + Math.sin(a) * 118 });
      }
      return { path: p, s: 1.7 };
    }
    if (this.manche === 1) {
      // la distance exacte qui donne la bonne courbure
      const d = clamp(Math.log(ARC / A / this.r) / 0.0052, -190, 190);
      return {
        path: [
          { x: 0, y: 20 - d / 2 },
          { x: 0, y: 20 + d / 2 },
        ],
        s: 1.2,
      };
    }
    const p: Pt[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI / 2 + this.parts * A + (i / 24) * TAU * 0.8;
      p.push({ x: Math.cos(a) * 118, y: Math.sin(a) * 118 });
    }
    return { path: p, s: 2.6 };
  }
  private rayons(g: G, y0: number, y1: number, dir: 'g' | 'b', x0: number, x1: number) {
    g.strokeStyle = 'rgba(255,224,150,.34)';
    g.lineWidth = 1.6;
    if (dir === 'g')
      for (let y = y0; y <= y1; y += 24) {
        g.beginPath();
        g.moveTo(x1, y);
        g.lineTo(x0, y);
        g.stroke();
      }
    else
      for (let x = x0; x <= x1; x += 27) {
        g.beginPath();
        g.moveTo(x, y0);
        g.lineTo(x, y1);
        g.stroke();
      }
  }
  private globe(g: G, r: number, rot: number) {
    const c = g.createRadialGradient(r * 0.35, -r * 0.1, r * 0.1, 0, 0, r);
    c.addColorStop(0, '#4c8fb5');
    c.addColorStop(1, '#1b4a72');
    g.fillStyle = c;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
    g.save();
    g.clip();
    g.rotate(rot);
    g.fillStyle = '#d9b877';
    g.beginPath();
    g.ellipse(r * 0.86, r * 0.1, r * 0.34, r * 0.72, 0.1, 0, 7);
    g.fill();
    g.fillStyle = '#c9a463';
    g.beginPath();
    g.ellipse(-r * 0.6, -r * 0.55, r * 0.35, r * 0.22, 0.7, 0, 7);
    g.ellipse(-r * 0.4, r * 0.62, r * 0.25, r * 0.3, 0.2, 0, 7);
    g.fill();
    g.restore();
    // la nuit, toujours à l'opposé du Soleil
    const o = g.createLinearGradient(-r, 0, r * 0.35, 0);
    o.addColorStop(0, 'rgba(6,14,34,.82)');
    o.addColorStop(0.62, 'rgba(6,14,34,.4)');
    o.addColorStop(1, 'rgba(6,14,34,0)');
    g.fillStyle = o;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
  }
  draw(g: G) {
    const { w, h } = this;
    fond(g, 'terre', w, h, (q) => {
      ciel(q, w, h, [0, '#0b1730'], [0.55, '#173456'], [1, '#0c1c38']);
      grain(q, w, h, 0.09);
    });
    etoiles(g, w, h, 90, 31, this.t);
    this.inBox(g, () => {
      if (this.manche === 0) this.m1(g);
      else if (this.manche === 1) this.m2(g);
      else this.m3(g);
    });
  }
  private m1(g: G) {
    const W = this.w / this.s / 2,
      R = 128;
    halo(g, W + 20, 40, 230, '#ffdf96', 0.95);
    this.rayons(g, -76, 160, 'g', -30, W + 20);
    g.save();
    g.translate(-30, 40);
    this.globe(g, R, this.rot);
    // le puits, très agrandi
    g.rotate(this.rot);
    const k = clamp(1 - Math.abs(this.rot) / 0.24);
    g.fillStyle = '#0c1526';
    g.fillRect(R - 56, -8, 58, 16);
    g.fillStyle = rgba('#ffe7a3', k);
    g.fillRect(R - 56, -8, 58, 16);
    if (k > 0.3) halo(g, R - 54, 0, 46, '#ffe7a3', k * 0.9);
    g.fillStyle = '#e9dcc0';
    for (const d of [-1, 1]) {
      g.fillRect(R - 56, d * 8 - 2, 58, 4);
      g.fillRect(R - 1, d * 8 - 4, 11, 8);
    }
    g.restore();
    const a = this.rot,
      nx = -30 + Math.cos(a) * (R + 34),
      ny = 40 + Math.sin(a) * (R + 34) + (Math.abs(a) < 0.3 ? 26 : 0);
    texte(g, tx({ fr: 'Syène', en: 'Syene' }), clamp(nx, -150, 150), ny, 17, C.papier);
  }
  private m2(g: G) {
    const W = this.w / this.s / 2 + 5,
      a = this.angle(),
      R = this.r,
      y0 = 60,
      cy = y0 + R,
      sx = 112;
    // le Soleil est si loin que ses rayons arrivent parallèles
    halo(g, sx, -470, 320, '#ffdf96', 0.7);
    this.rayons(g, -330, cy - Math.sqrt(Math.max(0, R * R - W * W)), 'b', sx - 27 * 12, sx + 27 * 4);
    g.save();
    g.beginPath();
    g.arc(sx, cy, R, 0, 7);
    g.fillStyle = degrade(g, y0, y0 + 300, [0, '#d8b674'], [0.14, '#b98a55'], [0.5, '#6a4a3f'], [1, '#2c2a38']);
    g.fill();
    g.clip();
    g.strokeStyle = 'rgba(40,24,24,.18)';
    g.lineWidth = 3;
    for (let k = 1; k < 7; k++) {
      g.beginPath();
      g.arc(sx, cy, R - k * 38, 0, 7);
      g.stroke();
    }
    g.restore();
    // le puits de Syène : la lumière touche le fond
    g.fillStyle = '#ffe9ae';
    g.fillRect(sx - 9, y0 - 2, 18, 92);
    halo(g, sx, y0 + 88, 44, '#ffe9ae', 0.8);
    g.fillStyle = '#efe2c6';
    g.fillRect(sx - 14, y0 - 11, 5, 102);
    g.fillRect(sx + 9, y0 - 11, 5, 102);
    // Alexandrie : un bâton planté droit vers le ciel de là-bas
    const ax = sx - Math.sin(a) * R,
      ay = cy - Math.cos(a) * R;
    g.save();
    g.translate(ax, ay);
    g.rotate(-a);
    const H = 150,
      om = Math.tan(a) * H,
      vrai = Math.tan(A) * H;
    // ombre mesurée, tracée au sol
    g.fillStyle = 'rgba(16,18,36,.78)';
    g.beginPath();
    g.moveTo(0, -1);
    g.lineTo(-om, 1 + (om * om) / (2 * R));
    g.lineTo(-om, 7 + (om * om) / (2 * R));
    g.lineTo(0, 6);
    g.fill();
    g.strokeStyle = '#f4ecdd';
    g.lineCap = 'round';
    g.lineWidth = 6;
    ligne(g, [
      [0, 0],
      [0, -H],
    ]);
    g.stroke();
    // le rayon qui frôle la pointe
    g.strokeStyle = 'rgba(255,214,122,.95)';
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    ligne(g, [
      [0, -H],
      [-om, 2],
    ]);
    g.stroke();
    g.setLineDash([]);
    g.restore();
    texte(g, tx({ fr: 'Alexandrie', en: 'Alexandria' }), clamp(ax, -140, 60), ay - H - 22, 17, C.papier);
    texte(g, tx({ fr: 'Syène', en: 'Syene' }), sx + 4, y0 - 30, 17, C.papier);
    // la loupe : l'ombre au sol et la marque relevée sur place
    const lx = -104,
      ly = 214,
      lr = 74,
      z = 3.1;
    g.save();
    g.beginPath();
    g.arc(lx, ly, lr, 0, 7);
    g.fillStyle = '#d9bb80';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(80,50,34,.16)';
    const r = rng(2);
    for (let i = 0; i < 60; i++) g.fillRect(lx - lr + r() * lr * 2, ly - lr + r() * lr * 2, 3, 2);
    const bx = lx + 46,
      ok = smooth(0.6 * RAD, 0.2 * RAD, Math.abs(a - A));
    g.fillStyle = '#2a2433';
    g.fillRect(bx - om * z, ly - 9, om * z, 18);
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.arc(bx, ly, 13, 0, 7);
    g.fill();
    g.strokeStyle = ok > 0.5 ? '#2f7d5c' : '#a63d2a';
    g.lineWidth = 4;
    ligne(g, [
      [bx - vrai * z, ly - 30],
      [bx - vrai * z, ly + 30],
    ]);
    g.stroke();
    g.restore();
    g.strokeStyle = C.or;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(lx, ly, lr, 0, 7);
    g.stroke();
    g.restore();
    // la Terre entière, à l'échelle
    const pr = clamp(R * 0.033, 11, 70);
    g.save();
    g.translate(92, 236);
    this.globe(g, pr, 0);
    g.restore();
  }
  private m3(g: G) {
    const R = 140;
    halo(g, 0, 0, 260, '#4f86ad', 0.35);
    g.save();
    this.globe(g, R, 0.4);
    for (let i = 0; i < 50; i++) {
      const a0 = -Math.PI / 2 + i * A,
        on = i < this.parts;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, on ? R + 7 : R, a0, a0 + A);
      g.closePath();
      if (on) {
        g.fillStyle = i ? (i % 2 ? 'rgba(236,186,98,.94)' : 'rgba(247,208,132,.94)') : '#fff3d2';
        g.fill();
      }
      g.strokeStyle = on ? 'rgba(70,40,20,.35)' : 'rgba(255,240,210,.14)';
      g.lineWidth = 1;
      g.stroke();
    }
    g.restore();
    texte(g, String(this.parts), 0, -4, 60, this.parts > 24 ? '#4a2c1c' : C.papier);
    texte(
      g,
      tx({ fr: `${mille(this.parts * 5000)} stades`, en: `${mille(this.parts * 5000)} stadia` }),
      0,
      -188,
      25,
      C.papier,
    );
  }
}
