/* Le troc doit avoir une solution, demander de réfléchir, et ne jamais bloquer le joueur. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS, MERCHANTS, start, worth, type Good, type Merchant } from '../src/worlds/egypt/games/troc.ts';
type Bag = Partial<Record<Good, number>>;
const K = Object.keys(GOODS) as Good[],
  key = (b: Bag) => K.map((g) => b[g] ?? 0).join();
/** Explore tous les échanges justes possibles depuis le sac de départ. */
function reach() {
  const seen = new Map<string, number>([[key(start()), 0]]),
    q: Bag[] = [start()];
  let best = Infinity;
  while (q.length) {
    const b = q.shift()!,
      d = seen.get(key(b))!;
    if ((b.lin ?? 0) >= 2) {
      best = Math.min(best, d);
      continue;
    }
    if (d > 5) continue;
    for (const m of Object.keys(MERCHANTS) as Merchant[]) {
      const M = MERCHANTS[m],
        G = M.takes.filter((g) => (b[g] ?? 0) > 0);
      const give = (i: number, cur: Bag) => {
        if (i === G.length) {
          const w = worth(cur);
          if (!w) return;
          for (const h of M.has) {
            const n = w / GOODS[h].v;
            if (!Number.isInteger(n)) continue;
            const nb: Bag = { ...b };
            for (const g of G) nb[g] = (nb[g] ?? 0) - (cur[g] ?? 0);
            nb[h] = (nb[h] ?? 0) + n;
            const k = key(nb);
            if (!seen.has(k)) {
              seen.set(k, d + 1);
              q.push(nb);
            }
          }
          return;
        }
        for (let n = 0; n <= (b[G[i]!] ?? 0); n++) give(i + 1, { ...cur, [G[i]!]: n });
      };
      give(0, {});
    }
  }
  return { best, states: seen.size };
}
test('deux lots de lin s\u2019obtiennent par des échanges justes, en deux échanges au moins', () => {
  const r = reach();
  assert.ok(r.best >= 2 && r.best <= 4, `solution la plus courte : ${r.best}`);
});
test('le sac de départ vaut exactement le prix demandé', () => {
  assert.equal(worth(start()), 6);
  assert.equal(GOODS.lin.v * 2, 6);
});
test('personne n\u2019accepte directement tout le sac contre du lin', () => {
  const n = MERCHANTS.nofret.takes;
  assert.ok(!(Object.keys(start()) as Good[]).every((g) => n.includes(g)));
});
test('chaque marchand propose autre chose que ce qu\u2019il prend', () => {
  for (const m of Object.values(MERCHANTS)) for (const g of m.has) assert.ok(!m.takes.includes(g));
});
test('aucun échange juste ne mène à une impasse', () => {
  const next = new Map<string, string[]>(),
    q: Bag[] = [start()],
    won = new Set<string>();
  next.set(key(start()), []);
  while (q.length) {
    const b = q.shift()!,
      from = key(b);
    if ((b.lin ?? 0) >= 2) {
      won.add(from);
      continue;
    }
    for (const M of Object.values(MERCHANTS)) {
      const G = M.takes.filter((g) => (b[g] ?? 0) > 0);
      const give = (i: number, cur: Bag) => {
        if (i < G.length) {
          for (let c = 0; c <= b[G[i]!]!; c++) give(i + 1, { ...cur, [G[i]!]: c });
          return;
        }
        const w = worth(cur);
        for (const h of M.has) {
          const n = w / GOODS[h].v;
          if (!w || !Number.isInteger(n)) continue;
          const nb: Bag = { ...b };
          for (const g of G) nb[g] = (nb[g] ?? 0) - (cur[g] ?? 0);
          nb[h] = (nb[h] ?? 0) + n;
          const to = key(nb);
          next.get(from)!.push(to);
          if (!next.has(to)) {
            next.set(to, []);
            q.push(nb);
          }
        }
      };
      give(0, {});
    }
  }
  for (let grew = true; grew;) {
    grew = false;
    for (const [k, l] of next)
      if (!won.has(k) && l.some((x) => won.has(x))) {
        won.add(k);
        grew = true;
      }
  }
  assert.ok(next.size > 100, 'l’exploration couvre tous les sacs possibles');
  assert.deepEqual(
    [...next.keys()].filter((k) => !won.has(k)),
    [],
  );
});
