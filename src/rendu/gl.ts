/* Le strict nécessaire de WebGL2 : programmes, textures, uniformes. */
export type Gl = WebGL2RenderingContext;
export function programme(gl: Gl, vs: string, fs: string) {
  const s = (t: number, c: string) => {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp sampler2DArray;\n' + c);
      gl.compileShader(o);
      return o;
    },
    p = gl.createProgram()!,
    a = s(gl.VERTEX_SHADER, vs),
    b = s(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, a);
  gl.attachShader(p, b);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
    throw Error('webgl : ' + (gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p)));
  const u: Record<string, WebGLUniformLocation> = {},
    n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const nom = gl.getActiveUniform(p, i)!.name;
    u[nom] = gl.getUniformLocation(p, nom)!;
  }
  return { p, u };
}
export type Prog = ReturnType<typeof programme>;

/** Une image du réseau, décodée hors du fil quand le navigateur sait le faire. `sur` : par le chemin le plus ancien, lent et sans surprise. */
async function image(url: string, sur: boolean): Promise<ImageBitmap | HTMLImageElement> {
  const r = await fetch(url);
  if (!r.ok) throw Error(`${url} : ${r.status}`);
  const b = await r.blob();
  try {
    if (sur) throw 0;
    return await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
  } catch {
    const i = new Image(),
      u = URL.createObjectURL(b);
    i.src = u;
    await i.decode();
    URL.revokeObjectURL(u);
    return i;
  }
}
/** Combien d'images sont arrivées vides sur la carte graphique, et ont été renvoyées. */
export let reprises = 0;
/**
 * Pose une image dans une texture, puis relit quelques points. Sur un iPhone simulé (iOS 27.2), le terrain est arrivé noir à la première
 * ouverture et juste à la suivante : la page rendait l'image avant que la carte graphique ne l'ait lue. Relire l'oblige à finir, et une
 * image vide est renvoyée par un autre chemin.
 */
export async function pose_image(gl: Gl, url: string, w: (im: TexImageSource) => void, cadre: () => void, sur = false) {
  const f = gl.createFramebuffer(),
    L = 64,
    p = new Uint8Array(L * 4);
  for (let essai = 0; ; essai++) {
    const im = await image(url, sur || essai > 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(im instanceof ImageBitmap));
    w(im);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    cadre();
    let plein = 0;
    // quinze lignes de soixante-quatre points, réparties sur toute l'image
    for (let i = 0; i < 15; i++) {
      gl.readPixels(
        ((im.width - L) * ((i * 0.382) % 1)) | 0,
        (im.height * ((i + 0.5) / 15)) | 0,
        L,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        p,
      );
      if (p.some((v, k) => k % 4 < 3 && v > 0)) plein++;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (im instanceof ImageBitmap) im.close();
    // après trois renvois, le jeu continue : la cité se surveille elle-même, et un contrôle trompé ne doit empêcher personne de jouer
    if (plein > 2 || essai > 2 || gl.isContextLost()) break;
    reprises++;
    await new Promise((r) => setTimeout(r, 120 * (essai + 1)));
  }
  gl.deleteFramebuffer(f);
}
export function texture(gl: Gl, o: { filtre?: number; repete?: boolean } = {}) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  const f = o.filtre ?? gl.LINEAR,
    w = o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  return t;
}
