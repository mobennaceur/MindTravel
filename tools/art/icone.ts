/* L'icône : le visage de la chouette d'Héron, éclairé par la lampe. Même modèle, mêmes matières que dans le jeu. */
import * as T from 'three';
import { charge } from '../../src/moteur/matieres.ts';
import { chouette } from '../../src/machine/chouette.ts';
import { reflets } from '../../src/machine/decor.ts';

const c = document.getElementById('jeu') as HTMLCanvasElement,
  r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
r.setSize(1024, 1024, false);
r.toneMapping = T.ACESFilmicToneMapping;
r.toneMappingExposure = 1.25;
r.shadowMap.enabled = true;
const s = new T.Scene(),
  cam = new T.PerspectiveCamera(24, 1, 0.1, 50),
  m = await charge(),
  o = chouette(m);
s.environment = reflets(r);
s.environmentIntensity = 0.95;
o.eveil = 1;
s.add(o.g);
const fond = new T.Mesh(
  new T.PlaneGeometry(12, 12),
  new T.ShaderMaterial({
    vertexShader: `varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 u; void main(){ vec2 p = (u - vec2(.5,.54)) * 2.; float d = length(p); vec3 c = mix(vec3(.085,.034,.014), vec3(.012,.008,.014), smoothstep(.0,.26,d)); c = mix(c, vec3(.008,.02,.06), smoothstep(.0,.3,-p.x+p.y*.3)*.7); gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  }),
);
fond.position.set(0, 0.7, -3);
s.add(fond);
const cle = new T.DirectionalLight(0xffc58a, 3.4),
  froid = new T.DirectionalLight(0x6f9cff, 3),
  bas = new T.PointLight(0xff9a45, 2.4, 6, 1.4);
cle.position.set(2.4, 2.6, 3.4);
froid.position.set(-3, 1.6, -2.4);
bas.position.set(0.9, 0.1, 1.5);
s.add(cle, froid, bas, new T.HemisphereLight(0x51639a, 0x2a1408, 0.8));
/** z : recul de la caméra (1 : plein cadre). */
const photo = (z: number) => {
  cam.position.set(0.06, 0.76, 1.52 * z);
  cam.lookAt(0, 0.695, 0);
  for (let i = 0; i < 40; i++) o.avance(0.02, new T.Vector3(0.12, 0.78, 3));
  o.yeux.forEach((y) => (y.material.uniforms.pupille!.value = 0.44));
  r.render(s, cam);
  return c.toDataURL('image/png');
};
r.compile(s, cam);
Object.assign(globalThis, { PRET: true, photo });
