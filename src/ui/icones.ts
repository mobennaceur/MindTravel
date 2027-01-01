/* Pictogrammes au trait, dessinés pour le jeu. */
const P = {
  jalon: '<path d="M9 23V2.5"/><path d="M9 4c4-1.6 6 2 12 .2-1 2-1.4 3-3.6 5.2C14 11 12.5 8 9 9.6" fill="currentColor"/>',
  main: '<path d="M8 13V6.5a1.7 1.7 0 0 1 3.4 0V12m0-6.8a1.7 1.7 0 0 1 3.4 0V12m0-5.5a1.7 1.7 0 0 1 3.4 0v7.8c0 4.2-2.4 7.2-6 7.2-3 0-4.6-1.3-6.2-4.2l-2-3.8c-.6-1.4 1.2-2.6 2.3-1.4L8 14"/>',
  carte: '<path d="M3 6l6.5-2.5 7 2.5L23 3.5V20l-6.5 2.5-7-2.5L3 22.5z M9.5 3.5V20M16.5 6v16.5"/>',
  savoir: '<path d="M5 9h16l1.5 13h-19zM9 9V6.5a4 4 0 0 1 8 0V9M10 14h6"/>',
  reglages:
    '<path d="M4 7h9M19 7h3M4 13h3M13 13h9M4 19h11M21 19h1"/><circle cx="16" cy="7" r="2.6"/><circle cx="10" cy="13" r="2.6"/><circle cx="18" cy="19" r="2.6"/>',
  retour: '<path d="M16 4 7 13l9 9"/>',
  rembobine: '<path d="M6 5v6h6"/><path d="M6.6 11A8.6 8.6 0 1 1 5 15.500"/>',
  suite: '<path d="M10 4l9 9-9 9"/>',
  gens: '<circle cx="13" cy="7.3" r="4.3"/><path d="M4.6 23.500c0-6.200 3.400-9.700 8.400-9.700s8.400 3.500 8.400 9.700z"/>',
  quai: '<path d="M13 3v15M6 12l7 7 7-7M4 23h18"/>',
  houe: '<path d="M5 23 17 5"/><path d="M14.5 3.500c4 .2 7.200 2.600 7.800 7l-6.300-3.200z"/>',
  descend: '<path d="M13 4v17M5.500 13.500 13 21l7.500-7.500"/>',
  stop: '<path d="M8.500 5v16M17.500 5v16"/>',
  coche: '<path d="M4 14l6 6L22 6"/>',
  lune: '<path d="M20.5 16A9.5 9.5 0 1 1 10.5 3.5 7.6 7.6 0 0 0 20.5 16z"/>',
  son: '<path d="M4 10v6h4l6 5V5l-6 5zM18 9.500a5 5 0 0 1 0 7M20.500 6.500a9 9 0 0 1 0 13"/>',
  muet: '<path d="M4 10v6h4l6 5V5l-6 5zM18.500 10.500l5 5M23.500 10.500l-5 5"/>',
} as const;
export type Icone = keyof typeof P;
export const icone = (n: Icone, s = 26) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 26 26" aria-hidden="true">${P[n]}</svg>`;
