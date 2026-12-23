/* Son : tout est calculé sur l'appareil, instruments, bruits et musique. Seules les phrases lues à voix haute sont enregistrées.
   La couleur du jeu : lames de bois, cordes pincées, un grelot, et des rythmes du Moyen-Orient (saïdi, maqsoum, malfouf). La musique de l'Égypte ancienne n'a pas été notée : celle-ci est inventée. */
import { effect } from '@preact/signals';
import { settings } from '../game/state.ts';
import { clamp, rng } from '../core/math.ts';

let ac: AudioContext | null = null,
  master: GainNode,
  bus: Record<'music' | 'sfx' | 'voice' | 'amb', GainNode>,
  verb: ConvolverNode,
  wet: GainNode,
  mwet: GainNode;
const cache = new Map<string, AudioBuffer>();
const R = rng(9);
export const audioReady = () => !!ac && ac.state === 'running';
export function context() {
  return ac;
}
/** À appeler dans un geste de l'utilisateur : les navigateurs n'autorisent le son qu'après un toucher. */
export function unlock() {
  if (!ac) {
    const C = globalThis.AudioContext;
    if (!C) return;
    ac = new C({ latencyHint: 'interactive' });
    setup(ac, ac.destination);
  }
  if (ac.state !== 'running') void ac.resume().catch(() => {});
  if (tune && !timer) {
    const n = tune;
    tune = null;
    music(n);
  }
}
export function setup(c: BaseAudioContext, out: AudioNode) {
  ac = c as AudioContext;
  master = c.createGain();
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  master.connect(comp).connect(out);
  const g = (v: number) => {
    const n = c.createGain();
    n.gain.value = v;
    n.connect(master);
    return n;
  };
  bus = { music: g(0.7), sfx: g(0.8), voice: g(1), amb: g(0.6) };
  verb = c.createConvolver();
  verb.buffer = room(2.8);
  wet = c.createGain();
  wet.gain.value = 0.5;
  verb.connect(wet).connect(master);
  mwet = c.createGain();
  mwet.connect(verb);
  volumes();
}
/** Musique : environ 8 dB sous la voix quand elle se tait, 17 dB dessous quand elle parle. Son écho suit le même niveau. */
const MUSIC = 2,
  DUCKED = 0.75;
const level = (v: number, k: number) => {
  for (const n of [bus.music, mwet]) n.gain.setTargetAtTime(v, ac!.currentTime, k);
};
function volumes() {
  const s = settings.value;
  if (!ac) return;
  const t = ac.currentTime;
  level(s.music * MUSIC, 0.15);
  bus.sfx.gain.setTargetAtTime(s.sfx, t, 0.05);
  bus.amb.gain.setTargetAtTime(s.sfx * 0.9, t, 0.15);
  bus.voice.gain.setTargetAtTime(s.sfx > 0 ? 1.1 : 0, t, 0.05);
}
effect(volumes);
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) void ac.suspend();
    else void ac.resume();
  });
/* Après un appel ou un passage par une autre application, iOS attend un toucher pour rendre le son. */
if (typeof document !== 'undefined')
  document.addEventListener(
    'pointerdown',
    () => {
      if (ac && ac.state !== 'running') void ac.resume().catch(() => {});
    },
    { passive: true },
  );

/* ---------- fabrique d'échantillons ---------- */
const SR = 32000;
function make(name: string, sec: number, fn: (d: Float32Array, sr: number) => void) {
  let b = cache.get(name);
  if (b) return b;
  b = ac!.createBuffer(1, Math.max(1, Math.floor(sec * SR)), SR);
  fn(b.getChannelData(0), SR);
  cache.set(name, b);
  return b;
}
const room = (s: number) => {
  const n = Math.floor(s * ac!.sampleRate),
    b = ac!.createBuffer(2, n, ac!.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n,
        w = (Math.random() * 2 - 1) * (1 - t) ** 3.2;
      l += (w - l) * (0.55 - 0.4 * t);
      d[i] = l;
    }
  }
  return b;
};
const norm = (d: Float32Array, p = 0.8) => {
  let m = 1e-6;
  for (const v of d) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < d.length; i++) d[i]! *= p / m;
};
/** Corde pincée (Karplus et Strong) : harpe ; bright règle l'attaque. */
const pluck = (f: number, bright = 0.5, sec = 2.6) =>
  make(`pl${f.toFixed(1)}_${bright}`, sec, (d, sr) => {
    const p = sr / f,
      n = Math.ceil(p) + 2,
      z = new Float32Array(n);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const w = R() * 2 - 1;
      l += (w - l) * (0.18 + bright * 0.6);
      z[i] = l;
    }
    let w = 0,
      last = 0;
    const damp = 0.9975 - 0.0016 * (f / 500);
    for (let i = 0; i < d.length; i++) {
      const r = w - p + n * 4,
        a = Math.floor(r),
        fr = r - a,
        x = z[a % n]! * (1 - fr) + z[(a + 1) % n]! * fr;
      const y = (x * 0.62 + last * 0.38) * damp;
      last = x;
      z[w % n] = i < p ? z[w % n]! : y;
      d[i] = (i < p ? z[w % n]! : y) * Math.min(1, i / 60) * Math.min(1, (d.length - i) / 2400);
      w++;
    }
    norm(d, 0.7);
  });
