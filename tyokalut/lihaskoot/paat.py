"""The ends of the muscles, last of all: python3 paat.py <work folder> [site]; VAIN_KIINNI=1: only the attachments
Sharp folded edges of the named muscles and nerves melt (as in tyokalut/luut/sile.py), and each muscle goes to the areas of the bone where the atlas says it is attached (kiinnitykset.muoto.json) if it lay closer to them before."""
import sys, os, json, gzip, base64, struct, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
W = sys.argv[1]; SITE = sys.argv[2] if len(sys.argv) > 2 else 'site'; M = json.load(open(W + '/osat.json')); X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); T = np.fromfile(W + '/t', np.uint32).reshape(-1, 3).astype(int)
SMOOTH = {'Räätälinlihas':3, 'Hoikkalihas':3, 'Puolijänteinen lihas':3, 'Harjannelihas':2, 'Pakarahermot':1.5, 'Iso lähentäjälihas':2, 'Keskimmäinen pakaralihas':2, 'Keskimmäinen reisilihas':1.5} # mm a corner may move
if os.environ.get('VAIN_KIINNI'): SMOOTH = {} # only the attachments
def mesh(m): s = slice(m['v0'], m['v0'] + m['v']); _, a, one = np.unique(X0[s].round(3), axis=0, return_index=True, return_inverse=True); one = one.reshape(-1); t = one[T[m['f0']:m['f0'] + m['f']]]; return s, a, one, t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
def sharp(x, t): # corners of the edges where the surface turns more than 100 degrees, and their length
    c = np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]]); c /= np.maximum(np.linalg.norm(c, axis=1), 1e-9)[:, None]; e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); f = np.tile(np.arange(len(t)), 3); o = np.lexsort(e.T); e, f = e[o], f[o]; q = np.flatnonzero((e[1:] == e[:-1]).all(1)); q = q[(c[f[q]]*c[f[q + 1]]).sum(1) < -.17]; return e[q], np.linalg.norm(x[e[q, 0]] - x[e[q, 1]], axis=1).sum()
b = gzip.decompress(base64.b64decode(json.load(open(SITE + '/data/kiinnitykset.muoto.json'))['data'])); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); nv = sum(a[3] for a in h['a']); q = np.frombuffer(b, np.uint8, nv*6, 4 + n).astype(int).reshape(3, 2, nv); q = q[:, 0] | q[:, 1] << 8; q = (q >> 1) ^ -(q & 1); at = 0; A = {}
for a in h['a']: Q = np.cumsum(q[:, at:at + a[3]], 1) & 65535; at += a[3]; [A.setdefault(i, []).append((np.array(h['lo'])[:, None] + Q*h['q']).T) for i in a[2] if len(a[2]) == 1]
own = {n for g in json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat'].values() for n in g[0]}
for m in M:
    if m['n'] not in own and m['n'] not in SMOOTH: continue
    s, a, one, t = mesh(m); x0, x = X0[s][a], X[s][a]; k = len(a); e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); L = coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (k, k)).tocsr(); L.data[:] = 1; L = diags(1/np.maximum(L.sum(1).A1, 1)) @ L; say = []
    P = [z for z in A.get(m['id'], [])]
    if m['n'] in SMOOTH:
        w, y, l0 = np.zeros(k), x.copy(), sharp(x, t)[1]; high = np.clip((x0[:, 2] - 395)/20, 0, 1) if m['n'] in ('Räätälinlihas', 'Puolijänteinen lihas') else 1 # their ends below the knee are thin sheets that would fold
        for r in range(4):
            c = np.unique(sharp(y, t)[0])
            if len(c): w = np.maximum(w, np.clip(2 - cKDTree(x[c]).query(x)[0]/3, 0, 1)*high)
            for _ in range(12):
                for f in (.5, -.52): y += f*w[:, None]*(L @ y - y)
            d = y - x; y = x + d*np.minimum(1, SMOOTH[m['n']]/np.maximum(np.linalg.norm(d, axis=1), 1e-9))[:, None]
        l1 = sharp(y, t)[1]
        if l1 < l0: x = y; say.append('särmiä %.0f -> %.0f mm' % (l0, l1))
    for z in P:
        if len(z) < 4: continue
        z = z[::max(1, len(z)//200)]; gap = lambda x: np.median(cKDTree(np.vstack([x, x[t].mean(1)])).query(z)[0]); g0, g = gap(x0), gap(x)
        if g < g0 + .3 or g > 9: continue
        for _ in range(12): # a smooth pull of the nearest surface towards the area
            r, j = cKDTree(x).query(z); hold = (r > max(g0, .5)) & (r < 9)
            if not hold.any() or gap(x) < g0 + .15: break
            v = np.zeros_like(x); c = np.zeros(k); np.add.at(v, j[hold], (z - x[j])[hold]*(1 - .4/r[hold])[:, None]); np.add.at(c, j[hold], 1); u = v/np.maximum(c, 1)[:, None]; c = np.minimum(c, 1); near = cKDTree(z).query(x)[0] < .6; c = np.maximum(c, near)
            for _ in range(5): u = .5*u + .5*(L @ u); c = .5*c + .5*(L @ c)
            x = x + u/np.maximum(c, .3)[:, None]*.6
        say.append('kiinnitys %.1f -> %.1f (ennen %.1f) mm' % (g, gap(x), g0))
    X[s] = x[one]
    if say: print(m['n'], m['e'], '|', '; '.join(say))
X += (X0 - X)*np.clip((420 - X0[:, 2])/20, 0, 1)[:, None] # nothing changes in the lower leg
X.tofile(W + '/x1')
