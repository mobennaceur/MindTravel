/* L'éclairage du jeu, écrit pour lui. Les matières restent celles de three.js (couleurs, images, réglages), mais leur programme
   est remplacé par celui-ci : une lampe à ombre portée, deux flammes, trois lumières directes, le ciel et les reflets.
   Le programme standard pèse 87 000 caractères par variante et demandait à la puce graphique, au lancement, un travail si long
   que Safari l'arrêtait sur l'iPhone simulé. Celui-ci en fait 7 000 et rend la même image. */
import * as T from 'three';

/** Le rond de lumière que renvoie le miroir. Une seule pour tout le jeu : chaque matière la lit. */
export const tache = {
  /** D'où elle vient et vers où elle va, dans le monde. */
  de: new T.Vector3(),
  vers: new T.Vector3(1, 0, 0),
  /** Force, de 0 à 1. */
  k: 0,
};
const vu = {
  tacheP: { value: new T.Vector3() },
  tacheD: { value: new T.Vector3() },
  tacheC: { value: new T.Vector3() },
};
/** À chaque image, avant de dessiner : les lumières se calculent vues de la caméra. */
export function suisCamera(c: T.Camera) {
  vu.tacheP.value.copy(tache.de).applyMatrix4(c.matrixWorldInverse);
  vu.tacheD.value.copy(tache.vers).sub(tache.de).normalize().transformDirection(c.matrixWorldInverse);
  vu.tacheC.value.set(1, 0.74, 0.42).multiplyScalar(34 * tache.k);
}
/** Part de la tache reçue en un point du monde : la même formule que dans le programme, pour les signes cachés et pour le jeu. */
export const RECOIT = `float recoit( vec3 p, vec3 de, vec3 dir ) { return smoothstep( 0.984, 0.9935, dot( normalize( p - de ), dir ) ); }`;
export function recoit(p: T.Vector3) {
  const d = tache.vers.clone().sub(tache.de).normalize(),
    c = p.clone().sub(tache.de).normalize().dot(d),
    x = Math.min(1, Math.max(0, (c - 0.984) / 0.0095));
  return tache.k * x * x * (3 - 2 * x);
}

const SOMMETS = `
varying vec3 vN, vP;
varying vec2 vU;
varying vec4 vS;
#ifdef COUPE
varying float vH;
#endif
uniform mat4 spotLightMatrix[1];
struct Ombre { float shadowIntensity; float shadowBias; float shadowNormalBias; float shadowRadius; vec2 shadowMapSize; };
uniform Ombre spotLightShadows[1];
void main() {
	vec4 p = vec4( position, 1.0 );
	vec3 n = normal;
	#ifdef USE_INSTANCING
		p = instanceMatrix * p;
		n = mat3( instanceMatrix ) * n;
	#endif
	#ifdef FLIP_SIDED
		n = - n;
	#endif
	vec4 w = modelMatrix * p, e = viewMatrix * w;
	vN = normalize( normalMatrix * n );
	vP = e.xyz;
	vU = uv;
	vec3 wn = normalize( ( vec4( vN, 0.0 ) * viewMatrix ).xyz );
	vS = spotLightMatrix[0] * vec4( w.xyz + wn * spotLightShadows[0].shadowNormalBias, 1.0 );
	#ifdef COUPE
		vH = w.y;
	#endif
	gl_Position = projectionMatrix * e;
}`;

