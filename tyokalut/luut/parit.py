# The two sides of a pair are moved alike: RAW=raw/ python3 tyokalut/luut/parit.py siirretyt/ ulos/ id:id …
# RAW is the model from before the move. The move of one side is mirrored to the other, and where both were moved the mean of the two is used. Nothing is cut.
import sys, os, json, numpy as np, igl
from scipy.spatial import cKDTree
from vaista import K, mesh
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); M = np.array([-1, 1, 1.])
for pair in sys.argv[3:]:
    P = pair.split(':'); V = [K.v(i).astype(float) for i in P]; q = [os.path.join(src, i + '.json') for i in P]
    D = [np.array(json.load(open(f))['V'], float).reshape(-1, 3) - v if os.path.exists(f) and len(json.load(open(f))['V']) == v.size else None for f, v in zip(q, V)]
    def at(k, X): # the move of side k at the places X
        d, j = cKDTree(V[k]).query(X, 4); w = 1/np.maximum(d, .05); return (D[k][j]*w[..., None]).sum(1)/w.sum(1)[:, None], np.median(d[:, 0])
    for k, i in enumerate(P):
        X, F, b = mesh(i); _, a = np.unique(b, return_index=True); G = []
        if D[k] is not None: G.append(D[k][a])
        if D[1 - k] is not None: g, far = at(1 - k, X*M); G.append(g*M); print(i, 'puolten ero ennen siirtoa %.2f mm' % far, end=' | ')
        d = np.mean(G, 0); Y = X + d; r = K.r(i).copy(); Z = Y[b]; r[:, :6] = np.round((Z - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); n, m = (np.array(igl.per_vertex_normals(p, F.astype(np.int64))) for p in (X, Y)); g = r[:, 8:11].copy().view(np.int8)/127. + np.nan_to_num(m - n)[b]; g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; r[:, 8:11] = np.round(g*127).astype(np.int8).view(np.uint8)
        json.dump(dict(id=i, V=Z.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=K.f(i).ravel().tolist(), virhe=[0, .5], t={}), open(os.path.join(out, i + '.json'), 'w')); print(K.P[i]['n'], K.P[i]['e'], 'siirto enintään %.1f mm' % np.linalg.norm(d, axis=1).max())
