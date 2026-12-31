"""The last shaping of the muscles against testit/muoto.mjs and naapurit.mjs: python3 tayta.py <work folder> [rounds]
1. the ends above the knee go back to the old place, with the tendon; 2. a gap that is seen from outside between the muscles of the quadriceps closes from both sides, but vessels and nerves keep their room; 3. where a surface goes through itself the two sides part; folded corners are smoothed. What lies on bone stays."""
import json, os, sys
import numpy as np, numba as nb
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
W = sys.argv[1]; ROUNDS = int(sys.argv[2]) if len(sys.argv) > 2 else 4; M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(np.int64)
own = {n for g in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/tavoite.json'))['ryhmat'].values() for n in g[0]}; TUBE = {'artery', 'vein', 'nervep', 'lymf'}; WIDE, KEEP, ROOM = 14., .3, .9 # mm: the widest gap that is filled, what is left of it, and the room of a vessel
cut = lambda m: slice(m['v0'], m['v0'] + m['v']); tri = lambda m: T[m['f0']:m['f0'] + m['f']]

@nb.njit(cache=True)
def hit(a, b, c, o, d): # distance along the ray, or 1e9
    e, f = b - a, c - a; h = np.array([d[1]*f[2]-d[2]*f[1], d[2]*f[0]-d[0]*f[2], d[0]*f[1]-d[1]*f[0]]); q = (e*h).sum()
    if abs(q) < 1e-12: return 1e9
    s = o - a; u = (s*h).sum()/q
    if u < 0 or u > 1: return 1e9
    g = np.array([s[1]*e[2]-s[2]*e[1], s[2]*e[0]-s[0]*e[2], s[0]*e[1]-s[1]*e[0]]); v = (d*g).sum()/q
    return (f*g).sum()/q if v >= 0 and u + v <= 1 else 1e9
@nb.njit(cache=True)
def grid(P, S): # the triangles of each cell, as sorted lists
    lo = np.array([P[:, :, c].min() for c in range(3)]) - S; n = np.array([int((P[:, :, c].max() - lo[c])/S) + 3 for c in range(3)]); count = np.zeros(n[0]*n[1]*n[2] + 1, np.int64)
    for turn in range(2):
        if turn: at = np.cumsum(count); put = np.zeros(at[-1], np.int64); at = np.concatenate((np.zeros(1, np.int64), at))[:-1]; start = at.copy()
        for i in range(len(P)):
            a = [int((P[i, :, c].min() - lo[c])/S) for c in range(3)]; b = [int((P[i, :, c].max() - lo[c])/S) for c in range(3)]
            for x in range(a[0], b[0] + 1):
                for y in range(a[1], b[1] + 1):
                    for z in range(a[2], b[2] + 1):
                        k = (x*n[1] + y)*n[2] + z
                        if turn: put[at[k]] = i; at[k] += 1
                        else: count[k] += 1
    return lo, n, start, put
@nb.njit(cache=True)
def look(P, O, D, far, S): # the nearest face along each ray, seen from outside
    lo, n, start, put = grid(P, S); out = np.full(len(O), 1e9); who = np.full(len(O), -1)
    for i in range(len(O)):
        s, last = 0., -1
        while s < far + S:
            q = O[i] + D[i]*s; k = 0; ok = True
            for c in range(3):
                j = int((q[c] - lo[c])/S)
                if q[c] < lo[c] or j >= n[c]: ok = False
                k = k*n[c] + j
            if ok and k != last:
                last = k
                for a in put[start[k]:start[k + 1]]:
                    r = hit(P[a, 0], P[a, 1], P[a, 2], O[i], D[i])
                    if .02 < r < out[i]: out[i] = r; who[i] = a
            if out[i] < s - S: break
            s += S*.4
        if out[i] > far: out[i] = 1e9; who[i] = -1
    return out, who
@nb.njit(cache=True)
def crossing(P, t, S): # triangles of one part that go through each other
    lo, n, start, put = grid(P, S); bad = np.zeros(len(P), np.bool_); pairs = 0
    for k in range(len(start) - 1):
        L = put[start[k]:start[k + 1]]
        for i in range(len(L)):
            for j in range(i):
                a, b = L[i], L[j]
                if bad[a] and bad[b]: continue
                same = False
                for u in range(3):
                    for v in range(3): same |= t[a, u] == t[b, v]
                    if P[a, :, u].min() > P[b, :, u].max() or P[a, :, u].max() < P[b, :, u].min(): same = True
                if same: continue
                for p, q in ((a, b), (b, a)):
                    for u in range(3):
                        d = P[p, (u + 1)%3] - P[p, u]; r = hit(P[q, 0], P[q, 1], P[q, 2], P[p, u], d)
                        if 1e-6 < r < 1 - 1e-6: bad[a] = bad[b] = True; pairs += 1
    return bad, pairs
def normals(x, t): c = np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]]); return c, c/np.maximum(np.linalg.norm(c, axis=1), 1e-9)[:, None]
class Part:
    def __init__(p, m):
        p.m = m; _, p.first, one = np.unique(np.round(X0[cut(m)], 3), axis=0, return_index=True, return_inverse=True); p.one = one.reshape(-1); t = p.one[tri(m)]; p.t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; n = p.n = len(p.first); t = p.t
        e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); f = np.tile(np.arange(len(t)), 3); e.sort(1); o = np.lexsort(e.T); e, f = e[o], f[o]; q = (e[1:] == e[:-1]).all(1); p.pair = np.c_[f[1:][q], f[:-1][q]]
        A = coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; p.L = diags(1/np.maximum(A.sum(1).A1, 1)) @ A; p.x0 = X0[cut(m)][p.first]; p.free = np.clip((B.query(p.x0)[0] - 1)/2.5, 0, 1); N = normals(p.x0, t)[1]; p.was = (N[p.pair[:, 0]]*N[p.pair[:, 1]]).sum(1) < -.17
    def get(p): return X[cut(p.m)][p.first].copy()
    def set(p, x): X[cut(p.m)] = x[p.one]
    def normal(p, x, k=2):
        c, _ = normals(x, p.t); v = np.zeros((p.n, 3)); [np.add.at(v, p.t[:, i], c) for i in range(3)]
        for _ in range(k): v = .5*v + .5*(p.L @ v)
        return v/np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]
    def mend(p, x, rounds=60, most=3.5): # smooth the folded corners, part the sides that cross
        start = best = x.copy(); base = None; low = 1e9
        for r in range(rounds):
            N = normals(x, p.t)[1]; sharp = ((N[p.pair[:, 0]]*N[p.pair[:, 1]]).sum(1) < -.1) & ~p.was; cross, pairs = crossing(x[p.t], p.t, 3.); base = pairs if base is None else base
            if pairs + sharp.sum() < low: low, best = pairs + sharp.sum(), x.copy()
            if low == 0: break
            w = np.zeros(p.n); w[p.t[p.pair[sharp].reshape(-1)].reshape(-1)] = 1; c = np.zeros(p.n); c[p.t[cross].reshape(-1)] = 1; w = np.maximum(w, c); w = np.maximum(w, .5*(p.L @ w)); c = np.maximum(c, .6*(p.L @ c)); fr = np.maximum(p.free, .04)
            x = x + (p.L @ x - x)*(w*fr*.5)[:, None] + p.normal(x)*(c*fr*(.12 + .1*(r > 25)))[:, None]; d = x - start; l = np.linalg.norm(d, axis=1); x = start + d*np.minimum(1, most/np.maximum(l, 1e-9))[:, None]
        return best, base, crossing(best[p.t], p.t, 3.)[1]
