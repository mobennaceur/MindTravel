/* Interfaces des expériences et des énigmes. La 3D est jouée par les scènes ; ici, ce que le doigt touche et ce que l'œil lit. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { settings } from '../engine/game/state.ts';
import { t, tx } from '../engine/game/i18n.ts';
import { sfx } from '../engine/audio/audio.ts';
import { clamp } from '../engine/core/math.ts';
import { forces, leverRise, men, RUT } from '../worlds/egypt/physics.ts';
import type { Sand } from '../worlds/egypt/games/sable.ts';
import type { Lever } from '../worlds/egypt/games/levier.ts';
import { GOODS, MERCHANTS, start, worth, type Good, type Merchant } from '../worlds/egypt/games/troc.ts';
import { SIGNS, type SignId } from '../worlds/egypt/games/signes.ts';
import { G } from '../worlds/egypt/signs.ts';
import { Cert } from './app.tsx';
import { I } from './icons.tsx';

type P<T> = { s: T };
const num = (n: number, d = 1) =>
  n.toLocaleString(settings.value.lang === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: d });
const Quit = ({ on, done }: { on: () => void; done?: boolean }) =>
  done ? (
    <button class="b plein fin" style={{ minHeight: '46px', padding: '8px 20px', fontSize: 'var(--f-m)' }} onClick={on}>
      {t('terminer')}
    </button>
  ) : (
    <button class="rondb fin" onClick={on} aria-label={t('fermer')}>
      <I n="fermer" />
    </button>
  );

/* ---- sable et eau ---- */
function Sable({ s }: P<Sand>) {
  const X = (w: number) => 26 + w * 24.6,
    Y = (n: number) => 128 - clamp((n - 20) / 45) * 116,
    last = s.pts[s.pts.length - 1];
  const line = (sl: boolean) => s.pts.filter((p) => p[2] === sl).sort((a, b) => a[0] - b[0]);
  return (
    <div class="jeu">
      <p class="dire" aria-live="polite">
        {t(s.msg, { n: last?.[1] ?? '' })}
      </p>
      <Quit on={s.quit} done={s.done || s.free} />
      <div class="bas">
        <div class="ardoise">
          <svg
            viewBox="0 0 290 157"
            role="img"
            aria-label={line(s.slope)
              .map((p) => `${num(p[0])} : ${p[1]} ${t('hommes')}`)
              .join(', ')}
          >
            <path d="M26 8V128H280" class="axe" />
            <path d={`M26 ${Y(40)}H280`} class="lim" />
            <text x={X(5)} y={Y(40) - 7} text-anchor="middle" class="or">
              {t('limite40')}
            </text>
            <text x="153" y="152" text-anchor="middle">
              {t('eau_dose')}
            </text>
            {[false, true].map((sl) => {
              const l = line(sl);
              return (
                <g key={String(sl)} class={sl === s.slope ? '' : 'pale'}>
                  {l.length > 1 && <path d={'M' + l.map((p) => `${X(p[0])} ${Y(p[1])}`).join('L')} class="courbe" />}
                  {l.map((p) => (
                    <circle key={p[0]} cx={X(p[0])} cy={Y(p[1])} r="5" class="pt" />
                  ))}
                </g>
              );
            })}
            <path d={`M${X(s.w)} 128v8`} class="cur" />
            <path d={`M${X(s.w) - 5} 137h10l-5 -7z`} class="curf" />
            {s.n && (
              <>
                <circle cx={X(s.w)} cy={Y(s.n)} r="8" class="vif" />
                <text
                  x={clamp(X(s.w), 40, 250)}
                  y={Y(s.n) - 13 < 12 ? Y(s.n) + 22 : Y(s.n) - 13}
                  text-anchor="middle"
                  class="gros"
                >
                  {s.n}
                </text>
              </>
            )}
          </svg>
        </div>
        <div class="rang">
          <button class="b nu" onClick={s.dry}>
            {t('sable_neuf')}
          </button>
          <button
            class="tenir"
            onPointerDown={(e) => {
              (e.target as Element).setPointerCapture(e.pointerId);
              s.pour(true);
            }}
            onPointerUp={() => s.pour(false)}
            onPointerCancel={() => s.pour(false)}
            onKeyDown={(e) => e.key === ' ' && s.pour(true)}
            onKeyUp={() => s.pour(false)}
          >
            <I n="eau" />
            {t('verser')}
          </button>
          <button class="b nu" onClick={s.tilt}>
            {t(s.slope ? 'en_pente' : 'a_plat')}
          </button>
        </div>
      </div>
    </div>
  );
}
/* ---- levier ---- */
function Levier({ s }: P<Lever>) {
  const F = clamp(s.men / 6),
    h = leverRise(s.d) * 100,
    n = s.men < 1 ? 1 : Math.ceil(s.men * 2) / 2;
  return (
    <div class="jeu">
      <p class="dire" aria-live="polite">
        {t(s.msg)}
      </p>
      <Quit on={s.quit} done={s.done || s.free} />
      <div class="bas">
        <div class="jauges">
          <div>
            <small>{t('lev_force')}</small>
            <b>{t(n > 1.5 ? 'lev_perss' : 'lev_pers', { n: num(n) })}</b>
            <div class="jg">
              <i style={{ width: F * 100 + '%', background: s.men * 300 > 720 ? 'var(--ana)' : 'var(--etabli)' }} />
              <u style={{ left: (720 / 300 / 6) * 100 + '%' }} />
            </div>
          </div>
          <div>
            <small>{t('lev_haut')}</small>
            <b>{num(h, 0)} cm</b>
            <div class="jg">
              <i
                style={{ width: clamp(h / 40) * 100 + '%', background: h / 100 < RUT ? 'var(--ana)' : 'var(--etabli)' }}
              />
              <u style={{ left: ((RUT * 100) / 40) * 100 + '%' }} />
            </div>
            <small>{t('lev_ornie')}</small>
          </div>
        </div>
      </div>
    </div>
  );
}
/* ---- halage : verser en marchant ---- */
export interface Haul {
  w: number;
  v: number;
  at: number;
  msg: string;
  on: (b: boolean) => void;
  quit: () => void;
}
function Halage({ s }: P<Haul>) {
  const st = s.w < 3 ? 'sec' : s.w > 7 ? 'boue' : 'bien';
  return (
    <div class="jeu">
      <p class="dire" aria-live="polite">
        {t(s.msg)}
      </p>
      <Quit on={s.quit} />
      <div class="bas">
        <div class="humid">
          <div class="jg gr">
            <s style={{ left: '34%', width: '32%' }} />
            <u class="aig" style={{ left: clamp(s.w / 10) * 100 + '%' }} />
          </div>
          <p style={{ textAlign: 'center', color: st === 'bien' ? 'var(--etabli)' : 'var(--hypothese)' }}>
            {t('hal_' + st)}
          </p>
        </div>
        <button
          class="tenir large"
          onPointerDown={(e) => {
            (e.target as Element).setPointerCapture(e.pointerId);
            s.on(true);
          }}
          onPointerUp={() => s.on(false)}
          onPointerCancel={() => s.on(false)}
          onKeyDown={(e) => e.key === ' ' && s.on(true)}
          onKeyUp={() => s.on(false)}
        >
          <I n="eau" />
          {t('verser')}
        </button>
        <div class="jg fin2" aria-hidden="true">
          <i style={{ width: s.at * 100 + '%', background: 'var(--or)' }} />
        </div>
      </div>
    </div>
  );
}
/* ---- forces : le dessin à la craie ---- */
function Forces({ s }: P<{ end: () => void }>) {
  const [k, setK] = useState(1),
    [w, setW] = useState(0),
    [deg, setDeg] = useState(0),
    a = (deg * Math.PI) / 180,
    f = forces(w, a),
    Q = 0.0047,
    n = men(w, a);
  const A = ({
    x,
    y,
    dx,
    dy,
    c,
    l,
    lx = 8,
    ly = 0,
    mid = false,
  }: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    c: string;
    l: string;
    lx?: number;
    ly?: number;
    mid?: boolean;
  }) => {
    const L = Math.hypot(dx, dy);
    if (L < 4) return null;
    const ux = dx / L,
      uy = dy / L,
      ex = x + dx,
      ey = y + dy;
    return (
      <g style={{ color: c }}>
        <path
          d={`M${x} ${y}L${ex - ux * 9} ${ey - uy * 9}`}
          stroke="currentColor"
          stroke-width="5"
          stroke-linecap="round"
          fill="none"
        />
        <path
          d={`M${ex} ${ey}L${ex - ux * 15 - uy * 8} ${ey - uy * 15 + ux * 8}L${ex - ux * 15 + uy * 8} ${ey - uy * 15 - ux * 8}Z`}
          fill="currentColor"
        />
        <text
          x={mid ? (x + ex) / 2 + lx : ex + lx}
          y={ey + ly}
          fill="currentColor"
          class="gros"
          text-anchor={mid ? 'middle' : 'start'}
        >
          {l}
        </text>
      </g>
    );
  };
  const cx = 178,
    cy = 214,
    c = Math.cos(a),
    q = Math.sin(a),
    R = `rotate(${deg} ${cx} ${cy + 46})`;
  /** Vecteur du repère de la pente vers celui de l'écran. */ const T = (dx: number, dy: number): [number, number] => [
    dx * c - dy * q,
    dx * q + dy * c,
  ];
  const fr = T(f.F * Q, 0),
    pl = T(-f.pull * Q, 0),
    nn = T(0, -f.N * Q),
    sl = T(f.T * Q, 0);
  return (
    <div class="jeu carta">
      <p class="dire" aria-live="polite">
        {t('for_' + k)}
      </p>
      <Quit on={s.end} done={k === 4} />
      <svg class="craie" viewBox="0 0 360 440" aria-hidden="true">
        <g transform={R}>
          <path d="M-80 260H440" stroke="var(--craie)" stroke-width="3" />
          {Array.from({ length: 22 }, (_, i) => (
            <path key={i} d={`M${-70 + i * 24} 262l-12 15`} stroke="var(--craie)" stroke-width="1.5" opacity=".45" />
          ))}
          <path
            d="M122 256H236L250 240M130 246V256M226 246V256"
            stroke="#d9a066"
            stroke-width="6"
            fill="none"
            stroke-linecap="round"
            transform="translate(372 0) scale(-1 1)"
          />
          <path
            d="M134 174h90v70h-90z"
            fill="rgb(245 242 232 / .12)"
            stroke="var(--craie)"
            stroke-width="3"
            stroke-linejoin="round"
          />
          <path d="M148 190l24 0M190 204l22 0M150 226l30 0" stroke="var(--craie)" stroke-width="1.5" opacity=".5" />
          {w > 0 && <path d={`M-60 262H440`} stroke="#6fb7d6" stroke-width={2 + w * 0.8} opacity=".55" />}
        </g>
        <A x={cx} y={cy} dx={0} dy={f.P * Q} c="var(--craie)" l={t('f_poids')} />
        {k >= 2 && (
          <>
            <A x={cx} y={cy + 6} dx={nn[0]} dy={nn[1]} c="#8d9bd0" l={t('f_sol')} />
            <A
              x={cx + 46 * c}
              y={cy + 38 + 46 * q}
              dx={fr[0]}
              dy={fr[1]}
              c="var(--ocre)"
              l={t('f_frot')}
              mid
              lx={18}
              ly={34}
            />
          </>
        )}
        {k >= 3 && deg > 0.4 && (
          <A
            x={cx + 46 * c}
            y={cy - 8 + 46 * q}
            dx={sl[0]}
            dy={sl[1]}
            c="var(--debattu)"
            l={t('f_pente')}
            lx={9}
            ly={5}
          />
        )}
        {k >= 4 && (
          <A
            x={cx - 48 * c}
            y={cy + 18 - 48 * q}
            dx={pl[0]}
            dy={pl[1]}
            c="var(--or)"
            l={t('f_tire')}
            mid
            lx={-6}
            ly={-14}
          />
        )}
      </svg>
      <div class="bas">
        {k >= 4 && (
          <p style={{ fontSize: 'var(--f-l)', color: n <= 40 ? 'var(--etabli)' : 'var(--ana)', fontWeight: 600 }}>
            {n <= 40 ? t('for_ok') : t('for_non', { n })}
          </p>
        )}
        <div class="curs">
          {k >= 2 && (
            <label>
              <span>{t('eau')}</span>
              <input
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={w}
                onInput={(e) => setW(+(e.target as HTMLInputElement).value)}
              />
            </label>
          )}
          {k >= 3 && (
            <label>
              <span>
                {t('pente')} {num(Math.tan(a) * 100, 0)} %
              </span>
              <input
                type="range"
                min="0"
                max="16"
                step="0.2"
                value={deg}
                onInput={(e) => setDeg(+(e.target as HTMLInputElement).value)}
              />
            </label>
          )}
        </div>
        {k < 4 && (
          <button
            class="b plein"
            onClick={() => {
              sfx('touche', { v: 0.3 });
              setK(k + 1);
            }}
          >
            {t('suivant')}
          </button>
        )}
      </div>
    </div>
  );
}
/* ---- tracer un signe ---- */
function Tracer({ s }: P<{ list: SignId[]; done: () => void }>) {
  const [i, setI] = useState(0),
    cv = useRef<HTMLCanvasElement>(null),
    st = useRef<{ hit: Uint8Array; path: [number, number][][] }>({ hit: new Uint8Array(0), path: [] }),
    [ok, setOk] = useState(false),
    [p, setP] = useState(0),
    sg = SIGNS[s.list[i]!]!,
    S = Math.min(innerWidth - 36, innerHeight * 0.48, 420);
  const pts = useMemo(() => sg.pts, [i]);
  const draw = () => {
    const c = cv.current;
    if (!c) return;
    const d = Math.min(2, devicePixelRatio),
      g = c.getContext('2d')!;
    c.width = S * d;
    c.height = S * d;
    g.scale(d, d);
    g.fillStyle = '#cdb184';
    g.beginPath();
    g.roundRect(0, 0, S, S, 26);
    g.fill();
    for (let k = 0; k < 900; k++) {
      g.fillStyle = k % 2 ? 'rgba(255,240,205,.32)' : 'rgba(110,80,45,.22)';
      g.fillRect((k * 73.7) % S, (k * 41.3 + k * k * 0.13) % S, 1.6, 1.6);
    }
    g.font = `${S * sg.size}px Hiero`;
    g.textAlign = 'center';
    g.fillStyle = ok ? 'rgba(74,45,22,.9)' : 'rgba(92,62,32,.16)';
    g.fillText(sg.g, S * (0.5 + sg.dx), S * sg.base);
    g.lineCap = g.lineJoin = 'round';
    for (const l of st.current.path) {
      for (const [w, col, o] of [
        [17, 'rgba(255,240,210,.55)', 1.5],
        [15, 'rgba(104,72,38,.62)', 0],
      ] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        l.forEach(([x, y], k) => (k ? g.lineTo(x + o, y + o) : g.moveTo(x + o, y + o)));
        g.stroke();
      }
    }
    if (!ok)
      pts.forEach(([x, y], k) => {
        if (st.current.hit[k]) return;
        g.fillStyle = '#5c3e20';
        g.beginPath();
        g.arc(x * S, y * S, 2.6, 0, 7);
        g.fill();
      });
  };
  useEffect(() => {
    st.current = { hit: new Uint8Array(pts.length), path: [] };
    setOk(false);
    setP(0);
    void document.fonts.load('60px Hiero', sg.g).then(draw);
  }, [i]);
  useEffect(draw, [ok]);
  const loc = (e: PointerEvent): [number, number] => {
    const b = cv.current!.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const mark = ([x, y]: [number, number]) => {
    const h = st.current.hit,
      R = 0.062 * S;
    let n = 0;
    pts.forEach(([a, b], k) => {
      if (!h[k] && Math.hypot(a * S - x, b * S - y) < R) h[k] = 1;
      n += h[k]!;
    });
    setP(n / pts.length);
    if (n / pts.length > 0.93 && !ok) {
      setOk(true);
      sfx('gagne', { v: 0.35 });
    }
  };
  return (
    <div class="jeu carta">
      <p class="dire" aria-live="polite">
        {ok ? t(sg.x) : p > 0.45 ? t('tr_encore') : t('tr_1')}
      </p>
      <canvas
        ref={cv}
        class="sablier"
        style={{ width: `${S}px`, height: `${S}px` }}
        role="img"
        aria-label={t(sg.x)}
        onPointerDown={(e) => {
          if (ok) return;
          cv.current!.setPointerCapture(e.pointerId);
          const q = loc(e);
          st.current.path.push([q]);
          mark(q);
          draw();
          sfx('signe', { v: 0.12 });
        }}
        onPointerMove={(e) => {
          if (ok || !e.buttons) return;
          const q = loc(e),
            l = st.current.path[st.current.path.length - 1];
          if (!l) return;
          const z = l[l.length - 1]!;
          if (Math.hypot(z[0] - q[0], z[1] - q[1]) < 3) return;
          l.push(q);
          mark(q);
          draw();
        }}
      />
      <div class="bas">
        <div class="pas">
          {s.list.map((_, k) => (
            <i key={k} class={k < i || (k === i && ok) ? 'p' : ''} />
          ))}
        </div>
        {ok ? (
          <button
            class="b plein"
            onClick={() => {
              if (i + 1 < s.list.length) setI(i + 1);
              else s.done();
            }}
          >
            {t('suivant')}
          </button>
        ) : (
          <button
            class="b nu"
            onClick={() => {
              st.current = { hit: new Uint8Array(pts.length), path: [] };
              setP(0);
              draw();
            }}
          >
            {t('gr_vider')}
          </button>
        )}
      </div>
    </div>
  );
}
const SND: Record<string, { fr: string; en: string }> = {
  kh: { fr: 'kh', en: 'kh' },
  w: { fr: 'ou', en: 'u' },
  f: { fr: 'f', en: 'f' },
  r: { fr: 'r', en: 'r' },
  n: { fr: 'n', en: 'n' },
};
const Glyph = ({ g, flip }: { g: keyof typeof G; flip?: boolean }) => (
  <span class="hi" style={{ transform: flip ? 'scaleX(-1)' : undefined, display: 'inline-block' }}>
    {G[g]}
  </span>
);
/* ---- lire une marque ---- */
function Lire({
  s,
}: P<{ signs: (keyof typeof G)[]; flip: boolean; before?: 'crown' | 'falcon'; end: (ok: boolean) => void }>) {
  const order = s.flip ? [...s.signs].reverse() : s.signs,
    n = s.signs.length,
    [got, setGot] = useState<number[]>([]),
    [msg, setMsg] = useState('li_1'),
    [r, setR] = useState<null | boolean>(null);
  const read = got.map((v) => SND[order[v]!]![settings.value.lang]).join(', ');
  const tap = (v: number) => {
    if (r !== null || got.includes(v)) return;
    const want = s.flip ? n - 1 - got.length : got.length;
    if (v !== want) {
      setMsg('li_sens');
      setGot([]);
      sfx('non', { v: 0.4 });
      return;
    }
    sfx('indice', { v: 0.35, r: 1 + got.length * 0.12 });
    const q = [...got, v];
    setGot(q);
    setMsg('li_1');
    if (q.length === n) {
      const ok = s.signs.join() === 'kh,w,f,w';
      setR(ok);
      if (ok) sfx('gagne', { v: 0.45 });
    }
  };
  return (
    <div class="jeu">
      <p class="dire" aria-live="polite">
        {r === null
          ? t(msg)
          : r
            ? t('li_oui')
            : t('li_non', { x: s.signs.map((g) => SND[g]![settings.value.lang]).join(', ') })}
      </p>
      <div class="marque2">
        {!s.flip && s.before && (
          <i class="av">
            <Av k={s.before} />
          </i>
        )}
        <div class="boucle">
          {order.map((g, v) => (
            <button
              key={v}
              class={got.includes(v) ? 'lu' : ''}
              onClick={() => tap(v)}
              aria-label={SND[g]![settings.value.lang]}
            >
              <Glyph g={g} flip={s.flip} />
              <small>{got.includes(v) ? SND[g]![settings.value.lang] : ''}</small>
            </button>
          ))}
        </div>
        {s.flip && s.before && (
          <i class="av">
            <Av k={s.before} flip />
          </i>
        )}
      </div>
      <div class="bas">
        <p class="faible" style={{ minHeight: '24px' }}>
          {read}
        </p>
        {r !== null ? (
          <button class="b plein" onClick={() => s.end(r)}>
            {t(r ? 'noter' : 'li_autre')}
          </button>
        ) : (
          <button class="b nu" onClick={() => s.end(false)}>
            {t('fermer')}
          </button>
        )}
      </div>
    </div>
  );
}
const Av = ({ k, flip }: { k: 'crown' | 'falcon'; flip?: boolean }) =>
  k === 'falcon' ? (
    <Glyph g="falcon" flip={flip} />
  ) : (
    <svg viewBox="0 0 62 100" style={{ height: '1em', transform: flip ? 'scaleX(-1)' : undefined }} fill="currentColor">
      <path d="M6 100C2 80 10 64 20 48 26 36 24 24 27 12 29 0 42 0 43 12 45 30 50 50 56 66 60 80 58 92 54 100Z" />
    </svg>
  );
/* ---- composer le cartouche ---- */
interface Tile {
  g: keyof typeof G;
  flip: boolean;
}
function Graver({ s }: P<{ end: (ok: boolean) => void }>) {
  const [sl, setSl] = useState<(Tile | null)[]>([null, null, null, null]),
    [msg, setMsg] = useState('gr_1'),
    [done, setDone] = useState(false),
    TRAY: (keyof typeof G)[] = ['f', 'w', 'n', 'kh', 'w', 'r'];
  const used = (k: number) => {
    const g = TRAY[k]!,
      nth = TRAY.slice(0, k + 1).filter((x) => x === g).length;
    return sl.filter((x) => x?.g === g).length >= nth;
  };
  const put = (g: keyof typeof G) => {
    const i = sl.indexOf(null);
    if (i < 0 || done) return;
    const q = [...sl];
    q[i] = { g, flip: false };
    setSl(q);
    sfx('burin', { v: 0.2 });
  };
  const turn = (i: number) => {
    if (done) return;
    const q = [...sl],
      z = q[i];
    if (!z) return;
    if (z.flip) q[i] = null;
    else q[i] = { ...z, flip: true };
    setSl(q);
    sfx('touche', { v: 0.3 });
  };
  const check = () => {
    const g = sl.map((x) => x!.g),
      beasts = sl.filter((x) => x!.g === 'w' || x!.g === 'f'),
      all = g.slice().sort().join() === 'f,kh,w,w';
    if (!all) setMsg('gr_faux');
    else {
      const R = beasts.every((x) => x!.flip),
        Lf = beasts.every((x) => !x!.flip),
        rd = R ? [...g].reverse().join() : g.join(),
        ok = rd === 'kh,w,f,w';
      if (!R && !Lf) setMsg('gr_ordre');
      else if (!ok) setMsg('gr_ordre');
      else if (!R) setMsg('gr_dos');
      else {
        setMsg('gr_ok');
        setDone(true);
        sfx('gagne', { v: 0.5, wet: 0.4 });
        return;
      }
    }
    sfx('non', { v: 0.4 });
  };
  return (
    <div class="jeu carta">
      <p class="dire" aria-live="polite">
        {t(msg)}
      </p>
      {!done && <Quit on={() => s.end(false)} />}
      <div class={'dallev' + (done ? ' or' : '')}>
        <div class="boucle grav">
          {sl.map((x, i) => (
            <button key={i} onClick={() => turn(i)} aria-label={x ? SND[x.g]![settings.value.lang] : '…'}>
              {x && <Glyph g={x.g} flip={x.flip} />}
            </button>
          ))}
        </div>
        <p class="versport">
          {t('gr_port')}
          <I n="suite" />
        </p>
      </div>
      <div class="bas">
        {done ? (
          <button class="b plein" onClick={() => s.end(true)}>
            {t('gr_valider')}
          </button>
        ) : (
          <>
            <div class="plateau">
              {TRAY.map((g, k) => (
                <button key={k} disabled={used(k)} onClick={() => put(g)} aria-label={SND[g]![settings.value.lang]}>
                  <Glyph g={g} />
                  <small>{SND[g]![settings.value.lang]}</small>
                </button>
              ))}
            </div>
            <div class="rang">
              <button
                class="b nu"
                onClick={() => {
                  setSl([null, null, null, null]);
                  setMsg('gr_1');
                }}
              >
                {t('gr_vider')}
              </button>
              <button class="b plein" disabled={sl.includes(null)} onClick={check}>
                {t('ok_verif')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
/* ---- troc ---- */
export interface Trade {
  who: Merchant;
  bag: Partial<Record<Good, number>>;
  seen: Good[];
  save: (bag: Partial<Record<Good, number>>, seen: Good[]) => void;
  end: () => void;
}
const Pic = ({ g }: { g: Good }) => (
  <svg viewBox="0 0 48 48" class="pic" aria-hidden="true">
    {GOODS[g].art.map(([d, f], i) => (
      <path key={i} d={d} fill={f} />
    ))}
  </svg>
);
function Troc({ s }: P<Trade>) {
  const M = MERCHANTS[s.who],
    [bag, setBag] = useState(s.bag),
    [seen, setSeen] = useState(s.seen),
    [me, setMe] = useState<Partial<Record<Good, number>>>({}),
    [him, setHim] = useState<Partial<Record<Good, number>>>({}),
    [msg, setMsg] = useState<[string, string]>(['tq_pose', '']),
    n = tx(M.n);
  const a = worth(me),
    b = worth(him),
    full = a > 0 && b > 0,
    st = !full ? 0 : a < b ? -1 : a === b ? 1 : 2;
  const face = st === -1 ? 'tq_moins' : st === 1 ? 'tq_egal' : st === 2 ? 'tq_plus' : null;
  const mv = (f: typeof setMe, o: Partial<Record<Good, number>>, g: Good, d: number) => {
    const q = { ...o, [g]: (o[g] ?? 0) + d };
    if (!q[g]) delete q[g];
    f(q);
    sfx('touche', { v: 0.22 });
  };
  const give = (g: Good) => {
    if (!M.takes.includes(g)) {
      setMsg(['tq_refus', n]);
      sfx('non', { v: 0.3 });
      return;
    }
    setMsg(['', '']);
    mv(setMe, me, g, 1);
  };
  const deal = () => {
    const q = { ...bag };
    for (const g of Object.keys(me) as Good[]) {
      q[g] = (q[g] ?? 0) - me[g]!;
      if (!q[g]) delete q[g];
    }
    for (const g of Object.keys(him) as Good[]) q[g] = (q[g] ?? 0) + him[g]!;
    const z = [
      ...new Set([...seen, ...(st === 1 ? [...(Object.keys(me) as Good[]), ...(Object.keys(him) as Good[])] : [])]),
    ];
    setBag(q);
    setSeen(z);
    setMe({});
    setHim({});
    setMsg(['', '']);
    sfx('gagne', { v: 0.3 });
    s.save(q, z);
  };
  const L = (o: Partial<Record<Good, number>>, on: (g: Good) => void) =>
    (Object.keys(o) as Good[])
      .filter((g) => o[g]! > 0)
      .map((g) => (
        <button key={g} class="bien" onClick={() => on(g)}>
          <Pic g={g} />
          <b>{o[g]! > 1 ? '×' + o[g] : ''}</b>
          <small>
            {t('g_' + g)}
            {seen.includes(g) && <em>{t('tq_vaut', { n: num(GOODS[g].v) })}</em>}
          </small>
        </button>
      ));
  const left: Partial<Record<Good, number>> = {};
  for (const g of Object.keys(bag) as Good[]) left[g] = bag[g]! - (me[g] ?? 0);
  return (
    <div class="jeu">
      <p class="dire" aria-live="polite">
        {face ? t(face, { n }) : msg[0] ? t(msg[0], { n: msg[1] }) : t('tq_pose')}
      </p>
      <button class="rondb fin" onClick={() => s.end()} aria-label={t('fermer')}>
        <I n="fermer" />
      </button>
      <div class="bas troc">
        <small>{t('tq_lui', { n })}</small>
        <div class="natte">
          {L(him, (g) => mv(setHim, him, g, -1))}
          {M.has.map((g) => (
            <button key={'+' + g} class="bien off" onClick={() => mv(setHim, him, g, 1)}>
              <Pic g={g} />
              <small>+ {t('g_' + g)}</small>
            </button>
          ))}
        </div>
        <div class={'fleau s' + st} aria-hidden="true">
          <i />
        </div>
        <small>{t('tq_toi')}</small>
        <div class="natte">
          {L(me, (g) => mv(setMe, me, g, -1))}
          {!Object.keys(me).length && (
            <span class="faible" style={{ padding: '10px' }}>
              …
            </span>
          )}
        </div>
        <div class="reserve">{L(left, give)}</div>
        <div class="rang">
          <button
            class="b nu"
            onClick={() => {
              setBag(start());
              setMe({});
              setHim({});
              setMsg(['', '']);
              s.save(start(), seen);
            }}
          >
            {t('tq_reprendre')}
          </button>
          <button class="b plein" disabled={st < 1} onClick={deal}>
            {t('tq_ok')}
          </button>
        </div>
      </div>
    </div>
  );
}
/* ---- charger la barge, naviguer ---- */
export interface Load {
  n: number;
  free: number;
  heel: number;
  trim: number;
  msg: string;
  ok: boolean;
  lab: boolean;
  end: () => void;
}
function Charge({ s }: P<Load>) {
  return (
    <div class="jeu">
      <p class="dire" aria-live="polite">
        {t(s.msg, { n: num(s.free * 100, 0) })}
      </p>
      {s.lab && <Quit on={s.end} done />}
      <div class="bas">
        <div class="jauges">
          <div>
            <small>{t('ch_bord')}</small>
            <b style={{ color: s.free < 0.35 ? 'var(--ana)' : undefined }}>{num(s.free * 100, 0)} cm</b>
            <div class="jg">
              <i
                style={{
                  width: clamp(s.free / 1) * 100 + '%',
                  background: s.free < 0.35 ? 'var(--ana)' : 'var(--etabli)',
                }}
              />
              <u style={{ left: '35%' }} />
            </div>
          </div>
          <div>
            <small>{t('ch_n', { n: s.n })}</small>
            <svg viewBox="-60 -18 120 34" class="niveau" aria-hidden="true">
              <path d="M-54 6h108" stroke="#6fb7d6" stroke-width="2" />
              <g transform={`rotate(${clamp(s.heel, -20, 20)})`}>
                <path d="M-34 -6C-30 12 -18 14 0 14S30 12 34 -6Z" fill="none" stroke="var(--craie)" stroke-width="3" />
              </g>
            </svg>
          </div>
        </div>
        {s.ok && !s.lab && (
          <button class="b plein" onClick={s.end}>
            {t('partir')}
          </button>
        )}
      </div>
    </div>
  );
}
export interface Nile {
  sail: boolean;
  msg: string;
  /** Part du trajet accomplie, de 0 à 1. */ left: number;
  to: string;
  toggle: () => void;
  quit: () => void;
  ask: null | { sign: 'sail' | 'boat'; pick: (up: boolean) => void };
}
function Nil({ s }: P<Nile>) {
  if (s.ask)
    return (
      <div class="jeu carta">
        <p class="dire">{t(s.ask.sign === 'sail' ? 'nil_ordre' : 'nil_ordre2')}</p>
        <div class="tablette">
          <b>{t(s.ask.sign === 'sail' ? 'toura' : 'gizeh')}</b>
          <span class="hi">{G[s.ask.sign]}</span>
        </div>
        <div class="bas">
          <p>{t('nil_q')}</p>
          <div class="rang">
            <button class="b trait" onClick={() => s.ask!.pick(true)}>
              {t('nil_hisse')}
            </button>
            <button class="b trait" onClick={() => s.ask!.pick(false)}>
              {t('nil_affale')}
            </button>
          </div>
        </div>
      </div>
    );
  return (
    <div class="jeu">
      <p class="dire" aria-live="polite">
        {t(s.msg)}
      </p>
      <Quit on={s.quit} />
      <div class="bas" style={{ background: 'none', pointerEvents: 'none' }}>
        <div class="rang" style={{ justifyContent: 'space-between' }}>
          <span class="titre" style={{ fontSize: 'var(--f-l)', textShadow: '0 1px 10px rgb(var(--ombre))' }}>
            {t('nil_vers', { x: t(s.to) })}
            <span class="jg trajet" role="progressbar" aria-valuenow={Math.round(clamp(s.left) * 100)}>
              <i style={{ width: clamp(s.left) * 100 + '%', background: 'var(--or)' }} />
            </span>
          </span>
          <button class="tenir" style={{ minWidth: 0 }} aria-pressed={s.sail} onClick={s.toggle}>
            {t(s.sail ? 'nil_affale' : 'nil_hisse')}
          </button>
        </div>
      </div>
    </div>
  );
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
/* ---- un indice examiné, une observation notée ---- */
function Indice({ s }: P<{ t: string; x: string; end: () => void }>) {
  return (
    <div class="jeu">
      <div class="fiche touch">
        <h3>{s.t}</h3>
        <p>{s.x}</p>
        <button class="b plein" style={{ marginTop: '14px' }} onClick={s.end}>
          {t('ok')}
        </button>
      </div>
    </div>
  );
}
/** Une phrase fausse, barrée à la craie rouge, et la bonne écrite dessous. */
function Rature({ s }: P<{ f: string; v: string; c: string; n: number; m: number; end: () => void }>) {
  return (
    <div class="jeu">
      <div class="fiche touch rature">
        <small>{t('faux_n', { n: s.n, m: s.m })}</small>
        <p>
          <s>{s.f}</s>
        </p>
        <p class="vrai">{s.v}</p>
        <Cert c={s.c} />
        <button class="b plein" onClick={s.end}>
          {t('ok')}
        </button>
      </div>
    </div>
  );
}
export const GAMES: Record<string, (p: { s: any }) => preact.JSX.Element> = {
  sable: Sable,
  levier: Levier,
  halage: Halage,
  forces: Forces,
  tracer: Tracer,
  lire: Lire,
  graver: Graver,
  troc: Troc,
  charge: Charge,
  nil: Nil,
  indice: Indice,
  rature: Rature,
};
