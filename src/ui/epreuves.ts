/* Les épreuves : un geste précis, dans une scène à part. Chacune se comprend en regardant, se rate, et se recommence aussitôt. */
import * as son from '../son/son.ts';
import type { Cite } from '../monde/cite.ts';
import { hasard } from '../monde/carte.ts';
import type { Histoire } from '../monde/histoire.ts';
import { carreaux } from './carreau.ts';
import { ic } from './icones.ts';
import { dit } from './mots.ts';
import { bouton, esc, type Ui } from './ui.ts';

export type Nom = 'troc' | 'base' | 'pente' | 'halage' | 'compte' | 'corde' | 'merer';
export type Lieu = { ui: Ui; c: Cite; h: Histoire };
/** `robot` et `eau` servent aux essais : jouer seul, lire le curseur. */
export type Epreuve = {
  plein: boolean;
  avance(dt: number): void;
  dessine?(): void;
  ferme(): void;
  robot?: () => void;
  eau?: () => number;
};
type Fini = (ok: boolean, v?: unknown) => void;
type P = readonly [string, string];
const T = {
  troc: ['Remplis ton plateau jusqu’à ce que la balance penche', 'Fill your side until the scale tips'],
  trocOk: ['Échanger', 'Trade'],
  trocNon: ['Il en veut davantage', 'He wants more'],
  trocPresque: ['Encore un peu', 'A little more'],
  trocOui: ['Marché conclu !', 'It’s a deal!'],
  trocTrop: ['Tu es bien généreux', 'You are very generous'],
  base: ['Tire le piquet jusqu’à ce que les deux cordes soient égales', 'Pull the stake until both ropes are equal'],
  pente: ['Tire le sommet, puis bâtis', 'Pull the top, then build'],
  penteBatir: ['Bâtir', 'Build'],
  tourne: ['Tourne ton téléphone', 'Turn your phone'],
  penteBas: ['Solide, mais basse. Le roi la veut plus haute.', 'Solid, but low. The king wants it higher.'],
  penteFend: ['Elle se fissure ! Un peu moins raide.', 'It cracks! A little less steep.'],
  penteTombe: ['Trop raide : elle s’écroule.', 'Too steep: it collapses.'],
  penteOk: ['Haute et solide !', 'Tall and solid!'],
  halage: ['Garde le doigt posé pour verser l’eau', 'Hold your finger down to pour water'],
  halageNon: ['L’équipe est à bout de forces. Encore !', 'The crew is exhausted. Again!'],
  compte: ['Écris {0} avec les signes', 'Write {0} with the signs'],
  compteDe: ['sacs', 'sacks'],
  corde: ['Tends la corde jusqu’à {0} nœuds', 'Stretch the rope to {0} knots'],
  merer: ['Fais glisser la barge entre les bancs de sable', 'Steer the barge between the sandbanks'],
  mererNon: ['Échouée ! On repart de Toura', 'Run aground! Back to Tura'],
} as const satisfies Record<string, P>;
const mot = (k: keyof typeof T, ...a: (string | number)[]) => dit(T[k]).replace(/\{(\d)\}/g, (_, i) => String(a[+i]));
const images = new Map<string, HTMLImageElement>();
/** Une image de l'interface, chargée une fois. */
const img = (n: string) => {
  let i = images.get(n);
  if (!i) {
    images.set(n, (i = new Image()));
    i.src = `jeu/v/${n}.webp`;
  }
  return i;
};
const doux = (k: number) => {
  k = Math.min(1, Math.max(0, k));
  return k * k * (3 - 2 * k);
};
/** Un téléphone couché : l'épreuve attend qu'on le redresse. */
export const COUCHE = matchMedia('(orientation: landscape) and (max-height: 520px)');
/** La page de l'épreuve : une phrase en haut, la scène, un pied. */
function page(l: Lieu, titre: string, fini: Fini, pied = '', toile = true) {
  l.ui.ferme();
  const e = document.createElement('div');
  e.className = 'epreuve';
  e.innerHTML = `${toile ? '<canvas></canvas>' : ''}<header>${bouton('sortE', 'rouge', ic('ferme'), '', 'croix', 'Fermer')}<h2>${esc(titre)}</h2><i></i></header><div class="scene"></div><footer>${pied}</footer><div class="tourne">${ic('telephone')}${mot('tourne')}</div>`;
  l.ui.dessus.append(e);
  carreaux(e);
  const c = e.querySelector('canvas'),
    g = c?.getContext('2d') ?? null,
    o = {
      e,
      g: g!,
      w: 1,
      h: 1,
      /** Doigt : posé ou non, où. */
      x: 0,
      y: 0,
      bas: false,
      titre: (t: string) => (e.querySelector('h2')!.textContent = t),
      pied: e.querySelector('footer')!,
      taille() {
        if (!c) return;
        const d = Math.min(2.5, devicePixelRatio || 1),
          w = c.clientWidth,
          h = c.clientHeight;
        if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
          c.width = Math.round(w * d);
          c.height = Math.round(h * d);
        }
        o.w = w;
        o.h = h;
        g!.setTransform(d, 0, 0, d, 0, 0);
      },
      quitte: () => fini(false),
    };
  const va = (v: PointerEvent) => {
    const r = c!.getBoundingClientRect();
    o.x = v.clientX - r.left;
    o.y = v.clientY - r.top;
  };
  c?.addEventListener('pointerdown', (v) => {
    va(v);
    o.bas = true;
    try {
      c.setPointerCapture(v.pointerId);
    } catch {
      /* déjà levé */
    }
  });
  c?.addEventListener('pointermove', va);
  for (const t of ['pointerup', 'pointercancel'] as const) c?.addEventListener(t, () => (o.bas = false));
  for (const t of ['touchstart', 'touchmove'] as const)
    c?.addEventListener(t, (v) => v.preventDefault(), { passive: false });
  // les boutons de la page passent par l'écoute commune ; ceux d'ici se branchent à la main
  e.addEventListener('pointerup', (v) => {
    const b = (v.target as Element).closest('[data-a=sortE]');
    if (b) fini(false);
  });
  o.taille();
  return o;
}
type Page = ReturnType<typeof page>;
const clic = (p: Page, sel: string, f: (v: string, e: HTMLElement) => void) =>
  p.e.addEventListener('pointerup', (v) => {
    const b = (v.target as Element).closest<HTMLElement>(sel);
    if (b && !b.hasAttribute('aria-disabled')) f(b.dataset.v ?? '', b);
  });
const ciel = (p: Page, l: readonly (readonly [number, string])[]) => {
  const a = p.g.createLinearGradient(0, 0, 0, p.h);
  for (const [k, c] of l) a.addColorStop(k, c);
  p.g.fillStyle = a;
  p.g.fillRect(0, 0, p.w, p.h);
};
const PRUNE = '#2b1240';
/** Le sol de la carte en fond d'épreuve : il couvre tout, à partir de y. */
const terrain = (p: Page, n: string, y = 0) => {
  const i = img(n),
    h = p.h - y;
  if (!i.width) return;
  const k = Math.max(p.w / i.width, h / i.height);
  p.g.drawImage(i, (p.w - i.width * k) / 2, y, i.width * k, i.height * k);
};
/** Une image du jeu, posée par le pied. `f` : la pose, pour une bande de huit. */
const debout = (p: Page, n: string, x: number, y: number, h: number, f = -1, envers = false) => {
  const i = img(n),
    w = f < 0 ? i.width : i.width / 8;
  if (!w) return;
  const L = (h * w) / i.height,
    { g } = p;
  g.save();
  g.translate(x, y);
  if (envers) g.scale(-1, 1);
  g.drawImage(i, f < 0 ? 0 : w * (Math.floor(f) & 7), 0, w, i.height, -L / 2, -h, L, h);
  g.restore();
};

