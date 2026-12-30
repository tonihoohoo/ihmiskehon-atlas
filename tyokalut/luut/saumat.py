# Bones that go into each other give way to each other at the joint until they only touch (issue 184).
# node tyokalut/sukuelimet/pura.mjs site /tmp/ty/raw --kaikki; python3 tyokalut/luut/saumat.py ulos.npz id:id [id:id ...]; then tyokalut/lapimenot/vie.py ulos.npz ulos/ and asenna.mjs
# The pairs of layer 1: $(cat tyokalut/luut/kerros1-parit.txt). The bones of the skull vault stay out: their seams interlock by less than 1 mm, and moving them left creases that show.
# Computed from the model itself, nothing is measured from people. Each bone takes half of the way; the move fades out with distance in FADE mm. A bone or tooth written id! stays where it is.
import sys, os, numpy as np, igl
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lapimenot')); from luok import K, weld
FADE, GAP, STEP, ROUNDS, ENOUGH = 3., .05, 1., 10, .1
def inside(P, V, F): # depth (mm, positive inside) and the nearest place of the surface
    s, _, c, _ = igl.signed_distance(P, V, F, sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[:4]; return -s, c
def spread(X, hit, move): # neighbours follow, less and less with distance; the hit places themselves move in full
    if not len(hit): return np.zeros_like(X)
    d, j = cKDTree(X[hit]).query(X, k=min(6, len(hit)), distance_upper_bound=FADE*2); d, j = d.reshape(len(X), -1), j.reshape(len(X), -1); ok = np.isfinite(d); w = np.where(ok, np.exp(-(np.where(ok, d, 0)/FADE)**2*2), 0); M = np.vstack([move, np.zeros(3)])
    s = w.sum(1); v = (M[j]*w[..., None]).sum(1)/np.maximum(s, 1e-9)[:, None]*w.max(1)[:, None]; v[hit] = move; return v
def places(X, F, near): # corners and places for each STEP mm of the long edges: (corner, corner, share)
    e = np.unique(np.sort(F[near[F].any(1)][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2), 1), axis=0); n = np.floor(np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1)/STEP).astype(int); k = np.repeat(np.arange(len(e)), n)
    t = (np.arange(len(k)) - np.repeat(np.cumsum(n) - n, n) + 1)/(n[k] + 1); w = np.flatnonzero(near); return np.r_[w, e[k, 0]], np.r_[w, e[k, 1]], np.r_[np.zeros(len(w)), t]
def largest(k, v): # the largest move asked of each corner
    o = np.argsort(-np.einsum('ij,ij->i', v, v), kind='stable'); u, i = np.unique(k[o], return_index=True); return u, v[o][i]
def solve(pairs, still=()):
    X, F, X0 = {}, {}, {}
    for i in {i for p in pairs for i in p}: v, f = weld(i); X[i], F[i], X0[i] = v.astype(float).copy(), f.astype(np.int64), v.astype(float).copy()
    for r in range(ROUNDS):
        U = {i: np.zeros_like(X[i]) for i in X}; worst = 0
        for a, b in pairs:
            for p, q in ((a, b), (b, a)):
                lo, hi = X[q].min(0) - 6, X[q].max(0) + 6; near = ((X[p] > lo) & (X[p] < hi)).all(1)
                if not near.any(): continue
                g, h, t = places(X[p], F[p], near); Y = X[p][g]*(1 - t[:, None]) + X[p][h]*t[:, None]; k = ((Y > X[q].min(0)) & (Y < X[q].max(0))).all(1); g, h, t, Y = g[k], h[k], t[k], Y[k]
                if not len(Y): continue
                d, c = inside(Y, X[q], F[q]); m = d > .02
                if not m.any(): continue
                worst = max(worst, d[m].max()); v = c[m] - Y[m]; n = np.linalg.norm(v, axis=1, keepdims=True); v = v*(.5 + GAP/np.maximum(n, .05))*.8; g, h, t = g[m], h[m], t[m, None]
                U[p] += spread(X[p], *largest(np.r_[g, h], np.r_[v*np.minimum(1, 2*(1 - t)), v*np.minimum(1, 2*t)]))
                U[q] += .5*spread(X[q], *largest(cKDTree(X[q]).query(c[m])[1], -v)) # the other bone gives way at the same places
        for i in X: X[i] += 0 if i in still else U[i]
        if r%10 == 0: print(r, round(float(worst), 2), flush=True)
        if worst < ENOUGH: break
    print('kierroksia', r + 1, 'syvin', round(float(worst), 2)); return {i: X[i] - X0[i] for i in X}, X0, F
if __name__ == '__main__':
    P = [a.replace('!', '').split(':') for a in sys.argv[2:]]; still = {i[:-1] for a in sys.argv[2:] for i in a.split(':') if i.endswith('!')}; U, X, F = solve(P, still); U = {i: u for i, u in U.items() if i not in still}; np.savez(sys.argv[1], **U)
    for i, u in U.items():
        vol = lambda V: abs(np.einsum('ij,ij->i', V[F[i][:, 0]], np.cross(V[F[i][:, 1]], V[F[i][:, 2]])).sum())/6000
        print(i, K.P[i]['n'], K.P[i]['e'], 'siirto enintään %.1f mm, tilavuus %+.1f %%' % (np.linalg.norm(u, axis=1).max(), 100*(vol(X[i] + u)/vol(X[i]) - 1)))
