# Branches whose root comes out on the far side of their stem (issue 189): RAW=raw/ python3 tyokalut/luut/tynka.py [--ulos kansio] [--lista] [id …]
# A branch must end inside its stem. Each loose tube of a vessel or nerve is followed from its end: what comes out of the stem beyond the place where it is nearest to the stem's middle is a stub, a bare corner of its end too. With --ulos the stub is drawn back into the middle of the stem; only the corners near the end move.
# Short pins on a surface that is one piece are pressed down to the thickness of the vessel. Roots of nerves that are short by nature are listed too: choose the ids.
# The findings go to TIEDOSTO (/tmp/tyngat.json: id, kohta, ulkona); LUE=file draws from such a list without looking for them again.
# Nothing is measured from people. Look at the parts afterwards.
import sys, os, json, numpy as np, igl
from multiprocessing import Pool
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from vaista import K, mesh, name
import pyorista as PY
REACH, LEAST, LONG = float(os.environ.get('MATKA', 6)), float(os.environ.get('PIENIN', .2)), float(os.environ.get('PISIN', 3)) # how far from the end the stem is looked for; how far out of it a stub must come, mm; what comes farther out is a twig of its own
KIND = dict(artery='valtimo', vein='laskimo', nerve='hermo', nervep='hermo')
def pieces(i): # welded closed pieces: corners, faces, box, middle line with its links, old corner of each
    X, F, q = mesh(i)[:3]; X, F = X.astype(float), F.astype(np.int64); C = connected_components(PY.graph(X, F))[1]; out = []
    for c in np.unique(C[F[:, 0]]):
        f = F[C[F[:, 0]] == c]; u, k = np.unique(f, return_inverse=True)
        if len(u) >= 8: x = X[u]; out.append((x, k.reshape(-1, 3), x.min(0), x.max(0), u))
    return out