/** Flûte oblique : souffle et harmoniques douces. */
const flute = (f: number, sec = 2) =>
  make(`fl${f.toFixed(1)}_${sec}`, sec, (d, sr) => {
    let n1 = 0,
      ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        e = Math.min(1, t / 0.11) * Math.min(1, (sec - t) / 0.3),
        vib = 1 + 0.0045 * Math.sin(t * 31) * clamp((t - 0.3) * 2);
      ph += (f * vib * (1 - 0.012 * Math.exp(-t * 18))) / sr;
      const w = R() * 2 - 1;
      n1 += (w - n1) * 0.22;
      const p = ph * Math.PI * 2;
      d[i] =
        e *
        (Math.sin(p) * 0.62 +
          Math.sin(p * 2) * 0.13 +
          Math.sin(p * 3) * 0.05 +
          (w - n1) * 0.03 * (0.4 + Math.exp(-t * 9)) +
          n1 * 0.05);
    }
    norm(d, 0.5);
  });
/** Lame de verre : bibliothèque. */
const glass = (f: number, sec = 3.4) =>
  make(`gl${f.toFixed(1)}`, sec, (d, sr) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        p = t * f * Math.PI * 2;
      d[i] =
        Math.min(1, t / 0.004) *
        (Math.sin(p) * Math.exp(-t * 1.5) +
          0.42 * Math.sin(p * 2.756) * Math.exp(-t * 4.2) +
          0.2 * Math.sin(p * 5.404) * Math.exp(-t * 9)) *
        Math.min(1, (sec - t) * 4);
    }
    norm(d, 0.55);
  });
/** Lame de bois : l'instrument du jeu. */
const marimba = (f: number, sec = 1.1) =>
  make(`ma${f.toFixed(1)}`, sec, (d, sr) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        p = t * f * 6.2832;
      d[i] =
        Math.min(1, t / 0.0015) *
        (Math.sin(p) * Math.exp(-t * (3.4 + f / 260)) +
          0.34 * Math.sin(p * 3.93) * Math.exp(-t * 17) +
          0.13 * Math.sin(p * 9.6) * Math.exp(-t * 46) +
          (R() * 2 - 1) * 0.12 * Math.exp(-t * 260)) *
        Math.min(1, (sec - t) * 9);
    }
    norm(d, 0.7);
  });
/** Lamelle de métal d'une boîte à musique. */
const kalimba = (f: number, sec = 1.8) =>
  make(`ka${f.toFixed(1)}`, sec, (d, sr) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        p = t * f * 6.2832;
      d[i] =
        Math.min(1, t / 0.002) *
        (Math.sin(p) * Math.exp(-t * 2.6) +
          0.22 * Math.sin(p * 2.01) * Math.exp(-t * 5) +
          0.2 * Math.sin(p * 5.9) * Math.exp(-t * 22)) *
        Math.min(1, (sec - t) * 6);
    }
    norm(d, 0.6);
  });
/** Petit grelot : des partiels de métal serrés, une bille qui roule dedans. */
const bell = (f: number, sec = 0.5, shakes = 3) =>
  make(`be${f}_${sec}_${shakes}`, sec, (d, sr) => {
    const P = [1, 1.483, 1.932, 2.546, 2.63, 3.11];
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      let s = 0;
      for (let k = 0; k < shakes; k++) {
        const u = t - k * 0.055 * (1 + 0.3 * Math.sin(k * 7));
        if (u < 0) continue;
        const e = Math.exp(-u * 17) * (1 - k * 0.22);
        P.forEach((q, j) => (s += Math.sin(u * f * q * 6.2832 + j) * e * (1 - j * 0.11)));
      }
      d[i] = s * Math.min(1, (sec - t) * 20);
    }
    norm(d, 0.5);
  });
const drum = (f: number, sec = 0.7, slap = 0.2) =>
  make(`dr${f}_${slap}`, sec, (d, sr) => {
    let p = 0,
      l = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      p += (f * (1 + 1.3 * Math.exp(-t * 34))) / sr;
      const w = R() * 2 - 1;
      l += (w - l) * 0.35;
      d[i] = Math.sin(p * 6.283) * Math.exp(-t * 7.5) + l * slap * Math.exp(-t * 48);
    }
    norm(d, 0.8);
  });
const noise = (name: string, sec: number, lp: number, hp: number, env: (t: number) => number) =>
  make(name, sec, (d, sr) => {
    let a = 0,
      b = 0;
    const k = 1 - Math.exp((-2 * Math.PI * lp) / sr),
      h = 1 - Math.exp((-2 * Math.PI * hp) / sr);
    for (let i = 0; i < d.length; i++) {
      const w = R() * 2 - 1;
      a += (w - a) * k;
      b += (a - b) * h;
      d[i] = (a - b) * env(i / sr);
    }
    norm(d, 0.8);
  });
