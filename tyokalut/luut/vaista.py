# Soft and hollow organs give way to what presses into them: RAW=raw/ python3 tyokalut/luut/vaista.py kohdat.json ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# Nothing is cut, so walls and hollows stay whole: the place moves as one, and the move fades out over R mm. Steps are done in order, and a moved part is seen moved by the later steps.
# kohdat.json: [{"osa": regex of the names that yield (name + side), "este": regex of what stays, "mukana": regex of the parts that follow, "R": 12, "syvyys": 8 (how deep an overlap is looked for), "vali": .2, "alue": [[x, y, z], [x, y, z]], "ulos": true for thin sheets and tubes, "suunta": [x, y, z] all pushes of these go this way, "putki": mm across the tube with it, "jaykka": true for a small firm part that moves as it is, "skaalaa": [[x, y, z], [x, y, z]] instead of an obstacle: stretch what is above the first place}, ...]
import os, sys, json, re
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lapimenot'))
from luok import K, weld
import numpy as np, trimesh, igl
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector
NEW = {}; name = lambda i: K.P[i]['n'] + ' ' + K.P[i]['e']; pick = lambda rx: [i for i in K.P if rx and re.search(rx, name(i)) and len(K.v(i))]
def corners(i):
    q = os.path.join(os.environ.get('ENNEN', ''), i + '.json')
    if i not in NEW and os.environ.get('ENNEN') and os.path.exists(q):
        v = np.array(json.load(open(q))['V'], float).reshape(-1, 3)
        if len(v) == len(K.v(i)): return v
    return NEW[i] if i in NEW else K.v(i).astype(float)
def mesh(i): # welded by the places of the original, so that a move never opens a seam
    q = os.path.join(os.environ.get('ENNEN', ''), i + '.json') # ENNEN: a folder of shapes made before, the work goes on from them
    if i not in NEW and os.environ.get('ENNEN') and os.path.exists(q): o = json.load(open(q)); v = np.array(o['V']).reshape(-1, 3)
    else: v = K.v(i)
    if len(v) != len(K.v(i)): _, a, b = np.unique(v.round(3), axis=0, return_index=True, return_inverse=True); f = b.reshape(-1)[np.array(o['F']).reshape(-1, 3)]; return v[a], f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])], b.reshape(-1)
    v = K.v(i); _, a, b = np.unique(v.round(3), axis=0, return_index=True, return_inverse=True); f = b.reshape(-1)[K.f(i)]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    return corners(i)[a], f, b.reshape(-1)
TREE = {}
def tree(A, B): # the search trees of an obstacle are made once
    k = (id(A), id(B))
    if k not in TREE: a = igl.AABB(); a.init(A, B); w = igl.FastWindingNumberBVH(); w.init(A, B); TREE[k] = (a, w, A, B)
    return TREE[k]
STILL = {}
def still(i): # a part that nothing has moved yet is read once
    if i in NEW: v, f, _ = mesh(i); return v, f.astype(np.int64)
    if i not in STILL: v, f, _ = mesh(i); STILL[i] = (v, f.astype(np.int64))
    return STILL[i]
def outer(V, F): # the corners seen from outside: the wall of the hollow is not asked
    m = trimesh.Trimesh(V, F, process=False); n = np.array(igl.per_vertex_normals(V, F.astype(np.int64))); far = ~RayMeshIntersector(m).intersects_any(V + n*.05, n); r = np.random.default_rng(0).normal(size=(24, 3)); r /= np.linalg.norm(r, axis=1)[:, None]; free = np.zeros(len(V))
    R = RayMeshIntersector(m)
    for d in r: k = n@d > .1; free[k] += ~R.intersects_any(V[k] + n[k]*.05, np.tile(d, (k.sum(), 1)))
    return far | (free > 0), n
