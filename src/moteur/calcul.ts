/* Petits calculs partagés. */
export const TAU = Math.PI * 2;
export const borne = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mele = (a: number, b: number, t: number) => a + (b - a) * t;
/** Rapproche a de b, quelle que soit la durée de l'image. */
export const suit = (a: number, b: number, vite: number, dt: number) => b + (a - b) * Math.exp(-vite * dt);
/** Le même angle, entre -π et π. */
export const tourne = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export const suitAngle = (a: number, b: number, vite: number, dt: number) =>
  a + tourne(b - a) * (1 - Math.exp(-vite * dt));
export const lisse = (t: number) => ((t = borne(t, 0, 1)), t * t * (3 - 2 * t));
export const sortie = (t: number) => 1 - (1 - borne(t, 0, 1)) ** 3;
export const rebond = (t: number) => {
  t = borne(t, 0, 1);
  const c = 1.9;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
/** Hasard qui se répète : la même graine donne la même suite. */
export function hasard(graine: number) {
  let a = (graine * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const entre = (a: number, b: number) => a + Math.random() * (b - a);
