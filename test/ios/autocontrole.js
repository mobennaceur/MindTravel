/* Joué dans l'application, sur l'iPhone simulé : un doigt simulé parcourt le chapitre en recopiant les gestes que l'aide montre, et la console reçoit ce qu'il mesure.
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
  addEventListener('error', (e) =>
    note('erreur : ' + e.message, false, (e.filename || '').split('/').pop() + ':' + e.lineno),
  );
  addEventListener('unhandledrejection', (e) =>
    note('promesse refusée', false, String(e.reason && (e.reason.stack || e.reason)).slice(0, 300)),
  );
  const t0 = performance.now();
  if (!(await attend(() => globalThis.MT && MT.jeu, 300000))) {
    const p = document.getElementById('panne');
    note('le jeu démarre', false, p && !p.hidden ? p.innerText.slice(-160) : 'rien ne vient');
    say('fin', out);
    return;
  }
  const jeu = MT.jeu,
    toile = document.getElementById('jeu');
  toile.addEventListener('webglcontextlost', () => note('la 3D est gardée par le téléphone', false));
  const dessine = () => {
    MT.vue.rendu.shadowMap.needsUpdate = true;
    MT.vue.dessine();
  };
  /* Dessine, demande une photo, puis attend que la machine l'ait prise : elle dépose alors un petit fichier à côté de la page. */
  const vue = async (n) => {
    dessine();
    await wait(1500);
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
  /** Fait passer s secondes de jeu sans dessiner, plus vite que la montre. */
  const avance = async (s) => {
    for (let i = 0; i < s * 60; i++) {
      jeu.avance(1 / 60);
      MT.vue.scene.updateMatrixWorld(); // le doigt vise des positions à jour, comme quand l'image est dessinée
      await 0;
      if (i % 20 === 19) await wait(0);
    }
  };
  const ev = (n, p) =>
    toile.dispatchEvent(
      new PointerEvent(n, {
        pointerId: 7,
        pointerType: 'touch',
        isPrimary: true,
        bubbles: true,
        clientX: p.x,
        clientY: p.y,
      }),
    );
  const recopie = async (q) => {
    const P = q.p,
      n = P.length > 1 ? 16 : 0;
    ev('pointerdown', P[0]);
    await avance(0.06);
    for (let i = 1; i <= n; i++) {
      const k = (i / n) * (P.length - 1),
        j = Math.min(P.length - 2, Math.floor(k)),
        f = k - j;
      ev('pointermove', { x: P[j].x + (P[j + 1].x - P[j].x) * f, y: P[j].y + (P[j + 1].y - P[j].y) * f });
      await avance((q.d * 0.7) / n);
    }
    await avance(q.tient * 1.35);
    ev('pointerup', P.at(-1));
    await avance(0.35);
  };
  /** L'image a-t-elle du relief ? Une toile vide est d'une seule couleur. Garde aussi la clarté du milieu de l'écran. */
  let clarte = 0;
  const relief = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 40;
    dessine();
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(toile, 0, 0, 40, 40);
    const d = x.getImageData(0, 0, 40, 40).data;
    let a = 255,
      b = 0;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) {
      a = Math.min(a, d[i]);
      b = Math.max(b, d[i]);
      const c = (i / 4) % 40,
        l = Math.floor(i / 160);
      if (c > 7 && c < 32 && l > 13 && l < 26) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
    }
    clarte = Math.round(s / (24 * 12));
    return b - a;
  };
  try {
    note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
    note(
      'taille',
      innerHeight >= screen.height - 1,
      `${innerWidth} x ${innerHeight}, écran ${screen.width} x ${screen.height}, densité ${devicePixelRatio}`,
    );
    note(
      'polices',
      ['30px Marcellus', '17px Instrument'].every((f) => document.fonts.check(f)) &&
        document.fonts.check('30px Grec', 'ΗΡΩΝ'),
    );
    note('encoche respectée', document.querySelector('#ouvre svg').getBoundingClientRect().top > 44);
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
      Math.round((n / 6) * 10) / 10 +
        ', finesse ' +
        MT.vue.cadence.finesse.toFixed(2) +
        ', image la plus courte ' +
        MT.vue.cadence.base.toFixed(1) +
        ' ms',
    );
    // la suite va à son propre rythme : la boucle d'images s'arrête, le temps du jeu avance à la main
    MT.etat.pause(true);
    MT.vue.cadence.finesse = 0.7;
    MT.vue.taille();
    note('la nuit est peinte', relief() > 40, 'relief ' + relief());
    await vue('nuit');
    const noms = jeu.noms;
    for (const e of noms.slice(0, -1)) {
      const debut = Date.now();
      let t = 0,
        g = 0;
      await avance(1.4);
      if (e !== 'lampe') await vue(e);
      // de face, la porte de bronze est en pleine lumière : trop sombre, c'est que l'éclairage de la lampe est perdu
      if (e === 'verrous') note('la lampe éclaire la machine', relief() && clarte > 95, 'clarté ' + clarte);
      while (jeu.etape === e && t < 70) {
        const q = MT.geste(),
          // de loin, le cadran se touche pour s'approcher ; tout le reste attend que l'aide ramène la caméra
          loin = e === 'cadran' && !jeu._.miroir.actif;
        if (
          !q ||
          !(q.pres || loin) ||
          !(q.p[0].x > 0 && q.p[0].x < innerWidth && q.p[0].y > 0 && q.p[0].y < innerHeight)
        ) {
          await avance(0.25);
          t += 0.25;
          continue;
        }
        if (loin && !q.pres) {
          ev('pointerdown', q.p[0]);
          ev('pointerup', q.p[0]);
          await avance(0.6);
          t += 0.6;
          continue;
        }
        await recopie(q);
        g++;
        t += q.d + q.tient + 0.4;
      }
      note(
        e + ' : l’étape se finit en suivant l’aide',
        jeu.etape !== e,
        `${g} gestes, ${Math.round((Date.now() - debut) / 1000)} s`,
      );
      if (jeu.etape === e) break;
    }
    for (let i = 0; i < 60 && !document.getElementById('fin'); i++) await avance(0.5);
    note('la fin du chapitre s’affiche', !!document.getElementById('fin'));
    await wait(2500);
    await vue('fin');
    note('son', MT.son.entendu.lourd > 0, JSON.stringify(MT.son.entendu));
  } catch (e) {
    note('le parcours', false, String((e && (e.stack || e)) || 'erreur').slice(0, 300));
  }
  say('fin', out);
})();
