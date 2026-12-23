/* La physique du jeu : ce que le joueur découvre doit être vrai dans les nombres. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BLOCK,
  currentAt,
  draft,
  forces,
  freeboard,
  lean,
  leverForce,
  leverOk,
  leverRise,
  loadOk,
  men,
  mu,
  pull,
  RAMP_SLOPE,
  RUT,
  SAFE,
  SLEDGE,
  thrust,
  WEIGHT,
  type Cargo,
} from '../src/worlds/egypt/physics.ts';

test('le sable humide demande presque moitié moins de haleurs que le sable sec', () => {
  assert.ok(men(0) > 40, `à sec, quarante hommes ne suffisent pas (${men(0)})`);
  const best = Math.min(...Array.from({ length: 101 }, (_, i) => men(i / 10)));
  assert.ok(best <= 40);
  assert.ok(best / men(0) > 0.5 && best / men(0) < 0.62, `rapport ${best / men(0)}`);
});
test('trop d\u2019eau redevient un problème', () => {
  assert.ok(mu(9) > mu(5) * 1.4);
  assert.ok(mu(5) < mu(0) && mu(5) < mu(10));
  for (let w = 0; w < 5; w += 0.5) assert.ok(mu(w) > mu(w + 0.5));
  for (let w = 5; w < 10; w += 0.5) assert.ok(mu(w) < mu(w + 0.5));
});
test('sur la rampe, quarante hommes passent avec la bonne dose, pas à sec', () => {
  assert.ok(men(5, RAMP_SLOPE) <= 40, `${men(5, RAMP_SLOPE)} hommes`);
  assert.ok(men(0, RAMP_SLOPE) > 40);
});
test('les forces s\u2019équilibrent', () => {
  for (const w of [0, 3, 5, 9])
    for (const a of [0, 0.05, 0.1, 0.2]) {
      const f = forces(w, a);
      assert.ok(Math.abs(Math.hypot(f.N, f.T) - f.P) < 1e-6 * f.P);
      assert.ok(Math.abs(f.pull - pull(w, a)) < 1e-6);
      assert.ok(Math.abs(f.P - (BLOCK + SLEDGE) * 9.81) < 1e-6);
    }
});
test('le levier : une zone marche, trop loin c\u2019est trop lourd, trop près ça ne monte pas', () => {
  const ok = Array.from({ length: 160 }, (_, i) => 0.14 + i * 0.01).filter(leverOk);
  assert.ok(ok.length >= 8, `zone de ${ok.length} cm`);
  assert.ok(leverForce(1.2) > WEIGHT);
  assert.ok(leverRise(0.16) < RUT);
  assert.ok(ok[0]! > 0.16 && ok[ok.length - 1]! < 1.2);
});
test('la barge : le poids enfonce, le déséquilibre penche, six lots équilibrés passent', () => {
  for (let n = 0; n < 9; n++) assert.ok(draft(n + 1) > draft(n));
  assert.ok(freeboard(6) >= SAFE);
  assert.ok(freeboard(7) < SAFE, `sept lots : ${freeboard(7)} m`);
  const L: Cargo[] = [
    { c: -1, r: 0 },
    { c: -1, r: 1 },
  ];
  assert.ok(lean(L).heel < -2 && lean(L).trim > 0.5);
  const all: Cargo[] = [];
  for (const c of [-1, 0, 1] as const) for (const r of [-1, 0, 1] as const) all.push({ c, r });
  let good = 0,
    tot = 0;
  for (let m = 0; m < 512; m++) {
    const s = all.filter((_, i) => (m >> i) & 1);
    if (s.length !== 6) continue;
    tot++;
    if (loadOk(s)) good++;
  }
  assert.ok(good >= 2 && good < tot / 4, `${good} chargements justes sur ${tot}`);
});
test('le Nil : voile au sud, sans voile au nord ; le courant est plus doux près des rives', () => {
  assert.ok(currentAt(0) > 2 * currentAt(0.95));
  assert.ok(thrust(1, 0) > currentAt(0), 'voile hissée, on remonte même au milieu');
  assert.ok(thrust(0, 0) < currentAt(0.4), 'sans voile, on ne remonte pas');
  assert.ok(thrust(0, Math.PI) > 0, 'sans voile, on descend');
  assert.ok(thrust(1, Math.PI) < -currentAt(0) * 0.5, 'voile hissée, le vent repousse au sud');
});
