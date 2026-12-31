# Vessels and nerves that run on a flat muscle are lifted out of it (issue 189): RAW=raw/ python3 tyokalut/luut/paalle.py muscle ulos/ x,y,z id …; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# x, y, z is a point deep to the muscle: "out" is away from it. The whole girth of the tube moves the same way and the lift fades out along it, so the tube keeps its shape.
# Only the place against the muscle changes; the course is that of the model and is not measured from people.
import sys, os
import numpy as np, igl
from scipy.spatial import cKDTree
from trimesh import Trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
import vaista as Q
from vaista import mesh, name
CLEAR, GIRTH, FADE = .15, float(os.environ.get('PUTKI', 2.5)), float(os.environ.get('LOIVA', 5)) # mm: air left, half a tube, how far the lift fades
M, out, o = mesh(sys.argv[1]), sys.argv[2], np.array(sys.argv[3].split(','), float); R = RayMeshIntersector(Trimesh(M[0], M[1], process=False))
for i in sys.argv[4:]:
    V, F, back = mesh(i); r = np.linalg.norm(V - o, axis=1); d = (V - o)/r[:, None]; need = np.zeros(len(V)); at, ray, _ = R.intersects_location(np.tile(o, (len(V), 1)), d, multiple_hits=True); top = np.zeros(len(V)); np.maximum.at(top, ray, np.linalg.norm(at - o, axis=1)); hit = top > 0; need[hit] = np.clip(top[hit] + CLEAR - r[hit], 0, None); need[need > 6] = 0 # deeper than that it belongs under the muscle
    adj = igl.adjacency_matrix(F.astype(np.int64)); lab = igl.connected_components(adj)[1]; T = cKDTree(V); w = need.copy()
    for k, q in enumerate(T.query_ball_point(V, GIRTH)): w[k] = need[q].max()
    lift = np.array([(lambda e, q: np.average(w[q], weights=np.exp(-(e/FADE*2)**2)))(np.linalg.norm(V[q] - V[k], axis=1), q) for k, q in enumerate(T.query_ball_point(V, FADE))])
    U = V + d*lift[:, None]; print(name(i), 'sisällä tai alla %d -> %d / %d, nousu enintään %.1f mm' % (((r < top) & hit).sum(), ((np.linalg.norm(U - o, axis=1) < top) & hit).sum(), len(V), lift.max()))
    if lift.max() > .05: Q.NEW[i] = U[back]
Q.write(out)
