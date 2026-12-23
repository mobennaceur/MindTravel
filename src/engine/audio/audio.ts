/* Son : tout est calculé sur l'appareil (instruments, bruits, ambiances), sauf la voix de la Gardienne, enregistrée à l'avance.
   Aucune musique de l'époque de Khéops n'est conservée : celle du jeu est composée, sur des instruments qui existaient (harpe, flûte, tambour). */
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
  bus.voice.gain.setTargetAtTime(s.voice * 1.1, t, 0.05);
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
const pad = (f: number, sec = 9) =>
  make(`pa${f.toFixed(1)}`, sec, (d, sr) => {
    const v = [-0.0042, 0.0031, -0.0013, 0.0052].map((x) => ({ f: f * (1 + x), p: R() }));
    let l = 0,
      l2 = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      let s = 0;
      for (const q of v) {
        q.p += q.f / sr;
        q.p -= Math.floor(q.p);
        s += q.p * 2 - 1;
      }
      const c = 0.018 + 0.02 * Math.sin((t / sec) * Math.PI);
      l += (s - l) * c;
      l2 += (l - l2) * c;
      d[i] = l2 * Math.sin((t / sec) * Math.PI) ** 0.8;
    }
    norm(d, 0.5);
  });
/** Voyelle chantée à plusieurs : chant de halage. */
const voix = (f: number, sec: number, vowel: 'o' | 'e') =>
  make(`vx${f}_${sec}_${vowel}`, sec, (d, sr) => {
    const F =
      vowel === 'o'
        ? [
            [430, 70, 1],
            [780, 90, 0.5],
            [2500, 160, 0.06],
          ]
        : [
            [480, 70, 1],
            [1700, 110, 0.36],
            [2450, 160, 0.12],
          ];
    const men = Array.from({ length: 7 }, (_, k) => ({
      f: f * (1 + (R() - 0.5) * 0.026),
      p: R(),
      d: R() * 0.06,
      v: 4.4 + R(),
      k,
    }));
    const src = new Float32Array(d.length);
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      let s = 0;
      for (const m of men) {
        const u = t - m.d;
        if (u < 0) continue;
        m.p += (m.f * (1 + 0.007 * Math.sin(u * m.v * 6.28)) * (1 - 0.05 * Math.exp(-u * 11))) / sr;
        m.p -= Math.floor(m.p);
        s += (m.p < 0.32 ? Math.sin((m.p / 0.32) * Math.PI) : 0) - 0.2;
      }
      src[i] = s + (R() - 0.5) * 0.35;
    }
    for (const [fc, bw, g] of F as [number, number, number][]) {
      const r = Math.exp((-Math.PI * bw) / sr),
        a1 = 2 * r * Math.cos((2 * Math.PI * fc) / sr),
        a2 = -r * r;
      let y1 = 0,
        y2 = 0;
      for (let i = 0; i < d.length; i++) {
        const y = src[i]! * (1 - r) + a1 * y1 + a2 * y2;
        y2 = y1;
        y1 = y;
        d[i]! += y * g;
      }
    }
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      d[i]! *= Math.min(1, t / 0.07) * Math.min(1, (sec - t) / 0.16);
    }
    norm(d, 0.6);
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
const S: Record<string, Mk> = {
  pas: () => noise('pas', 0.16, 1500, 240, (t) => Math.exp(-t * 34) + 0.35 * Math.exp(-((t - 0.05) ** 2) * 3000)),
  pas2: () => noise('pas2', 0.18, 1150, 200, (t) => Math.exp(-t * 28)),
  dalle: () =>
    mix(
      'dalle',
      0.2,
      [() => drum(150, 0.12, 0.7), 0, 0.5],
      [() => noise('dl', 0.09, 2600, 500, (t) => Math.exp(-t * 60)), 0, 0.5],
    ),
  dalle2: () =>
    mix(
      'dalle2',
      0.2,
      [() => drum(132, 0.12, 0.7), 0, 0.5],
      [() => noise('dl2', 0.09, 2100, 400, (t) => Math.exp(-t * 60)), 0, 0.5],
    ),
  touche: () => mix('touche', 0.25, [() => glass(1180, 0.25), 0, 0.5]),
  ouvre: () =>
    mix(
      'ouvre',
      0.6,
      [() => noise('pg', 0.34, 5200, 700, (t) => Math.sin(Math.min(1, t / 0.34) * Math.PI) ** 2), 0, 0.5],
      [() => glass(784, 0.5), 0.06, 0.35],
    ),
  ferme: () =>
    mix(
      'ferme',
      0.5,
      [() => noise('pg2', 0.28, 3600, 500, (t) => Math.sin(Math.min(1, t / 0.28) * Math.PI) ** 2), 0, 0.5],
      [() => glass(588, 0.4), 0.02, 0.3],
    ),
  etoile: () =>
    mix(
      'etoile',
      2.6,
      [() => glass(880), 0],
      [() => glass(1318.5), 0.11],
      [() => glass(1760), 0.22],
      [() => glass(2217), 0.36, 0.6],
    ),
  indice: () => mix('indice', 1.4, [() => pluck(440, 0.7), 0], [() => pluck(660, 0.7), 0.1]),
  non: () => mix('non', 0.7, [() => drum(118, 0.4, 0.1), 0], [() => drum(98, 0.4, 0.1), 0.14, 0.8]),
  gagne: () =>
    mix(
      'gagne',
      3,
      [() => pluck(293.7, 0.8), 0],
      [() => pluck(440, 0.8), 0.13],
      [() => pluck(587.3, 0.8), 0.26],
      [() => pluck(880, 0.8), 0.42],
      [() => glass(1174.7), 0.42, 0.6],
    ),
  burin: () =>
    make('burin', 0.42, (d, sr) => {
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        d[i] =
          0.5 * Math.sin(t * 6.283 * 2350) * Math.exp(-t * 30) +
          0.4 * Math.sin(t * 6.283 * 3710) * Math.exp(-t * 44) +
          0.6 * (R() * 2 - 1) * Math.exp(-t * 120) +
          0.4 * Math.sin(t * 6.283 * 210) * Math.exp(-t * 60);
      }
      norm(d, 0.7);
    }),
  verse: () =>
    make('verse', 1.6, (d, sr) => {
      let a = 0,
        b = 0,
        c = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          w = R() * 2 - 1;
        a += (w - a) * 0.3;
        b += (a - b) * 0.05;
        if (R() < 0.004) c = 1;
        c *= 0.994;
        d[i] = (a - b) * 0.6 + Math.sin(t * 6.283 * (620 + 500 * Math.sin(t * 23))) * c * 0.22;
      }
      norm(d, 0.6);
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
  bois: () =>
    mix(
      'bois',
      0.5,
      [() => drum(190, 0.3, 0.6), 0],
      [() => noise('bk', 0.2, 1400, 300, (t) => Math.exp(-t * 26)), 0.01, 0.6],
    ),
  craque: () =>
    make('craque', 0.9, (d, sr) => {
      let g = 0,
        a = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        if (R() < 0.006 * (1 - t)) g = 1;
        g *= 0.985;
        a += ((R() * 2 - 1) * g - a) * 0.4;
        d[i] = a * Math.exp(-t * 2);
      }
      norm(d, 0.6);
    }),
  choc: () =>
    mix('choc', 1, [() => drum(62, 0.8, 0.5), 0], [() => noise('ch', 0.5, 700, 60, (t) => Math.exp(-t * 11)), 0, 0.8]),
  porte: () =>
    mix(
      'porte',
      3.4,
      [() => noise('pt', 2.4, 240, 40, (t) => Math.sin(Math.min(1, t / 2.4) * Math.PI)), 0],
      [() => glass(392), 0.9, 0.5],
      [() => glass(587.3), 1.2, 0.5],
      [() => glass(784), 1.5, 0.5],
    ),
  lentille: () => mix('lentille', 1.2, [() => glass(1046), 0, 0.6], [() => glass(1568), 0.07, 0.5]),
  ana: () =>
    make('ana', 1.5, (d, sr) => {
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          k = t / 1.5;
        d[i] =
          Math.sin(t * 6.283 * (220 + 900 * k * k)) *
          Math.sin(k * Math.PI) *
          (0.6 + 0.4 * Math.sin(t * 6.283 * (9 + 30 * k)));
      }
      norm(d, 0.45);
    }),
  signe: () => noise('signe', 0.5, 2300, 500, (t) => Math.sin(Math.min(1, t * 2) * Math.PI)),
  eau: () =>
    mix(
      'eau',
      1.1,
      [() => noise('ea', 0.9, 1500, 200, (t) => Math.exp(-t * 5) * Math.min(1, t * 40)), 0],
      [() => drum(90, 0.3, 0.1), 0, 0.4],
    ),
  voile: () =>
    noise('voile', 0.9, 900, 80, (t) => Math.sin(Math.min(1, t / 0.9) * Math.PI) * (0.6 + 0.4 * Math.sin(t * 46))),
  oiseau: () =>
    make('oiseau', 0.7, (d, sr) => {
      let p = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          c = (t * 7) % 1,
          f = 3300 + 900 * Math.sin(c * 6.283) + 500 * Math.sin(t * 9);
        p += f / sr;
        d[i] = Math.sin(p * 6.283) * Math.sin(c * Math.PI) ** 2 * (t < 0.55 ? 1 : 0);
      }
      norm(d, 0.3);
    }),
  ane: () =>
    make('ane', 1.3, (d, sr) => {
      let p = 0,
        l = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr,
          c = (t * 2.6) % 1,
          f = c < 0.5 ? 420 : 210;
        p += f / sr;
        p -= Math.floor(p);
        const s = (p * 2 - 1) * 0.6 + (R() * 2 - 1) * 0.4;
        l += (s - l) * 0.2;
        d[i] = l * Math.sin(c * 2 * Math.PI) ** 2 * (1 - t / 1.3);
      }
      norm(d, 0.4);
    }),
};
export type Sfx = keyof typeof S;
export function sfx(name: string, o: { v?: number; r?: number; pan?: number; wet?: number; at?: number } = {}) {
  if (!ac || ac.state !== 'running' || !S[name] || settings.value.sfx <= 0) return;
  const b = ac.createBufferSource();
  b.buffer = S[name]!();
  b.playbackRate.value = o.r ?? 1;
  const g = ac.createGain();
  g.gain.value = o.v ?? 0.6;
  let n: AudioNode = b.connect(g);
  if (o.pan) {
    const p = ac.createStereoPanner();
    p.pan.value = clamp(o.pan, -1, 1);
    n = n.connect(p);
  }
  n.connect(bus.sfx);
  if (o.wet) {
    const w = ac.createGain();
    w.gain.value = o.wet * settings.value.sfx;
    n.connect(w).connect(verb);
  }
  b.start(ac.currentTime + (o.at ?? 0));
}
/** Bruit continu réglable : glissement, eau, vent. */
export function loop(name: string, v = 0, to: 'sfx' | 'amb' = 'sfx') {
  if (!ac) return { set() {}, stop() {} };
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
      g.gain.setTargetAtTime(x, c.currentTime, 0.08);
      b.playbackRate.setTargetAtTime(r, c.currentTime, 0.1);
    },
    stop: () => {
      g.gain.setTargetAtTime(0, c.currentTime, 0.2);
      try {
        b.stop(c.currentTime + 1);
      } catch {
        /* déjà arrêté */
      }
    },
  };
}

