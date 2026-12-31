"""After siirto.py: nothing lies deeper inside another part than before. python3 vaisto.py <work folder> [the file of siirto.py] [rounds] [suonet | uurre]

Where a vessel or nerve got deeper into a muscle, it is moved back towards the surface; where a muscle got deeper into a ligament
or into another muscle, the muscle gives way. The moves fade out in a few millimetres. Vessels and nerves share one movement, so they stay joined."""
import json, sys, time
MODE = sys.argv[4] if len(sys.argv) > 4 else ''; ONLY, CUT_ = MODE == 'suonet', MODE == 'uurre' # suonet: the muscles are ready, only vessels and nerves move; uurre: where one still lies in a muscle, the muscle gets a narrow groove
import numba as nb, numpy as np
from scipy.spatial import cKDTree
from concurrent.futures import ThreadPoolExecutor
W = sys.argv[1]; M = json.load(open(W + '/osat.json')); X0 = np.fromfile(W + '/x').reshape(-1, 3); X = np.fromfile(W + '/' + (sys.argv[2] if len(sys.argv) > 2 else 'x_siirto')).reshape(-1, 3).copy(); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(np.int64)
C, REACH, WIDE, ROUNDS = 3., 13., 5., int(sys.argv[3]) if len(sys.argv) > 3 else 20; TUBE = {'artery', 'vein', 'nervep', 'lymf'}; t0 = time.time()

@nb.njit(nogil=True, cache=True)
def columns(A, lo, n0, n1): # triangles by the column (x, y) they touch
    c = np.zeros(n0*n1 + 1, np.int64)
    for turn in range(2):
        if turn: s = np.cumsum(c); at = np.zeros(n0*n1 + 1, np.int64); at[1:] = s[:-1]; first = s; idx = np.zeros(s[-1], np.int64)
        for i in range(len(A)):
            a0 = int((A[i, :, 0].min() - lo[0])/C); a1 = int((A[i, :, 0].max() - lo[0])/C); b0 = int((A[i, :, 1].min() - lo[1])/C); b1 = int((A[i, :, 1].max() - lo[1])/C)
            for a in range(a0, a1 + 1):
                for b in range(b0, b1 + 1):
                    k = a*n1 + b
                    if turn: idx[at[k + 1]] = i; at[k + 1] += 1
                    else: c[k + 1] += 1
    return first, idx
@nb.njit(nogil=True)
def near(p, a, b, c): # closest point of a triangle
    ab = b - a; ac = c - a; ap = p - a; d1 = (ab*ap).sum(); d2 = (ac*ap).sum()
    if d1 <= 0 and d2 <= 0: return a.copy()
    bp = p - b; d3 = (ab*bp).sum(); d4 = (ac*bp).sum()
    if d3 >= 0 and d4 <= d3: return b.copy()
    vc = d1*d4 - d3*d2
    if vc <= 0 and d1 >= 0 and d3 <= 0 and d1 != d3: return a + d1/(d1 - d3)*ab
    cp = p - c; d5 = (ab*cp).sum(); d6 = (ac*cp).sum()
    if d6 >= 0 and d5 <= d6: return c.copy()
    vb = d5*d2 - d1*d6
    if vb <= 0 and d2 >= 0 and d6 <= 0 and d2 != d6: return a + d2/(d2 - d6)*ac
    va = d3*d6 - d5*d4
    if va <= 0 and d4 - d3 >= 0 and d5 - d6 >= 0 and (d4 - d3) + (d5 - d6) > 0: return b + (d4 - d3)/((d4 - d3) + (d5 - d6))*(c - b)
    s = va + vb + vc
    return a.copy() if s == 0 else a + ab*(vb/s) + ac*(vc/s)
@nb.njit(nogil=True)
def across(p, A, lo): # at a small hole a ray from the side decides
    y = p[1] + 2.1e-4; z = p[2] + 1.7e-4; up = 0; total = 0
    for i in range(len(A)):
        t = A[i]
        if min(t[0, 1], t[1, 1], t[2, 1]) > y or max(t[0, 1], t[1, 1], t[2, 1]) < y or min(t[0, 2], t[1, 2], t[2, 2]) > z or max(t[0, 2], t[1, 2], t[2, 2]) < z: continue
        ax = t[1, 1]-t[0, 1]; ay = t[1, 2]-t[0, 2]; bx = t[2, 1]-t[0, 1]; by = t[2, 2]-t[0, 2]; D = ax*by - ay*bx
        if D == 0: continue
        u = ((y-t[0, 1])*by - (z-t[0, 2])*bx)/D; v = (ax*(z-t[0, 2]) - ay*(y-t[0, 1]))/D
        if u < 0 or v < 0 or u + v > 1: continue
        s = 1 if D > 0 else -1; total += s
        if t[0, 0] + u*(t[1, 0]-t[0, 0]) + v*(t[2, 0]-t[0, 0]) > p[0]: up += s
    return up != 0
