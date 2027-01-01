# Where a branch leaves its trunk (issue 189): RAW=raw/ python3 tyokalut/luut/lahto.py ulos/ haara runko [osuus .9]
# A branch modelled as its own tube goes into the wall of the trunk at a sharp corner, often half beside it. Here every place where it goes in gets a rounded foot that spreads onto the trunk, in proportion ("osuus") to how wide the branch is there. The trunk does not change, and the old branch is kept as it is around the foot.
# PIENET=20 leaves out loose pieces smaller than that (mm³), such as a stub that KATKO cut off.
# OHI="x,y,z:r;…" = no foot within r mm of these places, VAIN = only there. KATKO="x,y,z:r;…" takes away what is left of the branch in that ball: a hidden end that comes out through the other wall.
# runko can be several parts joined with +, and a part that is already in ulos/ is read from there when UUDET=1.
import sys, os, json, numpy as np, igl
import manifold3d as m3
from scipy.cluster.hierarchy import fcluster, linkage
from vaista import mesh, K
import pyorista as PY
E8 = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]])
def sd(Y, X, F): d = np.sqrt(igl.point_mesh_squared_distance(Y, X, F)[0]); return np.where(np.abs(igl.fast_winding_number(X, F, Y)) > .5, -d, d)
def surface(f, lo, n, h): # where the field is negative
    I = np.stack(np.meshgrid(*[np.arange(q) for q in n], indexing='ij'), -1).reshape(-1, 3); Y = lo + I*h; v = f(Y); v[((I == 0) | (I == n - 1)).any(1)] = 1; v[np.abs(v) < 1e-4] = 1e-4; m = np.array([n[1]*n[2], n[2], 1]); c = I[(I < n - 1).all(1)]; C = np.stack([(c + e) @ m for e in E8], 1); C = C[(v[C] < 0).any(1) & (v[C] > 0).any(1)]
    V, T = igl.marching_cubes(v, Y, C, 0.)[:2]; T = T.astype(np.int64); return V, T[:, ::-1] if np.einsum('ij,ij->i', V[T[:, 0]], np.cross(V[T[:, 1]], V[T[:, 2]])).sum() < 0 else T
def shape(i, out):
    f = os.path.join(out, i + '.json')
    if os.environ.get('UUDET') and os.path.exists(f): d = json.load(open(f)); return np.array(d['V'], float).reshape(-1, 3), np.array(d['F'], np.int64).reshape(-1, 3)
    return mesh(i)[0].astype(float), mesh(i)[1].astype(np.int64)
def several(b, out): B = [shape(i, out) for i in b.split('+')]; return np.vstack([v for v, _ in B]), np.vstack([t + sum(len(v) for v, _ in B[:j]) for j, (_, t) in enumerate(B)])
def near(key, c): return any(np.linalg.norm(c - np.array(s.split(':')[0].split(','), float)) < float(s.split(':')[1]) for s in filter(None, os.environ.get(key, '').split(';')))
if __name__ == '__main__':
    out, a, b = sys.argv[1:4]; part = float(sys.argv[4]) if len(sys.argv) > 4 else .9; os.makedirs(out, exist_ok=True)
    A = shape(a, out); B = several(b, out); x, _ = PY.fine(*A, .8)
    d = sd(x, *B); q = x[np.abs(d) < .35]; feet = []; print(a, K.P[a]['n'], '->', [K.P[i]['n'] for i in b.split('+')])
    if not len(q): print('  ei kosketa')
    l = fcluster(linkage(q), 1.6, 'distance') if len(q) > 1 else np.zeros(0)
    for c in np.unique(l):
        p = q[l == c]; o = p.mean(0); r = np.median(np.linalg.norm(p - o, axis=1)); k = np.clip(part*r, .5, 6); out_ = (d > .5) & (np.linalg.norm(x - o, axis=1) < 2*r + 1.5)
        if len(p) < 6 or near('OHI', o) or os.environ.get('VAIN') and not near('VAIN', o): print('  ohi', o.round(), len(p)); continue
        h = np.clip(r/12, .12, .35); lo, hi = p.min(0) - 1.6*k - r, p.max(0) + 1.6*k + r
        def f(Y):
            da, db = sd(Y, *A), sd(Y, *B); w = np.clip((1.6*k + r + np.linalg.norm(p - o, axis=1).max() - np.linalg.norm(Y - o, axis=1))/k, 0, 1); q = np.clip(k - np.abs(da - db), 0, None)/k; s = np.minimum(da, db) - q*q*k*w/4
            return np.maximum(np.maximum(s + .1*(1 - np.clip(q*4, 0, 1)), -db - max(.3, 2*h)), s - db + .05 + .02*k)
        V, T = surface(f, lo, np.ceil((hi - lo)/h).astype(int) + 1, h); M = m3.Manifold(m3.Mesh(V.astype(np.float32), T.astype(np.uint32))); P = sorted(M.decompose(), key=lambda u: -u.volume())
        if not P: print('  tyhjä', o.round()); continue
        M = P[0].to_mesh(); V, T = np.array(M.vert_properties)[:, :3].astype(float), np.array(M.tri_verts).astype(np.int32); u = igl.qslim(V, T, int(min(len(T), 900))); feet.append((np.array(u[0]), np.array(u[1]).astype(np.int64))); print('  juuri', o.round(1), 'säde %.1f pyöristys %.1f' % (r, k), M and [round(v.volume(), 1) for v in P][:3])
    m = m3.Mesh(A[0].astype(np.float32), A[1].astype(np.uint32)); m.merge()
    try: M = m3.Manifold(m)
    except m3.ManifoldError: M = None
    for s in filter(None, os.environ.get('KATKO', '').split(';')): p, r = s.split(':'); M = M - m3.Manifold.sphere(float(r), 32).translate(tuple(map(float, p.split(','))))
    G = [m3.Manifold(m3.Mesh(v.astype(np.float32), t.astype(np.uint32))) for v, t in feet]
    if M is not None and M.status() == m3.Error.NoError and M.volume() > 0 and all(g.status() == m3.Error.NoError for g in G): m = m3.Manifold.batch_boolean([M] + G, m3.OpType.Add); P = m.decompose(); small = [p for p in P if p.volume() < float(os.environ.get('PIENET', 0))]; print('  pois', [round(p.volume(), 1) for p in small]) if small else 0; m = m3.Manifold.batch_boolean([p for p in P if p not in small], m3.OpType.Add).to_mesh(); V, T = np.array(m.vert_properties)[:, :3].astype(float), np.array(m.tri_verts).astype(np.int64)
    else: print('  vanha pinta on avoin: juuri lisätään sen viereen'); V, T, n = [A[0]], [A[1]], len(A[0]); [(V.append(v), T.append(t + sum(len(z) for z in V[:-1]))) for v, t in feet]; V, T = np.vstack(V), np.vstack(T)
    PY.save(out, a, V, T)
