/* Le peintre : il garde les formes sur la carte graphique et les dessine à l'encre et en couleurs, de jour comme de nuit. */
import type { Camera } from './camera.ts';
import { hasard } from './calcul.ts';
import { cadre, programme, texture, type Gl, type Prog } from './gl.ts';
import { ident, mul, ortho, regarde, unit, fois, plus, type M4, type V3 } from './maths.ts';
import type { Tas } from './formes.ts';
import { FS_BORDS, FS_ENCRE, FS_EPREUVE, FS_ETALE, FS_LISSE, FS_MIROIR, FS_MONDE, FS_OMBRE, VS_MONDE, VS_PLEIN } from './nuanceurs.ts';

const hex = (c: string): V3 => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as V3;
/** Une forme chargée sur la carte. `MO` la place ; `Q` change sa couleur si Q[3] > 0. */
export class Lot {
  n = 0;
  MO: M4 = ident();
  Q = [0, 0, 0, 0];
  vu = true;
  /** Une forme qui ne fait pas d'ombre : l'eau, les herbes lointaines. */
  ombre = true;
  private cap = 0;
  constructor(
    private gl: Gl,
    public vao: WebGLVertexArrayObject,
    private b: WebGLBuffer,
  ) {}
  charge(t: Tas, souvent = false) {
    const gl = this.gl,
      d = t.donnees;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    if (d.byteLength > this.cap) {
      gl.bufferData(gl.ARRAY_BUFFER, d, souvent ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      this.cap = d.byteLength;
    } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    this.n = t.n;
    return this;
  }
  jette() {
    this.gl.deleteBuffer(this.b);
    this.gl.deleteVertexArray(this.vao);
  }
}
/** Une forme répétée : chaque exemplaire a sa matrice et sa couleur (q.a : 1 colore ; au-delà, 1 + numéro). */
export class Essaim {
  n = 0;
  d = new Float32Array(20 * 64);
  constructor(
    private gl: Gl,
    public lot: Lot,
    private b: WebGLBuffer,
  ) {}
  vide() {
    this.n = 0;
  }
  aj(m: M4, c: V3 | null, id: number) {
    if ((this.n + 1) * 20 > this.d.length) {
      const e = new Float32Array(this.d.length * 2);
      e.set(this.d);
      this.d = e;
    }
    const o = this.n++ * 20;
    this.d.set(m, o);
    this.d[o + 16] = c ? c[0] / 255 : -1;
    this.d[o + 17] = c ? c[1] / 255 : 0;
    this.d[o + 18] = c ? c[2] / 255 : 0;
    this.d[o + 19] = id + 1;
  }
  charge() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    gl.bufferData(gl.ARRAY_BUFFER, this.d.subarray(0, this.n * 20), gl.DYNAMIC_DRAW);
  }
}
export type Palette = {
  /** Teinte des faces à l'ombre, de jour. */
  ombre: string;
  force: number;
  mi: number;
  encre: string;
  /** Force du trait, de 0 à 1. */
  trait: number;
  /** Ce qui s'éloigne prend cette couleur, entre ces deux distances. */
  air: string;
  nuitAir: string;
  dist: [number, number];
  /** La nuit : lumière du ciel, lumière de la lune. */
  amb: string;
  lune: string;
  /** Le ciel, du haut vers l'horizon, de jour et de nuit ; `haut` : la pente du regard où l'on atteint le haut. */
  ciel: [string, string, string];
  cielNuit: [string, string, string];
  haut: number;
  etoiles: number;
  /** Distance où le trait a son épaisseur pleine. */
  zref: number;
};
export const PALETTE: Palette = {
  ombre: '#2E2A66',
  force: 0.62,
  mi: 0.36,
  encre: '#1D1638',
  trait: 1,
  air: '#E9C391',
  nuitAir: '#25356B',
  dist: [120, 620],
  amb: '#37457F',
  lune: '#5E78BE',
  ciel: ['#2F74AE', '#8FBCC8', '#F6DDA4'],
  cielNuit: ['#0B1030', '#182A5C', '#3D5590'],
  haut: 0.3,
  etoiles: 0,
  zref: 58,
};
export type Scene = {
  soleil: V3;
  /** La zone où tombent des ombres : centre, demi-largeur ; et la même pour ce qui bouge. */
  ombres: { c: V3; r: number; cv?: V3; rv?: number };
  pal: Palette;
  fixes: Lot[];
  vifs: Lot[];
  essaims: Essaim[];
  /** 0 : plein jour ; 1 : pleine nuit ; entre les deux, l'aube. */
  nuit: number;
  /** Le disque du soleil ou de la lune : où, et sa taille en radians (0 : aucun). */
  astre: V3;
  disque: number;
  /** x, y, z, rayon : huit au plus. */
  lampes: [number, number, number, number][];
  lampeC: string;
  /** Lumière des fenêtres, quartier par quartier. */
  zones: number[];
  /** Hauteur du plan d'eau qui reflète la scène. */
  miroir: number | null;
  voile: number;
  voileC: string;
  vif: number;
  vifC: [number, number, number, number];
  /** La pluie, de 0 à 1. */
  pluie: number;
  /** Remous à la surface : x, y, rayon, force. */
  ecumes: [number, number, number, number][];
};
export const scene = (o: Partial<Scene> = {}): Scene => ({
  soleil: [-0.62, -0.3, 0.52],
  ombres: { c: [0, 0, 0], r: 60 },
  pal: { ...PALETTE },
  fixes: [],
  vifs: [],
  essaims: [],
  nuit: 0,
  astre: [0, 1, 0.1],
  disque: 0,
  lampes: [],
  lampeC: '#FFB85A',
  zones: [],
  miroir: null,
  voile: 0,
  voileC: '#12163A',
  vif: 0,
  vifC: [1, 0.96, 0.86, 0],
  pluie: 0,
  ecumes: [],
  ...o,
});

