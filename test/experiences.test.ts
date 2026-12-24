/* Ce que les expériences affirment se calcule : rapports d'engrenages, pentes, arcs qui tiennent ou tombent, villes qu'on ne peut pas servir avec moins de fontaines. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chantier, claveau } from '../src/experiences/rome/arc.ts';
import { PLANS as VOUTES } from '../src/experiences/rome/voute.ts';
import { PLANS as PENTES, Aqueduc } from '../src/experiences/rome/aqueduc.ts';
import { distances, type Ville } from '../src/experiences/rome/rues.ts';
import { Anticythere, PLANS as TRAINS } from '../src/experiences/grece/anticythere.ts';
import { NOMS } from '../src/experiences/egypte/cartouche.ts';
import { frottement } from '../src/experiences/egypte/traineau.ts';
import villes from '../content/villes.json' with { type: 'json' };

/** Pose l'arc, laisse le bois partir, fait passer la charge. Rend le plus grand déplacement d'une pierre. */
function essai(k: number, blocs: number[] = [], contreforts: [boolean, boolean] = [true, true]) {
  const a = VOUTES[k]!.arc,
    c = new Chantier(
      a,
      Array.from({ length: a.n }, (_, i) => (blocs.includes(i) ? 'r' : 'v')),
      contreforts,
    );
  for (let i = 0; i < 80; i++) c.pas(1 / 60);
  c.charge = 3;
  for (let i = 0; i <= 220; i++) {
    c.cx = -160 + (320 * i) / 220;
    c.pas(1 / 60);
  }
  return c.bouge();
}
test('un arc de pierres en coin tient sans mortier, même chargé', () => {
  for (const k of [0, 1, 2]) assert.ok(essai(k) < 5, `arc ${k} : ${essai(k).toFixed(1)}`);
});
test('un bloc droit à la place d’un coin fait tomber l’arc, où qu’il soit', () => {
  for (let i = 0; i < 7; i++) assert.ok(essai(1, [i]) > 9, `bloc ${i} : ${essai(1, [i]).toFixed(1)}`);
});
test('des piliers minces s’écartent si l’on oublie un contrefort', () => {
  for (const c of [
    [false, false],
    [true, false],
    [false, true],
  ] as [boolean, boolean][])
    assert.ok(essai(2, [], c) > 9);
});
test('les claveaux se touchent exactement', () => {
  const a = VOUTES[1]!.arc;
  for (let i = 0; i + 1 < a.n; i++) {
    const p = claveau(a, i),
      q = claveau(a, i + 1);
    assert.ok(Math.hypot(p[3]![0] - q[0]![0], p[3]![1] - q[0]![1]) < 1e-9);
  }
});

test('chaque aqueduc a une pente possible, et ne la donne pas au départ', () => {
  PENTES.forEach((p, n) => {
    const e = new Aqueduc('aqueduc');
    e.plan = p;
    e.y = [...p.depart];
    assert.ok(e.bloque() < p.xs.length - 1, `manche ${n} déjà réussie`);
    e.y = e.juste();
    assert.equal(e.bloque(), p.xs.length - 1, `manche ${n} impossible`);
    // les hauteurs justes ne passent pas sous terre
    e.y.forEach((y, i) => p.fixe[i] === null && assert.ok(y < p.sol(p.xs[i]!) - 8, `manche ${n}, pilier ${i} enterré`));
  });
});

test('aucune ville ne se contente de moins de fontaines, et chaque solution annoncée en est une', () => {
  for (const v of villes as Ville[]) {
    const { L, d } = distances(v),
      sert = v.noeuds.map((_, s) =>
        v.maisons.map(([r, t]) => {
          const [a, b] = v.rues[r!]!;
          return Math.min(d[s]![a!]! + L[r!]! * t!, d[s]![b!]! + L[r!]! * (1 - t!)) <= v.portee + 0.01;
        }),
      ),
      tout = (l: number[]) => v.maisons.every((_, i) => l.some((n) => sert[n]![i]));
    for (const s of v.solutions) {
      assert.equal(s.length, v.fontaines);
      assert.ok(tout(s));
    }
    const moins = (k: number, de: number, l: number[]): boolean =>
      k ? v.noeuds.some((_, n) => n >= de && moins(k - 1, n + 1, [...l, n])) : tout(l);
    assert.equal(moins(v.fontaines - 1, 0, []), false);
  }
});

test('les roues justes donnent le bon rythme, les autres non', () => {
  const attendu = [1, 1 / 4, 12];
  TRAINS.forEach((p, n) => {
    const e = new Anticythere('anticythere');
    e.plan = p;
    e.axes = structuredClone(p.axes);
    assert.equal(e.rapport(), 0, 'rien ne tourne au départ');
    for (const a of e.axes) for (const r of a.roues) r.dents = r.besoin;
    assert.ok(Math.abs(e.rapport() - attendu[n]!) < 1e-9, `train ${n} : ${e.rapport()}`);
    // toutes les autres façons de remplir les places
    const vides = p.axes.flatMap((a, i) => a.roues.flatMap((r, k) => (r.fixe ? [] : [[i, k] as const])));
    let bons = 0;
    const pose = (k: number, reste: number[]) => {
      if (k === vides.length) {
        if (Math.abs(e.rapport() - attendu[n]!) < 1e-9) bons++;
        return;
      }
      const [i, j] = vides[k]!;
      reste.forEach((x, q) => {
        e.axes[i]!.roues[j]!.dents = x;
        pose(k + 1, reste.toSpliced(q, 1));
      });
    };
    pose(0, p.plateau);
    assert.equal(bons, 1, `train ${n} : ${bons} solutions`);
  });
});

test('un même signe garde le même son d’un nom à l’autre, et le plateau suffit toujours', () => {
  const sons = new Map<string, string>();
  for (const n of NOMS) {
    assert.equal(n.signes.length, n.sons.length);
    n.signes.forEach((s, i) => {
      if (n.sons[i] === '·') return;
      if (sons.has(s)) assert.equal(sons.get(s), n.sons[i], `${s} change de son`);
      else {
        assert.ok(n.plateau.includes(n.sons[i]!), `« ${n.sons[i]} » absent du plateau`);
        sons.set(s, n.sons[i]!);
      }
    });
  }
});

test('le sable : trop sec il freine, juste humide il aide, détrempé il colle', () => {
  assert.ok(frottement(0.9) < 0.5 * frottement(0) && frottement(2.1) > frottement(0));
  for (let m = 0; m < 0.85; m += 0.05) assert.ok(frottement(m + 0.05) <= frottement(m));
});
