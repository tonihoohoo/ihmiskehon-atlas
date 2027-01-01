"""Muscles are moved off their neighbours without cutting: RAW=raw/ python3 tyokalut/lapimenot/siirra_ehjana.py pairs.json out/ [part ids]
The points of a muscle are tied to each other through its thickness, so the muscle bends as a whole and keeps its thickness and edges.
pairs.json: {"moving id": {"neighbour id": allowed depth in mm}}. All other neighbours may not get deeper than they were."""
import os, sys, json, numpy as np, igl, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from luok import K
from scipy.sparse import coo_matrix, diags, identity
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
PAIRS = json.load(open(sys.argv[1])); OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True); ONLY = sys.argv[3:]
TASO = {k: v['syvyys'] for k, v in json.load(open(os.path.join(os.environ.get('REPO', '.'), 'testit/taso/kerros.json'))).items() if isinstance(v, dict) and 'syvyys' in v}
STIFF = float(os.environ.get('JAYKKYYS', 3)); ROUNDS = int(os.environ.get('KIERROKSIA', 20)); NEW = {}
def weld(v, f):
    _, a, b = np.unique(v.round(3), axis=0, return_index=True, return_inverse=True); b = b.reshape(-1); t = b[f]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return v[a], t[ok].astype(np.int64), b
def now(i): return NEW[i] if i in NEW else K.v(i).astype(float)
TREE = {}
def depth(P, v, f, keep=True): # >0 inside, with the nearest place of the surface
    k = (id(v), id(f)); t = TREE.get(k) if keep else None
    if t is None:
        a = igl.AABB(); a.init(v, f); w = igl.FastWindingNumberBVH(); w.init(v, f, 2); t = (a, w, v, f)
        if keep: TREE[k] = t
    lo, hi = v.min(0), v.max(0); k = np.flatnonzero(((P > lo) & (P < hi)).all(1)); d = np.zeros(len(P)); c = P.copy()
    if len(k):
        m = np.asarray(t[1].winding_number(P[k]) if hasattr(t[1], 'winding_number') else igl.fast_winding_number(t[1], 2., P[k])).ravel() > .5; k = k[m]
        if len(k): q2, _, q = t[0].squared_distance(v, f, P[k])[:3]; d[k] = np.sqrt(np.maximum(np.asarray(q2).ravel(), 0)); c[k] = q
    return d, c
def samples(v, f, h=2.5): # corners and, on large triangles, places between them: (triangle, weights)
    e = np.linalg.norm(v[f] - v[np.roll(f, 1, 1)], axis=2).max(1); R = [(f[:, [0, 1, 2]], np.tile([1/3]*3, (len(f), 1)))[0:2]]; big = f[e > h]
    for w in ([.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]): R.append((big, np.tile(w, (len(big), 1))))
    return np.concatenate([r[0] for r in R]), np.concatenate([r[1] for r in R])
