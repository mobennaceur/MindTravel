/* Les missions de Gizeh. Chaque étape a un objectif, un lieu où guider, et un déroulé. La partie reprend toujours au début de l'étape en cours. */
import { Vector3 } from 'three';
import egypte from '../../../content/egypte.json';
import { claim, gain, game, goal, learn, open, place, setGoal, sub, top, tuto, wait } from '../../engine/game/play.ts';
import { edit, save, world } from '../../engine/game/state.ts';
import { t, tx, type Txt } from '../../engine/game/i18n.ts';
import { sfx } from '../../engine/audio/audio.ts';
import * as A from '../../engine/char/anim.ts';
import { Stop } from '../../engine/world/walk.ts';
import { SandLab } from './games/sable.ts';
import { LeverLab } from './games/levier.ts';
import { MERCHANTS, start, type Good, type Merchant } from './games/troc.ts';
import { runHaul } from './haul.ts';
import { Nile } from './nile.ts';
import { U0, type Giza } from './stage.ts';

interface Faux {
  id: string;
  hit: string[];
  c: string;
  f: Txt;
  v: Txt;
  h: Txt;
}
const E = egypte as unknown as { clues: Record<string, { t: Txt; x: Txt }>; links: { r: string }[]; faux: Faux[] },
  V = (s: Giza, x: number, z: number, y = 1.5) => new Vector3(x, s.space.ground(x, z) + y, z);
const SEE: Txt = { fr: 'Examiner', en: 'Examine' };
export interface Step {
  id: string;
  goal: string;
  vars?: () => Record<string, number>;
  way: (s: Giza) => Vector3;
  run: (s: Giza) => Promise<void>;
}
const has = (k: string) => !!world().flags[k],
  flag = (k: string, v = 1) =>
    edit((s) => {
      s.worlds.egypte!.flags[k] = v;
    }, true),
  npcAt = (id: string) => (s: Giza) => s.npc[id]!.p.position.clone().add(new Vector3(0, 1.5, 0));
/** Attend que le joueur parle à quelqu'un, puis joue le dialogue. */
const meet = (who: string, id: string) => async (s: Giza) => {
  let go = false;
  s.talkers[who] = () => {
    go = true;
  };
  await s.until(() => go);
  delete s.talkers[who];
  await s.chat(who, id);
};

