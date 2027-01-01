"""Joue MindTravel du premier écran au dernier, avec de vrais touchers : bien, mal, en s'arrêtant, en revenant, avec et sans réseau.
MT_BROWSER=webkit : le moteur de Safari. MT_OUT : où ranger les images. Argument : un seul essai."""
import math, sys, traceback
from essai import *

OUT = os.environ.get('MT_OUT', '/tmp/mt/essais'); os.makedirs(OUT, exist_ok=True)
MOTS, FIN = 14, 20  # jamais plus de mots à la fois pendant qu'on joue ; un peu plus quand la mission est finie
mesures = {}
def vrai(x, quoi):
    if not x: raise AssertionError(quoi)
def peu(j, ou, max_=MOTS):
    m = j.mots(); n = len([x for x in m.replace('\u00a0', ' ').split() if any(c.isalnum() for c in x)]); mesures['mots'] = max(mesures.get('mots', (0, '')), (n, ou + ' : ' + m)); vrai(n <= max_, '%d mots à la fois, %s : %s' % (n, ou, m))
def photo(j, n): j.photo(os.path.join(OUT, n + '.png'))
def jusque(j, f, s=30, quoi='', pas=.1):
    for _ in range(round(s / pas)):
        if f(j.e()): return
        j.av(pas)
    raise AssertionError('jamais arrivé : %s ; %s' % (quoi, j.e()))

def ouverture(j):
    """La ville s'arrête ; on tourne la roue ; elle se bloque ; on part."""
    vrai(j.e()['nom'] == 'ville' and j.e()['etape'] == 'vit', 'la première fois, la ville vit'); photo(j, '01-la-ville'); t0 = j.e()['t']
    jusque(j, lambda e: e['etape'] == 'roue', 12, 'la roue attend le doigt'); mesures['premier geste'] = round(j.e()['t'] - t0, 1); vrai(mesures['premier geste'] < 10, 'premier geste utile avant dix secondes'); j.av(.6); peu(j, 'la roue'); photo(j, '02-la-roue')
    r = j.e()['roue']; P = lambda a: (r[0] + r[2] * 1.3 * math.cos(a), r[1] - r[2] * 1.3 * math.sin(a)); j.t('touchStart', *P(2.3)); j.av(.05)
    for i in range(1, 25): j.t('touchMove', *P(2.3 - i * .05)); j.av(.03)
    j.t('touchEnd'); vrai(j.e()['etape'] == 'bloque' and j.e()['coups'] == 1, 'la roue se bloque sous le doigt'); j.av(.5); peu(j, 'bloquée'); j.av(2.6); peu(j, 'le départ'); photo(j, '03-bloquee'); j.bouton('Les rejoindre'); j.av(1.2); j.va('marques')

def touche(j, p): j.t('touchStart', *p); j.av(.05); j.t('touchEnd'); j.av(.05)
def nuit(j, ordre, nom=''):
    """On touche un toit, la barque y va ; on touche le quai, elle rentre ; entre deux, le jalon."""
    jusque(j, lambda e: e['etape'] == 'rame', 8, 'la barque attend le doigt'); j.av(1.9); peu(j, 'les toits'); photo(j, nom + '04-les-toits')
    for v, i in enumerate(ordre):
        vrai(i in j.e()['appels'], 'le toit %d appelle : %s' % (i, j.e())); touche(j, j.e()['toits'][i]['p']); jusque(j, lambda e: e['plein'], 12, 'la barque se remplit'); j.av(.5); peu(j, 'à bord')
        if v == 0: photo(j, nom + '05-a-bord')
        touche(j, j.e()['quai']); jusque(j, lambda e: e['etape'] in ('prevoit', 'aube'), 16, 'le retour au quai'); j.av(1.1); peu(j, 'retour %d' % (v + 1))
        if j.e()['etape'] == 'aube': break
        m = j.e()['marque']; h = m[0][1] - m[1][1]; j.glisse(m[0], (m[0][0], m[0][1] - h), 12); j.av(.3); vrai(abs(j.e()['prevu'] - j.e()['L'] - 1) < .13, 'le jalon suit le doigt : %s' % j.e()); peu(j, 'le jalon'); photo(j, nom + '06-le-jalon-%d' % (v + 1)); j.bouton('Partir'); j.av(1.6); peu(j, 'la ligne rouge'); photo(j, nom + '07-la-ligne-%d' % (v + 1)) if v == 0 else None
    return j.e()
