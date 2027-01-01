/* Contourner : des rectangles tournés, un point qui les évite, et le plus court chemin entre eux. */
export type Rect = { x: number; y: number; l: number; p: number; a: number };
export type P2 = [number, number];
const local = (r: Rect, x: number, y: number): P2 => {
  const c = Math.cos(r.a),
    s = Math.sin(r.a),
    dx = x - r.x,
    dy = y - r.y;
  return [dx * c + dy * s, -dx * s + dy * c];
};
const monde = (r: Rect, u: number, v: number): P2 => {
  const c = Math.cos(r.a),
    s = Math.sin(r.a);
  return [r.x + u * c - v * s, r.y + u * s + v * c];
};
/** Le point, poussé hors du rectangle élargi de `m` par le côté le plus proche ; null s'il est déjà dehors. */
export function pousse(r: Rect, x: number, y: number, m: number): P2 | null {
  const [u, v] = local(r, x, y),
    U = r.l / 2 + m,
    V = r.p / 2 + m;
  if (Math.abs(u) >= U || Math.abs(v) >= V) return null;
  return U - Math.abs(u) < V - Math.abs(v) ? monde(r, u < 0 ? -U : U, v) : monde(r, u, v < 0 ? -V : V);
}
/** Distance au bord du rectangle, nulle dedans. */
export function distance(r: Rect, x: number, y: number) {
  const [u, v] = local(r, x, y);
  return Math.hypot(Math.max(0, Math.abs(u) - r.l / 2), Math.max(0, Math.abs(v) - r.p / 2));
}
/** Où accoster : au milieu d'un côté, à `m` du mur, et dans quel sens se ranger. Le plus proche l'emporte ; `gene` pénalise un côté (devant, derrière, gauche, droite). */
export function accoste(r: Rect, x: number, y: number, m: number, gene = [0, 0, 0, 0]): { p: P2; a: number } {
  const L = (
    [
      [0, -r.p / 2 - m, 0],
      [0, r.p / 2 + m, 0],
      [-r.l / 2 - m, 0, Math.PI / 2],
      [r.l / 2 + m, 0, Math.PI / 2],
    ] as const
  ).map(([u, v, t], i) => {
    const p = monde(r, u, v);
    return { p, a: r.a + t, d: Math.hypot(p[0] - x, p[1] - y) + gene[i]! };
  });
  return L.reduce((a, b) => (b.d < a.d ? b : a));
}
/** Le segment traverse-t-il le rectangle élargi de `m` ? */
function coupe(r: Rect, a: P2, b: P2, m: number) {
  const [u0, v0] = local(r, ...a),
    [u1, v1] = local(r, ...b),
    U = r.l / 2 + m,
    V = r.p / 2 + m;
  let t0 = 0,
    t1 = 1;
  for (const [o, d, L] of [
    [u0, u1 - u0, U],
    [v0, v1 - v0, V],
  ] as const) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) >= L) return false;
      continue;
    }
    const p = (-L - o) / d,
      q = (L - o) / d;
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
  }
  return t1 - t0 > 1e-4;
}
/** Le plus court chemin de a vers b, à `m` au moins de chaque mur. Les points à rejoindre, l'un après l'autre. */
export function chemin(R: Rect[], a: P2, b: P2, m: number, permis: (p: P2) => boolean = () => true): P2[] {
  const libre = (p: P2, q: P2) => !R.some((r) => coupe(r, p, q, m - 0.02));
  if (libre(a, b)) return [b];
  const N: P2[] = [a, b];
  for (const r of R)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const p = monde(r, s * (r.l / 2 + m + 0.05), t * (r.p / 2 + m + 0.05));
        if (permis(p) && !R.some((o) => o !== r && distance(o, ...p) < m - 0.02)) N.push(p);
      }
  const d = N.map((_, i) => (i ? Infinity : 0)),
    de = N.map(() => -1),
    fait = N.map(() => false);
  for (;;) {
    let i = -1;
    d.forEach((x, k) => !fait[k] && x < Infinity && (i < 0 || x < d[i]!) && (i = k));
    if (i < 0) return [b]; // aucun passage : tout droit, les murs repousseront
    if (i === 1) break;
    fait[i] = true;
    N.forEach((q, k) => {
      const l = d[i]! + Math.hypot(q[0] - N[i]![0], q[1] - N[i]![1]);
      if (!fait[k] && l < d[k]! && libre(N[i]!, q)) {
        d[k] = l;
        de[k] = i;
      }
    });
  }
  const P: P2[] = [];
  for (let i = 1; i > 0; i = de[i]!) P.unshift(N[i]!);
  return P;
}
