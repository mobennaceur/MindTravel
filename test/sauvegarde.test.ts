/* La partie doit survivre à tout : page fermée, fichier abîmé, ancienne version. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
});
const S = await import('../src/game/state.ts');

test('un tableau réussi est gardé tout de suite', () => {
  S.edit((s) => {
    s.done.levier = 2;
    s.found.push('levier');
  });
  const x = JSON.parse(store.get('mindtravel.v2')!);
  assert.equal(x.done.levier, 2);
  assert.deepEqual(x.found, ['levier']);
});

test('une sauvegarde abîmée ne bloque jamais le jeu', () => {
  for (const x of [null, 3, 'zut', [], { done: 'x', found: 4, best: { levier: 'haut', nil: 12, marche: NaN } }]) {
    const s = S.sane(x);
    assert.deepEqual(Object.keys(s).sort(), ['best', 'done', 'found', 'v']);
    assert.ok(Array.isArray(s.found));
  }
  assert.deepEqual(S.sane({ best: { levier: 'haut', nil: 12, marche: NaN } }).best, { nil: 12 });
});

test('« Tout recommencer » vide la partie et garde les réglages', () => {
  S.set({ music: 0, lang: 'en' });
  S.erase();
  assert.deepEqual(S.save.value, S.blank());
  assert.equal(S.settings.value.music, 0);
  assert.equal(S.lang.value, 'en');
});
