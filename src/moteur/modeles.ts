/* Les modèles et les animations : un seul fichier compressé, écrit par tools/art. */
import * as T from 'three';

type Os = { n: string; p: number; t: number[]; q?: number[] };
type Tete = {
  commun: Os[];
  modeles: Record<
    string,
    {
      v: number;
      t: number;
      lo: number[];
      hi: number[];
      pos: number;
      nor: number;
      col: number;
      aux: number;
      peau?: number;
      idx: number;
      os?: Os[];
    }
  >;
  clips: Record<string, { d: number; n: number; q: number; b: number[]; p: number }>;
};
export type Clip = { duree: number; n: number; q: Float32Array; bouge: number[]; p: Float32Array; os: number };
export type Modele = { geo: T.BufferGeometry; os: Os[]; lo: T.Vector3; hi: T.Vector3 };

export const modeles: Record<string, Modele> = {};
export const clips: Record<string, Clip> = {};
export let commun: Os[] = [];

export async function chargeModeles(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw Error('modèles : ' + r.status);
  const b = await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    n = new DataView(b).getUint32(0, true),
    tete = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Tete,
    o = 4 + n;
  commun = tete.commun;
  for (const [nom, e] of Object.entries(tete.modeles)) {
    const geo = new T.BufferGeometry(),
      q = new Uint16Array(b, o + e.pos, e.v * 3),
      p = new Float32Array(e.v * 3);
    for (let i = 0; i < p.length; i++) p[i] = e.lo[i % 3] + (q[i] / 65535) * (e.hi[i % 3] - e.lo[i % 3]);
    geo.setAttribute('position', new T.BufferAttribute(p, 3));
    geo.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, o + e.nor, e.v * 4), 4, true));
    geo.setAttribute('teinte', new T.BufferAttribute(new Uint8Array(b, o + e.col, e.v * 4), 4, true));
    geo.setAttribute('aux', new T.BufferAttribute(new Uint8Array(b, o + e.aux, e.v * 4), 4, true));
    if (e.peau !== undefined) {
      const s = new Uint8Array(b, o + e.peau, e.v * 4),
        i = new Uint8Array(e.v * 4),
        w = new Float32Array(e.v * 4);
      for (let k = 0; k < e.v; k++) {
        i[k * 4] = s[k * 4];
        i[k * 4 + 1] = s[k * 4 + 1];
        w[k * 4] = s[k * 4 + 2] / 255;
        w[k * 4 + 1] = 1 - w[k * 4];
      }
      geo.setAttribute('skinIndex', new T.BufferAttribute(i, 4));
      geo.setAttribute('skinWeight', new T.BufferAttribute(w, 4));
    }
    geo.setIndex(new T.BufferAttribute(new Uint16Array(b, o + e.idx, e.t * 3), 1));
    const lo = new T.Vector3(...e.lo),
      hi = new T.Vector3(...e.hi);
    geo.boundingBox = new T.Box3(lo, hi);
    geo.boundingSphere = geo.boundingBox.getBoundingSphere(new T.Sphere());
    modeles[nom] = { geo, os: e.os ?? [], lo, hi };
  }
  for (const [nom, c] of Object.entries(tete.clips)) {
    const m = commun.length,
      q = new Int16Array(b, o + c.q, c.n * m * 4);
    clips[nom] = {
      duree: c.d,
      n: c.n,
      q: Float32Array.from(q, (x) => x / 32767),
      bouge: c.b,
      p: new Float32Array(b, o + c.p, c.n * c.b.length * 3),
      os: m,
    };
  }
}
