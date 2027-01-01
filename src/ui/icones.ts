/* Pictogrammes au trait, dessinés pour le jeu. */
const P = {
  main: '<path d="M8 14.500V4.200a1.800 1.800 0 0 1 3.600 0v7.300a1.700 1.700 0 0 1 3.300.3v.9a1.600 1.600 0 0 1 3.100.4v1.900c0 4.300-2.300 7.200-6 7.200-3 0-4.700-1.300-6.300-4.200l-2-3.700c-.6-1.400 1.200-2.600 2.300-1.400z"/>',
  carte: '<path d="M3 6l6.5-2.5 7 2.5L23 3.5V20l-6.5 2.5-7-2.5L3 22.5z M9.5 3.5V20M16.5 6v16.5"/>',
  savoir: '<path d="M5 9h16l1.5 13h-19zM9 9V6.5a4 4 0 0 1 8 0V9M10 14h6"/>',
  reglages:
    '<path d="M4 7h9M19 7h3M4 13h3M13 13h9M4 19h11M21 19h1"/><circle cx="16" cy="7" r="2.6"/><circle cx="10" cy="13" r="2.6"/><circle cx="18" cy="19" r="2.6"/>',
  retour: '<path d="M16 4 7 13l9 9"/>',
  gens: '<circle cx="13" cy="7.3" r="4.3"/><path d="M4.6 23.500c0-6.200 3.400-9.700 8.400-9.700s8.400 3.500 8.400 9.700z"/>',
  quai: '<path d="M13 3v15M6 12l7 7 7-7M4 23h18"/>',
  houe: '<path d="M5 23 17 5"/><path d="M14.5 3.500c4 .2 7.200 2.600 7.800 7l-6.300-3.200z"/>',
  descend: '<path d="M13 4v17M5.500 13.500 13 21l7.500-7.500"/>',
  stop: '<path d="M8.500 5v16M17.500 5v16"/>',
} as const;
export type Icone = keyof typeof P;
export const icone = (n: Icone, s = 26) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 26 26" aria-hidden="true">${P[n]}</svg>`;
