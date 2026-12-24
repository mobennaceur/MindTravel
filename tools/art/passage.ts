/* Le décor derrière les portes : Bagdad à l'aube, vers 850. Le palais au dôme vert et la ville ronde sont attestés,
   leur aspect exact ne l'est pas : c'est une évocation. Photographié une fois par tools/art/passage.py. */
import * as T from 'three';
import { charge } from '../../src/moteur/matieres.ts';
import { chouette } from '../../src/machine/chouette.ts';
import { Bati, boite, cylindre, extrude, place, projette, repete, tour } from '../../src/moteur/formes.ts';
import { rng, TAU } from '../../src/moteur/calcul.ts';

const L = 1024,
  HH = 1536,
  c = document.getElementById('jeu') as HTMLCanvasElement,
  r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
r.setSize(L, HH, false);
r.toneMapping = T.ACESFilmicToneMapping;
r.toneMappingExposure = 1.05;
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
const s = new T.Scene(),
  cam = new T.PerspectiveCamera(50, L / HH, 0.1, 900),
  m = await charge(),
  R = rng(5);
const SOLEIL = new T.Vector3(-0.29, 0.13, -1).normalize();
const ciel = new T.Mesh(
  new T.SphereGeometry(600, 40, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { s: { value: SOLEIL } },
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 d; uniform vec3 s;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), q = fract(p); q = q*q*(3.-2.*q); return mix(mix(h(i),h(i+vec2(1,0)),q.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x), q.y); }
      float f(vec2 p){ return n(p)*.5 + n(p*2.1)*.25 + n(p*4.3)*.125 + n(p*8.7)*.06; }
      void main(){ vec3 v = normalize(d); float y = max(0., v.y);
        vec3 c = mix(vec3(1.,.52,.22), vec3(.62,.42,.46), smoothstep(0., .16, y)); c = mix(c, vec3(.10,.17,.36), smoothstep(.1, .52, y)); c = mix(c, vec3(.02,.045,.13), smoothstep(.45, .95, y));
        float g = max(0., dot(v, s)); c += vec3(1.,.62,.26) * pow(g, 22.) * .5 + vec3(1.,.86,.6) * pow(g, 420.) * 1.5;
        float a = f(vec2(atan(v.x, -v.z) * 5., v.y * 22.) + 3.); float b = smoothstep(.46, .74, a) * smoothstep(.02, .12, y) * (1. - smoothstep(.28, .5, y));
        c = mix(c, vec3(1.,.60,.38) * (.55 + .8 * pow(g, 5.)), b * .62);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
);
s.add(ciel);
for (let i = 0; i < 90; i++) {
  const a = R.range(-1, 1) * 0.6,
    e = R.range(0.5, 1),
    o = new T.Mesh(
      new T.CircleGeometry(R.range(0.35, 0.95), 8),
      new T.MeshBasicMaterial({
        color: 0xfff2d8,
        transparent: true,
        opacity: R.range(0.3, 0.95) * (e - 0.35),
        fog: false,
      }),
    );
  o.position.set(Math.sin(a) * 500 * Math.cos(e), 500 * Math.sin(e), -500 * Math.cos(a) * Math.cos(e));
  o.lookAt(0, 0, 0);
  s.add(o);
}
s.fog = new T.FogExp2(0xc98a66, 0.0062);
const pm = new T.PMREMGenerator(r),
  env = new T.Scene();
env.add(ciel.clone());
s.environment = pm.fromScene(env, 0.02).texture;
s.environmentIntensity = 0.85;
const sol = new T.DirectionalLight(0xffb070, 4.2);
sol.position
  .copy(SOLEIL)
  .multiplyScalar(160)
  .add(new T.Vector3(-40, 26, 0));
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
Object.assign(sol.shadow.camera, { left: -90, right: 90, top: 90, bottom: -40, near: 1, far: 420 });
sol.shadow.normalBias = 0.12;
sol.target.position.set(0, 0, -90);
const dos = new T.DirectionalLight(0x7f9ae0, 0.75);
dos.position.set(30, 50, 60);
s.add(sol, sol.target, dos, new T.HemisphereLight(0x7e8ec4, 0x5a3420, 0.75));
const std = (color: number, p = {}) =>
  new T.MeshStandardMaterial({
    color,
    roughness: 0.9,
    normalMap: m.bronze.normalMap,
    normalScale: new T.Vector2(1.6, 1.6),
    ...p,
  });
