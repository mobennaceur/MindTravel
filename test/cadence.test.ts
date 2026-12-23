/* La résolution s'adapte à l'appareil, sans jamais rendre l'image floue pour rien. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quality } from '../src/engine/core/quality.ts';

/** Appareil simulé : coût fixe, coût par pixel, plafond imposé. Rend l'historique de la résolution, seconde par seconde. */
function play(sec: number, fixed: number, pixels: number, cap = 60) {
  const q = new Quality(),
    K: number[] = [];
  let t = 0,
    next = 1;
  while (t < sec) {
    const dt = Math.max(1 / cap, fixed + pixels * q.k ** 2);
    q.tick(dt);
    t += dt;
    if (t >= next) {
      K.push(q.k);
      next++;
    }
  }
  return { q, K, mean: K.reduce((s, k) => s + k, 0) / K.length };
}

test('un appareil rapide garde la pleine résolution', () => {
  const { K } = play(120, 0.003, 0.006);
  assert.ok(K.every((k) => k === 1));
});

test('un appareil limité par les pixels retrouve une cadence fluide', () => {
  const { q } = play(40, 0.004, 0.026);
  assert.ok(q.fps >= 46, `cadence ${q.fps.toFixed(0)}`);
  assert.ok(q.k < 1 && q.k >= 0.5);
});

test('en économie d’énergie, à 30 images par seconde, l’image reste nette', () => {
  const { mean, q } = play(600, 0.003, 0.006, 30);
  assert.ok(mean > 0.98, `résolution moyenne ${mean.toFixed(3)}`);
  assert.equal(q.k, 1);
});

test('quand la géométrie est seule en cause, baisser la résolution ne sert à rien, et le jeu le comprend', () => {
  const { mean } = play(300, 0.036, 0.001);
  assert.ok(mean > 0.97, `résolution moyenne ${mean.toFixed(3)}`);
});

test('la résolution remonte quand la charge diminue', () => {
  const q = new Quality();
  const run = (sec: number, px: number) => {
    for (let t = 0; t < sec;) {
      const dt = Math.max(1 / 60, 0.004 + px * q.k ** 2);
      q.tick(dt);
      t += dt;
    }
  };
  run(30, 0.03);
  const low = q.k;
  run(240, 0.004);
  assert.ok(low < 1 && q.k === 1, `${low} puis ${q.k}`);
});
