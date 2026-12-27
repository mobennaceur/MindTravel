/* Joué dans l'application, sur l'iPhone simulé : le début se joue par de vrais évènements de toucher, puis le robot bâtit la cité entière,
   et la console reçoit ce que la page mesure. Ajouté à la copie de test seulement. Ces machines n'ont pas de carte graphique : la cadence relevée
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
  toile.addEventListener('webglcontextlost', () => {
    const entendu = { ...garde?.entendu, ...MT.son.entendu };
    sessionStorage.setItem('mt.suite', JSON.stringify({ etape, photos, entendu, fois: (garde?.fois ?? 0) + 1 }));
    say('3d', 'coupée');
  });
  /* Dessine, demande une photo, puis attend que la machine l'ait prise. */
  const vue = async (nom) => {
    if (app.enCite) app.dessine();
    await wait(700);
    if (app.enCite) app.dessine();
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
  const rideau = () => attend(() => document.querySelector('.rideau').hidden, 30000);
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
  const pas = (s) => MT.pas(Math.round(s * 30), 1 / 30),
    ferme = async () => {
      for (let i = 0; i < 4 && document.querySelector('#dessus .c.large'); i++) await touche('#dessus .c.large');
    };
  try {
    note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
    if (garde)
      note(
        'la 3D coupée par la machine, le jeu se relance seul',
        garde.fois < 5 && app.ui.nom === 'accueil',
        `fois ${garde.fois}`,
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
      note(
        'huit civilisations, une jouable',
        document.querySelectorAll('.civ').length === 8 && document.querySelectorAll('[data-a=entre]').length === 1,
      );
      note(
        'encoche respectée',
        document.querySelector('.reg').getBoundingClientRect().top > 44 &&
          document.querySelector('.logo').getBoundingClientRect().top > 44,
      );
      await wait(1500);
      await vue('accueil');
    }
    await touche('[data-a=entre]');
    note('la cité s’ouvre', (await attend(() => app.enCite)) && (await rideau()));
    if (!garde) {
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
        `${Math.round((n / 6) * 10) / 10}, finesse ${MT.vue.finesse}`,
      );
    }
    // la suite va à son propre rythme : la boucle d'images s'arrête, le temps du jeu avance à la main
    MT.main = true;
    if (etape < 1) {
      note('le territoire est dessiné', relief() > 60, 'relief ' + relief());
      await vue('territoire');
      // le premier champ, au doigt : l'étal, le champ, la carte, puis « Poser »
      await touche('[data-a=batir]');
      await wait(500);
      await vue('etal');
      await touche('.lot[data-v=champ]');
      pas(1);
      const [a, b] = app.aFaire();
      doigt('pointerdown', ...a);
      for (let i = 1; i <= 12; i++) {
        doigt('pointermove', a[0] + ((b[0] - a[0]) * i) / 12, a[1] + ((b[1] - a[1]) * i) / 12);
        pas(0.05);
      }
      doigt('pointerup', ...b);
      pas(0.3);
      await vue('champ');
      await touche('[data-a=valide]');
      note(
        'le champ se pose au doigt',
        app.c.bats.some((q) => q.t === 'champ'),
      );
      etape = 1;
    }
    if (etape < 2) {
      const r = new ROBOT.Robot(3, app),
        vus = new Set();
      let k = 0;
      // le joueur mécanique met sept à huit minutes de jeu : douze lui laissent de la marge
      for (let t = 0; t < 6000 && !(app.h.finie && !app.bilan && !app.ui.voilee); t++) {
        if (!app.ui.voilee && !app.epreuve && t % 4 === 0) r.joue();
        pas(0.12);
        if (app.epreuve) {
          app.epreuve.robot();
          app.epreuve.dessine?.();
        }
        const q = `${app.h.m}-${app.h.etape?.id}`;
        if (!vus.has(q)) {
          vus.add(q);
          if (['0-terre', '0-canal', '1-reserve', '2-cedre', '3-etages', '4-grande'].includes(q)) {
            app.cam.va(app.c.bats[0].x + 3, app.c.bats[0].y + 3, app.zoomBon, 0.01);
            pas(0.1);
            await vue('mission' + 'abcdefgh'[k++]);
          }
        }
        if (document.querySelector('#dessus .voile')) await ferme();
        if (t % 20 === 19) await wait(0);
      }
      note(
        'les cinq missions se terminent',
        app.h.finie,
        `${vus.size} étapes, ${app.c.hab} habitants, ${app.c.bats.length} bâtiments, ${app.c.savoirs.length} découvertes`,
      );
      note('la pyramide est finie', app.c.le('pyramide')?.e === 8);
      app.cam.va(22, 22, app.cam.zmin, 0.01);
      pas(0.2);
      await vue('pyramide');
      app.note();
      etape = 2;
    }
    await touche('[data-a=livre]');
    await wait(400);
    await vue('livre');
    await touche('[data-a=ferme]');
    note('la cité est gardée', (localStorage.getItem('mindtravel.6.egypte') || '').length > 500);
    const entendu = { ...garde?.entendu, ...MT.son.entendu };
    note('sons joués', Object.keys(entendu).length > 8, JSON.stringify(entendu).slice(0, 400));
  } catch (e) {
    note('le parcours', false, String((e && (e.stack || e)) || 'erreur').slice(0, 300));
  }
  say('fin', out);
})();
