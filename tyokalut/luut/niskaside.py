# The nuchal ligament gets the rounded cord of its back edge, from the occipital bone to the tip of C7: RAW=raw/ python3 tyokalut/luut/niskaside.py ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# No measured thickness was found (issue 230), so the cord (3 mm wide) and the sheet (1 mm) follow common anatomical knowledge. The depth and the course are those of the old shape.
import sys, os, json, numpy as np, igl
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from siteet import K, weld, solid, normals, inside
ID, C7, WIDE, SHEET, H = 'selka_niska', 'FMA12525', 3., 1., .35
X, F = weld(ID); X, F = X.astype(float), F.astype(np.int64); V, G = weld(C7); V = V.astype(float); tip = V[V[:, 1].argmax()]
z = np.arange(X[:, 2].min() + 3, X[:, 2].max() - 1, 1.); y = np.arange(X[:, 1].min() - 1, X[:, 1].max() + 1, .25); x = np.arange(X[:, 0].min() - .5, X[:, 0].max() + .5, .1); line = []
for q in z:
    g = np.stack(np.meshgrid(x, y, indexing='ij'), -1).reshape(-1, 2); d = inside(np.c_[g, np.full(len(g), q)], X, F)[0]; on = g[d > 0]
    if len(on): b = on[on[:, 1] > on[:, 1].max() - 1.5]; line.append([b[:, 0].mean(), on[:, 1].max(), q])
line = np.array(line); line = line[line[:, 2] > tip[2] + 14]; line[:, :2] = gaussian_filter1d(line[:, :2], 4, axis=0, mode='nearest'); t = np.linspace(0, 1, 12)[:-1, None]; line = np.r_[(tip - [0, .4, 0])*(1 - t) + line[0]*t, line]; line[:, :2] = gaussian_filter1d(line[:, :2], 3, axis=0, mode='nearest'); line[0] = tip - [0, .4, 0]
lo, hi = np.minimum(X.min(0), line.min(0)) - 4, np.maximum(X.max(0), line.max(0)) + 4; n = ((hi - lo)/H).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[c] + H*np.arange(n[c]) for c in (2, 1, 0)], indexing='ij'), -1)[..., ::-1].reshape(-1, 3)
fine = np.concatenate([line[:-1] + (line[1:] - line[:-1])*q for q in np.arange(0, 1, .25)]); d, j = cKDTree(fine).query(g); s = np.clip((fine[:, 2].max() - fine[j, 2])/6, 0, 1)*.5 + .5; cord = WIDE/2*s - d*1.
sheet = inside(g, X, F)[0] + (SHEET - .5)/2; r = 1.; q = np.clip(.5 + .5*(cord - sheet)/r, 0, 1); f = (sheet + (cord - sheet)*q + r*q*(1 - q)*.5)
Y, E = igl.marching_cubes(f, g, int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; B = solid(Y, E); B = solid(Y, E[:, ::-1]) if B.volume() < 0 else B; B = max(B.decompose(), key=lambda q: q.volume()).simplify(.08); q = B.to_mesh(); Y, E = np.array(q.vert_properties, float)[:, :3], np.array(q.tri_verts, np.int64)
j = cKDTree(K.v(ID)).query(Y)[1]; raw = K.r(ID)[j].copy(); raw[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[:, 8:11] = np.round(normals(Y, E)*127).astype(np.int8).view(np.uint8); W = raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo; os.makedirs(sys.argv[1], exist_ok=True)
json.dump(dict(id=ID, V=W.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(ID)[j].ravel().tolist(), F=E.ravel().tolist(), virhe=[0, .5], t={}), open(os.path.join(sys.argv[1], ID + '.json'), 'w')); print('niskaside', B.volume(), 'mm3', len(E), 'kolmiota, takareuna', line[0].round(1), line[-1].round(1))
