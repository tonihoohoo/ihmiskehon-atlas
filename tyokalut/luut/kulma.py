# One sharp corner of a vessel or nerve becomes a round bend, and the rest of the surface stays as it is (issue 189): RAW=raw/ python3 tyokalut/luut/kulma.py ulos/ id "x,y,z[:matka];…"
# The corner is cut out "matka" mm to both sides (by default four radii, at least 2 mm), and a curve that leaves along the old tube puts the two ends together again. Places come from mutka.py.
# A corner that lies in another vessel or nerve is the place where two branches leave it: that one is not rounded.
# The shape of the bend follows general anatomy; nothing is measured from people. Look at the part afterwards, also at branches that start near the corner.
import sys, os, json, io, contextlib, numpy as np, manifold3d as m3
from scipy.sparse.csgraph import connected_components
from vaista import K, mesh, name
import pyorista as PY
from suoni import read, even, bow, unit
STEP, N = .1, 12
def tube(p, q): # closed tube with flat ends
    d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12; u = unit(np.cross(d[0], [0, 0, 1.] if abs(d[0][2]) < .9 else [1., 0, 0])); a = np.arange(N)*2*np.pi/N; V, F = [], []
    for k in range(len(p)):
        u = unit(u - d[k]*(u @ d[k])); V += list(p[k] + q[k]*(np.cos(a)[:, None]*u + np.sin(a)[:, None]*np.cross(d[k], u)))
        for j in range(N if k else 0): x, y = (k - 1)*N + j, (k - 1)*N + (j + 1) % N; F += [(x, y, y + N), (x, y + N, x + N)]
    n = len(V); V += [p[0], p[-1]]; F += [(n, (j + 1) % N, j) for j in range(N)] + [(n + 1, n - 1 - N + 1 + j, n - N + (j + 1) % N) for j in range(N)]; return solid(np.array(V), np.array(F))
