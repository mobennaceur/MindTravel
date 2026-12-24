/* Démarrage : interface, moteur, installation, mode hors ligne. */
import { effect } from '@preact/signals';
import { mount, _vue as vue } from './ui/app.tsx';
import { Moteur } from './core/moteur.ts';
import { consigne, finie, manches } from './core/scene.ts';
import { recover, save, set, settings } from './game/state.ts';
import { t } from './game/i18n.ts';
import * as V from './game/voyage.ts';
import { install, offline, update } from './game/voyage.ts';
import { _test as audio } from './sound/audio.ts';

declare const __KIND__: string;
const ua = navigator.userAgent,
  ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  standalone =
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: fullscreen)').matches ||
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
const panne = (e: unknown) => {
  const why = String((e as Error)?.message ?? e),
    b = document.getElementById('panne')!;
  console.error('MT::panne::' + JSON.stringify(why.slice(0, 300)));
  b.querySelector('p')!.textContent = t('panne');
  b.querySelector('small')!.textContent = why.slice(0, 200);
  b.querySelector('button')!.textContent = t('relancer');
  b.hidden = false;
};
let moteur: Moteur | undefined;
async function demarre() {
  // les signes et les titres se dessinent sur la toile : les polices doivent être là avant
  await Promise.race([
    Promise.all([
      document.fonts.load('20px Hiero', '𓊪'),
      document.fonts.load('20px Grec', 'Π'),
      document.fonts.load('20px Marcellus'),
      document.fonts.load('600 20px Instrument'),
      document.fonts.load('20px Instrument'),
      recover(),
    ]),
    new Promise((ok) => setTimeout(ok, 3000)),
  ]);
  moteur = new Moteur(document.getElementById('jeu') as HTMLCanvasElement);
  V.brancher(moteur);
  effect(() => {
    // l'atlas et le musée couvrent la toile, une feuille met la partie en attente
    moteur!.paused = !!V.feuille.value || V.lieu.value === 'atlas' || V.lieu.value === 'musee';
  });
  mount(document.getElementById('ui')!);
  Object.assign(globalThis, {
    MT: { moteur, V, save, settings, set, consigne, manches, finie, audio, vue, offline, update },
  });
}
demarre().catch(panne);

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
      // une application posée sur l'écran d'accueil reste ouverte des jours : on demande la nouvelle version à l'ouverture, puis à chaque retour
      let last = 0;
      const ask = () => {
        if (document.hidden || !r.active || Date.now() - last < 600000) return;
        last = Date.now();
        r.update().catch(() => {});
      };
      ask();
      document.addEventListener('visibilitychange', ask);
    })
    .catch(() => {
      offline.value = 'non';
    });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reload) location.reload();
  });
}
