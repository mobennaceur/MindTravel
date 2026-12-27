/* La planche des signes, dessinée au démarrage : chiffres, bulles, ronds, étincelles. */
import type { Img } from './peintre.ts';
import { RES } from '../monde/batiments.ts';

type I = Omit<Img, 'p' | 'n'>;
const PRUNE = '#2b1240';
export async function signes() {
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const g = c.getContext('2d')!,
    o: Record<string, I> = {};
  let x = 2,
    y = 2,
    l = 0;
  /** Réserve une place et dessine dedans, l'origine au point d'appui. */
  const met = (
    nom: string,
    w: number,
    h: number,
    ax: number,
    ay: number,
    f: (g: CanvasRenderingContext2D) => void,
    e = 1,
  ) => {
    if (x + w + 2 > 2048) {
      x = 2;
      y += l + 4;
      l = 0;
    }
    o[nom] = { x, y, w, h, ax, ay, e };
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x + ax, y + ay);
    f(g);
    g.restore();
    x += w + 4;
    l = Math.max(l, h);
  };
  const halo = (r: number, c0: string, c1: string) => {
    const a = g.createRadialGradient(0, 0, 0, 0, 0, r);
    a.addColorStop(0, c0);
    a.addColorStop(1, c1);
    g.fillStyle = a;
    g.fillRect(-r, -r, r * 2, r * 2);
  };
  met('rond', 128, 128, 64, 64, () => halo(63, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'));
  met('bille', 96, 96, 48, 48, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(0, 0, 44, 0, 7);
    g.fill();
  });
  // une bouffée de poussière, à bords francs, comme un dessin
  met('fumee', 128, 128, 64, 64, () => {
    g.fillStyle = '#fff';
    for (const [a, b, r] of [
      [0, 6, 40],
      [-26, 10, 26],
      [28, 8, 28],
      [-8, -22, 28],
      [18, -18, 24],
    ] as const) {
      g.beginPath();
      g.arc(a, b, r, 0, 7);
      g.fill();
    }
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(120,70,60,.22)';
    g.beginPath();
    g.arc(8, 42, 52, 0, 7);
    g.fill();
  });
  met('ombre', 128, 86, 64, 43, () => {
    g.scale(1, 2 / 3);
    halo(62, 'rgba(40,16,52,.62)', 'rgba(40,16,52,0)');
  });
  const losange = (k: number) => {
    g.beginPath();
    g.moveTo(0, -48 * k);
    g.lineTo(72 * k, 0);
    g.lineTo(0, 48 * k);
    g.lineTo(-72 * k, 0);
    g.closePath();
  };
  met('case', 152, 104, 76, 52, () => {
    losange(0.93);
    g.fillStyle = 'rgba(255,255,255,.42)';
    g.fill();
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.strokeStyle = '#fff';
    g.stroke();
  });
  met('anneau', 160, 110, 80, 55, () => {
    g.scale(1, 2 / 3);
    g.lineWidth = 9;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.arc(0, 0, 70, 0, 7);
    g.stroke();
  });
  const etoile = (n: number, r: number, s: number) => {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / n) * Math.PI - Math.PI / 2,
        q = i % 2 ? s : r;
      g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    g.closePath();
  };
  met('eclat', 96, 96, 48, 48, () => {
    etoile(4, 45, 11);
    g.fillStyle = '#fff';
    g.fill();
  });
  met('goutte', 48, 64, 24, 40, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -36);
    g.bezierCurveTo(6, -20, 19, -10, 19, 4);
    g.arc(0, 4, 19, 0, Math.PI);
    g.bezierCurveTo(-19, -10, -6, -20, 0, -36);
    g.fill();
  });
  met('brin', 56, 20, 28, 10, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(0, 0, 26, 6, 0, 0, 7);
    g.fill();
  });
  met('bout', 48, 40, 24, 20, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(-20, 6);
    g.lineTo(-12, -14);
    g.lineTo(12, -16);
    g.lineTo(20, 2);
    g.lineTo(8, 16);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(60,20,50,.28)';
    g.fillRect(-24, 2, 48, 20);
  });
  met('petale', 44, 30, 22, 15, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(-20, 0);
    g.quadraticCurveTo(0, -20, 20, 0);
    g.quadraticCurveTo(0, 14, -20, 0);
    g.fill();
  });
  // jauge de chantier
  met('barre', 132, 28, 66, 14, () => {
    g.fillStyle = PRUNE;
    g.beginPath();
    g.roundRect(-65, -13, 130, 26, 13);
    g.fill();
    g.fillStyle = '#6b4a86';
    g.beginPath();
    g.roundRect(-59, -7, 118, 14, 7);
    g.fill();
  });
  met('jauge', 120, 16, 0, 8, () => {
    const a = g.createLinearGradient(0, -8, 0, 8);
    a.addColorStop(0, '#ffe98a');
    a.addColorStop(1, '#ffab1c');
    g.fillStyle = a;
    g.beginPath();
    g.roundRect(1, -7, 118, 14, 7);
    g.fill();
  });
  // chiffres
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const k of '0123456789+-') {
    met('c' + k, 62, 84, 31, 42, () => {
      g.font = '66px Titre';
      g.lineJoin = 'round';
      g.lineWidth = 15;
      g.strokeStyle = PRUNE;
      const s = k === '-' ? '−' : k;
      g.strokeText(s, 0, 5);
      g.fillStyle = '#fff6df';
      g.fillText(s, 0, 2);
    });
  }
  const charge = (u: string) =>
    new Promise<HTMLImageElement | null>((r) => {
      const i = new Image();
      i.onload = () => r(i);
      i.onerror = () => r(null);
      i.src = u;
    });
  // une bulle est une pastille d'émail avec sa pointe ; elle porte la ressource
  const bulle = (nom: string, im: HTMLImageElement | null, fond: [string, string], signe?: () => void) =>
    met(nom, 156, 180, 78, 174, () => {
      const corps = (r: number, d: number) => {
        g.beginPath();
        g.arc(0, -98, r, Math.PI * 0.62, Math.PI * 0.38);
        g.lineTo(0, -98 + r + d);
        g.closePath();
      };
      g.lineJoin = 'round';
      corps(72, 24);
      g.fillStyle = PRUNE;
      g.fill();
      corps(63, 16);
      const a = g.createLinearGradient(0, -160, 0, -30);
      a.addColorStop(0, fond[0]);
      a.addColorStop(1, fond[1]);
      g.fillStyle = a;
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.beginPath();
      g.ellipse(-20, -142, 26, 10, -0.45, 0, 7);
      g.fill();
      if (im) {
        const k = 96 / Math.max(im.width, im.height);
        g.drawImage(im, (-im.width * k) / 2, -98 - (im.height * k) / 2, im.width * k, im.height * k);
      }
      signe?.();
    });
  const CREME: [string, string] = ['#fffaf0', '#ffdf9f'],
    ROUGE: [string, string] = ['#ff9b86', '#e8423a'];
  for (const r of RES) {
    const im = await charge(`jeu/v/r_${r}.webp`);
    bulle('b_' + r, im, CREME);
    met('r_' + r, 100, 100, 50, 50, () => {
      if (!im) return;
      const k = 96 / Math.max(im.width, im.height);
      g.drawImage(im, (-im.width * k) / 2, (-im.height * k) / 2, im.width * k, im.height * k);
    });
  }
  const trait = (w: number, c2: string) => {
    g.lineWidth = w;
    g.strokeStyle = c2;
    g.lineCap = g.lineJoin = 'round';
  };
  bulle('b_eau', null, ['#a9ecff', '#2f9fe8'], () => {
    g.translate(0, -88);
    g.scale(1.25, 1.25);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -36);
    g.bezierCurveTo(6, -20, 19, -10, 19, 4);
    g.arc(0, 4, 19, 0, Math.PI);
    g.bezierCurveTo(-19, -10, -6, -20, 0, -36);
    g.fill();
  });
  bulle('b_bras', null, ROUGE, () => {
    // deux silhouettes : il manque des gens
    g.fillStyle = '#fff';
    for (const [a, k] of [
      [-20, 0.85],
      [17, 1],
    ] as const) {
      g.beginPath();
      g.arc(a, -116, 15 * k, 0, 7);
      g.fill();
      g.beginPath();
      g.roundRect(a - 20 * k, -98, 40 * k, 34, [18, 18, 6, 6]);
      g.fill();
    }
  });
  bulle('b_coeur', null, ['#ffc2d4', '#ff5f86'], () => {
    g.translate(-34, -132);
    g.scale(1.42, 1.42);
    g.fillStyle = '#fff';
    g.fill(
      new Path2D(
        'M24 42C10 32 4.500 25 4.500 17A10.500 10.500 0 0 1 24 11.500 10.500 10.500 0 0 1 43.500 17c0 8-5.500 15-19.500 25z',
      ),
    );
  });
  bulle('b_monte', null, ['#c9f58a', '#43b63c'], () => {
    g.fillStyle = '#fff';
    g.beginPath();
    for (const [a, b] of [
      [0, -142],
      [40, -100],
      [17, -100],
      [17, -60],
      [-17, -60],
      [-17, -100],
      [-40, -100],
    ] as const)
      g.lineTo(a, b);
    g.fill();
  });
  bulle('b_alerte', null, ROUGE, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(-9, -138, 18, 48, 9);
    g.fill();
    g.beginPath();
    g.arc(0, -72, 11, 0, 7);
    g.fill();
  });
  bulle('b_savoir', null, ['#fff0a8', '#ffb81c'], () => {
    g.translate(0, -98);
    trait(8, '#7a2f10');
    // un œil oudjat très simple
    g.beginPath();
    g.moveTo(-38, 0);
    g.quadraticCurveTo(0, -36, 38, 0);
    g.quadraticCurveTo(0, 26, -38, 0);
    g.stroke();
    g.fillStyle = '#7a2f10';
    g.beginPath();
    g.arc(0, -3, 12, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(-4, 14);
    g.lineTo(-12, 40);
    g.moveTo(8, 14);
    g.quadraticCurveTo(24, 40, 38, 28);
    g.stroke();
  });
  met('fleche', 96, 110, 48, 100, () => {
    trait(10, PRUNE);
    g.beginPath();
    g.moveTo(-34, -48);
    g.lineTo(0, -8);
    g.lineTo(34, -48);
    g.lineTo(16, -48);
    g.lineTo(16, -90);
    g.lineTo(-16, -90);
    g.lineTo(-16, -48);
    g.closePath();
    g.stroke();
    g.fillStyle = '#ffd23f';
    g.fill();
  });
  return { c, o };
}
