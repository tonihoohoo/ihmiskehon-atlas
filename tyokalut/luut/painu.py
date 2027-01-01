# A thick muscle or organ gives way to a neighbour that lies on it: its surface sinks softly just under the neighbour, and nothing is cut (issue 326).
# RAW=raw/ python3 tyokalut/luut/painu.py parit.json ulos/; then node testit/ehdokas.mjs ulos/
# parit.json: {"id that yields": ["neighbour id", ...]}. The yielding ones are done in order, and later ones see the earlier ones already sunk.
# Only the face towards the neighbour moves. From each of its corners a ray goes inwards; where it meets the neighbour before the middle of the part, the corner sinks to the far side of it. SADE mm: how far the slope reaches, VARA mm: the gap that is left, SYVIN mm: the most a corner sinks. A corner never sinks more than about a third of the thickness, and thin ends stay, so that the surface does not turn inside out.
# Corners, triangles and the light form stay the same in number, so grooves and edges keep their look. Computed from the model itself, nothing is measured from people.
import sys, os, json, numpy as np, igl, trimesh
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from vaista import K, name
from pyorista import fine
from trimesh.ray.ray_pyembree import RayMeshIntersector
R, GAP, DEEP, ROUNDS = (float(os.environ.get(k, v)) for k, v in (('SADE', 10), ('VARA', .15), ('SYVIN', 5), ('KIERROKSIA', 4)))
NEW = {}
ONE = {}
def weld(i): # corners closer than 0.06 mm are one, so that no crack opens when the surface moves
    if i not in ONE:
        V = K.v(i).astype(float); c = connected_components(coo_matrix((np.ones(len(q := cKDTree(V).query_pairs(.06, output_type='ndarray'))), (q[:, 0], q[:, 1])), shape=(len(V),)*2), directed=False)[1]; a = np.unique(c, return_index=True)[1]; T = c[K.f(i)]; ONE[i] = a, T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])].astype(np.int64), c
    a, T, c = ONE[i]; return (NEW[i] if i in NEW else K.v(i).astype(float))[a], T, c
def hits(X, F, P, D): # all crossings of the rays with a surface: ray, distance
    m = trimesh.Trimesh(X, F, process=False); p, r, _ = RayMeshIntersector(m).intersects_location(P, D, multiple_hits=True); return r, ((p - P[r])*D[r]).sum(1)
def need(X, F, N, near): # how deep each corner has to sink
    P, D = X + N*1e-3, -N; r, t = hits(X, F, X - N*.02, D); thick = np.full(len(X), 30.); k = t > .05; np.minimum.at(thick, r[k], t[k]); out = np.zeros(len(X)); A = fine(X, F, 2.)[0]
    def mid(Z, at): l = cKDTree(Z).query_ball_point(at, 8.); return np.array([Z[q].mean(0) if q else [np.nan]*3 for q in l])
    for Y, G in near: # inside the neighbour: to its far side; the neighbour lies just under the surface: past it
        B = fine(Y, G, 2.)[0]; g = mid(B, X) - mid(A, X); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
        face = (g*N).sum(1) > .25
        r, t = hits(Y, G, P, D); k = face[r] & (t > 0) & (t < DEEP); r, t = r[k], t[k]; o = np.lexsort((t, r)); r, t = r[o], t[o]; st = np.r_[0, np.flatnonzero(np.diff(r)) + 1] if len(r) else np.zeros(0, int); q = r[st]; n = np.diff(np.r_[st, len(r)]); inn = np.asarray(igl.fast_winding_number(Y, G, P[q])).ravel() > .5 if len(q) else np.zeros(0, bool)
        e = np.where(inn, t[st], t[np.minimum(st + 1, len(t) - 1)] if len(t) else 0); ok = (t[st] < np.minimum(thick[q]*.5, 3)) & (inn | (n > 1)); np.maximum.at(out, q[ok], e[ok] + GAP)
    return np.minimum(out, np.minimum(DEEP, thick*.4)), thick
def sink(i, others):
    X0, F, b = weld(i); X = X0.copy(); near = [weld(q)[:2] for q in others]
    for _ in range(int(ROUNDS)):
        N = np.nan_to_num(np.array(igl.per_vertex_normals(X, F))); tr = cKDTree(X); L = tr.query_ball_point(X, 3.); M = np.array([(N[l]*(N[l]@N[j] > .2)[:, None]).sum(0) for j, l in enumerate(L)]); M /= np.maximum(np.linalg.norm(M, axis=1), 1e-9)[:, None]
        t, thick = need(X, F, M, near); k = np.flatnonzero(t > .02)
        if not len(k): break
        s = np.zeros(len(X))
        for j, l in zip(k, tr.query_ball_point(X[k], R)):
            l = np.array(l); q = 1 - np.linalg.norm(X[l] - X[j], axis=1)/R; s[l] = np.maximum(s[l], t[j]*q*q*(3 - 2*q)*(M[l]@M[j] > .2))
        s = np.maximum(np.array([np.mean(s[l]) for l in tr.query_ball_point(X, 2.)]), t*.95); room = np.array([thick[l].min() for l in tr.query_ball_point(X, 1.5)])*.3; room[room < .4] = 0; s = np.minimum(s, room); near_by = tr.query_ball_point(X, 2.); X = X - np.array([(M[l]*s[l][:, None]*(w := np.exp(-((X[l] - X[j])**2).sum(1))*(M[l]@M[j] > .2))[:, None]).sum(0)/max(w.sum(), 1e-9) for j, l in enumerate(near_by)])
    NEW[i] = X[b]; vol = lambda Y: np.einsum('ij,ij->', Y[F[:, 0]], np.cross(Y[F[:, 1]], Y[F[:, 2]]))/6000
    print(i, name(i), '| painui enintään %.1f mm, tilavuus %.2f -> %.2f cm3' % (np.linalg.norm(X - X0, axis=1).max(), vol(X0), vol(X)), flush=True)
def write(out):
    os.makedirs(out, exist_ok=True)
    for i, V in NEW.items():
        r = K.r(i).copy(); X0, F, b = weld(i); a = ONE[i][0]; r[:, :6] = np.round((V - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); A, Z = (np.nan_to_num(np.array(igl.per_vertex_normals(q, F))) for q in (K.v(i)[a].astype(float), X0)); n = r[:, 8:11].copy().view(np.int8)/127. + (Z - A)[b]; n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; r[:, 8:11] = np.round(n*127).astype(np.int8).view(np.uint8)
        json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=K.f(i).ravel().tolist(), F1=K.j(i).ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(os.path.join(out, i + '.json'), 'w'))
if __name__ == '__main__':
    if os.environ.get('ENNEN'): # parts already moved by another tool
        for f in os.listdir(os.environ['ENNEN']): d = json.load(open(os.path.join(os.environ['ENNEN'], f))); NEW[d['id']] = np.array(d['V'], float).reshape(-1, 3)
    for i, q in json.load(open(sys.argv[1])).items(): sink(i, q)
    write(sys.argv[2])
