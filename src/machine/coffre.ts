/* Le coffre : bois et bronze. Une porte à verrous devant, un volet à manivelle à gauche, des cercles gravés à droite,
   un couvercle en deux moitiés. Une unité vaut dix centimètres. */
import * as T from 'three';
import {
  anneau,
  Bati,
  boite,
  cadre,
  cylindre,
  engrenage,
  hublot,
  place,
  prise,
  projette,
  repete,
  tour,
} from '../moteur/formes.ts';
import { habille, RECOIT, repetee, tache } from '../moteur/lumiere.ts';
import type { Matieres } from '../moteur/matieres.ts';
import { clamp, smooth, TAU } from '../moteur/calcul.ts';
import { Chaine } from './chaine.ts';

export const COTE = { l: 3.4, p: 2.7, bas: 0.2, haut: 2.35, dessus: 2.5 };
const PI = Math.PI;
/** Hauteurs, sur le côté gauche : pignon de la manivelle, axes nus, pignon du volet. Les écarts décident des roues qui vont. */
const PIGNON = 1.68,
  AXES = [1.212, 0.839] as const,
  BAS = 0.605;
const boule = (r: number, seg = 14): T.BufferGeometry => new T.SphereGeometry(r, seg, Math.round(seg * 0.7));
/** Bande de bronze à grecques, face vers +z. */
function bande(l: number, h: number) {
  const g = new T.BoxGeometry(l, h, 0.035);
  return repete(g, Math.max(1, Math.round((l / h / 8) * 8) / 8), 1);
}
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export function coffre(m: Matieres) {
  const g = new T.Group(),
    { l, p, bas, haut } = COTE,
    H = haut - bas,
    yc = (haut + bas) / 2,
    b = new Bati(),
    bois = (q: T.BufferGeometry, fil: 'x' | 'y' | 'z' = 'x', d = 0) => projette(q, 0.36, fil, d, d * 0.7),
    metal = (q: T.BufferGeometry, k = 0.55) => projette(q, k);
  // ——— caisse
  b.mets(
    m.bois,
    place(bois(cadre(l, H, 0.14, 1.9, 1.35, 0, 1.225 - yc)), 0, yc, p / 2 - 0.07),
    place(bois(boite(l, H, 0.14), 'x', 0.3), 0, yc, -p / 2 + 0.07),
    place(bois(cadre(p - 0.28, H, 0.14, 1.65, 1.55, -0.175, 0), 'x', 0.6), -l / 2 + 0.07, yc, 0, 0, -PI / 2),
    place(bois(boite(p - 0.28, H, 0.14), 'x', 0.15), l / 2 - 0.07, yc, 0, 0, PI / 2),
    place(bois(boite(l, 0.12, p), 'x', 0.45), 0, bas + 0.06, 0),
  );
  // ——— ferrures : arêtes, bandes à grecques, pieds, clous
  const clou: [number, number, number][] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (l / 2),
        z = sz * (p / 2);
      b.mets(
        m.bronze,
        place(metal(boite(0.17, H + 0.02, 0.03, 0.008, 1)), x - sx * 0.075, yc, z + sz * 0.006),
        place(metal(boite(0.03, H + 0.02, 0.17, 0.008, 1)), x + sx * 0.006, yc, z - sz * 0.075),
        place(
          repete(
            tour(
              [
                [0, 0],
                [0.13, 0],
                [0.15, 0.02],
                [0.13, 0.06],
                [0.09, 0.09],
                [0.1, 0.12],
                [0.17, 0.17],
                [0.19, 0.21],
                [0.19, 0.23],
                [0, 0.23],
              ],
              20,
            ),
            2,
            1,
          ),
          x - sx * 0.24,
          0,
          z - sz * 0.24,
        ),
      );
      for (let i = 0; i < 6; i++) {
        const y = bas + 0.32 + i * 0.302;
        clou.push([x - sx * 0.075, y, z + sz * 0.02], [x + sx * 0.02, y, z - sz * 0.075]);
      }
    }
  const lz = p - 0.32,
    lx = l - 0.32;
  for (const y of [bas + 0.11, haut - 0.11])
    b.mets(
      m.frise,
      place(bande(lx, 0.19), 0, y, p / 2 + 0.006),
      place(bande(lx, 0.19), 0, y, -p / 2 - 0.006, 0, PI),
      place(bande(lz, 0.19), -l / 2 - 0.006, y, 0, 0, -PI / 2),
      place(bande(lz, 0.19), l / 2 + 0.006, y, 0, 0, PI / 2),
    );
  b.mets(m.corde, place(cylindre(0.012, 1.35, 6), 0.66, 1.6, 0.5)); // corde du poids : il monte le long
  // encadrements des deux fenêtres
  b.mets(m.bronze, place(metal(cadre(2.06, 1.51, 0.07, 1.89, 1.34)), 0, 1.225, p / 2 + 0.005));
  b.mets(m.bronze, place(metal(cadre(1.79, 1.69, 0.06, 1.65, 1.55)), -l / 2 - 0.004, yc, -0.175, 0, -PI / 2));
  // ——— côté droit : trois cercles, le même dessin que le cadran
  for (const [r, e] of [
    [0.8, 0.034],
    [0.545, 0.024],
    [0.285, 0.022],
  ] as const)
    b.mets(m.bronze, place(metal(anneau(r - e, r, 0.03, 1)), l / 2 + 0.004, yc, 0, 0, PI / 2));
  // les signes cachés entre les cercles : ils ne se voient que dans la lumière, puis gardent une lueur
  const marques = new T.Mesh(
    new T.PlaneGeometry(1.62, 1.62),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        map: { value: m.marques },
        de: { value: tache.de },
        dir: { value: new T.Vector3() },
        k: { value: 0 },
        phare: { value: 0 },
        garde: { value: new T.Vector3() },
      },
      vertexShader: `varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `varying vec2 u; varying vec3 w; uniform sampler2D map; uniform vec3 de, dir, garde; uniform float k, phare;
        ${RECOIT}
        void main(){
          float r = length(u - .5) * 1.62, g = r > .55 ? garde.x : r > .27 ? garde.y : garde.z;
          float a = texture2D(map, u).g, l = recoit(w, de, dir) * k;
          if (a < .3) g = 0.; // les cercles ne gardent rien
          a *= clamp(max(max(phare, g), l * 1.2), 0., 1.);
          gl_FragColor = vec4(mix(vec3(.72, .86, 1.), vec3(1., .82, .45), clamp(max(g * 1.4, l) , 0., 1.)) * (1. + l * .6), a);
        }`,
    }),
  );
  marques.frustumCulled = false;
  marques.position.set(l / 2 + 0.024, yc, 0);
  marques.rotation.y = PI / 2;
  g.add(marques);
  // ——— rebord du haut
  b.mets(m.bronze, place(metal(cadre(l + 0.02, p + 0.02, 0.05, 2.86, 2.16)), 0, haut - 0.01, 0, -PI / 2));

  // ——— niche de devant
  const dedans = habille(m.boisSombre.clone());
  dedans.side = T.BackSide;
  const niche = new T.Mesh(projette(new T.BoxGeometry(1.9, 1.35, 1.05), 0.36, 'x', 0.2), dedans);
  niche.position.set(0, 1.225, p / 2 - 0.14 - 0.525);
  niche.receiveShadow = true;
  const nicheG = new T.Mesh(projette(new T.BoxGeometry(0.72, 1.55, 1.65), 0.36, 'x', 0.4), dedans);
  nicheG.position.set(-l / 2 + 0.14 + 0.36, yc, -0.175);
  nicheG.receiveShadow = true;
  g.add(niche, nicheG);
  b.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.36, 0],
            [0.38, 0.03],
            [0.34, 0.06],
            [0.31, 0.07],
            [0.31, 0.11],
            [0.34, 0.13],
            [0.34, 0.15],
            [0, 0.15],
          ],
          36,
        ),
        3,
        1,
      ),
      0,
      0.55,
      0.7,
    ),
  );
  const roues: { o: T.Object3D; k: number }[] = [];
  for (const [x, y, r, d, k, z] of [
    [-0.58, 1.42, 0.3, 22, 1, 0.24],
    [-0.12, 1.55, 0.19, 14, -22 / 14, 0.24],
    [0.36, 1.32, 0.36, 26, 22 / 26, 0.24],
    [-0.7, 0.92, 0.22, 16, -22 / 16, 0.3],
  ] as const) {
    const o = new T.Mesh(metal(engrenage(r, d, 0.06)), m.bronzeClair);
    o.position.set(x, y, z);
    o.receiveShadow = true;
    g.add(o);
    roues.push({ o, k });
    b.mets(m.fer, place(cylindre(0.03, 0.16, 10), x, y, z - 0.02, PI / 2));
  }
  g.add(b.groupe());

  // clous
  const tete = new T.InstancedMesh(new T.IcosahedronGeometry(0.03, 1), repetee(m.bronzeClair), clou.length + 24);
  const M = new T.Matrix4();
  for (let i = 0; i < 12; i++) {
    clou.push([-0.96 + (i % 6) * 0.384, i < 6 ? 0.5 : 1.95, p / 2 + 0.042]);
    clou.push([-l / 2 - 0.036, i < 6 ? 0.455 : 2.095, -0.95 + (i % 6) * 0.31]);
  }
  clou.forEach((c, i) => tete.setMatrixAt(i, M.makeTranslation(...c)));
  tete.count = clou.length;
  g.add(tete);

  // ——— la porte de devant, qui se rabat comme un pont-levis
  const porte = new T.Group();
  porte.position.set(0, 0.55, p / 2 - 0.05);
  const P = new Bati();
  P.mets(m.plaque, place(new T.PlaneGeometry(1.88, 1.336), 0, 0.673, 0.053));
  P.mets(m.bronze, place(metal(boite(1.88, 1.336, 0.034, 0.012, 1)), 0, 0.673, 0.035));
  P.mets(m.bois, place(bois(hublot(1.88, 1.336, 0.1, 0.535), 'x', 0.8), 0, 0.673, -0.036));
  P.mets(m.bronze, place(metal(anneau(0.53, 0.59, 0.03, 1)), 0, 0.673, -0.088));
  for (const x of [-0.62, 0, 0.62]) P.mets(m.bronzeClair, place(cylindre(0.045, 0.3, 14), x, 0, 0.02, 0, 0, PI / 2));
  // l'index du cadran : une pointe, du côté du coffre
  const pointe = new T.Shape().moveTo(-0.055, 0).lineTo(0.055, 0).lineTo(0, 0.1).closePath();
  P.mets(m.or, place(metal(new T.ExtrudeGeometry(pointe, { depth: 0.03, bevelEnabled: false })), 0, 0.055, -0.115));
  // pitons des verrous
  const piton = () => new T.TorusGeometry(0.075, 0.022, 8, 16, PI);
  for (const s of [-1, 1])
    for (const x of [0.77, 0.885]) P.mets(m.bronzeClair, place(piton(), s * x, 1.07, 0.06, PI / 2, PI / 2, 0));
  porte.add(P.groupe());
  g.add(porte);
  const gache = new Bati();
  for (const s of [-1, 1]) {
    gache.mets(m.bronzeClair, place(metal(boite(0.13, 0.24, 0.05, 0.015)), s * 1.09, 1.62, p / 2 + 0.05));
    gache.mets(m.bronzeClair, place(piton(), s * 1.09, 1.62, p / 2 + 0.05, PI / 2, PI / 2, 0));
  }
  g.add(gache.groupe());
  // les prunelles suivent le doigt
  const prunelles = [-1, 1].map((s) => {
    const o = new T.Mesh(
      repete(
        tour(
          [
            [0, 0.045],
            [0.03, 0.043],
            [0.032, 0.03],
            [0.06, 0.024],
            [0.078, 0],
          ],
          22,
        ),
        1,
        1,
      ),
      m.or,
    );
    o.rotation.x = PI / 2;
    o.position.set(s * 0.3745, 0.62, 0.056);
    porte.add(o);
    return o;
  });
  // verrous
  const verrou = (s: 1 | -1) => {
    const o = new T.Group(),
      q = new Bati();
    q.mets(m.or, place(metal(cylindre(0.047, 0.62, 16)), s * 0.29, 0, 0, 0, 0, PI / 2));
    q.mets(
      m.or,
      place(
        repete(
          tour(
            [
              [0.05, 0],
              [0.05, 0.05],
              [0.085, 0.08],
              [0.1, 0.13],
              [0.085, 0.185],
              [0.04, 0.21],
              [0, 0.213],
            ],
            20,
          ),
          1,
          1,
        ),
        0,
        0,
        0,
        PI / 2,
      ),
    );
    o.add(q.groupe());
    o.position.set(s * 0.62, 1.07, 0.125);
    o.add(prise(new T.BoxGeometry(0.46, 0.4, 0.4), 0, -0.04, 0.08));
    porte.add(o);
    return o;
  };
  const verrouG = verrou(-1),
    verrouD = verrou(1);
  // crochet qui retient le verrou de droite
  const crochet = new T.Group();
  crochet.position.set(0.24, 1.215, 0.15);
  const cs = new T.Shape();
  cs.moveTo(0, 0.045)
    .lineTo(0.36, 0.045)
    .quadraticCurveTo(0.44, 0.03, 0.43, -0.07)
    .lineTo(0.395, -0.24)
    .lineTo(0.3, -0.26);
  cs.quadraticCurveTo(0.345, -0.12, 0.31, -0.045)
    .lineTo(0, -0.045)
    .absarc(0, 0, 0.055, -PI / 2, PI / 2, true);
  const C = new Bati();
  C.mets(
    m.argent,
    metal(
      new T.ExtrudeGeometry(cs, {
        depth: 0.045,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 1,
        curveSegments: 8,
      }),
    ),
  );
  C.mets(m.bronzeClair, place(boule(0.055), 0, 0, 0.05));
  crochet.add(C.groupe());
  crochet.add(prise(new T.BoxGeometry(0.72, 0.34, 0.3), 0.22, 0.07, 0.12)); // au-dessus du verrou, sans le couvrir
  porte.add(crochet);

  // le disque qui bascule : bois d'un côté, cadran de l'autre
  const bascule = new T.Group();
  bascule.position.set(0, 0.673, -0.046);
  porte.add(bascule);
  const dos = new T.Mesh(projette(anneau(0, 0.522, 0.03, 1), 0.36, 'x', 0.8), m.bois);
  dos.rotation.x = PI;
  dos.position.z = -0.022;
  const sceau = new T.Mesh(anneau(0, 0.2, 0.03, 1.02), m.cadran); // le cœur du cadran sert de sceau
  sceau.rotation.x = PI;
  sceau.position.z = -0.045;
  bascule.add(dos, sceau);

  // chaînes du pont-levis
  const chaines = [-1, 1].map((s) => {
    const c = new Chaine(13, 1.42, m.bronzeClair, 0.03);
    g.add(c);
    return { c, s };
  });
  const suitPorte = () => {
    porte.updateMatrix();
    for (const { c, s } of chaines)
      c.entre(V(s * 1.0, 1.84, p / 2 + 0.02), V(s * 0.88, 1.27, -0.06).applyMatrix4(porte.matrix));
  };
  suitPorte();

  // ——— cordon de la niche
  const cordon = new T.Group();
  cordon.position.set(0.62, 1.5, 1.0);
  const anneauCordon = new Bati();
  anneauCordon.mets(m.or, place(new T.TorusGeometry(0.105, 0.024, 10, 24), 0, -0.24, 0));
  anneauCordon.mets(m.or, place(boule(0.045), 0, -0.1, 0));
  anneauCordon.mets(m.corde, place(cylindre(0.014, 0.8, 8), 0, 0.34, 0));
  cordon.add(anneauCordon.groupe());
  cordon.add(prise(new T.BoxGeometry(0.42, 0.6, 0.4), 0, -0.18, 0));
  g.add(cordon);
  const poids = new T.Group(),
    pq = new Bati();
  pq.mets(
    m.fer,
    repete(
      tour(
        [
          [0, 0],
          [0.11, 0.01],
          [0.13, 0.05],
          [0.13, 0.26],
          [0.09, 0.31],
          [0.03, 0.33],
          [0, 0.33],
        ],
        18,
      ),
      1,
      1,
    ),
  );
  poids.add(pq.groupe());
  poids.position.set(0.66, 0.58, 0.5);
  g.add(poids);

  // ——— volet de gauche : des lattes qui filent vers l'intérieur
  const N = 8,
    hl = 1.55 / N + 0.004,
    xv = -l / 2 + 0.055;
  const lattes = Array.from({ length: N }, (_, i) => {
    const o = new T.Group(),
      q = new Bati();
    q.mets(m.bois, place(bois(boite(0.05, hl - 0.012, 1.67, 0.018, 1), 'z', i * 0.37), 0, 0, 0));
    if (i === 0) q.mets(m.bronzeClair, place(metal(boite(0.06, 0.06, 0.5, 0.02)), -0.045, 0, 0));
    for (const z of [-0.74, 0.74]) q.mets(m.bronzeClair, place(boule(0.026, 8), -0.03, 0, z));
    o.add(q.groupe());
    g.add(o);
    return o;
  });
  const leve = (k: number) => {
    lattes.forEach((o, i) => {
      const s = 0.5 + hl * (i + 0.5) + k * 1.56,
        top = 2.05,
        r = 0.12,
        q = s - top;
      let x = xv,
        y = s,
        a = 0;
      if (q > 0) {
        const arc = (r * PI) / 2,
          t = Math.min(1, q / arc);
        a = (t * PI) / 2;
        x = xv + r * (1 - Math.cos(a)) + Math.max(0, q - arc);
        y = top + r * Math.sin(a);
      }
      o.position.set(x, y, -0.175);
      o.rotation.z = -a;
    });
  };
  leve(0);
  // manivelle
  const volant = new T.Group(),
    vq = new Bati();
  vq.mets(m.bronzeClair, metal(anneau(0.27, 0.34, 0.06, 1)));
  for (let i = 0; i < 4; i++)
    vq.mets(m.bronzeClair, place(metal(boite(0.6, 0.045, 0.04, 0.012, 1)), 0, 0, 0, 0, 0, (i * PI) / 4));
  vq.mets(
    m.or,
    place(
      repete(
        tour(
          [
            [0.1, -0.05],
            [0.1, 0.05],
            [0.07, 0.08],
            [0, 0.09],
          ],
          20,
        ),
        1,
        1,
      ),
      0,
      0,
      0,
      PI / 2,
    ),
  );
  vq.mets(
    m.boisSombre,
    place(
      repete(
        tour(
          [
            [0.03, 0],
            [0.05, 0.04],
            [0.06, 0.12],
            [0.045, 0.2],
            [0, 0.22],
          ],
          16,
        ),
        1,
        1,
      ),
      0,
      0.305,
      0.03,
      PI / 2,
    ),
  );
  volant.add(vq.groupe());
  const axeVolant = new T.Group();
  axeVolant.position.set(-l / 2 - 0.13, PIGNON, 1.0);
  axeVolant.rotation.y = -PI / 2;
  axeVolant.add(volant);
  const pignon = new T.Mesh(metal(engrenage(0.2, 16, 0.07, 0.4, 4)), m.bronze);
  pignon.position.z = -0.075;
  axeVolant.add(pignon);
  volant.add(prise(new T.CylinderGeometry(0.34, 0.34, 0.16, 20).rotateX(PI / 2), 0, 0, 0.04)); // sa taille dessinée : la roue du dessous doit pouvoir se reprendre
  g.add(axeVolant);
  // sous la manivelle, deux axes nus : il manque deux roues entre le pignon du haut et celui du bas
  const train = new T.Group();
  train.position.set(-l / 2 - 0.055, 0, 1.0);
  train.rotation.y = -PI / 2;
  const entraine = new T.Mesh(metal(engrenage(0.15, 12, 0.07, 0.4, 4)), m.bronze);
  entraine.position.set(0, BAS, 0);
  entraine.castShadow = entraine.receiveShadow = true;
  const taxe = new Bati();
  for (const y of AXES) {
    taxe.mets(m.argent, place(cylindre(0.026, 0.2, 14), 0, y, 0.02, PI / 2));
    taxe.mets(
      m.argent,
      place(
        repete(
          tour(
            [
              [0, 0],
              [0.06, 0],
              [0.06, 0.012],
              [0.03, 0.018],
            ],
            20,
          ),
          1,
          1,
        ),
        0,
        y,
        -0.045,
        PI / 2,
      ),
    );
  }
  taxe.mets(m.fer, place(cylindre(0.022, 0.12, 10), 0, BAS, 0.02, PI / 2));
  train.add(taxe.groupe(), entraine);
  g.add(train);
  // trois roues traînent sur la table ; deux ont leur place, et une seule façon de s'y mettre
  const ROUES = [
    { r: 0.105, dents: 9, p: [-2.8, 0.045, 1.12], a: 0.4 },
    { r: 0.185, dents: 15, p: [-3.05, 0.045, 0.56], a: 1.1 },
    { r: 0.29, dents: 23, p: [-2.75, 0.045, -0.2], a: 0.2 },
  ].map(({ r, dents, p: q, a }) => {
    const o = new T.Group(),
      x = new T.Mesh(metal(engrenage(r, dents, 0.07, 0.34, r < 0.12 ? 3 : 5)), m.bronzeClair);
    x.castShadow = x.receiveShadow = true;
    o.add(x, prise(new T.SphereGeometry(Math.max(0.24, r * 1.1), 10, 8)));
    o.position.set(q[0]!, q[1]!, q[2]!);
    o.rotation.set(-PI / 2, 0, a);
    g.add(o);
    return { o, r, repos: { p: o.position.clone(), q: o.quaternion.clone() } };
  });

  // ——— couvercle en deux moitiés
  const moitie = (s: 1 | -1) => {
    const o = new T.Group(),
      q = new Bati(),
      lm = l / 2 + 0.02;
    q.mets(m.bois, place(bois(boite(lm, 0.13, p + 0.06), 'z', 0.5 + s * 0.2), (s * lm) / 2, 0.065, 0));
    q.mets(m.bronze, place(metal(boite(0.12, 0.02, p + 0.08, 0.008, 1)), s * (lm - 0.05), 0.135, 0));
    for (const z of [-1, 1])
      q.mets(m.bronze, place(metal(boite(lm, 0.02, 0.12, 0.008, 1)), (s * lm) / 2, 0.135, z * (p / 2 - 0.02)));
    q.mets(m.bronze, place(metal(boite(0.05, 0.022, p + 0.08, 0.008, 1)), s * 0.026, 0.135, 0));
    // demi-médaillon
    const d = anneau(0, 0.62, 0.03, 0.64),
      demi = new T.Shape();
    d.dispose();
    demi.absarc(0, 0, 0.62, -PI / 2, PI / 2, false);
    demi.closePath();
    const md = new T.ExtrudeGeometry(demi, { depth: 0.02, bevelEnabled: false, curveSegments: 24 }),
      mp = md.getAttribute('position'),
      mu = md.getAttribute('uv');
    for (let i = 0; i < mp.count; i++) mu.setXY(i, (s * mp.getX(i)) / 1.3 + 0.5, mp.getY(i) / 1.3 + 0.5);
    q.mets(m.cadran, place(md, 0, 0.132, 0, -PI / 2, 0, s > 0 ? 0 : PI));
    o.add(q.groupe());
    o.add(prise(new T.BoxGeometry(lm, 0.3, p + 0.1), (s * lm) / 2, 0.16, 0));
    o.position.y = haut + 0.012;
    g.add(o);
    return o;
  };
  const couvercleG = moitie(-1),
    couvercleD = moitie(1);
  // sous le couvercle : le noir, puis une lueur qui monte du fond, avec sa poussière
  const fond = new T.ShaderMaterial({
      uniforms: { k: { value: 0 }, t: { value: 0 } },
      vertexShader: `varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 u; uniform float k, t;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), q = fract(p); q = q * q * (3. - 2. * q); return mix(mix(h(i), h(i + vec2(1, 0)), q.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), q.x), q.y); }
        void main(){
          vec2 p = u / vec2(1.43, 1.08);
          float bord = (1. - smoothstep(.55, 1., abs(p.x))) * (1. - smoothstep(.5, 1., abs(p.y)));
          float f = n(u * 2.6 + vec2(t * .25, -t * .4)) * .6 + n(u * 6.1 - vec2(t * .5, t * .3)) * .4;
          float a = k * bord * (.45 + .8 * f) * exp(-dot(p, p) * .9);
          gl_FragColor = vec4(vec3(.012, .008, .005) + vec3(.95, .27, .04) * a + vec3(.9, .5, .14) * a * a * .45, 1.);
          #include <colorspace_fragment>
        }`,
    }),
    noir = new T.Mesh(new T.PlaneGeometry(2.86, 2.16), fond);
  noir.rotation.x = -PI / 2;
  noir.position.y = haut - 0.02;
  g.add(noir);

  // ——— volume qui cache, pour le doigt
  const bloc = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    const o = prise(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    g.add(o);
    return o;
  };
  // la porte aussi se touche, ouverte ou fermée
  const battant = prise(new T.BoxGeometry(1.88, 1.336, 0.1), 0, 0.673, -0.02);
  porte.add(battant);
  // la masse du coffre, avec ses deux niches en creux
  const ecrans = [
    battant,
    bloc(-0.8, 1.7, bas, haut, -1.35, 0.14),
    bloc(-1.7, -1, bas, haut, 0.7, 1.35),
    bloc(1, 1.7, bas, haut, 0.14, 1.35),
    bloc(-1, 1, 1.92, haut, 0.14, 1.35),
    bloc(-1, 1, bas, 0.53, 0.14, 1.35),
    bloc(-1.7, -0.8, bas, haut, -1.35, -1.02),
    bloc(-1.7, -0.8, 2.07, haut, -1.02, 0.7),
    bloc(-1.7, -0.8, bas, 0.48, -1.02, 0.7),
    bloc(-1.7, 1.7, haut, haut + 0.13, -1.35, 1.35),
  ];

  return {
    g,
    porte,
    prunelles,
    verrouG,
    verrouD,
    crochet,
    bascule,
    cordon,
    poids,
    volant,
    pignon,
    train,
    entraine,
    roues: ROUES,
    /** Rayons des pignons du haut et du bas, et hauteurs des deux axes nus entre eux. */
    engrenages: { haut: { y: PIGNON, r: 0.2 }, axes: AXES, bas: { y: BAS, r: 0.15 } },
    couvercleG,
    couvercleD,
    noir,
    marques,
    ecrans,
    /** Angle de la porte : 0 fermée, 1 rabattue. */
    ouvre(k: number) {
      porte.rotation.x = (k * PI) / 2;
      suitPorte();
    },
    /** 0 : bois, 1 : cadran. */
    retourne(k: number) {
      bascule.rotation.x = k * PI;
    },
    volet: leve,
    /** Lumière qui monte de l'intérieur du coffre. */
    lueur(k: number, t: number) {
      fond.uniforms.k!.value = k;
      fond.uniforms.t!.value = t;
    },
    couvercle(k: number) {
      couvercleG.position.x = -1.2 * k;
      couvercleD.position.x = 1.2 * k;
    },
    engrene(a: number) {
      for (const r of roues) r.o.rotation.z = a * r.k;
    },
    /** Les yeux gravés suivent un point de l'écran, de -1 à 1. */
    regarde(x: number, y: number, k: number) {
      prunelles.forEach((o, i) => {
        o.position.x += ((i ? 1 : -1) * 0.3745 + clamp(x, -1, 1) * 0.05 - o.position.x) * k;
        o.position.y += (0.62 + clamp(y, -1, 1) * 0.045 - o.position.y) * k;
      });
    },
    phare(f: number) {
      const q = marques.material.uniforms;
      q.phare!.value = smooth(0.25, 0.85, f);
      q.k!.value = tache.k;
      (q.dir!.value as T.Vector3).copy(tache.vers).sub(tache.de).normalize();
    },
    /** Lueur que garde chaque signe une fois vu : flamme, vague, porte. */
    garde: marques.material.uniforms.garde!.value as T.Vector3,
    /** Le centre de chaque signe, dans le monde. */
    signes: [0.63, 0.37, 0].map((y) => V(l / 2 + 0.02, yc + y, 0)),
  };
}
export type Coffre = ReturnType<typeof coffre>;
export { boule, TAU };
