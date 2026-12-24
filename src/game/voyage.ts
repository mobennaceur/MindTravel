/* Le fil du jeu : où l'on est, où l'on peut aller, ce qui est acquis. */
import { computed, signal } from '@preact/signals';
import { Experience, carton, consigne, finie, manches } from '../core/scene.ts';
import type { Moteur } from '../core/moteur.ts';
import { C } from '../art/peinture.ts';
import { Decor, Nuit, Ouverture, Traversee } from './decors.ts';
import { EXPERIENCES } from '../experiences/registre.ts';
import { DECOUVERTES, civ, dec } from './contenu.ts';
import { edit, save } from './state.ts';
import { musique, silence, son } from '../sound/audio.ts';

export type Lieu = 'titre' | 'atlas' | 'monde' | 'jeu' | 'musee' | 'voyage';
export const lieu = signal<Lieu>('titre');
export const monde = signal('egypte');
export const jeu = signal<string | null>(null);
export type Feuille = null | { k: 'fiche' | 'avenir'; id: string } | { k: 'reglages' | 'installer' | 'credits' };
export const feuille = signal<Feuille>(null);
export const install = signal<{ ios: boolean; standalone: boolean; prompt: (() => void) | null }>({
  ios: false,
  standalone: false,
  prompt: null,
});
export const offline = signal<'non' | 'encours' | 'oui'>('non');
export const update = signal<(() => void) | null>(null);

export const acquis = (id: string) => save.value.found.includes(id);
/** Première découverte pas encore faite, dans l'ordre du voyage. */
export const suivante = computed(() => DECOUVERTES.find((d) => !save.value.found.includes(d.id)) ?? null);

/** Fil suivi en ce moment : un savoir, d'une civilisation à l'autre. */
export const fil = signal<string | null>(null);
/** Découvertes jouables d'un fil, de la plus ancienne à la plus récente. */
export const surLeFil = (k: string) =>
  DECOUVERTES.filter((d) => d.domaine === k || d.fils.includes(k)).sort((a, b) => a.annee - b.annee);
export function suivre(k: string) {
  const l = surLeFil(k),
    d = l.find((x) => !acquis(x.id)) ?? l[0];
  if (!d) return;
  joue(d.id);
  fil.value = k;
}

let m!: Moteur;
const quitte = () => {
  silence();
  consigne.value = null;
  carton.value = null;
  manches.value = null;
  finie.value = null;
  jeu.value = null;
  feuille.value = null;
};
export function brancher(x: Moteur) {
  m = x;
  m.pose(new Ouverture(lumiere));
  musique('atlas');
}
export function titre() {
  fil.value = null;
  m.va(
    () => new Ouverture(lumiere),
    C.encre,
    () => {
      quitte();
      lieu.value = 'titre';
    },
  );
}
export function atlas() {
  fil.value = null;
  son('page');
  m.va(
    () => new Nuit(),
    C.encre,
    () => {
      quitte();
      lieu.value = 'atlas';
      musique('atlas');
    },
  );
}
export function musee() {
  fil.value = null;
  son('page');
  m.va(
    () => new Nuit(),
    C.encre,
    () => {
      quitte();
      lieu.value = 'musee';
      musique('atlas');
    },
  );
}
/** Une lumière touchée sur la Terre : un monde ouvert, ou ce qui s'y prépare. */
const lumiere = (c: string) => (civ(c).pret ? versMonde(c) : (feuille.value = { k: 'avenir', id: c }));
/** Depuis l'ouverture, on plonge vers la lumière du monde choisi. */
const plonge = (c: string) => m.scene instanceof Ouverture && m.scene.vise(c);
export function versMonde(c: string) {
  plonge(c);
  fil.value = null;
  son('page');
  m.va(
    () => new Decor(c),
    civ(c).teinte,
    () => {
      quitte();
      monde.value = c;
      lieu.value = 'monde';
      musique(c);
    },
  );
}
/** Ouvre une expérience, là où elle avait été laissée. */
export function joue(id: string, manche?: number) {
  const E = EXPERIENCES[id];
  if (!E) return;
  const d = dec(id),
    c = d ? d.civ : 'atlas';
  if (d) plonge(c);
  m.va(
    () => {
      const e = new E(id),
        fait = save.value.done[id] ?? 0;
      e.onWin = (n) =>
        d &&
        edit((s) => {
          s.done[id] = Math.max(s.done[id] ?? 0, n);
          if (n >= e.de) {
            s.done[id] = e.de;
            if (!s.found.includes(id)) s.found.push(id);
          }
        });
      quitte();
      e.start(manche ?? (fait < e.de ? fait : 0));
      return e;
    },
    d ? civ(c).teinte : C.encre,
    () => {
      jeu.value = id;
      if (d) {
        monde.value = c;
        carton.value = id;
        void m.scene!.flow.wait(2).then(() => (carton.value = null));
      }
      lieu.value = 'jeu';
      musique(c);
    },
  );
}
export const experience = () => (m.scene instanceof Experience ? m.scene : null);
export const aide = () => m.scene?.show();
export const recommence = () => experience()?.recommence();
/** D'une découverte à une autre ; si elle est dans un autre monde, on traverse d'abord la mer et les siècles. */
function traverse(de: string, vers: string, suite: () => void) {
  const a = dec(de)!,
    b = dec(vers)!;
  if (a.civ === b.civ || matchMedia('(prefers-reduced-motion: reduce)').matches) return suite();
  m.va(
    () => new Traversee(a.civ, b.civ, [a.annee, b.annee], suite),
    civ(a.civ).teinte,
    () => {
      quitte();
      lieu.value = 'voyage';
      musique(b.civ);
    },
  );
}
/** Après une découverte : la suivante, en passant par la page du monde quand on en change. */
export function poursuit() {
  const ici = jeu.value;
  if (!ici || ici === 'fil') return musee();
  if (fil.value) {
    const l = surLeFil(fil.value),
      n = l[l.findIndex((d) => d.id === ici) + 1];
    return n ? traverse(ici, n.id, () => joue(n.id)) : atlas();
  }
  const s = suivante.value;
  if (!s) return musee();
  if (s.civ === monde.value) joue(s.id);
  else traverse(ici, s.id, () => versMonde(s.civ));
}
export function retour() {
  if (jeu.value === 'fil') musee();
  else if (lieu.value === 'jeu') versMonde(monde.value);
  else atlas();
}