/* ---------- ambiances ---------- */
const seamless = (d: Float32Array) => {
  const n = Math.floor(d.length * 0.12);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    d[i] = d[i]! * Math.sqrt(k) + d[d.length - n + i]! * Math.sqrt(1 - k);
  }
};
const AMB: Record<string, Mk> = {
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
  foule: () =>
    make('foule', 8, (d, sr) => {
      const v = Array.from({ length: 14 }, () => ({
        f: 95 + R() * 120,
        p: R(),
        s: 2.2 + R() * 3.4,
        o: R() * 9,
        fm: 350 + R() * 500,
        a: 0,
        b: 0,
        on: 0.4 + R(),
      }));
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        let s = 0;
        for (const q of v) {
          q.p += (q.f * (1 + 0.1 * Math.sin(t * q.s + q.o))) / sr;
          q.p -= Math.floor(q.p);
          const e = Math.max(0, Math.sin(t * q.s * 2.1 + q.o)) * Math.max(0, Math.sin(t * q.on + q.o * 2));
          const x = (q.p < 0.3 ? 1 : -0.4) * e + (R() - 0.5) * 0.2 * e,
            r = 0.982,
            w = (2 * Math.PI * (q.fm + 260 * Math.sin(t * q.s * 1.7))) / sr;
          const y = x * 0.02 + 2 * r * Math.cos(w) * q.a - r * r * q.b;
          q.b = q.a;
          q.a = y;
          s += y;
        }
        d[i] = s;
      }
      seamless(d);
      norm(d, 0.5);
    }),
  nuit: () =>
    make('nuit', 8, (d, sr) => {
      let a = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        a += (R() * 2 - 1 - a) * 0.006;
        d[i] =
          a * 4 +
          0.03 * Math.sin(t * 6.283 * 98) * (0.6 + 0.4 * Math.sin((t / 8) * 6.283)) +
          0.02 * Math.sin(t * 6.283 * 147.25);
      }
      seamless(d);
      norm(d, 0.4);
    }),
};
let amb: { n: string; l: ReturnType<typeof loop> }[] = [];
export function ambience(l: Record<string, number>) {
  for (const a of amb) if (!(a.n in l)) a.l.stop();
  amb = amb.filter((a) => a.n in l);
  for (const n in l) {
    const a = amb.find((q) => q.n === n);
    if (a) a.l.set(l[n]!);
    else if (ac) amb.push({ n, l: loop(n, l[n]!, 'amb') });
  }
}

