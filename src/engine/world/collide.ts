/* Collisions : disques et rectangles tournés, vus de dessus, plus des plateaux (quais, rampes, sols de bois). Suffisant pour un jeu à pied, et très léger. */
import { lerp } from '../core/math.ts';
export interface Disc {
  k: 0;
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
  on?: boolean;
  tag?: string;
}
export interface Slab {
  k: 1;
  x: number;
  z: number;
  hw: number;
  hd: number;
  c: number;
  s: number;
  y0: number;
  y1: number;
  on?: boolean;
  tag?: string;
}
export interface Deck {
  x: number;
  z: number;
  hw: number;
  hd: number;
  c: number;
  s: number;
  ya: number;
  yb: number;
  on?: boolean;
}
interface Step {
  i: number;
  j: number;
  y: number;
  g: number;
  f: number;
  up: Step | null;
  shut: boolean;
}
const CELL = 5;
export class Space {
  private cells = new Map<number, (Disc | Slab)[]>();
  private big: (Disc | Slab)[] = [];
  decks: Deck[] = [];
  all: (Disc | Slab)[] = [];
  terrain: (x: number, z: number) => number = () => 0;
  /** Hors limites : renvoie vrai où l'on peut marcher. */ inside: (x: number, z: number) => boolean = () => true;
  private key(i: number, j: number) {
    return (i + 500) * 2048 + (j + 500);
  }
  private put(o: Disc | Slab, r: number) {
    this.all.push(o);
    if (r > 14) {
      this.big.push(o);
      return o;
    }
    const i0 = Math.floor((o.x - r) / CELL),
      i1 = Math.floor((o.x + r) / CELL),
      j0 = Math.floor((o.z - r) / CELL),
      j1 = Math.floor((o.z + r) / CELL);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = this.key(i, j),
          l = this.cells.get(k);
        if (l) l.push(o);
        else this.cells.set(k, [o]);
      }
    return o;
  }
  disc(x: number, z: number, r: number, y0 = -5, y1 = 5, tag?: string): Disc {
    const o: Disc = { k: 0, x, z, r, y0, y1, tag };
    this.put(o, r);
    return o;
  }
  /** Mur ou pavé : demi-largeurs hw (axe x local) et hd (axe z local), rotation a. */
  box(x: number, z: number, hw: number, hd: number, a = 0, y0 = -5, y1 = 5, tag?: string): Slab {
    const o: Slab = { k: 1, x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), y0, y1, tag };
    this.put(o, Math.hypot(hw, hd));
    return o;
  }
  /** Plateau : hauteur ya au bord -z local, yb au bord +z. */
  deck(x: number, z: number, hw: number, hd: number, a: number, ya: number, yb = ya): Deck {
    const o: Deck = { x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), ya, yb };
    this.decks.push(o);
    return o;
  }
  /** Hauteur du sol sous un point ; y : hauteur actuelle des pieds, pour distinguer dessus et dessous. */
  ground(x: number, z: number, y = 1e9) {
    let h = this.terrain(x, z);
    for (const d of this.decks) {
      if (d.on === false) continue;
      const dx = x - d.x,
        dz = z - d.z,
        u = dx * d.c - dz * d.s,
        v = dx * d.s + dz * d.c;
      if (u < -d.hw || u > d.hw || v < -d.hd || v > d.hd) continue;
      const g = lerp(d.ya, d.yb, (v / d.hd + 1) / 2);
      if (g > h && g < y + 0.62) h = g;
    }
    return h;
  }
  /** Repousse un cercle hors des obstacles. p est modifié. */
  resolve(p: { x: number; y: number; z: number }, r: number, skip?: string) {
    for (let it = 0; it < 3; it++) {
      let hit = false;
      const l = this.cells.get(this.key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
      for (const g of [l, this.big])
        if (g)
          for (const o of g) {
            if (o.on === false || (skip && o.tag === skip) || p.y > o.y1 - 0.35 || p.y + 1.6 < o.y0) continue;
            const dx = p.x - o.x,
              dz = p.z - o.z;
            if (o.k === 0) {
              const R = r + o.r,
                d2 = dx * dx + dz * dz;
              if (d2 < R * R) {
                const d = Math.sqrt(d2) || 1e-3;
                p.x = o.x + (dx / d) * R;
                p.z = o.z + (dz / d) * R;
                hit = true;
              }
            } else {
              const u = dx * o.c - dz * o.s,
                v = dx * o.s + dz * o.c,
                cu = Math.max(-o.hw, Math.min(o.hw, u)),
                cv = Math.max(-o.hd, Math.min(o.hd, v));
              let eu = u - cu,
                ev = v - cv;
              const d2 = eu * eu + ev * ev;
              if (d2 >= r * r) continue;
              let nu: number, nv: number;
              if (d2 > 1e-8) {
                const d = Math.sqrt(d2);
                eu /= d;
                ev /= d;
                nu = cu + eu * r;
                nv = cv + ev * r;
              } else {
                const pu = o.hw - Math.abs(u),
                  pv = o.hd - Math.abs(v);
                if (pu < pv) {
                  nu = Math.sign(u || 1) * (o.hw + r);
                  nv = v;
                } else {
                  nu = u;
                  nv = Math.sign(v || 1) * (o.hd + r);
                }
              }
              p.x = o.x + nu * o.c + nv * o.s;
              p.z = o.z - nu * o.s + nv * o.c;
              hit = true;
            }
          }
      if (!hit) break;
    }
  }
  /** Chemin à pied, sur une grille de 45 cm (recherche A*) : contourne murs, étals et eau. Mène au plus près quand le but est dans un obstacle. */
  route(
    a: { x: number; y: number; z: number },
    b: { x: number; z: number },
    r = 0.32,
    others: { x: number; z: number; r: number }[] = [],
    limit = 16000,
  ): [number, number][] {
    const S = 0.45,
      key = (i: number, j: number) => (i + 2000) * 4096 + j + 2000,
      done = new Map<number, Step>(),
      H: Step[] = [],
      left = (i: number, j: number) => Math.hypot(a.x + i * S - b.x, a.z + j * S - b.z);
    const stand = (x: number, z: number, y: number) => {
      if (!this.inside(x, z)) return NaN;
      const g = this.ground(x, z, y);
      if (Math.abs(g - y) > 0.5) return NaN;
      const q = { x, y: g, z };
      this.resolve(q, r);
      if (Math.abs(q.x - x) + Math.abs(q.z - z) > 0.03) return NaN;
      for (const o of others) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (r + o.r) ** 2) return NaN;
      return g;
    };
    const push = (n: Step) => {
        let k = H.push(n) - 1;
        while (k > 0) {
          const p = (k - 1) >> 1;
          if (H[p]!.f <= n.f) break;
          H[k] = H[p]!;
          k = p;
        }
        H[k] = n;
      },
      pop = () => {
        const top = H[0]!,
          n = H.pop()!;
        if (H.length) {
          let k = 0;
          for (;;) {
            let c = k * 2 + 1;
            if (c >= H.length) break;
            if (c + 1 < H.length && H[c + 1]!.f < H[c]!.f) c++;
            if (H[c]!.f >= n.f) break;
            H[k] = H[c]!;
            k = c;
          }
          H[k] = n;
        }
        return top;
      };
    const first: Step = { i: 0, j: 0, y: a.y, g: 0, f: left(0, 0), up: null, shut: false };
    let best = first;
    done.set(key(0, 0), first);
    push(first);
    for (let n = 0; H.length && n < limit; n++) {
      const c = pop();
      if (c.shut) continue;
      c.shut = true;
      if (left(c.i, c.j) < left(best.i, best.j)) best = c;
      if (left(best.i, best.j) < S * 0.75) break;
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue;
          const i = c.i + di,
            j = c.j + dj,
            k = key(i, j),
            o = done.get(k);
          if (o?.shut) continue;
          const g = c.g + (di && dj ? 1.4142 : 1) * S;
          if (o && o.g <= g) continue;
          const y = o ? o.y : stand(a.x + i * S, a.z + j * S, c.y);
          if (Number.isNaN(y)) continue;
          const s: Step = { i, j, y, g, f: g + left(i, j), up: c, shut: false };
          done.set(k, s);
          push(s);
        }
    }
    const P: [number, number, number][] = [];
    for (let c: Step | null = best; c; c = c.up) P.unshift([a.x + c.i * S, a.z + c.j * S, c.y]);
    const e = P[P.length - 1]!,
      ye = stand(b.x, b.z, e[2]);
    if (!Number.isNaN(ye) && left(best.i, best.j) < S) P.push([b.x, b.z, ye]);
    const sees = (p: [number, number, number], q: [number, number, number]) => {
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.3);
      let y = p[2];
      for (let i = 1; i <= n; i++) {
        y = stand(lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n), y);
        if (Number.isNaN(y)) return false;
      }
      return true;
    };
    const out: [number, number][] = [];
    for (let i = 0; i < P.length - 1;) {
      let j = Math.min(P.length - 1, i + 60);
      while (j > i + 1 && !sees(P[i]!, P[j]!)) j--;
      out.push([P[j]![0], P[j]![1]]);
      i = j;
    }
    return out;
  }
  /** Vrai si le segment est libre à cette hauteur (caméra, chemin des habitants). */
  clear(x0: number, z0: number, x1: number, z1: number, y: number, r = 0.15, y1 = y) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3));
    for (let i = 1; i <= n; i++) {
      const q = { x: lerp(x0, x1, i / n), y: lerp(y, y1, i / n), z: lerp(z0, z1, i / n) },
        a = q.x,
        b = q.z;
      this.point(q, r);
      if (Math.abs(q.x - a) + Math.abs(q.z - b) > 1e-4) return i / n;
    }
    return 1;
  }
  private point(p: { x: number; y: number; z: number }, r: number) {
    const l = this.cells.get(this.key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
    for (const g of [l, this.big])
      if (g)
        for (const o of g) {
          if (o.on === false || p.y > o.y1 || p.y < o.y0 || o.tag === 'soft') continue;
          const dx = p.x - o.x,
            dz = p.z - o.z;
          if (o.k === 0) {
            if (dx * dx + dz * dz < (o.r + r) ** 2) {
              p.x += 1;
              return;
            }
          } else {
            const u = dx * o.c - dz * o.s,
              v = dx * o.s + dz * o.c;
            if (Math.abs(u) < o.hw + r && Math.abs(v) < o.hd + r) {
              p.x += 1;
              return;
            }
          }
        }
  }
}