/** Une hauteur qui suit une courbe : sifflet à coulisse, ressort, cri. */
const glide = (
  name: string,
  sec: number,
  f: (t: number) => number,
  env: (t: number) => number,
  h: readonly number[] = [1, 0.2, 0.08],
) =>
  make(name, sec, (d, sr) => {
    let p = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      p += f(t) / sr;
      let s = 0;
      h.forEach((a, k) => (s += a * Math.sin(p * (k + 1) * 6.2832)));
      d[i] = s * env(t) * Math.min(1, t * 300) * Math.min(1, (sec - t) * 60);
    }
    norm(d, 0.6);
  });
type Vowel = 'a' | 'o' | 'u' | 'e' | 'i';
const FORM: Record<Vowel, readonly [number, number, number]> = {
  a: [800, 1250, 2800],
  o: [450, 850, 2700],
  u: [330, 760, 2500],
  e: [480, 1850, 2700],
  i: [300, 2300, 3100],
};
/** Voix de jouet, sans mots : une corde vocale et une bouche qui change de forme. f : hauteur, v : voyelles en suite. */
const vocal = (
  name: string,
  sec: number,
  f: (t: number) => number,
  vow: readonly Vowel[],
  env: (t: number) => number,
  rough = 0,
) =>
  make('vo' + name, sec, (d, sr) => {
    const y = [
      [0, 0],
      [0, 0],
      [0, 0],
    ];
    let p = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      p += (f(t) * (1 + rough * (R() - 0.5))) / sr;
      p -= Math.floor(p);
      const src = (p < 0.35 ? Math.sin((p / 0.35) * Math.PI) : 0) - 0.22 + (R() - 0.5) * 0.12,
        u = clamp((t / sec) * vow.length - 0.5, 0, vow.length - 1),
        a = FORM[vow[Math.floor(u)]!],
        b = FORM[vow[Math.min(vow.length - 1, Math.floor(u) + 1)]!],
        q = u - Math.floor(u);
      let o = 0;
      for (let k = 0; k < 3; k++) {
        const fc = (a[k]! + (b[k]! - a[k]!) * q) * 1.18,
          r = Math.exp((-Math.PI * (90 + k * 50)) / sr),
          Y = y[k]!,
          z = src * (1 - r) + 2 * r * Math.cos((6.2832 * fc) / sr) * Y[0]! - r * r * Y[1]!;
        Y[1] = Y[0]!;
        Y[0] = z;
        o += z * [1, 0.62, 0.2][k]!;
      }
      d[i] = o * env(t) * Math.min(1, t * 90) * Math.min(1, (sec - t) * 40);
    }
    norm(d, 0.62);
  });
const hump =
  (sec: number, k = 1) =>
  (t: number) =>
    Math.sin(Math.min(1, t / sec) * Math.PI) ** k;

/* ---------- bruits ---------- */
type Mk = () => AudioBuffer;
const mix = (name: string, sec: number, ...p: [Mk, number, number?][]) =>
  make(name, sec, (d) => {
    for (const [b, at, g] of p) {
      const s = b().getChannelData(0),
        o = Math.floor(at * SR);
      for (let i = 0; i < s.length && i + o < d.length; i++) d[i + o]! += s[i]! * (g ?? 1);
    }
    norm(d, 0.8);
  });
