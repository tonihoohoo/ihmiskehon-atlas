# A thin sheet with stepped edges is drawn again with smooth ones (issue 230): seen from its flat side the outline is smoothed, and so are its upper and lower surface, each for itself, so the thickness stays.
# RAW=raw/ python3 tyokalut/luut/kalvo.py kalvot.json ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/   (needs manifold3d, as siteet.py does)
# kalvot.json: {id: {"suunta": [x, y, z] from which it is seen as flat (found from the shape if left out), "reuna": how strongly the outline is smoothed in mm (1.5), "pinta": the surfaces (1), "kolmioita": at most (as many as before)}, ...}
# Computed from the model itself, nothing is measured from people.
import sys, os, json, numpy as np, igl
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt, label
from siteet import K, weld, solid, normals, inside
H = .3
def part(i, o):
    X, F = weld(i); X, F = X.astype(float), F.astype(np.int64); mid = X.mean(0); T = X[F]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); a = np.linalg.norm(fn, axis=1)
    c = np.array(o['suunta'], float) if 'suunta' in o else np.linalg.eigh((fn/np.maximum(a, 1e-9)[:, None]).T @ fn)[1][:, 2]; c /= np.linalg.norm(c); u = np.cross(c, [0, 1, 0] if abs(c[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); R = np.stack([u, np.cross(c, u), c]); X = (X - mid) @ R.T
    lo = X.min(0) - 4; n = ((X.max(0) + 4 - lo)/H).astype(int) + 1; ax = [lo[k] + H*np.arange(n[k]) for k in range(3)]; top, low = np.full(n[:2], np.nan), np.full(n[:2], np.nan); twice = 0; two = np.zeros(n[:2], bool)
    V = X; fz = H/2; zz = np.arange(lo[2], X[:, 2].max() + 4, fz); P2 = np.stack(np.meshgrid(ax[0], ax[1], indexing='ij'), -1).reshape(-1, 2); near = cKDTree(np.r_[X[:, :2], X[F].mean(1)[:, :2]]).query(P2)[0] < 3; idx = np.flatnonzero(near)
    for k in range(0, len(idx), 4000):
        q = idx[k:k + 4000]; g = np.c_[np.repeat(P2[q], len(zz), 0), np.tile(zz, len(q))]; d = inside(g, X, F)[0].reshape(len(q), -1)
        for r, w in zip(q, d):
            on = w > 0
            if not on.any(): continue
            s = np.flatnonzero(np.diff(np.r_[0, on, 0])); s = s.reshape(-1, 2); t = np.argmax(s[:, 1] - s[:, 0]); twice += len(s) > 1; e0, e1 = s[t][0], s[t][1] - 1; e = np.unravel_index(r, n[:2]); two[e] = len(s) > 1; low[e] = zz[e0] - fz*w[e0]/max(w[e0] - w[e0 - 1], 1e-6); top[e] = zz[e1] + fz*w[e1]/max(w[e1] - w[e1 + 1], 1e-6)
    M = np.isfinite(top); m = gaussian_filter(M.astype(float), o.get('reuna', 1.5)/H); near = distance_transform_edt(~M, return_indices=True)[1]; edge = distance_transform_edt(M)*H; s = o.get('pinta', 1)/H
    core = M & ~two & (edge > min(1., .6*edge.max())); src = distance_transform_edt(~core, return_indices=True)[1]; far = distance_transform_edt(~core)*H; src = np.where(far < 2.2, src, near) # at the rim the old sheet runs out to nothing: the thickness is taken from a little further in
    up, dn = [gaussian_filter(q[src[0], src[1]], s) for q in (top, low)]; c0 = (up + dn)/2; gx, gy = np.gradient(m, H); side = (m - .5)/np.maximum(np.hypot(gx, gy), .04); slope = 1/np.sqrt(1 + sum(q**2 for q in np.gradient(c0, H)))
    th = np.maximum(up - dn, .75/slope); b, q = label(m > .5); size = np.bincount(b.ravel()); side[(b > 0) & (size[b] < .02*size[1:].max())] = -1
    nz = int((zz[-1] - zz[0])/(H*.7)); z = zz[0] + H*.7*np.arange(nz); f = np.minimum((th[None]/2 - np.abs(z[:, None, None] - c0[None]))*slope[None], np.clip(side, -2, 2)[None]) # height, u, v
    g = np.stack(np.meshgrid(z, ax[1], ax[0], indexing='ij'), -1)[..., ::-1].reshape(-1, 3); f = f.transpose(0, 2, 1); f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -1; Y, E = igl.marching_cubes(f.ravel(), g, int(n[0]), int(n[1]), nz, 0.)[:2]; B = solid(Y, E)
    if B.volume() < 0: B = solid(Y, E[:, ::-1])
    D = sorted(B.decompose(), key=lambda q: -q.volume()); B = D[0]; tol = .02; room = o.get('kolmioita', len(F)); B = B.simplify(tol)
    while B.num_tri() > room and tol < .2: tol += .01; B = B.simplify(tol)
    q = B.to_mesh(); Y, G = np.array(q.vert_properties, float)[:, :3] @ R + mid, np.array(q.tri_verts, np.int64); j = cKDTree(K.v(i)).query(Y)[1]; raw = K.r(i)[j].copy(); raw[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[:, 8:11] = np.round(normals(Y, G)*127).astype(np.int8).view(np.uint8); W = raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo; v0 = solid(*(lambda a, b: (a.astype(float), b.astype(np.int64)))(*weld(i)))
    return dict(id=i, V=W.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(i)[j].ravel().tolist(), F=G.ravel().tolist(), virhe=[0, .5], t={}), 'suunta %s, tilavuus %.0f -> %.0f mm3, irtopaloja pois %d (%.1f mm3), kaksinkertaisia kohtia %.1f %%, kolmioita %d -> %d (%.2f mm)' % (c.round(2).tolist(), abs(v0.volume()) if v0 else 0, B.volume(), len(D) - 1, sum(q.volume() for q in D[1:]), 100*twice/M.sum(), len(F), len(G), tol)
if __name__ == '__main__':
    os.makedirs(sys.argv[2], exist_ok=True)
    for i, o in json.load(open(sys.argv[1])).items(): r, log = part(i, o); json.dump(r, open(os.path.join(sys.argv[2], i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], '|', log, flush=True)
