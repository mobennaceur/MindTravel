/* L'eau du Nil obéit à la terre : elle suit ce qui est creusé, ne traverse rien, ne disparaît pas. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Eau, GH, GW, Terre } from '../src/experiences/egypte/eau.ts';

/** Verse n billes en haut à x, puis laisse couler. */
function pour(t: Terre, x: number, n: number, s: number, y = GH - 0.6) {
  const e = new Eau(t);
  let left = n;
  for (let k = 0; k < s * 60; k++) {
    if (left > 0 && k % 2 === 0) {
      e.add(x + ((k * 7) % 5) * 0.05 - 0.1, y, 0, -1);
      left--;
    }
    e.step(1 / 60);
  }
  return e;
}
const inside = (t: Terre, e: Eau) => {
  let bad = 0;
  for (let i = 0; i < e.n; i++) if (t.solid(e.x[i]!, e.y[i]!) > 0.75) bad++;
  return bad;
};

test('sans canal, l’eau reste en haut', () => {
  const t = new Terre();
  t.basin(0, GH - 0.6, 3, 1.2);
  const e = pour(t, 0, 60, 6);
  assert.equal(e.n, 60);
  for (let i = 0; i < e.n; i++) assert.ok(e.y[i]! > GH - 1.6, `bille à ${e.y[i]}`);
});

test('un canal creusé jusqu’au champ l’amène au champ', () => {
  const t = new Terre();
  t.basin(0, GH - 0.6, 3, 1.2);
  t.basin(1.5, 2, 3, 2);
  for (let k = 0; k <= 60; k++) t.dig((k / 60) * 1.5, GH - 1 - (k / 60) * (GH - 3), 0.5);
  const e = pour(t, 0, 90, 14);
  let got = 0;
  for (let i = 0; i < e.n; i++) if (e.y[i]! < 3.2) got++;
  assert.ok(got > 70, `${got} billes sur 90 arrivées`);
  assert.equal(inside(t, e), 0);
});

test('la pelle entame la terre, jamais la roche', () => {
  const t = new Terre();
  t.rock(0, 7, 0.8);
  assert.equal(t.dig(0, 7, 0.4), 0);
  assert.ok(t.solid(0, 7) > 0.99);
  assert.ok(t.dig(3, 7, 0.4) > 5);
  assert.ok(t.solid(3, 7) < 0.05);
  t.fill(3, 7, 0.5);
  assert.ok(t.solid(3, 7) > 0.95);
});

test('l’eau ne sort pas du jardin par les côtés', () => {
  const t = new Terre();
  t.basin(0, GH / 2, GW - 0.4, GH - 0.4);
  const e = pour(t, 4.4, 200, 8);
  for (let i = 0; i < e.n; i++) assert.ok(Math.abs(e.x[i]!) < GW / 2 + 0.1);
});
