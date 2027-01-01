# Melts the seams of a vessel without drawing it again (issue 182): RAW=raw/ python3 tyokalut/luut/sula.py ulos/ id …
# For thick and short trunks, whose shape suoni.py does not keep. The old surface stays as it is where it is in order; loose stretches are joined by the ways of suoni.py (hidden inside the old surface elsewhere), and rims, steps and notches are smoothed in proportion to the width of the vessel there, so that nothing gets thinner.
# TYNKA="x,y,z;…" takes away the stub whose free end is there. KATKO="x,y,z>x,y,z" cuts off what goes on past the first point towards the second, within 30 mm (or :r).
# YHDYS="x,y,z>x,y,z:r;…" joins an end to a place by hand, where it is r wide (or r0,r), POIS="x,y,z;…" leaves out the loose piece at that place, EI as in suoni.py, TIET=0 uses no ways, SILEYS .45 = smoothing as a share of the radius.
import sys, os, numpy as np, igl, manifold3d as m3
from scipy.ndimage import gaussian_filter, binary_dilation, maximum_filter1d
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from vaista import K, mesh
import pyorista as PY, suoni
E = os.environ.get; H, SMOOTH, FAR = float(E('RUUTU', .3)), float(E('SILEYS', .45)), 2.4
at = lambda s: np.array([float(v) for v in s.split(',')])
def tubes(Y, P, R, far): # signed distance to the ways: wide and narrow ones apart, as the nearest point is not always the nearest wall
    d = np.full(len(Y), np.inf)
    for a, b in ((0, 1), (1, 2), (2, 4), (4, 99)):
        m = (R > a) & (R <= b)
        if m.any(): q, r = P[m][::1 + (b > 2)], R[m][::1 + (b > 2)]; e, k = cKDTree(q).query(Y, k=min(24, len(q)), workers=-1, distance_upper_bound=r.max() + far); d = np.minimum(d, (e - np.append(r, 0)[k]).min(1))
    return d
def slope(q, step, most=.4): # the width does not jump along a way
    a = most*step*np.arange(len(q)); q = np.minimum.accumulate(q - a) + a; return np.minimum.accumulate((q + a)[::-1])[::-1] - a
def slabs(A, s, G, n=256): # gaussian_filter read at the grid points G, a slab at a time so that a long vessel fits in memory
    o = np.zeros(len(G), np.float32); m = int(4*s + 1) + 1
    for a in range(0, A.shape[2], n):
        k = (G[:, 2] >= a) & (G[:, 2] < a + n)
        if k.any(): b = max(a - m, 0); g = G[k]; lo, hi = np.maximum(g[:, :2].min(0) - m, 0), g[:, :2].max(0) + m + 1; o[k] = gaussian_filter(A[lo[0]:hi[0], lo[1]:hi[1], b:a + n + m], s)[g[:, 0] - lo[0], g[:, 1] - lo[1], g[:, 2] - b]
    return o
def cut(Y): # what KATKO leaves out
    m = np.zeros(len(Y), bool)
    for c in filter(None, E('KATKO', '').split(';')): c, r = (c.split(':') + ['30'])[:2]; a, b = map(at, c.split('>')); q = Y - a; m |= (q @ suoni.unit(b - a) > 0) & (np.linalg.norm(q, axis=1) < float(r))
    return m
