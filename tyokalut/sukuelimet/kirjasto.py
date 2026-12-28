"""Shared tools for the parts of the external genitals. Millimetres, z up, +x the left side of the body, front -y.
ATLAS_TYO = working folder that holds raw/ (pura.mjs) and gets ulos/ (one JSON for each part, read by asenna.mjs).
Everything is placed by numbers: the distance fields of the parts already in the body tell what lies where."""
import json, os, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
TYO = os.environ['ATLAS_TYO'].rstrip('/') + '/'

class Keho:
    def __init__(s, d=TYO + 'raw/'):
        J = json.load(open(d + 'osat.json')); s.lo = np.array(J['lo']); s.sc = J['sc']; s.P = {p['id']: p for p in J['osat']}
        s.R = np.fromfile(d + 'v.bin', np.uint8).reshape(-1, 16); s.W = np.fromfile(d + 'w.bin', np.uint8).reshape(-1, 8)
        s.I = np.fromfile(d + 'i.bin', '<u4').reshape(-1, 3).astype(np.int64); s.J = np.fromfile(d + 'j.bin', '<u4').reshape(-1, 3).astype(np.int64)
    def r(s, i): p = s.P[i]; return s.R[p['a'][0]:p['a'][0] + p['v']]
    def v(s, i): return s.r(i)[:, :6].copy().view('<u2')*s.sc/65535 + s.lo
    def w(s, i): p = s.P[i]; return s.W[p['a'][0]:p['a'][0] + p['v']]
    def f(s, i): p = s.P[i]; return s.I[p['a'][2]:p['a'][2] + p['f']]
    def j(s, i): p = s.P[i]; return s.J[p['a'][3]:p['a'][3] + p['f1']]

