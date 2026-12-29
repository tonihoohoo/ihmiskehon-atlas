"""5: what lies under the new skin of the feet: python sisus.py. Vessels, nerves, tendons and joint ligaments that the slimmer toes would leave outside are drawn in, the fat of the toes is made anew and that of the foot follows the skin."""
from verkko import *
import manifold3d as m3
SYV = .55 # mm of skin over the parts
_t = {}
def taulu(): # the forefoot and each toe read from a grid: a hundred times faster than working them out
    g = Ruutu([30, -246, -20], [162, -134, 60], .8); f = TYO + 'valimuisti/taulu.npy'
    if not os.path.exists(f): np.save(f, np.stack([_jalka(g.X), *[_varvas(i, g.X) for i in range(5)]]).astype(np.float32))
    _t.update(g=g, a=np.load(f).reshape(6, *g.n))
_jalka, _varvas = jalka, varvas
def jalka(X):
    X = np.atleast_2d(X); m = X[:, 1] < -135; d = np.empty(len(X)); d[m] = _t['g'].arvo(_t['a'][0], X[m]) if m.any() else 0; d[~m] = vartalo(X[~m]) if (~m).any() else 0; return d
def varvas(i, X): return _t['g'].arvo(_t['a'][i + 1], X)
def nettu(X): # the field, and in the toes the field of the toe that most of the surroundings belong to: a vessel in a cleft goes whole into one toe
    d = jalka(X); g = np.zeros_like(X); m = d > -SYV
    if m.any(): g[m] = normaali(jalka, X[m], .3)
    k = np.flatnonzero((X[:, 1] < -186) & (d > -SYV))
    if len(k):
        T = np.stack([varvas(i, X[k]) for i in range(5)], 1); tr = cKDTree(X[k]); own = np.array([T[q].mean(0).argmin() for q in tr.query_ball_point(X[k], 6.)])
        for i in range(5):
            q = k[own == i]
            if len(q): f = lambda p: varvas(i, p); d[q] = np.maximum(d[q], f(X[q])); g[q] = normaali(f, X[q], .3)
    return d, g
def sisaan(i):
    x = K.v(i); s = 1 if x[:, 0].mean() > 0 else -1; out = x.copy()
    for s in (1, -1): # parts on both sides are handled a side at a time
        k = np.flatnonzero((x[:, 2] < 125) & (x[:, 0]*s > 5))
        if len(k) < 3: continue
        X = out[k] if s > 0 else mir(out[k])
        if jalka(X).max() < -.35: continue
        X1 = X.copy(); near = cKDTree(X).query(X, k=min(24, len(X))); w = np.exp(-(near[0]/3.)**2)
        for r in range(40):
            d, g = nettu(X1); need = np.maximum(d + SYV, 0)
            if need.max() < .02: break
            u = -g*need[:, None]; a = (u[near[1]]*w[:, :, None]).sum(1)/np.maximum((w*(need[near[1]] > 0)).sum(1), 1e-9)[:, None]; m = np.exp(-(cKDTree(X[need > 0]).query(X)[0]/3.)**2)[:, None]; X1 += a*m
        out[k] = X1 if s > 0 else mir(X1)
    return out
def kirjoita(i, v, f, raw, W, f1=None, fb=None):
    raw = raw.copy(); raw[:, :6] = np.clip(np.round((v - K.lo)/K.sc*65535), 0, 65535).astype('<u2').view(np.uint8).reshape(-1, 6); z = dict(id=i, V=v.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=W.ravel().tolist(), F=f.ravel().tolist(), virhe=[0, .35], t={})
    if f1 is not None: z.update(F1=f1.ravel().tolist(), jarj=1, virhe=[0, 0])
    json.dump(z, open(TYO + f'ulos/{i}.json', 'w'))
