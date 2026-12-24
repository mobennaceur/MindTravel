/* La machine à eau d'Héron : une pièce tombe sur un plateau, le fléau bascule, une soupape s'ouvre, l'eau coule.
   La pièce glisse, l'eau s'arrête. Le bassin fuit : une pièce ne suffit jamais à le remplir. */
import * as T from 'three';
import { anneau, Bati, boite, cylindre, hublot, place, prise, projette, repete, tour } from '../moteur/formes.ts';
import type { Matieres } from '../moteur/matieres.ts';
import { clamp, damp, lerp, smooth } from '../moteur/calcul.ts';
import { boule } from './coffre.ts';

const PI = Math.PI;
/** Filet d'eau : un tube qui coule. */
function filet(m: Matieres, points: [number, number, number][], r: number) {
  const c = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
    g = new T.TubeGeometry(c, 24, r, 8),
    k = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: 0 }, f: { value: 0 }, bas: { value: 1 } },
      vertexShader: `varying vec2 u; varying vec3 n; uniform float t; void main(){ u = uv; n = normalize(normalMatrix * normal);
        vec3 p = position + normal * ${r.toFixed(4)} * .35 * sin(u.x * 26. - t * 22.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
      fragmentShader: `varying vec2 u; varying vec3 n; uniform float t, f, bas;
        void main(){ if (u.x > f || u.x < bas - 1.) discard; float s = .5 + .5 * sin(u.x * 34. - t * 26. + sin(u.y * 12.) * 1.5);
          float e = pow(1. - abs(n.z), 1.6); vec3 c = mix(vec3(.10,.42,.46), vec3(.75,.95,.95), s * .35 + e * .6); gl_FragColor = vec4(c, .55 + .35 * e + .15 * s);
          #include <colorspace_fragment>
        }`,
    }),
    o = new T.Mesh(g, k);
  o.renderOrder = 4;
  void m;
  return o;
}
export function fontaine(m: Matieres) {
  // repère local : x vers la droite du joueur, z vers lui ; posé dans la niche de gauche
  const g = new T.Group(),
    b = new Bati(),
    metal = (q: T.BufferGeometry, k = 0.7) => projette(q, k);
  g.rotation.y = -PI / 2;
  g.position.set(-1.25, 0, 0);
  // colonne et support du fléau
  const pivot = new T.Vector3(-0.16, 1.58, 0.06);
  b.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.13, 0],
            [0.13, 0.04],
            [0.06, 0.08],
            [0.045, 0.14],
            [0.045, 0.98],
            [0.07, 1.02],
            [0.07, 1.05],
            [0, 1.05],
          ],
          20,
        ),
        2,
        2,
      ),
      -0.4,
      0.5,
      -0.2,
    ),
  );
  b.mets(m.bronze, place(metal(boite(0.32, 0.05, 0.06, 0.015)), -0.28, 1.53, -0.17));
  b.mets(m.bronze, place(metal(boite(0.05, 0.05, 0.3, 0.015)), -0.16, 1.53, -0.05));
  for (const z of [-0.03, 0.15]) b.mets(m.bronze, place(metal(boite(0.05, 0.13, 0.02, 0.008)), pivot.x, 1.55, z));
  // le logement de la pièce : un trou rond, à sa taille exacte, cerclé d'or
  const px = -0.68,
    py = 1.865;
  b.mets(m.bronzeClair, place(metal(hublot(0.42, 0.36, 0.09, 0.118)), px, py, 0.16));
  b.mets(m.vide, place(new T.CircleGeometry(0.125, 28), px, py, 0.118));
  b.mets(m.or, place(new T.TorusGeometry(0.128, 0.015, 8, 34), px, py, 0.207));
  for (const u of [-1, 1])
    for (const v of [-1, 1]) b.mets(m.or, place(boule(0.016, 8), px + u * 0.178, py + v * 0.148, 0.205));
  // réservoir : bronze ajouré et verre
  const rx = 0.32;
  b.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.19, 0],
            [0.21, 0.03],
            [0.2, 0.05],
            [0.185, 0.05],
          ],
          28,
        ),
        3,
        1,
      ),
      rx,
      1.0,
      0,
    ),
  );
  b.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [0.18, 0],
            [0.205, 0.01],
            [0.205, 0.04],
            [0.18, 0.05],
            [0.17, 0.03],
            [0.18, 0],
          ],
          28,
        ),
        3,
        1,
      ),
      rx,
      1.33,
      0,
    ),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.3;
    b.mets(m.bronze, place(cylindre(0.011, 0.32, 6), rx + Math.cos(a) * 0.19, 1.19, Math.sin(a) * 0.19));
  }
  b.mets(m.bronze, place(metal(boite(0.09, 0.5, 0.09, 0.02)), rx + 0.1, 0.75, -0.24));
  b.mets(m.bronze, place(metal(boite(0.07, 0.07, 0.3, 0.02)), rx + 0.1, 0.98, -0.12));
  // bec
  const bec = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      [
        [0.3, 1.0, 0],
        [0.24, 0.965, 0.03],
        [0.14, 0.975, 0.06],
        [0.07, 0.95, 0.08],
      ].map((p) => new T.Vector3(...(p as [number, number, number]))),
    ),
    14,
    0.032,
    10,
  );
  b.mets(m.bronzeClair, projette(bec, 1));
  // bassin
  const bx = 0.0,
    by = 0.55;
  b.mets(
    m.bronze,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.16, 0],
            [0.17, 0.02],
            [0.08, 0.05],
            [0.07, 0.07],
            [0, 0.07],
          ],
          26,
        ),
        3,
        1,
      ),
      bx,
      by - 0.05,
      0.08,
    ),
  );
  b.mets(
    m.bronzeClair,
    place(
      repete(
        tour(
          [
            [0.292, 0],
            [0.31, 0.008],
            [0.31, 0.024],
            [0.292, 0.032],
          ],
          40,
        ),
        4,
        1,
      ),
      bx,
      by + 0.335,
      0.08,
    ),
  );
  // guide de la tige du flotteur, et cliquet du haut
  b.mets(m.bronze, place(metal(boite(0.05, 0.05, 0.38, 0.012)), bx + 0.0, 1.2, -0.12));
  b.mets(m.bronzeClair, place(new T.TorusGeometry(0.035, 0.012, 6, 16), bx, 1.2, 0.08, PI / 2));
  // rebord où l'on ramasse la pièce
  b.mets(
    m.bronzeClair,
    place(
      repete(
        tour(
          [
            [0, 0.02],
            [0.14, 0.02],
            [0.17, 0.05],
            [0.185, 0.05],
            [0.18, 0.03],
            [0.15, 0],
            [0, 0],
          ],
          28,
        ),
        2,
        1,
      ),
      -0.72,
      0.62,
      0.2,
    ),
  );
  b.mets(m.bronze, place(cylindre(0.03, 0.14, 10, 0.05), -0.72, 0.56, 0.2));
  g.add(b.groupe());
  const verre = new T.Mesh(
    tour(
      [
        [0.07, 0.02],
        [0.17, 0.05],
        [0.25, 0.13],
        [0.29, 0.24],
        [0.3, 0.35],
      ],
      40,
    ),
    m.verre,
  );
  verre.position.set(bx, by, 0.08);
  verre.renderOrder = 7;
  const verre2 = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.3, 32, 1, true), m.verre);
  verre2.position.set(rx, 1.19, 0);
  verre2.renderOrder = 7;
  g.add(verre, verre2);
  // eau du réservoir et du bassin
  const cuve = new T.Mesh(new T.CylinderGeometry(0.172, 0.172, 0.23, 28), m.eau);
  cuve.position.set(rx, 1.165, 0);
  cuve.renderOrder = 3;
  const plan = new T.Mesh(
    tour(
      Array.from({ length: 11 }, (_, i): [number, number] => [i < 10 ? 0.1 + i * 0.01 : 0, i * 0.03]),
      36,
    ),
    m.eau,
  );
  plan.renderOrder = 3;
  plan.position.set(bx, by, 0.08);
  /** Largeur du verre à la hauteur y. */
  const largeur = (y: number) => 0.292 * Math.pow(clamp(y / 0.34, 0.02, 1), 0.44) - 0.004;
  /** L'eau épouse le verre : on remodèle la pièce tournée à chaque niveau. */
  let moule = -1;
  const verse = (h: number) => {
    if (Math.abs(h - moule) < 0.0006) return;
    moule = h;
    const P = plan.geometry.getAttribute('position'),
      n = 11;
    for (let i = 0; i < P.count; i++) {
      const j = i % n,
        a = (Math.floor(i / n) / 36) * PI * 2,
        y = 0.022 + (h - 0.022) * Math.min(1, j / 9),
        r = j < 10 ? largeur(y) : 0;
      P.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
    }
    P.needsUpdate = true;
    plan.geometry.computeVertexNormals();
  };
  g.add(cuve, plan);
  // fléau : plateau à gauche, tige de la soupape à droite
  const fleau = new T.Group(),
    fb = new Bati();
  fb.mets(m.or, metal(boite(1.0, 0.045, 0.05, 0.014)));
  fb.mets(m.or, place(cylindre(0.03, 0.26, 12), 0, 0, 0, PI / 2));
  fb.mets(m.or, place(metal(boite(0.05, 0.1, 0.05, 0.014)), 0, 0.05, 0));
  fleau.add(fb.groupe());
  fleau.position.copy(pivot);
  g.add(fleau);
  const plateau = new T.Group(),
    pb = new Bati();
  pb.mets(
    m.or,
    repete(
      tour(
        [
          [0, 0],
          [0.13, 0.004],
          [0.19, 0.03],
          [0.2, 0.028],
          [0.2, 0.018],
          [0.14, -0.01],
          [0, -0.014],
        ],
        32,
      ),
      3,
      1,
    ),
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.5,
      x = Math.cos(a) * 0.19,
      z = Math.sin(a) * 0.19,
      l = Math.hypot(0.19, 0.26);
    pb.mets(
      m.corde,
      place(cylindre(0.006, l, 5), x / 2, 0.02 + 0.13, z / 2, Math.atan2(-z, 0.26), 0, Math.atan2(x, 0.26)),
    );
  }
  plateau.add(pb.groupe());
  g.add(plateau);
  const tige = new T.Group(),
    tb = new Bati();
  tb.mets(m.or, place(cylindre(0.011, 0.5, 8), 0, -0.25, 0));
  tb.mets(
    m.or,
    place(
      repete(
        tour(
          [
            [0, 0],
            [0.05, 0.01],
            [0.06, 0.03],
            [0.02, 0.06],
            [0, 0.06],
          ],
          16,
        ),
        1,
        1,
      ),
      0,
      -0.55,
      0,
    ),
  );
  tige.add(tb.groupe());
  g.add(tige);
  // flotteur
  const flotteur = new T.Group(),
    qb = new Bati();
  qb.mets(m.or, place(metal(boule(0.075, 20)), 0, 0.02, 0));
  qb.mets(m.or, place(cylindre(0.012, 0.78, 8), 0, 0.42, 0));
  qb.mets(m.or, place(metal(boule(0.03, 12)), 0, 0.82, 0));
  flotteur.add(qb.groupe());
  g.add(flotteur);
  const jet = filet(
    m,
    [
      [0.07, 0.945, 0.08],
      [0.035, 0.9, 0.08],
      [0.02, 0.8, 0.08],
      [0.015, 0.6, 0.08],
    ],
    0.02,
  );
  g.add(jet);
  // la pièce, frappée d'une chouette
  const piece = new T.Group(),
    cq = new Bati();
  cq.mets(m.or, projette(new T.CylinderGeometry(0.1, 0.1, 0.02, 30).rotateX(PI / 2), 2));
  cq.mets(m.or, place(new T.TorusGeometry(0.094, 0.011, 6, 30), 0, 0, 0));
  const sourcil = new T.Shape()
    .moveTo(0, -0.004)
    .lineTo(0.062, 0.03)
    .lineTo(0.058, 0.044)
    .lineTo(0, 0.014)
    .lineTo(-0.058, 0.044)
    .lineTo(-0.062, 0.03)
    .closePath();
  for (const s of [1, -1]) {
    for (const u of [-1, 1]) {
      cq.mets(m.bronze, place(new T.TorusGeometry(0.026, 0.006, 6, 18), u * 0.031, 0.008, s * 0.011));
      cq.mets(m.bronze, place(boule(0.011, 8), u * 0.031, 0.008, s * 0.01));
    }
    cq.mets(
      m.bronze,
      place(new T.ExtrudeGeometry(sourcil, { depth: 0.006, bevelEnabled: false }), 0, 0.022, s > 0 ? 0.009 : -0.015),
    );
    cq.mets(m.bronze, place(new T.ConeGeometry(0.012, 0.036, 4), 0, -0.018, s * 0.011, PI));
  }
  piece.add(cq.groupe());
  piece.add(prise(new T.SphereGeometry(0.24, 10, 8)));
  piece.visible = false;
  g.add(piece);
  const cibleplateau = prise(new T.CylinderGeometry(0.27, 0.27, 0.3, 14), 0, 0.03, 0);
  plateau.add(cibleplateau);

  let t = 0,
    incline = 0,
    vi = 0,
    debit = 0,
    bas = 0;
  const o = {
    g,
    fleau,
    plateau,
    tige,
    piece,
    flotteur,
    cibleplateau,
    /** Poids sur le plateau, de 0 à 1. */
    poids: 0,
    niveau: 0,
    /** Le bassin se vide tout seul. */
    fuite: 0.075,
    coule: 0,
    fente: new T.Vector3(px, py, 0.24),
    rebord: new T.Vector3(-0.72, 0.68, 0.22),
    monde: (v: T.Vector3) => g.localToWorld(v.clone()),
    /** Centre du plateau, dans le repère de la machine. */
    centre: () => plateau.position.clone(),
    get incline() {
      return incline;
    },
    avance(dt: number) {
      t += dt;
      // le fléau est un vrai pendule amorti
      const but = lerp(-0.13, 0.2, clamp(o.poids));
      vi += ((but - incline) * 90 - vi * 9) * dt;
      incline += vi * dt;
      fleau.rotation.z = incline;
      const c = Math.cos(incline),
        s = Math.sin(incline);
      plateau.position.set(pivot.x - 0.48 * c, pivot.y - 0.48 * s - 0.3, pivot.z);
      tige.position.set(pivot.x + 0.48 * c, pivot.y + 0.48 * s, pivot.z - 0.06);
      const ouvre = smooth(0.02, 0.16, incline);
      debit = damp(debit, ouvre, 10, dt);
      o.coule = debit;
      const u = jet.material.uniforms;
      u.t!.value = t;
      u.f!.value = damp(u.f!.value as number, ouvre > 0.1 ? 1 : (u.f!.value as number), 9, dt);
      bas = ouvre > 0.1 ? 0 : Math.min(1, bas + dt * 3.4);
      if (ouvre > 0.1 && bas === 0 && (u.bas!.value as number) >= 1.98) u.f!.value = 0;
      u.bas!.value = ouvre > 0.1 ? 1 : 1 + bas;
      jet.visible = (u.bas!.value as number) < 1.98;
      o.niveau = clamp(o.niveau + dt * (debit * 0.34 - (o.niveau > 0 ? o.fuite * (0.35 + 0.65 * o.niveau) : 0)));
      // surface de l'eau
      const h = 0.03 + 0.29 * o.niveau;
      plan.visible = o.niveau > 0.01;
      if (plan.visible) verse(h);
      flotteur.position.set(bx, by + h + 0.02 + 0.006 * Math.sin(t * 5) * (debit + 0.2), 0.08);
    },
  };
  return o;
}
export type Fontaine = ReturnType<typeof fontaine>;

/** Le cadran : trois bagues de six signes, au dos de la porte. */
export function cadran(m: Matieres) {
  const g = new T.Group(),
    R = 0.52,
    fond = new T.Mesh(anneau(0, R, 0.02, R), m.bronze);
  fond.position.z = 0.0;
  g.add(fond);
  const bagues = (
    [
      [0.676, 0.985, 0.034],
      [0.375, 0.67, 0.05],
      [0.1, 0.369, 0.066],
    ] as const
  ).map(([a, b, h]) => {
    const o = new T.Group(),
      x = new T.Mesh(anneau(a * R, b * R, h, R, 0.008), m.cadran);
    x.castShadow = x.receiveShadow = true;
    x.position.z = h / 2;
    o.add(x);
    const c = prise(
      new T.RingGeometry(Math.max(0, a - 0.02) * R, (b + (a > 0.6 ? 0.2 : 0.01)) * R, 36),
      0,
      0,
      h + 0.01,
    );
    (c.material as T.Material).side = T.DoubleSide;
    o.add(c);
    g.add(o);
    return { o, c, r: ((a + b) / 2) * R, h };
  });
  const coeur = new T.Mesh(
    repete(
      tour(
        [
          [0, 0.095],
          [0.02, 0.093],
          [0.045, 0.08],
          [0.052, 0.06],
          [0.052, 0],
        ],
        24,
      ),
      1,
      1,
    ),
    m.or,
  );
  coeur.rotation.x = PI / 2;
  g.add(coeur);
  return { g, bagues, R };
}
export type Cadran = ReturnType<typeof cadran>;
