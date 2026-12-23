/* Textes : chaque phrase du jeu existe en français et en anglais. Ajouter une langue = ajouter un champ. */
import ui from '../../../content/ui.json';
import { lang, save } from './state.ts';
export interface Txt {
  fr: string;
  en: string;
}
const U = ui as unknown as Record<string, Txt>;
/** Typographie : apostrophes courbes, espaces insécables devant la ponctuation haute en français. */
const memo = new Map<string, string>();
export function typo(s: string, l = lang.value) {
  const k = l + s,
    m = memo.get(k);
  if (m !== undefined) return m;
  let r = s.replace(/(\p{L})'/gu, '$1\u2019').replace(/(^|\s)'(?=\p{L})/gu, '$1\u2018');
  if (l === 'fr')
    r = r
      .replace(/ ([;:!?»])/g, '\u202f$1')
      .replace(/« /g, '«\u202f')
      .replace(/(\d) (\d{3})/g, '$1\u202f$2')
      .replace(/(\d) (?=(?:tonnes?|mètres?|centimètres|chât|kg|%)(?:\b|$))/g, '$1\u00a0')
      .replace(/(\d) av\. J\.-C\./g, '$1\u00a0av.\u00a0J.-C.');
  memo.set(k, r);
  return r;
}
const fill = (s: string, v?: Record<string, string | number>) =>
  typo(s).replace(/\{(\w+)\}/g, (_, k: string) => (k === 'nom' ? (save.value?.name ?? '') : String(v?.[k] ?? '')));
/** Texte d'interface, par clé. */
export const t = (k: string, v?: Record<string, string | number>) => {
  const e = U[k];
  if (!e) {
    console.warn('texte manquant :', k);
    return k;
  }
  return fill(e[lang.value] ?? e.fr, v);
};
/** Texte de contenu, par objet. */
export const tx = (o: Txt | undefined, v?: Record<string, string | number>) =>
  o ? fill(o[lang.value] ?? o.fr, v) : '';