const brique = std(0xc58a5e),
  clair = std(0xe0b487),
  sombre = std(0x8c5238),
  emaille = new T.MeshStandardMaterial({ color: 0x1f8a78, roughness: 0.22, metalness: 0.12 }),
  bleu = new T.MeshStandardMaterial({ color: 0x2f6fa8, roughness: 0.25, metalness: 0.1 }),
  lueur = new T.MeshBasicMaterial({ color: 0xffc46a, fog: false }),
  or = m.or;
const b = new Bati(),
  dome = (R0: number, x: number, y: number, z: number, mat: T.Material, p = 1.12) => {
    const l: [number, number][] = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26,
        a = (t * Math.PI) / 2;
      l.push([R0 * Math.pow(Math.cos(a), 0.86) * (1 + 0.05 * Math.sin(t * Math.PI)), R0 * p * Math.sin(a)]);
    }
    const g = tour(l, 64),
      P = g.getAttribute('position');
    // côtes
    for (let i = 0; i < P.count; i++) {
      const a = Math.atan2(P.getZ(i), P.getX(i)),
        k = 1 + 0.018 * Math.cos(a * 24);
      P.setX(i, P.getX(i) * k);
      P.setZ(i, P.getZ(i) * k);
    }
    g.computeVertexNormals();
    b.mets(mat, place(g, x, y, z));
    b.mets(
      or,
      place(
        tour(
          [
            [0, 0],
            [R0 * 0.05, 0],
            [R0 * 0.02, R0 * 0.08],
            [R0 * 0.045, R0 * 0.14],
            [R0 * 0.02, R0 * 0.2],
            [0, R0 * 0.36],
          ],
          12,
        ),
        x,
        y + R0 * p - 0.02 * R0,
        z,
      ),
    );
  },
  arc = (l: number, h: number) => {
    const a = new T.Shape();
    a.moveTo(-l / 2, 0)
      .lineTo(l / 2, 0)
      .lineTo(l / 2, h * 0.55)
      .quadraticCurveTo(l / 2, h * 0.85, 0, h)
      .quadraticCurveTo(-l / 2, h * 0.85, -l / 2, h * 0.55)
      .closePath();
    return a;
  },
  baie = (x: number, y: number, z: number, l: number, h: number, on = true) => {
    b.mets(on ? lueur : sombre, place(new T.ShapeGeometry(arc(l, h), 8), x, y, z));
    b.mets(clair, place(extrude(arc(l * 1.22, h * 1.12), 0.3, 0.05), x, y - 0.02, z - 0.2));
  },
  creneaux = (x0: number, x1: number, y: number, z: number, e = 1) => {
    for (let x = x0; x < x1; x += e * 1.9)
      b.mets(brique, place(projette(new T.BoxGeometry(e, e * 1.1, e * 0.8), 0.1), x + e / 2, y + e * 0.5, z));
  };
