"""Vessels and nerves keep their round shape: where a tube has been stretched or pressed flat, its two walls get the same movement again. python3 putket_pyoreiksi.py <work folder> <from> <to>   (OHUET=id,id: thin nerves that also need their kinks out)"""
import json, sys, numpy as np
from scipy.spatial import cKDTree as KD
W, A, B = sys.argv[1:4]; THIN = set(filter(None, __import__('os').environ.get('OHUET', '').split(','))); M = json.load(open(W + '/osat.json')); rd = lambda f: np.fromfile(W + '/' + f).reshape(-1, 3); X0, X = rd('x'), rd(A); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(int)
for m in M:
    s = slice(m['v0'], m['v0'] + m['v'])
    if m['s'] not in ('artery', 'vein', 'nervep', 'lymf') or np.abs((X - X0)[s]).max() < .05: continue
    x, u = X0[s], (X - X0)[s].copy(); t = T[m['f0']:m['f0'] + m['f']]; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); l = np.linalg.norm(x[e[:, 0]] - x[e[:, 1]], axis=1); tree = KD(x); n0 = None
    for r in range(12):
        y = x + u; g = np.linalg.norm(y[e[:, 0]] - y[e[:, 1]], axis=1); bad = np.unique(e[(np.abs(g - l) > 1.) & ((g > 1.4*l) | (g < .6*l))]); n0 = len(bad) if n0 is None else n0
        if not len(bad): break
        d = KD(x[bad]).query(x)[0]; w = np.clip(1.6 - d/8, 0, 1); k = np.where(w > 0)[0]; dist, i = tree.query(x[k], min(60, len(x)), distance_upper_bound=10); ok = np.isfinite(dist); h = np.where(ok, np.exp(-(np.minimum(dist, 99)/4)**2), 0); i = np.where(ok, i, 0)
        u[k] += ((u[i]*h[:, :, None]).sum(1)/h.sum(1)[:, None] - u[k])*w[k][:, None]
    if m['id'] in THIN: # a thin nerve lying on a vein: no kinks
        d, i = tree.query(x, min(200, len(x)), distance_upper_bound=28); ok = np.isfinite(d); h = np.where(ok, np.exp(-(np.minimum(d, 99)/11)**2), 0); i = np.where(ok, i, 0); u = (u[i]*h[:, :, None]).sum(1)/h.sum(1)[:, None]
    X[s] = x + u
    if n0: print(m['id'], m['n'], m['e'], 'litistyneitä pisteitä %d -> %d' % (n0, len(bad)))
X.tofile(W + '/' + B)
