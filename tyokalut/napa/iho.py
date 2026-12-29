"""The navel: a pit in the skin with a rim, a hood above, a furrowed floor and the knob of the scar, a hole for it in the fat under the skin, and the ring in the linea alba.
Writes FMA7163, ihorasva_vartalo and FMA11336 for ../sukuelimet/asenna.mjs. Old points of the skin keep their places in the list, new ones come last. ATLAS_TYO=<folder> python3 iho.py"""
import os, sys, json, numpy as np, trimesh, manifold3d as m3
A_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(A_, '..', 'sukuelimet'))
from kirjasto import *; from ommel import ompele
from trimesh.ray.ray_pyembree import RayMeshIntersector as RM
K = Keho(); OUT = TYO + 'ulos/'; os.makedirs(OUT, exist_ok=True); SKIN, FAT, ALBA = 'FMA7163', 'ihorasva_vartalo', 'FMA11336'
if 'Napa' in (K.P[SKIN].get('mi') or ''): sys.exit('jo tehty')
C = np.array([-.7, 987.]); NT = 72; R0 = 17.5; DEEP = 12.2 # middle (x, z), points round, outer edge and depth in mm
sm = lambda a, b, t: (lambda x: x*x*(3 - 2*x))(np.clip((np.asarray(t, float) - a)/(b - a), 0, 1))
V0, F0, J0 = K.v(SKIN), K.f(SKIN), K.j(SKIN)

# ---- the skin of the belly without the navel: an even surface near it, the true one at the edge
near = (np.hypot(V0[:, 0] - C[0], V0[:, 2] - C[1]) < 42) & (V0[:, 1] < -190); P = V0[near]; B = lambda x, z: np.stack([np.ones_like(x), x, z, x*x, x*z, z*z, z**3/50, x*x*z/50, x**4/2e3], -1)
co = np.linalg.lstsq(B(P[:, 0] - C[0], P[:, 2] - C[1]), P[:, 1], rcond=None)[0]; fit = lambda q: B(q[:, 0] - C[0], q[:, 1] - C[1])@co
def true(q, F):
    m = trimesh.Trimesh(V0, F[(np.abs(V0[F][:, :, 0]) < 60).all(1) & (V0[F][:, :, 1] < -190).all(1)], process=False); h, j, _ = RM(m).intersects_location(np.c_[q[:, 0], np.full(len(q), -260.), q[:, 1]], np.tile([0, 1., 0], (len(q), 1)), multiple_hits=False); y = np.full(len(q), np.nan); y[j] = h[:, 1]; return y
print('sovitteen virhe', np.abs(fit(P[:, [0, 2]]) - P[:, 1]).max().round(2))

# ---- the pit as rings. t = 0 to the body's left, 90 degrees up. Half width a, half height b, how far the middle has moved up, depth
t = np.arange(NT)*2*np.pi/NT; up = np.sin(t); side = np.cos(t)
KEY = np.array([ # a, b, up, depth
 [R0, R0, 0, 0], [15.6, 15.6, 0, -.03], [13.8, 13.6, 0, -.14], [12.2, 11.8, .0, -.34], [10.8, 10.3, .0, -.50], [9.6, 9.0, .1, -.48], [8.7, 8.0, .2, -.22], [8.05, 7.25, .35, .25], [7.6, 6.7, .5, .95], [7.3, 6.3, .8, 1.9], [7.1, 6.05, 1.2, 3.1],
 [6.95, 5.9, 1.7, 4.5], [6.8, 5.8, 2.1, 6.0], [6.6, 5.65, 2.4, 7.5], [6.35, 5.4, 2.5, 8.9], [6.0, 5.1, 2.5, 10.2], [5.5, 4.7, 2.4, 11.2], [4.95, 4.2, 2.2, 11.9], [4.4, 3.75, 2.0, 12.2], [3.8, 3.3, 1.75, 12.15], [3.2, 2.8, 1.55, 11.8], [2.6, 2.35, 1.4, 11.3], [2.0, 1.85, 1.3, 10.9], [1.35, 1.3, 1.25, 10.7], [.7, .7, 1.2, 10.6]])