const n = (m: number) => 440 * 2 ** ((m - 69) / 12);
const S: Record<string, Mk> = {
  /* interface */
  tap: () =>
    mix(
      'tap',
      0.2,
      [() => marimba(n(74)), 0, 0.7],
      [() => noise('tk', 0.03, 5200, 900, (t) => Math.exp(-t * 200)), 0, 0.35],
    ),
  consigne: () => mix('consigne', 0.7, [() => marimba(n(69)), 0, 0.6], [() => marimba(n(74)), 0.09, 0.7]),
  ouvre: () =>
    mix(
      'ouvre',
      0.6,
      [() => glide('ov', 0.22, (t) => 300 + 1500 * t, hump(0.22)), 0, 0.3],
      [() => marimba(n(78)), 0.12, 0.6],
    ),
  ferme: () =>
    mix(
      'ferme',
      0.5,
      [() => glide('fe', 0.2, (t) => 620 - 1500 * t, hump(0.2)), 0, 0.3],
      [() => marimba(n(66)), 0.1, 0.6],
    ),
  volet: () => noise('volet', 0.5, 3000, 260, hump(0.5, 2)),
  /* grelot */
  grelot: () => bell(2350, 0.5, 3),
  grelot2: () => bell(2650, 0.45, 2),
  tinte: () => bell(2350, 0.9, 8),
  /* bois et pierre */
  clac: () =>
    mix(
      'clac',
      0.45,
      [() => marimba(n(57)), 0, 0.8],
      [() => noise('cl', 0.05, 4200, 600, (t) => Math.exp(-t * 110)), 0, 0.7],
      [() => drum(170, 0.2, 0.5), 0, 0.6],
    ),
  toc: () => mix('toc', 0.25, [() => drum(230, 0.16, 0.6), 0], [() => marimba(n(62)), 0, 0.4]),
  boum: () =>
    mix(
      'boum',
      1.1,
      [() => drum(52, 0.9, 0.5), 0],
      [() => noise('bm', 0.5, 620, 50, (t) => Math.exp(-t * 10)), 0, 0.9],
      [() => drum(110, 0.3, 0.6), 0.01, 0.5],
    ),
  choc: () =>
    mix(
      'choc',
      0.5,
      [() => drum(96, 0.4, 0.5), 0],
      [() => noise('ch', 0.2, 1100, 120, (t) => Math.exp(-t * 26)), 0, 0.7],
    ),
  planche: () => mix('planche', 0.3, [() => drum(260, 0.14, 0.7), 0], [() => marimba(n(69)), 0.005, 0.5]),
  craque: () =>
    make('craque', 0.8, (d, sr) => {
      let g = 0,
        a = 0,
        p = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        p += (62 + 70 * t) / sr;
        if (p > 1) {
          p -= 1;
          g = 0.6 + R() * 0.4;
        }
        g *= 0.988;
        a += ((R() * 2 - 1) * g - a) * 0.5;
        d[i] = a * hump(0.8)(t);
      }
      norm(d, 0.5);
    }),
  glisse: () =>
    make('glisse', 2, (d, sr) => {
      let a = 0,
        b = 0,
        g = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          w = R() * 2 - 1;
        a += (w - a) * 0.09;
        b += (a - b) * 0.012;
        if (R() < 0.0025) g = 1;
        g *= 0.997;
        d[i] = (a - b) * (0.75 + 0.25 * Math.sin(t * 40)) + g * a * 0.8;
      }
      norm(d, 0.7);
    }),
  ecroule: () =>
    mix(
      'ecroule',
      1.2,
      [() => drum(70, 0.7, 0.6), 0],
      [() => drum(98, 0.4, 0.6), 0.13, 0.8],
      [() => drum(130, 0.3, 0.7), 0.24, 0.7],
      [() => drum(84, 0.4, 0.6), 0.38, 0.6],
      [() => noise('ec', 0.9, 1200, 120, (t) => Math.exp(-t * 4)), 0, 0.5],
    ),
  /* gags */
  boing: () =>
    glide(
      'boing',
      0.75,
      (t) => 150 + 210 * Math.exp(-t * 2) + 90 * Math.sin(t * 58) * Math.exp(-t * 4.5),
      (t) => Math.exp(-t * 4.6),
      [1, 0.5, 0.35, 0.2],
    ),
  fuse: () =>
    glide(
      'fuse',
      0.85,
      (t) => 420 + 1500 * t ** 1.4,
      (t) => 0.8 - 0.4 * t,
    ),
  tombe: () =>
    glide(
      'tombe',
      0.95,
      (t) => 1650 - 1250 * (t / 0.95) ** 1.2,
      (t) => 0.5 + 0.4 * t,
    ),
  pop: () =>
    glide(
      'pop',
      0.12,
      (t) => 340 + 4200 * t,
      (t) => Math.exp(-t * 26),
    ),
  pousse: () =>
    mix(
      'pousse',
      0.4,
      [() => glide('ps', 0.2, (t) => 260 + 1900 * t, hump(0.2)), 0, 0.6],
      [() => kalimba(n(81)), 0.12, 0.6],
    ),
  hop: () => glide('hop', 0.17, (t) => 280 + 900 * t, hump(0.17)),
  rate: () =>
    mix(
      'rate',
      1.0,
      [
        () =>
          vocal(
            'r1',
            0.28,
            () => 196,
            ['a', 'o'],
            () => 1,
          ),
        0,
        0.7,
      ],
      [
        () =>
          vocal(
            'r2',
            0.28,
            () => 185,
            ['a', 'o'],
            () => 1,
          ),
        0.24,
        0.7,
      ],
      [
        () =>
          vocal(
            'r3',
            0.48,
            (t) => 174 - 26 * t + 7 * Math.sin(t * 38),
            ['a', 'o'],
            () => 1,
          ),
        0.48,
        0.8,
      ],
    ),
  /* voix de jouet */
  oh: () => vocal('oh', 0.42, (t) => 420 - 260 * t, ['o', 'o'], hump(0.42, 0.6)),
  ouh: () =>
    vocal('ouh', 0.55, (t) => 300 + 420 * Math.sin(Math.min(1, t / 0.55) * Math.PI), ['u', 'u'], hump(0.55, 0.5)),
  hein: () => vocal('hein', 0.3, (t) => 300 + 520 * t, ['e', 'a'], hump(0.3, 0.6)),
  aie: () => vocal('aie', 0.36, (t) => 620 - 500 * t, ['a', 'i'], hump(0.36, 0.5)),
  rire: () =>
    vocal(
      'rire',
      0.8,
      (t) => 430 - 110 * t + 40 * Math.sin(t * 40),
      ['a', 'a', 'e'],
      (t) => Math.max(0, Math.sin(t * 6.2832 * 6.2)) ** 0.7 * (1 - t * 0.7),
    ),
  youpi: () =>
    vocal(
      'youpi',
      0.62,
      (t) => (t < 0.24 ? 360 + 500 * t : 620 - 260 * (t - 0.24)),
      ['i', 'u', 'i', 'i'],
      hump(0.62, 0.4),
    ),
  effort: () => vocal('effort', 0.7, (t) => 150 + 60 * t, ['e', 'e', 'u'], hump(0.7, 0.5), 0.5),
  ronfle: () =>
    make('ronfle', 1.9, (d, sr) => {
      let a = 0,
        b = 0,
        p = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          up = t < 0.95;
        p += (up ? 34 + 10 * t : 22) / sr;
        const w = R() * 2 - 1,
          r = Math.max(0, Math.sin(p * 6.2832)) ** 3;
        a += (w - a) * (up ? 0.16 : 0.09);
        b += (a - b) * 0.02;
        d[i] = (a - b) * (up ? 0.25 + r * 1.5 : 0.7) * hump(up ? 0.95 : 0.95)(up ? t : t - 0.95) * (up ? 1 : 0.5);
      }
      norm(d, 0.5);
    }),
  rot: () => vocal('rot', 0.75, (t) => 74 - 24 * t, ['o', 'a', 'o'], hump(0.75, 0.4), 1.4),
  hippo: () => vocal('hippo', 0.8, (t) => 92 + 26 * Math.sin(t * 9), ['u', 'o', 'u'], hump(0.8, 0.5), 0.9),
  coin: () => vocal('coin', 0.24, (t) => 330 - 240 * t, ['a', 'e'], hump(0.24, 0.4), 0.9),
  babouin: () =>
    vocal(
      'babouin',
      0.62,
      (t) => 190 + 170 * Math.abs(Math.sin(t * 15)),
      ['o', 'a', 'u'],
      (t) => Math.abs(Math.sin(t * 15)) ** 0.6,
      0.5,
    ),
  /* eau et terre */
  goutte: () =>
    glide(
      'goutte',
      0.13,
      (t) => 620 + 2600 * t,
      (t) => Math.exp(-t * 28),
    ),
  plouf: () =>
    mix(
      'plouf',
      0.9,
      [() => noise('pl', 0.8, 1700, 220, (t) => Math.exp(-t * 6) * Math.min(1, t * 50)), 0, 0.8],
      [
        () =>
          glide(
            'plg',
            0.2,
            (t) => 200 + 1400 * t,
            (t) => Math.exp(-t * 12),
          ),
        0.05,
        0.5,
      ],
    ),
  creuse: () => noise('creuse', 0.22, 1500, 180, (t) => Math.exp(-t * 15) * (0.7 + 0.3 * Math.sin(t * 190))),
  glou: () => glide('glou', 0.5, (t) => 260 + 180 * Math.sin(t * 44), hump(0.5)),
  /* signes */
  kh: () => noise('kh', 0.5, 2600, 700, (t) => (0.55 + 0.45 * Math.sin(t * 240)) * hump(0.5, 0.5)(t)),
  ou: () =>
    vocal('ou', 0.36, (t) => 760 + 190 * Math.sin(Math.min(1, t / 0.36) * Math.PI), ['u', 'u'], hump(0.36, 0.5)),
  f: () => noise('ff', 0.6, 7600, 2300, hump(0.6, 0.6)),
  /* réussites */
  tableau: () =>
    mix(
      'tableau',
      1.7,
      [() => marimba(n(74)), 0],
      [() => marimba(n(78)), 0.1],
      [() => marimba(n(81)), 0.2],
      [() => marimba(n(86)), 0.32],
      [() => bell(2350, 0.9, 6), 0.34, 0.35],
    ),
  gagne: () =>
    mix(
      'gagne',
      2.6,
      [() => marimba(n(62)), 0],
      [() => marimba(n(69)), 0.13],
      [() => marimba(n(74)), 0.26],
      [() => marimba(n(78)), 0.39],
      [() => marimba(n(81)), 0.52],
      [() => marimba(n(86)), 0.72],
      [() => kalimba(n(90)), 0.72, 0.6],
      [() => drum(74, 0.7, 0.3), 0.72, 0.8],
      [() => bell(2350, 0.9, 8), 0.74, 0.4],
    ),
  etoile: () =>
    mix('etoile', 1.4, [() => kalimba(n(86)), 0], [() => kalimba(n(90)), 0.08], [() => kalimba(n(93)), 0.16]),
  porte: () => mix('porte', 2.4, [() => noise('pt', 2, 260, 40, hump(2)), 0], [() => drum(48, 0.8, 0.3), 1.75, 0.9]),
  flamme: () => noise('flamme', 0.5, 1100, 160, hump(0.5)),
};
export function sfx(name: string, o: { v?: number; r?: number; pan?: number; wet?: number; at?: number } = {}) {
  if (!ac || ac.state !== 'running' || !S[name] || settings.value.sfx <= 0) return;
  const b = ac.createBufferSource();
  b.buffer = S[name]!();
  b.playbackRate.value = o.r ?? 1;
  const g = ac.createGain();
  g.gain.value = o.v ?? 0.6;
  let q: AudioNode = b.connect(g);
  if (o.pan) {
    const p = ac.createStereoPanner();
    p.pan.value = clamp(o.pan, -1, 1);
    q = q.connect(p);
  }
  q.connect(bus.sfx);
  if (o.wet) {
    const w = ac.createGain();
    w.gain.value = o.wet * settings.value.sfx;
    q.connect(w).connect(verb);
  }
  b.start(ac.currentTime + (o.at ?? 0));
}
/** Une note de lame de bois : ce qui se touche en rythme joue juste. */
export function tone(m: number, v = 0.5, ins: 'marimba' | 'kalimba' = 'marimba') {
  if (!ac || ac.state !== 'running' || settings.value.sfx <= 0) return;
  const b = ac.createBufferSource(),
    g = ac.createGain();
  b.buffer = (ins === 'marimba' ? marimba : kalimba)(n(m));
  g.gain.value = v;
  b.connect(g).connect(bus.sfx);
  b.start();
}
/** Bruit continu réglable : glissement, eau, vent. */
export function loop(name: string, v = 0, to: 'sfx' | 'amb' = 'sfx') {
  if (!ac) return { set(_x: number, _r?: number) {}, stop() {} };
  const b = ac.createBufferSource();
  b.buffer = (S[name] ?? AMB[name])!();
  b.loop = true;
  const g = ac.createGain();
  g.gain.value = v;
  b.connect(g).connect(bus[to]);
  b.start(0, Math.random() * b.buffer.duration);
  const c = ac;
  return {
    set: (x: number, r = 1) => {
      g.gain.setTargetAtTime(x, c.currentTime, 0.06);
      b.playbackRate.setTargetAtTime(r, c.currentTime, 0.08);
    },
    stop: () => {
      g.gain.setTargetAtTime(0, c.currentTime, 0.12);
      try {
        b.stop(c.currentTime + 0.8);
      } catch {
        /* déjà arrêté */
      }
    },
  };
}

