/* Un personnage : son squelette, ses gestes qui se fondent l'un dans l'autre, son visage et ce qui flotte derrière lui. */
import * as T from 'three';
import { clips, commun, modeles, type Clip } from './modeles.ts';
import { matiere, silhouette } from './matiere.ts';

const HAUT = new Set([
  'spine',
  'chest',
  'head',
  'upperarm.l',
  'lowerarm.l',
  'wrist.l',
  'hand.l',
  'handslot.l',
  'upperarm.r',
  'lowerarm.r',
  'wrist.r',
  'hand.r',
  'handslot.r',
]);
export type Humeur = 'calme' | 'joie' | 'rage' | 'surprise' | 'mal' | 'effort' | 'malice';
/** Sourcils (hauteur, pente), paupières (0 ouvertes, 1 fermées), bouche. */
const VISAGES: Record<Humeur, [number, number, number, string]> = {
  calme: [0, 0, 0.12, 'sourire'],
  joie: [0.05, 0.12, 0.1, 'rit'],
  rage: [-0.035, -0.42, 0.24, 'dents'],
  surprise: [0.085, 0.2, 0, 'o'],
  mal: [0.02, 0.4, 0.72, 'dents'],
  effort: [-0.02, -0.3, 0.34, 'dents'],
  malice: [0.01, -0.22, 0.3, 'sourire'],
};
const BOUCHES = ['sourire', 'rit', 'dents', 'o'];

const HAUTE = new T.Vector3(0, 1, 0);
type Piste = { c: Clip; t: number; v: number; boucle: boolean; fin?: () => void };
const Ca = new T.Color(),
  Qa = new T.Quaternion(),
  Qb = new T.Quaternion(),
  Va = new T.Vector3(),
  Vb = new T.Vector3(),
  Vc = new T.Vector3(),
  M4 = new T.Matrix4();

function lis(p: Piste, k: number, q: T.Quaternion) {
  const { c } = p,
    x = Math.min(p.t / c.duree, 1) * (c.n - 1),
    a = Math.floor(x),
    b = Math.min(a + 1, c.n - 1),
    i = (a * c.os + k) * 4,
    j = (b * c.os + k) * 4;
  q.fromArray(c.q, i);
  Qb.fromArray(c.q, j);
  return q.slerp(Qb, x - a);
}
function lisP(p: Piste, r: number, v: T.Vector3) {
  const { c } = p,
    x = Math.min(p.t / c.duree, 1) * (c.n - 1),
    a = Math.floor(x),
    b = Math.min(a + 1, c.n - 1),
    n = c.bouge.length;
  v.fromArray(c.p, (a * n + r) * 3);
  return v.lerp(Vb.fromArray(c.p, (b * n + r) * 3), x - a);
}

type Brin = { os: T.Bone; bout: T.Vector3; ici: T.Vector3; v: T.Vector3; dur: number; repos: T.Quaternion };

export class Figure {
  readonly objet = new T.Group();
  readonly corps = new T.Group();
  readonly peau: T.SkinnedMesh;
  readonly os: Record<string, T.Bone> = {};
  readonly mat: T.ShaderMaterial;
  humeur: Humeur = 'calme';
  /** Où il regarde, de -1 à 1. */
  regard = new T.Vector2();
  private base: Piste | null = null;
  private avant: Piste | null = null;
  private fondu = 1;
  private fonduT = 0.15;
  private haut: Piste | null = null;
  private poids = 0;
  private partiel = true;
  private brins: Brin[] = [];
  private face = { h: 0, p: 0, c: 0.1, clin: 2 + Math.random() * 3, b: 'sourire', ouvre: 1 };
  private reposF: Record<string, T.Vector3> = {};
  /** Écrasement : 1 au repos. Un ressort le ramène. */
  ecrase = 1;
  private ecraseV = 0;

  /** Le buste se tourne vers la cible pendant que les jambes courent (radians). */
  torse = 0;
  readonly objets: T.Mesh[] = [];

