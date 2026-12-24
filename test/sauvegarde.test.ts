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
// une partie de la version précédente dort sur le téléphone : elle reste intacte et ne trouble rien
store.set('mindtravel.v2', '{"v":2,"done":{"levier":3},"found":["levier"],"best":{}}');
store.set('mindtravel.settings', '{"lang":"en","music":0,"sfx":0.5}');
const S = await import('../src/game/state.ts');

test('les réglages de la version précédente sont repris, sa partie est laissée de côté', () => {
  assert.equal(S.lang.value, 'en');
  assert.equal(S.settings.value.music, 0);
  assert.deepEqual(S.save.value, S.blank());
});

test('une manche réussie est gardée tout de suite', () => {
  S.edit((s) => {
    s.done.voute = 2;
    s.found.push('voute');
  });
  const x = JSON.parse(store.get('mindtravel.v3')!);
  assert.equal(x.done.voute, 2);
  assert.deepEqual(x.found, ['voute']);
  assert.equal(JSON.parse(store.get('mindtravel.v2')!).done.levier, 3);
});

test('une sauvegarde abîmée ne bloque jamais le jeu', () => {
  for (const x of [null, 3, 'zut', [], { done: 'x', found: 4 }]) {
    const s = S.sane(x);
    assert.deepEqual(Object.keys(s).sort(), ['done', 'found', 'v']);
    assert.ok(Array.isArray(s.found));
  }
  assert.deepEqual(S.sane({ done: { voute: 'haut', canaux: 2, fil: NaN } }).done, { canaux: 2 });
});

test('« Effacer ma progression » vide la partie et garde les réglages', () => {
  S.erase();
  assert.deepEqual(S.save.value, S.blank());
  assert.equal(S.lang.value, 'en');
});

test('seuls les réglages valables et choisis par le joueur sont gardés', () => {
  assert.deepEqual(S.choisis(null), {});
  assert.deepEqual(S.choisis({ lang: 'xx', music: 'fort', sfx: 0.3 }), { sfx: 0.3 });
  S.set({ music: 0.6 });
  assert.deepEqual(JSON.parse(store.get('mindtravel.settings')!), { lang: 'en', music: 0.6, sfx: 0.5 });
});
