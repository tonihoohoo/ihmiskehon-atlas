# A short ligament is drawn again as a flat band between two bones (issue 230): RAW=raw/ python3 tyokalut/luut/nauha.py ulos/ id "luu A" "x,y,z" "luu B" "x,y,z" leveys paksuus [kaari]
# The band runs from the place nearest the first point on bone A to the place nearest the second on bone B, a little into both, and gives way to the bones between them. KAARI: mm by which its middle bulges away from the bones.
# The bones are from the model. The width and thickness are given by the caller and follow general anatomy, not a measurement.
import sys, os, json, numpy as np, igl
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh
def bone(n): i = next(i for i, p in K.P.items() if (p['n'] + ' ' + p['e']).strip() == n); X, F, _ = mesh(i); return X.astype(float), F.astype(np.int64)
def sd(P, X, F): d = igl.point_mesh_squared_distance(P, X, F)[0]**.5; return np.where(np.abs(igl.fast_winding_number(X, F, P)) > .5, -d, d)
if __name__ == '__main__':
    out, i, na, pa, nb, pb, W, T = sys.argv[1:9]; W, T = float(W)/2, float(T)/2; B = float(sys.argv[9]) if len(sys.argv) > 9 else 0; A, C = bone(na), bone(nb); H = .15
    p = igl.point_mesh_squared_distance(np.array([eval(pa)], float), *A)[2][0]; q = igl.point_mesh_squared_distance(np.array([eval(pb)], float), *C)[2][0]; m = (p + q)/2; g = []
    for h in np.eye(3)*.2: g.append(min(sd((m + h)[None], *A)[0], sd((m + h)[None], *C)[0]) - min(sd((m - h)[None], *A)[0], sd((m - h)[None], *C)[0]))
    u = q - p; u /= np.linalg.norm(u); up = np.array(g) - np.array(g)@u*u; up /= np.linalg.norm(up); side = np.cross(u, up); e = .5; s = np.linspace(0, 1, 40)[:, None]; line = (p - e*u)*(1 - s) + (q + e*u)*s + up*B*4*s*(1 - s)
    lo = line.min(0) - W - 1; n = np.ceil((line.max(0) + W + 1 - lo)/H).astype(int) + 1; P = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*H for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d, k = cKDTree(line*[1, 1, 1]).query(P); r = P - line[k]; f = (((np.abs(r@side)/W)**3 + (np.abs(r@up)/T)**3 + (np.abs(r@u)/T)**3)**(1/3) - 1)*T; f = np.maximum(f, -np.minimum(sd(P, *A), sd(P, *C)) - .25)
    V = nd.gaussian_filter(-f.reshape(n), .25/H); G = P.reshape(*n, 3); Y, F = igl.marching_cubes(V.transpose(2, 1, 0).ravel(), G.transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; Y, F = np.ascontiguousarray(Y, float), np.ascontiguousarray(F, np.int64)
    if np.einsum('ij,ij->', np.cross(Y[F[:, 0]], Y[F[:, 1]]), Y[F[:, 2]]) < 0: F = F[:, ::-1]
    c = igl.connected_components(igl.adjacency_matrix(F))[1]; a, F = np.unique(F[c[F[:, 0]] == np.bincount(c).argmax()], return_inverse=True); Y, F = Y[a], np.ascontiguousarray(F.reshape(-1, 3), np.int64); R = [t for t in igl.qslim(Y, F, 500) if getattr(t, 'ndim', 0) == 2]; Y, F = np.ascontiguousarray(R[0], float), np.ascontiguousarray(R[1], np.int64)
    j = cKDTree(K.v(i)).query(Y)[1]; r = K.r(i)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, F)))*127).astype(np.int8).view(np.uint8); os.makedirs(out, exist_ok=True)
    json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i)[j].ravel().tolist(), F=F.ravel().tolist(), virhe=[.03, .4], t={}), open(os.path.join(out, i + '.json'), 'w')); print(i, 'pituus %.1f mm, kulmia %d' % (np.linalg.norm(q - p), len(Y)))