/* ---------- ambiances ---------- */
const seamless = (d: Float32Array) => {
  const q = Math.floor(d.length * 0.12);
  for (let i = 0; i < q; i++) {
    const k = i / q;
    d[i] = d[i]! * Math.sqrt(k) + d[d.length - q + i]! * Math.sqrt(1 - k);
  }
};
const AMB: Record<string, Mk> = {
  fleuve: () =>
    make('fleuve', 6, (d, sr) => {
      let a = 0,
        b = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          w = R() * 2 - 1;
        a += (w - a) * (0.11 + 0.05 * Math.sin((t / 6) * 6.283 * 4));
        b += (a - b) * 0.03;
        d[i] = (a - b) * (0.55 + 0.45 * Math.sin((t / 6) * 6.283 * 3 + 1) ** 2);
      }
      seamless(d);
      norm(d, 0.5);
    }),
  vent: () =>
    make('vent', 7, (d, sr) => {
      let a = 0,
        b = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          w = R() * 2 - 1,
          k = 0.018 + 0.012 * Math.sin((t / 7) * 6.283) + 0.008 * Math.sin((t / 7) * 6.283 * 3);
        a += (w - a) * k;
        b += (a - b) * 0.01;
        d[i] = (a - b) * (0.7 + 0.3 * Math.sin((t / 7) * 6.283 * 2));
      }
      seamless(d);
      norm(d, 0.5);
    }),
};
let amb: { n: string; l: ReturnType<typeof loop> }[] = [];
function ambience(l: Record<string, number>) {
  for (const a of amb) if (!(a.n in l)) a.l.stop();
  amb = amb.filter((a) => a.n in l);
  for (const k in l) {
    const a = amb.find((q) => q.n === k);
    if (a) a.l.set(l[k]!);
    else if (ac) amb.push({ n: k, l: loop(k, l[k]!, 'amb') });
  }
}

