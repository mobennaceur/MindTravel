/* L'interface : peu de mots, posés sur l'image. Les explications vivent dans les fiches et le musée. */
import { render, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { effect, signal } from '@preact/signals';
import { appel, consigne, finie, manches, carton } from '../core/scene.ts';
import { objet } from '../art/objets.ts';
import { AVENIR, CIVS, POINTS, SOURCES, THEMES, GENS, civ, dec, deCiv, type Decouverte } from '../game/contenu.ts';
import { erase, lang, save, set, settings, storageOk } from '../game/state.ts';
import { t, tx } from '../game/i18n.ts';
import * as V from '../game/voyage.ts';
import { acquis, feuille, install, jeu, lieu, monde, suivante } from '../game/voyage.ts';
import { unlock } from '../sound/audio.ts';
import { CARTE, VUES, carte, dispose, type Vue } from '../atlas/dispositions.ts';
import { depart } from '../core/moteur.ts';
import { sec } from '../art/globe.ts';

declare const __VERSION__: string;
const tap = (f: () => void) => () => {
  unlock();
  f();
};
const TRAITS: Record<string, string> = {
  retour: 'M15 5l-7 7 7 7',
  recommencer: 'M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4',
  aide: 'M9 17h6M10 20h4M12 3.5a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2h5.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5',
  reglages: 'M4 7h9M19 7h1M4 17h1M11 17h9M13 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  musee: 'M4 9l8-5 8 5M5 20h14M7 9v8M12 9v8M17 9v8M4 9h16M5 17h14',
  atlas: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  fermer: 'M6 6l12 12M18 6L6 18',
  verrou: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  coche: 'M5 13l4 4 10-10',
  partager: 'M12 15V4M8 7.5L12 3.5l4 4M7 11H5v9h14v-9h-2',
  ajouter: 'M4 4h16v16H4zM12 8v8M8 12h8',
  points: 'M6 12h.01M12 12h.01M18 12h.01',
};
const Icone = ({ n }: { n: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width={n === 'points' ? 3.4 : 1.8}
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d={TRAITS[n]} />
  </svg>
);
const Rond = ({ n, on, nom = n, cls = '' }: { n: string; on: () => void; nom?: string; cls?: string }) => (
  <button class={'rond ' + cls} aria-label={t(nom)} onClick={tap(on)}>
    <Icone n={n} />
  </button>
);
const Bouton = ({ on, cls = '', children }: { on: () => void; cls?: string; children: ComponentChildren }) => (
  <button class={'bouton ' + cls} onClick={tap(on)}>
    {children}
  </button>
);
const Objet = ({ id, t: s = 64, ombre = false }: { id: string; t?: number; ombre?: boolean }) => {
  const r = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = r.current!,
      d = Math.min(3, devicePixelRatio || 1);
    c.width = c.height = s * d;
    const g = c.getContext('2d')!;
    g.scale(d, d);
    objet(g, id, s / 2, s / 2, s, ombre);
  }, [id, s, ombre]);
  return <canvas ref={r} style={{ width: s + 'px', height: s + 'px' }} aria-hidden="true" />;
};

/* ---------- ouverture ---------- */
const Titre = () => {
  const s = suivante.value,
    deja = Object.keys(save.value.done).length > 0;
  return (
    <main class="titre">
      <header>
        <h1>Mind Travel</h1>
        <p>{t('devise')}</p>
      </header>
      <div class="bas">
        <Bouton cls="or" on={() => (s ? V.joue(s.id) : V.musee())}>
          {t(s ? (deja ? 'continuer' : 'commencer') : 'musee')}
        </Bouton>
        <Bouton cls="nu" on={V.atlas}>
          {t('carte')}
        </Bouton>
        <Installer />
      </div>
      <nav class="coin">
        <Rond n="reglages" on={() => (feuille.value = { k: 'reglages' })} />
      </nav>
    </main>
  );
};
const Installer = () => {
  const i = install.value;
  if (i.standalone) return null;
  if (i.prompt)
    return (
      <Bouton cls="lien" on={i.prompt}>
        {t('installer_a')}
      </Bouton>
    );
  return i.ios ? (
    <Bouton cls="lien" on={() => (feuille.value = { k: 'installer' })}>
      {t('installer')}
    </Bouton>
  ) : null;
};

