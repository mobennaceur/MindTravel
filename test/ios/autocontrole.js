/* Joué dans l'application, sur l'iPhone simulé : parcourt le jeu et dit dans la console ce qu'il mesure. Ajouté à la copie de test seulement.
   Les machines de GitHub n'ont pas toujours de carte graphique : les délais sont larges, et la cadence relevée ne vaut pas pour un vrai téléphone.
   Si le jeu se relance après une perte de la 3D, le parcours reprend à l'étape interrompue. */
(async () => {
  const say = (k, v) => console.log('MT::' + k + '::' + JSON.stringify(v ?? null)),
    wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    S = JSON.parse(sessionStorage.getItem('essai') ?? '{"out":[],"done":[],"photos":0,"lost":0,"relances":-1}'),
    keep = () => sessionStorage.setItem('essai', JSON.stringify(S));
  S.relances++;
  keep();
  const note = (what, ok, value) => {
    S.out.push({ what, ok: !!ok, value });
    keep();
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
  const vue = async (n) => {
    await wait(1500);
    const k = ++S.photos;
    keep();
    say('vue', n);
    for (let i = 0; i < 360; i++) {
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
  if (!(await until(() => globalThis.MT && MT.where.value === 'titre', 180000)) && !S.done.length) {
    const p = document.getElementById('panne');
    note('le jeu démarre', false, p && !p.hidden ? p.innerText.slice(-160) : 'pas de titre');
    say('fin', S.out);
    return;
  }
  const g = MT.dir.g,
    gl = g.r.getContext(),
    P = MT.play;
  g.canvas.addEventListener('webglcontextlost', () => {
    S.lost++;
    keep();
    say('3d', 'perdue');
  });
  g.canvas.addEventListener('webglcontextrestored', () => say('3d', 'rendue'));
  if (S.relances) say('3d', 'relance ' + S.relances + (g.light ? ', version allégée' : ''));
  const fps = async (s) => {
    const n = g.r.info.render.frame;
    await wait(s * 1000);
    return Math.round((g.r.info.render.frame - n) / s);
  };
  /* Dessine une image et regarde si elle a du relief : une toile vide est d'une seule couleur. */
  const relief = () => {
    if (g.lost || gl.isContextLost()) return 0;
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    g.draw();
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(g.canvas, 0, 0, 32, 32);
    const d = x.getImageData(0, 0, 32, 32).data;
    let a = 255,
      b = 0;
    for (let i = 0; i < d.length; i += 4) {
      a = Math.min(a, d[i]);
      b = Math.max(b, d[i]);
    }
    return b - a;
  };
  const visible = async (where) => {
    let r = 0;
    await until(() => (r = relief()) > 24, 45000);
    note('la 3D est visible, ' + where, r > 24, 'relief ' + r);
  };
  const read = async () => {
    for (let i = 0; i < 60 && P.dial.value; i++) {
      const d = P.dial.value;
      d.pick(d.leave ? d.choices.length - 1 : 0);
      await wait(260);
    }
  };
  const gizeh = async () => {
    await until(() => MT.where.value === 'gizeh' || MT.where.value === 'biblio', 120000);
    if (MT.where.value === 'biblio') {
      await until(() => P.dial.value, 6000);
      await read();
      MT.cmd.travel('egypte');
    }
    return (await until(() => MT.where.value === 'gizeh', 180000)) && until(() => !P.door.value, 60000);
  };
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

  const steps = {
    async titre() {
      note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
      note('WebGL 2', gl instanceof WebGL2RenderingContext, gl.getParameter(gl.VERSION));
      note('taille', true, innerWidth + ' x ' + innerHeight + ', densité ' + devicePixelRatio);
      await visible('écran titre');
      note('images par seconde, titre', true, await fps(3));
      await vue('titre');
    },
    async depart() {
      if (!MT.save.value) {
        MT.cmd.begin();
        await wait(2500);
        note('son', true, MT.audio.state());
        await vue('ouverture');
        document.querySelector('.passer')?.click();
        note('création du personnage', await until(() => MT.where.value === 'creer', 90000));
        await vue('creation');
        MT.cmd.create('Simulateur', look, 0, 'sacoche');
      }
      note('bibliothèque', await until(() => MT.where.value === 'biblio' && P.dial.value, 90000));
      await vue('gardienne');
      await read();
      await visible('bibliothèque');
      note('images par seconde, bibliothèque', true, await fps(3));
      await vue('bibliotheque');
    },
    async gizeh() {
      const t = performance.now();
      note('Gizeh', await gizeh(), Math.round(performance.now() - t) + ' ms, portes comprises');
      await visible('Gizeh');
      note('images par seconde, Gizeh', true, await fps(4));
      note('triangles', true, g.r.info.render.triangles);
      note('appels de dessin', true, g.r.info.render.calls);
      await vue('gizeh');
    },
    async dialogue() {
      await gizeh();
      const s = MT.dir.giza;
      await until(() => P.goal.value && !s.input.locked && s.talkers.kai, 90000);
      s.warp(-33.6, -8.7, Math.PI);
      await wait(1500);
      await vue('traineau');
      s.talkers.kai?.();
      note('dialogue', await until(() => P.dial.value, 120000));
      await visible('dialogue');
      await vue('kai');
      await read();
    },
    async lentille() {
      await gizeh();
      const s = MT.dir.giza;
      await until(() => !P.dial.value && !s.input.locked && !P.place.value, 60000);
      MT.cmd.lens();
      note('la Lentille s’ouvre', await until(() => P.lens.value, 30000));
      await read();
      await vue('lentille');
      MT.cmd.lensClose();
      await wait(1500);
    },
    async essai() {
      await gizeh();
      await until(() => !MT.dir.giza.input.locked, 30000);
      MT.cmd.lab('sable');
      note("banc d'essai", await until(() => P.game.value?.n === 'sable', 60000));
      await visible("banc d'essai");
      await vue('sable');
      P.game.value?.s.quit();
      await wait(2500);
    },
    async carnet() {
      P.open('carnet');
      await vue('carnet');
      P.closeAll();
      note('sauvegarde écrite', !!localStorage.getItem('mindtravel.v1'));
    },
  };
  for (const [k, f] of Object.entries(steps)) {
    if (S.done.includes(k)) continue;
    try {
      await f();
    } catch (e) {
      note('étape ' + k, false, String((e && (e.stack || e)) || 'erreur').slice(0, 300));
      break; // inutile d'attendre la fin du délai
    }
    S.done.push(k);
    keep();
  }
  note('mémoire graphique reprise par le système', true, `${S.lost} fois, ${S.relances} relance(s) du jeu`);
  say('fin', S.out);
})();
