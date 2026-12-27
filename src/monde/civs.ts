/* Les huit escales, à leur date. Une seule est jouable : les autres le disent. */
type P = readonly [string, string];
export type Civ = { id: string; nom: P; quand: P; de: number; a: number; jouable: boolean };
export const CIVS: Civ[] = [
  {
    id: 'egypte',
    nom: ['Égypte antique', 'Ancient Egypt'],
    quand: ['3300 à 2400 av. J.-C.', '3300 to 2400 BC'],
    de: -3300,
    a: -2400,
    jouable: true,
  },
  {
    id: 'grece',
    nom: ['Grèce antique', 'Ancient Greece'],
    quand: ['480 à 323 av. J.-C.', '480 to 323 BC'],
    de: -480,
    a: -323,
    jouable: false,
  },
  {
    id: 'rome',
    nom: ['Rome antique', 'Ancient Rome'],
    quand: ['27 av. J.-C. à 235', '27 BC to AD 235'],
    de: -27,
    a: 235,
    jouable: false,
  },
  {
    id: 'maya',
    nom: ['Mésoamérique', 'Mesoamerica'],
    quand: ['Mayas, vers 250 à 900', 'Maya, around AD 250 to 900'],
    de: 250,
    a: 900,
    jouable: false,
  },
  {
    id: 'chine',
    nom: ['Chine impériale', 'Imperial China'],
    quand: ['Dynastie Tang, 618 à 907', 'Tang dynasty, 618 to 907'],
    de: 618,
    a: 907,
    jouable: false,
  },
  {
    id: 'bagdad',
    nom: ['Bagdad', 'Baghdad'],
    quand: ['Âge d’or islamique, 762 à 1258', 'Islamic Golden Age, 762 to 1258'],
    de: 762,
    a: 1258,
    jouable: false,
  },
  {
    id: 'mali',
    nom: ['Mali médiéval', 'Medieval Mali'],
    quand: ['XIIIe au XVe siècle', '13th to 15th century'],
    de: 1235,
    a: 1450,
    jouable: false,
  },
  {
    id: 'japon',
    nom: ['Japon historique', 'Historic Japan'],
    quand: ['Époque d’Edo, 1603 à 1868', 'Edo period, 1603 to 1868'],
    de: 1603,
    a: 1868,
    jouable: false,
  },
];
