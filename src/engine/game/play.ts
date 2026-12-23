/* Services du jeu partagés par les scènes et l'interface : dialogues, savoirs, objets, annonces, écrans. */
import { computed, signal } from '@preact/signals';
import facts from '../../../content/facts.json';
import items from '../../../content/items.json';
import people from '../../../content/people.json';
import dialogues from '../../../content/dialogues.json';
import voices from '../../../content/voix.json';
import { hush, sfx, speak } from '../audio/audio.ts';
import { edit, save, settings } from './state.ts';
import { t, tx, type Txt } from './i18n.ts';

export type Screen =
  | 'titre'
  | 'creer'
  | 'carnet'
  | 'savoirs'
  | 'savoir'
  | 'sac'
  | 'musee'
  | 'objet'
  | 'ciel'
  | 'carte'
  | 'frise'
  | 'labo'
  | 'reglages'
  | 'installer'
  | 'credits'
  | 'relier'
  | 'profils';
export interface Fact {
  d: string;
  c: string;
  t: Txt;
  x: Txt;
  how: Txt;
  doubt?: Txt;
  src: string[];
  use?: Txt;
}
export interface Item {
  t: Txt;
  p: Txt;
  x: Txt;
  c: string;
  f: string[];
  src: string[];
  m?: number;
  y?: number;
  ana?: boolean;
}
export interface Who {
  n: Txt;
  r: Txt;
  c: string;
  x?: Txt;
  src?: string[];
  /** Mission après laquelle sa biographie rejoint le musée, pour ceux que l'on ne rencontre pas. */ after?: string;
}
export const FACTS = facts as unknown as Record<string, Fact>,
  ITEMS = items as unknown as Record<string, Item>,
  PEOPLE = people as unknown as Record<string, Who>;

/* ---- écrans ---- */
export const screen = signal<{ n: Screen; arg?: string }[]>([]);
export const top = computed(() => screen.value[screen.value.length - 1] ?? null);
export const open = (n: Screen, arg?: string) => {
  sfx('ouvre', { v: 0.3 });
  screen.value = [...screen.value, { n, arg }];
};
export const back = () => {
  sfx('ferme', { v: 0.26 });
  screen.value = screen.value.slice(0, -1);
};
export const closeAll = () => {
  screen.value = [];
};

/* ---- annonces ---- */
export interface Note {
  id: number;
  icon: string;
  text: string;
  sub?: string;
}
export const notes = signal<Note[]>([]);
let nid = 0;
export function announce(icon: string, text: string, sub?: string) {
  const n = { id: ++nid, icon, text, sub };
  notes.value = [...notes.value.slice(-2), n];
  setTimeout(() => {
    notes.value = notes.value.filter((q) => q !== n);
  }, 4600);
}

/* ---- savoirs ---- */
/** Découvre un savoir (1), le marque compris (2) ou réutilisé ailleurs (3). Ne redescend jamais. */
export function learn(id: string, level: 1 | 2 | 3 = 1, quiet = false) {
  const f = FACTS[id],
    k = save.value?.know[id];
  if (!f || !save.value) return;
  if (k && k.s >= level) {
    edit((s) => {
      s.know[id]!.seen++;
    });
    return;
  }
  edit((s) => {
    s.know[id] = { s: level, at: Date.now(), seen: (k?.seen ?? 0) + 1 };
  });
  if (quiet) return;
  sfx('etoile', { v: 0.34, wet: 0.5 });
  announce('etoile', tx(f.t), k ? t('savoir_' + level) : t('nouveau_savoir'));
}
export const knows = (id: string, level = 1) => (save.value?.know[id]?.s ?? 0) >= level;
export function gain(id: string, quiet = false) {
  if (!save.value || save.value.museum.includes(id)) return;
  edit((s) => {
    s.museum.push(id);
  });
  if (!quiet) announce('musee', tx(ITEMS[id]!.t), t('nouvel_objet'));
}
/** Une indication donnée une seule fois par voyageur. */
export function once(id: string) {
  if (!save.value || save.value.seen[id]) return false;
  edit((s) => {
    s.seen[id] = 1;
  });
  return true;
}

