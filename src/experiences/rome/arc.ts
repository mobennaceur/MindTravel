/* La physique de l'arc : des pierres rigides, du frottement, aucun mortier. Séparé du dessin pour pouvoir être essayé seul. */
import { Box, Polygon, Vec2, World, type Body } from 'planck';

export interface Arc {
  /** Nombre de claveaux. */ n: number;
  ri: number;
  ro: number;
  /** Hauteur du centre de l'arc. */ cy: number;
  /** Piliers libres : ils peuvent être chassés vers l'extérieur. */ libres: boolean;
  sol: number;
  pilier: number;
}
export interface Piece {
  /** v : claveau, r : bloc droit, c : contrefort. */ t: 'v' | 'r' | 'c';
}
const K = 40;
/** Sommets d'un claveau, autour de son centre, dans le repère de l'arc. */
export function claveau(a: Arc, i: number) {
  const p = Math.PI / a.n,
    a0 = Math.PI + i * p,
    a1 = a0 + p,
    q = (r: number, t: number): [number, number] => [Math.cos(t) * r, a.cy + Math.sin(t) * r];
  return [q(a.ri, a0), q(a.ro, a0), q(a.ro, a1), q(a.ri, a1)];
}
export const centre = (a: Arc, i: number) => {
  const t = Math.PI + ((i + 0.5) * Math.PI) / a.n,
    r = (a.ri + a.ro) / 2;
  return { x: Math.cos(t) * r, y: a.cy + Math.sin(t) * r, a: t + Math.PI / 2 };
};
export const taille = (a: Arc) => ({ l: ((a.ri + a.ro) / 2) * (Math.PI / a.n), h: a.ro - a.ri });
export interface Corps {
  b: Body;
  t: 'v' | 'r' | 'c' | 'p';
  i: number;
  x0: number;
  y0: number;
  forme: [number, number][];
}
export class Chantier {
  w = new World({ gravity: new Vec2(0, 10) });
  corps: Corps[] = [];
  private reste = 0;
  arc: Arc;
  constructor(arc: Arc, places: (Piece['t'] | null)[], contreforts: [boolean, boolean]) {
    this.arc = arc;
    const H = arc.sol - arc.cy;
    const sol = this.w.createBody();
    sol.createFixture(new Box(20, 1, new Vec2(0, arc.sol / K + 1), 0), { friction: 0.62 });
    for (const d of [-1, 1]) {
      const l = arc.pilier,
        x = d * (arc.ri + l / 2);
      this.ajoute(
        'p',
        d,
        x,
        arc.cy + H / 2,
        0,
        [
          [-l / 2, -H / 2],
          [l / 2, -H / 2],
          [l / 2, H / 2],
          [-l / 2, H / 2],
        ],
        !arc.libres,
        1,
      );
      if (contreforts[d < 0 ? 0 : 1]) {
        const cw = 40,
          h2 = H * 0.9;
        this.ajoute(
          'c',
          d,
          d * (arc.ri + l + cw / 2 + 0.3),
          arc.sol - h2 / 2,
          0,
          [
            [-cw / 2, -h2 / 2],
            [cw / 2, -h2 / 2],
            [cw / 2, h2 / 2],
            [-cw / 2, h2 / 2],
          ],
          false,
          3,
        );
      }
    }
    places.forEach((t, i) => {
      if (!t) return;
      const c = centre(arc, i);
      if (t === 'v')
        this.ajoute(
          'v',
          i,
          c.x,
          c.y,
          0,
          claveau(arc, i).map(([x, y]) => [x - c.x, y - c.y]),
          false,
          1,
        );
      else {
        const s = taille(arc),
          l = s.l * 0.27,
          h = s.h * 0.5;
        this.ajoute(
          'r',
          i,
          c.x,
          c.y,
          c.a,
          [
            [-l, -h],
            [l, -h],
            [l, h],
            [-l, h],
          ],
          false,
          1,
        );
      }
    });
  }
  private ajoute(
    t: Corps['t'],
    i: number,
    x: number,
    y: number,
    a: number,
    forme: [number, number][],
    fixe: boolean,
    density: number,
  ) {
    const b = this.w.createBody({
      type: fixe ? 'static' : 'dynamic',
      position: new Vec2(x / K, y / K),
      angle: a,
      linearDamping: 0.05,
      angularDamping: 0.3,
    });
    b.createFixture(new Polygon(forme.map(([u, v]) => new Vec2(u / K, v / K))), {
      density,
      friction: t === 'p' || t === 'c' ? 0.6 : 0.75,
      restitution: 0,
    });
    this.corps.push({ b, t, i, x0: x, y0: y, forme });
  }
  /** Poids de la charrette au point x, réparti sur les pierres qui la portent. */
  charge = 0;
  cx = 0;
  pas(dt: number) {
    this.reste = Math.min(0.05, this.reste + dt);
    while (this.reste >= 1 / 120) {
      this.reste -= 1 / 120;
      if (this.charge)
        for (const c of this.corps)
          if (c.t === 'v') {
            const p = c.b.getPosition(),
              k = Math.max(0, 1 - Math.abs(p.x * K - this.cx) / 46);
            if (k > 0) c.b.applyForceToCenter(new Vec2(0, this.charge * k * c.b.getMass() * 10), true);
          }
      this.w.step(1 / 120, 12, 10);
    }
  }
  pose(c: Corps) {
    const p = c.b.getPosition();
    return { x: p.x * K, y: p.y * K, a: c.b.getAngle() };
  }
  /** Plus grand déplacement d'une pierre de l'arc depuis la pose. */
  bouge() {
    return Math.max(
      0,
      ...this.corps.filter((c) => c.t !== 'c').map((c) => Math.hypot(this.pose(c).x - c.x0, this.pose(c).y - c.y0)),
    );
  }
}