/* ---------- musique : phrases écrites, enchaînées librement ---------- */
type Tune = 'biblio' | 'gizeh' | 'nil' | 'halage' | 'calme' | null;
let tune: Tune = null,
  nextAt = 0,
  bar = 0,
  timer = 0;
const N = (m: number) => 440 * 2 ** ((m - 69) / 12);
function note(b: AudioBuffer, at: number, v: number, w = 0.5, pan = 0) {
  const s = ac!.createBufferSource();
  s.buffer = b;
  const g = ac!.createGain();
  g.gain.value = v;
  let n: AudioNode = s.connect(g);
  if (pan) {
    const p = ac!.createStereoPanner();
    p.pan.value = pan;
    n = n.connect(p);
  }
  n.connect(bus.music);
  if (w) {
    const q = ac!.createGain();
    q.gain.value = w * 1.6;
    n.connect(q).connect(mwet);
  }
  s.start(Math.max(at, ac!.currentTime));
}
const BIB = [
    [50, 57, 61, 64, 66],
    [47, 54, 59, 62, 66],
    [43, 55, 59, 62, 69],
    [45, 57, 59, 64, 69],
  ],
  MB = [
    [74, 0, 78, 0, 81, 0, 76, 0],
    [0, 73, 0, 78, 0, 0, 74, 0],
    [81, 0, 0, 79, 0, 78, 0, 74],
    [0, 0, 76, 0, 71, 0, 69, 0],
    [86, 0, 81, 0, 0, 78, 0, 0],
  ];
