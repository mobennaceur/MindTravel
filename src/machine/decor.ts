/* L'atelier, la nuit : la table, le mur flou, la lampe, le phare au loin. */
import * as T from 'three';
import { Bati, boite, cylindre, place, prise, projette, repete, tour } from '../moteur/formes.ts';
import { matiere, tache } from '../moteur/lumiere.ts';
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

/** Le croquis d'Héron : une grande roue au-dessus d'une petite, entre deux pignons. Il dit tout, à qui le regarde. */
function croquis() {
  const c = document.createElement('canvas');
  c.width = 568;
  c.height = 408;
  const x = c.getContext('2d')!,
    R = rng(12);
  x.fillStyle = '#c9a878';
  x.fillRect(0, 0, c.width, c.height);
  // les fibres du roseau, dans les deux sens
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(${R() < 0.5 ? '96,66,32' : '238,214,168'},${(0.04 + R() * 0.07).toFixed(3)})`;
    if (i % 2) x.fillRect(0, R() * c.height, c.width, 1 + R() * 2);
    else x.fillRect(R() * c.width, 0, 1 + R() * 2, c.height);
  }
  x.strokeStyle = 'rgba(58,32,16,.85)';
  x.lineCap = 'round';
  const roue = (cx: number, cy: number, r: number, n: number, gras: number) => {
    x.lineWidth = gras;
    x.beginPath();
    for (let i = 0; i <= n * 4; i++) {
      const a = (i / (n * 4)) * TAU,
        q = r * (i % 4 < 2 ? 1.08 : 0.94) + (R() - 0.5) * 1.2;
      x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    x.stroke();
    x.beginPath();
    x.arc(cx, cy, r * 0.16 + 2, 0, TAU);
    x.stroke();
  };
  const E = 172, // pixels par unité, comme sur la machine
    X = 200,
    Y = 330;
  roue(X, Y - (1.68 - 0.605) * E * 1.36, 0.2 * E * 1.36, 14, 2);
  roue(X, Y - (1.212 - 0.605) * E * 1.36, 0.29 * E * 1.36, 20, 4.5);
  roue(X, Y - (0.839 - 0.605) * E * 1.36, 0.105 * E * 1.36, 8, 4.5);
  roue(X, Y, 0.15 * E * 1.36, 11, 2);
  // le volet qui monte
  x.lineWidth = 2.4;
  x.strokeRect(350, 96, 150, 220);
  for (let i = 1; i < 6; i++) {
    x.beginPath();
    x.moveTo(352, 96 + i * 36);
    x.lineTo(498, 97 + i * 36);
    x.stroke();
  }
  x.beginPath();
  x.moveTo(425, 78);
  x.lineTo(425, 34);
  x.moveTo(409, 52);
  x.lineTo(425, 33);
  x.lineTo(441, 52);
  x.stroke();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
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
  // un papyrus déroulé : le croquis des roues. Il se pousse du doigt, et cache quelque chose
  const pap = new T.PlaneGeometry(1.42, 1.02, 18, 1),
    pp = pap.getAttribute('position');
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i),
      e = Math.max(0, Math.abs(x) - 0.54);
    pp.setZ(i, 0.05 + e * e * 3.6);
  }
  pap.computeVertexNormals();
  const feuille = new T.Group(),
    fm = new T.Mesh(
      pap.rotateX(-Math.PI / 2),
      matiere({ map: croquis(), roughness: 0.92, metalness: 0, side: T.DoubleSide }),
    );
  fm.castShadow = fm.receiveShadow = true;
  feuille.add(fm, prise(new T.BoxGeometry(1.42, 0.2, 1.02), 0, 0.06, 0));
  feuille.position.set(-4.02, 0, 0.74);
  feuille.rotation.y = -Math.PI / 2 - 0.1; // on le lit depuis le côté gauche, sous les roues
  g.add(feuille);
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
        2.6 + R.range(-0.3, 0.3),
        0.03,
        -2.6 + R.range(-0.3, 0.3),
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

  // le miroir de bronze, sur son pied : il renvoie la flamme où l'on veut
  const miroir = new T.Group(),
    M = new Bati(),
    pied = new Bati(),
    MZ = 0.95,
    MY = 0.72;
  pied.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.24, 0],
            [0.25, 0.03],
            [0.17, 0.07],
            [0.05, 0.11],
            [0.035, 0.2],
            [0.055, 0.25],
            [0.03, 0.3],
            [0.03, 0.38],
            [0, 0.38],
          ],
          24,
        ),
        2,
        1,
      ),
      3.3,
      0,
      MZ,
    ),
  );
  // la fourche qui le tient
  pied.mets(m.bronzeClair, place(new T.TorusGeometry(0.345, 0.022, 8, 28, Math.PI), 3.3, MY, MZ, Math.PI, Math.PI / 2));
  M.mets(
    m.argent,
    place(
      tour(
        [
          [0, 0.012],
          [0.27, 0.016],
          [0.29, 0.03],
        ],
        36,
      ),
      0,
      0,
      0,
      Math.PI / 2,
    ),
  );
  M.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [0.31, 0],
            [0.31, 0.03],
            [0.28, 0.045],
            [0.05, 0.05],
            [0.04, 0.075],
            [0, 0.08],
          ],
          36,
        ),
        2,
        1,
      ),
      0,
      0,
      0,
      -Math.PI / 2,
    ),
  );
  M.mets(m.or, place(new T.TorusGeometry(0.3, 0.018, 8, 36), 0, 0, -0.005));
  for (const s of [-1, 1]) M.mets(m.or, place(cylindre(0.02, 0.08, 8), s * 0.335, 0, -0.01, 0, 0, Math.PI / 2));
  miroir.add(M.groupe(), prise(new T.SphereGeometry(0.46, 12, 10)));
  miroir.position.set(3.3, MY, MZ);
  g.add(pied.groupe(), miroir);
  // le trait de lumière, de la flamme au miroir puis du miroir au but
  const trait = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { k: { value: 0 } },
      vertexShader: `varying vec2 u; varying vec3 n; void main(){ u = uv; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `varying vec2 u; varying vec3 n; uniform float k; void main(){ float a = (.22 + .78 * pow(abs(n.z), 2.2)) * k * (.25 + .75 * (1. - u.y)); gl_FragColor = vec4(vec3(1.,.70,.36) * a, 1.); }`,
    }),
    rayon = (r0: number, r1: number) => {
      const o = new T.Mesh(new T.CylinderGeometry(r1, r0, 1, 20, 1, true).translate(0, 0.5, 0), trait);
      o.renderOrder = 7;
      o.frustumCulled = false;
      g.add(o);
      return o;
    },
    aller = rayon(0.02, 0.24),
    retour = rayon(0.24, 0.2);
  const HAUT = new T.Vector3(0, 1, 0);
  const tend = (o: T.Object3D, a: T.Vector3, b: T.Vector3) => {
    const d = b.clone().sub(a);
    o.position.copy(a);
    o.scale.y = d.length();
    o.quaternion.setFromUnitVectors(HAUT, d.normalize());
  };
  /** Oriente le miroir pour que la flamme aille éclairer ce point. */
  const vise = (p: T.Vector3) => {
    const f = flamme.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.12, 0)),
      c = miroir.position,
      n = f.clone().sub(c).normalize().add(p.clone().sub(c).normalize());
    miroir.lookAt(c.clone().add(n));
    tache.de.copy(c);
    tache.vers.copy(p);
    tend(aller, f, c);
    tend(retour, c, p);
  };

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
    feuille,
    miroir,
    /** Point que le miroir éclaire. */
    vise,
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
      trait.uniforms.k!.value = tache.k * 0.95 * v;
      aller.visible = retour.visible = tache.k > 0.01;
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

export { boite };
