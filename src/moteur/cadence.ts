/* La cadence : mesure le temps réel entre deux images et en déduit la finesse du dessin.
   Trois pièges d'un vrai téléphone sont prévus : le mode économie d'énergie, qui bride tout à 30 images par seconde ;
   les premières secondes, où le téléphone range encore ses fichiers ; les images qui arrivent par paquets. */

const PLEIN = 1000 / 60;

export class Cadence {
  /** Images par seconde réellement affichées. */
  images = 60;
  /** Part des pixels dessinés, sur un côté. */
  finesse: number;
  /** Durée de la meilleure image possible : 16,7 ms, ou 33,3 quand le téléphone se bride lui-même. */
  base = PLEIN;
  private durees: number[] = [];
  private total = 0;
  /** Où en étaient les choses avant la première baisse. */
  private avant: { m: number; f: number } | null = null;
  /** Finesse la plus haute qui tienne : on n'essaie plus au-dessus. */
  private plafond: number;
  private calme = 0;
  private fenetre = 0;
  /** Quand on a tenté mieux pour la dernière fois. */
  private tentee = -99;
  private suite = 0;
  /** Secondes fluides avant de tenter mieux : peu d'abord, davantage après chaque échec. */
  private patience = 2;

  constructor(plafond = 1) {
    this.finesse = this.plafond = plafond;
  }
  /** Première finesse, d'après la durée d'une image entière. */
  commence(ms: number) {
    if (ms > 14) this.finesse = Math.min(this.plafond, Math.max(0.4, Math.sqrt(14 / ms)));
  }

  /** Les écarts relevés pendant le chargement, quand il n'y a rien à dessiner : ils disent si le téléphone est bridé. */
  repos(ecarts: number[]) {
    const l = ecarts.filter((x) => x > 0).sort((a, b) => a - b);
    if (l.length < 8) return;
    const q = l[l.length >> 2]!;
    if (q > 28 && q < 40) this.base = q;
  }

  /** Une image de plus. Répond oui quand la finesse vient de changer. */
  note(ms: number) {
    if (ms > 1500) return false; // retour d'arrière-plan, pas une lenteur
    this.durees.push(ms);
    this.total += ms;
    if (this.durees.length < 60 && (this.total < 4000 || this.durees.length < 6)) return false;
    // la moyenne, sans les quelques pires : un accroc isolé ne compte pas, des paquets d'images comptent
    const l = this.durees.sort((a, b) => a - b),
      n = l.length - Math.ceil(l.length / 20);
    let m = 0;
    for (let i = 0; i < n; i++) m += l[i]! / n;
    this.durees = [];
    this.total = 0;
    this.fenetre++;
    this.images = Math.max(1, Math.round(1000 / m));
    this.base = Math.max(PLEIN, Math.min(this.base, m));
    return m > this.base * 1.32 ? this.lent(m) : this.fluide();
  }

  private lent(m: number) {
    this.calme = 0;
    // un léger retard doit se répéter : le téléphone peut être occupé une seconde à autre chose
    if (++this.suite < 2 && m < this.base * 1.9) return false;
    if (this.fenetre - this.tentee < 5) {
      // la finesse d'au-dessus ne tient pas : on redescend, et on attend de plus en plus avant d'y revenir
      this.tentee = -99;
      this.patience = Math.min(60, this.patience * 2);
      this.finesse *= 0.84;
      return true;
    }
    this.avant ??= { m, f: this.finesse };
    if (this.finesse < this.avant.f * 0.55 && m > this.avant.m * 0.88) {
      // quatre fois moins de pixels et rien de gagné : ce n'est pas le dessin qui freine. L'image retrouve sa finesse
      this.base = m / 1.1;
      this.finesse = this.avant.f;
      this.avant = null;
      return true;
    }
    if (this.finesse <= 0.3) return false;
    this.finesse *= m > this.base * 2.05 ? 0.7 : 0.84;
    return true;
  }

  private fluide() {
    this.avant = null;
    this.suite = 0;
    if (this.fenetre - this.tentee === 5) this.patience = 2; // elle tient : la suite peut aller plus vite
    if (this.finesse >= this.plafond * 0.99 || ++this.calme < this.patience) return false;
    this.calme = 0;
    this.finesse = Math.min(this.plafond, this.finesse / 0.84);
    this.tentee = this.fenetre;
    return true;
  }
}