class Ruutu:
    """a box of points with step h; fields are kept as float32 arrays"""
    def __init__(s, lo, hi, h):
        s.o = np.array(lo, float); s.h = h; s.n = np.ceil((np.array(hi) - s.o)/h).astype(int) + 1
        s.X = np.stack(np.meshgrid(*[s.o[k] + h*np.arange(s.n[k]) for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
    def etaisyys(s, v, f):
        import igl, hashlib # the same field is not computed twice
        c = TYO + 'valimuisti/' + hashlib.sha1(np.ascontiguousarray(v).tobytes() + np.ascontiguousarray(f).tobytes() + repr((s.o.tolist(), s.h, s.n.tolist())).encode()).hexdigest() + '.npy'
        if os.path.exists(c): return np.load(c)
        os.makedirs(TYO + 'valimuisti', exist_ok=True); D = igl.signed_distance(s.X, v, f.astype(np.int64), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0].reshape(s.n).astype(np.float32); np.save(c, D); return D
    def arvo(s, F, p): return map_coordinates(F, ((np.atleast_2d(p) - s.o)/s.h).T, order=1, mode='nearest')
    def suunta(s, F, p, e=.5):
        g = np.stack([s.arvo(F, p + d) - s.arvo(F, p - d) for d in np.eye(3)*e], 1); return g/(np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
    def putki(s, C, r): # distance to a chain of points with radius r (number or one for each point)
        C = np.asarray(C, float); r = np.broadcast_to(np.asarray(r, float), len(C)); q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; u = np.linspace(0, q[-1], int(q[-1]/(s.h*.4)) + 2)
        d, j = cKDTree(np.stack([np.interp(u, q, C[:, k]) for k in range(3)], 1)).query(s.X.astype(np.float32), workers=-1); return (d - np.interp(u, q, r)[j]).reshape(s.n).astype(np.float32)
    def pinta(s, F, sigma=0, raja=0, pienin=0):
        """closed surface F = raja (inside is smaller), pieces smaller than `pienin` mm3 left out"""
        import trimesh; from skimage.measure import marching_cubes
        F = gaussian_filter(F, sigma) if sigma else np.array(F); F = F.copy()
        for k in range(3): # never open at the edge of the box
            F[(slice(None),)*k + (0,)] = F[(slice(None),)*k + (-1,)] = abs(raja) + 5
        v, f, _, _ = marching_cubes(F, raja, spacing=(s.h,)*3); m = trimesh.Trimesh(v + s.o, f, process=True); 
        if m.volume < 0: m.invert()
        if pienin: 
            L = [q for q in m.split(only_watertight=False) if abs(q.volume) > pienin]; m = trimesh.util.concatenate(L)
        return np.array(m.vertices), np.array(m.faces)

def kuori(a, b, katko=None):
    """a sheet with thickness: outer surface a = (v, f) and inner surface b. katko: [(point, direction)], beyond these planes the sheet is cut off and the two rims are joined"""
    import trimesh
    A, B = [trimesh.Trimesh(*q, process=True) for q in (a, b)]
    for p, n in katko or []: A, B = [trimesh.intersections.slice_mesh_plane(q, -np.array(n, float), p, cap=False) for q in (A, B)]
    A, B = [max(q.split(only_watertight=False), key=lambda m: m.area) if katko else q for q in (A, B)]; A.merge_vertices(); B.merge_vertices(); V = np.r_[A.vertices, B.vertices]; F = [np.array(A.faces), np.array(B.faces)[:, ::-1] + len(A.vertices)]
    def renkaat(m):
        e = m.edges; u, i, c = np.unique(np.sort(e, 1), axis=0, return_index=True, return_counts=True); e = e[i[c == 1]]; nx = dict(e.tolist()); R = []
        while nx: 
            s, x = next(iter(nx.items())); r = [s]; del nx[s]
            while x != s and x in nx: r.append(x); x = nx.pop(x)
            R.append(r)
        return R
    RA, RB = renkaat(A), renkaat(B)
    for r in RA: # each outer rim with the inner rim nearest to it
        if not RB: break
        P = A.vertices[r]; j = min(range(len(RB)), key=lambda t: np.linalg.norm(B.vertices[RB[t]].mean(0) - P.mean(0))); q = RB[j]; Q = B.vertices[q]; s = int(np.argmin(np.linalg.norm(Q - P[0], axis=1))); q = q[s:] + q[:s]; i = t = 0; n, m = len(r), len(q)
        while i < n or t < m: # both rims run the same way round
            if t >= m or i < n and (i + 1)/n <= (t + 1)/m: F.append([[r[(i + 1) % n], r[i % n], q[t % m] + len(A.vertices)]]); i += 1
            else: F.append([[r[i % n], q[t % m] + len(A.vertices), q[(t + 1) % m] + len(A.vertices)]]); t += 1
    return V, np.concatenate([np.asarray(x) for x in F])

def smin(a, b, k): t = np.clip(.5 + .5*(b - a)/k, 0, 1); return b*(1 - t) + a*t - k*t*(1 - t)
def smax(a, b, k): return -smin(-a, -b, k)

def kaari(P, vali=1.5):
    """smooth curve through the points, evenly spaced"""
    from scipy.interpolate import PchipInterpolator, CubicSpline
    P = np.asarray(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1)**.5)]; c = CubicSpline(t, P)(np.linspace(0, t[-1], 400)); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    n = max(3, int(round(s[-1]/vali)) + 1); u = np.linspace(0, s[-1], n); return np.stack([np.interp(u, s, c[:, k]) for k in range(3)], 1)

def suoni(C, r, n=10):
    """closed tube along C: rings of n points + two caps. Returns points, triangles, distance along the course"""
    C = np.asarray(C, float); r = np.broadcast_to(np.asarray(r, float), len(C)); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    u = np.cross(T[0], [0, 0, 1.]) if abs(T[0][2]) < .9 else np.cross(T[0], [1., 0, 0]); U = []
    for t in T: u = u - t*(u@t); u /= np.linalg.norm(u); U.append(u)
    U = np.array(U); V = np.cross(T, U); a = np.arange(n)*2*np.pi/n; m = len(C)
    v = (C[:, None] + r[:, None, None]*(np.cos(a)[None, :, None]*U[:, None] + np.sin(a)[None, :, None]*V[:, None])).reshape(-1, 3); v = np.r_[v, [C[0] - T[0]*r[0]*.6], [C[-1] + T[-1]*r[-1]*.6]]
    i = np.arange(m - 1)[:, None]*n; k = np.arange(n)[None]; q = (k + 1) % n; A = (i + k).ravel(); B = (i + q).ravel(); f = np.r_[np.c_[A, B, B + n], np.c_[A, B + n, A + n]]
    k = np.arange(n); q = (k + 1) % n; e = (m - 1)*n; f = np.r_[f, np.c_[np.full(n, m*n), q, k], np.c_[np.full(n, m*n + 1), e + k, e + q]]
    return v, f, np.r_[np.repeat(s, n), 0, s[-1]]

def puu(oksat):
    """[(C, r[, n[, start distance]])] -> one part of many closed tubes; a branch starts inside its trunk"""
    V, F, D, o = [], [], [], 0
    for q in oksat:
        v, f, d = suoni(q[0], q[1], q[2] if len(q) > 2 else 10); V.append(v); F.append(f + o); D.append(d + (q[3] if len(q) > 3 else 0)); o += len(v)
    return np.concatenate(V), np.concatenate(F), np.concatenate(D)

def normaalit(v, f):
    n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], c)
    return n/(np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

NRYHMA = 75
def painot(keho, v, lahteet, k=16):
    """bone weights from the nearest points of the given parts, so that a new part moves with its surroundings"""
    X = np.concatenate([keho.v(i) for i in lahteet]); W = np.concatenate([keho.w(i) for i in lahteet]); near = (X[:, 2] < v[:, 2].max() + 60) & (X[:, 2] > v[:, 2].min() - 60); X, W = X[near], W[near]
    d, j = cKDTree(X).query(v, k=k); g = 1/(d + 1.5)**2; g /= g.sum(1, keepdims=True); D = np.zeros((len(v), NRYHMA))
    for b in range(k):
        for q in range(4): np.add.at(D, (np.arange(len(v)), W[j[:, b], q]), g[:, b]*W[j[:, b], 4 + q]/255.)
    if os.path.exists(TYO + 'iho_paino.npz') and v[:, 2].min() < 830: # what lies in the scrotum or the penis moves with their skin, higher up with the old surroundings
        z = np.load(TYO + 'iho_paino.npz'); d, j = cKDTree(z['q']).query(v, k=40); g = 1/(d + 3)**2; g /= g.sum(1, keepdims=True); S = (z['W'][j]*g[:, :, None]).sum(1); st = lambda a, b, t: (lambda x: x*x*(3 - 2*x))(np.clip((t - a)/(b - a), 0, 1)); m = np.maximum(st(775, 830, v[:, 2]), st(15, 35, d[:, 0]))[:, None]; D = D*m + S*(1 - m)
    return koodaa(D)
def koodaa(D):
    ix = np.argsort(-D, 1)[:, :4]; w = np.take_along_axis(D, ix, 1); w[w < .004] = 0; w /= w.sum(1, keepdims=True); q = np.floor(w*255).astype(int); q[:, 0] += 255 - q.sum(1); ix[q == 0] = 0; return np.c_[ix, q].astype(np.uint8)

def kosketukset(keho, v, f, lisa={}, ohita=(), raja=2.6, eniten=14):
    """[[part id, x, y, z], ...] the parts that lie closer than 2.6 mm, most of the shared surface first"""
    rng = np.random.default_rng(3); a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); m = 2500; j = rng.choice(len(f), m, p=ar/ar.sum()); u = rng.random((m, 2)); q = u.sum(1) > 1; u[q] = 1 - u[q]; P = a[j] + u[:, :1]*(b - a)[j] + u[:, 1:]*(c - a)[j]; out = []
    for i in list(keho.P) + list(lisa):
        if i in ohita or i in keho.P and keho.P[i]['s'] in ('skin', 'fat'): continue
        X = lisa[i][0][lisa[i][1]].reshape(-1, 3, 3) if i in lisa else keho.v(i)[keho.f(i)]; k = ((X.min(1) < v.max(0) + 3) & (X.max(1) > v.min(0) - 3)).all(1); X = X[k]
        if not len(X): continue
        X = np.concatenate([X.mean(1), X.reshape(-1, 3), (X[:, 0] + X[:, 1])/2, (X[:, 1] + X[:, 2])/2, (X[:, 0] + X[:, 2])/2]); d = cKDTree(X).query(P, distance_upper_bound=raja)[0]; h = d < raja
        if h.sum() >= 4: out.append((int(h.sum()), i, P[h].mean(0).round().astype(int).tolist()))
    return [[i, *p] for n, i, p in sorted(out, key=lambda t: -t[0])[:eniten]]

