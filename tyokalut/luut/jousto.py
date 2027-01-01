# Vessels and nerves that weave through their neighbours find the gap between them: RAW=raw/ python3 tyokalut/luut/jousto.py ulos/ id …
# kaarelle.py goes around the walls it is given and may press into something else. Here the course is an elastic band among all its neighbours at once: a stretch that dips into a part, or goes through it and comes back, is pulled out to the side where the rest of the course lies; everywhere else it may not get closer to a neighbour than it was. A course that really crosses to the other side of a part stays as it is.
# The old surface is kept and only shifted, as in kaarelle.py. MATKA (40) is the longest stretch in mm that is brought back from the wrong side, SIIRTO (8) the longest shift, LIHAS (5) the depth to which muscles and organs count, EI lists parts that are not gone around, PIDA="x,y,z;…" places that stay as they were, IHOLTA (0) leaves everything alone that is nearer to the skin in mm, VAPAA (25) the mm over which a free end is held; a small one lets the tip move too.
# OHJAA="x,y,z>dx,dy,dz:matka;…" leads the way nearest to a place first by that much (mm), fading out over "matka" mm to both sides; branches follow, and the elastic band goes on from there, near that place only. For a course that is on the wrong side of a part as a whole. ENNEN=folder goes on from a shape made before. KIERROS=0 only leads.
# SILOTUS (2, led 12) spreads the shift over neighbouring corners so that the surface gets no creases.
# The new course follows general anatomy; nothing is measured from people.
import sys, os, json, numpy as np
from scipy.spatial import cKDTree
from vaista import K, mesh
import hermo as H, pyorista as PY
from suoni import read
STEP, unit, soft = H.STEP, H.unit, H.soft; env = lambda k, d: float(os.environ.get(k, d)); BACK, FAR, DEEP, LET = env('MATKA', 40), env('SIIRTO', 8), env('LIHAS', 5), env('SALLI', .2)
TUBES = {'artery', 'vein', 'nerve', 'nervep', 'lymph'}; HARD = {'bone', 'lig', 'cart'}; NO = set(filter(None, os.environ.get('EI', '').split(','))); MEM = {}
STAY = [np.array(a.split(','), float) for a in os.environ.get('PIDA', '').split(';') if a] # "x,y,z;…": nothing moves here
LEAD = [(*(np.array(x.split(','), float) for x in a.split(':')[0].split('>')), float(a.split(':')[1])) for a in os.environ.get('OHJAA', '').split(';') if a]
WIDE = env('LAVEUS', 2.5); ease = lambda x: (lambda t: t*t*(3 - 2*t))(np.clip(x, 0, 1))
def turning(p, n): u, v = unit(p[n:-n] - p[:-2*n]), unit(p[2*n:] - p[n:-n]); return np.degrees(np.arccos(np.clip((u*v).sum(1), -1, 1)))
class Face: # a part as dense points with normals: signed distance by the nearest one
    def __init__(s, i):
        rng = np.random.default_rng(1); T = K.v(i).astype(float)[K.f(i)]; c = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); A = np.linalg.norm(c, axis=1)/2; ok = A > 1e-7; T, c, A = T[ok], c[ok], A[ok]
        n = np.minimum(np.ceil(A/.2), 400).astype(int); k = np.repeat(np.arange(len(T)), n); r = rng.random((len(k), 2)); o = r.sum(1) > 1; r[o] = 1 - r[o]; s.X = T[k, 0] + r[:, :1]*(T[k, 1] - T[k, 0]) + r[:, 1:]*(T[k, 2] - T[k, 0]); s.N = (c/(2*A[:, None]))[k]; s.t = cKDTree(s.X); s.a, s.b = s.X.min(0), s.X.max(0)
    def at(s, x): # signed distance and the way out
        d, k = s.t.query(x, 4); n = unit(s.N[k].sum(1) + 1e-9); v = x - s.X[k[:, 0]]; out = (v*n).sum(1) >= 0; d = d[:, 0]; return np.where(out, d, -d), np.where((out & (d > .3))[:, None], unit(v + 1e-9), n)
def face(i):
    if i not in MEM: MEM[i] = Face(i)
    return MEM[i]
def holds(W): # where each end is fastened to another way of the same part: [[(way, point) or None, the same for the last end]]
    hold = []
    for a, (p, q) in enumerate(W):
        h = []
        for e in (0, -1):
            c = [(float((np.linalg.norm(P - p[e], axis=1) - Q).min()), b, int((np.linalg.norm(P - p[e], axis=1) - Q).argmin())) for b, (P, Q) in enumerate(W) if b != a]; c = min(c, default=(9, 0, 0)); h.append(c[1:] if c[0] < q[e] + .5 else None)
        hold.append(h)
    return hold
