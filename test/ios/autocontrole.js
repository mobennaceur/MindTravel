/* Joué dans l'application, sur l'iPhone simulé : parcourt le jeu avec un doigt simulé et dit dans la console ce qu'il mesure. Ajouté à la copie de test seulement.
   Ces machines n'ont pas de carte graphique : on avance le temps du jeu sans dessiner, et la cadence relevée ne vaut pas pour un vrai téléphone.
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
  const real = async (f, ms) => {
    for (const t = Date.now(); Date.now() - t < ms; await wait(120))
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
  if (!(await real(() => globalThis.MT && MT.where.value !== '', 180000)) && !S.done.length) {
    const p = document.getElementById('panne');
    note('le jeu démarre', false, p && !p.hidden ? p.innerText.slice(-160) : 'pas de boîte');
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
  if (S.relances) say('3d', 'relance ' + S.relances + (g.light ? ', version allégée' : ''));

  /* ---- temps et doigt ---- */
  /** Fait passer s secondes de jeu sans les dessiner. */
  const avance = async (s) => {
    for (let i = 0; i < s * 30; i++) {
      g.step(1 / 30);
      await 0;
      if (i % 30 === 29) await wait(0);
    }
  };
  const jusque = async (f, limit = 40) => {
    for (let t = 0; t < limit; t += 0.2) {
      try {
        if (f()) return true;
      } catch {
        /* scène en train de changer */
      }
      await avance(0.2);
    }
    return false;
  };
  const px = (x, y, z = 0) => MT.dir.stage.px(MT.dir.stage.camera.position.clone().set(x, y, z)),
    de = (v, dx = 0, dy = 0, dz = 0) => px(v.x + dx, v.y + dy, v.z + dz),
    ev = (n, p) =>
      g.canvas.dispatchEvent(
        new PointerEvent(n, {
          pointerId: 7,
          pointerType: 'touch',
          isPrimary: true,
          bubbles: true,
          clientX: p.x,
          clientY: p.y,
        }),
      );
  const glisse = async (...l) => {
    ev('pointerdown', l[0]);
    await avance(0.06);
    for (let i = 1; i < l.length; i++)
      for (let k = 1; k <= 8; k++) {
        ev('pointermove', {
          x: l[i - 1].x + ((l[i].x - l[i - 1].x) * k) / 8,
          y: l[i - 1].y + ((l[i].y - l[i - 1].y) * k) / 8,
        });
        await avance(0.035);
      }
    ev('pointerup', l.at(-1));
    await avance(0.15);
  };
  const touche = (p) => glisse(p);

  const fps = async (s) => {
    const n = g.r.info.render.frame;
    await wait(s * 1000);
    return Math.round(((g.r.info.render.frame - n) / s) * 10) / 10;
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
  /* Clarté moyenne de l'image, de 0 à 255 : un décor entier à l'ombre se voit ici, pas dans le relief. */
  const clarte = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    g.draw();
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(g.canvas, 0, 0, 48, 48);
    const d = x.getImageData(0, 20, 48, 22).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    return Math.round((s / d.length) * (4 / 3));
  };
  const visible = async (where) => {
    let r = 0;
    await real(() => (r = relief()) > 24, 45000);
    note('la 3D est visible, ' + where, r > 24, 'relief ' + r);
  };
  const niveau = async (id, stage) => {
    void MT.dir.play(id, stage);
    await jusque(() => P.level.value === id && MT.where.value === 'niveau', 20);
  };
  const fait = (id) => MT.save.value.done[id] ?? 0;

  const steps = {
    async boite() {
      note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
      note('WebGL 2', gl instanceof WebGL2RenderingContext, gl.getParameter(gl.VERSION));
      note('taille', true, innerWidth + ' x ' + innerHeight + ', densité ' + devicePixelRatio);
      note('police', document.fonts.check('800 20px Grandstander'));
      await avance(2);
      await visible('accueil');
      note('images par seconde, accueil', true, await fps(3));
      await vue('boite');
    },
    async levier() {
      if (MT.where.value !== 'boite') await jusque(() => (MT.cmd.home(), MT.where.value === 'boite'), 5);
      await touche(px(-2, 1.6, 1));
      note('un doigt suffit pour jouer', await jusque(() => P.level.value === 'levier', 12));
      await real(() => /^running/.test(MT.audio.state()), 8000);
      note('son', /^running/.test(MT.audio.state()), MT.audio.state());
      await jusque(() => P.tip.value === 'l1_glisse');
      await visible('niveau 1');
      note('le soleil éclaire le décor', clarte() > 170, `clarté ${clarte()}, ombres ${MT.ombres.mode}`);
      note('images par seconde, niveau 1', true, await fps(4));
      note('triangles', true, g.r.info.render.triangles);
      await vue('levier');
      const s = MT.dir.stage;
      await glisse(de(s.stone.position, 0, 0.4, 0.8), px(-0.1, 0.4, 0.8));
      await avance(0.3);
      const a = de(s.rider.root.position, 0, 0.8, 0.6);
      await glisse(a, { x: a.x, y: a.y + 230 });
      note('le bloc se soulève', await jusque(() => fait('levier') >= 1, 12));
      await vue('souleve');
    },
    async signes() {
      await niveau('signes', 0);
      await jusque(() => P.tip.value === 'l2_tourne' && MT.dir.stage.found);
      const s = MT.dir.stage,
        t = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      for (let i = 0; i < 6 && s.sign.id === 'kh' && s.found; i++) {
        const d = s.sign.want
          .map(([p, y]) => [t(y - s.yaw.x), t(p - s.pitch.x)])
          .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
        await glisse(px(-d[0] / 1.24, 2.6 + d[1] / 1.1, 3.4), px(d[0] / 1.24, 2.6 - d[1] / 1.1, 3.4));
        if (i === 0) await vue('ombre');
        await avance(0.5);
      }
      note("l'ombre trouve sa place", await jusque(() => s.sign.id !== 'kh', 8));
    },
    async nil() {
      await niveau('nil', 0);
      await jusque(() => MT.dir.stage.demo, 20);
      await avance(1);
      const f = MT.dir.stage.fields[0];
      await glisse(px(f.x, 0.1, -13.4), px(f.x, 0.1, -(13.4 + f.y) / 2), px(f.x, 0.1, -(f.y + f.h * 0.3)));
      await avance(1.5);
      await visible('niveau 3');
      await vue('canal');
      note("l'eau arrive au champ", await jusque(() => fait('nil') >= 1, 40));
      note('images par seconde, niveau 3', true, await fps(3));
    },
    async marche() {
      await niveau('marche', 0);
      await jusque(() => P.tip.value === 'l4_donne');
      await avance(1);
      await vue('marche');
      const s = MT.dir.stage,
        b = s.booths.find((q) => q.want === s.held_.k);
      await glisse(de(s.held_.o.position, 0, 0.5, 0), px(b.x - 0.4, b.y + 1.6, 3.2));
      note('un échange aboutit', await jusque(() => b.ok, 5));
    },
    async pyramide() {
      await niveau('pyramide', 0);
      await jusque(() => P.tip.value === 'l5_empile');
      await avance(1);
      const s = MT.dir.stage,
        l = s.blocs.reduce((a, b) => (b.w > a.w ? b : a));
      await glisse(de(l.toy.root.position, 0, l.h / 2, 0.85), px(0.05, 1.2, 0.8));
      await avance(1);
      note('un bloc se pose', l.st === 'libre', l.st);
      await vue('pyramide');
    },
    async decouverte() {
      void MT.cmd.show('marche');
      note('la découverte s’ouvre', await jusque(() => MT.where.value === 'vitrine' && P.found.value, 10));
      await avance(3);
      await visible('découverte');
      await vue('decouverte');
      P.sheet.value = 'plus';
      await avance(0.6);
      note('« En savoir plus »', document.querySelectorAll('.faits li').length === 4);
      await vue('savoir');
      P.sheet.value = null;
      const s = await MT.audio.lire('marche');
      note('la phrase se lit à voix haute', s > 3, s.toFixed(1) + ' s');
      MT.audio.taire();
      note('sauvegarde écrite', /"levier":1/.test(localStorage.getItem('mindtravel.v2') ?? ''));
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