/* ---- objectif, sous-titres, titres de lieu ---- */
export const goal = signal<{ text: string; at: number } | null>(null);
export const setGoal = (k: string | null, v?: Record<string, string | number>) => {
  goal.value = k ? { text: t(k, v), at: Date.now() } : null;
};
export const sub = signal<{ text: string; high?: boolean } | null>(null);
export const place = signal<{ t: string; x: string } | null>(null);
export const door = signal<{ shut: boolean; t: string; x: string } | null>(null);
export const veil = signal(true);
export const dim = signal(false);
export const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));
/** La Gardienne parle : voix, et sous-titre si demandé ou si la voix manque. */
export async function narrate(id: string, high = false, skip?: () => boolean) {
  const x = (voices as Record<string, Txt>)[id]!,
    text = tx(x);
  const d = await speak(id),
    show = settings.value.subs || !d;
  /* à l'ouverture, une phrase à la fois : chacune reste le temps que la voix met à la dire */
  const parts = (high && text.match(/[^.!?]+[.!?]+/g)?.map((p) => p.trim())) || [text],
    from = Date.now(),
    long = d ? d * 1000 : Math.max(2600, text.length * 58);
  let on = -1;
  while (Date.now() < from + long + 350 && !skip?.()) {
    const read = ((Date.now() - from) / long) * text.length;
    let i = 0;
    for (let n = parts[0]!.length; i < parts.length - 1 && n < read;) n += parts[++i]!.length + 1;
    if (show && i !== on) sub.value = { text: parts[(on = i)]!, high };
    await wait(0.08);
  }
  hush();
  if (show) sub.value = null;
}

/* ---- dialogues ---- */
export interface Dial {
  who: string;
  text: string;
  choices: string[] | null;
  leave?: boolean;
  pick: (i: number) => void;
  n: number;
}
export const dial = signal<Dial | null>(null);
let dn = 0;
interface Line {
  w: string;
  fr: string;
  en: string;
  k?: string;
  v?: string;
}
interface Pick {
  fr: string;
  en: string;
  r: Node[];
}
type Node = Line | { q: Pick[] } | { ask: Pick[] };
export const onSpeak = signal<string | null>(null);
/** Joue un dialogue jusqu'au bout. */
export async function talk(id: string) {
  await run((dialogues as unknown as Record<string, Node[]>)[id]!);
  dial.value = null;
  onSpeak.value = null;
  hush();
}
async function run(nodes: Node[]) {
  for (const n of nodes) {
    if ('w' in n) {
      onSpeak.value = n.w;
      if (n.v) void speak(n.v);
      await new Promise<void>((ok) => {
        dial.value = { who: n.w, text: tx(n), choices: null, pick: () => ok(), n: ++dn };
      });
      if (n.k) learn(n.k);
    } else if ('q' in n) {
      const i = await ask(n.q.map((o) => tx(o)));
      await run(n.q[i]!.r);
    } else {
      const left = [...n.ask];
      while (left.length) {
        const i = await ask(
          [...left.map((o) => tx(o)), settings.value.lang === 'fr' ? 'J\u2019y retourne.' : 'I should go.'],
          true,
        );
        if (i >= left.length) break;
        const [o] = left.splice(i, 1);
        await run(o!.r);
      }
    }
  }
}
const ask = (l: string[], leave = false) =>
  new Promise<number>((ok) => {
    onSpeak.value = null;
    dial.value = {
      who: dial.value?.who ?? '',
      text: dial.value?.text ?? '',
      choices: l,
      leave,
      pick: (i) => {
        sfx('touche', { v: 0.3 });
        ok(i);
      },
      n: ++dn,
    };
  });

/* ---- lentille ---- */
export interface GlassInfo {
  id: string;
  t: string;
  x: string;
  c: string;
  f?: string;
  ana?: boolean;
  tr?: boolean;
  known?: boolean;
  /** Phrase fausse que le joueur cherche à réfuter, s'il y en a une. */
  pr?: string;
}
export const lens = signal<{ x: number; y: number; r: number; hit: GlassInfo | null; card: GlassInfo | null } | null>(
  null,
);
export const lensAlert = signal(false);
/** Phrase fausse en cours : ce qu'elle dit, et ce qui la contredit dans le décor. */
export const claim = signal<{ text: string; hint: string; hit: string[]; ok: boolean } | null>(null);
/* ---- jeu en cours (expérience, énigme) : l'interface propre à chacun ---- */
export const game = signal<{ n: string; s: Record<string, unknown> } | null>(null);
export const tuto = signal<string | null>(null);
