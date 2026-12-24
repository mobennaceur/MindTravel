/* La Terre vue de loin. Les côtes sont des traits projetés sur la sphère, nets à toute échelle ;
   la couleur des terres vient d'un planisphère peint une seule fois, puis relu pour chaque longitude. */
import cotes from '../../content/cotes.json' with { type: 'json' };
import terres from '../../content/terres.json' with { type: 'json' };
import type { G } from '../core/scene.ts';
import { RAD, TAU, clamp, fbm, smooth } from '../core/math.ts';

const octets = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  bits = octets(terres.points);
/** Est-on sur la terre ferme ? Grille d'un degré, pour la carte en points. */
export function sec(lat: number, lon: number) {
  const { ouest, nord, pas, l, h } = terres,
    i = Math.floor((lon - ouest) / pas),
    j = Math.floor((nord - lat) / pas);
  if (j >= h) return true; // l'Antarctique occupe tout le bas
  if (j < 0) return false;
  const n = j * l + (((i % l) + l) % l);
  return ((bits[n >> 3]! >> (n & 7)) & 1) === 1;
}

/** Tracés de côte, chaque point étant une direction sur la sphère unité : trois nombres par point. */
let traits: Float32Array[] | null = null;
export function lisTraits() {
  const o = octets(cotes.traits),
    l: Float32Array[] = [];
  let k = 0;
  const nombre = () => {
    let v = 0,
      m = 1,
      b: number;
    do {
      b = o[k++]!;
      v += (b & 127) * m;
      m *= 128;
    } while (b & 128);
    return v;
  };
  const signe = (v: number) => (v % 2 ? -(v + 1) / 2 : v / 2);
  for (let n = signe(nombre()); n > 0; n--) {
    const p = signe(nombre()),
      t = new Float32Array(p * 3);
    let x = 0,
      y = 0;
    for (let i = 0; i < p; i++) {
      x += signe(nombre());
      y += signe(nombre());
      const lo = x * cotes.pas * RAD,
        la = y * cotes.pas * RAD;
      t[i * 3] = Math.cos(la) * Math.sin(lo);
      t[i * 3 + 1] = Math.sin(la);
      t[i * 3 + 2] = Math.cos(la) * Math.cos(lo);
    }
    l.push(t);
  }
  return l;
}

const PL = 720,
  PH = 360,
  plan = new Uint32Array(PL * PH);
let rang = 0;
/** Peint la couleur des terres, quelques rangs à la fois pour ne pas retenir l'image ; vrai quand tout est prêt. */
export function planisphere(rangs = PH) {
  const fin = Math.min(PH, rang + rangs);
  for (; rang < fin; rang++) {
    const la = 90 - ((rang + 0.5) / PH) * 180,
      c = Math.cos(la * RAD); // sans quoi le grain s'étirerait vers les pôles
    for (let i = 0; i < PL; i++) {
      const x = (((i + 0.5) / PL) * 360 - 180) * c,
        n = fbm(x * 0.09, la * 0.09, 3) + fbm(x * 0.42 + 50, la * 0.42, 2) * 0.34 - 0.17,
        gel = smooth(62, 74, Math.abs(la) + n * 10),
        R = (214 + n * 36) * (1 - gel) + 240 * gel,
        V = (174 + n * 46) * (1 - gel) + 240 * gel,
        B = (106 + n * 40) * (1 - gel) + 232 * gel;
      plan[rang * PL + i] = ((255 << 24) | (B << 16) | (V << 8) | R) >>> 0;
    }
  }
  return rang === PH;
}

