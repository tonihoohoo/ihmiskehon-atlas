"""After paikat.py and siirto.py: a muscle makes the same move on both sides. python3 puolet.py <work folder> <file>

Every point takes the mean of its own move and the mirrored move of the same place on the other side."""
import json, sys
import numpy as np
from scipy.spatial import cKDTree
W, F = sys.argv[1:3]; M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', F)); NAMES = {n for g in json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat'].values() for n in g[0]}
cut = lambda m: slice(m['v0'], m['v0'] + m['v']); MIR = np.array([-1., 1., 1.]); pair = {}; U = X - X0; new = X.copy()
for m in M:
    if m['s'] == 'muscle' and m['n'] in NAMES and m['e'] in ('L', 'R'): pair.setdefault(m['n'], {})[m['e']] = m
for n, p in pair.items():
    if len(p) < 2: continue
    for a, b in ((p['L'], p['R']), (p['R'], p['L'])): r, i = cKDTree(X0[cut(b)]*MIR).query(X0[cut(a)], k=8); w = 1/(r + .3)**2; w /= w.sum(1)[:, None]; new[cut(a)] = X0[cut(a)] + (U[cut(a)] + (U[cut(b)][i]*w[..., None]).sum(1)*MIR)/2
new.tofile(W + '/' + F); print('puolet', len(pair), 'lihasta, suurin muutos %.1f mm' % np.linalg.norm(new - X, axis=1).max())
