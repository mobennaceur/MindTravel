/* Un joueur mécanique : il fait ce que l'objectif demande, avec les mêmes gestes que le doigt. Il sert à vérifier que l'on peut finir. */
import { altitude, FLEUVE, hasard, N, zone } from '../src/monde/carte.ts';
import { cle, MUR, type Bat, type Cite, type Fait } from '../src/monde/cite.ts';
import { DEFS, type Type } from '../src/monde/batiments.ts';
import { ETAGE, Histoire, MISSIONS } from '../src/monde/histoire.ts';
import { Foule } from '../src/monde/foule.ts';
import { LIVRE } from '../src/monde/savoirs.ts';
import { Cite as C } from '../src/monde/cite.ts';

export class Robot {
  c: Cite;
  f: Foule;
  h: Histoire;
  t = 0;
  journal: string[] = [];
  /** Part des blés moissonnés au doigt. */
  zele = 1;
  /** Sans cité, il s'en fait une ; dans la page, il prend celle du jeu. */
  constructor(graine = 1, jeu?: { c: Cite; f: Foule; h: Histoire }) {
    const r = hasard(graine);
    this.c = jeu?.c ?? new C();
    this.f = jeu?.f ?? new Foule(this.c, r);
    this.h = jeu?.h ?? new Histoire(this.c, this.f);
    if (!jeu) this.h.commence();
  }
  note(s: string) {
    this.journal.push(`${this.t.toFixed(0)}s an ${this.c.an} ${s}`);
  }
  pas(dt = 1 / 30) {
    this.t += dt;
    this.c.avance(dt);
    this.f.avance(dt);
    const f: Fait[] = this.c.faits.splice(0);
    for (const q of f)
      if (q.f === 'repas') this.note(`repas ${q.n}, manque ${q.manque}, reste ${this.c.res.ble}/${this.c.coffre}`);
    const r = this.h.avance(dt, f);
    if (r.fini)
      this.note(
        `étape ${r.fini.id} (blé ${this.c.res.ble}, briques ${this.c.res.brique}, jarres ${this.c.res.pot}, hab ${this.c.hab}/${this.c.places}, libres ${this.c.libres})`,
      );
    if (r.mission) this.note('MISSION ' + r.mission.nom[0]);
    if (this.h.rate) {
      this.note('raté : ' + this.h.rate);
      this.h.rate = '';
    }
    return r;
  }
  bat(t: Type, x: number, y: number, bonne?: (x: number, y: number) => boolean): Bat | null {
    if (!this.c.peut(this.c.prix(t))) return null;
    const p = this.c.cherche(t, x, y, bonne);
    const b = p && this.c.pose(t, p[0], p[1]);
    if (b) this.note(`pose ${t} en ${p}`);
    return b;
  }
  /** Creuse du champ au fleuve, case par case, comme un doigt qui glisse dans l'autre sens. */
  canal(b: Bat) {
    const c = this.c,
      vus = new Map<number, number>(),
      f: number[] = [];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++)
        if (zone(x, y) === FLEUVE || c.mouille.has(cle(x, y))) {
          vus.set(cle(x, y), -1);
          f.push(cle(x, y));
        }
    for (let i = 0; i < f.length; i++) {
      const k = f[i]!,
        x = k % N,
        y = (k - x) / N;
      if (
        x >= b.x - 1 &&
        x <= b.x + 3 &&
        y >= b.y - 1 &&
        y <= b.y + 3 &&
        !((x === b.x - 1 || x === b.x + 3) && (y === b.y - 1 || y === b.y + 3))
      ) {
        const l: number[] = [];
        for (let q = k; q >= 0 && zone(q % N, Math.floor(q / N)) !== FLEUVE && !c.canaux.has(q); q = vus.get(q)!)
          l.unshift(q);
        for (const q of l) c.creuse(q % N, Math.floor(q / N));
        this.note(`canal de ${l.length} cases`);
        return;
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const u = x + dx,
          v = y + dy,
          q = cle(u, v);
        if (vus.has(q) || (zone(u, v) !== 4 && zone(u, v) !== 3) || !c.libre(u, v) || altitude(u + 0.5, v + 0.5) > 1.42)
          continue;
        vus.set(q, k);
        f.push(q);
      }
    }
  }
  /** Ce qu'un joueur attentif ferait maintenant. */
  joue() {
    const { c, h } = this,
      e = h.etape;
    for (const q of c.betes) c.chasse(q);
    for (const b of c.bats) {
      const d = DEFS[b.t];
      if (d.fait && b.stock >= Math.ceil(d.fait.max[b.n - 1]! / 3)) c.ramasse(b);
      if (b.eau) c.repare(b);
      if (b.k?.includes(MUR))
        for (let i = 0; i < 9; i++) if (this.zele >= 1 || (i * 7) % 10 < this.zele * 10) c.coupe(b, i);
    }
    if (!e) {
      if (h.attend && !h.finie) h.commence();
      return;
    }
    const ou = e.cible?.(h),
      t = e.bat;
    switch (e.id) {
      case 'abri':
        for (const g of this.f.l) if (g.attend) this.f.appelle(g);
        break;
      case 'terre':
        if (h.signe) c.decouvre('limon');
        break;
      case 'canal':
        this.canal(c.bats.filter((b) => b.t === 'champ').at(-1)!);
        break;
      case 'cedre':
        if (c.navire.e === 'quai' && c.le('port')) {
          if (c.res.pot >= 4 && c.res.ble >= 10) c.part({ pot: 4, ble: 10 }, 3);
        }
        break;
      case 'agrandir': {
        const b = c.bats.find((q) => q.t === 'maison' && q.n === 1 && q.c <= 0);
        if (b && !c.bats.some((q) => q.t === 'maison' && (q.n > 1 || q.c > 0))) c.monte(b);
        break;
      }
      case 'base':
      case 'pente':
      case 'compter':
      case 'corde':
      case 'merer':
        h.leve(e.id);
        break;
      case 'etages': {
        const p = c.le('pyramide')!;
        if (p.e! < 1) p.e = 1;
        if (c.peut(ETAGE)) {
          c.paie(ETAGE);
          p.e!++;
        }
        break;
      }
      case 'pointe':
        c.le('pyramide')!.e = 8;
        break;
    }
    // il manque du cèdre : un navire part en chercher
    if (
      t &&
      t !== 'canal' &&
      c.manque(c.prix(t)).includes('cedre') &&
      c.navire.e === 'quai' &&
      c.res.pot >= 4 &&
      c.res.ble >= c.hab * 2 + 10
    )
      c.part({ pot: 4, ble: 10 }, 3);
    if (t && t !== 'canal' && ou && !c.bats.some((b) => b.c > 0 && b.t === t)) {
      const b = c.peut(c.prix(t)) ? c.pose(t, ou.x, ou.y) : null;
      if (b) this.note(`pose ${t}`);
    }
    // il faut des bras et du blé : une maison ou un champ de plus quand on peut
    const bras = c.bats.some((b) => c.vide(b));
    if (h.m > 0 && c.places - c.hab < 1 && (bras || e.id === 'grande') && h.ouverts.has('maison') && e.id !== 'maisons')
      this.bat('maison', 28, 33);
    const champs = c.bats.filter((b) => b.t === 'champ').length;
    if (h.m > 0 && champs * 9 < c.hab * 1.15 + (h.m > 2 ? 18 : 8) && c.libres >= 0 && champs < 9)
      this.bat('champ', 34, 36, (x, y) => altitude(x + 1.5, y + 1.5) < (h.m === 1 ? 0.4 : 0.8));
  }
  /** Joue jusqu'au bout, ou jusqu'à une limite. */
  jusquau(fin: (r: Robot) => boolean, max = 5400) {
    let k = 0;
    while (this.t < max && !fin(this)) {
      if (k++ % 15 === 0) this.joue();
      this.pas();
    }
    return fin(this);
  }
}
export { MISSIONS, LIVRE };