def press(V, F, n, ask, B, deep, gap): # how far inwards the last wall of the obstacles is, looked for on the near side of the organ only
    k = np.flatnonzero(ask); o, d = V[k] + n[k]*gap, -n[k]; own = RayMeshIntersector(trimesh.Trimesh(V, F, process=False)); half = np.zeros(len(k)); loc, r, _ = own.intersects_location(V[k] - n[k]*.05, d, multiple_hits=True); np.maximum.at(half, r, np.linalg.norm(loc - V[k][r], axis=1)/2)
    loc, r, f = RayMeshIntersector(B).intersects_location(o, d, multiple_hits=True); h = np.linalg.norm(loc - o[r], axis=1); out = (B.face_normals[f]*d[r]).sum(1) > 0; first = np.full(len(k), 1e9); np.minimum.at(first, r, h)
    use = out & (h < deep + gap) & ((h < half[r]) | (h <= first[r] + 1e-6)); s = np.zeros(len(k)); np.maximum.at(s, r[use], h[use]); t = np.zeros(len(V)); t[k] = s; return t
def pushed(V, O, gap, tube=0): # thin sheets and tubes: every corner inside an obstacle goes to the nearest place of its surface
    v = np.zeros((len(V), 3)); t = np.zeros(len(V))
    for A, B in O:
        k = np.flatnonzero(((V > A.min(0) - gap) & (V < A.max(0) + gap)).all(1))
        if not len(k): continue
        a, b = tree(A, B)[:2]; d, f, c = a.squared_distance(A, B, V[k]); d = np.sqrt(np.maximum(d, 0)); w = b.winding_number(V[k]) > .5; u = np.cross(A[B[f, 1]] - A[B[f, 0]], A[B[f, 2]] - A[B[f, 0]]); u /= np.maximum(np.linalg.norm(u, axis=1), 1e-9)[:, None]
        s = np.where(w, d + gap, gap - d); m = s > t[k]; q = np.where((w & (d > .05))[:, None], (c - V[k])/np.maximum(d, 1e-9)[:, None], u); v[k[m]] = q[m]*s[m][:, None]; t[k[m]] = s[m]
    q = np.flatnonzero(t > gap)
    if tube and len(q): d, j = cKDTree(V[q]).query(V, k=np.arange(1, min(60, len(q)) + 1), distance_upper_bound=tube); g = np.where(np.isfinite(d), t[q][np.where(np.isfinite(d), j, 0)], 0); a = g.argmax(1); n = np.arange(len(V)); k = g[n, a] > t; v[k] = v[q][j[n, a][k]]; t[k] = g[n, a][k] # a tube goes as a whole, the way of its deepest side
    return v, t
def along(Y, B, D, deep, gap, tube=0): # all go the same way, over the last wall of the obstacles in that direction: a tube is not torn between two sides
    D = np.array(D, float); D /= np.linalg.norm(D); t = np.zeros(len(Y)); loc, r, f = RayMeshIntersector(B).intersects_location(Y - D*gap, np.tile(D, (len(Y), 1)), multiple_hits=True); h = np.linalg.norm(loc - Y[r], axis=1); k = (B.face_normals[f]@D > 0) & (h < deep); np.maximum.at(t, r[k], h[k] + gap)
    if tube: q = np.flatnonzero(t > gap); t = t if not len(q) else np.maximum(t, (lambda d, j: np.where(np.isfinite(d), t[q][np.where(np.isfinite(d), j, 0)], 0).max(1))(*cKDTree(Y[q]).query(Y, k=np.arange(1, min(60, len(q)) + 1), distance_upper_bound=tube))) # the whole round of a tube goes as far as its deepest side, or it would be flattened
    return t[:, None]*D, t
def field(X, P, v, R): # the mean of the near pushes; it is whole at a push and fades to nothing about 2 R away
    d, j = cKDTree(P).query(X, k=np.arange(1, min(40, len(P)) + 1), distance_upper_bound=2.2*R); ok = np.isfinite(d); j = np.where(ok, j, 0); r = max(R/3, 1); near = d[:, 0]; w = np.where(ok, np.exp(-((np.where(ok, d, 0) - np.where(ok[:, :1], near[:, None], 0))/r)**2), 0); s = w.sum(1); u = (v[j]*w[..., None]).sum(1)/np.maximum(s, 1e-9)[:, None]
    return u*np.where(np.isfinite(near), np.exp(-(np.where(np.isfinite(near), near, 0)/R)**2), 0)[:, None]
