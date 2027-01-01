#!/usr/bin/env python3
"""Ilmeiden osaliikkeet ICT-FaceKitistä (MIT) tämän mallin kasvoihin.
python3 tyokalut/ilmeet/tee.py <ICT-FaceKit/FaceXModel> <pinta.json> [site]
pinta.json: ihon pisteet ja kolmiot, tehdään skriptillä pinta.mjs. Tulos: site/data/ilmeet.json
The face of ICT is laid on the skin of the atlas once; what is stored are its points on our skin and how far each of the movements takes them. The page spreads that field
on the skin, hair and muscles by place (ilmeet.js), so nothing here depends on the order of the points of our own meshes."""
import sys, os, json, gzip, base64, struct
import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
SRC, SKIN, SITE = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else 'site'
I = json.load(open(os.path.join(SRC, 'vertex_indices.json'))); NAMES = [n for n in I['expressions'] if not n.startswith(('eyeBlink', 'eyeLook', 'eyeWide'))]  # the lids slide on our own globe by the measures of ydin.js
def obj(f): return np.array([[float(a) for a in l.split()[1:4]] for l in open(os.path.join(SRC, f + '.obj')) if l.startswith('v ')])
ax = lambda v: np.stack([v[:, 0]*10, -v[:, 2]*10, v[:, 1]*10], 1)  # cm, y up, z forwards -> mm, z up, -y forwards
B = ax(obj('generic_neutral_mesh')); d = json.load(open(SKIN)); S = np.array(d['x']).reshape(-1, 3); T = np.array(d['t']).reshape(-1, 3)
S0 = S[np.unique(T)]; F = S0[(S0[:, 2] > 1395) & (S0[:, 1] < -60)]; front = F[F[:, 1] < -95]
# Landmarks of the 68-point scheme, read from the front view of our face (x, z). x < 0 is the right side of both.
P = {36:(-43.2,1529), 39:(-15.6,1526), 42:(14.3,1526), 45:(42,1529), 37:(-34,1532), 38:(-25,1532.3), 43:(23.5,1532.3), 44:(32.5,1532), 40:(-24,1522), 41:(-34,1522), 47:(23,1522), 46:(33,1522),
 48:(-23.8,1467.8), 54:(22.8,1467.5), 50:(-4.8,1475.6), 51:(-.5,1474.7), 52:(4,1475.6), 57:(-.5,1459), 58:(-9,1459.5), 56:(8,1459.5), 30:(0,1495), 31:(-9,1487), 35:(9,1487), 33:(0,1485), 27:(0,1532), 8:(0,1431),
 19:(-34,1552), 24:(33,1552), 21:(-10,1547.5), 22:(9.5,1547.5), 17:(-52,1543), 26:(51,1543)}
SEAM = {61:(-10,-186.3,1468.1), 62:(-.5,-189.8,1468.3), 63:(9.5,-186.2,1467.8), 67:(-10,-186.3,1467.9), 66:(-.5,-189.8,1468.1), 65:(9.5,-186.2,1467.6)}  # where the lips meet, from cross sections
def on(x, z):
    r = np.hypot(front[:, 0] - x, front[:, 2] - z); q = front[r < 2.5]; return (x, q[:, 1].min() if len(q) else front[r.argmin(), 1], z)
