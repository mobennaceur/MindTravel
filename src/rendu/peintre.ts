/* Le peintre : il empile des images, les range de l'arrière vers l'avant, et les pose en trois appels. */
import { programme, texture, pose_image, type Gl, type Prog } from './gl.ts';
import { FS_EAU, FS_IMG, FS_SOL, VS_IMG, VS_SOL } from './nuances.ts';
import type { Camera } from './camera.ts';
import { N, U1, V0, V1 } from '../monde/carte.ts';

/** Une image d'une planche : planche, place, taille, point d'appui, échelle d'origine, nombre de vues côte à côte. */
export type Img = {
  p: number;
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
  e: number;
  n: number;
};
const PAS = 20,
  MAX = 4200;
/** Ce que l'on peut dire d'une image posée. */
export type Pose = {
  /** Vue de la planche animée. */
  i?: number;
  sx?: number;
  sy?: number;
  /** Miroir gauche-droite. */
  m?: boolean;
  r?: number;
  v?: number;
  b?: number;
  a?: number;
  /** Le vent dans les feuilles. */
  vent?: number;
  /** Éclat blanc, de 0 à 1. */
  flash?: number;
  tourne?: number;
  /** Ne montre que le bas de l'image, de 0 à 1. */
  part?: number;
};
const RIEN: Pose = {};
export class Pile {
  d = new Float32Array(PAS * MAX);
  k = new Float32Array(MAX);
  n = 0;
  met(im: Img | undefined, X: number, Y: number, k = 0, o: Pose = RIEN) {
    if (!im || this.n >= MAX) return;
    const d = this.d,
      j = this.n * PAS,
      s = 1 / im.e,
      sx = s * (o.sx ?? 1),
      sy = s * (o.sy ?? 1),
      p = o.part ?? 1,
      coupe = im.h * (1 - p);
    d[j] = X;
    d[j + 1] = Y;
    d[j + 2] = im.w * sx;
    d[j + 3] = im.h * p * sy;
    d[j + 4] = im.ax * sx;
    d[j + 5] = (im.ay - coupe) * sy;
    d[j + 6] = o.m ? -1 : 1;
    d[j + 7] = im.p;
    d[j + 8] = im.x + im.w * ((o.i ?? 0) % im.n);
    d[j + 9] = im.y + coupe;
    d[j + 10] = im.w;
    d[j + 11] = im.h * p;
    d[j + 12] = o.r ?? 1;
    d[j + 13] = o.v ?? 1;
    d[j + 14] = o.b ?? 1;
    d[j + 15] = o.a ?? 1;
    d[j + 16] = o.vent ?? 0;
    d[j + 17] = o.flash ?? 0;
    d[j + 18] = o.tourne ?? 0;
    this.k[this.n++] = k;
  }
}
export type Sol = { sols: Uint8Array; canaux: Uint8Array };
export const FIN = 4;

