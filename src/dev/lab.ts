/* Banc d'essai visuel, hors du jeu livré : rend une vue précise pour la relecture des images. */
import * as THREE from 'three';
import { loadDetail, U, worldMat } from '../engine/gfx/materials.ts';
import { Mesher } from '../engine/geo/mesher.ts';
import { Person } from '../engine/char/person.ts';
import * as A from '../engine/char/anim.ts';

import * as E from '../worlds/egypt/props.ts';
import { makeSky } from '../engine/gfx/sky.ts';
import { makeWater } from '../engine/gfx/water.ts';
import { Zone } from '../engine/world/zone.ts';
import { buildGiza, waterGeo, terrain, RAMP } from '../worlds/egypt/giza.ts';
import { rng } from '../engine/core/math.ts';
import { buildLibrary } from '../worlds/library/build.ts';
import { model } from '../app/viewer.ts';
const G = globalThis as unknown as Record<string, unknown>;
export async function boot(w = 900, h = 700, dpr = 1) {
  const cv = document.createElement('canvas');
  document.body.style.margin = '0';
  document.body.append(cv);
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(dpr);
  r.setSize(w, h);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.AgXToneMapping;
  r.toneMappingExposure = 1.25;
  await loadDetail('tex/detail.webp');
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(35, w / h, 0.05, 2000);
  scene.background = new THREE.Color('#b9cbd6');
  const sun = new THREE.DirectionalLight('#ffe2b8', 3.4);
  sun.position.set(3, 5, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const c = sun.shadow.camera;
  c.left = c.bottom = -7;
  c.right = c.top = 7;
  c.far = 30;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#a9c6e6', '#a87c50', 1.5));
  U.uSunDir.value.copy(sun.position).normalize();
  U.uFog.value.w = 0;
  return {
    r,
    scene,
    cam,
    sun,
    THREE,
    A,
    E,
    rng,
    Zone,
    buildLibrary,
    model,
    buildGiza,
    waterGeo,
    terrain,
    RAMP,
    makeSky,
    makeWater,
    Person,
    Mesher,
    worldMat,
    U,
    render: () => r.render(scene, cam),
  };
}
G.boot = boot;
G.ready = true;
