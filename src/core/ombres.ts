/* Ombres : l'appareil est mis à l'épreuve avant la première image.
   three.js demande au matériel de comparer les profondeurs. Certains appareils répondent toujours « à l'ombre » (vu sur un iPhone simulé) : tout le décor devient terne.
   Le jeu fait alors la comparaison lui-même, et se passe d'ombres si même la lecture des profondeurs échoue. */
import { BasicShadowMap, PCFShadowMap, ShaderChunk, type WebGLRenderer } from 'three';

export type Ombres = 'douces' | 'calculées' | 'aucune';
export const ombres: { mode: Ombres } = { mode: 'douces' };

const LECTURE = 'float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;';
/** Remplace la lecture d'un seul point, aux bords en escalier, par cinq comparaisons adoucies : le même rendu que celui du matériel. */
function adoucir() {
  const c = ShaderChunk.shadowmap_pars_fragment,
    i = c.lastIndexOf('float getShadow('), // la dernière des trois variantes de three.js : la simple
    a = c.indexOf(LECTURE, i),
    z = c.indexOf('}', a);
  if (i < 0 || a < 0) throw new Error('three.js a changé : revoir les ombres calculées');
  ShaderChunk.shadowmap_pars_fragment =
    c.slice(0, i) +
    `float ombreLisse( sampler2D m, vec2 size, vec2 uv, float z ) {
			vec2 p = uv * size - 0.5, f = fract( p ), e = 1.0 / size, b = ( floor( p ) + 0.5 ) * e;
			vec4 s = step( vec4( z ), vec4(
				textureLod( m, b, 0.0 ).r,
				textureLod( m, b + vec2( e.x, 0.0 ), 0.0 ).r,
				textureLod( m, b + vec2( 0.0, e.y ), 0.0 ).r,
				textureLod( m, b + e, 0.0 ).r ) );
			return mix( mix( s.x, s.y, f.x ), mix( s.z, s.w, f.x ), f.y );
		}
		` +
    c.slice(i, a) +
    `float phi = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * PI2;
				shadow = 0.0;
				for ( int i = 0; i < 5; i ++ ) {
					float t = float( i ) * 2.399963229728653 + phi;
					shadow += 0.2 * ombreLisse( shadowMap, shadowMapSize, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * sqrt( ( float( i ) + 0.5 ) / 5.0 ) * shadowRadius / shadowMapSize, shadowCoord.z );
				}
			` +
    c.slice(z);
}
adoucir();

/** Dessine un volet à mi-profondeur sur la moitié d'une petite carte, puis demande ce qui est à l'ombre de part et d'autre. */
export function epreuve(gl: WebGL2RenderingContext): Ombres {
  const N = 8,
    made: (() => void)[] = [];
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram();
    for (const [k, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const o = gl.createShader(k)!;
      gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp sampler2DShadow;' + s);
      gl.compileShader(o);
      gl.attachShader(p, o);
      gl.deleteShader(o);
    }
    gl.linkProgram(p);
    made.push(() => gl.deleteProgram(p));
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const texture = (format: number, filter: number, compare: boolean) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, N, N);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, filter],
      [gl.TEXTURE_MAG_FILTER, filter],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (compare) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    }
    made.push(() => gl.deleteTexture(t));
    return t;
  };
  const target = (color: WebGLTexture, depth: WebGLTexture | null) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    made.push(() => gl.deleteFramebuffer(f));
    return f;
  };
  /** Vrai si l'arrière du volet est à l'ombre, et le reste au soleil. */
  const juste = (compare: boolean) => {
    const depth = texture(gl.DEPTH_COMPONENT24, compare ? gl.LINEAR : gl.NEAREST, compare),
      a = target(texture(gl.RGBA8, gl.NEAREST, false), depth),
      b = target(texture(gl.RGBA8, gl.NEAREST, false), null),
      volet = program(
        'void main(){gl_Position=vec4(gl_VertexID==1?8.:0.,gl_VertexID==0?-4.:gl_VertexID==1?0.:4.,0.,1.);}',
        'out vec4 c;void main(){c=vec4(1.);}',
      ),
      lire = program(
        'out vec2 u;void main(){u=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(u*2.-1.,0.,1.);}',
        `in vec2 u;out vec4 c;uniform sampler2D${compare ? 'Shadow' : ''} m;float s(vec2 p,float z){return ${compare ? 'texture(m,vec3(p,z))' : 'step(z,textureLod(m,p,0.).r)'};}` +
          'void main(){c=vec4(s(vec2(.2,.5),.25),s(vec2(.2,.5),.75),s(vec2(.8,.5),.25),s(vec2(.8,.5),.75));}',
      );
    if (!volet || !lire) return false;
    gl.viewport(0, 0, N, N);
    gl.bindFramebuffer(gl.FRAMEBUFFER, a);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.colorMask(true, true, true, true);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(volet);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b);
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.useProgram(lire);
    gl.uniform1i(gl.getUniformLocation(lire, 'm'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(4);
    gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // à gauche rien ne cache la lumière ; à droite, le volet : devant lui au soleil, derrière lui à l'ombre
    return px[0]! > 200 && px[1]! > 200 && px[2]! > 200 && px[3]! < 55;
  };
  try {
    return juste(true) ? 'douces' : juste(false) ? 'calculées' : 'aucune';
  } catch {
    return 'aucune';
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(null);
    for (const f of made) f();
  }
}
/** Règle le dessin des ombres sur ce que l'appareil sait faire. */
export function regler(r: WebGLRenderer, mode?: Ombres) {
  if (!mode) {
    mode = epreuve(r.getContext() as WebGL2RenderingContext);
    r.resetState();
  }
  ombres.mode = mode;
  r.shadowMap.enabled = true;
  r.shadowMap.type = mode === 'calculées' ? BasicShadowMap : PCFShadowMap;
}
