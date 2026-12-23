/* Précalcule l'ouverture au ciel de Gizeh : combien de lumière d'ambiance atteint chaque sommet du décor. Résultat : static/data/gizeh.ao, un octet par sommet.
   À relancer quand le décor change (npm run bake) : le jeu ignore le fichier si le nombre de sommets ne correspond plus, et un test le signale. */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
process.chdir(new URL('..', import.meta.url).pathname);
mkdirSync('build', { recursive: true });
mkdirSync('static/data', { recursive: true });
await build({
  stdin: {
    contents:
      "export { buildGiza } from './src/worlds/egypt/giza.ts'; export * as THREE from 'three'; export { MeshBVH } from 'three-mesh-bvh';",
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: 'build/bake.mjs',
  loader: { '.json': 'json' },
  logLevel: 'warning',
});
const { buildGiza, THREE, MeshBVH } = await import(pathToFileURL('build/bake.mjs').href);

const FAR = 5.5,
  RAYS = 48,
  t0 = Date.now(),
  Z = buildGiza(),
  M = [...Z.chunks.values()],
  n = M.reduce((s, m) => s + m.count, 0);
const P = new Float32Array(n * 3),
  N = new Float32Array(n * 3),
  I = [];
let o = 0;
for (const m of M) {
  P.set(m.positions, o * 3);
  N.set(m.normals, o * 3);
  for (const i of m.indices) I.push(i + o);
  o += m.count;
}
const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.BufferAttribute(P, 3));
g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
const bvh = new MeshBVH(g, { indirect: true });

/* Directions réparties sur la demi-sphère, plus serrées vers la normale. */
const D = Array.from({ length: RAYS }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / RAYS),
    a = i * 2.399963;
  return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
});
const ray = new THREE.Ray(),
  nn = new THREE.Vector3(),
  t = new THREE.Vector3(),
  b = new THREE.Vector3(),
  up = new THREE.Vector3(),
  ao = new Float32Array(n);
for (let i = 0; i < n; i++) {
  nn.fromArray(N, i * 3);
  const x = P[i * 3],
    y = P[i * 3 + 1],
    z = P[i * 3 + 2];
  if (x < -190 || x > 90 || Math.abs(z) > 120 || nn.lengthSq() < 0.1) {
    ao[i] = 1;
    continue;
  }
  nn.normalize();
  up.set(Math.abs(nn.y) < 0.9 ? 0 : 1, Math.abs(nn.y) < 0.9 ? 1 : 0, 0);
  t.crossVectors(up, nn).normalize();
  b.crossVectors(nn, t);
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453,
    a = (h - Math.floor(h)) * 6.2832,
    c = Math.cos(a),
    s = Math.sin(a);
  let k = 0;
  ray.origin.set(x + nn.x * 0.03, y + nn.y * 0.03, z + nn.z * 0.03);
  for (const d of D) {
    const u = d[0] * c - d[1] * s,
      v = d[0] * s + d[1] * c;
    ray.direction.set(
      t.x * u + b.x * v + nn.x * d[2],
      t.y * u + b.y * v + nn.y * d[2],
      t.z * u + b.z * v + nn.z * d[2],
    );
    const q = bvh.raycastFirst(ray, THREE.DoubleSide, 0, FAR);
    if (q) k += 1 - q.distance / FAR;
  }
  ao[i] = 1 - k / RAYS;
}
/* Les sommets confondus partagent la même valeur : pas de couture entre deux faces d'un même objet. */
const W = new Map();
for (let i = 0; i < n; i++) {
  const k = `${Math.round(P[i * 3] * 50)},${Math.round(P[i * 3 + 1] * 50)},${Math.round(P[i * 3 + 2] * 50)},${Math.round(N[i * 3] * 3)},${Math.round(N[i * 3 + 1] * 3)},${Math.round(N[i * 3 + 2] * 3)}`,
    e = W.get(k);
  if (e) {
    e[0] += ao[i];
    e[1]++;
    e[2].push(i);
  } else W.set(k, [ao[i], 1, [i]]);
}
for (const [s, c, l] of W.values()) for (const i of l) ao[i] = s / c;
const out = new Uint8Array(n);
let mean = 0;
for (let i = 0; i < n; i++) {
  const v = Math.max(0.12, Math.min(1, ao[i]));
  out[i] = Math.round(v * 255);
  mean += v;
}
writeFileSync('static/data/gizeh.ao', out);
console.log(
  `éclairage de Gizeh : ${n} sommets, ${Math.round(I.length / 3)} triangles, moyenne ${(mean / n).toFixed(2)}, ${((Date.now() - t0) / 1000).toFixed(1)} s`,
);
