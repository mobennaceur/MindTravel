"""Un téléphone qui a l'ancien jeu : le nouveau doit prendre sa place, sans que personne ne vide quoi que ce soit.
Seule à l'écran, l'ancienne page est remplacée d'elle-même. Ouverte dans deux onglets, elle continue de vivre et propose le nouveau jeu.
Lente à s'ouvrir, elle ne demande son programme qu'une fois les versions échangées : elle ne doit jamais afficher de panne.
Dans tous les cas, le jeu qui vient d'arriver se rouvre ensuite sans réseau.
Quittée des yeux sans avoir demandé la suite, une page d'avant se recharge au retour du joueur.
Usage : passage.py dossier_ancien dossier_nouveau   MT_BROWSER=chromium|webkit"""

import os, re, shutil, subprocess, sys, tempfile, time, urllib.request

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import essai
from playwright.sync_api import sync_playwright

ancien, nouveau = sys.argv[1:3]
PORT = 8321
U = 'http://localhost:%d/' % PORT
# la nouvelle version raconte au serveur ce que fait son gardien
trace = os.path.join(tempfile.mkdtemp(), 'pwa')
shutil.copytree(nouveau, trace)
SAFARI = os.path.join(ICI, '..', 'ios', 'safari')
with open(os.path.join(trace, 'sw.js'), 'w') as f:
    f.write(open(os.path.join(SAFARI, 'trace.js')).read() + open(os.path.join(nouveau, 'sw.js')).read())


# l'ancien jeu sur un téléphone lent : la page est là, son programme n'est demandé qu'après l'échange
lente = os.path.join(tempfile.mkdtemp(), 'pwa')
shutil.copytree(ancien, lente)
t = open(os.path.join(lente, 'index.html')).read()
balise = re.search(r'<script type="module" src="(app\.js[^"]*)"></script>', t)
assert balise
open(os.path.join(lente, 'index.html'), 'w').write(t.replace(balise.group(0), ''))
with open(os.path.join(lente, 'secours.js'), 'a') as f:
    f.write(
        """;(function () {
  var s = document.createElement('script'), sw = navigator.serviceWorker, va = function () { document.body.append(s); };
  s.type = 'module';
  s.src = 'PROGRAMME';
  if (!sw.controller) return va();
  sw.addEventListener('controllerchange', va, { once: true });
  sw.getRegistration().then(function (r) { r.update(); });
})();
""".replace('PROGRAMME', balise.group(1))
    )

# et la demande de rechargement reste sans suite, comme sur l'iPhone simulé : la page doit s'en sortir seule
sourde = os.path.join(tempfile.mkdtemp(), 'pwa')
shutil.copytree(trace, sourde)
with open(os.path.join(sourde, 'sw.js')) as f:
    t = f.read()
open(os.path.join(sourde, 'sw.js'), 'w').write('WindowClient.prototype.navigate = () => new Promise(() => {});\n' + t)

# une version 7 d'avant : la même page, avec une autre copie et une marque
recente = os.path.join(tempfile.mkdtemp(), 'pwa')
shutil.copytree(nouveau, recente)
for f, a, z in (('sw.js', "KEY = 'mind-travel-", "KEY = 'mind-travel-7.0.0-avant-"), ('index.html', 'Pars apprendre', 'Pars  apprendre')):
    t = open(os.path.join(recente, f)).read()
    assert a in t, f
    open(os.path.join(recente, f), 'w').write(t.replace(a, z))


def dit(p):
    """Ce que la page affiche : l'ancien jeu, le nouveau, ou rien de lisible."""
    try:
        return p.evaluate(
            """async () => { const r = await navigator.serviceWorker.getRegistration(), c = navigator.serviceWorker.controller;
            return { jeu: /Pars apprendre/.test(document.querySelector('meta[name=description]')?.content ?? '') ? 'nouveau' : 'ancien', copies: (await caches.keys()).join(' '), garde: c ? c.state : 'aucun', attend: !!r?.waiting } }"""
        )
    except Exception as e:
        return {'jeu': '?', 'erreur': str(e).split('\n')[0][:120]}


def attends(p, f, s=60):
    t, vu = time.time(), None
    while time.time() - t < s:
        d = dit(p)
        if d != vu:
            print('%5.1f s' % (time.time() - t), d)
            vu = d
        if f(d):
            return True
        time.sleep(0.25)
    return False


