# Bones that go into each other give way to each other at the joint until they only touch, and what touched stays closed (issue 184).
# node tyokalut/sukuelimet/pura.mjs site /tmp/ty/raw --kaikki; python3 tyokalut/luut/saumat.py ulos.npz id:id [id:id ...]; then tyokalut/lapimenot/vie.py ulos.npz ulos/ and asenna.mjs
# The pairs of layer 1: $(cat tyokalut/luut/kerros1-parit.txt). The bones of the skull vault stay out: their seams interlock by less than 1 mm, and moving them left creases that show.
# Computed from the model itself, nothing is measured from people. Each bone takes half of the way; the move fades out with distance in FADE mm. A bone or tooth written id! stays where it is. id:id=1.2 is a joint with cartilage between the bones: they may stay up to 1.2 mm apart. id:id+1.2 closes a seam that is up to 1.2 mm open in the model. id@x,y,z is a thorn: that corner goes to the middle of its neighbours.
import sys, os, re, numpy as np, igl
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lapimenot')); from luok import K, weld
FADE, GAP, CLOSE, STEP, ROUNDS, EVEN, FLOOR = 3., .05, .3, 1., 40, .3, .12
def inside(P, V, F): # depth (mm, positive inside) and the nearest place of the surface
    s, _, c, _ = igl.signed_distance(P, V, F, sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[:4]; return -s, c
def spread(X, hit, move): # neighbours follow, less and less with distance; the hit places themselves move in full
    if not len(hit): return np.zeros_like(X)
    d, j = cKDTree(X[hit]).query(X, k=min(6, len(hit)), distance_upper_bound=FADE*2); d, j = d.reshape(len(X), -1), j.reshape(len(X), -1); ok = np.isfinite(d); w = np.where(ok, np.exp(-(np.where(ok, d, 0)/FADE)**2*2), 0); M = np.vstack([move, np.zeros(3)])
    s = w.sum(1); v = (M[j]*w[..., None]).sum(1)/np.maximum(s, 1e-9)[:, None]*w.max(1)[:, None]; v[hit] = move; return v
def places(X, F, near): # corners and places for each STEP mm of the long edges: (corner, corner, share)
    e = np.unique(np.sort(F[near[F].any(1)][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), 1), axis=0); n = np.floor(np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1)/STEP).astype(int); k = np.repeat(np.arange(len(e)), n)
    t = (np.arange(len(k)) - np.repeat(np.cumsum(n) - n, n) + 1)/(n[k] + 1); w = np.flatnonzero(near); return np.r_[w, e[k, 0]], np.r_[w, e[k, 1]], np.r_[np.zeros(len(w)), t]
def smooth(X, F): # X -> the middle of the neighbours, the near ones count more
    n = len(X); e = np.unique(np.sort(F[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), 1), axis=0); l = 1/np.maximum(np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1), .1)
    M = coo_matrix((np.r_[l, l], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); return diags(1/np.maximum(np.asarray(M.sum(1)).ravel(), 1e-9)) @ M
def solve(pairs, still=(), room={}, reach={}):
    X, F, X0, C = {}, {}, {}, {}
    for i in {i for p in pairs for i in p}: v, f = weld(i); X[i], F[i], X0[i] = v.astype(float).copy(), f.astype(np.int64), v.astype(float).copy()
    A = {i: smooth(X[i], F[i]) for i in X}
    ways = [w for a, b in pairs for w in ((a, b), (b, a))]
    for r in range(ROUNDS):
        S = {i: np.zeros_like(X[i]) for i in X}; N = {i: np.full(len(X[i]), 1e-9) for i in X}; worst = wide = 0
        for p, q in ways:
            lo, hi = X[q].min(0) - 6, X[q].max(0) + 6; near = ((X[p] > lo) & (X[p] < hi)).all(1)
            if not near.any(): continue
            g, h, t = C[p, q][:3] if (p, q) in C else places(X[p], F[p], near); Y = X[p][g]*(1 - t[:, None]) + X[p][h]*t[:, None]; d, c = inside(Y, X[q], F[q])
            if (p, q) not in C: k = d > -reach.get((p, q), CLOSE); C[p, q] = g, h, t, k # the places that touched in the beginning touch in the end too
            k = C[p, q][3] & ((d > 0) | (d < -room.get((p, q), 0))); m = k | (d > 0)
            if not m.any(): continue
            worst = max(worst, d[m].max()); wide = max(wide, np.percentile(-d[k], 95) if k.any() else 0)
            v = c[m] - Y[m]; n = np.linalg.norm(v, axis=1); go = np.where(d[m] > 0, d[m] + GAP, np.maximum(-d[m] - max(GAP, room.get((p, q), 0)), 0))/np.maximum(n, .02); go = np.where(n < .02, 0, go) # out of the other bone, or back to it
            v *= go[:, None]*np.where(p in still, 0, 1 if q in still else .5); w = np.where(d[m] > -GAP, 3., 1.); g, h, t = g[m], h[m], t[m]
            for e, u in ((g, 1 - t), (h, t)): z = w*u; np.add.at(S[p], e, v*z[:, None]); np.add.at(N[p], e, z)
        for i in X:
            hit = np.flatnonzero(N[i] > 1e-6)
            if len(hit): X[i] += spread(X[i], hit, S[i][hit]/N[i][hit][:, None])
            D = X[i] - X0[i]; w = max(FLOOR, EVEN*(1 - r/ROUNDS)); X[i] = X0[i] + (1 - w)*D + w*(A[i] @ D) # neighbours move alike, so that a thin plate does not crumple
        if r%10 == 0: print(r, 'syvin %.2f, auki %.2f' % (worst, wide), flush=True)
    print('kierroksia', r + 1, 'syvin %.2f, auki %.2f' % (worst, wide)); return {i: X[i] - X0[i] for i in X}, X0, F
if __name__ == '__main__':
    A = [re.fullmatch(r'(.+?)(!?):(.+?)(!?)(?:([=+])(.+))?', a).groups() for a in sys.argv[2:] if '@' not in a]; P = [(a[0], a[2]) for a in A]; still = {i for a, x, b, y, _, _ in A for i, z in ((a, x), (b, y)) if z}; limit = lambda c: {w: float(a[5]) for a in A if a[4] == c for w in ((a[0], a[2]), (a[2], a[0]))}
    U, X, F = solve(P, still, limit('='), limit('+')); U = {i: u for i, u in U.items() if i not in still}
    for a in sys.argv[2:]: # a thorn that shows through the other bone goes to the middle of its neighbours
        if '@' in a: i, p = a.split('@'); k = np.linalg.norm(X[i] - np.array(p.split(','), float), axis=1).argmin(); n = np.setdiff1d(F[i][(F[i] == k).any(1)], k); print('piikki', X[i][k].round(1), 'naapureita', len(n)); U[i][k] = (X[i] + U[i])[n].mean(0) - X[i][k]
    np.savez(sys.argv[1], **U)
    for i, u in U.items():
        vol = lambda V: abs(np.einsum('ij,ij->i', V[F[i][:, 0]], np.cross(V[F[i][:, 1]], V[F[i][:, 2]])).sum())/6000
        print(i, K.P[i]['n'], K.P[i]['e'], 'siirto enintään %.1f mm, tilavuus %+.1f %%' % (np.linalg.norm(u, axis=1).max(), 100*(vol(X[i] + u)/vol(X[i]) - 1)))
