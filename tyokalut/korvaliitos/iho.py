"""2: writes the skin and everything that follows it for ../sukuelimet/asenna.mjs: python3 iho.py (runs pinta.py too)"""
import json, subprocess
from pinta import *
import trimesh
if 'Korvan kiinnitys' in (K.P['FMA7163'].get('mi') or ''): sys.exit('jo tehty')
subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pinta.py')], check=True); V = np.load(TYO + 'pinta.npz')['V']
OUT = TYO + 'ulos/'; os.makedirs(OUT, exist_ok=True)
RM = trimesh.ray.ray_pyembree.RayMeshIntersector
def pos(raw, v): raw[:, :6] = np.clip(np.round((v - K.lo)/K.sc*65535), 0, 65535).astype('<u2').view(np.uint8).reshape(-1, 6)
def kirjoita(id, V, raw, t={}): json.dump(dict(id=id, V=V.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(id).ravel().tolist(), F=K.f(id).ravel().tolist(), F1=K.j(id).ravel().tolist(), jarj=1, virhe=[0, 0], t=t), open(OUT + id + '.json', 'w'), ensure_ascii=False)
near = lambda p, m=0: (np.abs(np.abs(p[:, 0]) - 70) < 34 + m)&(np.abs(p[:, 1] + 97) < 46 + m)&(np.abs(p[:, 2] - 1512) < 62 + m)
FS = f[near(x)[f].all(1)].astype(np.int64); FS = FS[(igl.doublearea(x, FS) > 1e-3)&(igl.doublearea(V, FS) > 1e-3)]
# points that only the light list uses follow the fine surface
def seuraa(p, V):
    d2, t, c = igl.point_mesh_squared_distance(p, x, FS)[:3]; b = trimesh.triangles.points_to_barycentric(x[FS[t]], c); return ((V - x)[FS[t]]*b[:, :, None]).sum(1), np.sqrt(d2)
fine = np.zeros(len(x), bool); fine[f] = 1; lt = np.setdiff1d(np.unique(J0), np.flatnonzero(fine)); lt = lt[near(x[lt], -2)]
dd, d = seuraa(x[lt], V); print('kevyen listan omat pisteet', len(lt), 'etäisyys', d.max().round(2)); V[lt] += dd*np.clip(2 - d/2, 0, 1)[:, None]
# normals and shade: old values times the change
raw = K.r('FMA7163').copy(); mv = np.linalg.norm(V - x, axis=1); moved = np.flatnonzero(mv > .03); dist = np.full(len(x), 99.); q = np.flatnonzero(near(x, 8)); dist[q] = cKDTree(V[moved]).query(V[q])[0]; sel = np.flatnonzero(dist < 6)
def ao(P, N, v):
    k = f[near(v, 25)[f].all(1)]; T = RM(trimesh.Trimesh(v, k, process=False)); C = v[k].mean(1); rs = np.random.default_rng(1); h = rs.normal(size=(96, 3)); h /= np.linalg.norm(h, axis=1)[:, None]; o = np.zeros(len(P))
    for r in h:
        D_ = N + .98*r; D_ /= np.linalg.norm(D_, axis=1)[:, None]; O = P + N*.35; t = T.intersects_first(O, D_); l = np.where(t >= 0, np.linalg.norm(C[t] - O, axis=1), 1e9); o += 1 - np.clip(1 - l/45, 0, 1)
    return o/len(h)
def nor(v, F): # welded
    n = normaalit(v, F); m = np.stack([np.bincount(iv, n[:, j]) for j in range(3)], 1)[iv]; return m/(np.linalg.norm(m, axis=1)[:, None] + 1e-12)
isl = np.isin(sel, lt); n0, n1 = nor(x, f), nor(V, f); l0, l1 = nor(x, J0), nor(V, J0); n0[lt], n1[lt] = l0[lt], l1[lt]
a0, a1 = ao(x[sel], n0[sel], x), ao(V[sel], n1[sel], V); b = np.clip(1 - dist[sel]/6, 0, 1)*(np.linalg.norm(n1[sel], axis=1) > .5); b = (b*b*(3 - 2*b))[:, None]; suhde = np.clip(a1/np.maximum(a0, .05), .45, 1.8)[:, None]
raw[sel, 6:8] = np.clip(np.round(raw[sel, 6:8]*(1 - b + b*suhde)), 8, 255); o = raw[sel, 8:11].view(np.int8)/127.; o = o*(1 - b) + n1[sel]*b; o /= np.linalg.norm(o, axis=1)[:, None]; raw[sel, 8:11] = np.round(o*127).astype(np.int8).view(np.uint8)
z = np.zeros((len(moved), 16), np.uint8); pos(z, V[moved]); raw[moved, :6] = z[:, :6]
kirjoita('FMA7163', V, raw, {'mi': (K.P['FMA7163'].get('mi') or '') + ' Korvan kiinnitys päähän ja korvan edessä oleva iho on muotoiltu yleisen anatomisen tiedon mukaan, niitä ei ole mitattu.'}); print('iho: siirtyi', len(moved), 'enintään', mv.max().round(2))
# the rest: the ears follow the skin, the others only give way
nV = normaalit(V, f)
def syvyys(p, v, n): # + inside
    d2, t, c = igl.point_mesh_squared_distance(p, v, FS)[:3]; b = trimesh.triangles.points_to_barycentric(v[FS[t]], c); m = (n[FS[t]]*b[:, :, None]).sum(1); m /= np.linalg.norm(m, axis=1)[:, None]; return -((p - c)*m).sum(1), m, np.sqrt(d2)
liik = cKDTree(x[moved]); nx = normaalit(x, f)
for q in M:
    if q['id'] in ('FMA7163', 'FMA70751') or q['s'] == 'skin': continue
    v, F = lue(q['k']); i = np.flatnonzero(near(v))
    if len(i): i = i[liik.query(v[i])[0] < 9]
    if not len(i): continue
    v1 = v.copy(); korva = q['id'].startswith('korvalehti_') or q['id'] == 'FMA52780'; s0, _, d = syvyys(v[i], x, nx)
    if korva: dd, _ = seuraa(v[i], V); v1[i] += dd*(1 - sm(1.5, 5, d))[:, None]
    raja = np.clip(s0, 0 if korva else .15, .6)
    for _ in range(4): s1, m, d1 = syvyys(v1[i], V, nV); e = np.where((d1 < 9)&(s0 > -.6), np.clip(raja - s1, 0, 9), 0); v1[i] -= e[:, None]*m
    e = np.linalg.norm(v1 - v, axis=1); k = np.flatnonzero(e > .03)
    if e.max() < .1: continue
    r = K.r(q['id']).copy(); z = np.zeros((len(k), 16), np.uint8); pos(z, v1[k]); r[k, :6] = z[:, :6]; a, c = normaalit(v, F), normaalit(v1, F); o = r[k, 8:11].view(np.int8)/127. + c[k] - a[k]; o /= np.linalg.norm(o, axis=1)[:, None] + 1e-9; r[k, 8:11] = np.round(o*127).astype(np.int8).view(np.uint8)
    print(q['id'], q['n'], 'pisteitä', len(k), 'enintään', e.max().round(2)); kirjoita(q['id'], v1, r)
