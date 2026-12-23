/* La vitrine (provisoire). */
import { Theatre } from '../../game/theatre.ts';
import { Grelot } from '../../toy/cast.ts';
import { stand } from '../../toy/props.ts';
export class Vitrine extends Theatre {
  constructor(_id: string, _fresh: boolean) {
    super(['#1fb9ae', '#ffc830'], { x: 0, y: 3, w: 9, h: 9 });
    this.low = 260;
    this.add(stand());
    this.add(new Grelot());
  }
}