def melt(i, out):
    X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); n = len(X)
    lab = connected_components(coo_matrix((np.ones(3*len(F)), (F.reshape(-1), F[:, [1, 2, 0]].reshape(-1))), (n, n)), directed=False)[1]
    for s in filter(None, E('POIS', '').split(';')): k = lab[cKDTree(X).query(at(s))[1]]; f = lab[F[:, 0]] == k; print('  pois', X[lab == k].min(0).round(), X[lab == k].max(0).round(), f.sum()); F = F[~f]; lab[lab == k] = -1
    u = np.unique(F); new = np.full(n, -1); new[u] = np.arange(len(u)); X, F, lab = X[u], new[F], lab[u]
    c = np.einsum('ij,ij->i', X[F[:, 0]] - X.mean(0), np.cross(X[F[:, 1]] - X.mean(0), X[F[:, 2]] - X.mean(0))); turn = np.bincount(lab[F[:, 0]], c)[lab[F[:, 0]]] < 0; F[turn] = F[turn][:, ::-1]; print('  kääntyi', turn.sum()) # loose pieces all the same way out, or they would cancel each other
    old = []
    raw = suoni.read(i); J = np.vstack([p for p, _ in raw]); J = np.stack([np.abs(igl.fast_winding_number(X, F, J)) > .5, np.sqrt(igl.point_mesh_squared_distance(J, X, F)[0])], 1); J = np.split(J, np.cumsum([len(p) for p, _ in raw])[:-1])
    for (p, q), j in zip(raw, J): # the width read at blunt ends and forks can be too big: the old surface is the limit
        m, w = j[:, 0] > 0, j[:, 1]
        if m.any(): a = np.arange(len(p)); q = np.minimum(q, 1.15*np.interp(a, a[m], maximum_filter1d(w[m], 5)) + .15)
        old.append((p, q))
    P0 = np.vstack([p for p, _ in old]); R0 = np.hstack([q for _, q in old]); W, note = old, []
    if E('TIET') != '0': W, note = suoni.weave([(p.copy(), q.copy()) for p, q in old]); W, more = suoni.ends(W, i); print(i, 'seuraavaan osaan', more)
    stub = [] # short stubs that TYNKA names by their free end go away with the old surface around them
    for c in filter(None, E('TYNKA', '').split(';')): w, q = min(old, key=lambda o: min(np.linalg.norm(o[0][e] - at(c)) for e in (0, -1))); stub.append(suoni.even(w, q, .25)); print('  tynkä', w[0].round(), w[-1].round())
    W = [w for w in W if not any(min(np.linalg.norm(w[0] - u[0][e], axis=1).min() for e in (0, -1)) < .3 and np.linalg.norm(np.diff(w[0], axis=0), axis=1).sum() < np.linalg.norm(np.diff(u[0], axis=0), axis=1).sum() + 3 for u in stub)]
    hand = 0; joint = [np.array(m[1], float) for m in more if len(m) == 4] if E('TIET') != '0' else []
    for s in filter(None, E('YHDYS', '').split(';')): # a joint by hand: along the vessel out of a and into b
        s, r = (s.split(':') + [''])[:2]; a, b = map(at, s.split('>')); w, q = min(old, key=lambda o: np.linalg.norm(o[0] - a, axis=1).min()); j = np.linalg.norm(w - a, axis=1).argmin(); r = [float(v) for v in r.split(',')] if r else [.97*q[j]]; r = r if len(r) > 1 else [.97*q[j]] + r; t = suoni.unit(w[min(j + 4, len(w) - 1)] - w[max(j - 4, 0)]); t = t if t @ (b - a) > 0 else -t
        m = np.vstack([a - 2*t, a, suoni.bow(a, t, b, suoni.unit(suoni.unit(b - a) + .5*t))]); W = W + [(m, r[0] + (r[-1] - r[0])*np.linspace(0, 1, len(m))**2)]; hand += 1; note.append(('käsin', a.round().tolist(), round(float(np.linalg.norm(b - a)), 1)))
    D = [(p, slope(q, .25)) for p, q in (suoni.even(p, .96*q, .25) for p, q in W)]; P = np.vstack([d[0] for d in D]); R = np.hstack([d[1] for d in D]); n = sum(len(d[0]) for d in D[:len(D) - hand]); own = np.arange(len(P)) < n; R[own & cut(P)] = .01
    for c in joint: R *= 1 + .06*np.exp(-np.linalg.norm(P - c, axis=1)**2/(2*(1.5*R)**2)) # full width where it goes on into the next part
    m = own & (np.abs(igl.fast_winding_number(X, F, P)) > .5); R[m] = np.minimum(R[m], np.sqrt(igl.point_mesh_squared_distance(P[m], X, F)[0]) + .1) # inside the old surface a way is never wider than it
    if E('TIET') == '0': R[own] = .01
    lo = np.minimum(X.min(0), (P - R[:, None]).min(0)) - 4; hi = np.maximum(X.max(0), (P + R[:, None]).max(0)) + 4; N = np.ceil((hi - lo)/H).astype(int) + 1; x, f = PY.fine(X, F, 1.); box = np.zeros((N//4 + 2), bool); z = 4*H # the blocks near a surface
    Z = np.stack(np.meshgrid(*[np.arange(n) for n in box.shape], indexing='ij'), -1).reshape(-1, 3); z0 = lo + (Z*4 + 1.5)*H; reach = FAR + z; tx = cKDTree(x); part = np.array_split(np.arange(len(Z)), len(Z)//400000 + 1); dd = np.hstack([tubes(z0[k], P, R, reach + .1) for k in part]); near = np.hstack([tx.query(z0[k], workers=-1, distance_upper_bound=reach + .1)[0] < reach for k in part]); box[tuple(Z[(np.abs(dd) < reach) | near].T)] = True; deep = np.zeros(box.shape, bool); deep[tuple(Z[dd < 0].T)] = True
    cell = np.argwhere(box); g = np.stack(np.meshgrid(*[np.arange(4)]*3, indexing='ij'), -1).reshape(-1, 3); G = (cell[:, None]*4 + g[None]).reshape(-1, 3); G = G[(G < N).all(1)]; Y = lo + G*H; print('  ruudukko', N, len(Y), flush=True)
    d = np.sqrt(igl.point_mesh_squared_distance(Y, X, F)[0]); w = igl.fast_winding_number(X, F, Y); d = np.where(np.abs(w) > .5, -d, d) # inside any piece counts as inside
    d[cut(Y)] = FAR; way = tubes(Y, P, R, FAR + .1)
    for w, q in stub: d[(tubes(Y, w, q, .6) < .6) & (way > .05)] = FAR
    d = np.minimum(d, way).clip(-FAR, FAR); r, kk = cKDTree(P0).query(Y, k=6, workers=-1); rad = R0[kk].max(1); rad = np.where(r[:, 0] > 3*rad, .4, rad)
    A = np.full(N, FAR, np.float32); inside = np.abs(igl.fast_winding_number(X, F, lo + (np.argwhere(~box)*4 + 2)*H)) > .5; I = np.argwhere(~box); I = I[inside & ~cut(lo + (I*4 + 2)*H) | deep[tuple(I.T)]]
    for c in I: A[tuple(slice(4*v, 4*v + 4) for v in c)] = -FAR
    A[tuple(G.T)] = d
    S = [0, .25, .5, 1., 1.6]; B = np.stack([A[tuple(G.T)]] + [slabs(A, s/H, G) for s in S[1:]], 1); sig = (SMOOTH*rad).clip(0, S[-1]); sig = np.where(sig < .12, 0, sig); v = np.zeros(len(Y))
    for a in range(len(S) - 1): m = (sig >= S[a]) & (sig <= S[a + 1]); t = (sig[m] - S[a])/(S[a + 1] - S[a]); v[m] = B[m, a]*(1 - t) + B[m, a + 1]*t
    v -= sig**2/(2*rad.clip(.3)); # a smoothed tube would be this much thinner
    s = .12; v = np.where(way < 1, -s*np.logaddexp(-v/s, -(way + .03)/s), v)*1. # thin branches keep their width beside a thick one
    A[tuple(G.T)] = v; free = np.ones(N, bool); free[tuple(G.T)] = False # next to the blocks left out the sign is the same as in them
    for sign in (1, -1): m = binary_dilation(free & ((A > 0) if sign > 0 else (A < 0)), np.ones((3, 3, 3))) & ~free & ((A < .01) if sign > 0 else (A > -.01)); A[m] = .05*sign; print('  reunalta', sign, m.sum())
    idx = np.full(N, -1, np.int32); idx[tuple(G.T)] = np.arange(len(G)); g8 = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]); c = G[(G < N - 1).all(1)]; GI = np.stack([idx[tuple((c + e).T)] for e in g8], 1); GI = GI[(GI >= 0).all(1)]; val = A[tuple(G.T)].astype(float); val[np.abs(val) < 1e-4] = 1e-4; GI = GI[(val[GI] < 0).any(1) & (val[GI] > 0).any(1)]
    V, T = igl.marching_cubes(val, Y, GI, 0.)[:2]; T = T.astype(np.int64); vol = np.einsum('ij,ij->i', V[T[:, 0]], np.cross(V[T[:, 1]], V[T[:, 2]])).sum(); T = T[:, ::-1] if vol < 0 else T
    e = np.sort(T[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1); ue, ce = np.unique(e, axis=0, return_counts=True); print('  avoimia särmiä', (ce != 2).sum(), V[ue[ce != 2][:3, 0]].round(1).tolist())
    M = m3.Manifold(m3.Mesh(V.astype(np.float32), T.astype(np.uint32))); parts = M.decompose(); print('  ', M.status()); parts = [p for p in parts if p.volume() > max(.5, .0004*M.volume())] or [M]; tot = [np.linalg.norm(np.diff(p, axis=0), axis=1).sum() for p, _ in W]; G2 = []; V2 = []; n = 0
    for p in parts: q = p.to_mesh(); V2.append(np.array(q.vert_properties)[:, :3].astype(float)); G2.append(np.array(q.tri_verts).astype(np.int64) + n); n += len(V2[-1])
    V, T = np.vstack(V2), np.vstack(G2); goal = int(max(1.2*len(F), float(E('TIHEYS', 6))*sum(tot))) if E('KOLMIOT') is None else int(E('KOLMIOT')); q = igl.qslim(V, T.astype(np.int32), goal); V, T = np.ascontiguousarray(q[0]), np.ascontiguousarray(q[1]).astype(np.int64)
    o = np.sqrt(igl.point_mesh_squared_distance(x, V, T)[0]); print('  liitoksia', len(note), 'palaa', len(parts), 'kolmiot', len(F), len(T), 'vanha pinta uudesta: 90 %', np.quantile(o, .9).round(2), '99 %', np.quantile(o, .99).round(2), flush=True); PY.save(out, i, V, T)
if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for i in sys.argv[2:]: melt(i, sys.argv[1])
