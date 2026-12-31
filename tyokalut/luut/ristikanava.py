# The sacral canal and its lower opening with rounded walls (issue 230): RAW=raw/ python3 tyokalut/luut/ristikanava.py ulos/
# The earlier canal was cut out of the solid scanned sacrum with straight strips, and its front wall was holed. Here the old cut is filled and a rounded canal is carved in the same place.
# Length, width and depth of the lower opening are kept (23, 14 and 4.6 mm, averages of men). The curve of the walls follows general anatomy and is not measured.
import sys, os, json, numpy as np, igl
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh
from pyorista import fine
ID, H = 'FMA16202', float(os.environ.get('RUUTU', .45))
TAB = np.array([ # z, front of the canal, back of the canal, half width
    (934, -70, -52, 15), (922, -61.5, -48, 15), (915, -58.6, -46.2, 14), (908, -56, -44.3, 11), (900, -52.8, -41.8, 9.6), (892, -48.8, -38, 9), (884, -43.5, -33.2, 8.6), (876, -36.4, -27.4, 8.2), (868, -30.3, -23.3, 7.9),
    (860, -26.5, -20.4, 7.5), (852, -23.4, -18, 7.2), (844, -22.4, -17.2, 7.1), (836, -21.9, -16.9, 7), (830, -21.5, -16.6, 6.6), (822, -21, -16, 6.4), (800, -20, -15, 6.2)], float)[::-1]
APEX, WALL = 852., 2.6 # mm: the top of the lower opening, the thinnest front wall
def smin(a, b, k): h = np.clip(.5 + .5*(b - a)/k, 0, 1); return b*(1 - h) + a*h - k*h*(1 - h)
def dist(P, i, top):
    X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); k = np.flatnonzero(cKDTree(fine(X, F, .6)[0]).query(P, distance_upper_bound=top + .6)[0] < np.inf); d = np.full(len(P), float(top)); d[k] = np.minimum(igl.point_mesh_squared_distance(P[k], X, F)[0]**.5, top); return d