man = lambda v, f: m3.Manifold(m3.Mesh(np.asarray(v, np.float32), np.asarray(f, np.uint32)))
def rasva(s, osat):
    i = 'ihorasva_jalka_' + 'LR'[s < 0]; q = (lambda p: p) if s > 0 else mir; x, f, r, w = q(K.v(i)), K.f(i), K.r(i), K.w(i); f = f if s > 0 else f[:, ::-1]; v = x.copy(); outer = r[:, 15] > 127
    for _ in range(12): # the outer side goes with the skin; what would come through is drawn in
        k = np.flatnonzero((x[:, 2] < 158) & outer); d = jalka(v[k]); lim = np.maximum(-1.2, np.minimum(-.5, 0*d - 1.0)); m = np.where(x[k, 2] > 120, np.maximum(d + .4, 0), np.maximum(d - lim, 0)); v[k] -= normaali(jalka, v[k], .4)*m[:, None]*np.clip((158 - x[k, 2])/12, 0, 1)[:, None]
    k = np.flatnonzero((x[:, 2] < 125) & ~outer); d = jalka(v[k]); v[k] -= normaali(jalka, v[k], .4)*np.maximum(d + 1.2, 0)[:, None]
    P = np.concatenate([q(a)[(q(a)[:, 1] < -165) & (q(a)[:, 0] > 0) & (q(a)[:, 2] < 40)] for a in osat]); t = cKDTree(P); Y = -184.; h = .8; g = Ruutu([52, -243, -15], [152, Y + .5, 30], h); D = jalka(g.X); O = np.maximum(D + 1.2, 1.3 - t.query(g.X, distance_upper_bound=4)[0].clip(0, 4)).reshape(g.n).astype(np.float32) # shell between the skin and the parts
    a, b = g.pinta(O, 1., 0, 40); a, b, _, _ = harvenna(a, b, 0*a, .2, .5, 'r' + str(s)); A = man(a, b); B = man(v, f); B = B.trim_by_plane((0, 1, 0), Y); u = (A + B).to_mesh(); V2, F2 = np.array(u.vert_properties[:, :3], float), np.array(u.tri_verts, int); print(i, A.status(), B.status(), 'tilavuus', round(man(x, f).volume()/1000), round((A + B).volume()/1000), 'kolmioita', len(f), len(F2))
    M = trimesh.Trimesh(V2, F2, process=True); L = [z for z in M.split(only_watertight=False) if abs(z.volume) > 5]; M = trimesh.util.concatenate(L); V2, F2 = np.array(M.vertices), np.array(M.faces); d, j = cKDTree(v).query(V2); R2, W2 = r[j].copy(), w[j].copy(); uus = d > .02; n = normaalit(V2, F2); dd = jalka(V2)
    o = R2[:, 8:11].view(np.int8)/127.; o = o*[s, 1, 1]; o[V2[:, 1] < -150] = n[V2[:, 1] < -150]; o[uus] = n[uus]; o = o*[s, 1, 1]; R2[:, 8:11] = np.round(o*127).astype(np.int8).view(np.uint8); e = uus & (V2[:, 1] < Y + 1); R2[e, 15] = np.where(dd[e] > -2.1, 255, 0); u = V2[:, 1] < -150; W2[u] = painot(K, q(V2[u]), ['FMA7163'], 12); kirjoita(i, q(V2), F2 if s > 0 else F2[:, ::-1], R2, W2)
if __name__ == '__main__':
    vartalo(np.zeros((1, 3))); taulu(); os.makedirs(TYO + 'ulos', exist_ok=True); osat = []; n = 0
    for i, p in K.P.items():
        if p['s'] in ('skin', 'fat') or not p['v']: continue
        x = K.v(i)
        if x[:, 2].min() > 120: continue
        y = sisaan(i) if p['s'] != 'bone' else x; m = np.abs(y - x).max(1); osat.append(y)
        if m.max() > .05: # normals of the moved points anew
            f = K.f(i); r = K.r(i).copy(); k = m > .02; a = normaalit(x, f); b = normaalit(y, f); o = r[:, 8:11].view(np.int8)/127.; o[k] += (b - a)[k]; o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9; r[k, 8:11] = np.round(o[k]*127).astype(np.int8).view(np.uint8); kirjoita(i, y, f, r, K.w(i), K.j(i)); n += 1; print(i, p['n'], p['e'], 'siirtyi', int(k.sum()), 'pistettä, enintään', m.max().round(2))
    for s in (1, -1): rasva(s, [a[(a[:, 0]*s > 0)] if (a[:, 0]*s > 0).any() else a[:0] for a in osat])
