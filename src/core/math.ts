/* Petits outils de calcul partagés par tout le moteur. */
export const TAU = Math.PI * 2,
  RAD = Math.PI / 180;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const inv = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
export const smooth = (a: number, b: number, x: number) => {
  const t = inv(a, b, x);
  return t * t * (3 - 2 * t);
};
/** Rapprochement exponentiel, indépendant de la cadence d'images. */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a: number) => {
  a = (a + Math.PI) % TAU;
  return (a < 0 ? a + TAU : a) - Math.PI;
};
export const dampAngle = (a: number, b: number, k: number, dt: number) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** Rebond léger, pour ce qui répond au doigt. */
export const easeBack = (t: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};

/** Hasard reproductible : le monde est identique à chaque lancement, ce qui permet de précalculer son éclairage. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    range: (a: number, b: number) => a + (b - a) * next(),
    int: (a: number, b: number) => Math.floor(a + (b - a + 1) * next()),
    pick: <T>(l: readonly T[]) => l[Math.floor(next() * l.length)]!,
    sign: () => (next() < 0.5 ? -1 : 1),
    gauss: () => (next() + next() + next() + next() - 2) * 0.9,
  });
}
export type Rng = ReturnType<typeof rng>;

/* Bruit de valeur lissé, 2D. */
const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise2(x: number, y: number) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v) * 2 - 1;
}
export function fbm(x: number, y: number, oct = 4) {
  let s = 0,
    a = 0.5,
    f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x * f + i * 17.3, y * f - i * 9.1);
    a *= 0.5;
    f *= 2.03;
  }
  return s;
}

/** Interpolation périodique douce d'une table de clés [phase, valeur] sur [0, 1[. */
export function cyclic(keys: readonly (readonly [number, number])[]) {
  const n = keys.length;
  return (p: number) => {
    p -= Math.floor(p);
    let i = n - 1;
    for (let k = 0; k < n; k++) if (keys[k]![0] <= p) i = k;
    if (p < keys[0]![0]) i = n - 1;
    const at = (k: number) => {
      const w = Math.floor(k / n);
      return [keys[k - w * n]![0] + w, keys[k - w * n]![1]] as const;
    };
    const q = p < keys[0]![0] ? p + 1 : p,
      [x0, y0] = at(i - 1),
      [x1, y1] = at(i),
      [x2, y2] = at(i + 1),
      [x3, y3] = at(i + 2);
    const t = (q - x1) / (x2 - x1),
      m1 = ((y2 - y0) / (x2 - x0)) * (x2 - x1),
      m2 = ((y3 - y1) / (x3 - x1)) * (x2 - x1),
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * m2;
  };
}
