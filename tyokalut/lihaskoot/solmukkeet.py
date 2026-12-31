"""Each lymph node behind the knee and in the groin goes to the nearest free place round where it was: python3 solmukkeet.py <work folder>
The joint of the left femoral vein in the groin goes back to its old shape first."""
import json, sys, itertools, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
W = sys.argv[1]; M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(int); cut = lambda m: slice(m['v0'], m['v0'] + m['v'])
for m in M:
    if m['e'] == 'L' and m['n'] in ('Ulompi lonkkalaskimo', 'Reisilaskimo', 'Syvä reisilaskimo', 'Jalkavarren iso iholaskimo'): k = cut(m); r = np.clip((40 - np.linalg.norm(X0[k] - (39, -146, 817), axis=1))/24, 0, 1)[:, None]; X[k] += (X0[k] - X[k])*r*r*(3 - 2*r)
hard = [m for m in M if m['s'] in ('artery', 'vein', 'nervep', 'muscle', 'bone')]; G = np.array(sorted(itertools.product(np.arange(-8, 8.1, 1), repeat=3), key=np.linalg.norm)); G = G[np.linalg.norm(G, axis=1) <= 8]
for m in M:
    if m['n'] != 'Polvitaipeen imusolmukkeet': continue
    x0, x = X0[cut(m)], X[cut(m)]; _, one = np.unique(x0.round(3), axis=0, return_inverse=True); one = one.reshape(-1); t = one[T[m['f0']:m['f0'] + m['f']]]; e = np.r_[t[:, :2], t[:, 1:]]; l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (one.max() + 1,)*2), False)[1][one]
    lo, hi = x0.min(0) - 25, x0.max(0) + 25; P, N = [], []
    for h in hard:
        y = X[cut(h)]
        if (y.max(0) < lo).any() or (y.min(0) > hi).any(): continue
        t = T[h['f0']:h['f0'] + h['f']]; c = np.cross(y[t[:, 1]] - y[t[:, 0]], y[t[:, 2]] - y[t[:, 0]]); q = y[t]; keep = ((q.mean(1) > lo) & (q.mean(1) < hi)).all(1) & (np.linalg.norm(c, axis=1) > 1e-6); c = c[keep]/np.linalg.norm(c[keep], axis=1)[:, None]; q = q[keep]; P += [q.mean(1), (q[:, 0] + q[:, 1])/2, (q[:, 1] + q[:, 2])/2, (q[:, 2] + q[:, 0])/2]; N += [c]*4
    P, N = np.concatenate(P), np.concatenate(N); K = cKDTree(P); placed = []
    for i in range(l.max() + 1):
        k = l == i; y = x0[k]; best = None
        for g in G:
            z = y + g; r, j = K.query(z); inside = (((z - P[j])*N[j]).sum(1) < 0).mean(); near = min([cKDTree(o).query(z)[0].min() for o in placed] or [9]); cost = inside*30 + np.linalg.norm(g)*.15 + (near < .3)*5
            if best is None or cost < best[0]: best = (cost, g, inside)
            if inside == 0 and near >= .3: break
        x[k] = y + best[1]; placed.append(x[k].copy()); print(m['e'], i, 'siirto', best[1], 'sisällä %.2f' % best[2])
    X[cut(m)] = x
X.tofile(W + '/x1')
