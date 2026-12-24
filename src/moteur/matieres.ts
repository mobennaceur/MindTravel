/* Les matières du jeu, calculées à l'avance par tools/art/matieres.py, et leurs reflets par tools/art/reflets.ts. */
import * as T from 'three';
import { matiere } from './lumiere.ts';

const R = 'matieres/';
let reste = 0,
  total = 0;
/** Part des images déjà arrivées, de 0 à 1. */
export const avance = () => (total ? 1 - reste / total : 0);
async function image(nom: string, srgb: boolean, rep = true) {
  total++;
  reste++;
  const t = await new T.TextureLoader().loadAsync(R + nom + '.webp');
  reste--;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const trio = (n: string, rep = true) =>
  Promise.all([image(n + '-c', true, rep), image(n + '-n', false, rep), image(n + '-o', false, rep)]);
type P = T.MeshStandardMaterialParameters;
const std = (p: P) => matiere(p);
const avec = ([map, normalMap, o]: T.Texture[], p: P = {}) =>
  matiere({ map: map!, normalMap: normalMap!, roughnessMap: o!, roughness: 1, metalness: 1, ...p });

/** Ce que la pièce renvoie : un cube et ses versions floues, quatre octets par point. */
async function reflets() {
  const o = new Uint8Array(await (await fetch(R + 'reflets.bin')).arrayBuffer()),
    faces = Array.from({ length: 6 }, () => ({
      width: 64,
      height: 64,
      mipmaps: [] as { data: Uint16Array; width: number; height: number }[],
    }));
  let p = 0;
  for (let n = 64; n >= 8; n >>= 1)
    for (const f of faces) {
      const data = new Uint16Array(n * n * 4);
      for (let i = 0; i < data.length; i += 4, p += 4) {
        const k = 2 ** (o[p + 3]! - 136);
        for (let c = 0; c < 3; c++) data[i + c] = T.DataUtils.toHalfFloat((o[p + c]! + 0.5) * k);
        data[i + 3] = 0x3c00; // un, en demi-précision
      }
      f.mipmaps.push({ data, width: n, height: n });
    }
  const t = new T.CompressedCubeTexture(faces as never, T.RGBAFormat as never, T.HalfFloatType);
  Object.assign(t, { isPMREMTexture: true, generateMipmaps: false, needsUpdate: true });
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  return t;
}

export async function charge() {
  const [bois, bronze, plumes, plaque, cadran, frise, marbre, marques, decor, ciel] = await Promise.all([
    trio('bois'),
    trio('bronze'),
    trio('plumes'),
    trio('plaque', false),
    trio('cadran', false),
    trio('frise'),
    image('marbre-c', true),
    image('marques', false, false),
    image('decor', true),
    reflets(),
  ]);
  return {
    bois: avec(bois, { color: 0xffffff, metalness: 0, envMapIntensity: 0.55 }),
    boisSombre: avec(bois, { color: 0x8d7a72, metalness: 0, envMapIntensity: 0.4 }),
    table: avec(bois, {
      color: 0x857870,
      metalness: 0,
      envMapIntensity: 0.5,
      roughness: 1.25,
      normalScale: new T.Vector2(0.3, 0.3),
    }),
    bronze: avec(bronze),
    bronzeClair: avec(bronze, { color: 0xfff0d0 }),
    plumes: avec(plumes, { normalScale: new T.Vector2(1.1, 1.1) }),
    plaque: avec(plaque),
    cadran: avec(cadran),
    frise: avec(frise),
    or: std({ color: 0xffc85c, metalness: 1, roughness: 0.24, normalMap: bronze[1]! }),
    argent: std({ color: 0xe6e4dc, metalness: 1, roughness: 0.28, normalMap: bronze[1]! }),
    fer: std({ color: 0x5b5750, metalness: 0.9, roughness: 0.5 }),
    marbre: std({ map: marbre, color: 0x9c9488, roughness: 0.42, metalness: 0, envMapIntensity: 0.6 }),
    papyrus: std({ color: 0xc9a878, roughness: 0.92, metalness: 0, side: T.DoubleSide }),
    corde: std({ color: 0xa07a4c, roughness: 0.95, metalness: 0 }),
    terre: std({ color: 0xa4552f, roughness: 0.62, metalness: 0 }),
    verre: std({
      color: 0xbfe6df,
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.17,
      envMapIntensity: 2.2,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    eau: std({
      color: 0x2fa5a8,
      emissive: 0x0a4a50,
      roughness: 0.05,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
      envMapIntensity: 1.6,
    }),
    vide: new T.MeshBasicMaterial({ color: 0x050302 }),
    marques,
    decor,
    reflets: ciel,
  };
}
export type Matieres = Awaited<ReturnType<typeof charge>>;