solid = lambda v, f: m3.Manifold(m3.Mesh(np.ascontiguousarray(v, np.float32), np.ascontiguousarray(f, np.uint32)))
def arrays(m): m = m.to_mesh(); return np.array(m.vert_properties)[:, :3].astype(float), np.array(m.tri_verts).astype(np.int64)
def corner(v, f, ways, c, reach): # the surface with this corner rounded
    w, j = min(((k, int(np.linalg.norm(p - c, axis=1).argmin())) for k, (p, _) in enumerate(ways)), key=lambda a: np.linalg.norm(ways[a[0]][0][a[1]] - c)); p, q = ways[w]; r = float(np.median(q[max(0, j - 30):j + 30])); n = int((reach or max(4*r, 2))/STEP); a, b = max(j - n, 0), min(j + n, len(p) - 1); k = max(3, int(max(1.5*r, .6)/STEP))
    fat = max(1.5*r, 1.3*q[a:b + 1].max()) + .1
    if j - a < 5 or b - j < 5: print('  liian lähellä päätä', c); return v, f
    C = connected_components(PY.graph(v, f))[1]; mine = C[np.linalg.norm(v - p[j], axis=1).argmin()]; go = C[f[:, 0]] == mine; old = solid(*pack(v, f[go]))
    ta, tb = unit(p[a] - p[max(a - k, 0)]) if a else unit(p[k] - p[0]), unit(p[min(b + k, len(p) - 1)] - p[b]) if b < len(p) - 1 else unit(p[-1] - p[-1 - k]); (pa, ra), (pb, rb) = (ring(old, p[x], t, float(np.median(q[max(0, x - 8):x + 9]))) for x, t in ((a, ta), (b, tb))); w = max(r, .6)
    for _ in range(3): # the direction of the old tube itself, from two cuts
        ga, gb = ring(old, pa - ta*w, ta, ra)[0], ring(old, pb + tb*w, tb, rb)[0]; ta, tb = unit(pa - ga) if (pa - ga) @ ta > .7*w else ta, unit(gb - pb) if (gb - pb) @ tb > .7*w else tb; (pa, ra), (pb, rb) = ring(old, pa, ta, ra), ring(old, pb, tb, rb)
    m = np.vstack([pa, bow(pa, ta, pb, tb, 17)]); t = np.linspace(0, 1, 17); over = .8*r + .2; new = tube(np.vstack([pa - ta*over, m, pb + tb*over]), np.r_[.97*ra, ra + (rb - ra)*t*t*(3 - 2*t), .97*rb])
    if old.status() != m3.Error.NoError or new.status() != m3.Error.NoError: print('  ei ehjä', old.status(), new.status(), c); return v, f
    path, _ = even(p[a:b + 1], q[a:b + 1], .5); balls = [m3.Manifold.sphere(fat, 16).translate(x) for x in path[1:-1] if min(np.linalg.norm(x - p[a]), np.linalg.norm(x - p[b])) > 1.5*r]; cut = m3.Manifold.batch_boolean(balls, m3.OpType.Add) if balls else m3.Manifold()
    for x, y in zip(path[:-1], path[1:]): cut += tube(np.vstack([x, y]), np.full(2, fat))
    x = pack(v, f[go])[0]; top = unit(p[j] - (p[a] + p[b])/2); x = x[(np.linalg.norm(x - p[j], axis=1) < 2*r + n*STEP) & (np.linalg.norm(x - p[j] - ((x - p[j]) @ top)[:, None]*top, axis=1) < 2*r)] # the middle line stops short of the very tip
    if len(x): cut += tube(np.vstack([p[j], p[j] + top*(max(0, ((x - p[j]) @ top).max()) + .2)]), np.full(2, 2*r + .1))
    def crumb(s): y = arrays(s)[0]; return s.volume() < 40*r**3 and np.linalg.norm(y - p[j], axis=1).max() < n*STEP + 8*r and not any((((y - e) @ t > .6*r) & (np.linalg.norm(y - e, axis=1) < 2*r + .3)).any() for e, t in ((pa, -ta), (pb, tb))) # an arm goes on outwards from the cut
    keep = [s for s in (old - cut).decompose() if not crumb(s)]; res = m3.Manifold.batch_boolean(keep + [new], m3.OpType.Add); y, g = arrays(res); print('  ', np.round(c, 1).tolist(), 'paksuus %.1f, matka %.1f mm, paloja %d -> %d' % (2*r, n*STEP, len(old.decompose()), len(res.decompose()))); rest = f[~go]
    return pack(np.vstack([v, y]), np.vstack([rest, g + len(v)]))
def ring(s, c, t, r): # middle and radius of the old tube where it is cut
    z = unit(np.cross(t, [0, 0, 1.] if abs(t[2]) < .9 else [1., 0, 0])); R = np.stack([z, np.cross(t, z), t]); M = np.c_[R, -R @ c]; best = (1e9, c, r)
    for w in s.transform(M).slice(0).decompose():
        A = w.area(); P = np.array(w.to_polygons()[0]); g = P.mean(0)
        if np.linalg.norm(g) < .8*r + .1 and .4 < (A/np.pi)**.5/r < 1.7: best = min(best, (float(np.linalg.norm(g)), c + R[:2].T @ g, (A/np.pi)**.5), key=lambda k: k[0])
    return best[1:]
def pack(v, f): u, k = np.unique(f, return_inverse=True); return v[u], k.reshape(-1, 3)
if __name__ == '__main__':
    out, i, where = sys.argv[1:4]; os.makedirs(out, exist_ok=True); v, f = mesh(i)[:2]; v, f = v.astype(float), f.astype(np.int64); print(i, name(i))
    with contextlib.redirect_stdout(io.StringIO()): W = [even(p, q, STEP) for p, q in read(i) if len(p) > 1]
    for s in where.split(';'): c, _, r = s.partition(':'); v, f = corner(v, f, W, np.array(c.split(','), float), float(r or 0))
    v, f = pack(v, f); PY.save(out, i, v, f); z = os.path.join(out, i + '.json'); d = json.load(open(z)); d['virhe'] = [0, .4]; json.dump(d, open(z, 'w'))