/* ---------- musique ---------- */
/* Une mesure = 16 pas. Chaque chiffre est un degré du mode (a, b, c... au-delà de 9), chaque point un silence.
   Percussion : D grave, T sec, k léger, x claquement. */
interface Song {
  bpm: number;
  /** Note de base et mode, en demi-tons. */ root: number;
  mode: readonly number[];
  bass: readonly string[];
  osti: readonly string[];
  mel: readonly string[];
  perc: readonly string[];
  ins: 'marimba' | 'kalimba' | 'corde';
  lead: 'flute' | 'marimba' | 'verre' | 'kalimba';
  amb?: Record<string, number>;
}
const HIJAZ = [0, 1, 4, 5, 7, 8, 10],
  NAHAWAND = [0, 2, 3, 5, 7, 8, 11],
  AJAM = [0, 2, 4, 5, 7, 9, 11],
  KURD = [0, 1, 3, 5, 7, 8, 10];
const SONGS = {
  /* boîte à musique */
  boite: {
    bpm: 88,
    root: 62,
    mode: HIJAZ,
    bass: ['0.......4.......', '0.......4.......', '1.......5.......', '0.......4.......'],
    osti: ['0.4.2.4.7.4.2.4.', '0.4.2.4.7.4.2.4.', '1.5.3.5.8.5.3.5.', '0.4.2.4.7.4.2.4.'],
    mel: ['7...8.9...8.7...', '9...b...a.9.8...', '................', 'b...a.9...8.7...'],
    perc: ['................', '................'],
    ins: 'kalimba',
    lead: 'kalimba',
  },
  /* saïdi, le rythme des bâtons : dum tek, dum dum tek */
  chantier: {
    bpm: 112,
    root: 62,
    mode: HIJAZ,
    bass: ['0..0..4.0...4...', '0..0..4.0...4.3.', '1..1..5.1...5...', '0..0..4.0.3.1...'],
    osti: ['0.4.2.4.0.4.2.4.', '0.4.2.4.7.4.2.4.', '1.5.3.5.1.5.3.5.', '0.4.2.4.7.4.2.1.'],
    mel: ['7..789..b.a9a...', '................', 'b.c.ba9.a98.7...', '9.9ab...a.9.8.7.', '................'],
    perc: ['D.T...D.D...T.k.', 'D.T...D.D...T.kk'],
    ins: 'marimba',
    lead: 'flute',
  },
  /* pas de loup dans un tombeau */
  tombeau: {
    bpm: 84,
    root: 57,
    mode: KURD,
    bass: ['0.......0...4...', '0.......0...5...', '1.......1...5...', '0.......0.......'],
    osti: ['0...4...7...4...', '0...4...7.8.7...', '1...5...8...5...', '0...4...7...b...'],
    mel: ['7.8.7...........', '................', 'b...a.9.8...7...', '................'],
    perc: ['D.......T.......', 'D.....k.T.......'],
    ins: 'corde',
    lead: 'verre',
  },
  /* malfouf, rapide et rond comme l'eau */
  fleuve: {
    bpm: 104,
    root: 60,
    mode: AJAM,
    bass: ['0...0...4...4...', '5...5...4...4...', '3...3...0...0...', '4...4...0...4...'],
    osti: ['0.2.4.7.4.2.4.7.', '5.7.9.7.5.7.9.b.', '3.5.7.5.3.5.7.a.', '4.6.8.6.4.6.8.b.'],
    mel: ['b...9.b.c...b...', '9.8.7...9...b...', '................', 'e...c.b.9...8.7.', '................'],
    perc: ['D..T..T.D..T..T.', 'D..T..T.D..Tk.T.'],
    ins: 'kalimba',
    lead: 'flute',
    amb: { fleuve: 0.16 },
  },
  /* maqsoum, le rythme du Caire : dum tek, tek dum, tek */
  marche: {
    bpm: 116,
    root: 62,
    mode: HIJAZ,
    bass: ['0...4...0...4.3.', '3...7...3...7...', '1...5...1...5...', '0...4...0.3.1...'],
    osti: ['0.424.2.0.424.2.', '3.575.5.3.575.5.', '1.353.3.1.353.3.', '0.424.2.0.424.1.'],
    mel: ['b.bcb.a.9.a.b...', 'c.b.a.9.a9878...', '................', '7.8.9.a.b.a.9.8.', '7.......b...7...'],
    perc: ['D.T...T.D...T...', 'D.T.k.T.D.k.T.kk'],
    ins: 'corde',
    lead: 'marimba',
  },
  /* fin de journée, tout en haut */
  sommet: {
    bpm: 100,
    root: 59,
    mode: NAHAWAND,
    bass: ['0...4...0...4...', '3...7...3...7...', '5...9...4...8...', '0...4...0...4...'],
    osti: ['0.4.7.4.2.4.7.4.', '3.7.a.7.5.7.a.7.', '5.9.7.9.4.8.6.8.', '0.4.7.4.2.4.7.9.'],
    mel: ['7...9.b...a.9...', 'a...9.8...7.....', '................', 'c...b.a...9.8...', '7...............'],
    perc: ['D...T...D.D.T...', 'D..kT...D.D.T.k.'],
    ins: 'marimba',
    lead: 'flute',
    amb: { vent: 0.12 },
  },
} satisfies Record<string, Song>;
export type Tune = keyof typeof SONGS;
let tune: Tune | null = null,
  nextAt = 0,
  bar = 0,
  timer = 0;
