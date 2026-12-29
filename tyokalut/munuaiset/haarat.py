# Draws the branches of the renal arteries that came out through the kidney back inside it: python3 haarat.py <raw folder from pura.mjs --kaikki> <out folder>
# The way is squeezed towards the centre of the kidney, so branches that joined still join; the tube moves by its middle line, so it keeps its thickness. The hilum stays.
import sys, os, json, numpy as np, trimesh, igl
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
RAW, OUT = sys.argv[1:3]; J = json.load(open(RAW + '/osat.json')); lo = np.array(J['lo']); sc = J['sc']; P = {p['id']: p for p in J['osat']}
VB = np.fromfile(RAW + '/v.bin', np.uint8).reshape(-1, 16); WB = np.fromfile(RAW + '/w.bin', np.uint8).reshape(-1, 8); I, L = (np.fromfile(RAW + f, '<u4').reshape(-1, 3) for f in ('/i.bin', '/j.bin'))
raw = lambda p: VB[p['a'][0]:p['a'][0] + p['v']].copy(); fine = lambda p: I[p['a'][2]:p['a'][2] + p['f']]; light = lambda p: L[p['a'][3]:p['a'][3] + p['f1']]
def mesh(p):
    v = raw(p)[:, :6].copy().view('<u2')*sc/65535 + lo; X, b = np.unique(v.round(3), axis=0, return_inverse=True); b = b.reshape(-1); f = b[fine(p)]; return X, f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])].astype(np.int64), b
def normals(X, F):
    n = np.zeros_like(X); f = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
    for c in range(3): np.add.at(n, F[:, c], f)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
step = lambda t: (lambda q: q*q*(3 - 2*q))(np.clip(t, 0, 1))
IN, TOP, FAR = .55, .84, 1.75 # shares of the way from the centre to the surface: untouched up to IN, and what was at FAR comes to TOP
NOTE = 'Munuaisen läpi tulleet haarat on vedetty munuaisen sisään yleisen anatomisen tiedon mukaan, joten niiden päät on mallinnettu.'
def bones(p): # weights as a table: point x bone
    q = WB[p['a'][0]:p['a'][0] + p['v']]; M = np.zeros((len(q), 256))
    for k in range(4): np.add.at(M, (np.arange(len(q)), q[:, k]), q[:, k + 4]/255)
    return M/M.sum(1, keepdims=True)
def pack(M): # the four heaviest, together 255
    o = np.argsort(-M, axis=1, kind='stable')[:, :4]; g = np.take_along_axis(M, o, 1); g /= g.sum(1, keepdims=True); n = np.round(g*255).astype(int); n[:, 0] += 255 - n.sum(1); o[n == 0] = 0; return np.c_[o, n].astype(np.uint8)
os.makedirs(OUT, exist_ok=True)
for art, ren, side in (('Z5bfb8', 'FMA7204', -1), ('Za82db', 'FMA7205', 1)):
    p = P[art]; X0, F, b = mesh(p); K, KF, _ = mesh(P[ren]); ray = trimesh.Trimesh(K, KF, process=False).ray; c = (K.min(0) + K.max(0))/2
    dist = lambda X: igl.signed_distance(X, K, KF)[0]; hil = np.array([-side, -.45, 0.]); hil /= np.linalg.norm(hil)
    A = coo_matrix((np.ones(len(F)*3), (F[:, [0, 1, 2]].T.ravel(), F[:, [1, 2, 0]].T.ravel())), shape=(len(X0),)*2).tocsr(); A = ((A + A.T) > 0).astype(float); n, lab = connected_components(A, directed=False); S = diags(1/np.asarray(A.sum(1)).ravel()) @ A
    mid = X0.copy()
    for k in range(n):
        m = np.flatnonzero(lab == k); T = cKDTree(X0[m]); mid[m] = [X0[m][q].mean(0) for q in T.query_ball_point(X0[m], 3.)]
    d = mid - c; r = np.linalg.norm(d, axis=1); u = d/r[:, None]; hit, who, _ = ray.intersects_location(np.repeat(c[None], len(u), 0), u, multiple_hits=True); R = np.zeros(len(u)); np.maximum.at(R, who, np.linalg.norm(hit - c, axis=1))
    t = r/R; q = np.maximum(t - IN, 0); a = TOP - IN; s = (FAR - IN)/a; g = np.where(t > IN, IN + a*(1 + 1/s)*q/(q + a*(1 + 1/s))*1., t) # slope 1 at IN, then flatter
    w = 1 - step(((u @ hil) - .45)/.3); before = dist(X0)
    for k in range(n): # a branch that lies wholly on the inner side of the kidney runs to the ureter and the renal pelvis: it stays
        m = lab == k
        if before[m].min() > 0 and (X0[m, 0]*side).max() < c[0]*side: w[m] = 0
    D = u*((np.minimum(g, t) - t)*R*w)[:, None]
    for _ in range(6): D = .5*D + .5*(S @ D)
    for _ in range(40): # hollows in the surface
        over = np.maximum(dist(X0 + D) + 1., 0)*(w > .99); G = -u*over[:, None]
        for _ in range(3): G = .5*G + .5*(S @ G)
        D += .5*G
    X = X0 + D; after = dist(X); free = w > .99
    print(art, 'outside away from the hilum:', (before[free] > .3).sum(), '->', (after[free] > .3).sum(), 'max', before[free].max().round(1), '->', after[free].max().round(1), '| in between:', (before[~free & (w > 0)] > .3).sum(), '->', (after[~free & (w > 0)] > .3).sum(), '| longest move', np.linalg.norm(D, axis=1).max().round(1))
    for k in range(n):
        m = lab == k
        if (after[m & free] > .3).any(): print('   left', k, X[m & free & (after > .3)].mean(0).round(), after[m & free].max().round(1))
    np.savez(OUT + '/' + art + '.npz', X0=X0, X=X, F=F, K=K, KF=KF)
    B = raw(p); far = np.linalg.norm(D, axis=1)[b] > .05; B[far, :6] = np.round((X[b] - lo)/sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6)[far]
    N = B[:, 8:11].view(np.int8)/127. + (normals(X, F) - normals(X0, F))[b]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); B[far, 8:11] = np.round(N[far]*127).astype(np.int8).view(np.uint8)
    # inside the kidney the branches bend with the kidney; towards the hilum they go over to the way of the trunk
    KV = raw(P[ren])[:, :6].copy().view('<u2')*sc/65535 + lo; near, who = cKDTree(KV).query(X, 12); g = 1/(near + 1)**2; g /= g.sum(1, keepdims=True); KM = (bones(P[ren])[who]*g[..., None]).sum(1)
    h = step((-after - .5)/4)
    for _ in range(4): h = .5*h + .5*(S @ h)
    h[(w > .99) & (after < 0)] = 1; h = h[b][:, None]; W = pack(bones(p)*(1 - h) + KM[b]*h)
    mi = p.get('mi') or ''; t = {'mi': mi if NOTE in mi else (mi + ' ' + NOTE).strip()}
    json.dump(dict(id=art, V=(B[:, :6].copy().view('<u2')*sc/65535 + lo).round(4).ravel().tolist(), raw=B.ravel().tolist(), W=W.ravel().tolist(), F=fine(p).ravel().tolist(), jarj=1, F1=light(p).ravel().tolist(), virhe=[0, .15], t=t), open(OUT + '/' + art + '.json', 'w'), ensure_ascii=False)
