/* Le chemin à pied contourne les obstacles, respecte les limites du lieu et s'arrête au plus près d'un but inaccessible. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Space } from '../src/engine/world/collide.ts';

const from = { x: 0, y: 0, z: 0 };
const length = (a: { x: number; z: number }, P: [number, number][]) => {
  let l = 0,
    [x, z] = [a.x, a.z];
  for (const [u, v] of P) {
    l += Math.hypot(u - x, v - z);
    [x, z] = [u, v];
  }
  return l;
};
/** Aucun point du chemin ne traverse un obstacle. */
const free = (s: Space, a: { x: number; z: number }, P: [number, number][]) => {
  let [x, z] = [a.x, a.z];
  for (const [u, v] of P) {
    const n = Math.ceil(Math.hypot(u - x, v - z) / 0.1);
    for (let i = 0; i <= n; i++) {
      const p = { x: x + ((u - x) * i) / n, y: 0, z: z + ((v - z) * i) / n },
        q = { ...p };
      s.resolve(q, 0.25);
      if (Math.hypot(q.x - p.x, q.z - p.z) > 0.05) return false;
    }
    [x, z] = [u, v];
  }
  return true;
};

test('sans obstacle, le chemin est droit', () => {
  const s = new Space(),
    P = s.route(from, { x: 6, z: 3 });
  assert.equal(P.length, 1);
  assert.deepEqual(P[0], [6, 3]);
});

test('un mur se contourne', () => {
  const s = new Space();
  s.box(4, 0, 0.3, 5);
  const P = s.route(from, { x: 8, z: 0 }),
    end = P.at(-1)!;
  assert.deepEqual(end, [8, 0]);
  assert.ok(P.length > 1);
  assert.ok(free(s, from, P), 'le chemin traverse le mur');
  assert.ok(length(from, P) < 15, `détour trop long : ${length(from, P)}`);
});

test('un but enfermé : on va au plus près, sans tourner en rond', () => {
  const s = new Space();
  for (const [x, z, a] of [
    [8, 2, 0],
    [8, -2, 0],
    [6, 0, Math.PI / 2],
    [10, 0, Math.PI / 2],
  ])
    s.box(x!, z!, 2.4, 0.3, a!);
  const P = s.route(from, { x: 8, z: 0 }),
    end = P.at(-1)!;
  assert.ok(Math.hypot(end[0] - 8, end[1]) < 3.4, `arrêt à ${end}`);
  assert.ok(free(s, from, P));
});

test('les limites du lieu et les marches trop hautes arrêtent le chemin', () => {
  const s = new Space();
  s.inside = (x) => x < 5;
  assert.ok(s.route(from, { x: 9, z: 0 }).at(-1)![0] < 5);
  const t = new Space();
  t.terrain = (x) => (x > 3 ? 2 : 0);
  assert.ok(t.route(from, { x: 9, z: 0 }).at(-1)![0] <= 3.1);
});
