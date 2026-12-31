"""After koko.py: the iliotibial tract and the tendon of the quadriceps lie on the new muscles as they lay on the old ones. python3 peite.py <work folder>

Every point keeps its distance to the nearest muscle. The move is even over the sheet (8 mm), and nothing moves at the bones."""
import json, sys
import numpy as np
from scipy.spatial import cKDTree
W = sys.argv[1]; M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(np.int64); MOST = 14. # mm
NAMES = {n for g in json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat'].values() for n in g[0]}; cut = lambda m: slice(m['v0'], m['v0'] + m['v']); ramp = lambda q: np.clip(q, 0, 1)**2*(3 - 2*np.clip(q, 0, 1)); BONE = cKDTree(np.concatenate([X0[cut(m)] for m in M if m['s'] in ('bone', 'cart')]))
def surface(X, L): # the muscles as points about 2.5 mm apart, with the way out
    P, N = [], []
    for m in L:
        A = X[cut(m)][T[m['f0']:m['f0'] + m['f']]]; n = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); a = np.linalg.norm(n, axis=1); out = 1 if np.einsum('ij,ij->i', A[:, 0], np.cross(A[:, 1], A[:, 2])).sum() > 0 else -1; A, n, a = A[a > 1e-6], n[a > 1e-6]*out, a[a > 1e-6]; c = np.ceil(np.sqrt(a/6)).astype(int).clip(1, 12)
        for q in np.unique(c): u = np.array([[(i + 1/3)/q, (j + 1/3)/q] for i in range(q) for j in range(q - i)]); B = A[c == q]; P.append((B[:, None, 0] + u[None, :, :1]*(B[:, None, 1] - B[:, None, 0]) + u[None, :, 1:]*(B[:, None, 2] - B[:, None, 0])).reshape(-1, 3)); N.append(np.repeat(n[c == q]/a[c == q][:, None], len(u), 0))
    P, N = np.concatenate(P), np.concatenate(N); tree = cKDTree(P)
    def far(p): r, i = tree.query(p, k=4); w = 1/(r + .5)**2; w /= w.sum(1)[:, None]; n = (N[i]*w[..., None]).sum(1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-6)[:, None]; return ((p[:, None] - P[i])*n[:, None]).sum(2).dot(np.ones(4))/4, r[:, 0], n
    return far
for side in 'RL':
    L = [m for m in M if m['s'] == 'muscle' and m['e'] == side and m['n'] in NAMES]; old, new = surface(X0, L), surface(X, L)
    for m in M:
        if m['s'] != 'lig' or not m['liikkuu'] or m['e'] != side: continue
        x = X0[cut(m)]; s0, r0, _ = old(x); aim = np.clip(s0, -.5, None); free = ramp((x[:, 2] - 445)/40)*ramp((BONE.query(x)[0] - 1)/5); hold = ramp((16 - r0)/8); near, i = cKDTree(x).query(x, k=160, distance_upper_bound=22.); g = np.where(np.isfinite(near), np.exp(-np.minimum(near, 99)**2/(2*8.**2)), 0); D = np.zeros_like(x)
        for turn in range(60):
            s, r, n = new(x + D); e = np.where(s < aim, aim - s, (aim - s)*.7); D += n*(np.clip(e, -3, 3)*hold)[:, None]; w = g*np.r_[hold + .05, 0][i]; D = (np.r_[D, np.zeros((1, 3))][i]*w[..., None]).sum(1)/w.sum(1)[:, None]*free[:, None]; q = np.linalg.norm(D, axis=1); D *= np.minimum(1, MOST/np.maximum(q, 1e-9))[:, None]
        s = new(x + D)[0]; X[cut(m)] = x + D; print(m['n'], side, 'siirto keskimäärin %.1f, enintään %.1f mm; lihaksen sisällä yli 1 mm ennen %.1f %%, nyt %.1f %%' % (np.linalg.norm(D, axis=1).mean(), np.linalg.norm(D, axis=1).max(), (s0 < -1).mean()*100, (s < -1).mean()*100))
