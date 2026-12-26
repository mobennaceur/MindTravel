/* Le moteur du son : démarre au premier toucher, joue les bruits, tient la musique. La musique gagne des instruments à mesure que la couleur revient. */
import { reglages } from '../jeu/memoire.ts';
import { RECETTES } from './sons.ts';

let ac: AudioContext | null = null,
  sec: GainNode,
  mus: GainNode,
  salle: GainNode,
  enPause = false,
  minuterie = 0,
  pannes = 0;
let T: Record<string, AudioBuffer> = {};
/** Ce qui a cassé le son, pour le journal. */
export let raison = '';
/** Le son ne doit jamais empêcher de jouer. S'il casse, tout ce qui le concerne est jeté et le jeu continue ; le toucher suivant le remonte,
    trois fois au plus. Vu sur un iPhone simulé : une erreur du son arrêtait le toucher qui l'avait réveillé, et plus rien ne répondait. */
function sans_risque<A extends unknown[]>(f: (...a: A) => void) {
  return (...a: A) => {
    if (pannes > 3) return;
    try {
      f(...a);
    } catch (e) {
      pannes++;
      raison = `son, panne ${pannes} : ${(e as Error)?.message ?? e}`;
      clearInterval(minuterie);
      const c = ac;
      ac = null;
      T = {};
      try {
        void c?.close().catch(() => {});
      } catch {
        /* déjà fermé */
      }
    }
  };
}
/** Ce qui a été joué : les essais automatiques le lisent. */
export const entendu: Record<string, number> = {};
const dernier: Record<string, number> = {};
/** Écart minimal entre deux fois le même bruit, en secondes. */
const ECART: Record<string, number> = {
  toc: 0.05,
  touche: 0.035,
  ramasse: 0.03,
  jet: 0.05,
  casse: 0.03,
  tesselle: 0.045,
  pierre: 0.05,
  geanttouche: 0.05,
  nait: 0.06,
  compte: 0.03,
};

