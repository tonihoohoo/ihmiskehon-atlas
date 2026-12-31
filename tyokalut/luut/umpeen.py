# A small ligament, plate or cartilage whose surface has holes, slits or torn edges is closed to one whole body (issue 230): RAW=raw/ python3 tyokalut/luut/umpeen.py ulos/ id …
# The part is swollen by SULKU mm, everything that air no longer reaches is filled, and the swelling is taken away again: a hole narrower than about twice SULKU closes, the outline stays. The surface is then smoothed a little.
# OHUIN: a sheet thinner than this is made this thick. Computed from the model itself, nothing is measured from people. Look at each part afterwards alone and beside its bones.
import sys, os, json, numpy as np, igl
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh
from pyorista import fine
CLOSE, THIN, SOFT, FINE = float(os.environ.get('SULKU', .7)), float(os.environ.get('OHUIN', .7)), float(os.environ.get('SILEYS', .3)), float(os.environ.get('RUUTU', .15)) # mm; the grid of a big part is coarser, at most PISTEET places
def march(s, lo, n, level):
    g = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*CELLS for k in range(3)], indexing='ij'), -1); V, G = igl.marching_cubes(s.transpose(2, 1, 0).ravel(), g.transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), int(n[2]), float(level))[:2]; return np.ascontiguousarray(V, float), np.ascontiguousarray(G, np.int64)
def away(P, V, F, top): # exact distance near the surface, top elsewhere
    k = np.flatnonzero(cKDTree(fine(V, F, .6)[0]).query(P, distance_upper_bound=top + .6)[0] < np.inf); d = np.full(len(P), float(top)); d[k] = np.minimum(igl.point_mesh_squared_distance(P[k], V, F)[0]**.5, top); return d
def closed(X, F):
    lo = X.min(0) - 2*CLOSE - 1; n = np.ceil((X.max(0) + 2*CLOSE + 1 - lo)/CELLS).astype(int) + 1; P = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*CELLS for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d = away(P, X, F, CLOSE + .5).reshape(n); lab, _ = nd.label(d > CLOSE); air = lab == lab[0, 0, 0]; e = np.where((d > CLOSE) & ~air, CLOSE - .1, d); V, G = march(e, lo, n, CLOSE) # the swollen part, its hollows filled
    s = np.where(air, 9., CLOSE - away(P, V, G, CLOSE + 1.5).reshape(n)); s = np.where(air, CLOSE + .3, s); s = nd.gaussian_filter(np.minimum(s, d - THIN/2), SOFT/CELLS); V, G = march(s, lo, n, 0)
    if np.einsum('ij,ij->', np.cross(V[G[:, 0]], V[G[:, 1]]), V[G[:, 2]]) < 0: G = G[:, ::-1]
    c = igl.connected_components(igl.adjacency_matrix(G))[1]; big = np.bincount(c); u, G = np.unique(G[big[c[G[:, 0]]] > .15*big.max()], return_inverse=True); V, G = V[u], np.ascontiguousarray(G.reshape(-1, 3), np.int64)
    r = igl.qslim(V, G, min(int(np.clip(igl.doublearea(V, G).sum()/2/float(os.environ.get('KOLMIO', .35)), 200, 6000)), len(G))); r = [a for a in r if getattr(a, 'ndim', 0) == 2]; return np.ascontiguousarray(r[0], float), np.ascontiguousarray(r[1], np.int64)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]:
        X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); CELLS = max(FINE, (np.prod(np.ptp(X, axis=0) + 4*CLOSE + 2)/float(os.environ.get('PISTEET', 3e6)))**(1/3)); Y, G = closed(X, F); j = cKDTree(K.v(i)).query(Y)[1]; r = K.r(i)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, G)))*127).astype(np.int8).view(np.uint8)
        d = igl.point_mesh_squared_distance(X, Y, G)[0]**.5; e = igl.point_mesh_squared_distance(Y, X, F)[0]**.5; json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i)[j].ravel().tolist(), F=G.ravel().tolist(), virhe=[.03, .4], t={}), open(os.path.join(out, i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], '| kulmia %d, vanha uudesta enintään %.1f, uusi vanhasta %.1f mm' % (len(Y), d.max(), e.max()), flush=True)
