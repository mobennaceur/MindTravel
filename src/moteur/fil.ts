/* Ce qui doit arriver plus tard, compté au temps du jeu : quand l'appli dort, le fil dort aussi. */
export class Fil {
  private L: { t: number; f: () => void }[] = [];
  apres(t: number, f: () => void) {
    this.L.push({ t, f });
  }
  avance(dt: number) {
    for (const x of this.L) x.t -= dt;
    const P = this.L.filter((x) => x.t <= 0);
    if (!P.length) return;
    this.L = this.L.filter((x) => x.t > 0);
    for (const x of P) x.f();
  }
  vide() {
    this.L = [];
  }
}
