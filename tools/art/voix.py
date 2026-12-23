"""Voix de la Gardienne : synthèse vocale locale avec Kokoro (modèle libre, Apache 2.0), puis AAC mono.
Usage : python3 tools/art/voix.py <dossier du modèle>   (kokoro-v1.0.onnx et voices-v1.0.bin, voir docs/RESSOURCES.md)
"""

import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

d = sys.argv[1]
only = set(sys.argv[2:])
k = Kokoro(f'{d}/kokoro-v1.0.onnx', f'{d}/voices-v1.0.bin')
T = json.load(open('content/voix.json'))
V = {'fr': ('ff_siwis', 'fr-fr', 0.92), 'en': ('bf_emma', 'en-gb', 0.92)}
SAY = {'fr': {'Khéops': 'Kéops'}, 'en': {'Khufu': 'Koofoo'}}
for l, (v, code, sp) in V.items():
    os.makedirs(f'static/voix/{l}', exist_ok=True)
    for i, t in T.items():
        if only and i not in only:
            continue
        s = t[l].replace('{nom}', '').replace(' , ', ', ').replace(', .', '.').replace(' .', '.')
        for a, b in SAY[l].items():
            s = s.replace(a, b)
        parts = []
        import re

        for q in re.split(r'(?<=[.!?])\s+', s.strip()):
            q = q.strip(' ,')
            if not q:
                continue
            a, sr = k.create(q, voice=v, speed=sp, lang=code)
            parts += [a.astype(np.float32), np.zeros(int(sr * 0.34), np.float32)]
        a = np.concatenate(parts[:-1])
        a = np.concatenate([np.zeros(int(sr * 0.05), np.float32), a, np.zeros(int(sr * 0.25), np.float32)])
        a *= 0.84 / max(1e-6, np.abs(a).max())
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            sf.write(f.name, a, sr)
            subprocess.run(
                [
                    'ffmpeg',
                    '-v',
                    'error',
                    '-y',
                    '-i',
                    f.name,
                    '-af',
                    'highpass=f=70,equalizer=f=3200:t=q:w=1:g=1.5',
                    '-c:a',
                    'aac',
                    '-b:a',
                    '56k',
                    '-ac',
                    '1',
                    '-ar',
                    '32000',
                    f'static/voix/{l}/{i}.m4a',
                ],
                check=True,
            )
        print(l, i, round(len(a) / sr, 1), 's', os.path.getsize(f'static/voix/{l}/{i}.m4a') // 1024, 'Ko', flush=True)
