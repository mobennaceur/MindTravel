/* Son : tout est calculé sur l'appareil. Une nappe discrète et quelques notes par monde, des bruits de matière, rien d'enregistré.
   Ces musiques sont composées pour le jeu : elles ne prétendent pas restituer celles de l'Antiquité. */
import { effect } from '@preact/signals';
import { settings } from '../game/state.ts';
import { rng } from '../core/math.ts';

let ac: AudioContext | null = null,
  mus: GainNode,
  sfx: GainNode,
  verb: ConvolverNode,
  blanc: AudioBuffer;
const R = rng(9),
  hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const volumes = () => {
  const s = settings.value;
  if (!ac) return;
  mus.gain.setTargetAtTime(s.music * 1.5, ac.currentTime, 0.2);
  sfx.gain.setTargetAtTime(s.sfx, ac.currentTime, 0.05);
};
effect(volumes);
/** À appeler dans un geste : les navigateurs n'autorisent le son qu'après un toucher. */
export function unlock() {
  if (!ac) {
    if (!globalThis.AudioContext) return;
    ac = new AudioContext({ latencyHint: 'interactive' });
    const c = ac,
      out = c.createDynamicsCompressor();
    out.threshold.value = -16;
    out.connect(c.destination);
    verb = c.createConvolver();
    const n = c.sampleRate * 2.6,
      b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * (1 - i / n) ** 3.4;
    }
    verb.buffer = b;
    const w = c.createGain();
    w.gain.value = 0.32;
    verb.connect(w).connect(out);
    mus = c.createGain();
    sfx = c.createGain();
    mus.gain.value = sfx.gain.value = 0;
    for (const g of [mus, sfx]) {
      g.connect(out);
      g.connect(verb);
    }
    blanc = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = blanc.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    volumes();
  }
  if (ac.state !== 'running') void ac.resume().catch(() => {});
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) void ac.suspend();
    else void ac.resume().catch(() => {});
  });
  document.addEventListener('pointerdown', () => ac && ac.state !== 'running' && unlock());
}
/** Corde pincée : une fondamentale, deux harmoniques qui s'éteignent plus vite. */
function corde(m: number, t: number, v: number, out: AudioNode, l = 1.8, type: OscillatorType = 'triangle') {
  const c = ac!,
    g = c.createGain();
  g.connect(out);
  for (const [k, a, d] of [
    [1, 1, l],
    [2, 0.35, l * 0.5],
    [3.01, 0.13, l * 0.28],
  ] as const) {
    const o = c.createOscillator(),
      q = c.createGain();
    o.type = k === 1 ? type : 'sine';
    o.frequency.value = hz(m) * k;
    q.gain.setValueAtTime(0, t);
    q.gain.linearRampToValueAtTime(v * a * 0.2, t + 0.006);
    q.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(q).connect(g);
    o.start(t);
    o.stop(t + d + 0.05);
  }
}
/** Un accord égrené : la récompense. */
export function note(l: number[], v = 0.4) {
  if (!ac) return;
  l.forEach((m, i) => corde(m, ac!.currentTime + i * 0.085, v, sfx, 2.2));
}
function souffle(t: number, d: number, f: number, v: number, q = 1, type: BiquadFilterType = 'bandpass') {
  const c = ac!,
    s = c.createBufferSource(),
    w = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = blanc;
  w.type = type;
  w.frequency.value = f;
  w.Q.value = q;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(w).connect(g).connect(sfx);
  s.start(t, R() * 1.5);
  s.stop(t + d + 0.02);
}
export type Bruit = 'prend' | 'pose' | 'non' | 'creuse' | 'pierre' | 'cran' | 'tic' | 'page';
const vus: Record<string, number> = {};
export function son(n: Bruit) {
  vus[n] = (vus[n] ?? 0) + 1;
  if (!ac) return;
  const t = ac.currentTime;
  if (n === 'prend') souffle(t, 0.07, 1800, 0.12);
  else if (n === 'pose') {
    souffle(t, 0.1, 420, 0.5);
    corde(48, t, 0.35, sfx, 0.2, 'sine');
  } else if (n === 'pierre') {
    souffle(t, 0.16, 260, 0.9);
    souffle(t, 0.05, 2200, 0.18);
    corde(40, t, 0.6, sfx, 0.25, 'sine');
  } else if (n === 'non') {
    corde(50, t, 0.45, sfx, 0.35, 'sine');
    corde(49, t + 0.09, 0.4, sfx, 0.4, 'sine');
  } else if (n === 'creuse') souffle(t, 0.12, 500 + R() * 500, 0.22, 0.7);
  else if (n === 'cran') souffle(t, 0.025, 3400, 0.09, 4);
  else if (n === 'tic') corde(86, t, 0.12, sfx, 0.12, 'sine');
  else souffle(t, 0.18, 1200, 0.07, 0.6);
}
/** Bruit continu : l'eau, le sable qui frotte. v = 0 l'éteint. */
const flots = new Map<string, { g: GainNode; f: BiquadFilterNode; v: number }>();
export function bruit(n: string, v: number, f: number) {
  if (!ac) return;
  let b = flots.get(n);
  if (!b) {
    if (v <= 0) return;
    const s = ac.createBufferSource(),
      g = ac.createGain(),
      w = ac.createBiquadFilter();
    s.buffer = blanc;
    s.loop = true;
    w.type = 'bandpass';
    w.Q.value = 0.7;
    g.gain.value = 0;
    s.connect(w).connect(g).connect(sfx);
    s.start();
    b = { g, f: w, v: 0 };
    flots.set(n, b);
  }
  if (Math.abs(v - b.v) < 0.012 && v !== 0) return;
  if (v === 0 && b.v === 0) return;
  b.v = v;
  b.g.gain.setTargetAtTime(v * 0.7, ac.currentTime, 0.12);
  b.f.frequency.setTargetAtTime(f, ac.currentTime, 0.12);
}
export function silence() {
  for (const n of flots.keys()) bruit(n, 0, 400);
}

