# A part that is broken on one side is made again from its whole twin (issue 230): RAW=raw/ python3 tyokalut/luut/peilaa.py ulos/ whole_id broken_id "bone[=bone of the other side]" …
# The twin is mirrored, and each bone it holds on to, mirrored too, is laid on the bone of the broken side. The part follows its bones, each place mostly the nearest one. ENNEN: a folder where the whole twin is taken from first.
# The shape comes from the model's own other side, nothing is measured from people. Look at the part afterwards alone and beside its bones.
import sys, os, json, numpy as np, igl
from scipy.spatial import cKDTree
from vaista import K, mesh, name
M = np.array([-1., 1, 1]); SKIN = next((i for i in K.P if K.P[i]['n'] == 'Iho'), None) if os.environ.get('IHO') else None # IHO=1: the part moves with the skin over it
def fit(A, near, X, F): # rigid move that lays the mirrored bone A on the surface X, F: first the whole bone, then its corners near the part
    R, t = np.eye(3), X.mean(0) - A.mean(0)
    for P, turns in ((A[::max(1, len(A)//4000)], 40), (near, 60)):
        for _ in range(turns):
            Y = P@R.T + t; d, _, c = igl.point_mesh_squared_distance(np.ascontiguousarray(Y), X, F)[:3]; q = d <= np.quantile(d, .8); a, b = Y[q], c[q]; u, _, v = np.linalg.svd((a - a.mean(0)).T@(b - b.mean(0))); r = v.T@np.diag([1, 1, np.sign(np.linalg.det(v.T@u.T))])@u.T; R, t = r@R, r@t + b.mean(0) - r@a.mean(0)
    return R, t, np.median(d**.5)
def find(n): return [i for i in K.P if name(i).strip() == n][0]
if __name__ == '__main__':
    out, good, bad = sys.argv[1:4]; os.makedirs(out, exist_ok=True); q = os.path.join(os.environ.get('ENNEN', ''), good + '.json')
    if os.environ.get('ENNEN') and os.path.exists(q): o = json.load(open(q)); V, F = np.array(o['V'], float).reshape(-1, 3), np.array(o['F']).reshape(-1, 3)
    else: V, F, _ = mesh(good)
    Y, w = np.zeros_like(V), np.zeros(len(V))
    for b in sys.argv[4:]:
        a, c = [find(x) for x in (b.split('=')*2)[:2]]; A, (X, T, _) = mesh(a)[0].astype(float), mesh(c); d = cKDTree(A).query(V)[0]; near = A[cKDTree(V).query(A)[0] < 30]; R, t, e = fit(A*M, near*M, X.astype(float), T.astype(np.int64)); h = 1/np.maximum(d, .5)**2; Y += h[:, None]*((V*M)@R.T + t); w += h; print('  ', b, 'luiden ero %.1f mm' % e)
    Y /= w[:, None]; G = np.ascontiguousarray(F[:, ::-1], np.int64); j = cKDTree(K.v(bad)).query(Y)[1]; r = K.r(bad)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, G)))*127).astype(np.int8).view(np.uint8)
    json.dump(dict(id=bad, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=(K.w(SKIN)[cKDTree(K.v(SKIN)).query(Y)[1]] if SKIN else K.w(bad)[j]).ravel().tolist(), F=G.ravel().tolist(), virhe=[.03, .4], t={}), open(os.path.join(out, bad + '.json'), 'w'))
    X = mesh(bad)[0]; print(name(bad), '| vanha uudesta mediaani %.1f mm' % np.median(cKDTree(Y).query(X)[0]))
