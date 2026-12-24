/* Les textes : content/ui.json, deux langues. */
import ui from '../../content/ui.json' with { type: 'json' };
import { lang, type Lang } from './state.ts';
export interface Txt {
  fr: string;
  en: string;
}
export const tx = (o: Txt) => o[lang.value as Lang];
export const t = (k: string) => {
  const o = (ui as Record<string, Txt>)[k];
  if (!o) {
    console.warn('texte manquant ' + k);
    return k;
  }
  return tx(o);
};
