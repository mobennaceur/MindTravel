/* Démarrage : la 3D, les modèles, le premier écran, la boucle d'images, puis la copie hors ligne. */
import { App } from './app.ts';
import { reglages } from './jeu/memoire.ts';
import { pertes, souffle } from './moteur/depart.ts';
import { chargeModeles } from './moteur/modeles.ts';
import { Vue } from './moteur/vue.ts';
import * as son from './son/son.ts';
import { mot } from './ui/mots.ts';
import type { Etat } from './ui/ui.ts';
import { DONS } from './jeu/dons.ts';

declare const __KIND__: string, __VERSION__: string;
const pose =
  matchMedia('(display-mode: standalone)').matches ||
  matchMedia('(display-mode: fullscreen)').matches ||
  (navigator as { standalone?: boolean }).standalone === true ||
  __KIND__ === 'ios';
let app: App | undefined;
const etat: Etat = { pose, invite: null, horsLigne: __KIND__ === 'ios', version: __VERSION__ };
document.documentElement.lang = reglages.langue;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  etat.invite = () => {
    void (e as Event & { prompt(): Promise<void> }).prompt();
    etat.invite = null;
  };
});
const attente = document.getElementById('attente')!,
  part = (v: number) => attente.style.setProperty('--part', v.toFixed(3));
const panne = (e: unknown) => {
  const why = String((e as Error)?.message ?? e);
  note('panne : ' + why.slice(0, 120));
  const b = document.getElementById('panne')!;
  console.error('MT::panne::' + JSON.stringify(why.slice(0, 300)));
  b.querySelector('p')!.textContent = mot(/webgl/i.test(why) ? 'sans3d' : 'panne');
  b.querySelector('small')!.textContent = why.slice(0, 200);
  b.querySelector('button')!.textContent = mot('relancer');
  b.hidden = false;
};
/* Le journal du démarrage : ce que chaque étape a pris. Il s'affiche avec ?journal, pour les essais sur un vrai Safari. */
const journal: string[] = [],
  voir = /[?&]journal\b/.test(location.search),
  calme = /[?&]calme(=net)?\b/.exec(location.search);