/* ---------- atlas ---------- */
const vue = signal<Vue>('lieux');
const taille = signal({ l: innerWidth, h: innerHeight });
addEventListener('resize', () => (taille.value = { l: innerWidth, h: innerHeight }));
const Atlas = () => {
  const v = vue.value,
    { l, h } = taille.value,
    k = Math.max(8, (h - 200) / ((CARTE.nord - CARTE.sud) * 1.12), l / (CARTE.est - CARTE.ouest)),
    d = useMemo(() => (v === 'lieux' ? carte(k) : dispose(v, l)), [v, l, k]),
    toile = useRef<HTMLCanvasElement>(null),
    cadre = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const c = toile.current!,
      q = Math.min(2, devicePixelRatio || 1) * (d.l * d.h > 1.6e6 ? 0.66 : 1),
      g = c.getContext('2d')!;
    c.width = d.l * q;
    c.height = d.h * q;
    g.scale(q, q);
    if (v === 'lieux') {
      // les terres, en points : la lumière est plus forte là où l'on peut jouer
      const clairs = CIVS.filter((c) => c.pret);
      for (let lat = Math.floor(CARTE.nord) - 0.5; lat > CARTE.sud; lat--)
        for (let lon = Math.ceil(CARTE.ouest) + 0.5; lon < CARTE.est; lon++) {
          if (!sec(lat, lon)) continue;
          const m = Math.min(...clairs.map((c) => Math.hypot(c.lon - lon, c.lat - lat))),
            a = 0.2 + 0.62 * Math.max(0, 1 - m / 26);
          g.fillStyle = `rgba(${m < 20 ? '240,205,142' : '150,190,200'},${a})`;
          g.beginPath();
          g.arc((lon - CARTE.ouest) * k, (CARTE.nord - lat) * k * 1.12, k * 0.29, 0, 7);
          g.fill();
        }
      // la route du voyage, d'un monde ouvert au suivant
      g.strokeStyle = 'rgba(255,220,150,.75)';
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.setLineDash([1, 7]);
      clairs.forEach((c, i) => {
        const a = d.places[c.id]!,
          b = d.places[clairs[i + 1]?.id ?? ''];
        if (!b) return;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.quadraticCurveTo((a.x + b.x) / 2 - (b.y - a.y) * 0.22, (a.y + b.y) / 2 + (b.x - a.x) * 0.22, b.x, b.y);
        g.stroke();
      });
      g.setLineDash([]);
    } else {
      g.lineCap = 'round';
      for (const [a, b] of d.fils) {
        const p = d.places[a]!,
          s = d.places[b]!,
          fait = acquis(a.split('~')[0]!) && acquis(b.split('~')[0]!);
        g.strokeStyle = fait ? '#e0ab5b' : v === 'fils' ? 'rgba(224,171,91,.6)' : 'rgba(150,190,200,.32)';
        g.lineWidth = fait ? 2.4 : 1.4;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.bezierCurveTo(p.x, (p.y + s.y) / 2, s.x, (p.y + s.y) / 2, s.x, s.y);
        g.stroke();
      }
    }
    const b = cadre.current!;
    if (v === 'lieux') {
      b.scrollLeft = (22 - CARTE.ouest) * k - l / 2;
      b.scrollTop = (CARTE.nord - 35) * k * 1.12 - b.clientHeight / 2;
    } else b.scrollTop = b.scrollLeft = 0;
    return () => {
      c.width = c.height = 0;
    };
  }, [d, v]);
  const s = suivante.value;
  return (
    <main class="atlas">
      <header class="barre">
        <Rond n="retour" on={V.titre} />
        <h1>{t('atlas')}</h1>
        <Rond n="musee" on={V.musee} />
      </header>
      <div class={'plan ' + v} ref={cadre}>
        <div class="terrain" style={{ width: d.l + 'px', height: d.h + 'px' }}>
          <canvas ref={toile} aria-hidden="true" />
          {v === 'lieux'
            ? CIVS.map((c) => {
                const p = d.places[c.id]!,
                  n = deCiv(c.id).length,
                  f = deCiv(c.id).filter((x) => acquis(x.id)).length;
                return (
                  <button
                    key={c.id}
                    class={`civ ${c.etiquette}${c.pret ? ' pret' : ''}`}
                    style={{ left: p.x + 'px', top: p.y + 'px' }}
                    onClick={tap(() => (c.pret ? V.versMonde(c.id) : (feuille.value = { k: 'avenir', id: c.id })))}
                  >
                    <i>{c.pret && <Anneau n={n} f={f} />}</i>
                    <b>{tx(c.court)}</b>
                  </button>
                );
              })
            : d.groupes.map((g) => (
                <div
                  class="groupe"
                  key={g.nom.fr}
                  style={{
                    top: g.y + 'px',
                    left: Math.max(0, (d.l - 560) / 2) + 24 + 'px',
                    width: Math.min(d.l, 560) - 48 + 'px',
                  }}
                >
                  <h2>{tx(g.nom)}</h2>
                  {g.k && V.surLeFil(g.k).length > 1 && (
                    <button class="suivre" onClick={tap(() => V.suivre(g.k!))}>
                      {t('suivre')}
                    </button>
                  )}
                </div>
              ))}
          {v !== 'lieux' &&
            Object.entries(d.places).map(([cle, p]) => {
              const id = cle.split('~')[0]!,
                o = POINTS.find((x) => x.id === id)!,
                x = dec(id);
              return (
                <button
                  key={cle}
                  class={'pt' + (x ? ' pret' : '') + (acquis(id) ? ' acquis' : '')}
                  style={{ left: p.x + 'px', top: p.y + 'px' }}
                  onClick={tap(() => (x ? V.joue(id) : (feuille.value = { k: 'avenir', id })))}
                >
                  <i>{x && <Objet id={id} t={40} />}</i>
                  <span>
                    <b>{tx(o.titre)}</b>
                    <small>
                      {tx(civ(o.civ).court)}, {tx(o.date)}
                    </small>
                  </span>
                </button>
              );
            })}
        </div>
      </div>
      <footer>
        <div class="vues" role="tablist">
          {VUES.map((n) => (
            <button key={n} role="tab" aria-selected={v === n} onClick={tap(() => (vue.value = n))}>
              {t('l_' + n)}
            </button>
          ))}
        </div>
        {s && (
          <Bouton cls="or" on={() => V.joue(s.id)}>
            {t(Object.keys(save.value.done).length ? 'continuer' : 'commencer')}
          </Bouton>
        )}
      </footer>
    </main>
  );
};
/** Un arc par découverte, plein quand elle est faite. */
const Anneau = ({ n, f }: { n: number; f: number }) => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    {Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 6.283 - 1.45,
        b = ((i + 1) / n) * 6.283 - 1.7;
      return (
        <path
          key={i}
          class={i < f ? 'on' : ''}
          d={`M${20 + Math.cos(a) * 17} ${20 + Math.sin(a) * 17}A17 17 0 0 1 ${20 + Math.cos(b) * 17} ${20 + Math.sin(b) * 17}`}
        />
      );
    })}
  </svg>
);