/* ---- Mission 1 ---- */
const CLUES: [string, number, number, number, [number, number, number], [number, number, number]][] = [
  ['piste', -33.7, -14.1, 0.5, [-35.0, 1.15, -12.3], [-33.4, 0.05, -14.0]],
  ['trace', -22.4, -14, 0.4, [-25.2, 1.75, -12.1], [-19.5, -0.4, -14.3]],
  ['jarres', -26.8, -11.2, 0.6, [-25.4, 1.5, -9.4], [-26.9, 0.2, -11.3]],
  ['orniere', -32.6, -15.2, 0.6, [-34.5, 1.05, -16.6], [-32.7, 0.0, -14.85]],
  ['poutre', -30, -17, 0.6, [-28.4, 1.6, -18.9], [-29.9, 0.1, -17]],
];
export const clueView = (id: string) => CLUES.find((c) => c[0] === id);
async function clue(s: Giza, c: (typeof CLUES)[0]) {
  s.input.locked = true;
  const y = s.space.ground(c[1], c[2]);
  s.ghost = true;
  void s.cut([c[4][0], y + c[4][1], c[4][2]], [c[5][0], y + c[5][1], c[5][2]], 0.7, s.g.h > s.g.w ? 48 : 36);
  sfx('indice', { v: 0.4 });
  let ok = false;
  game.value = {
    n: 'indice',
    s: {
      t: tx(E.clues[c[0]]!.t),
      x: tx(E.clues[c[0]]!.x),
      end: () => {
        ok = true;
      },
    },
  };
  await s.until(() => ok);
  game.value = null;
  flag('i:' + c[0]);
  s.release(0.6);
  s.ghost = false;
  s.input.locked = false;
}
const M1: Step[] = [
  { id: 'kai', goal: 'o_kai', way: npcAt('kai'), run: meet('kai', 'kai_1') },
  {
    id: 'indices',
    goal: 'o_indices',
    vars: () => ({ n: CLUES.filter((c) => has('i:' + c[0])).length }),
    way: (s) => {
      const c = CLUES.find((q) => !has('i:' + q[0])) ?? CLUES[0]!;
      return V(s, c[1], c[2], 1);
    },
    run: async (s) => {
      s.talkers.kai = () => void s.chat('kai', 'kai_wait');
      s.talkers.ipi = () => void s.chat('ipi', 'ipi_1');
      for (const c of CLUES)
        s.spot({
          id: 'v_voir:' + c[0],
          at: V(s, c[1], c[2], c[3]),
          r: c[0] === 'trace' ? 3.6 : 2.7,
          verb: SEE,
          when: () => !has('i:' + c[0]),
          on: () => void clue(s, c).then(() => s.regoal()),
          prio: 1.4,
        });
      await s.until(() => CLUES.every((c) => has('i:' + c[0])) && !game.value);
      for (const c of CLUES) s.unspot('v_voir:' + c[0]);
      delete s.talkers.kai;
    },
  },
  {
    id: 'relier',
    goal: 'o_relier',
    way: npcAt('kai'),
    run: async (s) => {
      const done = () => E.links.every((l) => has('l:' + l.r));
      if (!done()) {
        await s.sleep(0.8);
        open('relier');
        s.input.locked = true;
      }
      await s.until(() => done() && !top.value);
      flag('relie');
      s.input.locked = false;
      learn('traineau', 1, true);
    },
  },
  { id: 'kai2', goal: 'o_kai2', way: npcAt('kai'), run: meet('kai', 'kai_2') },
  {
    id: 'hesy',
    goal: 'o_hesy',
    way: npcAt('hesy'),
    run: async (s) => {
      s.talkers.khenout = () => void s.chat('khenout', 'khenout_1');
      let go = false;
      s.talkers.hesy = () => {
        go = true;
      };
      await s.until(() => go);
      delete s.talkers.hesy;
      s.npc.hesy!.p.play((p, t2) => {
        A.squat(p, t2, 7);
      }, 0.5);
      s.input.locked = true;
      await s.sleep(0.55);
      await s.chat('hesy', 'hesy_1');
      delete s.talkers.khenout;
      s.input.locked = true;
      await s.fade(async () => {
        s.wakeHesy();
      });
      s.input.locked = false;
    },
  },
  { id: 'kai3', goal: 'o_kai3', way: npcAt('kai'), run: meet('kai', 'kai_3') },
  {
    id: 'essai',
    goal: 'o_essai',
    way: (s) => V(s, -33.8, -23),
    run: async (s) => {
      await trySpot(s, 'main:essai', -33.8, -23.2, { fr: 'Faire un essai', en: 'Run a trial' }, () =>
        s.sub((end) => new SandLab(s.g, false, end)),
      );
      learn('friction', 2);
      learn('sable', 2);
    },
  },
  { id: 'kai4', goal: 'o_kai4', way: npcAt('kai'), run: meet('kai', 'kai_4') },
  {
    id: 'levier',
    goal: 'o_levier',
    way: (s) => V(s, -32.4, -15.8),
    run: async (s) => {
      await trySpot(s, 'main:levier', -32.2, -15.7, { fr: 'Placer le levier', en: 'Place the lever' }, () =>
        s.sub((end) => new LeverLab(s.g, false, end)),
      );
      s.tilt = 0;
      s.placeSled(U0);
      learn('levier', 2);
    },
  },
  {
    id: 'halage',
    goal: 'o_halage',
    way: npcAt('kai'),
    run: async (s) => {
      if (!has('ordre')) {
        await meet('kai', 'kai_5')(s);
        flag('ordre');
      }
      for (;;) {
        let go = false;
        s.spot({
          id: 'main:signal',
          at: V(s, -34.2, -13, 1.4),
          r: 2.8,
          verb: { fr: 'Donner le signal', en: 'Give the signal' },
          on: () => {
            go = true;
          },
          prio: 1,
        });
        await s.until(() => go);
        s.unspot('main:signal');
        if (await runHaul(s)) break;
      }
      learn('traineau', 2, true);
      await s.fade(async () => {
        s.atTop();
      });
    },
  },
  {
    id: 'haut',
    goal: 'o_haut',
    way: npcAt('kai'),
    run: async (s) => {
      s.atTop(true);
      s.input.locked = true;
      const y = s.me.position.y,
        tall = s.g.h > s.g.w;
      await s.cut([-146, y + 14.6, -45], [-60, -8, -14.5], 0.05, tall ? 55 : 40);
      await s.cut([-143, y + 12.4, -42.6], [-60, -7, -13], 5, tall ? 50 : 36);
      s.release(1.2);
      s.input.locked = false;
      await s.chat('kai', 'kai_6');
      await s.forces();
      learn('pente', 2);
      learn('friction', 2);
      for (const i of ['traineau', 'levier', 'ciseau']) gain(i);
      await s.fade(async () => {
        s.descend();
      });
    },
  },
];
/* ---- Mission 2 ---- */
export const BLOCKS: {
  x: number;
  z: number;
  a: number;
  signs: ('kh' | 'w' | 'f')[];
  flip: boolean;
  before?: 'crown' | 'falcon';
  ok?: boolean;
}[] = [
  { x: -44.5, z: -36.0, a: 0, signs: ['w', 'kh', 'f', 'w'], flip: false, before: 'falcon' },
  { x: -31.0, z: -39.6, a: 0, signs: ['w', 'f', 'w', 'kh'], flip: true },
  { x: -37.6, z: -28.0, a: 0.25, signs: ['kh', 'w', 'f', 'w'], flip: true, before: 'crown', ok: true },
  { x: -26.0, z: -30.6, a: -0.5, signs: ['kh', 'f', 'w', 'w'], flip: false },
];
const M2: Step[] = [
  { id: 'dedi', goal: 'o_dedi', way: npcAt('dedi'), run: meet('dedi', 'dedi_1') },
  {
    id: 'signes',
    goal: 'o_signes',
    way: npcAt('dedi'),
    run: async (s) => {
      await s.sleep(0.3);
      let ok = false;
      s.input.locked = true;
      game.value = {
        n: 'tracer',
        s: {
          list: ['kh', 'w', 'f', 'sail'],
          done: () => {
            ok = true;
          },
        },
      };
      await s.until(() => ok);
      game.value = null;
      s.input.locked = false;
      await s.chat('dedi', 'dedi_2');
      learn('sons', 2);
    },
  },
  {
    id: 'bloc',
    goal: 'o_bloc',
    way: (s) => {
      const b = BLOCKS.find((q, i) => !has('b:' + i) && !q.ok) ?? BLOCKS[2]!;
      return V(s, b.x, b.z);
    },
    run: async (s) => {
      s.talkers.dedi = () => void s.chat('dedi', 'dedi_wait');
      let hit = false;
      BLOCKS.forEach((b, i) =>
        s.spot({
          id: 'v_voir:marque' + i,
          at: new Vector3(b.x + Math.sin(b.a) * 0.8, s.space.ground(b.x, b.z) + 0.8, b.z + Math.cos(b.a) * 0.8),
          r: 2.5,
          verb: { fr: 'Lire la marque', en: 'Read the mark' },
          prio: 0.3,
          on: () =>
            void (async () => {
              const r = await s.read(b);
              flag('b:' + i);
              if (r) hit = true;
            })(),
        }),
      );
      await s.until(() => hit);
      BLOCKS.forEach((_, i) => s.unspot('v_voir:marque' + i));
      delete s.talkers.dedi;
      learn('sens', 2);
      learn('marques', 2, true);
    },
  },
  { id: 'dedi2', goal: 'o_dedi2', way: npcAt('dedi'), run: meet('dedi', 'dedi_3') },
  {
    id: 'graver',
    goal: 'o_graver',
    way: (s) => V(s, -28.6, -34),
    run: async (s) => {
      await trySpot(s, 'main:graver', -28.6, -34.6, { fr: 'Composer le nom', en: 'Set out the name' }, () =>
        s.panel('graver'),
      );
      s.carve(true);
      learn('cartouche', 2);
      s.input.locked = true;
      s.ghost = true;
      const y = s.space.ground(-28.6, -34),
        tall = s.g.h > s.g.w;
      await s.cut([-28.9, y + 1.5, tall ? -30.4 : -32.2], [-28.6, y + 0.3, -35.2], 0.9, 40);
      await s.sleep(2.2);
      s.release();
      s.ghost = false;
      s.input.locked = false;
    },
  },
  {
    id: 'dedi3',
    goal: 'o_dedi3',
    way: npcAt('dedi'),
    run: async (s) => {
      await meet('dedi', 'dedi_4')(s);
      for (const i of ['fragment', 'cartouche']) gain(i);
    },
  },
];
/* ---- Mission 3 ---- */
const TR = ['mesure', 'moules', 'sceau', 'scribe', 'lin'];
const M3: Step[] = [
  { id: 'merer', goal: 'o_merer', way: npcAt('merer'), run: meet('merer', 'merer_1') },
  {
    id: 'commerce',
    goal: 'o_commerce',
    vars: () => ({ n: TR.filter((k) => has('t:' + k)).length }),
    way: (s) => {
      const p: Record<string, [number, number]> = {
          mesure: [-27.4, -3.4],
          moules: [-45, 7.6],
          sceau: [-8.6, 4.2],
          scribe: [-7.1, -19.6],
          lin: [-12.6, -3.6],
        },
        k = TR.find((q) => !has('t:' + q)) ?? 'lin';
      return V(s, ...p[k]!);
    },
    run: async (s) => {
      s.talkers.merer = () => void s.chat('merer', 'merer_wait1');
      await s.until(() => TR.every((k) => has('t:' + k)) && !game.value);
      delete s.talkers.merer;
      learn('rations', 1);
    },
  },
  {
    id: 'merer2',
    goal: 'o_merer2',
    way: npcAt('merer'),
    run: async (s) => {
      await meet('merer', 'merer_2')(s);
      setGoods(start(), []);
    },
  },
  {
    id: 'troc',
    goal: 'o_troc',
    way: (s) => ((goods().lin ?? 0) >= 2 ? npcAt('ouni')(s) : npcAt(goods().pain ? 'iti' : 'nofret')(s)),
    run: async (s) => {
      if (!Object.keys(goods()).length) setGoods(start(), []);
      for (const w of Object.keys(MERCHANTS) as Merchant[]) s.talkers[w] = () => void s.trade(w);
      s.talkers.ouni = () => void s.chat('ouni', 'ouni_1');
      await s.until(() => (goods().lin ?? 0) >= 2 && !game.value);
      for (const w of Object.keys(MERCHANTS)) delete s.talkers[w];
      delete s.talkers.ouni;
      learn('troc', 2);
      learn('rations', 2, true);
    },
  },
  {
    id: 'ouni',
    goal: 'o_ouni',
    way: npcAt('ouni'),
    run: async (s) => {
      await meet('ouni', 'ouni_2')(s);
      setGoods({}, seen());
      edit((q) => {
        q.bag = ['rame'];
      }, true);
      s.oarMesh.visible = false;
    },
  },
  {
    id: 'merer3',
    goal: 'o_merer3',
    way: npcAt('merer'),
    run: async (s) => {
      await meet('merer', 'merer_3')(s);
      edit((q) => {
        q.bag = [];
      }, true);
    },
  },
  {
    id: 'nil',
    goal: 'o_nil',
    way: (s) => V(s, 4.6, -9.5),
    run: async (s) => {
      await trySpot(s, 'main:barre', 4.4, -9.5, { fr: 'Prendre la barre', en: 'Take the helm' }, async () => {
        await s.fade(async () => {});
        const r = await s.sub((end) => new Nile(s.g, s.input, end));
        return r;
      });
      learn('vent', 2);
      learn('poussee', 2);
      learn('toura', 1);
    },
  },
  {
    id: 'quai',
    goal: 'o_quai',
    way: (s) => V(s, -2.6, -14),
    run: async (s) => {
      s.quay(true);
      const say = async (k: string) => {
        s.input.locked = true;
        sfx('non', { v: 0.3 });
        sub.value = { text: t(k) };
        await s.sleep(4.2);
        sub.value = null;
        s.input.locked = false;
      };
      let ok = false;
      s.spot({
        id: 'main:pousser',
        at: V(s, 0.6, -14, 1.2),
        r: 3,
        verb: { fr: 'Pousser avec eux', en: 'Push with them' },
        on: () => void say('q_pousser_x'),
      });
      s.spot({
        id: 'v_parler:hommes',
        at: V(s, 3.9, -12.2, 1.5),
        r: 2.2,
        verb: { fr: 'Appeler plus de monde', en: 'Call more people' },
        on: () => void say('q_hommes_x'),
      });
      s.spot({
        id: 'main:jarre',
        at: V(s, -6, -11.6, 0.9),
        r: 2.6,
        verb: { fr: 'Prendre la jarre', en: 'Pick up the jar' },
        on: () => {
          ok = true;
        },
      });
      await s.until(() => ok);
      for (const k of ['main:pousser', 'v_parler:hommes', 'main:jarre']) s.unspot(k);
      await s.quayPour();
      learn('friction', 3);
      sub.value = { text: t('q_ok') };
      await s.sleep(3.6);
      sub.value = null;
    },
  },
  {
    id: 'fin',
    goal: 'o_merer2',
    way: npcAt('merer'),
    run: async (s) => {
      await meet('merer', 'merer_4')(s);
      for (const i of ['lin', 'barge', 'gouvernail', 'papyrus', 'bedja']) gain(i);
      learn('merer', 2);
    },
  },
];
export const MISSIONS: Record<string, Step[]> = { m1: M1, m2: M2, m3: M3 },
  ORDER = ['m1', 'm2', 'm3'];
