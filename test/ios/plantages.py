"""Résume les rapports de plantage des processus de WebKit laissés par le simulateur dans les 60 dernières minutes."""

import glob
import json
import os
import time

for f in sorted(glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/*.ips')), key=os.path.getmtime):
    if time.time() - os.path.getmtime(f) > 3600:
        continue
    head, _, body = open(f, encoding='utf-8', errors='replace').read().partition('\n')
    try:
        head, d = json.loads(head), json.loads(body)
    except ValueError:
        print('rapport illisible :', os.path.basename(f))
        continue
    print(
        'plantage de',
        d.get('procName', head.get('app_name')),
        d.get('captureTime', ''),
        d.get('exception', {}),
        d.get('termination', {}).get('reasons', ''),
    )
    images = d.get('usedImages', [])
    for t in d.get('threads', []):
        if t.get('triggered'):
            print('  fil', t.get('name') or t.get('queue') or t.get('id'))
            for x in t.get('frames', [])[:14]:
                lib = images[x['imageIndex']].get('name', '?') if x.get('imageIndex', -1) < len(images) else '?'
                print('   ', lib, x.get('symbol', hex(x.get('imageOffset', 0))))
