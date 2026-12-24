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
/** Une année, dans la langue du joueur ; négative avant notre ère. */
export const an = (n: number) =>
  tx({ fr: n < 0 ? `${-n} av. J.-C.` : `${n} apr. J.-C.`, en: n < 0 ? `${-n} BC` : `AD ${n}` });
