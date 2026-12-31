"""Takes the small folds out of the muscles and fills them to the goal: python3 sileaksi.py <work folder>
A corner beside a folded edge moves to the middle of its neighbours, at most MOST mm in all; what lies on bone stays. After that the surface rises or sinks a little until the size is right."""
import json, sys, os
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
W = sys.argv[1]; M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(int)
MOST = float(os.environ.get('ENINTAAN', 2)); goal = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/tavoite.json')); own = {n for g in goal['ryhmat'].values() for n in g[0]}; MORE = dict(q.split('=') for q in sys.argv[2:]) # name=cm3
bones = np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in M if m['s'] == 'bone']); B = cKDTree(X0[bones])
def normals(x, t): c = np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]]); return c, c/np.maximum(np.linalg.norm(c, axis=1), 1e-9)[:, None]
vol = lambda x, t: abs(np.einsum('ij,ij->', x[t[:, 0]], np.cross(x[t[:, 1]], x[t[:, 2]])))/6e3
for m in M:
    if m['s'] != 'muscle' or m['n'] not in own or os.environ.get('VAIN', m['n']) != m['n']: continue
    s = slice(m['v0'], m['v0'] + m['v']); _, first, one = np.unique(np.round(X0[s], 3), axis=0, return_index=True, return_inverse=True); one = one.reshape(-1); t = one[T[m['f0']:m['f0'] + m['f']]]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; n = len(first)
    x0, x = X0[s][first], X[s][first].copy(); start = x.copy(); size = vol(x, t); e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); f = np.tile(np.arange(len(t)), 3); e.sort(1); o = np.lexsort(e.T); e, f = e[o], f[o]; q = (e[1:] == e[:-1]).all(1); pair = np.c_[f[1:][q], f[:-1][q]]; ed = e[1:][q]
    A = coo_matrix((np.ones(2*len(ed)), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; L = diags(1/np.maximum(A.sum(1).A1, 1)) @ A; free = np.clip((np.minimum(B.query(x)[0], B.query(x0)[0]) - 1.2)/2.5, 0, 1)
    sharp = lambda x: (normals(x, t)[1][pair[:, 0]]*normals(x, t)[1][pair[:, 1]]).sum(1); was = sharp(x0) < -.3; before = (sharp(x) < -.3).sum()
    for _ in range(40):
        bad = (sharp(x) < 0) & ~was
        if not bad.any(): break
        w = np.zeros(n); w[t[pair[bad].reshape(-1)].reshape(-1)] = 1; w = np.maximum(w, .5*(L @ w)); x += (L @ x - x)*(w*free*.6)[:, None]; d = x - start; l = np.linalg.norm(d, axis=1); x = start + d*np.minimum(1, MOST/np.maximum(l, 1e-9))[:, None]
    want = float(MORE.get(m['n'], 0)) or size
    for _ in range(6):
        c, _n = normals(x, t); v = np.zeros((n, 3)); [np.add.at(v, t[:, i], c) for i in range(3)]; area = np.linalg.norm(c, axis=1).sum()/2; v /= np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]
        for _ in range(3): v = L @ v
        x += v*free[:, None]*np.clip((want - vol(x, t))*1e3/area*1.2, -.4, .4)
    X[s] = x[one]; print(m['n'], m['e'], 'taitteita', was.sum(), before, '->', (sharp(x) < -.3).sum(), 'koko %.1f -> %.1f' % (size, vol(x, t)), 'siirto %.1f' % np.linalg.norm(x - start, axis=1).max())
X.tofile(W + '/x1')
