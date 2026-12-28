"""Sews a piece of skin with an open root (triangles A) onto the skin of the body (triangles B): the body skin under the root leaves and the space between the two rims is filled. Both lists point at the same points V."""
import numpy as np, shapely, shapely.geometry as sg, shapely.ops as so
from scipy.spatial import cKDTree
def reunat(F):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); S = set(map(tuple, e.tolist())); return [(a, b) for a, b in S if (b, a) not in S]
def siisti(F): # corners where the rim touches itself lose their triangles, so that the rim is one simple ring
    while True:
        u, c = np.unique(np.array(reunat(F)), return_counts=True); u = u[c > 2]
        if not len(u): break
        F = F[~np.isin(F, u).any(1)]
    e = reunat(F); import networkx as nx; G = nx.Graph(e); L = sorted(nx.connected_components(G), key=len)[:-1]; print('muita reunarenkaita', [len(q) for q in L]) if L else None; return F
def ompele(V, A, B, suunta, vara=.15):
    d = np.array(suunta, float); d /= np.linalg.norm(d); u = np.cross(d, [1, 0, 0.]); u /= np.linalg.norm(u); w = np.cross(d, u); T = lambda p: np.stack([p@u, p@w], -1) # both rims seen along one direction
    X = T(V)
    for _ in range(80): # where the rim crosses itself, seen along the direction, its triangles leave
        A = siisti(A); r = reunat(A); rp = np.unique(r); pal = so.unary_union(list(so.polygonize(so.unary_union([sg.LineString([X[a], X[b]]) for a, b in r])))); pal = max(pal.geoms, key=lambda q: q.area) if pal.geom_type != 'Polygon' else pal
        e = np.array(pal.exterior.coords)[:-1]; pal = sg.Polygon(e[cKDTree(X[rp]).query(e)[0] < 1e-6]); pois = rp[cKDTree(e).query(X[rp])[0] > 1e-6]
        if not len(pois): break
        A = A[~np.isin(A, pois).any(1)]
    assert pal.is_valid and not len(pois), (pal.is_valid, len(pois), len(r)); z0, z1 = (V[rp]@d).min() - 14, (V[rp]@d).max() + 14
    t = V[B]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])@d; m = (t@d).mean(1); tr = X[B]; lo, hi = np.array(pal.bounds[:2]) - 3, np.array(pal.bounds[2:]) + 3; eh = np.flatnonzero((n > 0) & (m > z0) & (m < z1) & (tr.max(1) > lo).all(1) & (tr.min(1) < hi).all(1)); pois = np.array([i for i in eh if sg.Polygon(tr[i]).intersects(pal.buffer(vara))])
    g = so.unary_union([sg.Polygon(tr[i]).buffer(1e-6) for i in pois]).buffer(-1e-6); assert g.geom_type == 'Polygon', g.geom_type; jaa = np.delete(B, pois, 0)
    key = np.unique(V.round(3), axis=0, return_inverse=True)[1].ravel(); er = reunat(key[B[pois]]); rep = {}; 
    for i in np.unique(B[pois]): rep.setdefault(key[i], i)
    ulk = max(so.polygonize([sg.LineString([X[rep[a]], X[rep[b]]]) for a, b in er]), key=lambda q: q.area); assert ulk.contains(pal); D = shapely.constrained_delaunay_triangles(sg.Polygon(ulk.exterior, [pal.exterior])); bi = np.array([rep[k] for k in np.unique(er)]); ids = np.r_[rp, bi]; tree = cKDTree(X[ids]); C = np.array([np.array(q.exterior.coords)[:3] for q in D.geoms]); dd, j = tree.query(C.reshape(-1, 2)); assert dd.max() < 1e-6, dd.max(); N = ids[j].reshape(-1, 3)
    n = np.cross(V[N[:, 1]] - V[N[:, 0]], V[N[:, 2]] - V[N[:, 0]])@d; N[n < 0] = N[n < 0][:, ::-1]; K = key[np.r_[jaa, A, N]]; k0 = len(reunat(key[B])); print('ommel: vartalosta pois', len(pois), 'uusia', len(N), 'avoimia reunoja ennen', k0, 'jälkeen', len(reunat(K[(K[:, 0] != K[:, 1]) & (K[:, 1] != K[:, 2]) & (K[:, 0] != K[:, 2])]))); return jaa, N, A