const GIZ = [
    [38, 50, 57, 62, 57, 65],
    [38, 50, 57, 60, 57, 64],
    [36, 48, 55, 60, 55, 64],
    [41, 53, 57, 60, 57, 65],
  ],
  MG: [number, number, number][][] = [
    [
      [74, 0, 2],
      [77, 2, 1],
      [76, 3, 1],
      [74, 4, 2],
    ],
    [
      [69, 0, 1],
      [72, 1, 1],
      [74, 2, 3],
      [72, 5, 1],
    ],
    [
      [81, 0, 2],
      [79, 2, 1],
      [77, 3, 1],
      [74, 4, 2],
    ],
    [
      [77, 0, 1],
      [76, 1, 1],
      [72, 2, 2],
      [69, 4, 2],
    ],
    [
      [74, 0, 3],
      [69, 3, 3],
    ],
  ];
const NIL = [
    [43, 55, 59, 62, 67, 62],
    [40, 52, 59, 64, 67, 64],
    [45, 57, 60, 64, 69, 64],
    [38, 50, 57, 62, 66, 62],
  ],
  MN: [number, number, number][][] = [
    [
      [79, 0, 3],
      [78, 3, 1],
      [74, 4, 2],
    ],
    [
      [76, 0, 2],
      [74, 2, 1],
      [71, 3, 3],
    ],
    [
      [83, 0, 2],
      [81, 2, 2],
      [79, 4, 2],
    ],
    [[74, 0, 4]],
  ];
