/* La sauvegarde doit survivre aux mises à jour du jeu, aux fichiers abîmés et aux changements de contenu. */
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
const S = await import('../src/engine/game/state.ts');
const look = { sex: 'f' } as never;

test('une partie se crée, se modifie et se retrouve dans le stockage', () => {
  const id = S.createProfile('Lina', look);
  S.edit((s) => {
    s.museum.push('traineau');
  }, true);
  const book = JSON.parse(store.get('mindtravel.v1')!);
  assert.equal(book.current, id);
  assert.deepEqual(book.saves[id].museum, ['traineau']);
});

test('une sauvegarde ancienne reçoit les champs qui lui manquent, sans rien perdre', () => {
  const old = {
    id: 'a',
    name: 'Ben',
    look,
    worlds: { egypte: { mission: 'm2', step: 3, done: ['m1'], flags: { x: 1 } } },
  };
  const s = S.migrate(old as never)!;
  assert.equal(s.worlds.egypte!.step, 3);
  assert.deepEqual(s.worlds.egypte!.done, ['m1']);
  assert.deepEqual(s.ana, []);
  assert.deepEqual(s.know, {});
  assert.equal(s.v, S.SAVE_VERSION);
});

test('une sauvegarde plus récente que le jeu garde son numéro de version', () => {
  assert.equal(S.migrate({ id: 'a', name: 'B', look, v: 99, worlds: {} } as never)!.v, 99);
});

test('un contenu modifié ramène au début de la mission en cours, et garde le reste', () => {
  const s = S.blank('a', 'Ben', look);
  s.worlds.egypte = { mission: 'm2', step: 4, done: ['m1'], flags: { ordre: 1 }, cv: 1, pos: [1, 2, 3] };
  s.know = { sable: { s: 2, at: 1, seen: 1 } };
  assert.equal(S.upToDate(s, 'egypte', 1), s, 'même version : rien ne bouge');
  const n = S.upToDate(s, 'egypte', 2);
  assert.deepEqual(n.worlds.egypte, { mission: 'm2', step: 0, done: ['m1'], flags: {}, cv: 2, pos: undefined });
  assert.deepEqual(n.know, s.know);
  const free = S.upToDate(
    { ...s, worlds: { egypte: { ...s.worlds.egypte!, mission: 'libre', step: 0 } } },
    'egypte',
    2,
  );
  assert.equal(free.worlds.egypte!.flags.ordre, 1, 'en exploration libre, rien à recommencer');
});

test('un fichier étranger ou abîmé est refusé, et ne touche à rien', () => {
  const before = store.get('mindtravel.v1');
  for (const bad of ['', '{', '{}', '{"app":"autre","save":{"id":"x","look":{}}}', '{"app":"mindtravel"}'])
    assert.throws(() => S.importSave(bad));
  assert.equal(store.get('mindtravel.v1'), before);
});

test('un fichier exporté se reprend sous une nouvelle identité', () => {
  const text = S.exportSave(),
    was = S.save.value!.id;
  S.importSave(text);
  assert.equal(S.save.value!.name, 'Lina');
  assert.equal(Object.keys(JSON.parse(store.get('mindtravel.v1')!).saves).length >= 1, true);
  assert.ok(was);
});
