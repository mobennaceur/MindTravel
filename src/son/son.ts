/* Les sons, fabriqués sur place : l'eau, la terre, le bois, quelques notes. Une vraie musique viendra d'un musicien. */
import { reglages } from '../memoire.ts';
type N = OscillatorType;
export class Son {
  private c: AudioContext | null = null;
  private m!: GainNode;
  private bruit!: AudioBuffer;
  private eauG: GainNode | null = null;
  private eauF: BiquadFilterNode | null = null;
  private pluieG: GainNode | null = null;
  /** À appeler au premier toucher : les navigateurs attendent un geste. */
  reveille() {
    if (this.c) {
      if (this.c.state !== 'running') void this.c.resume().catch(() => {});
      return;
    }
    const A = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return;
    try {
      const c = (this.c = new A());
      this.m = c.createGain();
      this.m.gain.value = reglages.son ? 0.8 : 0;
      const k = c.createDynamicsCompressor();
      const fort = c.createGain();
      fort.gain.value = 2; // le haut-parleur d'un téléphone est faible, et le compresseur a déjà mis les sons à la même hauteur
      this.m.connect(k).connect(fort).connect(c.destination);
      this.bruit = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.bruit.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // l'eau : un souffle filtré, qui enfle avec le débit
      const s = c.createBufferSource(),
        f = (this.eauF = c.createBiquadFilter()),
        g = (this.eauG = c.createGain());
      s.buffer = this.bruit;
      s.loop = true;
      f.type = 'bandpass';
      f.frequency.value = 480;
      f.Q.value = 0.5;
      g.gain.value = 0.012;
      s.connect(f).connect(g).connect(this.m);
      s.start();
      // la pluie : un souffle clair, haut dans l'aigu
      const s2 = c.createBufferSource(),
        f2 = c.createBiquadFilter(),
        g2 = (this.pluieG = c.createGain());
      s2.buffer = this.bruit;
      s2.loop = true;
      s2.playbackRate.value = 0.83;
      f2.type = 'highpass';
      f2.frequency.value = 2600;
      g2.gain.value = 0;
      s2.connect(f2).connect(g2).connect(this.m);
      s2.start();
      // une nappe grave, presque rien
      const n = c.createGain();
      n.gain.value = 0.02;
      n.connect(this.m);
      for (const [h, v] of [
        [73.4, 0.6],
        [110, 0.35],
        [146.8, 0.16],
      ] as const) {
        const o = c.createOscillator(),
          q = c.createGain(),
          l = c.createOscillator(),
          w = c.createGain();
        o.type = 'sine';
        o.frequency.value = h;
        q.gain.value = v;
        l.frequency.value = 0.05 + h / 2600;
        w.gain.value = v * 0.5;
        l.connect(w).connect(q.gain);
        o.connect(q).connect(n);
        o.start();
        l.start();
      }
      void c.resume().catch(() => {});
    } catch {
      this.c = null;
    }
  }
  coupe() {
    if (this.c) this.m.gain.setTargetAtTime(reglages.son ? 0.8 : 0, this.c.currentTime, 0.05);
  }
  dort(oui: boolean) {
    if (this.c) void (oui ? this.c.suspend() : this.c.resume()).catch(() => {});
  }
  /** Débit entendu, de 0 à 1. */
  eau(k: number) {
    if (!this.c) return;
    this.eauG!.gain.setTargetAtTime(0.012 + 0.16 * k, this.c.currentTime, 0.12);
    this.eauF!.frequency.setTargetAtTime(420 + 900 * k, this.c.currentTime, 0.2);
  }
  pluie(k: number) {
    if (this.c) this.pluieG!.gain.setTargetAtTime(0.05 * k, this.c.currentTime, 0.4);
  }
  /** Un quartier s'éteint ; une roue se bloque. */
  eteint(i: number) {
    this.note(150 - i * 14, 0.5, 0.3, 0, 'sine', 0.45);
    this.note(430 - i * 38, 0.3, 0.14, 0, 'triangle', 0.5);
    this.souffle(500 - i * 50, 0.35, 0.3, 0, 0.9, 90);
  }
  grince(k: number) {
    this.souffle(300 + 260 * k, 0.1, 0.7, 0, 9, 260 + 200 * k);
  }
  bloque() {
    this.note(74, 0.5, 0.5, 0, 'sine', 0.7);
    this.note(311, 0.28, 0.12, 0, 'square', 0.96);
    this.note(466, 0.2, 0.07, 0.01, 'square', 0.97);
    this.souffle(1700, 0.16, 0.35, 0, 2, 500);
  }
  note(f: number, d = 0.5, v = 0.16, t = 0, o: N = 'triangle', gl = 1) {
    const c = this.c;
    if (!c) return;
    const a = c.currentTime + t,
      s = c.createOscillator(),
      g = c.createGain();
    s.type = o;
    s.frequency.setValueAtTime(f, a);
    if (gl !== 1) s.frequency.exponentialRampToValueAtTime(f * gl, a + d);
    g.gain.setValueAtTime(0.0001, a);
    g.gain.exponentialRampToValueAtTime(v, a + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, a + d);
    s.connect(g).connect(this.m);
    s.start(a);
    s.stop(a + d + 0.05);
  }
  souffle(f: number, d: number, v: number, t = 0, q = 0.8, fin = f) {
    const c = this.c;
    if (!c) return;
    const a = c.currentTime + t,
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.bruit;
    s.loop = true;
    b.type = 'bandpass';
    b.Q.value = q;
    b.frequency.setValueAtTime(f, a);
    b.frequency.exponentialRampToValueAtTime(fin, a + d);
    g.gain.setValueAtTime(0.0001, a);
    g.gain.exponentialRampToValueAtTime(v, a + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, a + d);
    s.connect(b).connect(g).connect(this.m);
    s.start(a, Math.random());
    s.stop(a + d + 0.05);
  }
  prend() {
    this.note(392, 0.12, 0.2, 0, 'sine', 1.3);
  }
  pose() {
    this.note(110, 0.16, 0.35, 0, 'sine', 0.6);
    this.souffle(700, 0.12, 0.2);
  }
  cran() {
    this.note(1180, 0.035, 0.07, 0, 'square');
  }
  plante() {
    this.note(160, 0.14, 0.4, 0, 'sine', 0.5);
    this.note(820, 0.09, 0.12, 0.01, 'triangle', 0.8);
  }
  creuse() {
    for (let i = 0; i < 3; i++) {
      this.souffle(900, 0.1, 0.28, i * 0.14, 0.7, 300);
      this.note(90, 0.1, 0.25, i * 0.14, 'sine', 0.6);
    }
  }
  juste() {
    [523, 659, 784, 1047].forEach((f, i) => this.note(f, 0.9, 0.13, i * 0.07));
  }
  presque() {
    [440, 523].forEach((f, i) => this.note(f, 0.5, 0.11, i * 0.1));
  }
  rate() {
    [294, 262].forEach((f, i) => this.note(f, 0.45, 0.13, i * 0.14));
  }
  rompt() {
    this.souffle(260, 1.5, 0.9, 0, 0.5, 90);
    this.note(62, 0.9, 0.6, 0, 'sine', 0.5);
    this.souffle(1400, 0.9, 0.3, 0.1, 0.4, 500);
  }
  fete() {
    [
      [392, 0],
      [523, 0.12],
      [587, 0.24],
      [784, 0.36],
      [1047, 0.6],
    ].forEach(([f, t]) => {
      this.note(f!, 1.1, 0.14, t!);
      this.note(f! / 2, 1.1, 0.08, t!, 'sine');
    });
    for (let i = 0; i < 8; i++) this.souffle(2600, 0.05, 0.12, i * 0.15, 2);
  }
  rembobine() {
    this.souffle(300, 0.6, 0.7, 0, 1.2, 1900);
  }
}
