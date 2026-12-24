/* L'interface : le moins possible. Trois boutons en jeu, une pancarte, une main qui montre. */
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { render } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { install, offline, update } from '../game/bus.ts';
import { t, tx } from '../game/i18n.ts';
import * as play from '../game/play.ts';
import { cmd, found, sheet, where } from '../game/play.ts';
import { erase, lang, save, set, settings, storageOk } from '../game/state.ts';
import { sfx } from '../sound/audio.ts';
import { find, world } from '../worlds/index.ts';
import SOURCES from '../../content/sources.json';
import { signes } from '../worlds/egypt/alphabet.ts';
import { tone } from '../sound/audio.ts';
import { Icon } from './icons.tsx';

declare const __VERSION__: string;
const tap = (f: () => void) => () => {
  sfx('tap', { v: 0.5 });
  f();
};
/** Bouton rond : une image, un nom pour les lecteurs d'écran. */
const Round = ({ n, label, on, cls = '' }: { n: string; label: string; on: () => void; cls?: string }) => (
  <button class={'rond ' + cls} aria-label={label} onClick={tap(on)}>
    <Icon n={n} />
  </button>
);
const Pill = ({
  n,
  on,
  cls = '',
  children,
}: {
  n?: string;
  on: () => void;
  cls?: string;
  children: ComponentChildren;
}) => (
  <button class={'pilule ' + cls} onClick={tap(on)}>
    {n && <Icon n={n} />}
    <span>{children}</span>
  </button>
);

/* ---------- en jeu ---------- */
function Hud() {
  const w = where.value,
    s = play.steps.value;
  if (w !== 'niveau' && w !== 'libre' && w !== 'vitrine') return null;
  return (
    <header class="haut">
      <Round n="boite" label={t('retour')} on={() => cmd.home()} />
      {w === 'niveau' && s && (
        <ol class="perles" aria-label={`${s.n}/${s.of}`}>
          {Array.from({ length: s.of }, (_, i) => (
            <li key={i} class={i < s.n ? 'faite' : i === s.n ? 'ici' : ''} />
          ))}
        </ol>
      )}
      {w === 'libre' && play.score.value && (
        <p class={'score' + (play.score.value.hot ? ' chaud' : '')} key={play.score.value.v}>
          <b>{play.score.value.v}</b>
          <small>{t('record', { n: play.score.value.best })}</small>
        </p>
      )}
      {w !== 'vitrine' ? <Round n="main" label={t('montre')} on={() => cmd.help()} /> : <i class="vide" />}
    </header>
  );
}
const Tip = () => {
  const k = play.tip.value;
  return (
    <div class="pancarte" role="status" aria-live="polite">
      {k && (
        <p key={k}>
          <span>{t(k)}</span>
        </p>
      )}
    </div>
  );
};
const Tools = () =>
  play.tools.value.length ? (
    <div class="outils">
      {play.tools.value.map((o) => (
        <button
          key={o.k}
          class={'rond petit' + (o.on ? ' pris' : '')}
          aria-label={t('outil_' + o.k)}
          aria-pressed={!!o.on}
          onClick={() => cmd.tool(o.k)}
        >
          <Icon n={o.icon} />
        </button>
      ))}
    </div>
  ) : null;
