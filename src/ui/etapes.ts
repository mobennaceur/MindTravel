/** Les gestes pour poser l'icône. Safari a rangé Partager derrière un autre bouton : les trois points sur iOS 26, le menu de la page sur iOS 27. */
export const etapes = (ua: string): ('menu' | 'points' | 'partage' | 'plus')[] => {
  const v = /iPhone/.test(ua) ? +(/Version\/(\d+)/.exec(ua)?.[1] ?? 0) : 0;
  return [...(v >= 27 ? (['menu'] as const) : v === 26 ? (['points'] as const) : []), 'partage', 'plus'];
};