export const goods = (): Partial<Record<Good, number>> => {
    const o: Partial<Record<Good, number>> = {};
    for (const [k, v] of Object.entries(world().flags)) if (k.startsWith('g:') && v > 0) o[k.slice(2) as Good] = v;
    return o;
  },
  seen = () =>
    Object.keys(world().flags)
      .filter((k) => k.startsWith('v:'))
      .map((k) => k.slice(2) as Good);
export const setGoods = (g: Partial<Record<Good, number>>, sn: Good[]) =>
  edit((s) => {
    const f = s.worlds.egypte!.flags;
    for (const k of Object.keys(f)) if (k.startsWith('g:') || k.startsWith('v:')) delete f[k];
    for (const k of Object.keys(g) as Good[]) f['g:' + k] = g[k]!;
    for (const k of sn) f['v:' + k] = 1;
    s.bag = (g.lin ?? 0) > 0 ? [g.lin! > 1 ? 'lin2' : 'lin1'] : [];
  }, true);
/** Un lieu où s'arrêter pour une expérience ; on peut la quitter et y revenir. */
async function trySpot(s: Giza, id: string, x: number, z: number, verb: Txt, play: () => Promise<boolean>) {
  for (;;) {
    let go = false;
    s.spot({
      id,
      at: V(s, x, z, 1.1),
      r: 2.7,
      verb,
      on: () => {
        go = true;
      },
      prio: 1,
    });
    await s.until(() => go);
    s.unspot(id);
    if (await play()) return;
  }
}

