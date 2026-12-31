# Ragged edges made smooth (issue 230): the corners near sharp edges go towards the middle of their neighbours, over and under in turn, so that teeth and steps melt but the part does not shrink. No corner is added or taken away.
# RAW=raw/ python3 tyokalut/luut/sile.py osat.json ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# osat.json: {id: {"kerrat": rounds (40), "lahella": mm from a sharp edge that may move (4), "kaikki": true for the whole part, "reuna": mm, the rims of a thin sheet too, "alue": [[[lo], [hi]], ...] only here, "pallot": [[[x, y, z], radius], ...] also these places, "luut": [parts it must stay out of], "esiin": [[bone, [lo], [hi], mm], ...] the outer side that has sunk into the bone comes out of it by so much, "kiinni": [[bone, [x, y, z], radius], ...] the corners of this end that hang loose are laid on the bone, "siirto": mm a corner may move at most (4)}, ...}
# Computed from the model itself, nothing is measured from people.
import sys, os, json, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
from saumat import K, weld, inside
def normals(X, F): T = X[F]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N = np.zeros_like(X); [np.add.at(N, F[:, c], n) for c in range(3)]; return N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
def sharp(X, F): # edges where the surface turns back on itself: corners and length
    T = X[F]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); A = np.linalg.norm(n, axis=1); n /= np.maximum(A, 1e-9)[:, None]; E = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); t = np.tile(np.arange(len(F)), 3); o = np.lexsort((E[:, 1], E[:, 0])); E, t = E[o], t[o]; u, k, c = np.unique(E, axis=0, return_index=True, return_counts=True)
    two = c == 2; bad = np.flatnonzero(two)[(n[t[k[two]]]*n[t[k[two] + 1]]).sum(1) < -.2]; return u[bad], np.linalg.norm(X[u[bad, 0]] - X[u[bad, 1]], axis=1).sum()
def part(i, o):
    X, F = weld(i); X, F = X.astype(float), F.astype(np.int64); X0 = X.copy(); n = len(X); e = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); M = coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); M = diags(1/np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    s, l0 = sharp(X, F); near = o.get('lahella', 4); w = np.zeros(n)
    if o.get('kaikki'): w[:] = 1
    elif len(s): P = X[np.unique(s)]; w = np.clip(2 - cKDTree(P).query(X)[0]/near, 0, 1)
    if 'reuna' in o: r = o['reuna']; T = cKDTree(X); g = np.array([np.linalg.norm(X[q].mean(0) - X[k]) for k, q in enumerate(T.query_ball_point(X, r))])/r; w = np.maximum(w, np.clip((g - .12)/.12, 0, 1)); w = np.maximum(w, np.clip(1.6 - cKDTree(X[w >= 1]).query(X)[0]/r, 0, 1))
    if 'alue' in o: w *= np.any([((X > lo) & (X < hi)).all(1) for lo, hi in o['alue']], axis=0)
    for c, r in o.get('pallot', []): w = np.maximum(w, np.clip(2 - 2*np.linalg.norm(X - c, axis=1)/r, 0, 1))
    w = np.minimum(w, 1)[:, None]; top = o.get('siirto', 4)
    for b, lo, hi, out in o.get('esiin', []):
        V, G = weld(b); V, G = V.astype(float), G.astype(np.int64); h = np.flatnonzero(((X > lo) & (X < hi)).all(1)); d, p = inside(X[h], V, G); N = normals(X, F)[h]; v = p - X[h]; v /= np.maximum(np.linalg.norm(v, axis=1), 1e-6)[:, None]; go = (d > -out) & (d < 4) & ((N*np.where(d[:, None] > 0, v, -v)).sum(1) > .1); X[h[go]] += (v*np.where(d > 0, d + out, -(out + d))[:, None]*np.array([1]))[go]; X[h[go & (d <= 0)]] = X0[h[go & (d <= 0)]]; w[h[go]] = 1
    for k in range(o.get('kerrat', 40)):
        for q in (.5, -.52): X = X + q*w*(M @ X - X)
        d = X - X0; m = np.linalg.norm(d, axis=1)[:, None]; X = X0 + d*np.minimum(1, top/np.maximum(m, 1e-9))
    for b, c, r in o.get('kiinni', []):
        V, G = weld(b); V, G = V.astype(float), G.astype(np.int64); h = np.flatnonzero(np.linalg.norm(X - c, axis=1) < r)
        if len(h): d, p = inside(X[h], V, G); u = np.clip(2 - 2*np.linalg.norm(X[h] - c, axis=1)/r, 0, 1); go = (d < 0) & (d > -4); X[h[go]] += ((p[go] - X[h[go]])*(1 + .2/np.maximum(-d[go], .2))[:, None])*u[go, None]
    for b in o.get('luut', []):
        V, G = weld(b); V, G = V.astype(float), G.astype(np.int64); a = np.flatnonzero(((X > V.min(0)) & (X < V.max(0))).all(1))
        if not len(a): continue
        d0 = inside(X0[a], V, G)[0]; d, p = inside(X[a], V, G); go = (d > .1) & (d > d0 + .1); X[a[go]] = p[go]
    V = K.v(i); j = cKDTree(X0).query(V)[1]; Y = X[j]; raw = K.r(i).copy(); raw[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[:, 8:11] = np.round(normals(X, F)[j]*127).astype(np.int8).view(np.uint8); W = raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo; m = np.linalg.norm(X - X0, axis=1)
    return dict(id=i, V=W.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(i).ravel().tolist(), F=K.f(i).ravel().tolist(), virhe=[0, .5], t={}), 'terävää reunaa %.0f -> %.0f mm, siirto enintään %.1f mm, kulmia liikkui %d/%d' % (l0, sharp(X, F)[1], m.max(), (m > .05).sum(), n)
if __name__ == '__main__':
    d = json.load(open(sys.argv[1])); os.makedirs(sys.argv[2], exist_ok=True)
    for i, o in d.items(): r, log = part(i, o); json.dump(r, open(os.path.join(sys.argv[2], i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], '|', log, flush=True)
