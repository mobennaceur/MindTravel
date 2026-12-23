/* Atelier d'essai, hors du jeu : montre les jouets sur un fond pour juger leur dessin. Servi par tools/lab.mjs. */
import {
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  PCFShadowMap,
} from 'three';
import * as cast from '../toy/cast.ts';
import * as forms from '../toy/forms.ts';
import { C } from '../toy/paint.ts';

const { at, box, group } = forms;
const lab = {
  cast,
  forms,
  C,
  show(
    make: (l: unknown) => { o: import('three').Object3D; tick?: (dt: number) => void },
    o: { w?: number; h?: number; view?: number; cy?: number; pitch?: number; sky?: string[]; t?: number } = {},
  ) {
    const w = o.w ?? 1200,
      h = o.h ?? 700,
      cv = document.createElement('canvas');
    cv.id = 'v';
    document.body.append(cv);
    const r = new WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(w, h);
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    const s = new Scene(),
      g = document.createElement('canvas');
    g.width = 4;
    g.height = 256;
    const x = g.getContext('2d')!,
      l = x.createLinearGradient(0, 0, 0, 256);
    (o.sky ?? ['#35b7c9', '#ffd98a', '#ff9f7a']).forEach((c, i, a) => l.addColorStop(i / (a.length - 1), c));
    x.fillStyle = l;
    x.fillRect(0, 0, 4, 256);
    s.background = new CanvasTexture(g);
    (s.background as CanvasTexture).colorSpace = SRGBColorSpace;
    const sun = new DirectionalLight('#fff0d6', 2.75);
    sun.position.set(-7, 13, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera;
    c.left = c.bottom = -9;
    c.right = c.top = 9;
    c.far = 40;
    sun.shadow.normalBias = 0.03;
    sun.shadow.bias = -0.0006;
    sun.shadow.radius = 3;
    s.add(sun, new HemisphereLight('#d9ecff', '#ff9f86', 1.75));
    s.add(at(box(30, 1, 12, C.sable, 0.1), 0, -0.5, 0));
    const v = o.view ?? 9,
      cam = new PerspectiveCamera(22, w / h, 0.1, 200),
      d = v / (2 * Math.tan((11 * Math.PI) / 180) * (w / h)),
      p = o.pitch ?? 0.16;
    cam.position.set(0, (o.cy ?? 1.2) + Math.sin(p) * d, Math.cos(p) * d);
    cam.lookAt(0, o.cy ?? 1.2, 0);
    const m = make(lab);
    s.add(m.o);
    for (let i = 0; i < (o.t ?? 1.2) * 60; i++) m.tick?.(1 / 60);
    r.render(s, cam);
    return r.info.render;
  },
  group,
};
(globalThis as unknown as Record<string, unknown>).lab = lab;