  constructor(
    readonly nom: string,
    flotte: string[][] = [],
    defs: Record<string, string> = {},
  ) {
    const m = modeles[nom],
      l: T.Bone[] = [];
    for (const o of [...commun, ...m.os]) {
      const b = new T.Bone();
      b.name = o.n;
      b.position.fromArray(o.t);
      if (o.q) b.quaternion.fromArray(o.q);
      if (o.p >= 0) l[o.p].add(b);
      l.push(b);
      this.os[o.n] = b;
    }
    this.mat = matiere({ peau: true, defs });
    this.peau = new T.SkinnedMesh(m.geo, this.mat);
    this.peau.frustumCulled = false;
    this.peau.castShadow = this.peau.receiveShadow = true;
    this.corps.add(l[0], this.peau);
    this.objet.add(this.corps);
    // les os ajoutés (visage, mèches) sont donnés debout : on les remet dans le repère de leur parent
    this.objet.updateMatrixWorld(true);
    for (const o of m.os) {
      const b = this.os[o.n],
        p = b.parent as T.Bone;
      b.position.fromArray(o.t);
      p.worldToLocal(b.position);
      b.quaternion.copy(p.getWorldQuaternion(Qa).invert());
      b.updateMatrixWorld(true);
      this.reposF[o.n] = b.position.clone();
    }
    this.peau.bind(new T.Skeleton(l), this.peau.matrixWorld);
    for (const c of flotte)
      c.forEach((n, i) => {
        const b = this.os[n],
          s = c[i + 1] ? this.os[c[i + 1]] : null,
          bout = s ? s.position.clone() : b.position.clone().multiplyScalar(0.9);
        if (!s) bout.copy(this.brins.at(-1)!.bout);
        this.brins.push({
          os: b,
          bout,
          ici: b.localToWorld(bout.clone()),
          v: new T.Vector3(),
          dur: 1 - i * 0.12,
          repos: b.quaternion.clone(),
        });
      });
  }
  private spectre: T.SkinnedMesh | null = null;
  /** Le montre en silhouette quand quelque chose de haut le cache. */
  transparait(teinte: string) {
    const s = (this.spectre = new T.SkinnedMesh(this.peau.geometry, silhouette(teinte)));
    s.bind(this.peau.skeleton, this.peau.bindMatrix);
    s.frustumCulled = false;
    s.renderOrder = 4;
    this.corps.add(s);
    return this;
  }
  /** Taille des carreaux de la silhouette, en points de l'image. */
  set grain(v: number) {
    if (this.spectre) (this.spectre.material as T.ShaderMaterial).uniforms.pas.value = v;
  }
  /** Met un objet dans une main. */
  tient(nom: string, os = 'handslot.r', e = 1, pose?: (o: T.Object3D) => void) {
    const o = new T.Mesh(modeles[nom].geo, this.matObjet);
    o.castShadow = true;
    o.scale.setScalar(e);
    pose?.(o);
    this.os[os].add(o);
    this.objets.push(o);
    return o;
  }
  private matO: T.ShaderMaterial | null = null;
  private get matObjet() {
    return (this.matO ??= matiere());
  }
  /** 0, pierre grise ; 1, vivant. */
  set vie(v: number) {
    this.mat.uniforms.vie.value = v;
    if (this.matO) this.matO.uniforms.vie.value = v;
  }
  get vie() {
    return this.mat.uniforms.vie.value as number;
  }
  eclat(a: number, c = 0xffffff) {
    for (const m of [this.mat, this.matO])
      if (m) {
        const e = m.uniforms.eclat.value as T.Vector4;
        Ca.set(c);
        e.set(Ca.r, Ca.g, Ca.b, a);
      }
  }
  libere() {
    this.objet.removeFromParent();
    this.mat.dispose();
    this.matO?.dispose();
    (this.spectre?.material as T.Material | undefined)?.dispose();
    this.peau.skeleton.dispose();
  }
  /** Geste de tout le corps. */
  joue(
    nom: string,
    {
      fondu = 0.15,
      vitesse = 1,
      boucle = true,
      fin,
    }: { fondu?: number; vitesse?: number; boucle?: boolean; fin?: () => void } = {},
  ) {
    const c = clips[nom];
    if (this.base?.c === c && boolEq(this.base.boucle, boucle) && boucle) {
      this.base.v = vitesse;
      return;
    }
    this.avant = this.base;
    this.base = { c, t: 0, v: vitesse, boucle, fin };
    this.fondu = this.avant ? 0 : 1;
    this.fonduT = fondu;
  }
  /** Geste par-dessus la course : le haut du corps seulement, ou tout. */
  geste(
    nom: string,
    {
      vitesse = 1,
      partiel = true,
      depuis = 0,
      fin,
    }: { vitesse?: number; partiel?: boolean; depuis?: number; fin?: () => void } = {},
  ) {
    this.haut = { c: clips[nom], t: depuis, v: vitesse, boucle: false, fin };
    this.partiel = partiel;
  }
  get occupe() {
    return !!this.haut;
  }
  cesse() {
    this.haut = null;
  }
  tape(force: number) {
    this.ecraseV += force;
  }
  avance(dt: number) {
    for (const p of [this.base, this.avant, this.haut]) {
      if (!p) continue;
      p.t += dt * p.v;
      if (p.t >= p.c.duree) {
        if (p.boucle) p.t %= p.c.duree;
        else {
          p.t = p.c.duree;
          const f = p.fin;
          p.fin = undefined;
          if (p === this.haut) this.haut = null;
          f?.();
        }
      }
    }
    if (this.fondu < 1) this.fondu = Math.min(1, this.fondu + dt / this.fonduT);
    const veut = this.haut ? Math.min(1, (this.haut.c.duree - this.haut.t) / 0.14, 1) : 0;
    this.poids += (veut - this.poids) * Math.min(1, dt * (veut > this.poids ? 26 : 14));
    const b = this.base;
    if (b)
      commun.forEach((o, k) => {
        const os = this.os[o.n];
        lis(b, k, Qa);
        if (this.avant && this.fondu < 1) Qa.slerp(lis(this.avant, k, new T.Quaternion()), 1 - this.fondu);
        if (this.haut && this.poids > 0.01 && (!this.partiel || HAUT.has(o.n)))
          Qa.slerp(lis(this.haut, k, new T.Quaternion()), this.poids);
        os.quaternion.copy(Qa);
      });
    const place = (p: Piste | null, w: number) =>
      p?.c.bouge.forEach((k, r) => {
        this.os[commun[k].n].position.lerp(lisP(p, r, Va), w);
      });
    if (b) {
      commun.forEach((o) => this.os[o.n].position.fromArray(o.t));
      if (this.avant && this.fondu < 1) place(this.avant, 1);
      place(b, this.fondu);
      if (this.haut && !this.partiel) place(this.haut, this.poids);
      if (Math.abs(this.torse) > 0.01)
        for (const [n, k] of [
          ['spine', 0.45],
          ['chest', 0.35],
          ['head', 0.2],
        ] as const)
          this.os[n].quaternion.premultiply(Qa.setFromAxisAngle(HAUTE, this.torse * k));
    }
    this.ecraseV += ((1 - this.ecrase) * 320 - this.ecraseV * 15) * dt;
    this.ecrase = T.MathUtils.clamp(this.ecrase + this.ecraseV * dt, 0.55, 1.6);
    const l = 1 / Math.sqrt(this.ecrase);
    this.corps.scale.set(l, this.ecrase, l);
    this.visage(dt);
    if (this.brins.length) this.flotte(dt);
  }
  private visage(dt: number) {
    const f = this.face,
      [h, p, c, b] = VISAGES[this.humeur],
      k = Math.min(1, dt * 16);
    f.h += (h - f.h) * k;
    f.p += (p - f.p) * k;
    f.clin -= dt;
    if (f.clin < 0) f.clin = 1.6 + Math.random() * 3.4;
    const ferme = f.clin < 0.13 ? 1 : c;
    f.c += (ferme - f.c) * Math.min(1, dt * 34);
    if (f.b !== b) {
      f.b = b;
      f.ouvre = 0.3;
    }
    f.ouvre += (1 - f.ouvre) * Math.min(1, dt * 18);
    for (const [s, x] of [
      ['l', 1],
      ['r', -1],
    ] as const) {
      const so = this.os['sourcil.' + s],
        pa = this.os['paupiere.' + s],
        oe = this.os['oeil.' + s];
      if (so) {
        so.position.copy(this.reposF['sourcil.' + s]);
        so.position.y += f.h;
        so.rotation.z = f.p * x * -1;
      }
      if (pa) pa.rotation.x = f.c * 2.1;
      if (oe) oe.rotation.set(-this.regard.y * 0.3, this.regard.x * 0.42, 0);
    }
    for (const n of BOUCHES) this.os['bouche.' + n]?.scale.setScalar(n === f.b ? f.ouvre : 0.0001);
  }
  private flotte(dt: number) {
    const pas = Math.min(dt, 1 / 30);
    this.objet.updateMatrixWorld(true);
    for (const b of this.brins) {
      b.os.quaternion.copy(b.repos);
      b.os.updateMatrixWorld(true);
      const but = Va.copy(b.bout).applyMatrix4(b.os.matrixWorld),
        pied = Vc.setFromMatrixPosition(b.os.matrixWorld);
      if (b.ici.distanceToSquared(but) > 4) (b.ici.copy(but), b.v.set(0, 0, 0));
      b.v.addScaledVector(Vb.copy(but).sub(b.ici), 95 * b.dur * pas);
      b.v.y -= 2.2 * pas;
      b.v.multiplyScalar(Math.exp(-7.5 * pas));
      b.ici.addScaledVector(b.v, pas);
      const L = b.bout.length();
      b.ici.sub(pied).setLength(L).add(pied);
      M4.copy(b.os.matrixWorld).invert();
      Vb.copy(b.ici).applyMatrix4(M4).normalize();
      Qa.setFromUnitVectors(Va.copy(b.bout).normalize(), Vb);
      b.os.quaternion.multiply(Qa);
      b.os.updateMatrixWorld(true);
    }
  }
}
const boolEq = (a: boolean, b: boolean) => a === b;
