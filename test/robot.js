/* Un joueur mécanique, pour régler la difficulté et vérifier que chaque niveau se finit. Il voit ce que voit un joueur, avec un temps de
   réaction. `soin` : 0, il fonce ; 1, il esquive bien. Il répond la direction du pouce et s'il appuie sur le grand coup. */
globalThis.robot = (p, { soin = 0.6, complet = true, graine = 1 } = {}) => {
  let a = graine * 7919;
  const hasard = () => ((a = (a * 16807) % 2147483647), a / 2147483647);
  let quand = 0,
    dir = [0, 0],
    coup = false,
    cote = 1,
    bloque = 0,
    x0 = 0,
    z0 = 0;
  const versCase = (ok) => {
    const L = p.monde.L,
      H = p.monde.H,
      s = Math.floor(p.h.z) * L + Math.floor(p.h.x),
      de = new Int32Array(L * H).fill(-1),
      f = [s];
    de[s] = s;
    for (let i = 0; i < f.length; i++) {
      const c = f[i],
        x = c % L,
        z = (c / L) | 0;
      if (i && ok(x + 0.5, z + 0.5)) {
        let q = c;
        while (de[q] !== s) q = de[q];
        return [(q % L) + 0.5 - p.h.x, ((q / L) | 0) + 0.5 - p.h.z];
      }
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const X = x + dx,
          Z = z + dz,
          j = Z * L + X;
        if (X < 0 || Z < 0 || X >= L || Z >= H || de[j] >= 0 || !p.monde.passe(X, Z)) continue;
        de[j] = c;
        f.push(j);
      }
    }
    return null;
  };
  return () => {
    const h = p.h;
    if (p.t < quand) return [dir[0], dir[1], false];
    quand = p.t + 0.1 + (1 - soin) * 0.18 + hasard() * 0.06;
    coup = false;
    let fx = 0,
      fz = 0;
    const ennemis = p.ternes.filter((m) => m.ne > 0.4 && Math.hypot(m.x - h.x, m.z - h.z) < 9),
      f = h.fiche,
      melee = f.portee < 4;
    // fuir ce qui tombe et ce qui charge
    for (const q of p.tirs.l) {
      if (q.ami) continue;
      if (q.haut) {
        const dx = h.x - q.bx,
          dz = h.z - q.bz,
          d = Math.hypot(dx, dz) || 0.1;
        if (d < q.rayon + 0.9 && hasard() < 0.35 + soin * 0.65) ((fx += (dx / d) * 3), (fz += (dz / d) * 3));
      } else {
        const dx = h.x - q.x,
          dz = h.z - q.z,
          v = Math.hypot(q.vx, q.vz),
          t = (dx * q.vx + dz * q.vz) / (v * v);
        if (t > 0 && t < 0.8) {
          const ex = dx - q.vx * t,
            ez = dz - q.vz * t,
            e = Math.hypot(ex, ez) || 0.1;
          if (e < 1.3 && hasard() < soin) ((fx += (ex / e) * 3), (fz += (ez / e) * 3));
        }
      }
    }
    for (const m of ennemis)
      if (m.g === 'b' && (m.etat === 'vise' || m.etat === 'frappe') && hasard() < 0.4 + soin * 0.6) {
        const s = Math.cos(m.a) * (h.x - m.x) - Math.sin(m.a) * (h.z - m.z) > 0 ? 1 : -1;
        fx += Math.cos(m.a) * s * 3;
        fz -= Math.sin(m.a) * s * 3;
      }
    const g = p.geant;
    if (g && g.eveil && !g.mort) {
      const dx = h.x - g.x,
        dz = h.z - g.z,
        d = Math.hypot(dx, dz) || 1,
        garde = melee ? g.r + 1.9 : f.portee * 0.8 + g.r;
      if (g.sonne > 0.3) ((fx -= (dx / d) * (d > g.r + 1.5 ? 2 : 0)), (fz -= (dz / d) * (d > g.r + 1.5 ? 2 : 0)));
      else if (g.veut.cabre > 0.5 && d < 7) ((fx += (dx / d) * 4 * soin), (fz += (dz / d) * 4 * soin));
      else if (g.veut.tasse > 0.2 || g.veut.gueule > 0.5) {
        const s = Math.cos(g.a) * dx - Math.sin(g.a) * dz > 0 ? 1 : -1;
        fx += Math.cos(g.a) * s * 3.4;
        fz -= Math.sin(g.a) * s * 3.4;
      } else {
        const k = (garde - d) * 0.6;
        fx += (dx / d) * k - (dz / d) * cote * 1.1;
        fz += (dz / d) * k + (dx / d) * cote * 1.1;
      }
    }
    // garder ses distances, ou aller au contact
    let pres = null,
      m0 = 1e9;
    for (const m of ennemis) {
      const d = Math.hypot(m.x - h.x, m.z - h.z);
      if (d < m0) ((m0 = d), (pres = m));
      const r = melee ? 0.9 : 2.8;
      if (d < r + m.r) {
        fx += ((h.x - m.x) / d) * (r + m.r - d) * 1.6;
        fz += ((h.z - m.z) / d) * (r + m.r - d) * 1.6;
      }
    }
    if (pres && melee && m0 > 1.9) ((fx += ((pres.x - h.x) / m0) * 1.2), (fz += ((pres.z - h.z) / m0) * 1.2));
    if (pres && !melee && m0 < f.portee)
      ((fx += (-(pres.z - h.z) / m0) * cote * 0.7), (fz += ((pres.x - h.x) / m0) * cote * 0.7));
    if (hasard() < 0.03) cote = -cote;
    if (
      h.charge >= 1 &&
      (ennemis.length > 2 ||
        (g && g.eveil && Math.hypot(g.x - h.x, g.z - h.z) < 5) ||
        p.steles.some((s) => s.eveil && !s.mort && Math.hypot(s.x - h.x, s.z - h.z) < 5))
    )
      coup = true;
    // se soigner, réveiller, repeindre, puis l'objectif
    if (Math.hypot(fx, fz) < 1.2 || !ennemis.length) {
      let v = null;
      const pain = p.butins.filter((b) => b.k === 'c');
      if (h.vie < h.vieMax * 0.75 && pain.length) {
        const b = pain.sort((u, w) => Math.hypot(u.x - h.x, u.z - h.z) - Math.hypot(w.x - h.x, w.z - h.z))[0];
        v = versCase((x, z) => Math.hypot(x - b.x, z - b.z) < 0.9);
      }
      const am = p.allies.filter((s) => !s.reveille && (complet || Math.hypot(s.x - h.x, s.z - h.z) < 5));
      if (!v && am.length && !(g && g.eveil)) {
        v = versCase((x, z) => am.some((s) => Math.hypot(x - s.x, z - s.z) < 1.3));
        if (am.some((s) => Math.hypot(h.x - s.x, h.z - s.z) < 1.5)) v = [0, 0];
      }
      if (!v && complet && !ennemis.length && !(g && g.eveil)) {
        const cible = p.part < 0.74;
        if (cible) v = versCase((x, z) => !p.monde.tapis.vif(x, z));
      }
      if (!v && p.but) {
        const b = p.but,
          d = Math.hypot(b.x - h.x, b.z - h.z);
        if (b.k === 'treuil' && d < 1.6) v = [0, 0];
        else if (b.k !== 'geant' && d < (melee ? 2.2 : f.portee * 0.8) && p.voit(h.x, h.z, b.x, b.z))
          v = [(-(b.z - h.z) / d) * cote * 0.5, ((b.x - h.x) / d) * cote * 0.5];
        else v = p.versBut.pente(h.x, h.z);
      }
      if (v) {
        const n = Math.hypot(v[0], v[1]) || 1;
        fx += (v[0] / n) * 1.3;
        fz += (v[1] / n) * 1.3;
      }
    }
    const n = Math.hypot(fx, fz);
    // coincé contre un obstacle : on part de côté un instant
    if (n > 0.3 && Math.hypot(h.x - x0, h.z - z0) < 0.04) bloque++;
    else bloque = Math.max(0, bloque - 1);
    x0 = h.x;
    z0 = h.z;
    if (bloque > 4) {
      const b = hasard() * 6.28;
      fx = Math.sin(b);
      fz = Math.cos(b);
      bloque = 0;
      quand = p.t + 0.3;
    }
    const k = Math.hypot(fx, fz) || 1;
    dir = Math.hypot(fx, fz) < 0.15 ? [0, 0] : [fx / k, fz / k];
    return [dir[0], dir[1], coup];
  };
};
/** Joue une partie entière sans rien dessiner. Rend le bilan. */
globalThis.joueSeul = (p, o = {}, max = 420) => {
  const r = robot(p, o),
    dt = 1 / 30;
  let bas = 1,
    n = 0;
  while (p.etat !== 'fini' && n++ < max * 30) {
    if (p.etat === 'don') {
      const l = o.dons;
      p.choisit(l[(Math.random() * l.length) | 0]);
      continue;
    }
    const [x, z, c] = r();
    if (c) p.h.lance(p);
    p.avance(dt, x, z);
    bas = Math.min(bas, p.h.vie / p.h.vieMax);
  }
  return {
    ...p.bilan(!p.h.mort && p.etat === 'fini'),
    bas: +bas.toFixed(2),
    niveau: p.niveau,
    vie: Math.round(p.h.vie),
    etat: p.etat,
  };
};
