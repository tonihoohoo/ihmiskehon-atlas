# Ligaments, capsules and cartilages end at the surface of the bone (issue 185): what runs inside a bone is cut away just under its surface, and an end that stops short is brought to it.
# RAW=raw/ python3 tyokalut/luut/siteet.py kohdat.json ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/   (raw/ is made by pura.mjs; needs manifold3d besides laskenta/vaatimukset.txt)
# kohdat.json: {"siirra":[[ids that may move together, as a whole], ...], "uusi":{part:[[bone, bone], 'kapseli', 'levy' or 'side']}, "nosta":[[cartilage of the head, capsule, ligaments on it, ...], ...], "malja":{capsule:bone of the socket}, "paat":[[id, id of the target, [x, y, z] of the end], ...], "pois":{id:[[[x, y, z], radius of a ball that is taken away], ...]}, "jata":{id:the same, a ball in which nothing is cut}, "leikkaa":{id:[ids of the parts that stay whole], ...}, "valja":{id:[parts it stays clear of]}, "yli":{id:[bone, direction, mm, normal and offset of a plane if needed]}, "paalle":{id:[[capsules under it], upright axis true or false, mm at most]}, "pinnalle":{id:mm at most}, "siirto":{id:[[centre, radii, how far], ...]}, "syvyys":{id:[mm left in a bone, mm left in a ligament]}} (yli: cut away what hangs over the edge of the bone in that direction)
# The same cut serves muscles that run into each other (issue 186): the thicker one gives way, because a thin one would get holes or part.
# What shows on the outside stays as it was: moving the sunken places to the surface instead made thorns and holes. Computed from the model itself, nothing is measured from people.
import sys, os, json, numpy as np, igl, manifold3d as mf
from multiprocessing import get_context
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, gaussian_filter1d, distance_transform_edt, binary_closing
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from saumat import K, weld as shape, inside, places
SINK, VOXEL, CRUMB, OVER = .3, .5, .04, .9 # mm: how deep the cut end stays in the bone; the grid; pieces smaller than this share of the part are left out; how far outside the cartilage of a ball joint its capsule reaches
MADE = 'Muoto perustuu yleiseen anatomiseen tietoon, eikä sitä ole mitattu: osa on sovitettu mallin solisluun ja olkalisäkkeen väliin.'
OUT = None # shapes this run has already made stand in for the old ones
def weld(i):
    f = next((f for d in (OUT, os.environ.get('ENNEN')) if d for f in [os.path.join(d, i + '.json')] if os.path.exists(f)), None) # ENNEN: a folder of shapes made before, such as by vaista.py
    if not f: return shape(i)
    o = json.load(open(f)); return np.array(o['V']).reshape(-1, 3), np.array(o['F']).reshape(-1, 3)
def joined(i): # one shape of several parts
    Q = [shape(q) for q in (i if isinstance(i, list) else [i])]; k = np.cumsum([0] + [len(q[0]) for q in Q]); return np.concatenate([q[0] for q in Q]), np.concatenate([q[1] + n for q, n in zip(Q, k)])
def lift(P, head, capsule, L=[]): # over the head of a ball joint the capsule must lie outside the cartilage: how far out the places P move, smoothly and only as far as needed
    if not L or L[0] != head:
        def dense(i):
            X, F = joined(i); T = X[F].astype(float); return np.concatenate([T[:, 0]*(1 - p - q) + T[:, 1]*p + T[:, 2]*q for p in np.linspace(0, 1, 11) for q in np.linspace(0, 1, 11) if p + q <= 1.001])
        X = joined(head)[0].astype(float); c = np.linalg.lstsq(np.c_[2*X, np.ones(len(X))], (X*X).sum(1), rcond=None)[0][:3]; n = 6000; k = np.arange(n) + .5; z = 1 - 2*k/n; a = np.pi*(1 + 5**.5)*k; G = np.c_[np.cos(a)*np.sqrt(1 - z*z), np.sin(a)*np.sqrt(1 - z*z), z]; R = []
        for i in (head, capsule):
            D = dense(i) - c; r = np.linalg.norm(D, axis=1); o = np.zeros(n); np.maximum.at(o, cKDTree(G).query(D/r[:, None])[1], r); R.append(o)
        t = cKDTree(G); near = lambda v, w: np.array([v[j].max() for j in t.query_ball_point(G, w)]); need = np.where((R[0] > 0) & (R[1] > 0), np.clip(R[0] + (.25 if isinstance(head, list) else OVER) - R[1], 0, 6), 0); need = near(need, .09); d, j = t.query(G, k=60); w = np.exp(-(d/.06)**2); need = (need[j]*w).sum(1)/w.sum(1); L[:] = [head, c, t, need, R[0].max()]
    _, c, t, need, R = L; D = P - c; r = np.linalg.norm(D, axis=1); d, j = t.query(D/r[:, None], k=6); w = 1/(d + 1e-3); return D/r[:, None]*((need[j]*w).sum(1)/w.sum(1)*np.clip((R + 22 - r)/10, 0, 1))[:, None]
