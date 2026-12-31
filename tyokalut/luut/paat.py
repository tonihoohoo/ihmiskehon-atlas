# The ends of a branching tree that run into a muscle or a bone are shortened: the branch ends flat a little before it. RAW=raw/ python3 tyokalut/luut/paat.py ulos/ "regex of the tree" "regex of what it runs into"
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from vaista import K, mesh, pick, name
import numpy as np, igl
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components, dijkstra
out, who, stop = sys.argv[1:4]; BACK, MOST = 2.5, 900 # mm before the muscle; corners of the largest branch that is shortened
for i in pick(who):
    V, F, back = mesh(i); n = len(V); bad = np.zeros(n, bool)
    for q in pick(stop):
        A, B, _ = mesh(q); k = np.flatnonzero(((V > A.min(0)) & (V < A.max(0))).all(1))
        if len(k): bad[k] |= igl.fast_winding_number(A, B.astype(np.int64), V[k]) > .5
    E = np.r_[F[:, :2], F[:, 1:], F[:, ::2]]; net = lambda m, w: coo_matrix((w[m], E[m].T), (n, n)); L = np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1) + 1e-6; piece = connected_components(net(L > 0, L), directed=False)[1]; g = np.full(n, np.inf); mid = np.median(V, axis=0)
    for c in np.unique(piece): # the root of each tree is its corner nearest to the midline and high up
        k = np.flatnonzero(piece == c); root = k[np.argmin(np.abs(V[k, 0] - mid[0]) - .5*(V[k, 2] - mid[2]))]; g = np.minimum(g, dijkstra(net(L > 0, L), directed=False, indices=root))
    X = V.copy(); done = np.zeros(n, bool); m = lost = 0
    for j in sorted(np.flatnonzero(bad), key=lambda j: g[j]):
        if done[j]: continue
        far = g > g[j] - BACK; lab = connected_components(net(far[E].all(1), L), directed=False)[1]; k = far & (lab == lab[j])
        if k.sum() > MOST: lost += 1; continue
        ring = E[k[E].sum(1) == 1]; ring = np.unique(ring[~k[ring]])
        if not len(ring): # a loose piece that is not joined to the tree
            ok = np.flatnonzero(~bad & ~done & ~k); X[k] = V[ok[np.linalg.norm(V[ok] - V[j], axis=1).argmin()]]; done |= k; continue
        o = V[ring].mean(0); near = k & (g < g[j]); a = V[near if near.any() else k].mean(0) - o; a /= max(np.linalg.norm(a), 1e-9); h = (V[k] - o)@a; r = V[k] - o - h[:, None]*a; w = np.linalg.norm(r, axis=1); most = np.linalg.norm(np.cross(V[ring] - o, a), axis=1).mean()
        X[k] = o + a*.3 + r*np.minimum(1, .8*most/np.maximum(w, 1e-9))[:, None]; done |= k; m += 1
    r = K.r(i).copy(); P = X[back]; r[:, :6] = np.round((P - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6)
    os.makedirs(out, exist_ok=True); json.dump(dict(id=i, V=P.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=K.f(i).ravel().tolist(), F1=K.j(i).ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(os.path.join(out, i + '.json'), 'w'))
    print(name(i), '| haaroja lyhennetty', m, '| pisteitä', int(done.sum()), '| liian isoja', lost)
