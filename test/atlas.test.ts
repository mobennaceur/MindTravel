/* L'atlas range tout, une seule fois par façon de voir, et rien ne se chevauche. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVS, DECOUVERTES, POINTS } from '../src/game/contenu.ts';
import { VUES, carte, dispose, groupes } from '../src/atlas/dispositions.ts';
import { lisTraits, sec } from '../src/art/globe.ts';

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
test('les terres et les mers sont à leur place', () => {
  for (const [nom, lat, lon] of [
    ['Le Caire', 29.5, 30.5],
    ['Syène', 24.5, 32.5],
    ['Rome', 42.5, 13.5],
    ['Bagdad', 33.5, 44.5],
    ['Xi’an', 34.5, 109.5],
    ['Groenland', 72.5, -40.5],
    ['Amazonie', -5.5, -60.5],
    ['pôle Sud', -88.5, 10.5],
  ] as const)
    assert.ok(sec(lat, lon), `${nom} doit être sur la terre ferme`);
  for (const [nom, lat, lon] of [
    ['Méditerranée', 34.5, 20.5],
    ['mer Caspienne', 42.5, 50.5],
    ['mer Rouge', 20.5, 38.5],
    ['Pacifique, latitude des Fidji', -16.5, -120.5],
    ['Atlantique, latitude des Fidji', -16.5, -20.5],
    ['Arctique, latitude de l’île Wrangel', 71.5, 10.5],
    ['pôle Nord', 88.5, 10.5],
  ] as const)
    assert.ok(!sec(lat, lon), `${nom} doit être en mer`);
});
test('les côtes du globe sont des tracés continus, posés sur la sphère', () => {
  const l = lisTraits();
  assert.ok(l.length > 100, `${l.length} tracés`);
  for (const t of l) {
    assert.ok(t.length >= 9 && t.length % 3 === 0);
    for (let i = 0; i < t.length; i += 3) {
      const [x, y, z] = [t[i]!, t[i + 1]!, t[i + 2]!],
        j = (i + 3) % t.length,
        cos = x * t[j]! + y * t[j + 1]! + z * t[j + 2]!;
      assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-4);
      assert.ok(cos > Math.cos(0.42), `saut de ${((Math.acos(cos) * 180) / Math.PI).toFixed(0)} degrés`);
    }
  }
});