def loose(W, hold): # an end that is not fastened to an own way may be the joint to another part: a lead fades out there
    E = []
    for (p, _), h in zip(W, hold):
        l = np.arange(len(p))*STEP; E.append(((ease(l/8) if h[0] is None else 1)*(ease(l[::-1]/8) if h[1] is None else np.ones(len(p))))[:, None])
    return E
def lead(W, hold): # the ways moved by hand: [shift of each way]
    G = [np.zeros(p.shape) for p, _ in W]; E = loose(W, hold)
    for c, mv, far in LEAD:
        a = min(range(len(W)), key=lambda b: np.linalg.norm(W[b][0] - c, axis=1).min()); k = int(np.linalg.norm(W[a][0] - c, axis=1).argmin()); G[a] += mv*ease(1 - np.abs(np.arange(len(W[a][0])) - k)*STEP/far)[:, None]*E[a]; print('   ohjataan', c, 'tie', a, 'etäisyys %.1f' % np.linalg.norm(W[a][0][k] - c))
    for a in sorted(range(len(W)), key=lambda a: -len(W[a][0])*np.median(W[a][1])):
        l = np.arange(len(G[a]))*STEP
        for e in (0, 1):
            if hold[a][e]: b, k = hold[a][e]; x = l if e == 0 else l[::-1]; G[a] = G[a] + (G[b][k] - G[a][0 if e == 0 else -1])*ease(1 - x/min(20, l.max() + 1))[:, None]
    return G
def runs(m): e = np.flatnonzero(np.diff(np.r_[0, m.astype(int), 0])); return list(zip(e[::2], e[1::2] - 1))
def wrong(s, n, q, near, soft_): # [(first, last, side)]: the stretches of one way that should be on the other side of a part
    out = []; L = len(s); cross = []
    for a, b in runs(s < q*.2):
        if a == 0 or b == L - 1: continue
        l, r = n[max(0, a - 1)], n[min(L - 1, b + 1)]
        if soft_ and -s[a:b + 1].min() > DEEP: continue
        if l @ r > -.2: out.append((a, b, l, r))
        else: cross.append((a, b, l, r))
    while len(cross) > 1:
        g = [(cross[k + 1][0] - cross[k][1], k) for k in range(len(cross) - 1) if near[cross[k][1]:cross[k + 1][0] + 1].all()]; g = [x for x in g if x[0]*STEP < BACK]
        if not g or soft_: break
        k = min(g)[1]; out.append((cross[k][0], cross[k + 1][1], cross[k][2], cross[k + 1][3])); del cross[k:k + 2]
    return out, [(a, b) for a, b, *_ in cross]