def sleeve(bones, kind): # a small joint made anew: the capsule is a thin shell around the ends of the two bones, the disc fills the gap between them and the ligament is a band over the capsule
    Q = [shape(b) for b in bones]; Q = [(V.astype(float), F.astype(np.int64)) for V, F in Q]; near = Q[0][0][cKDTree(Q[1][0]).query(Q[0][0])[0] < 9]; a, b = near.min(0) - 12, near.max(0) + 12; h = .3; n = ((b - a)/h).astype(int) + 2
    g = np.stack(np.meshgrid(*[a[c] + h*np.arange(n[c]) for c in (2, 1, 0)], indexing='ij'), -1)[..., ::-1].reshape(-1, 3); D = np.full((2, len(g)), 20.); T = [cKDTree(V[F].mean(1)) for V, F in Q]
    on = np.logical_and.reduce([np.isfinite(t.query(g, distance_upper_bound=11)[0]) for t in T]); D[:, on] = [-inside(g[on], *q)[0] for q in Q]; far = D.max(0); u = np.clip(.5 + (D[0] - D[1])/8, 0, 1); d = D[0]*(1 - u) + D[1]*u - 4*u*(1 - u) # the two bones as one, the joint line filled in
    if kind == 'kapseli': f = np.minimum(np.minimum(d + .2, .9 - d), 5.5 - far)
    if kind == 'levy': f = np.minimum(np.minimum(1.4 - abs(D[0] - D[1]), .1 - d), 3.5 - far)
    if kind == 'side': # over the crease between the bones it runs straight
        u = np.clip(.5 + (D[0] - D[1])/16, 0, 1); e = D[0]*(1 - u) + D[1]*u - 8*u*(1 - u); e = np.minimum(e, d); G = np.stack(np.gradient(gaussian_filter(e.reshape(n[2], n[1], n[0]), 2.5/h), h), -1).reshape(-1, 3)[:, ::-1]; up = G[:, 2]/np.maximum(np.linalg.norm(G, axis=1), 1e-6); f = np.minimum(np.minimum(np.minimum(e - .5 + .7*np.clip(far - 5.5, 0, 1), 1.35 - e), 7.5 - far), np.minimum((up - .35)*8, 6 - abs(g[:, 1] - near.mean(0)[1])))
    f = gaussian_filter(f.reshape(n[2], n[1], n[0]), .35/h); f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -1; X, F = igl.marching_cubes(f.ravel(), g, int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; m = solid(X, F)
    if m.volume() < 0: m = solid(X, F[:, ::-1])
    m = max(m.decompose(), key=lambda p: p.volume()).simplify(.05).to_mesh(); return np.array(m.vert_properties, float)[:, :3], np.array(m.tri_verts, np.int64)
def rim(P, capsule, bone, head, L=[]): # the upper edge of the capsule of a ball joint reaches the edge of the socket
    if not L or L[0] != capsule:
        X, B = shape(capsule)[0].astype(float), shape(bone); H = shape(head)[0].astype(float); c = np.linalg.lstsq(np.c_[2*H, np.ones(len(H))], (H*H).sum(1), rcond=None)[0][:3]; X = X + lift(X, head, capsule); d, at = inside(X, B[0].astype(float), B[1].astype(np.int64)); e = X[(d > -9) & (np.linalg.norm(X - c, axis=1) < 40)]
        ax = e.mean(0) - c; ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(ax, u); ang = lambda Y: np.arctan2((Y - c)@w, (Y - c)@u); A = ang(X); h = (X - c)@ax; S = []
        for a in np.arange(-np.pi, np.pi, np.pi/36):
            k = np.flatnonzero((abs((A - a + np.pi)%(2*np.pi) - np.pi) < np.pi/30) & (np.linalg.norm(X - c, axis=1) < 45))
            if not len(k): S.append([0, 0, 0, -99]); continue
            t = k[h[k] > h[k].max() - 2]; j = t[d[t].argmax()]; v = at[j] - X[j]; S.append([*(v*(d[j] < 0)*(d[j] > -8)), h[k].max()])
        S = np.array(S, float); L[:] = [capsule, np.stack([gaussian_filter1d(S[:, q], 1.2, mode='wrap') for q in range(4)], 1), ang, lambda Y: (Y - c)@ax, lambda Y: np.linalg.norm(Y - c, axis=1)]
    _, S, ang, high, r = L; x = (ang(P) + np.pi)/(np.pi/36); k = np.floor(x).astype(int); f = (x - k)[:, None]; s = S[k%72]*(1 - f) + S[(k + 1)%72]*f; o = np.clip(1 - (s[:, 3] - high(P))/14, 0, 1)*(r(P) < 45); return s[:, :3]*(o*o*(3 - 2*o))[:, None]
def onto(X, F, shells, axis, most, log): # a ligament on a capsule: the capsule stays whole, and the ligament rises until its outer side shows. Outwards = away from the middle of the shell, for the knee and the ankle away from its upright axis
    import trimesh; ray = lambda V, G: trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(V, G, process=False)); Y = X.copy()
    for q in shells:
        V, G = [np.asarray(a) for a in weld(q)]; V = V.astype(float); c = (V.min(0) + V.max(0))/2; e = max(1.5, np.median(np.linalg.norm(Y[F[:, 0]] - Y[F[:, 1]], axis=1))); T = trimesh.sample.sample_surface(trimesh.Trimesh(Y, F, process=False), 12000, seed=1)[0]; D = T - c
        if axis: D[:, 2] = 0
        r = np.linalg.norm(D, axis=1); u = D/r[:, None]; far = 25.; O = T + u*far; high = []
        for m in (ray(V, G), ray(Y, F)): h, k, _ = m.intersects_location(O, -u, multiple_hits=False); a = np.full(len(T), np.nan); a[k] = far - np.linalg.norm(h - O[k], axis=1); high.append(a)
        ok = np.isfinite(high[0]) & np.isfinite(high[1]) & (high[0] > -8); need = np.where(ok, np.clip(np.nan_to_num(high[0] + .35 - high[1]), 0, most), 0) # what of the shell lies outside the ligament
        if need.max() < .1: continue
        t = cKDTree(T); need = np.array([need[j].max() for j in t.query_ball_point(T, 1.5)]); d, j = t.query(Y, k=80); w = np.exp(-(d/2.5)**2) + 1e-9; n = (need[j]*w).sum(1)/w.sum(1); D = Y - c
        if axis: D[:, 2] = 0
        Y = Y + D/np.linalg.norm(D, axis=1)[:, None]*n[:, None]; log.append('nousee osan %s päälle, enintään %.1f mm' % (K.P[q]['n'], n.max()))
    return Y