// ------------------------------------------------------------------ troc
/** La côte du Liban : la montagne, ses cèdres, la mer, le navire à quai. */
const cedre = (x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3 0h6v-16h-6z" fill="#6b3f2a"/><path d="M-34-12C-14-20 14-20 34-12 22-24 16-26 8-27 20-31 24-35 27-40 14-40 8-42 3-46 9-50 11-54 11-58 4-56-4-56-11-58-11-54-9-50-3-46-8-42-14-40-27-40-24-35-20-31-8-27-16-26-22-24-34-12z" fill="#2f7a4a"/><path d="M-20-16C-8-20 8-20 20-16M-16-34C-6-36 6-36 16-34" stroke="#57a864" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
const LIBAN = `<svg class="liban" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="318" cy="84" r="30" fill="#fff4cf"/><path d="M-40 270 40 170l38 34 62-92 46 60 40-40 84 104 40-34 90 90v108H-40z" fill="#9fb6d8"/><path d="m140 112 22 29-12 10-12-8-14 12-9-7zM226 132l18 22-10 6-10-6-12 9-5-12z" fill="#fff"/><path d="M-40 300 30 232l66 30 70-44 66 40 74-42 134 80v104H-40z" fill="#6aa06f"/>${[
  [22, 268, 0.95],
  [74, 286, 0.75],
  [122, 262, 0.85],
  [178, 262, 1.05],
  [236, 284, 0.8],
  [290, 254, 1],
  [344, 276, 0.9],
  [386, 296, 0.8],
]
  .map((q) => cedre(q[0]!, q[1]!, q[2]!))
  .join(
    '',
  )}<path d="M-40 306h480v94H-40z" fill="#2aa0b8"/><path d="M-40 306h480v7H-40z" fill="#bff0ec"/><path d="M20 336h36M96 326h30M170 344h44M262 330h34M330 348h40M60 366h40M210 372h36M300 376h30" stroke="#8fe0e2" stroke-width="3.500" stroke-linecap="round"/></svg>`;
const VALEUR = { cedre: 6, ble: 4, pot: 3 };
/** Un sac contient cinq mesures de blé. */
const SAC = 5;
function troc(l: Lieu, fini: Fini): Epreuve {
  const p = page(
      l,
      mot('troc'),
      fini,
      `<div class="demande">${bouton('moins', 'turq', '<strong>−</strong>', '', 'croix', '−')}<span></span>${bouton('plusE', 'turq', '<strong>+</strong>', '', 'croix', '+')}</div><div class="etalage"></div>${bouton('echange', 'or', `<strong>${mot('trocOk')}</strong>`, '', 'gros', '', true)}`,
      false,
    ),
    besoin = Math.max(1, 6 - l.c.total.cedre),
    etat = { cedre: Math.min(6, Math.max(2, besoin)), ble: 0, pot: 0 };
  p.e.classList.add('troc');
  p.e.insertAdjacentHTML('afterbegin', LIBAN);
  p.e.querySelector('.scene')!.innerHTML =
    `<div class="marchand"><img src="jeu/v/p_marchand.webp" alt=""><q></q></div><div class="balance"><i class="pied"></i><div class="fleau"><div class="plat g"><i></i><span></span></div><div class="plat d"><i></i><span></span></div></div></div>`;
  let pret = false,
    parti = false;
  const f = p.e.querySelector<HTMLElement>('.fleau')!,
    q = p.e.querySelector('q')!,
    poids = () => etat.ble * VALEUR.ble + etat.pot * VALEUR.pot,
    veut = () => etat.cedre * VALEUR.cedre,
    pile = (r: string, n: number) => Array.from({ length: n }, () => `<img src="jeu/v/r_${r}.webp" alt="">`).join(''),
    maj = () => {
      const a = poids(),
        b = veut(),
        k = a / b,
        angle = Math.max(-13, Math.min(13, (k - 1) * 22));
      f.style.setProperty('--a', angle.toFixed(1) + 'deg');
      p.e.querySelector('.plat.g span')!.innerHTML = pile('cedre', etat.cedre);
      p.e.querySelector('.plat.d span')!.innerHTML = pile('ble', etat.ble) + pile('pot', etat.pot);
      p.e.querySelector('.demande > span')!.innerHTML = `<img src="jeu/v/r_cedre.webp" alt=""> ${etat.cedre}`;
      p.e.querySelector('.etalage')!.innerHTML = (['ble', 'pot'] as const)
        .map((r) => {
          const n = Math.floor(l.c.res[r] / (r === 'ble' ? SAC : 1)) - etat[r];
          return `<button data-v="${r}" class="${n > 0 ? '' : 'vide'}"><img src="jeu/v/r_${r}.webp" alt="">${r === 'ble' ? `<small>×${SAC}</small>` : ''}<b>${n}</b></button>`;
        })
        .join('');
      pret = a >= b;
      const e = p.e.querySelector('[data-a=echange]')!;
      if (pret) e.removeAttribute('aria-disabled');
      else e.setAttribute('aria-disabled', 'true');
      q.textContent =
        a === 0 ? '…' : mot(k < 0.55 ? 'trocNon' : k < 1 ? 'trocPresque' : k < 1.35 ? 'trocOui' : 'trocTrop');
      p.e.querySelector('.marchand')!.className = 'marchand ' + (pret ? 'content' : k < 0.55 && a ? 'non' : '');
    };
  maj();
  clic(p, '.etalage button', (r) => {
    const k = r as 'ble' | 'pot';
    if (Math.floor(l.c.res[k] / (k === 'ble' ? SAC : 1)) <= etat[k]) {
      son.joue('non');
      return;
    }
    etat[k]++;
    son.joue(k === 'ble' ? 'caisse' : 'toc');
    maj();
  });
  clic(p, '.plat.d', () => {
    if (etat.pot) etat.pot--;
    else if (etat.ble) etat.ble--;
    son.joue('cran');
    maj();
  });
  clic(p, '[data-a=moins]', () => {
    etat.cedre = Math.max(1, etat.cedre - 1);
    son.joue('cran');
    maj();
  });
  clic(p, '[data-a=plusE]', () => {
    etat.cedre = Math.min(9, etat.cedre + 1);
    son.joue('cran');
    maj();
  });
  const conclut = () => {
    if (!pret || parti) return;
    parti = true;
    son.joue('reveil');
    l.c.decouvre('troc');
    fini(true, { offre: { ble: etat.ble * SAC, pot: etat.pot }, cedre: etat.cedre });
  };
  clic(p, '[data-a=echange]', conclut);
  return {
    plein: true,
    avance() {},
    ferme: () => p.e.remove(),
    robot: () => {
      while (poids() < veut() && l.c.res.pot > etat.pot) etat.pot++;
      while (poids() < veut() && l.c.res.ble >= (etat.ble + 1) * SAC) etat.ble++;
      maj();
      conclut();
    },
  };
}

// ------------------------------------------------------------------ le carré
function base(l: Lieu, fini: Fini): Epreuve {
  const p = page(l, mot('base'), fini),
    r = hasard(((l.c.an * 7) | 0) + 3);
  // le piquet de travers part nettement hors du carré, et reste sur l'écran du plus petit téléphone
  let D = { x: -0.57 - r() * 0.09, y: 0.24 + r() * 0.16 },
    pris = false,
    ok = 0,
    t = 0,
    dernier = 0;
  // un carré un peu tourné : l'œil seul ne suffit pas
  const a = -0.16 + r() * 0.1,
    tourne = (x: number, y: number) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) }),
    A = tourne(-0.5, -0.5),
    B = tourne(0.5, -0.5),
    C = tourne(0.5, 0.5),
    V = tourne(-0.5, 0.5),
    d = (u: { x: number; y: number }, v: { x: number; y: number }) => Math.hypot(u.x - v.x, u.y - v.y);
  const dessine = () => {
    const { g } = p;
    p.taille();
    const E = Math.min(p.w * 0.66, p.h * 0.42),
      ox = p.w / 2,
      oy = p.h * 0.45,
      X = (q: { x: number; y: number }) => ox + q.x * E,
      Y = (q: { x: number; y: number }) => oy + q.y * E;
    if (p.bas && !ok) {
      if (!pris && Math.hypot(p.x - X(D), p.y - Y(D)) < 74) pris = true;
      if (pris)
        D = {
          x: Math.max((26 - ox) / E, Math.min(0.72, (p.x - ox) / E)),
          y: Math.max(-0.95, Math.min(1.05, (p.y - 26 - oy) / E)),
        };
    } else pris = false;
    const ac = d(A, C),
      bd = d(B, D),
      cd = d(C, D),
      da = d(D, A),
      e1 = Math.abs(bd - ac) / ac,
      e2 = Math.abs(cd - da),
      juste = e1 < 0.022 && e2 < 0.035 && D.x < 0;
    if (juste && !ok && !p.bas) {
      ok = 0.001;
      D = V;
      son.joue('gong');
    }
    ciel(p, [
      [0, '#d9b377'],
      [1, '#e9cb93'],
    ]);
    terrain(p, 'f_plateau');
    // une lumière au milieu, là où tout se joue
    const lu = g.createRadialGradient(ox, oy, E * 0.2, ox, oy, E * 1.15);
    lu.addColorStop(0, 'rgba(255,240,200,.34)');
    lu.addColorStop(1, 'rgba(120,60,40,.20)');
    g.fillStyle = lu;
    g.fillRect(0, 0, p.w, p.h);
    const hb = Math.min(108, p.h * 0.125);
    debout(p, 'palmier1', p.w * 0.93, Y(B) - hb * 0.7, hb * 1.75);
    debout(p, 'rocher1', p.w * 0.1, Y(A) - hb * 1.0, hb * 0.55);
    debout(p, 's_joie', X(A) - 34, Y(A) + 4, hb, ok || !p.bas ? t * 9 : 0);
    debout(p, 's_joie', X(B) + 34, Y(B) + 4, hb, ok || !p.bas ? t * 9 + 3 : 0);
    const corde = (u: typeof A, v: typeof A, c: string, w: number) => {
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(60,20,40,.28)';
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(X(u) + 3, Y(u) + 6);
      g.lineTo(X(v) + 3, Y(v) + 6);
      g.stroke();
      g.strokeStyle = PRUNE;
      g.lineWidth = w + 4;
      g.beginPath();
      g.moveTo(X(u), Y(u));
      g.lineTo(X(v), Y(v));
      g.stroke();
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
      // les torons
      g.strokeStyle = 'rgba(90,40,20,.35)';
      g.lineWidth = 1.6;
      const L = Math.hypot(X(v) - X(u), Y(v) - Y(u)),
        n = Math.floor(L / 11);
      for (let i = 1; i < n; i++) {
        const k = i / n,
          x = X(u) + (X(v) - X(u)) * k,
          y = Y(u) + (Y(v) - Y(u)) * k,
          h = Math.atan2(Y(v) - Y(u), X(v) - X(u)) + 0.9;
        g.beginPath();
        g.moveTo(x - (Math.cos(h) * w) / 2, y - (Math.sin(h) * w) / 2);
        g.lineTo(x + (Math.cos(h) * w) / 2, y + (Math.sin(h) * w) / 2);
        g.stroke();
      }
    };
    const pres = !ok && e1 < 0.022,
      or = ok ? '#ffd23f' : pres ? '#ffe27a' : '#ff8a5c',
      tq = ok ? '#ffd23f' : pres ? '#8ff0e0' : '#2fb8c9';
    for (const [u, v] of [
      [A, B],
      [B, C],
      [C, D],
      [D, A],
    ] as const)
      corde(u, v, ok ? '#ffe9b0' : '#e9d3a2', 7);
    corde(A, C, or, 8);
    corde(B, D, tq, 8);
    if (ok) {
      g.globalAlpha = Math.max(0, 0.6 - ok * 0.5);
      g.fillStyle = '#fff3b0';
      g.beginPath();
      for (const q of [A, B, C, D]) g.lineTo(X(q), Y(q));
      g.fill();
      g.globalAlpha = 1;
    }
    for (const q of [A, B, C, D]) {
      const moi = q === D && !ok,
        s = moi ? 1.25 + 0.08 * Math.sin(t * 5) : 1;
      g.save();
      g.translate(X(q), Y(q));
      g.scale(s, s);
      if (moi) {
        g.fillStyle = 'rgba(255,220,80,.45)';
        g.beginPath();
        g.arc(0, 0, 30, 0, 7);
        g.fill();
      }
      g.fillStyle = PRUNE;
      g.beginPath();
      g.roundRect(-11, -40, 22, 48, 7);
      g.fill();
      g.fillStyle = '#b5693a';
      g.beginPath();
      g.roundRect(-7.5, -36, 15, 41, 5);
      g.fill();
      g.fillStyle = moi ? '#ffd23f' : '#e8a064';
      g.beginPath();
      g.ellipse(0, -35, 7.5, 5, 0, 0, 7);
      g.fill();
      g.restore();
    }
    // les deux longueurs, côte à côte : c'est tout ce qu'il faut regarder
    const by = p.h - 120,
      bw = p.w - 72,
      max = 1.9;
    for (const [i, L, c] of [
      [0, ac, or],
      [1, bd, tq],
    ] as const) {
      g.fillStyle = PRUNE;
      g.beginPath();
      g.roundRect(32, by + i * 34 - 4, bw + 8, 26, 13);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(36, by + i * 34, Math.max(12, (bw * L) / max), 18, 9);
      g.fill();
    }
    g.setLineDash([6, 6]);
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(36 + (bw * ac) / max, by - 12);
    g.lineTo(36 + (bw * ac) / max, by + 66);
    g.stroke();
    g.setLineDash([]);
    if (pris && t - dernier > 0.12) {
      dernier = t;
      if (pres) son.joue('cran');
    }
  };
  return {
    plein: true,
    avance(dt) {
      t += dt;
      if (ok && (ok += dt) > 1.5) {
        ok = -1e9;
        fini(true, 1);
      }
    },
    dessine,
    ferme: () => p.e.remove(),
    robot: () => {
      D = V;
    },
  };
}