KEY[:, 0] *= 1 - .10*sm(10.5, 8, KEY[:, 0]); KEY[:, 1] *= 1 + .07*sm(10.5, 8, KEY[:, 0])
from scipy.interpolate import PchipInterpolator
s = np.r_[0, np.cumsum(np.hypot(np.diff(KEY[:, 0]), np.diff(KEY[:, 3])) + .05)]; n = 44; u = np.linspace(0, s[-1], n); RG = PchipInterpolator(s, KEY)(u); RG[-1] = KEY[-1]
def rings():
    out, dep = [], []
    for k, (a, b, m, d) in enumerate(RG):
        g = sm(0, 3, d)*(1 - .5*sm(9, 12.2, d) if u[k] < s[18] else .5) # folds of the wall: strongest half way down
        fold = 1 + g*(.055*np.cos(3*t + .7) + .045*np.cos(5*t + 2.1) + .05*np.exp(-((np.angle(np.exp(1j*(t - 4.1))))/.16)**2)*-2.2 + .05*np.exp(-((np.angle(np.exp(1j*(t - 5.5))))/.14)**2)*-2.0 + -.09*np.exp(-((np.angle(np.exp(1j*(t - 1.0))))/.17)**2))
        rim = 1 + .035*np.cos(2*t + .5)*sm(R0, 10, a) # not a perfect oval
        x = C[0] + a*side*fold*rim; z = C[1] + m*sm(R0, 9, a) + b*up*fold*rim
        # the hood: the upper edge hangs over the hole, the lower edge slopes in
        ov = sm(12, 8.0, a)*(1 - sm(2.5, 7, d)); wall = (u[k] < s[18])*(1 - sm(8.5, 12.1, d)); z = z - 1.5*ov*sm(-.3, 1, up); z = z + 1.0*sm(0, 7, d)*wall*sm(.2, -1, up)
        dd = d + 1.0*sm(-.2, -1, up)*sm(.0, 2, d)*(1 - sm(4, 11, d))*(u[k] < s[18])*-1 + .30*sm(.3, 1, up)*-1*np.exp(-((a - 9.6)/1.6)**2)*(d < .3)
        if u[k] > s[18]: e = sm(.5, 2.4, a)*(1 - sm(3.6, 4.6, a)); dd = dd + e*(.35*np.cos(2*t + .5) + .3*np.cos(3*t + 1.9) + .75*np.exp(-(np.angle(np.exp(1j*(t - 4.5)))/.4)**2) + .5*np.exp(-(np.angle(np.exp(1j*(t - 1.9)))/.35)**2)) # the knob of the scar is lumpy and cleft
        q = np.c_[x, z]; y = fit(q); w = sm(12.5, R0, a); 
        if w > 0: tr = true(q, F0); y = y*(1 - w) + tr*w
        out.append(np.c_[x, y + dd, z]); dep.append(np.maximum(dd, 0)*np.ones(NT))
    return out, dep
