/* L'atelier : montre un modèle, un geste, une humeur, avec la même matière que le jeu. Sert à regarder ce que l'on sculpte. */
import * as T from 'three';
import { chargeModeles, modeles } from '../../src/moteur/modeles.ts';
import { lumiere, matiere } from '../../src/moteur/matiere.ts';
import { Figure, type Humeur } from '../../src/moteur/figure.ts';

const etat = new T.DataTexture(new Float32Array([-9, 1, 0, 0]), 1, 1, T.RGBAFormat, T.FloatType);
etat.needsUpdate = true;
lumiere.etat.value = etat;
type Quoi = { nom: string; x?: number; z?: number; ry?: number; e?: number; geste?: string; t?: number; humeur?: Humeur; vie?: number; tient?: [string, string, number]; regard?: [number, number]; flotte?: string[][]; os?: Record<string, number[]> };
const toile = document.getElementById('c') as HTMLCanvasElement,
  rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, preserveDrawingBuffer: true });
rendu.shadowMap.enabled = true;
rendu.shadowMap.type = T.PCFShadowMap;
await chargeModeles('/modeles.bin');
(globalThis as unknown as { montre: unknown }).montre = (l: Quoi[], v: { w: number; h: number; cam: number[]; but: number[]; fov?: number; fond?: string; solY?: boolean; ciel?: number[] }) => {
  const s = new T.Scene(),
    c = new T.PerspectiveCamera(v.fov ?? 28, v.w / v.h, 0.1, 200);
  if (v.fond !== 'rien') s.background = new T.Color(v.fond ?? '#2aa7b8');
  rendu.setClearColor(0, 0);
  rendu.setSize(v.w, v.h, false);
  c.position.fromArray(v.cam);
  c.lookAt(new T.Vector3().fromArray(v.but));
  const d = new T.DirectionalLight(0xffffff, 1);
  d.position.copy(lumiere.soleil.value).multiplyScalar(20).add(new T.Vector3(v.but[0], 0, v.but[2]));
  d.target.position.set(v.but[0], 0, v.but[2]);
  d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048);
  Object.assign(d.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 });
  d.shadow.normalBias = 0.03;
  d.shadow.radius = 3;
  s.add(d, d.target);
  if (v.solY !== false) {
    const g = new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      n = g.attributes.position.count;
    g.setAttribute('teinte', new T.BufferAttribute(new Uint8Array(n * 4).map((_, i) => [226, 190, 140, 255][i % 4]), 4, true));
    g.setAttribute('aux', new T.BufferAttribute(new Uint8Array(n * 4), 4, true));
    const m = new T.Mesh(g, matiere());
    m.receiveShadow = true;
    s.add(m);
  }
  for (const q of l) {
    const m = modeles[q.nom];
    let o: T.Object3D;
    if (m.geo.attributes.skinIndex) {
      const f = new Figure(q.nom, q.flotte);
      if (q.humeur) f.humeur = q.humeur;
      if (q.tient) f.tient(...q.tient);
      if (q.regard) f.regard.set(...q.regard);
      o = f.objet;
      o.position.set(q.x ?? 0, 0, q.z ?? 0);
      o.rotation.y = q.ry ?? 0;
      if (q.geste) f.joue(q.geste, { boucle: false });
      for (let t = 0; t < (q.t ?? 0.3); t += 1 / 60) f.avance(1 / 60);
      for (let t = 0; t < 0.5; t += 1 / 60) (f as unknown as { visage(d: number): void }).visage(1 / 60);
      for (const [n, r] of Object.entries(q.os ?? {})) f.os[n]?.rotation.set(r[0], r[1], r[2]);
      f.mat.uniforms.vie.value = q.vie ?? 1;
    } else {
      const mt = matiere();
      mt.uniforms.vie.value = q.vie ?? 1;
      const k = new T.Mesh(m.geo, mt);
      k.castShadow = k.receiveShadow = true;
      o = k;
      o.position.set(q.x ?? 0, 0, q.z ?? 0);
      o.rotation.y = q.ry ?? 0;
    }
    o.scale.setScalar(q.e ?? 1);
    s.add(o);
  }
  rendu.render(s, c);
  return rendu.info.render.triangles;
};
document.title = 'prêt';
