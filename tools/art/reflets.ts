/* Les reflets, calculés à l'avance : ce que renvoie une petite pièce lumineuse, chaude d'un côté et froide de l'autre.
   Un cube de 64 points de côté et ses trois versions de plus en plus floues, filtrées pour les matières rugueuses comme le fait
   PMREMGenerator de three.js. Avant, le téléphone refaisait ce calcul à chaque lancement : 256 lectures pour chaque point du cube.
   Usage : node tools/art/reflets.ts. Écrit static/matieres/reflets.bin, quatre octets par point (rouge, vert, bleu, exposant). */
import { writeFileSync } from 'node:fs';
import { Color, Vector3 } from 'three';

const TAILLE = 64,
  NIVEAUX = 4;
type V = [number, number, number];
const lin = (c: number, k: number): V => {
  const q = new Color(c);
  return [q.r * k, q.g * k, q.b * k];
};
const MUR = lin(0x1c120c, 1);
/** Des panneaux clairs tournés vers le centre : couleur, force, largeur, hauteur, place. */
const panneaux = (
  [
    [0xffb066, 9, 5, 4, 6, 4.5, 7],
    [0xffa050, 3.2, 9, 2, 0, 5.6, 2],
    [0xffc890, 1.6, 3, 7, -7, 0, 7],
    [0x6f9cff, 3.4, 5, 5, -8, 2, -5],
    [0x86a8ff, 2, 3, 6, 9, 1, -4],
    [0x3a2415, 1, 20, 20, 0, -5.8, 0],
  ] as const
).map(([c, k, w, h, x, y, z]) => {
  const p = new Vector3(x, y, z),
    n = p.clone().negate().normalize(),
    haut = Math.abs(n.y) > 0.9999 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0),
    u = haut.clone().cross(n).normalize(),
    v = n.clone().cross(u);
  return { p, n, u, v, w: w / 2, h: h / 2, c: lin(c, k), d: p.dot(n) };
});
/** Lumière qui arrive au centre depuis cette direction. */
function ciel(x: number, y: number, z: number): V {
  let t = Math.min(10 / Math.abs(x), 6 / Math.abs(y), 10 / Math.abs(z)),
    c = MUR;
  for (const q of panneaux) {
    const e = x * q.n.x + y * q.n.y + z * q.n.z;
    if (Math.abs(e) < 1e-6) continue;
    const s = q.d / e;
    if (s <= 0 || s >= t) continue;
    const a = x * s - q.p.x,
      b = y * s - q.p.y,
      d = z * s - q.p.z;
    if (Math.abs(a * q.u.x + b * q.u.y + d * q.u.z) > q.w || Math.abs(a * q.v.x + b * q.v.y + d * q.v.z) > q.h)
      continue;
    t = s;
    c = q.c;
  }
  return c;
}
const vdc = (i: number) => {
  let r = 0,
    f = 0.5;
  for (; i; i >>= 1, f /= 2) if (i & 1) r += f;
  return r;
};
/** Direction d'un point du cube, face par face, selon la convention de WebGL. */
const direction = (face: number, s: number, t: number): V =>
  (
    [
      [1, -t, -s],
      [-1, -t, s],
      [s, 1, t],
      [s, -1, -t],
      [s, -t, 1],
      [-s, -t, -1],
    ] as V[]
  )[face]!;

const octets: number[] = [];
for (let niveau = 0; niveau < NIVEAUX; niveau++) {
  const n = TAILLE >> niveau,
    r = 1 - Math.sqrt(1 - niveau / (NIVEAUX - 1)),
    a = r * r,
    a2 = a * a,
    N = niveau ? 4096 : 96;
  for (let face = 0; face < 6; face++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [dx, dy, dz] = direction(face, (2 * (x + 0.5)) / n - 1, (2 * (y + 0.5)) / n - 1),
          // three.js retourne l'axe x quand il lit un cube qu'il n'a pas dessiné lui-même
          D = new Vector3(-dx, dy, dz).normalize(),
          T = new Vector3(0, 0, 1);
        if (Math.abs(D.z) > 0.999) T.set(1, 0, 0);
        T.cross(D).normalize();
        const B = D.clone().cross(T);
        let R = 0,
          G = 0,
          K = 0,
          P = 0;
        for (let i = 0; i < N; i++) {
          const u = (i + 0.5) / N,
            phi = 2 * Math.PI * vdc(i);
          let c: number, s: number;
          if (niveau) {
            const q = 1 / (1 - u + a2 * u);
            c = (1 - u - a2 * u) * q;
            s = 2 * a * Math.sqrt(u * (1 - u)) * q;
            if (c <= 0) continue;
          } else {
            // presque un miroir : un léger flou, deux degrés, comme des panneaux de papier huilé
            const g = Math.min(0.035 * Math.sqrt(-2 * Math.log(1 - u * 0.985)), 0.12);
            c = Math.cos(g);
            s = Math.sin(g);
          }
          const p = Math.cos(phi) * s,
            q = Math.sin(phi) * s,
            l = ciel(D.x * c + T.x * p + B.x * q, D.y * c + T.y * p + B.y * q, D.z * c + T.z * p + B.z * q),
            w = niveau ? c : 1;
          R += l[0] * w;
          G += l[1] * w;
          K += l[2] * w;
          P += w;
        }
        const v = [R / P, G / P, K / P],
          e = Math.ceil(Math.log2(Math.max(...v, 1e-9)) + 1e-6),
          k = 256 / 2 ** e;
        octets.push(...v.map((c) => Math.min(255, Math.floor(c * k))), e + 128);
      }
}
writeFileSync(new URL('../../static/matieres/reflets.bin', import.meta.url), Uint8Array.from(octets));
console.log(`reflets.bin : ${octets.length} octets`);
