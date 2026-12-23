/* Le carnet : sommaire, journal des connaissances, sac, musée, ciel de progression, liens entre indices. */
import { useEffect, useRef, useState } from 'preact/hooks';
import domaines from '../../../content/domaines.json';
import egypte from '../../../content/egypte.json';
import sources from '../../../content/sources.json';
import { cmd, where } from '../../app/bus.ts';
import { thumb } from '../../app/viewer.ts';
import { back, FACTS, goal, ITEMS, open, PEOPLE, closeAll } from '../../engine/game/play.ts';
import { save, world } from '../../engine/game/state.ts';
import { t, tx, type Txt } from '../../engine/game/i18n.ts';
import { sfx } from '../../engine/audio/audio.ts';
import { Cert, Page } from '../app.tsx';
import { I } from '../icons.tsx';

const DOM = domaines as Record<string, Txt>,
  SRC = sources as Record<string, { ref: Txt; url: string; kind: string }>,
  E = egypte as unknown as {
    clues: Record<string, { t: Txt; x: Txt; s: Txt }>;
    links: { a: string; b: string; r: string; t: Txt }[];
    ana: Record<string, { h: Txt }>;
  };
export const Src = ({ ids }: { ids: string[] }) => (
  <div class="src">
    <h2>{t('sources')}</h2>
    <ul>
      {ids.map((i) => (
        <li key={i}>
          {tx(SRC[i]!.ref)}
          <br />
          <a href={SRC[i]!.url} target="_blank" rel="noopener">
            {SRC[i]!.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
          </a>
        </li>
      ))}
    </ul>
  </div>
);
const Etat = ({ s }: { s: number }) => (
  <span class="etat" aria-label={t('s' + s)}>
    {[1, 2, 3].map((k) => (
      <i key={k} class={k <= s ? 'p' : ''} />
    ))}
  </span>
);

export function Carnet() {
  const s = save.value!,
    w = where.value,
    G = goal.value,
    n = Object.keys(s.know).length,
    bag = s.bag.length + Object.keys(world().flags).filter((f) => f.startsWith('i:')).length;
  const L = (n: Parameters<typeof open>[0], k: string, x?: string | number) => (
    <button onClick={() => open(n)}>
      <span>{t(k)}</span>
      {x !== undefined && <small>{x}</small>}
    </button>
  );
  return (
    <Page title={t('carnet')} onBack={closeAll}>
      {G && (
        <p class="faible" style={{ marginBottom: '16px' }}>
          {G.text}
        </p>
      )}
      <nav class="somm">
        {L('savoirs', 'm_savoirs', n)}
        {L('sac', 'm_sac', bag)}
        {L('musee', 'm_musee', s.museum.length)}
        {L('ciel', 'm_ciel')}
        {L('carte', 'm_carte')}
        {L('frise', 'm_frise')}
        {(s.know.sable?.s ?? 0) > 1 && L('labo', 'm_labo')}
        {L('reglages', 'm_reglages')}
        {w !== 'biblio' && (
          <button
            onClick={() => {
              closeAll();
              cmd.home();
            }}
          >
            <span>{t('m_biblio')}</span>
          </button>
        )}
        <button
          onClick={() => {
            closeAll();
            cmd.title();
          }}
        >
          <span>{t('m_titre')}</span>
        </button>
      </nav>
    </Page>
  );
}
export function Savoirs() {
  const K = save.value!.know,
    by = Object.keys(DOM)
      .map((d) => ({ d, l: Object.keys(FACTS).filter((f) => FACTS[f]!.d === d && K[f]) }))
      .filter((g) => g.l.length);
  return (
    <Page title={t('m_savoirs')}>
      {!by.length && <p class="faible">{t('vide_savoirs')}</p>}
      {by.map((g) => (
        <section key={g.d}>
          <h2>{tx(DOM[g.d])}</h2>
          {g.l.map((f) => (
            <button class="lig" key={f} onClick={() => open('savoir', f)}>
              <span>
                <strong>{tx(FACTS[f]!.t)}</strong>
                <small>
                  <Cert c={FACTS[f]!.c} />
                </small>
              </span>
              <Etat s={K[f]!.s} />
            </button>
          ))}
        </section>
      ))}
    </Page>
  );
}
const LABS: Record<string, string> = { friction: 'sable', sable: 'sable', pente: 'sable', levier: 'levier' };
export function Savoir({ arg }: { arg?: string }) {
  const f = FACTS[arg!]!,
    k = save.value!.know[arg!];
  return (
    <Page>
      <p class="faible">{tx(DOM[f.d])}</p>
      <h1>{tx(f.t)}</h1>
      <p style={{ margin: '4px 0 16px' }}>
        <Cert c={f.c} />
      </p>
      <p style={{ fontSize: 'var(--f-l)', lineHeight: 1.45 }}>{tx(f.x)}</p>
      <h2>{t('comment')}</h2>
      <p>{tx(f.how)}</p>
      {f.doubt && (
        <>
          <h2>{t('doute')}</h2>
          <p>{tx(f.doubt)}</p>
        </>
      )}
      {f.use && k?.s === 3 && (
        <>
          <h2>{t('ou_servi')}</h2>
          <p>{tx(f.use)}</p>
        </>
      )}
      <div class="rang" style={{ marginTop: '28px', justifyContent: 'flex-start' }}>
        {LABS[arg!] && (k?.s ?? 0) > 1 && (
          <button
            class="b trait"
            onClick={() => {
              closeAll();
              cmd.lab(LABS[arg!]!);
            }}
          >
            {t('refaire')}
          </button>
        )}
        {(arg === 'friction' || arg === 'pente') && (k?.s ?? 0) > 1 && (
          <button
            class="b trait"
            onClick={() => {
              closeAll();
              cmd.replay('forces');
            }}
          >
            {t('revoir')}
          </button>
        )}
      </div>
      <Src ids={f.src} />
    </Page>
  );
}
export function Sac() {
  const s = save.value!,
    F = world().flags,
    C = Object.keys(E.clues).filter((c) => F['i:' + c]);
  return (
    <Page title={t('m_sac')}>
      {!C.length && !s.bag.length && <p class="faible">{t('vide_sac')}</p>}
      {s.bag.map((b, i) => (
        <div class="lig" key={b + i}>
          <span>
            <strong>{t('b_' + b)}</strong>
          </span>
        </div>
      ))}
      {C.map((c) => (
        <div class="lig" key={c}>
          <span>
            <strong>{tx(E.clues[c]!.t)}</strong>
            <small>{tx(E.clues[c]!.x)}</small>
          </span>
        </div>
      ))}
      {C.length === 5 && !F.relie && (
        <button class="b plein" style={{ marginTop: '24px' }} onClick={() => open('relier')}>
          {t('v_deduire')}
        </button>
      )}
    </Page>
  );
}
export function Musee() {
  const have = save.value!.museum,
    all = Object.keys(ITEMS),
    P = Object.keys(PEOPLE).filter((p) => PEOPLE[p]!.src);
  const [im, setIm] = useState<Record<string, string>>({});
  useEffect(() => {
    let on = true;
    void (async () => {
      for (const i of have) {
        const u = await thumb(i);
        if (!on) return;
        setIm((m) => ({ ...m, [i]: u }));
      }
    })();
    return () => {
      on = false;
    };
  }, []);
  return (
    <Page title={t('m_musee')}>
      {!have.length && <p class="faible">{t('vide_musee')}</p>}
      <div class="grille">
        {all
          .filter((i) => !ITEMS[i]!.ana || have.includes(i))
          .sort((a, b) => Number(have.includes(b)) - Number(have.includes(a)))
          .map((i) =>
            have.includes(i) ? (
              <button key={i} onClick={() => open('objet', i)}>
                <span class="vig">{im[i] && <img src={im[i]} alt="" />}</span>
                <strong>{tx(ITEMS[i]!.t)}</strong>
              </button>
            ) : (
              <div key={i} class="vide">
                <span class="vig" />
                <strong>?</strong>
              </div>
            ),
          )}
      </div>
      <h2>{t('qui_etaient')}</h2>
      {P.map(
        (p) =>
          (p === 'kheops' || save.value!.seen['p:' + p] || world().done.includes(PEOPLE[p]!.after ?? '')) && (
            <div class="lig" key={p} style={{ alignItems: 'flex-start' }}>
              <span>
                <strong>{tx(PEOPLE[p]!.n)}</strong>
                <small>{tx(PEOPLE[p]!.r)}</small>
                <p style={{ marginTop: '6px' }}>{tx(PEOPLE[p]!.x)}</p>
                <p style={{ marginTop: '6px' }}>
                  <Cert c={PEOPLE[p]!.c} />
                </p>
              </span>
            </div>
          ),
      )}
    </Page>
  );
}
export function Objet({ arg }: { arg?: string }) {
  const it = ITEMS[arg!]!,
    w = where.value;
  useEffect(() => {
    cmd.view(arg!);
    return () => cmd.view(null);
  }, []);
  void w;
  return (
    <div class="vue">
      <div class="haut">
        <button class="rondb" onClick={back} aria-label={t('retour')}>
          <I n="retour" />
        </button>
      </div>
      <div class="bas">
        <div>
          <Cert c={it.ana ? 'ana' : it.c} />
          <h1>{tx(it.t)}</h1>
          <p class="faible">{tx(it.p)}</p>
          <p style={{ marginTop: '10px' }}>{tx(it.x)}</p>
          {it.f
            .filter((f) => save.value!.know[f])
            .map((f) => (
              <button key={f} class="lig" onClick={() => open('savoir', f)}>
                <I n="etoile" />
                <span>{tx(FACTS[f]!.t)}</span>
              </button>
            ))}
          <Src ids={it.src} />
        </div>
      </div>
    </div>
  );
}
/* Ciel : chaque domaine est une constellation, chaque savoir une étoile. */
const SKY: Record<string, [number, number][]> = {
  physique: [
    [0.2, 0.16],
    [0.34, 0.1],
    [0.45, 0.19],
    [0.3, 0.27],
    [0.16, 0.29],
  ],
  construction: [
    [0.66, 0.1],
    [0.8, 0.15],
    [0.86, 0.27],
    [0.7, 0.24],
  ],
  ecriture: [
    [0.14, 0.44],
    [0.27, 0.39],
    [0.4, 0.45],
    [0.33, 0.55],
    [0.18, 0.56],
  ],
  echanges: [
    [0.63, 0.4],
    [0.76, 0.46],
  ],
  navigation: [
    [0.6, 0.6],
    [0.78, 0.63],
  ],
  vie: [[0.4, 0.69]],
};
export function Ciel() {
  const r = useRef<HTMLCanvasElement>(null),
    K = save.value!.know,
    [sel, setSel] = useState<string | null>(null),
    pts = useRef<{ f: string; x: number; y: number }[]>([]);
  useEffect(() => {
    const c = r.current!,
      d = Math.min(2, devicePixelRatio),
      W = innerWidth,
      H = innerHeight;
    c.width = W * d;
    c.height = H * d;
    const g = c.getContext('2d')!;
    let id = 0;
    const wide = W > H,
      X = (x: number) => (wide ? W * (0.14 + x * 0.72) : W * x),
      foot = c.parentElement!.querySelector<HTMLElement>('.txt')!.offsetHeight + 46,
      Y = (y: number) => 122 + ((y - 0.1) / 0.6) * (H - 122 - foot);
    const bg = Array.from(
      { length: 170 },
      (_, i) => [((i * 97.13) % 100) / 100, ((i * 57.77) % 100) / 100, 0.3 + ((i * 13.7) % 10) / 12] as const,
    );
    pts.current = Object.entries(SKY).flatMap(([dm, p]) =>
      Object.keys(FACTS)
        .filter((f) => FACTS[f]!.d === dm)
        .map((f, i) => ({ f, x: X(p[i]![0]), y: Y(p[i]![1]) })),
    );
    const draw = (now: number) => {
      id = requestAnimationFrame(draw);
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, W, H);
      for (const [x, y, s] of bg) {
        g.globalAlpha = 0.25 + 0.2 * Math.sin(now / 900 + x * 60);
        g.fillStyle = '#b4bfe3';
        g.beginPath();
        g.arc(x * W, y * H, s, 0, 7);
        g.fill();
      }
      for (const dm of Object.keys(SKY)) {
        const l = pts.current.filter((p) => FACTS[p.f]!.d === dm);
        g.globalAlpha = 1;
        g.lineWidth = 1;
        for (let i = 1; i < l.length; i++) {
          const a = l[i - 1]!,
            b = l[i]!,
            on = K[a.f] && K[b.f];
          g.strokeStyle = on ? 'rgba(255,217,138,.55)' : 'rgba(180,191,227,.16)';
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
        const t0 = l[0];
        if (t0) {
          const cx = l.reduce((s, p) => s + p.x, 0) / l.length,
            my = Math.min(...l.map((p) => p.y));
          g.fillStyle = l.some((p) => K[p.f]) ? 'rgba(245,242,232,.9)' : 'rgba(180,191,227,.5)';
          g.font = '15px Glyphic';
          g.textAlign = 'center';
          g.fillText(tx(DOM[dm]), cx, my - 16);
        }
        for (const p of l) {
          const k = K[p.f]?.s ?? 0,
            R = k ? 3 + k * 1.6 : 2.4,
            tw = 1 + 0.12 * Math.sin(now / 500 + p.x);
          if (k) {
            const q = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 5 * tw);
            q.addColorStop(0, 'rgba(255,230,170,.9)');
            q.addColorStop(0.25, 'rgba(255,217,138,.35)');
            q.addColorStop(1, 'rgba(255,217,138,0)');
            g.fillStyle = q;
            g.beginPath();
            g.arc(p.x, p.y, R * 5 * tw, 0, 7);
            g.fill();
            g.fillStyle = '#fff6dd';
            g.beginPath();
            g.arc(p.x, p.y, R, 0, 7);
            g.fill();
          } else {
            g.strokeStyle = 'rgba(180,191,227,.6)';
            g.beginPath();
            g.arc(p.x, p.y, R, 0, 7);
            g.stroke();
          }
          if (sel === p.f) {
            g.strokeStyle = '#ffd98a';
            g.lineWidth = 1.5;
            g.beginPath();
            g.arc(p.x, p.y, R * 3.4, 0, 7);
            g.stroke();
            g.lineWidth = 1;
          }
        }
      }
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [sel]);
  const n = Object.keys(K).length,
    m = Object.keys(FACTS).length,
    f = sel ? FACTS[sel] : null;
  return (
    <div class="cielv touch">
      <canvas
        ref={r}
        onClick={(e) => {
          let b: string | null = null,
            bd = 40;
          for (const p of pts.current) {
            const q = Math.hypot(p.x - e.clientX, p.y - e.clientY);
            if (q < bd) {
              bd = q;
              b = p.f;
            }
          }
          if (b) sfx('touche', { v: 0.25 });
          setSel(b);
        }}
        role="img"
        aria-label={t('ciel_n', { n, m })}
      />
      <div class="tetep" style={{ background: 'none' }}>
        <button class="rondb" onClick={back} aria-label={t('retour')}>
          <I n="retour" />
        </button>
      </div>
      <div class="txt">
        {f ? (
          K[sel!] ? (
            <button class="b trait" onClick={() => open('savoir', sel!)}>
              {tx(f.t)}
            </button>
          ) : (
            <p class="faible">?</p>
          )
        ) : (
          <>
            <p class="titre" style={{ fontSize: 'var(--f-xl)' }}>
              {t('ciel_n', { n, m })}
            </p>
            <p class="faible">{t('ciel_x')}</p>
          </>
        )}
      </div>
    </div>
  );
}
/* Relier les indices : tirer un fil de l'un à l'autre. */
const POS: Record<string, [number, number]> = {
  piste: [0.22, 0.15],
  jarres: [0.78, 0.13],
  trace: [0.5, 0.47],
  orniere: [0.21, 0.82],
  poutre: [0.79, 0.84],
};
export function Relier() {
  const box = useRef<HTMLDivElement>(null),
    F = world().flags,
    [from, setFrom] = useState<string | null>(null),
    [pt, setPt] = useState<[number, number]>([0, 0]),
    [msg, setMsg] = useState(''),
    [ok, setOk] = useState(false),
    done = E.links.filter((l) => F['l:' + l.r]),
    all = done.length === E.links.length;
  const W = box.current?.clientWidth ?? 340,
    H = 470,
    C = (k: string): [number, number] => [POS[k]![0] * W, POS[k]![1] * H];
  const [im, setIm] = useState<Record<string, string>>({});
  useEffect(() => {
    setIm(Object.fromEntries(Object.keys(POS).map((k) => [k, cmd.sketch(k)])));
  }, []);
  const loc = (e: PointerEvent): [number, number] => {
      const b = box.current!.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    },
    hit = (p: [number, number]) =>
      Object.keys(POS).find((k) => {
        const c = C(k);
        return Math.abs(c[0] - p[0]) < 80 && Math.abs(c[1] - p[1]) < 74;
      });
  const join = (a: string, b: string) => {
    const r = cmd.link(a, b);
    setMsg(r ?? '');
    setOk(!!E.links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a)));
  };
  return (
    <Page title={t('v_deduire')}>
      <p class="faible">{t(all ? 'relier_fin' : 'relier_x')}</p>
      <div
        class="relier"
        ref={box}
        onPointerDown={(e) => {
          const p = loc(e),
            k = hit(p);
          if (!k) return;
          box.current!.setPointerCapture(e.pointerId);
          if (from && from !== k) {
            join(from, k);
            setFrom(null);
            return;
          }
          setFrom(k);
          setPt(p);
          sfx('touche', { v: 0.2 });
        }}
        onPointerMove={(e) => {
          if (from && e.buttons) setPt(loc(e));
        }}
        onPointerUp={(e) => {
          if (!from) return;
          const k = hit(loc(e));
          if (k && k !== from) {
            join(from, k);
            setFrom(null);
          } else if (k === from) setPt(C(from));
          else setFrom(null);
        }}
      >
        <svg aria-hidden="true">
          {done.map((l) => {
            const a = C(l.a),
              b = C(l.b);
            return (
              <path
                key={l.r}
                d={`M${a}Q${(a[0] + b[0]) / 2 + 14} ${(a[1] + b[1]) / 2 + 22} ${b}`}
                stroke="var(--or)"
                stroke-width="3"
                fill="none"
              />
            );
          })}
          {from && (
            <path d={`M${C(from)}L${pt}`} stroke="var(--craie)" stroke-width="2.5" stroke-dasharray="6 6" fill="none" />
          )}
        </svg>
        {Object.keys(POS).map((k) => (
          <button
            key={k}
            class={'idx' + (from === k ? ' pris' : '')}
            style={{ left: POS[k]![0] * 100 + '%', top: POS[k]![1] * 100 + '%' }}
          >
            <i style={im[k] ? { backgroundImage: `url(${im[k]})` } : undefined} />
            {tx(E.clues[k]!.s)}
          </button>
        ))}
      </div>
      <p
        style={{
          minHeight: '4.4em',
          fontSize: 'var(--f-l)',
          lineHeight: 1.4,
          color: ok ? 'var(--or)' : 'var(--craie)',
        }}
        aria-live="polite"
      >
        {msg}
      </p>
      {all && (
        <button class="b plein" onClick={() => closeAll()}>
          {t('fermer')}
        </button>
      )}
    </Page>
  );
}
export function Labo() {
  return (
    <Page title={t('m_labo')}>
      <p class="faible">{t('labo_x')}</p>
      <div class="somm">
        {[
          ['sable', 'labo_sable'],
          ['levier', 'labo_levier'],
          ['charge', 'labo_charge'],
        ]
          .filter(([k]) => (save.value!.know[{ sable: 'sable', levier: 'levier', charge: 'poussee' }[k!]!]?.s ?? 0) > 1)
          .map(([k, n]) => (
            <button
              key={k}
              onClick={() => {
                closeAll();
                cmd.lab(k!);
              }}
            >
              <span>{t(n!)}</span>
            </button>
          ))}
      </div>
    </Page>
  );
}