/** Un globe qu'on fait tourner autour de son axe. `lat` : latitude d'où l'on regarde ; zéro met les deux pôles sur le bord du disque. */
export class Mappemonde {
  private s: number;
  private c: number;
  private im: ImageData;
  private px: Uint32Array;
  private ou: Int32Array;
  private rang: Int32Array;
  private col: Int32Array;
  private vues: { c: HTMLCanvasElement; i: number; n: number }[] = [];
  private n = 0;
  constructor(lat: number, taille: number) {
    planisphere();
    const s = (this.s = Math.sin(lat * RAD)),
      c = (this.c = Math.cos(lat * RAD)),
      ou: number[] = [],
      rg: number[] = [],
      col: number[] = [];
    this.im = new ImageData(taille, taille);
    this.px = new Uint32Array(this.im.data.buffer);
    for (let j = 0; j < taille; j++)
      for (let i = 0; i < taille; i++) {
        const x = ((i + 0.5) / taille) * 2 - 1,
          y = 1 - ((j + 0.5) / taille) * 2,
          q = x * x + y * y;
        // un cheveu de plus que le disque : le bord est ensuite découpé net
        if (q > 1.03) continue;
        const z = Math.sqrt(Math.max(0, 1 - q));
        ou.push(j * taille + i);
        rg.push(clamp(Math.floor((0.5 - Math.asin(clamp(z * s + y * c, -1, 1)) / Math.PI) * PH), 0, PH - 1) * PL);
        col.push(Math.floor((Math.atan2(x, z * c - y * s) / TAU + 1.5) * PL) % PL);
      }
    this.ou = Int32Array.from(ou);
    this.rang = Int32Array.from(rg);
    this.col = Int32Array.from(col);
  }
  /** Les terres, colorées, pour une colonne du planisphère au centre. Les deux dernières vues sont gardées. */
  private vue(e: number) {
    let v = this.vues.find((q) => q.i === e);
    if (!v) {
      if (this.vues.length < 2) {
        const c = document.createElement('canvas');
        c.width = c.height = this.im.width;
        this.vues.push((v = { c, i: e, n: 0 }));
      } else v = this.vues[0]!.n < this.vues[1]!.n ? this.vues[0]! : this.vues[1]!;
      v.i = e;
      const { ou, rang, col, px } = this;
      for (let k = 0; k < ou.length; k++) {
        let i = col[k]! + e;
        if (i >= PL) i -= PL;
        px[ou[k]!] = plan[rang[k]! + i]!;
      }
      v.c.getContext('2d')!.putImageData(this.im, 0, 0);
    }
    v.n = ++this.n;
    return v.c;
  }
  /** Contour des terres visibles. Un point caché est repoussé au-delà du bord : la forme se referme hors du disque. */
  private contour(r: number, lon: number) {
    const p = new Path2D(),
      { s, c } = this,
      a = Math.cos(lon * RAD),
      b = Math.sin(lon * RAD);
    for (const t of (traits ??= lisTraits())) {
      let vu = false;
      for (let i = 0; i < t.length && !vu; i += 3) vu = t[i + 1]! * s + (t[i + 2]! * a + t[i]! * b) * c > 0;
      if (!vu) continue;
      for (let i = 0; i < t.length; i += 3) {
        const q = t[i + 2]! * a + t[i]! * b;
        let x = t[i]! * a - t[i + 2]! * b,
          y = t[i + 1]! * c - q * s,
          k = r;
        if (t[i + 1]! * s + q * c < 0) k = (r * 1.06) / Math.max(1e-6, Math.hypot(x, y));
        x *= k;
        y *= -k;
        if (i) p.lineTo(x, y);
        else p.moveTo(x, y);
      }
      p.closePath();
    }
    return p;
  }
  private echelle = 0;
  private avant = 0;
  private tirage: { c: HTMLCanvasElement; e: number; r: number; lon: number } | null = null;
  /** Le globe centré en (0, 0), la longitude donnée au milieu.
      Projeter les côtes coûte cher : on garde un tirage, décalé tant que la Terre glisse à peine, agrandi pendant un zoom,
      et refait deux fois moins fin quand elle tourne vite. */
  dessine(g: G, r: number, lon: number) {
    const m = g.getTransform(),
      borne = 1200 / r, // 2 400 points de côté au plus
      e = Math.min(Math.hypot(m.a, m.b), borne),
      fixe = !this.echelle || Math.abs(e - this.echelle) < 1e-6,
      vite = !!this.echelle && Math.abs(lon - this.avant) * RAD * r * e > 5;
    this.echelle = e;
    this.avant = lon;
    let t = this.tirage;
    if (!t || t.r !== r || Math.abs(lon - t.lon) * RAD * r * e > 4 || t.e < e * (vite ? 0.45 : fixe ? 0.99 : 0.75)) {
      const c = t?.c ?? document.createElement('canvas'),
        k = vite ? e * 0.5 : fixe ? e : Math.min(e * 1.6, borne),
        n = Math.ceil(r * k * 2) + 2,
        q = c.getContext('2d')!;
      if (c.width !== n) c.width = c.height = n;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.clearRect(0, 0, n, n);
      q.setTransform(k, 0, 0, k, n / 2, n / 2);
      this.peint(q, r, lon, vite);
      this.tirage = t = { c, e: k, r, lon };
    }
    const d = t.c.width / t.e / 2;
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.clip();
    // dessous, le tirage à sa place : le décalage n'ouvre pas de jour au bord du disque
    const x = (lon - t.lon) * RAD * r * 0.9;
    if (Math.abs(x) * e > 0.3) g.drawImage(t.c, -d, -d, d * 2, d * 2);
    g.drawImage(t.c, -d - x, -d, d * 2, d * 2);
    g.restore();
  }
  /** Entre deux colonnes du planisphère, les deux vues se mêlent : la couleur glisse sans à-coup. */
  private peint(g: G, r: number, lon: number, vite: boolean) {
    const e = ((((lon / 360) * PL) % PL) + PL) % PL,
      i = Math.floor(e),
      f = e - i,
      p = this.contour(r, lon);
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.clip();
    g.fillStyle = '#4c8cae';
    g.fillRect(-r, -r, r * 2, r * 2);
    // les hauts fonds, plus clairs le long des côtes
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(176,220,228,.2)';
    g.lineWidth = r * 0.03;
    g.stroke(p);
    g.lineWidth = r * 0.013;
    g.stroke(p);
    g.save();
    g.clip(p, 'evenodd');
    g.drawImage(this.vue(i), -r, -r, r * 2, r * 2);
    if (f > 0.02 && !vite) {
      g.globalAlpha *= f;
      g.drawImage(this.vue((i + 1) % PL), -r, -r, r * 2, r * 2);
    }
    g.restore();
    g.strokeStyle = 'rgba(255,240,208,.42)';
    g.lineWidth = Math.max(0.5, r * 0.0032);
    g.stroke(p);
    g.restore();
  }
  /** Où tombe un lieu sur le disque de rayon r ; z positif quand il est du côté visible. */
  lieu(lat: number, lon: number, centre: number, r: number) {
    const a = lat * RAD,
      d = (lon - centre) * RAD,
      q = Math.cos(a) * Math.cos(d);
    return {
      x: r * Math.cos(a) * Math.sin(d),
      y: -r * (Math.sin(a) * this.c - q * this.s),
      z: Math.sin(a) * this.s + q * this.c,
    };
  }
}
/** Le bord d'une sphère s'assombrit : à poser sur le disque, centré en (0, 0). */
export function rondeur(g: G, r: number) {
  const b = g.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
  b.addColorStop(0, 'rgba(6,14,34,0)');
  b.addColorStop(0.8, 'rgba(6,14,34,.14)');
  b.addColorStop(1, 'rgba(6,14,34,.42)');
  g.fillStyle = b;
  g.beginPath();
  g.arc(0, 0, r + 0.6, 0, 7);
  g.fill();
}
const faits = new Map<string, Mappemonde>();
/** Le globe déjà préparé pour cette latitude et cette finesse, ou un nouveau. */
export function mappemonde(lat = 0, taille = 420) {
  const k = `${lat}|${taille}`;
  let m = faits.get(k);
  if (!m) faits.set(k, (m = new Mappemonde(lat, taille)));
  return m;
}
/** Un globe immobile, vu d'une latitude et d'une longitude données, nord en haut. */
export function globe(g: G, r: number, lat: number, lon: number) {
  mappemonde(lat).dessine(g, r, lon);
  rondeur(g, r);
}
