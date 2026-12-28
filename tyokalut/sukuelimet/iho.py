"""The skin of the scrotum and penis, made anew round the parts inside it: room for every layer, the raphe in the midline and the folds of the scrotum.
This skin is a piece of its own on the skin of the body (the last points of the part); the points of the body keep their numbers, because other files point at them."""
from sisalto import *
import scipy.sparse as sp, subprocess, trimesh; from scipy.sparse.csgraph import connected_components as cc
k = Keho(); ID = 'FMA7163'; v0, f0, r0, w0, j0 = k.v(ID), k.f(ID), k.r(ID), k.w(ID), k.j(ID); u, iv = np.unique(v0.round(2), axis=0, return_inverse=True); h = iv.ravel()[f0]; L = cc(sp.coo_matrix((np.ones(2*len(h)), (np.r_[h[:, 0], h[:, 1]], np.r_[h[:, 1], h[:, 2]])), (len(u),)*2), False)[1][iv.ravel()]
c = v0[f0].mean(1); near = L[f0[:, 0]][(abs(c[:, 0]) < 15) & (c[:, 1] < -180) & (c[:, 2] < 740) & (c[:, 2] > 700)]; pala = np.flatnonzero(L == np.bincount(near).argmax()); assert len(pala) < 9000 and np.ptp(pala) == len(pala) - 1 or len(pala) < 9000, 'palaa ei löydy' # the old piece: its places in the list are used again
own = np.zeros(len(v0), bool); own[pala] = True; fm, jm = f0[~own[f0].any(1)], j0[~own[j0].any(1)]; print('vartalon kolmioita', len(fm), 'vanhan palan', len(f0) - len(fm), 'pisteitä', len(pala))
g = Ruutu((-54, -210, 668), (54, -88, 806), .7); body = g.etaisyys(v0, fm); d = lambda i: g.etaisyys(k.v(i), k.f(i)); P = [pussin_kentta(g, s) for s in 'RL']; P = smin(P[0], P[1], 6)
sh = smin(d('FMA19618'), d('FMA19617'), 4); G = d('FMA18247'); X = g.X
KERROS = 4. # coats of the cord and testis, dartos; see kerrokset.py
mid = g.putki([[0, -146, 722], [0, -147, 742], [0, -149, 770]], [9.5, 9.5, 8.5]); pussi = smin(P - KERROS, mid, 9) # between the two halves
Z = g.X[:, 2].reshape(g.n); alh = np.clip((758 - Z)/14, 0, 1) # below its root the scrotum hangs free: it is whole on the side of the thigh too, so that nothing is bare when the legs open
tip = np.array([-.5, -182.8, 704.6]); pen = smin(sh - 3., G - 2.2, 3.5); pen = -smin(-pen, np.linalg.norm((X - tip)/np.array([1., 1.3, 1.]), axis=1).reshape(g.n) - 2.3, 1.2) # the foreskin reaches a little beyond the glans, with a small opening
al = smin(pussi, pen, 2.5); tot = smin(al, body + 40*alh, 7); fld = gaussian_filter(tot, .9); v, f = g.pinta(fld, raja=0); np.savez(TYO + 'iho_kentat.npz', lo=g.o, hi=g.o + (g.n - 1)*g.h, h=g.h, pussi=gaussian_filter(pussi, .9), al=al, pinta=fld, body=body, sh=sh, G=G, pen=gaussian_filter(pen, .7))
b = g.arvo(body, v); a_ = g.arvo(al, v); vap = v[f][:, :, 2].max(1) < 757; keep = np.where(vap, abs(a_[f]).max(1) < .8, (b[f].max(1) > .12) & (b[f].min(1) > -1) & (a_[f].max(1) < 8)); f = f[keep]; L = cc(sp.coo_matrix((np.ones(2*len(f)), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (len(v),)*2), False)[1]; f = f[L[f[:, 0]] == np.bincount(L[f[:, 0]]).argmax()]
u, iv = np.unique(f, return_inverse=True); v, f = v[u], iv.reshape(-1, 3); m = trimesh.Trimesh(v, f, process=False); n = np.array(m.vertex_normals)
for _ in range(2): # evens out the steps of the grid
    v = np.array(trimesh.smoothing.filter_taubin(trimesh.Trimesh(v, f, process=False), .5, .53, iterations=6).vertices)
# ---- relief
def kohina(p, s): rng = np.random.default_rng(s); K = rng.normal(size=(9, 3)); K /= np.linalg.norm(K, axis=1)[:, None]; K *= rng.uniform(.10, .36, 9)[:, None]; return np.sin(p@K.T + rng.uniform(0, 6.28, 9)).sum(1)/3
st = lambda a, b, t: (lambda q: q*q*(3 - 2*q))(np.clip((t - a)/(b - a), 0, 1)); n = normaalit(v, f); ax = abs(v[:, 0]);  dP = g.arvo(P, v); dE = np.minimum(g.arvo(sh, v), g.arvo(G, v)); bd = g.arvo(body, v)
ps = (1 - st(6, 10, dP))*(1 - st(728, 758, v[:, 2]))*st(3.5, 6.5, dE)*np.maximum(st(.8, 2.5, bd), 1 - st(740, 752, v[:, 2])); ph = (v[:, 2] + ax*.12)*2*np.pi/5.4 + kohina(v, 5)*4.2 # folds run sideways from the raphe
ry = ps*st(1.4, 5, ax)*(.12 + .88*st(-.45, .7, kohina(v*1.5, 8)))*np.maximum(0, .5 + .5*np.sin(ph))**1.4*.95
ala = np.where(ps > .2, 1., st(.15, .5, -n[:, 2] + n[:, 1]*.6)*st(-187, -184, v[:, 1])); sauma = np.exp(-(v[:, 0]/1.)**2)*ala*np.where(ps > .2, 1., .4)*st(.5, 3, bd) # the raphe goes on under the shaft as a low line
v = v + n*(ry + sauma)[:, None]; E_ = np.stack([ps, ry, sauma], 1)
# ---- fewer triangles, two levels
v.astype('<f4').tofile(TYO + 'pu.v'); f.astype('<u4').tofile(TYO + 'pu.i')
subprocess.run(['node', os.path.dirname(os.path.abspath(__file__)) + '/ohenna.mjs', TYO, '.1', '1100', '1.1'], check=True)
a = np.fromfile(TYO + 'pu.a', '<u4').reshape(-1, 3).astype(int); b = np.fromfile(TYO + 'pu.b', '<u4').reshape(-1, 3).astype(int); n = normaalit(v, f); us = np.unique(np.r_[a.ravel(), b.ravel()]); mp = np.full(len(v), -1); mp[us] = np.arange(len(us)); a, b, q, n, bd, E_ = mp[a], mp[b], v[us], n[us], bd[us], E_[us]
import igl
e = np.sort(np.concatenate([a[:, [0, 1]], a[:, [1, 2]], a[:, [2, 0]]]), 1); uq, cn = np.unique(e, axis=0, return_counts=True); rim = np.unique(uq[cn == 1]); T = trimesh.Trimesh(v0, fm, process=False); r = igl.point_mesh_squared_distance(q, v0, fm.astype(np.int64)); rim = rim[abs(bd[rim]) < 3]; q[rim] = r[2][rim]  # the edge lies on the skin of the body
ids = np.unique(fm); jj = ids[cKDTree(v0[ids]).query(q)[1]]; nr = (np.clip((6 - bd)/6, 0, 1)*st(742, 764, q[:, 2]))[:, None]; nn = r0[jj][:, 8:11].view(np.int8)/127.; n = n*(1 - nr) + nn*nr; n /= np.linalg.norm(n, axis=1)[:, None]
R = trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(np.r_[v0, q], np.r_[fm, a + len(v0)], process=False)); C = np.r_[v0, q][np.r_[fm, a + len(v0)]].mean(1); rs = np.random.default_rng(1); K = 48; h = rs.normal(size=(K, 3)); h /= np.linalg.norm(h, axis=1)[:, None]; D = n[:, None] + h[None]*.98; D /= np.linalg.norm(D, axis=2)[:, :, None]; O = np.repeat(q + n*.6, K, 0); h = R.intersects_first(O, D.reshape(-1, 3)); loc = np.where(h >= 0, np.linalg.norm(C[h] - O, axis=1), 1e9); ao = 1 - ((loc < 45)*np.clip(1 - loc/45, 0, 1)).reshape(-1, K).mean(1)
o = np.zeros((len(q), 16), np.uint8); o[:, :6] = np.round((q - k.lo)/k.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); o[:, 6] = o[:, 7] = np.clip(np.maximum(ao, .5*(1 - st(740, 752, q[:, 2])))*255, 60, 255); o[:, 8:11] = np.round(n*127).astype(np.int8).view(np.uint8); o[:, 11] = 40
W1 = np.zeros((len(q), NRYHMA)); dd, jw = cKDTree(v0[ids]).query(q, k=12); g_ = 1/(dd + 1)**2; g_ /= g_.sum(1, keepdims=True)
for c in range(12):
    for t in range(4): np.add.at(W1, (np.arange(len(q)), w0[ids[jw[:, c]]][:, t]), g_[:, c]*w0[ids[jw[:, c]]][:, 4 + t]/255.)
