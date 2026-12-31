# A thin sheet that lies under the skin is brought back below it (issue 230): RAW=raw/ python3 tyokalut/luut/ihon_alle.py kansio/ syvyys enintaan id …
# Corners nearer than SYVYYS mm to the skin, or outside it, go straight inwards, ENINTAAN mm at most. The part is read from kansio/ and written back there.
import sys, os, json, numpy as np, igl
from vaista import K, mesh
if __name__ == '__main__':
    out, deep, top = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); skin = 'FMA7163'; X, F, _ = mesh(skin); X, F = X.astype(float), F.astype(np.int64)
    for i in sys.argv[4:]:
        f = os.path.join(out, i + '.json'); o = json.load(open(f)); V = np.array(o['V'], float).reshape(-1, 3); G = np.array(o['F'], np.int64).reshape(-1, 3); d2, k, C = igl.point_mesh_squared_distance(V, X, F)[:3]; n = np.cross(X[F[k, 1]] - X[F[k, 0]], X[F[k, 2]] - X[F[k, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; s = np.einsum('ij,ij->i', V - C, n) # above the skin is plus
        Y = V - n*np.clip(s + deep, 0, top)[:, None]; r = np.array(o['raw'], np.uint8).reshape(len(V), -1); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, G)))*127).astype(np.int8).view(np.uint8); o['V'] = Y.round(4).ravel().tolist(); o['raw'] = r.ravel().tolist(); json.dump(o, open(f, 'w')); print(i, 'ihon yläpuolella %.0f %% -> %.0f %%, siirto enintään %.1f mm' % (100*(s > 0).mean(), 100*(s - np.clip(s + deep, 0, top) > 0).mean(), np.clip(s + deep, 0, top).max()))
