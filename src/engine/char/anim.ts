/* Mouvements : chaque fonction écrit une pose pour un instant donné. Les cycles de marche suivent les courbes articulaires de l'analyse de la marche humaine. */
import { cyclic, noise2, smooth } from '../core/math.ts';
import { Pose } from './rig.ts';

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const wh = cyclic([
    [0, 27],
    [0.12, 21],
    [0.3, 4],
    [0.5, -13],
    [0.6, -8],
    [0.72, 13],
    [0.85, 29],
    [0.94, 30],
  ]),
  wk = cyclic([
    [0, 5],
    [0.14, 18],
    [0.38, 6],
    [0.5, 12],
    [0.6, 34],
    [0.72, 60],
    [0.86, 28],
    [0.95, 5],
  ]),
  wa = cyclic([
    [0, 2],
    [0.08, -6],
    [0.3, 6],
    [0.46, 11],
    [0.6, -17],
    [0.72, -4],
    [0.86, 2],
  ]);
const rh = cyclic([
    [0, 36],
    [0.15, 18],
    [0.34, -14],
    [0.45, -12],
    [0.62, 18],
    [0.8, 48],
    [0.92, 45],
  ]),
  rk = cyclic([
    [0, 22],
    [0.14, 42],
    [0.32, 18],
    [0.42, 30],
    [0.6, 96],
    [0.74, 102],
    [0.9, 38],
  ]),
  ra = cyclic([
    [0, 6],
    [0.15, 20],
    [0.34, -20],
    [0.5, -10],
    [0.75, 0],
  ]);

