"""Evens out the small bumps and grooves that moving has left on the muscles, to the smoothness of a measured body; the size stays. python3 silota.py <work folder> <file> [rounds]

Each point moves only across the surface, towards the plane of the surface within a few millimetres (Taubin: in, and back out, so that the muscle does not shrink).
At thin edges the move from the old place is evened out instead, and edges stay as edges, since only what faces the same way counts. What has not moved from the old model stays, and so do the places where the muscle is fixed to a bone."""
import json, sys
import numpy as np
from scipy.spatial import cKDTree
W, F = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'x1'; ROUNDS = int(sys.argv[3]) if len(sys.argv) > 3 else 12; MOST = 3. # mm
FOLDS = ('Ulompi reisilihas',) # its thin edge at the back of the femur folds when it is laid round the bone
M = json.load(open(W + '/osat.json')); X0 = np.fromfile(W + '/x').reshape(-1, 3); X = np.fromfile(W + '/' + F).reshape(-1, 3); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(np.int64)
cut = lambda m: slice(m['v0'], m['v0'] + m['v']); hard = [X0[cut(m)] for m in M if m['s'] in ('bone', 'cart')]; BONE = cKDTree(np.concatenate(hard)); ramp = lambda q: np.clip(q, 0, 1)**2*(3 - 2*np.clip(q, 0, 1))
def normals(p, t):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); n = np.stack([sum(np.bincount(t[:, k], f[:, i], len(p)) for k in range(3)) for i in range(3)], 1); a = np.linalg.norm(n, axis=1); return n/np.maximum(a, 1e-9)[:, None], a/6 # the area that belongs to a point
size = lambda p, t: np.einsum('ij,ij->i', p[t[:, 0]], np.cross(p[t[:, 1]], p[t[:, 2]])).sum()/6
def one(m):
    R = 14. if m['n'] == 'Iso pakaralihas' else 7. # a wide, even muscle with large triangles
    k = cut(m); t = T[m['f0']:m['f0'] + m['f']]; t = t - (m['v0'] if t.min() >= m['v0'] and t.max() >= m['v'] else 0)
    _, i, back = np.unique(np.round(X0[k], 3), axis=0, return_index=True, return_inverse=True); back = back.reshape(-1); p = X[k][i].copy(); t = back[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    went = ramp((np.linalg.norm(p - X0[k][i], axis=1) - .2)/1.); free = went*(.15 + .85*ramp((BONE.query(X0[k][i])[0] - 1)/4)); v0 = size(p, t); first = p.copy(); x0 = X0[k][i]
    near, j = cKDTree(x0).query(x0, k=240, distance_upper_bound=20.); ok = np.isfinite(near); r = np.repeat(np.arange(len(p)), 240).reshape(j.shape)[ok]; j = j[ok]; a = normals(x0, t)[1]; g = np.exp(-(near[ok]/7.)**2/2)*np.maximum(a[j], 1e-6); all_ = np.bincount(r, g, len(p))
    for turn in range(4 if m['n'] in FOLDS else 0): # a thin edge moves as one: there the move itself is evened out, so that it does not fold
        n = normals(p, t)[0]; D = p - x0; mean = np.stack([np.bincount(r, g*D[j, q], len(p))/all_ for q in range(3)], 1); thin = np.bincount(r, g*((n[r]*n[j]).sum(1) < 0), len(p))/all_; p += (mean - D)*(went*ramp(3*thin))[:, None]
    d = p - first; q = np.linalg.norm(d, axis=1); p = first + d*(2*MOST*np.tanh(q/MOST/2)/np.maximum(q, 1e-9))[:, None]; old = p.copy()
    for turn in range(ROUNDS*2):
        n, a = normals(p, t)
        if turn % 6 == 0: # neighbours, as pairs
            tree = cKDTree(p); near, j = tree.query(p, k=64, distance_upper_bound=R); ok = np.isfinite(near); r = np.repeat(np.arange(len(p)), 64).reshape(j.shape)[ok]; j = j[ok]; g = np.exp(-(near[ok]/R*2)**2/2)
        c = (n[r]*n[j]).sum(1); w = g*np.clip((c - .2)/.5, 0, 1)*np.maximum(a[j], 1e-6); thin = np.bincount(r, g*(c < 0), len(p))/np.bincount(r, g, len(p)); h = np.bincount(r, w*((p[j] - p[r])*n[r]).sum(1), len(p))/np.maximum(np.bincount(r, w, len(p)), 1e-9)
        p += n*(h*free*np.clip(1 - 5*thin, 0, 1)*(.6 if turn % 2 == 0 else -.62))[:, None]
    d = p - old; q = np.linalg.norm(d, axis=1); p = old + d*(np.minimum(q, MOST*np.tanh(q/MOST))/np.maximum(q, 1e-9))[:, None]; n, a = normals(p, t); dv = v0 - size(p, t); p += n*(free*dv/max((a*free).sum(), 1e-6))[:, None]
    d = np.linalg.norm(p - first, axis=1); X[k] = p[back]; return d
if __name__ == '__main__':
    for m in M:
        if m['s'] == 'muscle' and m['liikkuu'] and np.abs(X[cut(m)] - X0[cut(m)]).max() > 1: d = one(m); print(m['n'], m['e'], 'siirto keskimäärin %.2f, enintään %.1f mm' % (d.mean(), d.max()))
    X.tofile(W + '/' + F)
