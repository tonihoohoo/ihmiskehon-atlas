# The step between two thick parts that go on in each other (issue 189): RAW=raw/ python3 tyokalut/luut/porras.py ulos/ alempi ylempi z [pituus] [yli]
# The upper end of the lower part takes the width, the place and the direction that the upper part has at height z, little by little over "pituus" mm (default 25), and goes on "yli" mm (default 2) inside it, so that no rim or gap is seen. The upper part and the rest of the lower one stay as they are.
import sys, os, json, numpy as np, trimesh
from scipy.spatial import cKDTree
from vaista import K, mesh
import pyorista as PY
BEND = float(os.environ.get('TAITTO', .5)); N = 72; ANG = np.arange(N)*2*np.pi/N - np.pi
def section(m, z, near, wide=None): # the middle and the outer edge by angle of the section nearest to a point
    s = m.section(plane_origin=[0, 0, z], plane_normal=[0, 0, 1])
    if s is None: return None
    d = [a for a in s.discrete if np.ptp(a, 0).max() > 3]
    if not d: return None
    a = min(d, key=lambda a: np.linalg.norm(a[:, :2].mean(0) - near) - .5*np.ptp(a, 0).max())[:, :2]; a = np.vstack([np.linspace(p, q, 8, endpoint=False) for p, q in zip(a[:-1], a[1:])]); c = (a.min(0) + a.max(0))/2; v = a - c; t = np.arctan2(v[:, 1], v[:, 0]); r = np.linalg.norm(v, axis=1); k = np.round((t + np.pi)/(2*np.pi)*N).astype(int) % N; e = np.array([r[k == j].max() if (k == j).any() else np.nan for j in range(N)]); g = np.isnan(e); e[g] = np.interp(ANG[g], ANG[~g], e[~g], period=2*np.pi); return c, e
if __name__ == '__main__':
    out, a, b, z = *sys.argv[1:4], float(sys.argv[4]); L = float(sys.argv[5]) if len(sys.argv) > 5 else 25; over = float(sys.argv[6]) if len(sys.argv) > 6 else 2; os.makedirs(out, exist_ok=True)
    X, F, _ = mesh(a); X = X.astype(float); F = F.astype(np.int64); Y, G, _ = mesh(b); B = trimesh.Trimesh(Y, G, process=False); far = X[F][:, :, 2].max(1) > z - L - 3
    V, H = trimesh.remesh.subdivide_to_size(X[F[far]].reshape(-1, 3), np.arange(3*far.sum()).reshape(-1, 3), 2.5) ; S = np.vstack([X, V]); T = np.vstack([F[~far], H + len(X)]); u, k = np.unique(S.round(3), axis=0, return_inverse=True); T = k.reshape(-1)[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; X, F = u, T
    A = trimesh.Trimesh(X, F, process=False); top = X[:, 2].max(); near = X[X[:, 2] > top - 1.5][:, :2].mean(0); c0, e0 = section(B, z, near); c1, _ = section(B, z + 4, c0); lean = (c1 - c0)/4
    zs = np.arange(z - L - 1, top - .4, 1.); S = []; at = near
    for h in zs[::-1]: s = section(A, h, at); at = s[0]; S.append(s)
    S = S[::-1]; C = np.array([s[0] for s in S]); E = np.array([s[1] for s in S]); E[-3:] = E[-4]; C[-3:] = C[-4]
    i = np.clip((X[:, 2] - zs[0]), 0, len(zs) - 1.001); j = i.astype(int); f = (i - j)[:, None]; c = C[j]*(1 - f) + C[j + 1]*f; v = X[:, :2] - c; t = (np.arctan2(v[:, 1], v[:, 0]) + np.pi)/(2*np.pi)*N; p = t.astype(int) % N; g = t - t.astype(int); q = (p + 1) % N; n = np.linalg.norm(v, axis=1); ea = E[j, p]*(1 - g) + E[j, q]*g; eb = e0[p]*(1 - g) + e0[q]*g
    own = np.polyfit(zs[-16:-4], C[-16:-4], 1)[0]; end = C[-4] + own*(z - zs[-4]); bend = BEND*(lean - own) # the middle line: from its own course to the place at the joint, turning part of the way towards the upper part
    new = z - 8; Z = X.copy(); up = X[:, 2] > new; Z[up, 2] = new + (X[up, 2] - new)*(z + over - new)/(top - new); s = np.clip((Z[:, 2] - (z - L))/L, 0, 1)[:, None]; w = s*s*(3 - 2*s); go = np.maximum(Z[:, 2] - z, 0)[:, None]
    shift = w*(c0 - end) + (s**3 - s**2)*L*bend + go*bend; wide = (w[:, 0]*(eb*(1 - .05*go[:, 0]/max(over, .1)) - ea))*np.minimum(n/ea, 1); far = n > 2.2*ea; Z[:, :2] += shift + v/(n[:, None] + 1e-9)*np.where(far, 0, wide)[:, None]
    print(a, K.P[a]['n'], '->', K.P[b]['n'], 'leveys', E[-1].mean().round(1), '->', e0.mean().round(1), 'siirtyi enintään %.1f mm' % np.linalg.norm(Z - X, axis=1).max()); PY.save(out, a, Z, F)
    p = os.path.join(out, a + '.json'); o = json.load(open(p)); r = np.array(o['raw'], np.uint8).reshape(len(Z), -1); d, j = cKDTree(K.v(a)).query(X); old = K.r(a)[j]; keep = X[:, 2] < top - 6; r[keep, 6:8] = old[keep, 6:8] # the shade of the furrows stays, as do the normals where nothing moved
    still = (np.linalg.norm(Z - X, axis=1) < 1e-3) & (d < .01) & ((old[:, 8:11].view(np.int8).astype(float)*r[:, 8:11].view(np.int8)).sum(1) > 0); r[still, 8:11] = old[still, 8:11]; o['raw'] = r.ravel().tolist(); json.dump(o, open(p, 'w'))
