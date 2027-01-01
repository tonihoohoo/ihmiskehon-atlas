# A thick trunk (aorta) drawn as one smooth tube (issue 189): RAW=raw/ python3 tyokalut/luut/runko.py ulos/ alempi+ylempi …
# Parts joined with + are measured as one, from the lowest up, so that they meet with the same width and direction. The middle line and the width come from level sections of the old surface; lumps and tears that stand out of it for a short way are left out by a running median. Thin twigs of the same part are drawn again with suoni.py.
# With "alin=pyorea" the lower end keeps its own width where it runs out (the fork of the aorta).
import sys, numpy as np, trimesh, igl
from scipy.ndimage import median_filter, gaussian_filter1d
from scipy.spatial import ConvexHull
from vaista import K, mesh
import pyorista as PY, suoni
STEP, SIDES, WIDE, SOFT, END, FULL = 1.5, 32, 21, 4, 9, .95 # mm between the sections, corners around, sections in the median and in the smoothing, mm at a cut end that are not measured, share of the hull that is vessel (the hull also takes in the hollows between lumps)
def sections(i):
    X, F, _ = mesh(i); X = X.astype(float); m = trimesh.Trimesh(X, F, process=False); lo, hi = X[:, 2].min(), X[:, 2].max(); zs = np.linspace(lo, hi, int((hi - lo)/STEP) + 1); C, R = [], []
    for z in np.clip(zs, lo + .05, hi - .05): # the hull of the section, without the twigs: its middle and its half width
        s = trimesh.intersections.mesh_plane(m, [0, 0, 1], [0, 0, z]).reshape(-1, 3)[:, :2]; c = np.median(s, axis=0); d = np.linalg.norm(s - c, axis=1); s = s[d < 1.5*np.median(d) + 1]; h = ConvexHull(s); p = s[h.vertices]; q = np.roll(p, -1, axis=0); w = p[:, 0]*q[:, 1] - q[:, 0]*p[:, 1]; C.append(((p + q)*w[:, None]).sum(0)/(3*w.sum())); R.append(np.sqrt(h.volume/np.pi))
    return zs, np.array(C), np.array(R)
def line(z, v, ok, go=1): # the running median of the good sections, straight on over the others, smoothed without pulling the ends in
    k = np.flatnonzero(ok); m = median_filter(v[k], WIDE, mode='nearest'); out = np.interp(z, z[k], m); n = int(24/STEP)
    for a, b, far in ((k[0], k[:n], z < z[k[0]]), (k[-1], k[-n:], z > z[k[-1]])): out[far] = out[a] + go*np.polyfit(z[b], out[b], 1)[0]*(z[far] - z[a])
    e = 6*SOFT; pad = np.r_[2*out[0] - out[e:0:-1], out, 2*out[-1] - out[-2:-e - 2:-1]]; return gaussian_filter1d(pad, SOFT)[e:-e]
def trunk(ids, runs_out):
    S = [sections(i) for i in ids]; z = np.concatenate([s[0] for s in S]); C = np.vstack([s[1] for s in S]); R = np.concatenate([s[2] for s in S]); ok = np.concatenate([(s[0] - s[0][0] > END) & (s[0][-1] - s[0] > END) for s in S]); z = z + np.arange(len(z))*1e-9
    x, y, r = line(z, C[:, 0], ok), line(z, C[:, 1], ok), line(z, R*FULL, ok, 0)
    if runs_out: r = gaussian_filter1d(np.minimum(r, np.where(z < z[0] + 2*END, R, 99)), 1, mode='nearest')
    at = 0
    for i, s in zip(ids, S):
        n = len(s[0]); k = slice(at, at + n); at += n; P = np.stack([x[k], y[k], s[0]], 1)
        if at < len(z): P[-1, :2] = (x[at - 1] + x[at])/2, (y[at - 1] + y[at])/2; r[at - 1] = r[at] = (r[at - 1] + r[at])/2
        if k.start: P[0, :2] = (x[k.start - 1] + x[k.start])/2, (y[k.start - 1] + y[k.start])/2
        q = r[k]; a = np.arange(SIDES)*2*np.pi/SIDES; V = np.vstack([p + np.c_[np.cos(a)*w, np.sin(a)*w, 0*a] for p, w in zip(P, q)] + [P[:1], P[-1:]]); j = np.arange(SIDES); J = (j + 1) % SIDES; G = []
        for l in range(n - 1): u, v = l*SIDES + j, l*SIDES + J; G += [np.c_[u, v, v + SIDES], np.c_[u, v + SIDES, u + SIDES]]
        G = np.vstack(G + [np.c_[0*j + n*SIDES, J, j], np.c_[0*j + n*SIDES + 1, (n - 1)*SIDES + j, (n - 1)*SIDES + J]]).astype(np.int64); print(i, K.P[i]['n'], 'säde', q.min().round(1), q.max().round(1), 'ehjä', trimesh.Trimesh(V, G, process=False).is_watertight); yield i, V, G, P, q
def twigs(i, P, q): # the thin ways of the old surface that leave the trunk
    W = []
    for p, w in suoni.read(i):
        if w.max() > 2: continue
        o = np.array([np.linalg.norm(a[:2] - [np.interp(a[2], P[:, 2], P[:, 0]), np.interp(a[2], P[:, 2], P[:, 1])]) - np.interp(a[2], P[:, 2], q) for a in p]); k = np.flatnonzero(o > -2)
        if o.max() > 6: p, w = p[k], w[k].copy(); g = np.abs(np.arange(len(p)) - o[k].argmax()); W.append((p, np.minimum(w, w*np.clip(.35 + g*.05, 0, 1))))
    if not W: return None
    Y, G = suoni.field(W); vol = np.einsum('ij,ij->i', Y[G[:, 0]], np.cross(Y[G[:, 1]], Y[G[:, 2]])).sum(); G = G[:, ::-1] if vol < 0 else G; r = igl.qslim(Y, G.astype(np.int32), int(6*sum(np.linalg.norm(np.diff(p, axis=0), axis=1).sum() for p, _ in W))); print('  haaroja', len(W)); return np.ascontiguousarray(r[0]), np.ascontiguousarray(r[1]).astype(np.int64)
if __name__ == '__main__':
    for a in [a for a in sys.argv[2:] if '=' not in a]:
        for i, V, G, P, q in trunk(a.split('+'), 'alin=pyorea' in sys.argv):
            t = twigs(i, P, q)
            if t: G = np.vstack([G, t[1] + len(V)]); V = np.vstack([V, t[0]])
            PY.save(sys.argv[1], i, V, G)
