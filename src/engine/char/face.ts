/* Visages peints sur une petite toile : yeux ouverts ou fermés, bouche au repos ou qui parle (planche de 2 x 2). */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import type { Look } from './body.ts';

const shade = (hex: string, k: number, a = 1) => {
  const n = parseInt(hex.slice(1), 16),
    c = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgba(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)},${a})`;
};
const warm = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16),
    r = n >> 16,
    g = (n >> 8) & 255,
    b = n & 255;
  return `rgba(${Math.min(255, r * 1.02 + 18)},${g * 0.66},${b * 0.58},${a})`;
};

export function paintFace(L: Look, size = 256) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size * 2;
  const c = cv.getContext('2d')!;
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate((i % 2) * size, i > 1 ? size : 0);
    c.beginPath();
    c.rect(0, 0, size, size);
    c.clip();
    one(c, L, size, i % 2 === 1, i > 1);
    c.restore();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  t.flipY = false;
  return t;
}
function one(c: CanvasRenderingContext2D, L: Look, S: number, shut: boolean, open: boolean) {
  const f = L.sex === 'f',
    kid = L.age === 'enfant',
    old = L.age === 'ancien',
    hair = old ? '#8f8a84' : (L.hairColor ?? '#17110e'),
    X = (x: number) => (0.5 + x) * S,
    Y = (y: number) => y * S,
    dark = parseInt(L.skin.slice(1, 3), 16) < 120,
    lash = dark ? '#0b0706' : '#1d120d';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const soft = (x: number, y: number, rx: number, ry: number, col: string, to: string) => {
    c.save();
    c.translate(X(x), Y(y));
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx * S);
    g.addColorStop(0, col);
    g.addColorStop(1, to);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx * S, 0, 7);
    c.fill();
    c.restore();
  };
  for (const s of [-1, 1]) soft(s * 0.255, 0.575, 0.15, 0.1, warm(L.skin, kid || f ? 0.42 : 0.28), warm(L.skin, 0));
  soft(0, 0.61, 0.07, 0.05, warm(L.skin, 0.3), warm(L.skin, 0));
  for (const s of [-1, 1]) soft(s * 0.178, 0.425, 0.13, 0.075, shade(L.skin, -0.42, 0.42), shade(L.skin, -0.42, 0));
  for (const s of [-1, 1]) {
    c.fillStyle = shade(L.skin, -0.55, 0.75);
    c.beginPath();
    c.ellipse(X(s * 0.034), Y(0.612), 0.016 * S, 0.009 * S, s * 0.4, 0, 7);
    c.fill();
  }
  const big = kid ? 1.16 : f ? 1.07 : 1,
    ew = 0.104 * big,
    eh = (shut ? 0.008 : 0.05) * big,
    ey = 0.438;
  for (const s of [-1, 1]) {
    const ex = s * 0.18,
      inn = ex - s * ew,
      out = ex + s * ew,
      eye = () => {
        c.beginPath();
        c.moveTo(X(inn), Y(ey + 0.014));
        c.quadraticCurveTo(X(ex - s * 0.03), Y(ey - eh * 1.42), X(out), Y(ey - 0.006));
        c.quadraticCurveTo(X(ex + s * 0.02), Y(ey + eh * 1.12 + 0.006), X(inn), Y(ey + 0.014));
      };
    if (!shut) {
      c.save();
      eye();
      c.fillStyle = '#f6f0e6';
      c.fill();
      c.clip();
      const ir = 0.052 * big;
      c.fillStyle = shade(L.eyes ?? '#4a2b17', -0.35);
      c.beginPath();
      c.arc(X(ex), Y(ey - 0.002), ir * S, 0, 7);
      c.fill();
      c.fillStyle = L.eyes ?? '#4a2b17';
      c.beginPath();
      c.arc(X(ex), Y(ey + 0.004), ir * 0.82 * S, 0, 7);
      c.fill();
      c.fillStyle = shade(L.eyes ?? '#4a2b17', 0.28, 0.8);
      c.beginPath();
      c.arc(X(ex), Y(ey + 0.02), ir * 0.5 * S, 0, 7);
      c.fill();
      c.fillStyle = '#0c0807';
      c.beginPath();
      c.arc(X(ex), Y(ey), ir * 0.46 * S, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(20,10,5,.30)';
      c.fillRect(X(-0.5), Y(ey - 0.08), S, 0.045 * S);
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(X(ex + 0.02), Y(ey - 0.022), 0.0125 * S, 0, 7);
      c.fill();
      c.restore();
      c.strokeStyle = lash;
      c.lineWidth = (f ? 0.021 : 0.0165) * S;
      c.beginPath();
      c.moveTo(X(inn), Y(ey + 0.014));
      c.quadraticCurveTo(X(ex - s * 0.03), Y(ey - eh * 1.42), X(out), Y(ey - 0.006));
      if (f) c.lineTo(X(out + s * 0.022), Y(ey - 0.022));
      c.stroke();
      c.strokeStyle = shade(L.skin, -0.6, 0.5);
      c.lineWidth = 0.007 * S;
      c.beginPath();
      c.moveTo(X(out), Y(ey - 0.004));
      c.quadraticCurveTo(X(ex + s * 0.02), Y(ey + eh * 1.12 + 0.006), X(inn), Y(ey + 0.014));
      c.stroke();
      c.strokeStyle = shade(L.skin, -0.45, 0.55);
      c.lineWidth = 0.007 * S;
      c.beginPath();
      c.moveTo(X(inn + s * 0.02), Y(ey - 0.034));
      c.quadraticCurveTo(X(ex - s * 0.02), Y(ey - eh * 1.42 - 0.03), X(out), Y(ey - 0.034));
      c.stroke();
    } else {
      c.strokeStyle = lash;
      c.lineWidth = 0.017 * S;
      c.beginPath();
      c.moveTo(X(inn), Y(ey + 0.004));
      c.quadraticCurveTo(X(ex), Y(ey + 0.036), X(out), Y(ey));
      c.stroke();
    }
    if (L.kohl) {
      c.strokeStyle = `rgba(18,14,16,${0.92 * L.kohl})`;
      c.lineWidth = 0.019 * S;
      c.beginPath();
      c.moveTo(X(inn - s * 0.012), Y(ey + 0.017));
      if (!shut) c.quadraticCurveTo(X(ex + s * 0.01), Y(ey + eh * 1.2 + 0.014), X(out + s * 0.002), Y(ey + 0.002));
      else c.quadraticCurveTo(X(ex), Y(ey + 0.045), X(out), Y(ey + 0.002));
      c.lineTo(X(out + s * 0.072), Y(ey - 0.006));
      c.stroke();
    }
    c.strokeStyle = L.kohl && f ? '#17110e' : shade(hair, dark ? -0.2 : 0.02, 0.92);
    c.lineWidth = (f || kid ? 0.02 : 0.03) * S;
    const by = 0.338 - (kid ? 0.012 : 0),
      br = open ? -0.012 : 0;
    c.beginPath();
    c.moveTo(X(s * 0.086), Y(by + 0.012 + br));
    c.quadraticCurveTo(X(s * 0.18), Y(by - 0.036 + br), X(s * 0.292), Y(by + 0.018 + br));
    c.stroke();
  }
  const my = 0.732,
    mw = f || kid ? 0.082 : 0.094,
    lip = warm(L.skin, 1);
  if (open) {
    c.fillStyle = '#4a1712';
    c.beginPath();
    c.moveTo(X(-mw * 0.86), Y(my - 0.004));
    c.quadraticCurveTo(X(0), Y(my - 0.026), X(mw * 0.86), Y(my - 0.004));
    c.quadraticCurveTo(X(0), Y(my + 0.072), X(-mw * 0.86), Y(my - 0.004));
    c.fill();
    c.fillStyle = '#f0e6da';
    c.beginPath();
    c.moveTo(X(-mw * 0.6), Y(my - 0.01));
    c.quadraticCurveTo(X(0), Y(my - 0.02), X(mw * 0.6), Y(my - 0.01));
    c.quadraticCurveTo(X(0), Y(my + 0.012), X(-mw * 0.6), Y(my - 0.01));
    c.fill();
    c.strokeStyle = lip;
    c.lineWidth = 0.02 * S;
    c.beginPath();
    c.moveTo(X(-mw * 0.6), Y(my + 0.04));
    c.quadraticCurveTo(X(0), Y(my + 0.062), X(mw * 0.6), Y(my + 0.04));
    c.stroke();
  } else {
    c.fillStyle = lip;
    c.beginPath();
    c.moveTo(X(-mw), Y(my));
    c.quadraticCurveTo(X(-0.03), Y(my - 0.03), X(0), Y(my - 0.018));
    c.quadraticCurveTo(X(0.03), Y(my - 0.03), X(mw), Y(my));
    c.quadraticCurveTo(X(0), Y(my + 0.052), X(-mw), Y(my));
    c.fill();
    c.strokeStyle = shade(L.skin, -0.66, 0.9);
    c.lineWidth = 0.0095 * S;
    c.beginPath();
    c.moveTo(X(-mw - 0.008), Y(my - 0.004));
    c.quadraticCurveTo(X(0), Y(my + 0.013), X(mw + 0.008), Y(my - 0.004));
    c.stroke();
  }
  soft(0, 0.795, 0.06, 0.02, shade(L.skin, -0.4, 0.3), shade(L.skin, -0.4, 0));
  if (old) {
    c.strokeStyle = shade(L.skin, -0.42, 0.5);
    c.lineWidth = 0.008 * S;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(X(s * 0.075), Y(0.6));
      c.quadraticCurveTo(X(s * 0.14), Y(0.66), X(s * 0.135), Y(0.735));
      c.stroke();
      c.beginPath();
      c.moveTo(X(s * 0.1), Y(0.51));
      c.quadraticCurveTo(X(s * 0.18), Y(0.54), X(s * 0.26), Y(0.505));
      c.stroke();
    }
    for (const y of [0.225, 0.262]) {
      c.beginPath();
      c.moveTo(X(-0.16), Y(y));
      c.quadraticCurveTo(X(0), Y(y - 0.016), X(0.16), Y(y));
      c.stroke();
    }
  }
}
