/* Le son : tout est calculé sur l'appareil au premier toucher. Chocs de bois et de bronze, chaînes, eau, feu,
   sifflet de la chouette, et quelques notes de lyre. Rien n'est enregistré, rien ne prétend être d'époque. */
import { clamp, rng } from '../moteur/calcul.ts';

type Mode = readonly [hz: number, force: number, duree: number];
const R = rng(11);
let ac: AudioContext | null = null,
  sec: GainNode,
  salle: GainNode,
  mus: GainNode,
  coupe = false;
const T: Record<string, AudioBuffer> = {};
/** Équilibre entre les sons : un sifflet tenu s'entend bien plus qu'un choc de même hauteur d'onde. */
const DOSE: Record<string, number> = {
    hou: 0.42,
    piece: 0.6,
    anneau: 0.75,
    tic: 0.8,
    clac: 1.15,
    bute: 1.1,
    bois: 1.1,
  },
  VIBRE: Record<string, number> = { cran: 4, bute: 7, clac: 12, lourd: 28 };
/** Ce qui a été joué : les essais automatiques le lisent. */
export const entendu: Record<string, number> = {};

const tampon = (d: number, f: (x: Float32Array, sr: number) => void) => {
  const sr = ac!.sampleRate,
    b = ac!.createBuffer(1, Math.ceil(d * sr), sr),
    x = b.getChannelData(0);
  f(x, sr);
  return b;
};
const norme = (x: Float32Array, v = 0.9) => {
  let m = 0;
  for (const a of x) m = Math.max(m, Math.abs(a));
  if (m) for (let i = 0; i < x.length; i++) x[i]! *= v / m;
};
/** Un choc : des modes qui s'éteignent, plus un claquement de bruit. */
function choc(modes: readonly Mode[], bruit = 0.5, db = 0.008, lp = 1, t0 = 0) {
  return (x: Float32Array, sr: number) => {
    const o = Math.floor(t0 * sr);
    let y = 0;
    for (const [hz, a, d] of modes) {
      const w = (2 * Math.PI * hz) / sr,
        k = Math.exp(-1 / (d * sr)),
        p = R() * 0.6;
      let e = a;
      for (let i = o; i < x.length && e > 1e-4; i++) {
        x[i]! += Math.sin(w * (i - o) + p) * e * Math.min(1, (i - o) / 24);
        e *= k;
      }
    }
    for (let i = o; i < x.length; i++) {
      const e = Math.exp(-(i - o) / sr / db);
      if (e < 1e-3) break;
      y += ((R() * 2 - 1) * bruit * e - y) * lp;
      x[i]! += y;
    }
  };
}
const RECETTES: Record<string, () => AudioBuffer> = {
  cran: () =>
    tampon(
      0.14,
      choc(
        [
          [2140, 0.5, 0.018],
          [3420, 0.35, 0.013],
          [910, 0.45, 0.026],
        ],
        0.5,
        0.003,
      ),
    ),
  clac: () =>
    tampon(
      0.6,
      choc(
        [
          [412, 0.9, 0.09],
          [1130, 0.55, 0.075],
          [2240, 0.35, 0.06],
          [3310, 0.2, 0.05],
          [168, 0.6, 0.06],
        ],
        0.8,
        0.008,
      ),
    ),
  bute: () =>
    tampon(
      0.3,
      choc(
        [
          [230, 0.9, 0.045],
          [610, 0.5, 0.035],
          [1480, 0.25, 0.03],
        ],
        0.5,
        0.006,
      ),
    ),
  lourd: () =>
    tampon(
      1.6,
      choc(
        [
          [58, 1, 0.34],
          [94, 0.8, 0.26],
          [181, 0.5, 0.15],
          [402, 0.3, 0.1],
          [930, 0.12, 0.08],
        ],
        0.9,
        0.05,
        0.22,
      ),
    ),
  bois: () =>
    tampon(
      0.35,
      choc(
        [
          [205, 1, 0.055],
          [478, 0.55, 0.04],
          [820, 0.3, 0.028],
          [1390, 0.12, 0.02],
        ],
        0.35,
        0.005,
      ),
    ),
  piece: () =>
    tampon(
      1.1,
      choc(
        [
          [3140, 0.6, 0.34],
          [5230, 0.45, 0.26],
          [7900, 0.2, 0.15],
          [2210, 0.18, 0.2],
        ],
        0.3,
        0.002,
      ),
    ),
  anneau: () =>
    tampon(
      1.5,
      choc(
        [
          [1238, 0.5, 0.5],
          [2790, 0.35, 0.34],
          [4310, 0.2, 0.2],
          [620, 0.3, 0.3],
        ],
        0.35,
        0.003,
      ),
    ),
  gong: () =>
    tampon(
      4.5,
      choc(
        [
          [146.8, 0.9, 1.7],
          [220.4, 0.5, 1.4],
          [293.9, 0.5, 1.3],
          [441, 0.3, 0.9],
          [588, 0.2, 0.7],
          [1180, 0.06, 0.4],
        ],
        0.25,
        0.02,
        0.4,
      ),
    ),
  chaine: () =>
    tampon(1, (x, sr) => {
      for (let i = 0; i < 15; i++) {
        const f = 1700 + R() * 2600,
          a = 0.3 + R() * 0.7;
        choc(
          [
            [f, a, 0.028],
            [f * 1.57, a * 0.6, 0.02],
          ],
          0.3 * a,
          0.002,
          1,
          0.02 + i * 0.05 + R() * 0.04,
        )(x, sr);
      }
    }),
  griffe: () =>
    tampon(0.3, (x, sr) => {
      for (const t of [0, 0.03, 0.052])
        choc(
          [
            [1900 + R() * 900, 0.6, 0.012],
            [640, 0.5, 0.02],
          ],
          0.4,
          0.002,
          1,
          t,
        )(x, sr);
    }),
  bec: () =>
    tampon(
      0.25,
      choc(
        [
          [760, 0.8, 0.03],
          [1680, 0.6, 0.022],
          [2950, 0.3, 0.015],
        ],
        0.4,
        0.003,
      ),
    ),
  goutte: () =>
    tampon(0.16, (x, sr) => {
      let p = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / sr;
        p += (2 * Math.PI * (720 + 5200 * t)) / sr;
        x[i] = Math.sin(p) * Math.exp(-t / 0.028) * Math.min(1, t * 900);
      }
    }),
  aile: () =>
    tampon(0.26, (x, sr) => {
      let a = 0,
        b = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / x.length;
        a += (R() * 2 - 1 - a) * 0.16;
        b += (a - b) * 0.03;
        x[i] = (a - b) * Math.sin(Math.PI * Math.min(1, t * 1.4)) ** 2 * (1 - t);
      }
      void sr;
    }),
  flamme: () =>
    tampon(1.3, (x) => {
      let a = 0,
        b = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / x.length,
          k = 0.02 + 0.2 * Math.exp(-t * 7);
        a += (R() * 2 - 1 - a) * k;
        b += (a - b) * 0.004;
        x[i] = (a - b) * Math.min(1, t * 22) * (1 - t) ** 2.2 * (1 + 0.35 * Math.sin(t * 130));
      }
    }),
  // un sifflet d'automate : l'air dans un tuyau, deux notes
  hou: () =>
    tampon(1.15, (x, sr) => {
      let p = 0,
        a = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / sr,
          n2 = t > 0.42,
          u = n2 ? t - 0.42 : t,
          d = n2 ? 0.62 : 0.3,
          e = u < d ? Math.min(1, u / 0.045) * Math.min(1, (d - u) / 0.16) : 0,
          f = (n2 ? 392 : 440) * (1 + 0.012 * Math.sin(t * 34) - 0.05 * Math.exp(-u / 0.03));
        p += (2 * Math.PI * f) / sr;
        a += (R() * 2 - 1 - a) * 0.12;
        x[i] = e * (Math.sin(p) + 0.22 * Math.sin(2 * p) + 0.1 * Math.sin(3 * p) + a * 0.5);
      }
    }),
  tic: () =>
    tampon(
      0.5,
      choc(
        [
          [1760, 0.5, 0.12],
          [2640, 0.3, 0.08],
          [3520, 0.15, 0.05],
        ],
        0.1,
        0.002,
      ),
    ),
  // gonds qui grincent : le frottement colle, puis lâche
  grince: () =>
    tampon(1.5, (x, sr) => {
      const y = new Float32Array(x.length);
      for (let t = 0; t < 1.3;) {
        y[Math.floor(t * sr)] = (0.4 + R() * 0.6) * Math.sin(Math.PI * Math.min(1, t / 1.3)) ** 0.7;
        t += 1 / (62 + 105 * t + R() * 14);
      }
      for (const [f, r] of [
        [540, 0.992],
        [1130, 0.988],
        [1920, 0.982],
      ] as const) {
        const c = 2 * r * Math.cos((2 * Math.PI * f) / sr);
        let a = 0,
          b = 0;
        for (let i = 0; i < x.length; i++) {
          const v = y[i]! + c * a - r * r * b;
          b = a;
          a = v;
          x[i]! += v;
        }
      }
    }),
  // corde de lyre : une ligne à retard filtrée
  corde: () =>
    tampon(3.4, (x, sr) => {
      const n = Math.round(sr / 220),
        l = Float32Array.from({ length: n }, (_, i) => (R() * 2 - 1) * (0.6 + 0.4 * Math.sin((i / n) * Math.PI)));
      let q = 0;
      for (let i = 0; i < n; i++) l[i] = q += (l[i]! - q) * 0.55;
      for (let i = 0; i < x.length; i++) {
        const j = i % n;
        x[i] = l[j]!;
        l[j] = (l[j]! * 0.5 + l[(j + 1) % n]! * 0.5) * 0.9972;
      }
      for (let i = 0; i < 60; i++) x[i]! *= i / 60;
    }),
  // boucles
  souffle: () =>
    tampon(2.5, (x) => {
      for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1;
    }),
  eau: () =>
    tampon(2.4, (x, sr) => {
      for (let k = 0; k < 420; k++) {
        const o = Math.floor(R() * x.length),
          f = 380 + R() * R() * 2400,
          d = 0.006 + R() * 0.026,
          a = 0.2 + R() * 0.8;
        let p = 0;
        for (let i = 0; i < d * 6 * sr; i++) {
          const t = i / sr;
          p += (2 * Math.PI * f * (1 + t * 9)) / sr;
          x[(o + i) % x.length]! += Math.sin(p) * a * Math.exp(-t / d) * Math.min(1, t * 1500);
        }
      }
    }),
  feu: () =>
    tampon(3, (x, sr) => {
      let a = 0;
      for (let i = 0; i < x.length; i++) {
        a += (R() * 2 - 1 - a) * 0.03;
        x[i] = a * 0.5;
      }
      for (let k = 0; k < 40; k++) {
        const o = Math.floor(R() * x.length),
          v = R() ** 3;
        for (let i = 0; i < 0.012 * sr; i++) x[(o + i) % x.length]! += (R() * 2 - 1) * v * Math.exp(-i / (0.0018 * sr));
      }
    }),
};
/** À appeler dans un geste : iPhone n'autorise le son qu'après un toucher. */
export function debloque() {
  if (!ac) {
    if (!globalThis.AudioContext) return;
    ac = new AudioContext({ latencyHint: 'interactive' });
    const c = ac,
      out = c.createDynamicsCompressor();
    out.threshold.value = -14;
    out.ratio.value = 5;
    out.connect(c.destination);
    sec = c.createGain();
    mus = c.createGain();
    salle = c.createGain();
    const verb = c.createConvolver(),
      n = c.sampleRate * 1.9,
      b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      let q = 0;
      for (let i = 0; i < n; i++) {
        q += (R() * 2 - 1 - q) * (0.75 - 0.6 * (i / n));
        d[i] = q * (1 - i / n) ** 3.2;
      }
    }
    verb.buffer = b;
    salle.gain.value = 0.26;
    salle.connect(verb).connect(out);
    sec.connect(out);
    sec.connect(salle);
    mus.connect(out);
    mus.connect(salle);
    regle(coupe);
    // les sons les plus proches d'abord, les autres quand le téléphone a le temps
    const noms = Object.keys(RECETTES);
    const suite = () => {
      const k = noms.shift();
      if (!k) return;
      fait(k);
      setTimeout(suite, 12);
    };
    fait('flamme');
    setTimeout(suite, 60);
  }
  if (ac.state !== 'running') void ac.resume().catch(() => {});
}
function fait(k: string) {
  if (!T[k]) {
    T[k] = RECETTES[k]!();
    const x = T[k].getChannelData(0);
    // retire la composante continue, qui ferait claquer le haut-parleur
    for (let i = 0, a = 0, b = 0; i < x.length; i++) {
      const v = x[i]!;
      b = v - a + 0.996 * b;
      a = v;
      x[i] = b;
    }
    norme(x);
  }
  return T[k];
}
export function regle(silence: boolean) {
  coupe = silence;
  if (!ac) return;
  sec.gain.setTargetAtTime(silence ? 0 : 0.9, ac.currentTime, 0.04);
  mus.gain.setTargetAtTime(silence ? 0 : 0.55, ac.currentTime, 0.1);
}
let enPause = false;
const reveille = () => {
  if (ac && !enPause && !document.hidden && ac.state !== 'running') void ac.resume().catch(() => {});
};
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => (document.hidden ? void ac?.suspend() : reveille()));
  // iPhone n'accorde le son qu'à la fin d'un toucher, et le coupe après un appel : on redemande à chaque doigt levé
  for (const n of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(n, reveille, true);
}
/** Jeu en pause : tout se tait, et reprend au même endroit. */
export function pause(oui: boolean) {
  enPause = oui;
  if (oui) void ac?.suspend();
  else reveille();
}
/** Fin du chapitre : les bruits s'éteignent, le bourdon reste un moment. */
export function apaise() {
  if (!ac) return;
  for (const b of flots.values()) b.g.gain.setTargetAtTime(0, ac.currentTime, 0.8);
  bourdon?.g.gain.setTargetAtTime(0.12, ac.currentTime, 2);
}
/** Un son bref. v : force ; h : hauteur ; dans : retard en secondes. */
export function joue(n: string, v = 1, h = 1, dans = 0, vers: 'sec' | 'mus' = 'sec') {
  entendu[n] = (entendu[n] ?? 0) + 1;
  if (!ac || ac.state === 'closed') return;
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = fait(n);
  s.playbackRate.value = h * (vers === 'mus' ? 1 : 0.97 + R() * 0.06);
  g.gain.value = v * (DOSE[n] ?? 1);
  s.connect(g).connect(vers === 'mus' ? mus : sec);
  s.start(ac.currentTime + dans);
  // sur Android, le choc se sent aussi dans la main ; l'iPhone ne le permet pas à une page
  const ms = VIBRE[n];
  if (ms && !coupe && 'vibrate' in navigator) navigator.vibrate(ms);
}
const flots = new Map<string, { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode; v: number }>();
/** Un son qui dure : on règle sa force et sa hauteur à chaque image. */
export function continu(
  n: string,
  v: number,
  hz = 1200,
  q = 0.8,
  src = 'souffle',
  type: BiquadFilterType = 'bandpass',
) {
  if (!ac) return;
  let b = flots.get(n);
  if (!b) {
    if (v < 0.002) return;
    const s = ac.createBufferSource(),
      g = ac.createGain(),
      f = ac.createBiquadFilter();
    s.buffer = fait(src);
    s.loop = true;
    f.type = type;
    g.gain.value = 0;
    s.connect(f).connect(g).connect(sec);
    s.start(0, R() * 2);
    b = { g, f, s, v: 0 };
    flots.set(n, b);
  }
  v = clamp(v, 0, 1.5);
  if (Math.abs(v - b.v) < 0.004 && v > 0) return;
  b.v = v;
  b.g.gain.setTargetAtTime(v, ac.currentTime, 0.035);
  b.f.frequency.setTargetAtTime(hz, ac.currentTime, 0.04);
  b.f.Q.value = q;
}
/** Note de lyre, en demi-tons autour du la 220. */
export const lyre = (d: number, v = 0.5, dans = 0) => joue('corde', v, 2 ** (d / 12), dans, 'mus');
/** Petites phrases : trouvé, avancé, réussi. */
export const phrase = {
  bien: () => [5, 12, 17].forEach((d, i) => lyre(d, 0.42, i * 0.09)),
  pas: () => [0, 7].forEach((d, i) => lyre(d, 0.36, i * 0.11)),
  grand: () => [-7, 0, 5, 8, 12, 17, 20, 24].forEach((d, i) => lyre(d, 0.5, i * 0.13)),
  doute: () => [3, 2].forEach((d, i) => lyre(d - 7, 0.34, i * 0.2)),
};
let prochain = 2,
  bourdon: { g: GainNode; o: OscillatorNode[] } | null = null;