/** Ce qui s'ajoute au fil des tableaux : 0 ostinato et basse, 1 percussion, 2 mélodie, 3 tout. */
let heat = 1;
export const warm = (h: number) => {
  heat = h;
};
function note(b: AudioBuffer, at: number, v: number, w = 0.3, pan = 0) {
  const s = ac!.createBufferSource();
  s.buffer = b;
  const g = ac!.createGain();
  g.gain.value = v;
  let q: AudioNode = s.connect(g);
  if (pan) {
    const p = ac!.createStereoPanner();
    p.pan.value = pan;
    q = q.connect(p);
  }
  q.connect(bus.music);
  if (w) {
    const e = ac!.createGain();
    e.gain.value = w;
    q.connect(e).connect(mwet);
  }
  s.start(Math.max(at, ac!.currentTime));
}
const deg = (c: string) => (c >= '0' && c <= '9' ? c.charCodeAt(0) - 48 : c.charCodeAt(0) - 87);
function schedule() {
  if (!ac || !tune || ac.state !== 'running') return;
  if (nextAt < ac.currentTime - 0.3) nextAt = ac.currentTime + 0.1;
  // au retour d'une pause, on repart d'ici sans rattraper les mesures manquées
  while (nextAt < ac.currentTime + 1.2) {
    const G: Song = SONGS[tune],
      st = 60 / G.bpm / 4,
      hz = (c: string, o = 0) => {
        const d = deg(c);
        return n(G.root + 12 * (Math.floor(d / 7) + o) + G.mode[d % 7]!);
      },
      each = (p: string | undefined, f: (c: string, t: number, i: number) => void) => {
        if (p) for (let i = 0; i < 16; i++) if (p[i] !== '.') f(p[i]!, nextAt + (i + (i % 2 ? 0.12 : 0)) * st, i);
      };
    const ins = G.ins === 'marimba' ? marimba : G.ins === 'kalimba' ? kalimba : (f: number) => pluck(f, 0.45, 1.6);
    each(G.bass[bar % G.bass.length], (c, t) => note(pluck(hz(c, -2), 0.25, 1.4), t, 0.34, 0.1));
    each(G.osti[bar % G.osti.length], (c, t, i) =>
      note(ins(hz(c)), t, (i % 8 ? 0.13 : 0.19) * R.range(0.8, 1.05), 0.3, i % 4 ? 0.25 : -0.25),
    );
    if (heat > 0)
      each(G.perc[bar % G.perc.length], (c, t) => {
        if (c === 'D') note(drum(74, 0.6, 0.15), t, 0.36, 0.08);
        else if (c === 'T') note(drum(330, 0.14, 0.9), t, 0.15, 0.12, 0.15);
        else if (c === 'k') note(drum(410, 0.1, 0.9), t, 0.07, 0.1, -0.2);
      });
    if (heat > 2)
      each('....x.......x...', (_c, t) =>
        note(
          noise('clap', 0.12, 4200, 900, (q) => Math.exp(-q * 42)),
          t,
          0.09,
          0.3,
        ),
      );
    if (heat > 1 || tune === 'boite' || tune === 'tombeau')
      each(G.mel[bar % G.mel.length], (c, t) => {
        const f = hz(c, G.lead === 'flute' ? 0 : 0);
        note(
          G.lead === 'flute'
            ? flute(f, 0.42)
            : G.lead === 'verre'
              ? glass(f, 2.4)
              : G.lead === 'kalimba'
                ? kalimba(f)
                : marimba(f),
          t,
          G.lead === 'flute' ? 0.15 : 0.2,
          0.45,
          0.1,
        );
      });
    nextAt += st * 16;
    bar++;
  }
}
export function music(m: Tune | null, fade = 0.7) {
  if (m === tune) return;
  tune = m;
  if (!ac) return;
  const t = ac.currentTime;
  for (const q of [bus.music, mwet]) {
    q.gain.cancelScheduledValues(t);
    q.gain.setTargetAtTime(0.0001, t, fade / 4);
  }
  setTimeout(() => {
    if (!ac || tune !== m) return;
    nextAt = ac.currentTime + 0.1;
    bar = 0;
    volumes();
  }, fade * 1000);
  ambience((m && (SONGS[m] as Song).amb) || {});
  clearInterval(timer);
  timer = setInterval(schedule, 200) as unknown as number;
}

