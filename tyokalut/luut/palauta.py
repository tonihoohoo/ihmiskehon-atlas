# A muscle that was pinched to make room for a neighbour gets its older, smooth shape back, and gives way to its neighbours again, but softly (issue 327).
# RAW=raw/ VANHA=oldraw/ python3 tyokalut/luut/palauta.py osat.json ulos/; then node testit/ehdokas.mjs ulos/
# VANHA: the body of an older version, opened with pura.mjs; the corners and triangles of the part have to be the same there. Without it, or with "pohja": "nyt", the work starts from the shape as it is.
# osat.json: {id: {"pohja": "vanha" | "silea" (the move that made room is kept but made even, "tasaus": how even, 200) | "nyt", "jaykka": how stiff the bending is (20), "sade": mm, how far corners hold each other (7), "pida": [[lo, hi], ...] boxes that stay as they are now, "pois": [ids that are not asked], "pois_alue": {id: [[lo, hi], ...]}, "raja": {id: mm}, "irti": {id: mm} neighbours that the part also has to leave where it lies in them now, "nosto": [[centre, radius, move], ...] mm, the work starts from the shape moved softly like this (a tendon to the other side of a ligament), "ihon_mukana": mm, where the part moved more than this it follows the skin above it in the movements, "alue": [[lo, hi], ...] only here, elsewhere the shape stays as it is now}, ...}
# The move from the old shape is a field that bends as little as it can while no place lies deeper in a neighbour than it does now, or than is natural (a vessel or nerve 1.2 mm in a muscle, other parts .35 mm). Both faces of the muscle hold each other through the thickness, so that it bends as a whole and is not squeezed.
# The parts are done in order, and later ones see the earlier ones in their new shape. Computed from the model itself, nothing is measured from people. Look at the pictures afterwards.
import os, sys, json, numpy as np, igl
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lapimenot'))
from luok import K
from kirjasto import Keho
from scipy.sparse import coo_matrix, diags, identity, vstack
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
OLD = Keho(os.environ['VANHA']) if os.environ.get('VANHA') else None; NEW = {}; TUBE = ('artery', 'vein', 'nervep')
name = lambda i: K.P[i]['n'] + ' ' + K.P[i]['e']
def weld(i): V = K.v(i).astype(float); _, a, b = np.unique(V.round(3), axis=0, return_index=True, return_inverse=True); b = b.reshape(-1); t = b[K.f(i)]; return a, t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].astype(np.int64), b
def now(i): return NEW[i] if i in NEW else K.v(i).astype(float)
def same(i): # the corner of the old version for each corner now
    F, G = K.f(i), OLD.f(i)
    if F.shape != G.shape: return None
    m = np.full(len(K.v(i)), -1); m[F.ravel()] = G.ravel(); return OLD.v(i)[m].astype(float) if (m[F] == G).all() else None
class Body:
    def __init__(s, V, F): s.V, s.F = np.ascontiguousarray(V, float), np.ascontiguousarray(F, np.int64); s.t = igl.AABB(); s.t.init(s.V, s.F); s.w = igl.FastWindingNumberBVH(); s.w.init(s.V, s.F, 2); s.lo, s.hi = V.min(0), V.max(0)
    def depth(s, P): # > 0 inside, the nearest place and its triangle
        d, c, t = np.zeros(len(P)), P.copy(), np.zeros(len(P), int); k = np.flatnonzero(((P > s.lo) & (P < s.hi)).all(1))
        if len(k):
            k = k[np.asarray(s.w.winding_number(np.ascontiguousarray(P[k]))).ravel() > .5]
            if len(k): q, tr, c_ = s.t.squared_distance(s.V, s.F, np.ascontiguousarray(P[k]))[:3]; d[k] = np.sqrt(np.maximum(np.asarray(q).ravel(), 0)); c[k] = c_; t[k] = np.asarray(tr).ravel()
        return d, c, t