def above(X, F, under, top, log): # a thin part that only grazes what lies under it rises over it first, so that the cut makes no holes. Deeper than top mm it is an end that runs into the bone, and stays
    import trimesh; m = [trimesh.Trimesh(*(np.asarray(a, t) for a, t in zip(weld(q), (float, np.int64))), process=False) for q in under]; m = [q for q in m if (q.bounds[0] < X.max(0) + 2).all() and (q.bounds[1] > X.min(0) - 2).all()]
    if not m: return X
    B = trimesh.util.concatenate(m); C = B.triangles_center; k = ((C > X.min(0) - 8) & (C < X.max(0) + 8)).all(1); C, N, A = C[k], B.face_normals[k], B.area_faces[k]; b = cKDTree(C); T = trimesh.sample.sample_surface(trimesh.Trimesh(X, F, process=False), 15000, seed=1)[0]; d, j = b.query(T, k=60); w = A[j]*np.exp(-(d/(d[:, :1] + 2.5))**2); u = (N[j]*w[..., None]).sum(1); u /= np.maximum(np.linalg.norm(u, axis=1), 1e-9)[:, None]; far = top + 2.5; O = T + u*far; high = []
    for q in (B, trimesh.Trimesh(X, F, process=False)): h, k, _ = trimesh.ray.ray_pyembree.RayMeshIntersector(q).intersects_location(O, -u, multiple_hits=False); a = np.full(len(T), -99.); a[k] = far - np.linalg.norm(h - O[k], axis=1); high.append(a)
    need = high[0] - high[1] + .75; need[(high[0] < -90) | (high[1] < -90) | (need < 0) | (need > top + .75)] = 0
    if need.max() < .1: return X
    t = cKDTree(T); need = np.array([need[j].max() for j in t.query_ball_point(T, .8)]); d, j = t.query(X, k=60); w = np.exp(-(d/1.6)**2) + 1e-9; n = (need[j]*w).sum(1)/w.sum(1); v = (u[j]*w[..., None]).sum(1); v /= np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]; log.append('nousee pinnalle, enintään %.1f mm' % n.max()); return X + v*n[:, None]
