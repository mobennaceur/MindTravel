"""Voix des découvertes : synthèse locale avec Kokoro (modèle libre, Apache 2.0), puis AAC mono.
Usage : python3 tools/art/voix.py <dossier du modèle> [identifiants]   (kokoro-v1.0.onnx et voices-v1.0.bin, voir docs/RESSOURCES.md)
Le texte lu est exactement celui de la fiche (content/egypte.json) ; seule la graphie des noms propres change pour la prononciation.
"""

import json, os, re, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

d = sys.argv[1]
only = set(sys.argv[2:])
k = Kokoro(f'{d}/kokoro-v1.0.onnx', f'{d}/voices-v1.0.bin')
T = {i: f['dit'] for i, f in json.load(open('content/egypte.json')).items()}
T['khoufou'] = {'fr': 'Khoufou !', 'en': 'Khufu!'}
lu = json.load(open('content/voix.json')) if os.path.exists('content/voix.json') else {}
V = {'fr': ('ff_siwis', 'fr-fr', 0.97), 'en': ('bf_emma', 'en-gb', 0.97)}
SAY = {'fr': {'Khoufou': 'Koufou'}, 'en': {'Khufu': 'Koofoo'}}
for l, (v, code, sp) in V.items():
    os.makedirs(f'static/voix/{l}', exist_ok=True)
    for i, t in T.items():
        if only and i not in only:
            continue
        s = t[l]
        for a, b in SAY[l].items():
            s = s.replace(a, b)
        parts = []
        for q in re.split(r'(?<=[.!?])\s+', s.strip()):
            a, sr = k.create(q, voice=v, speed=sp, lang=code)
            parts += [a.astype(np.float32), np.zeros(int(sr * 0.28), np.float32)]
        a = np.concatenate([np.zeros(int(sr * 0.05), np.float32), *parts[:-1], np.zeros(int(sr * 0.2), np.float32)])
        a *= 0.84 / max(1e-6, np.abs(a).max())
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            sf.write(f.name, a, sr)
            out = f'static/voix/{l}/{i}.m4a'
            chain = 'highpass=f=70,equalizer=f=3200:t=q:w=1:g=1.5'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-af', chain, '-c:a', 'aac', '-b:a', '56k', '-ac', '1', '-ar', '32000', out], check=True)
        print(l, i, round(len(a) / sr, 1), 's', os.path.getsize(out) // 1024, 'Ko', flush=True)
        if i != 'khoufou':
            lu.setdefault(l, {})[i] = t[l]
json.dump(lu, open('content/voix.json', 'w'), ensure_ascii=False, indent=1)
open('content/voix.json', 'a').write('\n')
