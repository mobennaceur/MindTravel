/* Rome, urbanisme : peu de fontaines, toute une ville à servir. On marche le long des rues, pas à travers les maisons. */
import villes from '../../../content/villes.json' with { type: 'json' };
import { consigne, Experience, type G, type Geste, type Pt } from '../../core/scene.ts';
import { clamp, damp, rng, smooth } from '../../core/math.ts';
import { ciel, degrade, fond, grain, halo, ligne, mix, rgba } from '../../art/peinture.ts';
import { bruit, note, son } from '../../sound/audio.ts';
import { distances, type Ville } from './rues.ts';

export const VILLES = villes as Ville[];
interface Fontaine {
  x: number;
  y: number;
  hx: number;
  hy: number;
  n: number | null;
  /** Portée atteinte, qui grandit après la pose. */ r: number;
}
export class Fontaines extends Experience {
  de = 3;
  v = VILLES[0]!;
  L: number[] = [];
  d: number[][] = [];
  fontaines: Fontaine[] = [];
  prise: Fontaine | null = null;
  lum: number[] = [];
  manche_(n: number) {
    this.v = VILLES[n]!;
    Object.assign(this, distances(this.v));
    const k = this.v.fontaines;
    this.fontaines = Array.from({ length: k }, (_, i) => {
      const hx = (i - (k - 1) / 2) * 68;
      return { x: hx, y: 420, hx, hy: 268, n: null, r: 0 };
    });
    this.lum = this.v.maisons.map(() => 0);
    this.prise = null;
    consigne.value = n ? 'fontaines_2' : 'fontaines_1';
  }
  noeud(i: number): Pt {
    return { x: this.v.noeuds[i]![0]!, y: this.v.noeuds[i]![1]! - 38 };
  }
  private maison(i: number): Pt {
    const [r, t] = this.v.maisons[i]! as [number, number],
      a = this.noeud(this.v.rues[r]![0]!),
      b = this.noeud(this.v.rues[r]![1]!),
      l = this.L[r]!;
    // de part et d'autre de la rue
    const s = i % 2 ? 1 : -1;
    return {
      x: a.x + (b.x - a.x) * t - ((b.y - a.y) / l) * 15 * s,
      y: a.y + (b.y - a.y) * t + ((b.x - a.x) / l) * 15 * s,
    };
  }
  /** Distance à pied du carrefour n à la maison i. */
  a_pied(n: number, i: number) {
    const [r, t] = this.v.maisons[i]! as [number, number],
      [a, b] = this.v.rues[r]! as [number, number];
    return Math.min(this.d[n]![a]! + this.L[r]! * t, this.d[n]![b]! + this.L[r]! * (1 - t));
  }
  servies() {
    return this.v.maisons.map((_, i) =>
      this.fontaines.some((f) => f.n !== null && this.a_pied(f.n, i) <= this.v.portee + 0.01),
    );
  }
  private proche(p: Pt) {
    let m = 46,
      k: number | null = null;
    this.v.noeuds.forEach((_, i) => {
      const q = this.noeud(i),
        d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < m && !this.fontaines.some((f) => f !== this.prise && f.n === i)) {
        m = d;
        k = i;
      }
    });
    return k;
  }
  override down(p: Pt) {
    let m = 34;
    this.prise = null;
    for (const f of this.fontaines) {
      const d = Math.hypot(f.x - p.x, f.y - p.y);
      if (d < m) {
        m = d;
        this.prise = f;
      }
    }
    if (this.prise) {
      this.prise.n = null;
      this.prise.r = 0;
      son('prend');
    }
  }
  override move(p: Pt) {
    if (!this.prise) return;
    this.prise.x = p.x;
    this.prise.y = p.y - 32;
  }
  override up() {
    const f = this.prise;
    if (!f) return;
    f.n = this.proche(f);
    f.r = 0;
    this.prise = null;
    if (f.n !== null) {
      son('pose');
      note([67], 0.25);
    }
  }
  override update(dt: number) {
    for (const f of this.fontaines) {
      if (f !== this.prise) {
        const c = f.n !== null ? this.noeud(f.n) : { x: f.hx, y: f.hy };
        f.x = damp(f.x, c.x, 14, dt);
        f.y = damp(f.y, c.y, 14, dt);
      }
      if (f.n !== null) f.r = Math.min(this.v.portee, f.r + dt * 260);
    }
    bruit('eau', this.fontaines.filter((f) => f.n !== null).length * 0.05, 1300);
    let tout = true;
    this.v.maisons.forEach((_, i) => {
      const on = this.fontaines.some((f) => f.n !== null && this.a_pied(f.n, i) <= Math.min(f.r, this.v.portee) + 0.01);
      this.lum[i] = clamp(this.lum[i]! + (on ? dt * 4 : -dt * 4));
      if (!on) tout = false;
    });
    if (!this.pause && tout) {
      note([60, 63, 67, 72], 0.5);
      void this.gagne(2.2);
    } else if (
      !this.pause &&
      !this.prise &&
      this.fontaines.every((f) => f.r >= this.v.portee) &&
      consigne.value !== 'fontaines_soif'
    )
      consigne.value = 'fontaines_soif';
  }
  override montre(): Geste | null {
    // la solution la plus proche de ce qui est déjà posé
    const pose = this.fontaines.filter((f) => f.n !== null),
      S = [...this.v.solutions].sort(
        (a, b) => pose.filter((f) => b.includes(f.n!)).length - pose.filter((f) => a.includes(f.n!)).length,
      )[0]!,
      but = S.find((n) => !pose.some((f) => f.n === n)),
      f = this.fontaines.find((q) => q.n === null) ?? pose.find((q) => !S.includes(q.n!));
    if (but === undefined || !f) return null;
    const c = this.noeud(but);
    return {
      path: [
        { x: f.x, y: f.y },
        { x: c.x, y: c.y + 32 },
      ],
      s: 1.5,
      tient: { leve: 32, dessine: (g) => this.fontaine(g, { ...f, x: 0, y: 0 }) },
    };
  }
  private plan(g: G) {
    const v = this.v,
      r = rng(v.noeuds.length * 3 + 1),
      C = v.noeuds.length > 16 ? 4 : 3,
      R = v.noeuds.length / C;
    // îlots de toits, entre les carrefours
    const rue = (a: number, b: number) => v.rues.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    const pt = (i: number, j: number): Pt => {
      if (i >= 0 && i < C && j >= 0 && j < R) return this.noeud(j * C + i);
      const q = this.noeud(clamp(j, 0, R - 1) * C + clamp(i, 0, C - 1));
      return {
        x: q.x + (i < 0 ? i * 60 : i >= C ? (i - C + 1) * 60 : 0),
        y: q.y + (j < 0 ? j * 74 : j >= R ? (j - R + 1) * 60 : 0),
      };
    };
    for (let j = -3; j < R + 1; j++)
      for (let i = -2; i < C + 1; i++) {
        const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
        const at = (u: number, w: number): [number, number] => {
          const a = q[0]!,
            b = q[1]!,
            c = q[2]!,
            d = q[3]!;
          return [
            (a.x * (1 - u) + b.x * u) * (1 - w) + (d.x * (1 - u) + c.x * u) * w,
            (a.y * (1 - u) + b.y * u) * (1 - w) + (d.y * (1 - u) + c.y * u) * w,
          ];
        };
        const nx = Math.max(1, Math.round(Math.hypot(q[1]!.x - q[0]!.x, q[1]!.y - q[0]!.y) / 44)),
          ny = Math.max(1, Math.round(Math.hypot(q[3]!.x - q[0]!.x, q[3]!.y - q[0]!.y) / 44)),
          e = 0.105;
        for (let b = 0; b < ny; b++)
          for (let a = 0; a < nx; a++) {
            const u0 = e + ((1 - 2 * e) * a) / nx + 0.006,
              u1 = e + ((1 - 2 * e) * (a + 1)) / nx - 0.006,
              w0 = e + ((1 - 2 * e) * b) / ny + 0.006,
              w1 = e + ((1 - 2 * e) * (b + 1)) / ny - 0.006,
              t = r(),
              ombre = [at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)];
            g.fillStyle = 'rgba(40,18,16,.45)';
            ligne(
              g,
              ombre.map(([x, y]) => [x + 3, y + 4] as const),
              true,
            );
            g.fill();
            if (t < 0.16) {
              // cour plantée
              g.fillStyle = '#c9ab82';
              ligne(g, ombre, true);
              g.fill();
              g.fillStyle = '#5f7a4e';
              const c = at((u0 + u1) / 2, (w0 + w1) / 2);
              for (let k = 0; k < 5; k++) {
                g.beginPath();
                g.arc(c[0] + (r() - 0.5) * 20, c[1] + (r() - 0.5) * 20, 4 + r() * 3, 0, 7);
                g.fill();
              }
            } else {
              const c = mix('#b4573c', '#cf8157', r()),
                h = r() < 0.5;
              g.fillStyle = c;
              ligne(
                g,
                h
                  ? [at(u0, w0), at(u1, w0), at(u1, (w0 + w1) / 2), at(u0, (w0 + w1) / 2)]
                  : [at(u0, w0), at((u0 + u1) / 2, w0), at((u0 + u1) / 2, w1), at(u0, w1)],
                true,
              );
              g.fill();
              g.fillStyle = mix(c, '#5c2a26', 0.36);
              ligne(
                g,
                h
                  ? [at(u0, (w0 + w1) / 2), at(u1, (w0 + w1) / 2), at(u1, w1), at(u0, w1)]
                  : [at((u0 + u1) / 2, w0), at(u1, w0), at(u1, w1), at((u0 + u1) / 2, w1)],
                true,
              );
              g.fill();
              g.strokeStyle = 'rgba(255,214,170,.16)';
              g.lineWidth = 0.8;
              for (let k = 1; k < 6; k++) {
                ligne(
                  g,
                  h
                    ? [at(u0 + ((u1 - u0) * k) / 6, w0), at(u0 + ((u1 - u0) * k) / 6, w1)]
                    : [at(u0, w0 + ((w1 - w0) * k) / 6), at(u1, w0 + ((w1 - w0) * k) / 6)],
                );
                g.stroke();
              }
            }
          }
        // une rue absente : les toits se rejoignent
        for (const [p, s, k] of [
          [j * C + i, j * C + i + 1, 0],
          [j * C + i, (j + 1) * C + i, 1],
        ] as const) {
          const dans = k ? i >= 0 && i < C && j >= 0 && j < R - 1 : j >= 0 && j < R && i >= 0 && i < C - 1;
          if (!dans || rue(p, s)) continue;
          const a = this.noeud(p),
            b = this.noeud(s),
            l = Math.hypot(b.x - a.x, b.y - a.y),
            ux = (b.x - a.x) / l,
            uy = (b.y - a.y) / l;
          g.fillStyle = '#a34c37';
          ligne(
            g,
            [
              [a.x + ux * 17 - uy * 13, a.y + uy * 17 + ux * 13],
              [b.x - ux * 17 - uy * 13, b.y - uy * 17 + ux * 13],
              [b.x - ux * 17 + uy * 13, b.y - uy * 17 - ux * 13],
              [a.x + ux * 17 + uy * 13, a.y + uy * 17 - ux * 13],
            ],
            true,
          );
          g.fill();
          g.strokeStyle = 'rgba(255,214,170,.25)';
          ligne(g, [
            [a.x + ux * 17, a.y + uy * 17],
            [b.x - ux * 17, b.y - uy * 17],
          ]);
          g.stroke();
        }
      }
  }
  draw(g: G) {
    const { w, h } = this;
    fond(g, 'ville' + this.manche, w, h, (q) => {
      ciel(q, w, h, [0, '#8a6a58'], [0.7, '#927260'], [0.82, '#4e3634'], [1, '#33242a']);
      this.inBox(q, () => {
        q.save();
        q.beginPath();
        q.rect(-w, -400, w * 2, 400 + 214);
        q.clip();
        this.plan(q);
        q.restore();
        // rues pavées
        q.lineCap = 'round';
        for (const [c, l] of [
          ['#d8bd97', 15],
          ['rgba(120,84,66,.25)', 1],
        ] as const) {
          q.strokeStyle = c;
          q.lineWidth = l;
          for (const [a, b] of this.v.rues) {
            const p = this.noeud(a!),
              s = this.noeud(b!);
            ligne(q, [
              [p.x, p.y],
              [s.x, s.y],
            ]);
            q.stroke();
          }
        }
      });
      grain(q, w, h, 0.1);
      q.fillStyle = degrade(
        q,
        0,
        this.oy - 230 * this.s,
        [0, 'rgba(38,22,26,.82)'],
        [0.6, 'rgba(38,22,26,.6)'],
        [1, 'rgba(38,22,26,0)'],
      );
      q.fillRect(0, 0, w, this.oy - 230 * this.s);
      const l = q.createLinearGradient(0, this.oy + 180 * this.s, 0, this.oy + 236 * this.s);
      l.addColorStop(0, 'rgba(42,28,32,0)');
      l.addColorStop(1, 'rgba(42,28,32,1)');
      q.fillStyle = l;
      q.fillRect(0, this.oy + 180 * this.s, w, h);
    });
    this.inBox(g, () => {
      // l'eau portée à pied : la lumière court dans les rues
      const vise = this.prise ? this.proche(this.prise) : null;
      const sources = [
        ...this.fontaines.filter((f) => f.n !== null).map((f) => ({ n: f.n!, r: f.r, a: 0.85 })),
        ...(vise !== null ? [{ n: vise, r: this.v.portee, a: 0.4 }] : []),
      ];
      g.lineCap = 'round';
      for (const s of sources) {
        g.strokeStyle = rgba('#5cc4cb', s.a);
        g.lineWidth = 7;
        this.v.rues.forEach(([a, b], i) => {
          const L = this.L[i]!,
            p = this.noeud(a!),
            q = this.noeud(b!);
          for (const [u, z, da] of [
            [p, q, this.d[s.n]![a!]!],
            [q, p, this.d[s.n]![b!]!],
          ] as const) {
            const k = clamp((s.r - da) / L);
            if (k <= 0) continue;
            ligne(g, [
              [u.x, u.y],
              [u.x + (z.x - u.x) * k, u.y + (z.y - u.y) * k],
            ]);
            g.stroke();
          }
        });
      }
      this.v.noeuds.forEach((_, i) => {
        const p = this.noeud(i),
          on = vise === i;
        g.fillStyle = on ? '#fff3cf' : '#ead5b2';
        g.beginPath();
        g.arc(p.x, p.y, on ? 14 : this.prise ? 10 + Math.sin(this.t * 5) * 1.2 : 9, 0, 7);
        g.fill();
      });
      this.v.maisons.forEach((_, i) => {
        const p = this.maison(i),
          k = smooth(0, 1, this.lum[i]!);
        if (k > 0.05) halo(g, p.x, p.y, 17, '#9beee8', 0.7 * k);
        g.fillStyle = mix('#3a2422', '#e9fffb', k);
        g.beginPath();
        g.arc(p.x, p.y, 5.2, 0, 7);
        g.fill();
        g.strokeStyle = k > 0.5 ? '#3a9aa2' : '#f0b98a';
        g.lineWidth = 1.6;
        g.stroke();
      });
      for (const f of this.fontaines) this.fontaine(g, f);
    });
  }
  private fontaine(g: G, f: Fontaine) {
    const p = f === this.prise ? 1.25 : f.n === null ? 1.1 : 1;
    g.save();
    g.translate(f.x, f.y);
    g.scale(p, p);
    if (f === this.prise) halo(g, 0, 0, 46, '#d5fffa', 0.6);
    g.fillStyle = 'rgba(30,12,12,.4)';
    g.beginPath();
    g.ellipse(2, 4, 21, 20, 0, 0, 7);
    g.fill();
    g.fillStyle = '#e8d6b6';
    g.beginPath();
    g.arc(0, 0, 19, 0, 7);
    g.fill();
    g.fillStyle = '#b89873';
    g.beginPath();
    g.arc(0, 0, 14.5, 0, 7);
    g.fill();
    g.fillStyle = '#4fb3bd';
    g.beginPath();
    g.arc(0, 0, 13, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(235,255,252,.8)';
    g.lineWidth = 1.3;
    for (let i = 0; i < 2; i++) {
      const k = (this.t * 0.7 + i / 2) % 1;
      g.globalAlpha = 1 - k;
      g.beginPath();
      g.arc(0, 0, 3 + k * 9, 0, 7);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#f3e6cb';
    g.beginPath();
    g.arc(0, 0, 4, 0, 7);
    g.fill();
    g.restore();
  }
}
