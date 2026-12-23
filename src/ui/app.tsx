/* Interface : posée sur la scène, jamais devant sans raison. */
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { cmd, install, skip, update, where } from '../app/bus.ts';
import { stick } from '../engine/core/input.ts';
import { active, bubbles, cinema, marks } from '../engine/world/walk.ts';
import {
  announce,
  back,
  dial,
  dim,
  door,
  game,
  goal,
  claim,
  lens,
  lensAlert,
  notes,
  open,
  PEOPLE,
  place,
  screen,
  sub,
  top,
  tuto,
  veil,
} from '../engine/game/play.ts';
import { save, settings, set, storageOk } from '../engine/game/state.ts';
import { t, tx } from '../engine/game/i18n.ts';
import { sfx, unlock } from '../engine/audio/audio.ts';
import { I, Seal } from './icons.tsx';
import { Creer } from './screens/creer.tsx';
import { Carnet, Ciel, Objet, Musee, Sac, Savoir, Savoirs, Relier, Labo } from './screens/carnet.tsx';
import { Carte, Frise } from './screens/carte.tsx';
import { Credits, Installer, Profils, Reglages } from './screens/reglages.tsx';
import { GAMES } from './games.tsx';

export const Cert = ({ c }: { c: string }) => (
  <span class={'cert c-' + (c === 'anachronisme' ? 'ana' : c)}>
    <Seal c={c === 'anachronisme' ? 'ana' : c} />
    {t('c_' + (c === 'anachronisme' ? 'ana' : c))}
  </span>
);
export const Page = ({
  children,
  title,
  onBack,
}: {
  children: preact.ComponentChildren;
  title?: string;
  onBack?: () => void;
}) => {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    r.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div class="page" ref={r} tabIndex={-1} role="dialog" aria-label={title}>
      <div class="tetep">
        <button class="rondb" onClick={onBack ?? back} aria-label={t('retour')}>
          <I n="retour" />
        </button>
      </div>
      <div class="corps">
        {title && <h1>{title}</h1>}
        {children}
      </div>
    </div>
  );
};