// ------------------------------------------------------------------ la pente
function pente(l: Lieu, fini: Fini): Epreuve {
  const p = page(l, mot('pente'), fini, bouton('va', 'or', `<strong>${mot('penteBatir')}</strong>`, '', 'gros'));
  let deg = 34,
    phase: 'choix' | 'monte' | 'fin' = 'choix',
    k = 0,
    t = 0,
    sort = '',
    fin = 0;
  type Bloc = { x: number; y: number; w: number; h: number; vx: number; vy: number; r: number; vr: number };
  let chute: Bloc[] = [];
  const juge = () => (deg < 47 ? 'penteBas' : deg <= 54.5 ? 'penteOk' : deg <= 60 ? 'penteFend' : 'penteTombe'),
    batit = () => {
      if (phase !== 'choix') return;
      phase = 'monte';
      k = 0;
      sort = juge();
      p.pied.hidden = true;
      son.joue('pierre');
    };
  clic(p, '[data-a=va]', batit);
  const RANGS = 22,
    dessine = () => {
      const { g } = p;
      p.taille();
      const L = Math.min(p.w * 0.84, 460),
        ox = p.w / 2,
        sol = p.h * 0.72,
        haut = (a: number) => (Math.tan((a * Math.PI) / 180) * L) / 2;
      if (phase === 'choix' && p.bas && p.y < sol)
        deg = Math.max(22, Math.min(72, (Math.atan2((sol - p.y - 8) * 2, L) * 180) / Math.PI));
      ciel(p, [
        [0, '#2f86b8'],
        [0.45, '#ffd28a'],
        [0.72, '#f3b066'],
        [0.721, '#e0b06a'],
        [1, '#c48a4a'],
      ]);
      g.fillStyle = 'rgba(255,244,200,.95)';
      g.beginPath();
      g.arc(p.w * 0.8, p.h * 0.24, 34, 0, 7);
      g.fill();
      terrain(p, 'f_sable', sol);
      const lueur = g.createLinearGradient(0, sol, 0, sol + 26);
      lueur.addColorStop(0, 'rgba(255,214,150,.75)');
      lueur.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = lueur;
      g.fillRect(0, sol, p.w, 26);
      // au loin, les essais du père : la rhomboïdale et la rouge
      g.fillStyle = 'rgba(190,110,80,.5)';
      g.beginPath();
      g.moveTo(-10, sol);
      g.lineTo(26, sol - 40);
      g.lineTo(52, sol - 58);
      g.lineTo(78, sol - 40);
      g.lineTo(112, sol);
      g.moveTo(p.w - 120, sol);
      g.lineTo(p.w - 62, sol - 50);
      g.lineTo(p.w - 4, sol);
      g.fill();
      const H = haut(deg),
        hb = Math.min(124, p.h * 0.125),
        fete = phase === 'fin' && sort === 'penteOk';
      // l'équipe attend devant, ou saute de joie
      const devant = () => {
        debout(p, 'palmier1', p.w * 0.1, sol + hb * 0.7, hb * 2);
        debout(p, 'papyrus1', p.w * 0.93, sol + hb * 0.75, hb * 0.9);
        for (let i = 0; i < 3; i++)
          debout(
            p,
            's_joie',
            p.w * (0.32 + i * 0.19),
            sol + hb * (0.98 + (i % 2) * 0.12),
            hb,
            fete ? t * 11 + i * 3 : 0,
          );
      };
      if (phase === 'choix') {
        g.setLineDash([12, 9]);
        g.lineWidth = 5;
        g.strokeStyle = '#fff';
        g.fillStyle = 'rgba(255,255,255,.2)';
        g.beginPath();
        g.moveTo(ox - L / 2, sol);
        g.lineTo(ox, sol - H);
        g.lineTo(ox + L / 2, sol);
        g.closePath();
        g.fill();
        g.stroke();
        g.setLineDash([]);
        // l'angle, au pied
        g.fillStyle = 'rgba(255,210,63,.85)';
        g.beginPath();
        g.moveTo(ox - L / 2, sol);
        g.arc(ox - L / 2, sol, 52, 0, (-deg * Math.PI) / 180, true);
        g.fill();
        g.font = '30px Titre';
        g.textAlign = 'center';
        g.lineJoin = 'round';
        g.strokeStyle = PRUNE;
        g.lineWidth = 7;
        g.strokeText(`${Math.round(deg)}°`, ox - L / 2 + 84, sol - 14);
        g.fillStyle = '#fff';
        g.fillText(`${Math.round(deg)}°`, ox - L / 2 + 84, sol - 14);
        const s = 1 + 0.06 * Math.sin(t * 5);
        g.fillStyle = PRUNE;
        g.beginPath();
        g.arc(ox, sol - H, 25 * s, 0, 7);
        g.fill();
        g.fillStyle = '#ffd23f';
        g.beginPath();
        g.arc(ox, sol - H, 20 * s, 0, 7);
        g.fill();
        g.strokeStyle = PRUNE;
        g.lineWidth = 4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(ox - 6, sol - H - 4);
        g.lineTo(ox, sol - H - 11);
        g.lineTo(ox + 6, sol - H - 4);
        g.moveTo(ox - 6, sol - H + 4);
        g.lineTo(ox, sol - H + 11);
        g.lineTo(ox + 6, sol - H + 4);
        g.stroke();
        devant();
        return;
      }
      const n = Math.min(RANGS, Math.floor(k * RANGS)),
        rh = H / RANGS,
        tremble = sort === 'penteFend' && n >= RANGS * 0.7 ? Math.sin(t * 60) * 2 : 0;
      const bloc = (x: number, y: number, w: number, h: number, i: number, j: number) => {
        g.fillStyle = ['#f6e2b4', '#ecd29c', '#fdf0cf'][(i * 7 + j * 3) % 3]!;
        g.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6);
        g.fillStyle = 'rgba(130,70,40,.28)';
        g.fillRect(x + 0.8, y + h - 3, w - 1.6, 2.2);
      };
      if (!chute.length)
        for (let i = 0; i < n; i++) {
          const w = L * (1 - i / RANGS),
            y = sol - (i + 1) * rh,
            nb = Math.max(1, Math.round(w / 26));
          for (let j = 0; j < nb; j++) bloc(ox - w / 2 + (j * w) / nb + tremble * (i / RANGS), y, w / nb, rh, i, j);
        }
      else
        for (const b of chute) {
          g.save();
          g.translate(b.x, b.y);
          g.rotate(b.r);
          bloc(-b.w / 2, -b.h / 2, b.w, b.h, (b.w * 3) | 0, (b.h * 5) | 0);
          g.restore();
        }
      if (sort === 'penteFend' && n >= RANGS * 0.7 && !chute.length) {
        g.strokeStyle = '#7a2f20';
        g.lineWidth = 4;
        for (const [x0, s] of [
          [-0.12, 1],
          [0.16, -1],
          [0.02, 1],
        ] as const) {
          g.beginPath();
          for (let q = 0; q < 8; q++) g.lineTo(ox + x0 * L + (q % 2 ? 12 : -8) * s, sol - q * rh * 1.9);
          g.stroke();
        }
      }
      if (phase === 'fin' && sort === 'penteOk') {
        g.fillStyle = 'rgba(255,246,190,.9)';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 6.28 + t * 0.6;
          g.save();
          g.translate(ox, sol - H);
          g.rotate(a);
          g.fillRect(20, -3, 60 + 20 * Math.sin(t * 6 + i), 6);
          g.restore();
        }
      }
      devant();
    };
  return {
    plein: true,
    avance(dt) {
      t += dt;
      if (phase === 'monte') {
        const a = Math.floor(k * RANGS);
        k += dt / 1.7;
        if (Math.floor(k * RANGS) !== a && a % 2) son.joue('toc', { v: 0.5 });
        const casse = sort === 'penteTombe' && k > 0.72;
        if (casse) {
          // tout s'en va, rang après rang
          const L = Math.min(p.w * 0.84, 460),
            H = (Math.tan((deg * Math.PI) / 180) * L) / 2,
            sol = p.h * 0.72,
            rh = H / RANGS,
            r = hasard(4);
          chute = [];
          for (let i = 0; i < RANGS * 0.72; i++) {
            const w = L * (1 - i / RANGS),
              nb = Math.max(1, Math.round(w / 26));
            for (let j = 0; j < nb; j++) {
              const x = p.w / 2 - w / 2 + ((j + 0.5) * w) / nb;
              chute.push({
                x,
                y: sol - (i + 0.5) * rh,
                w: w / nb,
                h: rh,
                vx: (x - p.w / 2) * (0.6 + r()) + (r() - 0.5) * 90,
                vy: -r() * 160 - i * 6,
                r: 0,
                vr: (r() - 0.5) * 7,
              });
            }
          }
          phase = 'fin';
          son.joue('casse');
          son.joue('atterrit');
        } else if (k >= 1) {
          k = 1;
          phase = 'fin';
          son.joue(sort === 'penteOk' ? 'gong' : sort === 'penteFend' ? 'casse' : 'pret');
        }
        if (phase === 'fin') {
          fin = 0;
          p.titre(mot(sort as 'penteOk'));
        }
      } else if (phase === 'fin') {
        fin += dt;
        const sol = p.h * 0.72;
        for (const b of chute) {
          b.vy += 900 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.r += b.vr * dt;
          if (b.y > sol - b.h / 2 + 26) {
            b.y = sol - b.h / 2 + 26;
            b.vy *= -0.25;
            b.vx *= 0.6;
            b.vr *= 0.5;
          }
        }
        if (fin > (sort === 'penteOk' ? 1.7 : 2.3)) {
          if (sort === 'penteOk') {
            fin = -1e9;
            fini(true, Math.round(deg));
          } else {
            phase = 'choix';
            chute = [];
            p.titre(mot('pente'));
            p.pied.hidden = false;
          }
        }
      }
    },
    dessine,
    ferme: () => p.e.remove(),
    robot: () => {
      deg = 52;
      batit();
    },
  };
}

