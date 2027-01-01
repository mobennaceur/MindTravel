"""Joue MindTravel du premier écran au dernier, avec de vrais touchers : on perd, on reprend, on gagne, on s'arrête, on revient, avec et sans réseau.
MT_BROWSER=webkit : le moteur de Safari. MT_OUT : où ranger les images. Argument : un seul essai."""
import math, sys, traceback
from essai import *

OUT = os.environ.get('MT_OUT', '/tmp/mt/essais'); os.makedirs(OUT, exist_ok=True)
MOTS = 14  # jamais plus de mots à la fois pendant qu'on joue
mesures = {}
def vrai(x, quoi):
    if not x: raise AssertionError(quoi)
def peu(j, ou):
    m = j.mots(); n = len([x for x in m.replace('\u00a0', ' ').split() if any(c.isalnum() for c in x)]); mesures['mots'] = max(mesures.get('mots', (0, '')), (n, ou + ' : ' + m)); vrai(n <= MOTS, '%d mots à la fois, %s : %s' % (n, ou, m))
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

def rame(j, cible, quoi):
    b = j.e()['barque']; j.t('touchStart', *b); j.av(.05)
    for i in range(1, 7): c = cible(j.e()); j.t('touchMove', b[0] + (c[0] - b[0]) * i / 6, b[1] + (c[1] - b[1]) * i / 6); j.av(.05)
    for _ in range(160):
        j.t('touchMove', *cible(j.e())); j.av(.1)
        if quoi(j.e()): break
    else: raise AssertionError('la barque n’arrive pas : %s' % j.e())
    j.t('touchEnd'); j.av(.05)
def nuit(j, ordre, nom=''):
    """Un voyage par groupe de toits ; entre deux, le jalon. Répond l'étape où l'on s'arrête."""
    jusque(j, lambda e: e['etape'] == 'rame', 8, 'la barque attend le doigt'); j.av(1.6); peu(j, 'la barque'); photo(j, nom + '04-les-toits')
    for v, toits in enumerate(ordre):
        for i in toits:
            a = j.e()['aBord']; n = min(3 - a, j.e()['toits'][i]['n']); rame(j, lambda e: (e['toits'][i]['p'][0], e['toits'][i]['p'][1] + 22), lambda e: e['aBord'] >= a + n)
        if v == 0: photo(j, nom + '05-a-bord')
        rame(j, lambda e: e['quai'], lambda e: e['etape'] != 'rame'); jusque(j, lambda e: e['etape'] in ('prevoit', 'noyade', 'aube'), 14, 'le retour au quai'); j.av(1.1); s = j.e()['etape']; peu(j, 'retour %d' % (v + 1))
        if s != 'prevoit': return s
        m = j.e()['marque']; h = m[0][1] - m[1][1]; j.glisse(m[0], (m[0][0], m[0][1] - h), 8); j.av(.3); vrai(abs(j.e()['prevu'] - j.e()['L'] - 1) < .1, 'le jalon suit le doigt'); peu(j, 'le jalon'); photo(j, nom + '06-le-jalon-%d' % (v + 1)); j.bouton('Partir'); j.av(1.4); peu(j, 'la ligne rouge'); photo(j, nom + '07-la-ligne-%d' % (v + 1)) if v == 0 else None
    return j.e()['etape']
def aube(j, suite='Continuer'):
    j.av(2.6); photo(j, '08-aube'); j.av(5.6); peu(j, 'les traits du temple'); photo(j, '09-les-traits'); j.av(6); peu(j, 'la fin de la nuit'); j.bouton(suite)

def champ(j, n, plan, jalons=None, nom='', fin=True):
    """Pose les équipes, plante le jalon, lâche. plan : pour chaque lâcher, la digue de chaque équipe."""
    j.av(2.6); vrai(j.e()['n'] == n, 'le champ %d' % (n + 1)); peu(j, 'champ %d' % (n + 1)); photo(j, nom + '1%d-champ' % n)
    for k, ou in enumerate(plan):
        if j.e()['etape'] != 'prepare': break
        for i, c in enumerate(ou):
            e = j.e()
            if e['equipes'][i]['ou'] != c: d = e['digues'][c]; j.glisse(e['equipes'][i]['p'], (d[0], d[1] + 34)); j.av(.45); vrai(j.e()['equipes'][i]['ou'] == c, 'l’équipe %d va sur la digue %d : %s' % (i, c, j.e()))
        for i in range(len(ou), len(j.e()['equipes'])):
            if j.e()['equipes'][i]['ou'] >= 0: j.glisse(j.e()['equipes'][i]['p'], (j.p.viewport_size['width'] / 2, j.p.viewport_size['height'] * .85)); j.av(.3)
        peu(j, 'équipes posées'); b, but = (jalons or {}).get(k, (0, None)); e = j.e(); p = e['bassins'][b]; j.glisse(e['jalon'], (p[0], p[1] + 16), garde=True); j.av(.5); y = p[1] + 16
        for _ in range(60):
            if but is None or abs(j.e()['jal']['h'] - but) < .3: break
            y += 9 if j.e()['jal']['h'] > but else -9; j.t('touchMove', p[0], y); j.av(.02)
        j.av(.1); peu(j, 'le jalon au mur'); photo(j, nom + '1%d-jalon' % n) if k == 0 else None; j.t('touchEnd'); j.av(.9); peu(j, 'prêt à lâcher'); j.bouton('Lâcher'); j.av(1.6); photo(j, nom + '1%d-coule' % n) if k == 0 else None; j.av(3.95)
        if j.e()['etape'] == 'deborde': j.av(1.8); peu(j, 'ça déborde'); photo(j, nom + '1%d-deborde' % n); return 'deborde'
        peu(j, 'la mesure'); photo(j, nom + '1%d-mesure' % n) if k == 0 else None; j.av(3.3)
    if j.e()['etape'] == 'perdu': j.av(.8); peu(j, 'saison finie'); return 'perdu'
    vrai(j.e()['etape'] == 'fini', 'champ %d gagné : %s' % (n + 1, j.e())); j.av(2.8); peu(j, 'champ %d fini' % (n + 1)); photo(j, nom + '1%d-fini' % n); return 'fini'
