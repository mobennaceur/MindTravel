/* Prépare les deux fichiers de géographie, à partir des contours de Natural Earth au 1:50 000 000 (domaine public) :
     content/cotes.json   traits de côte simplifiés, pour le globe
     content/terres.json  grille d'un degré, pour la carte en points
   Usage : npm pack world-atlas && tar xzf world-atlas-*.tgz && node tools/art/terres.mjs package/land-50m.json */
import { readFileSync, writeFileSync } from 'node:fs';

const topo = JSON.parse(readFileSync(process.argv[2], 'utf8')),
  { scale, translate } = topo.transform,
  RAD = Math.PI / 180;

// --- lecture : chaque anneau est une suite d'arcs, codés par différences
const arcs = topo.arcs.map((a) => {
  let x = 0,
    y = 0;
  return a.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
});
const anneau = (l) => {
  const r = [];
  for (const i of l) {
    const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i];
    r.push(...(r.length ? a.slice(1) : a));
  }
  return r;
};
const geos = topo.objects.land.geometries ?? [topo.objects.land],
  polys = geos.flatMap((o) => (o.type === 'Polygon' ? [o.arcs] : o.arcs)).map((p) => p.map(anneau));

// --- traits de côte : on garde la Méditerranée plus fine que le reste
const Q = 20, // pas de 0,05 degré
  med = (la, lo) => la > 28 && la < 48 && lo > -12 && lo < 48,
  tolerance = (la, lo) => (med(la, lo) ? 0.05 : 0.16),
  aire = (r) => {
    let s = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const dx = r[i][0] - r[j][0],
        m = (r[i][1] + r[j][1]) / 2;
      if (Math.abs(dx) < 180) s += dx * m * Math.cos(m * RAD);
    }
    return Math.abs(s);
  },
  ecart = (p, a, b) => {
    const k = Math.cos(p[1] * RAD),
      ax = (a[0] - p[0]) * k,
      ay = a[1] - p[1],
      dx = (b[0] - p[0]) * k - ax,
      dy = b[1] - p[1] - ay,
      l = dx * dx + dy * dy,
      u = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    return Math.hypot(ax + u * dx, ay + u * dy);
  };
/** Douglas et Peucker : on ne garde que les points qui s'écartent du trait. */
const simplifie = (r) => {
  const garde = new Uint8Array(r.length),
    pile = [[0, r.length - 1]];
  garde[0] = garde[r.length - 1] = 1;
  while (pile.length) {
    const [a, b] = pile.pop();
    let m = 0,
      k = -1;
    for (let i = a + 1; i < b; i++) {
      const d = ecart(r[i], r[a], r[b]);
      if (d > m) {
        m = d;
        k = i;
      }
    }
    if (k > 0 && m > tolerance(r[a][1], r[a][0])) {
      garde[k] = 1;
      pile.push([a, k], [k, b]);
    }
  }
  return r.filter((_, i) => garde[i]);
};
const traits = [];
for (const r0 of polys.flat()) {
  const c = r0.slice(0, -1),
    lo = c.reduce((s, q) => s + q[0] / c.length, 0),
    la = c.reduce((s, q) => s + q[1] / c.length, 0);
  if (aire(r0) < (med(la, lo) ? 0.045 : 0.5)) continue;
  // un anneau fermé se simplifie en deux moitiés
  let k = 0,
    d = 0;
  c.forEach((p, i) => {
    const e = ecart(p, c[0], c[0]);
    if (e > d) {
      d = e;
      k = i;
    }
  });
  const q = [];
  for (const [x, y] of [...simplifie(c.slice(0, k + 1)), ...simplifie([...c.slice(k), c[0]]).slice(1, -1)]) {
    const v = [Math.round(x * Q), Math.round(y * Q)],
      w = q.at(-1);
    if (!w || w[0] !== v[0] || w[1] !== v[1]) q.push(v);
  }
  if (q.length > 2) traits.push(q);
}
traits.sort((a, b) => b.length - a.length);
// nombres signés, sept bits par octet
const octets = [],
  ecris = (v) => {
    let z = v < 0 ? -v * 2 - 1 : v * 2;
    for (; z > 127; z = Math.floor(z / 128)) octets.push((z & 127) | 128);
    octets.push(z);
  };
ecris(traits.length);
for (const r of traits) {
  let x = 0,
    y = 0;
  ecris(r.length);
  for (const [a, b] of r) {
    ecris(a - x);
    ecris(b - y);
    [x, y] = [a, b];
  }
}
writeFileSync('content/cotes.json', JSON.stringify({ pas: 1 / Q, traits: Buffer.from(octets).toString('base64') }));

// --- grille : une île à cheval sur la ligne de changement de date passe de 180 à -180 ; on la déroule pour qu'elle reste une île
const formes = polys.map((p0) => {
  const p = p0.map((r) => {
      let d = 0;
      return r.map(([x, y], i) => {
        const e = i ? x - r[i - 1][0] : 0;
        if (e > 180) d -= 360;
        else if (e < -180) d += 360;
        return [x + d, y];
      });
    }),
    xs = p[0].map((q) => q[0]),
    ys = p[0].map((q) => q[1]),
    o = xs.reduce((a, b) => Math.min(a, b)),
    e = xs.reduce((a, b) => Math.max(a, b));
  // les trous, comme la mer Caspienne, suivent leur continent
  for (let k = 1; k < p.length; k++) {
    const s = p[k][0][0] < o ? 360 : p[k][0][0] > e ? -360 : 0;
    p[k] = p[k].map(([x, y]) => [x + s, y]);
  }
  return { p, o, e, s: ys.reduce((a, b) => Math.min(a, b)), n: ys.reduce((a, b) => Math.max(a, b)) };
});
const dedans = (x, y) =>
    formes.some((f) => {
      if (x < f.o || x > f.e || y < f.s || y > f.n) return false;
      let d = false;
      for (const r of f.p)
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
          const [xi, yi] = r[i],
            [xj, yj] = r[j];
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
        }
      return d;
    }),
  L = 360,
  H = 168,
  NORD = 84,
  grille = Buffer.alloc((L * H) / 8);
for (let j = 0; j < H; j++)
  for (let i = 0; i < L; i++) {
    const x = i - 179.5,
      y = NORD - j - 0.5;
    if ([0, 360, -360].some((d) => dedans(x + d, y))) grille[(j * L + i) >> 3] |= 1 << ((j * L + i) & 7);
  }
writeFileSync(
  'content/terres.json',
  JSON.stringify({ ouest: -180, nord: NORD, pas: 1, l: L, h: H, points: grille.toString('base64') }),
);
console.log(
  `${traits.length} traits de côte, ${traits.reduce((s, r) => s + r.length, 0)} points, ${octets.length} octets`,
);
