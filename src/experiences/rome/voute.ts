/* Rome, génie civil : des pierres en coin, un cintre de bois, et rien pour coller. Une fois le bois retiré, la physique décide. */
import { consigne, Experience, type G, type Geste, type Pt } from '../../core/scene.ts';
import { clamp, damp, easeInOut, smooth } from '../../core/math.ts';
import { ciel, colline, fond, grain, halo, ligne, mix, reflets, relief } from '../../art/peinture.ts';
import { cypres } from '../../art/paysages.ts';
import { note, son } from '../../sound/audio.ts';
import { centre, Chantier, taille, type Arc, type Piece } from './arc.ts';

interface Pierre {
  t: Piece['t'];
  x: number;
  y: number;
  a: number;
  hx: number;
  hy: number;
  /** Place occupée : numéro de claveau, ou −1 et −2 pour les contreforts. */ sur: number | null;
}
export const PLANS: { arc: Arc; pierres: Piece['t'][] }[] = [
  { arc: { n: 5, ri: 88, ro: 134, cy: 30, libres: false, sol: 150, pilier: 46 }, pierres: ['v', 'v', 'v', 'v', 'v'] },
  {
    arc: { n: 7, ri: 92, ro: 138, cy: 34, libres: false, sol: 150, pilier: 46 },
    pierres: ['v', 'r', 'v', 'v', 'v', 'v', 'r', 'v', 'v', 'v'],
  },
  {
    arc: { n: 7, ri: 80, ro: 118, cy: 10, libres: true, sol: 150, pilier: 22 },
    pierres: ['v', 'v', 'v', 'c', 'v', 'v', 'v', 'c', 'v'],
  },
];
export class Voute extends Experience {
  de = 3;
  arc = PLANS[0]!.arc;
  pierres: Pierre[] = [];
  prise: Pierre | null = null;
  /** Descente du cintre, 0 à 1. */ cintre = 0;
  private tire: Pt | null = null;
  chantier: Chantier | null = null;
  phase: 'pose' | 'bois' | 'essai' | 'chute' | 'tient' = 'pose';
  private temps = 0;
  char = -260;
  private secousse = 0;
  manche_(n: number) {
    const P = PLANS[n]!;
    this.arc = P.arc;
    const l = P.pierres.length,
      c = l > 7 ? Math.ceil(l / 2) : l;
    this.pierres = P.pierres.map((t, i) => {
      const r = Math.floor(i / c),
        k = r ? l - c : c,
        hx = ((i % c) - (k - 1) / 2) * Math.min(66, 372 / k),
        hy = l > 7 ? 213 + r * 62 : 238;
      return { t, x: hx, y: 430, a: 0, hx, hy, sur: null };
    });
    this.prise = this.tire = this.chantier = null;
    this.cintre = this.temps = this.secousse = 0;
    this.char = -270;
    this.phase = 'pose';
    consigne.value = n === 1 ? 'voute_2' : n === 2 ? 'voute_3' : 'voute_1';
  }
  /** Toutes les places, claveaux puis contreforts. */
  places() {
    const a = this.arc,
      o: { id: number; x: number; y: number; a: number }[] = [];
    for (let i = 0; i < a.n; i++) o.push({ id: i, ...centre(a, i) });
    if (a.libres) {
      const H = (a.sol - a.cy) * 0.9;
      for (const d of [-1, 1]) o.push({ id: d < 0 ? -1 : -2, x: d * (a.ri + a.pilier + 20.3), y: a.sol - H / 2, a: 0 });
    }
    return o;
  }
  private va(p: Pierre, id: number) {
    return (p.t === 'c') === id < 0;
  }
  override down(p: Pt) {
    if (this.phase === 'pose' || this.phase === 'bois') {
      let m = 34;
      this.prise = null;
      for (const q of this.pierres) {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < m) {
          m = d;
          this.prise = q;
        }
      }
      if (this.prise) {
        if (this.prise.sur !== null && this.phase === 'bois') {
          this.phase = 'pose';
          consigne.value = null;
        }
        this.prise.sur = null;
        son('prend');
        return;
      }
    }
    if (this.phase === 'bois' && Math.abs(p.x) < this.arc.ri && p.y > this.arc.cy - this.arc.ri) this.tire = p;
  }
  override move(p: Pt) {
    if (this.prise) {
      this.prise.x = p.x;
      this.prise.y = p.y - 34;
    } else if (this.tire) {
      this.cintre = clamp((p.y - this.tire.y) / 90);
      if (this.cintre >= 1) {
        this.tire = null;
        this.decintre();
      }
    }
  }
  override up() {
    const q = this.prise;
    this.prise = null;
    this.tire = null;
    if (!q) return;
    let m = 48,
      id: number | null = null;
    for (const c of this.places()) {
      const d = Math.hypot(c.x - q.x, c.y - q.y);
      if (d < m && this.va(q, c.id) && !this.pierres.some((z) => z.sur === c.id)) {
        m = d;
        id = c.id;
      }
    }
    if (id === null) return;
    q.sur = id;
    son('pierre');
    this.plein();
  }
  /** Toutes les places de l'arc sont prises : on peut ôter le bois, même sans contreforts. */
  private plein() {
    let n = 0;
    for (let i = 0; i < this.arc.n; i++) if (this.pierres.some((z) => z.sur === i)) n++;
    if (n === this.arc.n) {
      this.phase = 'bois';
      consigne.value = 'voute_bois';
    }
  }
  private decintre() {
    const pl = Array.from({ length: this.arc.n }, (_, i) => {
      const q = this.pierres.find((z) => z.sur === i);
      return q ? (q.t as 'v' | 'r') : null;
    });
    this.chantier = new Chantier(this.arc, pl, [
      this.pierres.some((z) => z.sur === -1),
      this.pierres.some((z) => z.sur === -2),
    ]);
    this.phase = 'essai';
    this.temps = 0;
    consigne.value = null;
    son('creuse');
  }
  override update(dt: number) {
    this.secousse = Math.max(0, this.secousse - dt * 2);
    for (const q of this.pierres) {
      if (q === this.prise) {
        q.a = damp(q.a, q.x === 0 ? 0 : this.incline(q), 10, dt);
        continue;
      }
      const c = q.sur !== null ? this.places().find((z) => z.id === q.sur)! : null;
      q.x = damp(q.x, c ? c.x : q.hx, 14, dt);
      q.y = damp(q.y, c ? c.y : q.hy, 14, dt);
      q.a = damp(q.a, c ? c.a : 0, 14, dt);
    }
    if (this.phase === 'bois' && !this.tire) this.cintre = damp(this.cintre, 0, 8, dt);
    const ch = this.chantier;
    if (!ch) return;
    this.temps += dt;
    if (this.phase === 'essai') {
      this.char = -270 + easeInOut(clamp((this.temps - 1.3) / 3.6)) * 540;
      ch.charge = Math.abs(this.char) < this.arc.ro ? 3 : 0;
      ch.cx = this.char;
    }
    // le pont tient : le passage continue
    if (this.phase === 'tient') {
      this.char += dt * 62;
      if (this.char > 330) this.char = -330;
    }
    ch.pas(dt);
    if (this.phase === 'essai') {
      const v = ch.corps.some((c) => c.t !== 'c' && (ch.bouge() > 9 || ch.pose(c).y > this.arc.sol + 20));
      if (v) {
        this.phase = 'chute';
        this.temps = 0;
        this.secousse = 1;
        ch.charge = 0;
        son('pierre');
        consigne.value = 'voute_tombe';
        void this.flow.wait(2.3).then(() => {
          // les pierres justes reviennent en place, le reste au chantier
          this.chantier = null;
          this.cintre = 0;
          this.phase = 'pose';
          for (const q of this.pierres) if (q.t === 'r') q.sur = null;
          consigne.value = this.manche === 1 ? 'voute_2' : this.manche === 2 ? 'voute_pousse' : 'voute_1';
          this.plein();
          if (this.phase === ('bois' as string)) consigne.value = this.arc.libres ? 'voute_pousse' : 'voute_bois';
        });
      } else if (this.temps > 5.1) {
        this.phase = 'tient';
        note([60, 63, 67, 72, 75], 0.5);
        void this.gagne(1.6);
      }
    }
  }
  /** Un claveau tenu en main s'oriente déjà comme sa place la plus proche. */
  private incline(q: Pierre) {
    let m = 90,
      a = 0;
    for (const c of this.places()) {
      const d = Math.hypot(c.x - q.x, c.y - q.y);
      if (d < m && this.va(q, c.id)) {
        m = d;
        a = c.a;
      }
    }
    return a;
  }
  override montre(): Geste | null {
    if (this.phase === 'pose' || this.phase === 'bois') {
      const mauvais = this.pierres.find((q) => q.t === 'r' && q.sur !== null);
      if (mauvais)
        return {
          path: [
            { x: mauvais.x, y: mauvais.y },
            { x: mauvais.hx, y: mauvais.hy + 34 },
          ],
          s: 1.2,
          tient: { leve: 34, dessine: (g) => this.bloc(g, this.forme('r'), '#e6cfa8') },
        };
      const pr = this.places().filter((c) => !this.pierres.some((z) => z.sur === c.id));
      // des pieds vers la clé ; les contreforts d'abord
      pr.sort((a, b) => a.id - b.id || b.y - a.y);
      pr.sort((a, b) => (a.id < 0 ? 0 : 1) - (b.id < 0 ? 0 : 1) || b.y - a.y);
      const c = pr[0];
      if (c) {
        const q = this.pierres.find((z) => z.sur === null && (z.t === 'c') === c.id < 0 && z.t !== 'r');
        if (q)
          return {
            path: [
              { x: q.x, y: q.y },
              { x: c.x, y: c.y + 34 },
            ],
            s: 1.5,
            tient: {
              leve: 34,
              dessine: (g) => {
                // la pierre s'incline en approchant de sa place
                const d = this.doigt()!;
                g.rotate(c.a * clamp(1.15 - Math.hypot(d.x - c.x, d.y - 34 - c.y) / 130));
                this.bloc(g, this.forme(q.t), q.t === 'c' ? '#c7a47c' : '#e6cfa8');
              },
            },
          };
      }
      if (this.phase === 'bois')
        return {
          path: [
            { x: 0, y: this.arc.cy - 20 },
            { x: 0, y: this.arc.cy + 85 },
          ],
          s: 1.1,
        };
    }
    return null;
  }
  private bloc(g: G, f: [number, number][], c: string) {
    g.beginPath();
    f.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = 'rgba(94,60,44,.75)';
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    g.stroke();
    // chant éclairé
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(255,246,222,.55)';
    g.lineWidth = 4;
    ligne(g, [f[1]!, f[2]!]);
    g.stroke();
    g.restore();
  }
  private forme(t: Piece['t'] | 'p'): [number, number][] {
    const a = this.arc;
    if (t === 'v') {
      // claveau posé à plat, large en haut
      const p = Math.PI / a.n / 2,
        m = (a.ri + a.ro) / 2,
        q = (r: number, s: number): [number, number] => [Math.sin(s) * r, m - Math.cos(s) * r];
      return [q(a.ri, -p), q(a.ro, -p), q(a.ro, p), q(a.ri, p)];
    }
    if (t === 'c') {
      const h = (a.sol - a.cy) * 0.45;
      return [
        [-20, h],
        [-20, -h],
        [20, -h],
        [20, h],
      ];
    }
    const s = taille(a),
      l = s.l * 0.27,
      h = s.h * 0.5;
    return [
      [-l, h],
      [-l, -h],
      [l, -h],
      [l, h],
    ];
  }
  draw(g: G) {
    const { w, h } = this,
      a = this.arc,
      ySol = this.oy + a.sol * this.s;
    fond(g, 'voute' + this.manche, w, h, (q) => {
      ciel(q, w, h, [0, '#6d4b5c'], [0.3, '#c67b66'], [0.52, '#f1bf8b'], [1, '#eeb67f']);
      halo(q, w * 0.2, h * 0.36, w * 0.8, '#ffe8b8', 0.7);
      colline(q, w, h, relief(4, ySol - 90 * this.s, 26, 140), '#cf8f74');
      colline(q, w, h, relief(8, ySol - 50 * this.s, 18, 110), '#ad6c5d');
      for (let i = 0; i < 6; i++)
        cypres(
          q,
          w * (0.05 + i * 0.045 + (i > 2 ? 0.66 : 0)),
          ySol - (44 - (i % 3) * 5) * this.s,
          h * (0.07 + (i % 3) * 0.018),
          '#5d4a4e',
        );
      q.fillStyle = '#54808a';
      q.fillRect(0, ySol - 20 * this.s, w, h);
      grain(q, w, h, 0.09);
    });
    reflets(g, 0, ySol - 12 * this.s, w, 34 * this.s, this.t, '#ffe1b4', 16, 5);
    this.inBox(g, () => {
      const W = w / this.s / 2 + 4;
      g.save();
      g.translate(Math.sin(this.secousse * 40) * this.secousse * 5, 0);
      // rives
      const bord = a.ri + a.pilier + (a.libres ? 46 : 0);
      for (const d of [-1, 1]) {
        g.fillStyle = '#7d5244';
        ligne(
          g,
          [
            [d * W, a.libres ? a.sol - 60 : a.cy - 12],
            [d * (bord + 16), a.libres ? a.sol - 44 : a.cy - 6],
            [d * (bord - 2), a.sol + 2],
            [d * W, a.sol + 2],
          ],
          true,
        );
        g.fill();
      }
      g.fillStyle = '#4d3634';
      g.fillRect(-W, a.sol, W * 2, 400);
      g.fillStyle = '#6a4a42';
      g.fillRect(-W, a.sol, W * 2, 5);
      const ch = this.chantier,
        T = '#e6cfa8',
        pose = (t: 'p' | 'c' | 'v' | 'r', i: number) => ch?.corps.find((c) => c.t === t && c.i === i);
      // piliers
      const H = a.sol - a.cy;
      for (const d of [-1, 1]) {
        const c = pose('p', d),
          p = c && ch ? ch.pose(c) : { x: d * (a.ri + a.pilier / 2), y: a.cy + H / 2, a: 0 };
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        const l = a.pilier / 2;
        for (let k = 0; k < 4; k++)
          this.bloc(
            g,
            [
              [-l, -H / 2 + ((k + 1) * H) / 4],
              [-l, -H / 2 + (k * H) / 4],
              [l, -H / 2 + (k * H) / 4],
              [l, -H / 2 + ((k + 1) * H) / 4],
            ],
            mix('#cdb08a', '#b8946f', k / 4),
          );
        g.restore();
      }
      // cintre de bois
      if (this.phase !== 'tient' && this.phase !== 'chute' && !(this.phase === 'essai' && this.temps > 0.5)) {
        const y = this.cintre * 90 + (this.phase === 'essai' ? this.temps * 260 : 0);
        g.save();
        g.beginPath();
        g.rect(-W, -320, W * 2, a.sol + 320);
        g.clip();
        g.translate(0, y);
        g.strokeStyle = '#8b5a34';
        g.lineWidth = 9;
        g.beginPath();
        g.arc(0, a.cy, a.ri - 5.5, Math.PI, 0);
        g.closePath();
        g.stroke();
        g.lineWidth = 6;
        for (const t of [-0.62, 0, 0.62]) {
          ligne(g, [
            [0, a.cy],
            [Math.sin(t) * (a.ri - 8), a.cy - Math.cos(t) * (a.ri - 8)],
          ]);
          g.stroke();
        }
        for (const x of [-a.ri + 22, a.ri - 22]) {
          ligne(g, [
            [x, a.cy],
            [x, a.sol + 60],
          ]);
          g.stroke();
        }
        if (this.phase === 'bois') {
          const p = Math.sin(this.t * 4) * 3;
          g.fillStyle = '#ffe9b4';
          g.beginPath();
          g.arc(0, a.cy, 17, 0, 7);
          g.fill();
          g.strokeStyle = '#7b4a35';
          g.lineWidth = 3;
          g.lineCap = 'round';
          ligne(g, [
            [-6, a.cy - 3 + p],
            [0, a.cy + 4 + p],
            [6, a.cy - 3 + p],
          ]);
          g.stroke();
        }
        g.restore();
      }
      // places à remplir
      if (this.phase === 'pose')
        for (const c of this.places()) {
          if (this.pierres.some((z) => z.sur === c.id)) continue;
          const v = this.prise && this.va(this.prise, c.id) && Math.hypot(c.x - this.prise.x, c.y - this.prise.y) < 48;
          g.save();
          g.translate(c.x, c.y);
          g.rotate(c.a);
          g.setLineDash([4, 5]);
          g.strokeStyle = v ? '#fff3cf' : 'rgba(255,243,215,.6)';
          g.fillStyle = v ? 'rgba(255,240,200,.35)' : 'rgba(255,240,210,.1)';
          g.lineWidth = v ? 2.6 : 1.4;
          ligne(g, this.forme(c.id < 0 ? 'c' : 'v'), true);
          g.fill();
          g.stroke();
          g.restore();
        }
      // tablier et charrette
      if (this.phase === 'essai' || this.phase === 'tient') this.charrette(g);
      for (const q of this.pierres) {
        let p: { x: number; y: number; a: number } = q;
        if (ch && q.sur !== null) {
          const c = pose(q.t as 'v' | 'r' | 'c', q.t === 'c' ? (q.sur === -1 ? -1 : 1) : q.sur);
          if (c) {
            p = ch.pose(c);
            if (q.t === 'v') p = { ...p, a: p.a + centre(a, q.sur).a };
          }
        }
        const cle = q.t === 'v' && q.sur === (a.n - 1) / 2;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.a);
        const pl = q.sur === null && q !== this.prise ? (q.t === 'c' ? 0.5 : 0.86) : 1;
        g.scale(pl, pl);
        if (q === this.prise) {
          g.shadowColor = 'rgba(0,0,0,.4)';
          g.shadowBlur = 14;
          g.shadowOffsetY = 8;
        }
        this.bloc(g, this.forme(q.t), cle ? '#e9b57a' : q.t === 'c' ? '#c7a47c' : T);
        g.restore();
      }
      g.restore();
    });
  }
  private charrette(g: G) {
    const a = this.arc,
      k = smooth(0.2, 1, this.temps),
      y0 = a.cy - a.ro - 9,
      W = this.w / this.s / 2 + 4,
      R = this.phase === 'tient' ? 1 : k;
    // le remblai entre l'arc et la route
    g.save();
    g.globalAlpha = R;
    g.beginPath();
    g.moveTo(-W, y0);
    g.lineTo(W, y0);
    g.lineTo(W, a.cy + 6);
    g.lineTo(a.ro + 1, a.cy + 2);
    // le remblai épouse le dos des pierres
    for (let i = 0; i <= a.n; i++) {
      const p = (-i / a.n) * Math.PI;
      g.lineTo(Math.cos(p) * (a.ro + 0.6), a.cy + Math.sin(p) * (a.ro + 0.6));
    }
    g.lineTo(-W, a.cy + 6);
    g.closePath();
    g.fillStyle = '#b98d6c';
    g.fill();
    g.fillStyle = '#e8d3ae';
    g.fillRect(-W, y0 - 5, W * 2, 8);
    g.strokeStyle = 'rgba(94,60,44,.25)';
    g.lineWidth = 1;
    for (let y = y0 + 14; y < a.cy; y += 13) {
      for (const d of [-1, 1]) {
        const x = Math.sqrt(Math.max(0, (a.ro + 1) ** 2 - (y - a.cy) ** 2));
        ligne(g, [
          [d * W, y],
          [d * (y > a.cy - a.ro ? x : 0), y],
        ]);
        g.stroke();
      }
    }
    g.restore();
    const x = this.char,
      y = y0 - 6;
    if (x < -W - 80 || x > W + 80) return;
    g.save();
    g.translate(x, y);
    // le bœuf
    g.fillStyle = '#6b4434';
    g.beginPath();
    g.ellipse(44, -17, 17, 9, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(64, -21, 7, 5.5, 0.4, 0, 7);
    g.fill();
    g.strokeStyle = '#6b4434';
    g.lineWidth = 3.4;
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const p = Math.sin(this.temps * 7 + i * 1.6) * 3,
        q = 32 + i * 8;
      ligne(g, [
        [q, -11],
        [q + p, 0],
      ]);
      g.stroke();
    }
    g.strokeStyle = '#f0e3c8';
    g.lineWidth = 2;
    ligne(g, [
      [63, -26],
      [66, -31],
    ]);
    g.stroke();
    // le chargement de pierre
    g.fillStyle = '#7d5031';
    g.fillRect(-32, -17, 56, 5);
    g.strokeStyle = '#7d5031';
    g.lineWidth = 3;
    ligne(g, [
      [24, -15],
      [40, -17],
    ]);
    g.stroke();
    g.fillStyle = '#efe0c0';
    g.fillRect(-27, -37, 22, 20);
    g.fillRect(-3, -33, 20, 16);
    g.strokeStyle = 'rgba(94,60,44,.6)';
    g.lineWidth = 1.2;
    g.strokeRect(-27, -37, 22, 20);
    g.strokeRect(-3, -33, 20, 16);
    for (const q of [-18, 12]) {
      g.save();
      g.translate(q, -8);
      g.rotate(x / 9);
      g.fillStyle = '#4d2f20';
      g.beginPath();
      g.arc(0, 0, 9, 0, 7);
      g.fill();
      g.strokeStyle = '#c69563';
      g.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        g.rotate(Math.PI / 3);
        ligne(g, [
          [-7, 0],
          [7, 0],
        ]);
        g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
}
