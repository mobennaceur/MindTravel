/* Raccourcis pour l'ordinateur : L pour la Lentille, C pour le carnet, Échap pour revenir. La marche et l'action sont dans engine/core/input.ts. */
import { cmd, where } from './bus.ts';
import { back, dial, game, lens, open, top } from '../engine/game/play.ts';
import { save } from '../engine/game/state.ts';

export function shortcuts() {
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return;
    const inWorld = where.value === 'gizeh' || where.value === 'biblio',
      free = inWorld && !dial.value && !game.value && !top.value && !lens.value;
    if (e.code === 'Escape') {
      if (lens.value) cmd.lensClose();
      else if (top.value) back();
      else if (free) open('carnet');
    } else if (e.code === 'KeyL') {
      if (lens.value) cmd.lensClose();
      else if (free && where.value === 'gizeh' && save.value?.seen.lentille) cmd.lens();
    } else if (e.code === 'KeyC' && free) open('carnet');
  });
}
