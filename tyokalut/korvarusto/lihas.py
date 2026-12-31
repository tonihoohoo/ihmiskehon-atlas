"""The temporoparietal muscle came through the cartilage of the ear and showed in the concha (issue 237). It sinks just behind the front of the cartilage; both of its sides move together, so it does not get thinner.
RAW=<raw/ made by sukuelimet/pura.mjs --kaikki from a site that has the cartilage> python3 lihas.py <out folder>, then sukuelimet/asenna.mjs site <out folder>. A second run changes nothing."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'luut'))
import vaista; from vaista import K, NEW, mesh, corners, write; import numpy as np, trimesh
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector
UNDER, R, DEEP = .12, 5., 1.2 # mm: how far behind the front; how far the move reaches; how far out the muscle is looked for
for rusto, lihas, s in (('korvarusto_L', 'FMA46764', 1), ('korvarusto_R', 'FMA46763', -1)):
    A, B, _ = mesh(rusto); M = trimesh.Trimesh(A, B, process=False); ray = RayMeshIntersector(M); X0 = X = corners(lihas).copy(); F = K.f(lihas)
    for it in range(8):
        w = np.array([(a, b, 1 - a - b) for a in (0, .25, .5, .75, 1) for b in (0, .25, .5, .75, 1) if a + b <= 1]); T = X[F]; c = T.mean(1); near = ((c > A.min(0) - 3) & (c < A.max(0) + 3)).all(1); P = np.einsum('kj,njd->nkd', w, T[near]).reshape(-1, 3)
        o = P + [s*UNDER, 0, 0]; d = np.tile([-s, 0., 0], (len(P), 1)); loc, r, f = ray.intersects_location(o, d, multiple_hits=True); h = np.linalg.norm(loc - o[r], axis=1); k = (M.face_normals[f, 0]*s > .1) & (h < DEEP) # the front of the sheet is inwards from the point: it shows
        need = np.zeros(len(P)); np.maximum.at(need, r[k], h[k]); q = need > .005
        if not q.any(): break
        dist, j = cKDTree(P[q]).query(X, k=np.arange(1, min(200, q.sum()) + 1), distance_upper_bound=3*R); dist = np.where(np.isfinite(dist), dist, 1e3); g = (need[q][np.minimum(j, q.sum() - 1)]*np.exp(-(dist/R)**2)).max(1); X = X - np.c_[s*g, 0*g, 0*g]
    NEW[lihas] = X; print(lihas, 'kierroksia', it, 'siirtyi enintään', round(np.linalg.norm(X - X0, axis=1).max(), 2), 'mm, jäi näkyviin', int(q.sum()))
write(sys.argv[1])