def aube(j, suite='Continuer'):
    j.av(2.6); photo(j, '08-aube'); j.av(4.2); peu(j, 'la fin de la nuit', FIN); photo(j, '09-les-neuf'); j.bouton(suite)

# qui reçoit l'eau d'une digue, et qui la perd : le même plan que dans le jeu
def passages(n):
    c, r = ((1, 1), (1, 2), (1, 3), (2, 3))[n]; P = [(i, -1) for i in range(c)] + [(k * c + i, (k - 1) * c + i) for k in range(1, r) for i in range(c)]
    return P + ([(k * 2, k * 2 + 1) for k in range(r)] if c == 2 else [])
EQUIPES, LIMITE = (1, 1, 2, 3), lambda n, i: 6.3 if n == 3 and i == 1 else 8
def champ(j, n, nom='', vite=.35):
    """Joue comme quelqu'un d'attentif : referme ce qui va déborder, ouvre d'abord en bas. Toujours en touchant les boutons."""
    j.av(2.2); e = j.e(); vrai(e['n'] == n and e['etape'] == 'joue', 'le champ %d : %s' % (n + 1, e)); peu(j, 'champ %d' % (n + 1)); photo(j, nom + '1%d-champ' % n); P = passages(n); t = 0
    while j.e()['etape'] == 'joue':
        e = j.e(); O = [k for k, o in enumerate(e['ouvert']) if o]; rec = lambda k: P[k][1] if e['pousse'][k] > 0 else P[k][0]; plein = lambda k, m: rec(k) >= 0 and e['d'][rec(k)] > LIMITE(n, rec(k)) - m
        for k in O:
            if abs(e['pousse'][k]) > .1 and plein(k, 1.5): touche(j, e['digues'][k]); vrai(not j.e()['ouvert'][k], 'la digue %d se referme : %s' % (k, j.e()))
        e = j.e(); O = [k for k, o in enumerate(e['ouvert']) if o and abs(e['pousse'][k]) > .1]; U = sorted((k for k in range(len(P)) if k not in O and abs(e['pousse'][k]) > .15 and not plein(k, 2.2)), key=lambda k: (P[k][0] // (2 if n == 3 else 1), k >= (6 if n == 3 else 99)))
        if len(O) < EQUIPES[n] and U: touche(j, e['digues'][U[0]]); vrai(j.e()['etape'] == 'fini' or j.e()['ouvert'][U[0]], 'la digue %d s’ouvre : %s' % (U[0], j.e()))
        j.av(vite); t += vite; vrai(t < 120, 'champ %d sans fin : %s' % (n + 1, j.e()))
        if 2 < t < 2 + vite: peu(j, 'l’eau coule'); photo(j, nom + '1%d-coule' % n)
    e = j.e(); mesures['jours'] = mesures.get('jours', []) + [e['jours']]; j.av(3.2); peu(j, 'champ %d fini' % (n + 1), FIN); photo(j, nom + '1%d-fini' % n); return e
SAUVE = lambda **o: {**dict(v=7, vu=True, faits=['marques'], champ=0, preuves=[], applique=[]), **o}

def entier():
    """Du premier lancement au retour chez soi, sans rien sauter."""
    j = Jeu(dpr=1.5); ouverture(j); e = nuit(j, [0, 1, 2]); vrai(e['etape'] == 'aube' and e['trempes'] == 0, 'les neuf rentrent au sec : %s' % e); aube(j); j.va('bassins')
    for n in range(4): e = champ(j, n); vrai(e['cede'] == 0, 'champ %d : aucune digue ne cède : %s' % (n + 1, e)); j.bouton('Continuer' if n < 3 else 'Rentrer'); j.p.wait_for_timeout(700)
    j.va('ville'); j.av(2.5); photo(j, '20-accueil'); p = j.p.evaluate('MT.partie'); vrai(p['faits'] == ['marques', 'bassins'] and p['champ'] == 4 and p['applique'] == ['bassin'] and p['lumieres'] == 2, 'tout est noté : %s' % p); mesures['preuves'] = [(x['s'][0], x['e']) for x in p['preuves']]
    j.bouton('Savoirs'); j.p.wait_for_timeout(200); photo(j, '21-savoirs'); vrai(j.p.evaluate("document.querySelectorAll('.savoir').length") == 2, 'deux savoirs'); j.bouton('Retour'); j.bouton('Vallée'); j.va('vallee'); j.av(1); photo(j, '22-vallee'); j.bouton('Retour'); j.va('ville'); return j
def nuit_mouillee():
    """Le mauvais ordre : un toit passe sous l'eau, les siens nagent. On les repêche, et la nuit se finit quand même."""
    j = Jeu(sauve=SAUVE(faits=[])); j.av(.6); j.bouton('Jouer'); j.av(1.2); j.va('marques'); e = nuit(j, [0, 2, 1], 'p-'); vrai(e['etape'] == 'aube' and e['trempes'] == 3 and e['sauves'] == 9, 'trois trempés, personne de perdu : %s' % e); aube(j, 'S’arrêter ici'); j.va('ville'); return j
def eau_perdue():
    """On ouvre en haut d'abord : le temps s'arrête jusqu'à ce qu'on referme. Plus tard on laisse déborder : on perd cinq jours, pas la partie."""
    j = Jeu(sauve=SAUVE(champ=1)); j.av(.6); j.bouton('Jouer'); j.av(1.2); j.va('bassins'); j.av(2.2); touche(j, j.e()['digues'][1]); jusque(j, lambda e: e['alerte'] == 0, 8, 'l’alerte'); j.av(.6); a = j.e(); peu(j, 'presque plein'); photo(j, 'p-presque-plein'); j.av(5); b = j.e(); vrai(a['jours'] == b['jours'] and b['cede'] == 0, 'le temps attend : %s %s' % (a, b)); touche(j, b['digues'][1]); vrai(not j.e()['ouvert'][1], 'refermée'); e = champ(j, 1, 'p-'); vrai(e['cede'] == 0, 'on finit sans rien casser : %s' % e); j.bouton('Continuer'); j.p.wait_for_timeout(700)
    j.av(2.2); vrai(j.e()['n'] == 2, 'le troisième champ'); touche(j, j.e()['digues'][2]); j.av(.3); touche(j, j.e()['digues'][0]); j.av(.6); touche(j, j.e()['digues'][1]); vrai(not j.e()['ouvert'][1], 'deux équipes, pas trois : %s' % j.e()); j.av(.3); peu(j, 'toutes prises'); jusque(j, lambda e: e['cede'] == 1, 20, 'la digue cède'); j.av(.8); e = j.e(); vrai(e['jours'] > 7, 'cinq jours de perdus : %s' % e); peu(j, 'ça déborde'); photo(j, 'p-deborde'); j.av(3); e = champ(j, 2, 'p-'); vrai(e['cede'] == 1, 'on finit quand même : %s' % e); j.bouton('Rejouer'); j.p.wait_for_timeout(700); j.av(2.2); e = j.e(); vrai(e['n'] == 2 and e['jours'] == 0 and e['cede'] == 0, 'on recommence le même champ : %s' % e); j.bouton('Retour'); j.va('ville'); return j
def retour():
    """On ferme au milieu, on rouvre : tout est là. On efface : tout recommence."""
    j = Jeu(sauve=SAUVE(champ=0)); j.av(.6); j.bouton('Jouer'); j.av(1.2); j.va('bassins'); champ(j, 0); j.p.reload(wait_until='commit'); j.pret(); j.av(.6); vrai(j.e()['etape'] == 'accueil', 'on rouvre sur l’accueil'); j.bouton('Jouer'); j.av(1.2); j.va('bassins'); j.av(.5); vrai(j.e()['n'] == 1, 'le deuxième champ attend'); j.bouton('Retour'); j.va('ville'); j.av(.3)
    j.bouton('Réglages'); j.bouton('Non'); j.bouton('English'); photo(j, '32-settings'); j.bouton('Back'); j.va('ville'); j.av(.3); vrai('Play' in j.mots(), 'tout passe en anglais : ' + j.mots()); j.p.reload(wait_until='commit'); j.pret(); j.av(.4); vrai('Play' in j.mots() and not json.loads(j.p.evaluate("localStorage.getItem('mindtravel.7.reglages')"))['son'], 'les réglages restent')
    j.bouton('Settings'); j.bouton('Start over'); j.p.wait_for_timeout(100)
    with j.p.expect_navigation(wait_until='commit'): j.bouton('Erase')
    j.pret(); vrai(j.e()['etape'] == 'vit', 'la partie recommence au début'); return j
def anglais():
    j = Jeu(langue='en-GB', sauve=SAUVE(faits=[])); j.av(.6); j.bouton('Play'); j.av(1.2); j.va('marques'); jusque(j, lambda e: e['etape'] == 'rame', 8); j.av(1.9); peu(j, 'en anglais'); vrai('Tap their roof' in j.mots(), j.mots()); photo(j, '33-english'); return j
def ecrans():
    """Petits et grands écrans : rien ne sort, rien ne se chevauche, et on joue un coup sur chacun."""
    for n, w, h in (('petit', 320, 568), ('se', 375, 667), ('mini', 375, 812), ('max', 440, 956), ('tablette', 820, 1180), ('couche', 874, 402), ('tablette-couchee', 1180, 820)):
        j = Jeu(w=w, h=h, sauve=SAUVE(champ=3)); j.av(.8); photo(j, 'e-%s-1' % n)
        dehors = lambda: j.p.evaluate("[...document.querySelectorAll('#ui button, #ui h1, #ui p, .parle, .balise, .jetons, .jour')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => [e.className + e.textContent.trim().slice(0, 30), e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)).map(x => x[0])")
        sous = lambda: j.p.evaluate("(() => { const R = [...document.querySelectorAll('.parle:not(.parti) .mots, .haut h1, .haut p, .jetons, .jour')].filter(e => e.textContent.trim() || e.children.length).filter(e => !(e.closest('.haut') && document.querySelector('.parle-haut'))).map(e => [e.className || e.tagName, e.getBoundingClientRect()]).filter(([, r]) => r.width); const X = []; for (let i = 0; i < R.length; i++) for (let k = i + 1; k < R.length; k++) { const a = R[i][1], b = R[k][1]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) X.push(R[i][0] + ' / ' + R[k][0]); } return X; })()")
        vrai(not dehors(), '%s, accueil : %s' % (n, dehors())); j.bouton('Jouer'); j.av(1.2); j.va('bassins'); j.av(1.9); photo(j, 'e-%s-2' % n); vrai(not dehors() and not sous(), '%s, bassins : %s %s' % (n, dehors(), sous())); e = j.e(); D = e['digues'][:6]; vrai(all(24 < d[0] < w - 24 and 60 < d[1] < h - 20 for d in D), '%s : toutes les digues sont sous la main : %s' % (n, D)); m = min(math.hypot(a[0] - b[0], a[1] - b[1]) for i, a in enumerate(D) for b in D[i + 1:]); vrai(m > 40, '%s : deux boutons à %d points l’un de l’autre' % (n, m))
        for k in range(6): touche(j, j.e()['digues'][k]); vrai(j.e()['ouvert'][k], '%s : la digue %d s’ouvre' % (n, k)); touche(j, j.e()['digues'][k]); vrai(not j.e()['ouvert'][k], '%s : la digue %d se referme' % (n, k))
        j.p.evaluate("MT.va('marques')"); j.p.wait_for_timeout(60); j.av(3.4); photo(j, 'e-%s-3' % n); e = j.e(); vrai(not dehors() and not sous(), '%s, nuit : %s %s' % (n, dehors(), sous())); vrai(all(0 < t['p'][0] < w and 40 < t['p'][1] < h for t in e['toits']) and 0 < e['barque'][0] < w and 0 < e['quai'][1] < h, '%s : tous les toits se voient : %s' % (n, e)); touche(j, e['toits'][0]['p']); jusque(j, lambda e: e['plein'], 12, '%s : la barque va au toit' % n); vrai(not j.fin(), 'sans erreur')
def sans_reseau():
    """Le jeu installé s'ouvre et se joue sans réseau."""
    j = Jeu(sw='allow', tient=True); j.p.evaluate("navigator.serviceWorker.ready.then(() => true)"); j.p.wait_for_timeout(2500); j.ctx.set_offline(True); j.p.reload(wait_until='commit'); j.pret(); j.av(1); vrai(j.e()['etape'] == 'vit', 'le jeu s’ouvre sans réseau'); j.p.evaluate("MT.partie.vu = true; MT.va('marques')"); j.p.wait_for_timeout(80); j.av(4); photo(j, '34-sans-reseau'); vrai(j.p.evaluate("[...document.images].length && [...document.images].every(i => i.naturalWidth)"), 'les portraits sont là'); j.ctx.set_offline(False); return j

# la puce graphique n'est pas prête aux premières ouvertures : la 3D se perd aussitôt, comme sur un iPhone simulé qui s'éveille
SANS_3D = """(() => { const k = +(sessionStorage.sans3d || 0); if (k >= %d) return; sessionStorage.sans3d = k + 1; const g = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = g.call(this, t, ...a); if (t === 'webgl2' && c && !c.isContextLost()) { c.getExtension('WEBGL_lose_context').loseContext(); c.createShader = () => null; } return c; }; })()"""
def sans_3d():
    """La 3D manque à l'ouverture, ou se perd en jouant : la page repart seule. Si elle manque toujours, la page le dit."""
    j = Jeu(avant=SANS_3D % 2, dpr=2); vrai(j.p.evaluate('[sessionStorage.sans3d, MT.dpr].join()') == '2,2', 'deux ouvertures manquées, puis le jeu entier : ' + j.p.evaluate('[sessionStorage.sans3d, MT.dpr].join()')); j.av(1); vrai(j.e()['etape'] == 'vit', 'la ville vit'); j.fin()
    t = time.time()
    try: Jeu(avant=SANS_3D % 99); raise RuntimeError('le jeu démarre sans 3D')
    except AssertionError: j = Jeu.ouverts[-1]
    vrai(time.time() - t < 30 and j.p.evaluate("(() => { const p = document.getElementById('panne'); return !p.hidden && p.innerText.includes('Relancer'); })()"), 'la page dit qu’elle n’a pas pu démarrer'); vrai(j.p.evaluate('sessionStorage.sans3d') == '4', 'trois nouveaux essais, pas plus : ' + j.p.evaluate('sessionStorage.sans3d')); j.fin()
    j = Jeu(sauve=SAUVE(champ=1), dpr=2); j.p.evaluate("MT.va('bassins', 1)"); j.p.wait_for_timeout(80); j.av(3); j.p.evaluate("document.getElementById('jeu').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()"); j.p.wait_for_timeout(1200); j.pret(); j.av(.6)
    vrai(j.e()['etape'] == 'accueil' and j.p.evaluate('[MT.partie.champ, MT.dpr].join()') == '1,1.25', 'le jeu revient, plus léger, et la partie est là : %s' % j.e()); return j

# un joueur qui n'attend pas : il touche le quai avant que tout le monde soit monté, change d'avis, touche à côté ; le téléphone en économie d'énergie ne donne que trente images par seconde
PRESSE = """async ([nom, n, graine, pas, fou]) => {
  MT.partie.vu = true; MT.va(nom, n); await new Promise(r => setTimeout(r, 80));
  let s = graine * 7919 + 13; const al = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, E = () => MT.etat(), av = x => MT.avance(x, pas), T = document.getElementById('jeu'), J = [];
  const d = (n, x, y) => T.dispatchEvent(new PointerEvent(n, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y })), touche = p => { d('pointerdown', ...p); av(.05); d('pointerup', ...p); av(.05); };
  const hasard = () => [20 + al() * (innerWidth - 40), 170 + al() * (innerHeight - 200)];
  for (let tour = 0; tour < 900; tour++) {
    const e = E(), r = al(); let p;
    if (e.etape === 'aube' || e.etape === 'fini') return { ok: nom !== 'marques' || e.sauves === 9, tour, e };
    if (e.etape === 'prevoit') { const m = e.marque; touche([m[0][0], m[0][1] - (m[0][1] - m[1][1]) * (.3 + al() * 1.5)]); av(.2); const b = [...document.querySelectorAll('button')].find(b => /Partir/.test(b.textContent)); if (!b) return { non: 'pas de bouton', e }; b.click(); av(.3); continue; }
    if (e.etape !== 'rame' && e.etape !== 'joue') { touche(hasard()); av(.3); continue; }
    if (fou && r < .4) p = hasard(); else if (nom === 'bassins') p = e.digues[Math.floor(al() * e.digues.length)]; else p = r < .6 || e.plein ? e.quai : e.toits[Math.floor(al() * 3)].p;
    touche(p); J.push(p.map(Math.round)); av(.05 + al() * (fou ? 1.3 : .6));
  }
  return { non: 'sans fin', e: E(), J: J.slice(-5) };
}"""
def impatients():
    """Quoi qu'on touche, dans n'importe quel ordre et à n'importe quelle cadence, la nuit et les champs se finissent."""
    j = Jeu(dpr=.5); T = []
    for nom, n in [('marques', 0)] * 4 + [('bassins', k) for k in range(4)]:
        for g in range(4):
            r = j.p.evaluate(PRESSE, [nom, n, len(T), 1 / 30 if g % 2 else 1 / 60, g > 1]); vrai(r.get('ok'), '%s %d, partie %d : %s' % (nom, n, len(T), r)); T.append(r['tour'])
    mesures['parties impatientes'] = len(T); return j
def presse():
    """Toucher le quai à l'instant où le dernier monte, ou avant : la barque part dès que tout le monde est là, sans qu'on redemande."""
    for trop_tot in (False, True):
        j = Jeu(sauve=SAUVE(faits=[])); j.p.evaluate("MT.va('marques')"); j.p.wait_for_timeout(80); jusque(j, lambda e: e['etape'] == 'rame', 8); j.av(1.2); touche(j, j.e()['toits'][1]['p']); j.av(1.5); vrai(j.e()['aBord'] == 0, 'personne n’appelle encore là-bas'); touche(j, j.e()['quai']); j.av(.3); vrai('Touche leur toit' in j.mots(), 'Méryt dit quoi toucher : ' + j.mots())
        touche(j, j.e()['toits'][0]['p']); jusque(j, (lambda e: e['aBord'] == 1) if trop_tot else (lambda e: e['plein']), 12, 'on monte à bord', 1 / 30); touche(j, j.e()['quai']); jusque(j, lambda e: e['etape'] == 'prevoit', 16, 'la barque rentre sans qu’on redemande', 1 / 30); vrai(j.e()['sauves'] == 3, 'personne n’est resté : %s' % j.e())
        m = j.e()['marque']; j.av(.5); touche(j, (m[0][0], m[1][1])); vrai(abs(j.e()['prevu'] - j.e()['L'] - 1) < .05, 'un simple toucher plante le jalon : %s' % j.e()); vrai(not j.fin(), 'sans erreur')

ESSAIS = [entier, presse, impatients, nuit_mouillee, eau_perdue, retour, anglais, ecrans, sans_reseau, sans_3d]
rate = 0
for f in ESSAIS:
    if len(sys.argv) > 1 and f.__name__ not in sys.argv[1:]: continue
    t = time.time()
    try:
        j = f()
        if j: e = j.fin(); vrai(not e, 'erreurs dans la page : %s' % e[:3])
        print('ok     %s (%d s)' % (f.__name__, time.time() - t), flush=True)
    except BaseException as x:
        rate += 1; print('ÉCHEC  %s : %s' % (f.__name__, str(x)[:900]), flush=True); traceback.print_exc()
        for j in Jeu.ouverts[:]:
            try: j.fin()
            except Exception: pass
        if os.environ.get('GITHUB_ACTIONS'): print('::error title=%s::%s' % (f.__name__, str(x)[:700].replace('\n', ' ')), flush=True)
print('mesures', json.dumps(mesures, ensure_ascii=False)); sys.exit(1 if rate else 0)
