"""Range les modèles et les animations dans un seul fichier compressé, lu par src/moteur/modeles.ts."""

import json
import struct
import zlib
import numpy as np

# le squelette commun des personnages à deux jambes : celui des animations de KayKit (domaine public)
COMMUN = ['root', 'hips', 'spine', 'chest', 'head', 'upperarm.l', 'lowerarm.l', 'wrist.l', 'hand.l', 'handslot.l', 'upperarm.r', 'lowerarm.r', 'wrist.r', 'hand.r', 'handslot.r', 'upperleg.l', 'lowerleg.l', 'foot.l', 'toes.l', 'upperleg.r', 'lowerleg.r', 'foot.r', 'toes.r']
CLIPS = {
    'Idle': 'repos', 'Unarmed_Idle': 'repos2', '2H_Melee_Idle': 'garde', 'Running_A': 'court', 'Running_B': 'trotte', 'Walking_A': 'marche',
    '2H_Melee_Attack_Chop': 'abat', '2H_Melee_Attack_Slice': 'fauche', '2H_Melee_Attack_Spinning': 'tourne', '1H_Melee_Attack_Slice_Horizontal': 'gifle',
    'Throw': 'lance', '1H_Ranged_Shoot': 'tire', 'Cheer': 'bravo', 'Hit_A': 'touche', 'Death_A': 'tombe', 'Lie_StandUp': 'releve', 'Jump_Full_Short': 'saute',
    'Jump_Idle': 'enlair', 'Jump_Land': 'retombe', 'Spellcast_Raise': 'leve', 'Interact': 'agit', 'Use_Item': 'montre', 'Dodge_Forward': 'fonce',
    'Unarmed_Melee_Attack_Punch_A': 'poing', 'Dualwield_Melee_Attack_Chop': 'cogne', 'Sit_Floor_Idle': 'assis', 'Block': 'pare',
}


class Glb:
    def __init__(g, f):
        b = open(f, 'rb').read()
        l = struct.unpack('<I', b[12:16])[0]
        g.j, g.b = json.loads(b[20 : 20 + l]), b[28 + l :]

    def lit(g, k):
        a = g.j['accessors'][k]
        v = g.j['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        assert a['componentType'] == 5126
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(g.b, np.float32, a['count'] * n, o).reshape(-1, n)


def clips(f, ips=30):
    g = Glb(f)
    N = g.j['nodes']
    par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}
    ou = {x['name']: i for i, x in enumerate(N)}
    rest = [
        dict(n=n, p=COMMUN.index(N[par[ou[n]]]['name']) if n != 'root' else -1, t=[round(v, 5) for v in N[ou[n]].get('translation', [0, 0, 0])], q=[round(v, 6) for v in N[ou[n]].get('rotation', [0, 0, 0, 1])])
        for n in COMMUN
    ]
    out = {}
    for a in g.j['animations']:
        if a['name'] not in CLIPS:
            continue
        S = a['samplers']
        T = max(g.lit(s['input'])[-1, 0] for s in S)
        n = max(2, int(round(T * ips)) + 1)
        t = np.linspace(0, T, n)
        Q = np.zeros((n, len(COMMUN), 4))
        P = np.zeros((n, len(COMMUN), 3))
        for k, nom in enumerate(COMMUN):
            Q[:, k], P[:, k] = rest[k]['q'], rest[k]['t']
        for c in a['channels']:
            nom, quoi = N[c['target']['node']]['name'], c['target']['path']
            if nom not in COMMUN or quoi == 'scale':
                continue
            s = S[c['sampler']]
            x, y = g.lit(s['input'])[:, 0], g.lit(s['output'])
            k = COMMUN.index(nom)
            if quoi == 'rotation':
                y = y.copy()
                for i in range(1, len(y)):
                    if y[i] @ y[i - 1] < 0:
                        y[i] = -y[i]
            r = np.stack([np.interp(t, x, y[:, i]) for i in range(y.shape[1])], 1)
            if quoi == 'rotation':
                Q[:, k] = r / np.linalg.norm(r, axis=1, keepdims=True)
            else:
                P[:, k] = r
        out[CLIPS[a['name']]] = (T, Q, P)
    return rest, out


def range_(modeles, rest, anims, sortie):
    B, tete = bytearray(), dict(commun=rest, modeles={}, clips={})

    def met(a):
        while len(B) % 4:
            B.append(0)
        o = len(B)
        B.extend(np.ascontiguousarray(a).tobytes())
        return o

    rangs = {r['n']: i for i, r in enumerate(rest)}
    for R in modeles:
        V = R['p']
        lo, hi = V.min(0), V.max(0)
        noms = dict(rangs)
        for k, o in enumerate(R['os']):
            noms[o[0]] = len(rest) + k
        n8 = lambda x: np.clip(np.round(x * 255), 0, 255).astype(np.uint8)
        e = dict(v=len(V), t=len(R['t']), lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi])
        e['pos'] = met(np.round((V - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype(np.uint16))
        e['nor'] = met(np.c_[np.round(R['n'] * 127), np.zeros(len(V))].astype(np.int8))
        e['col'] = met(np.c_[n8(R['c']), n8(R['a'])])
        e['aux'] = met(n8(R['x']))
        if any(R['i']):
            i, j = [np.array([noms[a or 'root'] for a in R[k]], np.uint8) for k in 'ij']
            e['peau'] = met(np.c_[i, j, n8(R['w']), np.zeros(len(V), np.uint8)])
            e['os'] = [dict(n=o[0], p=noms[o[1]], t=[round(float(x), 5) for x in o[2:5]]) for o in R['os']]
        assert len(V) < 65536, R['nom']
        e['idx'] = met(R['t'].astype(np.uint16))
        tete['modeles'][R['nom']] = e
    for nom, (T, Q, P) in anims.items():
        bouge = [k for k in range(len(rest)) if np.abs(P[:, k] - P[0, k]).max() > 1e-3 or np.abs(P[0, k] - rest[k]['t']).max() > 1e-3]
        tete['clips'][nom] = dict(d=round(float(T), 4), n=len(Q), q=met(np.round(Q * 32767).astype(np.int16)), b=bouge, p=met(P[:, bouge].astype(np.float32)))
    h = json.dumps(tete, separators=(',', ':'), ensure_ascii=False).encode()
    h += b' ' * (-len(h) % 4)
    brut = struct.pack('<I', len(h)) + h + bytes(B)
    c = zlib.compressobj(9, zlib.DEFLATED, 31)
    z = c.compress(brut) + c.flush()
    open(sortie, 'wb').write(z)
    return len(z), {k: (e['v'], e['t']) for k, e in tete['modeles'].items()}
