# A thin sheet of muscle that the thicker muscle under it shows through is lifted over it (issue 326): RAW=raw/ python3 tyokalut/luut/paalle_nosto.py ulos/ "x,y,z" sheet_id under_id …pairs
# Seen from the middle of the skull (x, y, z), the outer face of the sheet has to lie PAALLA mm outside the muscle under it. Both faces of the sheet move the same way outwards, softly over SADE mm, at most KATTO mm, so its thickness and edges stay. Computed from the model itself, nothing is measured from people.
import sys, os, igl, numpy as np
from scipy.spatial import cKDTree
import painu as Q
from painu import RayMeshIntersector, name
import trimesh
OVER, R, TOP = (float(os.environ.get(k, v)) for k, v in (('PAALLA', .4), ('SADE', 8), ('KATTO', 1.6)))
def far(i, C, D): # the outermost crossing of the rays from the middle
    X, F, _ = Q.weld(i); p, r, _ = RayMeshIntersector(trimesh.Trimesh(X, F, process=False)).intersects_location(np.tile(C, (len(D), 1)), D, multiple_hits=True); o = np.full(len(D), np.nan); d = ((p - C)*D[r]).sum(1); np.fmax.at(o, r, d); return o
out, C = sys.argv[1], np.array([float(v) for v in sys.argv[2].split(',')])
for a, b in zip(sys.argv[3::2], sys.argv[4::2]):
    X, F, back = Q.weld(a); X0 = X.copy()
    for _ in range(int(os.environ.get("KIERROKSIA", 6))):
        P, G = Q.fine(X, F, 1.)[:2]; D = P - C; D /= np.linalg.norm(D, axis=1)[:, None]; n = far(b, C, D) + OVER - far(a, C, D); N = np.nan_to_num(np.array(igl.per_vertex_normals(P, G))); n[(N*D).sum(1) < .5] = np.nan; k = np.flatnonzero(n > .02)
        if not len(k): break
        L = cKDTree(P[k]).query_ball_point(X, R); s = np.array([max((n[k[q]]*(1 - (d := np.linalg.norm(P[k[q]] - X[j], axis=1)/R)**2)**2).max(), 0) if len(q := np.array(l, int)) else 0. for j, l in enumerate(L)]); near = cKDTree(X).query_ball_point(X, 2.); s = np.array([s[l].mean() for l in near]); E = X - C; s = np.minimum(s, TOP - np.linalg.norm(X - X0, axis=1)); X = X + E/np.linalg.norm(E, axis=1)[:, None]*s[:, None]
    Q.NEW[a] = X[back]; print(a, name(a), 'nousi enintään %.2f mm, vajaa enintään %.2f mm' % (np.linalg.norm(X - X0, axis=1).max(), np.nanmax(n)))
Q.write(out)