/* Musique : une pédale grave et des phrases lentes, tirées d'une échelle propre à chaque monde. */
const MONDES: Record<string, { bas: number; ech: number[]; pas: number; type: OscillatorType }> = {
  atlas: { bas: 38, ech: [62, 64, 66, 69, 71, 74, 76], pas: 1.05, type: 'triangle' },
  egypte: { bas: 38, ech: [62, 63, 66, 67, 69, 70, 74], pas: 0.62, type: 'triangle' },
  grece: { bas: 40, ech: [64, 65, 67, 69, 71, 72, 76], pas: 0.7, type: 'triangle' },
  rome: { bas: 36, ech: [60, 62, 63, 67, 68, 72, 74], pas: 0.8, type: 'triangle' },
};
let monde: string | null = null,
  prochain = 0,
  k = 0,
  deg = 3,
  timer = 0;
function joue() {
  if (!ac || !monde || ac.state !== 'running' || settings.value.music === 0) return;
  const m = MONDES[monde]!;
  if (prochain < ac.currentTime) prochain = ac.currentTime + 0.1;
  while (prochain < ac.currentTime + 0.7) {
    if (k % 16 === 0) {
      corde(m.bas, prochain, 0.75, mus, 7, 'sine');
      corde(m.bas + 7, prochain + 0.05, 0.3, mus, 6, 'sine');
    }
    // des phrases de six notes au plus, puis du silence
    if (k % 16 < 9 && R() < 0.62) {
      deg = Math.max(0, Math.min(6, deg + R.pick([-2, -1, -1, 1, 1, 2])));
      corde(m.ech[deg]!, prochain + R() * 0.02, 0.42 + R() * 0.18, mus, 2.8, m.type);
    }
    k++;
    prochain += m.pas * (0.94 + R() * 0.1);
  }
}
export function musique(n: string) {
  if (n === monde) return;
  monde = n;
  k = 0;
  if (!timer && typeof window !== 'undefined') timer = window.setInterval(joue, 250);
}
export const _test = { vus, etat: () => ac?.state ?? 'aucun', monde: () => monde };
