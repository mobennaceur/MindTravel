/* Joué dans l'application, sur l'iPhone simulé : un doigt simulé parcourt le jeu en recopiant les gestes que le jeu montre, et la console reçoit ce qu'il mesure.
   Ajouté à la copie de test seulement. Ces machines n'ont pas de carte graphique : la cadence relevée ne vaut pas pour un vrai téléphone. */
(async () => {
  const say = (k, v) => console.log('MT::' + k + '::' + JSON.stringify(v ?? null)),
    wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    out = [],
    note = (what, ok, value) => {
      out.push({ what, ok: !!ok, value });
      say('mesure', { what, ok: !!ok, value });
    };
  let photos = 0;
  const attend = async (f, ms = 20000) => {
    for (const t = Date.now(); Date.now() - t < ms; await wait(100))
      try {
        if (f()) return true;
      } catch {
        /* pas encore prêt */
      }
    return false;
  };
  /* Demande une photo, puis attend que la machine l'ait prise : elle dépose alors un petit fichier à côté de la page. */
  const vue = async (n) => {
    await wait(1200);
    const k = ++photos;
    say('vue', n);
    for (let i = 0; i < 240; i++) {
      await wait(500);
      try {
        const r = await fetch(`vue-${k}.txt?${i}`);
        if (r.ok && (await r.text()).trim() === 'ok') return; // un fichier absent peut recevoir la page d'accueil en réponse
      } catch {
        /* pas encore */
      }
    }
  };
  addEventListener('error', (e) =>
    note('erreur : ' + e.message, false, (e.filename || '').split('/').pop() + ':' + e.lineno),
  );
  addEventListener('unhandledrejection', (e) =>
    note('promesse refusée', false, String(e.reason && (e.reason.stack || e.reason)).slice(0, 300)),
  );

  const t0 = performance.now();
  if (!(await attend(() => globalThis.MT && MT.moteur, 180000))) {
    const p = document.getElementById('panne');
    note('le jeu démarre', false, p && !p.hidden ? p.innerText.slice(-160) : 'rien ne vient');
    say('fin', out);
    return;
  }
  const M = MT.moteur,
    V = MT.V,
    S = () => M.scene;

  /* ---- temps et doigt ---- */
  /** Fait passer s secondes de jeu, plus vite que la montre. */
  const avance = async (s) => {
    for (let i = 0; i < s * 60; i++) {
      S().tick(1 / 60);
      await 0;
      if (i % 30 === 29) await wait(0);
    }
  };
  const ev = (n, p) =>
    M.c.dispatchEvent(
      new PointerEvent(n, {
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        bubbles: true,
        clientX: p.x,
        clientY: p.y,
      }),
    );
  /** Recopie le geste que le jeu montrerait à cet instant. */
  const copie = async () => {
    const m = S().pause ? null : S().montre();
    if (!m) return avance(0.3);
    const P = m.path.map((q) => S().px(q)),
      n = Math.max(6, Math.min(24, Math.round((m.s ?? 1.4) / 0.06)));
    ev('pointerdown', P[0]);
    for (let i = 1; i <= n; i++) {
      const q = (i / n) * (P.length - 1),
        a = P[Math.floor(q)],
        b = P[Math.min(P.length - 1, Math.floor(q) + 1)],
        f = q - Math.floor(q);
      ev('pointermove', { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      await avance((m.s ?? 1.4) / n);
    }
    await avance(0.12);
    ev('pointerup', P.at(-1));
    await avance(0.15);
  };
  /** La toile a-t-elle du relief ? Une toile vide est d'une seule couleur. Rend aussi la clarté moyenne. */
  const image = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 40;
    M.draw();
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(M.c, 0, 0, 40, 40);
    const d = x.getImageData(0, 0, 40, 40).data;
    let a = 255,
      b = 0;
    for (let i = 0; i < d.length; i += 4) {
      a = Math.min(a, d[i]);
      b = Math.max(b, d[i]);
    }
    return b - a;
  };
  const cadence = async (s) => {
    let n = 0,
      on = true;
    const f = () => {
      n++;
      if (on) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    await wait(s * 1000);
    on = false;
    return Math.round((n / s) * 10) / 10;
  };
  const bouton = (s) =>
    [...document.querySelectorAll('button')].find((b) => (b.ariaLabel || b.textContent).trim() === s);
  const lieu = (l) => attend(() => V.lieu.value === l && !M.occupe.value, 40000);
  const ouvre = async (id, m) => {
    await attend(() => !M.occupe.value);
    V.joue(id, m);
    return attend(() => V.jeu.value === id && V.lieu.value === 'jeu' && !M.occupe.value, 40000);
  };

  const steps = {
    async ouverture() {
      note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
      note(
        'taille',
        innerHeight >= screen.height - 1,
        `${innerWidth} x ${innerHeight}, écran ${screen.width} x ${screen.height}, densité ${devicePixelRatio}`,
      );
      note(
        'polices',
        ['20px Marcellus', '20px Instrument', '600 20px Instrument'].every((f) => document.fonts.check(f)) &&
          document.fonts.check('20px Hiero', '𓊪') &&
          document.fonts.check('20px Grec', 'Π'),
      );
      note(
        'encoche respectée',
        bouton(MT.settings.value.lang === 'fr' ? 'Réglages' : 'Settings').getBoundingClientRect().top > 44,
      );
      note('la toile est peinte', image() > 60, 'relief ' + image());
      note('images par seconde, ouverture', true, await cadence(4));
      await vue('titre');
      MT.set({ lang: 'fr' });
      await wait(300);
      bouton('Commencer').click();
      note('« Commencer » ouvre la première expérience', (await lieu('jeu')) && V.jeu.value === 'traineau');
      note('son', await attend(() => MT.audio.etat() === 'running', 8000), MT.audio.etat());
    },
    async atlas() {
      V.atlas();
      note("l'atlas s'ouvre", (await lieu('atlas')) && document.querySelectorAll('.civ').length === 16);
      await vue('atlas');
      MT.vue.value = 'fils';
      await wait(400);
      await vue('fils');
      V.versMonde('grece');
      await lieu('monde');
      await vue('grece');
    },
    async experiences() {
      for (const [id, manche] of [
        ['traineau', 0],
        ['cartouche', 0],
        ['canaux', 1],
        ['eratosthene', 1],
        ['caverne', 1],
        ['anticythere', 2],
        ['aqueduc', 2],
        ['voute', 1],
        ['fontaines', 1],
      ]) {
        const debut = Date.now();
        if (!(await ouvre(id, manche))) return note(id, false, "ne s'ouvre pas");
        if (id === 'canaux' || id === 'caverne') await copie();
        note(id + ' : la toile est peinte', image() > 40, 'relief ' + image());
        if (id === 'canaux') note('images par seconde, canaux', true, await cadence(4));
        await vue(id);
        for (let k = 0; k < 60 && S().manche === manche && !S().pause; k++) await copie();
        note(
          id + ' : la manche se gagne en recopiant',
          S().pause || S().manche > manche,
          Math.round((Date.now() - debut) / 1000) + ' s',
        );
      }
    },
    async decouverte() {
      await ouvre('caverne', 2);
      for (let k = 0; k < 40 && !MT.finie.value; k++) await copie();
      note(
        'la découverte s’ouvre',
        (await attend(() => MT.finie.value === 'caverne')) && !!document.querySelector('.trouvee'),
      );
      await vue('decouverte');
      bouton('Approfondir').click();
      note('la fiche s’ouvre', await attend(() => document.querySelectorAll('.certitudes li').length === 3));
      await vue('fiche');
      bouton('Fermer').click();
      V.musee();
      await lieu('musee');
      note('le musée garde l’objet', document.querySelectorAll('.salle li button:not(.verrou)').length >= 1);
      await vue('musee');
      note('sauvegarde écrite', /"caverne":3/.test(localStorage.getItem('mindtravel.v3') ?? ''));
    },
  };
  for (const [k, f] of Object.entries(steps))
    try {
      await f();
    } catch (e) {
      note('étape ' + k, false, String((e && (e.stack || e)) || 'erreur').slice(0, 300));
    }
  say('fin', out);
})();