AVANT = {'quittée des yeux': recente, 'lente à s’ouvrir': lente}
APRES = {'lente à s’ouvrir': sourde}


def essaie(b, mode):
    print('=====', mode)
    pannes = []
    journal = tempfile.NamedTemporaryFile('w+', suffix='.log', delete=False)
    serveur = subprocess.Popen(
        [sys.executable, '-u', os.path.join(SAFARI, 'serveur.py'), str(PORT), AVANT.get(mode, ancien), APRES.get(mode, trace)],
        stdout=journal,
        stderr=journal,
    )
    time.sleep(1)
    c = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR')
    try:
        p = c.new_page()
        p.goto(U + 'MindTravel/')
        assert attends(p, lambda d: d.get('garde') == 'activated'), "l'ancien jeu ne garde pas sa copie"
        urllib.request.urlopen(U + 'bascule').read()
        if mode == 'deux onglets':
            p = c.new_page()
        p.on('console', lambda m: pannes.append(m.text) if 'MT::panne::' in m.text else None)
        p.on('pageerror', lambda e: pannes.append(str(e)))
        p.goto(U + 'MindTravel/?journal')
        if mode == 'deux onglets':
            bouton = p.get_by_role('button', name=re.compile('^(La charger|Mettre à jour)$')).first
            bouton.wait_for(timeout=60000)
            time.sleep(5)
            assert dit(p)['jeu'] == 'ancien', "la page se recharge alors qu'un autre onglet est ouvert"
            bouton.click()
        if mode == 'quittée des yeux':
            cdp = c.new_cdp_session(p)
            fenetre = cdp.send('Browser.getWindowForTarget')['windowId']
            montre = lambda etat: cdp.send('Browser.setWindowBounds', {'windowId': fenetre, 'bounds': {'windowState': etat}})
            assert attends(p, lambda d: d.get('attend')), 'la nouvelle version ne se prépare pas'
            time.sleep(4)
            assert dit(p)['jeu'] == 'ancien' and dit(p)['attend'], 'la partie est coupée'
            montre('minimized')
            assert attends(p, lambda d: not d.get('attend')), "partir n'installe pas la nouvelle version"
            time.sleep(3)
            assert dit(p)['jeu'] == 'ancien', 'la page se recharge sans être vue'
            montre('normal')
        assert attends(p, lambda d: d['jeu'] == 'nouveau'), "l'ancien jeu reste affiché"
        t = time.time()
        while not p.evaluate('() => !!globalThis.MT && !!MT.ecran'):
            assert time.time() - t < 60, 'le nouveau jeu ne démarre pas'
            time.sleep(0.3)
        time.sleep(8)  # rien ne vient plus le recharger
        d = dit(p)
        assert d['jeu'] == 'nouveau' and p.evaluate('() => !!globalThis.MT && !!MT.ecran'), d
        assert 'mind-travel-7' in d['copies'] and len(d['copies'].split()) == 1, d
        assert not pannes, pannes
        # le site n'est plus joignable : le jeu qui vient d'arriver se rouvre quand même
        serveur.terminate()
        serveur.wait()
        p.goto(U + 'MindTravel/')
        t = time.time()
        while not p.evaluate('() => !!globalThis.MT && !!MT.ecran'):
            assert time.time() - t < 60, 'le jeu ne se rouvre pas sans réseau'
            time.sleep(0.3)
        assert not pannes, pannes
        print('rouvert sans réseau')
    finally:
        c.close()
        serveur.terminate()
        serveur.wait()
        print('\n'.join(x[30:] for x in open(journal.name).read().split('\n') if 'TRACE' in x))


with sync_playwright() as pw:
    modes = ['seule à l’écran', 'lente à s’ouvrir', 'deux onglets']
    if os.environ.get('MT_BROWSER', 'chromium') == 'chromium':
        modes.append('quittée des yeux')  # seul Chromium sait réduire sa fenêtre
    for mode in modes:
        b = pw.chromium.launch(channel='chromium', args=essai.ARGS) if mode == 'quittée des yeux' else (pw.webkit.launch() if os.environ.get('MT_BROWSER') == 'webkit' else pw.chromium.launch(args=essai.ARGS))
        essaie(b, mode)
        b.close()
        print('le nouveau jeu a pris la place')