def dots(V, F, h): # places on a surface: (triangle, weights), about one each h mm
    T = V[F]; L = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1); n = np.clip(np.ceil(L/h), 1, 8).astype(int); A, W = [], []
    for m in np.unique(n):
        f = F[n == m]; w = np.array([[a, b, m - a - b] for a in range(m + 1) for b in range(m + 1 - a)], float)/m if m > 1 else np.array([[1/3]*3]); w = w[w.max(1) < 1] if m > 1 else w; A.append(np.repeat(f, len(w), 0)); W.append(np.tile(w, (len(f), 1)))
    return np.concatenate(A), np.concatenate(W)
def boxes(X, B): return np.any([((X > np.array(lo)) & (X < np.array(hi))).all(1) for lo, hi in B], axis=0) if B else np.zeros(len(X), bool)
def fit(i, o):
    a, F, b = weld(i); Xn = K.v(i).astype(float)[a]; U = same(i)[a] if OLD and o.get('pohja', 'vanha') != 'nyt' else Xn.copy(); n = len(U); R, STIFF = o.get('sade', 7), o.get('jaykka', 20)
    lo, hi = np.minimum(U.min(0), Xn.min(0)) - 6, np.maximum(U.max(0), Xn.max(0)) + 6; N = {}
    for q, p in K.P.items():
        if q == i or q in o.get('pois', []) or p['s'] in ('skin', 'fat', 'hair') or not len(K.f(q)) or p.get('suku'): continue
        v = now(q)
        if (v.max(0) > lo).all() and (v.min(0) < hi).all():
            k = ((v > lo) & (v < hi)).all(1)
            if cKDTree(v[k]).query(U, distance_upper_bound=12)[0].min() < 12: aa, ff, _ = weld(q); N[q] = Body(v[aa], ff)
    # who holds whom: near in both shapes, along the surface and through the thickness
    E = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); P = cKDTree(U).query_pairs(R, output_type='ndarray'); dn = np.linalg.norm(Xn[P[:, 0]] - Xn[P[:, 1]], axis=1); P = P[dn < 2*R]; w = np.exp(-(np.linalg.norm(U[P[:, 0]] - U[P[:, 1]], axis=1)/(R/2))**2)
    from scipy.sparse.csgraph import dijkstra, connected_components # slips that only run side by side do not hold each other
    le = np.linalg.norm(U[E[:, 0]] - U[E[:, 1]], axis=1) + 1e-6; G = coo_matrix((le, E.T), (n, n)).tocsr(); D_ = dijkstra(G, directed=False, limit=5*R); ok = np.isfinite(D_[P[:, 0], P[:, 1]]); P, w = P[ok], w[ok]; del D_
    P, w = np.vstack([P, E]), np.r_[w, np.full(len(E), .3)]; L = coo_matrix((w, P.T), (n, n)); L = (L + L.T).tocsr(); d = np.asarray(L.sum(1)).ravel(); Lap = identity(n) - diags(1/np.maximum(d, 1e-9))@L; A0 = STIFF*Lap.T@Lap + STIFF*.02*(diags(d) - L)/d.mean() + identity(n)*o.get('kiinni', .01)
    hold = boxes(Xn, o.get('pida', [])); 
    if 'alue' in o: hold |= ~boxes(Xn, o['alue'])
    for q, B in N.items(): # where the part is fastened to a bone it stays as it is now
        if K.P[q]['s'] in ('bone',): hold |= (np.abs(igl.signed_distance(Xn, B.V, B.F, sign_type=igl.SIGNED_DISTANCE_TYPE_UNSIGNED)[0]) < .6) & (np.linalg.norm(Xn - U, axis=1) < 2.5)
    H = diags(hold*30.); 
    if o.get('pohja') == 'silea': U = U + splu((identity(n) + o.get('tasaus', 200)*Lap.T@Lap).tocsc()).solve(Xn - U) # the old shape moved by the present move made even: room stays for the neighbours, pinches go
    for c, r, u in o.get('nosto', []): U = U + np.exp(-((Xn - c)**2).sum(1)/r**2)[:, None]*np.array(u, float)*(1 - hold)[:, None]
    base = A0 + H; goal0 = H@(Xn - U); T, W = dots(U, F, 1.8); S = vstack([identity(n), coo_matrix((W.ravel(), (np.arange(len(T)).repeat(3), T.ravel())), (len(T), n))]).tocsr(); Pn = S@Xn; Me = Body(Xn, F); ask = {}
    for q, B in N.items():
        s = K.P[q]['s']; floor = o.get('raja', {}).get(q, 1.2 if s in TUBE else .35); t, wt = dots(B.V, B.F, 1.5); O = np.r_[B.V, (B.V[t]*wt[..., None]).sum(1)]; O = O[((O > lo) & (O < hi)).all(1)]; O = O[~boxes(O, o.get('pois_alue', {}).get(q, []))]; O = O[cKDTree(np.r_[U, Xn]).query(O, distance_upper_bound=12)[0] < 12] if len(O) else O
        own = np.maximum(B.depth(Pn)[0], floor); oth = np.maximum(Me.depth(O)[0], floor) if len(O) else np.zeros(0); skip = boxes(Pn, o.get('pois_alue', {}).get(q, [])) | boxes(S@U, o.get('pois_alue', {}).get(q, [])); own[skip] = 99
        if q in o.get('irti', {}): own, oth = np.minimum(own, o['irti'][q]), np.minimum(oth, o['irti'][q])
        ask[q] = (own, O, oth)
    skin = []
    for q in K.P:
        if K.P[q]['s'] == 'skin':
            v = K.v(q).astype(float); k = ((v > lo - 5) & (v < hi + 5)).all(1)
            if k.any(): aa, ff, bb = weld(q); nn = np.nan_to_num(np.array(igl.per_vertex_normals(np.ascontiguousarray(v[aa]), ff))); kk = ((v[aa] > lo - 15) & (v[aa] < hi + 15)).all(1); skin.append((v[aa][kk], nn[kk]))
    if skin: sv, sn = (np.concatenate(z) for z in zip(*skin)); st = cKDTree(sv); under = lambda Q: (lambda j: (((sv[j] - Q)*sn[j]).sum(1), sn[j]))(st.query(Q)[1]); room = np.minimum(under(Pn)[0], o.get('iho', 1.5))
    D = np.zeros((n, 3)); mem = []; worst = {}
    for it in range(o.get('kierroksia', 14)):
        Y = U + D; Q = S@Y; me = Body(Y, F); rows, goals = [], []; worst = {}
        for q, B in N.items():
            own, O, oth = ask[q]; d1, c, _ = B.depth(Q); k = np.flatnonzero(d1 > own + .05); e = (d1 - own).max(initial=0)
            if len(k): u = (c[k] - Q[k])/np.maximum(d1[k], 1e-6)[:, None]; rows.append(S[k]); goals.append((Q[k] + u*(d1[k] - own[k] + .05)[:, None]) - S[k]@U)
            if len(O):
                d2, c, t = me.depth(O); k = np.flatnonzero(d2 > oth + .05); e = max(e, (d2 - oth).max(initial=0))
                if len(k): f = F[t[k]]; bc = np.clip(np.nan_to_num(np.array(igl.barycentric_coordinates(np.ascontiguousarray(c[k]), Y[f[:, 0]], Y[f[:, 1]], Y[f[:, 2]]))), 0, 1); M = coo_matrix((bc.ravel(), (np.arange(len(k)).repeat(3), f.ravel())), (len(k), n)).tocsr(); u = (O[k] - c[k])/np.maximum(d2[k], 1e-6)[:, None]; rows.append(M); goals.append(c[k] + u*(d2[k] - oth[k] + .05)[:, None] - M@U)
            if e > .15: worst[q] = round(e, 1)
        if skin: s, m = under(Q); k = np.flatnonzero(s < room - .05); rows += [S[k]]; goals += [Q[k] - m[k]*(room[k] - s[k])[:, None] - S[k]@U]
        mem = [(M, g, w*.7) for M, g, w in mem[-8*max(len(rows), 1):]] + [(M, g, 1.) for M, g in zip(rows, goals)]
        if not rows or not sum(len(g) for g in goals): break
        M = vstack([M for M, _, _ in mem]).tocsr(); g = np.concatenate([g for _, g, _ in mem]); w_ = np.concatenate([np.full(len(g), w) for _, g, w in mem]); D = splu((base + M.T@diags(w_)@M).tocsc()).solve(goal0 + M.T@(w_[:, None]*g))
    Y = U + D; vol = lambda Z: np.einsum('ij,ij->', Z[F[:, 0]], np.cross(Z[F[:, 1]], Z[F[:, 2]]))/6000
    print(i, name(i), '| %d kierrosta, nykyisestä enintään %.1f mm, vanhasta %.1f mm, tilavuus vanha %.1f, nyt %.1f, uusi %.1f cm3' % (it + 1, np.linalg.norm(Y - Xn, axis=1).max(), np.linalg.norm(D, axis=1).max(), vol(U), vol(Xn), vol(Y)), '| yli rajan:', ', '.join('%s %.1f' % (name(q), e) for q, e in sorted(worst.items(), key=lambda z: -z[1])[:8]), flush=True); NEW[i] = Y[b]