/** Écrire son prénom : chaque lettre tombe dans l'anneau royal. */
function Nom() {
  const n = play.nom.value;
  if (n === null) return null;
  const L = signes(n);
  return (
    <div class="nom">
      <div class="anneau" aria-label={L.map((g) => g.l).join(' ')}>
        {L.map((g, i) => (
          <button
            key={i + g.g}
            style={{ fontSize: `${Math.min(64, 330 / Math.max(4, L.length))}px` }}
            aria-label={g.l}
            onClick={() => tone(62 + ((g.l.charCodeAt(0) * 5) % 24), 0.6, 'kalimba')}
          >
            {g.g}
          </button>
        ))}
      </div>
      <input
        type="text"
        maxLength={12}
        value={n}
        placeholder={t('prenom')}
        aria-label={t('prenom')}
        autoComplete="off"
        autoCorrect="off"
        spellcheck={false}
        onInput={(e) => {
          const v = e.currentTarget.value;
          if (v.length > n.length) tone(62 + [0, 4, 7, 12, 16, 19, 24][v.length % 7]!, 0.55, 'kalimba');
          play.nom.value = v;
        }}
      />
    </div>
  );
}
/** La main : dessinée par-dessus tout, elle suit la scène sans repasser par le rendu de la page. */
function Hand() {
  const r = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const H = play.hand,
      f = () => {
        const e = r.current;
        if (!e) return;
        const p = H.press.value;
        e.style.opacity = String(H.a.value);
        e.style.transform = `translate(${H.x.value}px,${H.y.value}px) rotate(${-12 + p * 6}deg) scale(${1.12 - p * 0.2})`;
        e.style.setProperty('--rond', String(p));
      };
    const l = [H.x, H.y, H.a, H.press].map((s) => s.subscribe(f));
    return () => l.forEach((x) => x());
  }, []);
  return (
    <svg ref={r} class="main" viewBox="-40 -30 110 130" aria-hidden="true">
      <circle class="onde" cx="0" cy="0" r="24" />
      <path
        class="doigt"
        d="M0-8a9 9 0 0 1 9 9v25l26 6c9 2 14 9 13 18l-3 18c-2 9-9 15-18 15H4c-5 0-9-2-12-6l-22-28c-3-4-2-9 1-12 4-3 9-3 12 1l8 8V1a9 9 0 0 1 9-9Z"
      />
      <path class="pli" d="M9 26v14M22 30v12M35 34v10" />
    </svg>
  );
}
const Bubbles = () => (
  <>
    {play.bubbles.value.map((b) => (
      <BubbleView key={b.id} b={b} />
    ))}
  </>
);
function BubbleView({ b }: { b: play.Bubble }) {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = () => r.current && (r.current.style.transform = `translate(${b.x.value}px,${b.y.value}px)`),
      l = [b.x.subscribe(f), b.y.subscribe(f), b.z.subscribe((z) => r.current?.style.setProperty('--z', String(z)))];
    return () => l.forEach((x) => x());
  }, []);
  return (
    <div ref={r} class={'bulle ' + b.kind + (b.gone.value ? ' part' : '')} aria-hidden="true">
      <span>{b.text}</span>
    </div>
  );
}
function Iris() {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const I = play.iris,
      f = () => {
        const e = r.current;
        if (!e) return;
        const R = I.r.value;
        e.style.visibility = R > 3000 ? 'hidden' : 'visible';
        e.style.background = `radial-gradient(circle at ${I.x.value}px ${I.y.value}px, transparent ${R}px, var(--corail) ${R + 1}px, var(--corail) ${R + 16}px, var(--prune) ${R + 17}px)`;
      },
      l = [I.x, I.y, I.r].map((s) => s.subscribe(f));
    return () => l.forEach((x) => x());
  }, []);
  return <div ref={r} class="iris" aria-hidden="true" />;
}

/* ---------- découverte ---------- */
function Found() {
  const f = found.value,
    r = useRef<HTMLElement>(null),
    on = !!f && where.value === 'vitrine';
  // la scène se cadre dans la place que la fiche lui laisse
  useEffect(() => {
    const e = r.current;
    if (!e) return;
    const f = () => {
        const side = e.offsetHeight > innerHeight * 0.9 && e.offsetWidth < innerWidth * 0.7;
        play.card.side = side ? e.offsetWidth : 0;
        play.card.low = side ? 0 : e.offsetHeight;
      },
      o = new ResizeObserver(f);
    f();
    o.observe(e);
    addEventListener('resize', f);
    return () => {
      o.disconnect();
      removeEventListener('resize', f);
    };
  }, [on, f?.id]);
  if (!f || !on) return null;
  const d = find(f.id);
  if (!d) return null;
  const level = world.levels.some((l) => l.id === f.id);
  return (
    <section ref={r} class="trouve" key={f.id}>
      <p>{tx(d.dit)}</p>
      <div class="actions">
        <div>
          {level && (
            <Pill n="jouer" on={() => cmd.free(f.id)}>
              {t('essayer')}
            </Pill>
          )}
          <Pill n="loupe" on={() => (sheet.value = 'plus')}>
            {t('plus')}
          </Pill>
        </div>
        {f.fresh ? (
          <Big n="suite" label={t('suite')} on={() => cmd.next()} />
        ) : level ? (
          <Big n="encore" label={t('rejouer')} on={() => cmd.play(f.id)} />
        ) : (
          <Big n="boite" label={t('retour')} on={() => cmd.home()} />
        )}
      </div>
    </section>
  );
}
const Big = ({ n, label, on }: { n: string; label: string; on: () => void }) => (
  <button class="rond grand" aria-label={label} onClick={tap(on)}>
    <Icon n={n} />
  </button>
);