const SPOT_ICON: Record<string, string> = { v_parler: 'parler', v_voir: 'loupe', v_ouvrir: 'porte', v_ferme: 'porte' };
function Hud() {
  const w = where.value,
    a = active.value,
    g = goal.value,
    walking =
      (w === 'biblio' || w === 'gizeh') && !cinema.value && !dial.value && !top.value && !lens.value && !game.value,
    [old, setOld] = useState(false),
    S = settings.value;
  useEffect(() => {
    setOld(false);
    if (!g) return;
    const i = setTimeout(() => setOld(true), 9000);
    return () => clearTimeout(i);
  }, [g?.at]);
  if (w !== 'biblio' && w !== 'gizeh') return null;
  const s = stick.value;
  return (
    <div class={'hud' + (walking ? '' : ' off')} aria-hidden={!walking}>
      {marks.value.map((m) => (
        <i
          key={m.id}
          class={'rep' + (m.on ? ' on' : '')}
          style={{ transform: `translate(${m.x}px,${m.y}px)`, opacity: m.k }}
        />
      ))}
      {bubbles.value.map((b) => (
        <div key={b.id} class="bulle" style={{ transform: `translate(${b.x}px,${b.y}px)`, opacity: b.a }}>
          <span>{b.text}</span>
        </div>
      ))}
      {g && (
        <button
          class={'but' + (old ? ' bref' : '')}
          onClick={() => {
            setOld(false);
            setTimeout(() => setOld(true), 7000);
            cmd.guide();
          }}
          aria-label={g.text}
        >
          <I n="guide" />
          <span>{g.text}</span>
        </button>
      )}
      <button class="rondb menu" onClick={() => open('carnet')} aria-label={t('carnet')}>
        <I n="carnet" />
      </button>
      {!S.simple &&
        (s ? (
          <div class="manche" style={{ left: `${s.x}px`, top: `${s.y}px` }}>
            <i style={{ transform: `translate(${s.dx}px,${s.dy}px)` }} />
          </div>
        ) : (
          <div
            class="manche repos"
            style={{
              [S.lefty ? 'right' : 'left']: 'calc(var(--cote) + 6px)',
              bottom: 'calc(var(--bas) + 14px)',
              margin: 0,
            }}
          >
            <i />
          </div>
        ))}
      <div class="gest">
        {w === 'gizeh' && save.value?.seen.lentille && (
          <button
            class={'verre' + (lensAlert.value ? ' appel' : '')}
            onClick={() => cmd.lens()}
            aria-label={t('lentille')}
          >
            <I n="lentille" />
          </button>
        )}
        {a && (
          <button class="agir" key={a.id} onClick={() => cmd.act()}>
            <b>{tx(a.verb, { qui: a.name ? tx(a.name) : '' })}</b>
            <i>
              <I n={SPOT_ICON[a.id.split(':')[0]!] ?? 'main'} />
            </i>
          </button>
        )}
      </div>
      {tuto.value && <p class="sous">{tuto.value}</p>}
    </div>
  );
}
function Dialogue() {
  const d = dial.value,
    [n, setN] = useState(0),
    full = useRef(false);
  const txt = d?.text ?? '',
    calm = settings.value.calm;
  useEffect(() => {
    if (!d || d.choices) return;
    full.current = false;
    if (calm) {
      setN(9999);
      full.current = true;
      return;
    }
    setN(0);
    let i = 0;
    const h = setInterval(() => {
      i += 2;
      setN(i);
      if (i >= txt.length) {
        full.current = true;
        clearInterval(h);
      }
    }, 28);
    return () => clearInterval(h);
  }, [d?.n]);
  if (!d) return null;
  const next = () => {
      if (d.choices) return;
      if (!full.current) {
        full.current = true;
        setN(9999);
        return;
      }
      sfx('touche', { v: 0.16 });
      d.pick(0);
    },
    w = PEOPLE[d.who];
  return (
    <div class="dial touch" onClick={next} role="dialog" aria-live="polite">
      {w && (
        <div class="qui">
          {tx(w.n)}
          <small>{tx(w.r)}</small>
        </div>
      )}
      <p aria-label={txt}>
        {txt.slice(0, d.choices ? 9999 : n)}
        <span style={{ opacity: 0 }} aria-hidden="true">
          {d.choices ? '' : txt.slice(n)}
        </span>
      </p>
      {d.choices ? (
        <div class="choix">
          {d.choices.map((c, i) => (
            <button
              key={c}
              class={d.leave && i === d.choices!.length - 1 ? 'quit' : ''}
              onClick={(e) => {
                e.stopPropagation();
                d.pick(i);
              }}
            >
              {c}
            </button>
          ))}
        </div>
      ) : (
        <button
          class="suite"
          onClick={(e) => {
            e.stopPropagation();
            next();
          }}
          aria-label={t('suivant')}
        >
          <I n="suite" />
        </button>
      )}
    </div>
  );
}
function Lentille() {
  const l = lens.value;
  if (!l) return null;
  const mv = (e: PointerEvent) => {
    if (e.buttons || e.pointerType === 'touch')
      cmd.lensMove(e.clientX, e.clientY - (e.pointerType === 'touch' ? 70 : 0));
  };
  const c = l.card;
  return (
    <div
      class="lent touch"
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        mv(e);
      }}
      onPointerMove={mv}
      onPointerUp={() => cmd.lensTake()}
    >
      <div
        class="cercle"
        style={{ left: `${l.x}px`, top: `${l.y}px`, width: `${l.r * 2}px`, height: `${l.r * 2}px` }}
      />
      <div class="legende" aria-hidden="true">
        {['etabli', 'hypothese', 'debattu', 'fiction'].map((k) => (
          <Cert key={k} c={k} />
        ))}
      </div>
      {c ? (
        <div class="fiche" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          {c.pr && <p class="dit">{t('faux_dit', { p: c.pr })}</p>}
          <Cert c={c.c} />
          <h3>{c.t}</h3>
          <p>{c.x}</p>
          <div class="rang" style={{ marginTop: '14px', justifyContent: 'flex-start' }}>
            {c.ana ? (
              <button class="b plein" onClick={() => cmd.view('ana:' + c.id)}>
                {t('ana_renvoyer')}
              </button>
            ) : (
              <>
                {c.pr && (
                  <button class="b plein" onClick={() => cmd.lensProof()}>
                    {t('preuve_oui')}
                  </button>
                )}
                <button class={'b ' + (c.pr ? 'nu' : 'trait')} onClick={() => cmd.lensTake()}>
                  {t(c.f ? (c.known ? 'note_deja' : 'noter') : 'ok')}
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <p class="aide">
          {l.hit ? (
            <>
              <Cert c={l.hit.c} />
              <br />
              {l.hit.t}
            </>
          ) : claim.value ? (
            t('faux_dit', { p: claim.value.text })
          ) : (
            t('lent_aide')
          )}
        </p>
      )}
      <button
        class="rondb"
        style={{ position: 'absolute', top: 'var(--haut)', right: 'var(--cote)' }}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={() => cmd.lensClose()}
        aria-label={t('fermer')}
      >
        <I n="fermer" />
      </button>
    </div>
  );
}
function Titre() {
  const s = save.value,
    i = install.value,
    can = i.ios && !i.standalone;
  return (
    <div class="seuil">
      <div class="marque">
        <h1>Mind Travel</h1>
        <p>{t('slogan')}</p>
      </div>
      <div class="pile">
        {s ? (
          <>
            <button
              class="b plein"
              onClick={() => {
                unlock();
                cmd.resume();
              }}
            >
              {t('continuer')}
            </button>
            {can ? (
              <button
                class="b trait"
                onClick={() => {
                  unlock();
                  open('installer');
                }}
              >
                {t('installer')}
              </button>
            ) : (
              <button
                class="b nu"
                onClick={() => {
                  unlock();
                  open('profils');
                }}
              >
                {t('profils')}
              </button>
            )}
          </>
        ) : (
          <>
            {can && (
              <button
                class="b plein"
                onClick={() => {
                  unlock();
                  open('installer');
                }}
              >
                {t('installer')}
              </button>
            )}
            <button
              class={'b ' + (can ? 'trait' : 'plein')}
              onClick={() => {
                unlock();
                cmd.begin();
              }}
            >
              {t('commencer')}
            </button>
          </>
        )}
        {i.prompt && !i.standalone && (
          <button class="b nu" onClick={i.prompt}>
            {t('installer_autre')}
          </button>
        )}
        <div class="seg" role="group" aria-label={t('langue')}>
          {(['fr', 'en'] as const).map((l) => (
            <button key={l} aria-pressed={settings.value.lang === l} onClick={() => set({ lang: l })}>
              {l === 'fr' ? 'Français' : 'English'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
const PAGES: Record<string, (p: { arg?: string }) => preact.JSX.Element | null> = {
  carnet: Carnet,
  savoirs: Savoirs,
  savoir: Savoir,
  sac: Sac,
  musee: Musee,
  objet: Objet,
  ciel: Ciel,
  carte: Carte,
  frise: Frise,
  labo: Labo,
  reglages: Reglages,
  installer: Installer,
  relier: Relier,
  profils: Profils,
  credits: Credits,
};
/** Les annonces se posent sous ce qui occupe déjà le haut de l'écran : objectif, consigne d'un jeu ou légende de la Lentille. */
function Annonces({ page }: { page: boolean }) {
  const box = useRef<HTMLDivElement>(null),
    L = notes.value,
    busy = [goal.value, lens.value?.card, game.value, dial.value];
  useEffect(() => {
    if (!L.length) return;
    const f = requestAnimationFrame(() => {
      let y = 0;
      for (const e of document.querySelectorAll('.hud:not(.off) .but:not(.bref) span, .jeu .dire, .legende'))
        y = Math.max(y, e.getBoundingClientRect().bottom);
      box.current?.style.setProperty('--sous', y ? Math.round(y + 12) + 'px' : '');
    });
    return () => cancelAnimationFrame(f);
  }, [L, ...busy]);
  return (
    <div ref={box} class={'annonces' + (page ? ' sur-page' : '')} aria-live="polite">
      {L.map((n) => (
        <div class="annonce" key={n.id}>
          <I n={n.icon} />
          <span>
            {n.sub && <small>{n.sub}</small>}
            {n.text}
          </span>
        </div>
      ))}
    </div>
  );
}
function App() {
  const S = settings.value,
    w = where.value,
    p = top.value,
    D = door.value,
    G = game.value;
  useEffect(() => {
    const r = document.documentElement;
    r.lang = S.lang;
    r.style.setProperty('--k', String(S.text));
    r.dataset.colors = S.colors ? '1' : '';
    r.dataset.calm = S.calm ? '1' : '';
    r.dataset.lefty = S.lefty ? '1' : '';
  }, [S]);
  useEffect(() => {
    if (!storageOk.value) announce('hors', t('stock_non'));
  }, [storageOk.value]);
  const P = p && PAGES[p.n],
    GameUi = G && GAMES[G.n];
  return (
    <>
      {w === 'titre' && !p && <Titre />}
      {w === 'creer' && <Creer />}
      <Hud />
      {GameUi && !dial.value && !p && <GameUi s={G!.s} />}
      <Lentille />
      <Dialogue />
      {sub.value && !tuto.value && (
        <p class={'sous' + (sub.value.high ? ' haut' : '')} key={sub.value.text} aria-live="polite">
          {sub.value.text}
        </p>
      )}
      {skip.value && (
        <button class="b nu passer" onClick={skip.value}>
          {t('passer')}
        </button>
      )}
      {place.value && (
        <div class="lieu" key={place.value.t}>
          <h2>{place.value.t}</h2>
          <p>{place.value.x}</p>
        </div>
      )}
      {P && <P key={screen.value.length + p!.n + (p!.arg ?? '')} arg={p!.arg} />}
      <Annonces page={!!p} />
      {update.value && w === 'titre' && (
        <div class="annonces" style={{ top: 'auto', bottom: 'calc(var(--bas) + 250px)' }}>
          <button class="annonce" style={{ animation: 'none' }} onClick={update.value}>
            <I n="rejouer" />
            <span>
              <small>{t('maj')}</small>
              {t('maj_b')}
            </span>
          </button>
        </div>
      )}
      <div class={'porte' + (D?.shut ? ' ferme' : '')}>
        <i />
        <i />
        {D && (
          <b>
            {D.t}
            <small>{D.x}</small>
          </b>
        )}
      </div>
      <div class={'noir' + (dim.value ? ' la' : '')} />
      <div class={'voile' + (veil.value ? '' : ' leve')}>
        <p class="titre" style={{ fontSize: 'var(--f-xl)' }}>
          {t('charger')}
        </p>
      </div>
    </>
  );
}
export const mount = (el: HTMLElement) => render(<App />, el);
