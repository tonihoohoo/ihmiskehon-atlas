# A bundle of vessels and nerves that share one narrow gap is moved as a whole: RAW=raw/ python3 tyokalut/luut/nippu.py ulos/ id id …
# jousto.py bends one part among still neighbours, so in a bundle each part only moves into the next one. Here every part named is an elastic band at the same time: where two of them lie in each other both give way, the thinner one more, and all keep clear of the other parts as in jousto.py.
# Places where a vessel opens into another of the same kind stay joined. Two that cross go past each other on the side where they already are. The old surfaces are kept and only shifted.
# The settings are those of jousto.py (EI, SIIRTO, LIHAS). PAINO (3) is how much more two of the bundle push each other than the walls do. PIDAT=file.json {"id": ["x,y,z", …]} lists the places of each part that stay as they were.
# A free end stays where it is, unless the part is listed in VAPAA="id,id".
# Twigs of a nerve end in muscles, so the thin ones (under HAARA .7 mm) are not lifted out of them. Nerves nearer than IHOLTA (3) mm to the skin stay.
# OHENNA="id,id:z0>z1:.88" draws the named parts in to that share of their width between two heights, where the gap is too narrow for the whole bundle; the width changes over 25 mm.
# The new courses follow general anatomy; nothing is measured from people.
import sys, os, json, numpy as np
from scipy.spatial import cKDTree
import hermo as H, pyorista as PY, jousto as J
from vaista import K
from suoni import read
STEP, unit, soft, ease, face, runs = J.STEP, J.unit, J.soft, J.ease, J.face, J.runs
HEAVY, JOIN, TWIG, SKIN = J.env('PAINO', 3), 12, J.env('HAARA', .7), J.env('IHOLTA', 3); LOOSE = set(os.environ.get('VAPAA', '').split(',')); KEEP = json.load(open(os.environ['PIDAT'])) if os.environ.get('PIDAT') else {}
def bundle(ids):
    W, own = [], [] # the ways of all parts, and whose they are
    for i in ids:
        w = [H.even(p, q) for p, q in read(i) if len(p) > 2]; w = [a for a in w if len(a[0]) > 5]; W += w; own += [i]*len(w); print(i, K.P[i]['n'], K.P[i]['e'], len(w), 'haaraa', flush=True)
    kind = [K.P[i]['s'] for i in own]; at = np.cumsum([0] + [len(w[0]) for w in W]); P0 = np.vstack([w[0] for w in W]); Q = np.hstack([w[1] for w in W]); N = len(P0); way = np.repeat(np.arange(len(W)), np.diff(at)); arc = np.hstack([np.arange(len(w[0]))*STEP for w in W]); rest = np.hstack([np.arange(len(w[0]))[::-1]*STEP for w in W]); OWN = np.array(own)[way]; KIND = np.array(kind)[way]
    wide = np.ones(N)
    for t in filter(None, os.environ.get('OHENNA', '').split(';')): who, z, f = t.split(':'); a, b = map(float, z.split('>')); m = np.isin(OWN, who.split(',')); wide[m] -= (1 - float(f))*ease(1 - np.maximum(np.maximum(a - P0[m, 2], P0[m, 2] - b), 0)/25)
    Q0, Q = Q, Q*wide; W = [(p, Q[at[a]:at[a + 1]]) for a, (p, _) in enumerate(W)]
    hold = [] # where each end is fastened: to its own stem, or to another vessel of the same kind
    for a, (p, q) in enumerate(W):
        h = []
        for e in (0, -1):
            m = (way != a) & ((OWN == own[a]) | (KIND == kind[a]) & (KIND != 'nervep')); g = np.where(m, np.linalg.norm(P0 - p[e], axis=1) - Q, 9e9); k = int(g.argmin()); h.append(k if g[k] < q[e] + .5 else None)
        hold.append(h)
    order = []; todo = sorted(range(len(W)), key=lambda a: -len(W[a][0])*np.median(W[a][1]))
    while todo: # a stem before what is fastened to it
        k = next((a for a in todo if not any(h is not None and way[h] in todo and way[h] != a for h in hold[a])), todo[0]); order.append(k); todo.remove(k)
    lo, hi = P0.min(0) - 7, P0.max(0) + 7; walls = []
    for k, p in K.P.items():
        if k in ids or k in J.NO or p['s'] in ('skin', 'fat') or p['n'] == 'Iho' or not len(K.v(k)): continue
        v = K.v(k)
        if (v.min(0) > hi).any() or (v.max(0) < lo).any(): continue
        m = np.flatnonzero((KIND != p['s']) & ((P0 > v.min(0) - 7) & (P0 < v.max(0) + 7)).all(1))
        if len(m) and face(k).t.query(P0[m])[0].min() < 6: walls.append((k, p['s']))
    S0, pull = {}, []; note = []
    for k, sort in walls:
        f = face(k); v = K.v(k); m = ((P0 > v.min(0) - 12) & (P0 < v.max(0) + 12)).all(1); s, n = np.full(N, 99.), np.zeros((N, 3))
        s[m], n[m] = f.at(P0[m]); S0[k] = s
        for a in range(len(W)):
            r = slice(at[a], at[a + 1]); sa = s[r]
            if kind[a] == sort or sa.min() > Q[r].max(): continue
            if kind[a] == 'nervep' and sort not in J.HARD and np.median(Q[r]) < TWIG: continue
            got, cr = J.wrong(sa, n[r], Q[r], sa < 6, sort not in J.HARD)
            for x, y, l, rr in got:
                side = unit((l + rr)[None])[0]; z = ((f.X > P0[r][x:y + 1].min(0) - 12) & (f.X < P0[r][x:y + 1].max(0) + 12)).all(1) & (f.N @ side > .15)
                if z.sum() > 4: pull.append((k, sort, at[a] + np.arange(x, y + 1), cKDTree(f.X[z]), f.X[z], f.N[z])); note.append((own[a], K.P[k]['n'] + ' ' + str(K.P[k]['e']), P0[at[a] + (x + y)//2].round().astype(int).tolist(), round((y - x)*STEP, 1)))
    mine = {k: np.zeros(N, bool) for k, _ in walls}
    for k, _, ix, *_r in pull: mine[k][ix] = True
    # pairs of the bundle: for each point the nearest place of the other way, and the side on which it goes past
    tang = np.vstack([unit(np.gradient(w[0], axis=0)) for w in W]); pairs = []; trees = [cKDTree(w[0]) for w in W]; box = [(w[0].min(0) - w[1].max(), w[0].max(0) + w[1].max()) for w in W]
    def joined(a, b): # the stretch of way a that melts into way b
        r = np.zeros(len(W[a][0]), bool)
        for e in (0, 1):
            h = hold[a][e]
            if h is not None and own[way[h]] == own[b]: r |= (arc if e == 0 else rest)[at[a]:at[a + 1]] < JOIN + 2*Q[h]
        return r
    for a in range(len(W)):
        for b in range(len(W)):
            if own[a] == own[b] or Q[at[a]:at[a + 1]].max() > Q[at[b]:at[b + 1]].max() or (Q[at[a]:at[a + 1]].max() == Q[at[b]:at[b + 1]].max() and a > b): continue # asked from the thinner one
            if (box[a][0] > box[b][1] + 8).any() or (box[b][0] > box[a][1] + 8).any(): continue
            p, q = W[a]; d, k = trees[b].query(p); need = q + W[b][1][k]; v = p - W[b][0][k]
            if (d - need).min() > 6: continue
            skip = joined(a, b) | joined(b, a)[k]; side = soft(v, 4) if len(p) > 24 else v.copy(); n = np.linalg.norm(side, axis=1); weak = n < .35*need
            for x, y in runs(d < .8*need): # a crossing: past it at right angles to both, on the nearer side
                l, r = v[max(0, x - 2)], v[min(len(p) - 1, y + 2)]; m = (x + y)//2; o = np.cross(tang[at[a] + m], tang[at[b] + k[m]])
                if unit(l[None])[0] @ unit(r[None])[0] < 0 and np.linalg.norm(o) > .3: z = np.arange(len(p)); z = (z >= x - 4) & (z <= y + 4); o = unit(o[None])[0]; side[z] = o*(1 if v[x:y + 1].mean(0) @ o >= 0 else -1); weak[z] = False
            good = np.flatnonzero(~weak)
            if len(good) and weak.any(): side[weak] = side[good[np.abs(np.flatnonzero(weak)[:, None] - good).argmin(1)]]
            use = ~skip & (d - need < 9)
            if use.any(): pairs.append((at[a] + np.flatnonzero(use), b, unit(side[use]))); deep = np.where(skip, 9, d - need); note += [(own[a], own[b], P0[at[a] + deep.argmin()].round().astype(int).tolist(), round(float(deep.min()), 1))] if deep.min() < -.5 else []
    skin = [k for k, p in K.P.items() if p['n'] == 'Iho' and len(K.v(k))]; sk = face(skin[0]) if skin else None; sk0 = sk.at(P0)[0] if sk else None; free = np.ones(N)
    for a, h in enumerate(hold):
        r = slice(at[a], at[a + 1])
        for e in (0, 1):
            if h[e] is None and own[a] not in LOOSE: free[r] *= ease((arc if e == 0 else rest)[r]/25)
    if sk is not None: free *= np.where(KIND == 'nervep', ease((-sk0 - SKIN)/5), 1)
    for i in ids:
        for h in KEEP.get(i, []): m = OWN == i; free[m] *= ease((np.linalg.norm(P0[m] - np.array(h.split(','), float), axis=1) - 4)/12)
    D = np.zeros((N, 3)); near = {k: [S0[k].copy(), P0.copy()] for k, _ in walls}; nsk = [-sk0, P0.copy()] if sk is not None else None
    close = lambda c, x, lim: c[0] - np.linalg.norm(x - c[1], axis=1) < lim
    lead = {} # the stretch where a way still runs inside its stem, and the places of the stem beside it
    for a in range(len(W)):
        for e in (0, 1):
            h = hold[a][e]
            if h is None: continue
            b = way[h]; p, q = W[a]; d, k = trees[b].query(p); inside = d < W[b][1][k] + .5*q; n = len(p); g = np.arange(n) if e == 0 else np.arange(n)[::-1]; out_ = np.flatnonzero(~inside[g]); m = min(out_[0] if len(out_) else n, max(1, n//2)); m = max(m, 1); ix = np.full(n, k[g[m - 1]] + at[b]); ix[g[:m]] = k[g[:m]] + at[b]; l = np.maximum(np.arange(n) - m + 1, 0)*STEP; c = np.zeros(n); c[g] = ease(1 - l/min(20, l.max() + 1)); lead[a, e] = ix, c[:, None]
    width = [max(J.WIDE, 2.2*np.median(w[1])) for w in W]
    def follow(a): # a way starts where its stem has gone
        r = slice(at[a], at[a + 1]); d = D[r]
        for e in (0, 1):
            if (a, e) in lead: ix, c = lead[a, e]; d = d + (D[ix] - d)*c
        return r, d
    for it in range(int(J.env('KIERROS', 160))):
        x = P0 + D; push, w = np.zeros((N, 3)), np.zeros(N); moved = np.abs(D).sum(1) > .02
        for ix, b, side in pairs:
            r = slice(at[b], at[b + 1]); d, k = cKDTree(x[r]).query(x[ix]); k += at[b]; v = x[ix] - x[k]; n = unit(v); ok = (n*side).sum(1) > .3; n = np.where(ok[:, None], unit(n + .3*side), side); g = np.clip(Q[ix] + Q[k] + .1 - (v*n).sum(1), 0, 2); m = g > 0
            if not m.any(): continue
            share = (Q[k]**2/(Q[ix]**2 + Q[k]**2)).clip(.15, .85); push[ix] += HEAVY*(g*share)[:, None]*n; w[ix] += HEAVY*m
            np.add.at(push, k[m], -HEAVY*(g*(1 - share))[m, None]*n[m]); np.add.at(w, k[m], HEAVY)
        for k, sort, ix, t, X, M in pull:
            d, j = t.query(x[ix], 3); n = unit(M[j].sum(1) + 1e-9); g = np.clip(Q[ix]*(1 - J.LET) + (.15 if sort in J.HARD else 0) - ((x[ix] - X[j[:, 0]])*n).sum(1), 0, 2); push[ix] += g[:, None]*n; w[ix] += g > 0
        for k, sort in walls:
            ix = np.flatnonzero(moved & (KIND != sort) & ~mine[k] & close(near[k], x, Q))
            if not len(ix): continue
            s, n = face(k).at(x[ix]); near[k][0][ix] = s; near[k][1][ix] = x[ix]; g = np.clip(np.minimum(Q[ix]*(1 - J.LET), S0[k][ix]) - (.1 if sort in J.HARD else .25) - s, 0, 2); push[ix] += g[:, None]*n; w[ix] += g > 0
        if sk is not None:
            ix = np.flatnonzero(moved & close(nsk, x, Q + 4))
            if len(ix): s, n = sk.at(x[ix]); nsk[0][ix] = -s; nsk[1][ix] = x[ix]; g = np.clip(s + Q[ix] + np.minimum(4, np.maximum(-sk0[ix] - Q[ix], 0)), 0, 2); push[ix] -= 2*g[:, None]*n; w[ix] += g > 0
        D = D*.995 + .6*push/np.maximum(w, 1)[:, None]; D *= np.minimum(1, J.FAR/np.maximum(np.linalg.norm(D, axis=1), 1e-9))[:, None]; D *= free[:, None]
        for a in order: r, d = follow(a); D[r] = soft(d, min(width[a], max(.6, len(d)*STEP/5)))
    for _ in range(60): # bends stay round, as in jousto.py
        sharp = False
        for a in order:
            r, d = follow(a); p = P0[r]; n = max(3, int(round(max(3., 2*np.median(Q[r]))/STEP)))
            if len(p) > 2*n + 2:
                t = J.turning(p + d, n); bad = np.flatnonzero(t > np.maximum(J.turning(p, n) + 8, 18)) + n
                if len(bad): c = ease(1 - np.abs(np.arange(len(p))[:, None] - bad).min(1)*STEP/18)[:, None]; d = d*(1 - c) + c*.93*soft(d, min(5, len(d)*STEP/5)); sharp = True
            D[r] = d
        if not sharp: break
    x = P0 + D; print('kohtia', len(note), ', siirtyi enintään', {i: round(float(np.linalg.norm(D[OWN == i], axis=1).max()), 1) for i in ids})
    for n in note: print('   ', *n)
    for ix, b, side in pairs: # what is left
        r = slice(at[b], at[b + 1]); d, k = cKDTree(x[r]).query(x[ix]); g = d - Q[ix] - W[b][1][k]
        if g.min() < -.5: print('    jäi', OWN[ix[0]], own[b], x[ix[g.argmin()]].round().astype(int).tolist(), round(float(g.min()), 1))
    for i in ids: m = OWN == i; yield i, J.carry(i, P0[m], Q0[m], D[m], wide[m])
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i, (Y, F, V) in bundle(sys.argv[2:]): PY.save(out, i, Y, F); z = os.path.join(out, i + '.json'); d = json.load(open(z)); d['virhe'] = [0, .4]; d['W'] = PY.weights(i, V).ravel().tolist(); json.dump(d, open(z, 'w'))
