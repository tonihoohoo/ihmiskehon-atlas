# A move made by vaista.py is evened out over the part, so that a thin ligament stays smooth: RAW=raw/ python3 tyokalut/luut/tasaa.py siirretyt/ ulos/ [mm at most, 3.5] [rounds, 8]
# RAW is the model from before the move. What is still a little inside a bone after this is hidden by the bone.
import sys, os, json, numpy as np
from scipy.sparse import coo_matrix, diags
from vaista import K, mesh
import igl
src, out = sys.argv[1:3]; top = float(sys.argv[3]) if len(sys.argv) > 3 else 3.5; rounds = int(sys.argv[4]) if len(sys.argv) > 4 else 8; os.makedirs(out, exist_ok=True)
for q in sorted(os.listdir(src)):
    o = json.load(open(os.path.join(src, q))); i = o['id']; V = K.v(i).astype(float); D = np.array(o['V'], float).reshape(-1, 3) - V; X, F, b = mesh(i); _, a = np.unique(b, return_index=True); d = D[a]; m = np.linalg.norm(d, axis=1); d *= np.minimum(1, top/np.maximum(m, 1e-9))[:, None]
    # neighbours: along the mesh, and across the thin sheet
    from scipy.spatial import cKDTree
    e = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]], cKDTree(X).query_pairs(3., output_type='ndarray').reshape(-1, 2)]), 1), axis=0); w = 1/np.maximum(np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1), 1); n = len(X); M = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); M = diags(1/np.maximum(np.asarray(M.sum(1)).ravel(), 1e-9)) @ M
    for _ in range(rounds): d = .5*d + .5*(M @ d)
    Y = X + d; r = K.r(i).copy(); Z = Y[b]; r[:, :6] = np.round((Z - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); A, C = (np.array(igl.per_vertex_normals(p, F.astype(np.int64))) for p in (X, Y)); g = r[:, 8:11].copy().view(np.int8)/127. + np.nan_to_num(C - A)[b]; g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; r[:, 8:11] = np.round(g*127).astype(np.int8).view(np.uint8)
    o.update(V=Z.round(4).ravel().tolist(), raw=r.ravel().tolist()); json.dump(o, open(os.path.join(out, q), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], '| siirto enintään %.1f mm' % np.linalg.norm(d, axis=1).max())
