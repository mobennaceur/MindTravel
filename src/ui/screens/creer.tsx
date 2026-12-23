/* Création de l'explorateur : le personnage en grand, un réglage à la fois, tout au pouce. */
import { useEffect, useState } from 'preact/hooks';
import { cmd } from '../../app/bus.ts';
import { t } from '../../engine/game/i18n.ts';
import type { Hair, Look } from '../../engine/char/body.ts';
import { sfx } from '../../engine/audio/audio.ts';
import { I } from '../icons.tsx';

export const SKINS = ['#f0cdb2', '#dba982', '#c08a62', '#9a6844', '#74492e', '#4d3021'],
  HAIRS = ['#1a1310', '#3b2418', '#6e3b1e', '#a8703a', '#d3a95f', '#8d8a88'],
  EYES = ['#3a2417', '#5b3a1e', '#4e6b4a', '#3f6a8a', '#6d6f7a'],
  CLOTH = ['#2f5b6b', '#8e4a3a', '#5c6b3e', '#5b4a7a', '#b0803a', '#3a3f55'];
export const HAIRK: Hair[] = ['court', 'boucles', 'afro', 'queue', 'tresses', 'chignon', 'long', 'foulard', 'rase'],
  OUTFITS = ['t_veste', 't_tunique', 't_chemise_p', 't_chemise'],
  GEAR = ['sacoche', 'sac', 'etui'] as const;
export interface Pick {
  sex: 'm' | 'f';
  skin: number;
  hair: number;
  hc: number;
  eyes: number;
  outfit: number;
  col: number;
  gear: number;
}
export function makeLook(p: Pick): Look {
  const c = CLOTH[p.col]!,
    h = HAIRK[p.hair]!,
    base = {
      sex: p.sex,
      skin: SKINS[p.skin]!,
      hair: h,
      hairColor: HAIRS[p.hc]!,
      eyes: EYES[p.eyes]!,
      shoes: 'bottes' as const,
      bag: GEAR[p.gear],
      bagColor: '#7c5231',
    };
  const o = [
    { top: 'veste' as const, topColor: c, bottom: 'pantalon' as const, bottomColor: '#5f5342' },
    { top: 'tunique' as const, topColor: c, bottom: 'pantalon' as const, bottomColor: '#39424f' },
    { top: 'chemise' as const, topColor: '#e8dcc2', bottom: 'pantalon' as const, bottomColor: c },
    { top: 'chemise' as const, topColor: '#e8dcc2', bottom: 'jupe' as const, bottomColor: c },
  ][p.outfit]!;
  return { ...base, ...o, accent: h === 'foulard' ? c : '#7a4b2a' };
}
export const randomPick = (): Pick => {
  const r = (n: number) => Math.floor(Math.random() * n),
    sex = r(2) ? 'f' : 'm';
  return {
    sex,
    skin: r(6),
    hair: sex === 'm' ? [0, 1, 2, 8, 3][r(5)]! : [3, 4, 5, 6, 1, 2, 7][r(7)]!,
    hc: r(5),
    eyes: r(5),
    outfit: r(sex === 'f' ? 4 : 3),
    col: r(6),
    gear: r(3),
  };
};
const NAMES: Record<string, string> = {
  court: 'h_court',
  boucles: 'h_boucles',
  afro: 'h_afro',
  queue: 'h_queue',
  tresses: 'h_tresses',
  chignon: 'h_chignon',
  long: 'h_long',
  foulard: 'h_foulard',
  rase: 'h_rase',
};
export function Creer() {
  const [p, setP] = useState<Pick>(randomPick),
    [name, setName] = useState(''),
    [tab, setTab] = useState(0),
    [bad, setBad] = useState(false);
  useEffect(() => {
    cmd.preview({ look: makeLook(p), tab });
  }, [p, tab]);
  const up = (q: Partial<Pick>) => {
    sfx('touche', { v: 0.25 });
    setP({ ...p, ...q });
  };
  const dots = (l: string[], v: number, k: keyof Pick, lab: string) => (
    <div class="ligne-c" role="radiogroup" aria-label={lab}>
      <small>{lab}</small>
      <div>
        {l.map((c, i) => (
          <button
            key={c}
            role="radio"
            aria-checked={v === i}
            aria-label={`${lab} ${i + 1}`}
            style={{ background: c }}
            onClick={() => up({ [k]: i })}
          />
        ))}
      </div>
    </div>
  );
  const words = (l: string[], v: number, k: keyof Pick, lab: string) => (
    <div class="ligne-m" role="radiogroup" aria-label={lab}>
      <small>{lab}</small>
      <div>
        {l.map((c, i) => (
          <button key={c} role="radio" aria-checked={v === i} onClick={() => up({ [k]: i })}>
            {t(c)}
          </button>
        ))}
      </div>
    </div>
  );
  const go = () => {
    const n = name.trim();
    if (!n) {
      setBad(true);
      (document.getElementById('prenom') as HTMLInputElement | null)?.focus();
      return;
    }
    cmd.create(n, makeLook(p), p.outfit, GEAR[p.gear]!);
  };
  return (
    <div class="creer">
      <div class="nomv">
        <label for="prenom" class="cache">
          {t('prenom')}
        </label>
        <input
          id="prenom"
          type="text"
          maxLength={16}
          autoComplete="given-name"
          autoCapitalize="words"
          spellcheck={false}
          placeholder={t('prenom')}
          value={name}
          class={bad ? 'manque' : ''}
          onInput={(e) => {
            setName((e.target as HTMLInputElement).value);
            setBad(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
        />
        <button class="rondb de" onClick={() => up(randomPick())} aria-label={t('hasard')}>
          <I n="rejouer" />
        </button>
      </div>
      <div class="panneau touch">
        <div class="onglets" role="tablist">
          {(['visage', 'cheveux', 'tenue', 'equip'] as const).map((k, i) => (
            <button key={k} role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>
              {t(k)}
            </button>
          ))}
        </div>
        <div class="opts">
          {tab === 0 && (
            <>
              <div class="ligne-m" role="radiogroup" aria-label={t('visage')}>
                <small>{t('visage')}</small>
                <div>
                  {(['m', 'f'] as const).map((k, i) => (
                    <button key={k} role="radio" aria-checked={p.sex === k} onClick={() => up({ sex: k })}>
                      {t(i ? 'allure_b' : 'allure_a')}
                    </button>
                  ))}
                </div>
              </div>
              {dots(SKINS, p.skin, 'skin', t('peau'))}
              {dots(EYES, p.eyes, 'eyes', t('yeux'))}
            </>
          )}
          {tab === 1 && (
            <>
              {words(
                HAIRK.map((h) => NAMES[h]!),
                p.hair,
                'hair',
                t('cheveux'),
              )}
              {dots(HAIRS, p.hc, 'hc', t('teinte'))}
            </>
          )}
          {tab === 2 && (
            <>
              {words(OUTFITS, p.outfit, 'outfit', t('tenue'))}
              {dots(CLOTH, p.col, 'col', t('teinte_t'))}
            </>
          )}
          {tab === 3 &&
            words(
              GEAR.map((g) => 'g_' + g),
              p.gear,
              'gear',
              t('equip'),
            )}
        </div>
        <button class="b plein" onClick={go}>
          {t('partir')}
        </button>
      </div>
    </div>
  );
}
