# Flattened or twisted vessels are drawn again as round tubes (issue 189): RAW=raw/ python3 tyokalut/luut/pyorista.py ulos/ id …
# The middle line comes from the old surface: it is cut into bands by the distance from one end, each band gives a point, and the girth of the band gives the radius, a little less where it is flat. The tubes are swept along the line and joined at the forks.
# Computed from the model itself, nothing is measured from people. Look at each part afterwards; joints with the next vessel are made with suonten_paat.py.
import sys, os, json, numpy as np, igl, manifold3d as m3
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra, minimum_spanning_tree
from scipy.spatial import cKDTree
from vaista import K, mesh
STEP, SIDES, LEAST, SLIM, MOST = 1.2, int(os.environ.get('KULMIA', 12)), .35, .65, float(os.environ.get('RMAX', 12)); SIZE, JOIN, THIN = float(os.environ.get('KOKO', 1)), float(os.environ.get('LIITA', 0)), float(os.environ.get('OHENE', 0)) # mm between the points of the middle line, corners of a ring, least radius, share of the girth left for a wholly flat vessel, greatest radius; KOKO makes every way thinner, LIITA joins loose stretches of the vessel that are at most so many mm apart, OHENE lets loose ends under that radius run out thin
def edges(F): return np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
def graph(X, F):
    e = edges(F); w = np.maximum(np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1), 1e-6); return coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(X),)*2).tocsr()
def fine(X, F, top): # every triangle with a long side is cut in two over its longest one; the surface stays the same
    while True:
        E = np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1); L = np.linalg.norm(X[E[..., 0]] - X[E[..., 1]], axis=2); u, k = np.unique(np.sort(E.reshape(-1, 2), 1), axis=0, return_inverse=True); k = k.reshape(-1, 3); own = k[np.arange(len(F)), L.argmax(1)]; cut = np.zeros(len(u), bool); cut[own[L.max(1) > top]] = True
        if not cut.any(): return X, F
        r = L.argmax(1); go = cut[k].any(1); cut[k[go, r[go]]] = True; new = np.full(len(u), -1); new[cut] = len(X) + np.arange(cut.sum()); X = np.vstack([X, X[u[cut]].mean(1)]); go = cut[k[np.arange(len(F)), r]]; a = np.arange(len(F))[go]; r = r[go]; A, B, C = F[a, r], F[a, (r + 1) % 3], F[a, (r + 2) % 3]; p = new[k[a, r]]
        G = [F[~go]]
        for s, t, h in ((C, A, p), (B, C, p)): # the two halves, each cut again if its other old side was cut
            q = new[np.where(s is C, k[a, (r + 2) % 3], k[a, (r + 1) % 3])]; o = q < 0; G += [np.stack([s, t, h], 1)[o], np.stack([s, q, h], 1)[~o], np.stack([q, t, h], 1)[~o]]
        F = np.vstack(G)
def line(X, F): # points, radii and links of the middle line of one piece
    g = graph(X, F); s = int(dijkstra(g, indices=0).argmax()); D = dijkstra(g, indices=s); t = D[F].mean(1); n = max(2, int(round(D.max()/STEP))); h = D.max()/n; b = np.minimum((t/h).astype(int), n - 1)
    e = np.sort(np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1).reshape(-1, 2), 1); f = np.repeat(np.arange(len(F)), 3); o = np.lexsort(e.T); e, f = e[o], f[o]; same = (e[1:] == e[:-1]).all(1); a, c = f[:-1][same], f[1:][same]; ok = b[a] == b[c]
    N, C = connected_components(coo_matrix((np.ones(ok.sum()), (a[ok], c[ok])), shape=(len(F),)*2), directed=False); T = X[F]; A = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)/2 + 1e-9; S = np.bincount(C, A, N); P = np.stack([np.bincount(C, A*T.mean(1)[:, k], N)/S for k in range(3)], 1)
    L = np.unique(np.sort(np.stack([C[a[~ok]], C[c[~ok]]], 1), 1), axis=0); m = T.mean(1) - P[C]; cov = np.zeros((N, 3, 3)); np.add.at(cov, C, (A[:, None, None]*(m[:, :, None]*m[:, None, :] + (np.einsum('nki,nkj->nij', T, T)/3 - T.mean(1)[:, :, None]*T.mean(1)[:, None, :])/4)))
    own = connected_components(coo_matrix((np.ones(len(L)), (L[:, 0], L[:, 1])), shape=(N, N)), directed=False)[1]; o = np.argsort(F.ravel(), kind='stable'); v, c = F.ravel()[o], np.repeat(C, 3)[o]; k = np.flatnonzero((v[1:] == v[:-1]) & (own[c[1:]] != own[c[:-1]])); u = {} # stretches that hang together by one corner only
    for q in k: u.setdefault(tuple(sorted((own[c[q]], own[c[q + 1]]))), (c[q], c[q + 1]))
    if u: L = np.vstack([L, np.array(list(u.values()))])
    lo = np.full(N, np.inf); hi = np.full(N, -np.inf); np.minimum.at(lo, C, D[F].min(1)); np.maximum.at(hi, C, D[F].max(1)); return P, S/(2*np.pi*np.minimum(h, np.maximum(hi - lo, .3*h))), L[L[:, 0] != L[:, 1]], cov
