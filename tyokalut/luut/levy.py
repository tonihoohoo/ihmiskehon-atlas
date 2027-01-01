# A thin sheet with a jagged rim gets a smooth outline (issue 230): RAW=raw/ python3 tyokalut/luut/levy.py ulos/ id …; then node tyokalut/sukuelimet/asenna.mjs site ulos/
# The sheet is seen from the side it is widest: its middle surface and thickness are read there, its outline is evened by REUNA mm, notches are filled along the same surface, and spikes go. Only for sheets that lie once over that plane.
# OHUIN: the least thickness. Computed from the model itself, nothing is measured from people. Look at each part afterwards alone and beside its neighbours.
# ALLA="FMA13359" RUUTU=.4 KOLMIO=.35 REUNA=10 RAJA=.35: a large curved sheet on a muscle (the thoracolumbar fascia); filled notches follow the muscle, and a stretch that stands steep keeps its thickness. Then paalla.py with 1.7–2 mm puts the whole parts back onto the old surface.
import sys, os, re, json, numpy as np, igl, trimesh
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh, name
RIM, THIN, CELL, TRI, EDGE = (float(os.environ.get(k, v)) for k, v in (('REUNA', 4), ('OHUIN', .6), ('RUUTU', .3), ('KOLMIO', .6), ('RAJA', .5))) # mm, the last one: a smaller share than half lets the rim out a little
def fill(a, on): return a[tuple(nd.distance_transform_edt(~on, return_distances=False, return_indices=True))]
def even(a, on, s): w = nd.gaussian_filter(on.astype(float), s); return np.where(w > 1e-3, nd.gaussian_filter(np.where(on, a, 0), s)/np.maximum(w, 1e-3), fill(a, on))
def light(i, j, N): # the baked light of the near corners that look the same way; dark corners in a crack do not count
    n = K.r(i)[:, 8:11].astype(np.int8)/127.; L = K.r(i)[j][:, :, 6:8].astype(float); L[np.einsum('ijk,ik->ij', n[j], N) < .3] = np.nan; bad = np.isnan(L).all(1); L[np.broadcast_to(bad[:, None], L.shape)] = 230; return np.nanpercentile(L, 70, axis=1).round().astype(np.uint8)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]:
        X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); m = trimesh.Trimesh(X, F, process=False); c = m.area_faces@m.triangles_center/m.area; A = np.linalg.svd((m.triangles_center - c)*np.sqrt(m.area_faces)[:, None], full_matrices=False)[2]; Y = (X - c)@A.T
        pad = 2*RIM + 2; lo = Y.min(0)[:2] - pad; n = np.ceil((np.ptp(Y, axis=0)[:2] + 2*pad)/CELL).astype(int); U = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*CELL for k in (0, 1)], indexing='ij'), -1).reshape(-1, 2)
        T = trimesh.Trimesh(Y, F, process=False); loc, r, _ = T.ray.intersects_location(np.c_[U, np.full(len(U), Y[:, 2].min() - 5)], np.tile([0, 0, 1.], (len(U), 1)), multiple_hits=True); hi, low = np.full(len(U), -1e9), np.full(len(U), 1e9); np.maximum.at(hi, r, loc[:, 2]); np.minimum.at(low, r, loc[:, 2])
        hi, low = hi.reshape(n), low.reshape(n); on = hi > -1e8; mid = np.where(on, (hi + low)/2, 0); th = np.where(on, hi - low, 0); s = .8/CELL; H = even(mid, on, s); D = np.maximum(even(np.minimum(th, np.percentile(th[on], 90)), on, 2*s), THIN)
        if os.environ.get('ALLA'): # ALLA: the muscles the sheet lies on; where a notch is filled, the sheet goes on along their surface at the distance it has beside the notch
            base = fill(H, on); best = np.full(n, 1e9)
            for b in os.environ['ALLA'].split():
                S, H2, _ = mesh(b); B = trimesh.Trimesh((S - c)@A.T, H2, process=False); near = (nd.distance_transform_edt(~on)*CELL < pad).ravel(); L2, r2, _ = B.ray.intersects_location(np.c_[U[near], np.full(near.sum(), min(Y[:, 2].min(), B.bounds[0, 2]) - 5)], np.tile([0, 0, 1.], (near.sum(), 1)), multiple_hits=True); f = np.flatnonzero(near)[r2]
                o = np.argsort(-np.abs(L2[:, 2] - base.ravel()[f])); t = np.full(n, 1e9); t.ravel()[f[o]] = L2[o, 2]; best = np.where(np.abs(t - base) < np.abs(best - base), t, best)
            hit = np.abs(best - base) < 4; best = np.where(hit, nd.median_filter(np.where(hit, best, base), int(3/CELL)), best); off = even(np.where(hit, H - best, 0), on & hit, 2/CELL); H = np.where(~on & hit, best + off, H); H = np.where(on, H, nd.median_filter(H, int(4/CELL)))
            loose = ~on | nd.binary_dilation((th > 2.5*np.median(th[on])) | (np.hypot(*np.gradient(H, CELL)) > 2), iterations=int(2.5/CELL)) # a fold of the sheet is laid flat too
            for _ in range(40): H = np.where(loose, nd.gaussian_filter(H, s), H)
            slope = np.hypot(*np.gradient(nd.gaussian_filter(H, 1), CELL)); D = np.clip(np.median(th[on]), THIN, None)*np.minimum(np.sqrt(1 + slope**2), 8) # as thick across the sheet where it stands steep
        big = nd.binary_closing(np.pad(on, 40), nd.generate_binary_structure(2, 1), iterations=int(RIM/CELL))[40:-40, 40:-40]; q = nd.gaussian_filter(big.astype(float), RIM/2/CELL); outline = nd.distance_transform_edt(q > EDGE) - nd.distance_transform_edt(q <= EDGE); outline = nd.gaussian_filter(outline, 1)*CELL
        z0 = H.min() - 2; nz = int(np.ceil((H.max() + 2 - z0)/(CELL*.6))); z = z0 + np.arange(nz)*CELL*.6; d = np.abs(z[None, None] - H[..., None]) - D[..., None]/2; e = np.minimum(np.sqrt(np.maximum(-outline, 0)**2)*1. - np.maximum(outline, 0), 5)[..., None]; s3 = np.maximum(d, np.broadcast_to(e, d.shape)); s3 = nd.gaussian_filter(s3, .8)
        g = np.stack(np.meshgrid(lo[0] + np.arange(n[0])*CELL, lo[1] + np.arange(n[1])*CELL, z, indexing='ij'), -1)
        for b in [b for b in K.P if os.environ.get('LUU') and re.search(os.environ['LUU'], name(b)) and name(b)[-1:] == name(i)[-1:]]: # LUU: the bones the sheet holds on to; its rim ends .5 mm inside them
            S, H2, _ = mesh(b); S, H2 = S.astype(float), H2.astype(np.int64); k = np.argwhere(s3 < 1); w = (g[tuple(k.T)])@A + c; q = igl.point_mesh_squared_distance(w, S, H2)[0]**.5; q = np.where(igl.fast_winding_number(S, H2, w) > .5, q, -q); s3[tuple(k.T)] = np.maximum(s3[tuple(k.T)], q - .5)
        V, G = igl.marching_cubes(s3.transpose(2, 1, 0).ravel(), g.transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), nz, 0.)[:2]; V, G = np.ascontiguousarray(V, float), np.ascontiguousarray(G, np.int64)
        k = igl.connected_components(igl.adjacency_matrix(G))[1]; u, G = np.unique(G[k[G[:, 0]] == np.bincount(k).argmax()], return_inverse=True); V, G = V[u], np.ascontiguousarray(G.reshape(-1, 3), np.int64)
        r = [a for a in igl.qslim(V, G, min(len(G), int(np.clip(igl.doublearea(V, G).sum()/2/TRI, 300, 6000)))) if getattr(a, 'ndim', 0) == 2]; P, Q = np.ascontiguousarray(r[0], float)@A + c, np.ascontiguousarray(r[1], np.int64)
        if trimesh.Trimesh(P, Q, process=False).volume < 0: Q = np.ascontiguousarray(Q[:, ::-1])
        N = np.nan_to_num(np.array(igl.per_vertex_normals(P, Q))); j = cKDTree(K.v(i)).query(P, k=12)[1]; r = K.r(i)[j[:, 0]].copy(); r[:, :6] = np.round((P - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(N*127).astype(np.int8).view(np.uint8); r[:, 6:8] = light(i, j, N)
        a = igl.point_mesh_squared_distance(X, P, Q)[0]**.5; b = igl.point_mesh_squared_distance(P, X, F)[0]**.5; json.dump(dict(id=i, V=P.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i)[j[:, 0]].ravel().tolist(), F=Q.ravel().tolist(), virhe=[.03, .4], t={}), open(os.path.join(out, i + '.json'), 'w'))
        print(i, K.P[i]['n'], K.P[i]['e'], '| kulmia %d -> %d, vanha uudesta 99 %% %.1f, enintään %.1f, uusi vanhasta 99 %% %.1f, enintään %.1f mm' % (len(X), len(P), np.percentile(a, 99), a.max(), np.percentile(b, 99), b.max()), flush=True)