def vie(keho, id, v, f, tiedot, lahteet=(), matka=None, w=None, fb=None, virhe=(.05, .35), ao=(235, 255), n=None, lisa={}, ohita=(), c=None):
    """writes one part for asenna.mjs. matka: mm along a vessel or nerve from its trunk (the page uses it for the flow)"""
    import trimesh
    n = normaalit(v, f) if n is None else n; w = painot(keho, v, lahteet) if w is None else w; b = np.zeros((len(v), 4), np.uint8) if fb is None else fb
    if matka is not None: q = np.clip(np.round(np.asarray(matka)*10), 0, 65535).astype(int); b[:, 0] = q & 255; b[:, 1] = q >> 8
    raw = np.zeros((len(v), 16), np.uint8); raw[:, :6] = np.clip(np.round((v - keho.lo)/keho.sc*65535), 0, 65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[:, 6] = ao[0]; raw[:, 7] = ao[1]; raw[:, 8:11] = np.round(n*127).astype(np.int8).view(np.uint8); raw[:, 12:16] = b
    c = kosketukset(keho, v, f, lisa, (id, *ohita)) if c is None else c; m = trimesh.Trimesh(v, f, process=True); os.makedirs(TYO + 'ulos', exist_ok=True)
    json.dump(dict(id=id, V=np.asarray(v).round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=w.ravel().tolist(), F=f.ravel().tolist(), virhe=virhe, c=c, t=tiedot), open(TYO + f'ulos/{id}.json', 'w'), ensure_ascii=False)
    print(f'{id}: {len(f)} kolmiota, koko {np.ptp(v, 0).round(1).tolist()}, tilavuus {abs(m.volume)/1000:.2f} ml, umpinainen {m.is_watertight}, koskettaa {[q[0] for q in c][:8]}')

def vaihda(keho, i, pois=None, oksat=(), lahteet=(), tiedot={}, irti=None):
    """an old vessel or nerve whose loose pieces in the genital layer (the last triangles, p.suku) are taken away and replaced by new branches [(C, r, n, start distance mm)]. irti: which points of the rest leave too. pois: which points leave; None: every point of the loose pieces"""
    v, f, j, raw, w = keho.v(i), keho.f(i), keho.j(i), keho.r(i), keho.w(i); n0, n1 = [q//3 for q in keho.P[i].get('suku') or (0, 0)]; A, B = f[:len(f) - n0], f[len(f) - n0:]; a, b = j[:len(j) - n1], j[len(j) - n1:]
    if irti is not None: A, a = A[~irti[A].any(1)], a[~irti[a].any(1)]
    if pois is None: B, b = B[:0], b[:0]
    else: A, B, a, b = [q[~pois[q].any(1)] for q in (A, B, a, b)]
    X, F, G, D, o = [np.zeros((0, 3))], [np.zeros((0, 3), int)], [np.zeros((0, 3), int)], [np.zeros(0)], len(v)
    for C, r, n, d0 in oksat:
        x, t, d = suoni(C, r, n); m = np.arange(0, len(C), 3); m[-1] = len(C) - 1; z = np.arange(0, n, 2); X.append(x); F.append(t + o); D.append(d + d0)
        G.append(o + np.array([[[p*n + z[q], p*n + z[(q + 1) % len(z)], s*n + z[(q + 1) % len(z)]], [p*n + z[q], s*n + z[(q + 1) % len(z)], s*n + z[q]]] for p, s in zip(m[:-1], m[1:]) for q in range(len(z))]).reshape(-1, 3)); o += len(x)
    X, F, G, D = [np.concatenate(q) for q in (X, F, G, D)]; V = np.r_[v, X]; R = np.zeros((len(X), 16), np.uint8); q = np.clip(np.round(D*10), 0, 65535).astype(int)
    if len(X): R[:, :6] = np.round((X - keho.lo)/keho.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); R[:, 6], R[:, 7] = 235, 255; R[:, 8:11] = np.round(normaalit(X, F - len(v))*127).astype(np.int8).view(np.uint8); R[:, 12] = q & 255; R[:, 13] = q >> 8
    f, j = np.r_[A, B, F], np.r_[a, b, G]; us = np.unique(np.r_[f.ravel(), j.ravel()]); mp = np.full(len(V), -1); mp[us] = np.arange(len(us)); W = np.r_[w, painot(keho, X, lahteet or [i])] if len(X) else w; su = [3*(len(B) + len(F)), 3*(len(b) + len(G))]
    json.dump(dict(id=i, V=V[us].round(4).ravel().tolist(), raw=np.r_[raw, R][us].ravel().tolist(), W=W[us].ravel().tolist(), F=mp[f].ravel().tolist(), F1=mp[j].ravel().tolist(), jarj=1, virhe=[0, 0], c=kosketukset(keho, V[us], mp[f], {}, (i,)), t=dict(tiedot, suku=su if su[0] else None)), open(TYO + f'ulos/{i}.json', 'w'), ensure_ascii=False)
    print(i, 'pois', keho.P[i]['f'] - len(A) - len(B), 'jäi irtopätkiä', len(B), 'uusia', len(F)); return V[us], mp[f]

def kuva(nimi, osat, suunnat=((8, -60), (8, 120)), px=420, leikkaa=None):
    """a picture of the given parts only: [(v, f, colour)]; views as (elevation, azimuth). leikkaa: (point, direction), what lies on that side is cut away"""
    import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector as RM; from PIL import Image
    V, F, C, o = [], [], [], 0
    for v, f, c in osat: u, iv = np.unique(f, return_inverse=True); V.append(v[u]); F.append(iv.reshape(-1, 3) + o); C.append(np.tile(np.array(c, float), (len(f), 1))); o += len(u)
    V, F, C = map(np.concatenate, (V, F, C)); m = trimesh.Trimesh(V, F, process=False); N = normaalit(V, F); R = RM(m); c0 = (V.min(0) + V.max(0))/2; r = np.linalg.norm(np.ptp(V, 0))/2; out = []
    for e, a in suunnat:
        e, a = np.radians(e), np.radians(a); D = np.array([np.cos(e)*np.cos(a), np.cos(e)*np.sin(a), np.sin(e)]); X = np.array([-np.sin(a), np.cos(a), 0]); Y = np.cross(D, X); q = (V - c0); s = max(np.abs(q@X).max(), np.abs(q@Y).max())*1.03; t = np.linspace(-s, s, px); A, B = np.meshgrid(t, -t); O = c0 + D*(r + 5) + A.reshape(-1, 1)*X + B.reshape(-1, 1)*Y
        if leikkaa: p, w = map(np.asarray, leikkaa); w = w/np.linalg.norm(w); k = (D@w); O = O - D*np.maximum(0, ((O - p)@w)/k)[:, None] if k > .05 else O
        h = R.intersects_first(O, np.tile(-D, (len(O), 1))); im = np.ones((px*px, 3)); g = h >= 0; tri = V[F[h[g]]]; n0 = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); n0 /= np.linalg.norm(n0, axis=1)[:, None] + 1e-12
        back = n0@D < 0; tt = ((tri[:, 0] - O[g])*n0).sum(1)/((-D)@n0.T + 1e-12); P = O[g] - D*tt[:, None]; w3 = trimesh.triangles.points_to_barycentric(tri, P); n = (N[F[h[g]]]*w3[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; L = D*.55 + Y*.55 - X*.45; L /= np.linalg.norm(L); sh = np.where(back, .45, .28 + .72*np.clip(n@L, 0, 1)); im[g] = C[h[g]]*sh[:, None]; out.append(im.reshape(px, px, 3))
    Image.fromarray((np.clip(np.concatenate(out, 1), 0, 1)*255).astype(np.uint8)).save(TYO + nimi + '.png')