/** Musique de fond : un bourdon et des notes rares. k : présence, de 0 à 1. */
export function musique(dt: number, k: number) {
  if (!ac) return;
  if (!bourdon) {
    const g = ac.createGain(),
      f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    g.gain.value = 0;
    const o = [73.4, 73.8, 110.1].map((hz, i) => {
      const x = ac!.createOscillator(),
        q = ac!.createGain();
      x.type = i < 2 ? 'sawtooth' : 'triangle';
      x.frequency.value = hz;
      q.gain.value = i < 2 ? 0.1 : 0.12;
      x.connect(q).connect(f);
      x.start();
      return x;
    });
    f.connect(g).connect(mus);
    bourdon = { g, o };
  }
  bourdon.g.gain.setTargetAtTime(k * 0.42, ac.currentTime, 1.2);
  prochain -= dt;
  if (prochain < 0 && k > 0.05) {
    // mode de ré, sans tierce majeure ; phrases de une à trois notes
    const G = [-7, -5, -4, 0, 2, 3, 5, 7, 8, 12],
      n = 1 + Math.floor(R() * 3);
    let i = Math.floor(R() * 7);
    for (let j = 0; j < n; j++) {
      lyre(G[clamp(i, 0, G.length - 1)]!, (0.13 + 0.1 * R()) * k, j * (0.24 + 0.2 * R()));
      i += R() < 0.5 ? 1 : -1;
    }
    prochain = 3 + R() * 4.5;
  }
}
/** Pour les essais : fabrique tous les sons et rend leur durée et leur niveau. */
export function _mesure() {
  debloque();
  return Object.keys(RECETTES).map((k) => {
    const x = fait(k).getChannelData(0);
    let e = 0,
      m = 0;
    for (const a of x) {
      e += a * a;
      m = Math.max(m, Math.abs(a));
    }
    return {
      k,
      d: +(x.length / ac!.sampleRate).toFixed(2),
      max: +m.toFixed(2),
      rms: +Math.sqrt(e / x.length).toFixed(3),
      fini: x.every(Number.isFinite),
    };
  });
}
