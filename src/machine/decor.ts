/* L'atelier, la nuit : la table, le mur flou, la lampe, le phare au loin. */
import * as T from 'three';
import { Bati, boite, cylindre, place, projette, repete, tour } from '../moteur/formes.ts';
import type { Matieres } from '../moteur/matieres.ts';
import { rng, smooth, TAU } from '../moteur/calcul.ts';

/** Une flamme : une image toujours tournée vers la caméra, qui se tord toute seule. */
export class Flamme extends T.Mesh<T.PlaneGeometry, T.ShaderMaterial> {
  force = 1;
  constructor(taille = 0.5) {
    super(
      new T.PlaneGeometry(1, 1).translate(0, 0.32, 0),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { t: { value: 0 }, f: { value: 1 }, s: { value: Math.random() * 9 } },
        vertexShader: `varying vec2 u; uniform float f;
          void main(){ u = uv; vec4 p = modelViewMatrix * vec4(0.,0.,0.,1.); vec2 e = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
          p.xy += position.xy * e * (0.35 + 0.65 * f); gl_Position = projectionMatrix * p; }`,
        fragmentShader: `varying vec2 u; uniform float t, f, s;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
          float n(vec2 p){ vec2 i = floor(p), q = fract(p); q = q*q*(3.-2.*q); return mix(mix(h(i),h(i+vec2(1,0)),q.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x), q.y); }
          void main(){
            vec2 p = vec2((u.x - .5) * 2., u.y);
            float y = p.y, w = (n(vec2(p.x * 2.2 + s, y * 2.6 - t * 3.1)) - .5) * smoothstep(.12, .9, y) * .95;
            float x = p.x + w;
            float l = .34 * pow(max(0., 1. - y), .62) * smoothstep(.0, .2, y + .04);
            float c = 1. - smoothstep(l * .35, l + .02, abs(x));
            float i = 1. - smoothstep(l * .05, l * .62 + .01, abs(x));
            float b = smoothstep(.02, .24, y);
            vec3 k = mix(vec3(1., .30, .04), vec3(1., .74, .28), i) * c + vec3(1., .92, .66) * i * i * (1. - y) * 1.1;
            k = mix(vec3(.12, .25, .9) * c * .8, k, b);
            float g = exp(-dot(vec2(p.x * 1.5, (y - .26) * 1.7), vec2(p.x * 1.5, (y - .26) * 1.7)) * 3.2) * .34 * smoothstep(1., .7, length(vec2(p.x, (y-.4)*1.6)));
            gl_FragColor = vec4((k + vec3(1., .46, .13) * g) * f, 1.);
          }`,
      }),
    );
    this.scale.setScalar(taille);
    this.renderOrder = 5;
  }
  avance(dt: number) {
    this.material.uniforms.t!.value += dt;
    this.material.uniforms.f!.value = this.force;
    this.visible = this.force > 0.01;
  }
}
/** Poussières dorées dans l'air ; la même matière sert aux étincelles. */
export class Grains extends T.Points<T.BufferGeometry, T.ShaderMaterial> {
  private p: Float32Array;
  private v: Float32Array;
  private vie: Float32Array;
  private i = 0;
  readonly n: number;
  constructor(n: number, couleur = 0xffd9a0, taille = 26) {
    const g = new T.BufferGeometry(),
      p = new Float32Array(n * 3).fill(-99),
      a = new Float32Array(n);
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('vie', new T.BufferAttribute(a, 1));
    super(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { c: { value: new T.Color(couleur) }, k: { value: taille } },
        vertexShader: `attribute float vie; varying float a; uniform float k;
          void main(){ a = vie; vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_PointSize = k * (.4 + .6 * vie) * 6. / -p.z; }`,
        fragmentShader: `varying float a; uniform vec3 c;
          void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c, a * pow(max(0., 1. - d), 2.)); }`,
      }),
    );
    this.n = n;
    this.p = p;
    this.vie = a;
    this.v = new Float32Array(n * 3);
    this.frustumCulled = false;
    this.renderOrder = 6;
  }
  /** Lance des grains depuis un point. */
  jette(o: T.Vector3, n: number, v = 1, haut = 1, large = 0.1) {
    for (let j = 0; j < n; j++) {
      const i = this.i++ % this.n,
        a = Math.random() * TAU,
        q = Math.random();
      this.p.set(
        [o.x + (Math.random() - 0.5) * large, o.y + (Math.random() - 0.5) * large, o.z + (Math.random() - 0.5) * large],
        i * 3,
      );
      this.v.set([Math.cos(a) * v * q, (0.3 + Math.random()) * haut, Math.sin(a) * v * q], i * 3);
      this.vie[i] = 0.6 + Math.random() * 0.4;
    }
  }
  avance(dt: number, poids = 2.6, use = 0.9) {
    let bouge = false;
    for (let i = 0; i < this.n; i++) {
      if (this.vie[i]! <= 0) continue;
      bouge = true;
      this.vie[i] = Math.max(0, this.vie[i]! - dt * use);
      this.v[i * 3 + 1]! -= poids * dt;
      for (let k = 0; k < 3; k++) this.p[i * 3 + k]! += this.v[i * 3 + k]! * dt;
    }
    this.visible = bouge;
    if (!bouge) return;
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.vie!.needsUpdate = true;
  }
}

