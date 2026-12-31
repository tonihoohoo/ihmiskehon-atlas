# The epicranial aponeurosis is one sheet, but the model has it in two halves with a slit and a hole at the midline (issue 230). A thin smooth strip is laid over the seam.
# RAW=raw/ python3 tyokalut/luut/saumalappu.py ulos/ [id]; then node tyokalut/sukuelimet/asenna.mjs site ulos/. The two are joined to one closed surface (manifold3d), so that the cut view works.
# The strip follows the smoothed outer face of the sheet: .15 mm above it in the middle, and its edges sink into the sheet. Its shape comes from the sheet itself, not from a new source.
import sys, os, json, numpy as np, igl, trimesh, manifold3d as mf
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh
out = sys.argv[1]; i = sys.argv[2] if len(sys.argv) > 2 else 'FMA46768'; X, F, _ = mesh(i); M = trimesh.Trimesh(X.astype(float), F, process=False)
C, MID, HALF = np.array([0, -85, 1540.]), -.6, 13.; A = np.arange(-8, 153, .5); S = np.arange(-20, 20.01, .25) + MID # seen from inside the head: angles from the back over the top to the forehead, and mm to the side
D = np.array([[x/95, np.cos(np.radians(a)), np.sin(np.radians(a))] for a in A for x in S]); D /= np.linalg.norm(D, axis=1)[:, None]; L, r, _ = M.ray.intersects_location(np.tile(C, (len(D), 1)), D, multiple_hits=True)
H = np.zeros(len(D)); np.maximum.at(H, r, np.linalg.norm(L - C, axis=1)); H = H.reshape(len(A), len(S)); on = nd.binary_closing(np.pad(H > 0, 12), np.ones((9, 9)))[12:-12, 12:-12]
near = nd.distance_transform_edt(H == 0, return_distances=False, return_indices=True); G = H[tuple(near)]; med = nd.median_filter(G, (9, 25)); G = np.where(G < med - .25, med, G); G = nd.gaussian_filter(nd.maximum_filter(G, (3, 5)), (2, 5)) # holes and slits do not pull the strip down
mid = np.argmin(np.abs(S - MID)); rows = np.flatnonzero(on[:, mid]); a = np.linspace(A[rows[0]], A[rows[-1]], 66); T = np.array([-1, -.8, -.55, -.25, 0, .25, .55, .8, 1]); top, low, wide = [], [], []
for q in a:
    k = np.argmin(np.abs(A - q)); w = 0
    for s in (-1, 1): # as wide as the sheet is there, at most HALF
        n = mid
        while 0 < n < len(S) - 1 and on[k, n + s] and abs(S[n] - MID) < HALF: n += s
        w = abs(S[n] - MID) if s < 0 else min(w, abs(S[n] - MID))
    w = max(w, 1.); wide.append(w); x = MID + T*w; g = nd.map_coordinates(G, [np.full(len(x), (q - A[0])*2), (x - S[0])*4], order=1); h = np.where(np.abs(T) > .9, -.45, np.where(np.abs(T) > .7, -.08, .15)); d = np.c_[x/95, np.full(len(x), np.cos(np.radians(q))), np.full(len(x), np.sin(np.radians(q)))]; d /= np.linalg.norm(d, axis=1)[:, None]
    top.append(C + d*(g + h)[:, None]); low.append(C + d*(g + np.minimum(h - .35, -.75))[:, None])
