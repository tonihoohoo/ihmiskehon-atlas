"""The muscles stay attached where they were attached. python3 kiinni.py <work folder> [the file it corrects]

Where the surface of a muscle lay on a bone (within 1 mm) and has now come off it, it goes back to its old place on the bone. The way back fades out inside the muscle over 2.2 times its length, so that the surface does not fold."""
import json, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
W = sys.argv[1]; F = W + '/' + (sys.argv[2] if len(sys.argv) > 2 else 'x_paikat'); M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(f).reshape(-1, 3) for f in (W + '/x', F)); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(np.int64); TOUCH, OFF = 1., .5 # mm
NAMES = {n for g in json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat'].values() for n in g[0]}; ROUND = ('Keskimmäinen reisilihas', 'Sisempi reisilihas'); cut = lambda m: slice(m['v0'], m['v0'] + m['v']); ramp = lambda q: np.clip(q, 0, 1)**2*(3 - 2*np.clip(q, 0, 1)); P = []
for m in M: # the bones as points less than 1 mm apart
    if m['s'] not in ('bone', 'cart'): continue
    A = X0[cut(m)][T[m['f0']:m['f0'] + m['f']]]; A = A[(A[:, :, 2].min(1) < 1150) & (A[:, :, 2].max(1) > 380)]; c = np.ceil(np.sqrt(np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1))).astype(int).clip(1, 14)
    for q in np.unique(c): u = np.array([[(i + 1/3)/q, (j + 1/3)/q] for i in range(q) for j in range(q - i)]); B = A[c == q]; P.append((B[:, None, 0] + u[None, :, :1]*(B[:, None, 1] - B[:, None, 0]) + u[None, :, 1:]*(B[:, None, 2] - B[:, None, 0])).reshape(-1, 3))
BONE = cKDTree(np.concatenate(P)); lost = 0
for m in M:
    if m['s'] != 'muscle' or m['n'] not in NAMES or m['n'] in ROUND: continue # those two lie round the thigh bone and slide along it
    x0, x = X0[cut(m)], X[cut(m)]; d0, d = BONE.query(x0)[0], BONE.query(x)[0]; k = (d0 < TOUCH) & (d > d0 + OFF)
    if not k.any(): continue
    f = T[m['f0']:m['f0'] + m['f']]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = e[k[e].all(1)]; _, l = connected_components(coo_matrix((np.ones(len(e)), e.T), (len(x), len(x))), False); D = x - x0; keep = np.ones(len(x)); most = 0
    for c in np.unique(l[k]):
        i = np.where(k & (l == c))[0]; way = np.linalg.norm(D[i], axis=1); r, j = cKDTree(x0[i]).query(x0); keep = np.minimum(keep, ramp(r/np.maximum(2.2*way[j], 6))); most = max(most, way.max())
    X[cut(m)] = x0 + D*keep[:, None]; lost += k.sum(); print('%-36s %s irti %4d pistettä, siirto enintään %.1f mm, irti nyt %d' % (m['n'], m['e'], k.sum(), most, ((d0 < TOUCH) & (BONE.query(X[cut(m)])[0] > d0 + OFF)).sum()))
X.tofile(F); print('kiinni', lost)