export function decor(m: Matieres) {
  const g = new T.Group(),
    b = new Bati(),
    R = rng(4);
  // la table ronde, en planches
  const haut = projette(new T.CylinderGeometry(5.2, 5.2, 0.3, 72), 0.16, 'x');
  b.mets(m.table, place(haut, 0, -0.16, 0));
  b.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [5.2, -0.34],
            [5.27, -0.3],
            [5.27, -0.04],
            [5.2, 0],
            [5.16, 0.004],
          ],
          90,
        ),
        22,
        1,
      ),
      0,
      0,
      0,
    ),
  );
  // un papyrus déroulé : le croquis de la machine
  const pap = new T.PlaneGeometry(1.9, 1.35, 18, 1),
    pp = pap.getAttribute('position');
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i),
      e = Math.max(0, Math.abs(x) - 0.72);
    pp.setZ(i, 0.012 + e * e * 3.2);
  }
  pap.computeVertexNormals();
  b.mets(m.papyrus, place(pap, -2.6, 0, 3.05, -Math.PI / 2, 0, 0.42));
  // rouleaux, bol, roues, calame : ce qu'il a laissé
  for (const [x, z, a, l] of [
    [-3.6, -1.6, 0.5, 1.5],
    [-3.45, -1.95, 0.62, 1.3],
    [3.4, -1.9, 2.4, 1.6],
  ] as const) {
    const q = tour(
      [
        [0.05, -l / 2],
        [0.13, -l / 2],
        [0.14, -l / 2 + 0.02],
        [0.14, l / 2 - 0.02],
        [0.13, l / 2],
        [0.05, l / 2],
      ],
      14,
    );
    b.mets(m.papyrus, place(q, x, 0.14, z, 0, a, Math.PI / 2));
  }
  b.mets(
    m.terre,
    place(
      tour(
        [
          [0, 0.02],
          [0.2, 0],
          [0.24, 0.03],
          [0.4, 0.2],
          [0.44, 0.34],
          [0.42, 0.35],
          [0.37, 0.21],
          [0.2, 0.07],
          [0, 0.06],
        ],
        28,
      ),
      3.75,
      0,
      -0.55,
    ),
  );
  b.mets(m.bronze, place(cylindre(0.018, 1.3, 8, 0.03), -1.75, 0.03, 3.6, Math.PI / 2, 0, 1.1));
  for (let i = 0; i < 5; i++)
    b.mets(
      m.bronze,
      place(
        cylindre(0.03, 0.16, 8),
        3.4 + R.range(-0.4, 0.4),
        0.03,
        0.9 + R.range(-0.4, 0.4),
        Math.PI / 2,
        0,
        R.range(0, 3),
      ),
    );
  const fixe = b.groupe();
  g.add(fixe);
  // le mur : un tour d'horizon flou, éclairé de l'intérieur
  const mur = new T.Mesh(
    new T.CylinderGeometry(34, 34, 40, 48, 1, true),
    new T.MeshBasicMaterial({ map: m.decor, side: T.BackSide, fog: false }),
  );
  m.decor.repeat.set(-1, 1);
  mur.position.y = 5;
  mur.rotation.y = 1.02;
  g.add(mur);
  const sol = new T.Mesh(new T.CircleGeometry(34, 40), new T.MeshBasicMaterial({ color: 0x040202 }));
  sol.rotation.x = -Math.PI / 2;
  sol.position.y = -9;
  g.add(sol);

  // la lampe à huile
  const lampe = new T.Group();
  lampe.position.set(2.75, 0, 2.35);
  lampe.rotation.y = -0.7;
  const L = new Bati();
  L.mets(
    m.bronzeClair,
    repete(
      tour(
        [
          [0, 0],
          [0.34, 0],
          [0.36, 0.03],
          [0.3, 0.07],
          [0.12, 0.11],
          [0.09, 0.17],
          [0.16, 0.22],
          [0.36, 0.3],
          [0.42, 0.4],
          [0.38, 0.5],
          [0.24, 0.555],
          [0.2, 0.55],
          [0.12, 0.5],
          [0, 0.5],
        ],
        32,
      ),
      3,
      1,
    ),
  );
  const bec = tour(
    [
      [0.05, 0],
      [0.14, 0.02],
      [0.155, 0.12],
      [0.13, 0.4],
      [0.08, 0.5],
    ],
    18,
  );
  L.mets(m.bronzeClair, place(bec, 0.62, 0.42, 0, 0, 0, 1.32));
  L.mets(m.fer, place(cylindre(0.03, 0.14, 8), 0.66, 0.53, 0));
  const anse = new T.TorusGeometry(0.17, 0.035, 8, 22);
  L.mets(m.bronzeClair, place(anse, -0.5, 0.44, 0));
  lampe.add(L.groupe());
  const flamme = new Flamme(0.62);
  flamme.position.set(0.66, 0.58, 0);
  lampe.add(flamme);
  g.add(lampe);

  // lumières
  const cle = new T.SpotLight(0xffc68c, 0, 0, 0.5, 0.75, 1.1);
  cle.position.set(5.2, 8.6, 7.4);
  cle.target.position.set(0, 1.1, 0);
  cle.castShadow = true;
  cle.shadow.mapSize.set(1024, 1024);
  cle.shadow.camera.near = 4;
  cle.shadow.camera.far = 20;
  cle.shadow.bias = -0.0006;
  cle.shadow.normalBias = 0.02;
  cle.shadow.radius = 2.6;
  const pres = new T.PointLight(0xffa860, 0, 9, 1.6);
  const froid = new T.DirectionalLight(0x6f9cff, 0),
    phare = new T.DirectionalLight(0xcfe4ff, 0),
    ciel = new T.HemisphereLight(0x51639a, 0x2a1408, 0),
    face = new T.DirectionalLight(0xffdcb8, 0);
  froid.position.set(-6, 5, -7);
  phare.position.set(6, 2.4, -1);
  g.add(cle, cle.target, pres, froid, phare, ciel, face);
  const poussiere = new Grains(70, 0xffca8a, 7),
    etincelles = new Grains(90, 0xffb050, 20);
  g.add(poussiere, etincelles);

  let t = 0,
    pt = 0;
  const etat = {
    g,
    lampe,
    flamme,
    mur,
    cle,
    pres,
    phare,
    etincelles,
    /** Lumière de l'atelier, de 0 (nuit) à 1. */
    jour: 0,
    /** Passage du faisceau : 0 rien, 1 en plein sur la machine. */
    faisceau: 0,
    balaye: true,
    /** Secondes entre deux passages, et force de la lumière qui entre. */
    periode: 13,
    clarte: 0.42,
    phase: 0,
    avance(dt: number, cam: T.Camera) {
      t += dt;
      const v = 1 + 0.05 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 14.7 + 1) + 0.03 * Math.sin(t * 23.3 + 2),
        j = etat.jour;
      cle.intensity = 330 * j * (0.94 + 0.06 * v);
      pres.intensity = 9 * (0.05 + 0.95 * j) * v * flamme.force;
      flamme.getWorldPosition(pres.position);
      pres.position.y += 0.35;
      froid.intensity = 0.35 + 1.5 * j;
      ciel.intensity = 0.12 + 0.75 * j;
      // plus on s'éloigne du côté éclairé, plus la lumière qui accompagne le joueur est forte
      const loin =
        1 - Math.max(0, (cam.position.x * 0.57 + cam.position.z * 0.82) / Math.max(1, cam.position.length()));
      face.intensity = (0.5 + 1.25 * loin) * j;
      face.position.copy(cam.position);
      flamme.avance(dt);
      (mur.material as T.MeshBasicMaterial).color.setScalar(0.22 + 0.78 * j);
      if (etat.balaye) etat.phase = (etat.phase + dt / etat.periode) % 1;
      // le faisceau entre, balaie de gauche à droite, s'en va
      const p = etat.phase * etat.periode,
        f = smooth(0, 0.55, p) * (1 - smooth(1.7, 2.4, p));
      etat.faisceau = f;
      phare.intensity = f * etat.clarte;
      phare.position.set(7, 2.2, 4.5 - p * 3.6);
      pt += dt;
      if (pt > 0.35 && j > 0.3) {
        pt = 0;
        poussiere.jette(new T.Vector3(R.range(-3, 3), R.range(0.5, 5), R.range(-2, 3)), 2, 0.05, 0.05, 1);
      }
      poussiere.avance(dt, -0.012, 0.12);
      etincelles.avance(dt);
    },
  };
  return etat;
}
export type Decor = ReturnType<typeof decor>;

/** Reflets : une petite pièce lumineuse, chaude d'un côté et froide de l'autre, que les métaux renvoient. */
export function reflets(r: T.WebGLRenderer) {
  const s = new T.Scene(),
    p = new T.PMREMGenerator(r),
    mur = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: 0x1c120c, side: T.BackSide }));
  s.add(mur);
  const l = (c: number, k: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  l(0xffb066, 9, 5, 4, 6, 4.5, 7);
  l(0xffa050, 3.2, 9, 2, 0, 5.6, 2);
  l(0xffc890, 1.6, 3, 7, -7, 0, 7);
  l(0x6f9cff, 3.4, 5, 5, -8, 2, -5);
  l(0x86a8ff, 2, 3, 6, 9, 1, -4);
  l(0x3a2415, 1, 20, 20, 0, -5.8, 0);
  const t = p.fromScene(s, 0.035).texture;
  p.dispose();
  return t;
}
export { boite };
