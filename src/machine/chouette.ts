/* La chouette d'Héron : un automate de bronze qui se réveille, regarde ce que fait le doigt, et montre où chercher. */
import * as T from 'three';
import { anneau, Bati, cylindre, extrude, place, prise, projette, repete, tour } from '../moteur/formes.ts';
import type { Matieres } from '../moteur/matieres.ts';
import { clamp, damp, easeInOut, lerp, smooth, wrapPi } from '../moteur/calcul.ts';
import type { Flow } from '../moteur/flux.ts';
import { boule } from './coffre.ts';

const PI = Math.PI;
/** L'œil : verre ambré, iris qui s'allume, pupille qui s'ouvre. */
function oeil() {
  return new T.ShaderMaterial({
    uniforms: { eveil: { value: 0 }, pupille: { value: 0.42 }, vise: { value: new T.Vector2() } },
    vertexShader: `varying vec3 p; varying vec3 n; varying vec3 v;
      void main(){ p = position; n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position,1.); v = -q.xyz; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `varying vec3 p; varying vec3 n; varying vec3 v; uniform float eveil, pupille; uniform vec2 vise;
      void main(){
        vec3 d = normalize(p); vec2 q = d.xy / max(.2, d.z) - vise * .35; float r = length(q);
        float a = atan(q.y, q.x);
        float fil = .5 + .5 * sin(a * 23. + sin(a * 7.) * 2.);
        vec3 iris = mix(vec3(.85,.13,.008), vec3(1.,.36,.03), smoothstep(.25, .75, r) * .7 + fil * .25);
        float P = pupille * .62;
        vec3 c = mix(vec3(.01,.006,.003), iris * (.12 + 1.15 * eveil), smoothstep(P - .03, P + .03, r));
        c *= 1. - .85 * smoothstep(.72, .98, r);
        vec3 h = normalize(normalize(v) + normalize(vec3(.35,.55,.7)));
        c += vec3(1.,.9,.75) * pow(max(0., dot(normalize(n), h)), 90.) * (.35 + .65 * eveil);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
export function chouette(m: Matieres) {
  const g = new T.Group(),
    corps = new T.Group(),
    tete = new T.Group(),
    b = new Bati();
  g.add(corps);
  // le corps : un œuf de plumes gravées
  const oeuf = tour(
    [
      [0.02, 0.06],
      [0.13, 0.075],
      [0.19, 0.13],
      [0.232, 0.23],
      [0.243, 0.33],
      [0.232, 0.43],
      [0.2, 0.52],
      [0.155, 0.58],
      [0.13, 0.6],
    ],
    32,
  );
  const P = oeuf.getAttribute('position');
  for (let i = 0; i < P.count; i++) {
    // le dos plus plat, le poitrail bombé
    const y = P.getY(i),
      z = P.getZ(i);
    P.setZ(i, z * (z > 0 ? 1.04 : 0.86) + 0.02 * Math.sin(((y - 0.06) / 0.54) * PI));
  }
  oeuf.computeVertexNormals();
  b.mets(m.plumes, repete(oeuf, 2.4, 0.95));
  // collier, bavette
  b.mets(m.or, place(new T.TorusGeometry(0.15, 0.02, 8, 30), 0, 0.592, 0.005, PI / 2));
  b.mets(m.or, place(anneau(0, 0.052, 0.018, 0.06), 0, 0.5, 0.222, -0.34));
  // queue
  const q = new T.Shape()
    .moveTo(-0.075, 0)
    .lineTo(0.075, 0)
    .lineTo(0.1, -0.26)
    .quadraticCurveTo(0, -0.31, -0.1, -0.26)
    .closePath();
  b.mets(m.plumes, place(projette(extrude(q, 0.022, 0.006, 6), 2.4), 0, 0.25, -0.17, 0.42));
  // pattes
  for (const s of [-1, 1]) {
    b.mets(m.or, place(cylindre(0.028, 0.09, 10, 0.036), s * 0.085, 0.06, 0.02));
    for (const a of [-0.5, 0, 0.5, PI]) {
      const l = a === PI ? 0.06 : 0.1,
        c = new T.CapsuleGeometry(0.018, l, 3, 8);
      b.mets(m.or, place(c, s * 0.085 + Math.sin(a) * l * 0.62, 0.018, 0.02 + Math.cos(a) * l * 0.62, PI / 2, 0, -a));
    }
  }
  corps.add(b.groupe());

  // la tête
  const h = new Bati(),
    crane = new T.SphereGeometry(0.212, 30, 20);
  crane.scale(1.06, 0.88, 0.94);
  h.mets(m.plumes, repete(crane, 2.6, 0.8));
  const yeux: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = [],
    cils: T.Group[] = [];
  for (const s of [-1, 1]) {
    // disque facial : cannelures en éventail autour de l'œil
    const n = 26,
      f = tour(
        [
          [0.066, 0.02],
          [0.074, 0.03],
          [0.1, 0.016],
          [0.128, 0.006],
          [0.138, -0.02],
        ],
        n * 2,
      ),
      w = f.getAttribute('position');
    for (let i = 0; i < w.count; i++) {
      const r = Math.hypot(w.getX(i), w.getZ(i)),
        a = Math.atan2(w.getZ(i), w.getX(i));
      if (r > 0.08) w.setY(i, w.getY(i) + 0.007 * Math.cos(a * n));
    }
    f.computeVertexNormals();
    h.mets(m.bronze, place(repete(f, 3, 0.4), s * 0.093, 0.012, 0.152, PI / 2 - 0.06, 0, -s * 0.3));
    h.mets(m.or, place(new T.TorusGeometry(0.07, 0.011, 8, 28), s * 0.097, 0.014, 0.182, 0, s * 0.3, 0));
    const o = new T.Mesh(new T.SphereGeometry(0.066, 24, 18), oeil());
    o.position.set(s * 0.095, 0.014, 0.15);
    o.rotation.y = s * 0.24;
    tete.add(o);
    yeux.push(o);
    // paupière : une demi-coque qui descend
    const cil = new T.Group(),
      k = new T.Mesh(projette(new T.SphereGeometry(0.0715, 20, 10, 0, PI * 2, 0, PI / 2), 1), m.bronze);
    cil.add(k);
    cil.position.copy(o.position);
    cil.rotation.set(0, s * 0.24, 0);
    tete.add(cil);
    cils.push(cil);
  }
  // front en V, bec
  const v = new T.Shape()
    .moveTo(0, -0.012)
    .lineTo(0.2, 0.092)
    .quadraticCurveTo(0.225, 0.13, 0.19, 0.128)
    .quadraticCurveTo(0.08, 0.085, 0, 0.042);
  v.quadraticCurveTo(-0.08, 0.085, -0.19, 0.128).quadraticCurveTo(-0.225, 0.13, -0.2, 0.092).closePath();
  h.mets(m.or, place(projette(extrude(v, 0.045, 0.01, 6), 1), 0, 0.048, 0.178, -0.12));
  const bec = tour(
    [
      [0, 0.1],
      [0.018, 0.07],
      [0.034, 0.03],
      [0.038, 0],
      [0.02, -0.01],
    ],
    14,
  );
  bec.scale(0.82, 1, 1);
  h.mets(m.or, place(bec, 0, -0.012, 0.19, PI - 0.5));
  tete.add(h.groupe());
  tete.position.set(0, 0.72, 0.02);
  corps.add(tete);

  // les ailes : trois rangs de rémiges, qui s'ouvrent en éventail
  const ailes = [-1, 1].map((s) => {
    const a = new T.Group(),
      rang: T.Object3D[] = [];
    a.position.set(s * 0.2, 0.5, -0.03);
    for (let i = 0; i < 5; i++) {
      const L = 0.48 - i * 0.035,
        c = new T.Shape()
          .moveTo(-0.06, 0.03)
          .quadraticCurveTo(-0.1, -L * 0.62, 0, -L)
          .quadraticCurveTo(0.1, -L * 0.62, 0.06, 0.03)
          .closePath(),
        f = new T.Mesh(projette(extrude(c, 0.016, 0.004, 8), 2.2, 'x', i * 0.2), m.plumes);
      f.castShadow = true;
      f.position.z = 0.09 - i * 0.045;
      f.rotation.y = PI / 2;
      const p = new T.Group();
      p.add(f);
      a.add(p);
      rang.push(p);
    }
    const ep = new T.Mesh(projette(boule(0.095, 16), 1), m.bronzeClair);
    ep.scale.set(0.42, 0.95, 1.25);
    ep.castShadow = true;
    a.add(ep);
    corps.add(a);
    return { a, s, rang };
  });
  const cible = prise(new T.BoxGeometry(0.62, 1.05, 0.62), 0, 0.48, 0);
  g.add(cible);

  const W = new T.Vector3(),
    U = new T.Vector3();
  let vise: T.Vector3 | null = null,
    ouvert = 0,
    clin = 0,
    prochain = 2,
    t = 0,
    lacet = 0,
    tangage = 0,
    tour360 = 0,
    penche = 0,
    battement = 0,
    saut = 0,
    roulis = 0,
    roulisBut = 0;
  const o = {
    g,
    cible,
    tete,
    corps,
    yeux,
    /** 0 : arrêtée, 1 : éveillée. */
    eveil: 0,
    /** Ce qu'elle regarde ; sinon, le doigt ou la caméra. */
    vise: null as T.Vector3 | null,
    doigt: null as T.Vector3 | null,
    vole: false,
    /** Où elle va, quand elle vole. */
    but: null as T.Vector3 | null,
    bruit: null as ((n: 'aile' | 'pose' | 'tic' | 'bec') => void) | null,
    cligne() {
      clin = 1;
    },
    /** Penche la tête de côté, comme un oiseau qui réfléchit. */
    incline(a = 0.35) {
      roulisBut = a;
    },
    avance(dt: number, cam: T.Vector3) {
      t += dt;
      const e = o.eveil,
        vif = smooth(0.6, 1, e);
      vise = o.vise ?? o.doigt ?? cam;
      // la tête suit, par à-coups, comme un vrai rapace
      tete.getWorldPosition(W);
      U.copy(vise).sub(W);
      const cap = g.rotation.y,
        dir = Math.atan2(U.x, U.z),
        y = clamp(wrapPi(dir - cap), -2.6, 2.6) * vif,
        x = clamp(-Math.atan2(U.y, Math.hypot(U.x, U.z)), -0.7, 0.75) * vif + (1 - vif) * 0.42,
        k = Math.abs(y - lacet) > 0.5 ? 9 : 6;
      lacet = damp(lacet, y, k, dt);
      tangage = damp(tangage, x, 7, dt);
      roulis = damp(roulis, roulisBut * vif, 6, dt);
      tete.rotation.set(tangage, lacet + tour360, roulis, 'YXZ');
      // le regard va plus vite que la tête
      for (const q of yeux) {
        const n = q.material.uniforms;
        n.eveil!.value = smooth(0.25, 1, e) * (0.94 + 0.06 * Math.sin(t * 5));
        n.pupille!.value = 0.42 + 0.1 * Math.sin(t * 0.7) - 0.12 * vif;
        n.vise!.value.set(clamp((y - lacet) * 1.2, -0.6, 0.6), clamp(-(x - tangage) * 1.2, -0.5, 0.5));
      }
      prochain -= dt;
      if (prochain < 0 && e > 0.9) {
        clin = 1;
        prochain = 1.6 + Math.random() * 4;
      }
      clin = Math.max(0, clin - dt * 5.5);
      const ferme = Math.max(1 - smooth(0.35, 0.95, e), Math.sin(clin * PI));
      for (const c of cils) c.rotation.x = lerp(-0.62, 1.42, ferme);
      // respiration, ailes
      const r = Math.sin(t * 1.9) * 0.006 * vif;
      corps.scale.set(1 + r, 1 - r, 1 + r);
      corps.rotation.x = penche;
      corps.position.y = saut;
      const bat = o.vole ? 0.5 + 0.5 * Math.sin((battement += dt * 21)) : 0;
      ouvert = damp(ouvert, o.vole ? 1 : 0, o.vole ? 14 : 8, dt);
      for (const { a, s, rang } of ailes) {
        a.rotation.set(-0.1 * ouvert, s * ouvert * 1.05, s * (0.12 + ouvert * (0.75 + 1.15 * bat)), 'ZXY');
        rang.forEach((q, i) => {
          q.rotation.x = 0.16 - i * 0.05 + ouvert * (0.34 - i * 0.24);
        });
      }
    },
    /** Tour complet de la tête. */
    async toupie(f: Flow, sens = 1) {
      o.bruit?.('tic');
      await f.tween(0.9, (k) => (tour360 = k * PI * 2 * sens));
      tour360 = 0;
    },
    async ebroue(f: Flow) {
      await f.tween(0.7, (k) => {
        g.rotation.z = Math.sin(k * PI * 7) * 0.09 * (1 - k);
        ouvert = Math.max(ouvert, 0.35 * Math.sin(k * PI));
      });
      g.rotation.z = 0;
    },
    /** Petit saut sur place. */
    async saute(f: Flow, n = 1) {
      for (let i = 0; i < n; i++) {
        await f.tween(
          0.26,
          (k) => (saut = Math.sin(k * PI) * 0.13),
          (k) => k,
        );
        o.bruit?.('pose');
      }
      saut = 0;
    },
    async picore(f: Flow, n = 3) {
      for (let i = 0; i < n; i++) {
        await f.tween(
          0.13,
          (k) => (penche = k * 0.75),
          (k) => k * k,
        );
        o.bruit?.('bec');
        await f.tween(0.17, (k) => (penche = (1 - k) * 0.75));
      }
      penche = 0;
    },
    tourne(f: Flow, cap: number, d = 0.4) {
      const a = g.rotation.y,
        q = wrapPi(cap - a);
      return f.tween(d, (k) => (g.rotation.y = a + q * k));
    },
    /** S'envole et se pose : une cloche, le nez dans le sens du vol, puis le cap demandé. */
    async va(f: Flow, p: T.Vector3, cap: number, haut = 0.9) {
      const a = g.position.clone(),
        c0 = g.rotation.y,
        d = a.distanceTo(p),
        duree = 0.55 + d * 0.2,
        route = d > 0.8 ? Math.atan2(p.x - a.x, p.z - a.z) : cap;
      penche = 0.3;
      o.but = p;
      await f.wait(0.09);
      o.vole = true;
      let n = 0;
      await f.tween(
        duree,
        (k) => {
          g.position.lerpVectors(a, p, k).y += Math.sin(k * PI) * haut;
          const s = smooth(0, 0.3, k),
            e = smooth(0.68, 1, k);
          g.rotation.y = c0 + wrapPi(route - c0) * s;
          g.rotation.y += wrapPi(cap - g.rotation.y) * e;
          penche = 0.42 * Math.sin(Math.min(1, k * 1.5) * PI) - 0.25 * smooth(0.7, 0.92, k) * (1 - smooth(0.92, 1, k));
          const w = Math.floor((k * duree) / 0.27);
          if (w !== n) {
            n = w;
            o.bruit?.('aile');
          }
        },
        easeInOut,
      );
      penche = 0;
      o.vole = false;
      o.but = null;
      g.position.copy(p);
      g.rotation.y = cap;
      o.bruit?.('pose');
    },
    pose(p: T.Vector3, cap: number) {
      if (o.but && o.but.distanceTo(p) < 0.05) return; // elle y va déjà
      g.position.copy(p);
      g.rotation.y = cap;
      o.vole = false;
      ouvert = penche = saut = 0;
    },
  };
  return o;
}
export type Chouette = ReturnType<typeof chouette>;