def strand(F, n, k): # the corners joined to corner k
    on = np.zeros(n, bool); on[k] = True
    while True:
        m = on[F].any(1); new = on.copy(); new[F[m]] = True
        if (new == on).all(): return np.flatnonzero(on)
        on = new
def stretch(X, F, ends, log): # an end moves the whole way, the middle of the strand stays
    for q, at in ends:
        W, G = weld(q); W = W.astype(float); k = np.linalg.norm(X - at, axis=1).argmin(); part = strand(F, len(X), k); r0 = np.linalg.norm(X[part] - X[k], axis=1); L = r0.max(); near = part[r0 < max(1, .15*L)]; d, c = inside(X[near], W, G.astype(np.int64)); j = d.argmax()
        if d[j] > 0: continue
        v = c[j] - X[near[j]]; n = np.linalg.norm(v); v *= (n + .5)/max(n, 1e-6); w = np.clip(1 - np.linalg.norm(X[part] - X[near[j]], axis=1)/max(.3*L, 4), 0, 1); w = w*w*(3 - 2*w); X[part] += v*w[:, None]; log.append('pää -> %s %.1f mm' % (K.P[q]['n'], n))
def settle(X, bones): # a part that sits mostly in a bone, such as the disc of a joint, moves as a whole to where it fits best, at most 4 mm
    B = [(q[0].astype(float), q[1].astype(np.int64)) for q in map(weld, bones)]; best = None; X = X.copy(); X0 = X.copy()
    for _ in range(25):
        D = [inside(X, *b) for b in B]; cost = sum(np.maximum(d, 0).sum() for d, _ in D); k = sum((d > SINK).mean() for d, _ in D)
        if best is None or cost < best[0]: best = cost, X.copy(), k
        v = sum(((c - X)*(d > SINK)[:, None]).mean(0) for d, c in D); X = X + v*1.5
        if np.linalg.norm((X - X0)[0]) > 4 or np.linalg.norm(v) < .02: break
    return (best[1] - X0)[0], best[2]
def solid(V, F): # a closed body of a shell; None if its edges do not close
    try: m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F.astype(np.uint32)))
    except mf.ManifoldError: return None
    return m if m.status() == mf.Error.NoError and m.num_tri() else None