/* ---------- la boîte ---------- */
const Home = () =>
  where.value === 'boite' ? (
    <>
      <div class="coin">
        <Round n="reglages" label={t('reglages')} on={() => (sheet.value = 'reglages')} />
      </div>
      <nav class="cache">
        {world.levels.map((l, i) => {
          const n = save.value.done[l.id] ?? 0,
            open = i === 0 || (save.value.done[world.levels[i - 1]!.id] ?? 0) >= world.levels[i - 1]!.of;
          return (
            <button key={l.id} disabled={!open} onClick={() => (n >= l.of ? cmd.show(l.id) : cmd.play(l.id))}>
              {t('niveau', { n: i + 1, nom: tx(find(l.id)?.nom) })}
              {n >= l.of ? `, ${t('fini')}` : !open ? `, ${t('ferme')}` : ''}
            </button>
          );
        })}
      </nav>
      <div class="pied">
        {update.value ? (
          <Pill n="encore" cls="soleil" on={update.value}>
            {t('maj')}
          </Pill>
        ) : !storageOk.value ? (
          <p class="avis">{t('prive')}</p>
        ) : !install.value.standalone && (install.value.ios || install.value.prompt) ? (
          <Pill n="installer" on={() => (install.value.prompt ? install.value.prompt() : (sheet.value = 'installer'))}>
            {t(install.value.ios ? 'installer' : 'installer2')}
          </Pill>
        ) : null}
      </div>
    </>
  ) : null;

/* ---------- feuilles ---------- */
const sure = signal(false),
  copied = signal(false),
  more = signal(false);
