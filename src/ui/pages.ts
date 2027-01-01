/* Les pages posées sur la ville : le titre du jeu, l'accueil, les savoirs, les réglages. */
import type { Outils } from '../ecran.ts';
import { effacePartie, gardeReglages, reglages, type NomSavoir } from '../memoire.ts';
import { etat, JUSTE } from '../savoirs.ts';
import { icone, type Icone } from './icones.ts';
import { mot, type Mot } from './mots.ts';
import type { Ui } from './ui.ts';

const el = (c: string, h = '', n: keyof HTMLElementTagNameMap = 'div') => {
  const e = document.createElement(n);
  e.className = c;
  e.innerHTML = h;
  return e;
};
const JALON =
  '<svg viewBox="0 0 34 100" aria-hidden="true"><path d="M9 101V21L6 21 13.500 1 21 21 18 21 18 24C24 20 27 30 37 26L34 45C27 49 24 39 18 44V101z" fill="#F03E1D" stroke="#1D1638" stroke-width="3" stroke-linejoin="round"/></svg>';
export type Panne = 'eau' | 'force' | 'ciel' | 'signe' | 'vivres';
const TEINTE: Record<Panne, string> = { eau: '#8FC3F0', force: '#F0A24A', ciel: '#FFE9A8', signe: '#7FCB98', vivres: '#CFA4EC' };
let logo: HTMLElement | null = null,
  bas: HTMLElement | null = null,
  page: HTMLElement | null = null,
  etiquettes: [Panne, HTMLElement][] = [];
