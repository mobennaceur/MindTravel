/* Réglages, voyageurs, installation. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { cmd, install, where } from '../../app/bus.ts';
import { announce, closeAll, FACTS, open } from '../../engine/game/play.ts';
import {
  deleteProfile,
  exportSave,
  importSave,
  profiles,
  save,
  set,
  settings,
  useProfile,
  type Settings,
} from '../../engine/game/state.ts';
import { t } from '../../engine/game/i18n.ts';
import { sfx } from '../../engine/audio/audio.ts';
import { Page } from '../app.tsx';
import { I } from '../icons.tsx';
declare const __VERSION__: string;
const Sw = ({ k, l, x }: { k: keyof Settings; l: string; x?: string }) => (
  <label class="reg">
    <span>
      {t(l)}
      {x && <small>{t(x)}</small>}
    </span>
    <button
      role="switch"
      aria-checked={!!settings.value[k]}
      aria-label={t(l)}
      class="inter"
      onClick={() => {
        set({ [k]: !settings.value[k] });
        sfx('touche', { v: 0.25 });
      }}
    />
  </label>
);
const Ra = ({ k, l, a = 0, b = 1, s = 0.05 }: { k: keyof Settings; l: string; a?: number; b?: number; s?: number }) => (
  <label class="reg">
    <span>{t(l)}</span>
    <input
      type="range"
      min={a}
      max={b}
      step={s}
      value={settings.value[k] as number}
      onInput={(e) => set({ [k]: +(e.target as HTMLInputElement).value })}
      onChange={() => sfx('indice', { v: 0.3 })}
    />
  </label>
);
const Se = <T extends string | number>({ l, v, o, on }: { l: string; v: T; o: [T, string][]; on: (v: T) => void }) => (
  <div class="reg">
    <span>{t(l)}</span>
    <span class="seg" role="group" aria-label={t(l)}>
      {o.map(([k, n]) => (
        <button key={String(k)} aria-pressed={v === k} onClick={() => on(k)}>
          {n}
        </button>
      ))}
    </span>
  </div>
);
export function Reglages() {
  const S = settings.value,
    f = useRef<HTMLInputElement>(null);
  const dl = () => {
    const b = new Blob([exportSave()], { type: 'application/json' }),
      a = document.createElement('a'),
      n = `mind-travel-${save.value?.name ?? ''}.json`,
      file = new File([b], n, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      void navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    a.href = URL.createObjectURL(b);
    a.download = n;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  return (
    <Page title={t('m_reglages')}>
      <Se
        l="langue"
        v={S.lang}
        o={[
          ['fr', 'Français'],
          ['en', 'English'],
        ]}
        on={(v) => set({ lang: v })}
      />
      <Se
        l="texte"
        v={S.text}
        o={[
          [1, 'A'],
          [1.15, 'A+'],
          [1.32, 'A++'],
        ]}
        on={(v) => set({ text: v })}
      />
      <Ra k="music" l="musique" />
      <Ra k="sfx" l="bruits" />
      <Ra k="voice" l="voix" />
      <Sw k="subs" l="sous" />
      <Sw k="simple" l="simple" x="simple_x" />
      <Ra k="sens" l="sens" a={0.4} b={2} />
      <Sw k="lefty" l="gauche" />
      <Sw k="colors" l="couleurs" />
      <Sw k="calm" l="calme" />
      <Se
        l="qualite"
        v={S.quality}
        o={[
          ['auto', t('q_auto')],
          ['basse', t('q_basse')],
          ['haute', t('q_haute')],
        ]}
        on={(v) => set({ quality: v })}
      />
      {save.value && (
        <>
          <h2>{t('profils')}</h2>
          <button class="lig" onClick={() => open('profils')}>
            <I n="personne" />
            <span>{save.value.name}</span>
          </button>
          <button class="lig" onClick={dl}>
            <I n="partager" />
            <span>{t('exporter')}</span>
          </button>
          <button class="lig" onClick={() => f.current?.click()}>
            <I n="plusCarre" />
            <span>{t('importer')}</span>
          </button>
          <input
            ref={f}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const x = (e.target as HTMLInputElement).files?.[0];
              if (!x) return;
              try {
                importSave(await x.text());
                announce('ok', t('importe'));
                closeAll();
                cmd.title();
              } catch {
                announce('fermer', t('import_non'));
              }
            }}
          />
        </>
      )}
      {install.value.ios && !install.value.standalone && (
        <button class="lig" onClick={() => open('installer')}>
          <I n="partager" />
          <span>{t('installer')}</span>
        </button>
      )}
      <h2>{t('apropos')}</h2>
      <p class="faible">{t('apropos_x')}</p>
      <button class="lig" onClick={() => open('credits')}>
        <I n="carnet" />
        <span>{t('credits')}</span>
      </button>
      <p class="faible" style={{ marginTop: '14px' }}>
        {t('version', { v: __VERSION__ })}
      </p>
    </Page>
  );
}
export function Profils() {
  const [sure, setSure] = useState<string | null>(null);
  return (
    <Page title={t('profils')}>
      {profiles.value.map((p) => (
        <div class="lig" key={p.id}>
          <span
            role="button"
            tabIndex={0}
            onClick={() => {
              useProfile(p.id);
              closeAll();
              if (where.value !== 'titre') cmd.title();
            }}
          >
            <strong>{p.name}</strong>
            <small>{t('ciel_n', { n: Object.keys(p.know).length, m: Object.keys(FACTS).length })}</small>
          </span>
          {sure === p.id ? (
            <button
              class="b trait"
              style={{ minHeight: '44px', fontSize: 'var(--f-m)', color: 'var(--ana)' }}
              onClick={() => {
                deleteProfile(p.id);
                setSure(null);
                if (!save.value) {
                  closeAll();
                  cmd.title();
                }
              }}
            >
              {t('oui')}
            </button>
          ) : (
            <button class="rondb" onClick={() => setSure(p.id)} aria-label={t('effacer')}>
              <I n="fermer" />
            </button>
          )}
          {sure === p.id && <small style={{ flexBasis: '100%' }}>{t('effacer_sur', { n: p.name })}</small>}
        </div>
      ))}
      <button
        class="b plein"
        style={{ marginTop: '26px' }}
        onClick={() => {
          closeAll();
          cmd.begin();
        }}
      >
        {t('nouveau')}
      </button>
    </Page>
  );
}
/** Tout ce que le jeu doit à d'autres, avec le texte complet de chaque licence. */
export function Credits() {
  const [text, setText] = useState('');
  useEffect(() => {
    void fetch('licenses/tout.txt')
      .then((r) => (r.ok ? r.text() : ''))
      .then(setText)
      .catch(() => {});
  }, []);
  return (
    <Page title={t('credits')}>
      <p>{t('credits_x')}</p>
      <pre class="licences">{text}</pre>
    </Page>
  );
}
export function Installer() {
  const ua = navigator.userAgent,
    saf = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua);
  return (
    <Page title={t('inst_titre')}>
      <p>{t('inst_x')}</p>
      {!saf && <p style={{ marginTop: '16px', color: 'var(--hypothese)' }}>{t('inst_safari')}</p>}
      <ol class="etapes">
        <li>
          <span class="ex">
            <I n="points" />
            <I n="partager" />
          </span>
          <p>{t('inst_1')}</p>
        </li>
        <li>
          <span class="ex">
            <I n="plusCarre" />
          </span>
          <p>{t('inst_2')}</p>
        </li>
        <li>
          <span class="ex">
            <img src="icons/icon-192.png" alt="" />
          </span>
          <p>{t('inst_3')}</p>
        </li>
      </ol>
      <p class="faible">{t('inst_save')}</p>
    </Page>
  );
}
