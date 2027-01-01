/* Le strict nécessaire de WebGL2 : programmes, textures, cadres. */
export type Gl = WebGL2RenderingContext;
export type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> };
export function programme(gl: Gl, vs: string, fs: string, entete = ''): Prog {
  const s = (t: number, c: string) => {
      const o = gl.createShader(t)!;
      gl.shaderSource(
        o,
        '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n' +
          entete +
          c,
      );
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
    const nom = gl.getActiveUniform(p, i)!.name.replace('[0]', '');
    u[nom] = gl.getUniformLocation(p, nom)!;
  }
  return { p, u };
}
export function texture(gl: Gl, w: number, h: number, sorte: 'image' | 'profondeur' | 'ombre', lisse = false) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (sorte === 'image') gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  else gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
  const f = lisse || sorte === 'ombre' ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (sorte === 'ombre') {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  }
  return t;
}
export function cadre(gl: Gl, coul: WebGLTexture[], prof?: WebGLTexture) {
  const f = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  coul.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  if (prof) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, prof, 0);
  gl.drawBuffers(coul.length ? coul.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
  const e = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (e !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw Error('webgl : cadre ' + e.toString(16));
  return f;
}
