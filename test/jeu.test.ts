/* Les règles, sans écran : la carte, l'eau, l'économie, la sauvegarde, et un robot qui joue les cinq missions. */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEFS, RES, TYPES, vignette } from '../src/monde/batiments.ts';
import { altitude, FLEUVE, N, PLATEAU, pose, px, py, versCase, zone } from '../src/monde/carte.ts';
import { Cite, cle, CRUES, MUR, NOIR, PYR, SEC, type Bat } from '../src/monde/cite.ts';
import { CIVS } from '../src/monde/civs.ts';
import { Foule } from '../src/monde/foule.ts';
import { Histoire, MISSIONS } from '../src/monde/histoire.ts';
import { LIVRE, SAVOIRS } from '../src/monde/savoirs.ts';
import { tousLesMots } from '../src/ui/mots.ts';
import { Robot } from './robot.ts';

const passe = (c: Cite, s: number) => {
  for (let i = 0; i < s * 30; i++) c.avance(1 / 30);
};
const champ = (c: Cite, bas: number, haut: number) => {
  const p = c.cherche(
    'champ',
    34,
    36,
    (x, y) => altitude(x + 1.5, y + 1.5) > bas && altitude(x + 1.5, y + 1.5) < haut,
  )!;
  assert.ok(p, 'une place existe');
  return c.met('champ', p[0], p[1], true);
};

test('la carte : du monde à l’écran et retour, plateau compris', () => {
  let n = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const z = zone(x, y);
      if (z === 0 || z === 1 || z === 6) continue;
      const [a, b] = versCase(px(x + 0.5, y + 0.5), py(x + 0.5, y + 0.5));
      assert.ok(
        Math.floor(a) === x && Math.floor(b) === y,
        `${x},${y} (zone ${z}) revient en ${a.toFixed(1)},${b.toFixed(1)}`,
      );
      n++;
    }
  assert.ok(n > 700);
  assert.equal(pose(PYR.x + 4, PYR.y + 4), 1);
});

test('la crue noircit les champs bas, pas les champs hauts ; un canal les sauve', () => {
  const c = new Cite(),
    bas = champ(c, 0.2, 0.5),
    haut = champ(c, 1.03, 1.18);
  c.saison = 0;
  c.t = 0;
  c.crue = CRUES.bonne;
  passe(c, 15);
  const tous = (b: Bat, e: number) => b.k!.every((k) => k === e);
  assert.ok(tous(bas, NOIR));
  assert.ok(tous(haut, SEC));
  const r = new Robot();
  r.c = c;
  r.canal(haut);
  assert.ok(c.irrigue(haut), 'l’eau arrive');
  assert.ok(tous(haut, NOIR));
});

test('un canal part toujours de l’eau', () => {
  const c = new Cite();
  assert.equal(c.creuse(30, 33), false);
  let n = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (c.creusable(x, y)) n++;
  assert.ok(n > 15);
});

test('le blé pousse, mûrit, et la crue suivante emporte ce qui reste', () => {
  const c = new Cite(),
    b = champ(c, 0.2, 0.5);
  c.saison = 0;
  c.t = 0;
  passe(c, 18 + 26);
  assert.ok(b.k!.filter((k) => k === MUR).length >= 8, b.k!.join());
  const a = c.res.ble;
  assert.ok(c.coupe(b, b.k!.indexOf(MUR)));
  assert.equal(c.res.ble, a + 2);
  // sans bras, personne ne moissonne : l'eau emporte tout
  c.hab = 0;
  passe(c, 30 + 12);
  assert.ok(!b.k!.includes(MUR));
});

test('une maison trop basse est trempée, et se répare', () => {
  const c = new Cite(),
    p = (() => {
      for (let y = 20; y < N; y++)
        for (let x = 20; x < N; x++)
          if (c.juge('maison', x, y).mot === 'bas' && altitude(x + 1, y + 1) < 0.6) return [x, y] as const;
      return null;
    })()!,
    b = c.met('maison', p[0], p[1], true);
  c.saison = 0;
  c.t = 0;
  c.crue = CRUES.bonne;
  passe(c, 14);
  assert.equal(b.eau, true);
  c.res.brique = 4;
  assert.ok(c.repare(b));
  assert.equal(b.eau, false);
});

test('sans blé, des familles partent ; elles reviennent quand il y en a', () => {
  const c = new Cite();
  for (let i = 0; i < 3; i++) {
    const p = c.cherche('maison', 30, 31)!;
    c.met('maison', p[0], p[1], true);
  }
  c.hab = 16;
  c.res.ble = 4;
  c.repas();
  assert.ok(c.hab < 16 && c.hab >= 4);
  c.res.ble = 40;
  c.an++;
  c.repas();
  assert.equal(c.hab, 16);
});

test('la place de la pyramide reste libre', () => {
  const c = new Cite();
  assert.equal(c.juge('carriere', PYR.x + 1, PYR.y + 1).ok, false);
  assert.equal(c.juge('pyramide', PYR.x, PYR.y).ok, true);
  assert.equal(zone(PYR.x + 4, PYR.y + 4), PLATEAU);
});