def slab(U, L): # a closed sheet between two grids of points
    n, c = U.shape[:2]; at = lambda r, k, b: b*n*c + r*c + k; Q = []; quad = lambda p, q, r, s: Q.extend([[p, q, r], [p, r, s]])
    for r in range(n - 1):
        for k in range(c - 1): quad(at(r, k, 0), at(r, k + 1, 0), at(r + 1, k + 1, 0), at(r + 1, k, 0)); quad(at(r, k, 1), at(r + 1, k, 1), at(r + 1, k + 1, 1), at(r, k + 1, 1))
        quad(at(r, 0, 0), at(r + 1, 0, 0), at(r + 1, 0, 1), at(r, 0, 1)); quad(at(r, c - 1, 0), at(r, c - 1, 1), at(r + 1, c - 1, 1), at(r + 1, c - 1, 0))
    for k in range(c - 1): quad(at(0, k, 0), at(0, k, 1), at(0, k + 1, 1), at(0, k + 1, 0)); quad(at(n - 1, k, 0), at(n - 1, k + 1, 0), at(n - 1, k + 1, 1), at(n - 1, k, 1))
    P, Q = np.vstack([U.reshape(-1, 3), L.reshape(-1, 3)]), np.array(Q); return solid(P, Q if trimesh.Trimesh(P, Q, process=False).volume > 0 else Q[:, ::-1])
def solid(v, f): m = mf.Manifold(mf.Mesh(np.asarray(v, np.float32), np.ascontiguousarray(f, np.uint32))); assert m.status() == mf.Error.NoError, m.status(); return m
c = igl.connected_components(igl.adjacency_matrix(F.astype(np.int64)))[1]; q, k = np.unique(F[c[F[:, 0]] == np.bincount(c).argmax()], return_inverse=True); old = solid(X[q], k.reshape(-1, 3)) # loose crumbs are left out
top, low = np.array(top), np.array(low); core = top[:, 2:7]; ray = (core - C)/np.linalg.norm(core - C, axis=2)[..., None]; new = old - slab(core + ray*4, core - ray*.3) + slab(top, low) # what would stand out through the strip is taken off first
new = max(new.decompose(), key=lambda m: m.volume()); m = new.simplify(.02).to_mesh(); P, Q = np.array(m.vert_properties, float)[:, :3], np.array(m.tri_verts, np.int64)
S, G, _ = mesh('FMA7163'); S, G = S.astype(float), G.astype(np.int64); u = (P - C)/np.linalg.norm(P - C, axis=1)[:, None]; move = np.zeros(len(P))
for _ in range(3): Y = P - u*move[:, None]; d = igl.point_mesh_squared_distance(Y, S, G)[0]**.5; move += np.maximum(np.where(igl.fast_winding_number(S, G, Y) > .5, -d, d) + .1, 0) # the sheet stays under the skin
near, k = cKDTree(u[move > 0]).query(u, distance_upper_bound=.02); g = np.isfinite(near); move[g] = np.maximum(move[g], move[move > 0][k[g]] - .3) # the inner face gives way too, so that the sheet does not go through itself
print('ihon alle', (move > 0).sum(), 'kulmaa, enintään %.2f mm' % move.max()); P0, P = P, P - u*move[:, None]
v, R, W = K.v(i), K.r(i), K.w(i); d, j = cKDTree(v).query(P0); e = R[j].copy(); N = np.array(igl.per_vertex_normals(P, np.ascontiguousarray(Q))); fresh = d > .01
e[:, :6] = np.round((P - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); e[:, 8:11] = np.round(N*127).astype(np.int8).view(np.uint8)
e[fresh, 6:8] = np.where((N[fresh]*(P[fresh] - C)).sum(1) > 0, 248, 200)[:, None] # the light of the place: the old corners in the slit are dark, and the strip is not in it
os.makedirs(out, exist_ok=True); json.dump(dict(id=i, V=P.round(4).ravel().tolist(), raw=e.ravel().tolist(), W=W[j].ravel().tolist(), F=Q.ravel().tolist(), virhe=[.03, .4], t={}), open(os.path.join(out, i + '.json'), 'w'))
t = trimesh.Trimesh(P, Q, process=False); print(i, 'kulmia %d, uusia %d, vesitiivis %s, tilavuus %.1f -> %.1f cm3' % (len(P), fresh.sum(), t.is_watertight, old.volume()/1e3, t.volume/1e3))
