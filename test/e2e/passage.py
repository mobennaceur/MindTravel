"""Un téléphone qui a l'ancien jeu : le nouveau doit prendre sa place, page ouverte, sans que personne ne vide quoi que ce soit.
Usage : passage.py dossier_ancien dossier_nouveau   MT_BROWSER=chromium|webkit, MT_ONGLETS=1 : l'ancien jeu reste aussi ouvert dans un autre onglet"""

import os, subprocess, sys, tempfile, time, urllib.request

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import kit
from playwright.sync_api import sync_playwright

ancien, nouveau = sys.argv[1:3]
PORT = 8321
U = 'http://localhost:%d/' % PORT
journal = tempfile.NamedTemporaryFile('w+', suffix='.log', delete=False)
serveur = subprocess.Popen(
    [sys.executable, '-u', os.path.join(ICI, '..', 'ios', 'safari', 'serveur.py'), str(PORT), ancien, nouveau],
    stdout=journal,
    stderr=journal,
)
time.sleep(1)


def dit(p):
    """Ce que la page affiche : l'ancien jeu, le nouveau, ou rien de lisible."""
    try:
        return p.evaluate(
            """async () => { const r = await navigator.serviceWorker.getRegistration(), c = navigator.serviceWorker.controller;
            return { jeu: /Héron/.test(document.querySelector('meta[name=description]')?.content ?? '') ? 'nouveau' : 'ancien', copies: (await caches.keys()).join(' '), garde: c ? c.state : 'aucun',
              attend: !!r?.waiting, adresse: location.href } }"""
        )
    except Exception as e:
        return {'jeu': '?', 'erreur': str(e).split('\n')[0][:120]}


ok = False
try:
    with sync_playwright() as pw:
        b = kit.browser(pw)
        c = b.new_context(viewport={'width': 393, 'height': 852}, locale='fr-FR')
        p = c.new_page()
        p.on('console', lambda m: 'KHR' in m.text or print('   [page]', m.text[:160]))
        p.goto(U + 'MindTravel/')
        t = time.time()
        while time.time() - t < 40 and dit(p).get('garde') != 'activated':
            time.sleep(0.5)
        print('avant :', dit(p))
        urllib.request.urlopen(U + 'bascule').read()
        if os.environ.get('MT_ONGLETS'):
            p = c.new_page()
            p.on('console', lambda m: 'KHR' in m.text or print('   [page 2]', m.text[:160]))
        p.goto(U + 'MindTravel/?journal')
        t = time.time()
        vu = None
        while time.time() - t < 60:
            d = dit(p)
            if d != vu:
                print('%5.1f s' % (time.time() - t), d)
                vu = d
            if d['jeu'] == 'nouveau':
                ok = True
                break
            time.sleep(0.25)
        time.sleep(3)
finally:
    serveur.terminate()
    l = [x for x in open(journal.name).read().split('\n') if 'version' in x or 'sw.js' in x or 'GET /MindTravel/ ' in x or 'GET /MindTravel/?' in x]
    print('\n'.join(l[-14:]))
    print('\n'.join(x[30:] for x in open(journal.name).read().split('\n') if 'TRACE' in x))
print('le nouveau jeu a pris la place' if ok else "l'ancien jeu reste affiché")
sys.exit(0 if ok else 1)