@nb.njit(nogil=True, cache=True)
def depth(P, A, lo, n0, n1, first, idx): # how deep in the closed surface (0 outside), and the closest place of the surface
    d = np.zeros(len(P)); Q = P.copy(); F = np.zeros(len(P), np.int64)
    for i in range(len(P)):
        p = P[i]; x = p[0] + 1.3e-4; y = p[1] + 2.1e-4; a = int((x - lo[0])/C); b = int((y - lo[1])/C)
        if x < lo[0] or y < lo[1] or a >= n0 or b >= n1: continue
        up = 0; total = 0
        for q in range(first[a*n1 + b], first[a*n1 + b + 1]):
            t = A[idx[q]]; ax = t[1, 0]-t[0, 0]; ay = t[1, 1]-t[0, 1]; bx = t[2, 0]-t[0, 0]; by = t[2, 1]-t[0, 1]; D = ax*by - ay*bx
            if D == 0: continue
            u = ((x-t[0, 0])*by - (y-t[0, 1])*bx)/D; v = (ax*(y-t[0, 1]) - ay*(x-t[0, 0]))/D
            if u < 0 or v < 0 or u + v > 1: continue
            s = 1 if D > 0 else -1; total += s
            if t[0, 2] + u*(t[1, 2]-t[0, 2]) + v*(t[2, 2]-t[0, 2]) > p[2]: up += s
        if up == 0 or (total != 0 and not across(p, A, lo)): continue
        best = REACH**2
        for r in range(int(REACH/C) + 2):
            if r > 1 and ((r - 1)*C)**2 > best: break
            for a1 in range(max(0, a - r), min(n0 - 1, a + r) + 1):
                for b1 in range(max(0, b - r), min(n1 - 1, b + r) + 1):
                    if max(abs(a1 - a), abs(b1 - b)) != r: continue
                    for q in range(first[a1*n1 + b1], first[a1*n1 + b1 + 1]):
                        t = A[idx[q]]
                        if min(t[0, 2], t[1, 2], t[2, 2]) - p[2] > REACH or p[2] - max(t[0, 2], t[1, 2], t[2, 2]) > REACH: continue
                        g = near(p, t[0], t[1], t[2]); e = ((g - p)**2).sum()
                        if e < best: best = e; Q[i] = g; F[i] = idx[q]
        d[i] = np.sqrt(best)
    return d, Q, F

@nb.njit(nogil=True, cache=True)
def pick(q, w, lo, hi, j, moved, tube): # points of other parts inside a box, where something has moved
    o = np.zeros(len(q), np.bool_)
    for i in range(len(q)):
        k = w[i]; o[i] = q[i, 0] > lo[0] and q[i, 0] < hi[0] and q[i, 1] > lo[1] and q[i, 1] < hi[1] and k != j and (moved[k] or moved[j]) and not (tube[k] and tube[j])
    return np.where(o)[0]