let bande: HTMLElement | undefined;
const note = (quoi: string) => {
  journal.push((performance.now() / 1000).toFixed(1) + ' ' + quoi);
  if (!voir) return;
  if (!bande) {
    bande = document.createElement('div');
    bande.id = 'journal';
    bande.setAttribute('role', 'img');
    document.body.append(bande);
  }
  bande.textContent = journal.slice(-8).join('\n');
  bande.setAttribute('aria-label', 'journal | ' + journal.join(' | '));
};
addEventListener('error', (e) =>
  note(`erreur : ${e.message} (${e.filename?.split('/').pop()}:${e.lineno}:${e.colno})`),
);
addEventListener('unhandledrejection', (e) =>
  note('refus : ' + String((e.reason as Error)?.message ?? e.reason).slice(0, 160)),
);
if (voir) {
  // ce que la page reçoit du doigt : l'essai le compare à ce qu'il a touché
  const nom = (n: Element) => n.closest?.('[data-a]')?.getAttribute('data-a') ?? (n.id || String(n.nodeName));
  for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click'] as const)
    addEventListener(
      t,
      (e) => {
        const r = document.querySelector('[data-a=pause]')?.getBoundingClientRect(),
          v = visualViewport;
        note(
          `${t} ${Math.round((e as PointerEvent).clientX)},${Math.round((e as PointerEvent).clientY)} ${nom(e.target as Element)}` +
            (t === 'pointerdown'
              ? ` (page ${Math.round(scrollY)} ${Math.round(v?.offsetTop ?? 0)} ${Math.round(v?.height ?? 0)}, pause ${r ? Math.round(r.x + r.width / 2) + ',' + Math.round(r.y + r.height / 2) : '-'})`
              : ''),
        );
      },
      true,
    );
  document.addEventListener('scroll', () => note('la page glisse de ' + Math.round(scrollY)));
  note(/Version\/\S+/.exec(navigator.userAgent)?.[0] ?? navigator.userAgent.slice(-60));
}
/** La 3D est perdue, ou n'a pas pu s'ouvrir : la page se relance seule, plus légère. Au quatrième échec, elle le dit. */
let relancee = false;
function relance(raison: string, compte = true) {
  if (relancee) return;
  relancee = true;
  app?.note();
  const n = pertes.n + (compte ? 1 : 0);
  note(`relance ${n} : ${raison}`);
  if (n > 3) {
    pertes.n = 2; // « Relancer » repart en version légère
    panne(Error(raison));
    return;
  }
  pertes.n = n;
  document.body.append(attente);
  attente.style.opacity = '1';
  const va = () => {
    if (document.hidden) document.addEventListener('visibilitychange', va, { once: true });
    else setTimeout(() => location.reload(), compte ? 500 * n : 0);
  };
  va();
}
async function demarre() {
  const toile = document.getElementById('jeu') as HTMLCanvasElement,
    leger = Math.min(2, pertes.n);
  toile.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    // l'iPhone reprend la puce graphique à une page en arrière-plan : ce n'est pas un échec
    relance('webgl : 3D perdue', !document.hidden);
  });
  let vue: Vue;
  try {
    vue = new Vue(toile, leger);
  } catch (e) {
    relance(String((e as Error)?.message ?? e));
    return;
  }
  note('contexte' + (leger ? ', léger ' + leger : ''));
  // pendant le chargement il n'y a rien à dessiner : l'écart entre deux images dit si le téléphone se bride lui-même
  const ecarts: number[] = [];
  let charge = true,
    dernier = 0;
  const attend = (t: number) => {
    if (!charge) return;
    if (dernier) ecarts.push(t - dernier);
    dernier = t;
    requestAnimationFrame(attend);
  };
  requestAnimationFrame(attend);
  part(0.15);
  await Promise.all([
    chargeModeles('jeu/modeles.bin').then(() => part(0.55)),
    Promise.all(['30px Titre', '500 16px Texte', '700 16px Texte'].map((f) => document.fonts.load(f, 'Éà0'))).catch(
      () => null,
    ),
  ]);
  charge = false;
  vue.cadence.repos(ecarts);
  note('modèles');
  part(0.6);
  await souffle();
  const boite = document.getElementById('ui')!,
    g = (app = new App(vue, toile, boite, etat, {
      installe: () => (etat.invite ? etat.invite() : g.ui.installe()),
      maj: () => suite?.(),
    }));
  try {
    await g.prepare();
    part(0.85);
    await souffle();
    g.commence();
    g.avance(1 / 60);
    const t = performance.now();
    g.dessine();
    // lire un point force la puce à finir : on sait ce que coûte une image entière
    const gl = vue.rendu.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    g.dessine();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    note(`deux images en ${Math.round(performance.now() - t)} ms, ${vue.rendu.info.programs!.length} programmes`);
  } catch (e) {
    if (!/webgl/i.test(String((e as Error)?.message)) && !vue.rendu.getContext().isContextLost()) throw e;
    relance(String((e as Error)?.message ?? e));
    return;
  }
  part(1);
  let tw = vue.w,
    th = vue.h;
  new ResizeObserver(() => {
    if (toile.clientWidth === tw && toile.clientHeight === th) return;
    tw = toile.clientWidth;
    th = toile.clientHeight;
    g.taille();
    g.dessine();
  }).observe(toile);
  let avant = performance.now(),
    vu = 0,
    peint = 0,
    fige = false,
    attendu = false;
  // au retour dans l'application, l'image arrêtée est redessinée : l'iPhone a pu la jeter
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !relancee && (attendu || g.enPause)) g.dessine();
  });
  if (calme && !calme[1]) {
    vue.cadence.finesse = 0.4;
    vue.taille();
  }
  const image = (t: number) => {
    requestAnimationFrame(image);
    const ms = t - avant;
    avant = t;
    if (relancee || document.hidden || MT.main || attendu) return;
    // une image en retard ralentit le jeu au lieu de le faire sauter
    g.avance(Math.min(Math.max(ms, 1) / 1000, 1 / 20));
    if (!g.visible) return;
    // en pause, rien ne bouge derrière la feuille : une image suffit, et la batterie respire
    if (g.enPause && fige) return;
    fige = g.enPause;
    if (calme) {
      // une machine d'essai s'étouffe à dessiner sans arrêt, et sa tâche se perd : deux images par seconde lui laissent de quoi répondre au doigt
      if (t - peint < 500) return;
      peint = t;
    } else vue.mesure(ms);
    g.dessine();
    if (voir && t - vu > 3000) {
      vu = t;
      note(
        `${vue.cadence.images} images/s, finesse ${vue.cadence.finesse.toFixed(2)}, son ${son.raison || son.etatSon()}`,
      );
    }
  };
  const MT = {
    journal,
    app: g,
    vue,
    son,
    etat,
    dons: DONS,
    /** Les essais tiennent l'horloge : la boucle s'arrête, `pas` avance de n images. */
    main: false,
    pas(n: number, x?: number, z?: number, dt = 1 / 60) {
      for (let i = 0; i < n; i++) {
        // sans direction donnée, c'est le vrai doigt posé sur l'écran qui dirige
        if (x !== undefined) {
          g.doigt.x = x;
          g.doigt.z = z ?? 0;
        }
        g.avance(dt);
      }
    },
    dessine: () => g.dessine(),
  };
  Object.assign(globalThis, { MT });
  requestAnimationFrame(image);
  if (voir) {
    // où en est la partie, lisible par un essai qui joue dans un vrai Safari
    const b = document.createElement('div');
    b.setAttribute('role', 'img');
    b.style.cssText = 'position:fixed;left:0;top:0;width:3px;height:3px;pointer-events:none';
    document.body.append(b);
    setInterval(() => {
      const p = g.partie,
        f = (v: number) => v.toFixed(1),
        // la place des boutons selon la page : iOS annonce parfois mal celle des boutons d'une feuille
        l =
          [...document.querySelectorAll<HTMLElement>('#ui button[data-a]')]
            .filter((e) => e.getClientRects().length)
            .map((e) => {
              const r = e.getBoundingClientRect();
              return `;${(e.getAttribute('aria-label') ?? e.innerText).trim().replace(/\s+/g, ' ')}@${Math.round(r.x + r.width / 2)},${Math.round(r.y + r.height / 2)}`;
            })
            .join('') + (attendu ? `;${mot('touche')}@${innerWidth / 2},${innerHeight / 2}` : '');
      b.setAttribute(
        'aria-label',
        (p
          ? `partie|${p.etat}|${f(p.h.x)}|${f(p.h.z)}|${f(p.h.charge)}|${f(p.h.vie)}|${f(p.part * 100)}|${p.ternes.length}|${g.enPause ? 1 : 0}|${innerWidth}|${innerHeight}`
          : `ecran|${g.ui.nom}`) + l,
      );
    }, 200);
  }
  const ouvre = () => {
    attendu = false;
    avant = performance.now();
    attente.classList.add('parti');
    attente.style.opacity = '0';
    attente.style.pointerEvents = 'none';
    setTimeout(() => relancee || attente.remove(), 500);
  };
  if (!g.partie) ouvre();
  else {
    // l'iPhone ne donne le son qu'après un toucher, et glisser le pouce n'en est pas un : un niveau qui s'ouvre tout seul attend donc le premier
    attendu = true;
    attente.className = 'pret';
    attente.querySelector('b')!.textContent = mot('touche');
    attente.removeAttribute('aria-hidden');
    attente.setAttribute('role', 'button');
    attente.setAttribute('aria-label', mot('touche'));
    attente.tabIndex = 0;
    attente.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    for (const t of ['pointerup', 'click', 'keydown'] as const) attente.addEventListener(t, () => attendu && ouvre());
    attente.focus({ preventScroll: true });
  }
}
let suite: (() => void) | null = null;
const lance = demarre().catch(panne);

