# The loose collar where a thinner vessel goes into a wider one (issue 189): RAW=raw/ python3 tyokalut/luut/kaulus.py ulos/ leveä ohut x,y,z [pituus]
# The rim of the wide part near x,y,z comes down onto the thin one that runs inside it, little by little over "pituus" mm (default 14), so that no step is seen. The thin part stays as it is, and so does the rest of the wide one.
# NOUSU=-.4 (mm, default .12): below the surface instead, for the blunt end of a branch that hangs over the side of its trunk: leveä = the branch, ohut = the trunk, x,y,z = the tip of the end.
import sys, os, json, numpy as np, igl
from scipy.spatial import cKDTree
from vaista import K
from lahto import shape, several
import pyorista as PY
if __name__ == '__main__':
    out, a, b, c = sys.argv[1:5]; c = np.array(c.split(','), float); L = float(sys.argv[5]) if len(sys.argv) > 5 else 14; os.makedirs(out, exist_ok=True)
    (X, F), (Y, G) = shape(a, out), several(b, out) # UUDET=1 reads what is already in ulos/
    e = X[np.linalg.norm(X - c, axis=1) < 3*L].mean(0) - c; e /= np.linalg.norm(e) # from the rim into the wide part
    for _ in range(3): # corners for the bend, all sides of the region cut alike
        S = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); S = np.unique(S, axis=0); l = np.linalg.norm(X[S[:, 0]] - X[S[:, 1]], axis=1); m = X[S].mean(1); S = S[(l > 2.5) & (np.linalg.norm(m - c, axis=1) < 2*L)]
        if not len(S): break
        at = {tuple(s): len(X) + k for k, s in enumerate(S.tolist())}; X = np.vstack([X, X[S].mean(1)]); N = []
        for f in F.tolist():
            q = [v for k in range(3) for v in (f[k], at.get(tuple(sorted((f[k], f[(k + 1) % 3]))))) if v is not None]
            if len(q) == 3: N.append(f)
            elif len(q) == 6: N += [[q[0], q[1], q[5]], [q[2], q[3], q[1]], [q[4], q[5], q[3]], [q[1], q[3], q[5]]]
            else: k = next(k for k in range(len(q)) if q[k] not in f); q = q[k:] + q[:k]; N += [[q[0], q[j], q[j + 1]] for j in range(1, len(q) - 1)]
        F = np.array(N, np.int64)
    d, i, p = igl.point_mesh_squared_distance(X, Y, G)[:3]; near = np.linalg.norm(X - c, axis=1) < 2.5*L; h = (X - c) @ e; rim = X[near & (h < np.percentile(h[near], 12))]; go = cKDTree(rim).query(X)[0]; w = np.clip(1 - go/L, 0, 1)*near; w = w*w*(3 - 2*w); nY = np.array(igl.per_vertex_normals(Y, G)); nb = nY[G[i]].mean(1); nb /= np.linalg.norm(nb, axis=1)[:, None] + 1e-9
    Z = X + w[:, None]*(p + float(os.environ.get('NOUSU', .12))*nb - X); print(a, K.P[a]['n'], '->', [K.P[i]['n'] for i in b.split('+')], 'reunan väli %.1f mm, siirtyi enintään %.1f mm' % (np.median(d[w > .9]**.5), np.linalg.norm(Z - X, axis=1).max())); PY.save(out, a, Z, F)
