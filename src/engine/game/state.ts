/* État du jeu : réglages, profils, progression. Tout est enregistré sur l'appareil, rien n'est envoyé ailleurs. */
import { signal, computed, effect } from '@preact/signals';
import type { Look } from '../char/body.ts';

export type Lang = 'fr' | 'en';
export interface Settings {
  lang: Lang;
  text: number;
  music: number;
  sfx: number;
  voice: number;
  subs: boolean;
  simple: boolean;
  colors: boolean;
  calm: boolean;
  quality: 'auto' | 'basse' | 'haute';
  sens: number;
  lefty: boolean;
}
export interface Know {
  /** 1 découverte, 2 comprise, 3 réutilisée ailleurs. */ s: 1 | 2 | 3;
  at: number;
  seen: number;
}
export interface WorldSave {
  mission: string | null;
  step: number;
  done: string[];
  flags: Record<string, number>;
  pos?: [number, number, number];
  /** Version du contenu avec laquelle la partie a été jouée. */ cv?: number;
}
export interface Save {
  v: number;
  id: string;
  name: string;
  look: Look;
  outfit: number;
  gear: string;
  created: number;
  played: number;
  worlds: Record<string, WorldSave>;
  know: Record<string, Know>;
  museum: string[];
  bag: string[];
  ana: string[];
  seen: Record<string, number>;
  intro: boolean;
}
export const SAVE_VERSION = 1;

const KEY = 'mindtravel.v1',
  KS = 'mindtravel.settings';
const nav = typeof navigator === 'undefined' ? 'fr' : navigator.language;
export const DEFAULTS: Settings = {
  lang: /^fr/i.test(nav) ? 'fr' : /^(ar|es|it|pt)/i.test(nav) ? 'fr' : 'en',
  text: 1,
  music: 0.7,
  sfx: 0.8,
  voice: 1,
  subs: true,
  simple: false,
  colors: false,
  calm: false,
  quality: 'auto',
  sens: 1,
  lefty: false,
};
const read = <T>(k: string): T | null => {
  try {
    const s = localStorage.getItem(k);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};

export const settings = signal<Settings>({ ...DEFAULTS, ...(read<Partial<Settings>>(KS) ?? {}) });
export const set = (p: Partial<Settings>) => {
  settings.value = { ...settings.value, ...p };
};
effect(() => {
  write(KS, settings.value);
});

interface Book {
  v: number;
  current: string | null;
  saves: Record<string, Save>;
}
const book: Book = read<Book>(KEY) ?? { v: SAVE_VERSION, current: null, saves: {} };
export const profiles = signal<Save[]>(Object.values(book.saves));
export const save = signal<Save | null>(book.current ? migrate(book.saves[book.current] ?? null) : null);
export const storageOk = signal(true);

/** Fait évoluer une sauvegarde d'une ancienne version. Une sauvegarde plus récente que le jeu est laissée telle quelle. */
export function migrate(s: Save | null): Save | null {
  if (!s) return null;
  const d = blank(s.id, s.name, s.look);
  return { ...d, ...s, worlds: { ...d.worlds, ...s.worlds }, v: Math.max(s.v ?? 0, SAVE_VERSION) };
}
export function blank(id: string, name: string, look: Look): Save {
  return {
    v: SAVE_VERSION,
    id,
    name,
    look,
    outfit: 0,
    gear: 'sacoche',
    created: Date.now(),
    played: 0,
    worlds: { egypte: { mission: null, step: 0, done: [], flags: {} } },
    know: {},
    museum: [],
    bag: [],
    ana: [],
    seen: {},
    intro: false,
  };
}

/* Double écriture : localStorage pour l'immédiat, IndexedDB comme copie de secours. */
let db: Promise<IDBDatabase | null> | null = null;
const open = () =>
  (db ??= new Promise((ok) => {
    try {
      const r = indexedDB.open('mindtravel', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
      setTimeout(() => ok(null), 2500);
    } catch {
      ok(null);
    }
  }));
async function mirror() {
  const d = await open();
  if (!d) return;
  try {
    d.transaction('kv', 'readwrite').objectStore('kv').put(JSON.stringify(book), KEY);
  } catch {
    /* la copie de secours est facultative */
  }
}
/** Au démarrage : si le stockage principal a été vidé, on repart de la copie de secours. */
export async function recover() {
  if (Object.keys(book.saves).length) return false;
  const d = await open();
  if (!d) return false;
  return new Promise<boolean>((ok) => {
    try {
      const r = d.transaction('kv').objectStore('kv').get(KEY);
      r.onsuccess = () => {
        try {
          const b = JSON.parse(r.result as string) as Book;
          if (b?.saves && Object.keys(b.saves).length) {
            Object.assign(book, b);
            profiles.value = Object.values(book.saves);
            save.value = book.current ? migrate(book.saves[book.current] ?? null) : null;
            write(KEY, book);
            ok(true);
            return;
          }
        } catch {
          /* rien à reprendre */
        }
        ok(false);
      };
      r.onerror = () => ok(false);
    } catch {
      ok(false);
    }
  });
}

let timer = 0;
function flush() {
  timer = 0;
  const s = save.value;
  if (s) {
    book.saves[s.id] = s;
    book.current = s.id;
  }
  storageOk.value = write(KEY, book);
  void mirror();
  profiles.value = Object.values(book.saves);
}
/** Modifie la sauvegarde et l'enregistre. now : écriture immédiate. */
export function edit(fn: (s: Save) => void, now = false) {
  const s = save.value;
  if (!s) return;
  const c = structuredClone(s);
  fn(c);
  save.value = c;
  if (now) {
    clearTimeout(timer);
    flush();
  } else if (!timer) timer = setTimeout(flush, 400) as unknown as number;
}
export const flushNow = () => {
  if (timer) {
    clearTimeout(timer);
    flush();
  }
};
export function createProfile(name: string, look: Look, more: Partial<Save> = {}) {
  const id = 'p' + Date.now().toString(36);
  save.value = { ...blank(id, name, look), ...more };
  flush();
  return id;
}
export function useProfile(id: string) {
  const s = migrate(book.saves[id] ?? null);
  if (s) {
    save.value = s;
    flush();
  }
}
export function deleteProfile(id: string) {
  delete book.saves[id];
  if (book.current === id) {
    book.current = null;
    save.value = null;
  }
  flush();
}
export const exportSave = () => JSON.stringify({ app: 'mindtravel', v: SAVE_VERSION, save: save.value });
export function importSave(text: string) {
  const o = JSON.parse(text) as { app?: string; save?: Save };
  if (o.app !== 'mindtravel' || !o.save?.id || !o.save.look) throw new Error('format');
  const s = migrate(o.save)!;
  s.id = 'p' + Date.now().toString(36);
  save.value = s;
  flush();
}
if (typeof addEventListener !== 'undefined') {
  addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushNow();
  });
}

export const lang = computed(() => settings.value.lang);
export const world = () => save.value!.worlds.egypte!;
/** Quand les missions d'un monde ont changé depuis la dernière visite, la mission en cours reprend à son début. Les missions finies et les savoirs restent. */
export function upToDate(s: Save, id: string, v: number): Save {
  const w = s.worlds[id];
  if (!w || w.cv === v) return s;
  const moved = w.cv !== undefined && w.mission !== null && w.mission !== 'libre';
  return {
    ...s,
    worlds: { ...s.worlds, [id]: { ...w, cv: v, ...(moved ? { step: 0, flags: {}, pos: undefined } : {}) } },
  };
}