/** Marche et course mêlées : run va de 0 (pas tranquille) à 1 (course). ph : phase du cycle, 0 = talon gauche au sol. */
export function gait(p: Pose, ph: number, run = 0, amp = 1) {
  const q = ph + 0.5,
    m = (a: number, b: number) => (a + (b - a) * run) * amp,
    s = S(ph * TAU),
    c = C(ph * TAU);
  p.hips(1 + run * 7, -5 * c * (1 + run * 0.4) * amp, 2.2 * S(ph * TAU + 0.6) * amp)
    .spine(2 + run * 7, 9 * c * (1 + run * 0.5) * amp, -1.5 * s * amp)
    .head(-1 - run * 7, -4 * c * amp, 0);
  p.leg(1, m(wh(ph), rh(ph)), m(wk(ph), rk(ph)), m(wa(ph), ra(ph)), 1).leg(
    -1,
    m(wh(q), rh(q)),
    m(wk(q), rk(q)),
    m(wa(q), ra(q)),
    1,
  );
  const f = 20 + run * 22;
  p.arm(1, -c * f * amp + run * 6, 6 + run * 6, 16 + run * 72 - c * 8 * amp, run * 14).arm(
    -1,
    c * f * amp + run * 6,
    6 + run * 6,
    16 + run * 72 + c * 8 * amp,
    run * 14,
  );
  p.free = 0;
  return p;
}
/** Attente : respiration, transfert de poids, petits gestes. k décale chaque personnage. */
export function idle(p: Pose, t: number, k = 0) {
  const b = S(t * 1.55 + k),
    w = noise2(t * 0.11 + k * 7, k),
    h = noise2(t * 0.16 + k * 3, k + 9);
  p.hips(0, 2 * w, 2.4 * w)
    .spine(1 + 0.9 * b, -3 * w, -2.2 * w)
    .head(-1 - 0.8 * b + 5 * noise2(t * 0.13, k + 4), 17 * h, 2 * w);
  p.leg(1, 2 + 3 * w, 3 + 6 * Math.max(0, w), 1, 2 + w, 7)
    .leg(-1, 2 - 3 * w, 3 + 6 * Math.max(0, -w), 1, 2 - w, 7)
    .arm(1, 2 + b, 7 + 0.8 * b, 14 + 3 * h, 6)
    .arm(-1, 1 + b, 7 + 0.8 * b, 17 - 3 * h, 6);
  return p;
}
/** Parole : mains expressives, tête vivante. */
export function talk(p: Pose, t: number, k = 0, e = 1) {
  idle(p, t, k);
  const a = noise2(t * 0.75 + k, 3),
    b = noise2(t * 0.68 + k, 8),
    u = smooth(-0.15, 0.45, a) * e,
    v = smooth(0, 0.55, b) * e,
    q = S(t * 4.2 + k) * 0.5 + S(t * 2.7) * 0.5;
  p.arm(1, 8 + 30 * u, 8 + 12 * u, 22 + 62 * u + 8 * q * u, 18 * u, -12 * u * q)
    .arm(-1, 6 + 34 * v, 8 + 14 * v, 24 + 58 * v + 9 * q * v, 16 * v, 14 * v * q)
    .head(-1 + 3.4 * S(t * 2.3 + k) + 2 * q, 7 * a, 3 * b)
    .spine(2 + 2 * u, 5 * a, 0);
  return p;
}
/** Halage : une épaule en avant, la corde tenue à deux mains, poussée des jambes. eff : effort 0..1 ; slip : pieds qui patinent. */
export function haul(p: Pose, ph: number, eff = 1, slip = 0) {
  const q = ph + 0.5,
    a = 0.72 + 0.1 * slip,
    s = S(ph * TAU),
    c = C(ph * TAU);
  p.hips(16 + 8 * eff, -4 * c, 1.5 * s)
    .spine(12 + 7 * eff + 2 * S(ph * TAU * 2), -16 + 3 * c, 0)
    .head(-20 - 4 * eff, 10, 0);
  p.leg(1, wh(ph) * a + 20 + 5 * eff, wk(ph) * 0.72 + 15 * eff + 6, wa(ph) * 0.7 - 3).leg(
    -1,
    wh(q) * a + 20 + 5 * eff,
    wk(q) * 0.72 + 15 * eff + 6,
    wa(q) * 0.7 - 3,
  );
  p.arm(1, 50 + 3 * s, 2, 96 + 4 * s, 46).arm(-1, -24 - 4 * s, 9, 58, 26);
  return p;
}
/** Halage bloqué : le corps est tendu, rien n'avance. */
export function strain(p: Pose, t: number, k = 0) {
  const j = S(t * 17 + k * 5) * 0.8 + S(t * 11 + k) * 0.8,
    g = 0.5 + 0.5 * S(t * 0.9 + k * 0.6);
  haul(p, 0.08 + 0.012 * S(t * 2 + k), 0.85 + 0.35 * g, 1);
  p.r[3]! += j * 0.006;
  p.r[6]! += j * 0.008;
  return p;
}
/** Poussée, mains à plat devant soi. */
export function push(p: Pose, ph: number, eff = 1) {
  const q = ph + 0.5,
    s = S(ph * TAU);
  p.hips(22 + 10 * eff, 0, s)
    .spine(8 + 4 * eff, 0, 0)
    .head(-26, 0, 0)
    .leg(1, wh(ph) * 0.7 + 26, wk(ph) * 0.7 + 14, wa(ph) * 0.6)
    .leg(-1, wh(q) * 0.7 + 26, wk(q) * 0.7 + 14, wa(q) * 0.6)
    .arm(1, 96, 4, 26 + 3 * s, 10, 50)
    .arm(-1, 96, 4, 26 - 3 * s, 10, 50);
  return p;
}
/** Verse une jarre tenue à deux mains. tilt : 0 droite, 1 versée. */
export function pour(p: Pose, t: number, tilt: number) {
  const b = S(t * 1.6);
  p.hips(8 + 10 * tilt, 0, 0)
    .spine(12 + 12 * tilt + b, 0, 0)
    .head(10 + 8 * tilt, 0, 0)
    .leg(1, 24, 30, 6, 4)
    .leg(-1, 6, 14, 4, 4)
    .arm(1, 48 - 8 * tilt, 4, 62 - 22 * tilt, 34)
    .arm(-1, 54 + 14 * tilt, 6, 70 - 30 * tilt, 28);
  return p;
}
/** Tailleur de pierre : maillet dans la main droite, ciseau dans la gauche. Rend 1 au moment du choc. */
export function chisel(p: Pose, t: number, k = 0) {
  const c = (t * 1.35 + k) % 1,
    up = c < 0.55 ? smooth(0, 0.55, c) : 1 - smooth(0.55, 0.7, c),
    hit = c > 0.68 && c < 0.8 ? 1 : 0;
  p.hips(16, 6, 0)
    .spine(17 - 5 * up, -10 - 8 * up, 0)
    .head(14, 8, 0)
    .leg(1, 26, 26, 2, 5)
    .leg(-1, 4, 16, 4, 5)
    .arm(1, 52, 6, 46, 26, -6)
    .arm(-1, 38 + 34 * up, 14 + 8 * up, 78 + 26 * up - 6 * hit, 12, 10 * up);
  return hit;
}
/** Porte une charge sur la tête, une main levée pour la tenir. */
export function carryHead(p: Pose, ph: number, mv = 1) {
  gait(p, ph, 0, 0.8 * mv);
  p.arm(-1, 158, 16, 46, 8)
    .head(0, 0, 0)
    .spine(0, 2 * C(ph * TAU) * mv, 0);
  return p;
}
/** Porte une jarre sur l'épaule gauche. */
export function carryJar(p: Pose, ph: number, mv = 1) {
  gait(p, ph, 0, 0.82 * mv);
  p.arm(1, 126, 26, 122, 20)
    .spine(2, 3 * C(ph * TAU) * mv, -4)
    .head(0, 6, -7);
  return p;
}
/** Porte un objet plat devant soi, à deux mains. */
export function carryFront(p: Pose, ph: number, mv = 1) {
  gait(p, ph, 0, 0.75 * mv);
  p.arm(1, 26, 6, 72, 20).arm(-1, 26, 6, 72, 20).spine(-4, 0, 0);
  return p;
}
/** Scribe assis en tailleur, qui écrit sur ses genoux. */
export function scribe(p: Pose, t: number, k = 0) {
  const w = S(t * 5.3 + k) * 2.2 + S(t * 8.1) * 1.6,
    r = smooth(0.35, 0.6, noise2(t * 0.12 + k, 5));
  p.hips(0, 0, 0)
    .spine(14 - 7 * r + 0.8 * S(t * 1.5), 0, 0)
    .head(24 - 27 * r, 12 * r, 0)
    .leg(1, 86, 118, 0, 46, 38)
    .leg(-1, 86, 118, 0, 46, 38)
    .arm(1, 30, 12, 66, 38)
    .arm(-1, 34 + w * 0.5, 10, 74 + w, 30, w * 2);
  p.free = 1;
  p.y = -0.83;
  return p;
}
/** À genoux, va-et-vient : pétrir ou moudre sur une meule. */
export function knead(p: Pose, t: number, k = 0) {
  const c = S(t * 3.1 + k),
    f = 0.5 + 0.5 * c;
  p.hips(20 + 14 * f, 0, 0)
    .spine(12 + 10 * f, 0, 0)
    .head(2 - 6 * f, 0, 0)
    .leg(1, 62 + 20 - 14 * f, 142 - 6 * f, -30, 7)
    .leg(-1, 62 + 20 - 14 * f, 142 - 6 * f, -30, 7)
    .arm(1, 62 + 14 * f, 4, 40 - 24 * f, 12)
    .arm(-1, 62 + 14 * f, 4, 40 - 24 * f, 12);
  p.free = 1;
  p.y = -0.45 - 0.03 * f;
  p.z = 0.06 * f;
  return p;
}
/** Accroupi, un genou levé : marchand derrière sa natte. */
export function squat(p: Pose, t: number, k = 0) {
  const h = noise2(t * 0.2 + k, 2),
    g = smooth(0.2, 0.7, noise2(t * 0.35 + k, 7));
  p.hips(8, 0, 0)
    .spine(14 + S(t * 1.5 + k), 6 * h, 0)
    .head(-14, 26 * h, 0)
    .leg(1, 104, 132, 14, 12, 8)
    .leg(-1, 62, 148, -16, 30, 20)
    .arm(1, 46 + 18 * g, 8, 42 - 12 * g, 10)
    .arm(-1, 40 + 34 * g, 12, 62 - 36 * g, 4);
  p.free = 1;
  p.y = -0.6;
  return p;
}
/** Appuie de tout son poids sur un levier. d : 0 en haut, 1 en bas. */
export function press(p: Pose, d: number, j = 0) {
  p.hips(14 + 26 * d, 0, j)
    .spine(8 + 16 * d, 0, 0)
    .head(-8 - 12 * d, 0, 0)
    .leg(1, 22 + 20 * d, 26 + 30 * d, 6, 5)
    .leg(-1, 2 + 18 * d, 14 + 30 * d, 6, 5)
    .arm(1, 92 - 34 * d, 4, 40 - 26 * d, 12)
    .arm(-1, 92 - 34 * d, 4, 40 - 26 * d, 12);
  return p;
}
/** Rame, assis. */
export function row(p: Pose, ph: number) {
  const c = C(ph * TAU),
    f = 0.5 - 0.5 * c,
    u = 0.5 + 0.5 * S(ph * TAU);
  p.hips(-6 + 22 * f, 0, 0)
    .spine(-4 + 20 * f, 8, 0)
    .head(-6 * f, 0, 0)
    .leg(1, 92, 78, 6, 8)
    .leg(-1, 92, 78, 6, 8)
    .arm(1, 40 + 44 * f + 8 * u, 6, 66 - 48 * f, 14)
    .arm(-1, 40 + 44 * f + 8 * u, 6, 66 - 48 * f, 14);
  p.free = 1;
  p.y = -0.5;
  return p;
}
/** Barreur debout, mains sur la barre. a : angle de barre. */
export function steer(p: Pose, t: number, a = 0) {
  idle(p, t, 2);
  p.arm(1, 52 + 10 * a, 14, 58, 12)
    .arm(-1, 46 - 12 * a, 16, 64, 12)
    .spine(4, 14 * a, -3 * a)
    .leg(1, 12, 14, 2, 9)
    .leg(-1, -4, 12, 2, 9);
  return p;
}
/** Bras levé pour appeler. */
export function wave(p: Pose, t: number, k = 0) {
  idle(p, t, k);
  p.arm(-1, 148, 24, 26 + 16 * S(t * 6.5), 0, 10 * S(t * 6.5)).head(-8, 0, 3);
  return p;
}
/** Assis contre un mur, endormi. */
export function sleep(p: Pose, t: number) {
  const b = S(t * 1.1);
  p.hips(-16, 0, 0)
    .spine(16 + 1.6 * b, 0, 5)
    .head(34 + 2 * b, 12, 14)
    .leg(1, 98, 96, -6, 6)
    .leg(-1, 84, 60, -10, 9)
    .arm(1, 38, 6, 50, 30)
    .arm(-1, 24, 10, 34, 22);
  p.free = 1;
  p.y = -0.86;
  return p;
}
/** Examine un objet tenu devant soi. */
export function study(p: Pose, t: number) {
  idle(p, t, 5);
  p.arm(1, 40, 4, 84, 32)
    .arm(-1, 42, 6, 80 + 3 * S(t * 1.7), 26)
    .head(22, 4, 0)
    .spine(6, 0, 0);
  return p;
}
/** Se penche pour ramasser. d : 0 debout, 1 au sol. */
export function pick(p: Pose, t: number, d: number) {
  idle(p, t, 1);
  p.hips(30 * d, 0, 0)
    .spine(2 + 30 * d, 0, 0)
    .head(8 * d, 0, 0)
    .leg(1, 4 + 78 * d, 4 + 92 * d, 14 * d, 4)
    .leg(-1, 2 + 40 * d, 4 + 96 * d, -4 * d, 5)
    .arm(-1, 6 + 58 * d, 7, 16 - 4 * d, 6)
    .arm(1, 4 + 34 * d, 8, 16 + 40 * d, 10);
  return p;
}