def follow(i, o): # bone numbers and weights, 4 + 4 bytes a corner; they change little by little from the own ones to those of the skin
    W = K.w(i).copy(); m = o.get('ihon_mukana')
    if not m: return W
    V, X = NEW[i], K.v(i).astype(float); t = np.clip(np.linalg.norm(V - X, axis=1)/m - 1, 0, 1); q = [s for s in K.P if K.P[s]['s'] == 'skin']; j = cKDTree(np.concatenate([K.v(s) for s in q])).query(V)[1]; G = np.concatenate([K.w(s) for s in q])[j]
    for c in np.flatnonzero(t > 0):
        d = {}
        for w, k in ((W[c], 1 - t[c]), (G[c], t[c])):
            for b, x in zip(w[:4], w[4:]): d[b] = d.get(b, 0) + k*float(x)/max(float(w[4:].sum()), 1)
        d = sorted(d.items(), key=lambda z: -z[1])[:4]; x = np.array([z[1] for z in d]); x = np.round(x/x.sum()*255).astype(int); x[0] += 255 - x.sum(); W[c] = [z[0] for z in d] + [0]*(4 - len(d)) + x.tolist() + [0]*(4 - len(d))
    return W
def write(out, jobs):
    os.makedirs(out, exist_ok=True)
    for i, V in NEW.items():
        r = K.r(i).copy(); a, F, b = weld(i); r[:, :6] = np.round((V - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); n = np.nan_to_num(np.array(igl.per_vertex_normals(np.ascontiguousarray(V[a]), F)))[b]; r[:, 8:11] = np.round(n*127).astype(np.int8).view(np.uint8)
        json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=follow(i, jobs[i]).ravel().tolist(), F=K.f(i).ravel().tolist(), virhe=[0, .4], t={}), open(os.path.join(out, i + '.json'), 'w'))
if __name__ == '__main__':
    if os.environ.get('ENNEN'):
        for f in os.listdir(os.environ['ENNEN']): d = json.load(open(os.path.join(os.environ['ENNEN'], f))); v = np.array(d['V'], float).reshape(-1, 3); NEW.update({d['id']: v} if len(v) == len(K.v(d['id'])) else {})
    jobs = json.load(open(sys.argv[1])); mine = set(jobs)
    for i, o in jobs.items(): fit(i, o)
    NEW = {i: v for i, v in NEW.items() if i in mine}; write(sys.argv[2], jobs)
