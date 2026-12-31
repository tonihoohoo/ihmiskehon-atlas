# Vessels, nerves, lymph nodes and soft organs of an area find room together (issue 189): RAW=raw/ python3 tyokalut/luut/sovita.py alue.json ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# Moving one part at a time (vaista.py) only hands the overlap on to the next neighbour. Here every overlap pushes both parts, each by how freely it moves, bones and muscles not at all, and branches that touch at the start keep together.
# alue.json: {"alue": [[x, y, z], [x, y, z]], "avoimet": file made by kerros.mjs --luettelo, "ohita": [[regex, regex], ...] pairs that belong together, "vapaus": [[regex, 0-1], ...] first match wins, "suunta": [[regex, [x, y, z]], ...] which way out of a part, "koossa": [[regex, mm], ...] how wide a piece of an organ moves as one, "kierroksia": 24}
import sys, json, re, os, time
import numpy as np, igl
from multiprocessing import Pool
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
import vaista as Q
from vaista import K, name, tree
SOFT = {'artery': .7, 'vein': .8, 'nerve': 1, 'nervep': 1, 'lymf': 1}
def signed(P, m): # how deep the points are inside a part, the nearest place of its surface and the way out
    A, B = m; a, w = tree(A, B)[:2]; d, f, c = a.squared_distance(A, B, P); d = np.sqrt(np.maximum(d, 0)); i = w.winding_number(P) > .5
    u = np.cross(A[B[f, 1]] - A[B[f, 0]], A[B[f, 2]] - A[B[f, 0]]); u /= np.maximum(np.linalg.norm(u, axis=1), 1e-9)[:, None]; far = i & (d > .05); u[far] = (c - P)[far]/d[far][:, None]; return np.where(i, d, -d), c, u
def along(P, s, m, d): # how far it is out of the part in a given direction
    A, B = m; k = np.flatnonzero(s > 0); u = np.tile(d, (len(P), 1)).astype(float); z = np.minimum(s, 0)
    if len(k) and id(A) not in RAYS: RAYS[id(A)] = Q.RayMeshIntersector(Q.trimesh.Trimesh(A, B, process=False))
    if len(k): loc, q, _ = RAYS[id(A)].intersects_location(P[k], np.tile(d, (len(k), 1)), multiple_hits=False); z[k[q]] = np.linalg.norm(loc - P[k][q], axis=1)
    return np.minimum(z, 9), u
def samples(V, F): return np.r_[V, V[F].mean(1), (V[F] + V[np.roll(F, 1, 1)]).reshape(-1, 3)/2]
def near(a, b, g): return (a.min(0) < b.max(0) + g).all() and (b.min(0) < a.max(0) + g).all()
def pair(a): # what lies of the first in the second; later rounds look only at the points that began within some millimetres
    i, j = a; V, F = POS[i]; W, G = POS[j]; Y = samples(V, F); k = CAND.get(a)
    if k is None: k = np.flatnonzero(((Y > W.min(0) - 7) & (Y < W.max(0) + 7) & (Y > BOX[0]) & (Y < BOX[1])).all(1)); k = k[np.isfinite(KD[j].query(Y[k], distance_upper_bound=11)[0])] if len(k) else k
    if not len(k): return i, j, None, k
    s, c, u = signed(Y[k], (W, G))
    if j in WAY and a not in LAX and s.max() > 0: z, w = along(Y[k], s, (W, G), WAY[j]); q = s > 0; s, u = np.where(q, z, s), np.where(q[:, None], w, u)
    m = s > (.05 if a in LAX else -GAP); return i, j, (Y[k][m], c[m], u[m], s[m] + GAP) if m.any() else None, k[s > -7]
def spread(P, v, R): # the whole round of a tube goes the way of its deepest side
    if len(P) < 2 or R <= 0: return v
    t = np.linalg.norm(v, axis=1); d, j = cKDTree(P).query(P, k=np.arange(1, min(40, len(P)) + 1), distance_upper_bound=R); g = np.where(np.isfinite(d), t[np.where(np.isfinite(d), j, 0)], 0); a = g.argmax(1); return v[j[np.arange(len(P)), a]]
