/* Résolution de rendu : elle baisse tant que cela accélère l'image, et remonte quand l'appareil suit.
   Un iPhone en économie d'énergie plafonne à 30 images par seconde : baisser n'y change rien, on garde alors l'image nette. */
const LOW = 46,
  HIGH = 57,
  DOWN = 0.12,
  UP = 0.06,
  MIN = 0.5;

export class Quality {
  /** Part de la résolution pleine, de 0,5 à 1. */ k = 1;
  /** Cadence mesurée sur la dernière seconde. */ fps = 60;
  private acc = 0;
  private n = 0;
  private slow = 0;
  private fast = 0;
  /** Cadence relevée juste avant la dernière baisse, le temps de savoir si elle a servi. */ private trial = 0;
  private rest = 0;
  private patience = 60;

  /** À appeler à chaque image. Rend vrai quand la résolution vient de changer. */
  tick(dt: number) {
    this.acc += dt;
    this.n++;
    if (this.acc < 1) return false;
    this.fps = this.n / this.acc;
    this.acc = this.n = 0;
    if (this.trial) {
      const useful = this.fps > this.trial * 1.08;
      this.trial = 0;
      if (!useful) {
        this.k = Math.min(1, this.k + DOWN);
        this.rest = this.patience;
        this.patience *= 4;
        this.slow = this.fast = 0;
        return true;
      }
    }
    if (this.rest > 0) {
      this.rest--;
      return false;
    }
    this.slow = this.fps < LOW ? this.slow + 1 : 0;
    this.fast = this.fps > HIGH ? this.fast + 1 : 0;
    if (this.slow >= 2 && this.k > MIN) {
      this.trial = this.fps;
      this.k = Math.max(MIN, this.k - DOWN);
      this.slow = 0;
      return true;
    }
    if (this.fast >= 14 && this.k < 1) {
      this.k = Math.min(1, this.k + UP);
      this.fast = 0;
      return true;
    }
    return false;
  }
}