function schedule() {
  if (!ac || !tune || ac.state !== 'running') return;
  if (nextAt < ac.currentTime - 0.3) nextAt = ac.currentTime + 0.1;
  /* au retour d'une pause, on repart d'ici sans rattraper les mesures manquées */ while (
    nextAt <
    ac.currentTime + 1.4
  ) {
    const t = nextAt,
      r = R;
    let len = 4;
    if (tune === 'biblio' || tune === 'calme') {
      len = 6.4;
      const c = BIB[bar % 4]!,
        st = len / 8;
      note(pad(N(c[0]!), 9), t, 0.2, 0.3);
      note(pad(N(c[2]!), 9), t + 0.4, 0.12, 0.4, 0.3);
      const m = MB[r.int(0, MB.length - 1)]!;
      if (tune === 'biblio' && bar % 3 !== 2)
        m.forEach((q, i) => {
          if (q) note(glass(N(q)), t + i * st + r.range(-0.02, 0.02), 0.16 * r.range(0.7, 1), 0.7, r.range(-0.5, 0.5));
        });
      for (let i = 1; i < 4; i++)
        if (r() < 0.62) note(glass(N(c[i + 1]!)), t + i * st * 2 + 0.05, 0.075, 0.6, r.range(-0.6, 0.6));
    } else if (tune === 'gizeh' || tune === 'nil') {
      const G = tune === 'gizeh',
        C = G ? GIZ : NIL,
        st = G ? 0.36 : 0.33;
      len = st * 12;
      const c = C[Math.floor(bar / 2) % 4]!;
      for (let k = 0; k < 2; k++)
        c.forEach((q, i) => {
          if (i === 0 || r() < 0.86)
            note(
              pluck(N(q), 0.42),
              t + (k * 6 + i) * st + r.range(-0.012, 0.014),
              (i === 0 ? 0.3 : 0.17) * r.range(0.8, 1),
              0.34,
              -0.2 + i * 0.09,
            );
        });
      if (bar % 4 !== 3) {
        const P = G ? MG : MN;
        for (let k = 0; k < 2; k++)
          if (r() < (k ? 0.6 : 0.8))
            for (const [q, at, d] of r.pick(P))
              note(flute(N(q), Math.max(0.7, d * st * 1.15)), t + (k * 6 + at) * st + 0.02, 0.135, 0.6, 0.22);
      }
      if (G && bar % 2) {
        note(drum(84, 0.7, 0.12), t, 0.24, 0.25);
        note(drum(168, 0.4, 0.5), t + st * 4, 0.1, 0.25, 0.2);
        note(drum(84, 0.7, 0.12), t + st * 6, 0.18, 0.25);
        note(drum(168, 0.4, 0.5), t + st * 9, 0.11, 0.25, 0.2);
      }
    } else {
      const st = 0.5;
      len = st * 8;
      note(drum(70, 0.7, 0.3), t, 0.5, 0.2);
      note(drum(150, 0.4, 0.5), t + st * 2, 0.2, 0.2, 0.2);
      note(drum(70, 0.7, 0.3), t + st * 4, 0.5, 0.2);
      note(drum(150, 0.4, 0.5), t + st * 6, 0.2, 0.2, 0.2);
      note(drum(150, 0.4, 0.5), t + st * 7, 0.14, 0.2, 0.2);
      const L = [
          [110, 'o'],
          [146.8, 'e'],
          [130.8, 'o'],
          [110, 'e'],
        ] as const,
        [f, w] = L[bar % 4]!;
      note(voix(f, 0.95, w), t, 0.34, 0.35);
      note(voix(f * (bar % 2 ? 1.5 : 1.335), 0.8, 'o'), t + st * 4, 0.24, 0.4, 0.2);
      if (bar % 2 === 0)
        for (const [q, at] of [
          [50, 0],
          [57, 2],
          [62, 3],
          [57, 5],
        ] as const)
          note(pluck(N(q), 0.6), t + at * st, 0.16, 0.3, -0.3);
    }
    nextAt += len;
    bar++;
  }
}
export function music(n: Tune, fade = 1.2) {
  if (n === tune) return;
  tune = n;
  if (!ac) return;
  const t = ac.currentTime;
  for (const q of [bus.music, mwet]) {
    q.gain.cancelScheduledValues(t);
    q.gain.setTargetAtTime(0.0001, t, fade / 4);
  }
  setTimeout(() => {
    if (!ac) return;
    nextAt = ac.currentTime + 0.25;
    bar = 0;
    volumes();
  }, fade * 1000);
  clearInterval(timer);
  timer = setInterval(schedule, 250) as unknown as number;
}

/* ---------- voix de la Gardienne ---------- */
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
/** Joue une réplique. Rend sa durée en secondes, ou 0 si la voix est coupée ou absente. */
export async function speak(id: string): Promise<number> {
  hush();
  if (!ac || settings.value.voice <= 0) return 0;
  try {
    const u = `voix/${settings.value.lang}/${id}.m4a`;
    let b = cache.get(u);
    if (!b) {
      const r = await fetch(u);
      if (!r.ok) return 0;
      b = await ac.decodeAudioData(await r.arrayBuffer());
      cache.set(u, b);
    }
    hush();
    const s = ac.createBufferSource();
    s.buffer = b;
    s.connect(bus.voice);
    const w = ac.createGain();
    w.gain.value = 0.22 * settings.value.voice;
    s.connect(w).connect(verb);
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
  schedule,
  setup,
  volumes,
  S,
  AMB,
  setTune: (n: Tune) => {
    tune = n;
    nextAt = 0.1;
    bar = 0;
  },
};