cut = lambda m: slice(m['v0'], m['v0'] + m['v'])
AIMS = {n for g in json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat'].values() for n in g[0]}
for m in M: # a muscle that has no aim of its own stays where it is, and the others give way to it
    if m['s'] == 'muscle' and m['n'] not in AIMS: m['liikkuu'] = 0; X[cut(m)] = X0[cut(m)]
    if m['s'] == 'lig': m['liikkuu'] = 0; X[cut(m)] = X[cut(m)] if MODE else X0[cut(m)] # the iliotibial tract and the tendon of the quadriceps hold the muscles in; peite.py lays them on the muscles later
for m in M:
    t = T[m['f0']:m['f0'] + m['f']]; m['t'] = t; x = X0[cut(m)]; _, one, inv = np.unique(np.round(x, 3), axis=0, return_index=True, return_inverse=True); e = np.sort(inv.reshape(-1)[np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])], 1); e = e[e[:, 0] != e[:, 1]]; e, twice = np.unique(e, axis=0, return_counts=True); m['open'] = (twice == 1).mean() > .01; e = one[e]
    L = np.linalg.norm(x[e[:, 0]] - x[e[:, 1]], axis=1); S = [(one, one, np.zeros(len(one)))]; step = 1.5 if m['s'] in TUBE else 3.
    for k in range(1, int(L.max()/step) + 1):
        for j in range(1, k + 1): g = e[(L/step).astype(int) == k]; S.append((g[:, 0], g[:, 1], np.full(len(g), j/(k + 1))))
    a, b, w = (np.concatenate(q) for q in zip(*S)); key = np.unique(np.floor((x[a]*(1 - w[:, None]) + x[b]*w[:, None])/(1. if m['s'] in TUBE else 2.)).astype(int), axis=0, return_index=True)[1]; m['p'] = (a[key], b[key], w[key, None]); m['moved'] = (m['liikkuu'] or m['s'] == 'lig') and np.abs(X[cut(m)] - X0[cut(m)]).max() > .005
# a vessel or nerve keeps its thickness: it moves with the mean of what is within a few millimetres of it, and does not stretch with the muscle around it
TOP = 1010. # mm: above the hip no vessel or nerve moves
tubes = [m for m in M if m['s'] in TUBE and m['moved']]; K = np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in tubes]); K = K[(np.linalg.norm((X - X0)[K], axis=1) > .005) & (X0[K, 2] < TOP)]; _, TC = np.unique(np.floor(X0[K]/2).astype(int), axis=0, return_inverse=True); TC = TC.reshape(-1); TN = np.bincount(TC); GT = cKDTree(np.stack([np.bincount(TC, X0[K, i])/TN for i in range(3)], 1)); GD, GAT = GT.query(X0[K], k=48, distance_upper_bound=14.)
def stiffen(X, wide): U = np.stack([np.bincount(TC, (X - X0)[K, i])/TN for i in range(3)], 1); w = np.where(np.isfinite(GD), np.exp(-np.minimum(GD, 99)**2/(2*wide**2)), 0); w /= w.sum(1)[:, None]; X[K] = X0[K] + np.einsum('ij,ijk->ik', w, np.concatenate([U, np.zeros((1, 3))])[GAT])
for turn in range(0 if CUT_ else 8 if ONLY else 1): stiffen(X, 5.) # suonet: about 14 mm, so that a large vessel does not bend sharply
if ONLY: WIDE = 10.
# next to the midline, in the fold of the groin, the skin folds over itself in a movement, and what lies under it comes through after a move of a millimetre or two: there everything stays, and the move grows from nothing over 14 mm outwards
ramp = lambda q: np.clip(q, 0, 1)**2*(3 - 2*np.clip(q, 0, 1)); STILL = ramp(np.maximum.reduce([(np.abs(X0[:, 0]) - 22)/14, (690 - X0[:, 2])/18]))[:, None]
STILL *= ramp((TOP - X0[:, 2:])/50); soft = np.zeros(len(X0), bool)
for m in M: soft[cut(m)] = m['s'] in TUBE | {'muscle'} and m['liikkuu']
STILL *= ramp(np.maximum.reduce([(np.abs(X0[:, 0]) - 45)/15, (770 - X0[:, 2])/15, (-110 - X0[:, 1])/10]))[:, None] # nor inside the pelvis
for m in M:
    if m['s'] == 'muscle': STILL[cut(m)] = 1 # a muscle does not stop there: it would get a shelf. The rules of the skin and of the fold hold it
STILL[~soft] = 1
for m in M:
    if m['s'] in TUBE and m['n'].startswith(('Siittimen', 'Häpy', 'Kives')): STILL[cut(m)] = 0 # these belong to organs that stay
