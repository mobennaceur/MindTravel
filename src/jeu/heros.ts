/* Les trois héros : ce qu'ils valent, comment ils frappent, et leur grand coup. */
export type Hero = 'zaya' | 'himil' | 'modeste';
export type Fiche = {
  nom: string;
  metier: [string, string];
  /** Une phrase qui dit comment il joue. */
  style: [string, string];
  coup: [string, string];
  coupDit: [string, string];
  vie: number;
  degats: number;
  /** Secondes entre deux frappes. */
  cadence: number;
  portee: number;
  vitesse: number;
  /** Rayon de couleur autour de ses pas. */
  rayon: number;
  arme: string;
  taille: number;
  flotte: string[][];
  geste: string;
  gesteV: number;
  /** Moment de la frappe dans le geste, en secondes. */
  frappe: number;
  teinte: string;
};
export const HEROS: Record<Hero, Fiche> = {
  zaya: {
    nom: 'Zaya',
    metier: ['Mosaïste', 'Mosaic maker'],
    style: ['Rapide. Lance des tesselles de loin.', 'Fast. Throws tiles from afar.'],
    coup: ['Raz-de-couleur', 'Colour Quake'],
    coupDit: ['Saute et frappe le sol : la couleur déferle.', 'Leaps and slams the ground: colour floods out.'],
    vie: 105,
    degats: 10,
    cadence: 0.48,
    portee: 6.4,
    vitesse: 5.4,
    rayon: 1.0,
    arme: 'marteline',
    taille: 0.94,
    flotte: [
      ['natte00', 'natte01', 'natte02'],
      ['natte10', 'natte11', 'natte12'],
      ['natte20', 'natte21', 'natte22'],
      ['pan00', 'pan01', 'pan02'],
      ['pan10', 'pan11', 'pan12'],
    ],
    geste: 'gifle',
    gesteV: 2.3,
    frappe: 0.13,
    teinte: '#ff8a1c',
  },
  himil: {
    nom: 'Himil',
    metier: ['Capitaine punique', 'Punic captain'],
    style: ['Costaud. Fauche tout autour de lui.', 'Tough. Sweeps everything around him.'],
    coup: ['L’éperon', 'The Ram'],
    coupDit: ['Fonce droit devant et renverse tout.', 'Charges straight ahead and bowls all over.'],
    vie: 165,
    degats: 21,
    cadence: 0.74,
    portee: 2.5,
    vitesse: 4.9,
    rayon: 1.15,
    arme: 'ancre',
    taille: 1.06,
    flotte: [
      ['barbe0', 'barbe1'],
      ['noeud0', 'noeud1'],
    ],
    geste: 'fauche',
    gesteV: 1.75,
    frappe: 0.24,
    teinte: '#a23bd0',
  },
  modeste: {
    nom: 'Modeste',
    metier: ['Boulanger de Pompéi', 'Baker of Pompeii'],
    style: ['Lance des pains brûlants qui explosent.', 'Lobs hot loaves that burst.'],
    coup: ['La grande fournée', 'The Big Batch'],
    coupDit: ['Pluie de pains. Soigne toute l’équipe.', 'Rain of bread. Heals the whole team.'],
    vie: 120,
    degats: 15,
    cadence: 0.95,
    portee: 6.6,
    vitesse: 5.0,
    rayon: 1.0,
    arme: 'pelle',
    taille: 1.0,
    flotte: [],
    geste: 'lance',
    gesteV: 2.2,
    frappe: 0.24,
    teinte: '#e23b32',
  },
};
export const RANG_MAX = 10;
/** Chaque rang ajoute 12 % de vie et de dégâts. */
export const parRang = (rang: number) => 1 + (rang - 1) * 0.12;
export const prix = (rang: number) => [0, 60, 110, 180, 270, 380, 520, 690, 900, 1150][rang] ?? Infinity;
export const ALLIES = {
  f: {
    modele: 'frondeur',
    objet: 'fronde',
    os: 'handslot.r',
    vie: 42,
    degats: 6,
    cadence: 0.85,
    portee: 5.4,
    nom: ['Le frondeur', 'The slinger'],
  },
  p: {
    modele: 'porteuse',
    objet: 'amphore',
    os: 'handslot.r',
    vie: 50,
    degats: 11,
    cadence: 1.6,
    portee: 5,
    nom: ['La porteuse', 'The jar bearer'],
  },
  m: {
    modele: 'musicien',
    objet: 'tambour',
    os: 'handslot.l',
    vie: 48,
    degats: 0,
    cadence: 2.8,
    portee: 3.6,
    nom: ['Le musicien', 'The musician'],
  },
} as const;
export type Metier = keyof typeof ALLIES;
