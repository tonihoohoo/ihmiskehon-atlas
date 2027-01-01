# A solid part with ragged edges, loose flaps or pits is made whole in a grid of distances (issue 326): RAW=raw/ python3 tyokalut/luut/muovaa.py ulos/ id "step;step;…"; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# Steps, in mm, done in order: umpeen R (slits and pits narrower than 2 R close), avaa R (flaps and teeth thinner than 2 R go), sileys S (the surface is smoothed), pois (takes away, with rajaa), suurin (only the biggest piece stays), peili X | -X (the half x > X or x < X is mirrored onto the other, for a part on the midline),
# ohi id,id [G] (the part ends G mm before these parts; below zero it may go that deep), mukaan id,id G (the old shape stays within G mm of these parts), rajaa x0,x1,y0,y1,z0,z1:step… (that step only works inside the box, and fades out over 1.5 mm). A plain surface outside the steps keeps its place to about a fifth of RUUTU.
# The shape comes from the model itself, nothing is measured from people. Look at the part afterwards alone and beside its neighbours.
import sys, os, json, numpy as np, igl
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh, name
CELL0, TOP, OLD = float(os.environ.get('RUUTU', .2)), 4., []
def grid(lo, n, h): return np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*h for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
def depth(P, X, F): # below zero inside, exact near the surface
    X, F = np.ascontiguousarray(X, float), np.ascontiguousarray(F, np.int64); w = igl.FastWindingNumberBVH(); w.init(X, F); inside = np.asarray(w.winding_number(P)) > .5 if hasattr(w, 'winding_number') else igl.fast_winding_number(X, F, P) > .5
    d = np.full(len(P), TOP); S = trisample(X, F, .5); k = np.flatnonzero(cKDTree(S).query(P, distance_upper_bound=TOP)[0] < np.inf); d[k] = np.minimum(igl.point_mesh_squared_distance(P[k], X, F)[0]**.5, TOP); return np.where(inside, -d, d)
def trisample(X, F, step):
    a, b, c = X[F[:, 0]], X[F[:, 1]], X[F[:, 2]]; m = np.maximum(np.ceil(np.maximum.reduce([np.linalg.norm(a-b, axis=1), np.linalg.norm(b-c, axis=1), np.linalg.norm(c-a, axis=1)])/step).astype(int), 1); out = []
    for k in np.unique(m): i, j = np.meshgrid(np.arange(k+1), np.arange(k+1), indexing='ij'); q = i + j <= k; u, v = i[q]/k, j[q]/k; f = m == k; out.append((a[f][:, None] + u[None, :, None]*(b-a)[f][:, None] + v[None, :, None]*(c-a)[f][:, None]).reshape(-1, 3))
    return np.concatenate(out)
def dist(m, h): return nd.distance_transform_edt(m)*h
def redo(s, h): return np.clip(np.where(s < 0, -dist(s < 0, h) + h/2, dist(s >= 0, h) - h/2), -TOP, TOP)
def close(s, r, h): o = redo(s - r, h); return np.minimum(s, o + r)       # swell by r, then shrink
def open_(s, r, h): o = redo(s + r, h); return np.maximum(s, o - r)
def step(s, t, P, n, h):
    op, _, a = t.strip().partition(' ')
    if op == 'rajaa': b, _, rest = a.partition(':'); b = np.array(b.split(','), float).reshape(3, 2); q = np.abs(P - b.mean(1)) - (b[:, 1] - b[:, 0])/2; w = np.clip(1 - q.max(1).reshape(n)/1.5, 0, 1); return s*(1-w) + step(s, rest, P, n, h)*w
    if op == 'umpeen': return close(s, float(a), h)
    if op == 'avaa': return open_(s, float(a), h)
    if op == 'sileys': return nd.gaussian_filter(s, float(a)/h)
    if op == 'pois': return np.full_like(s, TOP)
    if op == 'suurin': lab, k = nd.label(s < 0); big = np.bincount(lab.ravel())[1:].argmax() + 1; return np.where((lab > 0) & (lab != big), h/2, s)
    if op == 'peili':
        neg = a.strip().startswith('-'); x = float(a.strip()[1:] or 0) if neg else float(a or 0); Q = P.copy(); Q[:, 0] = np.where((P[:, 0] > x) == neg, 2*x - P[:, 0], P[:, 0]); return nd.map_coordinates(s, ((Q - P[0])/h).T, order=1, mode='nearest').reshape(n)
    if op == 'ohi':
        ids, _, g = a.partition(' ')
        for i in ids.split(','): X, F, _ = mesh(i); s = np.maximum(s, float(g or 0) - depth(P, X, F).reshape(n))
        return s
    if op == 'mukaan': ids, _, g = a.partition(' '); return np.minimum(s, np.maximum(OLD[0], np.min([depth(P, *mesh(i)[:2]).reshape(n) for i in ids.split(',')], axis=0) - float(g)))
    sys.exit('tuntematon vaihe: ' + t)
def surface(s, lo, h, tri):
    n = s.shape; g = grid(lo, n, h).reshape(*n, 3); V, G = igl.marching_cubes(-s.transpose(2, 1, 0).ravel(), g.transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; V, G = np.ascontiguousarray(V, float), np.ascontiguousarray(G, np.int64)
    if np.einsum('ij,ij->', np.cross(V[G[:, 0]], V[G[:, 1]]), V[G[:, 2]]) < 0: G = np.ascontiguousarray(G[:, ::-1])
    c = igl.connected_components(igl.adjacency_matrix(G))[1]; big = np.bincount(c); u, G = np.unique(G[big[c[G[:, 0]]] > 60], return_inverse=True); V, G = V[u], np.ascontiguousarray(G.reshape(-1, 3), np.int64)
    r = [a for a in igl.qslim(V, G, min(int(tri), len(G))) if getattr(a, 'ndim', 0) == 2]; return np.ascontiguousarray(r[0], float), np.ascontiguousarray(r[1], np.int64)
def write(out, i, Y, G, X=None, F=None):
    j = cKDTree(K.v(i)).query(Y)[1]; r = K.r(i)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, G)))*127).astype(np.int8).view(np.uint8)
    os.makedirs(out, exist_ok=True); json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i)[j].ravel().tolist(), F=G.ravel().tolist(), virhe=[0, .4], t={}), open(os.path.join(out, i + '.json'), 'w'))
    X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); d = igl.point_mesh_squared_distance(X, Y, G)[0]**.5; e = igl.point_mesh_squared_distance(Y, X, F)[0]**.5; vol = lambda V, T: np.einsum('ij,ij->', np.cross(V[T[:, 0]], V[T[:, 1]]), V[T[:, 2]])/6000
    print(i, name(i), '| kolmioita %d -> %d, vanha uudesta enintään %.1f, uusi vanhasta %.1f mm, %.2f -> %.2f cm³' % (len(F), len(G), d.max(), e.max(), vol(X, F), vol(Y, G)), flush=True)
if __name__ == '__main__':
    out, i, steps = sys.argv[1:4]; X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); lo = X.min(0) - 3; span = X.max(0) + 3 - lo; h = max(CELL0, (np.prod(span)/float(os.environ.get('PISTEET', 4e6)))**(1/3)); n = tuple(np.ceil(span/h).astype(int) + 1)
    P = grid(lo, n, h); s = depth(P, X, F).reshape(n); OLD.append(s)
    for t in steps.split(';'): s = step(s, t, P, n, h)
    write(out, i, *surface(s, lo, h, float(os.environ.get('KOLMIOT', 0)) or 1.3*len(F)))
