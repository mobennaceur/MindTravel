/* Ce que le jeu retient : les réglages et la progression. Tout reste sur l'appareil, rien n'est envoyé ailleurs. */
import { computed, signal } from '@preact/signals';

export type Lang = 'fr' | 'en';
export interface Settings {
  lang: Lang;
  music: number;
  sfx: number;
}
export interface Save {
  v: number;
  /** Manches réussies, par découverte. */ done: Record<string, number>;
  /** Découvertes acquises. */ found: string[];
}
const KEY = 'mindtravel.v3',
  KS = 'mindtravel.settings',
  nav = typeof navigator === 'undefined' ? 'fr' : navigator.language;
export const DEFAULTS: Settings = { lang: /^(fr|ar|es|it|pt)/i.test(nav) ? 'fr' : 'en', music: 0.7, sfx: 0.8 };
export const blank = (): Save => ({ v: 3, done: {}, found: [] });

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
/** Remet d'aplomb ce qui vient du stockage : une valeur abîmée ne doit jamais empêcher de jouer. */
export function sane(s: unknown): Save {
  const o = (s && typeof s === 'object' ? s : {}) as Partial<Save>,
    num = (r: unknown) =>
      Object.fromEntries(
        Object.entries((r && typeof r === 'object' ? r : {}) as Record<string, unknown>).filter(
          (e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]),
        ),
      );
  return {
    v: 3,
    done: num(o.done),
    found: Array.isArray(o.found) ? o.found.filter((x) => typeof x === 'string') : [],
  };
}
/** Seuls les réglages choisis par le joueur sont gardés : sans choix de sa part, le jeu suit la langue du téléphone, même si elle change. */
export function choisis(s: unknown): Partial<Settings> {
  const o = (s && typeof s === 'object' ? s : {}) as Partial<Settings>,
    r: Partial<Settings> = {};
  if (o.lang === 'fr' || o.lang === 'en') r.lang = o.lang;
  if (typeof o.music === 'number') r.music = o.music;
  if (typeof o.sfx === 'number') r.sfx = o.sfx;
  return r;
}
let choix = choisis(read(KS));
export const settings = signal<Settings>({ ...DEFAULTS, ...choix });
export const set = (p: Partial<Settings>) => {
  choix = { ...choix, ...p };
  settings.value = { ...settings.value, ...p };
  write(KS, choix);
};
export const lang = computed(() => settings.value.lang);

const stored = read<Save>(KEY);
export const save = signal<Save>(sane(stored));
/** Le navigateur garde-t-il vraiment la partie ? Non en navigation privée. */
export const storageOk = signal(true);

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
  try {
    d?.transaction('kv', 'readwrite').objectStore('kv').put(JSON.stringify(save.value), KEY);
  } catch {
    /* la copie de secours est facultative */
  }
}
/** Au démarrage : si le stockage principal a été vidé, on repart de la copie de secours. */
export async function recover() {
  if (stored) return;
  const d = await open();
  if (!d) return;
  await new Promise<void>((ok) => {
    try {
      const r = d.transaction('kv').objectStore('kv').get(KEY);
      r.onsuccess = () => {
        try {
          if (r.result && !Object.keys(save.value.done).length) save.value = sane(JSON.parse(r.result as string));
        } catch {
          /* rien à reprendre */
        }
        ok();
      };
      r.onerror = () => ok();
    } catch {
      ok();
    }
  });
}
export function edit(f: (s: Save) => void) {
  const s = structuredClone(save.value);
  f(s);
  save.value = s;
  storageOk.value = write(KEY, s);
  void mirror();
}
export const erase = () => edit((s) => Object.assign(s, blank()));