// ------------------------------------------------------------------ le halage
function halage(l: Lieu, fini: Fini): Epreuve {
  const p = page(l, mot('halage'), fini);
  let eau = 0.25,
    x = 0,
    v = 0,
    souffle = 1,
    t = 0,
    fin = 0,
    robot = false;
  const LONG = 100,
    traces: { x: number; m: number }[] = [],
    gouttes: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  const zone = () => (eau < 0.36 ? 'sec' : eau > 0.7 ? 'boue' : 'bon');
  const dessine = () => {
    const { g } = p;
    p.taille();
    const sol = p.h * 0.66,
      e = Math.min(1.25, p.w / 400),
      cx = p.w * 0.3,
      dec = x * 62;
    ciel(p, [
      [0, '#2f93c4'],
      [0.5, '#ffe1a0'],
      [0.62, '#f2bd74'],
      [1, '#d59b55'],
    ]);
    // la pyramide grandit à l'horizon à mesure qu'on avance
    const py = img('pyr3'),
      k = 0.75 + (x / LONG) * 0.75;
    if (py.width)
      g.drawImage(py, p.w * 0.52 - (py.width * k) / 2 + 40, sol - py.height * k + 4, py.width * k, py.height * k);
    g.fillStyle = '#e4b36c';
    g.fillRect(0, sol, p.w, p.h - sol);
    g.fillStyle = 'rgba(150,90,40,.22)';
    for (let i = -1; i < 14; i++) {
      const X = ((((i * 97 - dec) % (p.w + 200)) + p.w + 200) % (p.w + 200)) - 100;
      g.beginPath();
      g.ellipse(X, sol + 62 + ((i * 37) % 90), 26, 4, 0, 0, 7);
      g.fill();
    }
    // la piste : sèche, humide ou boueuse devant les patins
    for (const q of traces) {
      const X = cx + q.x * 62 - dec;
      if (X < -40 || X > p.w + 40) continue;
      g.fillStyle = q.m > 0.7 ? 'rgba(84,48,34,.85)' : `rgba(150,92,52,${Math.min(0.75, q.m * 1.1)})`;
      g.fillRect(X - 6, sol + 4, 13, 24);
    }
    const S = 118 * e,
      Y = sol + 22;
    // le bloc sur son traîneau
    g.fillStyle = 'rgba(60,20,50,.28)';
    g.beginPath();
    g.ellipse(cx, Y + 6, S * 0.74, 12, 0, 0, 7);
    g.fill();
    if (zone() === 'sec' && v > 0.2) {
      g.fillStyle = '#efc684';
      g.beginPath();
      g.ellipse(cx + S * 0.66, Y - 3, 26, 15 + 3 * Math.sin(t * 20), 0, 0, 7);
      g.fill();
    }
    g.fillStyle = PRUNE;
    g.beginPath();
    g.roundRect(cx - S * 0.52, Y - S * 0.86, S * 1.02, S * 0.76, 9);
    g.fill();
    g.fillStyle = '#fbedcb';
    g.beginPath();
    g.roundRect(cx - S * 0.49, Y - S * 0.83, S * 0.96, S * 0.7, 7);
    g.fill();
    g.fillStyle = 'rgba(190,130,70,.35)';
    g.fillRect(cx - S * 0.49, Y - S * 0.32, S * 0.96, S * 0.19);
    g.strokeStyle = '#c08a4a';
    g.lineWidth = 7;
    for (const q of [-0.24, 0.2]) {
      g.beginPath();
      g.moveTo(cx + S * q, Y - S * 0.85);
      g.lineTo(cx + S * q, Y - S * 0.12);
      g.stroke();
    }
    g.lineCap = 'round';
    g.strokeStyle = PRUNE;
    g.lineWidth = 17;
    const patin = () => {
      g.beginPath();
      g.moveTo(cx - S * 0.62, Y - 5);
      g.lineTo(cx + S * 0.56, Y - 5);
      g.quadraticCurveTo(cx + S * 0.72, Y - 7, cx + S * 0.74, Y - 24);
      g.stroke();
    };
    patin();
    g.strokeStyle = '#9b5a33';
    g.lineWidth = 11;
    patin();
    // celui qui verse, debout à l'avant du traîneau
    const verseur = img('s_paysan'),
      fw = verseur.width / 8;
    if (fw) {
      const h = 118 * e;
      g.drawImage(
        verseur,
        fw * (p.bas || robot ? 2 : 0),
        0,
        fw,
        verseur.height,
        cx + S * 0.32 - (h * fw) / verseur.height / 2,
        Y - h - 18,
        (h * fw) / verseur.height,
        h,
      );
    }
    const ja = img('r_pot');
    if (ja.width) {
      const verse = p.bas || robot,
        h = 40 * e;
      g.save();
      g.translate(cx + S * 0.47, Y - S * 0.52 - 40 * e);
      g.rotate(verse ? 1.75 : 0.25);
      g.drawImage(ja, -h / 2, -h / 2, h, h);
      g.restore();
    }
    g.fillStyle = '#7fd9ff';
    for (const q of gouttes) {
      g.beginPath();
      g.ellipse(q.x, q.y, 4, 8, Math.atan2(q.vy, q.vx) - 1.57, 0, 7);
      g.fill();
    }
    // l'équipe tire sur la corde
    const eq = img('s_tire'),
      ew = eq.width / 8,
      bx = cx + S * 0.74;
    g.strokeStyle = '#7a4a26';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(bx, Y - 22);
    g.lineTo(p.w + 20, Y - 46);
    g.stroke();
    if (ew)
      for (let i = 0; i < 5; i++) {
        const h = 112 * e,
          X = bx + 66 + i * 58 * e,
          f = Math.floor(x * 9 + i * 3) % 8;
        g.drawImage(eq, ew * f, 0, ew, eq.height, X - (h * ew) / eq.height / 2, Y - h + 6, (h * ew) / eq.height, h);
        if (souffle < 0.45) {
          g.fillStyle = '#9fe4ff';
          g.beginPath();
          g.arc(X + 14 * Math.sin(t * 9 + i), Y - h - 4 - ((t * 60 + i * 17) % 22), 4, 0, 7);
          g.fill();
        }
      }
    // l'humidité du sable : un seul curseur, trois couleurs
    const by = Math.min(p.h * 0.8, p.h - 130),
      bw = p.w - 64;
    g.fillStyle = PRUNE;
    g.beginPath();
    g.roundRect(26, by - 6, bw + 12, 42, 16);
    g.fill();
    for (const [a, b, c] of [
      [0, 0.36, '#f0cf8d'],
      [0.36, 0.7, '#4fce5d'],
      [0.7, 1, '#6d4030'],
    ] as const) {
      g.fillStyle = c;
      g.fillRect(32 + bw * a, by, bw * (b - a), 30);
    }
    const X = 32 + bw * Math.min(1, eau);
    g.fillStyle = PRUNE;
    g.beginPath();
    g.moveTo(X, by + 34);
    g.lineTo(X - 15, by + 56);
    g.lineTo(X + 15, by + 56);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(X, by + 39);
    g.lineTo(X - 9, by + 53);
    g.lineTo(X + 9, by + 53);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(X, by - 3);
    g.lineTo(X, by + 33);
    g.stroke();
    // le chemin parcouru, et les forces qui restent
    for (const [k2, c, yy] of [
      [x / LONG, '#ffd23f', p.h * 0.8 + 74],
      [souffle, souffle < 0.35 ? '#ff5a4e' : '#5fd0ff', p.h * 0.8 + 100],
    ] as const) {
      g.fillStyle = PRUNE;
      g.beginPath();
      g.roundRect(28, yy - 3, bw + 8, 20, 10);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(32, yy + 1, Math.max(10, bw * Math.max(0, k2)), 12, 6);
      g.fill();
    }
  };
  return {
    plein: true,
    avance(dt) {
      t += dt;
      if (fin) {
        if ((fin += dt) > 1.2) {
          if (x >= LONG) {
            fin = -1e9;
            fini(true, 1);
          } else {
            fin = 0;
            x = 0;
            v = 0;
            souffle = 1;
            eau = 0.25;
            traces.length = 0;
            p.titre(mot('halage'));
          }
        }
        return;
      }
      const verse = robot ? eau < 0.5 : p.bas;
      eau = Math.min(1, Math.max(0, eau + (verse ? 0.62 : -0.34) * dt));
      if (verse && Math.random() < dt * 40) {
        const S = 118 * Math.min(1.25, p.w / 400),
          cx = p.w * 0.3;
        gouttes.push({ x: cx + S * 0.5, y: p.h * 0.66 - 62, vx: 60 + Math.random() * 70, vy: 20, t: 0 });
        son.joue('jet', { v: 0.15 });
      }
      for (let i = gouttes.length - 1; i >= 0; i--) {
        const q = gouttes[i]!;
        q.vy += 700 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        if ((q.t += dt) > 0.5 || q.y > p.h * 0.66 + 20) gouttes.splice(i, 1);
      }
      const z = zone(),
        veut = z === 'bon' ? 11 : z === 'sec' ? 3.2 : 2.2;
      v += (veut - v) * Math.min(1, dt * 3);
      const a = Math.floor(x);
      x += v * dt;
      souffle -= dt * (z === 'bon' ? 0.035 : 0.105);
      if (Math.floor(x) !== a) {
        traces.push({ x: x + 1.5, m: eau });
        if (traces.length > 140) traces.shift();
        if (a % 4 === 0) son.joue('toc', { v: 0.25 });
      }
      if (x >= LONG) {
        fin = 0.001;
        son.joue('reveil');
      } else if (souffle <= 0) {
        fin = 0.001;
        p.titre(mot('halageNon'));
        son.joue('non');
      }
    },
    dessine,
    ferme: () => p.e.remove(),
    eau: () => eau,
    robot: () => {
      robot = true;
    },
  };
}