def inside(p, x, f): return igl.signed_distance(np.ascontiguousarray(p), np.ascontiguousarray(x), np.ascontiguousarray(f), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]
def ends(x, f): # free ends as rows of points from the tip inwards, with the radius there
    a, b = PY.fine(x, f, 1.); P, r, L, _ = PY.line(a, b); W, deg = PY.tree(P, r, L); out = []
    for w in W:
        for v in (w, w[::-1]):
            if deg[v[0]] > 1 or len(v) < 2: continue
            p = P[v]; d = p[0] - p[min(2, len(p) - 1)]; d /= np.linalg.norm(d) + 1e-9; z = x[np.linalg.norm(x - p[0], axis=1) < 2*PY.STEP + 3*r[v[0]]]; g = max(0, ((z - p[0]) @ d).max()) if len(z) else 0; p = np.vstack([p[0] + d*g, p]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; u = np.arange(0, min(s[-1], REACH + 3), .1); out.append((np.stack([np.interp(u, s, p[:, k]) for k in range(3)], 1), float(np.median(r[v[:4]]))))
    return out
ALL = {}
def work(i):
    kind = KIND[K.P[i]['s']]; mine = ALL[i]; near = [(o, k, q) for o, l in ALL.items() if KIND[K.P[o]['s']] == kind for k, q in enumerate(l)]; lo = np.array([q[2] for _, _, q in near]); hi = np.array([q[3] for _, _, q in near]); out = []
    for k, (x, f, a, b, u) in enumerate(mine):
        for p, r in ends(x, f):
            D = {j: inside(p, near[j][2][0], near[j][2][1]) for j in np.flatnonzero(((lo < p[:int(REACH*10)].max(0) + r + .3) & (hi > p[:int(REACH*10)].min(0) - r - .3)).all(1)) if near[j][:2] != (i, k)}
            hit = {j: d for j, d in D.items() if (d[:int(REACH*10)] < 0).any()}
            if not hit: continue
            j = min(hit, key=lambda j: hit[j][:int(REACH*10)].min()); d = hit[j]; n = int(d[:int(REACH*10)].argmin()); deep = -d[n]; w = n; o, m, q = near[j] # the stem is the one it goes deepest into, n the place nearest to its middle
            while w + 1 < len(d) and d[w + 1] < 0: w += 1
            if w + 1 >= len(d) or r > 1.6*deep + .1: continue # it runs on inside, or is thicker than the stem
            if any(g[0] < r + .3 and g[:n + 1].max() > 0 for h, g in D.items() if h != j and n*.1 > 2*r): continue # another one starts from its tip
            z = PY.fine(q[0], q[1], .8)[0] if len(q[1]) < 6000 else q[0]; z = z[np.linalg.norm(z - p[n], axis=1) < 3 + 2*deep] - p[n]
            if len(z) < 6: continue
            ax = np.linalg.svd(z - z.mean(0), full_matrices=False)[2][0]; v = z @ ax; go = p[min(n + 15, len(p) - 1)] - p[n]; go /= np.linalg.norm(go) + 1e-9
            if min(v.max(), -v.min()) < 1.2 + deep or abs(go @ ax) > (.94 if d[:n + 1].max() < .4 else .985): continue # end to end, or side by side
            e, t = cKDTree(p).query(x); c = x[(t <= n) & (e < 2.5*r + .5)]
            if not len(c): continue
            h = float(np.min([inside(c, near[g][2][0], near[g][2][1]) for g in D], 0).max())
            if max(LEAST, .2*deep) <= h <= LONG: out.append(dict(id=i, pala=k, kohta=p[0].round(2).tolist(), r=r, alku=n*.1, loppu=w*.1, ulkona=round(h, 2), runko=o, rpala=m, rr=float(deep), rata=p.tolist()))
    return i, out
def spurs(i): # the same in a vessel whose ways are melted into one surface: a short pin where ways meet
    out = []
    for k, (x, f, _, _, u) in enumerate(ALL[i]):
        if len(x) < 60: continue
        try: X, F = PY.fine(x, f, .8); PY.STEP = 1.2; P, r, L, _ = PY.line(X, F); G = PY.tree(P, r, L)[0]; PY.STEP = .5; S, t, M, _ = PY.line(X, F); W, nb = PY.ways(len(S), M)
        except (ValueError, IndexError): continue
        finally: PY.STEP = 1.2
        main = np.unique(np.concatenate(G)) if G else []
        if len(main) < 6: continue
        seg = np.vstack([np.vstack([P[w[:-1]] + e*(P[w[1:]] - P[w[:-1]]) for e in (0, .25, .5, .75)]) for w in G if len(w) > 1] + [P[main]]); tr = cKDTree(P[main]); fat = np.array([np.median(r[main][q]) for q in tr.query_ball_point(seg, 3.5)]); road = cKDTree(seg); own = cKDTree(S); at = own.query(X)[1]; deg = np.array([len(q) for q in nb])
        for w in W:
            if deg[w[0]] < 2: w = w[::-1]
            if deg[w[-1]] >= 2 or deg[w[0]] < 3 or len(w) < 3 or np.linalg.norm(np.diff(S[w], axis=0), axis=1).sum() > 6: continue
            v = X[np.isin(at, w[1:])]
            if len(v) < 4: continue
            d, m = road.query(v); h = d - fat[m]; q = int(h.argmax()); R = fat[m[q]]; ring = np.median(t[w[1:]])
            if not max(.3, .35*R) <= h[q] <= 2.4 or R > 3 or ring > 1.3*R + .1: continue
            d, m = road.query(x); go = (np.linalg.norm(x - v[q], axis=1) < h[q] + 1.6*R + .3) & (d > 1.08*fat[m]) | np.isin(own.query(x)[1], w) & (d > fat[m])
            if not go.any(): continue
            y = seg[m[go]] + (x[go] - seg[m[go]])*(fat[m[go]]/d[go])[:, None]
            out.append(dict(id=i, pala=k, kohta=v[q].round(2).tolist(), r=float(ring), ulkona=round(float(h[q]), 2), runko=i, kulmat=u[go].tolist(), uudet=y.tolist()))
    return i, out
def draw(i, L, dst): # the end of the tube is pushed together into the middle of the stem
    X, _, q = mesh(i); Y = X.astype(float).copy(); N = np.array(igl.per_vertex_normals(Y, mesh(i)[1].astype(np.int64)))
    for s in L:
        if 'uudet' in s: Y[s['kulmat']] = s['uudet']; continue
        x, f, _, _, u = ALL[i][s['pala']]; p = np.array(s['rata']); m = s['alku']; top = min(max(m + 1, s['loppu'] + .5), (len(p) - 1)*.1); d, k = cKDTree(p).query(x); t = k*.1; go = (t < top - .05) & (d < 2.5*s['r'] + .5); go &= connected(f, go, int(np.argmin(np.linalg.norm(x - p[0], axis=1)))); new = m + t/top*(top - m); n = np.clip(new/.1, 0, len(p) - 1); a = n.astype(int); b = np.minimum(a + 1, len(p) - 1); c = p[a] + (n - a)[:, None]*(p[b] - p[a]); slim = min(1, .7*s['rr']/max(s['r'], .05)); h = slim + (1 - slim)*np.clip((new - m)/max(s['loppu'] - m, .3), 0, 1); Y[u[go]] = (c + (x - p[k])*h[:, None])[go]
    V = Y[q]; F = K.f(i); r = K.r(i).copy(); G = np.ascontiguousarray(mesh(i)[1].astype(np.int64)); moved = np.linalg.norm(Y - X, axis=1) > 1e-6; B = np.array(igl.per_vertex_normals(Y, G)); r[:, :6] = np.round((V - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); z = moved[q]; r[z, 8:11] = np.round(np.nan_to_num(B[q][z])*127).astype(np.int8).view(np.uint8)
    json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=np.asarray(F).ravel().tolist(), virhe=[0, .4], t={}), open(os.path.join(dst, i + '.json'), 'w')); print(i, name(i), 'tynkiä', len(L), 'kulmia siirtyi', int(moved.sum()))