function fait(n: string) {
  if (T[n]) return T[n];
  const [d, , f] = RECETTES[n],
    sr = ac!.sampleRate,
    t = ac!.createBuffer(1, Math.ceil(d * sr), sr),
    x = t.getChannelData(0);
  f(x, sr);
  // sans composante continue, même force pour tous, et une fin qui ne claque pas
  let a = 0,
    b = 0,
    m = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    b = v - a + 0.996 * b;
    a = v;
    x[i] = b;
    m = Math.max(m, Math.abs(b));
  }
  const q = Math.min(x.length, Math.floor(sr * 0.012));
  if (m) for (let i = 0; i < x.length; i++) x[i] *= (0.9 / m) * Math.min(1, (x.length - i) / q);
  return (T[n] = t);
}
/** Une carte son peut annoncer une fréquence que le navigateur refuse ensuite pour ses propres sons : on lui en impose alors une. */
function contexte() {
  const c = new AudioContext({ latencyHint: 'interactive' });
  if (c.sampleRate >= 8000 && c.sampleRate <= 96000) return c;
  void c.close().catch(() => {});
  return new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 });
}
/** À appeler dans un geste : l'iPhone n'autorise le son qu'après un toucher. */
export const debloque = sans_risque(() => {
  if (!ac) {
    if (!globalThis.AudioContext) return;
    const c = contexte(),
      sortie = c.createDynamicsCompressor(),
      plafond = c.createDynamicsCompressor(),
      niveau = c.createGain(),
      arrondi = c.createWaveShaper(),
      courbe = new Float32Array(1025);
    sortie.threshold.value = -15;
    sortie.ratio.value = 5;
    sortie.attack.value = 0.004;
    sortie.release.value = 0.16;
    // un compresseur du navigateur remonte le niveau de lui-même : on le rabaisse, puis on interdit de dépasser
    niveau.gain.value = 0.58;
    plafond.threshold.value = -4;
    plafond.knee.value = 0;
    plafond.ratio.value = 20;
    plafond.attack.value = 0.001;
    plafond.release.value = 0.07;
    // ce qui passe encore, une attaque très brève, est arrondi au lieu de claquer
    for (let i = 0; i < 1025; i++) {
      const v = i / 512 - 1,
        a = Math.abs(v);
      courbe[i] = Math.sign(v) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
    }
    arrondi.curve = courbe;
    sortie.connect(niveau).connect(plafond).connect(arrondi).connect(c.destination);
    sec = c.createGain();
    mus = c.createGain();
    salle = c.createGain();
    const v = c.createConvolver(),
      n = Math.floor(c.sampleRate * 1.3),
      b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      let q = 0;
      for (let i = 0; i < n; i++) {
        q += (Math.random() * 2 - 1 - q) * (0.7 - 0.55 * (i / n));
        d[i] = q * (1 - i / n) ** 3.4;
      }
    }
    v.buffer = b;
    salle.gain.value = 0.16;
    salle.connect(v).connect(sortie);
    for (const g of [sec, mus]) (g.connect(sortie), g.connect(salle));
    // tout est monté : à partir d'ici seulement, le reste du jeu peut s'en servir
    ac = c;
    regle();
    const noms = Object.keys(RECETTES),
      suite = sans_risque(() => {
        const k = noms.shift();
        if (!k || ac !== c) return;
        fait(k);
        setTimeout(suite, 14);
      });
    setTimeout(suite, 30);
    clearInterval(minuterie);
    minuterie = window.setInterval(joueMusique, 40);
  }
  if (ac.state !== 'running' && !enPause) void ac.resume().catch(() => {});
});
export const regle = sans_risque(() => {
  if (!ac) return;
  sec.gain.setTargetAtTime(reglages.son ? 0.9 : 0, ac.currentTime, 0.03);
  mus.gain.setTargetAtTime(reglages.musique ? 0.5 : 0, ac.currentTime, 0.12);
});
const reveille = sans_risque(() => {
  if (ac && !enPause && !document.hidden && ac.state !== 'running') void ac.resume().catch(() => {});
});
const endort = sans_risque(() => void ac?.suspend().catch(() => {}));
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => (document.hidden ? endort() : reveille()));
  // l'iPhone n'accorde le son qu'à la fin d'un toucher, et le coupe après un appel : on redemande à chaque doigt levé
  for (const n of ['pointerup', 'touchend', 'click', 'keydown'])
    document.addEventListener(
      n,
      () => {
        debloque();
        reveille();
      },
      true,
    );
}
/** v : force ; x : place entre -1 et 1 ; n : degré dans la gamme, pour les tesselles. */
export function joue(nom: string, o: { v?: number; x?: number; n?: number; h?: number } = {}) {
  entendu[nom] = (entendu[nom] ?? 0) + 1;
  bruit(nom, o);
}
const bruit = sans_risque((nom: string, o: { v?: number; x?: number; n?: number; h?: number }) => {
  if (!ac || ac.state !== 'running' || !RECETTES[nom] || !reglages.son) return;
  const t = ac.currentTime;
  if (t - (dernier[nom] ?? -9) < (ECART[nom] ?? 0.02)) return;
  dernier[nom] = t;
  if (!T[nom] && nom !== 'bouton' && RECETTES[nom][0] > 1) return void setTimeout(plusTard, 0, nom);
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = fait(nom);
  s.playbackRate.value = o.h ?? (o.n === undefined ? 0.95 + Math.random() * 0.1 : 2 ** (gamme(o.n) / 12));
  g.gain.value = (o.v ?? 1) * RECETTES[nom][1];
  s.connect(g);
  if (o.x && ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = o.x * 0.7;
    g.connect(p).connect(sec);
  } else g.connect(sec);
  s.start();
  if (VIBRE[nom] && 'vibrate' in navigator) navigator.vibrate(VIBRE[nom]);
});
const plusTard = sans_risque((nom: string) => void (ac && fait(nom)));
/** Android seulement : une page n'a pas le droit de faire vibrer un iPhone. */
const VIBRE: Record<string, number> = { onde: 40, stele: 60, ecrase: 40, choc: 30, aie: 25, pret: 12, atterrit: 25 };