/* ---------- page d'un monde ---------- */
const Monde = () => {
  const c = civ(monde.value),
    l = deCiv(c.id);
  return (
    <main class="monde">
      <header class="barre">
        <Rond n="retour" on={V.atlas} />
        <Rond n="musee" on={V.musee} />
      </header>
      <div class="nom">
        <h1>{tx(c.nom)}</h1>
        <p>{tx(c.dates)}</p>
      </div>
      <ul class="trois">
        {l.map((d) => (
          <li key={d.id}>
            <button class={acquis(d.id) ? 'acquis' : ''} onClick={tap(() => V.joue(d.id))}>
              <i>
                <Objet id={d.id} t={62} />
                {acquis(d.id) && (
                  <em>
                    <Icone n="coche" />
                  </em>
                )}
              </i>
              <span>
                <b>{tx(d.titre)}</b>
                <small>{tx(d.date)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
};

/* ---------- en jeu ---------- */
const Jeu = () => {
  const m = manches.value,
    c = consigne.value;
  return (
    <div class="hud">
      <header class="barre">
        <Rond n="retour" on={V.retour} />
        {m && m.de > 1 && (
          <div class="manches" aria-label={`${Math.min(m.n + 1, m.de)} / ${m.de}`}>
            {Array.from({ length: m.de }, (_, i) => (
              <i key={i} class={i < m.n ? 'fait' : i === m.n ? 'ici' : ''} />
            ))}
          </div>
        )}
        {finie.value ? (
          <i class="vide-rond" />
        ) : (
          <span class="paire">
            <Rond n="aide" cls={appel.value ? 'appel' : ''} on={() => V.aide()} />
            <Rond n="recommencer" on={V.recommence} />
          </span>
        )}
      </header>
      {!finie.value && (carton.value ? <Carton id={carton.value} /> : c && <Consigne k={c} />)}
      {finie.value && <Trouvee id={finie.value} />}
      <p class="paysage">{t('tourne_tel')}</p>
    </div>
  );
};
const Consigne = ({ k }: { k: string }) => (
  <p class="consigne" key={k} role="status">
    {t(k)}
  </p>
);
/** Comme au cinéma : le lieu et l'époque passent, puis laissent la place à la consigne. */
const Carton = ({ id }: { id: string }) => (
  <p class="consigne carton" role="status">
    {tx(dec(id)!.lieu)}
    <small>{tx(dec(id)!.date)}</small>
  </p>
);
const Trouvee = ({ id }: { id: string }) => {
  const d = dec(id);
  return (
    <section class="trouvee" role="dialog" aria-label={d ? tx(d.titre) : t('fil_fini')}>
      <div class="gain">
        {d && <Objet id={id} t={76} />}
        <div>
          <h2>{d ? tx(d.titre) : t('fil_fini')}</h2>
          {d && <small>{tx(d.date)}</small>}
          {d && <p>{tx(d.phrase)}</p>}
        </div>
      </div>
      <div class="rang">
        {d && (
          <Bouton cls="nu" on={() => (feuille.value = { k: 'fiche', id })}>
            {t('approfondir')}
          </Bouton>
        )}
        <Bouton cls="or" on={V.poursuit}>
          {t('continuer')}
        </Bouton>
      </div>
    </section>
  );
};

/* ---------- musée ---------- */
const Musee = () => {
  const n = save.value.found.length;
  return (
    <main class="musee">
      <header class="barre">
        <Rond n="retour" on={V.atlas} />
        <h1>{t('musee')}</h1>
        <Rond n="reglages" on={() => (feuille.value = { k: 'reglages' })} />
      </header>
      <div class="salles">
        {!n && <p class="vide">{t('m_vide')}</p>}
        {CIVS.filter((c) => c.pret).map((c) => (
          <section key={c.id} class={'salle ' + c.id}>
            <h2>{tx(c.nom)}</h2>
            <ul>
              {deCiv(c.id).map((d) => (
                <li key={d.id}>
                  <button
                    class={acquis(d.id) ? '' : 'verrou'}
                    onClick={tap(() => (acquis(d.id) ? (feuille.value = { k: 'fiche', id: d.id }) : V.joue(d.id)))}
                  >
                    <Objet id={d.id} t={78} ombre={!acquis(d.id)} />
                    <b>{acquis(d.id) ? tx(d.titre) : t('verrou')}</b>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section class="salle fildt">
          <h2>{t('m_fil')}</h2>
          <p>{t(n > 2 ? 'm_fil_txt' : 'm_fil_non')}</p>
          {n > 2 && (
            <Bouton cls="or" on={() => V.joue('fil')}>
              {t('jouer')}
            </Bouton>
          )}
        </section>
        {THEMES.liens.some((x) => acquis(x.a) && acquis(x.b)) && (
          <section class="salle liens">
            <h2>{t('m_liens')}</h2>
            {THEMES.liens
              .filter((x) => acquis(x.a) && acquis(x.b))
              .map((x) => (
                <Lien key={x.a + x.b} a={x.a} b={x.b} s={tx(x.t)} />
              ))}
          </section>
        )}
      </div>
    </main>
  );
};
const Lien = ({ a, b, s }: { a: string; b: string; s: string }) => (
  <figure class="lien-o">
    <div>
      {[a, b].map((id) => (
        <button key={id} aria-label={tx(dec(id)!.titre)} onClick={tap(() => (feuille.value = { k: 'fiche', id }))}>
          <Objet id={id} t={62} />
        </button>
      ))}
    </div>
    <figcaption>{s}</figcaption>
  </figure>
);

/* ---------- feuilles ---------- */
const Fiche = ({ d }: { d: Decouverte }) => (
  <>
    <div class="tete">
      <Objet id={d.id} t={92} />
      <div>
        <h2>{tx(d.titre)}</h2>
        <p>
          {tx(civ(d.civ).nom)}, {tx(d.date)}
          <br />
          {tx(d.lieu)}
        </p>
      </div>
    </div>
    <p class="phrase">{tx(d.phrase)}</p>
    <h3>{t('contexte')}</h3>
    <p>{tx(d.contexte)}</p>
    {!!d.gens.length && (
      <>
        <h3>{t('qui')}</h3>
        {d.gens.map((k) => (
          <p key={k}>
            <b>{tx(GENS[k]!)}.</b> {tx(GENS[k]!.qui!)}
          </p>
        ))}
      </>
    )}
    <h3>{t('principe')}</h3>
    <p>{tx(d.principe)}</p>
    <h3>{t('importance')}</h3>
    <p>{tx(d.importance)}</p>
    <h3>{t('certitude')}</h3>
    <ul class="certitudes">
      {d.points.map((p) => (
        <li key={p.t.fr} class={p.c}>
          <b>{t(p.c)}</b>
          <span>{tx(p.t)}</span>
        </li>
      ))}
    </ul>
    <h3>{t('sources')}</h3>
    <ul class="refs">
      {[...new Set([...d.points.flatMap((p) => p.s), ...d.gens.flatMap((k) => GENS[k]!.s!)])].map((k) => (
        <li key={k}>
          <a href={SOURCES[k]!.url} target="_blank" rel="noreferrer">
            {tx(SOURCES[k]!.ref)}
          </a>
        </li>
      ))}
    </ul>
    <Bouton cls="or" on={() => V.joue(d.id, 0)}>
      {t('rejouer')}
    </Bouton>
  </>
);
const Avenir = ({ id }: { id: string }) => {
  const c = CIVS.find((x) => x.id === id),
    p = AVENIR.find((x) => x.id === id),
    l = c ? AVENIR.filter((x) => x.civ === id) : [p!];
  return (
    <>
      <h2>{tx(c ? c.nom : p!.titre)}</h2>
      <p class="phrase">{c ? tx(c.dates) : `${tx(civ(p!.civ).nom)}, ${tx(p!.date)}`}</p>
      {c && (
        <ul class="prevu">
          {l.map((x) => (
            <li key={x.id}>
              <b>{tx(x.titre)}</b>
              <small>{[tx(x.date), ...x.gens.map((g) => tx(GENS[g]!))].join(', ')}</small>
            </li>
          ))}
        </ul>
      )}
      <p class="note">
        <b>{t('prep')}</b> {t('prep_txt')}
      </p>
    </>
  );
};
const sur = signal(false),
  copie = signal(false);
const Reglages = () => (
  <>
    <h2>{t('reglages')}</h2>
    {(['music', 'sfx'] as const).map((k) => (
      <div class="ligne" key={k}>
        <span>{t(k === 'music' ? 'musique' : 'bruits')}</span>
        <button
          role="switch"
          aria-checked={settings.value[k] > 0}
          aria-label={t(k === 'music' ? 'musique' : 'bruits')}
          onClick={tap(() => set({ [k]: settings.value[k] ? 0 : k === 'music' ? 0.6 : 0.8 }))}
        >
          {t(settings.value[k] ? 'oui_son' : 'non_son')}
        </button>
      </div>
    ))}
    <div class="ligne">
      <span>{t('langue')}</span>
      <span class="paire">
        {(['fr', 'en'] as const).map((l) => (
          <button key={l} lang={l} class="choix" aria-pressed={lang.value === l} onClick={tap(() => set({ lang: l }))}>
            {l === 'fr' ? 'Français' : 'English'}
          </button>
        ))}
      </span>
    </div>
    {!install.value.standalone && install.value.ios && (
      <Bouton cls="nu" on={() => (feuille.value = { k: 'installer' })}>
        {t('installer')}
      </Bouton>
    )}
    {!storageOk.value && <p class="note">{t('garde_non')}</p>}
    {sur.value ? (
      <div class="note" role="alert">
        <p>{t('zero_sur')}</p>
        <div class="rang">
          <Bouton cls="nu" on={() => (sur.value = false)}>
            {t('non')}
          </Bouton>
          <Bouton
            cls="or"
            on={() => {
              erase();
              sur.value = false;
              V.titre();
            }}
          >
            {t('oui')}
          </Bouton>
        </div>
      </div>
    ) : (
      <Bouton cls="lien" on={() => (sur.value = true)}>
        {t('zero')}
      </Bouton>
    )}
    <Bouton cls="lien" on={() => (feuille.value = { k: 'credits' })}>
      {t('credits')}
    </Bouton>
  </>
);
const Installation = () => {
  const safari = /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(navigator.userAgent);
  return (
    <>
      <h2>{t('inst_t')}</h2>
      {!safari && (
        <div class="note">
          <p>{t('inst_s')}</p>
          <Bouton
            cls="nu"
            on={() =>
              void navigator.clipboard?.writeText(location.href.split('?')[0]!).then(() => (copie.value = true))
            }
          >
            {t(copie.value ? 'inst_ok' : 'inst_c')}
          </Bouton>
        </div>
      )}
      <ol class="etapes">
        {(['points', 'partager', 'ajouter', 'coche'] as const).map((n, i) => (
          <li key={n}>
            <Icone n={n} />
            <span>{t('inst_' + i)}</span>
          </li>
        ))}
      </ol>
    </>
  );
};
const licences = signal('');
const Credits = () => {
  useEffect(() => {
    void fetch('licenses/tout.txt')
      .then((r) => r.text())
      .then((x) => (licences.value = x))
      .catch(() => {});
  }, []);
  return (
    <>
      <h2>Mind Travel {__VERSION__}</h2>
      <p>{t('credit_txt')}</p>
      <pre tabIndex={0}>{licences}</pre>
    </>
  );
};
/** Ce qui avait le focus avant l'ouverture : relevé tout de suite, car la page derrière une feuille devient inerte. */
let avant: Element | null = null;
effect(() => {
  if (feuille.value) avant ??= document.activeElement;
});
const Feuille = () => {
  const f = feuille.value,
    r = useRef<HTMLDivElement>(null),
    ferme = () => {
      feuille.value = null;
      sur.value = false;
    };
  useEffect(() => {
    if (!f) {
      (avant as HTMLElement | null)?.focus?.({ preventScroll: true });
      avant = null;
      return;
    }
    r.current?.scrollTo(0, 0);
    r.current?.querySelector<HTMLElement>('.rond')?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') ferme();
      if (e.key !== 'Tab') return;
      const l = [...r.current!.querySelectorAll<HTMLElement>('button,a,pre')],
        i = l.indexOf(document.activeElement as HTMLElement);
      if ((e.shiftKey && i <= 0) || (!e.shiftKey && i === l.length - 1)) {
        e.preventDefault();
        l.at(e.shiftKey ? -1 : 0)?.focus();
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [f]);
  if (!f) return null;
  return (
    <div class="fond" onClick={(e) => e.target === e.currentTarget && ferme()}>
      <div class={'feuille ' + f.k} role="dialog" aria-modal="true" ref={r}>
        <div class="fermer">
          <Rond n="fermer" on={ferme} />
        </div>
        {f.k === 'fiche' && <Fiche d={dec(f.id)!} />}
        {f.k === 'avenir' && <Avenir id={f.id} />}
        {f.k === 'reglages' && <Reglages />}
        {f.k === 'installer' && <Installation />}
        {f.k === 'credits' && <Credits />}
      </div>
    </div>
  );
};
const Maj = () =>
  V.update.value && lieu.value !== 'jeu' ? (
    <div class="maj" role="status">
      <span>{t('maj')}</span>
      <Bouton cls="or" on={() => V.update.value?.()}>
        {t('maj_ok')}
      </Bouton>
    </div>
  ) : null;
const App = () => {
  const l = lieu.value;
  useEffect(() => {
    document.documentElement.lang = lang.value;
  }, [lang.value]);
  return (
    <>
      <div
        class={'lieu' + (depart.value ? ' part' : '')}
        key={l + (l === 'jeu' ? jeu.value : l === 'monde' ? monde.value : '')}
        inert={!!feuille.value}
      >
        {l === 'titre' && <Titre />}
        {l === 'atlas' && <Atlas />}
        {l === 'monde' && <Monde />}
        {l === 'jeu' && <Jeu />}
        {l === 'musee' && <Musee />}
      </div>
      <Maj />
      <Feuille />
    </>
  );
};
export const mount = (el: HTMLElement) => render(<App />, el);
export const _vue = vue;
