"""4: new skin for the feet and the ends of the fingers, sewn to the skin of the body, for ../sukuelimet/asenna.mjs: python iho.py [oma]
The pieces are made side by side in processes of their own (iho.py --pala N). Prints the nail table for site/ydin.js."""
from verkko import *
import pickle, time
SORMET = [((325.1,736.7,160.2),(.34,-.82,.46),(.79,-.02,-.61)),((307.5,672.9,175.2),(.2,-.6,.78),(.09,-.78,-.62)),((276.9,665,183.9),(.11,-.62,.78),(.08,-.78,-.62)),((249.2,674.9,183.9),(.04,-.49,.87),(-.03,-.87,-.49)),((221.1,688.6,172.6),(-.09,-.71,.7),(-.08,-.69,-.71))] # view coordinates (x, z, -y): the frames painted before
zup = lambda p: np.array([p[0], -p[2], p[1]]); st = lambda a, b, t: (lambda x: x*x*(3 - 2*x))(np.clip((t - a)/(b - a), 0, 1))
JA = 164.; puoli = lambda s: (lambda p: p) if s > 0 else mir
def jalka_s(s): # the left foot, but like the skin of side s near the seam
    vartalo(np.zeros((1, 3))); g = _b['g']; A, B = _b['raw'][0 if s > 0 else 1], _b['s'][0]
    def f(X):
        d = jalka(X); w = st(130, 156, X[:, 2]); k = w > 0
        if k.any(): d[k] += w[k]*(g.arvo(A, X[k]) - map_coordinates(B, ((X[k] - g.o)/g.h).T, order=3, mode='nearest', prefilter=False))
        return d
    return f
from kentta import _b
def varvaskynnet(): # the point of the middle plane where the surface looks along the wanted normal
    out = []
    for i in range(5):
        C, T, H, U, a, b, tip = akseli(i); n0, t0 = H[-1], T[-1]; al = np.radians(KALLISTUS[i]); P = kohdat(C[-1] + np.outer(np.linspace(-9, tip - 1, 60), t0) + n0*6, n0); n = normaali(jalka, P); j = np.argmin(np.abs(n@n0*np.sin(al) - n@t0*np.cos(al))); out.append(Kynsi(P[j], t0, n0*np.cos(al) + t0*np.sin(al), KOKO[5 + i], jalka))
    return out
def kynsitetty(f, L):
    def q(X):
        d = f(X)
        for k in L: d = k.muotoile(X, d)
        return d
    return q
def sormi(i): # frame of the finger, its evened field on both sides, its nail
    c, a, n = [zup(q) for q in SORMET[i]]; k0 = KOKO[i]; n = n/np.linalg.norm(n); a = a - n*(a@n); a /= np.linalg.norm(a); s = np.cross(a, n); R = np.stack([s, a, n]); L0 = -(k0[1] + 7.5); g = Ruutu([-17, L0 - 6, -22], [17, k0[1] + 13, 9], .8); out = []; low = F[(np.linalg.norm(V[F].mean(1)*[1, 1, 1] - 0, axis=1) > 0)]
    for q in (lambda p: p, mir): P = q(c + g.X@R); near = F[(np.linalg.norm(V[F].mean(1) - q(c[None])[0], axis=1) < 70)]; out.append(sd(P, V, near).reshape(g.n).astype(np.float32))
    m = spline_filter((gaussian_filter((out[0] + out[1])/2, 1.5/g.h) - .2).astype(float), 3)
    def f(X, raw=None):
        x = (X - c)@R.T; ix = ((x - g.o)/g.h).T; d = map_coordinates(m, ix, order=3, mode='nearest', prefilter=False)
        if raw is not None: w = st(L0 + 6, L0 + 1.5, x[:, 1]); d = d*(1 - w) + w*map_coordinates(raw, ix, order=1, mode='nearest')
        return d
    k = Kynsi(c, a, n, k0, f, 1); return c, R, L0, f, out, k
def pala(j): # 0, 1: feet, 2...11: fingers of the left and right hand
    if j < 2:
        L = varvaskynnet(); f = kynsitetty(jalka_s(1 - 2*j), L); e = lambda *q: np.concatenate([np.arange(a, b, h) for a, b, h in q]); ax = [np.arange(34, 160, .45), e((-243, -174, .45), (-174, -160, .8), (-160, 54, 1.6)), e((-16, 22, .45), (22, 30, .8), (30, JA - 1, 1.6), (JA, JA + .1, 1))]; v, t = verkko(f, ax); L = L if j == 0 else []
    else:
        c, R, L0, f0, raw, k = sormi((j - 2)%5); r = raw[0 if j < 7 else 1]; g = kynsitetty(lambda X: f0(X, r), [k]); f = lambda x: g(c + x@R); v, t = verkko(f, [np.arange(-15, 15, .42), np.arange(L0, KOKO[(j - 2)%5][1] + 12, .42), np.arange(-20, 7, .42)]); v = c + v@R; f = g; L = [k] if j < 7 else []
    for q in rengas(t): print(j, 'reuna', len(q), v[q].min(0).round(1), v[q].max(0).round(1), flush=True)
    v, t, l, n = harvenna(v, t, normaali(f, v, .2), 0.09 if j < 2 else .05, .3, str(j)); assert len(rengas(t)) == 1 == len(rengas(l)), (len(rengas(t)), len(rengas(l)))
    pickle.dump((v, t, l, n, [(k.C, k.A, k.N, k.w, k.l, k.k) for k in L]), open(TYO + f'pala{j}.pkl', 'wb'))
