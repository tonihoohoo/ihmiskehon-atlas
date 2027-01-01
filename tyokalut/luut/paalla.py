# A new shape of a part goes back onto its old surface wherever that one is in order (issue 230): RAW=raw/ python3 tyokalut/luut/paalla.py ulos/ id [lähellä 3]
# For a part made again with peilaa.py: each corner goes to the old surface that faces the same way within "lähellä" mm; where the old one is torn or missing, the corners follow their neighbours softly. So only the torn places take their shape from the other side.
import sys, os, json, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
from vaista import mesh, K
import pyorista as PY
if __name__ == '__main__':
    out, i = sys.argv[1:3]; near = float(sys.argv[3]) if len(sys.argv) > 3 else 3
    d = json.load(open(os.path.join(out, i + '.json'))); Y, G = np.array(d['V'], float).reshape(-1, 3), np.array(d['F'], np.int64).reshape(-1, 3); X, F, _ = mesh(i); old = trimesh.Trimesh(X, F, process=False); new = trimesh.Trimesh(Y, G, process=False)
    U, q = np.unique(Y.round(3), axis=0, return_inverse=True); q = q.reshape(-1); H = q[G]; H = H[(H[:, 0] != H[:, 1]) & (H[:, 1] != H[:, 2]) & (H[:, 0] != H[:, 2])]; N = trimesh.Trimesh(U, H, process=False).vertex_normals
    np.random.seed(1); S, f = trimesh.sample.sample_surface(old, int(old.area*12)); M = old.face_normals[f]; e, j = cKDTree(S).query(U, k=300, distance_upper_bound=near); ok = np.isfinite(e); j = np.where(ok, j, 0); side = np.einsum('ijk,ik->ij', M[j], N) > .7; ok &= side
    first = np.where(ok.any(1), ok.argmax(1), 0); D = S[j[np.arange(len(U)), first]] - U; good = ok.any(1).astype(float)*np.exp(-(np.linalg.norm(D, axis=1)/near)**2); D[~ok.any(1)] = 0
    a = np.vstack([H[:, [0, 1]], H[:, [1, 2]], H[:, [2, 0]]]); A = coo_matrix((np.ones(2*len(a)), (np.r_[a[:, 0], a[:, 1]], np.r_[a[:, 1], a[:, 0]])), shape=(len(U),)*2).tocsr(); A.data[:] = 1; L = diags(np.asarray(A.sum(1)).ravel()) - A; s = float(os.environ.get('PEHMEYS', .15))
    Z = spsolve((diags(good + 1e-6) + s*L).tocsc(), good[:, None]*D); print(i, K.P[i]['n'], 'vanhalla pinnalla %.0f %%' % (100*(good > .3).mean()), 'siirto mediaani %.1f enintään %.1f mm' % (np.median(np.linalg.norm(Z, axis=1)), np.linalg.norm(Z, axis=1).max())); PY.save(out, i, (U + Z)[q], G)
