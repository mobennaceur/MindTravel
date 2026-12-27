/* Les écrans. Ils ne savent rien des règles : ils montrent, et préviennent l'application quand on touche. */
import { reglages } from '../memoire.ts';
import { DEFS, RES, TYPES, vignette, type Prix, type Res, type Type } from '../monde/batiments.ts';
import { CIVS } from '../monde/civs.ts';
import { altitude } from '../monde/carte.ts';
import { CRUES, MUR, NOIR, SEC, type Bat, type Cite } from '../monde/cite.ts';
import type { Etape, Mission } from '../monde/histoire.ts';
import { LIVRE, SAVOIRS } from '../monde/savoirs.ts';
import { carreaux, frise } from './carreau.ts';
import { etapes } from './etapes.ts';
import { ic } from './icones.ts';
import { dit, k, mot, type Mot } from './mots.ts';
import { Rideau } from './rideau.ts';

export type Actions = Record<string, (v: string, e: HTMLElement) => void>;
export type Etat = { pose: boolean; invite: (() => void) | null; horsLigne: boolean; version: string };
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const bouton = (a: string, ton: string, dedans: string, v = '', cl = '', label = '', non = false) =>
  `<button class="c ${cl}" data-a="${a}" data-v="${v}" data-ton="${ton}"${label ? ` aria-label="${esc(label)}"` : ''}${non ? ' aria-disabled="true"' : ''}><span>${dedans}</span></button>`;
const b = bouton;
export const ressource = (r: Res) => `<img src="jeu/v/r_${r}.webp" alt="${esc(mot(r))}">`;
const prix = (p: Prix, c: Cite) =>
  `<span class="prix">${RES.filter((r) => p[r])
    .map((r) => `<u class="${c.res[r] < p[r]! ? 'non' : ''}">${ressource(r)}${p[r]}</u>`)
    .join('')}</span>`;
/** Le ciel de l'accueil, le haut de la carte : la barre de l'heure prend cette couleur. */
/** Le ciel de chaque escale : haut, milieu, horizon, soleil, dune lointaine, dune proche. */
const CIEL: Record<string, string[]> = {
  egypte: ['#1f6f8c', '#7cc0b0', '#ffd58a', '#fff1b8', '#eda85a', '#d9853f'],
  grece: ['#2467a8', '#7fbfe0', '#f7e3c0', '#fffbe6', '#7f9fb4', '#5d7f98'],
  rome: ['#5a3f7d', '#d98a8f', '#ffd0a0', '#ffeec4', '#b0646a', '#8c4753'],
  mali: ['#8a3b2a', '#e58a4a', '#ffd98c', '#fff0bd', '#c46a35', '#9c4c2b'],
  maya: ['#0f5a55', '#58b48b', '#e4eeb0', '#fbffd8', '#3f8d62', '#2a6b4d'],
  bagdad: ['#22306f', '#7d6fb8', '#f6c4a6', '#fff0d2', '#8a62a0', '#634381'],
  chine: ['#7d2f3f', '#dd7f66', '#ffdcab', '#fff3cf', '#a95a5b', '#7f4048'],
  japon: ['#3b4f8f', '#b59ac8', '#ffd3d3', '#fff3ee', '#8f82b4', '#6a5f96'],
};
const HAUT: Record<string, string> = { accueil: '#1f6f8c', cite: '#c98a4b', epreuve: '#2b1240' };
const defile = (e: HTMLElement) => {
  for (let n: HTMLElement | null = e.parentElement; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (
      (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(s.overflowY)) ||
      (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(s.overflowX))
    )
      return true;
  }
  return false;
};

