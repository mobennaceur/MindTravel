/* L'icône du jeu : un soleil, trois manières de bâtir, un même horizon. Peinte avec la main du jeu. */
import { ciel, degrade, grain, halo, ligne } from '../../src/art/peinture.ts';
import { pyramide, temple } from '../../src/art/paysages.ts';
import type { G } from '../../src/core/scene.ts';

/** Dessine l'icône dans un carré de côté t. z : agrandissement du sujet autour du centre. */
export function icone(g: G, t: number, z = 1) {
  g.save();
  g.scale(t / 512, t / 512);
  ciel(g, 512, 512, [0, '#122b3c'], [0.34, '#2f5a6b'], [0.52, '#d58c5c'], [0.66, '#f6cd8c'], [1, '#f6cd8c']);
  g.translate(256, 256);
  g.scale(z, z);
  g.translate(-256, -256);
  halo(g, 256, 262, 300, '#ffe2a0', 0.9);
  g.fillStyle = '#fff3d2';
  g.beginPath();
  g.arc(256, 250, 118, 0, 7);
  g.fill();
  const y = 356;
  pyramide(g, 128, y, 236, '#b9744f', '#6e4448');
  temple(g, 300, y + 2, 172, '#f3e3c5', '#7a5550', 5);
  // l'arche, à droite
  g.fillStyle = '#8f4d42';
  g.beginPath();
  g.moveTo(384, y);
  g.lineTo(384, 268);
  g.lineTo(540, 268);
  g.lineTo(540, y);
  g.lineTo(500, y);
  g.lineTo(500, 330);
  g.arc(462, 330, 38, 0, Math.PI, true);
  g.lineTo(424, y);
  g.closePath();
  g.fill();
  g.fillStyle = '#a9604d';
  g.fillRect(376, 256, 170, 15);
  g.fillStyle = degrade(g, y, 700, [0, '#c98a5e'], [0.12, '#2f6472'], [0.5, '#12303f'], [1, '#12303f']);
  g.fillRect(-300, y, 1120, 500);
  // le chemin de lumière sur l'eau
  g.fillStyle = 'rgba(255,240,200,.85)';
  for (let i = 0; i < 9; i++) {
    const w = 128 - i * 9 + (i % 2) * 22;
    ligne(
      g,
      [
        [256 - w / 2 + (i % 3) * 7, y + 12 + i * 16],
        [256 + w / 2 + (i % 2) * 9, y + 12 + i * 16],
        [256 + w / 2 - 6, y + 18 + i * 16],
        [256 - w / 2 + 8, y + 18 + i * 16],
      ],
      true,
    );
    g.fill();
  }
  g.restore();
  grain(g, t, t, 0.05);
}
Object.assign(globalThis, { icone });