GAGNE = [([[0], [0]], {0: (0, 1.5), 1: (0, 0)}), ([[0], [1], [0]], None), ([[0, 1], [2], [0, 1], [0]], None), ([[0, 2, 4], [1, 3, 5], [0, 1, 3], [0, 1, 2], [0]], None)]
SAUVE = lambda **o: {**dict(v=7, vu=True, faits=['marques'], champ=0, preuves=[], applique=[]), **o}

def entier():
    """Du premier lancement au retour chez soi, sans rien sauter."""
    j = Jeu(dpr=1.5); ouverture(j); vrai(nuit(j, [[0], [2, 1], [3]]) == 'aube', 'les neuf sont sauvés'); aube(j); j.va('bassins')
    for n, (plan, jal) in enumerate(GAGNE): vrai(champ(j, n, plan, jal) == 'fini', 'champ %d' % n); j.bouton('Continuer' if n < 3 else 'Rentrer chez toi'); j.p.wait_for_timeout(700)
    j.va('ville'); j.av(1); photo(j, '20-accueil'); p = j.p.evaluate('MT.partie'); vrai(p['faits'] == ['marques', 'bassins'] and p['champ'] == 4, 'tout est noté : %s' % p); mesures['prévisions'] = [(x['s'][0], x['e']) for x in p['preuves']]
    j.bouton('Savoirs'); j.p.wait_for_timeout(200); photo(j, '21-savoirs'); vrai(j.p.evaluate("document.querySelectorAll('.savoir').length") == 2, 'deux savoirs'); j.bouton('Retour'); j.bouton('Vallée'); j.va('vallee'); j.av(1); photo(j, '22-vallee'); j.bouton('Retour'); j.va('ville'); return j
def nuit_perdue():
    """Le toit le plus rempli d'abord : deux autres passent sous l'eau. On reprend, on comprend."""
    j = Jeu(sauve=SAUVE(faits=[])); j.av(.6); j.bouton('Repartir'); j.av(1.2); j.va('marques'); vrai(nuit(j, [[0], [3]], 'p-') == 'noyade', 'un toit sous l’eau'); j.av(1.4); peu(j, 'à l’eau'); photo(j, '30-a-l-eau'); j.bouton('Reprendre'); j.av(1); e = j.e(); vrai(e['etape'] == 'prevoit' and e['L'] == 1 and e['sauves'] == 3, 'on revient avant le départ : %s' % e)
    m = e['marque']; j.glisse(m[0], (m[0][0], m[1][1]), 8); j.av(.2); j.bouton('Partir'); j.av(1.2); a = lambda i: (lambda e: (e['toits'][i]['p'][0], e['toits'][i]['p'][1] + 22))
    rame(j, a(2), lambda e: e['aBord'] == 1); rame(j, a(1), lambda e: e['aBord'] == 3); rame(j, lambda e: e['quai'], lambda e: e['etape'] != 'rame'); jusque(j, lambda e: e['etape'] in ('prevoit', 'noyade'), 12); vrai(j.e()['etape'] == 'prevoit' and j.e()['sauves'] == 6, 'le second essai réussit'); return j
def eau_perdue():
    """Le bassin du haut d'abord : celui du bas déborde. Puis on gâche la saison, et un soleil ramène au jour choisi."""
    j = Jeu(sauve=SAUVE(champ=1)); j.av(.6); j.bouton('Repartir'); j.av(1.2); j.va('bassins'); vrai(champ(j, 1, [[1]], nom='p-') == 'deborde', 'le bas déborde'); j.bouton('Reprendre'); j.av(2); e = j.e(); vrai(e['etape'] == 'prepare' and e['lacher'] == 0, 'on reprend au même jour : %s' % e)
    vrai(champ(j, 1, [[0], [0], [0]], nom='p2-') == 'perdu', 'la saison passe'); photo(j, '31-saison-finie'); s = j.p.evaluate("[...document.querySelectorAll('.soleils button')].map(b => [b.getBoundingClientRect().x + 15, b.getBoundingClientRect().y + 18, b.disabled])"); vrai([x[2] for x in s] == [False] * 3, 'les trois soleils passés se touchent : %s' % s); j.p.touchscreen.tap(*s[1][:2]); j.av(2); e = j.e(); vrai(e['etape'] == 'prepare' and e['lacher'] == 1, 'le deuxième jour revient : %s' % e); j.bouton('Retour'); j.va('ville'); return j
