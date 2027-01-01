# Vessels that run through a tendon, bone or ligament go around it in an arc: RAW=raw/ OHI="id,id" python3 tyokalut/luut/kaarelle.py ulos/ id …
# The old surface is kept and only shifted: each cross-section moves with its place on the course, so thickness and joints stay as they are, and branches come along. KAARI (5) is the longest shift in mm, OHIRAJA looks only below that height, VARO lists parts that the arc must not press into more than before, SALLI (.25) is the share of the radius that may still press into a neighbour.
# The new course follows general anatomy; nothing is measured from people.
import sys, os, numpy as np
from scipy.spatial import cKDTree
os.environ.setdefault('KAARI', '5'); os.environ.setdefault('LOIVUUS', '3.5')
from vaista import K, mesh
import hermo as H, pyorista as PY
from suoni import read
LET = float(os.environ.get('SALLI', .25)); STEP = H.STEP; unit = H.unit
def shift(i, wall, skin, care):
    W = [H.even(p, q) for p, q in read(i) if len(p) > 2]; W = [w for w in W if len(w[0]) > 5]; note = []; new = {}; hold = []
    for a, (p, q) in enumerate(W):
        h = []
        for e in (0, -1):
            d, b, k = min(((d := np.linalg.norm(P - p[e], axis=1))[k := int((d - Q).argmin())] - Q[k], b, k) for b, (P, Q) in enumerate(W) if b != a); h.append((b, k) if d < q[e] + .5 else None)
        hold.append(h)
    for a in sorted(range(len(W)), key=lambda a: -len(W[a][0])*np.median(W[a][1])): # stems first
        p, q = W[a][0].copy(), W[a][1]; l = np.arange(len(p))*STEP
        for e in (0, 1):
            if hold[a][e] and hold[a][e][0] in new: b, k = hold[a][e]; mv = new[b][k] - W[b][0][k]; x = l if e == 0 else l[::-1]; p = p + mv*(1 - np.clip(x/max(8, 4*np.linalg.norm(mv)), 0, 1)**2)[:, None]**2
        n, m = H.around(p, q*(1 - LET), wall, skin, care); note += m
        for e in (0, 1): # a joint that other ways have already settled stays
            if hold[a][e] and hold[a][e][0] in new: x = l if e == 0 else l[::-1]; n = p + (n - p)*np.clip(x/max(4, 3*np.linalg.norm(n - p, axis=1).max()), 0, 1)[:, None]
        new[a] = H.soft(n - W[a][0], 1.5) + W[a][0]
    V = K.v(i).astype(float); C = np.vstack([w[0] for w in W]); R = np.hstack([w[1] for w in W]); D = np.vstack([new[a] - W[a][0] for a in range(len(W))]); d, k = cKDTree(C).query(V, 24); g = d - R[k]; w = np.exp(-(g - g.min(1)[:, None])/.35); M = (D[k]*w[:, :, None]).sum(1)/w.sum(1)[:, None]
    U, q = np.unique(V.round(3), axis=0, return_inverse=True); q = q.reshape(-1); f = q[K.f(i)]; e = np.unique(np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0); m = np.zeros(U.shape); np.add.at(m, q, M); m /= np.bincount(q)[:, None]; deg = np.bincount(e.ravel(), minlength=len(U))[:, None]
    for _ in range(12): t = np.zeros(m.shape); np.add.at(t, e[:, 0], m[e[:, 1]]); np.add.at(t, e[:, 1], m[e[:, 0]]); m = .5*m + .5*t/deg # neighbours on the surface move alike, so nothing tears
    X = V + m[q]
    return X, note, np.linalg.norm(X - V, axis=1)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); wall = H.Wall(os.environ['OHI'].split(',')); care = H.Wall(os.environ['VARO'].split(',')) if os.environ.get('VARO') else None; s = H.Wall([k for k, p in K.P.items() if p['n'] == 'Iho' and len(K.v(k))]); skin = (lambda x: -s.room(x)) if s.M else None
    for i in sys.argv[2:]:
        X, note, far = shift(i, wall, skin, care); ok = [n for n in note if n[0] == 'ohi']; print(i, K.P[i]['n'], K.P[i]['e'], 'ohi', len(ok), ', ei mahdu', len(note) - len(ok), ', siirtyi enintään', round(float(far.max()), 1), 'mm, osuus pinnasta', round(float((far > .1).mean()), 2), flush=True)
        for n in note: print('   ', *n)
        PY.save(out, i, X, K.f(i).astype(np.int64))
