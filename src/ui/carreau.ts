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

/** Le cadre des panneaux : une bordure de mosaïque, comme au bord des niveaux. */
export function cadres() {
  const n = 6,
    N = 7,
    k = 3,
    t = 21,
    c = document.createElement('canvas');
  c.width = c.height = t * n * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  g.fillStyle = '#24103d';
  g.beginPath();
  g.roundRect(0, 0, t * n, t * n, 9);
  g.fill();
  const rangs = ['#fff8e8', '*', '#2f6fe8', '#ffd23f'];
  for (let y = 0; y < t; y++)
    for (let x = 0; x < t; x++) {
      const b = Math.min(x, y, t - 1 - x, t - 1 - y);
      if (b >= rangs.length || (b === 0 && (x === 0 || x === t - 1) && (y === 0 || y === t - 1))) continue;
      let q = rangs[b];
      if (q === '*') q = (x + y) % 3 ? '#2f6fe8' : '#fff8e8';
      g.fillStyle = q;
      const e = 0.55,
        v = h(x * 31 + y * 17);
      g.globalAlpha = 1;
      g.beginPath();
      g.roundRect(x * n + e, y * n + e, n - e * 2, n - e * 2, 1.2);
      g.fill();
      g.globalAlpha = 0.16;
      g.fillStyle = v > 0.5 ? '#fff' : '#1a0b30';
      if (v > 0.72 || v < 0.28) g.fill();
    }
  g.globalAlpha = 1;
  document.documentElement.style.setProperty('--cadre', `url(${c.toDataURL()})`);
  document.documentElement.style.setProperty('--tranche', String(N * n * k));
}