sv = (1 - st(1, 8, bd))*st(738, 753, q[:, 2]); W1 *= sv[:, None]; W1[:, 0] += 1 - sv; ow = koodaa(W1); np.savez(TYO + 'iho_paino.npz', q=q, W=W1) # the contents take the same weights, see painot in kirjasto.py; from the weights of the body at the root to the pelvis alone
N = len(v0); assert len(q) >= len(pala); no = np.r_[pala, N + np.arange(len(q) - len(pala))]; M = N + len(q) - len(pala); V = np.zeros((M, 3)); V[:N] = v0; V[no] = q; RR = np.zeros((M, 16), np.uint8); RR[:N] = r0; RR[no] = o; WW = np.zeros((M, 8), np.uint8); WW[:N] = w0; WW[no] = ow; from ommel import ompele; (fm, s1, na), (jm, s2, nb) = ompele(V, no[a], fm, (0, -.81, -.58)), ompele(V, no[b], jm, (0, -.81, -.58)); F = np.r_[fm, s1, na] # one whole skin: the cord and the penis pass through an opening in the skin of the body
json.dump(dict(id=ID, V=V.round(4).ravel().tolist(), raw=RR.ravel().tolist(), W=WW.ravel().tolist(), F=F.ravel().tolist(), F1=np.r_[jm, s2, nb].ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(TYO + 'iho_ulos.json', 'w')); np.savez(TYO + 'iho_uusi.npz', v=V, f=F, q=q, a=a, fm=fm, E=E_)
z = q[bd > 1]; S = np.minimum(sisallon_kentta(g, 'R'), sisallon_kentta(g, 'L')); print('sisällöstä ihoon vähintään: kives', g.arvo(S, z).min().round(2), 'nuora ja kivekset', g.arvo(P, z).min().round(2), 'paisuvaiset', g.arvo(sh, z).min().round(2), 'terska', g.arvo(G, z).min().round(2))
