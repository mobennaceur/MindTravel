/* Joué dans l'application, sur l'iPhone simulé : parcourt le jeu et dit dans la console ce qu'il mesure. Ajouté à la copie de test seulement.
   Les machines de GitHub n'ont pas toujours de carte graphique : les délais sont larges, et la cadence relevée ne vaut pas pour un vrai téléphone. */
(async () => {
  const say = (k, v) => console.log('MT::' + k + '::' + JSON.stringify(v ?? null)),
    wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    out = [];
  const note = (what, ok, value) => {
    out.push({ what, ok: !!ok, value });
    say('mesure', { what, ok: !!ok, value });
  };
  const until = async (f, ms) => {
    const t = Date.now();
    while (Date.now() - t < ms) {
      try {
        if (f()) return true;
      } catch {
        /* pas encore prêt */
      }
      await wait(120);
    }
    return false;
  };
  /* Demande une photo, puis attend que la machine l'ait prise : elle dépose alors un petit fichier à côté de la page. */
  let photos = 0;
  const vue = async (n) => {
    await wait(1500);
    say('vue', n);
    const k = ++photos;
    for (let i = 0; i < 120; i++) {
      await wait(500);
      try {
        if ((await fetch(`vue-${k}.txt?${i}`)).ok) return;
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
  if (!(await until(() => globalThis.MT && MT.where.value === 'titre', 180000))) {
    const p = document.getElementById('panne');
    note('le jeu démarre', false, p && !p.hidden ? p.innerText.slice(-160) : 'pas de titre');
    say('fin', out);
    return;
  }
  const g = MT.dir.g,
    gl = g.r.getContext();
  const fps = async (s) => {
    let n = 0,
      on = true;
    const c = () => {
      n++;
      if (on) requestAnimationFrame(c);
    };
    requestAnimationFrame(c);
    await wait(s * 1000);
    on = false;
    return Math.round(n / s);
  };
  let lost = 0;
  g.canvas.addEventListener('webglcontextlost', () => lost++);
  note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
  note('WebGL 2', gl instanceof WebGL2RenderingContext, gl.getParameter(gl.VERSION));
  note('taille', true, innerWidth + ' x ' + innerHeight + ', densité ' + devicePixelRatio);
  await vue('titre');
  note('images par seconde, titre', true, await fps(3));

  const look = {
    sex: 'f',
    skin: '#c08a62',
    hair: 'queue',
    hairColor: '#3b2418',
    eyes: '#5b3a1e',
    top: 'veste',
    topColor: '#8e4a3a',
    bottom: 'pantalon',
    bottomColor: '#5f5342',
    shoes: 'bottes',
    bag: 'sacoche',
    bagColor: '#7c5231',
    accent: '#7a4b2a',
  };
  const read = async () => {
    for (let i = 0; i < 60 && MT.play.dial.value; i++) {
      const d = MT.play.dial.value;
      d.pick(d.leave ? d.choices.length - 1 : 0);
      await wait(260);
    }
  };
  MT.cmd.begin();
  await wait(2500);
  await vue('ouverture');
  document.querySelector('.passer')?.click();
  note('création du personnage', await until(() => MT.where.value === 'creer', 90000));
  await vue('creation');
  MT.cmd.create('Simulateur', look, 0, 'sacoche');
  note('bibliothèque', await until(() => MT.where.value === 'biblio' && MT.play.dial.value, 90000));
  await vue('gardienne');
  await read();
  await vue('bibliotheque');
  note('images par seconde, bibliothèque', true, await fps(3));

  const t1 = performance.now();
  MT.cmd.travel('egypte');
  note(
    'Gizeh',
    await until(() => MT.where.value === 'gizeh', 180000),
    Math.round(performance.now() - t1) + ' ms, portes comprises',
  );
  await until(() => !MT.play.door.value, 60000);
  await vue('gizeh');
  note('images par seconde, Gizeh', true, await fps(4));
  note('triangles', true, g.r.info.render.triangles);
  note('appels de dessin', true, g.r.info.render.calls);
  MT.set({ quality: 'basse' });

  const s = MT.dir.giza;
  s.warp(-33.6, -8.7, Math.PI);
  await until(() => MT.play.goal.value && !s.input.locked, 90000);
  await vue('traineau');
  await until(() => s.talkers.kai, 90000);
  s.talkers.kai?.();
  note('dialogue', await until(() => MT.play.dial.value, 120000));
  await vue('kai');
  await read();
  await until(() => !s.input.locked, 60000);

  MT.cmd.lens();
  await until(() => MT.play.lens.value, 30000);
  await read();
  await vue('lentille');
  note('la Lentille s’ouvre', !!MT.play.lens.value, MT.play.lens.value?.hit?.t ?? null);
  MT.cmd.lensClose();
  await wait(1500);

  MT.cmd.lab('sable');
  note("banc d'essai", await until(() => MT.play.game.value?.n === 'sable', 60000));
  await vue('sable');
  MT.play.game.value?.s.quit();
  await wait(2500);
  MT.play.open('carnet');
  await vue('carnet');
  MT.play.closeAll();
  await wait(300);
  note('sauvegarde écrite', !!localStorage.getItem('mindtravel.v1'));
  note('mémoire graphique reprise par le système, puis rendue', true, lost + ' fois');
  say('fin', out);
})();