/* ---- après les missions : cinq idées reçues à corriger, preuve à l'appui ---- */
const PROOF: Record<string, [number, number]> = {
  ouvriers: [-15.6, 5.4],
  port: [1.2, -2.6],
  toura: [1.2, -2.6],
  outils: [-36.4, -30.6],
  rampes: [-40, 1.6],
};
async function errata(s: Giza) {
  const left = E.faux.filter((q) => !has('e:' + q.id));
  if (!left.length) return;
  if (left.length === E.faux.length) {
    await s.sleep(1.2);
    place.value = { t: t('faux_t'), x: t('faux_x') };
    void wait(6).then(() => {
      if (place.value?.t === t('faux_t')) place.value = null;
    });
  }
  for (const q of left) {
    const ask = () => {
      setGoal('o_faux', { p: tx(q.f) });
      claim.value = { text: tx(q.f), hint: tx(q.h), hit: q.hit, ok: false };
    };
    ask();
    s.regoal = ask;
    s.guide = () => V(s, ...PROOF[q.id]!);
    await s.until(() => !!claim.value?.ok);
    claim.value = null;
    s.regoal = () => {};
    let read = false;
    s.input.locked = true;
    sfx('etoile', { v: 0.35, wet: 0.5 });
    game.value = {
      n: 'rature',
      s: {
        f: tx(q.f),
        v: tx(q.v),
        c: q.c,
        n: E.faux.filter((o) => has('e:' + o.id)).length + 1,
        m: E.faux.length,
        end: () => {
          read = true;
        },
      },
    };
    await s.until(() => read);
    game.value = null;
    s.input.locked = false;
    flag('e:' + q.id);
    learn(q.id, 2);
  }
  await s.sleep(1);
  sfx('gagne', { v: 0.5, wet: 0.5 });
  place.value = { t: t('faux_fin'), x: t('faux_fin_x') };
  await s.sleep(5);
  place.value = null;
}

