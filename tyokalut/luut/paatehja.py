# Torn ends and edges of a muscle or tendon are made whole, the rest of the part stays corner for corner as it was (issue 327).
# RAW=raw/ python3 tyokalut/luut/paatehja.py kohdat.json ulos/; then node testit/ehdokas.mjs ulos/   (ENNEN: folder of shapes made before, the work goes on from them)
# kohdat.json: {id: [{"alue": [[lo], [hi]], "sulku": mm (1.5), "ohuin": mm (1), "nurin": true where the sheet is folded inside out, "sileys": mm (.4), "ruutu": mm (.35)}, ...], ...}
# In each box the slits and holes narrower than about 2 x "sulku" are filled, a sheet thinner than "ohuin" is made so thick and the surface is smoothed; towards the faces of the box that cut the part the old shape takes over within 3 mm.
# Computed from the model itself, nothing is measured from people.
import os, sys, json, numpy as np, igl, manifold3d as mf
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from siteet import K, solid, mend, normals
def arrays(B): M = B.to_mesh(); return np.array(M.vert_properties, float)[:, :3], np.array(M.tri_verts, np.int64)
def weld(V, F): _, a, b = np.unique(V.round(3), axis=0, return_index=True, return_inverse=True); t = b.reshape(-1)[F]; return np.ascontiguousarray(V[a].astype(float)), np.ascontiguousarray(t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].astype(np.int64))
def far(m, h): return nd.distance_transform_edt(m)*h
def piece(X, F, o):
    lo, hi = np.array(o['alue'], float); h = o.get('ruutu', .35); pad = 3; g = [np.arange(lo[c] - pad*h, hi[c] + pad*h + h/2, h) for c in range(3)]; n = [len(x) for x in g]; P = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3)
    d = -igl.signed_distance(P, X, F, sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0].reshape(n); r, t, s = o.get('sulku', 1.5), o.get('ohuin', 1.), o.get('sileys', .4)
    f = np.maximum(d, far(d > -r, h) - r - h/2) if r else d.copy() # closed: what a ball of this size cannot reach from outside is filled
    if t: # a sheet thinner than this is made so thick: balls along its middle; also where the sheet is folded inside out
        from trimesh import Trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector
        C = X[F]; k = ((C.max(1) > lo) & (C.min(1) < hi)).all(1); C = C[k]; m = np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]); a = np.linalg.norm(m, axis=1); k = a > 1e-9; C, m, a = C[k], m[k]/a[k][:, None], a[k]; q = np.random.default_rng(1); j = np.repeat(np.arange(len(C)), np.ceil(a/2*8).astype(int) + 1); u = q.random((len(j), 2)); u = np.where(u.sum(1)[:, None] > 1, 1 - u, u); S = C[j, 0] + (C[j, 1] - C[j, 0])*u[:, :1] + (C[j, 2] - C[j, 0])*u[:, 1:]
        R = RayMeshIntersector(Trimesh(X, F, process=False)); mid = []
        for g_ in (-1, 1) if o.get('nurin') else (-1,):
            D = m[j]*g_; loc, r_, _ = R.intersects_location(S + D*.01, D, multiple_hits=False); e = np.linalg.norm(loc - S[r_], axis=1); k = e < t; mid.append((loc[k] + S[r_[k]])/2)
        mid = np.concatenate(mid); mid = mid[((mid > lo - 1) & (mid < hi + 1)).all(1)]
        if len(mid): f = np.maximum(f, t/2 - cKDTree(mid).query(P, distance_upper_bound=4)[0].clip(max=4).reshape(n))
    f = nd.gaussian_filter(np.clip(f, -4, 4), s/h)
    w = np.ones(n) # the old shape takes over where the part goes on outside the box
    for c in range(3):
        for side, face in ((0, lo[c]), (1, hi[c])):
            k = 0 if side == 0 else n[c] - 1
            if (np.take(d, k, c) > 0).any(): t = np.clip(abs(g[c] - face)/3, 0, 1); t = np.where((g[c] < lo[c]) | (g[c] > hi[c]), 0, t); w = np.minimum(w, (t*t*(3 - 2*t)).reshape([-1 if i == c else 1 for i in range(3)]))
    f = f*w + d*(1 - w); f[[0, -1]] = f[:, [0, -1]] = f[:, :, [0, -1]] = -1; V, G = igl.marching_cubes(f.transpose(2, 1, 0).ravel(), np.stack(np.meshgrid(*g, indexing='ij'), -1).transpose(2, 1, 0, 3).reshape(-1, 3), n[0], n[1], n[2], 0.)[:2]; N = solid(np.ascontiguousarray(V, float), np.ascontiguousarray(G, np.int64)); return N if N.volume() > 0 else solid(V, G[:, ::-1])
def part(i, jobs, V, F):
    X, T = weld(V, F); B = solid(X, T)
    if B.is_empty() or B.volume() <= 0: B = mend(X, T, [])
    v0 = B.volume(); txt = []
    for o in jobs:
        lo, hi = np.array(o['alue'], float); A, G = arrays(B); N = piece(A, G, o); c = mf.Manifold.cube((hi - lo).tolist()).translate(lo.tolist()); e = .15; c2 = mf.Manifold.cube((hi - lo + 2*e).tolist()).translate((lo - e).tolist()); B = (B - c) + (N ^ c2).simplify(o.get('harvennus', .06))
    D = sorted(B.decompose(), key=lambda q: -q.volume()); B = D[0]; lost = sum(q.volume() for q in D[1:]); B = B.simplify(.01); Y, G = arrays(B)
    return Y, G, 'tilavuus %.2f -> %.2f cm3, irtopaloja pois %d (%.1f mm3), kolmioita %d -> %d' % (v0/1e3, B.volume()/1e3, len(D) - 1, lost, len(T), len(G))
if __name__ == '__main__':
    out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    for i, jobs in json.load(open(sys.argv[1])).items():
        q = os.path.join(os.environ.get('ENNEN', ''), i + '.json'); V, F = K.v(i).astype(float), K.f(i); raw0, W0 = K.r(i), K.w(i)
        if os.environ.get('ENNEN') and os.path.exists(q): d = json.load(open(q)); V, F, raw0, W0 = np.array(d['V']).reshape(-1, 3), np.array(d['F']).reshape(-1, 3), np.array(d['raw'], np.uint8).reshape(-1, 16), np.array(d['W'], np.uint8).reshape(-1, 8)
        Y, G, log = part(i, jobs, V, F); j = cKDTree(V).query(Y)[1]; raw = raw0[j].copy(); raw[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); N = np.nan_to_num(np.array(igl.per_vertex_normals(Y, G))); X, T = weld(V, F); M = np.nan_to_num(np.array(igl.per_vertex_normals(X, T))); q2, tr, c = igl.point_mesh_squared_distance(Y, X, T)[:3]; bc = np.clip(np.nan_to_num(np.array(igl.barycentric_coordinates(np.ascontiguousarray(c), X[T[tr, 0]], X[T[tr, 1]], X[T[tr, 2]]))), 0, 1)
        M = (M[T[tr]]*bc[..., None]).sum(1); w = (np.clip(1.5 - np.sqrt(q2)/.15, 0, 1)*np.clip(((M*N).sum(1) - .5)*4, 0, 1))[:, None]; N = M*w + N*(1 - w); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; raw[:, 8:11] = np.round(N*127).astype(np.int8).view(np.uint8) # where the surface is the old one the light stays the old one
        json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=W0[j].ravel().tolist(), F=G.ravel().tolist(), virhe=[0, .4], t={}), open(os.path.join(out, i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], '|', log, flush=True)