def ways(n, L): # the line as ways from fork to fork
    nb = [[] for _ in range(n)]
    for a, b in L: nb[a].append(b); nb[b].append(a)
    used, out = set(), []
    for s in sorted(range(n), key=lambda i: len(nb[i]) == 2):
        for k in nb[s]:
            if (s, k) in used: continue
            w = [s, k]; used |= {(s, k), (k, s)}
            while len(nb[w[-1]]) == 2 and w[-1] != s:
                q = [j for j in nb[w[-1]] if (w[-1], j) not in used]
                if not q: break
                used |= {(w[-1], q[0]), (q[0], w[-1])}; w.append(q[0])
            out.append(w)
    return out, nb
def tree(P, r, L): # small loops are opened, bumps of the old surface that are no branches are left out
    n = len(P); T = minimum_spanning_tree(coo_matrix((np.linalg.norm(P[L[:, 0]] - P[L[:, 1]], axis=1) + 1e-6, (L[:, 0], L[:, 1])), shape=(n, n))).tocoo(); M = np.stack([T.row, T.col], 1); G = coo_matrix((np.r_[T.data, T.data], (np.r_[T.row, T.col], np.r_[T.col, T.row])), shape=(n, n)).tocsr(); have = {tuple(sorted(q)) for q in M}; more = [q for q in L if tuple(sorted(q)) not in have]
    L = np.array(list(M) + [q for q in more if dijkstra(G, indices=q[0])[q[1]] > 3 + 3*min(r[q[0]], r[q[1]])]) # a wide loop is an arcade of the vessel and stays
    while True:
        W, nb = ways(n, L); deg = np.array([len(q) for q in nb]); far = [(np.linalg.norm(np.diff(P[w], axis=0), axis=1).sum()/max(2., 2.2*r[w[0] if deg[w[0]] > 1 else w[-1]]), k) for k, w in enumerate(W) if (deg[w[0]] < 2) != (deg[w[-1]] < 2)]
        if not far or min(far)[0] >= 1: return W, deg
        w = W[min(far)[1]]; off = {tuple(sorted(q)) for q in zip(w[:-1], w[1:])}; L = np.array([q for q in L if tuple(sorted(q)) not in off])
def tube(P, r):
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; u = np.cross(T[0], np.eye(3)[np.abs(T[0]).argmin()]); R = []; a = np.linspace(0, 2*np.pi, SIDES, endpoint=False)
    for p, t, q in zip(P, T, r): u = u - (u @ t)*t; u /= np.linalg.norm(u) + 1e-9; R.append(p + q*(np.cos(a)[:, None]*u + np.sin(a)[:, None]*np.cross(t, u)))
    V = np.vstack(R + [P[:1], P[-1:]]); n = len(P); i = np.arange(SIDES); j = (i + 1) % SIDES; F = [np.stack([k*SIDES + i, k*SIDES + j, (k + 1)*SIDES + j], 1) for k in range(n - 1)] + [np.stack([k*SIDES + i, (k + 1)*SIDES + j, (k + 1)*SIDES + i], 1) for k in range(n - 1)] + [np.stack([j, i, np.full(SIDES, n*SIDES)], 1), np.stack([(n - 1)*SIDES + i, (n - 1)*SIDES + j, np.full(SIDES, n*SIDES + 1)], 1)]
    return m3.Manifold(m3.Mesh(V.astype(np.float32), np.vstack(F).astype(np.uint32)))
def smooth(a, n):
    for _ in range(n): a[1:-1] = .25*a[:-2] + .5*a[1:-1] + .25*a[2:]
    return a