def curve(z):
    from scipy.interpolate import PchipInterpolator as I
    return [I(TAB[:, 0], TAB[:, k])(z) for k in (1, 2, 3)]
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); X, F, _ = mesh(ID); X, F = X.astype(float), F.astype(np.int64)
    lo = X.min(0) - 3; n = np.ceil((X.max(0) + 3 - lo)/H).astype(int) + 1; G = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*H for k in range(3)], indexing='ij'), -1).reshape(-1, 3); x, y, z = G.T
    near = np.flatnonzero(cKDTree(fine(X, F, .6)[0]).query(G, distance_upper_bound=4)[0] < np.inf); s = np.full(len(G), -4.); s[near] = np.minimum(igl.point_mesh_squared_distance(G[near], X, F)[0]**.5, 4)
    ins = np.zeros(len(G), bool); w = igl.fast_winding_number(X, F, G[near]); ins[near] = np.abs(w) > .5; far = np.setdiff1d(np.arange(len(G)), near); ins[far] = np.abs(igl.fast_winding_number(X, F, G[far])) > .5; s = np.where(ins, np.abs(s), -np.abs(s))
    f, b, a = curve(z); c, r = (f + b)/2, (b - f)/2
    # the old cut is filled: inside its outline and a little beyond, and the front wall gets its thickness
    p = 2.3; q = (np.abs(x/a)**p + np.abs((y - c)/r)**p)**(1/p); tube = (q - 1)*np.minimum(a, r)
    fill = np.minimum(WALL - (np.hypot(x/(a + 1.6), (y - c)/(r + WALL)) - 1)*r - WALL, np.clip(906 - z, -9, 9)); bottom = np.minimum.reduce([a + 1.6 - np.abs(x), y - (f - .5), -15.8 - y, 826 - z, z - 818]); s = np.maximum(s, np.maximum(np.minimum(fill, z - 825), bottom))
    V = s.reshape(n); lab, k = nd.label(V > 0); big = np.bincount(lab.ravel())[1:].argmax() + 1; V = np.where((lab > 0) & (lab != big), -.3, V); air, _ = nd.label(V <= 0); V = np.where((V <= 0) & (air != air[0, 0, 0]), .3, V); V = nd.gaussian_filter(V, .35/H); s = V.ravel()
    # the new canal: an oval tube, open to the back below the apex
    at = a*np.sqrt(np.clip(1 - np.clip((z - APEX + 7)/7, 0, 1)**2, 1e-3, 1)); at = at*(1 + .05*np.clip(y - c, 0, 8)/4)
    slot = np.where(z > APEX, 9., np.maximum(np.abs(x) - at, c - y)); void = smin(tube, slot, 1.); u = 822.5 - z; void = -smin(-void, -u, 3.)
    s = smin(s, void, 1.6); t = np.clip(1.5 - np.abs(np.abs(void) - 1.5)/3, 0, 1)*np.clip((900 - z)/8, 0, 1); V = s.reshape(n); t = nd.gaussian_filter(t.reshape(n), 1/H); V = nd.gaussian_filter(V, .3/H)*(1 - t) + nd.gaussian_filter(V, .9/H)*t; s = V.ravel() # softer near the canal
    for i in ('cauda', 'spinal_n_L', 'spinal_n_R'): # the roots leave the canal through round holes; inside the canal they make no grooves
        k = dist(G, i, 3.) - .5; s = smin(s, np.where((i != 'cauda') | (np.abs(x) > 4.8) | (z < 821), k, 9.), .8)
    V = nd.gaussian_filter(s.reshape(n), .3/H)
    P = G.reshape(*n, 3); Y, T = igl.marching_cubes(V.transpose(2, 1, 0).ravel(), P.transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; Y, T = np.ascontiguousarray(Y, float), np.ascontiguousarray(T, np.int64)
    if np.einsum('ij,ij->', np.cross(Y[T[:, 0]], Y[T[:, 1]]), Y[T[:, 2]]) < 0: T = T[:, ::-1]
    c = igl.connected_components(igl.adjacency_matrix(T))[1]; big = np.bincount(c); print('kappaleet', np.sort(big)[::-1][:8]); u, T = np.unique(T[c[T[:, 0]] == big.argmax()], return_inverse=True); Y, T = Y[u], np.ascontiguousarray(T.reshape(-1, 3), np.int64)
    N0 = np.array(igl.per_face_normals(Y, T, np.zeros(3))); C0 = cKDTree(Y[T].mean(1)); X0, T0 = Y, T
    R = [t for t in igl.qslim(Y, T, 14000) if getattr(t, 'ndim', 0) == 2]; Y, T = np.ascontiguousarray(R[0], float), np.ascontiguousarray(R[1], np.int64); L = igl.adjacency_list(T)
    for k in range(12): # the simplifying turns a few slivers over: their corners go to the middle of their neighbours, on the fine surface
        g = np.array(igl.per_face_normals(Y, T, np.zeros(3))); bad = (g*N0[C0.query(Y[T].mean(1))[1]]).sum(1) < 0
        if not bad.any(): break
        for u in np.unique(T[bad]): Y[u] = igl.point_mesh_squared_distance(Y[L[u]].mean(0)[None], X0, T0)[2][0]
    print('kolmioita', len(T), 'kääntyneitä', bad.sum())
    j = cKDTree(K.v(ID)).query(Y)[1]; r = K.r(ID)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, T)))*127).astype(np.int8).view(np.uint8)
    d = igl.point_mesh_squared_distance(X, Y, T)[0]**.5; o = np.abs(X[:, 0]) > 20; print('kulmia', len(Y), 'kanavan ulkopuolella vanha uudesta enintään %.2f mm' % d[o].max())
    json.dump(dict(id=ID, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(ID)[j].ravel().tolist(), F=T.ravel().tolist(), virhe=[.03, .4], t={}), open(os.path.join(out, ID + '.json'), 'w'))