X = X0 + (X - X0)*STILL
spots = lambda X, m: X[cut(m)][m['p'][0]]*(1 - m['p'][2]) + X[cut(m)][m['p'][1]]*m['p'][2]
def solid(X, m): A = X[cut(m)][m['t']]; lo = A.min((0, 1)) - .01; n = ((A.max((0, 1)) - lo)/C).astype(int) + 1; return A, lo, n[0], n[1], *columns(A, lo, n[0], n[1])
box = lambda X, m: (X[cut(m)].min(0), X[cut(m)].max(0)); KIND = {'muscle', 'lig', 'cart', 'bone', 'uro', 'digest'} | TUBE; PARTS = [m for m in M if m['s'] in KIND]; LO, HI = (np.stack(q) for q in zip(*[box(X, m) for m in PARTS]))
own = np.repeat(np.arange(len(PARTS)), [len(m['p'][0]) for m in PARTS]); group = np.array([m['s'] in TUBE for m in PARTS]); moved = np.array([m['moved'] for m in PARTS]); name = ['putket' if m['s'] in TUBE else m['id'] for m in PARTS]
if MODE:
    for m in PARTS: m['liikkuu'] = m['liikkuu'] and (m['s'] in TUBE if ONLY else m['s'] == 'muscle')
host = [j for j, m in enumerate(PARTS) if not m['open'] and m['s'] not in TUBE]
def leaders(P, strength, r, V=None): # strongest first: which point leads each one within r mm (with V only those that would go another way; -1: goes along)
    o = np.argsort(-strength, kind='stable'); lead = np.full(len(P), -1); tree = cKDTree(P); done = np.zeros(len(P), bool)
    for i in o:
        if done[i]: continue
        done[i] = True; near = np.array(tree.query_ball_point(P[i], r)); near = near[~done[near]]
        if V is not None: near = near[(V[near]*V[i]).sum(1) < .5*np.linalg.norm(V[near], axis=1)*np.linalg.norm(V[i])]
        lead[near] = i; done[near] = True
    return lead
def every(X): P = np.concatenate([spots(X, m) for m in PARTS]); o = np.argsort(P[:, 2]); return P[o], own[o], o
def look(X, P, who, id, j): # the points of all neighbours that are inside part j
    m = PARTS[j]; lo, hi = box(X, m); a, b = np.searchsorted(P[:, 2], [lo[2], hi[2]]); q = P[a:b]; w = who[a:b]; g = id[a:b]; k = pick(q, w, lo, hi, j, moved, group)
    if not len(k): return q[k], w[k], np.zeros(0), q[k], k, k
    d, Q, F = depth(q[k], *solid(X, m)); return q[k], w[k], d, Q, F, g[k]
P, who, id = every(X0); home = {}; place = np.argsort(id); limit = np.zeros((len(PARTS), len(PARTS)), np.float32)
POOL = ThreadPoolExecutor(4); big = lambda J: sorted(J, key=lambda j: -PARTS[j]['f'])
def all_of(X, P, who, id, J): return zip(big(J), POOL.map(lambda j: look(X, P, who, id, j), big(J)))
for j, (_, w, d, Q, F, g) in all_of(X0, P, who, id, host): # home: the place of the surface that was nearest to each inner point at first, so that all of a vessel goes back the same way
    np.maximum.at(limit[j], w, d); k = np.where(d > .3)[0]; k = k[np.argsort(g[k])]
    for i in np.unique(w[k]):
        if PARTS[i]['s'] in TUBE: z = k[w[k] == i]; l = leaders(P[place[g[z]]], d[z], 8.); y = l >= 0; F[z[y]] = F[z[l[y]]]; Q[z[y]] = Q[z[l[y]]]
    A = X0[cut(PARTS[j])][PARTS[j]['t'][F[k]]]; u, v, q = A[:, 1] - A[:, 0], A[:, 2] - A[:, 0], Q[k] - A[:, 0]
    dot = lambda a, b: (a*b).sum(1); D = np.maximum(dot(u, u)*dot(v, v) - dot(u, v)**2, 1e-12); s = (dot(v, v)*dot(q, u) - dot(u, v)*dot(q, v))/D; r = (dot(u, u)*dot(q, v) - dot(u, v)*dot(q, u))/D; home[j] = g[k], F[k], np.clip(np.stack([1 - s - r, s, r], 1), 0, 1)
known = json.load(open(__file__.rsplit('/', 3)[0] + '/testit/taso/kerros.json')); at_ = {m['id']: i for i, m in enumerate(PARTS)} # the test measures sparser: what it has accepted is the limit, so that it does not find a deeper place of the same spot
for pair, v in known.items():
    a, _, b = pair.partition('|')
    if a in at_ and b in at_ and 'syvyys' in v: a, b = at_[a], at_[b]; q = max(v['syvyys'] + .1, .5); limit[a, b] = min(limit[a, b], q); limit[b, a] = min(limit[b, a], q)