/** Une page entière ; la flèche ramène à la ville. */
function ouvre(ui: Ui, titre: string, X: HTMLElement[]) {
  page?.remove();
  page = el('page', `<div class="tete2"></div>`);
  const r = el('sortie', icone('retour', 26), 'button');
  r.setAttribute('aria-label', mot('retour'));
  r.onclick = () => {
    ui.couvert = false;
    page?.remove();
    page = null;
  };
  page.firstElementChild!.append(r, el('t', titre, 'h1'));
  page.append(...X);
  ui.racine.append(page);
  ui.couvert = true;
}
const SAVOIRS = [
  { s: 'marque' as NomSavoir, n: 'laMarque', loi: 'loiMarque', vrai: 'vraiMarque', faux: 'fauxMarque', u: 'ecartMarque' },
  { s: 'bassin' as NomSavoir, n: 'leBassin', loi: 'loiBassin', vrai: 'vraiBassin', faux: 'fauxBassin', u: 'ecartBassin' },
] as const satisfies { s: NomSavoir; n: Mot; loi: Mot; vrai: Mot; faux: Mot; u: Mot }[];
/** La courbe des écarts d'un savoir : plus elle descend, mieux on prévoit. */
function courbe(P: number[], juste: number) {
  const L = P.slice(-14),
    W = 300,
    H = 74,
    M = Math.max(juste * 2, ...L),
    x = (i: number) => 8 + (L.length < 2 ? 0 : (i / (L.length - 1)) * (W - 16)),
    y = (e: number) => 8 + (1 - e / M) * (H - 16),
    pts = L.map((e, i) => `${x(i).toFixed(1)} ${y(e).toFixed(1)}`);
  return `<svg class="courbe" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M0 ${y(juste).toFixed(1)}H${W}" stroke="#F03E1D" stroke-width="2.500" stroke-dasharray="7 7"/>${L.length > 1 ? `<path d="M${pts.join('L')}" fill="none" stroke="#FFD36A" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>` : ''}${L.map((e, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(e).toFixed(1)}" r="${i === L.length - 1 ? 6.5 : 3.6}" fill="${e <= juste ? '#FFD36A' : '#FFF6DC'}"/>`).join('')}</svg>`;
}
export const pages = {
  /** Le titre du jeu et une phrase ; null l'efface. */
  logo(ui: Ui, phrase: string | null) {
    if (phrase === null) {
      const l = logo;
      logo = null;
      l?.classList.add('parti');
      setTimeout(() => l?.remove(), 500);
      return;
    }
    logo?.remove();
    logo = el('logo', `<h1 class="t" aria-label="MindTravel"><span>M</span>${JALON}<span>NDTRAVEL</span></h1><p class="om">${phrase}</p>`);
    ui.racine.insertBefore(logo, ui.racine.lastChild);
  },
  accueil(ui: Ui, o: Outils, b: { t: string; f: () => void }) {
    const lien = (i: Icone, k: Mot, f: () => void) => {
      const x = el('lien', icone(i, 24) + `<span class="om">${mot(k)}</span>`, 'button');
      x.onclick = () => {
        o.son.cran();
        f();
      };
      return x;
    };
    bas = el('pied');
    const go = el('b lacher c1', `<span>${b.t}</span>`, 'button'),
      L = el('liens');
    go.onclick = b.f;
    L.append(
      lien('carte', 'vallee', () => void ui.noir(() => o.va('vallee'))),
      lien('savoir', 'savoirs', () => pages.savoirs(ui, o)),
      lien('reglages', 'reglages', () => pages.reglages(ui, o)),
    );
    bas.append(go, L);
    ui.racine.insertBefore(bas, ui.racine.lastChild);
    etiquettes = (Object.keys(TEINTE) as Panne[]).map((k) => {
      const x = el('panne om', mot(k));
      x.style.color = TEINTE[k];
      ui.racine.insertBefore(x, bas);
      return [k, x];
    });
  },
  place(f: (k: Panne) => [number, number]) {
    for (const [k, x] of etiquettes) {
      const p = f(k),
        m = x.offsetWidth / 2 + 8;
      x.style.transform = `translate(${Math.max(m, Math.min(innerWidth - m, p[0])).toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`;
    }
  },
  savoirs(ui: Ui, o: Outils) {
    const vus = SAVOIRS.filter((k) => o.partie.preuves.some((p) => p.s === k.s)),
      X = [el('note', mot(vus.length ? 'comment' : 'tuSaisRien'), 'p')];
    for (const k of vus) {
      const n = etat(o.partie, k.s),
        P = o.partie.preuves.filter((p) => p.s === k.s).map((p) => p.e);
      X.push(
        el(
          'savoir',
          `<img src="objets/${k.s}_${n >= 2 ? 'jour' : 'nuit'}.webp" alt="" width="150" height="150"><div class="nom"><h2 class="t">${mot(k.n)}</h2><div class="crans">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'oui' : ''}"></i>`).join('')}</div><b>${mot(('etat' + n) as Mot)}</b></div>
        <p class="loi">${mot(k.loi)}</p><h3>${mot('tonEcart')}, ${mot(k.u)}. ${mot('sousRouge')}</h3>${courbe(P, JUSTE[k.s])}<p class="vrai">${mot(k.vrai)}</p><p class="vrai">${mot(k.faux)}</p>`,
          'section',
        ),
      );
    }
    ouvre(ui, mot('tuSais'), X);
  },
  reglages(ui: Ui, o: Outils) {
    const ligne = (k: Mot, C: [string, boolean, () => void][]) => {
      const d = el('ligne', `<span>${mot(k)}</span>`),
        g = el('choix');
      for (const [t, on, f] of C) {
        const b = el('b petit ' + (on ? 'on' : 'off'), `<span>${t}</span>`, 'button');
        b.setAttribute('aria-pressed', String(on));
        b.onclick = () => {
          f();
          gardeReglages();
          o.son.coupe();
          o.son.reveille();
          o.son.cran();
          pages.reglages(ui, o);
        };
        g.append(b);
      }
      d.append(g);
      return d;
    };
    const S = ligne('sonR', [
        [
          mot('oui'),
          reglages.son,
          () => {
            reglages.son = true;
          },
        ],
        [
          mot('non'),
          !reglages.son,
          () => {
            reglages.son = false;
          },
        ],
      ]),
      L = ligne('langueR', [
        ['Français', reglages.langue === 'fr', () => langue('fr')],
        ['English', reglages.langue === 'en', () => langue('en')],
      ]),
      langue = (l: 'fr' | 'en') => {
        reglages.langue = l;
        document.documentElement.lang = l;
      },
      E = el('ligne seule'),
      e = el('b petit off', `<span>${mot('effacer')}</span>`, 'button');
    e.onclick = () => {
      const oui = el('b petit rouge', `<span>${mot('effacerOui')}</span>`, 'button'),
        non = el('b petit on', `<span>${mot('garder')}</span>`, 'button'),
        g = el('choix');
      oui.onclick = () => {
        effacePartie();
        location.reload();
      };
      non.onclick = () => pages.reglages(ui, o);
      g.append(oui, non);
      E.replaceChildren(el('', mot('effacerSur'), 'p'), g);
    };
    E.append(e);
    ouvre(ui, mot('reglages'), [
      S,
      L,
      E,
      el(
        'note',
        (aPoser() ? mot('poser') + '<br><br>' : '') +
          `MindTravel, ${mot('version').toLowerCase()} ${__VERSION__}${o.fluide().ips ? `<br>${mot('fluidite', { a: o.fluide().ips, b: o.fluide().part })}` : ''}`,
        'p',
      ),
    ]);
    // la langue change tout ce qui est écrit : en sortant, la ville se redessine
    (page!.querySelector('.sortie') as HTMLButtonElement).onclick = () => {
      ui.couvert = false;
      page?.remove();
      page = null;
      o.va('ville');
    };
  },
  ferme() {
    logo?.remove();
    bas?.remove();
    page?.remove();
    for (const [, x] of etiquettes) x.remove();
    logo = bas = page = null;
    etiquettes = [];
  },
};
declare const __VERSION__: string;
declare const __KIND__: string;
/** Ouvert dans Safari sur un iPhone ou un iPad : on dit comment le garder. Posé sur l'écran d'accueil, on n'en parle plus. */
const aPoser = () =>
  __KIND__ === 'pwa' &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  !(navigator as Navigator & { standalone?: boolean }).standalone;
