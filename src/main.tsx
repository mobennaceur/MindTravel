/* Démarrage : interface, jeu, installation, mode hors ligne. */
import { mount } from './ui/app.tsx';
import { Director } from './app/director.ts';
import { shortcuts } from './app/keys.ts';
import { cmd, install, offline, update, where } from './app/bus.ts';
import { flushNow, save, settings, set } from './engine/game/state.ts';
import * as play from './engine/game/play.ts';
import * as walk from './engine/world/walk.ts';
import { _test as audio } from './engine/audio/audio.ts';

declare const __KIND__: string;
const ua = navigator.userAgent,
  ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  standalone =
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true ||
    __KIND__ === 'ios';
install.value = { ios, standalone, prompt: null };
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  const ev = e as Event & { prompt(): Promise<void> };
  install.value = {
    ...install.value,
    prompt: () => {
      void ev.prompt();
      install.value = { ...install.value, prompt: null };
    },
  };
});

mount(document.getElementById('ui')!);
shortcuts();
/** L'écran de panne donne la raison exacte, en petit : sans elle, personne ne peut aider le joueur. */
const broken = (e: unknown) => {
  console.error('MT::panne::' + JSON.stringify(String((e as Error)?.message ?? e).slice(0, 300)));
  const b = document.getElementById('panne');
  if (!b) return;
  b.hidden = false;
  const s = document.createElement('small');
  s.textContent = String((e as Error)?.message ?? e).slice(0, 200);
  b.append(s);
};
let dir!: Director;
try {
  dir = new Director(document.getElementById('jeu') as HTMLCanvasElement);
  void dir.boot().catch(broken);
} catch (e) {
  broken(e);
}

/* Copie hors ligne : le navigateur garde tout le jeu, puis signale les nouvelles versions. */
if (__KIND__ === 'pwa' && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  offline.value = navigator.serviceWorker.controller ? 'oui' : 'encours';
  let reload = false;
  navigator.serviceWorker
    .register('sw.js')
    .then((r) => {
      const watch = (w: ServiceWorker | null) => {
        if (!w) return;
        const ok = () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller && r.waiting)
            update.value = () => {
              flushNow();
              reload = true;
              r.waiting?.postMessage('go');
            };
          if (w.state === 'activated') offline.value = 'oui';
          if (w.state === 'redundant' && !navigator.serviceWorker.controller) offline.value = 'non';
        };
        w.addEventListener('statechange', ok);
        ok();
      };
      watch(r.installing ?? r.waiting);
      r.addEventListener('updatefound', () => watch(r.installing));
      if (r.active) offline.value = 'oui';
    })
    .catch(() => {
      offline.value = 'non';
    });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reload) location.reload();
  });
}
/** Accès pour les tests automatiques. */
(globalThis as unknown as Record<string, unknown>).MT = {
  dir,
  cmd,
  where,
  save,
  settings,
  set,
  play,
  walk,
  install,
  offline,
  audio,
};