/* Copie hors ligne : le navigateur garde tout le jeu, puis signale les nouvelles versions. */
if (__KIND__ === 'pwa' && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  etat.horsLigne = !!navigator.serviceWorker.controller;
  let reload = false;
  // une page cachée n'a plus la puce graphique : elle attend d'être revue pour se recharger
  const recharge = () => {
    if (!document.hidden) location.reload();
    else document.addEventListener('visibilitychange', () => location.reload(), { once: true });
  };
  // elle relit tous les fichiers : on la laisse attendre que le jeu soit lancé, pour ne pas le ralentir
  lance
    .then(() => new Promise((r) => setTimeout(r, 2500)))
    .then(() => navigator.serviceWorker.register('sw.js'))
    .then((r) => {
      const watch = (w: ServiceWorker | null) => {
        if (!w) return;
        // la toute première copie ne remplace rien. On le sait maintenant : plus tard, Safari l'annonce parfois « installée » alors
        // qu'elle garde déjà la page, et le jeu proposait une mise à jour qui n'existait pas
        const remplace = !!r.active;
        const ok = () => {
          if (w.state === 'installed' && remplace) {
            const charge = () => {
              reload = true;
              // déjà en place, elle n'attend plus rien : il suffit de recharger
              if (r.waiting) r.waiting.postMessage('go');
              else recharge();
            };
            suite = charge;
            // une partie en cours n'est jamais coupée : un bouton propose la nouvelle version, sinon elle se met en place dès que le
            // joueur quitte le jeu des yeux. L'iPhone oublie une version qui attend quand on ferme l'application
            if (document.getElementById('panne')!.hidden && app) app.neuve();
            else charge();
          }
          if (w.state === 'activated') etat.horsLigne = true;
        };
        w.addEventListener('statechange', ok);
        ok();
      };
      watch(r.installing ?? r.waiting);
      r.addEventListener('updatefound', () => watch(r.installing));
      if (r.active) etat.horsLigne = true;
      // une application posée sur l'écran d'accueil reste ouverte des jours : on demande la nouvelle version à l'ouverture, puis à chaque retour
      let last = 0;
      const ask = () => {
        if (document.hidden || !r.active || Date.now() - last < 600000) return;
        last = Date.now();
        r.update().catch(() => {});
      };
      ask();
      document.addEventListener('visibilitychange', () => {
        ask();
        if (document.hidden) suite?.();
      });
    })
    .catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reload) recharge();
  });
}