vessels = {tuple(q.split(' ')[0] for q in pair.split(' | ')): v['syvyys'] for pair, v in json.load(open(__file__.rsplit('/', 3)[0] + '/testit/taso/suonet.json')).items()}
for a, m in enumerate(PARTS):
    if m['s'] in TUBE: limit[:, a] = np.minimum(limit[:, a], [vessels.get((m['id'], n['id']), 1.7) + .1 for n in PARTS])
limit = np.maximum(limit, .5); print('osia', len(PARTS), '%.0f s' % (time.time() - t0), flush=True); hot = set()
# nothing comes nearer to the skin than it was, if it is within ROOM of it: in a movement it would come through
skin = next(m for m in M if m['id'] == 'FMA7163'); A = X0[cut(skin)][skin['t']]; A = A[(A[:, :, 2].max(1) > X0[K, 2].min() - 30) & (A[:, :, 2].min(1) < X0[K, 2].max() + 30)]; n = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); a = np.linalg.norm(n, axis=1); A, n, a = A[a > 1e-6], n[a > 1e-6], a[a > 1e-6]
c = np.ceil(np.sqrt(a/8)).astype(int).clip(1, 12); S, NS = [], [] # the skin as points about 3 mm apart
for q in np.unique(c): u = np.array([[(i + 1/3)/q, (j + 1/3)/q] for i in range(q) for j in range(q - i)]); B = A[c == q]; S.append((B[:, None, 0] + u[None, :, :1]*(B[:, None, 1] - B[:, None, 0]) + u[None, :, 1:]*(B[:, None, 2] - B[:, None, 0])).reshape(-1, 3)); NS.append(np.repeat(n[c == q]/a[c == q][:, None], len(u), 0))
S, NS = np.concatenate(S), np.concatenate(NS); ST = cKDTree(S); print('iho', len(S)); SKIN = 6. # what is this near may come no nearer, and nothing comes nearer than this: measured to the skin from where it is now, so that a surface may slide along it
if not CUT_: # a vessel or nerve just under the skin stays with the skin
    for m in M:
        if m['s'] in TUBE and m['liikkuu']: c = cut(m); d = ST.query(X0[c])[0]; X[c] = X0[c] + (X[c] - X0[c])*ramp((d - 6)/8)[:, None]; STILL[c] *= ramp((d - 6)/8)[:, None]
SOFT = [j for j, m in enumerate(PARTS) if m['moved'] and m['s'] in TUBE | {'muscle'}]; cover = {}
def under(p): # how deep under the skin: where two sides of a fold lie against each other, the side that covers the point counts
    far, i = ST.query(p, k=8, workers=-1); d = ((S[i] - p[:, None])*NS[i]).sum(2); d[(far > far[:, :1] + 3) | (np.abs(d) < .6*far)] = -999; b = d.argmax(1); a = np.arange(len(p)); return d[a, b], NS[i[a, b]]
