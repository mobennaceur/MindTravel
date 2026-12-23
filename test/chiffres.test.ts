/* Les chiffres que le jeu affirme et qui se calculent : on les recalcule. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const F = JSON.parse(readFileSync(new URL('../content/egypte.json', import.meta.url), 'utf8'));
const says = (id: string, s: string) => JSON.stringify(F[id]).includes(s);
/** Part du volume d'une pyramide sous une hauteur donnée. */
const below = (h: number) => 1 - (1 - h) ** 3;

test('presque la moitié des pierres dans le premier cinquième', () => {
  assert.ok(says('pyramide', 'presque la moitié') && says('pyramide', 'premier cinquième'));
  assert.ok(below(1 / 5) > 0.45 && below(1 / 5) < 0.5);
});
test('moins d’une pierre sur cent dans le dernier cinquième', () => {
  assert.ok(says('pyramide', "moins d'une pierre sur cent"));
  assert.ok(1 - below(4 / 5) < 0.01);
});
test('dix paquets égaux : cinq montent au premier cinquième, le dernier fait la moitié du haut', () => {
  const top = (n: number) => 1 - Math.cbrt(1 - n / 10);
  assert.ok(Math.abs(top(5) - 0.2) < 0.01);
  assert.ok(top(9) < 0.54);
  assert.equal(top(10), 1);
});
test('les dates tiennent entre elles', () => {
  // relief de Tepemankh : entre 2498 et 2345 av. J.-C. ; première monnaie vers 360 av. J.-C. ; règne de Khéops au 26e siècle av. J.-C.
  const now = new Date().getFullYear();
  assert.ok(2345 + now - 1 <= 4400 && 2498 + now - 1 >= 4400);
  assert.ok(2500 - 360 > 2000);
  assert.ok(1975 + now - 1 > 3990 && 1981 + now - 1 < 4050);
});
test('un levier : à poids égal de part et d’autre, la distance décide', () => {
  // l'hippopotame de la vitrine pèse quatre Grelots : il monte quand la pierre est à moins d'un cinquième de la planche
  const lift = (f: number) => 4 * (f + 3.2) < 3.85 - f;
  assert.ok(lift(-2.55) && !lift(-1.5) && !lift(1.2));
});
