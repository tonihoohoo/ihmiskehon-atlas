"""After vaisto.py: a part that moved bends in a movement like the tissue at its new place. python3 painot.py <work folder>

The share of each bone changes evenly from place to place in the model. Every moved point keeps its own shares and adds what the place changed."""
import json, sys
import numpy as np
from scipy.spatial import cKDTree
W = sys.argv[1]; M = json.load(open(W + '/osat.json')); X0, X1 = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); w = np.fromfile(W + '/w', np.uint8).reshape(-1, 8); n = int(w[:, :4].max()) + 1; SK, HP = 14., 6. # mm
new = w.copy(); d = np.linalg.norm(X1 - X0, axis=1); soft = np.zeros(len(X0), bool)
def shares(k): D = np.zeros((len(k), n), np.float32); [np.add.at(D, (np.arange(len(k)), w[k, i]), w[k, 4 + i]/255.) for i in range(4)]; return D
skin = next(m for m in M if m['id'] == 'FMA7163'); S = np.arange(skin['v0'], skin['v0'] + skin['v']); hip = np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in M if m['s'] == 'bone' and m['n'].startswith('Lonkkaluu')]); HIP = cKDTree(X0[hip]); PELVIS = np.bincount(w[hip, 0]).argmax()
for side in ('R', 'L'):
    skin_ = S[(X0[S, 0] < 6) if side == 'R' else (X0[S, 0] > -6)]; SKIN = cKDTree(X0[skin_])
    field = np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in M if m['s'] == 'muscle' and m['e'] == side]); _, one = np.unique(np.round(X0[field]).astype(int), axis=0, return_index=True); field = field[one]; F = shares(field); tree = cKDTree(X0[field])
    def at(x): r, i = tree.query(x, k=16); q = 1/(r + 1)**2; q /= q.sum(1)[:, None]; return np.einsum('ij,ijk->ik', q.astype(np.float32), F[i])
    for m in M:
        if not m['liikkuu'] or m['s'] == 'fat': continue
        k = np.arange(m['v0'], m['v0'] + m['v']); k = k[(d[k] > .5) & ((X0[k, 0] < 0) == (side == 'R') if m['e'] not in ('R', 'L') else m['e'] == side)]
        if not len(k): continue
        # in the groin the muscles say too little about the vessels
        D = np.maximum(shares(k) + (at(X1[k]) - at(X0[k]))*(np.clip((d[k] - .5)/2, 0, 1)*(1 if m['s'] in ('muscle', 'lig') else np.clip((X0[k, 1] + 95)/20, 0, 1)))[:, None], 0); D /= D.sum(1)[:, None]
        fold = np.zeros((len(k), 1)) # in the fold of the groin a muscle keeps the shares it had at the same place
        if m['s'] == 'muscle': fold = np.clip(np.minimum.reduce([(55 - np.abs(X1[k, 0]))/15, (X1[k, 2] - 670)/20, (800 - X1[k, 2])/20]), 0, 1)[:, None]; r, i = cKDTree(X0[k0 := np.arange(m['v0'], m['v0'] + m['v'])]).query(X1[k], k=8); q = 1/(r + 1)**2; q /= q.sum(1)[:, None]; D = D*(1 - fold) + np.einsum('ij,ijk->ik', q.astype(np.float32), shares(k0[i].reshape(-1)).reshape(len(k), 8, n))*fold
        r, i = SKIN.query(X1[k], k=6); q = 1/(r + 1)**2; q /= q.sum(1)[:, None]; near = (np.clip((SK - r[:, 0])/(SK*.6), 0, 1)*np.clip(np.maximum.reduce([(np.abs(X1[k, 0]) - 50)/20, (670 - X1[k, 2])/20, (X1[k, 2] - 800)/20]), 0, 1))[:, None]; D = D*(1 - near) + np.einsum('ij,ijk->ik', q.astype(np.float32), shares(skin_[i].reshape(-1)).reshape(len(k), 6, n))*near # just under the skin it goes with the skin, but not in the fold of the groin
        if m['s'] == 'muscle': r = HIP.query(X1[k])[0]; near = np.clip((HP - r)/(HP*.7), 0, 1)[:, None]*(1 - fold); D *= 1 - near; D[:, PELVIS] += near[:, 0] # where it is attached to the pelvis it goes with the bone
        i = np.argsort(-D, axis=1, kind='stable')[:, :4]; v = np.take_along_axis(D, i, 1); v[v < .01] = 0; v = v/v.sum(1)[:, None]*255; q = np.floor(v).astype(int); rest = 255 - q.sum(1); o = np.argsort(-(v - q), axis=1, kind='stable')
        for a in range(4): q[np.arange(len(q)), o[:, a]] += rest > a
        new[k, :4] = np.where(q > 0, i, 0); new[k, 4:] = q
new.tofile(W + '/w1'); print('painot', int((new != w).any(1).sum()), 'pistettä')
