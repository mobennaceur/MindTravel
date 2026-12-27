/* Les écrans. Ils ne savent rien des règles : ils montrent, et préviennent l'application quand on touche. */
import { DONS, PALIERS, type Don } from '../jeu/dons.ts';
import { ALLIES, HEROS, parRang, prix, RANG_MAX, type Hero } from '../jeu/heros.ts';
import { etoiles, NB, ouvert, partie, reglages, suivant } from '../jeu/memoire.ts';
import { NIVEAUX } from '../jeu/niveaux.ts';
import { partDe, type Bilan, type Partie } from '../jeu/partie.ts';
import { GEANTS } from '../jeu/geants.ts';
import { cadres, carreaux } from './carreau.ts';
import { etapes } from './etapes.ts';
import { ic } from './icones.ts';
import { ile } from './ile.ts';
import { dit, k, mot } from './mots.ts';
import { Rideau } from './rideau.ts';

export type Gain = { neuves: number; prime: number; heros: Hero | null; premiere: boolean };
export type Actions = Record<string, (v: string, e: HTMLElement) => void>;
export type Etat = { pose: boolean; invite: (() => void) | null; horsLigne: boolean; version: string };
const HEROS_L: Hero[] = ['zaya', 'himil', 'modeste'];
export const COUPS: Record<Hero, string> = { zaya: 'onde', himil: 'ancre', modeste: 'pain' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const b = (a: string, ton: string, dedans: string, v = '', cl = '', label = '') =>
  `<button class="c ${cl}" data-a="${a}" data-v="${v}" data-ton="${ton}"${label ? ` aria-label="${esc(label)}"` : ''}><span>${dedans}</span></button>`;
const bourse = (n = partie.tesselles) =>
  `<div class="bourse" role="img" aria-label="${n}">${ic('tesselle')}<b>${n}</b></div>`;
const tete = (h: Hero, cl = '') => `<i class="tete ${h} ${cl}"></i>`;
const trois = (e: readonly boolean[] | undefined, cl = '') =>
  `<span class="trois ${cl}">${[0, 1, 2].map((i) => ic('etoile', e?.[i] ? 'oui' : 'non')).join('')}</span>`;
export const temps = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Le ciel, la haute mer, le prune des panneaux, la mer autour de l'île. */
const HAUT: Record<string, string> = { accueil: '#1c7ad8', voyage: '#0c4f74', jeu: '#24103d', fin: '#1d88af' };
/** Le bouton est-il dans une liste qui défile vraiment ? */
const defile = (e: HTMLElement) => {
  for (let n: HTMLElement | null = e.parentElement; n; n = n.parentElement)
    if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
  return false;
};

export class Ui {
  readonly rideau = new Rideau();
  private ecran: HTMLElement;
  private dessus: HTMLElement;
  private encoche: HTMLElement;
  private annonces: HTMLElement;
  private lue = 0;
  private suivante: [string, string] | null = null;
  readonly hudEl: HTMLElement;
  nom = '';
  private av: Record<string, unknown> = {};
  private el: Record<string, HTMLElement> = {};
  constructor(
    readonly racine: HTMLElement,
    private actions: Actions,
    private son: (n: string) => void,
    readonly etat: Etat,
  ) {
    cadres();
    racine.innerHTML =
      '<div id="hud" hidden></div><div id="annonces" aria-live="polite"></div><div id="ecran"></div><div id="dessus"></div><i id="encoche"></i>';
    this.hudEl = racine.querySelector('#hud')!;
    this.annonces = racine.querySelector('#annonces')!;
    this.ecran = racine.querySelector('#ecran')!;
    this.dessus = racine.querySelector('#dessus')!;
    this.encoche = racine.querySelector('#encoche')!;
    document.body.append(this.rideau.c);
    this.ecoute();
  }
  /** Un bouton agit quand le doigt se lève dessus. On n'attend pas le « clic » que le navigateur fabrique ensuite : l'iPhone n'en donne pas quand
      l'autre pouce est déjà posé, et l'envoie parfois plus d'une seconde après. Le clic sert encore au clavier et à la lecture d'écran. */
  private ecoute() {
    const cible = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-a]'),
      poses = new Map<number, { c: HTMLElement; x: number; y: number; t: number; fait: boolean }>();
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
      // le grand coup part dès que le doigt se pose
      const fait = c.dataset.a === 'coup';
      if (fait) {
        e.preventDefault();
        this.actions.coup?.('', c);
      }
      c.classList.add('presse');
      poses.set(e.pointerId, { c, x: e.clientX, y: e.clientY, t: performance.now(), fait });
    });
    const fin = (e: PointerEvent, repris: boolean) => {
      const p = poses.get(e.pointerId);
      if (!p) return;
      poses.delete(e.pointerId);
      p.c.classList.remove('presse');
      if (p.fait) return;
      const t = performance.now(),
        r = p.c.getBoundingClientRect(),
        m = 16;
      // un doigt repris aussitôt, sans avoir bougé, était bien un toucher ; sinon la page glisse, ou le doigt est parti ailleurs
      if (repris ? t - p.t > 350 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8 : false) return;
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
      if (c && c.dataset.a !== 'coup' && !double) this.agit(c);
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
  /** La couleur que prend la bande de l'heure sur un iPhone : celle du haut de l'image, assombrie comme elle sous une feuille. */
  private haut(ecran = this.bande, voile = false) {
    this.bande = ecran;
    const c = HAUT[ecran] ?? HAUT.accueil,
      n = [1, 3, 5].map((i, k) => {
        const v = parseInt(c.slice(i, i + 2), 16);
        return Math.round(voile ? v * 0.45 + [36, 16, 61][k] * 0.55 : v);
      });
    document.documentElement.style.setProperty('--haut', `rgb(${n.join(', ')})`);
  }
  private bande = 'accueil';
  private pose(nom: string, html: string) {
    this.nom = nom;
    this.haut(nom);
    this.ferme();
    this.hudEl.hidden = true;
    this.tait();
    this.ecran.className = nom;
    this.ecran.innerHTML = html;
    carreaux(this.ecran);
  }
  vide() {
    this.nom = '';
    this.ecran.className = '';
    this.ecran.replaceChildren();
  }
  /** Une feuille par-dessus l'écran. `fermable` : toucher le fond la ferme. */
  feuille(html: string, cl = '', fermable = false) {
    this.haut(undefined, !/\bfin\b/.test(cl));
    this.dessus.className = 'voile ' + cl;
    this.dessus.innerHTML = `${fermable ? `<button class="fond" data-a="ferme" aria-label="${mot('retour')}"></button>` : ''}<section class="feuille" role="dialog">${html}</section>`;
    carreaux(this.dessus);
  }
  get feuilleOuverte() {
    return !!this.dessus.firstChild;
  }
  ferme() {
    this.haut();
    this.dessus.className = '';
    this.dessus.replaceChildren();
  }

  // ---- accueil
  accueil() {
    const i = suivant(),
      n = NIVEAUX[i],
      fini = partie.niveaux.every(Boolean);
    this.pose(
      'accueil',
      `<header>${bourse()}<div class="bourse et">${ic('etoile', 'oui')}<b>${etoiles()}<small>/${NB * 3}</small></b></div><u></u>${b('reglages', 'prune', ic('reglages'), '', 'rond', mot('reglages'))}</header>
<img class="logo" src="jeu/logo.webp" alt="Mind Travel" width="720" height="370">
<button class="touche" data-a="salue" tabindex="-1" aria-label="${esc(HEROS[partie.choisi].nom)}"></button>
<footer><div class="suivant"><small>${mot('niveau')} ${i + 1}</small><b>${esc(dit(n.nom))}</b>${fini ? trois(partie.niveaux[i]!.e) : ''}</div>
<nav>${b('heros', 'turq', tete(partie.choisi) + `<em>${mot('heros')}</em>${this.peutMonter() ? '<s class="pastille">!</s>' : ''}`, '', 'cote')}${b('jouer', 'or', `<strong>${mot('jouer')}</strong>`, String(i), 'gros')}${b('voyage', 'bleu', ic('carte') + `<em>${mot('voyage')}</em>`, '', 'cote')}</nav></footer>`,
    );
  }
  private peutMonter() {
    return HEROS_L.some(
      (h) => partie.rangs[h] > 0 && partie.rangs[h] < RANG_MAX && partie.tesselles >= prix(partie.rangs[h]),
    );
  }

  // ---- la carte
  voyage(vers = suivant()) {
    const pas = 330,
      H = NB * pas + 170;
    let s = '',
      d = '';
    const X = [50, 58, 46, 54, 44, 57, 50],
      y = (i: number) => H - 190 - i * pas;
    for (let i = 0; i < NB; i++) {
      const n = NIVEAUX[i],
        f = partie.niveaux[i],
        o = ouvert(i),
        L = n.plan[0].length,
        h = n.plan.length,
        e = Math.min(8.4, 270 / h, 205 / (L * 0.86));
      if (i)
        d += `<path class="${o ? 'oui' : ''}" d="M${X[i - 1] * 4} ${y(i - 1) - 60}C${X[i - 1] * 4 + (i % 2 ? 90 : -90)} ${y(i - 1) - 150} ${X[i] * 4 + (i % 2 ? 70 : -70)} ${y(i) + 150} ${X[i] * 4} ${y(i) + 70}"/>`;
      s += `<button class="ile ${f ? 'fini' : o ? 'ici' : 'clos'}" data-a="niveau" data-v="${i}" style="left:${X[i]}%;top:${y(i)}px;--l:${Math.round(L * e)}px" aria-label="${esc(dit(n.nom))}"><span class="carte" data-i="${i}"></span><span class="plaque"><b>${i + 1}</b>${o ? trois(f?.e) : ic('serrure')}</span>${n.gagne && !partie.rangs[n.gagne] ? `<span class="prix">${tete(n.gagne, 'gris')}</span>` : ''}${o && !f ? `<span class="fleche">${ic('monte')}</span>` : ''}</button>`;
    }
    this.pose(
      'voyage',
      `<header>${b('accueil', 'prune', ic('retour'), '', 'rond', mot('retour'))}<h1>${mot('voyage')}</h1>${bourse()}</header><div class="defile"><div class="mer" style="height:${H}px"><svg viewBox="0 0 400 ${H}" preserveAspectRatio="none" aria-hidden="true">${d}</svg>${s}</div></div>`,
    );
    const D = this.ecran.querySelector<HTMLElement>('.defile')!;
    D.scrollTop = y(vers) - D.clientHeight * 0.52;
    // les îles se dessinent une par une, la plus proche d'abord
    const l = [...this.ecran.querySelectorAll<HTMLElement>('.carte')].sort(
      (p, q) => Math.abs(+p.dataset.i! - vers) - Math.abs(+q.dataset.i! - vers),
    );
    const suite = () => {
      const c = l.shift();
      if (!c?.isConnected) return;
      const i = +c.dataset.i!,
        o = document.createElement('canvas'),
        m = ile(i, !!partie.niveaux[i]);
      o.width = m.width;
      o.height = m.height;
      o.getContext('2d')!.drawImage(m, 0, 0);
      c.append(o);
      requestAnimationFrame(suite);
    };
    suite();
  }
  niveau(i: number) {
    const n = NIVEAUX[i],
      f = partie.niveaux[i],
      amis = n.plan.join('').replace(/[^fpm]/g, '').length,
      but = n.geant ? mot(n.geant === 'elephant' ? 'butElephant' : 'butChien') : mot('butStele'),
      l = (o: boolean | undefined, t: string) =>
        `<li class="${o ? 'oui' : ''}">${ic('etoile', o ? 'oui' : 'non')}<span>${t}</span></li>`;
    this.feuille(
      `<h2><small>${mot('niveau')} ${i + 1}</small>${esc(dit(n.nom))}</h2><ul class="objectifs">${l(f?.e[0], but)}${l(f?.e[1], (k() ? 'Wake all villagers' : 'Réveille tous les habitants') + ` (${amis})`)}${l(f?.e[2], k() ? `Colour ${partDe(n) * 100}% of the mosaic` : `Colorie ${partDe(n) * 100} % de la mosaïque`)}</ul>${
        f
          ? `<p class="vrai">${esc(dit(n.vrai))}</p>`
          : n.gagne && !partie.rangs[n.gagne]
            ? `<p class="lot">${tete(n.gagne, 'gris')}<span>${k() ? `Wakes ${HEROS[n.gagne].nom}` : `Réveille ${HEROS[n.gagne].nom}`}</span></p>`
            : ''
      }${b('jouer', 'or', `<strong>${mot('jouer')}</strong>`, String(i), 'gros')}`,
      'bas',
      true,
    );
  }

  // ---- les héros
  heros(h: Hero) {
    const f = HEROS[h],
      r = partie.rangs[h],
      a = r > 0,
      m = parRang(Math.max(1, r)),
      m2 = parRang(Math.min(RANG_MAX, r + 1)),
      plein = r >= RANG_MAX,
      p = prix(r),
      jauge = (i: string, nom: string, v: number, max: number, txt: string, plus = 0) =>
        `<li>${ic(i)}<span>${nom}</span><i style="--v:${Math.min(1, v / max)};--p:${Math.min(1, (v + plus) / max)}"></i><b>${txt}</b></li>`,
      src = NIVEAUX.findIndex((n) => n.gagne === h);
    this.pose(
      'heros',
      `<header>${b('accueil', 'prune', ic('retour'), '', 'rond', mot('retour'))}<h1>${esc(f.nom)}</h1>${bourse()}</header>
<button class="touche" data-a="salue" tabindex="-1" aria-label="${esc(f.nom)}"></button>
<footer><div class="choix">${HEROS_L.map((q) => `<button class="${q === h ? 'actif' : ''} ${partie.rangs[q] ? '' : 'clos'}" data-a="voir" data-v="${q}" aria-label="${HEROS[q].nom}">${tete(q, partie.rangs[q] ? '' : 'gris')}${partie.rangs[q] ? `<b>${partie.rangs[q]}</b>` : ic('serrure')}${q === partie.choisi ? `<s>${ic('vu')}</s>` : ''}</button>`).join('')}</div>
<section class="fiche"><h2><small>${esc(dit(f.metier))}${a ? `, ${mot('niveau').toLowerCase()} ${r}` : ''}</small></h2><p>${esc(dit(f.style))}</p>
<ul class="jauges">${jauge('vie', mot('vie'), f.vie * m, 380, String(Math.round(f.vie * m)), plein || !a ? 0 : f.vie * (m2 - m))}${jauge('force', mot('force'), (f.degats * m) / f.cadence, 66, String(Math.round((f.degats * m) / f.cadence)) + '/s', plein || !a ? 0 : (f.degats * (m2 - m)) / f.cadence)}${jauge('portee', mot('portee'), f.portee, 8, f.portee.toFixed(1).replace('.', k() ? '.' : ',') + ' m')}${jauge('vitesse', mot('vitesse'), f.vitesse, 6.4, f.vitesse.toFixed(1).replace('.', k() ? '.' : ','))}</ul>
<div class="grandcoup"><i>${ic(COUPS[h])}</i><span><b>${esc(dit(f.coup))}</b>${esc(dit(f.coupDit))}</span></div>
${
  a
    ? `<nav>${plein ? `<div class="plein">${ic('etoile', 'oui')}${mot('max')}</div>` : `<button class="c" data-a="monter" data-v="${h}" data-ton="${partie.tesselles >= p ? 'vert' : 'gris'}"${partie.tesselles >= p ? '' : ' aria-disabled="true"'}><span>${ic('monte')}<em>${mot('ameliorer')}</em><b>${ic('tesselle')}${p}</b></span></button>`}${h === partie.choisi ? `<div class="avec">${ic('vu')}${mot('choisi')}</div>` : b('choisir', 'or', `<em>${mot('choisir')}</em>`, h)}</nav>`
    : `<p class="clos">${ic('serrure')}<span><b>${mot('pierre')}</b>${esc(mot('reveil', dit(NIVEAUX[src].nom)))}</span></p>`
}</section></footer>`,
    );
  }

  // ---- en jeu
  hud(p: Partie) {
    this.vide();
    this.nom = 'jeu';
    this.haut('jeu');
    this.ferme();
    this.tait();
    const h = this.hudEl;
    h.hidden = false;
    h.className = '';
    h.innerHTML = `<div class="haut"><div class="but"><i></i><span></span></div><div class="mosa" role="img"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19"/><circle class="v" cx="24" cy="24" r="19" pathLength="100"/><path d="M24 1.500v7" transform="rotate(${partDe(p.n) * 360} 24 24)"/></svg><b></b></div>${b('pause', 'prune', ic('pause'), '', 'rond', mot('pause'))}</div>
<div class="xp"><b>1</b><i><u></u></i><span>${ic('tesselle')}<b>0</b></span></div>
<div class="geant" hidden><b></b><i><s></s><u></u></i></div>
<div class="rouge"></div>
<button class="coup" data-a="coup" aria-label="${esc(dit(HEROS[p.h.k].coup))}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="v" cx="50" cy="50" r="44" pathLength="100"/></svg><i>${ic(COUPS[p.h.k])}</i></button>
<div class="lecon" hidden><i class="doigt">${ic('doigt')}</i><b></b></div>`;
    carreaux(h);
    const q = (s: string) => h.querySelector<HTMLElement>(s)!;
    this.el = {
      but: q('.but span'),
      butI: q('.but i'),
      mosa: q('.mosa'),
      mosaB: q('.mosa b'),
      mosaV: q('.mosa .v'),
      xpN: q('.xp > b'),
      xpV: q('.xp u'),
      tess: q('.xp span'),
      tessB: q('.xp span b'),
      geant: q('.geant'),
      geantB: q('.geant b'),
      geantV: q('.geant u'),
      geantR: q('.geant s'),
      rouge: q('.rouge'),
      coup: q('.coup'),
      coupV: q('.coup .v'),
      lecon: q('.lecon'),
      leconB: q('.lecon b'),
    };
    this.av = {};
    this.image(p);
  }
  private change(c: string, v: unknown, f: () => void) {
    if (this.av[c] === v) return;
    this.av[c] = v;
    f();
  }
  image(p: Partie) {
    const e = this.el,
      reste = p.steles.filter((s) => !s.mort).length,
      but = p.but?.k ?? 'stele';
    this.change('but', but + reste + reglages.langue, () => {
      e.butI.innerHTML = ic(but === 'treuil' ? 'serrure' : but === 'geant' ? 'coeur' : 'stele');
      const pl = p.steles.length;
      e.but.innerHTML =
        but === 'geant'
          ? esc(mot(p.n.geant === 'elephant' ? 'butElephant' : 'butChien'))
          : but === 'treuil'
            ? esc(mot('butTreuil'))
            : `${esc(pl > 1 ? mot('butStele') : mot('brise'))}${pl > 1 ? `<em>${p.steles.map((s) => `<u class="${s.mort ? 'oui' : ''}"></u>`).join('')}</em>` : ''}`;
    });
    const part = Math.floor(p.part * 100);
    this.change('part', part, () => {
      e.mosaB.textContent = part + '';
      e.mosaV.style.strokeDasharray = `${part} 100`;
      e.mosa.classList.toggle('oui', p.part >= partDe(p.n));
      e.mosa.setAttribute('aria-label', `${mot('e3')} ${part} %`);
    });
    this.change('niv', p.niveau, () => {
      e.xpN.textContent = String(p.niveau + 1);
      e.xpN.classList.remove('saut');
      void e.xpN.offsetWidth;
      if (p.niveau) e.xpN.classList.add('saut');
    });
    this.change(
      'xp',
      Math.round(p.palier * 100),
      () => (e.xpV.style.transform = `scaleX(${p.niveau >= PALIERS.length ? 1 : p.palier})`),
    );
    this.change('tess', p.tesselles, () => {
      e.tessB.textContent = String(p.tesselles);
      e.tess.classList.remove('saut');
      void e.tess.offsetWidth;
      if (p.tesselles) e.tess.classList.add('saut');
    });
    const c = Math.round(p.h.charge * 50) * 2,
      plein = p.h.charge >= 1;
    this.change('coup', c, () => (e.coupV.style.strokeDasharray = `${c} 100`));
    // à part : l'anneau arrondi est plein un peu avant le coup
    this.change('plein', plein, () => e.coup.classList.toggle('pret', plein));
    const g = p.geant;
    this.change('geant', !!g?.eveil, () => {
      e.geant.hidden = !g?.eveil;
      if (g) e.geantB.textContent = dit(GEANTS[g.k].nom);
    });
    if (g?.eveil) {
      this.change(
        'gv',
        Math.round((g.vie / g.vieMax) * 300),
        () => (e.geantV.style.transform = `scaleX(${g.vie / g.vieMax})`),
      );
      this.change('gr', Math.round(g.recent * 300), () => (e.geantR.style.transform = `scaleX(${g.recent})`));
    }
    this.change('danger', !p.h.mort && p.h.vie < p.h.vieMax * 0.3, () =>
      e.rouge.classList.toggle('danger', !p.h.mort && p.h.vie < p.h.vieMax * 0.3),
    );
  }
  blesse() {
    const r = this.el.rouge;
    r?.classList.remove('coupe');
    void r?.offsetWidth;
    r?.classList.add('coupe');
  }
  lecon(t: string | null, cl = '') {
    const l = this.el.lecon;
    if (!l) return;
    l.hidden = t === null;
    l.className = 'lecon ' + cl;
    this.el.leconB.textContent = t ?? '';
    this.el.coup.classList.toggle('montre', cl === 'appuie');
  }
  /** Une annonce à la fois : la suivante attend que la première soit lue. */
  annonce(t: string, cl = '') {
    if (this.lue) {
      this.suivante = [t, cl];
      return;
    }
    const e = document.createElement('b');
    e.className = cl;
    e.textContent = t;
    this.annonces.replaceChildren(e);
    setTimeout(() => e.remove(), 1700);
    this.lue = window.setTimeout(() => {
      this.lue = 0;
      const s = this.suivante;
      this.suivante = null;
      if (s) this.annonce(...s);
    }, 850);
  }
  private tait() {
    clearTimeout(this.lue);
    this.lue = 0;
    this.suivante = null;
    this.annonces.replaceChildren();
  }
  cacheHud() {
    this.hudEl.classList.add('part');
    this.tait();
  }
  dons(l: Don[], p: Partie) {
    const h = p.h.k;
    this.feuille(
      `<h2>${mot('don')}</h2><div class="cartes">${l
        .map((d, i) => {
          const t = d.pour?.[h] ?? d,
            n = p.pris[d.id] ?? 0;
          return `<button class="carte" data-a="don" data-v="${d.id}" style="--i:${i}"><i>${ic(d.icone)}</i><b>${esc(dit(t.nom))}</b><span>${esc(dit(t.dit))}</span><em>${Array.from({ length: d.max }, (_, q) => `<u class="${q < n ? 'oui' : q === n ? 'neuf' : ''}"></u>`).join('')}</em></button>`;
        })
        .join('')}</div>`,
      'dons',
    );
  }
  pause(p: Partie) {
    const l = DONS.filter((d) => p.pris[d.id]);
    this.feuille(
      `<h2>${mot('pause')}</h2>${l.length ? `<ul class="pris">${l.map((d) => `<li title="${esc(dit(d.nom))}">${ic(d.icone)}${p.pris[d.id] > 1 ? `<b>${p.pris[d.id]}</b>` : ''}</li>`).join('')}</ul>` : ''}${b('reprend', 'or', ic('joue') + `<em>${mot('reprendre')}</em>`, '', 'large')}${b('recommence', 'turq', ic('refait') + `<em>${mot('recommencer')}</em>`, '', 'large')}${b('quitte', 'rouge', ic('maison') + `<em>${mot('quitter')}</em>`, '', 'large')}<div class="deux">${this.bascules()}</div>`,
      'milieu',
    );
  }
  private bascules() {
    return `${b('son', reglages.son ? 'turq' : 'gris', ic(reglages.son ? 'son' : 'muet'), '', 'rond', mot('son'))}${b('musique', reglages.musique ? 'turq' : 'gris', ic('musique'), '', 'rond' + (reglages.musique ? '' : ' barre'), mot('musique'))}`;
  }

  // ---- fins
  victoire(x: Bilan, g: Gain) {
    this.haut('fin');
    const n = NIVEAUX[x.niveau],
      l = [mot('e1'), `${mot('e2')} ${x.amis}/${x.amisMax}`, `${mot('e3')} ${Math.floor(x.part * 100)}\u00a0%`];
    this.feuille(
      `<h2>${esc(dit(n.nom))}<small>${mot('gagne')}</small></h2><div class="grandes">${x.etoiles.map((o, i) => `<div class="${o ? 'oui' : ''}" style="--i:${i}">${ic('etoile', 'vide')}${ic('etoile', 'pleine')}<span>${l[i]}</span></div>`).join('')}</div><p class="vrai">${esc(dit(n.vrai))}</p><div class="recolte">${ic('tesselle')}<b data-de="0" data-a_="${x.tesselles + g.prime}">0</b>${g.prime ? `<small>+${g.prime} ${ic('etoile', 'oui')}</small>` : ''}<small class="t">${temps(x.temps)}</small></div><nav>${b('rejoue', 'turq', ic('refait'), '', 'rond', mot('rejouer'))}${b('continue', 'or', `<strong>${mot('continuer')}</strong>`, '', 'gros')}</nav>`,
      'fin',
    );
    const c = this.dessus.querySelector<HTMLElement>('.recolte b')!,
      but = x.tesselles + g.prime,
      t0 = performance.now() + 1300;
    let dernier = -1;
    const compte = () => {
      if (!c.isConnected) return;
      const u = Math.min(1, Math.max(0, (performance.now() - t0) / 900)),
        v = Math.round(but * u);
      if (v !== dernier) {
        c.textContent = String(v);
        if (dernier >= 0 && v % 3 === 0) this.son('compte');
        dernier = v;
      }
      if (u < 1) requestAnimationFrame(compte);
    };
    compte();
    x.etoiles.forEach((o, i) => o && setTimeout(() => c.isConnected && this.son('etoile' + i), 350 + i * 330));
  }
  /** Part de l'écran que la feuille laisse libre au-dessus d'elle. */
  get libre() {
    const f = this.dessus.querySelector<HTMLElement>('.feuille'),
      h = this.racine.clientHeight || innerHeight;
    return innerWidth > innerHeight ? 0.9 : Math.min(0.9, Math.max(0.3, ((f?.offsetTop ?? h) - 8) / h));
  }
  /** Part de la hauteur prise, en haut, par l'encoche et l'heure. */
  get tete() {
    return innerWidth > innerHeight ? 0 : this.encoche.offsetHeight / (this.racine.clientHeight || innerHeight);
  }
  /** Part de la largeur prise par la feuille quand elle se range à droite. */
  get cote() {
    const f = this.dessus.querySelector<HTMLElement>('.feuille');
    return f && innerWidth > innerHeight ? (f.offsetWidth + 24) / innerWidth : 0;
  }
  defaite(x: Bilan, h: Hero) {
    const r = partie.rangs[h],
      monte = r < RANG_MAX && partie.tesselles >= prix(r);
    this.feuille(
      `<h2>${esc(mot(h === 'zaya' ? 'perdue' : 'perdu', HEROS[h].nom))}<small>${mot('perduDit')}</small></h2><div class="recolte">${ic('tesselle')}<b>+${x.tesselles}</b><small class="t">${ic('mosaique')}${Math.floor(x.part * 100)} %</small></div>${b('recommence', 'or', ic('refait') + `<strong>${mot('reessayer')}</strong>`, '', 'gros')}<nav>${monte ? b('ameliore', 'vert', ic('monte') + `<em>${mot('ameliorer')}</em>`, h) : ''}${b('quitte', 'prune', ic('maison') + `<em>${mot('quitter')}</em>`)}</nav>`,
      'fin perdu',
    );
  }
  nouveau(h: Hero) {
    this.pose(
      'nouveau',
      `<h1>${esc(mot('nouveau', HEROS[h].nom))}</h1><footer><p>${esc(dit(HEROS[h].style))}</p>${b('prend', 'or', `<strong>${mot('super')}</strong>`, h, 'gros')}</footer>`,
    );
  }

  // ---- réglages
  reglages() {
    const e = this.etat;
    this.feuille(
      `<h2>${mot('reglages')}</h2><div class="lignes"><label><span>${mot('son')}</span>${b('son', reglages.son ? 'turq' : 'gris', ic(reglages.son ? 'son' : 'muet'), '', 'rond', mot('son'))}</label><label><span>${mot('musique')}</span>${b('musique', reglages.musique ? 'turq' : 'gris', ic('musique'), '', 'rond' + (reglages.musique ? '' : ' barre'), mot('musique'))}</label><label><span>${mot('langue')}</span>${b('langue', 'bleu', `<em>${reglages.langue === 'fr' ? 'EN' : 'FR'}</em>`, '', 'rond', reglages.langue === 'fr' ? 'English' : 'Français')}</label></div>${
        e.pose ? '' : b('installe', 'orange', ic('plus') + `<em>${mot('installer')}</em>`, '', 'large')
      }<div class="deux">${b('credits', 'creme', ic('info') + `<em>${mot('credits')}</em>`)}${b('efface', 'rouge', ic('corbeille') + `<em>${mot('zero')}</em>`)}</div><p class="version">Mind Travel ${e.version}${e.horsLigne ? `<br>${ic('vu')} ${mot('horsligne')}` : ''}</p>`,
      'milieu',
      true,
    );
  }
  installe() {
    this.feuille(
      `<h2>${mot('installer')}</h2><ol class="etapes">${etapes(navigator.userAgent)
        .map((e) => `<li>${ic(e)}<span>${mot(`e_${e}`)}</span></li>`)
        .join(
          '',
        )}</ol><p class="vrai">${mot('installeDit')}</p>${b('ferme', 'or', ic('vu'), '', 'large', mot('retour'))}`,
      'milieu',
      true,
    );
  }
  credits() {
    this.feuille(
      `<h2>${mot('credits')}</h2><p class="vrai">${mot('creditsDit')}</p><pre class="licences" hidden></pre><div class="deux">${b('licences', 'creme', `<em>${mot('licences')}</em>`)}${b('reglages', 'prune', ic('retour'), '', '', mot('retour'))}</div>`,
      'milieu',
      true,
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
      `<h2>${mot('zeroSur')}</h2><div class="deux">${b('reglages', 'turq', `<em>${mot('non')}</em>`)}${b('effaceOui', 'rouge', `<em>${mot('oui')}</em>`)}</div>`,
      'milieu',
      true,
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
  dit(t: string) {
    const e = document.createElement('div');
    e.className = 'bulle';
    e.textContent = t;
    this.racine.querySelector('.bulle')?.remove();
    this.racine.append(e);
    setTimeout(() => e.remove(), 3200);
  }
}
export const nomAmi = (m: string) => dit(ALLIES[m as keyof typeof ALLIES].nom);
