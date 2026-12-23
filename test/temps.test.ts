/* Le temps du jeu : attendre, animer, s'arrêter net quand on quitte une scène. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Flow, Spring } from '../src/core/flow.ts';

const turn = () => new Promise((r) => setImmediate(r));

test('une attente se termine avec le temps du jeu, pas avec celui de la montre', async () => {
  const f = new Flow();
  let ok = false;
  void f.wait(1).then(() => (ok = true));
  for (let i = 0; i < 9; i++) f.tick(0.1);
  await turn();
  assert.equal(ok, false);
  f.tick(0.2);
  await turn();
  assert.equal(ok, true);
});

test('une animation passe par le début et finit exactement à la fin', async () => {
  const f = new Flow(),
    k: number[] = [];
  void f.tween(0.5, (x) => k.push(x));
  for (let i = 0; i < 20; i++) f.tick(0.04);
  assert.equal(k[0], 0);
  assert.equal(k.at(-1), 1);
  assert.ok(k.every((x, i) => i === 0 || x >= k[i - 1]!));
});

test('quitter une scène arrête tout ce qu’elle avait lancé', async () => {
  const f = new Flow();
  let n = 0,
    fin = false;
  f.every(() => n++);
  void f.wait(0.1).then(() => (fin = true));
  f.tick(0.05);
  f.clear();
  f.tick(1);
  await turn();
  assert.equal(n, 1);
  assert.equal(fin, false);
  assert.equal(f.over, true);
});

test('un ressort dépasse son but, puis s’y arrête, même sur un téléphone lent', () => {
  for (const dt of [1 / 120, 1 / 60, 1 / 15]) {
    const s = new Spring(0, 200, 9);
    s.to = 1;
    let top = 0;
    for (let t = 0; t < 4; t += dt) top = Math.max(top, s.tick(dt));
    assert.ok(top > 1.1 && top < 1.9, `dépassement ${top} au pas ${dt}`);
    assert.ok(Math.abs(s.x - 1) < 0.01);
  }
});
