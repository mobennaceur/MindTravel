/* Chaque bouton est un carreau d'émail taillé à la main : quatre coins un peu de travers, une tranche épaisse, un reflet.
   Il est dessiné à la taille exacte de l'élément. */
export type Ton = 'or' | 'orange' | 'turq' | 'bleu' | 'rouge' | 'creme' | 'prune' | 'gris' | 'vert';
const TONS: Record<Ton, [string, string, string]> = {
  or: ['#ffe45c', '#ffb81c', '#b45a00'],
  orange: ['#ffb347', '#ff7a14', '#a83200'],
  turq: ['#4fe8d4', '#12b3a6', '#04666a'],
  bleu: ['#6fb2ff', '#2f6fe8', '#152f8f'],
  rouge: ['#ff8a7a', '#e23b3b', '#7d0f2c'],
  creme: ['#fffaf0', '#ffe3b3', '#b07a45'],
  prune: ['#7a55b8', '#472a86', '#1f0f49'],
  gris: ['#b9b3cf', '#8b84a8', '#4b4468'],
  vert: ['#8ff08a', '#33b954', '#0c6638'],
};
const TRAIT = '#24103d';
const h = (n: number) => {
  const s = Math.sin(n * 91.7 + 13.1) * 43758.5;
  return s - Math.floor(s);
};
/** Polygone aux coins ronds. */
function chemin(p: number[][], r: number) {
  let d = '';
  p.forEach((q, i) => {
    const a = p[(i + p.length - 1) % p.length],
      b = p[(i + 1) % p.length],
      la = Math.hypot(a[0] - q[0], a[1] - q[1]),
      lb = Math.hypot(b[0] - q[0], b[1] - q[1]),
      k = Math.min(r, la / 2, lb / 2),
      x0 = q[0] + ((a[0] - q[0]) / la) * k,
      y0 = q[1] + ((a[1] - q[1]) / la) * k,
      x1 = q[0] + ((b[0] - q[0]) / lb) * k,
      y1 = q[1] + ((b[1] - q[1]) / lb) * k;
    d += `${i ? 'L' : 'M'}${x0.toFixed(1)} ${y0.toFixed(1)}Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  });
  return d + 'Z';
}
export function dessineCarreau(w: number, H: number, t: Ton, g: number, bas = false) {
  const [clair, base, fonce] = TONS[t],
    ep = bas ? 2 : Math.min(8, Math.max(4, H * 0.12)),
    haut = bas ? Math.min(8, Math.max(4, H * 0.12)) - 2 : 0,
    j = Math.min(4.5, H * 0.075),
    m = 2,
    c = (i: number) => m + h(g + i) * j,
    p = [
      [c(1), c(2) + haut],
      [w - c(3), c(4) + haut],
      [w - c(5), H - ep - c(6)],
      [c(7), H - ep - c(8)],
    ],
    r = Math.min(17, H * 0.27),
    f = chemin(p, r),
    dos = chemin(
      p.map(([x, y]) => [x, y + ep]),
      r,
    ),
    dedans = chemin(
      p.map(([x, y]) => [x + (x < w / 2 ? 4 : -4), y + (y < H / 2 ? 4 : -4)]),
      Math.max(3, r - 4),
    );
  return `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="${clair}"/><stop offset=".62" stop-color="${base}"/></linearGradient><clipPath id="c"><path d="${f}"/></clipPath></defs><path d="${dos}" fill="${fonce}" stroke="${TRAIT}" stroke-width="3"/><path d="${f}" fill="url(#a)" stroke="${TRAIT}" stroke-width="3"/><g clip-path="url(#c)"><path d="M${-w * 0.1} ${H * 0.52}L${w * 0.34} ${-H * 0.1}L${w * 0.52} ${-H * 0.1}L${w * 0.02} ${H * 0.75}Z" fill="#fff" opacity=".2"/><path d="M${w * 0.58} ${-4}L${w * 0.64} ${-4}L${w * 0.36} ${H}L${w * 0.31} ${H}Z" fill="#fff" opacity=".14"/></g><path d="${dedans}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-dasharray="${(w * 1.15).toFixed(0)} 9999" stroke-dashoffset="${(-w * 0.02).toFixed(0)}"/></svg>`,
  )}")`;
}
const vus = new WeakMap<Element, string>();
function peint(e: HTMLElement) {
  const w = Math.round(e.offsetWidth),
    H = Math.round(e.offsetHeight);
  if (!w || !H) return;
  const t = (e.dataset.ton ?? 'orange') as Ton,
    k = `${w}|${H}|${t}`;
  if (vus.get(e) === k) return;
  vus.set(e, k);
  const g = (w * 7 + H * 3 + (e.textContent?.length ?? 0)) % 97;
  e.style.setProperty('--face', dessineCarreau(w, H, t, g));
  e.style.setProperty('--presse', dessineCarreau(w, H, t, g, true));
}
const taille = new ResizeObserver((l) => l.forEach((x) => peint(x.target as HTMLElement)));
/** Habille tous les carreaux d'un morceau de page. */
export function carreaux(racine: ParentNode) {
  for (const e of racine.querySelectorAll<HTMLElement>('[data-ton]')) {
    peint(e);
    taille.observe(e);
  }
}
/** Change la couleur d'un carreau. */
export function ton(e: HTMLElement, t: Ton) {
  e.dataset.ton = t;
  peint(e);
}

/** La frise des feuilles : des blocs de couleur séparés de filets, comme au bord des tombes peintes. */
export function frise() {
  const c = document.createElement('canvas'),
    k = 3,
    h = 14,
    l = [22, 13, 13],
    T = ['#1c9d93', '#d8432f', '#2a5fc4', '#f0b429'];
  let w = 0;
  for (let i = 0; i < 12; i++) w += l[i % 3]!;
  c.width = w * k;
  c.height = h * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  g.fillStyle = '#24103d';
  g.fillRect(0, 0, w, h);
  let x = 0;
  for (let i = 0; i < 12; i++) {
    const n = l[i % 3]!;
    g.fillStyle = '#fff0cd';
    g.fillRect(x + 0.7, 1.5, n - 1.4, h - 3.4);
    g.fillStyle = T[(i * 5 + (i >> 2)) % 4]!;
    g.fillRect(x + 1.9, 2.7, n - 3.8, h - 5.8);
    g.fillStyle = 'rgba(255,255,255,.28)';
    g.fillRect(x + 1.9, 2.7, n - 3.8, 1.6);
    x += n;
  }
  document.documentElement.style.setProperty('--frise', `url(${c.toDataURL()})`);
}