def mend(V, F, log): # small holes, flaps and turned triangles; if that is not enough, the shell is made anew on a fine grid
    _, k, c = np.unique(np.sort(F, 1), axis=0, return_index=True, return_counts=True); F = F[np.sort(k[c%2 == 1])]
    for _ in range(6):
        F = igl.bfs_orient(F)[0]; have = {}
        for t, (a, b, c) in enumerate(F.tolist()): [have.setdefault(e, []).append(t) for e in ((a, b), (b, c), (c, a))]
        nxt, new, off = {}, [], set()
        for (a, b), T in have.items():
            if len(T) > 1: off.update(T)
            elif (b, a) not in have:
                if b in nxt: off.update(T)
                nxt[b] = a
        while nxt:
            a, b = nxt.popitem(); ring = [a, b]
            while ring[-1] in nxt: ring.append(nxt.pop(ring[-1]))
            if ring[-1] == ring[0]: new += [(ring[0], ring[k], ring[k+1]) for k in range(1, len(ring) - 2)]
        if not off:
            m = solid(V, np.r_[F, np.array(new, int).reshape(-1, 3)])
            if m is not None: log.append('reikiä paikattu'); return m
            break
        F = np.delete(F, list(off), 0) # triangles at an edge that more than two share: out, and the hole is closed on the next round
    a, b = V.min(0) - 1, V.max(0) + 1; h = max(.3, (np.prod(b - a)/1.5e7)**(1/3)); n = ((b - a)/h).astype(int) + 2
    if n.prod() > 2e7: return None
    g = np.stack(np.meshgrid(*[a[c] + h*np.arange(n[c]) for c in (2, 1, 0)], indexing='ij'), -1)[..., ::-1].reshape(-1, 3); near = cKDTree(V[F].mean(1)).query(g, distance_upper_bound=6)[0] < 6; d = np.full(len(g), -6.); d[near] = inside(g[near], V, F)[0]
    A, B = igl.marching_cubes(d, g, int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; m = solid(A, B)
    if m is not None: log.append('kuori tehty uudelleen'); m = m.simplify(.08)
    return m
def core(Q, lo, hi, tree, reach, sink, film, body=None): # the inside of the parts Q taken as one body, sink mm under its surface, within a box
    Q = [weld(q) for q in Q]; Q = [q for q in Q if (q[0].min(0) < hi).all() and (q[0].max(0) > lo).all()]
    if not Q: return None
    a, b = np.maximum(lo, np.min([q[0].min(0) for q in Q], 0)) - 1, np.minimum(hi, np.max([q[0].max(0) for q in Q], 0)) + 1; n = np.maximum(((b - a)/VOXEL).astype(int) + 2, 3); g = np.stack(np.meshgrid(*[a[c] + VOXEL*np.arange(n[c]) for c in (2, 1, 0)], indexing='ij'), -1)[..., ::-1].reshape(-1, 3); near = np.flatnonzero(np.isfinite(tree.query(g, distance_upper_bound=reach)[0])); d = np.full(len(g), -1.) # only the surroundings of the ligament
    if body is not None and len(near) > 3e5: # and of a long muscle only the places where it is in or beside the parts Q: looked for on a coarse grid first
        c = g[near][(np.round((g[near] - a)/VOXEL).astype(int)%4 == 0).all(1)]; e = np.full(len(c), -9.)
        for W, G in Q: e = np.maximum(e, inside(c, W.astype(float), G.astype(np.int64))[0])
        k = e > -2.6; c = c[k]; c = c[inside(c, *body)[0] > -2.6]
        if not len(c): return None
        near = near[np.isfinite(cKDTree(c).query(g[near], distance_upper_bound=3)[0])]
    for W, G in Q:
        k = near[((g[near] > W.min(0) - 1) & (g[near] < W.max(0) + 1)).all(1)]
        if len(k): d[k] = np.maximum(d[k], inside(g[k], W.astype(float), G.astype(np.int64))[0])
    if d.max() < .05: return None
    d = d.reshape(n[2], n[1], n[0])
    if film: m = np.pad(d > -.05, 3, mode='edge'); m |= binary_closing(m, iterations=1); d = np.maximum(d, VOXEL*(distance_transform_edt(m)[3:-3, 3:-3, 3:-3] - .6)) # no film is left between a bone and its cartilage
    d[0] = d[-1] = d[:, 0] = d[:, -1] = d[:, :, 0] = d[:, :, -1] = -1
    for t in (sink, sink - .04, sink - .08, sink - .13, sink - .2, sink - .27) if sink > 0 and d.max() > .8 else (.1, .07, .04) if sink > 0 else (sink, sink + .04, sink + .08, sink + .13): # a thin part has no deep inside; a level whose surface does not close is passed over
        V, F = igl.marching_cubes(d.ravel(), g, int(n[0]), int(n[1]), int(n[2]), t)[:2]; m = solid(V, F) if len(F) else None
        if m is not None: m = solid(V, F[:, ::-1]) if m.volume() < 0 else m; return m.simplify(.12)
    print('ydin ei sulkeudu', a.round(), b.round(), flush=True)
def normals(X, F):
    n = np.zeros_like(X); f = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
    for c in range(3): np.add.at(n, F[:, c], f)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def ends_follow(Y, bones): # a part made anew moves with both bones: at each end with its own bone, in between with a mix
    d = [cKDTree(K.v(b)).query(Y)[0] for b in bones]; u = np.clip(.5 + (d[0] - d[1])/6, 0, 1); q = np.round(255*u*u*(3 - 2*u)).astype(np.uint8); W = np.zeros((len(Y), 8), np.uint8); W[:, 0], W[:, 1] = K.w(bones[0])[0, 0], K.w(bones[1])[0, 0]; W[:, 4], W[:, 5] = 255 - q, q; W[q == 0, 1] = 0; k = q == 255; W[k, 0], W[k, 1], W[k, 4], W[k, 5] = W[k, 1], 0, 255, 0; return W
def part(a):
    i, move, up, new, ends, cut, out, clear, over, on, top, bumps, deep, balls, keepin = a; global OUT; OUT = out; log = []; X0, F0 = shape(i); F = F0.astype(np.int64); X = X0.astype(float)
    if new: X, F = sleeve(*new); log.append('muotoiltu uudelleen')
    if move: # parts that belong together keep their places to each other
        s, k = settle(np.concatenate([shape(j)[0] for j in move]).astype(float), sorted({q for q in cut if K.P[q]['s'] == 'bone'})); X = X + s; log.append('siirretty %.1f mm, luussa vielä %.0f %% pisteistä' % (np.linalg.norm(s), 100*k))
    for c, r, v in bumps or []: # a place that lies too far to one side: moved smoothly, all of v at c and nothing beyond the ellipsoid r
        w = np.clip(1.4*(1 - np.linalg.norm((X - c)/r, axis=1)), 0, 1); X = X + (w*w*(3 - 2*w))[:, None]*np.array(v, float)
    if up: s = lift(X, *up[:2]); X = X + s; log.append('nostettu enintään %.1f mm' % np.linalg.norm(s, axis=1).max())
    if up and up[2]: s = rim(X, up[1], up[2], up[0]); X = X + s; log.append('reuna maljaan, enintään %.1f mm' % np.linalg.norm(s, axis=1).max())
    if top:
        for _ in range(2): X = above(X, F, cut, top, log)
    if on: X = onto(X, F, *on, log)
    stretch(X, F, ends, log)
    if top and ends: X = above(X, F, cut, top, log)
    B = solid(X, F) or mend(X, F, log); whole = B is None; h, k, t = places(X, F, np.ones(len(X), bool)); box = X.min(0), X.max(0), cKDTree(X[h]*(1 - t[:, None]) + X[k]*t[:, None])
    if whole: log.append('ei sulkeudu, ei leikattu')
    elif B.volume() < 0: M = B.to_mesh(); B = solid(np.array(M.vert_properties)[:, :3], np.array(M.tri_verts)[:, ::-1])
    if not whole:
        v0 = B.volume()
        hard = [q for q in cut if K.P[q]['s'] == 'bone' or 'rusto' in K.P[q]['n']]; 
        for q in ([hard] if hard else []) + [[q] for q in cut if q not in hard]:
            c = core(q, *box, 14 if v0 > 8000 else 6, -.3 if up and i == up[1] and q is not hard or q[0] in clear else deep[0] if deep and q is hard else deep[1] if deep and K.P[q[0]]['s'] == 'lig' else SINK, q is hard and any('nivelrusto' in j for j in q), (X, F)) # a capsule stays clear of the ligaments on it
            if c is None: continue
            for o, w in keepin or []: c = c - mf.Manifold.sphere(w, 24).translate(list(map(float, o))) # a graze that would open a hole in a thin part
            v = B.volume(); B = B - c
            if v - B.volume() > .02*v0: log.append('%s -%.0f %%' % (K.P[q[0]]['n'] + (' ym.' if len(q) > 1 else ''), 100*(v - B.volume())/v0))
        if over: # flaps that hang over the edge of a bone to its other side
            c = core([over[0]], box[0] - 6, box[1] + 6, box[2], 9, SINK, False); n = np.array(over[1], float); n /= np.linalg.norm(n); v = B.volume()
            for q in np.arange(.6, over[2], .6): B = B - c.translate((n*q).tolist())
            if len(over) > 3: B = B.trim_by_plane(over[3], over[4]) # the thin ends beyond a plane
            log.append('reunan yli %.0f %%' % (100*(v - B.volume())/v0))
        for c, r in balls or []: B = B - mf.Manifold.sphere(r, 24).translate(list(map(float, c))) # a thorn that a cut has left
        P = B.decompose(); lab = np.asarray(igl.facet_components(F)[1]).ravel(); on = np.zeros(len(X), int); on[F.ravel()] = np.repeat(lab, 3); own = on[cKDTree(X).query([np.array(p.to_mesh().vert_properties)[:, :3].mean(0) for p in P])[1]]; top = {q: max(p.volume() for p, o in zip(P, own) if o == q) for q in set(own.tolist())} # each strand of a ligament is judged on its own
        keep = [p for p, o in zip(P, own.tolist()) if p.volume() > max(.3, CRUMB*top[o])]; B = mf.Manifold.batch_boolean(keep, mf.OpType.Add)
        for p in P: # a hollow around a part inside this one comes as a piece with a negative volume
            if p.volume() < -.5: M = p.to_mesh(); B = B - solid(np.array(M.vert_properties)[:, :3], np.array(M.tri_verts)[:, ::-1]); keep.append(p)
        if len(P) > len(keep): log.append('muruja pois %d' % (len(P) - len(keep)))
        tol = .08; B = B.simplify(tol)
        while B.num_tri() > max(900, 1.2*len(F)) and tol < .25: tol += .04; B = B.simplify(tol)
        M = B.to_mesh(); Y, G = np.array(M.vert_properties, float)[:, :3], np.array(M.tri_verts, np.int64); log.append('tilavuus %+.0f %%, kolmioita %d -> %d' % (100*(B.volume()/v0 - 1), len(F), len(G)))
    else: Y, G = X, F
    V, raw0, w0 = K.v(i), K.r(i), K.w(i); t = cKDTree(V if new else V + (X[np.unique(V.round(3), axis=0, return_inverse=True)[1].reshape(-1)] - X0[np.unique(V.round(3), axis=0, return_inverse=True)[1].reshape(-1)])) # the look and the bones of each corner come from the nearest old one
    _, j = t.query(Y); raw = raw0[j].copy(); raw[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[:, 8:11] = np.round(normals(Y, G)*127).astype(np.int8).view(np.uint8); W = raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo
    return i, dict(id=i, V=W.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=(ends_follow(Y, new[0]) if new else w0[j]).ravel().tolist(), F=G.ravel().tolist(), virhe=[0, .5], t={'mi': MADE} if new else {}), log
if __name__ == '__main__':
    d = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True); [os.remove(os.path.join(out, f)) for f in os.listdir(out)]; todo = {e[0] for e in d['paat']} | set(d['leikkaa']); move = {i: g for g in d['siirra'] for i in g}; up = {i: (g[0], g[1], d['malja'].get(g[1])) for g in d['nosta'] for i in g[1:]}
    with get_context('spawn').Pool(4) as p:
        while todo: # a part is cut only after the parts that cut it are ready
            now = sorted(i for i in todo if not todo & set(d['leikkaa'].get(i, []) + d.get('paalle', {}).get(i, [[]])[0])); assert now, 'osat odottavat toisiaan'
            for i, o, log in p.imap_unordered(part, [(i, move.get(i), up.get(i), d['uusi'].get(i), [e[1:] for e in d['paat'] if e[0] == i], d['leikkaa'].get(i, []), out, d.get('valja', {}).get(i, []), d.get('yli', {}).get(i), d.get('paalle', {}).get(i), d.get('pinnalle', {}).get(i), d.get('siirto', {}).get(i), d.get('syvyys', {}).get(i), d.get('pois', {}).get(i), d.get('jata', {}).get(i)) for i in now], 1): json.dump(o, open(os.path.join(out, i + '.json.osa'), 'w')); os.replace(os.path.join(out, i + '.json.osa'), os.path.join(out, i + '.json')); print(K.P[i]['n'], K.P[i]['e'], '|', '; '.join(log), flush=True)
            todo -= set(now)