const closeSheet = () => {
  sheet.value = null;
  sure.value = copied.value = more.value = false;
};
function Sheet() {
  const k = sheet.value,
    r = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!k) return;
    const back = document.activeElement as HTMLElement | null;
    r.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && closeSheet();
    addEventListener('keydown', esc);
    return () => {
      removeEventListener('keydown', esc);
      back?.focus?.();
    };
  }, [k]);
  if (!k) return null;
  return (
    <div class="fond" onClick={(e) => e.target === e.currentTarget && closeSheet()}>
      <section
        ref={r}
        class={'feuille ' + k}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={t(k === 'installer' ? 'inst_t' : k)}
      >
        <Round n="fermer" label={t('fermer')} on={closeSheet} cls="petit fin" />
        {k === 'plus' ? <More /> : k === 'reglages' ? <Settings /> : k === 'installer' ? <Install /> : <Credits />}
      </section>
    </div>
  );
}
function More() {
  const d = found.value && find(found.value.id);
  if (!d) return null;
  const S = SOURCES as unknown as Record<string, { ref: { fr: string; en: string }; url: string }>;
  return (
    <>
      <h2>{tx(d.nom)}</h2>
      <ul class="faits">
        {d.plus.map((p, i) => (
          <li key={i} class={p.c}>
            <Icon n={p.c} />
            <div>
              <b>{t(p.c)}</b>
              <p>{tx(p.t)}</p>
            </div>
          </li>
        ))}
      </ul>
      {more.value ? (
        <ul class="sources">
          {[...new Set(d.plus.flatMap((p) => p.s))].map((id) => (
            <li key={id}>
              <a href={S[id]!.url} target="_blank" rel="noopener">
                {tx(S[id]!.ref)}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <button class="lien" onClick={tap(() => (more.value = true))}>
          {t('sources')}
        </button>
      )}
    </>
  );
}
const Settings = () => {
  const s = settings.value;
  return (
    <>
      <div class="grille">
        <button
          class={'case' + (s.sfx ? ' oui' : '')}
          aria-pressed={!!s.sfx}
          onClick={() => (set({ sfx: s.sfx ? 0 : 0.8 }), sfx('grelot'))}
        >
          <Icon n={s.sfx ? 'son' : 'muet'} />
          {t('sons')}
        </button>
        <button
          class={'case' + (s.music ? ' oui' : '')}
          aria-pressed={!!s.music}
          onClick={tap(() => set({ music: s.music ? 0 : 0.7 }))}
        >
          <Icon n={s.music ? 'musique' : 'chut'} />
          {t('musique')}
        </button>
      </div>
      <div class="langues" role="group" aria-label={t('langue')}>
        {(['fr', 'en'] as const).map((l) => (
          <button
            key={l}
            class={lang.value === l ? 'oui' : ''}
            aria-pressed={lang.value === l}
            lang={l}
            onClick={tap(() => set({ lang: l }))}
          >
            {l === 'fr' ? 'Français' : 'English'}
          </button>
        ))}
      </div>
      {!install.value.standalone && install.value.ios && (
        <Pill n="installer" on={() => (sheet.value = 'installer')}>
          {t('installer')}
        </Pill>
      )}
      {sure.value ? (
        <div class="sur" role="alert">
          <p>{t('zero_sur')}</p>
          <div class="rang">
            <Pill on={() => (sure.value = false)}>{t('non')}</Pill>
            <Pill
              cls="corail"
              on={() => {
                erase();
                closeSheet();
                cmd.home();
              }}
            >
              {t('oui')}
            </Pill>
          </div>
        </div>
      ) : (
        <p class="bas">
          <button class="lien" onClick={tap(() => (sure.value = true))}>
            {t('zero')}
          </button>
          <button class="lien" onClick={tap(() => (sheet.value = 'credits'))}>
            {t('credits')}
          </button>
        </p>
      )}
    </>
  );
};
function Install() {
  const safari = /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(navigator.userAgent);
  return (
    <>
      <h2>{t('inst_t')}</h2>
      {!safari && (
        <div class="sur">
          <p>{t('inst_s')}</p>
          <Pill
            on={() => {
              void navigator.clipboard?.writeText(location.href.split('?')[0]!).then(() => (copied.value = true));
            }}
          >
            {t(copied.value ? 'inst_ok' : 'inst_c')}
          </Pill>
        </div>
      )}
      <ol class="etapes">
        {(['points', 'partager', 'ajouter', 'ok'] as const).map((n, i) => (
          <li key={n}>
            <Icon n={n} />
            <b>{t('inst_' + (i + 1))}</b>
          </li>
        ))}
      </ol>
    </>
  );
}
function Credits() {
  const txt = signal('');
  useEffect(() => {
    void fetch('licenses/tout.txt')
      .then((r) => r.text())
      .then((x) => (txt.value = x))
      .catch(() => {});
  }, []);
  return (
    <>
      <h2>Mind Travel {__VERSION__}</h2>
      <p>{tx(CREDITS)}</p>
      <pre tabIndex={0}>{txt}</pre>
      {offline.value === 'oui' && <span class="cache">offline</span>}
    </>
  );
}
const CREDITS = {
  fr: 'Les jouets, les décors, les sons et la musique sont fabriqués par le code du jeu. Polices : Grandstander, Bagel Fat One, Noto Sans Egyptian Hieroglyphs. Voix : Kokoro.',
  en: 'Toys, sets, sounds and music are all made by the game’s own code. Typefaces: Grandstander, Bagel Fat One, Noto Sans Egyptian Hieroglyphs. Voice: Kokoro.',
};

const App = () => (
  <>
    <Bubbles />
    <Tip />
    <Hud />
    <Tools />
    <Nom />
    <Home />
    <Found />
    <Hand />
    <Iris />
    <Sheet />
  </>
);
export const mount = (el: HTMLElement) => render(<App />, el);
