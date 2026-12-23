/* Physique du jeu, isolée pour être testée. Unités : newton, kilogramme, mètre, radian. */
export const G0 = 9.81,
  BLOCK = 2500,
  SLEDGE = 300,
  LOAD = BLOCK + SLEDGE,
  MAN = 300,
  CREW = 40,
  RAMP_SLOPE = Math.atan(0.085);
/** Coefficient de frottement du traîneau selon la dose d'eau, de 0 (sec) à 10 (boue). Allure et rapport de moitié d'après Fall et al., 2014 : sec 0,55, au mieux 0,30, puis remontée. */
export function mu(w: number) {
  const x = Math.max(0, Math.min(10, w));
  return x <= 5 ? 0.3 + 0.25 * ((5 - x) / 5) ** 1.5 : 0.3 + 0.24 * ((x - 5) / 5) ** 1.6;
}
/** Force de traction nécessaire pour avancer à vitesse constante. */
export const pull = (w: number, slope = 0, mass = LOAD) => mass * G0 * (mu(w) * Math.cos(slope) + Math.sin(slope));
/** Nombre de haleurs, à 300 N chacun : un effort qu'on tient longtemps. */
export const men = (w: number, slope = 0) => Math.ceil(pull(w, slope) / MAN);
export const forces = (w: number, slope: number, mass = LOAD) => {
  const P = mass * G0,
    N = P * Math.cos(slope),
    F = mu(w) * N,
    T = P * Math.sin(slope);
  return { P, N, F, T, pull: F + T };
};

/* Levier : poutre de 3 m, charge au bout, pierre d'appui à d mètres de la charge, une personne à l'autre extrémité. */
export const BEAM = 3,
  STUCK = 5000,
  WEIGHT = 720,
  TRAVEL = 0.95,
  RUT = 0.09;
export const leverForce = (d: number) => (STUCK * d) / (BEAM - d);
export const leverRise = (d: number) => (TRAVEL * d) / (BEAM - d);
export const leverOk = (d: number) => leverForce(d) <= WEIGHT && leverRise(d) >= RUT;

/* Barge : ponton simplifié. Un lot = cinq pierres de 2,5 t. Trois colonnes (bâbord, axe, tribord), trois rangs (arrière, milieu, avant). */
export const LOT = 5 * BLOCK,
  HULL = { L: 26, W: 7, mass: 40000, depth: 1.25, form: 0.75, rho: 1000, gm: 1.2 },
  SAFE = 0.35;
export interface Cargo {
  c: -1 | 0 | 1;
  r: -1 | 0 | 1;
}
/** Enfoncement : l'eau déplacée pèse autant que le bateau chargé. */
export const draft = (n: number) => (HULL.mass + n * LOT) / (HULL.rho * HULL.L * HULL.W * HULL.form);
/** Hauteur de bordé encore hors de l'eau. */
export const freeboard = (n: number) => HULL.depth - draft(n);
/** Gîte et assiette, en degrés : le centre de gravité se déplace vers la charge. */
export function lean(l: Cargo[]) {
  const m = HULL.mass + l.length * LOT,
    tx = l.reduce((s, b) => s + b.c * 1.9 * LOT, 0) / m,
    tz = l.reduce((s, b) => s + b.r * 5.2 * LOT, 0) / m;
  return { heel: (Math.atan(tx / HULL.gm) * 180) / Math.PI, trim: (Math.atan(tz / 34) * 180) / Math.PI };
}
export const loadOk = (l: Cargo[]) =>
  l.length === 6 && Math.abs(lean(l).heel) < 1.5 && Math.abs(lean(l).trim) < 0.8 && freeboard(l.length) >= SAFE;

/* Fleuve : z négatif = nord. Le courant pousse au nord, le vent du nord pousse au sud. */
export const CURRENT = 1.15;
/** Courant à une distance u du milieu (0 = milieu, 1 = rive) : fort au centre, faible près des bords. */
export const currentAt = (u: number) => CURRENT * (1.25 - 0.95 * Math.min(1, Math.abs(u)) ** 2);
/** Vitesse propre du bateau, en m/s. heading : 0 = sud, PI = nord. sail : 0 à 1. */
export function thrust(sail: number, heading: number) {
  const c = Math.cos(heading);
  return c >= 0 ? 0.55 + sail * 3.1 * (0.35 + 0.65 * c) : 0.95 - sail * 2.2 * -c;
}
