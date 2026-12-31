# Vessel ends (issue 189): a loose end is bent to the vessel it belongs to: RAW=raw/ [ENNEN=before/] python3 tyokalut/luut/suonten_paat.py paat.json ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# paat.json: {"saumat": true, "ohita": [[regex, regex], ...] pairs that need not meet, "liita": [[regex of the part, [x, y, z] of the end, regex of the target or "itse" for another stretch of the same part, mm of the tube that bends], ...]}
# saumat: where two parts met before ENNEN moved them they meet again, both by half, so that no gap opens in a vessel or nerve or between a vessel and the heart.
# Only the end moves, by the distance to the target. Computed from the model itself, nothing is measured from people.
import sys, re, json
import numpy as np, igl
import vaista as Q
from vaista import K, name
d = json.load(open(sys.argv[1])); S = {}
def shape(i):
    if i not in S: V, F, b = Q.mesh(i); C = igl.connected_components(igl.adjacency_matrix(F.astype(np.int64)))[1]; S[i] = [V.copy(), F.astype(np.int64), b, C]
    return S[i]
def part(rx, p): # the part with that name that comes nearest
    L = [i for i in K.P if re.search(rx, name(i)) and len(K.v(i))]; assert L, rx; return min(L, key=lambda i: np.linalg.norm(shape(i)[0] - p, axis=1).min())
def end(i, p): # the stretch that ends there, how far its points are along it and the middle of its end
    V, F, _, C = shape(i); e = np.linalg.norm(V - p, axis=1); k = e.argmin(); c = C == C[k]; r = max(e[k]*1.6, 1); q = c & (e < r); return c, np.linalg.norm(V - V[q].mean(0), axis=1), V[q].mean(0)
for rx, p, to, R in d.get('liita', []):
    p = np.array(p, float); i = part(rx, p); c, e, m = end(i, p); V = S[i][0]; T = V[~c] if to == 'itse' else shape(part(to, p))[0]; g = np.linalg.norm(T - m, axis=1); g = T[g < g.min() + 1.2].mean(0); w = np.where(c, np.clip(1 - e/R, 0, 1), 0); w = w*w*(3 - 2*w); S[i][0] = V + w[:, None]*(g - m); print(name(i), p, 'liittyi, siirtyi %.1f mm' % np.linalg.norm(g - m))
if d.get('saumat'):
    from scipy.spatial import cKDTree
    kinds = {'artery': 1, 'vein': 2, 'nervep': 3, 'heart': 0}; same = lambda i, j: {kinds[K.P[i]['s']], kinds[K.P[j]['s']]} != {0, 3} and (kinds[K.P[i]['s']] in (0, kinds[K.P[j]['s']]) or not kinds[K.P[j]['s']]) and not any(re.search(a, name(i)) and re.search(b, name(j)) or re.search(a, name(j)) and re.search(b, name(i)) for a, b in d.get('ohita', [])); ids = [i for i in K.P if K.P[i]['s'] in kinds and len(K.v(i))]; A = {i: np.unique(K.v(i).round(3), axis=0).astype(float) for i in ids}
    ids = [i for i in ids if len(shape(i)[0]) == len(A[i])]; T = {i: cKDTree(A[i]) for i in ids}; go = [i for i in ids if np.abs(S[i][0] - A[i]).max() > .02]; two = []
    for i in ids:
        for j in ids:
            if i < j and same(i, j) and (i in go or j in go) and (A[i].min(0) < A[j].max(0) + 1).all() and (A[j].min(0) < A[i].max(0) + 1).all():
                g, k = T[j].query(A[i], distance_upper_bound=.7); m = np.flatnonzero(np.isfinite(g))
                if len(m) >= 6: two.append((i, j, m, k[m]))
    for it in range(8):
        fix = {}; worst = 0
        for i, j, m, k in two:
            a, b = S[i][0][m] - A[i][m], S[j][0][k] - A[j][k]; e = (b - a)/2; worst = max(worst, np.linalg.norm(2*e, axis=1).max())
            if not it and np.linalg.norm(2*e, axis=1).max() > .3: print(name(i), '|', name(j), 'sauma aukesi %.1f mm' % np.linalg.norm(2*e, axis=1).max(), len(m))
            fix.setdefault(i, []).append((S[i][0][m], e)); fix.setdefault(j, []).append((S[j][0][k], -e))
        print('saumojen suurin ero %.2f mm' % worst)
        for i, L in fix.items(): S[i][0] = S[i][0] + Q.field(S[i][0], np.concatenate([x[0] for x in L]), np.concatenate([x[1] for x in L]), 8)
for i, (V, F, b, _) in S.items():
    if np.abs(V - Q.mesh(i)[0]).max() > .02: Q.NEW[i] = V[b]
Q.write(sys.argv[2])
