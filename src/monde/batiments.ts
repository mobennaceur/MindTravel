/* Ce que l'on bâtit : place, prix, bras, rôle. Les textes sont courts : un nom, et ce que ça fait. */
export type Res = 'ble' | 'brique' | 'pot' | 'pain' | 'cedre' | 'pierre';
export const RES: Res[] = ['ble', 'brique', 'pot', 'pain', 'cedre', 'pierre'];
export type Type =
  | 'champ'
  | 'maison'
  | 'briqueterie'
  | 'grenier'
  | 'potier'
  | 'port'
  | 'boulangerie'
  | 'carriere'
  | 'pyramide'
  | 'scribes'
  | 'palmier'
  | 'acacia'
  | 'fleurs'
  | 'lotus';
export type Prix = Partial<Record<Res, number>>;
export type Def = {
  nom: readonly [string, string];
  dit: readonly [string, string];
  /** Côté de l'empreinte, en cases. */
  n: number;
  ou: 'plaine' | 'terre' | 'rive' | 'plateau' | 'partout';
  /** Prix de chaque niveau. */
  prix: Prix[];
  /** Habitants qu'il faut pour le faire marcher. */
  bras?: number[];
  places?: number[];
  coffre?: number[];
  fait?: { r: Res; de?: Prix; s: number[]; max: number[] };
  /** Secondes de chantier. */
  s: number;
  decor?: boolean;
  seul?: boolean;
};
export const DEFS: Record<Type, Def> = {
  champ: {
    nom: ['Champ', 'Field'],
    dit: ['Donne du blé si l’eau y vient', 'Gives wheat if water reaches it'],
    n: 3,
    ou: 'plaine',
    prix: [{ ble: 4 }],
    bras: [1],
    s: 1.6,
  },
  maison: {
    nom: ['Maison', 'House'],
    dit: ['Loge des habitants', 'Homes for villagers'],
    n: 2,
    ou: 'terre',
    prix: [{ brique: 10 }, { brique: 16, pot: 4 }, { brique: 22, pot: 6, cedre: 2 }],
    places: [4, 7, 11],
    s: 3,
  },
  briqueterie: {
    nom: ['Briqueterie', 'Brickyard'],
    dit: ['Moule des briques de boue', 'Moulds mud bricks'],
    n: 3,
    ou: 'terre',
    prix: [{ ble: 10 }, { ble: 20, pot: 6 }],
    bras: [2, 3],
    fait: { r: 'brique', s: [1.5, 0.9], max: [14, 26] },
    s: 3,
  },
  grenier: {
    nom: ['Grenier', 'Granary'],
    dit: ['Garde le grain au sec', 'Keeps the grain dry'],
    n: 3,
    ou: 'terre',
    prix: [{ brique: 18 }, { brique: 30, pot: 8 }],
    bras: [1, 1],
    coffre: [90, 220],
    s: 4,
  },
  potier: {
    nom: ['Potier', 'Potter'],
    dit: ['Tourne et cuit des jarres', 'Shapes and fires jars'],
    n: 3,
    ou: 'terre',
    prix: [
      { brique: 14, ble: 6 },
      { brique: 26, cedre: 2 },
    ],
    bras: [2, 3],
    fait: { r: 'pot', s: [2.6, 1.6], max: [8, 14] },
    s: 4,
  },
  port: {
    nom: ['Port', 'Harbour'],
    dit: ['Envoie un navire à Byblos', 'Sends a ship to Byblos'],
    n: 3,
    ou: 'rive',
    prix: [{ brique: 16, pot: 4 }],
    bras: [2],
    s: 4,
    seul: true,
  },
  boulangerie: {
    nom: ['Boulangerie', 'Bakery'],
    dit: ['Change 2 blés en 1 pain', 'Turns 2 wheat into 1 loaf'],
    n: 3,
    ou: 'terre',
    prix: [{ brique: 18, pot: 6 }],
    bras: [2],
    fait: { r: 'pain', de: { ble: 2 }, s: [1.6], max: [12] },
    s: 4,
  },
  carriere: {
    nom: ['Carrière', 'Quarry'],
    dit: ['Taille des blocs de calcaire', 'Cuts limestone blocks'],
    n: 4,
    ou: 'plateau',
    prix: [{ brique: 12, cedre: 4 }],
    bras: [4],
    fait: { r: 'pierre', s: [2.4], max: [12] },
    s: 5,
  },
  pyramide: {
    nom: ['Grande Pyramide', 'Great Pyramid'],
    dit: ['Le tombeau du roi', 'The king’s tomb'],
    n: 8,
    ou: 'plateau',
    prix: [{}],
    s: 1,
    seul: true,
  },
  scribes: {
    nom: ['Maison des scribes', 'House of scribes'],
    dit: ['Annonce la prochaine crue', 'Forecasts the next flood'],
    n: 3,
    ou: 'terre',
    prix: [{ brique: 20, cedre: 4, pierre: 6 }],
    bras: [2],
    s: 5,
    seul: true,
  },
  palmier: {
    nom: ['Palmier', 'Palm tree'],
    dit: ['On se repose à son ombre', 'Villagers rest in its shade'],
    n: 1,
    ou: 'partout',
    prix: [{ ble: 3 }],
    s: 0,
    decor: true,
  },
  acacia: {
    nom: ['Acacia', 'Acacia'],
    dit: ['On se repose à son ombre', 'Villagers rest in its shade'],
    n: 1,
    ou: 'partout',
    prix: [{ ble: 4 }],
    s: 0,
    decor: true,
  },
  fleurs: {
    nom: ['Bleuets', 'Cornflowers'],
    dit: ['Les fleurs des colliers', 'The flowers of garlands'],
    n: 1,
    ou: 'partout',
    prix: [{ ble: 2 }],
    s: 0,
    decor: true,
  },
  lotus: {
    nom: ['Bassin aux lotus', 'Lotus pond'],
    dit: ['La fleur du matin', 'The morning flower'],
    n: 2,
    ou: 'terre',
    prix: [{ brique: 8, pot: 2 }],
    s: 0,
    decor: true,
  },
};
export const TYPES = Object.keys(DEFS) as Type[];
/** L'image d'un bâtiment, à son niveau. */
export const vignette = (t: Type | 'canal', n = 1) =>
  `jeu/v/${t === 'canal' ? 'v_canal' : t === 'champ' ? 'v_champ' : t === 'pyramide' ? 'pyr7' : t === 'palmier' ? 'palmier1' : t === 'fleurs' ? 'fleurs2' : t === 'lotus' ? 'bassin' : t === 'acacia' ? 'acacia' : t + (n > 1 && ['maison', 'briqueterie', 'grenier', 'potier'].includes(t) ? n : 1)}.webp`;
