/* Grèce, géométrie : mesurer la Terre avec un puits, un bâton et une ombre.
   Quatre gestes : faire tourner la Terre jusqu'à midi à Syène, donner à la Terre la bonne taille, reporter l'angle autour du cercle,
   puis chercher la longueur du stade, que personne ne connaît avec certitude. */
import { consigne, Experience, type G, type Pt } from '../../core/scene.ts';
import { RAD, TAU, clamp, damp, rng, smooth, wrapPi } from '../../core/math.ts';
import { C, ciel, degrade, etoiles, fond, grain, halo, ligne, passant, rgba, texte } from '../../art/peinture.ts';
import { globe, mappemonde, rondeur } from '../../art/globe.ts';
import { tx } from '../../game/i18n.ts';
import { note, son } from '../../sound/audio.ts';

/** Milliers séparés par une espace fine, que la police sait dessiner. */
const mille = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const A = 7.2 * RAD,
  ARC = 230,
  /** Au solstice de juin, l'axe de la Terre penche de 23,4° vers le Soleil ; Syène est à 24° de latitude nord. */ OBL =
    23.44 * RAD,
  LAT = 24.1 * RAD,
  LON = 32.9,
  GX = -34,
  GY = -74,
  GR = 128,
  /** Longueur du stade, en mètres, qui redonne la vraie Terre : 40 000 km pour 250 000 stades. */ JUSTE = 160,
  /** Unités par mètre sur la piste, et son départ. */ PX = 1.3,
  X0 = -152,
  YP = 206;