def group(a): t = time.time(); r = [pair(q) for q in a]; os.environ.get('AIKA') and time.time() - t > 2 and print('   ', name(a[0][1]), len(a), len(POS[a[0][1]][1]), '%.1f s' % (time.time() - t), flush=True); return r
def wave(p, P, by): # the pairs of one obstacle go to one worker, so that its search tree is made once
    g = {}
    for q in P: g.setdefault(q[by], []).append(q)
    return [r for x in p.imap_unordered(group, sorted(g.values(), key=len, reverse=True), chunksize=1) for r in x]
def close(a): # do the two come within some millimetres of each other at all
    i, j = a; V, W = POS[i][0], POS[j][0]; k = ((V > W.min(0) - 6) & (V < W.max(0) + 6) & (V > BOX[0]) & (V < BOX[1])).all(1); return bool(k.any()) and bool((KD[j].query(samples(V, POS[i][1])[::3] if len(V) < 400 else V[k], distance_upper_bound=4)[0] < 1e9).any())
def closes(a): return [(q, close(q)) for q in a]
def move(a):
    i, P, v = a; V, F = POS[i]; lo, hi = P.min(0) - 2.2*REACH, P.max(0) + 2.2*REACH; k = ((V > lo) & (V < hi)).all(1); D = np.zeros_like(V)
    if k.any(): D[k] = Q.field(V[k], P, v, REACH)
    D *= np.clip(np.minimum(V - BOX[0], BOX[1] - V).min(1)/12, 0, 1)[:, None]; n = np.linalg.norm(D, axis=1); return i, D*np.minimum(1, 1.5/np.maximum(n, 1e-9))[:, None]*.6
