/* Le chemin : la distance à pied de chaque mètre du niveau jusqu'au héros. Les Ternes descendent cette pente et contournent les murs. */
export class Chemin {
  private d: Uint16Array;
  private file: Int32Array;
  constructor(
    readonly L: number,
    readonly H: number,
    private passe: (x: number, z: number) => boolean,
  ) {
    this.d = new Uint16Array(L * H);
    this.file = new Int32Array(L * H);
  }
  calcule(x: number, z: number) {
    const { L, H, d, file } = this;
    d.fill(65535);
    let a = 0,
      b = 0;
    const s = Math.floor(z) * L + Math.floor(x);
    if (s < 0 || s >= d.length) return;
    d[s] = 0;
    file[b++] = s;
    while (a < b) {
      const i = file[a++],
        X = i % L,
        Z = (i / L) | 0,
        n = d[i] + 1;
      for (let k = 0; k < 4; k++) {
        const x2 = X + (k === 0 ? 1 : k === 1 ? -1 : 0),
          z2 = Z + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (x2 < 0 || z2 < 0 || x2 >= L || z2 >= H) continue;
        const j = z2 * L + x2;
        if (d[j] !== 65535 || !this.passe(x2, z2)) continue;
        d[j] = n;
        file[b++] = j;
      }
    }
  }
  distance(x: number, z: number) {
    const i = Math.floor(z) * this.L + Math.floor(x);
    return i >= 0 && i < this.d.length ? this.d[i] : 65535;
  }
  /** Direction à prendre depuis ici, ou null si l'on ne peut pas y aller. */
  pente(x: number, z: number): [number, number] | null {
    const X = Math.floor(x),
      Z = Math.floor(z);
    let m = this.distance(x, z),
      o: [number, number] | null = null;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        if (a && b && (this.distance(X + a + 0.5, z) === 65535 || this.distance(x, Z + b + 0.5) === 65535)) continue;
        const v = this.distance(X + a + 0.5, Z + b + 0.5);
        if (v < m) ((m = v), (o = [X + a + 0.5 - x, Z + b + 0.5 - z]));
      }
    // coincé dans un recoin sans issue directe : la case accessible la plus proche
    if (!o && m === 65535)
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++) {
          const v = this.distance(X + a + 0.5, Z + b + 0.5);
          if (v < m) ((m = v), (o = [X + a + 0.5 - x, Z + b + 0.5 - z]));
        }
    if (!o) return null;
    const n = Math.hypot(...o) || 1;
    return [o[0] / n, o[1] / n];
  }
}
