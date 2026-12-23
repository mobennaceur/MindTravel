/* Écrire son prénom en signes : tout prénom doit donner quelque chose, et le roi doit s'écrire comme au niveau 2. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signes } from '../src/worlds/egypt/alphabet.ts';

const g = (s: string) =>
  signes(s)
    .map((x) => x.g)
    .join('');

test('Khoufou s’écrit avec ses quatre signes, dans l’ordre', () => {
  assert.equal(g('Khoufou'), '𓐍𓅱𓆑𓅱');
  assert.deepEqual(
    signes('Khoufou').map((x) => x.l),
    ['kh', 'ou', 'f', 'ou'],
  );
});

test('accents, majuscules, traits d’union et espaces ne gênent pas', () => {
  assert.equal(g('Éloïse'), g('eloise'));
  assert.equal(g('Anne-Lou'), g('annelou'));
  assert.equal(g(' Zoé 2 '), g('zoe'));
  assert.equal(g('Œdipe'), g('edipe'));
});

test('chaque lettre de l’alphabet a son signe', () => {
  for (const c of 'abcdefghijklmnopqrstuvwxyz') assert.ok(g(c).length > 0, c);
  assert.equal(g(''), '');
  assert.equal(g('محمد'), '');
});