vol = lambda x, t: abs(np.einsum('ij,ij->', x[t[:, 0]], np.cross(x[t[:, 1]], x[t[:, 2]])))/6e3
B = cKDTree(X0[np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in M if m['s'] == 'bone'])])
for m in M: # the ends above the knee
    if m['n'] in ('Ulompi reisilihas', 'Sisempi reisilihas', 'Keskimmäinen reisilihas', 'Nelipäisen reisilihaksen jänne', 'Suora reisilihas'): s = cut(m); X[s] += (X0[s] - X[s])*np.clip((495 - X0[s][:, 2])/45, 0, 1)[:, None]
ONLY = os.environ.get('VAIN'); mine = [Part(m) for m in M if m['s'] == 'muscle' and m['n'] in own and (not ONLY or m['n'] in ONLY.split(';'))]; size = {id(p): vol(p.get(), p.t) for p in mine}
SKIN = cKDTree(X0[cut(next(m for m in M if m['id'] == 'FMA7163'))]); QUAD = ('Suora reisilihas', 'Ulompi reisilihas', 'Sisempi reisilihas', 'Keskimmäinen reisilihas')
walls = [m for m in M if m['s'] in ('muscle', 'lig', 'bone', 'cart') and m['id'] != 'FMA7163']; OWN = {p.m['id'] for p in mine}
near = lambda q: [m for m in walls if m['id'] != q.m['id'] and (m['lo'] < q.hi + WIDE).all() and (m['hi'] > q.lo - WIDE).all()]
for r in range(ROUNDS):
    for m in walls: x = X[cut(m)]; m['lo'], m['hi'] = x.min(0), x.max(0)
    tubes = cKDTree(np.concatenate([X[cut(m)] for m in M if m['s'] in TUBE])); new = []
    for p in (p for p in mine if p.m['n'] in QUAD):
        x = p.get(); p.lo, p.hi = x.min(0), x.max(0); n = p.normal(x, 3); L = near(p); F = np.concatenate([X[cut(m)][tri(m)] for m in L]); soft = np.concatenate([np.full(m['f'], m['id'] in OWN) for m in L]); box = ((F.max(1) > p.lo - WIDE) & (F.min(1) < p.hi + WIDE)).all(1); F, soft = F[box], soft[box]
        g, who = look(F, x, n, WIDE, 6.); own_ = look(x[p.t], x + n*.05, n, WIDE, 6.)[0]; ok = (who >= 0) & (g < own_); N = normals(F.reshape(-1, 3), np.arange(3*len(F)).reshape(-1, 3))[1]; ok &= (N[who]*n).sum(1) < -.3
        push = np.where(ok, np.maximum(g - KEEP, 0)*np.where(soft[who], .5, 1), 0); w = ok.astype(float)
        a, b = push*w, w.copy()
        for _ in range(6): a, b = .5*a + .5*(p.L @ a), .5*b + .5*(p.L @ b)
        push = np.where(b > .05, a/np.maximum(b, .05)*np.minimum(1, b*1.6), 0); d, i = tubes.query(x, k=12); room = np.where((((tubes.data[i] - x[:, None])*n[:, None]).sum(2) > 0), d, 99).min(1); push = np.minimum(push, np.maximum(room - ROOM, 0)*.6)
        for _ in range(2): push = np.minimum(push, .4*push + .6*(p.L @ push) + .3)
        push *= np.clip((26 - SKIN.query(x)[0])/10, 0, 1)*np.clip((x[:, 2] - 440)/25, 0, 1)*np.clip((700 - x[:, 2])/60, 0, 1)
        new.append((p, x + n*(push*p.free*.8)[:, None], push))
    print('kierros', r, 'työntö keskimäärin %.2f mm' % np.mean(np.concatenate([q for _, _, q in new])))
    for p, x, _ in new: p.set(x)
def work(i): return mine[i].mend(mine[i].get())
if os.environ.get('VAIN_RAOT'): X.tofile(W + '/x1'); print([(p.m['n'][:8], p.m['e'], round(size[id(p)]), round(vol(p.get(), p.t))) for p in mine if p.m['n'] in QUAD]); sys.exit()
with __import__('multiprocessing').get_context('fork').Pool(4) as pool: done = pool.map(work, range(len(mine)), 1)
for p, (x, q0, q1) in zip(mine, done): p.set(x); print(p.m['n'], p.m['e'], 'läpi %d -> %d' % (q0, q1), 'koko %.1f -> %.1f' % (size[id(p)], vol(x, p.t)))
X.tofile(W + '/x1')