for j in SOFT: p = spots(X0, PARTS[j]); d, _ = under(p); cover[j] = p, np.where(d > 0, np.minimum(d, SKIN), -99.) # where it was, how near the skin it may be
FOLD = {}; ROOM_ = {} # the fold of the groin folds over itself in a movement: there nothing comes nearer to the midline or to the front
for j in SOFT: p = cover[j][0]; k = np.where((np.abs(p[:, 0]) < 45) & (p[:, 1] < -65) & (p[:, 2] > 660) & (p[:, 2] < 790))[0]; FOLD[j] = k; ROOM_[j] = np.zeros(len(k)) if PARTS[j]['s'] in TUBE else np.maximum.reduce([np.abs(p[k, 0]) - 20, p[k, 1]*0, 715 - p[k, 2], p[k, 2] - 745])/2.5 # away from the fold the rule loosens little by little
# free ends of vessels and nerves stay as near to the tissue round them as they were, or within AIR
AIR = 2.6; A = GT.data; tip = np.array([i for i, q in enumerate(GT.query_ball_point(A, 12.)) if np.linalg.norm(A[q].mean(0) - A[i]) > 5.4]); ends_ = np.where(np.isin(TC, tip))[0]; tip = np.unique(TC, return_index=True)[1][tip]; SOLID = [j for j in range(len(PARTS)) if not group[j]]
def tissue(X): P = np.concatenate([spots(X, PARTS[j]) for j in SOLID]); P = P[(P > X0[K].min(0) - 9).all(1) & (P < X0[K].max(0) + 9).all(1)]; d, i = cKDTree(P).query(X[K[tip]]); return d, P[i]
air = tissue(X0)[0]; tip = tip[air < 3.2]; air = np.maximum(air[air < 3.2], AIR); print('päitä', len(tip))
twin = {}; [twin.setdefault((m['n'], m['s']), []).append(m['id']) for m in PARTS if m['s'] == 'muscle' and m['moved']]; twin = {a: b for v in twin.values() if len(v) == 2 for a, b in (v, v[::-1])}; MIR = np.array([-1., 1., 1.]) # a muscle gives way alike on both sides
for turn in range(ROUNDS):
    want = {}; worst = 0; count = 0; close = 0; full = turn % 6 == 0 or turn == ROUNDS - 1; give = lambda key, at, v, w=1.: want.setdefault(key, []).append((at, v, np.full(len(v), w))); active = host if full else [j for j in host if j in hot]; hot = set(); P, who, id = every(X)
    for j, (p, w, d, Q, _, g) in all_of(X, P, who, id, active):
        m = PARTS[j]
        if not len(d): continue
        need = d - limit[j][w]; k = np.where((need > .05) & (need < (4 if CUT_ else 12)))[0] # more than that is a hole in the surface, not depth
        if not len(k): continue
        need = need[k]; h, F, bary = home[j]
        if len(h): at = np.minimum(np.searchsorted(h, g[k]), len(h) - 1); q = np.where(h[at] == g[k])[0]; Q[k[q]] = (X[cut(m)][m['t'][F[at[q]]]]*bary[at[q]][..., None]).sum(1)
        way = (Q[k] - p[k])/np.maximum(np.linalg.norm(Q[k] - p[k], axis=1), 1e-6)[:, None]; bad = need.max(); worst = max(worst, bad); count += len(k); hot |= {j}
        if turn == ROUNDS - 1 and bad > .3: print('  jäi', m['n'], m['e'], [(PARTS[i]['n'], round(float(limit[j][i]), 1), round(float(need[w[k] == i].max()), 1)) for i in np.unique(w[k])])
        for i in np.unique(w[k]):
            n = PARTS[i]; q = w[k] == i; v = way[q]*(need[q, None] + .05); a, b = p[k][q], Q[k][q]
            if not n['liikkuu']: give(name[j] + ('~' if CUT_ and n['s'] in TUBE else ''), b, -v, 4.) if m['liikkuu'] else None
            elif not m['liikkuu'] or n['s'] in TUBE: give(name[i], a, v, 1. if m['liikkuu'] else 4.) # a muscle keeps its size, a vessel or nerve goes round it
            else: give(name[i], a, v/2); give(name[j], b, -v/2)
    for j in SOFT:
        p = spots(X, PARTS[j]); p0, may = cover[j]; d, out = under(p); need = np.where(((p - p0)**2).sum(1) < .01, 0, 1)*(may - d); need[(need > 12) | (d < -4)] = 0; k = np.where(need > .3)[0]
        if len(k): give(name[j], p[k], -out[k]*need[k, None], 2.); close = max(close, need[k].max())
        k = FOLD[j]; side = np.sign(p0[k, 0]); room = ROOM_[j]; need = side*(p0[k, 0] - p[k, 0]) - room; q = need > .3
        if q.any(): give(name[j], p[k[q]], np.outer(side[q]*need[q], [1., 0, 0]), 4.); close = max(close, need[q].max())
        need = np.where(side*p0[k, 0] < 20, side*(p[k, 0] - p0[k, 0]) - 99*(PARTS[j]['s'] == 'muscle'), 0); q = need > .3 # at the midline not away from it either
        if q.any(): give(name[j], p[k[q]], np.outer(-side[q]*need[q], [1., 0, 0]), 4.); close = max(close, need[q].max())
        for way_ in (1., -1.): # nor to the front or the back
            need = way_*(p0[k, 1] - p[k, 1]) - room; q = need > .3
            if q.any(): give(name[j], p[k[q]], np.outer(need[q], [0, way_, 0]), 4.); close = max(close, need[q].max())
    d, q = tissue(X); need = d - air; k = np.where(need > .05)[0]; loose = len(k)
    if len(k): give('putket', X[K[tip[k]]], (q[k] - X[K[tip[k]]])*(need[k]/d[k])[:, None], 2.)
    if not MODE:
        for key in list(want):
            if key in twin:
                for at, v, w in list(want[key]):
                    if len(at): want.setdefault('_' + twin[key], []).append((at*MIR, v*MIR, w))
        for key in [k for k in want if k[0] == '_']: want.setdefault(key[1:], []).extend(want.pop(key))
    print('kierros', turn, 'ihoa kohti %.1f mm' % close, 'päitä irti', loose, 'kohtia', count, 'suurin %.2f mm' % worst, '%.0f s' % (time.time() - t0), flush=True)
    if not want:
        if full: break
        hot = set(); continue
    for key, L in sorted(want.items()):
        wide = 1.6 if key[-1] == '~' else WIDE; key = key.rstrip('~'); A, V, Z = (np.concatenate(q) for q in zip(*L))
        if key == 'putket': go = leaders(A, np.linalg.norm(V, axis=1)*Z, 8., V) < 0; A, V, Z = A[go], V[go], Z[go]
        _, c = np.unique(np.floor(A/1.5).astype(int), axis=0, return_inverse=True); c = c.reshape(-1); n = np.bincount(c, Z); A = np.stack([np.bincount(c, A[:, i]*Z)/n for i in range(3)], 1); V = np.stack([np.bincount(c, V[:, i]*Z)/n for i in range(3)], 1); tree = cKDTree(A)
        for m in PARTS:
            if not m['liikkuu'] or ('putket' if m['s'] in TUBE else m['id']) != key: continue
            x = X[cut(m)]; lo, hi = A.min(0) - 2.5*wide, A.max(0) + 2.5*wide; k = np.where(((x > lo) & (x < hi)).all(1))[0]
            if not len(k): continue
            near_, at = tree.query(x[k], k=min(24, len(A)), distance_upper_bound=2.5*wide); near_ = near_.reshape(len(k), -1); at = at.reshape(len(k), -1); w = np.where(np.isfinite(near_), np.exp(-np.minimum(near_, 1e3)**2/(wide**2/2)), 0)*np.r_[n, 0][at]; s = w.sum(1); ok = s > 1e-6
            if ok.any(): hot |= set(np.where((np.minimum(HI, x[k[ok]].max(0)) - np.maximum(LO, x[k[ok]].min(0))).min(1) > -3)[0].tolist())
            X[cut(m).start + k[ok]] += (np.concatenate([V, np.zeros((1, 3))])[at[ok]]*w[ok][..., None]).sum(1)/s[ok, None]*np.exp(-near_[ok, 0]**2/(2*wide**2))[:, None]
    if turn < ROUNDS - 3 and not CUT_: stiffen(X, 4. if ONLY else 2.5 if turn < 4 else 1.5)
