/* Le démarrage. La puce graphique reçoit son travail par petits morceaux, jamais tout d'un coup : un navigateur ferme la 3D
   d'une page qui l'occupe trop longtemps. Si elle est perdue quand même, la page se relance seule, plus légère. */
import * as T from 'three';
import type { Vue } from './vue.ts';

const CLE = 'mindtravel.depart',
  OUBLI = 180000;
/** Pertes de la 3D dans les trois dernières minutes. */
export const pertes = {
  get n() {
    try {
      const s = JSON.parse(sessionStorage.getItem(CLE) ?? 'null') as { n: number; t: number } | null;
      return s && Date.now() - s.t < OUBLI ? s.n : 0;
    } catch {
      return 0;
    }
  },
  set n(n: number) {
    try {
      sessionStorage.setItem(CLE, JSON.stringify({ n, t: Date.now() }));
    } catch {
      /* navigation privée : on repart sans savoir */
    }
  },
};
/** Rend la main au navigateur jusqu'à l'image suivante, ou un peu plus si la page est cachée. */
export const souffle = () =>
  new Promise<void>((r) => {
    const k = setTimeout(r, 200);
    requestAnimationFrame(() => {
      clearTimeout(k);
      r();
    });
  });

type Avec = T.Object3D & { material?: T.Material; geometry?: T.BufferGeometry };
/** Toutes les images dont se servent ces objets. */
function images(racine: T.Object3D) {
  const l = new Set<T.Texture>();
  racine.traverse((o) => {
    const m = (o as Avec).material as (T.Material & { uniforms?: Record<string, { value: unknown }> }) | undefined;
    if (!m) return;
    for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u.value)])
      if ((v as T.Texture | null)?.isTexture && (v as T.Texture).image) l.add(v as T.Texture);
  });
  return l;
}
/** Un dessin par programme, hors de vue du joueur : chacun se prépare à son tour, et plus rien ne s'arrête en cours de partie. */
function essais(vue: Vue, racine: T.Object3D) {
  const { rendu, scene, camera } = vue,
    vus = new Set<unknown>(),
    l: (() => void)[] = [],
    lumieres: T.Object3D[] = [];
  scene.traverse((o) => (o as T.Light).isLight && lumieres.push(o));
  racine.traverse((o) => {
    const { material: m, geometry } = o as Avec;
    if (!m || !geometry || !m.visible) return;
    const p = (rendu.properties.get(m) as { currentProgram?: object }).currentProgram ?? m;
    if (vus.has(p)) return;
    vus.add(p);
    l.push(() => {
      const caches: T.Object3D[] = [],
        f = o.frustumCulled;
      for (let q: T.Object3D | null = o; q; q = q.parent)
        if (!q.visible) {
          q.visible = true;
          caches.push(q);
        }
      for (const q of [...lumieres, o]) q.layers.enable(1);
      camera.layers.set(1);
      o.frustumCulled = false;
      vue.dessine();
      o.frustumCulled = f;
      camera.layers.set(0);
      for (const q of [...lumieres, o]) q.layers.disable(1);
      for (const q of caches) q.visible = false;
    });
  });
  return l;
}
/** Prépare ces objets : images, programmes, premier dessin. `avance` reçoit la part faite, de 0 à 1. */
export async function prepare(vue: Vue, racine: T.Object3D, avance: (part: number) => void, note: (s: string) => void) {
  const r = vue.rendu,
    l = [...images(racine)];
  let fait = 0,
    total = l.length + 24;
  const pas = async (n = 1) => {
    vue.vide();
    avance((fait += n) / total);
    await souffle();
  };
  for (let i = 0; i < l.length; i += 3) {
    for (const t of l.slice(i, i + 3)) r.initTexture(t);
    await pas(3);
  }
  note(l.length + ' images sur la puce');
  await r.compileAsync(racine, vue.camera, vue.scene);
  await pas(4);
  note(r.info.programs!.length + ' programmes');
  const e = essais(vue, racine);
  total = fait + e.length + 1;
  for (const f of e) {
    f();
    await pas();
  }
  note(e.length + ' premiers dessins');
}
/** La même chose sans arrêter la partie : un petit travail de temps en temps, avant l'image. */
export async function prepareEnJeu(vue: Vue, racine: T.Object3D, file: (() => void)[]) {
  for (const t of images(racine)) file.push(() => vue.rendu.initTexture(t));
  await vue.rendu.compileAsync(racine, vue.camera, vue.scene);
  file.push(...essais(vue, racine));
}
