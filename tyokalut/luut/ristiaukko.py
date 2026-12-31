# The ligament that closes the lower opening of the sacral canal (issue 230): RAW=raw/ python3 tyokalut/luut/ristiaukko.py ulos/
# A thin sheet between the horns of the sacrum, from the last lamina down to the back of the coccyx. Its course follows general anatomy and the bone of the model; the width and the thickness are not measured.
import sys, os, json, numpy as np, igl, trimesh
from scipy import ndimage as nd
from scipy.interpolate import PchipInterpolator as Line
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector
from vaista import K, mesh
BONE, ID, LIKE, THICK = 'FMA16202', 'risti_hanta_pinta', 'risti_hanta_L', 1.5
Z = [857, 851, 844, 838, 832, 826, 820, 812]; HALF = Line(Z[::-1], [5.5, 8.3, 9.3, 9.3, 8.2, 6.2, 5, 3.6][::-1]); MID = Line(Z[::-1], [-10.6, -11, -11.8, -12.6, -13.4, -14, -14.3, -14.6][::-1])
if __name__ == '__main__':
    out = sys.argv[1]; X, F, _ = mesh(BONE); ray = RayMeshIntersector(trimesh.Trimesh(X, F, process=False)); nu, nz = 25, 61; u, z = np.linspace(-1, 1, nu), np.linspace(Z[0], Z[-1], nz); zz, uu = np.meshgrid(z, u, indexing='ij'); xx = uu*HALF(zz)
    l, r, _ = ray.intersects_location(np.c_[xx.ravel(), np.full(xx.size, 60.), zz.ravel()], np.tile([0, -1., 0], (xx.size, 1)), multiple_hits=False); b = np.full(xx.size, -40.); b[r] = l[:, 1]; b = b.reshape(xx.shape)
    edge = [nd.gaussian_filter1d(np.maximum(b[:, k], MID(z)), 4) for k in (0, -1)]; s = np.where(uu < 0, edge[0][:, None], edge[1][:, None]); y = MID(zz) + (s - MID(zz))*np.abs(uu)**2.5
    y = nd.gaussian_filter(np.maximum(y, b + .8), 1.6); fade = np.minimum(1, np.minimum((1 - np.abs(uu))*HALF(zz), np.minimum(Z[0] - zz, zz - Z[-1]))/1.6); t = THICK*(.25 + .75*np.sqrt(np.clip(fade*(2 - fade), 0, 1))); T = np.stack([xx, y, zz], -1).reshape(-1, 3); B = np.stack([xx, y - t, zz], -1).reshape(-1, 3)
    g = np.arange(nu*nz).reshape(nz, nu); q = lambda a, b, c, d: np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)]); top = q(g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:]); rim = np.concatenate([g[0, :-1], g[:-1, -1], g[-1, :0:-1], g[:0:-1, 0]]); nxt = np.roll(rim, -1); n = nu*nz
    Y, C = np.concatenate([T, B]), np.concatenate([top, top[:, ::-1] + n, np.stack([rim, nxt, nxt + n], -1), np.stack([rim, nxt + n, rim + n], -1)])
    if np.einsum('ij,ij->', np.cross(Y[C[:, 0]], Y[C[:, 1]]), Y[C[:, 2]]) < 0: C = C[:, ::-1]
    e = trimesh.Trimesh(Y, C, process=False); assert e.is_watertight and e.is_winding_consistent; R = [t for t in igl.qslim(np.ascontiguousarray(Y, float), np.ascontiguousarray(C, np.int64), 1400) if getattr(t, 'ndim', 0) == 2]; Y, C = np.ascontiguousarray(R[0], float), np.ascontiguousarray(R[1], np.int64)
    j = cKDTree(K.v(LIKE)).query(Y)[1]; r = K.r(LIKE)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, C)))*127).astype(np.int8).view(np.uint8); os.makedirs(out, exist_ok=True)
    t = dict(n='Ristiluun ja häntäluun takimmainen pinnallinen side (mallinnettu)', l='Lig. sacrococcygeum posterius superficiale', s='lig', e='', k=0, en='', r='lantio', x=0, g=0, d='Sulkee ristikanavan alemman aukon ristiluun sarvien välissä ja jatkuu häntäluun takapinnalle.', mo='mitoista', mi='Muoto perustuu yleiseen anatomiseen tietoon. Side on sovitettu tämän mallin ristiluuhun, eikä sen leveyttä tai paksuutta ole mitattu.')
    json.dump(dict(id=ID, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(LIKE)[j].ravel().tolist(), F=C.ravel().tolist(), virhe=[.03, .4], t=t, c=[[BONE, 0, -13, 845]]), open(os.path.join(out, ID + '.json'), 'w')); print(ID, len(Y), 'kulmaa, %.2f cm³' % (abs(trimesh.Trimesh(Y, C).volume)/1000))
