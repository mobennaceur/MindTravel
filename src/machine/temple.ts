/* Le temple qui sort du coffre. Le feu de l'autel chauffe l'air, l'air pousse l'eau, l'eau alourdit le seau,
   le seau tire les chaînes : les portes s'ouvrent. C'est la machine décrite par Héron, réduite et montrée. */
import * as T from 'three';
import { Bati, boite, cadre, cylindre, engrenage, place, prise, projette, repete, tour } from '../moteur/formes.ts';
import { coupee, matiere } from '../moteur/lumiere.ts';
import type { Matieres } from '../moteur/matieres.ts';
import { clamp, damp, lerp, smooth, TAU } from '../moteur/calcul.ts';
import { Chaine } from './chaine.ts';
import { boule, COTE } from './coffre.ts';
import { Flamme } from './decor.ts';

const PI = Math.PI,
  S = 0.72; // hauteur du socle
/** De l'eau dans une boule de verre : tout ce qui dépasse le niveau disparaît. */
function boulee(r: number) {
  return new T.Mesh(
    new T.SphereGeometry(r, 30, 22),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      uniforms: { h: { value: 0.6 }, t: { value: 0 }, r: { value: r } },
      vertexShader: `varying vec3 p; varying vec3 n; void main(){ p = position; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 p; varying vec3 n; uniform float h, t, r;
        void main(){ float y = p.y / r; float s = h + .025 * sin(p.x * 40. + t * 6.) + .02 * sin(p.z * 34. - t * 5.);
          if (y > s) discard;
          float e = pow(1. - abs(n.z), 1.5);
          vec3 c = mix(vec3(.05,.30,.34), vec3(.30,.78,.78), e * .8 + .25 * smoothstep(s - .22, s, y));
          if (!gl_FrontFacing) c = vec3(.45,.88,.86);
          gl_FragColor = vec4(c, .92);
          #include <colorspace_fragment>
        }`,
    }),
  );
}
export function temple(
  m: Matieres,
  passage: T.Texture,
  etincelles: { jette(o: T.Vector3, n: number, v?: number, haut?: number, large?: number): void },
) {
  const g = new T.Group(),
    /** Copie d'une matière qui n'existe qu'au-dessus du couvercle : le temple sort du noir. Fait à la main plutôt qu'avec les
        plans de coupe de three.js, qui obligeraient la puce graphique à tout recompiler au moment où il apparaît. */
    clip = (x: T.MeshBasicMaterial) => {
      const c = x.clone();
      c.onBeforeCompile = (q) => {
        q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHaut;').replace(
          '#include <project_vertex>',
          `#include <project_vertex>
            vec4 monde_ = vec4( transformed, 1.0 );
            #ifdef USE_INSTANCING
              monde_ = instanceMatrix * monde_;
            #endif
            vHaut = ( modelMatrix * monde_ ).y;`,
        );
        q.fragmentShader = q.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vHaut;')
          .replace('#include <clipping_planes_fragment>', `if ( vHaut < ${COTE.haut.toFixed(3)} ) discard;`);
      };
      c.customProgramCacheKey = () => 'coupe';
      return c;
    },
    marbre = coupee(m.marbre, COTE.haut),
    bronze = coupee(m.bronze, COTE.haut),
    clair = coupee(m.bronzeClair, COTE.haut),
    or = coupee(m.or, COTE.haut),
    frise = coupee(m.frise, COTE.haut),
    fer = coupee(m.fer, COTE.haut),
    corde = coupee(m.corde, COTE.haut),
    verre = coupee(m.verre, COTE.haut),
    tuile = coupee(m.terre, COTE.haut),
    vide = clip(m.vide),
    b = new Bati(),
    pierre = (q: T.BufferGeometry, k = 0.5, d = 0) => projette(q, k, 'x', d, d * 0.6),
    metal = (q: T.BufferGeometry, k = 0.7) => projette(q, k);
  tuile.color.set(0x7c3820);
  // socle : trois faces de marbre, l'arrière ouvert sur la machinerie
  for (let i = 0; i < 3; i++) {
    const h = S / 3,
      y = h * (i + 0.5);
    b.mets(marbre, place(pierre(boite(2.1, h - 0.006, 0.12, 0.02), 0.5, i * 0.37), 0, y, 0.39));
    for (const s of [-1, 1])
      b.mets(marbre, place(pierre(boite(0.1, h - 0.006, 1.24, 0.02), 0.5, i * 0.21 + s), s * 1.0, y, -0.21));
  }
  b.mets(marbre, place(pierre(boite(2.2, 0.07, 1.42, 0.02)), 0, S + 0.015, -0.2));
  b.mets(marbre, place(pierre(boite(2.2, 0.06, 1.42, 0.02)), 0, 0.03, -0.2));
  b.mets(bronze, place(metal(cadre(2.1, 0.66, 0.05, 1.9, 0.54)), 0, 0.37, -0.83));
  // marches
  for (let i = 0; i < 5; i++) {
    const h = S / 5;
    b.mets(
      marbre,
      place(pierre(boite(0.86, h * (5 - i) - 0.004, 0.1, 0.012), 0.5, i * 0.3), 0, (h * (5 - i)) / 2, 0.5 + i * 0.1),
    );
  }
  for (const s of [-1, 1])
    b.mets(marbre, place(pierre(boite(0.12, S + 0.02, 0.36, 0.02), 0.5, s), s * 0.5, S / 2, 0.61));
  for (const s of [-1, 1])
    b.mets(
      or,
      place(
        repete(
          tour(
            [
              [0, 0],
              [0.07, 0],
              [0.05, 0.03],
              [0.05, 0.06],
              [0.1, 0.12],
              [0.11, 0.16],
              [0.09, 0.16],
              [0, 0.12],
            ],
            20,
          ),
          2,
          1,
        ),
        s * 0.5,
        S + 0.02,
        0.7,
      ),
    );
  // cella
  const H = 1.02,
    y0 = S + 0.05;
  for (const s of [-1, 1])
    b.mets(marbre, place(pierre(boite(0.08, H, 0.86, 0.01), 0.5, s * 0.4), s * 0.74, y0 + H / 2, -0.4));
  b.mets(marbre, place(pierre(boite(1.5, H, 0.08, 0.01), 0.5, 0.8), 0, y0 + H / 2, -0.8));
  for (const s of [-1, 1])
    b.mets(marbre, place(pierre(boite(0.44, H, 0.08, 0.008), 0.5, s * 0.2), s * 0.53, y0 + H / 2, 0.05));
  b.mets(marbre, place(pierre(boite(0.63, H - 0.88, 0.08, 0.008), 0.5, 0.7), 0, y0 + 0.88 + (H - 0.88) / 2, 0.05));
  b.mets(or, place(metal(cadre(0.74, 1.0, 0.04, 0.6, 0.88, 0, -0.03, 0.008)), 0, y0 + 0.47, 0.1));
  // sur le mur du fond, la signature des artisans grecs : « Héron l'a fait »
  const ecrit = document.createElement('canvas');
  ecrit.width = 1024;
  ecrit.height = 384;
  const x2 = ecrit.getContext('2d')!;
  x2.textAlign = 'center';
  x2.fillStyle = '#fff';
  x2.font = '150px Grec, serif';
  x2.fillText('ΗΡΩΝ', 512, 160);
  x2.font = '112px Grec, serif';
  x2.fillText('ΕΠΟΙΕΙ', 512, 310);
  const lettres = new T.Mesh(new T.PlaneGeometry(1.24, 0.465), coupee(m.or, COTE.haut));
  lettres.material.alphaMap = new T.CanvasTexture(ecrit);
  lettres.material.alphaTest = 0.45;
  lettres.material.side = T.DoubleSide;
  lettres.position.set(0, y0 + 0.56, -0.843);
  lettres.rotation.y = PI;
  g.add(lettres);
  // colonnes cannelées
  const fut = tour(
      [
        [0.082, 0],
        [0.081, 0.1],
        [0.079, 0.3],
        [0.074, 0.55],
        [0.067, 0.8],
      ],
      60,
    ),
    f = fut.getAttribute('position');
  for (let i = 0; i < f.count; i++) {
    const a = Math.atan2(f.getZ(i), f.getX(i)),
      k = 1 - 0.075 * Math.abs(Math.sin(a * 8));
    f.setX(i, f.getX(i) * k);
    f.setZ(i, f.getZ(i) * k);
  }
  fut.computeVertexNormals();
  repete(fut, 1, 0.5);
  const colonne = (x: number, z: number) => {
    b.mets(marbre, place(fut.clone(), x, y0 + 0.09, z));
    b.mets(
      marbre,
      place(
        repete(
          tour(
            [
              [0, 0],
              [0.115, 0],
              [0.115, 0.03],
              [0.1, 0.04],
              [0.108, 0.06],
              [0.09, 0.09],
              [0, 0.09],
            ],
            28,
          ),
          1,
          0.3,
        ),
        x,
        y0,
        z,
      ),
    );
    b.mets(
      marbre,
      place(
        repete(
          tour(
            [
              [0.066, 0],
              [0.075, 0.01],
              [0.07, 0.03],
              [0.1, 0.07],
              [0, 0.07],
            ],
            24,
          ),
          1,
          0.3,
        ),
        x,
        y0 + 0.88,
        z,
      ),
    );
    b.mets(marbre, place(pierre(boite(0.24, 0.05, 0.2, 0.01)), x, y0 + H - 0.04, z));
    for (const s of [-1, 1])
      b.mets(or, place(new T.TorusGeometry(0.036, 0.014, 6, 16), x + s * 0.088, y0 + 0.93, z + 0.07));
  };
  for (const x of [-0.9, -0.42, 0.42, 0.9]) colonne(x, 0.34);
  for (const s of [-1, 1]) for (const z of [-0.12, -0.72]) colonne(s * 0.9, z);
  // entablement, fronton, toit
  const y1 = y0 + H;
  b.mets(marbre, place(pierre(boite(2.08, 0.09, 1.4, 0.012), 0.5, 0.1), 0, y1 + 0.045, -0.2));
  b.mets(marbre, place(pierre(boite(2.02, 0.15, 1.34, 0.01), 0.5, 0.5), 0, y1 + 0.16, -0.2));
  for (const [x, z, a, l] of [
    [0, 0.476, 0, 2.0],
    [0, -0.876, PI, 2.0],
    [-1.016, -0.2, -PI / 2, 1.32],
    [1.016, -0.2, PI / 2, 1.32],
  ] as const) {
    const q = new T.PlaneGeometry(l, 0.13);
    b.mets(frise, place(repete(q, (l / 0.13 / 8) | 0 || 1, 1), x, y1 + 0.16, z, 0, a));
  }
  b.mets(marbre, place(pierre(boite(2.2, 0.06, 1.5, 0.012), 0.5, 0.9), 0, y1 + 0.265, -0.2));
  const y2 = y1 + 0.295,
    fr = 0.4,
    tri = new T.Shape().moveTo(-1.02, 0).lineTo(1.02, 0).lineTo(0, fr).closePath();
  b.mets(
    marbre,
    place(pierre(new T.ExtrudeGeometry(tri, { depth: 1.24, bevelEnabled: false }), 0.5, 0.3), 0, y2, -0.84),
  );
  const pente = Math.atan2(fr, 1.02),
    lt = Math.hypot(1.12, 0.44);
  for (const s of [-1, 1]) {
    b.mets(tuile, place(boite(lt, 0.045, 1.52, 0.01, 1), s * 0.55, y2 + fr / 2 + 0.03, -0.2, 0, 0, -s * pente));
    for (let i = 0; i < 9; i++)
      b.mets(
        tuile,
        place(cylindre(0.026, lt - 0.02, 8), s * 0.55, y2 + fr / 2 + 0.06, -0.9 + i * 0.175, 0, 0, PI / 2 - s * pente),
      );
    b.mets(or, place(metal(boite(lt, 0.035, 0.05, 0.01, 1)), s * 0.55, y2 + fr / 2 + 0.036, 0.565, 0, 0, -s * pente));
  }
  b.mets(tuile, place(cylindre(0.045, 1.52, 10), 0, y2 + fr + 0.045, -0.2, PI / 2));
  // soleil doré au fronton, acrotères
  b.mets(
    or,
    place(
      repete(
        tour(
          [
            [0, 0.05],
            [0.06, 0.045],
            [0.09, 0.02],
            [0.1, 0],
          ],
          24,
        ),
        1,
        1,
      ),
      0,
      y2 + 0.15,
      0.4,
      PI / 2,
    ),
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU,
      l = i % 2 ? 0.05 : 0.08;
    b.mets(
      or,
      place(
        new T.ConeGeometry(0.014, l, 4),
        Math.sin(a) * (0.115 + l / 2),
        y2 + 0.15 + Math.cos(a) * (0.115 + l / 2),
        0.41,
        0,
        0,
        -a,
      ),
    );
  }
  for (const s of [-1, 1]) b.mets(or, place(metal(boule(0.06, 14)), s * 1.08, y2 + 0.08, 0.5));
  // au faîte, l'anneau par lequel on le tire du coffre
  b.mets(or, place(new T.TorusGeometry(0.15, 0.028, 10, 28), 0, y2 + fr + 0.23, -0.35));
  b.mets(or, place(cylindre(0.05, 0.05, 14), 0, y2 + fr + 0.09, -0.35));
  const poignee = prise(new T.BoxGeometry(2.3, 0.95, 1.8), 0, y2 + 0.32, -0.2);
  g.add(poignee);
  // autel, au pied des marches
  const az = 1.1;
  b.mets(
    marbre,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.2, 0],
            [0.2, 0.04],
            [0.15, 0.08],
            [0.135, 0.12],
            [0.135, 0.3],
            [0.16, 0.34],
            [0.19, 0.37],
            [0.19, 0.41],
            [0.13, 0.41],
            [0.1, 0.38],
            [0, 0.38],
          ],
          32,
        ),
        1,
        0.6,
      ),
      0,
      0,
      az,
    ),
  );
  b.mets(or, place(new T.TorusGeometry(0.16, 0.018, 8, 30), 0, 0.41, az, PI / 2));
  for (let i = 0; i < 6; i++)
    b.mets(
      fer,
      place(
        cylindre(0.018, 0.2, 6),
        Math.sin(i * 1.05) * 0.03,
        0.42,
        az + Math.cos(i * 1.05) * 0.03,
        PI / 2,
        i * 1.05,
        0,
      ),
    );

  // ——— la machinerie, vue de derrière
  b.mets(vide, place(new T.PlaneGeometry(1.9, 0.66), 0, 0.36, 0.32, 0, PI));
  const zm = -0.42;
  // tuyau de l'autel à la boule
  const tuyau = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      [
        [0.05, 0.6, 0.3],
        [0.3, 0.63, 0.0],
        [0.6, 0.64, -0.25],
        [0.66, 0.6, zm],
        [0.66, 0.54, zm],
      ].map((p) => new T.Vector3(...(p as [number, number, number]))),
    ),
    26,
    0.035,
    10,
  );
  b.mets(clair, projette(tuyau, 1));
  const siphon = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      [
        [0.62, 0.16, zm],
        [0.44, 0.13, zm - 0.02],
        [0.4, 0.3, zm - 0.06],
        [0.36, 0.5, zm - 0.1],
        [0.24, 0.53, zm - 0.14],
        [0.19, 0.45, zm - 0.14],
      ].map((p) => new T.Vector3(...(p as [number, number, number]))),
    ),
    34,
    0.026,
    10,
  );
  b.mets(clair, projette(siphon, 1));
  b.mets(
    bronze,
    place(
      repete(
        tour(
          [
            [0, 0.06],
            [0.17, 0.06],
            [0.19, 0.08],
            [0.14, 0.11],
            [0.12, 0.13],
          ],
          24,
        ),
        2,
        1,
      ),
      0.66,
      0,
      zm,
    ),
  );
  b.mets(
    clair,
    place(
      repete(
        tour(
          [
            [0.04, 0],
            [0.09, 0.005],
            [0.09, 0.03],
            [0.04, 0.05],
          ],
          20,
        ),
        1,
        1,
      ),
      0.66,
      0.535,
      zm,
    ),
  );
  // le robinet du siphon : tant qu'il est fermé, l'eau reste dans la boule
  const robinet = new T.Group(),
    rb = new Bati();
  b.mets(bronze, place(cylindre(0.045, 0.13, 16), 0.385, 0.385, zm - 0.09, PI / 2));
  rb.mets(or, place(metal(boite(0.24, 0.04, 0.026, 0.01, 1)), 0, 0, -0.03));
  for (const s of [-1, 1]) rb.mets(or, place(boule(0.03, 10), s * 0.12, 0, -0.03));
  rb.mets(or, place(cylindre(0.03, 0.07, 12), 0, 0, -0.01, PI / 2));
  robinet.add(rb.groupe(), prise(new T.SphereGeometry(0.17, 10, 8), 0, 0, -0.04));
  robinet.position.set(0.385, 0.385, zm - 0.15);
  g.add(robinet);
  // poulies
  const poulie = (r: number) => {
    const o = new T.Mesh(metal(engrenage(r, 18, 0.05, 0.3, 4)), clair);
    o.castShadow = true;
    return o;
  };
  const p1 = poulie(0.075),
    p2 = poulie(0.075);
  p1.position.set(0.18, 0.615, zm - 0.14);
  p2.position.set(-0.4, 0.615, zm - 0.14);
  g.add(p1, p2);
  // deux tambours verticaux : ce sont les pivots des portes
  const tambours = [-0.52, -0.78].map((x) => {
    const o = new T.Group(),
      q = new Bati();
    q.mets(
      bronze,
      repete(
        tour(
          [
            [0, 0.06],
            [0.1, 0.06],
            [0.1, 0.09],
            [0.07, 0.1],
            [0.07, 0.6],
            [0.1, 0.61],
            [0.1, 0.64],
            [0, 0.64],
          ],
          20,
        ),
        2,
        2,
      ),
    );
    for (let i = 0; i < 7; i++)
      q.mets(corde, place(new T.TorusGeometry(0.076, 0.012, 5, 18), 0, 0.3 + i * 0.024, 0, PI / 2 + 0.05));
    q.mets(or, place(metal(boite(0.025, 0.46, 0.025, 0.005, 1)), 0.07, 0.35, 0.0));
    o.add(q.groupe());
    o.position.set(x, 0, zm);
    g.add(o);
    return o;
  });
  g.add(b.groupe());
  const verreB = new T.Mesh(new T.SphereGeometry(0.215, 30, 20), verre);
  verreB.position.set(0.66, 0.34, zm);
  verreB.renderOrder = 7;
  const eauB = boulee(0.2);
  eauB.position.copy(verreB.position);
  eauB.renderOrder = 3;
  eauB.visible = false; // l'eau n'est pas découpée par le couvercle : elle n'apparaît qu'une fois le temple sorti
  g.add(verreB, eauB);
  // le seau
  const seau = new T.Group(),
    sb = new Bati();
  sb.mets(
    clair,
    repete(
      tour(
        [
          [0, 0],
          [0.09, 0],
          [0.13, 0.06],
          [0.145, 0.16],
          [0.13, 0.22],
          [0.145, 0.24],
          [0.13, 0.24],
          [0.115, 0.22],
          [0.13, 0.16],
          [0.115, 0.07],
          [0.08, 0.02],
          [0, 0.02],
        ],
        26,
      ),
      2,
      1,
    ),
  );
  sb.mets(or, place(new T.TorusGeometry(0.135, 0.011, 6, 22, PI), 0, 0.23, 0));
  sb.mets(or, place(new T.TorusGeometry(0.036, 0.011, 6, 16), 0, 0.4, 0));
  seau.add(sb.groupe());
  const eauS = new T.Mesh(new T.CylinderGeometry(0.115, 0.09, 0.02, 24), m.eau);
  eauS.visible = false;
  seau.add(eauS);
  const PETIT = 0.74;
  seau.scale.setScalar(PETIT);
  seau.position.set(0.18, 0.062, zm - 0.14);
  g.add(seau);
  // filet d'eau du siphon
  const jet = new T.Mesh(
    new T.CylinderGeometry(0.014, 0.017, 1, 8).translate(0, -0.5, 0),
    matiere({
      color: 0x7fd8d6,
      emissive: 0x1c6a6c,
      transparent: true,
      opacity: 0.85,
      roughness: 0.1,
    }),
  );
  jet.position.set(0.19, 0.45, zm - 0.14);
  jet.visible = false;
  g.add(jet);
  // la chaîne décrochée
  const chaine = new Chaine(15, 0.62, clair, 0.017);
  g.add(chaine);
  const cable = new Chaine(12, 0.6, clair, 0.018);
  g.add(cable);
  const crochet = new T.Group(),
    cb = new Bati();
  cb.mets(or, place(new T.TorusGeometry(0.045, 0.014, 8, 20, PI * 1.35), 0, -0.07, 0, 0, 0, PI * 0.95));
  cb.mets(or, place(cylindre(0.014, 0.06, 8), 0, 0, 0));
  cb.mets(or, place(boule(0.024, 10), 0, 0.03, 0));
  crochet.add(cb.groupe());
  crochet.add(prise(new T.SphereGeometry(0.19, 10, 8), 0, -0.05, 0));
  crochet.scale.setScalar(1.1);
  // le clou où il attend
  const clou = new T.Vector3(-0.3, 0.42, zm - 0.14);
  b.mets(or, place(cylindre(0.014, 0.12, 8), clou.x, clou.y - 0.045, clou.z + 0.03, PI / 2));
  b.mets(bronze, place(metal(boite(0.05, 0.5, 0.05, 0.01)), clou.x, 0.4, clou.z + 0.1));
  g.add(crochet);

  // ——— portes et passage
  const battants = [-1, 1].map((s) => {
    const o = new T.Group(),
      q = new Bati();
    q.mets(bronze, place(metal(boite(0.298, 0.87, 0.03, 0.006, 1)), -s * 0.151, 0.44, 0));
    for (const y of [0.16, 0.44, 0.72]) {
      q.mets(clair, place(metal(cadre(0.22, 0.22, 0.02, 0.16, 0.16, 0, 0, 0.005)), -s * 0.15, y, 0.02));
      q.mets(or, place(boule(0.022, 10), -s * 0.15, y, 0.018));
    }
    q.mets(or, place(new T.TorusGeometry(0.03, 0.008, 6, 16), -s * 0.262, 0.44, 0.034));
    o.add(q.groupe());
    o.position.set(s * 0.302, y0 + 0.004, 0.075);
    g.add(o);
    return { o, s };
  });
  passage.colorSpace = T.SRGBColorSpace;
  const vue = new T.Mesh(
    new T.PlaneGeometry(0.62, 0.9),
    clip(new T.MeshBasicMaterial({ map: passage, toneMapped: false })),
  );
  vue.position.set(0, y0 + 0.44, 0.0);
  g.add(vue);
  // une seule lumière pour le feu et la porte, toujours présente dans la scène : en ajouter une en route figerait l'image
  const lueur = new T.PointLight(0xffb765, 0, 6, 1.5);
  // rayons de lumière qui sortent par la porte
  const rayons = new T.Mesh(
    new T.PlaneGeometry(1, 1).translate(0, 0, 0.5),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { k: { value: 0 }, t: { value: 0 } },
      vertexShader: `varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `varying vec2 u; uniform float k, t; void main(){ vec2 p = (u - .5) * 2.; float r = length(p * vec2(1., .8)); float a = atan(p.y, p.x);
        float s = .6 + .4 * sin(a * 9. + t * .4) * sin(a * 5. - t * .27); gl_FragColor = vec4(vec3(1.,.8,.45) * pow(max(0., 1. - r), 2.2) * s * k, 1.); }`,
    }),
  );
  rayons.scale.set(3.2, 3.2, 1);
  rayons.position.set(0, y0 + 0.44, -0.35);
  rayons.renderOrder = 8;
  g.add(rayons);
  const feu = new Flamme(0.62);
  feu.position.set(0, 0.42, az);
  feu.force = 0;
  g.add(feu);
  const ecran = prise(new T.BoxGeometry(2.1, S, 0.8), 0, S / 2, 0.1),
    ecran2 = prise(new T.BoxGeometry(2, 1.6, 1.3), 0, S + 0.8, -0.2);
  g.add(ecran, ecran2);

  let t = 0,
    tour_ = 0,
    accroche = 0,
    fremi = 0,
    chute = 0,
    vc = 0;
  const haut = new T.Vector3(0.18, 0.6, zm - 0.14),
    anse = new T.Vector3(),
    fin = new T.Vector3();
  let decroche = false;
  chaine.entre(haut, clou);
  const o = {
    g,
    feu,
    crochet,
    robinet,
    seau,
    lueur,
    vue,
    poignee,
    /** Part de la montée où le faîte affleure le bord du coffre. */
    affleure: 0.545,
    /** Hauteur que gagne le temple entre cette part et sa place. */
    course: (1 - 0.545) * (COTE.dessus - 0.02 + 2.75),
    ecrans: [ecran, ecran2],
    autel: new T.Vector3(0, COTE.dessus + 0.55, az),
    /** L'eau est passée dans le seau, de 0 à 1. */
    eau: 0,
    /** Le feu brûle. */
    allume: false,
    /** Le robinet du siphon est ouvert. */
    ouvert: false,
    /** Le crochet est pris dans l'anneau du seau. */
    lie: false,
    porte: 0,
    faitage: new T.Vector3(0, COTE.dessus + y2 + fr + 0.09, 0.42),
    /** 0 : dans le coffre, 1 : sorti. */
    sort(k: number) {
      g.position.y = lerp(-2.75, COTE.dessus - 0.02, k);
      g.visible = k > 0;
      eauB.visible = k > 0.97;
    },
    /** Position du crochet quand on le tient ; sinon il pend. */
    tenu: null as T.Vector3 | null,
    anneau: () => g.localToWorld(new T.Vector3(seau.position.x, seau.position.y + 0.4 * PETIT, seau.position.z)),
    avance(dt: number) {
      t += dt;
      if (!g.visible) return;
      feu.force = damp(feu.force, o.allume ? 1 : 0, 3, dt);
      feu.avance(dt);
      const brule = 2.6 * feu.force * (1 + 0.12 * Math.sin(t * 13) + 0.08 * Math.sin(t * 21));
      // l'air chaud pousse l'eau hors de la boule
      const passe = o.allume && o.ouvert && feu.force > 0.6 && o.eau < 1;
      if (passe) o.eau = Math.min(1, o.eau + dt / 3.6);
      jet.visible = passe && g.position.y > 2;
      const y = 0.03 + o.eau * 0.17;
      eauS.visible = o.eau > 0.02 && eauB.visible;
      eauS.position.y = y;
      jet.scale.y = 0.45 - seau.position.y - y * PETIT;
      eauB.material.uniforms.h!.value = lerp(0.62, -0.62, o.eau);
      eauB.material.uniforms.t!.value = passe ? t * 3 : t;
      // le seau plein, une fois accroché, descend et tire
      if (o.lie) accroche = Math.min(1, accroche + dt * 0.95);
      const tire = o.lie && o.eau > 0.5 && accroche >= 1;
      if (tire) {
        vc = damp(vc, chute < 0.97 ? 0.23 : 0.1, 1.6, dt);
        chute = Math.min(1, chute + vc * dt);
      }
      o.porte = smooth(0.06, 1, chute);
      seau.position.y = 0.062 + 0.19 * smooth(0.1, 1, accroche) - 0.17 * chute;
      seau.rotation.z = Math.sin(t * 2.2) * 0.03 * accroche * (1 - chute * 0.6);
      tour_ = chute * 7 - smooth(0, 1, accroche) * 1.6;
      p1.rotation.z = tour_ * 2;
      p2.rotation.z = tour_ * 2;
      tambours.forEach((q, i) => (q.rotation.y = (i ? -1 : 1) * tour_));
      fremi = Math.max(0, fremi - dt * 1.7);
      for (const { o: q, s } of battants)
        q.rotation.y = s * (o.porte * 1.95 + 0.05 * fremi * Math.abs(Math.sin(t * 24)));
      const k = o.porte;
      lueur.intensity = brule + 3.4 * k;
      lueur.position.set(0, COTE.dessus + lerp(0.9, y0 + 0.45, k * 0.7), lerp(az + 0.1, 0.6, k * 0.7));
      rayons.material.uniforms.k!.value = damp(rayons.material.uniforms.k!.value as number, k * 0.2, 3, dt);
      rayons.material.uniforms.t!.value = t;
      rayons.visible = k > 0.01;
      // chaînes
      anse.set(seau.position.x, seau.position.y + 0.4 * PETIT + 0.05, seau.position.z);
      if (o.lie) fin.copy(anse);
      else if (o.tenu) {
        g.worldToLocal(fin.copy(o.tenu));
        decroche = true;
      } else if (!decroche) fin.copy(clou);
      const main = o.lie || o.tenu || !decroche;
      if (main && fin.distanceTo(haut) > chaine.L) fin.sub(haut).setLength(chaine.L).add(haut);
      if (o.lie) chaine.tire(haut, fin);
      else chaine.balance(dt, haut, main ? fin : null, 0.075);
      const e = chaine.p[chaine.n]!;
      crochet.position.copy(o.lie ? fin : e);
      crochet.rotation.y = 0.5;
      cable.entre(new T.Vector3(0.12, 0.69 - 0.02, zm - 0.14), new T.Vector3(-0.42, 0.67, zm - 0.14));
      if (o.allume && Math.random() < dt * 9)
        etincelles.jette(feu.getWorldPosition(new T.Vector3()), 1, 0.25, 1.1, 0.12);
    },
    /** Les portes tremblent, mais restent fermées. */
    fremit() {
      fremi = 1;
    },
    /** Remet la machinerie dans un état donné, sans mouvement. */
    etat(e: { allume?: boolean; ouvert?: boolean; eau?: number; lie?: boolean; porte?: number }) {
      o.allume = !!e.allume;
      o.ouvert = !!e.ouvert;
      feu.force = e.allume ? 1 : 0;
      o.eau = clamp(e.eau ?? 0);
      o.lie = !!e.lie;
      accroche = e.lie ? 1 : 0;
      chute = clamp(e.porte ?? 0);
      vc = 0;
      decroche = false;
    },
  };
  o.sort(0);
  return o;
}
export type Temple = ReturnType<typeof temple>;