# what sticks out through the tract from under it goes back under it
for side in 'RL':
    b = next(m for m in M if m['n'] == 'Suoliluu-sääriside' and m['e'] == side); t = T[b['f0']:b['f0'] + b['f']]; out = np.array([-1. if side == 'R' else 1., 0, 0])
    def sheet(X): # its inner side: points and the way in
        x = X[cut(b)]; A = x[t]; n = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); a = np.linalg.norm(n, axis=1); n /= np.maximum(a, 1e-9)[:, None]; n *= 1 if np.einsum('ij,ij->i', A[:, 0], np.cross(A[:, 1], A[:, 2])).sum() > 0 else -1; k = (a > 1e-6) & (n@out < -.3); P = np.concatenate([A[k].mean(1), (A[k][:, 0]*2 + A[k][:, 1] + A[k][:, 2])/4, (A[k][:, 1]*2 + A[k][:, 0] + A[k][:, 2])/4, (A[k][:, 2]*2 + A[k][:, 1] + A[k][:, 0])/4]); N = np.tile(n[k], (4, 1)); tree = cKDTree(P)
        def far(p): r, i = tree.query(p, k=4); v = p[:, None] - P[i]; h = (v*N[i]).sum(2); flat = np.sqrt(np.maximum((v**2).sum(2) - h**2, 0)); return h.mean(1), flat[:, 0], N[i[:, 0]]
        return far
    old, new = sheet(X0), sheet(X)
    for m in M:
        if m['s'] != 'muscle' or m['e'] != side or m['n'] not in ('Ulompi reisilihas', 'Iso pakaralihas', 'Keskimmäinen pakaralihas'): continue
        x0, x = X0[cut(m)], X[cut(m)]; s0, f0, _ = old(x0); may = (s0 > -.3) | (f0 > 4) | (np.abs(s0) > 12); first = x.copy(); count = 0
        for turn in range(12):
            s, f, n = new(x); k = np.where(may & (s < .1) & (s > -10) & (f < 4))[0]; count = max(count, len(k))
            if not len(k): break
            r, i = cKDTree(x[k]).query(x, k=min(8, len(k)), distance_upper_bound=12.); r = r.reshape(len(x), -1); i = i.reshape(len(x), -1); w = np.where(np.isfinite(r), np.exp(-np.minimum(r, 99)**2/(2*4.**2)), 0); v = np.r_[n[k]*(.3 - s[k])[:, None], np.zeros((1, 3))][i]; q = w.sum(1); x = x + (v*w[..., None]).sum(1)/np.maximum(q, 1e-9)[:, None]*w.max(1)[:, None]
        X[cut(m)] = x; print(m['n'], side, 'peitinkalvon läpi', count, 'pistettä, siirto enintään %.1f mm, jäi %d' % (np.linalg.norm(x - first, axis=1).max(), len(k)))
# in the fold of the groin the skin folds over itself in a deep squat: there the tops of the two muscles next to it lie a little further out and back
for m in M:
    if m['s'] != 'muscle' or m['n'] not in ('Hoikkalihas', 'Pitkä lähentäjälihas'): continue
    x = X[cut(m)]; a = abs(x[:, 0]); z = x[:, 2]; w = ramp((z - 715)/20)*ramp((775 - z)/20)*ramp((40 - a)/10) if m['n'] == 'Hoikkalihas' else ramp((z - 680)/20)*ramp((748 - z)/18)*ramp((45 - a)/12); X[cut(m)] = x + w[:, None]*np.stack([np.sign(x[:, 0])*(3. if m['n'] == 'Hoikkalihas' else 4.), np.full(len(x), 0. if m['n'] == 'Hoikkalihas' else 3.), np.zeros(len(x))], 1)
X.tofile(W + '/x1')
