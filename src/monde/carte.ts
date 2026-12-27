/* Le territoire : une grille vue en biais. x va vers le bas-droite de l'écran, y vers le bas-gauche. u = x - y, v = x + y.
   Les mêmes courbes servent à l'image du sol (tools/art/egypte/terre.py) et au programme de l'eau : les changer ici oblige à refaire l'image. */
export const N = 54,
  CASE = 144,
  HAUT = 96,
  PXZ = 75.9,
  U1 = 17,
  V0 = 18,
  V1 = 90;
const { sin, abs, min, max } = Math;

/** Où s'arrête la terre aux basses eaux. */
export const rive = (u: number) => 80 + 0.9 * sin(u * 0.33 + 1) + 0.45 * sin(u * 0.9 + 2.3) + 0.2 * sin(u * 2.1);
const bord = (u: number) => 49.6 + 0.8 * sin(u * 0.42 + 0.5) + 0.45 * sin(u * 1.25 + 1.1) + 0.18 * sin(u * 3.3);
const haut = (u: number) => 25.2 + 0.9 * sin(u * 0.5 + 2) + 0.5 * sin(u * 1.35) + 0.2 * sin(u * 3.1 + 1);
/** Hauteur au-dessus des basses eaux : 0 à la rive, 1 là où s'arrête une très bonne crue. */
export const altitude = (x: number, y: number) => {
  const u = x - y,
    v = x + y;
  return (rive(u) - v) / 14 + 0.055 * sin(u * 0.8 + v * 0.5) + 0.045 * sin(u * 1.7 - v * 0.9 + 1);
};

export const HORS = 0,
  FALAISE = 1,
  PLATEAU = 2,
  VILLAGE = 3,
  PLAINE = 4,
  FLEUVE = 5,
  CHAUSSEE = 6;
const Z = new Uint8Array(N * N);
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    const u = x - y,
      v = x + y + 1;
    if (abs(u) > U1 - 0.5 || v < V0 || v > V1) continue;
    let z = altitude(x + 0.5, y + 0.5) < 1 ? PLAINE : VILLAGE;
    if (v > rive(u) - 0.3) z = FLEUVE;
    let touche = false,
      dessus = true;
    for (const a of [-0.5, 0, 0.5])
      for (const b of [-0.5, 0, 0.5]) {
        const uu = u + a - b,
          vv = v + a + b;
        if (vv < bord(uu) + 0.55 && vv > bord(uu) - 0.45) touche = true;
        if (vv >= bord(uu) - 0.4 || vv <= haut(uu) + 0.55) dessus = false;
      }
    if (dessus) z = PLATEAU;
    else if (v < 50 || touche) z = FALAISE;
    if (abs(u) < 2.6 && v > 47.5 && v < 56) z = CHAUSSEE;
    if (v < haut(u) + 0.55) z = FALAISE;
    Z[y * N + x] = z;
  }
export const zone = (x: number, y: number) =>
  x < 0 || y < 0 || x >= N || y >= N ? HORS : (Z[(y | 0) * N + (x | 0)] as number);
/** Hauteur visible du sol, en cases : le plateau domine la vallée, la chaussée y monte. */
export const pose = (x: number, y: number) => {
  const z = zone(x, y);
  if (z === PLATEAU) return 1;
  if (z === CHAUSSEE) return min(1, max(0, (55.2 - x - y) / 6.4));
  return 0;
};
/** Du monde à l'image du sol, en pixels de texture. */
export const px = (x: number, y: number) => (x - y) * 72;
export const py = (x: number, y: number, z = pose(x, y)) => (x + y) * 48 - z * PXZ;
/** De l'image au monde. Le plateau est plus haut : on l'essaie d'abord. */
export const versCase = (X: number, Y: number): [number, number] => {
  const f = (z: number): [number, number] => {
      const u = X / 72,
        v = (Y + z * PXZ) / 48;
      return [(u + v) / 2, (v - u) / 2];
    },
    h = f(1);
  if (zone(h[0], h[1]) === PLATEAU) return h;
  for (const z of [0.8, 0.6, 0.4, 0.2]) {
    const c = f(z);
    if (zone(c[0], c[1]) === CHAUSSEE && abs(pose(c[0], c[1]) - z) < 0.16) return c;
  }
  return f(0);
};
/** Un hasard qui redonne toujours la même suite. */
export const hasard = (g: number) => () => {
  g = (g + 0x6d2b79f5) | 0;
  let t = Math.imul(g ^ (g >>> 15), 1 | g);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
