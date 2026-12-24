/* Démarrage : interface, jeu, installation, mode hors ligne. */
import { mount } from './ui/app.tsx';
import { Director } from './game/director.ts';
import { install, offline, update } from './game/bus.ts';
import { save, settings, set } from './game/state.ts';
import { t } from './game/i18n.ts';
import * as play from './game/play.ts';
import { cmd, level, where } from './game/play.ts';
import { _test as audio } from './sound/audio.ts';
import { ombres, regler } from './core/ombres.ts';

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
/** L'écran de panne : ce qui se passe, la raison exacte en petit, et un bouton pour relancer, que l'application installée n'a pas d'elle-même. */
const panne = (text: string, why = '') => {
  const b = document.getElementById('panne')!;
  b.querySelector('p')!.textContent = text;
  b.querySelector('small')!.textContent = why;
  b.querySelector('button')!.textContent = t('relancer');
  b.hidden = false;
};
const broken = (e: unknown) => {
  const why = String((e as Error)?.message ?? e);
  console.error('MT::panne::' + JSON.stringify(why.slice(0, 300)));
  panne(t('panne'), why.slice(0, 200));
};

/* Le téléphone peut reprendre la mémoire graphique sans jamais la rendre. Le jeu se relance alors seul, allégé, là où il en était. */
const RELANCE = 'mindtravel.relance',
  LEGER = 'mindtravel.leger';
interface Relance {
  n: number;
  t: number;
  /** Niveau en cours, à rouvrir. */ at: string | null;
  /** La 3D n'avait pas encore démarré : inutile d'alléger le jeu. */ debut?: boolean;
}
const last = (() => {
  try {
    const r = JSON.parse(sessionStorage.getItem(RELANCE) ?? 'null') as Relance | null;
    return r && Date.now() - r.t < 600000 ? r : null;
  } catch {
    return null;
  }
})();
const keep = (r: Relance) => {
  try {
    sessionStorage.setItem(RELANCE, JSON.stringify(r));
    return true;
  } catch {
    return false;
  }
};
/** Relances déjà faites sur cet appareil : à la deuxième, il démarre allégé d'office. */
const relances = () => {
  try {
    return Number(localStorage.getItem(LEGER)) || 0;
  } catch {
    return 0;
  }
};
let dir!: Director;
const canvas = document.getElementById('jeu') as HTMLCanvasElement;
try {
  dir = new Director(canvas, (!!last && !last.debut) || relances() > 1);
  dir.g.stuck = () => {
    const n = (last?.n ?? 0) + 1;
    try {
      localStorage.setItem(LEGER, String(relances() + 1));
    } catch {
      /* stockage fermé : le choix ne sera pas retenu */
    }
    if (n <= 3 && keep({ n, t: Date.now(), at: where.value === 'niveau' ? level.value : null })) location.reload();
    else panne(t('perte_3d'));
  };
  const at = last?.at ?? undefined;
  if (last) keep({ ...last, at: null });
  void dir.boot(at).catch(broken);
} catch (e) {
  // la 3D perdue pendant qu'elle se prépare : le téléphone est occupé, on réessaie un instant plus tard
  const n = (last?.n ?? 0) + 1;
  if (canvas.getContext('webgl2')?.isContextLost() && n <= 3 && keep({ n, t: Date.now(), at: null, debut: true }))
    setTimeout(() => location.reload(), 900 * n);
  else broken(e);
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
/** Accès pour les essais automatiques. */
(globalThis as unknown as Record<string, unknown>).MT = {
  dir,
  cmd,
  where,
  save,
  settings,
  set,
  play,
  install,
  offline,
  audio,
  ombres,
  regler,
};