// ------------------------------------------------------------------ compter
/** Les quatre signes, dessinés d'après leur forme : le trait, l'anse, la corde enroulée, le lotus. */
const SIGNES: Record<number, string> = {
  1: '<path d="M24 5v38" stroke-width="8"/>',
  10: '<path d="M9 43V24a15 15 0 0 1 30 0v19" stroke-width="8"/>',
  100: '<path d="M38 43C44 20 36 6 23 7 11 8 8 20 15 26c6 5 14 1 13-5-1-5-7-5-8-1" stroke-width="7"/>',
  1000: '<path d="M24 45V25M24 25C14 24 9 15 10 6c6 2 9 5 14 12 5-7 8-10 14-12 1 9-4 18-14 19zM24 18V4M14 45h20" stroke-width="5.500"/>',
};
const signe = (n: number) =>
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${SIGNES[n]}</svg>`;
function compte(l: Lieu, fini: Fini): Epreuve {
  const r = hasard(l.c.an + 11),
    buts = [
      20 + ((r() * 4) | 0) * 10 + 2 + ((r() * 4) | 0),
      100 + ((r() * 3) | 0) * 100 + 10 + ((r() * 4) | 0) * 10 + 1 + ((r() * 3) | 0),
      1000 + ((r() * 2) | 0) * 1000 + 200 + ((r() * 2) | 0) * 100 + ((r() * 3) | 0) * 10 + 3,
    ],
    p = page(l, '', fini, '<div class="signes"></div>', false);
  p.e.classList.add('compte');
  p.e.querySelector('.scene')!.innerHTML =
    '<div class="tete"><i class="scribe"></i><div class="tas"></div></div><div class="feuillet"></div><div class="pas"></div>';
  let i = 0,
    ecrits: number[] = [],
    attend = false;
  const total = () => ecrits.reduce((a, b) => a + b, 0),
    maj = () => {
      const b = buts[i]!,
        v = total();
      p.titre(mot('compte', b.toLocaleString(document.documentElement.lang)));
      p.e.querySelector('.tas')!.innerHTML =
        `<img src="jeu/v/r_ble.webp" alt=""><b>${b.toLocaleString(document.documentElement.lang)}</b>`;
      p.e.querySelector('.feuillet')!.innerHTML =
        [1000, 100, 10, 1]
          .map((n) => {
            const q = ecrits.filter((x) => x === n).length;
            return q ? `<button data-v="${n}">${signe(n).repeat(q)}</button>` : '';
          })
          .join('') +
        `<em class="${v > b ? 'trop' : v === b ? 'juste' : ''}">${v ? v.toLocaleString(document.documentElement.lang) : ''}</em>`;
      p.e.querySelector('.pas')!.innerHTML = buts
        .map((_, j) => `<i class="${j < i ? 'fait' : j === i ? 'ici' : ''}"></i>`)
        .join('');
      if (v === b && !attend) {
        attend = true;
        son.joue('etoile' + Math.min(2, i));
        setTimeout(() => {
          attend = false;
          i++;
          ecrits = [];
          if (i >= buts.length) fini(true, 1);
          else maj();
        }, 1100);
      } else if (v > b) son.joue('non');
    };
  p.e.querySelector('.signes')!.innerHTML = [1, 10, 100, 1000]
    .map((n) => bouton('s', 'creme', signe(n), String(n), 'signe'))
    .join('');
  carreaux(p.e);
  clic(p, '.signes .c', (v) => {
    if (attend || ecrits.length > 34) return;
    ecrits.push(+v);
    son.joue('marteau', { v: 0.4, h: 1.5 });
    maj();
  });
  clic(p, '.feuillet button', (v) => {
    if (attend) return;
    ecrits.splice(ecrits.indexOf(+v), 1);
    son.joue('cran');
    maj();
  });
  maj();
  return {
    plein: true,
    avance() {},
    ferme: () => p.e.remove(),
    robot: () => {
      if (attend) return;
      const m = buts[i]! - total();
      if (m > 0) {
        ecrits.push([1000, 100, 10, 1].find((n) => n <= m)!);
        maj();
      }
    },
  };
}

// ------------------------------------------------------------------ la corde
function corde(l: Lieu, fini: Fini): Epreuve {
  const p = page(l, '', fini),
    r = hasard(l.c.an + 5),
    a = -0.22 + r() * 0.1,
    // un champ de 6 nœuds sur 8 : trois côtés à retrouver
    cotes = [8, 6, 8],
    S = [{ x: -0.36, y: -0.3 }];
  let i = 0,
    bout = { x: S[0]!.x + 0.2, y: S[0]!.y + 0.1 },
    pris = false,
    t = 0,
    fin = 0,
    dernier = 0,
    robot = false;
  const N_ = 0.088,
    dirs = [a, a + Math.PI / 2, a + Math.PI];
  p.titre(mot('corde', cotes[0]!));
  const dessine = () => {
    const { g } = p;
    p.taille();
    const E = Math.min(p.w * 0.94, p.h * 0.62),
      ox = p.w / 2,
      oy = p.h * 0.46,
      X = (q: { x: number }) => ox + q.x * E,
      Y = (q: { y: number }) => oy + q.y * E,
      o = S[S.length - 1]!,
      but = cotes[i] ?? 0;
    ciel(p, [
      [0, '#5b3b29'],
      [1, '#6e4a33'],
    ]);
    // la terre que la crue a noircie, et l'eau qui s'en va
    terrain(p, 'f_boue');
    const hb = Math.min(104, p.h * 0.12);
    debout(p, 'palmier1', p.w * 0.9, p.h * 0.26, hb * 1.7);
    debout(p, 'papyrus1', p.w * 0.1, p.h - 58, hb * 0.95);
    debout(p, 'papyrus1', p.w * 0.88, p.h - 52, hb * 0.8, -1, true);
    g.fillStyle = '#3f9fb0';
    g.beginPath();
    g.moveTo(0, p.h);
    for (let x = 0; x <= p.w; x += 20) g.lineTo(x, p.h - 74 + 9 * Math.sin(x * 0.03 + t));
    g.lineTo(p.w, p.h);
    g.fill();
    g.strokeStyle = 'rgba(214,250,246,.85)';
    g.lineWidth = 4;
    g.beginPath();
    for (let x = 0; x <= p.w; x += 20) g.lineTo(x, p.h - 74 + 9 * Math.sin(x * 0.03 + t));
    g.stroke();
    if (!fin && (p.bas || robot)) {
      if (robot) {
        const d = dirs[i]!,
          L = but * N_;
        bout = { x: o.x + Math.cos(d) * L, y: o.y + Math.sin(d) * L };
      } else {
        if (!pris && Math.hypot(p.x - X(bout), p.y - Y(bout)) < 84) pris = true;
        if (pris)
          bout = {
            x: Math.max(-0.52, Math.min(0.52, (p.x - ox) / E)),
            y: Math.max(-0.62, Math.min(0.72, (p.y - 18 - oy) / E)),
          };
      }
    }
    // la corde reste dans l'alignement : on ne règle que sa longueur
    const d = dirs[i] ?? 0,
      L = Math.max(0.02, (bout.x - o.x) * Math.cos(d) + (bout.y - o.y) * Math.sin(d)),
      n = L / N_,
      juste = Math.abs(n - but) < 0.24,
      b = { x: o.x + Math.cos(d) * L, y: o.y + Math.sin(d) * L };
    if (!fin && juste && ((pris && !p.bas) || robot)) {
      S.push({ x: o.x + Math.cos(d) * but * N_, y: o.y + Math.sin(d) * but * N_ });
      i++;
      son.joue('pierre');
      if (i >= cotes.length) {
        fin = 0.001;
        son.joue('gong');
      } else {
        const m = S[S.length - 1]!,
          e = dirs[i]!;
        bout = { x: m.x + Math.cos(e) * 0.16, y: m.y + Math.sin(e) * 0.16 };
        p.titre(mot('corde', cotes[i]!));
      }
      pris = false;
      return dessine();
    }
    if (!p.bas) pris = false;
    // côtés retrouvés
    g.lineCap = 'round';
    const trait = (u: { x: number; y: number }, v: { x: number; y: number }, c: string, w: number) => {
      g.strokeStyle = PRUNE;
      g.lineWidth = w + 5;
      g.beginPath();
      g.moveTo(X(u), Y(u));
      g.lineTo(X(v), Y(v));
      g.stroke();
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    };
    if (fin) {
      g.fillStyle = `rgba(120,200,70,${Math.min(0.75, fin)})`;
      g.beginPath();
      for (const q of S) g.lineTo(X(q), Y(q));
      g.fill();
      trait(S[3]!, S[0]!, '#e9d3a2', 7);
    }
    for (let j = 1; j < S.length; j++) trait(S[j - 1]!, S[j]!, '#e9d3a2', 7);
    if (!fin) {
      const c = juste ? '#7dff8a' : n > but ? '#ff8a6c' : '#ffd98a';
      trait(o, b, c, 9);
      for (let j = 1; j <= Math.floor(n + 0.02); j++) {
        const q = { x: o.x + Math.cos(d) * j * N_, y: o.y + Math.sin(d) * j * N_ };
        g.fillStyle = PRUNE;
        g.beginPath();
        g.arc(X(q), Y(q), 12, 0, 7);
        g.fill();
        g.fillStyle = j === but ? '#fff' : c;
        g.beginPath();
        g.arc(X(q), Y(q), 8, 0, 7);
        g.fill();
      }
      const k = Math.floor(n);
      if (k !== dernier) {
        dernier = k;
        if (pris) son.joue('cran', { h: 0.8 + k * 0.06 });
      }
      const s = 1 + 0.07 * Math.sin(t * 5);
      g.fillStyle = 'rgba(255,220,90,.4)';
      g.beginPath();
      g.arc(X(b), Y(b), 34 * s, 0, 7);
      g.fill();
      g.fillStyle = PRUNE;
      g.beginPath();
      g.arc(X(b), Y(b), 19, 0, 7);
      g.fill();
      g.fillStyle = '#ffd23f';
      g.beginPath();
      g.arc(X(b), Y(b), 14, 0, 7);
      g.fill();
      g.font = '54px Titre';
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.lineWidth = 11;
      g.strokeStyle = PRUNE;
      // le compte des nœuds reste en haut, loin du doigt qui cache la corde
      const T_ = `${Math.floor(n + 0.24)}/${but}`,
        tx = p.w / 2,
        ty = Math.max(150, p.h * 0.18);
      g.strokeText(T_, tx, ty);
      g.fillStyle = c;
      g.fillText(T_, tx, ty);
    }
    const sc = img('s_scribe'),
      sw = sc.width / 8;
    if (sw) {
      const h = 104,
        m = S[S.length - 1]!,
        X0 = fin ? p.w / 2 : Math.max(44, X(m) - 46);
      g.drawImage(
        sc,
        fin ? sw * (Math.floor(t * 11) % 8) : 0,
        0,
        sw,
        sc.height,
        X0 - (h * sw) / sc.height / 2,
        (fin ? oy + 40 : Y(m)) - h + 18,
        (h * sw) / sc.height,
        h,
      );
    }
    if (!fin) debout(p, 's_joie', Math.min(p.w - 26, X(b) + 40), Y(b) + 22, hb, pris ? 0 : t * 8);
    // les bornes
    for (const q of S) {
      g.fillStyle = PRUNE;
      g.beginPath();
      g.roundRect(X(q) - 17, Y(q) - 40, 34, 50, [14, 14, 5, 5]);
      g.fill();
      g.fillStyle = '#f3e0b4';
      g.beginPath();
      g.roundRect(X(q) - 13, Y(q) - 36, 26, 42, [11, 11, 3, 3]);
      g.fill();
      g.fillStyle = '#c8442f';
      g.fillRect(X(q) - 13, Y(q) - 12, 26, 6);
    }
  };
  return {
    plein: true,
    avance(dt) {
      t += dt;
      if (fin && (fin += dt) > 1.7) {
        fin = -1e9;
        fini(true, 1);
      }
    },
    dessine,
    ferme: () => p.e.remove(),
    robot: () => {
      robot = true;
    },
  };
}

// ------------------------------------------------------------------ la barge de Merer
function merer(l: Lieu, fini: Fini): Epreuve {
  const p = page(l, mot('merer'), fini);
  let y = 0,
    x = 0,
    vx = 0,
    t = 0,
    chocs = 0,
    dur = 0,
    fin = 0,
    robot = false;
  const LONG = 42,
    r = hasard(21),
    // un passage qui serpente ; il se resserre peu à peu
    centre = (s: number) => 0.4 * Math.sin(s * 0.33) + 0.17 * Math.sin(s * 0.71 + 1),
    large = (s: number) => 0.62 - Math.min(0.2, s * 0.005),
    betes = Array.from({ length: 4 }, (_, i) => ({ s: 12 + i * 7.5 + r() * 2, k: r() < 0.5 ? -1 : 1, t: r() * 6 }));
  const dessine = () => {
    const { g } = p;
    p.taille();
    const E = p.h / 7.4,
      bas = p.h * 0.78,
      Xd = (u: number) => p.w / 2 + u * p.w * 0.46,
      Yd = (s: number) => bas - (s - y) * E;
    g.fillStyle = '#1f86a8';
    g.fillRect(0, 0, p.w, p.h);
    g.strokeStyle = 'rgba(255,255,255,.2)';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const Y = (((i * 83 + y * E) % (p.h + 60)) + p.h + 60) % (p.h + 60),
        X = (i * 137) % p.w;
      g.beginPath();
      g.moveTo(X, Y);
      g.quadraticCurveTo(X + 14, Y - 8, X + 30, Y);
      g.stroke();
    }
    // les bancs de sable
    for (const cote of [-1, 1]) {
      for (const [d, c] of [
        [0.1, 'rgba(150,215,205,.55)'],
        [0.04, '#c9a45f'],
        [0, '#ecc98a'],
      ] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(cote < 0 ? -20 : p.w + 20, p.h + 20);
        for (let q = -1; q <= 8.4; q += 0.2) {
          const s = y + q - 1.6;
          g.lineTo(Xd(centre(s) + cote * (large(s) - d * 1.4 + 0.03 * Math.sin(s * 5.1 + cote))), Yd(s));
        }
        g.lineTo(cote < 0 ? -20 : p.w + 20, -40);
        g.closePath();
        g.fill();
      }
    }
    const bords = [
      img('palmier1'),
      img('papyrus1'),
      img('acacia'),
      img('papyrus1'),
      img('maison1'),
      img('papyrus1'),
      img('palmier1'),
      img('rocher1'),
    ];
    for (let i = 56; i >= 0; i--) {
      const s = i * 0.92 - 1.4,
        cote = i % 2 ? 1 : -1,
        im = bords[(i * 5) % 8]!,
        pres = im === bords[1],
        X = Xd(centre(s) + cote * (large(s) + (pres ? 0.015 : 0.24 + ((i * 7) % 5) * 0.045))),
        Y = Yd(s);
      if (Y < -190 || Y > p.h + 190 || !im.width) continue;
      const k = pres ? 0.42 : 0.66;
      g.drawImage(im, X - (im.width * k) / 2, Y - im.height * k * 0.86, im.width * k, im.height * k);
    }
    const hi = img('hippo1');
    for (const b of betes) {
      const X = Xd(centre(b.s) + b.k * (large(b.s) - 0.2 + 0.03 * Math.sin(t * 1.3 + b.t))),
        Y = Yd(b.s);
      if (Y < -120 || Y > p.h + 120 || !hi.width) continue;
      const k = 0.62;
      g.save();
      g.translate(X, Y + 3 * Math.sin(t * 2 + b.t));
      g.scale(b.k > 0 ? 1 : -1, 1);
      g.drawImage(hi, (-hi.width * k) / 2, -hi.height * k * 0.6, hi.width * k, hi.height * k);
      g.restore();
    }
    // l'arrivée : le port de Khéops, au pied du plateau
    const ar = img('port1'),
      py = img('pyr7'),
      Ya = Yd(LONG + 1.6);
    if (Ya > -420 && ar.width) {
      if (py.width)
        g.drawImage(py, p.w / 2 - py.width * 0.75, Ya - py.height * 1.5 - 60, py.width * 1.5, py.height * 1.5);
      g.drawImage(ar, p.w / 2 - ar.width * 0.75, Ya - ar.height * 1.0, ar.width * 1.5, ar.height * 1.5);
    }
    // le sillage, puis la barge et son calcaire
    g.fillStyle = 'rgba(255,255,255,.30)';
    g.beginPath();
    g.moveTo(Xd(x) - 14, bas + 40);
    g.lineTo(Xd(x) - 34 - vx * 26, bas + 170);
    g.lineTo(Xd(x) + 34 - vx * 26, bas + 170);
    g.lineTo(Xd(x) + 14, bas + 40);
    g.fill();
    g.save();
    g.translate(Xd(x), bas);
    g.rotate(vx * 0.42);
    const coque = (e: number) => {
      g.beginPath();
      g.moveTo(0, -84 + e);
      g.bezierCurveTo(44 - e, -44, 40 - e, 40, 16 - e * 0.4, 66 - e);
      g.lineTo(-16 + e * 0.4, 66 - e);
      g.bezierCurveTo(-40 + e, 40, -44 + e, -44, 0, -84 + e);
      g.closePath();
    };
    coque(0);
    g.fillStyle = PRUNE;
    g.fill();
    coque(6);
    g.fillStyle = dur > 0 ? '#ff9a7a' : '#c9793e';
    g.fill();
    coque(13);
    g.fillStyle = '#e3a765';
    g.fill();
    for (const [a, b] of [
      [-13, -30],
      [13, -30],
      [-13, 0],
      [13, 0],
      [0, 28],
    ] as const) {
      g.fillStyle = PRUNE;
      g.fillRect(a - 13, b - 13, 26, 26);
      g.fillStyle = '#fdf2d6';
      g.fillRect(a - 10.5, b - 10.5, 21, 21);
      g.fillStyle = 'rgba(190,140,80,.4)';
      g.fillRect(a - 10.5, b + 4, 21, 6.5);
    }
    g.restore();
    // le trajet, sur le bord
    g.fillStyle = PRUNE;
    g.beginPath();
    g.roundRect(p.w - 26, p.h * 0.24, 16, p.h * 0.42, 8);
    g.fill();
    g.fillStyle = '#ffd23f';
    const hp = p.h * 0.42 - 6,
      k = Math.min(1, y / LONG);
    g.beginPath();
    g.roundRect(p.w - 23, p.h * 0.24 + 3 + hp * (1 - k), 10, Math.max(8, hp * k), 5);
    g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = PRUNE;
      g.fillRect(14 + i * 32, p.h - 46, 28, 28);
      g.fillStyle = i < 3 - chocs ? '#fdf2d6' : '#5b3b78';
      g.fillRect(17 + i * 32, p.h - 43, 22, 22);
    }
  };
  return {
    plein: true,
    avance(dt) {
      t += dt;
      if (fin) {
        if ((fin += dt) > 1.3) {
          if (y >= LONG) {
            fin = -1e9;
            fini(true, 1);
          } else {
            fin = 0;
            y = 0;
            x = centre(0);
            vx = 0;
            chocs = 0;
            p.titre(mot('merer'));
          }
        } else if (y >= LONG) y += dt * 0.6;
        return;
      }
      dur = Math.max(0, dur - dt);
      const but = robot ? centre(y + 0.3) : p.bas ? (p.x - p.w / 2) / (p.w * 0.46) : x;
      vx += (Math.max(-1.5, Math.min(1.5, (but - x) * 4.2)) - vx) * Math.min(1, dt * 5);
      x += vx * dt;
      y += dt * (dur > 0 ? 0.7 : 2.15);
      const b = betes.some(
          (q) => Math.abs(q.s - y) < 0.55 && Math.abs(centre(q.s) + q.k * (large(q.s) - 0.2) - x) < 0.19,
        ),
        d = x - centre(y);
      if (Math.abs(d) > large(y) - 0.12 || b) {
        if (b) x += (x > centre(y) + 0 ? -1 : 1) * dt * 1.6;
        else x = centre(y) + Math.sign(d) * (large(y) - 0.13);
        vx *= -0.3;
        if (dur <= 0) {
          dur = 0.9;
          chocs++;
          son.joue('caisse');
          if (chocs >= 3) {
            fin = 0.001;
            p.titre(mot('mererNon'));
            son.joue('non');
          }
        }
      }
      if (y >= LONG) {
        fin = 0.001;
        son.joue('reveil');
      }
    },
    dessine,
    ferme: () => p.e.remove(),
    robot: () => {
      robot = true;
    },
  };
}

export function lance(n: Nom, l: Lieu, fini: Fini): Epreuve {
  let fait = false;
  void doux;
  return { troc, base, pente, halage, compte, corde, merer }[n](l, (ok, v) => {
    // une épreuve ne finit qu'une fois
    if (fait) return;
    fait = true;
    fini(ok, v);
  });
}
