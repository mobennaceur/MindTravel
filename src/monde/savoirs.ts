/* Les découvertes : une image, une phrase. Le reste se lit si l'on veut. Sources : docs/SOURCES.md. */
type P = readonly [string, string];
export type Savoir = {
  nom: P;
  dit: P;
  plus: P;
  /** Image montrée. */
  im: string;
  /** Sûr, ou discuté par les historiens. */
  doute?: boolean;
};
export const SAVOIRS: Record<string, Savoir> = {
  limon: {
    nom: ['La terre noire', 'The black land'],
    dit: [
      'Chaque été, le Nil déborde et laisse une boue noire où tout pousse.',
      'Every summer the Nile floods and leaves black mud where everything grows.',
    ],
    plus: [
      'Les Égyptiens appelaient leur pays Kemet, « la noire ». Le désert, c’était « la rouge ». Depuis le haut barrage d’Assouan, terminé en 1970, la crue ne passe plus.',
      'Egyptians called their country Kemet, “the black one”. The desert was “the red”. Since the Aswan High Dam was finished in 1970, the flood no longer comes.',
    ],
    im: 'champ_noir',
  },
  canal: {
    nom: ['Le canal', 'The canal'],
    dit: ['Un canal porte l’eau là où la crue n’arrive pas.', 'A canal carries water where the flood cannot reach.'],
    plus: [
      'Sur une tête de massue sculptée vers 3100 av. J.-C., le roi Scorpion tient une houe au bord de l’eau. Beaucoup d’historiens y voient l’ouverture d’un canal.',
      'On a macehead carved around 3100 BC, King Scorpion holds a hoe by the water. Many historians see the opening of a canal.',
    ],
    im: 'v_canal',
    doute: true,
  },
  brique: {
    nom: ['La brique crue', 'The mud brick'],
    dit: [
      'De la boue du Nil, de la paille, un moule, et le soleil la sèche.',
      'Nile mud, straw, a mould, and the sun dries it.',
    ],
    plus: [
      'Maisons, greniers et palais étaient en brique crue. La pierre servait surtout aux temples et aux tombeaux. C’est pourquoi les villes ont presque disparu, et pas les pyramides.',
      'Houses, granaries and palaces were built of mud brick. Stone was mostly for temples and tombs. That is why the towns have nearly vanished and the pyramids have not.',
    ],
    im: 'briqueterie1',
  },
  grenier: {
    nom: ['Le grenier', 'The granary'],
    dit: [
      'Rempli par le haut, vidé par le bas : le grain reste au sec toute l’année.',
      'Filled from the top, emptied from below: grain stays dry all year.',
    ],
    plus: [
      'Des silos en forme de ruche sont peints dans les tombes, et des modèles réduits ont été retrouvés. Qui garde le grain garde la cité : les réserves étaient surveillées et comptées.',
      'Beehive-shaped silos are painted in tombs, and small models have been found. Whoever keeps the grain keeps the town: stores were watched and counted.',
    ],
    im: 'grenier1',
  },
  maigre: {
    nom: ['Les années maigres', 'Lean years'],
    dit: [
      'Une crue trop basse, et la moisson manque. Les réserves sauvent la cité.',
      'Too low a flood, and the harvest fails. Stores save the town.',
    ],
    plus: [
      'La pierre de Palerme, des annales royales gravées vers 2400 av. J.-C., donne pour chaque année une mesure. On y lit en général la hauteur de la crue.',
      'The Palermo Stone, royal annals carved around 2400 BC, gives a measurement for each year. It is generally read as the height of the flood.',
    ],
    im: 'champ_sec',
  },
  tour: {
    nom: ['Le tour de potier', 'The potter’s wheel'],
    dit: ['La terre tourne, les mains montent la jarre.', 'The clay turns, the hands raise the jar.'],
    plus: [
      'Inventé plus tôt au Proche-Orient, le tour arrive en Égypte vers l’époque des grandes pyramides. On le lançait à la main.',
      'Invented earlier in the Near East, the wheel reaches Egypt around the time of the great pyramids. It was spun by hand.',
    ],
    im: 'potier1',
  },
  troc: {
    nom: ['Sans monnaie', 'No coins'],
    dit: [
      'Pas de pièces : on échange du blé et des jarres contre du bois.',
      'No coins: wheat and jars are swapped for timber.',
    ],
    plus: [
      'Pour comparer, les Égyptiens comptaient en chât, une valeur que personne n’avait en poche. Un homme a ainsi acheté une maison contre deux lots de lin et un lit.',
      'To compare, Egyptians counted in shat, a value nobody carried in a pocket. One man bought a house with two lots of linen and a bed.',
    ],
    im: 'r_pot',
  },
  cedre: {
    nom: ['Le cèdre de Byblos', 'Cedar from Byblos'],
    dit: [
      'L’Égypte manque de grands arbres. Le bois vient de la mer, du Liban.',
      'Egypt lacks tall trees. Timber comes by sea, from Lebanon.',
    ],
    plus: [
      'Les annales royales notent, sous le roi Snéfrou, l’arrivée de quarante navires chargés de cèdre. Le bateau enterré près de la Grande Pyramide est fait de ce bois.',
      'Royal annals record, under King Sneferu, the arrival of forty ships filled with cedar. The boat buried beside the Great Pyramid is made of this wood.',
    ],
    im: 'bateau_cedre',
  },
  pain: {
    nom: ['Payés en pain', 'Paid in bread'],
    dit: ['Le salaire des bâtisseurs se mange : du pain et de la bière.', 'Builders’ wages are eaten: bread and beer.'],
    plus: [
      'À Gizeh, on a fouillé la ville des ouvriers : boulangeries, silos, centaines de milliers de fragments de moules à pain. Elle date surtout des rois qui suivent Khéops.',
      'At Giza the workers’ town has been excavated: bakeries, silos, hundreds of thousands of bread-mould fragments. It mostly dates from the kings after Khufu.',
    ],
    im: 'boulangerie1',
  },
  carre: {
    nom: ['Le carré parfait', 'The perfect square'],
    dit: [
      'Quatre piquets, une corde : si les diagonales sont égales, l’angle est droit.',
      'Four stakes, one rope: if the diagonals match, the corners are true.',
    ],
    plus: [
      'Chaque côté de la Grande Pyramide mesure environ 230 mètres, avec quelques centimètres d’écart en moyenne. On ne sait pas exactement comment ils s’y sont pris.',
      'Each side of the Great Pyramid is about 230 metres long, with an average error of a few centimetres. Nobody knows exactly how they did it.',
    ],
    im: 'pyr0',
    doute: true,
  },
  pente: {
    nom: ['La bonne pente', 'The right slope'],
    dit: [
      'Trop raide, elle se fissure. Trop plate, elle ne domine rien.',
      'Too steep and it cracks. Too flat and it towers over nothing.',
    ],
    plus: [
      'À Dahchour, une pyramide de Snéfrou commence à 54 degrés et finit à 43. Ses bâtisseurs ont changé de pente en route, sans doute pour l’alléger. Celle de son fils Khéops tient à presque 52.',
      'At Dahshur, a pyramid of Sneferu starts at 54 degrees and ends at 43. Its builders changed slope midway, probably to lighten it. His son Khufu’s stands at nearly 52.',
    ],
    im: 'pyr3',
    doute: true,
  },
  sable: {
    nom: ['Le sable mouillé', 'Wet sand'],
    dit: [
      'Un peu d’eau durcit le sable : le traîneau glisse deux fois mieux.',
      'A little water firms the sand: the sledge slides twice as easily.',
    ],
    plus: [
      'Une peinture montre un homme versant un liquide devant un traîneau, sept siècles après Khéops. Des physiciens ont mesuré l’effet en 2014. Rien ne prouve que l’équipe de Khéops le faisait déjà.',
      'A painting shows a man pouring liquid before a sledge, seven centuries after Khufu. Physicists measured the effect in 2014. Nothing proves Khufu’s crews already did it.',
    ],
    im: 'carriere1',
    doute: true,
  },
  batisseurs: {
    nom: ['Les bâtisseurs', 'The builders'],
    dit: [
      'Pas des esclaves : des équipes logées, nourries, soignées.',
      'Not slaves: crews who were housed, fed and cared for.',
    ],
    plus: [
      'Les équipes signaient leurs blocs à l’ocre rouge. L’idée d’une armée d’esclaves vient de récits écrits deux mille ans plus tard.',
      'Crews signed their blocks in red ochre. The idea of an army of slaves comes from tales written two thousand years later.',
    ],
    im: 'pyr7',
  },
  nombres: {
    nom: ['Compter en signes', 'Counting in signs'],
    dit: [
      'Un trait vaut 1, une anse 10, une corde 100, un lotus 1 000.',
      'A stroke is 1, an arch 10, a coil 100, a lotus 1,000.',
    ],
    plus: [
      'Dans une tombe d’Abydos, vers 3200 av. J.-C., de petites étiquettes portent déjà des nombres. Compter les biens compte parmi les premiers usages de l’écriture.',
      'In a tomb at Abydos, around 3200 BC, small labels already bear numbers. Counting goods is among the first uses of writing.',
    ],
    im: 'scribes1',
  },
  corde: {
    nom: ['Les tendeurs de corde', 'The rope stretchers'],
    dit: [
      'La crue efface les bornes. Une corde à nœuds retrouve chaque champ.',
      'The flood wipes out boundary stones. A knotted rope finds each field again.',
    ],
    plus: [
      'Une peinture de la tombe de Menna montre des arpenteurs au travail, onze siècles après les pyramides. Le mot géométrie veut dire « mesure de la terre ».',
      'A painting in the tomb of Menna shows surveyors at work, eleven centuries after the pyramids. The word geometry means “measuring the land”.',
    ],
    im: 'champ_noir',
  },
  merer: {
    nom: ['Le journal de Merer', 'Merer’s logbook'],
    dit: [
      'Le plus vieux papyrus écrit connu est un carnet de bord.',
      'The oldest inscribed papyrus known is a logbook.',
    ],
    plus: [
      'Merer dirigeait une équipe de bateliers. Jour après jour, il note ses voyages : le calcaire blanc de Toura, livré par le fleuve au chantier de Khéops. On l’a retrouvé en 2013 au bord de la mer Rouge.',
      'Merer led a boat crew. Day after day he notes his trips: white limestone from Tura, shipped down to Khufu’s site. It was found in 2013 on the Red Sea shore.',
    ],
    im: 'bateau_pierre',
  },
};
/** L'ordre du livre. */
export const LIVRE = Object.keys(SAVOIRS);