def join(out, mid): # loose stretches are tied to the nearest one by a short tube
    while JOIN:
        c = [k for k in m3.Manifold.batch_boolean(out, m3.OpType.Add).decompose() if k.volume() > .05]
        if len(c) < 2: return
        P = np.vstack([q[0] for q in mid]); r = np.hstack([q[1] for q in mid]); D = np.stack([cKDTree(np.array(k.to_mesh().vert_properties)[:, :3]).query(P)[0] for k in c]) ; own = np.abs(D - r).argmin(0); best = (JOIN, 0, 0)
        for a in range(len(c)):
            i, j = np.flatnonzero(own == a), np.flatnonzero(own != a)
            if not len(i) or not len(j): continue
            d, k = cKDTree(P[j]).query(P[i]); g = d - r[i] - r[j[k]]; q = g.argmin()
            if g[q] < best[0]: best = (g[q], i[q], j[k[q]])
        if best[0] >= JOIN: return
        a, b = best[1:]; n = max(3, int(np.linalg.norm(P[a] - P[b])) + 1); t = np.linspace(0, 1, n); w = min(r[a], r[b]); new = tube(P[a] + t[:, None]*(P[b] - P[a]), np.full(n, w)); out += [new, m3.Manifold.sphere(w*1.02, SIDES).translate(tuple(map(float, P[a]))), m3.Manifold.sphere(w*1.02, SIDES).translate(tuple(map(float, P[b])))]; print('  liitos %.1f mm kohdassa' % best[0], P[a].round().astype(int).tolist())
        if len(m3.Manifold.batch_boolean(out, m3.OpType.Add).decompose()) >= len(c) and best[0] < -.5: return
def part(X, F):
    out, mid = [], []; C = connected_components(graph(X, F))[1]
    for c in np.unique(C[F[:, 0]]):
        f = F[C[F[:, 0]] == c]; u, k = np.unique(f, return_inverse=True)
        if len(u) < 12: continue
        rest = cKDTree(X[C != c]) if (C != c).any() else None; x, f = X[u], k.reshape(-1, 3); P, r, L, cov = line(x, f); W, deg = tree(P, r, L); Q = P.copy(); knot = {}
        for w in W:
            if len(w) > 2: Q[w] = smooth(P[w].copy(), 6)
        at = {}
        for w in W:
            for v, h in ((w[0], w[1:9]), (w[-1], w[-9:-1])): at.setdefault(v, []).append(float(np.median(r[h])))
        top = {v: 1.05*sorted(q)[-2] for v, q in at.items() if len(q) > 1} # no way is wider at a fork than the second widest there
        for w in W:
            tip = [deg[w[0]] < 2, deg[w[-1]] < 2]; rr = r[w].copy()
            if len(w) > 2: # a flat vessel has less in it than its girth tells: the round one is between the two
                t = np.gradient(Q[w], axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; J = np.eye(3) - t[:, :, None]*t[:, None, :]; ev = np.linalg.eigvalsh(J @ cov[w] @ J); rr *= SLIM + (1 - SLIM)*np.sqrt(np.clip(ev[:, 1]/np.maximum(ev[:, 2], 1e-12), 0, 1))
            if len(w) > 2: rr[0], rr[-1] = rr[1], rr[-2]
            if len(w) > 4: rr[:2] = min(rr[0], rr[2]); rr[-2:] = min(rr[-1], rr[-3]); rr = np.array([np.median(rr[max(0, i - 3):i + 4]) for i in range(len(rr))]); rr = np.minimum(rr, [1.2*np.median(rr[max(0, i - 12):i + 13]) for i in range(len(rr))])
            n0 = 4 if len(rr) > 8 else len(rr); rr[:n0] = np.minimum(rr[:n0], top.get(w[0], 99)); rr[-n0:] = np.minimum(rr[-n0:], top.get(w[-1], 99)); rr = np.clip(rr*SIZE, LEAST, MOST); rr[:4], rr[-4:] = np.minimum(rr[:4], 1.15*np.median(rr)), np.minimum(rr[-4:], 1.15*np.median(rr)); rr = smooth(rr, 16); p = Q[w]; far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; k = ~(tip[0] & (far < 1.2*rr[0]*(1 + (rr[0] > 2))) | tip[1] & (far[-1] - far < 1.2*rr[-1]*(1 + (rr[-1] > 2)))) # the slanting end of the old surface would bend the line
            if k.sum() > 3: p, rr = p[k], rr[k]
            o = [p, rr]
            for e in (0, 1): # a free end reaches as far as the old one did
                if tip[e]: i = 0 if e == 0 else -1; d = p[i] - p[1 if e == 0 else -2]; d /= np.linalg.norm(d) + 1e-9; z = x[np.linalg.norm(x - p[i], axis=1) < 2*STEP + 3*rr[i]]; g = max(0, ((z - p[i]) @ d).max()) if len(z) else 0; o = [np.vstack([p[0] + d*g, o[0]]), np.r_[rr[0], o[1]]] if e == 0 else [np.vstack([o[0], p[-1] + d*g]), np.r_[o[1], rr[-1]]]
            keep = np.r_[True, np.linalg.norm(np.diff(o[0], axis=0), axis=1) > .15]
            if keep.sum() < 2: continue
            p, q = o[0][keep], o[1][keep].copy()
            for e in (0, 1): # an end that reaches no other vessel, and is not a trunk, runs out thin
                i = 0 if e == 0 else -1
                if tip[e] and THIN and q[i] < THIN and near.query(p[i])[0] > q[i] + 2 and (rest is None or rest.query(p[i])[0] > q[i] + 1.5): g = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[::1 if e == 0 else -1], axis=0), axis=1))][::1 if e == 0 else -1]; q = np.minimum(q, np.maximum(LEAST, q[i]*np.clip(.35 + .65*g/(8*q[i]), 0, 9)))
            M = tube(p, q); mid.append((p, q))
            if M.is_empty(): print('  tyhjä putki', len(p))
            out.append(M)
            for e, i in ((0, 0), (1, -1)):
                if not tip[e]: knot.setdefault(w[i], []).append((float(q[i]), p[i]))
        for q in knot.values(): r1 = sorted(v[0] for v in q)[-2:][0]; out.append(m3.Manifold.sphere(r1, SIDES).translate(tuple(float(v) for v in q[0][1]))) # as wide as the wider way going on
    join(out, mid); M = m3.Manifold.batch_boolean(out, m3.OpType.Add).to_mesh(); return np.array(M.vert_properties)[:, :3].astype(float), np.array(M.tri_verts).astype(np.int64)