def retour():
    """On ferme au milieu, on rouvre : tout est là. On efface : tout recommence."""
    j = Jeu(sauve=SAUVE(champ=0)); j.av(.6); j.bouton('Repartir'); j.av(1.2); j.va('bassins'); champ(j, 0, *GAGNE[0]); j.p.reload(wait_until='commit'); j.pret(); j.av(.6); vrai(j.e()['etape'] == 'accueil', 'on rouvre sur l’accueil'); j.bouton('Repartir'); j.av(1.2); j.va('bassins'); j.av(.5); vrai(j.e()['n'] == 1, 'le deuxième champ attend'); j.bouton('Retour'); j.va('ville'); j.av(.3)
    j.bouton('Réglages'); j.bouton('Non'); j.bouton('English'); photo(j, '32-settings'); j.bouton('Back'); j.va('ville'); j.av(.3); vrai('Set off' in j.mots(), 'tout passe en anglais : ' + j.mots()); j.p.reload(wait_until='commit'); j.pret(); j.av(.4); vrai('Set off' in j.mots() and not json.loads(j.p.evaluate("localStorage.getItem('mindtravel.7.reglages')"))['son'], 'les réglages restent')
    j.bouton('Settings'); j.bouton('Start over'); j.p.wait_for_timeout(100)
    with j.p.expect_navigation(wait_until='commit'): j.bouton('Erase')
    j.pret(); vrai(j.e()['etape'] == 'vit', 'la partie recommence au début'); return j
def anglais():
    j = Jeu(langue='en-GB', sauve=SAUVE(faits=[])); j.av(.6); j.bouton('Set off'); j.av(1.2); j.va('marques'); jusque(j, lambda e: e['etape'] == 'rame', 8); j.av(1.6); peu(j, 'en anglais'); vrai('Pull the boat' in j.mots(), j.mots()); photo(j, '33-english'); return j
def ecrans():
    """Petits et grands écrans : rien ne sort, rien ne se chevauche."""
    for n, w, h in (('petit', 320, 568), ('se', 375, 667), ('mini', 375, 812), ('max', 440, 956), ('tablette', 820, 1180), ('couche', 874, 402), ('tablette-couchee', 1180, 820)):
        j = Jeu(w=w, h=h, sauve=SAUVE(champ=3)); j.av(.8); photo(j, 'e-%s-1' % n)
        dehors = lambda: j.p.evaluate("[...document.querySelectorAll('#ui button, #ui h1, #ui p, .parle')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => [e.textContent.trim().slice(0, 30), e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)).map(x => x[0])")
        vrai(not dehors(), '%s, accueil : %s' % (n, dehors())); j.bouton('Repartir'); j.av(1.2); j.va('bassins'); j.av(2.7); photo(j, 'e-%s-2' % n); vrai(not dehors(), '%s, bassins : %s' % (n, dehors())); e = j.e(); L = e['equipes'] + [dict(p=e['jalon'])]; vrai(all(8 < x['p'][0] < w - 8 and 60 < x['p'][1] < h - 8 for x in L), '%s : les équipes et le jalon sont sous la main : %s' % (n, L)); vrai(all(0 < d[0] < w and 40 < d[1] < h for d in e['digues'] + e['bassins']), '%s : toutes les digues se voient' % n)
        j.p.evaluate("MT.va('marques')"); j.p.wait_for_timeout(60); j.av(7.4); photo(j, 'e-%s-3' % n); e = j.e(); vrai(not dehors(), '%s, nuit : %s' % (n, dehors())); vrai(all(0 < t['p'][0] < w and 40 < t['p'][1] < h for t in e['toits']) and 0 < e['barque'][0] < w and 0 < e['quai'][1] < h, '%s : tous les toits se voient : %s' % (n, e)); vrai(not j.fin(), 'sans erreur')
def sans_reseau():
    """Le jeu installé s'ouvre et se joue sans réseau."""
    j = Jeu(sw='allow', tient=True); j.p.evaluate("navigator.serviceWorker.ready.then(() => true)"); j.p.wait_for_timeout(2500); j.ctx.set_offline(True); j.p.reload(wait_until='commit'); j.pret(); j.av(1); vrai(j.e()['etape'] == 'vit', 'le jeu s’ouvre sans réseau'); j.p.evaluate("MT.partie.vu = true; MT.va('marques')"); j.p.wait_for_timeout(80); j.av(7); photo(j, '34-sans-reseau'); vrai(j.p.evaluate("[...document.images].every(i => i.naturalWidth)"), 'les portraits sont là'); j.ctx.set_offline(False); return j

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

ESSAIS = [entier, nuit_perdue, eau_perdue, retour, anglais, ecrans, sans_reseau, sans_3d]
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