/* ---------- phrases lues ---------- */
let speaking: AudioBufferSourceNode | null = null;
export function hush() {
  try {
    speaking?.stop();
  } catch {
    /* rien à couper */
  }
  speaking = null;
  if (ac) level(settings.value.music * MUSIC, 0.4);
}
/** Lit une phrase enregistrée. Rend sa durée en secondes, ou 0 si la voix est coupée ou absente. */
export async function speak(id: string): Promise<number> {
  hush();
  if (!ac || settings.value.sfx <= 0) return 0;
  try {
    const u = `voix/${settings.value.lang}/${id}.m4a`;
    let b = cache.get(u);
    if (!b) {
      const r = await fetch(u);
      if (r.status >= 400) return 0; // dans l'application compilée, les sons arrivent sans code (0) : « ok » y serait faux
      b = await ac.decodeAudioData(await r.arrayBuffer());
      cache.set(u, b);
    }
    hush();
    const s = ac.createBufferSource();
    s.buffer = b;
    s.connect(bus.voice);
    s.start();
    speaking = s;
    level(settings.value.music * DUCKED, 0.2);
    s.onended = () => {
      if (speaking === s) hush();
    };
    return b.duration;
  } catch {
    return 0;
  }
}
/** Pour les tests : rend un morceau hors temps réel. */
export const _test = {
  /** État du son, pour les relevés sur téléphone. */
  state: () => (ac ? `${ac.state}, ${ac.sampleRate} Hz` : 'fermé'),
  /** Air joué en ce moment. */
  air: () => tune,
  lire: speak,
  taire: hush,
  schedule,
  setup,
  volumes,
  S,
  AMB,
  SONGS,
  setTune: (m: Tune) => {
    tune = m;
    nextAt = 0.1;
    bar = 0;
    heat = 3;
  },
};
