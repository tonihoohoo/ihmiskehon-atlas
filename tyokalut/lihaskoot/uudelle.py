# uudelle.py <old work folder> <new work folder>: the finished result (x1) onto a newer main. The own muscles take the finished shape, a part somebody else has changed since
# keeps the newer shape and gets the same displacement, and everything else is the newer main as it is.
import sys, json, numpy as np
from scipy.spatial import cKDTree
A, B = sys.argv[1:3]
load = lambda W, f: np.fromfile(W + '/' + f).reshape(-1, 3)
old = {(p['id'], p['e']): p for p in json.load(open(A + '/osat.json'))}
x, x1, n = load(A, 'x'), load(A, 'x1'), load(B, 'x'); out = n.copy()
for p in json.load(open(B + '/osat.json')):
    q = old.get((p['id'], p['e'])); s = slice(p['v0'], p['v0'] + p['v'])
    if q is None: print('uusi', p['n'], p['e']); continue
    r = slice(q['v0'], q['v0'] + q['v']); same = q['v'] == p['v']; gone = np.abs(x1[r] - x[r]).max() > .02
    if not gone: continue
    if not same: # other corners: the displacement of the nearest old ones
        d, i = cKDTree(x[r]).query(n[s], k=6); w = 1/(d + .3)**2; w /= w.sum(1)[:, None]; out[s] = n[s] + np.einsum('ij,ijk->ik', w, (x1[r] - x[r])[i]); print('eri pisteet, siirtymä lähimmistä:', p['n'], p['e'], q['v'], p['v']); continue
    moved = np.abs(n[s] - x[r]).max()
    out[s] = n[s] + (x1[r] - x[r]) if moved > .02 else x1[r]
    if moved > .02: print('muuttunut mainissa %.1f mm' % moved, p['n'], p['e'])
out.tofile(B + '/x1')