/* ---- premiers conseils à Gizeh, une seule fois ---- */
async function hints(s: Giza) {
  const tell = async (k: string, sec: number) => {
      if (save.value!.seen[k]) return;
      edit((q) => {
        q.seen[k] = 1;
      });
      tuto.value = t(k);
      await s.sleep(sec);
      if (tuto.value === t(k)) tuto.value = null;
    },
    calm = () => !s.input.locked && !s.staged && !place.value;
  await s.until(() => !!goal.value && calm());
  await s.sleep(2.5);
  await s.until(calm);
  await tell('tuto_but', 6.5);
  await s.sleep(5);
  await s.until(calm);
  await tell('tuto_lent', 6.5);
}
/* ---- déroulé ---- */
export async function runMissions(s: Giza) {
  claim.value = null;
  if (!world().mission)
    edit((q) => {
      q.worlds.egypte!.mission = 'm1';
      q.worlds.egypte!.step = 0;
    }, true);
  s.setup();
  void hints(s).catch(() => {});
  if (!save.value!.seen.lentille)
    edit((q) => {
      q.seen.lentille = 1;
    });
  while (world().mission && world().mission !== 'libre') {
    const m = world().mission!,
      L = MISSIONS[m]!,
      st = L[world().step];
    if (world().step === 0) {
      await s.sleep(m === 'm1' ? 5.6 : 1.2);
      place.value = { t: t(m), x: '' };
      void wait(4.2).then(() => {
        if (place.value?.t === t(m)) place.value = null;
      });
    }
    if (st) {
      const g = () => setGoal(st.goal, st.vars?.());
      s.regoal = () => {
        if (goal.value) goal.value = { text: t(st.goal, st.vars?.()), at: Date.now() };
      };
      g();
      s.guide = () => st.way(s);
      await st.run(s);
      if (s.dead) throw new Stop();
      edit((q) => {
        q.worlds.egypte!.step++;
      }, true);
      continue;
    }
    const i = ORDER.indexOf(m),
      next = ORDER[i + 1] ?? 'libre';
    edit((q) => {
      const w = q.worlds.egypte!;
      if (!w.done.includes(m)) w.done.push(m);
      w.mission = next;
      w.step = 0;
    }, true);
    sfx('gagne', { v: 0.55, wet: 0.5 });
    place.value = { t: t('m_fin'), x: t(m) };
    await s.sleep(5);
    place.value = null;
    s.setup();
  }
  s.guide = null;
  s.setup();
  await errata(s);
  setGoal('o_libre');
  s.guide = null;
}