def bend(i):
    W = [H.even(p, q) for p, q in read(i) if len(p) > 2]; W = [w for w in W if len(w[0]) > 5]; hold = holds(W)
    old = np.vstack([w[0] for w in W]); led = np.zeros(old.shape)
    if LEAD: G = lead(W, hold); led = np.vstack(G); W = [(p + g, q) for (p, q), g in zip(W, G)]
    at = np.cumsum([0] + [len(w[0]) for w in W]); P0 = np.vstack([w[0] for w in W]); Q = np.hstack([w[1] for w in W]); lo, hi = P0.min(0) - 7, P0.max(0) + 7; me = K.P[i]['s']; J = []; note = []
    for k, p in K.P.items():
        if k == i or k in NO or p['s'] in ('skin', 'fat') or p['n'] == 'Iho' or not len(K.v(k)) or p['s'] == me: continue
        v = K.v(k)
        if (v.min(0) > hi).any() or (v.max(0) < lo).any(): continue
        m = np.flatnonzero(((P0 > v.min(0) - 7) & (P0 < v.max(0) + 7)).all(1))
        if not len(m) or face(k).t.query(P0[m])[0].min() > 6: continue
        J.append((k, p['s']))
    N = len(P0); S0, pull = {}, []
    for k, kind in J:
        f = face(k); s, n = f.at(P0); S0[k] = s
        for a in range(len(W)):
            r = slice(at[a], at[a + 1]); sa = s[r]
            if sa.min() > Q[r].max(): continue
            got, cr = wrong(sa, n[r], Q[r], sa < 6, kind not in HARD)
            if kind in TUBES: # through a vessel or nerve: past it on the nearer side
                for x, y in cr:
                    p = P0[r]; z = np.linalg.norm(f.X - p[(x + y)//2], axis=1) < 6; go = p[min(y + 2, len(p) - 1)] - p[max(x - 2, 0)]
                    if z.sum() > 20: o = np.cross(go, np.linalg.eigh(f.N[z].T @ f.N[z])[1][:, 0]); o = unit(o[None])[0]; o *= 1 if (p[x:y + 1].mean(0) - f.X[z].mean(0)) @ o >= 0 else -1; got.append((x, y, o, o))
            for x, y, l, rr in got:
                side = unit((l + rr)[None])[0]; m = ((f.X > P0[r][x:y + 1].min(0) - 12) & (f.X < P0[r][x:y + 1].max(0) + 12)).all(1) & (f.N @ side > .15)
                if m.sum() < 5: continue
                pull.append((k, kind, at[a] + np.arange(x, y + 1), cKDTree(f.X[m]), f.X[m], f.N[m])); note.append((K.P[k]['n'] + ' ' + str(K.P[k]['e']), P0[at[a] + (x + y)//2].round().astype(int).tolist(), round((y - x)*STEP, 1)))
    mine = {k: np.zeros(N, bool) for k, _ in J}
    for k, _, ix, *_r in pull: mine[k][ix] = True
    skin = [k for k, p in K.P.items() if p['n'] == 'Iho' and len(K.v(k))]; sk = face(skin[0]) if skin else None; sk0 = sk.at(P0)[0] if sk else None
    free = np.ones(N) # ends that are not fastened to an own stem stay where they are
    for a, h in enumerate(hold):
        l = np.arange(at[a + 1] - at[a])*STEP
        for e in (0, 1):
            if h[e] is None: free[at[a]:at[a + 1]] *= ease((l if e == 0 else l[::-1])/env('VAPAA', 25))
    if sk is not None and env('IHOLTA', 0): free *= ease((-sk0 - env('IHOLTA', 0))/5)
    if LEAD: free *= np.max([ease((far + 15 - np.linalg.norm(P0 - c - mv, axis=1))/12) for c, mv, far in LEAD], 0) # a led place is a repair of its own: the rest of the part stays
    for h in STAY: free *= ease((np.linalg.norm(P0 - h, axis=1) - 4)/12) # places that got worse before
    D = np.zeros((N, 3)); order = sorted(range(len(W)), key=lambda a: -len(W[a][0])*np.median(W[a][1])); T = int(env('KIERROS', 160)); near = {k: [S0[k].copy(), P0.copy()] for k, _ in J}; nsk = [-sk0, P0.copy()] if sk is not None else None
    def close(c, x, lim): return c[0] - np.linalg.norm(x - c[1], axis=1) < lim # a point that was far and has not moved enough since cannot be close: not measured again
    for it in range(T):
        x = P0 + D; push = np.zeros((N, 3)); w = np.zeros(N)
        moved = np.abs(D).sum(1) > .02
        for k, kind, ix, t, X, M in pull:
            d, j = t.query(x[ix], 3); n = unit(M[j].sum(1) + 1e-9); gap = Q[ix]*(1 - LET) + (.15 if kind in HARD else 0) - ((x[ix] - X[j[:, 0]])*n).sum(1); g = np.clip(gap, 0, 2); push[ix] += g[:, None]*n; w[ix] += g > 0
        for k, kind in J:
            ix = np.flatnonzero(moved & ~mine[k] & close(near[k], x, Q))
            if not len(ix): continue
            s, n = face(k).at(x[ix]); near[k][0][ix] = s; near[k][1][ix] = x[ix]; g = np.clip(np.minimum(Q[ix]*(1 - LET), S0[k][ix]) - (.1 if kind in HARD else .25) - s, 0, 2); push[ix] += g[:, None]*n; w[ix] += g > 0
        if sk is not None:
            ix = np.flatnonzero(moved & close(nsk, x, Q + 2.5))
            if len(ix): s, n = sk.at(x[ix]); nsk[0][ix] = -s; nsk[1][ix] = x[ix]; g = np.clip(s + Q[ix] + np.minimum(2.5, np.maximum(-sk0[ix] - Q[ix], 0)), 0, 2); push[ix] -= g[:, None]*n; w[ix] += g > 0
        D = D*.99 + .6*push/np.maximum(w, 1)[:, None]; D *= np.minimum(1, FAR/np.maximum(np.linalg.norm(D, axis=1), 1e-9))[:, None]; D *= free[:, None]
        for a in order: # smooth along the way, branches follow their stems
            r = slice(at[a], at[a + 1]); d = D[r]
            for e in (0, 1):
                if hold[a][e]: b, k = hold[a][e]; mv = D[at[b] + k]; l = np.arange(len(d))*STEP; l = l if e == 0 else l[::-1]; d = d + (mv - d[0 if e == 0 else -1])*ease(1 - l/min(20, l.max() + 1))[:, None]
            D[r] = soft(d, WIDE if len(d)*STEP > 4*WIDE else max(.6, len(d)*STEP/5))
    for _ in range(60): # bends stay round: where the course turns more sharply than it did, the shift is spread out or given up
        sharp = False
        for a in order:
            r = slice(at[a], at[a + 1]); d = D[r]; p = P0[r]; n = max(3, int(round(max(3., 2*np.median(Q[r]))/STEP)))
            for e in (0, 1):
                if hold[a][e]: b, k = hold[a][e]; mv = D[at[b] + k]; l = np.arange(len(d))*STEP; l = l if e == 0 else l[::-1]; d = d + (mv - d[0 if e == 0 else -1])*ease(1 - l/min(20, l.max() + 1))[:, None]
            if len(p) > 2*n + 2:
                t = turning(p + d, n); bad = np.flatnonzero(t > np.maximum(turning(p, n) + 8, 18)) + n
                if len(bad): near_ = ease(1 - np.abs(np.arange(len(p))[:, None] - bad).min(1)*STEP/18)[:, None]; d = d*(1 - near_) + near_*.93*soft(d, min(5, len(d)*STEP/5)); sharp = True
            D[r] = d
        if not sharp: break
    d = np.linalg.norm(D, axis=1); print(i, K.P[i]['n'], K.P[i]['e'], 'korjattavia', len(pull), ', siirtyi enintään', round(float(d.max()), 1), 'mm', flush=True)
    for n in note: print('   ', *n)
    return carry(i, old, Q, D + led)
def carry(i, P0, Q, D, wide=None): # the old surface goes along with its course; wide: the share of its width that stays
    tree = cKDTree(P0)
    def move(V): dd, k = tree.query(V, 24); g = dd - Q[k]; w = np.exp(-(g - g.min(1)[:, None])/.35); m = D[k] if wide is None else D[k] - (1 - wide[k])[:, :, None]*(V[:, None] - P0[k]); return (m*w[:, :, None]).sum(1)/w.sum(1)[:, None]
    V, F, _ = mesh(i); V = V.astype(float)
    for _ in range(6): # the long faces of a straight piece are split where it has to bend
        M = move(V); E = np.sort(np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1), 2); e, k = np.unique(E.reshape(-1, 2), axis=0, return_inverse=True); k = k.reshape(-1, 3); c = (V[e[:, 0]] + V[e[:, 1]])/2; off = np.linalg.norm(move(c) - (M[e[:, 0]] + M[e[:, 1]])/2, axis=1); cut = (off > .08) & (np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1) > .8)
        if not cut.any(): break
        new = np.full(len(e), -1); new[cut] = len(V) + np.arange(cut.sum()); V = np.vstack([V, c[cut]]); G = []
        for (a, b, c_), (x, y, z) in zip(F, new[k]): # x on ab, y on bc, z on ca
            n = int(x >= 0) + int(y >= 0) + int(z >= 0)
            if not n: G.append((a, b, c_)); continue
            while n < 3 and not (x >= 0 and (n == 1 or y >= 0)): a, b, c_, x, y, z = b, c_, a, y, z, x
            G += [(a, x, c_), (x, b, c_)] if n == 1 else [(x, b, y), (a, x, y), (a, y, c_)] if n == 2 else [(a, x, z), (x, b, y), (z, y, c_), (x, y, z)]
        F = np.array(G)
    m = move(V); e = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); deg = np.maximum(np.bincount(e.ravel(), minlength=len(V)), 1)[:, None]
    for _ in range(int(env('SILOTUS', 12 if LEAD else 2))): t = np.zeros(m.shape); np.add.at(t, e[:, 0], m[e[:, 1]]); np.add.at(t, e[:, 1], m[e[:, 0]]); m = .5*m + .5*t/deg
    return V + m, F.astype(np.int64), V
if __name__ == '__main__': # each corner moves with the body like the place it came from
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]: Y, F, V = bend(i); PY.save(out, i, Y, F); z = os.path.join(out, i + '.json'); d = json.load(open(z)); d['virhe'] = [0, .4]; d['W'] = PY.weights(i, V).ravel().tolist(); json.dump(d, open(z, 'w'))
