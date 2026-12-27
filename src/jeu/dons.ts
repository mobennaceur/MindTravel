/* Les dons : à chaque palier, trois cartes, une seule à garder. Chacune change vraiment la partie en cours. */
import type { Hero } from './heros.ts';

export type Mods = {
  cadence: number;
  force: number;
  rayon: number;
  vitesse: number;
  vie: number;
  jets: number;
  ricochet: number;
  eclat: number;
  aimant: number;
  braise: number;
  escorte: number;
  soin: number;
  charge: number;
};
export const mods = (): Mods => ({
  cadence: 1,
  force: 1,
  rayon: 0,
  vitesse: 1,
  vie: 0,
  jets: 0,
  ricochet: 0,
  eclat: 0,
  aimant: 1,
  braise: 0,
  escorte: 1,
  soin: 0,
  charge: 1,
});
export type Don = {
  id: string;
  icone: string;
  nom: [string, string];
  dit: [string, string];
  max: number;
  fait: (m: Mods) => void;
  sauf?: Hero;
  pour?: Partial<Record<Hero, { nom: [string, string]; dit: [string, string] }>>;
};
export const DONS: Don[] = [
  {
    id: 'cadence',
    icone: 'eclair',
    nom: ['Main leste', 'Quick Hands'],
    dit: ['Frappe 25 % plus vite', 'Strikes 25% faster'],
    max: 4,
    fait: (m) => (m.cadence *= 1.25),
  },
  {
    id: 'force',
    icone: 'poing',
    nom: ['Bras de fer', 'Iron Arm'],
    dit: ['Dégâts +30 %', 'Damage +30%'],
    max: 4,
    fait: (m) => (m.force += 0.3),
  },
  {
    id: 'jets',
    icone: 'trident',
    nom: ['Triple jet', 'Split Shot'],
    dit: ['Un tir de plus', 'One extra shot'],
    max: 3,
    fait: (m) => (m.jets += 1),
    pour: {
      himil: { nom: ['Lame de fond', 'Ground Swell'], dit: ['Chaque coup lance une vague', 'Each swing sends a wave'] },
      modeste: { nom: ['Double fournée', 'Double Batch'], dit: ['Un pain de plus', 'One extra loaf'] },
    },
  },
  {
    id: 'rayon',
    icone: 'pas',
    nom: ['Grands pas', 'Big Steps'],
    dit: ['Peint plus large', 'Paints wider'],
    max: 3,
    fait: (m) => (m.rayon += 0.45),
  },
  {
    id: 'vitesse',
    icone: 'aile',
    nom: ['Sandales ailées', 'Winged Sandals'],
    dit: ['Court 15 % plus vite', 'Runs 15% faster'],
    max: 2,
    fait: (m) => (m.vitesse += 0.15),
  },
  {
    id: 'vie',
    icone: 'coeur',
    nom: ['Bon pain', 'Good Bread'],
    dit: ['Vie +40, et soigne', 'Health +40, and heals'],
    max: 4,
    fait: (m) => ((m.vie += 40), (m.soin += 60)),
  },
  {
    id: 'ricochet',
    icone: 'ricochet',
    nom: ['Ricochet', 'Ricochet'],
    dit: ['Chaque tir touche un Terne de plus', 'Each shot hits one more Dull'],
    max: 2,
    fait: (m) => (m.ricochet += 1),
    sauf: 'himil',
    pour: {
      modeste: { nom: ['Pain rebond', 'Bouncy Bread'], dit: ['Les pains explosent deux fois', 'Loaves burst twice'] },
    },
  },
  {
    id: 'eclat',
    icone: 'eclat',
    nom: ['Feu d’émail', 'Enamel Burst'],
    dit: ['Les Ternes explosent en couleur', 'Dulls burst into colour'],
    max: 2,
    fait: (m) => (m.eclat += 1),
  },
  {
    id: 'braise',
    icone: 'flamme',
    nom: ['Sol brûlant', 'Burning Floor'],
    dit: ['La mosaïque brûle les Ternes', 'The mosaic burns Dulls'],
    max: 2,
    fait: (m) => (m.braise += 5),
  },
  {
    id: 'escorte',
    icone: 'groupe',
    nom: ['Bande soudée', 'Tight Crew'],
    dit: ['Alliés 50 % plus forts', 'Allies 50% stronger'],
    max: 2,
    fait: (m) => (m.escorte += 0.5),
  },
  {
    id: 'charge',
    icone: 'marteau',
    nom: ['Élan', 'Surge'],
    dit: ['Grand coup 35 % plus tôt', '35% faster big move'],
    max: 2,
    fait: (m) => (m.charge += 0.35),
  },
  {
    id: 'aimant',
    icone: 'aimant',
    nom: ['Aimant', 'Magnet'],
    dit: ['Attire les tesselles de loin', 'Pulls tiles from afar'],
    max: 1,
    fait: (m) => ((m.aimant = 3), (m.charge += 0.1)),
  },
];
export const PALIERS = [55, 130, 230, 350, 490, 650, 830, 1030, 1250];
/** Trois dons différents, sans ceux qui sont déjà au plus haut. */
export function tire(pris: Record<string, number>, allies: number, h: Hero, r: () => number = Math.random) {
  const l = DONS.filter((d) => (pris[d.id] ?? 0) < d.max && d.sauf !== h && (d.id !== 'escorte' || allies > 0)),
    o: Don[] = [];
  while (o.length < 3 && l.length) o.push(l.splice(Math.floor(r() * l.length), 1)[0]);
  return o;
}
