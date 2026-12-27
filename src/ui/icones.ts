/* Les signes de l'interface : pleins, ronds, cernés de prune. Un seul dessin par idée. */
const P = 'fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
const L: Record<string, string> = {
  reglages:
    '<path d="M20.4 5h7.2l1.2 5.200a14.500 14.500 0 0 1 4 2.300l5.100-1.600 3.600 6.200-3.900 3.700a14.500 14.500 0 0 1 0 4.600l3.900 3.700-3.600 6.200-5.100-1.600a14.500 14.500 0 0 1-4 2.300L27.600 41h-7.200l-1.200-5a14.500 14.500 0 0 1-4-2.300l-5.100 1.600-3.600-6.200 3.900-3.700a14.500 14.500 0 0 1 0-4.600l-3.900-3.700 3.600-6.200 5.100 1.600a14.500 14.500 0 0 1 4-2.300zM24 16.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13z" fill-rule="evenodd"/>',
  maison:
    '<path d="M24 6 5 22.500c-1.400 1.300-.5 3.500 1.400 3.500H10v13a3 3 0 0 0 3 3h7V30h8v12h7a3 3 0 0 0 3-3V26h3.600c1.900 0 2.800-2.200 1.400-3.500z"/>',
  refait: `<path d="M38 13.500A17 17 0 1 0 41 25" ${P}/><path d="M41.500 6v12H29.500z"/>`,
  ferme: `<path d="m12 12 24 24M36 12 12 36" ${P} stroke-width="7"/>`,
  retour: `<path d="M29 9 14 24l15 15" ${P} stroke-width="7"/>`,
  suite: `<path d="m19 9 15 15-15 15" ${P} stroke-width="7"/>`,
  etoile:
    '<path d="M24 3.500c1 0 1.900.5 2.300 1.500l4.600 10 10.900 1.200c2.300.3 3.200 3 1.500 4.600l-8.100 7.500 2.200 10.800c.5 2.200-1.900 3.900-3.800 2.800L24 36.500l-9.600 5.400c-1.900 1.100-4.300-.6-3.800-2.800l2.200-10.800-8.100-7.500C3 19.200 3.900 16.500 6.200 16.200L17.100 15l4.600-10c.4-1 1.300-1.500 2.300-1.500z"/>',
  serrure:
    '<path d="M24 4a11 11 0 0 0-11 11v5h-1.500A3.500 3.500 0 0 0 8 23.500v16a3.500 3.500 0 0 0 3.500 3.500h25a3.500 3.500 0 0 0 3.500-3.500v-16a3.500 3.500 0 0 0-3.500-3.500H35v-5A11 11 0 0 0 24 4zm0 6a5 5 0 0 1 5 5v5H19v-5a5 5 0 0 1 5-5zm0 17a3.500 3.500 0 0 1 1.700 6.600V38h-3.400v-4.400A3.500 3.500 0 0 1 24 27z" fill-rule="evenodd"/>',
  vu: `<path d="m9 25 10 11L39 12" ${P} stroke-width="7.500"/>`,
  son: `<path d="M7 18h7l10-9v30l-10-9H7z"/><path d="M31 17a10 10 0 0 1 0 14M36 11a18 18 0 0 1 0 26" ${P} stroke-width="4.500"/>`,
  muet: `<path d="M7 18h7l10-9v30l-10-9H7z"/><path d="m31 18 11 12M42 18 31 30" ${P} stroke-width="4.500"/>`,
  musique:
    '<path d="M18 9.500 39 5v25.500a6.500 6.500 0 1 1-4.500-6.200V14l-12 2.600v18.900a6.500 6.500 0 1 1-4.500-6.200z"/>',
  monde: `<circle cx="24" cy="24" r="17.500" ${P} stroke-width="4.500"/><path d="M6.500 24h35M24 6.500c-11 11-11 24 0 35M24 6.500c11 11 11 24 0 35" ${P} stroke-width="4"/>`,
  partage: `<path d="M24 5v23M16 12l8-8 8 8" ${P}/><path d="M15 20h-4v21h26V20h-4" ${P}/>`,
  menu: `<path d="M9 13h30M9 24h30M9 35h18" ${P} stroke-width="4.500"/>`,
  points: '<circle cx="10" cy="24" r="4.200"/><circle cx="24" cy="24" r="4.200"/><circle cx="38" cy="24" r="4.200"/>',
  plus: `<rect x="7" y="7" width="34" height="34" rx="9" ${P} stroke-width="4.500"/><path d="M24 16v16M16 24h16" ${P}/>`,
  monte:
    '<path d="M24 5 8 22.500c-1.200 1.300-.3 3.500 1.500 3.500H17v14a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V26h7.500c1.800 0 2.700-2.200 1.500-3.500z"/>',
  corbeille: `<path d="M9 13h30M19 12V7h10v5M13 13l2 28h18l2-28" ${P} stroke-width="4.500"/>`,
  info: `<circle cx="24" cy="24" r="18" ${P} stroke-width="4.500"/><path d="M24 22v11" ${P}/><circle cx="24" cy="14.500" r="3.200"/>`,
  // cité
  marteau:
    '<path d="m27 4 15 15-6 6-3-3-4 4L45 41l-5 5-16-15-4 4 3 3-6 6L2 29l6-6 3 3L24 13l-3-3z" transform="translate(1 -1)"/>',
  vague: `<path d="M3 20c6-7 12-7 17 0s11 7 17 0c2.500-3 5-4.500 8-4.500M3 34c6-7 12-7 17 0s11 7 17 0c2.500-3 5-4.500 8-4.500" ${P} stroke-width="6"/>`,
  pousse: `<path d="M24 44V22" ${P}/><path d="M24 26C10 27 5 18 5 8c13-1 19 6 19 18zM24 22c0-11 6-17 19-16 0 9-6 17-19 16z"/>`,
  epi: `<path d="M24 46V20" ${P} stroke-width="4"/><path d="M24 2c4.500 4 4.500 9 0 13-4.500-4-4.500-9 0-13zM22.500 25c-7 .5-10.500-3-11-9.500 7-.5 10.500 3 11 9.500zm3 0c7 .5 10.500-3 11-9.500-7-.5-10.500 3-11 9.500zM22.500 36c-7 .5-10.500-3-11-9.500 7-.5 10.500 3 11 9.500zm3 0c7 .5 10.500-3 11-9.500-7-.5-10.500 3-11 9.500z"/>`,
  livre: `<path d="M9 8h26a5 5 0 0 1 5 5v22a5 5 0 0 0 5 5H15a6 6 0 0 1-6-6z"/><path d="M9 8a5 5 0 0 0-5 5v3h9v-3a4 4 0 0 0-4-5z"/><path d="M17 17h15M17 24h15M17 31h9" stroke="var(--creux,#0006)" stroke-width="3" stroke-linecap="round"/>`,
  bouge: `<path d="M24 4v40M4 24h40M17 11l7-7 7 7M17 37l7 7 7-7M11 17l-7 7 7 7M37 17l7 7-7 7" ${P} stroke-width="5"/>`,
  navire: `<path d="M22 4v26H8z"/><path d="M26 9v21h15z"/><path d="M3 33h42c-2 6-6 10-12 10H15C9 43 5 39 3 33z"/>`,
  pelle: `<path d="M31 5 43 17M37 11 21 27" ${P} stroke-width="5.500"/><path d="m12 20 16 16c-5 6-12 9-22 9 0-10 1-19 6-25z"/>`,
  chevron: `<path d="M30 7 13 24l17 17" ${P} stroke-width="7"/>`,
  telephone: `<rect x="14" y="4" width="20" height="34" rx="4" ${P} stroke-width="4.500"/><path d="M4 30c1 8 7 13 15 13M19 38l5 5-5 5" ${P} stroke-width="4"/>`,
  doigt:
    '<path d="M20 4a4 4 0 0 1 4 4v13l12 2.500c3 .7 5 3.200 4.800 6.200L40 38c-.5 5-4 8-9 8h-5c-4 0-6.500-1.500-8.500-4.500L9 29c-2.500-4 2-7 5-4l2 2.500V8a4 4 0 0 1 4-4z" stroke="#2b1240" stroke-width="2.500"/>',
};
export const ic = (n: string, c = '') =>
  `<svg viewBox="0 0 48 48" class="ic ${c}" fill="currentColor" aria-hidden="true">${L[n] ?? ''}</svg>`;