export class Eratosthene extends Experience {
  de = 4;
  /** Manche 1 : heure à Syène, en angle ; 0 à midi, négatif le matin. */ rot = -2;
  /** Manche 2 : rayon de la Terre, l'arc entre les deux villes gardant sa longueur. */ r = 520;
  /** Manche 3 : parts reportées. */ parts = 0;
  /** Manche 4 : longueur supposée du stade. */ stade = 208;
  private tenu = 0;
  private prev: Pt | null = null;
  private av = 0;
  private cran = 0;
  manche_(n: number) {
    this.tenu = 0;
    if (n === 0) this.rot = -2;
    if (n === 1) this.r = 720;
    if (n === 2) {
      this.parts = 1;
      this.av = 0;
    }
    if (n === 3) this.stade = 208;
    consigne.value = `terre_${n + 1}`;
  }
  /** Angle au centre donné par la courbure choisie. */
  angle() {
    return ARC / this.r;
  }
  override down(p: Pt) {
    this.prev = p;
  }
  override move(p: Pt) {
    const a = this.prev!;
    this.prev = p;
    if (this.manche === 0) this.rot = wrapPi(this.rot + (p.x - a.x) / 100);
    else if (this.manche === 1) this.r = clamp(this.r * Math.exp((p.y - a.y) * 0.0052), 520, 4200);
    else if (this.manche === 3) this.stade = clamp(this.stade + (p.x - a.x) / PX, 130, 212);
    else {
      const c = { x: 0, y: 0 };
      if (Math.hypot(p.x, p.y) < 28) return;
      this.av += Math.abs(wrapPi(Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(a.y - c.y, a.x - c.x)));
      const n = Math.min(50, 1 + Math.floor(this.av / A));
      if (n > this.parts) {
        this.parts = n;
        son('tic');
        if (n % 5 === 0) note([60 + n / 5], 0.25);
      }
    }
    const k = Math.floor(
      (this.manche === 0 ? this.rot * 14 : this.manche === 3 ? this.stade / 4 : Math.log(this.r) * 12) || 0,
    );
    if (this.manche !== 2 && k !== this.cran) son('cran');
    this.cran = k;
  }
  override update(dt: number) {
    if (this.pause) {
      if (this.manche === 0) this.rot = damp(this.rot, 0, 6, dt);
      if (this.manche === 1) this.r = damp(this.r, ARC / A, 6, dt);
      if (this.manche === 3) this.stade = damp(this.stade, JUSTE, 6, dt);
      return;
    }
    const juste =
      this.manche === 0
        ? Math.abs(this.rot) < 0.045
        : this.manche === 1
          ? Math.abs(this.angle() - A) < 0.35 * RAD
          : this.manche === 2
            ? this.parts >= 50
            : Math.abs(this.stade - JUSTE) < (this.touching ? 3 : 5);
    this.tenu = juste ? this.tenu + dt : 0;
    if (this.tenu > (this.manche === 2 ? 0.2 : this.touching ? 0.55 : 0.2)) {
      note([64, 67, 71, 76], 0.5);
      void this.gagne(this.manche === 2 ? 2.4 : 1.7);
    }
  }
  override montre() {
    if (this.manche === 0) {
      const d = clamp(-this.rot * 100, -300, 300);
      return {
        path: [
          { x: -d / 2, y: GY + 20 },
          { x: d / 2, y: GY + 20 },
        ],
        s: 1.8,
      };
    }
    if (this.manche === 1) {
      // la distance exacte qui donne la bonne courbure
      const d = clamp(Math.log(ARC / A / this.r) / 0.0052, -190, 190);
      return {
        path: [
          { x: 0, y: 20 - d / 2 },
          { x: 0, y: 20 + d / 2 },
        ],
        s: 1.2,
      };
    }
    if (this.manche === 3)
      return {
        path: [
          { x: X0 + this.stade * PX, y: YP },
          { x: X0 + JUSTE * PX, y: YP },
        ],
        s: 1.3,
      };
    const p: Pt[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI / 2 + this.parts * A + (i / 24) * TAU * 0.8;
      p.push({ x: Math.cos(a) * 118, y: Math.sin(a) * 118 });
    }
    return { path: p, s: 2.6 };
  }
  private rayons(g: G, y0: number, y1: number, dir: 'g' | 'b', x0: number, x1: number) {
    g.strokeStyle = 'rgba(255,224,150,.34)';
    g.lineWidth = 1.6;
    if (dir === 'g')
      for (let y = y0; y <= y1; y += 24) {
        g.beginPath();
        g.moveTo(x1, y);
        g.lineTo(x0, y);
        g.stroke();
      }
    else
      for (let x = x0; x <= x1; x += 27) {
        g.beginPath();
        g.moveTo(x, y0);
        g.lineTo(x, y1);
        g.stroke();
      }
  }
  /** De profil, Syène est au bord du disque : c'est là que le Soleil de midi la touche. De face, on voit l'Égypte et la Grèce. */
  private globe(g: G, r: number, rot: number, vue: 'profil' | 'face' = 'profil') {
    g.save();
    g.rotate(vue === 'profil' ? rot + 24 * RAD : rot);
    if (vue === 'profil') globe(g, r, 0, -57);
    else globe(g, r, 27, 27);
    g.restore();
    // la nuit, toujours à l'opposé du Soleil
    const o = g.createLinearGradient(-r, 0, r * 0.35, 0);
    o.addColorStop(0, 'rgba(6,14,34,.82)');
    o.addColorStop(0.62, 'rgba(6,14,34,.4)');
    o.addColorStop(1, 'rgba(6,14,34,0)');
    g.fillStyle = o;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
  }
  draw(g: G) {
    const { w, h } = this;
    fond(g, 'terre', w, h, (q) => {
      ciel(q, w, h, [0, '#0b1730'], [0.55, '#173456'], [1, '#0c1c38']);
      grain(q, w, h, 0.09);
    });
    etoiles(g, w, h, 90, 31, this.t);
    this.inBox(g, () => {
      if (this.manche === 0) this.m1(g);
      else if (this.manche === 1) this.m2(g);
      else if (this.manche === 2) this.m3(g);
      else this.m4(g);
    });
  }
  /** Syène sur le globe (z positif : du côté visible) et `soleil`, le sinus de la hauteur du Soleil sur place. */
  private syene(h = this.rot) {
    const c = Math.cos(LAT) * Math.cos(h),
      n = Math.sin(LAT),
      soleil = n * Math.sin(OBL) + c * Math.cos(OBL);
    return {
      x: GX + GR * soleil,
      y: GY - GR * (n * Math.cos(OBL) - c * Math.sin(OBL)),
      z: -Math.cos(LAT) * Math.sin(h),
      soleil,
    };
  }
  /** La Terre tourne sur son axe ; dans la loupe, le puits de Syène reçoit le Soleil de l'heure qu'il y est. */
  private m1(g: G) {
    const W = this.w / this.s / 2,
      p = this.syene();
    halo(g, W + 24, GY, 230, '#ffdf96', 0.95);
    this.rayons(g, GY - 120, GY + 120, 'g', GX, W + 20);
    g.save();
    g.translate(GX, GY);
    g.save();
    g.rotate(OBL);
    g.strokeStyle = rgba(C.papier, 0.6);
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    ligne(g, [
      [0, -GR - 20],
      [0, GR + 20],
    ]);
    g.stroke();
    mappemonde().dessine(g, GR, LON - this.rot / RAD - 90);
    g.restore();
    rondeur(g, GR);
    // la nuit, du côté opposé au Soleil
    const o = g.createLinearGradient(-GR * 0.2, 0, GR * 0.2, 0);
    o.addColorStop(0, 'rgba(6,14,34,.78)');
    o.addColorStop(1, 'rgba(6,14,34,0)');
    g.fillStyle = o;
    g.beginPath();
    g.arc(0, 0, GR + 0.6, 0, 7);
    g.fill();
    g.restore();
    // le chemin de Syène, de la nuit à midi
    g.strokeStyle = rgba(C.papier, 0.5);
    g.lineWidth = 1.6;
    g.setLineDash([2, 6]);
    g.beginPath();
    for (let h = -Math.PI; h <= 0.001; h += Math.PI / 40) {
      const q = this.syene(h);
      g.lineTo(q.x, q.y);
    }
    g.stroke();
    g.setLineDash([]);
    const vue = smooth(-0.2, -0.02, p.z);
    this.puits(g, p, vue);
    g.save();
    g.globalAlpha *= vue;
    halo(g, p.x, p.y, 20, '#ffe7a3', 0.8);
    g.fillStyle = C.papier;
    g.strokeStyle = '#7b4a35';
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(p.x, p.y, 6, 0, 7);
    g.fill();
    g.stroke();
    g.restore();
  }
  private puits(g: G, p: { x: number; y: number; soleil: number }, vue: number) {
    const lx = -22,
      ly = 180,
      lr = 90,
      sol = ly - 16,
      L = 36,
      P = 82,
      jour = smooth(-0.1, 0.4, p.soleil),
      aube = smooth(-0.16, 0.06, p.soleil) * smooth(0.6, 0.12, p.soleil),
      /** Côté du Soleil : à droite le matin, à gauche l'après-midi. */ cote = this.rot <= 0 ? 1 : -1,
      pente = Math.tan(Math.acos(clamp(p.soleil, 0.02, 1))),
      /** Part du fond qui reçoit la lumière. */ fond = p.soleil > 0.02 ? clamp(1 - (P * pente) / L) : 0;
    // de la ville à la loupe
    const d = Math.hypot(p.x - lx, p.y - ly);
    g.strokeStyle = rgba(C.or, 0.25 + 0.5 * vue);
    g.lineWidth = 1.8;
    ligne(g, [
      [p.x, p.y],
      [lx + ((p.x - lx) / d) * lr, ly + ((p.y - ly) / d) * lr],
    ]);
    g.stroke();
    g.save();
    g.beginPath();
    g.arc(lx, ly, lr, 0, 7);
    g.clip();
    const haut = ly - lr;
    g.fillStyle = degrade(g, haut, sol, [0, '#081226'], [1, '#1b2f55']);
    g.fillRect(lx - lr, haut, lr * 2, lr);
    if (jour < 0.6) {
      const r = rng(9);
      g.fillStyle = rgba('#fff3d2', 0.8 * (1 - jour / 0.6));
      for (let i = 0; i < 16; i++) g.fillRect(lx - lr + r() * lr * 2, haut + r() * 62, 1.8, 1.8);
    }
    g.globalAlpha = jour;
    g.fillStyle = degrade(g, haut, sol, [0, '#3f86ad'], [1, '#c6e2dd']);
    g.fillRect(lx - lr, haut, lr * 2, lr);
    g.globalAlpha = aube;
    g.fillStyle = degrade(g, haut, sol, [0, 'rgba(214,120,84,0)'], [1, 'rgba(240,164,96,.95)']);
    g.fillRect(lx - lr, haut, lr * 2, lr);
    g.globalAlpha = 1;
    // les rayons, tous parallèles
    if (p.soleil > 0.03) {
      g.strokeStyle = rgba('#fff0bf', 0.55 * jour);
      g.lineWidth = 1.5;
      for (let i = -12; i <= 12; i++) {
        const x = lx + i * 18;
        ligne(g, [
          [x + cote * pente * 90, sol - 90],
          [x, sol],
        ]);
        g.stroke();
      }
    }
    // le sol, coupé pour montrer le puits
    g.fillStyle = degrade(g, sol, ly + lr, [0, '#d8b06c'], [0.18, '#a87a4b'], [1, '#5d4038']);
    g.fillRect(lx - lr, sol, lr * 2, lr * 2);
    g.fillStyle = '#efe2c6';
    for (const e of [-1, 1]) {
      g.fillRect(lx + e * (L / 2 + 3) - 3, sol - 9, 6, P + 11);
    }
    g.fillStyle = '#141a2c';
    g.fillRect(lx - L / 2, sol, L, P);
    // la lumière descend le long du mur opposé, puis atteint l'eau
    if (p.soleil > 0.03) {
      const u = L / 2;
      g.fillStyle = rgba('#ffe7a3', 0.25 + 0.65 * jour);
      g.beginPath();
      g.moveTo(lx - cote * u, sol - 9);
      g.lineTo(lx + cote * u, sol - 9);
      if (P * pente < L) {
        g.lineTo(lx + cote * (u - P * pente), sol + P);
        g.lineTo(lx - cote * u, sol + P);
      } else g.lineTo(lx - cote * u, sol + L / pente);
      g.fill();
    }
    g.fillStyle = '#1f5468';
    g.fillRect(lx - L / 2, sol + P - 11, L, 11);
    if (fond > 0) {
      g.fillStyle = '#fff6d8';
      const l = L * fond;
      g.fillRect(cote > 0 ? lx - L / 2 : lx + L / 2 - l, sol + P - 11, l, 11);
      halo(g, lx, sol + P - 6, 60, '#ffe7a3', smooth(0.35, 1, fond) * 0.95);
    }
    // quelqu'un attend, et son ombre raccourcit
    const hx = lx + 50,
      om = clamp(30 * pente, 0, 160);
    if (p.soleil > 0.03) {
      g.strokeStyle = rgba('#3a2430', 0.5 * jour);
      g.lineWidth = 4;
      g.lineCap = 'butt';
      ligne(g, [
        [hx, sol + 1],
        [hx - cote * om, sol + 1],
      ]);
      g.stroke();
    }
    passant(g, hx, sol, 34, { sens: -1, c: '#5b3524' });
    g.restore();
    g.strokeStyle = C.or;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(lx, ly, lr, 0, 7);
    g.stroke();
    const h = Math.round(12 + (this.rot / Math.PI) * 12) % 24,
      heure =
        h === 12 && Math.abs(this.rot) < 0.06
          ? tx({ fr: 'midi', en: 'noon' })
          : tx({ fr: `${h} h`, en: `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}` });
    texte(g, tx({ fr: 'Syène', en: 'Syene' }), 130, ly - 20, 18, C.papier);
    texte(g, heure, 130, ly + 10, 30, C.papier);
  }
  private m2(g: G) {
    const W = this.w / this.s / 2 + 5,
      a = this.angle(),
      R = this.r,
      y0 = 60,
      cy = y0 + R,
      sx = 112;
    // le Soleil est si loin que ses rayons arrivent parallèles
    halo(g, sx, -470, 320, '#ffdf96', 0.7);
    this.rayons(g, -330, cy - Math.sqrt(Math.max(0, R * R - W * W)), 'b', sx - 27 * 12, sx + 27 * 4);
    g.save();
    g.beginPath();
    g.arc(sx, cy, R, 0, 7);
    g.fillStyle = degrade(g, y0, y0 + 300, [0, '#d8b674'], [0.14, '#b98a55'], [0.5, '#6a4a3f'], [1, '#2c2a38']);
    g.fill();
    g.clip();
    g.strokeStyle = 'rgba(40,24,24,.18)';
    g.lineWidth = 3;
    for (let k = 1; k < 7; k++) {
      g.beginPath();
      g.arc(sx, cy, R - k * 38, 0, 7);
      g.stroke();
    }
    g.restore();
    // le puits de Syène : la lumière touche le fond
    g.fillStyle = '#ffe9ae';
    g.fillRect(sx - 9, y0 - 2, 18, 92);
    halo(g, sx, y0 + 88, 44, '#ffe9ae', 0.8);
    g.fillStyle = '#efe2c6';
    g.fillRect(sx - 14, y0 - 11, 5, 102);
    g.fillRect(sx + 9, y0 - 11, 5, 102);
    // Alexandrie : un bâton planté droit vers le ciel de là-bas
    const ax = sx - Math.sin(a) * R,
      ay = cy - Math.cos(a) * R;
    g.save();
    g.translate(ax, ay);
    g.rotate(-a);
    const H = 150,
      om = Math.tan(a) * H,
      vrai = Math.tan(A) * H;
    // ombre mesurée, tracée au sol
    g.fillStyle = 'rgba(16,18,36,.78)';
    g.beginPath();
    g.moveTo(0, -1);
    g.lineTo(-om, 1 + (om * om) / (2 * R));
    g.lineTo(-om, 7 + (om * om) / (2 * R));
    g.lineTo(0, 6);
    g.fill();
    g.strokeStyle = '#f4ecdd';
    g.lineCap = 'round';
    g.lineWidth = 6;
    ligne(g, [
      [0, 0],
      [0, -H],
    ]);
    g.stroke();
    // celui qui mesure, tourné vers l'ombre
    passant(g, 40, 2, 48, { sens: -1, c: '#7b4d33', robe: '#efe4cd', bras: [24, -60], barbe: '#4a3a30' });
    // le rayon qui frôle la pointe
    g.strokeStyle = 'rgba(255,214,122,.95)';
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    ligne(g, [
      [0, -H],
      [-om, 2],
    ]);
    g.stroke();
    g.setLineDash([]);
    g.restore();
    texte(g, tx({ fr: 'Alexandrie', en: 'Alexandria' }), clamp(ax, -140, 60), ay - H - 22, 17, C.papier);
    texte(g, tx({ fr: 'Syène', en: 'Syene' }), sx + 4, y0 - 30, 17, C.papier);
    // la loupe : l'ombre au sol et la marque relevée sur place
    const lx = -104,
      ly = 214,
      lr = 74,
      z = 3.1;
    g.save();
    g.beginPath();
    g.arc(lx, ly, lr, 0, 7);
    g.fillStyle = '#d9bb80';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(80,50,34,.16)';
    const r = rng(2);
    for (let i = 0; i < 60; i++) g.fillRect(lx - lr + r() * lr * 2, ly - lr + r() * lr * 2, 3, 2);
    const bx = lx + 46,
      ok = smooth(0.6 * RAD, 0.2 * RAD, Math.abs(a - A));
    g.fillStyle = '#2a2433';
    g.fillRect(bx - om * z, ly - 9, om * z, 18);
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.arc(bx, ly, 13, 0, 7);
    g.fill();
    g.strokeStyle = ok > 0.5 ? '#2f7d5c' : '#a63d2a';
    g.lineWidth = 4;
    ligne(g, [
      [bx - vrai * z, ly - 30],
      [bx - vrai * z, ly + 30],
    ]);
    g.stroke();
    g.restore();
    g.strokeStyle = C.or;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(lx, ly, lr, 0, 7);
    g.stroke();
    g.restore();
    // la Terre entière, à l'échelle
    const pr = clamp(R * 0.033, 11, 70);
    g.save();
    g.translate(92, 236);
    this.globe(g, pr, 0, 'face');
    g.restore();
  }
  private m3(g: G) {
    const R = 140;
    halo(g, 0, 0, 260, '#4f86ad', 0.35);
    g.save();
    this.globe(g, R, -Math.PI / 2 + A);
    for (let i = 0; i < 50; i++) {
      const a0 = -Math.PI / 2 + i * A,
        on = i < this.parts;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, on ? R + 7 : R, a0, a0 + A);
      g.closePath();
      if (on) {
        g.fillStyle = i ? (i % 2 ? 'rgba(236,186,98,.94)' : 'rgba(247,208,132,.94)') : '#fff3d2';
        g.fill();
      }
      g.strokeStyle = on ? 'rgba(70,40,20,.35)' : 'rgba(255,240,210,.14)';
      g.lineWidth = 1;
      g.stroke();
    }
    g.restore();
    // le compte des parts, sur un moyeu sombre pour rester lisible du début à la fin
    g.fillStyle = '#12283b';
    g.beginPath();
    g.arc(0, 0, 40, 0, 7);
    g.fill();
    g.strokeStyle = C.or;
    g.lineWidth = 2;
    g.stroke();
    texte(g, String(this.parts), 0, -3, 42, C.papier);
    texte(
      g,
      tx({ fr: `${mille(this.parts * 5000)} stades`, en: `${mille(this.parts * 5000)} stadia` }),
      0,
      -188,
      25,
      C.papier,
    );
  }
  /** La mesure d'Ératosthène, posée sur la vraie Terre. */
  private m4(g: G) {
    const R = 112,
      cy = -58,
      r = (R * this.stade) / JUSTE,
      ok = smooth(9, 2, Math.abs(this.stade - JUSTE)),
      km = Math.round((this.stade * 250) / 100) * 100;
    halo(g, 0, cy, 240, '#4f86ad', 0.35 + ok * 0.2);
    g.save();
    g.translate(0, cy);
    this.globe(g, R, 0, 'face');
    g.strokeStyle = rgba('#ffd98a', 0.25);
    g.lineWidth = 13;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.stroke();
    g.strokeStyle = ok > 0.5 ? '#fff0c4' : C.or;
    g.lineWidth = 3.5;
    g.stroke();
    g.restore();
    texte(g, `${mille(km)} km`, 0, cy - 176, 27, C.papier);
    // la piste : un stade, c'est d'abord une course à pied
    const x1 = X0 + this.stade * PX,
      y = YP;
    texte(
      g,
      tx({ fr: `1 stade = ${Math.round(this.stade)} m`, en: `1 stadion = ${Math.round(this.stade)} m` }),
      0,
      y - 46,
      20,
      C.papier,
    );
    g.fillStyle = '#b98a55';
    g.beginPath();
    g.roundRect(X0 - 8, y - 20, x1 - X0 + 16, 40, 20);
    g.fill();
    g.strokeStyle = 'rgba(255,240,210,.55)';
    g.lineWidth = 1.4;
    for (const d of [-7, 7]) {
      ligne(g, [
        [X0 + 8, y + d],
        [x1 - 18, y + d],
      ]);
      g.stroke();
    }
    const L = Math.max(1, x1 - X0 - 44),
      q = (this.t * 62) % (L * 2),
      va = q < L;
    passant(g, X0 + 12 + (va ? q : 2 * L - q), y + 12, 30, {
      k: this.t * 13,
      sens: va ? 1 : -1,
      tire: 0.28,
      c: '#5b3524',
    });
    // la fourchette que les études laissent ouverte
    const a = X0 + 155 * PX,
      b = X0 + 185 * PX;
    g.fillStyle = rgba('#8fc7d8', 0.55);
    g.beginPath();
    g.roundRect(a, y + 28, b - a, 7, 3.5);
    g.fill();
    texte(g, '155 m', a + 13, y + 48, 14, '#b9d6e0', { f: 'c', a: 'right' });
    texte(g, '185 m', b - 13, y + 48, 14, '#b9d6e0', { f: 'c', a: 'left' });
    if (this.pause) return;
    g.fillStyle = C.papier;
    g.beginPath();
    g.arc(x1, y, 17, 0, 7);
    g.fill();
    g.strokeStyle = '#7b4a35';
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    for (const d of [-1, 1]) {
      ligne(g, [
        [x1 + d * 4, y - 5],
        [x1 + d * 9, y],
        [x1 + d * 4, y + 5],
      ]);
      g.stroke();
    }
  }
}
