/* L'histoire : cinq missions, chacune en quelques gestes. Elle regarde la cité et dit quoi faire ensuite. */
import { altitude } from './carte.ts';
import { CRUES, MUR, PYR, type Bat, type Cite, type Fait } from './cite.ts';
import type { Foule } from './foule.ts';
import { TYPES, type Type } from './batiments.ts';

type P = readonly [string, string];
export type Cible = { x: number; y: number; n: number };
export type Etape = {
  id: string;
  dit: P;
  n: number;
  /** Où en est-on. */
  val: (h: Histoire) => number;
  debut?: (h: Histoire) => void;
  /** À chaque pas, tant que l'étape dure. */
  pas?: (h: Histoire, dt: number) => void;
  fait?: (h: Histoire, f: Fait) => void;
  cible?: (h: Histoire) => Cible | null;
  /** Bâtiment que l'étape demande : le menu le met en avant. */
  bat?: Type | 'canal';
  /** Découverte donnée à la fin. */
  savoir?: string;
  fin?: (h: Histoire) => void;
};
export type Mission = { nom: P; an: P; roi?: P; ouvre: (Type | 'canal')[]; etapes: Etape[] };

const compte = (t: Type) => (h: Histoire) => h.c.compte(t),
  hauts = (h: Histoire) => h.c.bats.filter((b) => b.t === 'champ' && altitude(b.x + 1.5, b.y + 1.5) > 0.9),
  depuis = (r: 'ble' | 'brique' | 'pot' | 'pain' | 'cedre' | 'pierre') => (h: Histoire) => h.c.total[r] - h.base;