for (const [graine, zele] of [
  [1, 1],
  [2, 0.6],
  [3, 0.3],
] as const)
  test(`un robot termine les cinq missions (graine ${graine}, soin ${zele})`, () => {
    const r = new Robot(graine);
    r.zele = zele;
    assert.ok(
      r.jusquau((q) => q.h.finie, 5000),
      `bloqué à la mission ${r.h.m + 1}, étape ${r.h.etape?.id}\n${r.journal.slice(-12).join('\n')}`,
    );
    assert.equal(r.c.le('pyramide')?.e, 8);
    for (const s of [
      'limon',
      'canal',
      'brique',
      'grenier',
      'maigre',
      'tour',
      'cedre',
      'pain',
      'carre',
      'pente',
      'batisseurs',
      'nombres',
      'corde',
      'merer',
    ])
      assert.ok(r.c.sait(s), s + ' découvert');
  });

test('la sauvegarde rend la même cité, à n’importe quel moment', () => {
  const r = new Robot(4);
  for (const fin of [20, 90, 200, 330]) {
    r.jusquau((q) => q.t > fin, 5000);
    const o = JSON.parse(r.c.enTexte()),
      c = Cite.relit(o)!,
      h = Histoire.relit(JSON.parse(JSON.stringify(r.h.enTexte())), c, new Foule(c, () => 0.5));
    assert.deepEqual(c.res, r.c.res);
    assert.equal(c.bats.length, r.c.bats.length);
    assert.deepEqual([...c.canaux].sort(), [...r.c.canaux].sort());
    assert.equal(c.mouille.size, r.c.mouille.size);
    assert.equal(h.m, r.h.m);
    assert.equal(h.e, r.h.e);
    assert.equal(h.valeur, r.h.valeur, `étape ${h.etape?.id}`);
  }
});

test('une sauvegarde abîmée ne bloque rien', () => {
  for (const o of [
    null,
    3,
    {},
    { bats: 4 },
    { bats: [] },
    { bats: [{ t: 'maison', x: 'a' }], hab: -4, res: { ble: 'x' } },
    { bats: [{ t: 'maison', x: 24, y: 40 }], canaux: ['a', -4, 9e9], vert: 'zz', saison: 9 },
  ]) {
    const c = Cite.relit(o);
    if (!c) continue;
    passe(c, 80);
    assert.ok(Number.isFinite(c.res.ble) && c.hab >= 0);
  }
});

test('chaque bâtiment a un rôle, un prix payable et un nom dans les deux langues', () => {
  for (const t of TYPES) {
    const d = DEFS[t];
    assert.ok(d.nom[0] && d.nom[1] && d.dit[0] && d.dit[1], t);
    assert.ok(d.dit[0].length < 40, `${t} : « ${d.dit[0]} » est trop long`);
    for (const p of d.prix) for (const r of Object.keys(p)) assert.ok(RES.includes(r as 'ble'), t);
    assert.ok(
      MISSIONS.some((m) => (m.ouvre as string[]).includes(t)) || ['pyramide', 'grenier', 'port'].includes(t),
      t + ' s’obtient',
    );
  }
});

test('les objectifs et les découvertes tiennent en quelques mots', () => {
  for (const m of MISSIONS)
    for (const e of m.etapes) for (const t of e.dit) assert.ok(t.length <= 66, `« ${t} » : ${t.length} signes`);
  for (const s of LIVRE) {
    const q = SAVOIRS[s]!;
    for (const t of q.dit) assert.ok(t.length <= 84, `« ${t} » : ${t.length} signes`);
    for (const t of q.plus) assert.ok(t.length <= 270, `« ${t} » : ${t.length} signes`);
  }
});

test('les images annoncées existent', () => {
  const D = 'static/jeu/v/';
  for (const s of LIVRE) assert.ok(existsSync(D + SAVOIRS[s]!.im + '.webp'), SAVOIRS[s]!.im);
  for (const t of TYPES)
    for (let n = 1; n <= DEFS[t].prix.length; n++) assert.ok(existsSync('static/' + vignette(t, n)), vignette(t, n));
  for (const r of RES) assert.ok(existsSync(`${D}r_${r}.webp`), r);
  for (const c of CIVS) assert.ok(existsSync(`${D}civ_${c.id}.webp`), c.id);
  const o = JSON.parse(readFileSync('static/jeu/planches.json', 'utf8')) as { n: number };
  for (let i = 0; i < o.n; i++) assert.ok(existsSync(`static/jeu/planche${i}.webp`));
});

test('les civilisations sont à leur date, une seule est annoncée jouable', () => {
  assert.equal(CIVS.length, 8);
  assert.deepEqual(
    CIVS.filter((c) => c.jouable).map((c) => c.id),
    ['egypte'],
  );
  for (let i = 1; i < CIVS.length; i++) assert.ok(CIVS[i]!.de > CIVS[i - 1]!.de);
  for (const c of CIVS) assert.ok(c.a > c.de);
});

test('aucune chouette, nulle part', () => {
  const lis = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((f) =>
      f.isDirectory() ? lis(`${d}/${f.name}`) : [`${d}/${f.name}`],
    );
  for (const f of [...lis('src'), ...lis('static')]) {
    assert.ok(!/chouette|hibou|owl/i.test(f.split('/').pop()!), f);
    if (/\.(ts|css|js|json)$/.test(f)) assert.ok(!/chouette|hibou|\bowl\b/i.test(readFileSync(f, 'utf8')), f);
  }
});

test('les textes existent dans les deux langues, sans tiret long', () => {
  for (const [k, [f, e]] of Object.entries(tousLesMots)) {
    assert.ok(f && e, k);
    assert.ok(!/—/.test(f + e), k);
  }
});
void FLEUVE;
void cle;