d = np.linalg.norm(X - X0, axis=1); t = np.clip((d - .1)/.2, 0, 1); X = X0 + (X - X0)*(t*t*(3 - 2*t))[:, None] # moves of a fraction of a millimetre far from the muscles are left out
# where two vessels or nerves meet, both ends make the same move, so that the joint stays as it was
part = np.repeat(np.arange(len(tubes)), [m['v'] for m in tubes])[np.isin(np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in tubes]), K)]; A = X0[K]; close_ = cKDTree(A).query(A, k=24)[1]; joint = np.zeros(len(K), bool)
for i in np.arange(len(K)): q = close_[i][part[close_[i]] != part[i]]; joint[i] = len(q) and np.linalg.norm(A[q[0]] - A[i]) < 2.5
A = X0[K[np.intersect1d(np.where(joint)[0], ends_)]]; w = np.exp(-(cKDTree(A).query(X0[K])[0]/4)**2/2)[:, None];
if not CUT_: old = X[K].copy(); stiffen(X, 3.); X[K] = old*(1 - w) + X[K]*w
for m in M: # small lymph nodes keep their shape and their places next to each other
    if m['s'] == 'lymf' and m['moved'] and np.ptp(X0[cut(m)], axis=0).max() < 35: X[cut(m)] = X0[cut(m)] + (X - X0)[cut(m)].mean(0)
X = X0 + (X - X0)*STILL; X.tofile(W + '/x1'); print('valmis %.0f s' % (time.time() - t0))