const POINTS = `
varying vec3 vN, vP;
varying vec2 vU;
varying vec4 vS;
#ifdef COUPE
varying float vH;
#endif
uniform vec3 diffuse, emissive;
uniform float opacity, roughness, metalness, envMapIntensity;
uniform vec2 normalScale;
uniform sampler2D map, normalMap, roughnessMap;
#ifdef USE_ALPHAMAP
uniform sampler2D alphaMap;
uniform float alphaTest;
#endif
uniform samplerCube envMap;
uniform mat3 envMapRotation;
uniform bool receiveShadow;
uniform sampler2D spotShadowMap[1];
struct Ombre { float shadowIntensity; float shadowBias; float shadowNormalBias; float shadowRadius; vec2 shadowMapSize; };
uniform Ombre spotLightShadows[1];
struct Lampe { vec3 position; vec3 direction; vec3 color; float distance; float decay; float coneCos; float penumbraCos; };
uniform Lampe spotLights[1];
struct Flamme { vec3 position; vec3 color; float distance; float decay; };
uniform Flamme pointLights[NUM_POINT_LIGHTS];
struct Loin { vec3 direction; vec3 color; };
uniform Loin directionalLights[NUM_DIR_LIGHTS];
struct Ciel { vec3 direction; vec3 skyColor; vec3 groundColor; };
uniform Ciel hemisphereLights[1];
uniform vec3 tacheP, tacheD, tacheC;
${RECOIT}

vec3 N, V, F0, mat_, brillant;
float a2, k2, nv;

void eclaire( const in vec3 L, in vec3 c ) {
	float nl = dot( N, L );
	if ( nl <= 0.0 ) return;
	c *= nl;
	vec3 H = normalize( L + V );
	float nh = max( dot( N, H ), 0.0 ), vh = max( dot( V, H ), 0.0 ), q = nh * nh * ( a2 - 1.0 ) + 1.0;
	// distribution de GGX, visibilité approchée par Hammon, Fresnel de Schlick
	float g = a2 / ( 3.14159 * q * q ) * 0.5 / max( mix( 2.0 * nl * nv, nl + nv, k2 ), 1e-3 );
	mat_ += c;
	brillant += c * g * ( F0 + ( 1.0 - F0 ) * exp2( ( - 5.55473 * vh - 6.98316 ) * vh ) );
}
float chute( const in float d, const in float fin, const in float pente ) {
	float f = 1.0 / max( pow( d, pente ), 0.01 );
	if ( fin > 0.0 ) { float x = d / fin; x *= x; x = clamp( 1.0 - x * x, 0.0, 1.0 ); f *= x * x; }
	return f;
}
/* Ombres douces comparées à la main. La comparaison câblée de three.js rend toute la scène noire sur certaines puces :
   vu sur l'iPhone simulé, où tout ce que la lampe éclaire disparaissait. Seize lectures, un fondu régulier, aucun grain. */
float ombre() {
	if ( ! receiveShadow ) return 1.0;
	vec3 s = vS.xyz / vS.w;
	s.z += spotLightShadows[0].shadowBias;
	if ( s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0 ) return 1.0;
	vec2 q = s.xy * spotLightShadows[0].shadowMapSize - 0.5, f = fract( q );
	ivec2 b = ivec2( floor( q ) ), m = ivec2( spotLightShadows[0].shadowMapSize ) - 1;
	vec4 wx = vec4( 1.0 - f.x, 1.0, 1.0, f.x ), wy = vec4( 1.0 - f.y, 1.0, 1.0, f.y );
	float r = 0.0;
	for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 4; i ++ )
		r += wx[i] * wy[j] * step( s.z, texelFetch( spotShadowMap[0], clamp( b + ivec2( i - 1, j - 1 ), ivec2( 0 ), m ), 0 ).r );
	return r / 9.0;
}
void main() {
	#ifdef COUPE
		if ( vH < COUPE ) discard;
	#endif
	vec4 t = texture2D( map, vU );
	#ifdef USE_ALPHAMAP
		if ( texture2D( alphaMap, vU ).g < alphaTest ) discard;
	#endif
	vec3 c = diffuse * t.rgb, o = texture2D( roughnessMap, vU ).rgb, n = normalize( vN );
	#ifdef DOUBLE_SIDED
		if ( ! gl_FrontFacing ) n = - n;
	#endif
	vec3 dn = max( abs( dFdx( n ) ), abs( dFdy( n ) ) );
	float r = min( max( roughness * o.g, 0.045 ) + max( max( dn.x, dn.y ), dn.z ), 1.0 ), m = metalness * o.b;
	// le relief : repère tiré de la variation de la position et de l'image sur l'écran
	vec3 q0 = dFdx( vP ), q1 = dFdy( vP ), a = cross( q1, n ), b = cross( n, q0 );
	vec2 s0 = dFdx( vU ), s1 = dFdy( vU );
	vec3 X = a * s0.x + b * s1.x, Y = a * s0.y + b * s1.y;
	float d = max( dot( X, X ), dot( Y, Y ) ), k = d == 0.0 ? 0.0 : inversesqrt( d );
	vec3 h = texture2D( normalMap, vU ).xyz * 2.0 - 1.0;
	h.xy *= normalScale * k;
	N = normalize( X * h.x + Y * h.y + n * h.z );
	V = normalize( - vP );
	nv = clamp( dot( N, V ), 0.0, 1.0 );
	k2 = r * r;
	a2 = k2 * k2;
	F0 = mix( vec3( 0.04 ), c, m );
	vec3 dc = c * ( 1.0 - m );
	mat_ = brillant = vec3( 0.0 );

	vec3 l = spotLights[0].position - vP;
	float dl = length( l );
	l /= dl;
	float cone = smoothstep( spotLights[0].coneCos, spotLights[0].penumbraCos, dot( l, spotLights[0].direction ) );
	if ( cone > 0.0 && spotLights[0].color.r > 0.0 && dot( N, l ) > 0.0 )
		eclaire( l, spotLights[0].color * ( cone * chute( dl, spotLights[0].distance, spotLights[0].decay ) * ombre() ) );
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) if ( pointLights[i].color.r > 0.0 ) {
		l = pointLights[i].position - vP;
		dl = length( l );
		eclaire( l / dl, pointLights[i].color * chute( dl, pointLights[i].distance, pointLights[i].decay ) );
	}
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ )
		if ( directionalLights[i].color.g > 0.0 ) eclaire( directionalLights[i].direction, directionalLights[i].color );

	if ( tacheC.r > 0.0 ) {
		float q = recoit( vP, tacheP, tacheD );
		if ( q > 0.0 ) {
			l = tacheP - vP;
			dl = length( l );
			eclaire( l / dl, tacheC * q * chute( dl, 3.6, 1.0 ) );
		}
	}

	// ce que la pièce renvoie : la lumière douce, puis le reflet, plus ou moins net selon la matière
	vec3 wn = envMapRotation * normalize( ( vec4( N, 0.0 ) * viewMatrix ).xyz ), rv = reflect( - V, N );
	rv = envMapRotation * normalize( ( vec4( normalize( mix( rv, N, a2 ) ), 0.0 ) * viewMatrix ).xyz );
	vec3 doux = textureLod( envMap, wn, ENVMAP_MAX_LOD ).rgb * envMapIntensity,
		net = textureLod( envMap, rv, ENVMAP_MAX_LOD * r * ( 2.0 - r ) ).rgb * envMapIntensity;
	doux += mix( hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * dot( N, hemisphereLights[0].direction ) + 0.5 ) * 0.31831;
	// part réfléchie selon l'angle, approchée par Karis, et énergie rendue par les rebonds dans les creux
	vec4 e = r * vec4( - 1.0, - 0.0275, - 0.572, 0.022 ) + vec4( 1.0, 0.0425, 1.04, - 0.04 );
	vec2 f = vec2( - 1.04, 1.04 ) * ( min( e.x * e.x, exp2( - 9.28 * nv ) ) * e.x + e.y ) + e.zw;
	vec3 rebond = 1.0 + F0 * ( 1.0 / max( f.x + f.y, 0.1 ) - 1.0 );
	float creux = clamp( pow( nv + o.r, exp2( - 16.0 * r - 1.0 ) ) - 1.0 + o.r, 0.0, 1.0 );
	gl_FragColor = vec4(
		dc * ( mat_ * 0.31831 + doux * o.r ) + rebond * ( brillant + net * ( F0 * f.x + f.y ) * creux ) + emissive, opacity );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

const uni = (r: number, g: number, b: number, srgb = false) => {
  const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};
const blanc = uni(255, 255, 255, true),
  plat = uni(128, 128, 255),
  lisse = uni(255, 255, 255);

/** Une matière du jeu : les réglages de three.js, le programme ci-dessus. `coupe` : rien n'existe sous cette hauteur. */
export function matiere(p: T.MeshStandardMaterialParameters, coupe?: number) {
  // les mêmes images pour toutes, neutres s'il en manque : une seule variante du programme suffit alors
  const m = new T.MeshStandardMaterial({ map: blanc, normalMap: plat, roughnessMap: lisse, ...p });
  return habille(m, coupe);
}
export function habille(m: T.MeshStandardMaterial, coupe?: number) {
  m.forceSinglePass = true;
  m.userData.coupe = coupe;
  m.onBeforeCompile = (q) => {
    const d = coupe === undefined ? '' : `#define COUPE ${coupe.toFixed(3)}\n`;
    Object.assign(q.uniforms, vu);
    q.vertexShader = d + SOMMETS;
    q.fragmentShader = d + POINTS;
  };
  m.customProgramCacheKey = () => 'jeu' + (coupe ?? '');
  return m;
}
const jumelles = new WeakMap<T.Material, T.MeshStandardMaterial>();
/** Jumelle d'une matière pour les pièces répétées (maillons, clous) : leur programme lit la place de chaque exemplaire. */
export function repetee(x: T.MeshStandardMaterial) {
  let j = jumelles.get(x);
  if (!j) jumelles.set(x, (j = habille(x.clone(), x.userData.coupe as number | undefined)));
  return j;
}
/** Copie d'une matière qui n'existe qu'au-dessus d'une hauteur. */
export const coupee = (x: T.MeshStandardMaterial, coupe: number) => habille(x.clone(), coupe);
