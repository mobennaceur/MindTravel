/* Joué dans l'application, sur l'iPhone simulé : le robot joue le premier niveau par de vrais évènements de toucher, passe d'écran en écran,
   et la console reçoit ce qu'il mesure. Ajouté à la copie de test seulement. Ces machines n'ont pas de carte graphique : la cadence relevée
   ne vaut pas pour un vrai téléphone, et WebKit y coupe parfois la 3D parce qu'elle répond trop lentement (« GPUProcess became unresponsive »).
   Le jeu doit alors se relancer seul ; le parcours le vérifie et reprend où il en était. */
(async () => {
  const say = (k, v) => console.log('MT::' + k + '::' + JSON.stringify(v ?? null)),
    wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    out = [],
    note = (what, ok, value) => {
      out.push({ what, ok: !!ok, value });
      say('mesure', { what, ok: !!ok, value });
    };
  const garde = JSON.parse(sessionStorage.getItem('mt.suite') || 'null');
  let photos = garde?.photos ?? 0,
    etape = garde?.etape ?? 0;
  const attend = async (f, ms = 20000) => {
    for (const t = Date.now(); Date.now() - t < ms; await wait(100))
      try {
        if (f()) return true;
      } catch {
        /* pas encore prêt */
      }
    return false;
  };
  addEventListener('error', (e) =>
    note('erreur : ' + e.message, false, (e.filename || '').split('/').pop() + ':' + e.lineno),
  );
  addEventListener('unhandledrejection', (e) =>
    note('promesse refusée', false, String(e.reason && (e.reason.stack || e.reason)).slice(0, 300)),
  );
  const t0 = performance.now();
  if (!(await attend(() => globalThis.MT, 300000))) {
    const p = document.getElementById('panne');
    note('le jeu démarre', false, p && !p.hidden ? p.innerText.slice(-160) : 'rien ne vient');
    say('fin', out);
    return;
  }
  const app = MT.app,
    toile = document.getElementById('jeu');
  // « Touche pour jouer » : le niveau qui s'ouvre tout seul attend un premier toucher
  const porte = document.querySelector('#attente.pret');
  if (porte) {
    await wait(1200);
    porte.dispatchEvent(new PointerEvent('pointerup', { pointerId: 6, pointerType: 'touch', bubbles: true }));
    await attend(() => !document.querySelector('#attente'));
  }
  toile.addEventListener('webglcontextlost', () => {
    const entendu = { ...garde?.entendu, ...MT.son.entendu };
    sessionStorage.setItem('mt.suite', JSON.stringify({ etape, photos, entendu, fois: (garde?.fois ?? 0) + 1 }));
    say('3d', 'coupée');
  });
  /* Dessine, demande une photo, puis attend que la machine l'ait prise. */
  const vue = async (nom) => {
    if (app.visible) app.dessine();
    await wait(700);
    if (app.visible) app.dessine();
    photos++;
    say('vue', nom);
    for (const t = Date.now(); Date.now() - t < 90000; await wait(300))
      try {
        if ((await fetch(`vue-${photos}.txt?${Date.now()}`)).ok) return;
      } catch {
        /* pas encore prise */
      }
  };
  const doigt = (n, x, y) =>
    toile.dispatchEvent(
      new PointerEvent(n, {
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        bubbles: true,
        clientX: x,
        clientY: y,
      }),
    );
  const touche = async (sel) => {
    const ok = await attend(() => document.querySelector(sel), 15000);
    if (!ok) return note('bouton ' + sel, false);
    const b = document.querySelector(sel);
    b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 8, pointerType: 'touch', bubbles: true }));
    b.click();
    await wait(200);
  };
  const rideau = () => attend(() => document.querySelector('.rideau').hidden && !app.passage, 30000);
  /** L'image a-t-elle du relief ? Une toile vide est d'une seule couleur. */
  const relief = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 40;
    app.dessine();
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(toile, 0, 0, 40, 40);
    const d = x.getImageData(0, 0, 40, 40).data;
    let a = 255,
      b = 0;
    for (let i = 0; i < d.length; i += 4) {
      a = Math.min(a, d[i]);
      b = Math.max(b, d[i]);
    }
    return b - a;
  };
  try {
    note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
    if (garde)
      note(
        'la 3D coupée par la machine, le jeu se relance seul',
        garde.fois < 4 && (app.partie || app.ui.nom),
        `fois ${garde.fois}, écran ${app.partie ? 'partie' : app.ui.nom}`,
      );
    else {
      note(
        'taille',
        innerHeight >= screen.height - 1,
        `${innerWidth} x ${innerHeight}, écran ${screen.width} x ${screen.height}, densité ${devicePixelRatio}`,
      );
      note(
        'polices',
        ['30px Titre', '500 16px Texte'].every((f) => document.fonts.check(f, 'Éà')),
      );
      note('la première partie s’ouvre toute seule', app.partie && app.partie.i === 0);
      note('encoche respectée', document.querySelector('.haut').getBoundingClientRect().top > 44);
      let n = 0,
        on = true;
      const f = () => {
        n++;
        if (on) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
      await wait(6000);
      on = false;
      note(
        'images par seconde, sans carte graphique',
        true,
        `${Math.round((n / 6) * 10) / 10}, finesse ${MT.vue.cadence.finesse.toFixed(2)}, image la plus courte ${MT.vue.cadence.base.toFixed(1)} ms`,
      );
    }
    // la suite va à son propre rythme : la boucle d'images s'arrête, le temps du jeu avance à la main
    MT.main = true;
    MT.vue.cadence.finesse = 0.7;
    MT.vue.taille();
    MT.pas(230);
    if (etape < 1) {
      note('le monde est dessiné', relief() > 60, 'relief ' + relief());
      await vue('debut');
      const p = app.partie,
        r = robot(p, { soin: 0.7, complet: true, graine: 3 });
      let dons = 0,
        coups = 0,
        tours = 0;
      doigt('pointerdown', 200, 600);
      while (p.etat !== 'fini' && tours++ < 1500) {
        if (p.etat === 'don') {
          doigt('pointerup', 200, 600);
          await wait(700);
          if (!dons++) await vue('don');
          await touche('.dons .carte');
          await attend(() => p.etat === 'joue');
          doigt('pointerdown', 200, 600);
          continue;
        }
        const [x, z, c] = p.etat === 'joue' ? r() : [0, 0, false];
        if (c || p.veutRalenti < 1) {
          coups++;
          await touche('.coup');
        }
        doigt('pointermove', 200 + x * 60, 600 + z * 60);
        MT.pas(6);
        if (tours === 70) await vue('combat');
        if (tours % 20 === 19) await wait(0);
      }
      doigt('pointerup', 200, 600);
      note(
        'le premier niveau se gagne au doigt',
        p.etat === 'fini' && !p.h.mort,
        `${Math.round(p.temps)} s, ${dons} dons, ${coups} grands coups`,
      );
      etape = 1;
      note('la feuille de victoire s’affiche', await attend(() => document.querySelector('.fin .feuille')));
      MT.pas(60);
      await wait(2500);
      await vue('victoire');
    }
    if (etape < 2) {
      await touche(app.partie ? '[data-a=continue]' : '[data-a=voyage]');
      await rideau();
      note('la carte montre sept îles', await attend(() => document.querySelectorAll('.ile canvas').length === 7));
      await wait(800);
      await vue('carte');
      etape = 2;
    }
    if (etape < 3) {
      if (app.ui.nom !== 'accueil') {
        await touche('[data-a=accueil]');
        await rideau();
      }
      MT.pas(150);
      note('la terrasse est dessinée', relief() > 60, 'relief ' + relief());
      await vue('accueil');
      etape = 3;
    }
    await touche('[data-a=heros]');
    await rideau();
    MT.pas(60);
    await vue('heros');
    note('la progression est gardée', JSON.parse(localStorage.getItem('mindtravel.5.partie')).niveaux[0]);
    const entendu = { ...garde?.entendu, ...MT.son.entendu };
    note('sons joués', entendu.jet > 0 && entendu.stele > 0, JSON.stringify(entendu).slice(0, 300));
  } catch (e) {
    note('le parcours', false, String((e && (e.stack || e)) || 'erreur').slice(0, 300));
  }
  say('fin', out);
})();
