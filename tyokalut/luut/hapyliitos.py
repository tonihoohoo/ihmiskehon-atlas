# The disc of the pubic symphysis fills the space between the two hip bones (issue 230): RAW=raw/ python3 tyokalut/luut/hapyliitos.py ulos/
# The old part had a torn shell, stood free of the left bone and stuck out into the pelvis. The place and the height come from the model's own bones; the rounded edges follow general anatomy and are not measured.
import sys, os, json, numpy as np, igl
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh
from nauha import bone, sd
ID, H, EDGE = 'Za4dca', .3, float(os.environ.get('REUNA', 3.)) # mm: how far the disc reaches past the narrowest place
if __name__ == '__main__':
    out = sys.argv[1]; A, C = bone('Lonkkaluu R'), bone('Lonkkaluu L'); lo = np.array([-24, -158, 768.]); n = np.ceil(np.array([48, 62, 62])/H).astype(int) + 1
    P = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*H for k in range(3)], indexing='ij'), -1); a, c = [np.clip(sd(P.reshape(-1, 3), *b), -5, 30).reshape(n) for b in (A, C)]
    s = np.maximum(a, 0) + np.maximum(c, 0); z = lo[2] + np.arange(n[2])*H; free = np.where((a > 0) & (c > 0), s, 99); g = free.min((0, 1)); print('raon leveys korkeuksittain', [(int(z[k]), round(float(g[k]), 1)) for k in range(0, n[2], 10)])
    g = nd.gaussian_filter1d(np.minimum(g, 13), 5/H, mode='nearest'); top, low = 815., 788.; print('korkeus', low, top)
    f = (g[None, None] + EDGE - s)/1.4; f = np.minimum(f, np.minimum(a, c) + .2); f = nd.gaussian_filter(f, 1./H); f = np.minimum(f, np.minimum(a, c) + .35); q = np.minimum(top - z, z - low)[None, None]; k = 3.; h = np.clip(.5 + .5*(q - f)/k, 0, 1); f = q*(1 - h) + f*h - k*h*(1 - h)
    V = nd.gaussian_filter(f, .4/H); Y, F = igl.marching_cubes(V.transpose(2, 1, 0).ravel(), P.transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; Y, F = np.ascontiguousarray(Y, float), np.ascontiguousarray(F, np.int64)
    if np.einsum('ij,ij->', np.cross(Y[F[:, 0]], Y[F[:, 1]]), Y[F[:, 2]]) < 0: F = F[:, ::-1]
    c = igl.connected_components(igl.adjacency_matrix(F))[1]; u, F = np.unique(F[c[F[:, 0]] == np.bincount(c).argmax()], return_inverse=True); Y, F = Y[u], np.ascontiguousarray(F.reshape(-1, 3), np.int64); R = [t for t in igl.qslim(Y, F, 2400) if getattr(t, 'ndim', 0) == 2]; Y, F = np.ascontiguousarray(R[0], float), np.ascontiguousarray(R[1], np.int64)
    j = cKDTree(K.v(ID)).query(Y)[1]; r = K.r(ID)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, F)))*127).astype(np.int8).view(np.uint8); os.makedirs(out, exist_ok=True)
    json.dump(dict(id=ID, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(ID)[j].ravel().tolist(), F=F.ravel().tolist(), virhe=[.03, .4], t={}), open(os.path.join(out, ID + '.json'), 'w')); print(ID, len(Y), Y.min(0).round(1), Y.max(0).round(1))
