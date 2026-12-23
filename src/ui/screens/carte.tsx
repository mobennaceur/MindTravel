/* Où et quand : la carte du monde et la frise du temps mènent aux mêmes portes. */
import { useEffect, useRef, useState } from 'preact/hooks';
import frise from '../../../content/frise.json';
import mondes from '../../../content/mondes.json';
import terre from '../../../content/terre.json';
import { cmd, offline, where } from '../../app/bus.ts';
import { back, closeAll } from '../../engine/game/play.ts';
import { save, settings } from '../../engine/game/state.ts';
import { t, tx, type Txt } from '../../engine/game/i18n.ts';
import { sfx } from '../../engine/audio/audio.ts';
import { Page } from '../app.tsx';
import { I } from '../icons.tsx';
interface M {
  open: boolean;
  n: Txt;
  /** Nom court, pour la carte. */
  c?: Txt;
  d: Txt;
  y: number;
  at: [number, number];
  th: Txt;
}
const W = mondes as unknown as Record<string, M>,
  T = terre as { w: number; h: number; x0: number; y1: number; k: number; cx: number; d: string },
  F = frise as unknown as { y: number; t: Txt; w?: string; k?: string; door?: string }[];
const at = ([x, y]: [number, number]) =>
  [(x - T.x0) * T.k * T.cx, (T.y1 - y) * T.k * (1 + 0.0022 * Math.max(0, y - 20))] as const;
export const year = (y: number) => (y < 0 ? `${-y} ${t('avjc')}` : `${y}`);
const Go = ({ id }: { id: string }) => {
  const m = W[id]!,
    here = where.value === 'gizeh' && id === 'egypte';
  return (
    <>
      <h2 style={{ margin: 0 }}>{tx(m.n)}</h2>
      <p>
        {tx(m.d)}, {year(m.y)}
      </p>
      <p class="faible">{tx(m.th)}</p>
      {m.open ? (
        !here && (
          <button
            class="b plein"
            style={{ marginTop: '12px' }}
            onClick={() => {
              closeAll();
              cmd.travel(id);
            }}
          >
            {t('voyager')}
          </button>
        )
      ) : (
        <p style={{ marginTop: '8px' }}>
          <I n="verrou" c="faible" /> {t('fermee')}
        </p>
      )}
      {m.open && offline.value !== 'non' && (
        <p class="faible" style={{ fontSize: 'var(--f-s)', marginTop: '8px' }}>
          {t(offline.value === 'oui' ? 'horsligne' : 'enligne')}
        </p>
      )}
    </>
  );
};
export function Carte() {
  const [s, setS] = useState('egypte'),
    r = useRef<HTMLDivElement>(null),
    /* de Manchester et Tombouctou jusqu'à Bagdad, points et noms compris : ce que l'écran doit montrer sans glisser */
    [west, east] = [at(W.afrique!.at)[0], at(W.bagdad!.at)[0]],
    names = 124 * Math.min(settings.value.text, 1.15),
    k = Math.max(innerWidth / T.w, Math.min((innerHeight * 0.92) / T.h, (innerWidth - names) / (east - west))),
    drag = useRef<[number, number, number, number] | null>(null);
  /* La carte s'ouvre au Japon et glisse jusqu'à l'Égypte : on voit qu'elle se déplace, et que le monde continue à l'est. */
  const go = (id: string, smooth: boolean) => {
    const [x, y] = at(W[id]!.at);
    r.current?.scrollTo({
      left: (id === 'egypte' ? (west + east) / 2 : x) * k - innerWidth / 2,
      top: y * k - innerHeight * 0.36,
      behavior: smooth && !settings.value.calm ? 'smooth' : 'auto',
    });
  };
  const seen = useRef(false);
  useEffect(() => {
    if (seen.current) return go(s, true);
    seen.current = true;
    go('japon', false);
    const f = requestAnimationFrame(() => go(s, true));
    return () => cancelAnimationFrame(f);
  }, [s]);
  return (
    <>
      <div
        class="cartev touch"
        ref={r}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse')
            drag.current = [e.clientX, e.clientY, r.current!.scrollLeft, r.current!.scrollTop];
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d && e.buttons) r.current!.scrollTo(d[2] - e.clientX + d[0], d[3] - e.clientY + d[1]);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div class="fond" style={{ width: `${T.w * k}px`, height: `${T.h * k + 220}px` }}>
          <svg width={T.w * k} height={T.h * k + 220} viewBox={`0 0 ${T.w} ${T.h + 220 / k}`} aria-hidden="true">
            <path d={T.d} fill="#2c3b7c" stroke="#8d9bd0" stroke-width="1" stroke-linejoin="round" />
          </svg>
          {Object.keys(W).map((id) => {
            const [x, y] = at(W[id]!.at);
            return (
              <button
                key={id}
                class={'pt v-' + id + (W[id]!.open ? ' o' : '') + (s === id ? ' s' : '')}
                style={{ left: `${x * k}px`, top: `${y * k}px` }}
                onClick={() => {
                  sfx('touche', { v: 0.25 });
                  setS(id);
                }}
              >
                <i />
                <b>{tx(W[id]!.c ?? W[id]!.n)}</b>
              </button>
            );
          })}
        </div>
      </div>
      <div class="tetep" style={{ pointerEvents: 'none' }}>
        <button class="rondb" onClick={back} aria-label={t('retour')}>
          <I n="retour" />
        </button>
      </div>
      <div class="carteb touch">
        <div>
          <Go id={s} />
        </div>
      </div>
    </>
  );
}
export function Frise() {
  const sv = save.value!,
    su = (e: (typeof F)[0]) => (e.k ? !!sv.know[e.k] || sv.museum.includes(e.k) : e.door === 'egypte');
  const [s, setS] = useState<string | null>(null);
  return (
    <Page title={t('m_frise')}>
      <p class="faible">{t('frise_x')}</p>
      <ul class="frisev" style={{ padding: 0 }}>
        {F.filter((e) => e.door || su(e)).map((e) => (
          <li key={e.y + e.t.fr} class={(su(e) ? 'su' : '') + (e.door && !W[e.door]!.open ? ' pas' : '')}>
            <b>{year(e.y)}</b>
            <div>
              {e.door ? (
                <button
                  onClick={() => setS(s === e.door ? null : e.door!)}
                  style={{
                    textDecoration: 'underline',
                    textDecorationColor: 'var(--brume)',
                    textUnderlineOffset: '5px',
                  }}
                >
                  {tx(e.t)}
                </button>
              ) : (
                <span>{tx(e.t)}</span>
              )}
              {e.door && s === e.door && (
                <div style={{ padding: '14px 0 6px' }}>
                  <Go id={e.door} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}
