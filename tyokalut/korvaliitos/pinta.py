"""1: the way the auricle meets the head: a groove behind the top of the helix, a shallower triangular fossa and even skin in front of the ear.
Moves only old points of the skin. Run through iho.py."""
import multiprocessing, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'nena'))
from lue import *
import scipy.sparse as sp, scipy.sparse.linalg as sl, igl
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
x, f = lue('FMA7163'); J0 = K.j('FMA7163')
def sm(a, b, t): t = np.clip((t - a)/(b - a), 0, 1); return t*t*(3 - 2*t)
def normaalit(v, f):
    n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for j in range(3): np.add.at(n, f[:, j], c)
    return n/(np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
_, iv = np.unique(np.round(x, 2), axis=0, return_inverse=True); iv = iv.ravel(); W = np.stack([np.bincount(iv, x[:, j])/np.bincount(iv) for j in range(3)], 1)
KOVAT = [q for q in M if q['s'] in ('bone', 'muscle', 'digest', 'cart', 'tendon') and q['hi'][2] > 1455 and q['lo'][2] < 1575 and q['lo'][1] < -60 and q['hi'][1] > -135 and abs(np.array([q['lo'][0], q['hi'][0]])).max() > 40]
TASO, VALI, PAKSU = .8, 1.4, 2.6
def puoli(s, lam=6.):
    G = iv[f] if s > 0 else iv[f][:, ::-1]; G = G[(G[:, 0] != G[:, 1])&(G[:, 1] != G[:, 2])&(G[:, 0] != G[:, 2])]; S = W*[s, 1, 1]
    box = (S[:, 0] > 38)&(np.abs(S[:, 1] + 95) < 55)&(S[:, 2] > 1445)&(S[:, 2] < 1590); G = G[box[G].all(1)]; k = np.unique(G); mp = np.full(len(W), -1); mp[k] = range(len(k)); F = mp[G]; X0 = S[k].copy(); N0 = normaalit(X0, F); N = len(k)
    x_, y, z = X0.T
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); ek = np.sort(e, 1)@[1 << 20, 1]; uq, c = np.unique(ek, return_counts=True); rim = np.zeros(N, bool); rim[e[np.isin(ek, uq[c == 1])]] = 1; rim &= ~((x_ < 62)&(np.hypot(y + 92, z - 1515) < 14))
    # smooth head without the ear
    u = np.hypot((y + 92)/30, (z - 1514)/42); i = np.flatnonzero((u > 1.12)&(u < 1.9)&(N0[:, 0] > .3)); i = i[::max(1, len(i)//900)]; rbf = RBFInterpolator(X0[i][:, 1:], X0[i][:, 0], kernel='thin_plate_spline', smoothing=20.); head = rbf(X0[:, 1:]); g = x_ - head
    # outer side: top of the helix, the head above it. The rest belongs to the auricle
    shelf = (N0[:, 2] > .3)&(z > 1538)&(y < -81)&(y > -108)&~((N0[:, 0] > .75)&(g > 3)); shelf |= (g < 2.5)&(z > 1546)&(z < 1566)&(y < -78)&(y > -112)
    X = X0.copy(); a = sm(1524, 1535, z)*(1 - sm(1540, 1549, z))*sm(-103, -95, y)*(1 - sm(-89, -80, y))
    syv = np.interp(y, [-108, -103, -99, -96, -93, -90, -87, -85, -83], [0, 1.5, 4.5, 7., 8.5, 9.5, 10., 6., 0]); xh = np.interp(y, [-103, -99, -96, -93, -87], [77.5, 79.5, 82, 83.5, 85]) # depth of the groove, top of the helix
    X[:, 0] += np.where(shelf, 0, np.clip(xh - 1.5 - x_, 0, None)*.45*a*(g > -8)) # shallower fossa
    X[:, 2] -= np.where(shelf, syv*(1 - sm(76.5, xh, x_))*(1 - sm(1549, 1566, z)), 0); up = shelf&(g < 3); X[up, 0] = (x_ - head)[up] + rbf(X[up][:, 1:]) # the head side slides along the head
    front = (y < -101.5 - 3.5*(1 - sm(1500, 1512, z)))&(y > -125)&(z > 1474)&(z < 1552)
    low = (z < 1489.5)&(z > 1463)&(y > -125)&(y < -78)&(N0[:, 0] > -.3)&(g < 3.2)
    muoto = shelf | (np.linalg.norm(X - X0, axis=1) > .3) # shaped above, only evened
    skirt = (front | low)&~muoto; free = (skirt | muoto)&~rim&~((y > -83)&(z < 1546)); fi = np.flatnonzero(free)
    V = []; H = []; o = 0
    for q in KOVAT:
        a_, b_ = lue(q['k']); a_ = a_*[s, 1, 1]
        if a_[:, 0].max() < 40: continue
        b_ = b_ if s > 0 else b_[:, ::-1]; t = (a_[b_][:, :, 0].max(1) > 30); V.append(a_); H.append(b_[t] + o); o += len(a_)
    V = np.concatenate(V); H = np.concatenate(H).astype(np.int64); r = np.linalg.norm(V[H].mean(1) - [64, -95, 1512], axis=1) < 75; H = H[r]; near = cKDTree(V[np.unique(H)])
    inner = np.flatnonzero(~shelf&(g > 1.5)&(z > 1520)&(y < -78)&(N0[:, 2] < .5)); up = np.flatnonzero(shelf&(g > 2.5)) # the edge of the ear keeps its thickness
    for _ in range(4):
        dd, j = cKDTree(X[inner]).query(X[up]); d0 = np.minimum(cKDTree(X0[inner]).query(X0[up])[0], PAKSU); q = X[up] - X[inner[j]]; q[:, 2] = np.maximum(q[:, 2], .4*dd + .3); q[:, 0] *= .3; q /= np.linalg.norm(q, axis=1)[:, None] + 1e-9; X[up] += np.clip(d0 - dd, 0, 1.5)[:, None]*q
    X1 = X.copy(); tgt = X.copy(); perus = np.where(muoto, np.where((g < 2.5)&(X[:, 2] > 1550), TASO*.1, TASO), 0.); hold = perus.copy()
    def lap(X):
        C = igl.cotmatrix(X, F).tocsr(); C.data = np.nan_to_num(C.data); C.setdiag(0); C.data = np.clip(C.data, .05, 3); C.eliminate_zeros(); d = np.asarray(C.sum(1)).ravel(); return sp.diags(d) - C, sp.diags(1/np.maximum(d, 1e-9))
    for it in range(6):
        L, Di = lap(X if it else X0); m = np.asarray(igl.massmatrix(X, F, igl.MASSMATRIX_TYPE_BARYCENTRIC).diagonal()); Mi = sp.diags(1/np.maximum(m, np.median(m)*.3)); A = lam*(L@Mi@L) + L + sp.diags(hold); b = hold[:, None]*tgt; fx = np.flatnonzero(~free)
        q = sl.splu(A.tocsr()[fi][:, fi].tocsc()).solve(b[fi] - A.tocsr()[fi][:, fx]@X[fx]); X[fi] += .6*(q - X[fi]); n = normaalit(X, F)
        d = np.full(len(fi), 9.); c = near.query(X[fi])[0] < 12; d[c] = igl.signed_distance(X[fi[c]], V, H, sign_type=igl.SIGNED_DISTANCE_TYPE_PSEUDONORMAL)[0]; act = (d < VALI)&(d > -4)
        i = fi[act]; hold = np.where(muoto, perus, hold*.7); hold[i] = 2.; t0 = X[i] + (VALI + .1 - d[act])[:, None]*n[i]; tgt = np.where(muoto[:, None], X1, tgt); tgt[i] = t0
    A = sp.coo_matrix((np.ones(6*len(F)), (F[:, [0, 1, 2, 1, 2, 0]].ravel(), F[:, [1, 2, 0, 0, 1, 2]].ravel())), (N, N)).tocsr(); A.data[:] = 1; A = sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A
    for _ in range(30):
        t = X[F]; c = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); c /= np.linalg.norm(c, axis=1)[:, None] + 1e-12; bad = ((c*normaalit(X, F)[F].mean(1)).sum(1) < .6)&(np.linalg.norm(X - X0, axis=1)[F].max(1) > .05); i = np.unique(F[bad]); i = i[free[i]]
        if not len(i): break
        X[i] += .5*((A@X)[i] - X[i])
    print('puoli', s, 'pisteitä', N, 'vapaita', len(fi), 'esteitä', act.sum(), 'taitoksia', bad.sum(), 'siirtymä enintään', np.linalg.norm(X - X0, axis=1).max().round(2), 'pienin väli', d.min().round(2))
    out = X - X0; out[np.linalg.norm(out, axis=1) < .01] = 0; return k, out*[s, 1, 1]
if __name__ == '__main__':
    D = np.zeros_like(W)
    with multiprocessing.get_context('fork').Pool(2) as pool:
        for k, d in pool.map(puoli, (1, -1)): D[k] = d
    np.savez(TYO + 'pinta.npz', V=x + D[iv], F=f)
