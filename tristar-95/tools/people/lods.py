"""Adds the light 'lod' mesh (about 4,000 triangles, for passengers further away) to the characters in data/people.bin that do not have one yet.
Usage: python3 tools/people/lods.py loader loader2 hostess hostess2, then python3 tools/pack.py"""
import json, os, sys, numpy as np, fast_simplification as fs
from scipy.spatial import cKDTree
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data'); m = json.load(open(D + '/people.json')); b = bytearray(open(D + '/people.bin', 'rb').read()); SL = m['slots']
BUD = dict(skin=1500, cloth=1700, sari=1500, hair=420, bun=140, beard=160, eye=120); CODE = dict(skin=40, hair=41, bun=41, beard=42, eye=43); DROP = [SL.index(x) for x in ('button', 'badge', 'sole', 'metal', 'belt', 'gold')]
def arr(o, t, n, k): return np.frombuffer(bytes(b[o:o + n * k * np.dtype(t).itemsize]), t).reshape(n, k)
def put(a):
    while len(b) % 4: b.append(0)
    o = len(b); b.extend(a.tobytes()); return o
for p in m['people']:
    if p['name'] not in sys.argv[1:] or 'lod' in p['parts']: continue
    O = {k: [] for k in ('p', 'nr', 'uv', 'si', 'sw', 'a')}; X = []; base = 0
    for k, bud in BUD.items():
        e = p['parts'].get(k)
        if not e: continue
        n = e['n']; P = arr(e['p'], '<i2', n, 3) / 8000.; N = arr(e['nr'], 'i1', n, 4) / 127.; A = arr(e['a'], 'u1', n, 4); T = arr(e['x'], '<u2', e['i'] // 3, 3).astype(int)
        if k in ('hair', 'beard'): T = T[A[T][:, :, 3].max(1) > 115]; P = P + N[:, :3] * (.0085 if k == 'hair' else .0025)
        if k == 'cloth': T = T[~np.isin(A[T[:, 0], 0], DROP)]
        _, fi, iv = np.unique(np.round(P, 4), axis=0, return_index=True, return_inverse=True); PW = P[fi]; TW = iv.reshape(-1)[T]; TW = TW[(TW[:, 0] != TW[:, 1]) & (TW[:, 1] != TW[:, 2]) & (TW[:, 0] != TW[:, 2])]; r = 1 - bud / len(TW)
        if r > 0: PW, TW = fs.simplify(PW.astype('f4') * 10, TW.astype('i4'), target_reduction=float(r), agg=4); PW = PW / 10
        _, i = cKDTree(P).query(PW); a = A[i].copy()
        if k in CODE: a[:, 0] = CODE[k]
        O['p'].append(np.round(PW * 8000).astype('<i2')); O['nr'].append(np.round(N[i] * 127).astype('i1')); O['uv'].append(arr(e['uv'], '<f4', n, 2)[i]); O['si'].append(arr(e['si'], 'u1', n, 4)[i]); O['sw'].append(arr(e['sw'], 'u1', n, 4)[i]); O['a'].append(a); X.append(TW + base); base += len(PW)
    e = {'n': base, 'i': sum(len(x) for x in X) * 3}; e.update({k: put(np.concatenate(v)) for k, v in O.items()}); e['x'] = put(np.concatenate(X).astype('<u2')); p['parts']['lod'] = e; print(p['name'], base, e['i'] // 3)
open(D + '/people.bin', 'wb').write(b); json.dump(m, open(D + '/people.json', 'w'), separators=(',', ':'))
