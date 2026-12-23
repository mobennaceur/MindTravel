/* Collisions : disques et rectangles tournés, vus de dessus, plus des plateaux (quais, rampes, sols de bois). Suffisant pour un jeu à pied, et très léger. */
import { lerp } from '../core/math.ts';
export interface Disc { k: 0; x: number; z: number; r: number; y0: number; y1: number; on?: boolean; tag?: string }
export interface Slab { k: 1; x: number; z: number; hw: number; hd: number; c: number; s: number; y0: number; y1: number; on?: boolean; tag?: string }
export interface Deck { x: number; z: number; hw: number; hd: number; c: number; s: number; ya: number; yb: number; on?: boolean }
const CELL = 5;
export class Space {
  private cells = new Map<number, (Disc | Slab)[]>(); private big: (Disc | Slab)[] = []; decks: Deck[] = []; all: (Disc | Slab)[] = [];
  terrain: (x: number, z: number) => number = () => 0; /** Hors limites : renvoie vrai où l'on peut marcher. */ inside: (x: number, z: number) => boolean = () => true;
  private key(i: number, j: number) { return (i + 500) * 2048 + (j + 500); }
  private put(o: Disc | Slab, r: number) { this.all.push(o); if (r > 14) { this.big.push(o); return o; } const i0 = Math.floor((o.x - r) / CELL), i1 = Math.floor((o.x + r) / CELL), j0 = Math.floor((o.z - r) / CELL), j1 = Math.floor((o.z + r) / CELL); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = this.key(i, j), l = this.cells.get(k); if (l) l.push(o); else this.cells.set(k, [o]); } return o; }
  disc(x: number, z: number, r: number, y0 = -5, y1 = 5, tag?: string): Disc { const o: Disc = { k: 0, x, z, r, y0, y1, tag }; this.put(o, r); return o; }
  /** Mur ou pavé : demi-largeurs hw (axe x local) et hd (axe z local), rotation a. */
  box(x: number, z: number, hw: number, hd: number, a = 0, y0 = -5, y1 = 5, tag?: string): Slab { const o: Slab = { k: 1, x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), y0, y1, tag }; this.put(o, Math.hypot(hw, hd)); return o; }
  /** Plateau : hauteur ya au bord -z local, yb au bord +z. */
  deck(x: number, z: number, hw: number, hd: number, a: number, ya: number, yb = ya): Deck { const o: Deck = { x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), ya, yb }; this.decks.push(o); return o; }
  /** Hauteur du sol sous un point ; y : hauteur actuelle des pieds, pour distinguer dessus et dessous. */
  ground(x: number, z: number, y = 1e9) { let h = this.terrain(x, z); for (const d of this.decks) { if (d.on === false) continue; const dx = x - d.x, dz = z - d.z, u = dx * d.c - dz * d.s, v = dx * d.s + dz * d.c; if (u < -d.hw || u > d.hw || v < -d.hd || v > d.hd) continue; const g = lerp(d.ya, d.yb, (v / d.hd + 1) / 2); if (g > h && g < y + 0.62) h = g; } return h; }
  /** Repousse un cercle hors des obstacles. p est modifié. */
  resolve(p: { x: number; y: number; z: number }, r: number, skip?: string) {
    for (let it = 0; it < 3; it++) {
      let hit = false; const l = this.cells.get(this.key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
      for (const g of [l, this.big]) if (g) for (const o of g) {
        if (o.on === false || (skip && o.tag === skip) || p.y > o.y1 - 0.35 || p.y + 1.6 < o.y0) continue; const dx = p.x - o.x, dz = p.z - o.z;
        if (o.k === 0) { const R = r + o.r, d2 = dx * dx + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-3; p.x = o.x + (dx / d) * R; p.z = o.z + (dz / d) * R; hit = true; } }
        else { const u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c, cu = Math.max(-o.hw, Math.min(o.hw, u)), cv = Math.max(-o.hd, Math.min(o.hd, v)); let eu = u - cu, ev = v - cv; const d2 = eu * eu + ev * ev; if (d2 >= r * r) continue; let nu: number, nv: number; if (d2 > 1e-8) { const d = Math.sqrt(d2); eu /= d; ev /= d; nu = cu + eu * r; nv = cv + ev * r; } else { const pu = o.hw - Math.abs(u), pv = o.hd - Math.abs(v); if (pu < pv) { nu = Math.sign(u || 1) * (o.hw + r); nv = v; } else { nu = u; nv = Math.sign(v || 1) * (o.hd + r); } } p.x = o.x + nu * o.c + nv * o.s; p.z = o.z - nu * o.s + nv * o.c; hit = true; }
      }
      if (!hit) break;
    }
  }
  /** Vrai si le segment est libre à cette hauteur (caméra, chemin des habitants). */
  clear(x0: number, z0: number, x1: number, z1: number, y: number, r = 0.15) { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3)); for (let i = 1; i <= n; i++) { const q = { x: lerp(x0, x1, i / n), y, z: lerp(z0, z1, i / n) }, a = q.x, b = q.z; this.point(q, r); if (Math.abs(q.x - a) + Math.abs(q.z - b) > 1e-4) return i / n; } return 1; }
  private point(p: { x: number; y: number; z: number }, r: number) { const l = this.cells.get(this.key(Math.floor(p.x / CELL), Math.floor(p.z / CELL))); for (const g of [l, this.big]) if (g) for (const o of g) { if (o.on === false || p.y > o.y1 || p.y < o.y0 || o.tag === 'soft') continue; const dx = p.x - o.x, dz = p.z - o.z; if (o.k === 0) { if (dx * dx + dz * dz < (o.r + r) ** 2) { p.x += 1; return; } } else { const u = dx * o.c - dz * o.s, v = dx * o.s + dz * o.c; if (Math.abs(u) < o.hw + r && Math.abs(v) < o.hd + r) { p.x += 1; return; } } } }
}
