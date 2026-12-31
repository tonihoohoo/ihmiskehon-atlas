# A muscle or a ligament that was moved by vaista.py keeps its hold on the bone, and both sides of a thin sheet move together:
# RAW=raw/ python3 tyokalut/luut/kiinni.py siirretyt/ ulos/ radius_mm id … (OSUUS=0.6 keeps only that much of the move; RAW: the model from before the move; the attachment areas come from site/data/kiinnitykset.muoto.json)
import sys, os, json, gzip, base64, struct, numpy as np, igl
from scipy.spatial import cKDTree
from vaista import K, mesh
src, out, R = sys.argv[1], sys.argv[2], float(sys.argv[3]); os.makedirs(out, exist_ok=True)
b = gzip.decompress(base64.b64decode(json.load(open('site/data/kiinnitykset.muoto.json'))['data'])); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4+n]); nv = sum(a[3] for a in h['a']); q = np.frombuffer(b, np.uint8, nv*6, 4 + n).astype(int).reshape(3, 2, nv); q = q[:, 0] | q[:, 1] << 8; q = (q >> 1) ^ -(q & 1); at = 0 # packed as in kiinnitys.js
for a in h['a']: q[:, at:at+a[3]] = np.cumsum(q[:, at:at+a[3]], 1) & 65535; at += a[3]
Q = (np.array(h['lo'])[:, None] + q*h['q']).T
A = {}; at = 0
for a in h['a']:
    for m in a[2]: A.setdefault(m, []).append(Q[at:at+a[3]])
    at += a[3]
for i in sys.argv[4:]:
    if not os.path.exists(os.path.join(src, i + '.json')): print(i, 'puuttuu'); continue
    o = json.load(open(os.path.join(src, i + '.json'))); V = K.v(i).astype(float); Z = np.array(o['V'], float).reshape(-1, 3)
    if len(Z) != len(V): print(i, 'eri määrä kulmia'); continue
    X, F, bb = mesh(i); _, a = np.unique(bb, return_index=True); d = (Z - V)[a]; T = cKDTree(X)
    if R:
        N = T.query_ball_point(X, 2*R); d = np.array([(d[k]*(w := np.exp(-((X[k] - X[j])**2).sum(1)/(R*R)))[:, None]).sum(0)/w.sum() for j, k in enumerate(N)])
    d *= float(os.environ.get('OSUUS', 1))
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); l0, l1 = (np.linalg.norm(q[e[:, 0]] - q[e[:, 1]], axis=1) for q in (X, X + (Z - V)[np.unique(bb, return_index=True)[1]]))
    if np.median(l1/np.maximum(l0, 1e-6)) > 1.3: print(i, 'kulmat ovat eri järjestyksessä kuin RAW:ssa, ohitetaan'); continue
    if np.linalg.norm(d, axis=1).max() > 12: print(i, 'siirto yli 12 mm: onko RAW oikea?'); continue
    if i in A: s = np.clip((cKDTree(np.vstack(A[i])).query(X)[0] - 2)/10, 0, 1); d *= (s*s*(3 - 2*s))[:, None]
    Y = X + d; r = K.r(i).copy(); Z = Y[bb]; r[:, :6] = np.round((Z - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); a, c = (np.array(igl.per_vertex_normals(p, F.astype(np.int64))) for p in (X, Y)); g = r[:, 8:11].copy().view(np.int8)/127. + np.nan_to_num(c - a)[bb]; g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; r[:, 8:11] = np.round(g*127).astype(np.int8).view(np.uint8)
    o.update(V=Z.round(4).ravel().tolist(), raw=r.ravel().tolist()); json.dump(o, open(os.path.join(out, i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], 'kiinnitys' if i in A else '', '| siirto enintään %.1f mm' % np.linalg.norm(d, axis=1).max())