export const MISSIONS: Mission[] = [
  {
    nom: ['Dompter le Nil', 'Taming the Nile'],
    an: ['vers 3300 av. J.-C.', 'around 3300 BC'],
    ouvre: ['champ'],
    etapes: [
      {
        id: 'champ',
        dit: ['Place un champ dans la plaine', 'Place a field on the plain'],
        n: 1,
        val: compte('champ'),
        bat: 'champ',
        debut: (h) => {
          h.c.saison = 2;
          h.c.t = 24;
          h.c.allure = 0;
        },
        cible: (h) => h.place('champ', 36, 34),
      },
      {
        id: 'abri',
        dit: [
          'La crue monte ! Touche ceux qui sont dans la plaine',
          'The flood is rising! Tap the people on the plain',
        ],
        n: 3,
        val: (h) => h.v,
        debut: (h) => {
          h.c.saison = 0;
          h.c.t = 0.4;
          h.c.an = 1;
          h.c.allure = 0.42;
          h.c.crue = CRUES.bonne;
          h.f.veille = true;
          h.placeGens();
        },
        pas: (h) => {
          const l = h.gens.map((i) => h.f.l.find((e) => e.id === i));
          h.v = l.filter((e) => !e || !e.attend).length;
        },
        fin: (h) => {
          h.f.veille = false;
        },
      },
      {
        id: 'terre',
        dit: ['Regarde ce que l’eau a laissé', 'See what the water left behind'],
        n: 1,
        val: (h) => (h.c.sait('limon') ? 1 : 0),
        pas: (h) => {
          const b = h.c.le('champ');
          h.c.allure = h.signe ? 0 : 1.7;
          if (b && h.c.saison === 1 && h.c.eau < altitude(b.x + 1.5, b.y + 1.5) - 0.06) h.signe = { b, s: 'limon' };
        },
      },
      {
        id: 'moisson',
        dit: ['Glisse ton doigt sur les blés mûrs', 'Swipe across the ripe wheat'],
        n: 9,
        val: (h) => h.v,
        pas: (h) => {
          const mur = h.c.bats.some((b) => b.k?.includes(MUR));
          h.c.allure = mur ? (h.c.saison === 2 ? 0.25 : 1) : 2.2;
        },
        fait: (h, f) => {
          if (f.f === 'coupe') h.v++;
          if (f.f === 'perdu') h.c.t = Math.min(h.c.t, 4);
        },
        cible: (h) => {
          const b = h.c.bats.find((q) => q.k?.includes(MUR));
          return b ? { x: b.x, y: b.y, n: 3 } : null;
        },
      },
      {
        id: 'haut',
        dit: ['Place un champ plus haut, loin du fleuve', 'Place a field higher up, far from the river'],
        n: 1,
        val: (h) => hauts(h).filter((b) => b.c <= 0).length,
        bat: 'champ',
        debut: (h) => {
          h.c.allure = 0;
          h.c.res.ble = Math.max(h.c.res.ble, 8);
        },
        cible: (h) =>
          h.place('champ', 31, 36, (x, y) => altitude(x + 1.5, y + 1.5) > 1.03 && altitude(x + 1.5, y + 1.5) < 1.18),
      },
      {
        id: 'canal',
        dit: [
          'La crue n’ira pas jusque-là. Creuse un canal depuis le fleuve',
          'The flood won’t reach it. Dig a canal from the river',
        ],
        n: 1,
        val: (h) => hauts(h).filter((b) => h.c.irrigue(b)).length,
        bat: 'canal',
        debut: (h) => h.ouvre('canal'),
        cible: (h) => {
          const b = hauts(h)[0];
          return b ? { x: b.x, y: b.y, n: 3 } : null;
        },
        savoir: 'canal',
      },
      {
        id: 'recolte',
        dit: ['Récolte 30 blés', 'Harvest 30 wheat'],
        n: 30,
        val: depuis('ble'),
        debut: (h) => {
          h.base = h.c.total.ble;
          h.c.allure = 1;
        },
        pas: (h) => h.presse(),
      },
    ],
  },
  {
    nom: ['Nourrir la cité', 'Feeding the city'],
    an: ['vers 3000 av. J.-C.', 'around 3000 BC'],
    ouvre: ['briqueterie', 'maison', 'palmier'],
    etapes: [
      {
        id: 'briqueterie',
        dit: ['Bâtis une briqueterie, au-dessus de la crue', 'Build a brickyard, above the flood'],
        n: 1,
        val: compte('briqueterie'),
        bat: 'briqueterie',
        debut: (h) => {
          h.c.res.ble = Math.max(h.c.res.ble, 14);
        },
        cible: (h) => h.place('briqueterie', 34, 28),
      },
      {
        id: 'briques',
        dit: ['Touche la bulle pour ramasser les briques', 'Tap the bubble to collect the bricks'],
        n: 12,
        val: (h) => h.c.total.brique,
        savoir: 'brique',
      },
      {
        id: 'maisons',
        dit: ['Bâtis deux maisons', 'Build two houses'],
        n: 2,
        val: (h) => h.c.compte('maison') - 1,
        bat: 'maison',
        cible: (h) => h.place('maison', 29, 33),
      },
      {
        id: 'grenier',
        dit: ['Bâtis un grenier pour garder le blé', 'Build a granary to keep the wheat'],
        n: 1,
        val: compte('grenier'),
        bat: 'grenier',
        debut: (h) => h.ouvre('grenier'),
        cible: (h) => h.place('grenier', 27, 36),
        savoir: 'grenier',
      },
      {
        id: 'reserve',
        // le blé attire du monde : la première visite arrive ici, à coup sûr
        pas: (h) => {
          h.c.sauvage = true;
          if (!h.drap('hippo') && h.c.attire('hippo')) h.leve('hippo');
        },
        dit: ['La prochaine crue sera basse. Mets 60 blés en réserve', 'The next flood will be low. Store 60 wheat'],
        n: 60,
        val: (h) => h.c.res.ble,
        bat: 'champ',
        debut: (h) => {
          h.c.imposee = [CRUES.bonne, CRUES.faible, CRUES.faible, CRUES.faible];
          h.c.suivante = CRUES.bonne;
        },
      },
      {
        id: 'annee',
        dit: [
          'Traverse une année de crue basse sans que personne ait faim',
          'Get through a low-flood year with nobody hungry',
        ],
        n: 1,
        val: (h) => h.v,
        debut: (h) => {
          h.c.suivante = CRUES.faible;
          h.c.imposee = [CRUES.faible, CRUES.faible, CRUES.faible];
        },
        pas: (h) => {
          h.c.allure = h.c.saison === 2 && !h.c.bats.some((b) => b.k?.includes(MUR)) ? 3 : 1;
        },
        fait: (h, f) => {
          if (f.f !== 'repas' || h.c.crue > 0.6) return;
          if (!f.manque) h.v = 1;
          else h.rate = 'faim';
        },
        fin: (h) => {
          h.c.imposee = [];
          h.c.suivante = CRUES.bonne;
          h.c.allure = 1;
        },
        savoir: 'maigre',
      },
    ],
  },
  {
    nom: ['Organiser le commerce', 'Opening trade'],
    an: ['vers 2600 av. J.-C.', 'around 2600 BC'],
    roi: ['sous le roi Snéfrou', 'under King Sneferu'],
    ouvre: ['potier', 'acacia', 'fleurs'],
    etapes: [
      {
        id: 'potier',
        dit: ['Bâtis un atelier de potier', 'Build a potter’s workshop'],
        n: 1,
        val: compte('potier'),
        bat: 'potier',
        cible: (h) => h.place('potier', 35, 25),
      },
      { id: 'jarres', dit: ['Ramasse 8 jarres', 'Collect 8 jars'], n: 8, val: (h) => h.c.total.pot, savoir: 'tour' },
      {
        id: 'port',
        dit: ['Bâtis un port au bord du fleuve', 'Build a harbour on the riverbank'],
        n: 1,
        val: compte('port'),
        bat: 'port',
        debut: (h) => h.ouvre('port'),
        cible: (h) => h.place('port', 42, 36),
      },
      {
        id: 'cedre',
        dit: ['Touche le port, et rapporte 6 poutres de cèdre', 'Tap the harbour and bring back 6 cedar beams'],
        n: 6,
        val: (h) => h.c.total.cedre,
        cible: (h) => h.sur('port'),
        savoir: 'cedre',
      },
      {
        id: 'agrandir',
        dit: ['Touche une maison, puis agrandis-la', 'Tap a house, then upgrade it'],
        n: 1,
        val: (h) => h.c.bats.filter((b) => b.t === 'maison' && b.n > 1 && b.c <= 0).length,
      },
    ],
  },
  {
    nom: ['Construire un monument', 'Building a monument'],
    an: ['vers 2560 av. J.-C.', 'around 2560 BC'],
    roi: ['sous le roi Khéops', 'under King Khufu'],
    ouvre: ['carriere', 'boulangerie', 'lotus'],
    etapes: [
      {
        id: 'carriere',
        dit: ['Ouvre une carrière sur le plateau', 'Open a quarry on the plateau'],
        n: 1,
        val: compte('carriere'),
        bat: 'carriere',
        cible: (h) => h.place('carriere', 24, 13),
      },
      {
        id: 'boulangerie',
        dit: ['Bâtis une boulangerie pour nourrir les équipes', 'Build a bakery to feed the crews'],
        n: 1,
        val: compte('boulangerie'),
        bat: 'boulangerie',
        cible: (h) => h.place('boulangerie', 26, 32),
        savoir: 'pain',
      },
      {
        id: 'base',
        dit: ['Touche le plateau et trace un carré parfait', 'Tap the plateau and mark a perfect square'],
        n: 1,
        val: (h) => h.drap('base'),
        debut: (h) => h.terrain(),
        cible: () => ({ ...PYR, n: 8 }),
        savoir: 'carre',
      },
      {
        id: 'pente',
        dit: ['Choisis la pente de la pyramide', 'Choose the slope of the pyramid'],
        n: 1,
        val: (h) => h.drap('pente'),
        cible: () => ({ ...PYR, n: 8 }),
        savoir: 'pente',
      },
      {
        id: 'etages',
        dit: ['Monte les six étages : des blocs et du pain', 'Raise six levels: blocks and bread'],
        n: 6,
        val: (h) => Math.max(0, (h.c.le('pyramide')?.e ?? 0) - 1),
        cible: (h) => (h.c.peut(ETAGE) ? { ...PYR, n: 8 } : null),
      },
      {
        id: 'pointe',
        dit: ['Pose la dernière pierre', 'Set the last stone'],
        n: 1,
        val: (h) => ((h.c.le('pyramide')?.e ?? 0) > 7 ? 1 : 0),
        cible: () => ({ ...PYR, n: 8 }),
        savoir: 'batisseurs',
      },
    ],
  },
  {
    nom: ['Développer les connaissances', 'Growing knowledge'],
    an: ['vers 2500 av. J.-C.', 'around 2500 BC'],
    ouvre: ['scribes'],
    etapes: [
      {
        id: 'scribes',
        dit: ['Bâtis la maison des scribes', 'Build the house of scribes'],
        n: 1,
        val: compte('scribes'),
        bat: 'scribes',
        cible: (h) => h.place('scribes', 32, 26),
      },
      {
        id: 'compter',
        dit: ['Touche les scribes et compte les réserves', 'Tap the scribes and count the stores'],
        n: 1,
        val: (h) => h.drap('compter'),
        cible: (h) => h.sur('scribes'),
        savoir: 'nombres',
      },
      {
        id: 'corde',
        dit: [
          'La crue a effacé les bornes. Touche les scribes et mesure',
          'The flood wiped out the markers. Tap the scribes and measure',
        ],
        n: 1,
        val: (h) => h.drap('corde'),
        cible: (h) => h.sur('scribes'),
        savoir: 'corde',
      },
      {
        id: 'merer',
        dit: ['Touche le port et conduis la barge de Merer', 'Tap the harbour and steer Merer’s barge'],
        n: 1,
        val: (h) => h.drap('merer'),
        cible: (h) => h.sur('port'),
        savoir: 'merer',
      },
      { id: 'grande', dit: ['Loge 40 habitants', 'House 40 villagers'], n: 40, val: (h) => h.c.hab },
    ],
  },
];
/** Ce que coûte un étage de la pyramide. */
export const ETAGE = { pierre: 5, pain: 5 };