L = I['idx_to_landmark_verts']; A = np.array([on(*p) for p in P.values()] + list(SEAM.values())); C = B[[L[k] for k in [*P, *SEAM]]]
a0, c0 = A.mean(0), C.mean(0); U, s, Vt = np.linalg.svd((A - a0).T@(C - c0)); R = U@np.diag([1, 1, np.linalg.det(U@Vt)])@Vt; k = s.sum()/((C - c0)**2).sum()
sim = lambda v: k*(v - c0)@R.T + a0; W = RBFInterpolator(sim(C), A - sim(C), kernel='thin_plate_spline', smoothing=2); n = 11248
N = sim(B[:n]); w0 = W(N); far = np.linalg.norm(w0, axis=1); N = N + w0*np.minimum(1, 14/np.maximum(far, 1e-6))[:, None]; tr = cKDTree(F)
DEL = {f:k*(ax(obj(f)) - B)@R.T for f in NAMES}; jo = np.linalg.norm(DEL['jawOpen'][:n], axis=1)
mouth = (abs(N[:, 0]) < 26) & (abs(N[:, 2] - 1467.5) < 10)
for it in range(6):  # laid on the skin little by little; the lips keep to the landmarks, or the two would mix at the slit
    r, j = tr.query(N); ok = (r < 10) & ~mouth; q = cKDTree(N[ok]); dd, jj = q.query(N, k=24); w = np.exp(-(dd/6)**2) + 1e-9; N = N + .8*(((F[j] - N)[ok][jj]*w[..., None]).sum(1)/w.sum(1)[:, None])*(1/(1 + (dd[:, 0]/5)**2))[:, None]
moves = np.zeros(n)
for f in NAMES: moves = np.maximum(moves, np.linalg.norm(DEL[f][:n], axis=1))
keep = np.where((moves > .12) | (np.arange(n) < 6706))[0]; X = N[keep]; r = tr.query(X)[0]
# upper lip and what is above it 1, lower 2, away from the slit 0: a point beside the slit follows its own lip only
near = (abs(X[:, 0] + .5) < 27) & (abs(X[:, 2] - 1467.5) < 16) & (X[:, 1] < -150); half = .5*jo[L[66]]; side = np.where(near, np.where(jo[keep] > half, 2, 1), 0).astype(np.uint8)
out = bytearray(); heads = []; Q = .02
lo = X.min(0); xs = np.round((X - lo)/.01).astype('<u2'); out += xs.tobytes(order='F') + side.tobytes()
for f in NAMES:
    v = np.round(DEL[f][keep]/Q).astype('<i2'); m = np.abs(v).max(1) > 1; idx = np.where(m)[0]; heads.append([f, len(idx)]); out += np.packbits(m).tobytes() + v[idx].tobytes(order='F')
def rigid(f):  # how the lower teeth of ICT move: the jaw
    b = sim(B[17039:21451]); e = DEL[f][17039:21451]; m = np.linalg.norm(e, axis=1) > 1e-3
    if m.sum() < 50: return None
    a, c = b[m], b[m] + e[m]; ma, mc = a.mean(0), c.mean(0); U, _, Vt = np.linalg.svd((c - mc).T@(a - ma)); M = U@np.diag([1, 1, np.linalg.det(U@Vt)])@Vt; return M, mc - M@ma
jaw = {}
for f in NAMES:
    q = rigid(f)
    if q is not None: M, t = q; jaw[f] = [round(float(v), 5) for v in np.c_[M, t].ravel()]; c = np.array([[-48, -98, 1512], [48, -98, 1512]]); print(f, 'kulma', round(float(np.degrees(np.arccos((np.trace(M) - 1)/2))), 1), 'nivelnastat siirtyvät', (c@M.T + t - c).round(1).tolist(), 'etuhampaat', (M@np.array([0, -176, 1462]) + t - [0, -176, 1462]).round(1))
J = {'lahde':'ICT-FaceKit, USC Institute for Creative Technologies, MIT, https://github.com/ICT-VGL/ICT-FaceKit', 'n':len(keep), 'lo':[round(float(v), 4) for v in lo], 'askel':.01, 'q':Q, 'liikkeet':heads, 'leuka':jaw, 'data':base64.b64encode(gzip.compress(bytes(out), 9, mtime=0)).decode()}
f = os.path.join(SITE, 'data', 'ilmeet.json'); json.dump(J, open(f, 'w'), separators=(',', ':'), ensure_ascii=False); print(f, os.path.getsize(f)//1024, 'kt, pisteitä', len(keep), 'ihosta mm (50/95/100 %)', np.percentile(r, [50, 95, 100]).round(2), 'mittakaava', round(float(k), 3))
