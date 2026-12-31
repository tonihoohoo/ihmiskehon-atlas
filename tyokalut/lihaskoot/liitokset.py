"""The last few places by hand, after viimeistele.sh: the lower leg stays, a joint of veins goes back to its old shape, a cut in a nerve does not widen, a hidden vein gets room. python3 liitokset.py <work folder>"""
import json, sys
import numpy as np
from scipy.spatial import cKDTree
W = sys.argv[1]; M = {(m['n'], m['e']): m for m in json.load(open(W + '/osat.json'))}; X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); T = np.fromfile(W + '/t', np.uint32).reshape(-1, 3)
cut = lambda n, e: slice(M[n, e]['v0'], M[n, e]['v0'] + M[n, e]['v']); ramp = lambda d, a, b: np.clip((b - d)/(b - a), 0, 1)[:, None]
def back(names, at, near, far, share=1): # the place goes back towards the old one
    for n, e in names: s = cut(n, e); X[s] += (X0[s] - X[s])*ramp(np.linalg.norm(X0[s] - at, axis=1), near, far)*share
def thinner(name, at, mm, far): # the surface of a muscle gives way
    m = M[name]; s = cut(*name); x = X[s]; t = T[m['f0']:m['f0'] + m['f']]; c = np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]]); n = np.zeros_like(x); [np.add.at(n, t[:, i], c) for i in range(3)]; _, i = np.unique(X0[s].round(3), axis=0, return_inverse=True); i = i.reshape(-1); q = np.zeros((i.max() + 1, 3)); np.add.at(q, i, n); n = q[i]; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
    p = x[np.linalg.norm(x - at, axis=1).argmin()]; ref = n[np.linalg.norm(x - at, axis=1).argmin()]; X[s] = x - n*mm*ramp(np.linalg.norm(x - p, axis=1), 2, far)*np.clip(n @ ref, 0, 1)[:, None]
back([(n, 'L') for n in ('Ulompi lonkkalaskimo', 'Reisilaskimo', 'Syvä reisilaskimo', 'Jalkavarren iso iholaskimo')], (39, -146, 817), 14, 32)
back([('Sisempi lonkkalaskimo haaroineen', 'R')], (-61, -36, 762), 8, 30, .75)
back([('Pakarahermot', 'L')], (64, -53, 847), 6, 16, .8)
thinner(('Harjannelihas', 'R'), (-71, -129, 780), 2.5, 16)
thinner(('Pitkä lähentäjälihas', 'L'), (33, -132, 706), 1.8, 14)
thinner(('Harjannelihas', 'R'), (-39, -130, 801), 1.2, 12)
for e in 'RL': s = cut('Suora reisilihas', e); X[s] += (X0[s] - X[s])*np.clip((480 - X0[s][:, 2])/30, 0, 1)[:, None] # its end lies on the kneecap
for n in ('Ulompi reisilihas', 'Sisempi reisilihas', 'Keskimmäinen reisilihas', 'Nelipäisen reisilihaksen jänne'):
    for e in 'RL': s = cut(n, e); X[s] += (X0[s] - X[s])*np.clip((475 - X0[s][:, 2])/30, 0, 1)[:, None]
low = np.clip((440 - X0[:, 2])/30, 0, 1)[:, None]; X += (X0 - X)*low # nothing changes in the lower leg
from scipy.sparse import coo_matrix
NAMES = {n for g in json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat'].values() for n in g[0]}; bone = np.concatenate([X0[m['v0']:m['v0'] + m['v']] for m in M.values() if m['s'] == 'bone']); tired = 0
for m in M.values(): # the surface goes to the bone where the muscle has always been attached, evenly
    if m['s'] == 'muscle' and m['n'] in NAMES:
        s = slice(m['v0'], m['v0'] + m['v']); _, first, one = np.unique(np.round(X0[s], 3), axis=0, return_index=True, return_inverse=True); one = one.reshape(-1); e = one[T[m['f0']:m['f0'] + m['f']]]; e = np.concatenate([e[:, [0, 1]], e[:, [1, 2]], e[:, [2, 0]]]); A = coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(first),)*2).tocsr(); deg = np.maximum(A.sum(1).A1, 1)[:, None]
        x0, x = X0[s][first], X[s][first]; old = cKDTree(x0); place = bone[old.query(bone, distance_upper_bound=1.2)[0] < 1.2]
        if not len(place): continue
        P = cKDTree(place)
        for _ in range(4):
            new = cKDTree(x); r, j = new.query(place); v = np.zeros_like(x); w = np.zeros(len(x)); k = (r > .5) & (r < 6); np.add.at(v, j[k], (place - x[j])[k]*(1 - .3/r[k])[:, None]); np.add.at(w, j[k], 1); v /= np.maximum(w, 1)[:, None]; w = (w > 0).astype(float)
            d, i = P.query(x); near = d < .5; W_ = w + near; u = v.copy(); c = W_[:, None].copy()
            for _ in range(4): u = .5*u + .5*(A @ u)/deg; c = .5*c + .5*(A @ c)/deg
            x = x + u/np.maximum(c, .25)*.8
        X[s] = x[one]; tired = max(tired, np.percentile(cKDTree(x).query(place)[0], 90))
s = cut('Kiveksen laskimopunos', 'R'); X[s] = X0[s]
X.tofile(W + '/x1'); print('liitokset, 90 %% kiinnityksistä lähempänä kuin %.1f mm' % tired)