export class Peintre {
  readonly gl: Gl;
  img: Record<string, Img> = {};
  /** Sous l'eau, sur la terre, au-dessus de tout. */
  sous = new Pile();
  objets = new Pile();
  dessus = new Pile();
  dpr = 1;
  finesse = 1;
  private pSol!: Prog;
  private pEau!: Prog;
  private pImg!: Prog;
  private tex: Record<string, WebGLTexture> = {};
  private vaoS!: WebGLVertexArrayObject;
  private vaoI!: WebGLVertexArrayObject;
  private bufI!: WebGLBuffer;
  private tout = new Float32Array(PAS * MAX * 2);
  private rang: number[] = [];
  images = 0;
  constructor(
    readonly toile: HTMLCanvasElement,
    private leger = 0,
  ) {
    const gl = toile.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) throw Error('webgl : la 3D ne s’ouvre pas');
    this.gl = gl;
  }
  /** Charge tout ; `avance` dit la part faite. */
  /** Le terrain, sec et vert, et le bruit de l'eau. Renvoyé si la carte s'affiche noire. */
  async terrain(un: () => void = () => {}, sur = false) {
    const gl = this.gl;
    for (const [k, f, rep] of [
      ['sec', 'sol_sec.webp', false],
      ['vert', 'sol_vert.webp', false],
      ['bruit', 'bruit.png', true],
    ] as const) {
      const q = (this.tex[k] ??= texture(gl, { repete: rep }));
      await pose_image(
        gl,
        'jeu/' + f,
        (im) => {
          gl.bindTexture(gl.TEXTURE_2D, q);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
        },
        () => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q, 0),
        sur,
      );
      if (rep) {
        gl.bindTexture(gl.TEXTURE_2D, q);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      un();
    }
  }
  /** Juste après un dessin de la cité : du sable et de l'eau partout. Une ligne presque noire dit que le terrain manque. */
  noir() {
    const gl = this.gl,
      L = gl.drawingBufferWidth,
      l = new Uint8Array(L * 4);
    gl.readPixels(0, gl.drawingBufferHeight >> 1, L, 1, gl.RGBA, gl.UNSIGNED_BYTE, l);
    let n = 0;
    for (let i = 0; i < L; i++) if (l[i * 4]! + l[i * 4 + 1]! + l[i * 4 + 2]! < 24) n++;
    return n * 2 > L;
  }
  async charge(avance: (k: number) => void) {
    const gl = this.gl;
    this.pSol = programme(gl, VS_SOL, FS_SOL);
    this.pEau = programme(gl, VS_SOL, FS_EAU);
    this.pImg = programme(gl, VS_IMG, FS_IMG);
    const j = (await (await fetch('jeu/planches.json')).json()) as { n: number; s: Record<string, number[]> };
    for (const k in j.s) {
      const [p, x, y, w, h, ax, ay, e, n] = j.s[k] as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      this.img[k] = { p, x, y, w, h, ax, ay, e, n };
    }
    const T = 2048,
      total = j.n + 3;
    let faits = 0;
    const un = () => avance(++faits / total);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const t = gl.createTexture()!;
    this.tex.pl = t;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, T, T, j.n + 1);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    this.signes = j.n;
    // une planche à la fois : l'iPhone n'aime pas en décoder cinq ensemble
    for (let i = 0; i < j.n; i++) {
      await pose_image(
        gl,
        `jeu/planche${i}.webp`,
        (im) => {
          gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, T, T, 1, gl.RGBA, gl.UNSIGNED_BYTE, im);
        },
        () => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i),
      );
      un();
    }
    await this.terrain(un);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.tex.sols = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, N, N, 0, gl.RG, gl.UNSIGNED_BYTE, null);
    this.tex.can = texture(gl);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RG8,
      N * FIN,
      N * FIN,
      0,
      gl.RG,
      gl.UNSIGNED_BYTE,
      new Uint8Array(N * N * FIN * FIN * 2),
    );
    this.geometrie();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /** La planche dessinée au démarrage : signes, chiffres, étincelles. */
  signes = 0;
  poseSignes(c: HTMLCanvasElement, img: Record<string, Omit<Img, 'p' | 'n'>>) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex.pl!);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, this.signes, c.width, c.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (const k in img) this.img[k] = { ...img[k]!, p: this.signes, n: 1 };
  }
  private geometrie() {
    const gl = this.gl,
      q = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.vaoS = gl.createVertexArray()!;
    gl.bindVertexArray(this.vaoS);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vaoI = gl.createVertexArray()!;
    gl.bindVertexArray(this.vaoI);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.bufI = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufI);
    gl.bufferData(gl.ARRAY_BUFFER, this.tout.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 1; i < 6; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
  }
  taille() {
    const d = Math.min(3, devicePixelRatio || 1) * this.finesse * (this.leger > 1 ? 0.6 : this.leger ? 0.8 : 1),
      w = Math.max(1, Math.round(this.toile.clientWidth * d)),
      h = Math.max(1, Math.round(this.toile.clientHeight * d));
    this.dpr = d;
    if (this.toile.width !== w || this.toile.height !== h) {
      this.toile.width = w;
      this.toile.height = h;
    }
  }
  envoieSols(d: Uint8Array) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex.sols!);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RG, gl.UNSIGNED_BYTE, d);
  }
  envoieCanaux(d: Uint8Array) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex.can!);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N * FIN, N * FIN, gl.RG, gl.UNSIGNED_BYTE, d);
  }
  peint(c: Camera, t: number, eau: number, limon: number, teinte: readonly number[]) {
    const gl = this.gl,
      { sous, objets, dessus } = this,
      W = this.toile.width,
      H = this.toile.height;
    if (gl.isContextLost()) return;
    this.images++;
    gl.viewport(0, 0, W, H);
    // un pixel d'écran entier : le sol ne tremble pas quand la caméra glisse
    const z = c.z * this.dpr,
      cx = Math.round((c.x + c.dx) * z) / z,
      cy = Math.round((c.y + c.dy) * z) / z,
      vue = [cx, cy, (2 * z) / W, (-2 * z) / H] as const;
    // tout dans un seul envoi : sous, objets rangés, dessus
    const r = this.rang,
      T = this.tout;
    r.length = objets.n;
    for (let i = 0; i < objets.n; i++) r[i] = i;
    const k = objets.k;
    r.sort((a, b) => k[a]! - k[b]! || a - b);
    T.set(sous.d.subarray(0, sous.n * PAS), 0);
    let o = sous.n;
    for (let i = 0; i < r.length; i++, o++) T.set(objets.d.subarray(r[i]! * PAS, r[i]! * PAS + PAS), o * PAS);
    T.set(dessus.d.subarray(0, dessus.n * PAS), o * PAS);
    const total = o + dessus.n;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufI);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, T, 0, total * PAS);
    const lie = (i: number, cible: number, nom: string) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(cible, this.tex[nom]!);
    };
    lie(0, gl.TEXTURE_2D, 'sec');
    lie(1, gl.TEXTURE_2D, 'vert');
    lie(2, gl.TEXTURE_2D, 'sols');
    lie(3, gl.TEXTURE_2D, 'bruit');
    lie(4, gl.TEXTURE_2D, 'can');
    lie(5, gl.TEXTURE_2D_ARRAY, 'pl');
    gl.activeTexture(gl.TEXTURE0);
    const fond = (P: Prog, y0: number) => {
        gl.useProgram(P.p);
        gl.bindVertexArray(this.vaoS);
        gl.uniform4f(P.u.uRect!, -U1 * 72, y0, U1 * 72, V1 * 48);
        gl.uniform4f(P.u.uVue!, ...vue);
        gl.uniform1i(P.u.tSec ?? null, 0);
        gl.uniform1i(P.u.tVert ?? null, 1);
        gl.uniform1i(P.u.tSol ?? null, 2);
        gl.uniform1i(P.u.tBruit ?? null, 3);
        gl.uniform1i(P.u.tCan ?? null, 4);
        gl.uniform1f(P.u.uT ?? null, t);
        gl.uniform1f(P.u.uEau ?? null, eau);
        gl.uniform1f(P.u.uLimon ?? null, limon);
        gl.uniform3f(P.u.uTeinte!, teinte[0]!, teinte[1]!, teinte[2]!);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      images = (de: number, n: number) => {
        if (!n) return;
        const P = this.pImg;
        gl.useProgram(P.p);
        gl.bindVertexArray(this.vaoI);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufI);
        for (let i = 0; i < 5; i++) gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, PAS * 4, (de * PAS + i * 4) * 4);
        gl.uniform4f(P.u.uVue!, ...vue);
        gl.uniform1f(P.u.uT!, t);
        gl.uniform1i(P.u.tPl!, 5);
        gl.uniform3f(P.u.uTeinte!, teinte[0]!, teinte[1]!, teinte[2]!);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      };
    gl.disable(gl.BLEND);
    fond(this.pSol, V0 * 48);
    gl.enable(gl.BLEND);
    images(0, sous.n);
    fond(this.pEau, 60 * 48);
    images(sous.n, objets.n);
    images(sous.n + objets.n, dessus.n);
    gl.bindVertexArray(null);
    sous.n = objets.n = dessus.n = 0;
  }
}