def rengas_maara(t):
    u = np.unique(V.round(3), axis=0, return_inverse=True)[1].ravel() if t is F else np.arange(t.max() + 1); t = u[t]; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); S = set(map(tuple, e.tolist())); return [q for q in S if q[::-1] not in S]
if __name__ == '__main__':
    if '--pala' in sys.argv: pala(int(sys.argv[-1])); sys.exit()
    P = []; vartalo(np.zeros((1, 3))); todo = list(range(12)) if '--kokoa' not in sys.argv else []
    while todo or P: # three at a time
        while todo and len(P) < 3: j = todo.pop(0); P.append((j, subprocess.Popen([sys.executable, __file__, '--pala', str(j)], env=dict(os.environ, OMP_NUM_THREADS='2'))))
        for q in P[:]:
            if q[1].poll() is not None: P.remove(q); assert q[1].returncode == 0, q[0]
        time.sleep(.2)
    # ---- together: the old skin of these places leaves, its places in the list of points are used again
    r0, w0 = K.r('FMA7163'), K.w('FMA7163'); parts = [pickle.load(open(TYO + f'pala{j}.pkl', 'rb')) for j in range(12)]; N0 = len(V); FN, JN = F, J; X = [V]; o = N0; own = np.full(N0, -1); new = []; NN = []
    if 'Jalkaterien' in K.P['FMA7163']['mi']: sys.exit('jo tehty')
    def irti(T, kohde, pois): # triangles with a point in the way, in one piece with the nearest one
        k = np.flatnonzero(pois[T].any(1)); q = T[k]; G = nx.Graph(); G.add_edges_from(q[:, :2].tolist()); G.add_edges_from(q[:, 1:].tolist()); u = np.unique(q); a = u[np.argmin(np.linalg.norm(V2[u] - kohde, axis=1))]; c = np.array(sorted(nx.node_connected_component(G, a))); return k[np.isin(q[:, 0], c)]
    for j, (v, t, l, n, L) in enumerate(parts):
        if j < 2: s = 1 - 2*j; x = v if s > 0 else mir(v); B = puoli(s)(V); pois = (B[:, 2] < JA + .4) & (B[:, 0] > 0); kohde = puoli(s)(np.array([[100, -200, 0.]]))[0]
        else:
            i = (j - 2) % 5; s = 1 if j < 7 else -1; x = v if s > 0 else mir(v); B = puoli(s)(V); c, a, m = [zup(q) for q in SORMET[i]]; m = m/np.linalg.norm(m); a = a - m*(a@m); a /= np.linalg.norm(a); pois = ((B - c)@a > -(KOKO[i][1] + 7.5) - .25) & (np.linalg.norm(B - c, axis=1) < 32); kohde = puoli(s)(c[None])[0]
        if s < 0: t, l, n = t[:, ::-1], l[:, ::-1], n*[-1, 1, 1]
        X.append(x); NN.append(n); V2 = np.concatenate(X)
        for name, T, new_ in (('hieno', FN, t), ('kevyt', JN, l)):
            k = irti(T, kohde, np.r_[pois, np.zeros(len(V2) - N0, bool)]); R0 = [q[::-1] for q in rengas(T[k])]; assert len(R0) == 1, (j, name, [len(q) for q in R0])
            z = np.unique(T[k]); own[z[~np.isin(z, R0[0])]] = j; A = new_ + o; b = silta(V2, rengas(A)[0], R0[0]); T = np.r_[np.delete(T, k, 0), A, b]
            if name == 'hieno': FN = T
            else: JN = T
        print(j, 'uusia pisteitä', len(x), 'reuna', len(R0[0]), 'väli', np.linalg.norm(V2[b[:, 0]] - V2[b[:, 1]], axis=1).max().round(1)); o += len(x); new += [j]*len(x)
    V2 = np.concatenate(X); new = np.array(new); n1 = np.concatenate(NN); used = np.zeros(len(V2), bool); used[FN] = 1; used[JN] = 1; free = np.flatnonzero(~used[:N0] & (own >= 0)); print('vapautui', len(free), 'uusia', len(new), 'käyttämättä ennestään', (~used[:N0] & (own < 0)).sum())
    # ---- shade, weights and the change with age from the old skin of the same place
    def ao(P, Nn, vv, ff):
        ff = ff[(vv[ff][:, :, 2].min(1) < 260) | (np.abs(vv[ff][:, :, 0]).max(1) > 180)]; T = trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(vv, ff, process=False)); C = vv[ff].mean(1); rs = np.random.default_rng(1); M = 64; h = rs.normal(size=(M, 3)); h /= np.linalg.norm(h, axis=1)[:, None]; D = Nn[:, None] + h[None]*.98; D /= np.linalg.norm(D, axis=2)[:, :, None]; O = np.repeat(P + Nn*.35, M, 0); q = T.intersects_first(O, D.reshape(-1, 3)); l = np.where(q >= 0, np.linalg.norm(C[q] - O, axis=1), 1e9); return 1 - ((l < 45)*np.clip(1 - l/45, 0, 1)).reshape(-1, M).mean(1)
    raw = np.zeros((len(new), 16), np.uint8); W = np.zeros((len(new), 8), np.uint8); x = V2[N0:]; a1 = ao(x, n1, V2, FN); old = np.unique(F); a0n = normaalit(V, F)
    for j in range(12):
        k = np.flatnonzero(new == j); src = np.flatnonzero(own == j); src = np.unique(np.r_[src, F[np.isin(F, src).any(1)].ravel()]); tr = cKDTree(V[src]); d, q = tr.query(x[k], k=12); g = 1/(d + 1.)**2; g /= g.sum(1, keepdims=True); q = src[q]; ref = np.median(r0[src][:, 6:8]/(255*np.maximum(ao(V[src], a0n[src], V, F), .2))[:, None], 0); print(j, 'varjon suhde', ref.round(2))
        raw[k, 6:8] = np.clip(np.round(a1[k][:, None]*ref*255), 30, 255); D = np.zeros((len(k), NRYHMA)); raw[k, 11] = np.round((r0[q, 11]*g).sum(1)); raw[k, 12:15] = np.round((r0[q, 12:15].view(np.int8)*g[:, :, None]).sum(1)).astype(np.int8).view(np.uint8); raw[k, 15] = np.round((r0[q, 15]*g).sum(1))
        for b in range(12):
            for c in range(4): np.add.at(D, (np.arange(len(k)), w0[q[:, b], c]), g[:, b]*w0[q[:, b], 4 + c]/255.)
        if j < 2: # behind the toes the old triangles are large, so the weights are read from inside the triangle
            T = F[(V[F][:, :, 2].min(1) < 220) & (V[F][:, 0, 0]*(1 - 2*j) > 0)]; c = igl.point_mesh_squared_distance(x[k], V, T.astype(np.int64)); b3 = trimesh.triangles.points_to_barycentric(V[T[c[1]]], c[2]); E = np.zeros_like(D); h = st(-170, -145, x[k][:, 1])[:, None]
            for b in range(3):
                for c4 in range(4): np.add.at(E, (np.arange(len(k)), w0[T[c[1], b], c4]), np.clip(b3[:, b], 0, 1)*w0[T[c[1], b], 4 + c4]/255.)
            D = D*(1 - h) + E*h
        W[k] = koodaa(D)
    raw[:, 8:11] = np.round(n1*127).astype(np.int8).view(np.uint8); raw[:, :6] = np.clip(np.round((x - K.lo)/K.sc*65535), 0, 65535).astype('<u2').view(np.uint8).reshape(-1, 6)
    m = min(len(free), len(new)); paikka = np.r_[free[:m], N0 + np.arange(len(new) - m)]; mp = np.r_[np.arange(N0), paikka]; n = N0 + len(new) - m; VV = np.zeros((n, 3)); RR = np.zeros((n, 16), np.uint8); WW = np.zeros((n, 8), np.uint8); VV[:N0], RR[:N0], WW[:N0] = V, r0, w0; VV[paikka], RR[paikka], WW[paikka] = x, raw, W
    if m < len(free): e = free[m:]; VV[e], RR[e], WW[e] = VV[paikka[0]], RR[paikka[0]], WW[paikka[0]] # points left over lie under a used one
    FF, JJ = mp[FN], mp[JN]; print('reunoja', len(rengas_maara(FF)), len(rengas_maara(F)), 'pisteitä', N0, '->', n, 'kolmioita', len(F), '->', len(FF), 'kevyt', len(J), '->', len(JJ))
    mi = K.P['FMA7163']['mi'] + ' Jalkaterien iho on tasoitettu, ja varpaat, kynnet ja sormenpäät on muotoiltu luiden ympärille yleisen anatomisen tiedon mukaan, niitä ei ole mitattu.'
    os.makedirs(TYO + 'ulos', exist_ok=True); json.dump(dict(id='FMA7163', V=VV.round(4).ravel().tolist(), raw=RR.ravel().tolist(), W=WW.ravel().tolist(), F=FF.ravel().tolist(), F1=JJ.ravel().tolist(), jarj=1, virhe=[0, 0], t=dict(mi=mi)), open(TYO + 'ulos/FMA7163.json', 'w'), ensure_ascii=False)
    L = [q for j in (2, 3, 4, 5, 6, 0) for q in parts[j][4]]; view = lambda p: [round(float(p[0]), 2), round(float(p[2]), 2), round(float(-p[1]), 2)]; js = lambda k, f: k + '[10]=${v3(' + json.dumps([f(q) for q in L]).replace(' ', '') + ')}'
    print(js('NC', lambda q: view(q[0]))); print(js('NA', lambda q: view(q[1]))); print(js('NN', lambda q: view(q[2]))); print(js('NS', lambda q: [q[3], q[4], 0]))