R, dep = rings(); mid = R[-1].mean(0) - [0, .06, 0]; P1 = np.r_[np.concatenate(R), [mid]]; D1 = np.r_[np.concatenate(dep), RG[-1, 3]]
def net(rs, ts):
    f = []
    for a, b in zip(rs[:-1], rs[1:]):
        for i, j in zip(ts, np.roll(ts, -1)): f += [[a*NT + i, b*NT + j, a*NT + j], [a*NT + i, b*NT + i, b*NT + j]]
    f += [[rs[-1]*NT + i, len(P1) - 1, rs[-1]*NT + j] for i, j in zip(ts, np.roll(ts, -1))]; f = np.array(f); q = P1[f]; no = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); k = np.abs(q[:, 0, 0]) >= 0; return f if no[:NT//2, 1].mean() < 0 else f[:, ::-1]
fine = net(np.arange(n), np.arange(NT)); light = net(np.unique(np.r_[np.arange(0, n, 3), n - 1]), np.arange(0, NT, 3))
N0 = len(V0); V = np.r_[V0, P1]
def sew(B, A):
    c = V[B]; q = (np.hypot(c[:, :, 0] - C[0], c[:, :, 2] - C[1]).min(1) < 70) & (c[:, :, 1].max(1) < -185); a, b, cc = ompele(V, A + N0, B[q], (0, -1, 0), vara=.1); return np.r_[B[~q], a, b, cc]
F, J = sew(F0, fine), sew(J0, light); print('ihon kolmioita', len(F0), '->', len(F), 'kevyt', len(J0), '->', len(J))

# ---- shade, normals, weights
k_ = np.arange(N0, len(V)); r0, w0 = K.r(SKIN), K.w(SKIN); raw = np.zeros((len(V), 16), np.uint8); raw[:N0] = r0; W = np.zeros((len(V), 8), np.uint8); W[:N0] = w0
used = np.unique(F0); tr = cKDTree(V0[used]); surf = P1.copy(); surf[:, 1] = fit(P1[:, [0, 2]]); d, j = tr.query(surf, k=6); g = 1/(d + 1)**2; g /= g.sum(1, keepdims=True); raw[k_] = r0[used[j[:, 0]]]
D = np.zeros((len(P1), 256))
for b in range(6):
    for q in range(4): np.add.at(D, (np.arange(len(P1)), w0[used[j[:, b]], q]), g[:, b]*w0[used[j[:, b]], 4 + q]/255.)
W[k_] = koodaa(D) # the floor moves with the skin over it, the pit does not close
nn = normaalit(V, F); m = trimesh.Trimesh(V, F[(np.abs(V[F][:, :, 0]) < 90).all(1) & (V[F][:, :, 1] < -150).all(1)], process=False); rs = np.random.default_rng(1); h = rs.normal(size=(160, 3)); h /= np.linalg.norm(h, axis=1)[:, None]
q = nn[k_][:, None] + h[None]*.98; q /= np.linalg.norm(q, axis=2)[:, :, None]; hit = RM(m).intersects_any(np.repeat(P1 + nn[k_]*.12, 160, 0), q.reshape(-1, 3)).reshape(-1, 160); ao = 1 - hit.mean(1); ao = np.clip(.10 + .90*ao**.85, 0, 1); raw[k_, 6:8] = np.round(r0[used[j[:, 0]], 6:8]*ao[:, None])
o = r0[used][:, 8:11].view(np.int8)/127.; far = (o[j]*g[:, :, None]).sum(1); e = sm(15.2, R0, np.repeat(np.r_[RG[:, 0]], NT)); e = np.r_[e, 0][:, None]; b = nn[k_]*(1 - e) + far*e; b /= np.linalg.norm(b, axis=1)[:, None]; raw[k_, 8:11] = np.round(b*127).astype(np.int8).view(np.uint8)
raw[k_, :6] = np.round((P1 - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[k_, 15] = 0
MI = ' Napa on mallinnettu yleisen anatomisen tiedon mukaan, sen kokoa ja syvyyttä ei ole mitattu. Muoto on miehillä yleisin: pyöreähkö, ja yläreuna peittää aukkoa hieman.'
def write(id, V, raw, W, F, F1=None, virhe=(.02, .3), t={}):
    d = dict(id=id, V=V.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=W.ravel().tolist(), F=F.ravel().tolist(), virhe=list(virhe), t=t)
    if F1 is not None: d.update(F1=F1.ravel().tolist(), jarj=1, virhe=[0, 0])
    json.dump(d, open(OUT + id + '.json', 'w'), ensure_ascii=False)
write(SKIN, V, raw, W, F, J, t={'mi':(K.P[SKIN]['mi'] or '') + MI})

# ---- the fat leaves room for the pit: at the floor the skin is fixed to the abdominal wall and there is no fat
def tube(rows): # closed solid from rings of NT points
    m_ = len(rows); X = np.r_[np.concatenate(rows), [rows[0].mean(0)], [rows[-1].mean(0)]]; f = []; c = len(rows[0])
    for a in range(m_ - 1):
        for i in range(c): j = (i + 1) % c; f += [[a*c + i, a*c + j, (a + 1)*c + j], [a*c + i, (a + 1)*c + j, (a + 1)*c + i]]
    f += [[(i + 1) % c, i, m_*c] for i in range(c)] + [[(m_ - 1)*c + i, (m_ - 1)*c + (i + 1) % c, m_*c + 1] for i in range(c)]; m = trimesh.Trimesh(X, np.array(f), process=False); m.invert() if m.volume < 0 else None; return m
def man(m): return m3.Manifold(m3.Mesh(np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32)))
GAP = 1.5; rows = []; wall = [k for k in range(n) if u[k] <= s[18] and RG[k, 0] < 9.7]
for k in wall:
    q = R[k][::2]; c = q.mean(0); v = q - c; l = np.linalg.norm(v[:, [0, 2]], axis=1)[:, None]; rows.append(q + v/l*GAP*[1, 0, 1] + [0, GAP if len(rows) else -4, 0])
rows.append(rows[-1] + [0, 14, 0]); pit = tube(rows)
ring = [np.c_[C[0] + a*np.cos(q), np.full(40, y), C[1] + 1.6 + b*np.sin(q)] for q in [np.arange(40)*2*np.pi/40] for y, a, b in [(-203, 3.3, 1.95), (-196, 3.3, 1.95), (-191.6, 3.0, 1.65), (-182, 3.0, 1.65), (-174, 3.2, 1.8)]] # the ring: 6.0 x 3.3 mm (Oh ym. 2008)
def cut(id, solid, fb, ties):
    v, f, r, w = K.v(id), K.f(id), K.r(id), K.w(id); a = trimesh.Trimesh(v, f, process=False); a.merge_vertices(digits_vertex=3); a.update_faces(a.nondegenerate_faces()); z = man(a); b = z - man(solid); g = b.to_mesh(); x, y = np.array(g.vert_properties[:, :3], float), np.array(g.tri_verts, int); print(id, z.status(), round(z.volume()), '->', round(b.volume()), 'mm3, paloja', len(b.decompose()), 'kolmioita', len(f), '->', len(y))
    d, j = cKDTree(v).query(x); new = d > .02; q = r[j].copy(); nn = normaalit(x, y); q[new, 8:11] = np.round(nn[new]*127).astype(np.int8).view(np.uint8); q[:, :6] = np.round((x - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6)
    if fb: ro = K.v(id); q[new, 12:15] = 0; q[new, 15] = np.round(255*np.clip((-198.5 - x[new, 1])/11.5, 0, 1)) # the front of the hole goes with the skin, the back with the muscles
    if new.any(): w = w[j].copy(); w[new] = painot(K, x[new], [id]); 
    else: w = w[j]
    write(id, x, q, w, y, virhe=(0, .35), t=ties)
cut(FAT, pit, True, {}); cut(ALBA, tube(ring), False, {'mi':((K.P[ALBA].get('mi') or '') + ' Napa-aukon koko on julkaistusta mittauksesta (soikea aukko keskimäärin 6,0 × 3,3 mm). Paikka on mallinnettu navan mukaan.').strip(), 'd':'Vatsalihasten yhtymäkohta keskiviivassa. Navan kohdalla siinä on napa-aukko, jonka arpikudos sulkee.', 'lah':['Oh ym. 2008, Yonsei Med J 49:1004–1007 (napa-aukon koko ja siteiden kiinnitys, 57 vainajaa)']})
np.savez(TYO + 'napa.npz', floor=P1[(D1 > 9)], C=C, fv=P1, ff=fine)