def connected(f, go, s): # only the corners that hang on to the end
    g = f[go[f].all(1)]; on = np.zeros(len(go), bool); on[s] = True
    while True:
        n = on[g].any(1); m = on.copy(); m[g[n].ravel()] = True
        if (m == on).all(): return on
        on = m
if __name__ == '__main__':
    a = sys.argv[1:]; dst = a.pop(a.index('--ulos') + 1) if '--ulos' in a else None; a = [x for x in a if x != '--ulos']; show = '--lista' in a; a = [x for x in a if x != '--lista']
    ALL.update({i: pieces(i) for i, p in K.P.items() if p['s'] in KIND and len(K.v(i))})
    if os.environ.get('LUE'): R = [s for s in json.load(open(os.environ['LUE'])) if not a or s['id'] in a] # a list made before
    else:
        with Pool(4) as pool: R = [s for _, l in pool.imap_unordered(work, a or sorted(ALL, key=lambda i: -len(K.f(i)))) for s in l] + [s for _, l in pool.imap_unordered(spurs, a or sorted(ALL, key=lambda i: -len(K.f(i)))) for s in l]
    for k in ('valtimo', 'laskimo', 'hermo'): z = [s for s in R if KIND[K.P[s['id']]['s']] == k]; print(k, 'tynkiä', len(z), 'osissa', len({s['id'] for s in z}))
    if show:
        for s in sorted(R, key=lambda s: -s['ulkona']): print('  %.1f mm ulkona, paksuus %.1f, %s %s (%s) rungosta %s %s' % (s['ulkona'], 2*s['r'], s['id'], name(s['id']), ', '.join(str(round(v)) for v in s['kohta']), s['runko'], name(s['runko']) if s['runko'] != s['id'] else 'sama'))
    json.dump(R, open(os.environ.get('TIEDOSTO', '/tmp/tyngat.json'), 'w'))
    if dst:
        os.makedirs(dst, exist_ok=True)
        for i in sorted({s['id'] for s in R}): draw(i, [s for s in R if s['id'] == i], dst)