// le palais et son dôme vert
b.mets(brique, place(projette(new T.BoxGeometry(34, 16, 30), 0.05), 0, 8, -118));
creneaux(-17, 17, 16, -103.4, 1);
b.mets(clair, place(projette(new T.BoxGeometry(15, 21, 3), 0.05), 0, 10.5, -102.6));
b.mets(lueur, place(new T.ShapeGeometry(arc(7.4, 14), 14), 0, 1, -101));
b.mets(bleu, place(extrude(arc(9, 15.6), 0.5, 0.1), 0, 1, -101.2));
for (const x of [-13.5, -10.2, 10.2, 13.5]) for (const y of [3, 9.4]) baie(x, y, -102.9, 1.7, 4.2, R() < 0.75);
b.mets(
  clair,
  place(
    repete(
      tour(
        [
          [0, 0],
          [11.4, 0],
          [11.4, 6],
          [11.8, 6.4],
          [11.2, 7],
          [0, 7],
        ],
        48,
      ),
      6,
      1,
    ),
    0,
    16,
    -118,
  ),
);
for (let i = 0; i < 14; i++) {
  const a = -1.35 + (i / 13) * 2.7;
  b.mets(lueur, place(new T.ShapeGeometry(arc(1.1, 3), 6), Math.sin(a) * 11.5, 17.6, -118 + Math.cos(a) * 11.5, 0, a));
}
dome(11.2, 0, 23, -118, emaille, 1.16);
// l'enceinte ronde, ses tours, sa porte
for (let i = -9; i <= 9; i++) {
  const a = i * 0.1,
    x = Math.sin(a) * 82,
    z = -150 + Math.cos(a) * 74;
  b.mets(brique, place(projette(new T.BoxGeometry(9, 9.5, 2.4), 0.07), x, 4.75, z, 0, a));
  b.mets(
    sombre,
    place(
      repete(
        tour(
          [
            [0, 0],
            [2.3, 0],
            [2.05, 11.6],
            [2.4, 12],
            [2.4, 13.2],
            [0, 13.2],
          ],
          18,
        ),
        2,
        1,
      ),
      x + 4.4 * Math.cos(a),
      0,
      z - 4.4 * Math.sin(a) + 0.6,
      0,
      a,
    ),
  );
  for (let k = -2; k <= 2; k++)
    b.mets(
      brique,
      place(new T.BoxGeometry(0.9, 1, 0.9), x + k * 1.75 * Math.cos(a), 10, z - k * 1.75 * Math.sin(a) + 0.7, 0, a),
    );
}
b.mets(clair, place(projette(new T.BoxGeometry(13, 15, 6), 0.06), 0, 7.5, -74.6));
b.mets(sombre, place(new T.ShapeGeometry(arc(5.4, 9.6), 12), 0, 0.4, -71.4));
b.mets(lueur, place(new T.ShapeGeometry(arc(4.6, 8.6), 12), 0, 0.4, -71.3));
creneaux(-6.5, 6.5, 15, -72.2, 1);
dome(4.6, 0, 15.2, -75.6, emaille, 1);
// maisons, petites coupoles
for (let i = 0; i < 190; i++) {
  const x = R.range(-74, 74),
    z = R.range(-150, -82),
    e = R.range(2.6, 6.4),
    h = R.range(3, 9.5) + (Math.abs(x) > 40 ? 2 : 0);
  if (Math.abs(x) < 20 && z < -98) continue;
  b.mets(
    R.pick([brique, clair, brique, sombre]),
    place(
      projette(new T.BoxGeometry(e, h, R.range(3, 6)), 0.09, 'x', R(), R()),
      x,
      h / 2 + 3,
      z,
      0,
      R.range(-0.2, 0.2),
    ),
  );
  if (R() < 0.17) dome(e * 0.36, x, h + 3, z, R() < 0.5 ? emaille : clair, 1);
  for (let k = 0; k < 2; k++)
    if (R() < 0.45)
      b.mets(
        lueur,
        place(new T.PlaneGeometry(0.42, 0.75), x + R.range(-0.3, 0.3) * e, 3 + h * R.range(0.4, 0.85), z + 3.05),
      );
}
// deux tours élancées
for (const [x, z, h] of [
  [-31, -96, 33],
  [36, -104, 29],
] as const) {
  b.mets(
    clair,
    place(
      repete(
        tour(
          [
            [0, 0],
            [2.4, 0],
            [1.75, h * 0.72],
            [2.5, h * 0.74],
            [2.5, h * 0.78],
            [1.4, h * 0.79],
            [1.25, h * 0.95],
            [1.6, h * 0.96],
            [0, h * 0.97],
          ],
          24,
        ),
        2,
        4,
      ),
      x,
      0,
      z,
    ),
  );
  dome(1.35, x, h * 0.965, z, emaille, 1.2);
}
// le fleuve et sa rive
const eau = new T.Mesh(
  new T.PlaneGeometry(400, 90, 1, 1),
  new T.MeshStandardMaterial({ color: 0x24465c, roughness: 0.16, metalness: 0.35 }),
);
eau.rotation.x = -Math.PI / 2;
eau.position.set(0, -0.6, -34);
const vagues = new T.DataTexture(
  (() => {
    const n = 256,
      d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const q = (k: number, l: number, f: number) => Math.sin(((x * k + y * l) / n) * TAU + f),
          X = 0.5 * q(3, 14, 0) + 0.4 * q(-5, 21, 1) + 0.3 * q(9, 33, 2),
          Y = 0.9 * q(2, 17, 0.4) + 0.7 * q(-4, 26, 2.2) + 0.5 * q(7, 41, 1);
        d.set([128 + X * 14, 128 + Y * 46, 235, 255], (y * n + x) * 4);
      }
    return d;
  })(),
  256,
  256,
);
vagues.wrapS = vagues.wrapT = T.RepeatWrapping;
vagues.repeat.set(26, 7);
vagues.needsUpdate = true;
vagues.generateMipmaps = true;
vagues.minFilter = T.LinearMipmapLinearFilter;
vagues.magFilter = T.LinearFilter;
eau.material.normalMap = vagues;
s.add(eau);
// le soleil se casse en éclats sur l'eau
const eclats = new T.Mesh(
  new T.PlaneGeometry(60, 62),
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 u; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), q = fract(p); q = q*q*(3.-2.*q); return mix(mix(h(i),h(i+vec2(1,0)),q.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x), q.y); }
      void main(){ float x = (u.x - .5) * 2.; float l = .16 + .3 * (1. - u.y);
        float a = n(vec2(u.x * 46., u.y * 150.)) * n(vec2(u.x * 17. + 5., u.y * 74.));
        float k = smoothstep(.2, .52, a) * exp(-x * x / (l * l)) * smoothstep(0., .25, u.y) * smoothstep(1., .9, u.y);
        gl_FragColor = vec4(vec3(1.,.62,.3) * k * 1.5, 1.);
        #include <colorspace_fragment>
      }`,
  }),
);
eclats.rotation.x = -Math.PI / 2;
eclats.position.set(-13, -0.5, -38);
s.add(eclats);
b.mets(sombre, place(projette(new T.BoxGeometry(400, 3, 12), 0.08), 0, -0.4, -73));
// palmiers
const palme = std(0x35422a, { side: T.DoubleSide, map: null }),
  palmier = (x: number, y: number, z: number, h: number, a = 0) => {
    const q = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0),
      new T.Vector3(h * 0.05, h * 0.5, 0),
      new T.Vector3(h * 0.12, h, 0),
    ]);
    b.mets(sombre, place(new T.TubeGeometry(q, 10, h * 0.024, 7), x, y, z, 0, a));
    for (let i = 0; i < 15; i++) {
      const t = (i / 15) * TAU + R(),
        l = h * R.range(0.36, 0.48),
        up = R.range(0.05, 0.75),
        g = new T.PlaneGeometry(l, h * 0.075, 9, 2),
        P = g.getAttribute('position');
      for (let j = 0; j < P.count; j++) {
        const u = P.getX(j) / l + 0.5,
          v = P.getY(j);
        P.setXYZ(
          j,
          u * l * Math.cos(up * 0.6),
          l * (up * u - (0.55 + up * 0.55) * u * u) - Math.abs(v) * 0.7,
          v * (1 - u * u) * 1.2,
        );
      }
      g.computeVertexNormals();
      const o = place(g, 0, 0, 0, 0, t);
      b.mets(palme, place(o, x + h * 0.12 * Math.cos(a), y + h, z - h * 0.12 * Math.sin(a)));
    }
  };
for (const [x, z, h] of [
  [-24, -69, 11],
  [-19.5, -68, 8.5],
  [21, -69, 10],
  [26, -68, 12.5],
  [-43, -70, 12],
  [45, -70, 11],
  [31.5, -69, 8],
] as const)
  palmier(x, 0.8, z, h, R() * 6);
// barques
for (const [x, z, e] of [
  [-9, -44, 1],
  [12, -52, 0.8],
  [4.5, -31, 1.1],
] as const) {
  const q = new T.CatmullRomCurve3([
      new T.Vector3(-3, 0.9, 0),
      new T.Vector3(-1.6, 0, 0),
      new T.Vector3(1.6, 0, 0),
      new T.Vector3(3, 0.9, 0),
    ]),
    g = new T.TubeGeometry(q, 18, 0.55, 8);
  g.scale(1, 0.62, 1.2);
  b.mets(sombre, place(g, x, -0.42, z, 0, 0.3, 0, e));
  b.mets(sombre, place(cylindre(0.06, 5.4, 6), x, 2.3 * e, z, 0, 0, 0, e));
  const v = new T.Shape().moveTo(0, 0).quadraticCurveTo(1.9, 1.6, 0.1, 4.6).closePath();
  b.mets(clair, place(new T.ShapeGeometry(v, 8), x + 0.05, 0.6 * e, z, 0, -0.35, 0, e));
  b.mets(lueur, place(new T.SphereGeometry(0.12, 8, 6), x - 2.4 * e, 0.75 * e, z));
}
const Y = 11;
// au premier plan : une terrasse, une balustrade ajourée, un brûle-parfum, et la chouette qui regarde la ville
const pierre = m.marbre.clone();
pierre.color.set(0xb58f6c);
b.mets(pierre, place(projette(boite(14, 0.34, 1.0, 0.05), 0.4), 0, Y + 2.2, -4.4));
b.mets(pierre, place(projette(boite(14, 0.24, 0.9, 0.05), 0.4), 0, Y + 0.3, -4.4));
for (let i = -9; i <= 9; i++)
  b.mets(
    pierre,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.17, 0],
            [0.17, 0.12],
            [0.08, 0.22],
            [0.16, 0.62],
            [0.18, 0.84],
            [0.09, 1.2],
            [0.08, 1.34],
            [0.16, 1.46],
            [0.16, 1.62],
            [0, 1.62],
          ],
          20,
        ),
        1,
        1,
      ),
      i * 0.55,
      Y + 0.42,
      -4.4,
    ),
  );
b.mets(
  m.bronzeClair,
  place(
    repete(
      tour(
        [
          [0, 0],
          [0.3, 0],
          [0.32, 0.05],
          [0.12, 0.14],
          [0.1, 0.3],
          [0.34, 0.5],
          [0.44, 0.72],
          [0.36, 0.78],
          [0.42, 0.84],
          [0.3, 1.1],
          [0.1, 1.28],
          [0.06, 1.42],
          [0, 1.44],
        ],
        30,
      ),
      4,
      2,
    ),
    -1.45,
    Y + 2.37,
    -4.4,
  ),
);
s.add(b.groupe());
const o = chouette(m);
o.eveil = 1;
o.g.position.set(0.95, Y + 2.37, -4.35);
o.g.rotation.y = Math.PI + 0.34;
o.g.scale.setScalar(1.5);
for (let i = 0; i < 90; i++) o.avance(0.03, new T.Vector3(-14, 24, -118));
s.add(o.g);
const chaud = new T.PointLight(0xffa050, 12, 9, 1.6);
chaud.position.set(-1.3, Y + 4.1, -3.2);
const devant = new T.DirectionalLight(0x9db4ff, 0.5);
devant.position.set(2, 6, 9);
s.add(chaud, devant);
cam.position.set(0.12, Y + 4.6, 1.5);
cam.lookAt(0, 13.2, -60);
r.compile(s, cam);
Object.assign(globalThis, {
  PRET: true,
  /** Avec la chouette (fin du chapitre) ou sans elle (vu par les portes, avant qu'elle n'y entre). */
  photo(avec: boolean) {
    o.g.visible = avec;
    r.render(s, cam);
    return c.toDataURL('image/png');
  },
});
