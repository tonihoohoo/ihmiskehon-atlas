"""Vessels and nerves follow the muscles in gentle curves: python3 suonet_loiviksi.py <work folder> [mm]
How far each place moved is averaged with the places within about so many mm (14) in vessels or nerves of the same kind, so that no kink or cut is left, a tube stays round and joints stay joined. The arms and what moved less than 0.3 mm go back to the model as it was. The top end of the sartorius too, because it is attached where it always was."""
import json, sys, numpy as np
from scipy.spatial import cKDTree
W = sys.argv[1]; R = float(sys.argv[2]) if len(sys.argv) > 2 else 14.; M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); D = X - X0; cut = lambda m: slice(m['v0'], m['v0'] + m['v'])
for kind in ('artery', 'vein', 'nervep'):
    k = []
    for m in M:
        if m['s'] != kind: continue
        d = np.linalg.norm(D[cut(m)], axis=1)
        if d.max() < .3 or m['n'].startswith(('Käden', 'Keskihermo', 'Kyynär', 'Värttinä', 'Lannevaltimot', 'Lannelaskimot', 'Lisämunuais')): D[cut(m)] = 0; k.append(np.arange(m['v0'], m['v0'] + m['v']) if m['n'].startswith('Lanne') else np.zeros(0, int)); continue
        k.append(np.arange(m['v0'], m['v0'] + m['v']))
    k = np.concatenate(k); g, first, back = np.unique(np.round(X0[k]/2.5), axis=0, return_index=True, return_inverse=True); back = back.reshape(-1); n = np.bincount(back)[:, None] # one point for each 2.5 mm cube
    p, d = (np.stack([np.bincount(back, a[k][:, c]) for c in range(3)], 1)/n for a in (X0, D)); T = cKDTree(p); L = T.query_ball_point(p, 2*R)
    s = np.array([(lambda w: (w[:, None]*d[j]).sum(0)/w.sum())(np.exp(-((p[j] - p[i])**2).sum(1)/R**2)) for i, j in enumerate(L)])
    r, j = T.query(X0[k], k=6); w = np.exp(-(r/3.)**2) + 1e-9; w /= w.sum(1)[:, None]; D[k] = np.einsum('ij,ijk->ik', w, s[j])
for m in M:
    if m['n'] == 'Räätälinlihas': D[cut(m)] *= np.clip((895 - X0[cut(m)][:, 2])/45, 0, 1)[:, None]
(X0 + D).tofile(W + '/x1')