const OF = 2048,
  OV = 1024;
export class Encre {
  gl: Gl;
  w = 0;
  h = 0;
  /** Pixels de dessin par pixel de page. */
  dpr = 1;
  private monde: Prog;
  private mondeI: Prog;
  private mir: Prog;
  private mirI: Prog;
  private lisse: Prog;
  private omb: Prog;
  private ombI: Prog;
  private bords!: Prog;
  private etale!: Prog;
  private encre!: Prog;
  private R = 0;
  private w2 = 1;
  private h2 = 1;
  private vide: WebGLVertexArrayObject;
  private bruit: WebGLTexture;
  private oF: { t: WebGLTexture; f: WebGLFramebuffer };
  private oV: { t: WebGLTexture; f: WebGLFramebuffer };
  private T: WebGLTexture[] = [];
  private F: WebGLFramebuffer[] = [];
  private mF: M4 = ident();
  private mV: M4 = ident();
  /** À remettre à vrai quand une forme fixe a changé : son ombre est gardée d'une image à l'autre. */
  ombresSales = true;
  constructor(public toile: HTMLCanvasElement) {
    const gl = toile.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    }) as Gl | null;
    if (!gl) throw Error('webgl2 absent');
    this.gl = gl;
    this.vide = gl.createVertexArray()!;
    this.puce = this.epreuve();
    const main = this.puce.ombres ? '' : '#define OMBRE_MAIN\n';
    this.monde = programme(gl, VS_MONDE, FS_MONDE, main);
    this.mondeI = programme(gl, VS_MONDE, FS_MONDE, main + '#define INST\n');
    this.mir = programme(gl, VS_MONDE, FS_MIROIR);
    this.mirI = programme(gl, VS_MONDE, FS_MIROIR, '#define INST\n');
    this.lisse = programme(gl, VS_PLEIN, FS_LISSE);
    this.omb = programme(gl, VS_MONDE, FS_OMBRE);
    this.ombI = programme(gl, VS_MONDE, FS_OMBRE, '#define INST\n');
    const o = (n: number) => {
      const t = texture(gl, n, n, this.puce.ombres ? 'ombre' : 'profondeur');
      return { t, f: cadre(gl, [], t) };
    };
    this.oF = o(OF);
    this.oV = o(OV);
    this.bruit = this.grain();
  }
  /** Ce que cette carte graphique sait faire, mesuré au démarrage. Certaines comparent mal les profondeurs : tout serait à l'ombre. */
  puce: { ombres: boolean; face: boolean };
  private epreuve() {
    const gl = this.gl,
      p = programme(gl, VS_PLEIN, FS_EPREUVE),
      t = texture(gl, 4, 4, 'ombre'),
      f = cadre(gl, [], t),
      i = texture(gl, 1, 1, 'image'),
      g = cadre(gl, [i]),
      d = new Uint8Array(4),
      lit = (fond: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.clearDepth(fond);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.clearDepth(1);
        gl.bindFramebuffer(gl.FRAMEBUFFER, g);
        gl.viewport(0, 0, 1, 1);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.useProgram(p.p);
        gl.uniform1i(p.u.T0!, 0);
        gl.bindVertexArray(this.vide);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, d);
        return [d[0]!, d[1]!];
      },
      [a, face] = lit(1),
      [b] = lit(0.2);
    for (const x of [t, i]) gl.deleteTexture(x);
    for (const x of [f, g]) gl.deleteFramebuffer(x);
    gl.deleteProgram(p.p);
    return { ombres: a! > 200 && b! < 50, face: face! > 200 };
  }
  /** Une tuile de bruit qui se répète sans couture. */
  private grain() {
    const gl = this.gl,
      N = 256,
      d = new Uint8Array(N * N * 4),
      cou = (g: number, base: number, oct: number) => {
        const s = new Float32Array(N * N);
        let a = 1;
        for (let o = 0; o < oct; o++) {
          const m = base << o,
            q = hasard(g * 31 + o + 1),
            v = Float32Array.from({ length: m * m }, q),
            e = N / m;
          for (let y = 0; y < N; y++)
            for (let x = 0; x < N; x++) {
              const i = Math.floor(x / e),
                j = Math.floor(y / e),
                u = x / e - i,
                w = y / e - j,
                su = u * u * (3 - 2 * u),
                sw = w * w * (3 - 2 * w),
                i1 = (i + 1) % m,
                j1 = (j + 1) % m;
              s[y * N + x]! +=
                a * ((v[j * m + i]! * (1 - su) + v[j * m + i1]! * su) * (1 - sw) + (v[j1 * m + i]! * (1 - su) + v[j1 * m + i1]! * su) * sw);
            }
          a *= 0.5;
        }
        const t = Float32Array.from(s).sort(),
          lo = t[(N * N * 0.01) | 0]!,
          hi = t[(N * N * 0.99) | 0]!;
        return s.map((x) => Math.max(0, Math.min(1, (x - lo) / (hi - lo))));
      },
      A = cou(1, 8, 4),
      B = cou(2, 16, 4),
      C = cou(3, 4, 3);
    for (let i = 0; i < N * N; i++) {
      d[i * 4] = A[i]! * 255;
      d[i * 4 + 1] = B[i]! * 255;
      d[i * 4 + 2] = C[i]! * 255;
      d[i * 4 + 3] = 255;
    }
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  private attributs() {
    const gl = this.gl;
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, 24, 12);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
    gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_SHORT, 24, 20);
    gl.vertexAttribPointer(4, 2, gl.UNSIGNED_BYTE, false, 24, 22);
  }
  lot(t?: Tas, souvent = false) {
    const gl = this.gl,
      v = gl.createVertexArray()!,
      b = gl.createBuffer()!;
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    this.attributs();
    gl.bindVertexArray(null);
    const l = new Lot(gl, v, b);
    return t ? l.charge(t, souvent) : l;
  }
  essaim(t: Tas) {
    const gl = this.gl,
      l = this.lot(t),
      b = gl.createBuffer()!;
    gl.bindVertexArray(l.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(5 + i);
      gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 80, i * 16);
      gl.vertexAttribDivisor(5 + i, 1);
    }
    gl.bindVertexArray(null);
    return new Essaim(gl, l, b);
  }
  taille(w: number, h: number, dpr: number) {
    const gl = this.gl,
      W = Math.max(1, Math.round(w * dpr)),
      H = Math.max(1, Math.round(h * dpr));
    this.dpr = dpr;
    if (W === this.w && H === this.h) return;
    this.w = this.toile.width = W;
    this.h = this.toile.height = H;
    for (const t of this.T) gl.deleteTexture(t);
    for (const f of this.F) gl.deleteFramebuffer(f);
    const i = () => texture(gl, W, H, 'image'),
      [a, b, c, z, e, g] = [i(), i(), i(), texture(gl, W, H, 'profondeur'), i(), i()],
      w2 = (this.w2 = Math.max(1, W >> 1)),
      h2 = (this.h2 = Math.max(1, H >> 1)),
      [m, mz, f] = [texture(gl, w2, h2, 'image', true), texture(gl, w2, h2, 'profondeur'), texture(gl, W, H, 'image', true)];
    this.T = [a, b, c, z, e, g, m, mz, f];
    this.F = [cadre(gl, [a, b, c], z), cadre(gl, [e]), cadre(gl, [g]), cadre(gl, [m], mz), cadre(gl, [f])];
    const R = Math.min(9, Math.ceil(2 * 0.84 * dpr * 1.38 + 0.8));
    if (R !== this.R) {
      this.R = R;
      const d = `#define R ${R}\n`;
      for (const p of [this.bords, this.etale, this.encre]) if (p) gl.deleteProgram(p.p);
      this.bords = programme(gl, VS_PLEIN, FS_BORDS, d);
      this.etale = programme(gl, VS_PLEIN, FS_ETALE, d);
      this.encre = programme(gl, VS_PLEIN, FS_ENCRE, d);
    }
  }
  private lumiere(s: V3, c: V3, r: number) {
    const u = unit(s);
    return mul(ortho(-r, r, -r, r, 1, r * 6), regarde(plus(c, fois(u, r * 3)), c));
  }
  /** Ce qui éclaire : le même réglage pour le dessin et pour le reflet. */
  private lumieres(p: Prog, s: Scene) {
    const gl = this.gl,
      u = p.u,
      L = new Float32Array(32),
      Z = new Float32Array(8);
    s.lampes.slice(0, 8).forEach((f, i) => L.set(f, i * 4));
    Z.set(s.zones.slice(0, 8));
    gl.uniform3fv(u.ombre!, hex(s.pal.ombre));
    gl.uniform3fv(u.amb!, hex(s.pal.amb));
    gl.uniform3fv(u.lune!, hex(s.pal.lune));
    gl.uniform3fv(u.lampeC!, hex(s.lampeC));
    if (u.reg) gl.uniform2f(u.reg, s.pal.force, s.pal.mi);
    gl.uniform1f(u.nuit!, s.nuit);
    gl.uniform4fv(u.lampes!, L);
    gl.uniform1i(u.nlamp!, Math.min(8, s.lampes.length));
    gl.uniform1fv(u.zones!, Z);
  }
  private formes(p: Prog, pI: Prog, lots: Lot[], es: Essaim[], VP: M4, t: number, ombre: boolean) {
    const gl = this.gl;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.VP!, false, VP);
    gl.uniform1f(p.u.t ?? null, t);
    for (const l of lots) {
      if (!l.vu || !l.n || (ombre && !l.ombre)) continue;
      gl.uniformMatrix4fv(p.u.MO!, false, l.MO);
      gl.uniform4fv(p.u.Q ?? null, l.Q);
      gl.bindVertexArray(l.vao);
      gl.drawArrays(gl.TRIANGLES, 0, l.n);
    }
    if (!es.length) return;
    gl.useProgram(pI.p);
    gl.uniformMatrix4fv(pI.u.VP!, false, VP);
    gl.uniform1f(pI.u.t ?? null, t);
    for (const e of es) {
      if (!e.n || (ombre && !e.lot.ombre)) continue;
      gl.bindVertexArray(e.lot.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, e.lot.n, e.n);
    }
  }
  rend(s: Scene, cam: Camera, t: number) {
    const gl = this.gl,
      { w, h } = this,
      pal = s.pal,
      S = unit(s.soleil),
      tex = (i: number, x: WebGLTexture) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, x);
      };
    for (const e of s.essaims) e.charge();
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    // les ombres : celles du décor ne sont refaites que s'il change
    for (let i = 0; i < 6; i++) tex(i, this.bruit);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    const o = s.ombres;
    if (this.ombresSales) {
      this.ombresSales = false;
      this.mF = this.lumiere(s.soleil, o.c, o.r);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.oF.f);
      gl.viewport(0, 0, OF, OF);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.formes(this.omb, this.ombI, s.fixes, [], this.mF, t, true);
    }
    this.mV = this.lumiere(s.soleil, o.cv ?? o.c, o.rv ?? o.r);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.oV.f);
    gl.viewport(0, 0, OV, OV);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.formes(this.omb, this.ombI, s.vifs, s.essaims, this.mV, t, true);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // le monde
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.F[0]!);
    gl.viewport(0, 0, w, h);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 1, 0]);
    gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    tex(0, this.oF.t);
    tex(1, this.oV.t);
    tex(2, this.bruit);
    for (const p of [this.monde, this.mondeI]) {
      gl.useProgram(p.p);
      gl.uniform3fv(p.u.S!, S);
      gl.uniform3fv(p.u.oeil!, cam.c.de);
      gl.uniformMatrix4fv(p.u.OF!, false, this.mF);
      gl.uniformMatrix4fv(p.u.OV!, false, this.mV);
      gl.uniform1i(p.u.SF!, 0);
      gl.uniform1i(p.u.SV!, 1);
      gl.uniform1i(p.u.TB!, 2);
      gl.uniform1f(p.u.pf!, 1 / OF);
      gl.uniform1f(p.u.pv!, 1 / OV);
    }
    this.formes(this.monde, this.mondeI, [...s.fixes, ...s.vifs], s.essaims, cam.VP, t, false);
    // le reflet : la scène retournée sous le plan d'eau, à demi-taille
    if (s.miroir !== null) {
      const z = s.miroir,
        M = ident();
      M[10] = -1;
      M[14] = 2 * z;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.F[3]!);
      gl.viewport(0, 0, this.w2, this.h2);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      for (const p of [this.mir, this.mirI]) {
        gl.useProgram(p.p);
        gl.uniform3fv(p.u.S!, S);
        gl.uniform3f(p.u.oeil!, cam.c.de[0], cam.c.de[1], 2 * z - cam.c.de[2]);
        gl.uniform1f(p.u.coupe!, z + 0.02);
        this.lumieres(p, s);
      }
      this.formes(this.mir, this.mirI, [...s.fixes, ...s.vifs], s.essaims, mul(cam.VP, M), t, false);
    }
    // le dessin
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vide);
    const [T0, T1, T2, TZ, TE, TH, TR, , TF] = this.T as WebGLTexture[] & { length: 9 },
      k = this.dpr,
      foc = cam.foc * (h / cam.h),
      commun = (p: Prog) => {
        gl.useProgram(p.p);
        const u = p.u,
          un = (n: string, i: number) => u[n] && gl.uniform1i(u[n]!, i);
        un('T0', 0);
        un('T1', 1);
        un('T2', 2);
        un('TZ', 3);
        un('TB', 4);
        un('TE', 5);
        if (u.nf) gl.uniform2f(u.nf, cam.n, cam.fin);
        if (u.IV) gl.uniformMatrix4fv(u.IV, false, cam.IV);
        if (u.taille) gl.uniform2f(u.taille, w, h);
        if (u.foc) gl.uniform1f(u.foc, foc);
        if (u.k) gl.uniform1f(u.k, k);
        if (u.zref) gl.uniform1f(u.zref, pal.zref);
        if (u.t) gl.uniform1f(u.t, t);
      };
    tex(0, T0!);
    tex(1, T1!);
    tex(2, T2!);
    tex(3, TZ!);
    tex(4, this.bruit);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.F[1]!);
    gl.viewport(0, 0, w, h);
    commun(this.bords);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.F[2]!);
    tex(0, TE!);
    gl.useProgram(this.etale.p);
    gl.uniform1i(this.etale.u.T0!, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.F[4]!);
    gl.viewport(0, 0, w, h);
    tex(0, T0!);
    tex(5, TH!);
    tex(6, TR!);
    const e = this.encre,
      c3 = (n: string, c: string) => e.u[n] && gl.uniform3fv(e.u[n]!, hex(c));
    commun(e);
    this.lumieres(e, s);
    gl.uniform1i(e.u.TR!, 6);
    c3('encre', pal.encre);
    c3('air', pal.air);
    c3('nAir', pal.nuitAir);
    c3('c0', pal.ciel[0]);
    c3('c1', pal.ciel[1]);
    c3('c2', pal.ciel[2]);
    c3('n0', pal.cielNuit[0]);
    c3('n1', pal.cielNuit[1]);
    c3('n2', pal.cielNuit[2]);
    c3('voileC', s.voileC);
    gl.uniform3fv(e.u.oeil!, cam.c.de);
    gl.uniform3fv(e.u.astre!, unit(s.astre));
    gl.uniform2f(e.u.disque!, s.disque, pal.haut);
    gl.uniform2fv(e.u.dist!, pal.dist);
    gl.uniform1f(e.u.trait!, pal.trait);
    gl.uniform1f(e.u.miroir!, s.miroir ?? -1000);
    const Ec = new Float32Array(32);
    s.ecumes.slice(0, 8).forEach((f, i) => Ec.set(f, i * 4));
    gl.uniform4fv(e.u.ecumes!, Ec);
    gl.uniform1i(e.u.necu!, Math.min(8, s.ecumes.length));
    gl.uniform1f(e.u.voile!, s.voile);
    gl.uniform1f(e.u.pluie!, s.pluie);
    gl.uniform1f(e.u.etoiles!, pal.etoiles);
    gl.uniform1i(e.u.vif!, s.vif);
    gl.uniform4fv(e.u.vifC!, s.vifC);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // à l'écran, les bords lissés
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    tex(0, TF!);
    gl.useProgram(this.lisse.p);
    gl.uniform1i(this.lisse.u.T0!, 0);
    gl.uniform2f(this.lisse.u.taille!, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }
}
