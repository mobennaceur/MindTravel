/* L'atlas range tout, une seule fois par façon de voir, et rien ne se chevauche. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVS, DECOUVERTES, POINTS } from '../src/game/contenu.ts';
import { VUES, carte, dispose, groupes } from '../src/atlas/dispositions.ts';

test('époques et savoirs contiennent chaque découverte, une seule fois', () => {
  for (const v of ['epoques', 'savoirs'] as const) {
    const l = groupes(v).flatMap((g) => g.pts.map((p) => p.id));
    assert.deepEqual([...l].sort(), POINTS.map((p) => p.id).sort(), v);
  }
});
test('chaque liste suit le temps, et chaque personne citée a son entrée', () => {
  for (const v of VUES)
    if (v !== 'lieux')
      for (const g of groupes(v)) {
        assert.ok(g.pts.length, `${v} : « ${g.nom.fr} » est vide`);
        g.pts.forEach((p, i) => assert.ok(!i || g.pts[i - 1]!.annee <= p.annee));
      }
});
test('les lignes ne se chevauchent jamais, du petit téléphone à la tablette', () => {
  for (const l of [320, 393, 768, 1194])
    for (const v of VUES) {
      if (v === 'lieux') continue;
      const d = dispose(v, l),
        y = Object.values(d.places)
          .map((p) => p.y)
          .sort((a, b) => a - b);
      y.forEach((q, i) => assert.ok(!i || q - y[i - 1]! >= 47, `${v} à ${l} : ${(q - y[i - 1]!).toFixed(0)}`));
      for (const p of Object.values(d.places)) assert.ok(p.x > 24 && p.x < l - 200);
      assert.ok(d.fils.every(([a, b]) => d.places[a] && d.places[b]));
    }
});
test('sur la carte, chaque monde est à sa place et aucun nom n’en couvre un autre', () => {
  for (const k of [8, 9.5])
    for (const l of ['fr', 'en'] as const) {
      const d = carte(k),
        boites = CIVS.map((c) => {
          const p = d.places[c.id]!,
            deux = !c.pret && c.court[l].length > 12,
            w = c.court[l].length * (c.pret ? 11 : 7.6) * (deux ? 0.6 : 1),
            h = c.pret ? 24 : deux ? 34 : 17,
            e = c.pret ? 22 : 11,
            [x, y] = {
              bas: [p.x - w / 2, p.y + e - 2],
              haut: [p.x - w / 2, p.y - e - h + 2],
              droite: [p.x + e, p.y - h / 2],
              gauche: [p.x - e - w, p.y - h / 2],
            }[c.etiquette] as [number, number];
          return { id: c.id, p, x, y, w, h };
        });
      assert.ok(Math.abs(d.places.rome!.x - (12.5 + 118) * k) < 1);
      for (const a of boites)
        for (const b of boites) {
          if (a === b) continue;
          assert.ok(
            a.x + a.w < b.x + 2 || b.x + b.w < a.x + 2 || a.y + a.h < b.y + 2 || b.y + b.h < a.y + 2,
            `${a.id} couvre ${b.id} (${l}, ${k})`,
          );
          assert.ok(
            b.p.x < a.x - 4 || b.p.x > a.x + a.w + 4 || b.p.y < a.y - 4 || b.p.y > a.y + a.h + 4,
            `le nom de ${a.id} couvre le point de ${b.id} (${l}, ${k})`,
          );
        }
    }
});
test('les fils qui traversent les civilisations relient au moins deux expériences jouables', () => {
  const longs = groupes('fils').filter((g) => g.pts.filter((p) => DECOUVERTES.some((d) => d.id === p.id)).length > 1);
  assert.ok(longs.length >= 4, `${longs.length} fils`);
  assert.ok(
    longs.some((g) => new Set(g.pts.filter((p) => DECOUVERTES.some((d) => d.id === p.id)).map((p) => p.civ)).size > 1),
  );
});
