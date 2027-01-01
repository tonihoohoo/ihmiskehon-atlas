# A moved muscle keeps its old surface beside the parts where the move spoiled the look (issue 186): RAW=raw/ python3 tyokalut/luut/ennalleen.py ulos/ id [lähellä 5] [häivytys 20] neighbour id …
# Corners within "lähellä" mm of the neighbours go back to the old place, the move comes in softly over "häivytys" mm. Nothing is measured from people.
import sys, os, json, numpy as np, igl
from sile import K, weld, normals
from scipy.spatial import cKDTree
out, i, near, fade, other = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5:]
p = os.path.join(out, i + '.json'); d = json.load(open(p)); V0 = K.v(i).astype(float); V = np.array(d['V']).reshape(-1, 3); assert len(V) == len(V0)
D = np.min([np.sqrt(igl.point_mesh_squared_distance(V0, *(lambda v, f: (v.astype(float), f.astype(np.int64)))(*weld(q)))[0]) for q in other], axis=0)
u = np.clip((D - near)/fade, 0, 1); u = u*u*(3 - 2*u); V = V0 + (V - V0)*u[:, None]; X0, F = weld(i); X0, F = X0.astype(float), F.astype(np.int64); j = cKDTree(X0).query(V0)[1]; X = X0.copy(); X[j] = V
n = K.r(i)[:, 8:11].copy().view(np.int8)/127. + normals(X, F)[j] - normals(X0, F)[j]; n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
raw = K.r(i).copy(); raw[:, :6] = np.round((V - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[:, 8:11] = np.round(n*127).astype(np.int8).view(np.uint8)
d['V'] = (raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo).round(4).ravel().tolist(); d['raw'] = raw.ravel().tolist(); json.dump(d, open(p, 'w')); print(i, K.P[i]['n'], K.P[i].get('e') or '', '| ennallaan %.0f %%' % (100*(u < .05).mean()))