def weights(i, Y): # how the new points follow the bones: mixed over the nearest old triangle, as the nearest old corner can be far along the vessel or on another branch
    X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); _, t, c = igl.point_mesh_squared_distance(Y, X, F); a, b, d = X[F[t, 0]], X[F[t, 1]], X[F[t, 2]]; u, v, w = b - a, d - a, c - a
    uu, uv, vv, wu, wv = [np.einsum('ij,ij->i', *k) for k in ((u, u), (u, v), (v, v), (w, u), (w, v))]; det = np.maximum(uu*vv - uv*uv, 1e-12); p = (vv*wu - uv*wv)/det; q = (uu*wv - uv*wu)/det; B = np.clip(np.stack([1 - p - q, p, q], 1), 0, 1); B /= B.sum(1, keepdims=True)
    at = cKDTree(K.v(i)).query(X)[1][F[t]]; O = K.w(i).astype(float); J = np.zeros((len(Y), 256)); r = np.arange(len(Y))
    for e in range(3):
        for k in range(4): np.add.at(J, (r, O[at[:, e], k].astype(int)), B[:, e]*O[at[:, e], 4 + k])
    top = np.argsort(-J, 1)[:, :4]; m = np.take_along_axis(J, top, 1); m = m/m.sum(1, keepdims=True)*255; z = np.floor(m); z[:, 0] += 255 - z.sum(1); return np.hstack([np.where(z > 0, top, 0), z]).astype(np.uint8)
def save(out, i, Y, G):
    X0, F0, _ = mesh(i); X0, F0 = X0.astype(float), F0.astype(np.int64); j = cKDTree(K.v(i)).query(Y)[1]; r = K.r(i)[j].copy(); light = K.r(i)[:, 6:8]; r[:, 6:8] = np.percentile(light[cKDTree(K.v(i)).query(Y, k=min(40, len(light)))[1]], 85, axis=1).astype(np.uint8) # corners inside the old pieces were dark
    r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, G)))*127).astype(np.int8).view(np.uint8)
    d = igl.point_mesh_squared_distance(X0, Y, G)[0]**.5; json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=weights(i, Y).ravel().tolist(), F=G.ravel().tolist(), virhe=[.04, .5], t={}), open(os.path.join(out, i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], '| kulmia %d, vanha pinta uudesta: 90 %% %.1f, enintään %.1f mm' % (len(Y), np.percentile(d, 90), d.max()), flush=True)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]:
        near = cKDTree(np.vstack([K.v(k) for k in K.P if k != i and K.P[k]['s'] in ('artery', 'vein')])); X, F, b = mesh(i); x, f = fine(X.astype(float), F.astype(np.int64), .8); save(out, i, *part(x, f))
