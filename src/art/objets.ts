/* Les objets du musée, dessinés dans un carré de 100 × 100. Ils servent aussi de repères sur l'atlas et sur les pages des mondes. */
import type { G } from '../core/scene.ts';
import { TAU } from '../core/math.ts';
import { boite, colosse, halo, ligne, mix, passant, texte } from './peinture.ts';

const OBJETS: Record<string, (g: G) => void> = {
  traineau(g) {
    g.fillStyle = '#d9ab6b';
    g.beginPath();
    g.ellipse(50, 85, 44, 7, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#5a3720';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(14, 80);
    g.lineTo(76, 80);
    g.quadraticCurveTo(88, 80, 90, 69);
    g.stroke();
    colosse(g, 22, 77, 0.45);
  },
  cartouche(g) {
    g.fillStyle = '#263049';
    boite(g, 27, 5, 46, 84, 23);
    g.fill();
    g.strokeStyle = '#ffd58c';
    g.lineWidth = 4.5;
    g.stroke();
    ligne(g, [
      [28, 94],
      [72, 94],
    ]);
    g.stroke();
    ['𓊪', '𓏏', '𓃭', '𓇌'].forEach((s, i) => texte(g, s, 50, 21 + i * 18, 17, '#ffe3ab', { f: 'h' }));
  },
  canaux(g) {
    g.save();
    boite(g, 6, 12, 88, 78, 14);
    g.clip();
    g.fillStyle = '#5b4136';
    g.fillRect(0, 0, 100, 100);
    g.fillStyle = '#3f8d93';
    g.fillRect(0, 10, 100, 18);
    g.strokeStyle = '#3f8d93';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(50, 24);
    g.bezierCurveTo(46, 44, 30, 40, 27, 62);
    g.moveTo(48, 36);
    g.bezierCurveTo(58, 46, 70, 44, 73, 62);
    g.stroke();
    for (const x of [12, 58])
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 6; i++) {
          g.strokeStyle = (i + j) % 3 ? '#a9b854' : '#d8bb5a';
          g.lineWidth = 2.6;
          ligne(g, [
            [x + i * 6, 68 + j * 7],
            [x + i * 6 + 1, 61 + j * 7],
          ]);
          g.stroke();
        }
    g.restore();
  },
  eratosthene(g) {
    halo(g, 82, 18, 18, '#ffdf96', 0.9);
    g.fillStyle = '#ffe9b0';
    g.beginPath();
    g.arc(82, 18, 8, 0, 7);
    g.fill();
    const c = g.createRadialGradient(64, 40, 4, 48, 54, 40);
    c.addColorStop(0, '#6fb0d0');
    c.addColorStop(1, '#1b4a72');
    g.fillStyle = c;
    g.beginPath();
    g.arc(48, 54, 38, 0, 7);
    g.fill();
    g.fillStyle = '#f0c273';
    g.beginPath();
    g.moveTo(48, 54);
    g.arc(48, 54, 42, -1.25, -0.72);
    g.closePath();
    g.fill();
    g.strokeStyle = '#f4ecdd';
    g.lineWidth = 3.4;
    g.lineCap = 'round';
    ligne(g, [
      [48 + Math.cos(-1.25) * 38, 54 + Math.sin(-1.25) * 38],
      [48 + Math.cos(-1.25) * 54, 54 + Math.sin(-1.25) * 54],
    ]);
    g.stroke();
  },
  caverne(g) {
    g.fillStyle = '#5a3320';
    g.beginPath();
    g.moveTo(4, 92);
    g.bezierCurveTo(0, 30, 24, 6, 52, 7);
    g.bezierCurveTo(84, 8, 100, 40, 96, 92);
    g.closePath();
    g.fill();
    halo(g, 50, 50, 46, '#ffb060', 0.85);
    g.save();
    g.translate(29, 18);
    g.scale(42, 42);
    g.fillStyle = '#1d0f0c';
    g.fill(
      new Path2D(
        'M.62 .44 C.6 .22 .46 .06 .22 -.02 C.24 .16 .3 .36 .44 .56 Z M.98 .3 C.8 .16 .68 .34 .52 .42 C.36 .52 .2 .7 0 .82 C.2 .9 .5 .8 .74 .58 C.8 .44 .84 .34 .98 .3 Z',
      ),
    );
    g.restore();
    g.fillStyle = '#2a1712';
    g.fillRect(6, 74, 88, 18);
    passant(g, 30, 78, 22, { c: '#150b0b', robe: '#150b0b' });
    passant(g, 70, 78, 24, { c: '#150b0b', robe: '#150b0b' });
  },
  anticythere(g) {
    const roue = (x: number, y: number, r: number, n: number, c: string, a = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const p = (i / n) * TAU;
        g.lineTo(Math.cos(p) * (r - 2.2), Math.sin(p) * (r - 2.2));
        g.lineTo(Math.cos(p + Math.PI / n) * (r + 2), Math.sin(p + Math.PI / n) * (r + 2));
      }
      g.closePath();
      if (r > 20)
        for (let i = 0; i < 4; i++) {
          const p = (i / 4) * TAU + 0.2,
            q = ((i + 1) / 4) * TAU - 0.2;
          g.moveTo(Math.cos(p) * (r - 7), Math.sin(p) * (r - 7));
          g.arc(0, 0, r - 7, p, q);
          g.arc(0, 0, 8, q - 0.15, p + 0.15, true);
          g.closePath();
        }
      const l = g.createLinearGradient(-r, -r, r, r);
      l.addColorStop(0, mix(c, '#fff3c9', 0.6));
      l.addColorStop(1, mix(c, '#2a1a12', 0.45));
      g.fillStyle = l;
      g.fill('evenodd');
      g.fillStyle = '#3a2618';
      g.beginPath();
      g.arc(0, 0, 3, 0, 7);
      g.fill();
      g.restore();
    };
    roue(40, 57, 35, 34, '#a97838');
    roue(76, 27, 14, 14, '#cf9a4c', 0.2);
    roue(40, 57, 16, 16, '#e4b868', 0.1);
  },
  aqueduc(g) {
    const c = '#e0c096';
    g.fillStyle = '#58b7bc';
    g.fillRect(3, 21, 94, 4);
    g.fillStyle = c;
    g.beginPath();
    g.rect(3, 25, 94, 65);
    for (let i = 0; i < 5; i++) {
      const x = 12.4 + i * 18.8;
      g.moveTo(x - 6, 46);
      g.arc(x, 39, 6, Math.PI, 0);
      g.lineTo(x + 6, 46);
      g.closePath();
    }
    for (let i = 0; i < 3; i++) {
      const x = 18.7 + i * 31.3;
      g.moveTo(x - 11, 91);
      g.arc(x, 65, 11, Math.PI, 0);
      g.lineTo(x + 11, 91);
      g.closePath();
    }
    g.fill('evenodd');
    g.fillStyle = '#a87f5f';
    g.fillRect(3, 48, 94, 2.4);
    g.fillRect(3, 25, 94, 2.4);
  },
  voute(g) {
    for (let i = 0; i < 7; i++) {
      const p = Math.PI / 7,
        a = Math.PI + i * p + 0.012,
        b = a + p - 0.024;
      g.beginPath();
      g.arc(50, 70, 44, a, b);
      g.arc(50, 70, 25, b, a, true);
      g.closePath();
      g.fillStyle = i === 3 ? '#e9ad6b' : i % 2 ? '#dcc198' : '#ead5b0';
      g.fill();
      g.strokeStyle = '#7b5240';
      g.lineWidth = 1.6;
      g.stroke();
    }
    g.fillStyle = '#c9aa84';
    for (const x of [6, 75]) {
      g.fillRect(x, 71, 19, 19);
      g.strokeRect(x, 71, 19, 19);
    }
  },
  fontaines(g) {
    g.fillStyle = '#c9aa84';
    boite(g, 12, 58, 76, 32, 5);
    g.fill();
    g.fillStyle = '#4fb3bd';
    g.beginPath();
    g.ellipse(50, 60, 33, 7, 0, 0, 7);
    g.fill();
    g.fillStyle = '#e8d6b6';
    boite(g, 36, 14, 28, 45, 5);
    g.fill();
    g.fillStyle = '#a87f5f';
    g.beginPath();
    g.arc(50, 32, 9, 0, 7);
    g.fill();
    g.fillStyle = '#5b3a30';
    for (const x of [46.5, 53.5]) {
      g.beginPath();
      g.arc(x, 30, 1.4, 0, 7);
      g.fill();
    }
    g.strokeStyle = '#a9e8e6';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(50, 37);
    g.quadraticCurveTo(50, 48, 50, 59);
    g.stroke();
  },
};
export function objet(g: G, id: string, x: number, y: number, t: number, ombre = false) {
  const f = OBJETS[id];
  if (!f) return;
  g.save();
  g.translate(x - t / 2, y - t / 2);
  g.scale(t / 100, t / 100);
  if (ombre) {
    // silhouette d'un objet pas encore découvert
    const c = document.createElement('canvas'),
      k = Math.max(1, Math.ceil((t / 100) * 2));
    c.width = c.height = 100 * k;
    const q = c.getContext('2d')!;
    q.scale(k, k);
    f(q);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = '#3b5263';
    q.fillRect(0, 0, 100, 100);
    g.globalAlpha *= 0.75;
    g.drawImage(c, 0, 0, 100, 100);
  } else f(g);
  g.restore();
}
