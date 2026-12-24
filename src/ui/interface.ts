/* Ce qui n'est pas la machine : quelques mots, un bouton de réglages, la fin du chapitre. */
import { mot, type Mot } from '../jeu/textes.ts';
import { partie, reglages } from '../jeu/memoire.ts';
import { regle } from '../son/son.ts';
import type { Scene } from '../jeu/chapitre.ts';

declare const __VERSION__: string;
type Enfant = Node | string | null | false;
const el = <K extends keyof HTMLElementTagNameMap>(n: K, p: Record<string, unknown> = {}, ...e: Enfant[]) => {
  const o = document.createElement(n);
  for (const [k, v] of Object.entries(p)) {
    if (k.startsWith('on')) o.addEventListener(k.slice(2), v as EventListener);
    else if (v !== false && v !== undefined) o.setAttribute(k, v === true ? '' : String(v));
  }
  o.append(...e.filter((x): x is Node | string => !!x));
  return o;
};
const trace = (d: string) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', d);
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '2.2');
  p.setAttribute('stroke-linecap', 'round');
  s.append(p);
  return s;
};
export interface Etat {
  /** Jeu posé sur l'écran d'accueil, ou application. */
  pose: boolean;
  invite: (() => void) | null;
  horsLigne: boolean;
  images: () => number;
  /** Part des pixels dessinés, de 0 à 1. */
  finesse: () => number;
  recule: () => void;
  /** fin : le chapitre est terminé, la musique s'éteint doucement au lieu de s'arrêter. */
  pause: (oui: boolean, fin?: boolean) => void;
}
export function interface_(etat: Etat) {
  const ui = document.getElementById('ui')!,
    dit = el('p', { id: 'mot', 'aria-live': 'polite' }),
    main = el('div', { id: 'main', 'aria-hidden': 'true' }),
    voile = el('div', { id: 'voile' }),
    recule = el('button', { id: 'recule', class: 'rond', onclick: () => etat.recule() }, trace('M5 9l7 7 7-7')),
    ouvre = el(
      'button',
      { id: 'ouvre', class: 'rond', onclick: () => feuille(true) },
      trace('M5 12h.01M12 12h.01M19 12h.01'),
    );
  ui.replaceChildren(dit, main, recule, ouvre, voile);
  let f: HTMLElement | null = null,
    fini: HTMLElement | null = null,
    fin_ = 0,
    dernier: Mot | null = null;
  const noms = () => {
    document.documentElement.lang = reglages.langue;
    ouvre.setAttribute('aria-label', mot('menu'));
    recule.setAttribute('aria-label', mot('retour'));
    if (dernier) dit.textContent = mot(dernier);
  };
  noms();
  const vrai = (o = false) =>
    el(
      'details',
      { open: o },
      el('summary', {}, mot('vrai')),
      el('p', {}, mot('vrai1')),
      el('p', {}, mot('vrai2')),
      el('p', {}, mot('vrai3')),
      el(
        'p',
        {},
        el('a', { href: 'https://www.gutenberg.org/ebooks/77400', target: '_blank', rel: 'noopener' }, mot('lire')),
      ),
    );
  const relance = () => {
    partie.efface();
    location.reload();
  };
  function feuille(oui: boolean, garde = false) {
    f?.remove();
    f = null;
    etat.pause(oui);
    if (!oui) return ouvre.focus({ preventScroll: true });
    const deux = (l: [string, boolean, () => void][]) =>
        el(
          'div',
          { class: 'choix' },
          ...l.map(([t, actif, fait]) =>
            el(
              'button',
              {
                'aria-pressed': String(actif),
                onclick: () => {
                  fait();
                  feuille(true, true);
                },
              },
              t,
            ),
          ),
        ),
      sur = el('button', { class: 'bouton', onclick: relance }, mot('oui')),
      question = el('div', { class: 'ligne', hidden: true }, el('span', {}, mot('sur')), sur),
      licences = el('pre'),
      credits = el('details', {}, el('summary', {}, mot('credits')), el('p', {}, mot('merci')), licences);
    credits.addEventListener('toggle', () => {
      if (!licences.textContent)
        fetch('licenses/tout.txt')
          .then((r) => r.text())
          .then((t) => (licences.textContent = t))
          .catch(() => {});
    });
    const installe =
      !etat.pose &&
      (etat.invite
        ? el('button', { class: 'ligne', onclick: () => etat.invite?.() }, mot('installer'))
        : el(
            'details',
            {},
            el('summary', {}, mot('installer')),
            el('ol', {}, ...(['i0', 'i1', 'i2', 'i3'] as const).map((k) => el('li', {}, mot(k)))),
          ));
    f = el(
      'section',
      { id: 'feuille', role: 'dialog', 'aria-modal': 'true', 'aria-label': mot('menu') },
      el(
        'header',
        {},
        el('h2', {}, mot('menu')),
        el(
          'button',
          { class: 'rond', 'aria-label': mot('fermer'), onclick: () => feuille(false) },
          trace('M6 6l12 12M18 6L6 18'),
        ),
      ),
      el(
        'div',
        { class: 'ligne' },
        el('span', {}, mot('son')),
        deux([
          [reglages.langue === 'fr' ? 'Oui' : 'On', reglages.son, () => regle(!(reglages.son = true))],
          [reglages.langue === 'fr' ? 'Non' : 'Off', !reglages.son, () => regle(!(reglages.son = false))],
        ]),
      ),
      el(
        'div',
        { class: 'ligne' },
        el('span', {}, mot('langue')),
        deux([
          ['Français', reglages.langue === 'fr', () => ((reglages.langue = 'fr'), noms())],
          ['English', reglages.langue === 'en', () => ((reglages.langue = 'en'), noms())],
        ]),
      ),
      installe,
      el('button', { class: 'ligne', onclick: () => (question.hidden = false) }, mot('recommencer')),
      question,
      vrai(),
      credits,
      el(
        'p',
        { class: 'petit' },
        `Mind Travel ${__VERSION__}${etat.horsLigne ? ', ' + mot('pret') : ''}. ` +
          `${etat.images()} ${mot('ips')}, ${mot('nettete')} ${Math.round(etat.finesse() * 100)}${reglages.langue === 'fr' ? '\u202f%' : '%'}.`,
      ),
    );
    ui.append(f);
    f.addEventListener('keydown', (e) => e.key === 'Escape' && feuille(false));
    if (!garde) f.querySelector('button')!.focus({ preventScroll: true });
  }
  const scene: Scene = {
    dit(m, d = 3) {
      clearTimeout(fin_);
      dernier = m;
      if (!m) return dit.classList.remove('la');
      dit.textContent = mot(m);
      dit.classList.add('la');
      fin_ = window.setTimeout(() => dit.classList.remove('la'), d * 1000);
    },
    voile(k) {
      voile.style.opacity = String(k);
    },
    fin(oui) {
      fini?.remove();
      fini = null;
      if (!oui) return;
      const plus = el(
        'section',
        { id: 'feuille', hidden: true },
        el(
          'header',
          {},
          el('h2', {}, mot('vrai')),
          el(
            'button',
            { class: 'rond', 'aria-label': mot('fermer'), onclick: () => (plus.hidden = true) },
            trace('M6 6l12 12M18 6L6 18'),
          ),
        ),
        ...[...vrai(true).children].slice(1),
      );
      fini = el(
        'section',
        { id: 'fin' },
        el('h1', {}, mot('fin')),
        el('p', {}, mot('suite')),
        el('button', { class: 'bouton', onclick: relance }, mot('rejouer')),
        el('button', { class: 'bouton discret', onclick: () => (plus.hidden = false) }, mot('vrai')),
      );
      ui.insertBefore(fini, voile);
      ui.append(plus);
      ouvre.hidden = recule.hidden = true;
      etat.pause(true, true);
      // le voile s'efface sur la ville
      voile.style.transition = 'opacity 1.6s';
      setTimeout(() => (voile.style.opacity = '0'), 60);
    },
  };
  return {
    scene,
    main,
    feuille,
    get ouverte() {
      return !!f;
    },
    /** Bouton pour reculer : seulement quand la caméra est tout près. */
    pres(oui: boolean) {
      recule.classList.toggle('la', oui);
    },
    neuve(charge: () => void) {
      document.getElementById('neuve')?.remove();
      ui.append(
        el(
          'div',
          { id: 'neuve', role: 'status' },
          el('span', {}, mot('neuve')),
          el('button', { class: 'bouton', onclick: charge }, mot('charger')),
        ),
      );
    },
  };
}
export type Interface = ReturnType<typeof interface_>;
