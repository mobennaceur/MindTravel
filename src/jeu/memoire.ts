/* Ce qui reste d'une fois sur l'autre : l'étape atteinte, et les réglages choisis par le joueur. */
type Boite = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const REGLAGES = 'mindtravel.reglages',
  PARTIE = 'mindtravel.heron';
const boite = (): Boite | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // navigation privée : le jeu marche, sans mémoire
  }
};
const lit = (k: string): Record<string, unknown> => {
  try {
    const v: unknown = JSON.parse(boite()?.getItem(k) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
const ecrit = (k: string, v: unknown) => {
  try {
    boite()?.setItem(k, JSON.stringify(v));
  } catch {
    /* mémoire pleine ou interdite */
  }
};
const choix = lit(REGLAGES);
export const reglages = {
  /** Sans choix du joueur, la langue du téléphone. */
  get langue(): 'fr' | 'en' {
    const c = choix.langue;
    if (c === 'fr' || c === 'en') return c;
    return /^fr/i.test(globalThis.navigator?.language ?? 'fr') ? 'fr' : 'en';
  },
  set langue(l: 'fr' | 'en') {
    choix.langue = l;
    ecrit(REGLAGES, choix);
  },
  get son() {
    return choix.son !== false;
  },
  set son(v: boolean) {
    choix.son = v;
    ecrit(REGLAGES, choix);
  },
};
export const partie = {
  /** Étape à reprendre. */
  lit(noms: readonly string[]) {
    const e = lit(PARTIE).etape;
    return typeof e === 'string' ? Math.max(0, noms.indexOf(e)) : 0;
  },
  ecrit(etape: string) {
    ecrit(PARTIE, { etape });
  },
  efface() {
    try {
      boite()?.removeItem(PARTIE);
    } catch {
      /* rien à effacer */
    }
  },
};