GAP, REACH, CAND, WAY, RAYS = .12, 9., {}, {}, {}
if __name__ == '__main__':
    st = json.load(open(sys.argv[1])); BOX = np.array(st['alue'], float); GAP = st.get('vali', GAP); REACH = st.get('R', REACH); T0 = time.time()
    free = lambda i: next((f for rx, f in st.get('vapaus', []) if re.search(rx, name(i))), SOFT.get(K.P[i]['s'], 0))
    IDS = [i for i in K.P if len(K.v(i)) and near(K.v(i), BOX, 0) and K.P[i]['s'] not in ('skin', 'fat', 'hair') and not re.search(st.get('pois', '^$'), name(i))]
    MOB = {i: free(i) for i in IDS}; POS = {}; BACK = {}
    for i in IDS:
        V, F, b = Q.mesh(i)
        if len(b) != len(K.v(i)): MOB[i] = 0 # a shape that siteet.py has cut stays as it is
        POS[i] = (V.copy(), F.astype(np.int64)); BACK[i] = b
    KEEP = st.get('pyorea', .9); ORIG = {i: POS[i][0].copy() for i in IDS}; go = [i for i in IDS if MOB[i] > 0]
    open_ = {tuple(sorted(o['idt'])) for f in st['avoimet'] for o in json.load(open(f)) if o['laji'] == 'pari' and 'syy' not in o}; own = lambda i, j: any(re.search(a, name(i)) and re.search(b, name(j)) or re.search(a, name(j)) and re.search(b, name(i)) for a, b in st.get('ohita', []))
    P0 = [(i, j) for i in IDS for j in IDS if i != j and (MOB[i] or MOB[j]) and near(ORIG[i], ORIG[j], 8)]; LAX = set(P0)
    WIDE, ROUND = {}, {}
    for i in go: # the width of a tube at each point, and which points make one round of it
        V, F = POS[i]; tube = K.P[i]['s'] in SOFT
        n = np.array(igl.per_vertex_normals(V, F)); w = np.full(len(V), np.nan); loc, q, _ = Q.RayMeshIntersector(Q.trimesh.Trimesh(V, F, process=False)).intersects_location(V - n*.05, -n, multiple_hits=False); w[q] = np.linalg.norm(loc - V[q], axis=1)
        t = cKDTree(V); w = np.where(np.isfinite(w), w, np.nanmedian(w)); w = np.clip(np.median(w[t.query(V, k=min(12, len(V)))[1]], axis=1), .8, 30); WIDE[i] = float(np.clip(1.3*np.median(w), 2, 30)) if tube else 0
        nb = t.query_ball_point(V, np.maximum(1.25*w, 5) if tube else np.full(len(V), next((r for rx, r in st.get('koossa', []) if re.search(rx, name(i))), 6))); row = np.repeat(np.arange(len(V)), [len(x) for x in nb]); col = np.concatenate(nb).astype(int); M = coo_matrix((np.ones(len(row)), (row, col)), (len(V), len(V))).tocsr(); ROUND[i] = diags(1/np.asarray(M.sum(1)).ravel()) @ M
    for rx, d in st.get('suunta', []): WAY.update({i: np.array(d, float) for i in IDS if re.search(rx, name(i))}) # which way out of these parts
    KD = {i: cKDTree(samples(*POS[i])) for i in IDS}
    with Pool(4) as p: P0 = [q for g in p.imap_unordered(closes, [P0[k::64] for k in range(64)]) for q, y in g if y]
    for i in IDS:
        if not MOB[i]: tree(*POS[i])
    STAY = set(Q.TREE); LAX = set(P0); print(len(P0), 'lähellä', '%.0f s' % (time.time() - T0), flush=True)
    with Pool(4) as p: first = wave(p, P0, 1)
    touch = {tuple(sorted((i, j))): 0 for i, j, r, k in first if r}
    for i, j, r, k in first:
        CAND[i, j] = k
        if r: q = tuple(sorted((i, j))); touch[q] = max(touch[q], r[3].max())
    skip = {q for q in touch if q not in open_ or own(*q)}; link = {i: {i} for i in go} # touching at the start without being a fault: these belong together
    for a, b in skip:
        if a in link and b in link: link[a].add(b); link[b].add(a)
    PAIRS = [q for q in P0 if tuple(sorted(q)) not in skip]; LAX = set(); print(len(go), 'liikkuvaa', len(PAIRS), 'paria', 'yhdessä', len(skip), '%.0f s' % (time.time() - T0), flush=True)
    for it in range(st.get('kierroksia', 24)):
        with Pool(4) as p: got = wave(p, PAIRS, 1)
        os.environ.get('AIKA') and print('  parit', '%.0f s' % (time.time() - T0)); push = {i: [] for i in go}; deep = []
        for i, j, r, _ in got:
            if not r: continue
            Y, c, u, s = r; deep.append(s.max() - GAP); m = MOB[i] + MOB[j]
            if MOB[i]: push[i].append((Y, spread(Y, u*(s*MOB[i]/m)[:, None], WIDE[i])))
            if MOB[j]: push[j].append((c, -u*(s*MOB[j]/m)[:, None]))
        deep = np.array(deep); print(it, 'yli 0,5 mm', int((deep > .5).sum()), 'yli 1,5 mm', int((deep > 1.5).sum()), 'yli 3 mm', int((deep > 3).sum()), 'summa %.0f' % deep[deep > 0].sum(), '%.0f s' % (time.time() - T0), flush=True)
        if it == st.get('kierroksia', 24) - 1: break
        jobs = []
        for i in go:
            g = [x for q in link[i] for x in push[q]]
            if g: jobs.append((i, np.concatenate([x[0] for x in g]), np.concatenate([x[1] for x in g])))
        with Pool(4) as p: done = p.map(move, jobs, chunksize=4)
        for i, D in done:
            X = POS[i][0] + D
            keep = min(KEEP, .45) if K.P[i]['s'] == 'vein' and it > st.get('kierroksia', 24)*.65 else KEEP # veins give way a little in the end
            X = ORIG[i] + (1 - keep)*(X - ORIG[i]) + keep*(ROUND[i] @ (X - ORIG[i])) # a tube moves aside round and an organ smoothly, neither is pressed flat
            POS[i] = (X, POS[i][1])
        for q in [q for q in Q.TREE if q not in STAY]: del Q.TREE[q]
    far = []
    for i in go:
        m = np.linalg.norm(POS[i][0] - ORIG[i], axis=1).max()
        if m > .05: Q.NEW[i] = POS[i][0][BACK[i]]; far.append((round(float(m), 1), name(i)))
    print('siirtyi', len(far), sorted(far, reverse=True)[:25]); Q.write(sys.argv[2])
