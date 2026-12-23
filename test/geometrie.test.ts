/* Chaque volume construit par le code doit présenter ses faces vers l'extérieur : sinon il paraît creux ou éclairé à l'envers. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesher } from '../src/engine/geo/mesher.ts';
import { rng } from '../src/engine/core/math.ts';
import * as P from '../src/worlds/egypt/props.ts';
import { buildBody, type Look } from '../src/engine/char/body.ts';
import type { BufferGeometry } from 'three';

/** Volume signé : positif quand les faces regardent dehors. */
function volume(g: BufferGeometry) {
  const p = g.attributes.position!,
    i = g.index!;
  let v = 0;
  for (let k = 0; k < i.count; k += 3) {
    const [a, b, c] = [i.getX(k), i.getX(k + 1), i.getX(k + 2)];
    const [ax, ay, az] = [p.getX(a), p.getY(a), p.getZ(a)],
      [bx, by, bz] = [p.getX(b), p.getY(b), p.getZ(b)],
      [cx, cy, cz] = [p.getX(c), p.getY(c), p.getZ(c)];
    v += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return v / 6;
}
const made = (fn: (m: Mesher) => void) => {
  const m = new Mesher();
  fn(m);
  return m.build();
};

test('objets du chantier et du marché', () => {
  const r = rng(4);
  const all: Record<string, (m: Mesher) => void> = {
    bloc: (m) => P.block(m, 1, 0.8, 1.4),
    traineau: (m) => P.sledge(m),
    poutre: (m) => P.beam(m, 3),
    jarre: (m) => P.jar(m),
    moule: (m) => P.bedja(m),
    miche: (m) => P.loaf(m),
    rocher: (m) => P.rock(m, 1, r),
    ciseau: (m) => P.chiselTool(m),
    maillet: (m) => P.mallet(m),
    silo: (m) => P.silo(m),
    ane: (m) => P.donkey(m, false),
  };
  for (const [k, f] of Object.entries(all)) {
    const v = volume(made(f));
    assert.ok(Number.isFinite(v) && v > 0, `${k} : volume ${v}`);
  }
});

test('un corps humain a le volume d’un corps humain', () => {
  const look = {
    sex: 'm',
    skin: '#9a6844',
    hair: 'court',
    hairColor: '#1a1310',
    eyes: '#3a2417',
    top: 'veste',
    topColor: '#2f5b6b',
    bottom: 'pantalon',
    bottomColor: '#5f5342',
    shoes: 'bottes',
    bag: 'sacoche',
    bagColor: '#7c5231',
    accent: '#7a4b2a',
  } as unknown as Look;
  const v = volume(buildBody(look));
  assert.ok(v > 0.05 && v < 0.2, `volume ${v.toFixed(3)} m3`);
});