// ---- la musique
/** Demi-tons de chaque degré. Carthage : hijaz sur ré. Pompéi : dorien sur ré. */
const GAMMES = { hijaz: [0, 1, 4, 5, 7, 8, 10], dorien: [0, 2, 3, 5, 7, 9, 10] };
type Air = {
  g: keyof typeof GAMMES;
  bpm: number;
  pas: number;
  oud: string[];
  flute: string[];
  basse: string[];
  peau: string[];
  riq: string;
};
/** Une ligne par mesure ; un signe par croche. Chiffres : degrés ; a, b, c… : degrés 10 et plus ; m, n : sous la tonique. */
const AIRS: Record<string, Air> = {
  carthage: {
    g: 'hijaz',
    bpm: 118,
    pas: 8,
    oud: [
      '0.2.3.4.',
      '543.4...',
      '4.3.2.1.',
      '01210...',
      '0.2.3.4.',
      '5.434...',
      '34543212',
      '0...0...',
      '7.6.5.4.',
      '5.434...',
      '4.3.4.5.',
      '4.......',
      '7.6.5.4.',
      '34543...',
      '2.1.2.1.',
      '0.......',
    ],
    flute: [
      '........',
      '....4.5.',
      '4.......',
      '........',
      '........',
      '....4.5.',
      '4...2...',
      '0.......',
      '7.......',
      '5...4...',
      '5.......',
      '4.......',
      '7.......',
      '5...3...',
      '2...1...',
      '0.......',
    ],
    basse: ['0..00.4.', '0..00...', '3..33.4.', '0..00...'],
    peau: ['DT.TD.T.', 'DT.TD.TT'],
    riq: '..x...x.',
  },
  pompei: {
    g: 'dorien',
    bpm: 126,
    pas: 6,
    oud: [
      '0.0234',
      '4.3234',
      '5.4323',
      '2.0...',
      '0.0234',
      '4.5675',
      '4.3212',
      '0.....',
      '7.7654',
      '5.4345',
      '6.5434',
      '2.....',
      '7.7654',
      '5.4323',
      '4.2n12',
      '0.....',
    ],
    flute: [
      '4.....',
      '......',
      '5.4...',
      '2.....',
      '4.....',
      '7.....',
      '4.3...',
      '0.....',
      '7.....',
      '5.....',
      '6.5...',
      '4.....',
      '7.....',
      '5.4...',
      '2.1...',
      '0.....',
    ],
    basse: ['0..4..', '0..4..', '3..5..', '0..4..'],
    peau: ['D.TT.T', 'D.TTTT'],
    riq: 'x.xx.x',
  },
  geant: {
    g: 'hijaz',
    bpm: 150,
    pas: 8,
    oud: ['0.00.010', '0.00.210', '0.00.010', '3.2.1.0.', '4.44.454', '4.44.543', '2.22.321', '0.1.0...'],
    flute: ['........', '........', '7.......', '5.......', '........', '4.......', '5...4...', '1.......'],
    basse: ['00.00.00', '00.00.11', '00.00.00', '33.22.11'],
    peau: ['D.DTD.T.', 'D.DTDTTT'],
    riq: 'xxxxxxxx',
  },
  accueil: {
    g: 'hijaz',
    bpm: 88,
    pas: 8,
    oud: ['0.2.3.4.', '5.434...', '4.3.2.1.', '0.......', '7.6.5.4.', '5.4.3...', '2.1.2.1.', '0.......'],
    flute: ['........', '4.......', '........', '0.......', '7.......', '5.......', '2...1...', '0.......'],
    basse: ['0...4...', '0.......', '3...4...', '0.......'],
    peau: ['D..TD.T.', 'D..TD...'],
    riq: '....x...',
  },
};
let air: Air | null = null,
  veut: Air | null = null,
  pas = 0,
  quand = 0,
  force = 0,
  silence = 0;