export class Histoire {
  m = 0;
  e = 0;
  /** Compteur libre de l'étape. */
  v = 0;
  base = 0;
  gens: number[] = [];
  signe: { b: Bat; s: string } | null = null;
  /** Un échec à montrer au joueur. */
  rate = '';
  drapeaux: Record<string, number> = {};
  ouverts = new Set<string>(['champ']);
  /** La mission vient de finir : on attend que le joueur continue. */
  attend = false;
  finie = false;
  neuf = true;
  c: Cite;
  f: Foule;
  constructor(c: Cite, f: Foule) {
    this.c = c;
    this.f = f;
  }
  get mission() {
    return MISSIONS[this.m]!;
  }
  get etape(): Etape | null {
    return this.finie || this.attend ? null : (this.mission.etapes[this.e] ?? null);
  }
  drap(k: string) {
    return this.drapeaux[k] ?? 0;
  }
  leve(k: string, v = 1) {
    this.drapeaux[k] = v;
  }
  ouvre(...t: (Type | 'canal')[]) {
    const n = t.filter((q) => !this.ouverts.has(q));
    for (const q of n) this.ouverts.add(q);
    return n;
  }
  /** Ouvre ce que la mission donne, puis sa première étape. */
  commence() {
    this.attend = false;
    this.e = 0;
    const n = this.ouvre(...this.mission.ouvre);
    this.lance();
    return n;
  }
  private lance() {
    this.v = 0;
    this.base = 0;
    this.signe = null;
    this.neuf = true;
    this.etape?.debut?.(this);
  }
  /** Une place conseillée, tant que rien n'est posé. */
  place(t: Type, x: number, y: number, bonne?: (x: number, y: number) => boolean): Cible | null {
    const n = { champ: 3, maison: 2, carriere: 4 }[t as 'champ'] ?? 3,
      p = this.c.cherche(t, x, y, bonne);
    return p ? { x: p[0], y: p[1], n } : null;
  }
  sur(t: Type): Cible | null {
    const b = this.c.le(t);
    return b ? { x: b.x, y: b.y, n: 3 } : null;
  }
  terrain() {
    if (!this.c.le('pyramide')) this.c.met('pyramide', PYR.x, PYR.y, true);
  }
  placeGens() {
    this.gens = [];
    const b = this.c.le('champ')!;
    for (const [dx, dy, q] of [
      [-1.6, 3.6, 'paysan'],
      [1.4, 4.6, 'paysanne'],
      [4.4, 1.2, 'enfant'],
    ] as const) {
      const e = this.f.l.find((o) => !this.gens.includes(o.id)) ?? this.f.ne(q, b.x, b.y);
      e.q = q;
      e.x = b.x + dx;
      e.y = b.y + dy;
      e.attend = true;
      e.route = [];
      e.bulle = 'b_alerte';
      e.tb = 99;
      this.gens.push(e.id);
    }
  }
  /** Le temps file quand il n'y a rien à faire. */
  presse() {
    const mur = this.c.bats.some((b) => b.k?.includes(MUR));
    this.c.allure = mur ? 1 : 2.4;
  }
  /** Un pas. Rend ce qui vient de se passer. */
  avance(dt: number, faits: Fait[]): { fini?: Etape; mission?: Mission } {
    const e = this.etape;
    if (!e) return {};
    for (const f of faits) e.fait?.(this, f);
    e.pas?.(this, dt);
    if (this.valeur < e.n) return {};
    e.fin?.(this);
    if (e.savoir) this.c.decouvre(e.savoir);
    this.e++;
    if (this.e < this.mission.etapes.length) {
      if (this.c.allure !== 1) this.c.allure = 1;
      this.lance();
      return { fini: e };
    }
    const m = this.mission;
    this.c.allure = 1;
    this.attend = true;
    if (this.m === MISSIONS.length - 1) this.finie = true;
    else this.m++;
    return { fini: e, mission: m };
  }
  get valeur() {
    const e = this.etape;
    return e ? Math.min(e.n, Math.floor(e.val(this))) : 0;
  }
  enTexte() {
    const { m, e, v, base, drapeaux, attend, finie } = this;
    return { m, e, v, base, drapeaux, attend, finie, ouverts: [...this.ouverts] };
  }
  static relit(o: any, c: Cite, f: Foule) {
    const h = new Histoire(c, f),
      nb = (v: unknown, a: number, b: number) =>
        typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : a;
    if (!o || typeof o !== 'object') return h;
    h.m = Math.round(nb(o.m, 0, MISSIONS.length - 1));
    h.e = Math.round(nb(o.e, 0, h.mission.etapes.length - 1));
    h.v = nb(o.v, 0, 1e6);
    h.base = nb(o.base, 0, 1e9);
    h.attend = o.attend === true;
    h.finie = o.finie === true;
    if (o.drapeaux && typeof o.drapeaux === 'object')
      for (const k in o.drapeaux) if (typeof o.drapeaux[k] === 'number') h.drapeaux[k] = o.drapeaux[k];
    if (Array.isArray(o.ouverts)) for (const t of o.ouverts) if (t === 'canal' || TYPES.includes(t)) h.ouverts.add(t);
    // une étape qui montait une scène la remonte
    if (!h.attend && !h.finie && (h.etape?.id === 'abri' || h.etape?.id === 'terre')) h.etape.debut?.(h);
    return h;
  }
}
