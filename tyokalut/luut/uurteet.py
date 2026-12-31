# Narrow furrows and slits of a bone are filled (issue 230): RAW=raw/ python3 tyokalut/luut/uurteet.py ulos/ id [x0,x1,y0,y1,z0,z1] …
# The bone is closed as with a ball of SULKU mm: a furrow narrower than about twice that is bridged, everything else keeps its place. The corners in the furrow come up to the bridge; no corner is added or taken away.
# Then the filled places and their neighbours are smoothed (PEHMEA rounds).
# With a box only the places inside it move, fading out over 6 mm. Computed from the model itself, nothing is measured from people.
import sys, os, json, numpy as np, igl
from scipy import ndimage as nd
from vaista import K, mesh
R, H, SOFT = float(os.environ.get('SULKU', 2)), float(os.environ.get('RUUTU', .5)), float(os.environ.get('SILEYS', .5))
def fill(i, box):
    P = K.v(i).astype(float); X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); B = np.array(box or np.c_[X.min(0), X.max(0)].ravel(), float).reshape(3, 2); lo = np.maximum(B[:, 0], X.min(0)) - 2*R - 2; hi = np.minimum(B[:, 1], X.max(0)) + 2*R + 2
    n = np.ceil((hi - lo)/H).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*H for k in range(3)], indexing='ij'), -1).reshape(-1, 3); solid = np.zeros(len(g), bool); solid[:] = igl.fast_winding_number(X, F, np.ascontiguousarray(g)) > .5; solid = solid.reshape(n)
    d = lambda m: nd.distance_transform_edt(m)*H; c = d(d(~solid) <= R) # how deep a place is in the swollen bone
    s = nd.gaussian_filter(c - R, SOFT/H); at = lambda f, Y: nd.map_coordinates(f, ((Y - lo)/H).T, order=1, mode='nearest'); G = np.gradient(s, H); Y = P.copy(); near = ((P > lo + H) & (P < hi - H)).all(1); w = np.where(near, 1., 0.)
    if box: e = np.minimum(P - B[:, 0], B[:, 1] - P).min(1); w *= np.clip(e/6, 0, 1)
    deep = at(s, P); move = near & (deep > float(os.environ.get('SYVA', .35)))
    for _ in range(60): # up along the slope of the depth until the surface of the closed bone
        k = np.flatnonzero(move); k = k[at(s, Y[k]) > .2] if len(k) else k
        if not len(k): break
        q = np.stack([at(f, Y[k]) for f in G], 1); q /= np.maximum(np.linalg.norm(q, axis=1), 1e-6)[:, None]; Y[k] -= q*np.clip(at(s, Y[k]), .05, .4)[:, None]
    far = np.linalg.norm(Y - P, axis=1) > 3*R + 2; Y[far] = P[far]; Y = P + (Y - P)*w[:, None]; return P, Y, far.sum()
def soften(u, Z, G, rounds): # the filled places and what is next to them are evened out, over and under in turn, so the bone does not shrink
    G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])]; A = igl.adjacency_matrix(np.ascontiguousarray(G, np.int64)).astype(float); m = (np.linalg.norm(Z - u, axis=1) > .1).astype(float)
    if A.shape[0] < len(u): A.resize((len(u), len(u)))
    n = np.maximum(np.asarray(A.sum(1)).ravel(), 1); w = m.copy()
    for k in (.8, .4): w = np.maximum(w, k*(A@(w > k) > 0))
    Z = Z.copy()
    for k in range(2*rounds): Z += (w*(.5 if k % 2 == 0 else -.52))[:, None]*((A@Z)/n[:, None] - Z)
    return Z
def save(out, i, P, Y, rounds=0):
    T = np.asarray(K.f(i)).reshape(-1, 3); u, g = np.unique(P.round(3), axis=0, return_inverse=True); g = g.reshape(-1); Z = np.zeros_like(u); Z[g] = Y; Z = soften(u, Z, g[T], rounds) if rounds else Z; Y = Z[g]
    N = np.nan_to_num(np.array(igl.per_vertex_normals(Z, np.ascontiguousarray(g[T], np.int64))))[g]; d = np.linalg.norm(Y - P, axis=1); os.makedirs(out, exist_ok=True); r = K.r(i).copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); m = np.zeros(len(u), bool); m[g[d > .02]] = True; m[g[T][m[g[T]].any(1)]] = True; m = m[g]; r[m, 8:11] = np.round(N[m]*127).astype(np.int8).view(np.uint8)
    json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=T.ravel().tolist(), F1=K.j(i).ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(os.path.join(out, i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i].get('e') or '', '| siirtyi %d kulmaa %d:stä, enintään %.1f mm' % ((d > .05).sum(), len(P), d.max()), flush=True)
if __name__ == '__main__':
    out = sys.argv[1]; a = sys.argv[2:]
    while a:
        i = a.pop(0); box = [float(v) for v in a.pop(0).split(',')] if a and a[0].count(',') == 5 else None; P, Y, bad = fill(i, box); save(out, i, P, Y, int(os.environ.get('PEHMEA', 20))); print('jäi', bad)