const gamme = (n: number, g = GAMMES[(air ?? AIRS.accueil).g]) => g[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7);
const degre = (c: string) => (c === '.' ? null : c === 'n' ? -1 : c === 'm' ? -3 : parseInt(c, 36));
/** Change d'air au début de la mesure suivante. */
export function musique(n: keyof typeof AIRS | null) {
  const a = n ? AIRS[n] : null;
  if (a === veut) return;
  veut = a;
  if (!air || !a) {
    air = a;
    pas = 0;
    quand = 0;
  }
}
/** Part de couleur, de 0 à 1 : elle fait entrer les instruments. */
export const intensite = (v: number) => (force = v);
/** La musique s'efface un moment, pour une fin ou une révélation. */
export function fait_silence(s: number) {
  if (ac) silence = ac.currentTime + s;
}
function note(n: string, t: number, v: number, demi = 0, vers = mus) {
  const s = ac!.createBufferSource(),
    g = ac!.createGain();
  s.buffer = fait(n);
  s.playbackRate.value = 2 ** (demi / 12);
  g.gain.value = v * RECETTES[n][1];
  s.connect(g).connect(vers);
  s.start(t);
}
function flute(t: number, demi: number, d: number, v: number) {
  const f = 587.33 * 2 ** (demi / 12),
    g = ac!.createGain(),
    o = ac!.createOscillator(),
    o2 = ac!.createOscillator(),
    g2 = ac!.createGain(),
    vib = ac!.createOscillator(),
    gv = ac!.createGain();
  o.frequency.value = f;
  o2.frequency.value = f * 2;
  o2.type = 'triangle';
  g2.gain.value = 0.16;
  vib.frequency.value = 5.2;
  gv.gain.setValueAtTime(0, t);
  gv.gain.linearRampToValueAtTime(f * 0.008, t + d * 0.7);
  vib.connect(gv);
  gv.connect(o.frequency);
  o.connect(g);
  o2.connect(g2).connect(g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.06);
  g.gain.setValueAtTime(v, t + d * 0.7);
  g.gain.linearRampToValueAtTime(0, t + d);
  g.connect(mus);
  for (const x of [o, o2, vib]) (x.start(t), x.stop(t + d + 0.05));
}
const joueMusique = sans_risque(() => {
  if (!ac || ac.state !== 'running' || !air || !reglages.musique) return void (quand = 0);
  const c = ac.currentTime;
  if (quand < c - 0.2) quand = c + 0.08;
  while (quand < c + 0.16) {
    const a: Air = air,
      croche = 60 / a.bpm / 2,
      m = Math.floor(pas / a.pas),
      i = pas % a.pas;
    if (i === 0 && veut !== air) {
      air = veut;
      pas = 0;
      if (!air) return;
      continue;
    }
    const t = quand + (i % 2 ? croche * 0.06 : 0),
      k = quand < silence ? 0.25 : 1,
      p = a.peau[m % a.peau.length][i];
    if (p === 'D') note('doum', t, 0.62 * k);
    if (p === 'T') note('tak', t, 0.3 * k * (0.8 + Math.random() * 0.3));
    if (a.riq[i] === 'x' && force > 0.12) note('riq', t, 0.5 * k);
    const b = degre(a.basse[m % a.basse.length][i]);
    if (b !== null) note('basse', t, 0.5 * k, gamme(b));
    const o = degre(a.oud[m % a.oud.length][i]);
    if (o !== null && (force > 0.05 || m % 4 > 1)) {
      note('corde', t, (0.34 + 0.2 * force) * k, gamme(o));
      // une ornementation, comme un doigt qui glisse
      if (force > 0.35 && i % 4 === 2 && Math.random() < 0.35) note('corde', t + croche * 0.5, 0.2 * k, gamme(o + 1));
    }
    const f = a.flute[m % a.flute.length],
      q = degre(f[i]);
    if (q !== null && force > 0.4) {
      let d = 1;
      while (i + d < a.pas && f[i + d] === '.') d++;
      flute(t, gamme(q), d * croche * 0.95, 0.075 * k * Math.min(1, (force - 0.3) * 2));
    }
    pas = (pas + 1) % (a.pas * a.oud.length);
    quand += croche;
  }
});
/** Une phrase jouée tout de suite, en degrés. */
export function phrase(quoi: 'gagne' | 'perdu') {
  entendu[quoi] = (entendu[quoi] ?? 0) + 1;
  chante(quoi);
}
const chante = sans_risque((quoi: 'gagne' | 'perdu') => {
  if (!ac || ac.state !== 'running' || !reglages.musique) return;
  const t = ac.currentTime + 0.05;
  if (quoi === 'gagne')
    [0, 2, 4, 7, 9, 11, 14].forEach(
      (d, i) => (note('corde', t + i * 0.11, 0.6, gamme(d)), i % 2 || note('tak', t + i * 0.11, 0.4)),
    );
  else [4, 3, 2, 1, 0].forEach((d, i) => note('corde', t + i * 0.24, 0.5, gamme(d)));
  note('doum', t, 0.8);
});
export function pause(oui: boolean) {
  enPause = oui;
  if (oui) endort();
  else reveille();
}
export const etatSon = () => ac?.state ?? 'aucun';
/** Calcule un bruit pour l'examiner hors du jeu. */
export const recettes = RECETTES;
