/* Le plan des rues, et ce qu'on peut atteindre à pied. */
export interface Ville {
  noeuds: number[][];
  rues: number[][];
  /** Maisons : numéro de rue, et place le long de la rue. */ maisons: number[][];
  portee: number;
  fontaines: number;
  solutions: number[][];
}
/** Distances de carrefour à carrefour, à pied. */
export function distances(v: Ville) {
  const L = v.rues.map(([a, b]) =>
    Math.hypot(v.noeuds[a!]![0]! - v.noeuds[b!]![0]!, v.noeuds[a!]![1]! - v.noeuds[b!]![1]!),
  );
  return {
    L,
    d: v.noeuds.map((_, s) => {
      const o = v.noeuds.map(() => 1e9);
      o[s] = 0;
      for (let r = 0; r < o.length; r++)
        v.rues.forEach(([a, b], i) => {
          o[b!] = Math.min(o[b!]!, o[a!]! + L[i]!);
          o[a!] = Math.min(o[a!]!, o[b!]! + L[i]!);
        });
      return o;
    }),
  };
}
