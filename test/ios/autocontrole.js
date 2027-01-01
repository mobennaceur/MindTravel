/* Joué dans l'application, sur l'iPhone simulé : la ville, la nuit et le premier champ, par de vrais évènements de toucher. La console reçoit ce que la page mesure.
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
  addEventListener('error', (e) => note('erreur : ' + e.message, false, (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', (e) => note('promesse refusée', false, String(e.reason && (e.reason.stack || e.reason)).slice(0, 300)));
  const t0 = performance.now();
  if (!(await attend(() => globalThis.MT, 300000))) {
    const p = document.getElementById('panne');
    note('le jeu démarre', false, p && !p.hidden ? p.innerText.slice(-160) : 'rien ne vient');
    say('fin', out);
    return;
  }
  const toile = document.getElementById('jeu'),
    E = () => MT.etat(),
    av = (s) => MT.avance(s, 1 / 30);
  toile.addEventListener('webglcontextlost', () => say('3d', 'coupée'));
  /* Dessine, demande une photo, puis attend que la machine l'ait prise. */
  const vue = async (nom) => {
    MT.dessine();
    await wait(900);
    MT.dessine();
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
      new PointerEvent(n, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y }),
    );
  const glisse = (a, b, n = 8, garde) => {
    doigt('pointerdown', ...a);
    av(0.05);
    for (let i = 1; i <= n; i++) {
      doigt('pointermove', a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
      av(0.05);
    }
    if (!garde) {
      doigt('pointerup', ...b);
      av(0.05);
    }
  };
  const bouton = async (t) => {
    const q = () =>
      [...document.querySelectorAll('button')].find((b) => b.offsetParent && (b.textContent.trim() === t || b.getAttribute('aria-label') === t));
    if (!(await attend(q, 15000))) {
      note('bouton ' + t, false);
      return;
    }
    await wait(450);
    q().click();
    await wait(150);
  };
  const ecran = (n) => attend(() => MT.nom === n && !document.querySelector('.noir').classList.contains('la'), 30000);
  const jusque = (f, s = 30) => {
    for (let i = 0; i < s * 10; i++) {
      if (f(E())) return true;
      av(0.1);
    }
    return false;
  };
  try {
    note('le jeu démarre', true, Math.round(performance.now() - t0) + ' ms après la page');
    note(
      'taille',
      innerHeight >= screen.height - 1,
      `${innerWidth} x ${innerHeight}, écran ${screen.width} x ${screen.height}, densité ${devicePixelRatio}`,
    );
    note('police', document.fonts.check('800 30px BG', 'Éà'));
    const fr = MT.partie && /^fr/i.test(navigator.language),
      T = (a, b) => (fr ? a : b);
    let n = 0,
      on = true;
    const f = () => {
      n++;
      if (on) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    await wait(4000);
    on = false;
    note('images par seconde, sans carte graphique', true, `${Math.round((n / 4) * 10) / 10}, finesse ${MT.dpr.toFixed(2)}`);
    // la suite va à son propre rythme : la boucle s'arrête, le temps du jeu avance à la main
    MT.tiens();
    MT.va('ville');
    av(1.5);
    await vue('ville');
    note('encoche respectée', document.querySelector('.logo h1').getBoundingClientRect().top > 50);
    note(
      'la ville s’arrête',
      jusque((e) => e.etape === 'roue', 14),
    );
    av(0.6);
    await vue('roue');
    const r = E().roue,
      P = (a) => [r[0] + r[2] * 1.3 * Math.cos(a), r[1] - r[2] * 1.3 * Math.sin(a)];
    doigt('pointerdown', ...P(2.3));
    for (let i = 1; i < 25; i++) {
      doigt('pointermove', ...P(2.3 - i * 0.05));
      av(0.04);
    }
    doigt('pointerup', ...P(1.1));
    note('la roue se bloque sous le doigt', E().etape === 'bloque');
    av(3.4);
    await bouton(T('Les rejoindre', 'Join them'));
    av(1.3);
    note('on part', await ecran('marques'));
    jusque((e) => e.etape === 'rame', 9);
    av(1.9);
    await vue('toits');
    const touche = (p) => {
      doigt('pointerdown', ...p);
      av(0.05);
      doigt('pointerup', ...p);
      av(0.05);
    };
    for (const v of [0, 1, 2]) {
      touche(E().toits[v].p);
      jusque((e) => e.plein, 14);
      if (!v) {
        note('on touche un toit, la barque y va', E().plein, E().aBord + ' à bord');
        av(0.6);
        await vue('a-bord');
      }
      touche(E().quai);
      jusque((e) => ['prevoit', 'aube'].includes(e.etape), 18);
      av(1);
      if (E().etape !== 'prevoit') break;
      const m = E().marque;
      glisse(m[0], [m[0][0], m[1][1]], 12);
      if (!v) await vue('jalon');
      await bouton(T('Partir', 'Go'));
      av(1.3);
      if (!v) await vue('ligne');
    }
    note('les neuf rentrent au sec', E().sauves === 9 && !E().trempes && E().etape === 'aube', `eau ${E().L}`);
    av(2.6);
    await vue('aube');
    av(6);
    await bouton(T('Continuer', 'Continue'));
    note('la plaine s’ouvre', await ecran('bassins'));
    av(2.2);
    await vue('bassin');
    touche(E().digues[0]);
    av(1.6);
    note('on touche la digue, elle s’ouvre', E().ouvert[0] && E().d[0] < 5, E().d.join(' '));
    await vue('coule');
    note(
      'le champ est semé',
      jusque((e) => e.etape === 'fini', 14),
      E().jours + ' jours',
    );
    av(3);
    await vue('seme');
    await bouton(T('Continuer', 'Continue'));
    await wait(1200);
    av(2.4);
    note('le deuxième champ', E().n === 1 && E().etape === 'joue');
    await vue('deux-champs');
    note('la partie est gardée', /"marques"/.test(localStorage.getItem('mindtravel.7.partie') || ''));
  } catch (x) {
    note('le parcours', false, String((x && (x.stack || x)) || 'erreur').slice(0, 300));
  }
  say('fin', out);
})();
