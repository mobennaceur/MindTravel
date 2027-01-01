/* L'interface : peu de mots, posés sur la scène. Et les traits dessinés par-dessus le monde : prévision, mesure, main qui montre. */
import { icone } from './icones.ts';
import { mot, type Mot } from './mots.ts';

const el = <K extends keyof HTMLElementTagNameMap>(n: K, c = '', h = '') => {
  const e = document.createElement(n);
  if (c) e.className = c;
  if (h) e.innerHTML = h;
  return e;
};
const SVG = 'http://www.w3.org/2000/svg';
export type Parleur = 'meryt' | 'khety' | 'senbi' | 'ankhou' | 'guide' | 'medecin';
const FOND: Record<Parleur, string> = {
  meryt: '#F0CB86',
  khety: '#9CC7B0',
  senbi: '#8FBBD8',
  ankhou: '#D9A0A0',
  guide: '#E8B66A',
  medecin: '#C3B2DC',
};
type P = [number, number];
export class Ui {
  racine = document.getElementById('ui')!;
  svg = document.createElementNS(SVG, 'svg');
  private haut = el('div', 'haut');
  private ou = el('div', 'ou');
  private h1 = el('h1', 't om');
  private p = el('p', 'om');
  private sol = el('div', 'soleils');
  private bas = el('div', 'bas cache');
  private bulle: HTMLElement | null = null;
  private ec = el('div', 'ecart parti');
  private voile = el('div', 'noir la');
  private T = new Map<string, SVGElement>();
  constructor() {
    this.svg.id = 'traits';
    this.racine.before(this.svg);
    this.ou.append(this.h1, this.p);
    this.haut.append(this.ou);
    this.racine.append(this.haut, this.sol, this.ec, this.bas, this.voile);
  }
  /** Une page couvre la scène : inutile de la dessiner. */
  couvert = false;
  private so: HTMLElement | null = null;
  /** La flèche qui ramène chez soi. */
  sortie(f: (() => void) | null) {
    this.so?.remove();
    this.so = null;
    if (!f) return;
    const b = (this.so = el('button', 'sortie om', icone('retour', 26)));
    b.setAttribute('aria-label', mot('retour'));
    b.onclick = f;
    this.haut.prepend(b);
  }
  /** Passe la scène au noir, change de décor, rallume. */
  async noir(f: () => void | Promise<void>, t = 450) {
    this.voile.classList.add('la');
    await new Promise((r) => setTimeout(r, t));
    await f();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    this.voile.classList.remove('la');
  }
  /** En plein jour, le voile sombre derrière le titre s'allège. */
  lumiere(oui: boolean) {
    this.racine.classList.toggle('grand-jour', oui);
  }
  vide() {
    this.titre('', '');
    this.soleils(0, 0);
    this.boutons([]);
    this.tais();
    this.ecart(null);
    this.etiquette(null);
    this.toucheIci(null);
    this.jour(null);
    for (const n of [...this.bal.keys()]) this.balise(n, null);
    this.sansTraits();
  }
  titre(a: string, b: string) {
    this.h1.textContent = a;
    this.p.textContent = b;
    this.racine.classList.toggle('clair', !a && !b);
    this.range();
  }
  /** La rangée des jetons passe sous le titre, ou sous celui qui parle, quelle que soit leur hauteur. */
  private range() {
    const b = this.bulle?.dataset.ou === 'haut' ? this.bulle : this.haut;
    this.racine.style.setProperty('--rang', `${Math.max(this.haut.offsetTop + 93, b.offsetTop + b.offsetHeight + 7)}px`);
  }
  soleils(total: number, passes: number, touche?: (i: number) => void, sorte = '') {
    this.sol.className = 'soleils ' + sorte;
    this.sol.replaceChildren(
      ...[...Array(total)].map((_, i) => {
        const b = el('button', i < passes ? 'passe' : i === passes ? 'ici' : '', sorte ? icone(sorte === 'houe' ? 'houe' : 'gens', 24) : '<i></i>');
        b.setAttribute('aria-label', mot('rembobiner') + ' ' + (i + 1));
        if (i < passes && touche) b.onclick = () => touche(i);
        else b.disabled = true;
        return b;
      }),
    );
  }
  private eq = '';
  /** Les équipes : pleines quand elles attendent, vides quand elles creusent. */
  equipes(total: number, libres: number) {
    const k = total + '.' + libres;
    if (this.eq === k && this.sol.classList.contains('houe')) return;
    this.eq = k;
    this.soleils(total, libres, undefined, 'houe');
  }
  /** Plus personne n'est libre : la rangée des équipes fait non. */
  secoue() {
    this.sol.classList.remove('non');
    void this.sol.offsetWidth;
    this.sol.classList.add('non');
  }
  private jr = el('div', 'jour t om');
  /** Le jour qu'il est, à droite sous le titre. */
  jour(t: string | null) {
    if (t === null) {
      this.jr.remove();
      return;
    }
    if (!this.jr.isConnected) this.racine.insertBefore(this.jr, this.bas);
    if (this.jr.textContent !== t) this.jr.textContent = t;
  }
  boutons(L: { t: string; f: () => void; c?: string; i?: string; pulse?: boolean }[]) {
    this.bas.classList.toggle('cache', !L.length);
    this.bas.classList.toggle('deux', L.length > 1);
    if (!L.length) return;
    this.bas.replaceChildren(
      ...L.map((x) => {
        const b = el('button', 'b lacher ' + (x.c ?? 'r c1') + (x.pulse ? ' pulse' : ''), (x.i ?? '') + `<span>${x.t}</span>`);
        b.onclick = x.f;
        return b;
      }),
    );
  }
  get boutonVisible() {
    return !this.bas.classList.contains('cache');
  }
  /** Quelqu'un parle. Une phrase, puis plus rien. */
  parle(q: Parleur, m: Mot | { texte: string }, ou: 'haut' | 'bas' = 'haut', duree = 0) {
    const t = typeof m === 'string' ? mot(m) : m.texte;
    if (this.bulle?.dataset.t === t) return;
    this.tais();
    const b = el(
      'div',
      'parle parti',
      `<div class="tete" style="--fond:${FOND[q]}"><img src="gens/${q}.webp" alt=""></div><div class="mots">${t}</div>`,
    );
    b.dataset.ou = ou;
    b.dataset.t = t;
    this.racine.insertBefore(b, this.bas);
    this.bulle = b;
    this.racine.classList.toggle('parle-haut', ou === 'haut');
    this.range();
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.remove('parti')));
    if (duree) setTimeout(() => this.bulle === b && this.tais(), duree * 1000);
  }
  tais() {
    const b = this.bulle;
    this.bulle = null;
    this.racine.classList.remove('parle-haut');
    if (!b) return;
    this.range();
    b.classList.add('parti');
    setTimeout(() => b.remove(), 380);
  }
  get ditQuelque() {
    return !!this.bulle;
  }
  ecart(x: { n: string; t: string } | null) {
    this.ec.classList.toggle('parti', !x);
    if (x) this.ec.innerHTML = `<b class="om${x.n.length > 4 ? ' long' : ''}">${x.n}</b><span class="om">${x.t}</span>`;
  }

  private bal = new Map<string, HTMLElement>();
  /** Une bulle qui flotte au-dessus d'un lieu et dit d'un signe ce qu'on y trouve. null l'enlève. */
  balise(nom: string, p: P | null, h = '', c = '') {
    let e = this.bal.get(nom);
    if (!p) {
      e?.remove();
      this.bal.delete(nom);
      return;
    }
    if (!e) {
      e = el('div', '', '<div><i></i></div>');
      this.racine.insertBefore(e, this.racine.firstChild);
      this.bal.set(nom, e);
    }
    const k = 'balise ' + c,
      i = e.querySelector('i')!;
    if (e.className !== k) e.className = k;
    if (i.dataset.h !== h) {
      i.dataset.h = h;
      i.innerHTML = h;
    }
    const m = e.offsetWidth / 2 + 6;
    e.style.transform = `translate(${Math.max(m, Math.min(innerWidth - m, p[0])).toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`;
  }
  private tp = el('div', 'touche', `<div>${icone('main', 52)}</div>`);
  /** Une main qui touche l'écran à cet endroit, au-dessus de tout le reste. null l'enlève. */
  toucheIci(p: P | null) {
    if (!p) {
      if (this.tp.isConnected) this.tp.remove();
      return;
    }
    if (!this.tp.isConnected) this.racine.insertBefore(this.tp, this.bas);
    this.tp.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
  }
  private eti = el('div', 'eti t');
  /** Un nombre accroché à un point de la scène. */
  etiquette(p: P | null, t = '') {
    if (!p) {
      if (this.eti.isConnected) this.eti.remove();
      return;
    }
    if (!this.eti.isConnected) this.racine.insertBefore(this.eti, this.bas);
    if (this.eti.textContent !== t) this.eti.textContent = t;
    this.eti.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-100%,-50%)`;
  }
  // ——— traits par-dessus le monde
  private trait(nom: string, sorte: 'path' | 'g' | 'text', a: Record<string, string | number>) {
    let e = this.T.get(nom);
    if (!e) {
      e = document.createElementNS(SVG, sorte);
      this.svg.append(e);
      this.T.set(nom, e);
    }
    for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v));
    return e;
  }
  oublie(nom: string) {
    for (const [k, e] of this.T)
      if (k === nom || k.startsWith(nom + '.')) {
        e.remove();
        this.T.delete(k);
      }
  }
  sansTraits() {
    for (const e of this.T.values()) e.remove();
    this.T.clear();
  }
  /** Une ligne posée sur un mur : pointillée pour la prévision, pleine pour l'eau. */
  ligne(nom: string, L: P[], c: string, pointille: boolean, w = 4) {
    const d = 'M' + L.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'),
      o = { d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': pointille ? '11 10' : 'none' };
    this.trait(nom + '.a', 'path', { ...o, stroke: pointille ? '#FFF6DC' : '#1D1638', 'stroke-width': w + 4 });
    this.trait(nom + '.b', 'path', { ...o, stroke: c, 'stroke-width': w });
  }
  /** Une surface vue à travers l'eau. */
  forme(nom: string, L: P[], c: string, o = 1) {
    this.trait(nom, 'path', { d: 'M' + L.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z', fill: c, opacity: o.toFixed(2) });
  }
  /** Un mot court accroché à la scène. */
  ecrit(nom: string, p: P, t: string, c = '#FFF6DC', ancre: 'start' | 'end' | 'middle' = 'start', taille = 22) {
    const o = {
      x: p[0].toFixed(1),
      y: p[1].toFixed(1),
      'text-anchor': ancre,
      'dominant-baseline': 'middle',
      'font-size': taille,
      class: 't',
    };
    // le contour dessous, en entier : Safari le peint lettre par lettre et mord sur la voisine
    const e = [
      this.trait(nom + '.a', 'text', { ...o, fill: 'none', stroke: '#1D1638', 'stroke-width': 6, 'stroke-linejoin': 'round', 'aria-hidden': 'true' }),
      this.trait(nom + '.b', 'text', { ...o, fill: c }),
    ];
    for (const x of e) if (x.textContent !== t) x.textContent = t;
  }
  /** La mesure entre la prévision et l'eau. */
  mesure(nom: string, a: P, b: P, c = '#FFD36A') {
    const d = `M${a[0] - 9} ${a[1]}h18M${a[0]} ${a[1]}L${b[0]} ${b[1]}M${b[0] - 9} ${b[1]}h18`;
    this.trait(nom + '.a', 'path', { d, fill: 'none', stroke: '#1D1638', 'stroke-width': 10, 'stroke-linecap': 'round' });
    this.trait(nom + '.b', 'path', { d, fill: 'none', stroke: c, 'stroke-width': 5, 'stroke-linecap': 'round' });
  }
  /** Des chevrons qui avancent dans le sens où l'eau passera. */
  chevrons(nom: string, a: P, b: P, t: number, force: number) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      ux = (b[0] - a[0]) / L,
      uy = (b[1] - a[1]) / L;
    for (let i = 0; i < 3; i++) {
      const u = (i / 3 + t * 0.9) % 1,
        x = a[0] + (b[0] - a[0]) * u,
        y = a[1] + (b[1] - a[1]) * u,
        s = 7.5,
        o = Math.sin(u * Math.PI) * force,
        d = `M${x - ux * s - uy * s} ${y - uy * s + ux * s}L${x} ${y}L${x - ux * s + uy * s} ${y - uy * s - ux * s}`;
      this.trait(`${nom}.${i}a`, 'path', {
        d,
        fill: 'none',
        stroke: '#1D1638',
        'stroke-width': 9,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: o.toFixed(2),
      });
      this.trait(`${nom}.${i}b`, 'path', {
        d,
        fill: 'none',
        stroke: '#FFF6DC',
        'stroke-width': 4.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: o.toFixed(2),
      });
    }
  }
  /** Une main montre le geste : elle prend en a, glisse jusqu'à b, lâche. u va de 0 à 1. */
  main(a: P, b: P, u: number, bas = 0) {
    const k = Math.min(1, Math.max(0, (u - 0.2) / 0.5)),
      e = k * k * (3 - 2 * k),
      m = Math.min(1, Math.max(0, (u - 0.72) / 0.2)),
      x = a[0] + (b[0] - a[0]) * e,
      y = a[1] + (b[1] - a[1]) * e + bas * m,
      s = u < 0.2 ? 1.25 - 0.25 * (u / 0.2) : u > 0.93 ? 1 + (u - 0.93) * 4 : 1,
      o = u < 0.08 ? u / 0.08 : u > 0.94 ? (1 - u) / 0.06 : 1,
      g = this.trait('main', 'g', {
        transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s * 2).toFixed(3)}) translate(-11 -4)`,
        opacity: o.toFixed(2),
      });
    if (!g.firstChild)
      g.innerHTML =
        '<path d="M8 13V6.500a1.700 1.700 0 0 1 3.400 0V12m0-1.500a1.700 1.700 0 0 1 3.400 0V12.500m0-.5a1.700 1.700 0 0 1 3.400 0v2.800c0 4.200-2.400 7.200-6 7.200-3 0-4.600-1.300-6.200-4.200l-2-3.800c-.6-1.400 1.200-2.600 2.300-1.400L8 14z" fill="#FFF6DC" stroke="#1D1638" stroke-width="1.700" stroke-linejoin="round"/>';
  }
}
export { icone };