export class Ui {
  readonly rideau = new Rideau();
  private ecran: HTMLElement;
  readonly dessus: HTMLElement;
  private annonces: HTMLElement;
  readonly hudEl: HTMLElement;
  nom = '';
  private av: Record<string, unknown> = {};
  private el: Record<string, HTMLElement> = {};
  /** Un bâtiment tiré hors de l'étal suit le doigt. */
  tire?: (t: string, x: number, y: number) => void;
  tireFin?: () => void;
  constructor(
    readonly racine: HTMLElement,
    private actions: Actions,
    private son: (n: string) => void,
    readonly etat: Etat,
  ) {
    frise();
    racine.innerHTML =
      '<div id="ecran"></div><div id="hud" hidden></div><div id="annonces" aria-live="polite"></div><div id="dessus"></div>';
    this.hudEl = racine.querySelector('#hud')!;
    this.annonces = racine.querySelector('#annonces')!;
    this.ecran = racine.querySelector('#ecran')!;
    this.dessus = racine.querySelector('#dessus')!;
    document.body.append(this.rideau.c);
    this.ecoute();
  }
  /** Un bouton agit quand le doigt se lève dessus. On n'attend pas le « clic » que le navigateur fabrique ensuite : l'iPhone n'en donne pas quand
      l'autre pouce est déjà posé, et l'envoie parfois plus d'une seconde après. Le clic sert encore au clavier et à la lecture d'écran. */
  private ecoute() {
    const cible = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-a]'),
      poses = new Map<number, { c: HTMLElement; x: number; y: number; t: number; tire: boolean }>();
    let leve = -1e9,
      suit = false;
    addEventListener('pointerdown', () => (suit = false), true);
    // l'iPhone n'a aucun geste à faire sur un bouton : sans ce refus, il lui arrive de reprendre le doigt en route (vu quatre fois de suite dans
    // l'application installée, iOS 26.5). Dans une liste qui défile, il doit garder la main
    this.racine.addEventListener(
      'touchstart',
      (e) => {
        const c = cible(e);
        if (c && e.cancelable && !defile(c)) e.preventDefault();
      },
      { passive: false },
    );
    this.racine.addEventListener('pointerdown', (e) => {
      const c = cible(e);
      if (!c || e.button > 0) return;
      c.classList.add('presse');
      poses.set(e.pointerId, { c, x: e.clientX, y: e.clientY, t: performance.now(), tire: false });
    });
    addEventListener('pointermove', (e) => {
      const p = poses.get(e.pointerId);
      if (!p) return;
      if (p.tire) {
        this.tire?.('', e.clientX, e.clientY);
        return;
      }
      // tirer un bâtiment vers le haut le sort de l'étal
      const v = p.c.dataset.v ?? '';
      if (
        p.c.dataset.a === 'choisit' &&
        !p.c.hasAttribute('aria-disabled') &&
        p.y - e.clientY > 34 &&
        p.y - e.clientY > Math.abs(e.clientX - p.x) * 0.8
      ) {
        p.tire = true;
        p.c.classList.remove('presse');
        this.tire?.(v, e.clientX, e.clientY);
      }
    });
    const fin = (e: PointerEvent, repris: boolean) => {
      const p = poses.get(e.pointerId);
      if (!p) return;
      poses.delete(e.pointerId);
      p.c.classList.remove('presse');
      const t = performance.now();
      if (p.tire) {
        leve = t;
        suit = true;
        this.tireFin?.();
        return;
      }
      const r = p.c.getBoundingClientRect(),
        m = 16;
      // un doigt repris aussitôt, sans avoir bougé, était bien un toucher ; sinon la page glisse, ou le doigt est parti ailleurs
      if (repris ? t - p.t > 350 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8 : false) return;
      // dans une liste, un doigt qui a glissé ne choisit rien
      if (defile(p.c) && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) return;
      leve = t;
      suit = true;
      if (
        p.c.isConnected &&
        e.clientX > r.left - m &&
        e.clientX < r.right + m &&
        e.clientY > r.top - m &&
        e.clientY < r.bottom + m
      )
        this.agit(p.c);
    };
    addEventListener('pointerup', (e) => fin(e, false));
    addEventListener('pointercancel', (e) => fin(e, true));
    this.racine.addEventListener('click', (e) => {
      const c = cible(e);
      // le clic qui suit le doigt arrive parfois sur l'écran suivant, ou une seconde plus tard : il ne compte pas
      const double = performance.now() - leve < 700 || (suit && e.detail > 0);
      suit = false;
      if (c && !double) this.agit(c);
    });
  }
  private agit(c: HTMLElement) {
    const v = c.dataset.v ?? '';
    if (c.hasAttribute('aria-disabled')) {
      this.son('non');
      c.classList.remove('refus');
      void c.offsetWidth;
      c.classList.add('refus');
      this.actions['refus:' + c.dataset.a]?.(v, c);
      return;
    }
    this.son('bouton');
    this.actions[c.dataset.a!]?.(v, c);
  }
  private haut(n: string) {
    document.documentElement.style.setProperty('--haut', HAUT[n] ?? '#17424f');
  }
  /** N'écrit que ce qui change : la page reste légère à soixante images par seconde. */
  private change(c: string, v: unknown, f: () => void) {
    if (this.av[c] === v) return;
    this.av[c] = v;
    f();
  }

  // ------------------------------------------------------------ accueil
  accueil(partie: boolean) {
    this.nom = 'accueil';
    this.haut('accueil');
    this.hudEl.hidden = true;
    this.ferme();
    const a = -3500,
      z = 2000,
      p = (x: number) => (((x - a) / (z - a)) * 100).toFixed(2);
    this.ecran.innerHTML = `<div class="accueil"><svg class="dunes" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70C70 20 120 20 190 62S330 96 400 36V300H0z"/><path d="M0 150C60 128 130 96 220 134S350 168 400 118V300H0z"/></svg><img class="logo" src="jeu/logo.webp" alt="Mind Travel" width="720" height="370">${b('reglages', 'turq', ic('reglages'), '', 'rond reg', mot('reglages'))}<div class="frise">${CIVS.map(
      (c) =>
        `<section class="civ" data-civ="${c.id}"><img src="jeu/v/civ_${c.id}.webp" alt="" width="1200" height="1056"${c.jouable ? '' : ' loading="lazy"'}><h1>${esc(dit(c.nom))}</h1><em>${esc(dit(c.quand))}</em><div class="etat">${c.jouable ? b('entre', 'or', `<strong>${mot(partie ? 'continuer' : 'jouer')}</strong>`, c.id, 'gros') : `<small>${mot('bientot')}</small>`}</div></section>`,
    ).join(
      '',
    )}</div>${b('defile', 'creme', ic('chevron'), '-1', 'croix fleche g', mot('avant'))}${b('defile', 'creme', ic('chevron'), '1', 'croix fleche d', mot('apres'))}<div class="temps" aria-hidden="true">${CIVS.map((c) => `<i data-civ="${c.id}" style="left:${p(c.de)}%;width:${(((c.a - c.de) / (z - a)) * 100).toFixed(2)}%"></i>`).join('')}${[
      -3000, -2000, -1000, 1, 1000,
    ]
      .map((y) => `<span style="left:${p(y)}%">${y < 0 ? (k() ? `${-y} BC` : `−${-y}`) : k() ? `AD ${y}` : y}</span>`)
      .join('')}</div></div>`;
    carreaux(this.ecran);
    const f = this.ecran.querySelector<HTMLElement>('.frise')!,
      l = [...f.querySelectorAll<HTMLElement>('.civ')],
      marque = () => {
        const m = f.scrollLeft + f.clientWidth / 2;
        let i = 0,
          d = 1e9;
        l.forEach((e, j) => {
          const q = Math.abs(e.offsetLeft + e.offsetWidth / 2 - m);
          if (q < d) {
            d = q;
            i = j;
          }
        });
        this.ecran.querySelectorAll('.temps i').forEach((e, j) => e.classList.toggle('ici', j === i));
        this.escale = i;
        this.ecran.querySelector<HTMLElement>('.fleche.g')!.hidden = i === 0;
        this.ecran.querySelector<HTMLElement>('.fleche.d')!.hidden = i === l.length - 1;
        const fond = this.ecran.firstElementChild as HTMLElement;
        CIEL[CIVS[i].id].forEach((c, j) => fond.style.setProperty('--c' + (j + 1), c));
      };
    f.addEventListener('scroll', marque, { passive: true });
    marque();
  }
  private escale = 0;
  /** Une civilisation plus loin, ou plus tôt. */
  defile(n: number) {
    this.ecran
      .querySelectorAll('.civ')
      [this.escale + n]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  // ------------------------------------------------------------ cité
  cite() {
    this.nom = 'cite';
    this.haut('cite');
    this.ecran.innerHTML = '';
    this.av = {};
    const arc = (de: number, a: number, c: string) => {
      const p = (t: number) => `${(41 * Math.sin(t * 6.2832)).toFixed(2)} ${(-41 * Math.cos(t * 6.2832)).toFixed(2)}`;
      return `<path d="M${p(de)}A41 41 0 ${a - de > 0.5 ? 1 : 0} 1 ${p(a)}" stroke="${c}" stroke-width="13" fill="none"/>`;
    };
    this.hudEl.innerHTML = `<div class="haut">${b('civs', 'turq', ic('monde'), '', 'carre', mot('civs'))}<div class="jetons"></div><button class="cadran" data-a="vite" aria-label="${esc(mot('vite'))}"><svg viewBox="-54 -54 108 108"><circle r="52" fill="#24103d"/>${arc(0.012, 0.231, '#38a9f0')}${arc(0.255, 0.583, '#63c74d')}${arc(0.607, 0.988, '#ffc531')}<circle r="31" fill="#fff0cd" stroke="#24103d" stroke-width="4"/><g class="aiguille"><path d="M0 -29 L9.500 -44 A45 45 0 0 0 -9.500 -44z" fill="#fff" stroke="#24103d" stroke-width="4" stroke-linejoin="round"/></g><svg x="-21" y="-22" width="42" height="42" viewBox="0 0 48 48" class="saison"></svg></svg><b></b><span class="prevue" hidden></span></button></div><button class="but" data-a="but" hidden></button><div class="bas">${b('livre', 'bleu', ic('livre'), '', 'carre', mot('livre'))}${b('batir', 'orange', ic('marteau') + `<em>${mot('batir')}</em>`, '', 'batir')}</div>`;
    this.hudEl.hidden = false;
    for (const q of ['jetons', 'cadran', 'but', 'bas'] as const) this.el[q] = this.hudEl.querySelector('.' + q)!;
    this.el.aiguille = this.hudEl.querySelector('.aiguille')!;
    this.el.saison = this.hudEl.querySelector('.saison')!;
    this.el.nomS = this.hudEl.querySelector('.cadran b')!;
    this.el.prevue = this.hudEl.querySelector('.prevue')!;
    carreaux(this.hudEl);
  }
  /** Compteurs : n'apparaissent que les choses déjà rencontrées. */
  private montres: Partial<Record<Res | 'hab', number>> = {};
  jetons(c: Cite) {
    const l = RES.filter((r) => r === 'ble' || c.total[r] > 0 || c.res[r] > 0);
    this.change('jetons', l.join() + reglages.langue, () => {
      this.el.jetons!.innerHTML =
        `<div class="jeton" data-r="hab" role="img" aria-label="${esc(mot('hab'))}"><img src="jeu/v/habitant.webp" alt=""><b></b></div>` +
        l
          .map(
            (r) =>
              `<div class="jeton" data-r="${r}" role="img" aria-label="${esc(mot(r))}">${ressource(r)}<b></b>${r === 'ble' ? '<i></i>' : ''}</div>`,
          )
          .join('');
      for (const r of [...l, 'hab'] as const) {
        this.el['j_' + r] = this.el.jetons!.querySelector(`[data-r=${r}]`)!;
        this.av['j_' + r] = undefined;
      }
      this.el.but!.classList.toggle('court', l.length < 5);
    });
    for (const r of l) {
      // le nombre rattrape la valeur : on voit le butin entrer
      const v = c.res[r],
        a = this.montres[r] ?? v,
        n = Math.abs(v - a) < 1 ? v : a + (v - a) * 0.16;
      this.montres[r] = n;
      const t = Math.round(n);
      this.change('j_' + r, r === 'ble' ? `${t}/${c.coffre}` : t, () => {
        const e = this.el['j_' + r]!;
        e.querySelector('b')!.innerHTML = r === 'ble' ? `${t}<small>/${c.coffre}</small>` : String(t);
        if (r === 'ble')
          e.querySelector<HTMLElement>('i')!.style.setProperty('--p', Math.min(100, (t / c.coffre) * 100) + '%');
      });
    }
    this.change('j_hab', `${c.hab}/${c.places}`, () => {
      this.el.j_hab!.querySelector('b')!.innerHTML = `${c.hab}<small>/${c.places}</small>`;
    });
  }
  secoue(r: Res | 'hab', cl = 'gagne') {
    const e = this.el['j_' + r];
    if (!e) return;
    e.classList.remove('gagne', 'manque');
    void e.offsetWidth;
    e.classList.add(cl);
  }
  cadran(s: number, part: number, vite: boolean, prevue: number | null) {
    const B = [0, 18 / 74, 44 / 74, 1],
      a = B[s]! + (B[s + 1]! - B[s]!) * part;
    this.el.aiguille!.setAttribute('transform', `rotate(${(a * 360).toFixed(1)})`);
    this.change('saison', s + reglages.langue, () => {
      this.el.nomS!.textContent = mot(('s' + s) as Mot);
      const i = ic(['vague', 'pousse', 'epi'][s]!);
      this.el.saison!.innerHTML = i.slice(i.indexOf('>') + 1, i.lastIndexOf('<'));
      this.el.saison!.style.color = ['#2077d8', '#2f9a35', '#d98a00'][s]!;
    });
    this.change('vite', vite, () => this.el.cadran!.classList.toggle('vite', vite));
    this.change('prevue', prevue, () => {
      const e = this.el.prevue!;
      e.hidden = prevue === null;
      if (prevue !== null) {
        e.innerHTML = [0, 1, 2].map((i) => ic('vague', i < prevue ? '' : 'non')).join('');
        e.setAttribute('aria-label', mot((['crueBasse', 'crueBonne', 'crueForte'] as const)[prevue - 1]!));
      }
    });
  }
  objectif(e: Etape | null, v: number) {
    const el = this.el.but!;
    this.change('but', e ? e.id + reglages.langue : '', () => {
      el.hidden = !e;
      if (!e) return;
      el.innerHTML = `<i class="zaya"></i><span>${esc(dit(e.dit))}<u class="prog"${e.n > 1 ? '' : ' hidden'}><i></i><em></em></u></span>`;
      el.classList.remove('neuf', 'fait');
      void el.offsetWidth;
      el.classList.add('neuf');
      this.av.butV = undefined;
    });
    if (e)
      this.change('butV', v, () => {
        el.querySelector<HTMLElement>('.prog i')!.style.setProperty('--p', (v / e.n) * 100 + '%');
        el.querySelector('.prog em')!.textContent = `${v}/${e.n}`;
      });
  }
  /** L'objectif vient d'être atteint : le papyrus verdit, puis le suivant arrive. */
  coche() {
    this.el.but?.classList.add('fait');
  }
  livrePlein(n: number) {
    const e = this.hudEl.querySelector('[data-a=livre]')!;
    e.querySelector('.pastille')?.remove();
    if (n) e.insertAdjacentHTML('beforeend', `<i class="pastille">${n}</i>`);
  }
  appelleBatir(oui: boolean) {
    this.change('appelle', oui, () => this.hudEl.querySelector('[data-a=batir]')?.classList.toggle('saute', oui));
  }

  // ------------------------------------------------------------ bâtir
  etal(c: Cite, ouverts: Set<string>, missionDe: (t: string) => number, voulu: string | undefined) {
    const lot = (t: Type | 'canal') => {
        const d = t === 'canal' ? null : DEFS[t],
          ouvert = ouverts.has(t),
          deja = !!d?.seul && !!c.le(t as Type),
          non = !ouvert || deja,
          nom = d ? dit(d.nom) : mot('canal');
        return `<button class="lot ${ouvert ? '' : 'ferme'} ${deja ? 'deja' : ''} ${voulu === t && !non ? 'voulu' : ''}" data-a="choisit" data-v="${t}"${non ? ' aria-disabled="true"' : ''}><i></i><img src="${vignette(t)}" alt="" draggable="false">${ouvert ? '' : ic('serrure', 'clef')}<b>${esc(nom)}</b>${
          ouvert
            ? deja
              ? `<small>${mot('deja')}</small>`
              : `<small>${esc(d ? dit(d.dit) : mot('canalDit'))}</small>${d ? prix(c.prix(t as Type), c) : ''}`
            : `<small>${mot('ferme', missionDe(t))}</small>`
        }</button>`;
      },
      l: (Type | 'canal')[] = ['champ', 'canal', ...TYPES.filter((t) => t !== 'champ' && t !== 'pyramide')];
    this.ferme();
    const e = document.createElement('div');
    e.className = 'etal';
    e.innerHTML = `${b('ferme', 'rouge', ic('ferme'), '', 'croix clos', mot('retour'))}<div class="fil">${l.map(lot).join('')}</div>`;
    this.dessus.append(e);
    carreaux(e);
    this.hudEl.querySelector<HTMLElement>('.bas')!.hidden = true;
    const v = e.querySelector<HTMLElement>('.voulu');
    if (v) e.querySelector('.fil')!.scrollLeft = v.offsetLeft - innerWidth / 2 + 61;
  }
  /** La barre qui remplace les boutons pendant qu'on pose ou qu'on creuse. */
  pose(o: { ok: boolean; bas?: boolean; dit: string; outil?: boolean } | null) {
    let e = this.hudEl.querySelector<HTMLElement>('.pose');
    if (!o) {
      e?.remove();
      this.av.pose = undefined;
      const bas = this.hudEl.querySelector<HTMLElement>('.bas');
      if (bas) bas.hidden = false;
      return;
    }
    if (!e) {
      this.ferme();
      this.hudEl.querySelector<HTMLElement>('.bas')!.hidden = true;
      e = document.createElement('div');
      e.className = 'pose';
      e.innerHTML = `<b></b><nav>${o.outil ? '' : b('annule', 'rouge', ic('ferme'), '', '', mot('annuler'))}${b('valide', 'vert', ic('vu'), '', '', mot(o.outil ? 'fini' : 'poser'))}</nav>`;
      this.hudEl.append(e);
      carreaux(e);
    }
    this.change('pose', o.dit + o.ok + o.bas, () => {
      e!.className = 'pose' + (o.ok ? (o.bas ? ' gue' : '') : ' non');
      e!.querySelector('b')!.textContent = o.dit;
      const v = e!.querySelector('[data-a=valide]')!;
      if (o.ok) v.removeAttribute('aria-disabled');
      else v.setAttribute('aria-disabled', 'true');
    });
  }
  // ------------------------------------------------------------ feuilles
  get ouverte() {
    return this.dessus.childElementCount > 0;
  }
  /** Une feuille qui arrête le temps couvre la cité d'un voile. */
  get voilee() {
    return !!this.dessus.querySelector('.voile, .epreuve');
  }
  ferme() {
    this.dessus.innerHTML = '';
    const bas = this.hudEl.querySelector<HTMLElement>('.bas');
    if (bas && !this.hudEl.querySelector('.pose')) bas.hidden = false;
  }
  feuille(html: string, cl = '', voile = true) {
    this.ferme();
    this.dessus.innerHTML =
      // toucher à côté ferme aussi, quand la feuille se ferme sans choix à faire
      (voile ? `<div class="voile"${html.includes('data-a="ferme"') ? ' data-a="ferme"' : ''}></div>` : '') +
      `<div class="feuille ${cl}" role="dialog">${html}</div>`;
    carreaux(this.dessus);
    return this.dessus.querySelector<HTMLElement>('.feuille')!;
  }
  fiche(q: Bat, c: Cite, sur = false) {
    const d = DEFS[q.t],
      max = q.n >= d.prix.length,
      p = max ? null : c.prix(q.t, q.n + 1);
    if (sur) {
      this.feuille(
        `<h2>${mot('retirerSur')}</h2><p>${mot('retirerDit')}</p><nav>${b('choisi', 'turq', `<em>${mot('non')}</em>`)}${b('retireOui', 'rouge', `<em>${mot('retirer')}</em>`)}</nav>`,
        'fiche',
        false,
      );
      return;
    }
    let ligne = dit(d.dit),
      alerte = '';
    if (d.places) ligne = mot('loge', d.places[q.n - 1]!);
    if (d.coffre) ligne = mot('garde', d.coffre[q.n - 1]!);
    if (q.k)
      ligne = q.k.includes(MUR)
        ? mot('mur')
        : q.k.includes(NOIR)
          ? mot('noir')
          : q.k.every((x) => x === SEC)
            ? ''
            : q.k.some((x) => x === 2 || x === 3)
              ? mot('pousse')
              : mot('chaume');
    // un champ sec : l'eau viendra à la prochaine crue, ou jamais
    if (q.k?.every((x) => x === SEC) && q.c <= 0) {
      if (altitude(q.x + 1.5, q.y + 1.5) > CRUES.bonne) alerte = mot('sec');
      else ligne = mot('attendCrue');
    }
    if (q.eau) alerte = mot('trempe');
    else if (c.vide(q)) alerte = mot('vide', Math.max(1, c.brasDe(q) - c.libres));
    if (q.t === 'port' && c.navire.e !== 'quai') ligne = mot(c.navire.e === 'byblos' ? 'aByblos' : 'enMer');
    const agit = q.eau
      ? b('repare', 'vert', `<em>${mot('reparer')}</em>${prix({ brique: 4 }, c)}`, '', '', '', c.res.brique < 4)
      : q.t === 'port'
        ? b('navire', 'or', ic('navire') + `<em>${mot('navire')}</em>`, '', '', '', c.navire.e !== 'quai' || c.vide(q))
        : p
          ? b('monte', 'or', `<em>${mot('ameliorer')}</em>${prix(p, c)}`, '', '', '', !c.peut(p) || q.c > 0)
          : '';
    this.feuille(
      `${b('ferme', 'rouge', ic('ferme'), '', 'croix clos', mot('retour'))}<div class="tetef"><img src="${vignette(q.t, q.n)}" alt=""><h2>${d.prix.length > 1 ? `<small>${mot('niveau', q.n)}</small>` : ''}${esc(dit(d.nom))}</h2><p>${esc(ligne)}</p></div>${alerte ? `<div class="alerte">${esc(alerte)}</div>` : ''}<nav>${b('deplace', 'turq', ic('bouge'), '', 'mince', mot('deplacer'))}${b('retire', 'rouge', ic('corbeille'), '', 'mince', mot('retirer'))}${agit}</nav>`,
      'fiche',
      false,
    );
  }
  ficheCanal() {
    this.feuille(
      `${b('ferme', 'rouge', ic('ferme'), '', 'croix clos', mot('retour'))}<div class="tetef"><img src="jeu/v/v_canal.webp" alt=""><h2>${mot('canal')}</h2><p>${mot('canalDit')}</p></div><nav>${b('rebouche', 'rouge', `<em>${mot('rebouche')}</em>`)}${b('creuse', 'or', ic('pelle') + `<em>${mot('canal')}</em>`)}</nav>`,
      'fiche',
      false,
    );
  }
  decouverte(s: string, livre = false) {
    const q = SAVOIRS[s]!;
    this.feuille(
      `<div class="soleil"><img src="jeu/v/${q.im}.webp" alt=""></div><h2><small>${mot('decouverte')}</small>${esc(dit(q.nom))}</h2><p>${esc(dit(q.dit))}</p><p class="petit" hidden>${esc(dit(q.plus))}</p>${q.doute ? `<span class="doute" hidden>${mot('doute')}</span>` : ''}<button class="lien" data-a="plus">${mot('plus')}</button>${b(livre ? 'livre' : 'su', 'or', `<strong>${mot(livre ? 'retour' : 'continuer')}</strong>`, s, 'large')}`,
      'milieu',
    );
  }
  plus() {
    const f = this.dessus.querySelector('.feuille');
    if (!f) return;
    const p = f.querySelector<HTMLElement>('.petit')!,
      ouvre = p.hidden;
    p.hidden = !ouvre;
    const d = f.querySelector<HTMLElement>('.doute');
    if (d) d.hidden = !ouvre;
    f.querySelector('.lien')!.textContent = mot(ouvre ? 'moins' : 'plus');
  }
  banniere(i: number, m: Mission) {
    this.annonces.querySelector('.banniere')?.remove();
    const e = document.createElement('div');
    e.className = 'banniere';
    e.innerHTML = `<small>${mot('mission', i + 1)}</small><b>${esc(dit(m.nom))}</b><em>${esc(dit(m.an))}${m.roi ? '<br>' + esc(dit(m.roi)) : ''}</em>`;
    this.annonces.append(e);
    setTimeout(() => e.remove(), 3150);
  }
  finMission(m: Mission, gains: (Type | 'canal')[], fin: boolean) {
    this.feuille(
      fin
        ? `<div class="soleil"><img src="jeu/v/pyr7.webp" alt=""></div><h2>${mot('fin')}</h2><p>${mot('finDit')}</p>${b('suite', 'or', `<strong>${mot('continuer')}</strong>`, '', 'large')}`
        : `<h2><small>${mot('accomplie')}</small>${esc(dit(m.nom))}</h2>${gains.length ? `<p>${mot('gagne')}</p><div class="recompenses">${gains.map((t, i) => `<div style="--i:${i}"><img src="${vignette(t)}" alt="">${esc(t === 'canal' ? mot('canal') : dit(DEFS[t].nom))}</div>`).join('')}</div>` : ''}${b('suite', 'or', `<strong>${mot('continuer')}</strong>`, '', 'large')}`,
      'milieu',
    );
  }
  livre(c: Cite) {
    this.feuille(
      `${b('ferme', 'rouge', ic('ferme'), '', 'croix clos', mot('retour'))}<h2>${mot('livre')}<small>${c.savoirs.length}/${LIVRE.length}</small></h2>${c.savoirs.length ? '' : `<p>${mot('livreVide')}</p>`}<div class="livre">${LIVRE.map((s) => (c.sait(s) ? `<button data-a="relit" data-v="${s}"><img src="jeu/v/${SAVOIRS[s]!.im}.webp" alt="">${esc(dit(SAVOIRS[s]!.nom))}</button>` : `<div><img src="jeu/v/${SAVOIRS[s]!.im}.webp" alt="">?</div>`)).join('')}</div>`,
      'milieu',
    );
  }
  absence(l: { r: Res; n: number }[]) {
    this.feuille(
      `<h2>${mot('absence')}</h2><div class="recompenses">${l.map((q, i) => `<div style="--i:${i}">${ressource(q.r)}+${q.n} ${esc(mot(q.r))}</div>`).join('')}</div>${b('ferme', 'or', `<strong>${mot('continuer')}</strong>`, '', 'large')}`,
      'milieu',
    );
  }

  // ------------------------------------------------------------ messages
  dit(t: string) {
    this.annonces.querySelector('.message')?.remove();
    const e = document.createElement('div');
    e.className = 'message';
    e.textContent = t;
    this.annonces.append(e);
    setTimeout(() => e.remove(), 2750);
  }
  /** Le butin part du sol et rejoint son compteur. */
  vole(r: Res, n: number, x: number, y: number, fait?: () => void) {
    const but = this.el['j_' + r]?.getBoundingClientRect();
    if (!but || document.querySelectorAll('.vole').length > 22) {
      fait?.();
      return;
    }
    const q = Math.min(5, Math.max(1, Math.round(n / 2)));
    for (let i = 0; i < q; i++) {
      const e = document.createElement('img');
      e.className = 'vole';
      e.src = `jeu/v/r_${r}.webp`;
      this.annonces.append(e);
      const a = (i / q) * 6.28 + x,
        ex = x + Math.cos(a) * (q > 1 ? 34 : 0),
        ey = y + Math.sin(a) * (q > 1 ? 24 : 0) - 20,
        X = but.left + 12,
        Y = but.top + 14,
        an = e.animate(
          [
            { transform: `translate(${x}px,${y}px) scale(.3)`, easing: 'cubic-bezier(.2,1.4,.4,1)' },
            { transform: `translate(${ex}px,${ey}px) scale(1.05)`, offset: 0.32, easing: 'cubic-bezier(.6,0,.8,.6)' },
            { transform: `translate(${X}px,${Y}px) scale(.75)` },
          ],
          { duration: 560 + i * 55, fill: 'both' },
        );
      an.onfinish = () => {
        e.remove();
        this.secoue(r);
        if (!i) fait?.();
      };
    }
  }
  /** Une main montre le geste. */
  doigt(p: { x: number; y: number; bas: boolean } | null) {
    let e = this.el.main;
    if (!p) {
      if (e) e.hidden = true;
      return;
    }
    if (!e) {
      e = this.el.main = document.createElement('div');
      e.className = 'main';
      e.innerHTML = ic('doigt');
      (e.firstElementChild as HTMLElement).style.cssText = 'width:100%;height:100%';
      this.annonces.append(e);
    }
    e.hidden = false;
    e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${p.bas ? 0.9 : 1.06})`;
  }

  // ------------------------------------------------------------ réglages
  reglages() {
    const e = this.etat;
    this.feuille(
      `<h2>${mot('reglages')}</h2><div class="lignes"><label><span>${mot('son')}</span>${b('son', reglages.son ? 'turq' : 'gris', ic(reglages.son ? 'son' : 'muet'), '', 'rond', mot('son'))}</label><label><span>${mot('musique')}</span>${b('musique', reglages.musique ? 'turq' : 'gris', ic('musique'), '', 'rond' + (reglages.musique ? '' : ' barre'), mot('musique'))}</label><label><span>${mot('langue')}</span>${b('langue', 'bleu', `<em>${reglages.langue === 'fr' ? 'EN' : 'FR'}</em>`, '', 'rond', reglages.langue === 'fr' ? 'English' : 'Français')}</label></div>${
        e.pose ? '' : b('installe', 'orange', ic('plus') + `<em>${mot('installer')}</em>`, '', 'large')
      }<nav>${b('credits', 'creme', ic('info') + `<em>${mot('credits')}</em>`)}${b('efface', 'rouge', ic('refait') + `<em>${mot('zero')}</em>`)}</nav>${b('ferme', 'or', ic('vu'), '', 'large', mot('retour'))}<p class="version">Mind Travel ${e.version}${e.horsLigne ? `<br>${ic('vu')} ${mot('horsligne')}` : ''}</p>`,
      'milieu',
    );
  }
  installe() {
    this.feuille(
      `<h2>${mot('installer')}</h2><ol class="etapes">${etapes(navigator.userAgent)
        .map((e) => `<li>${ic(e)}<span>${mot(`e_${e}`)}</span></li>`)
        .join(
          '',
        )}</ol><p class="petit">${mot('installeDit')}</p>${b('ferme', 'or', ic('vu'), '', 'large', mot('retour'))}`,
      'milieu',
    );
  }
  credits() {
    this.feuille(
      `<h2>${mot('credits')}</h2><p class="petit">${mot('creditsDit')}</p><pre class="licences" hidden></pre><nav>${b('licences', 'creme', `<em>${mot('licences')}</em>`)}${b('reglages', 'turq', ic('retour'), '', '', mot('retour'))}</nav>`,
      'milieu',
    );
  }
  licences(t: string) {
    const p = this.dessus.querySelector<HTMLElement>('.licences');
    if (p) {
      p.textContent = t;
      p.hidden = false;
    }
  }
  efface() {
    this.feuille(
      `<h2>${mot('zeroSur')}</h2><nav>${b('reglages', 'turq', `<em>${mot('non')}</em>`)}${b('effaceOui', 'rouge', `<em>${mot('oui')}</em>`)}</nav>`,
      'milieu',
    );
  }
  majPrete() {
    if (document.getElementById('maj')) return;
    const m = document.createElement('div');
    m.id = 'maj';
    m.innerHTML = `<span>${mot('maj')}</span>${b('maj', 'vert', `<em>${mot('majOui')}</em>`)}`;
    this.racine.append(m);
    carreaux(m);
  }
}
