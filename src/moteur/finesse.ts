/* La finesse du dessin : le plus de points possible, tant que les images arrivent à l'heure.
   Un iPhone en économie d'énergie ne donne que trente images par seconde, quoi qu'on dessine. Dessiner moins n'y gagne rien : on essaie une seconde, on compare, et l'on revient. */
const VISE = 1 / 60;
export class Finesse {
  dpr: number;
  /** Images par seconde, à la dernière mesure. */
  ips = 0;
  private etape: 'veille' | 'sonde' | 'cherche' = 'veille';
  private bas: number;
  private haut: number;
  /** Ce que l'appareil a montré de mieux. */
  private cadence: number;
  private avant = 0;
  private n = 0;
  private somme = 0;
  private saut = 0;
  private lent = 0;
  constructor(
    readonly plein: number,
    readonly moins = 1.15,
    rythme = VISE,
  ) {
    this.cadence = rythme > VISE && rythme < 0.05 ? rythme : VISE;
    this.dpr = this.haut = plein;
    this.bas = moins;
  }
  /** Une image vient de durer `d` secondes. Répond vrai si la finesse change. */
  image(d: number): boolean {
    d = Math.min(d, 0.5);
    if (this.saut > 0) {
      this.saut -= d; // changer de taille coûte lui-même quelques images
      return false;
    }
    this.somme += d;
    this.n++;
    // une fenêtre compte assez d'images, ou assez de temps si elles sont rares
    const [images, temps] = this.etape === 'veille' ? [50, 1.5] : [24, 0.8];
    if (this.n < images && (this.somme < temps || this.n < 5)) return false;
    const m = this.somme / this.n,
      dpr = this.dpr;
    this.n = this.somme = 0;
    this.ips = 1 / m;
    if (this.etape === 'veille') {
      this.cadence = Math.max(VISE, Math.min(this.cadence, m));
      if (m > this.cadence * 1.23 && dpr > this.moins + 0.05) {
        if (++this.lent >= 2) {
          this.lent = 0;
          this.avant = m;
          this.haut = dpr;
          this.bas = this.dpr = this.moins;
          this.etape = 'sonde';
        }
      } else this.lent = 0;
    } else if (this.etape === 'sonde') {
      this.cadence = Math.max(VISE, m);
      if (m > this.avant * 0.87) {
        this.dpr = this.haut; // rien gagné : ce n'est pas le dessin qui ralentit
        this.etape = 'veille';
      } else {
        this.dpr = (this.bas + this.haut) / 2;
        this.etape = 'cherche';
      }
    } else {
      if (m <= this.cadence * 1.12) this.bas = dpr;
      else this.haut = dpr;
      if (this.haut - this.bas < 0.22) {
        this.dpr = this.bas;
        this.etape = 'veille';
      } else this.dpr = (this.bas + this.haut) / 2;
    }
    if (this.dpr === dpr) return false;
    this.saut = 0.12;
    return true;
  }
}
/** Le temps qui sépare deux images quand rien ne se dessine : un trentième de seconde en économie d'énergie, et l'on sait alors qu'il est inutile d'essayer plus vite. */
export const rythme = (n = 9) =>
  new Promise<number>((r) => {
    let avant = 0,
      m = VISE * 60,
      k = 0;
    const f = (x: number) => {
      if (avant) m = Math.min(m, (x - avant) / 1000);
      avant = x;
      if (++k > n) r(m);
      else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    setTimeout(() => r(m), 800); // page cachée : aucune image ne vient
  });
