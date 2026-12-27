/* Démarrage : la puce graphique, les images, l'accueil, la boucle, puis la copie hors ligne. */
import { App } from './app.ts';
import { reglages } from './memoire.ts';
import { pertes, souffle } from './moteur/depart.ts';
import { Cadence } from './moteur/cadence.ts';
import { reprises } from './rendu/gl.ts';
import { Peintre } from './rendu/peintre.ts';
import * as son from './son/son.ts';
import { mot } from './ui/mots.ts';
import type { Etat } from './ui/ui.ts';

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
        const r = document.querySelector('[data-a=batir]')?.getBoundingClientRect(),
          v = visualViewport;
        note(
          `${t} ${Math.round((e as PointerEvent).clientX)},${Math.round((e as PointerEvent).clientY)} ${nom(e.target as Element)}` +
            (t === 'pointerdown'
              ? ` (page ${Math.round(scrollY)} ${Math.round(v?.offsetTop ?? 0)} ${Math.round(v?.height ?? 0)}, bâtir ${r ? Math.round(r.x + r.width / 2) + ',' + Math.round(r.y + r.height / 2) : '-'})`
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
  let vue: Peintre;
  const cadence = new Cadence(leger ? 0.8 : 1);
  try {
    vue = new Peintre(toile, leger);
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
  part(0.1);
  await Promise.all(['30px Titre', '500 16px Texte', '700 16px Texte'].map((f) => document.fonts.load(f, 'Éà0'))).catch(
    () => null,
  );
  const boite = document.getElementById('ui')!,
    g = (app = new App(vue, toile, boite, etat, {
      installe: () => (etat.invite ? etat.invite() : g.ui.installe()),
      maj: () => suite?.(),
    }));
  try {
    await g.prepare((k) => part(0.1 + k * 0.8));
    charge = false;
    cadence.repos(ecarts);
    note(reprises ? `images, ${reprises} renvoyées` : 'images');
    await souffle();
    // une image entière, comptée : elle dit la finesse que ce téléphone peut tenir
    const gl = vue.gl,
      px1 = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    g.s.avance(1 / 60);
    g.s.dessine();
    if (vue.noir()) {
      note('sol noir au démarrage : terrain renvoyé');
      await vue.terrain(undefined, true);
      g.s.dessine();
    }
    const t = performance.now();
    g.s.dessine();
    px1();
    const ms = performance.now() - t;
    cadence.commence(ms);
    vue.finesse = cadence.finesse;
    g.taille();
    note(`une image en ${Math.round(ms)} ms`);
    g.commence();
  } catch (e) {
    if (!/webgl/i.test(String((e as Error)?.message)) && !vue.gl.isContextLost()) throw e;
    relance(String((e as Error)?.message ?? e));
    return;
  }
  part(1);
  let tw = toile.clientWidth,
    th = toile.clientHeight;
  new ResizeObserver(() => {
    if (toile.clientWidth === tw && toile.clientHeight === th) return;
    tw = toile.clientWidth;
    th = toile.clientHeight;
    g.taille();
    g.dessine();
  }).observe(toile);
  let avant = performance.now(),
    vu = 0,
    peint = 0;
  // au retour dans l'application, l'image arrêtée est redessinée : l'iPhone a pu la jeter
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !relancee && g.visible) g.dessine();
  });
  if (calme && !calme[1]) {
    vue.finesse = 0.4;
    g.taille();
  }
  const image = (t: number) => {
    requestAnimationFrame(image);
    const ms = t - avant;
    avant = t;
    if (relancee || document.hidden || MT.main) return;
    // une image en retard ralentit le jeu au lieu de le faire sauter
    g.avance(Math.min(Math.max(ms, 1) / 1000, 1 / 20));
    if (!g.enCite) return;
    if (calme) {
      // une machine d'essai s'étouffe à dessiner sans arrêt, et sa tâche se perd : deux images par seconde lui laissent de quoi répondre au doigt
      if (t - peint < 500) return;
      peint = t;
    } else if (cadence.note(ms)) {
      vue.finesse = cadence.finesse;
      g.taille();
    }
    g.dessine();
    if (g.controle()) note('sol noir : terrain renvoyé');
    if (voir && t - vu > 3000) {
      vu = t;
      note(`${cadence.images} images/s, finesse ${cadence.finesse.toFixed(2)}, son ${son.raison || son.etatSon()}`);
    }
  };
  const MT = {
    journal,
    app: g,
    vue,
    son,
    etat,
    cadence,
    /** Les essais tiennent l'horloge : la boucle s'arrête, `pas` avance de n images. */
    main: false,
    pas(n: number, dt = 1 / 60) {
      for (let i = 0; i < n; i++) g.avance(dt);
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
      const h = g.h,
        // la place des boutons selon la page : iOS annonce parfois mal celle des boutons d'une feuille
        l = [...document.querySelectorAll<HTMLElement>('#ui button[data-a]')]
          .filter((e) => e.getClientRects().length)
          .map((e) => {
            const r = e.getBoundingClientRect();
            return `;${(e.getAttribute('aria-label') ?? e.innerText).trim().replace(/\s+/g, ' ')}@${Math.round(r.x + r.width / 2)},${Math.round(r.y + r.height / 2)}`;
          })
          .join('');
      b.setAttribute(
        'aria-label',
        (g.enCite
          ? `cite|${h.m}|${h.etape?.id ?? '-'}|${h.valeur}|${g.c.saison}|${g.c.hab}|${g.c.res.ble}|${g.c.bats.length}|${g.epreuve ? 1 : 0}|${innerWidth}|${innerHeight}|${g.aFaire().flat().map(Math.round).join(',')}`
          : `ecran|${g.ui.nom}`) + l,
      );
    }, 200);
  }
  avant = performance.now();
  attente.style.opacity = '0';
  setTimeout(() => relancee || attente.remove(), 500);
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