def fit(i, fix):
    t0 = time.time(); raw = now(i); X, F, back = weld(raw, K.f(i)); n = len(X); lo, hi = X.min(0) - 8, X.max(0) + 8
    N = {}; close = cKDTree(X)
    for q in K.P:
        if q == i or K.P[q]['s'] in ('skin', 'fat', 'hair') or not len(K.f(q)): continue
        v = now(q)
        if (v.min(0) < hi).all() and (v.max(0) > lo).all(): v, f, _ = weld(v, K.f(q)); N[q] = (v, f) if close.query(v[((v > lo) & (v < hi)).all(1)], distance_upper_bound=9)[0].min(initial=99) < 9 or cKDTree(v).query(X, distance_upper_bound=5)[0].min() < 5 else None; N = {k: x for k, x in N.items() if x}
    T, W = samples(X, F); T = np.r_[np.arange(n)[:, None].repeat(3, 1), T]; W = np.r_[np.tile([1., 0, 0], (n, 1)), W]; G = coo_matrix((W.ravel(), (np.arange(len(T)).repeat(3), T.ravel())), shape=(len(T), n)).tocsr()
    # the movement is a smooth field in space (cubic B-spline, nodes each VERKKO mm), so both faces of the muscle go together
    from itertools import product
    h = float(os.environ.get('VERKKO', 7)); org = X.min(0) - 2*h; g_ = (X - org)/h; c0 = np.floor(g_).astype(int); t_ = g_ - c0; B1 = np.stack([(1 - t_)**3/6, (3*t_**3 - 6*t_**2 + 4)/6, (-3*t_**3 + 3*t_**2 + 3*t_ + 1)/6, t_**3/6], -1)
    dim = c0.max(0) + 4; rr, cc_, vv = [], [], []
    for p, q, r in product(range(4), repeat=3): rr.append(np.arange(n)); cc_.append(np.ravel_multi_index((c0 + np.array([p - 1, q - 1, r - 1])).T, dim)); vv.append(B1[:, 0, p]*B1[:, 1, q]*B1[:, 2, r])
    use, col = np.unique(np.concatenate(cc_), return_inverse=True); Bm = coo_matrix((np.concatenate(vv), (np.concatenate(rr), col)), shape=(n, len(use))).tocsr(); nn = len(use); at = -np.ones(int(np.prod(dim)), int); at[use] = np.arange(nn); ijk = np.array(np.unravel_index(use, dim)).T
    def diff(coef): # finite differences over the used nodes
        rows_, cols_, vals_ = [], [], []; ok = np.ones(nn, bool); idx = []
        for off, val in coef: p = ijk + off; inn = ((p >= 0) & (p < dim)).all(1); q = np.full(nn, -1); q[inn] = at[np.ravel_multi_index(p[inn].T, dim)]; ok &= q >= 0; idx.append((q, val))
        k = np.flatnonzero(ok); return coo_matrix((np.concatenate([np.full(len(k), v) for _, v in idx]), (np.tile(np.arange(len(k)), len(idx)), np.concatenate([q[k] for q, _ in idx]))), shape=(len(k), nn)).tocsr()
    e = np.eye(3, dtype=int); first_ = [diff([(e[k], 1), (0*e[k], -1)]) for k in range(3)]; second = [diff([(e[k], 1), (0*e[k], -2), (-e[k], 1)]) for k in range(3)] + [diff([(e[a] + e[b], 1), (e[a], -1), (e[b], -1), (0*e[a], 1)]) for a, b in ((0, 1), (0, 2), (1, 2))]
    R = sum(D.T@D for D in second)*STIFF + sum(D.T@D for D in first_)*STIFF*float(os.environ.get('VENYMA', .3)) + identity(nn)*1e-3
    LAM = float(os.environ.get('TILAVUUS', 6)); hs = min(3., h/2); cells = np.unique(np.floor(X/hs).astype(int), axis=0, return_index=True)[1]; g2 = g_[cells]; c2 = np.floor(g2).astype(int); tt = g2 - c2 # the space neither shrinks nor grows where the muscle is
    B0 = lambda t: np.stack([(1 - t)**3/6, (3*t**3 - 6*t**2 + 4)/6, (-3*t**3 + 3*t**2 + 3*t + 1)/6, t**3/6], -1); D0 = lambda t: np.stack([-(1 - t)**2/2, (3*t**2 - 4*t)/2, (-3*t**2 + 2*t + 1)/2, t**2/2], -1); b0, d0 = B0(tt), D0(tt); Dv = [[], [], []]; ccc = []
    for p, q, r in product(range(4), repeat=3):
        ccc.append(at[np.ravel_multi_index((c2 + np.array([p - 1, q - 1, r - 1])).T, dim)])
        for k in range(3): Dv[k].append(np.prod([(d0 if k == ax else b0)[:, ax, o_] for ax, o_ in enumerate((p, q, r))], 0))
    from scipy.sparse import hstack, block_diag
    mk = lambda v: coo_matrix((np.concatenate(v), (np.tile(np.arange(len(cells)), 64), np.concatenate(ccc))), shape=(len(cells), nn)).tocsr(); GR = [mk(v) for v in Dv]
    DIV = hstack(GR).tocsr(); Q = DIV.T@DIV*LAM*STIFF
    STR = sum(g.T@g for g in GR)*STIFF*float(os.environ.get('VENYMA', .3)); R = R + STR
    P0 = G@X; lim = {}; lines = {}
    near_x = cKDTree(P0); side = {} # neighbour points for the other way round
    for q, (v, f) in N.items():
        near = ((v > lo + 7) & (v < hi - 7)).all(1); a, _ = depth(P0, v, f); tq, wq = samples(v, f); o = np.r_[v[near], (v[tq]*wq[..., None]).sum(1)]; o = o[((o > lo) & (o < hi)).all(1)]; o = o[near_x.query(o, distance_upper_bound=9)[0] < 9] if len(o) else o; o = o[np.unique(np.floor(o/1.2).astype(int), axis=0, return_index=True)[1]] if len(o) else o; side[q] = o; b = depth(o, X, F)[0] if len(o) else np.zeros(1)
        was = max(a.max(), b.max() if len(b) else 0); lines[q] = was; ok_ = TASO.get(f'{min(i, q)}|{max(i, q)}', 0); lim[q] = min(max(ok_, .65), float(os.environ.get("KATTO", 1.2))) if q in fix else max(ok_ + .1, min(was + .05, .6) if not ok_ else 0, was + .02 if was > .8 and not ok_ else 0, .35)
    # fixed: where the muscle touches bone and is not to be moved
    hold = np.full(n, 1e-4)
    for q, (v, f) in N.items():
        if K.P[q]['s'] in ('bone', 'cart') and q not in fix:
            s = np.abs(igl.signed_distance(X, v, f, sign_type=igl.SIGNED_DISTANCE_TYPE_UNSIGNED)[0]); hold[s < .8] = 1.
    SK = [weld(now(q), K.f(q))[:2] for q in K.P if K.P[q]['s'] == 'skin']; SK = [(v, np.nan_to_num(np.array(igl.per_vertex_normals(v, f)))) for v, f in SK if ((v > lo) & (v < hi)).all(1).any()]; air = float(os.environ.get('IHO', 0)) # mm to stay under the skin
    if SK: sv, sn = np.concatenate([a for a, _ in SK]), np.concatenate([b for _, b in SK]); skt = cKDTree(sv)
    def under(P): d, j = skt.query(P); return ((sv[j] - P)*sn[j]).sum(1), sn[j]
    if SK and air: was_s = np.minimum(under(P0)[0], air)
    U = np.zeros((n, 3)); goal = {}
    base = R + Bm.T@diags(hold*nn/n)@Bm; C = np.zeros((nn, 3))
    NEAR = float(os.environ.get('SADE', 40)); Z = [] # only the surroundings of the overlaps move, the rest of the muscle stays
    for q in fix:
        if q in N: v, f = N[q]; a = depth(P0, v, f)[0]; b = depth(side[q], X, F)[0] if len(side[q]) else np.zeros(0); Z += [P0[a > lim[q]], side[q][b > lim[q]] if len(side[q]) else P0[:0]]
    Z = np.concatenate(Z) if Z else P0[:0]
    if not len(Z): print(i, K.P[i]['n'], 'ei korjattavaa'); return
    keep = cKDTree(Z).query(org + ijk*h)[0] < NEAR; ki = np.flatnonzero(keep); BK = Bm[:, ki]; base = base.tocsr()[ki][:, ki]; DK = DIV.tocsc()[:, np.r_[ki, ki + nn, ki + 2*nn]].tocsr(); Q = DK.T@DK*LAM*STIFF; nk = len(ki)
    for it in range(ROUNDS):
        Y = X + U; Pn = G@Y; rows = []; push = []; worst = {}
        for q, (v, f) in N.items():
            L = lim[q]; aim = L - .05
            a, c = depth(Pn, v, f); k = np.flatnonzero(a > L); wst = a.max()
            if len(k): dirn = (c[k] - Pn[k])/np.maximum(a[k], 1e-9)[:, None]; rows.append(G[k]); push.append(dirn*(a[k] - aim)[:, None])
            o = side[q]
            if len(o):
                b, c = depth(o, Y, F, False); k = np.flatnonzero(b > L); wst = max(wst, b.max())
                if len(k):
                    _, tri, cc = igl.point_mesh_squared_distance(c[k], Y, F)[:3]; bc = igl.barycentric_coordinates(cc, Y[F[tri, 0]], Y[F[tri, 1]], Y[F[tri, 2]]); bc = np.nan_to_num(np.array(bc)); rows.append(coo_matrix((bc.ravel(), (np.arange(len(k)).repeat(3), F[tri].ravel())), shape=(len(k), n)).tocsr()); push.append((o[k] - c[k])/b[k][:, None]*(b[k] - aim)[:, None])
            worst[q] = wst
        if SK and air:
            a, m_ = under(Pn); k = np.flatnonzero(a < was_s - .1)
            if len(k): rows.append(G[k]); push.append(-m_[k]*(was_s[k] - a[k])[:, None])
        if not rows: break
        t1 = time.time()
        for S, p in zip(rows, push): # each point keeps its latest goal; the old goals stay so that nothing falls back
            g = S@U + p*1.15; goal.setdefault('S', []).append(S); goal.setdefault('g', []).append(g); goal.setdefault('w', []).append(np.ones(len(g)))
        goal['w'] = [x*.75 for x in goal['w'][:-len(rows)]] + goal['w'][-len(rows):]
        from scipy.sparse import vstack
        S = vstack(goal['S']).tocsr(); g = np.concatenate(goal['g']); w = np.concatenate(goal['w']); dens = np.asarray((abs(S).T@w)).ravel(); SB = S@BK; H = (block_diag([base + SB.T@diags(w)@SB]*3) + Q).tocsc(); C = splu(H).solve(np.asarray(SB.T@(w[:, None]*g)).T.ravel()).reshape(3, nk).T; U = BK@C
        if len(goal['S']) > 6*len(rows) + 6: goal = {k: x[-(6*len(rows) + 6):] for k, x in goal.items()}
        if os.environ.get('KELLO'): print(it, len(N), nn, n, 'ratkaisu %.2f' % (time.time() - t1), 'yht %.1f' % (time.time() - t0), flush=True)
    Y = X + U; Pn = G@Y; txt = []
    for q, (v, f) in N.items():
        e = max(depth(Pn, v, f)[0].max(), depth(side[q], Y, F, False)[0].max() if len(side[q]) else 0)
        if q in fix or e > max(lines[q], .5) + .2: txt.append('   %s %s: %.1f -> %.1f' % (K.P[q]['n'], K.P[q].get('e') or '', lines[q], e))
    if SK and air: txt.append('   iho: lähin %.1f -> %.1f mm' % (under(P0)[0].min(), under(Pn)[0].min()))
    vol = lambda x: np.einsum('ij,ij->i', x[F[:, 0]], np.cross(x[F[:, 1]], x[F[:, 2]])).sum()/6
    print('%s %s %s: %d kierrosta, siirto enint. %.1f mm, liikkui yli 0,2 mm %.0f %%, tilavuus %.1f -> %.1f cm3, %.0f s\n%s' % (i, K.P[i]['n'], K.P[i].get('e') or '', it + 1, np.linalg.norm(U, axis=1).max(), (np.linalg.norm(U, axis=1) > .2).mean()*100, vol(X)/1e3, vol(Y)/1e3, time.time() - t0, '\n'.join(txt)), flush=True)
    NEW[i] = Y[back]
def write(ids):
    for i in ids:
        V = NEW[i]
        r = K.r(i).copy(); F = K.f(i); r[:, :6] = np.round((V - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); _, a, b = np.unique(K.v(i).round(3), axis=0, return_index=True, return_inverse=True); b = b.reshape(-1)
        A, Z = (np.array(igl.per_vertex_normals(q[a], b[F].astype(np.int64))) for q in (K.v(i).astype(float), V)); old = r[:, 8:11].copy().view(np.int8)/127.; new = old + np.nan_to_num(Z - A)[b]; new /= np.maximum(np.linalg.norm(new, axis=1), 1e-9)[:, None]; r[:, 8:11] = np.round(new*127).astype(np.int8).view(np.uint8)
        json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=F.ravel().tolist(), F1=K.j(i).ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(os.path.join(OUT, i + '.json'), 'w'))
if __name__ == '__main__':
    for i in PAIRS: # a run that stopped goes on from the parts that are ready
        if os.path.exists(p := os.path.join(OUT, i + '.json')): NEW[i] = np.array(json.load(open(p))['V']).reshape(-1, 3)
    for i, fix in PAIRS.items():
        if i not in NEW and (not ONLY or i in ONLY): fit(i, fix); write([i])