def write(out):
    os.makedirs(out, exist_ok=True)
    for i, V in NEW.items():
        r = K.r(i).copy(); F = K.f(i); r[:, :6] = np.round((V - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); _, a, b = np.unique(K.v(i).round(3), axis=0, return_index=True, return_inverse=True); b = b.reshape(-1)
        A, Z = (np.array(igl.per_vertex_normals(q[a], b[F].astype(np.int64))) for q in (K.v(i).astype(float), V)); old = r[:, 8:11].copy().view(np.int8)/127.; new = old + np.nan_to_num(Z - A)[b]; new /= np.maximum(np.linalg.norm(new, axis=1), 1e-9)[:, None]; r[:, 8:11] = np.round(new*127).astype(np.int8).view(np.uint8) # the sharp edges of the shading stay
        json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=F.ravel().tolist(), F1=K.j(i).ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(os.path.join(out, i + '.json'), 'w'))
if __name__ == '__main__':
    for st in json.load(open(sys.argv[1])):
        R, deep, gap = st.get('R', 12), st.get('syvyys', 8), st.get('vali', .2); S = pick(st.get('este'))
        for i in pick(st['osa']):
            if 'skaalaa' in st: o, k = map(np.array, st['skaalaa']); X = corners(i); NEW[i] = np.where(np.array(X[:, 2:] > o[2]), o + (X - o)*k, X); print(name(i), '| skaalattu', k, flush=True); continue
            V, F, back = mesh(i); V0 = V.copy(); lo, hi = V.min(0) - 15, V.max(0) + 15; O = [still(q) for q in S if q != i]; O = [q for q in O if (q[0].min(0) < hi).all() and (q[0].max(0) > lo).all()]
            if not O: continue
            B = trimesh.util.concatenate([trimesh.Trimesh(*q, process=False) for q in O]); ask, n = outer(V, F); box = st.get('alue'); inside = lambda Y: ((Y > box[0]) & (Y < box[1])).all(1) if box else np.ones(len(Y), bool); ask &= inside(V)
            ride = [q for q in pick(st.get('mukana')) if q != i]; X = {q: corners(q) for q in ride}; first = None
            for it in range(40 if st.get('jaykka') else 14):
                n = np.array(igl.per_vertex_normals(V, F.astype(np.int64)))
                Y = V
                if st.get('ulos'): Y = np.r_[V, V[F].mean(1), (V[F] + V[np.roll(F, 1, 1)]).reshape(-1, 3)/2]; w, t = along(Y, B, st['suunta'], deep, gap, st.get('putki', 0)) if 'suunta' in st else pushed(Y, O, gap, st.get('putki', 0)); u = inside(Y); w[~u] = 0; t[~u] = 0 # long triangles are asked in the middle too
                else: t = press(V, F, n, ask, B, deep, gap); w = -n*t[:, None]
                k = t > gap*.5 if it else t > gap
                if first is None: first = t.max()
                if not k.any(): break
                stuck = stuck + 1 if it and t.max() > last - .05 else 0; last = t.max()
                if stuck > 3: break # between two obstacles, more rounds do not help
                P, v = Y[k], w[k]; V = V + (v[t[k].argmax()]*.35 if st.get('jaykka') else field(V, P, v, R)*.7)
                a, b = P.min(0) - 2.2*R, P.max(0) + 2.2*R
                for q in ride:
                    m = ((X[q] > a) & (X[q] < b)).all(1)
                    if m.any(): X[q] = X[q].copy(); X[q][m] += field(X[q][m], P, v, R)*.7
            m = np.linalg.norm(V - V0, axis=1).max()
            if m < .02: continue
            NEW[i] = V[back]; [NEW.__setitem__(q, x) for q, x in X.items() if abs(x - corners(q)).max() > .02]; print(name(i), '| oli %.1f, jäi %.1f, siirtyi enintään %.1f mm' % (first, t.max(), m), '| mukana', len(ride), flush=True)
    write(sys.argv[2])
