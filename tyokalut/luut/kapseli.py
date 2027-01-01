# The capsule of a finger joint is drawn again as a whole sleeve (issue 226): RAW=raw/ python3 tyokalut/luut/kapseli.py ulos/ id …
# The old capsule gives the outline and the place of both ends; holes and slits close, and the sleeve always covers the two bones and their cartilage by PEITE mm. The wall is one layer from the bone, IRTI mm off it, to the outer face, at least POHJA mm thick.
# What lies on the sleeve presses it in softly, at most PAINA mm, and nothing of the sleeve stays above a tendon, ligament, vessel or nerve. The capsules in the model were made with the defaults, sormi3_karki_kapseli_R and sormi2_tyvi_kapseli_R with VALI=.27 KOLMIOITA=3000.
# The thickness is our own choice from general anatomy, not a measurement. Look at each part afterwards alone, beside its ligaments and with the finger bent.
import sys, os, json, numpy as np, igl, trimesh
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from vaista import K, mesh
COVER, THIN, SOFT, H, GAP, LEAST, PRESS = (float(os.environ.get(k, d)) for k, d in (('PEITE', .6), ('OHUIN', .6), ('SILEYS', .2), ('RUUTU', .15), ('VALI', .15), ('VAHIN', .4), ('PAINA', 1)))
FACES = int(os.environ.get('KOLMIOITA', 2200)); SECT = 48; BEND = 2.5; FLOOR = float(os.environ.get('POHJA', .35)); OFF = float(os.environ.get('IRTI', .05))
def sd(P, X, F): d = igl.point_mesh_squared_distance(P, X, F)[0]**.5; return np.where(np.abs(igl.fast_winding_number(X, F, P)) > .5, -d, d)
def signed(inside): return (nd.distance_transform_edt(~inside) - nd.distance_transform_edt(inside))*H
def closed(f, r): g = signed(f < 0) - r; return signed(g >= 0) - r # the body inside: swollen by r, then shrunk again, > 0 inside
def near(i, kinds, reach):
    lo, hi = K.v(i).min(0) - reach, K.v(i).max(0) + reach; side = K.P[i]['e']
    return [j for j in K.P if K.P[j]['s'] in kinds and K.P[j]['e'] == side and len(K.v(j)) and 'jänneluu' not in K.P[j]['n'] and (K.v(j).max(0) > lo).all() and (K.v(j).min(0) < hi).all()]
def smooth_ring(a, w=2): return nd.gaussian_filter1d(nd.median_filter(a, 5, mode='wrap'), w, mode='wrap')
def draw(i):
    X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); c = X.mean(0); D = {}
    for j in near(i, ('bone',), 0): A, B, _ = mesh(j); D[j] = (A.astype(float), B.astype(np.int64))
    two = sorted(D, key=lambda j: igl.point_mesh_squared_distance(X, *D[j])[0].mean())[:2] # the two bones of the joint
    zone = [D[j][0][np.linalg.norm(D[j][0] - c, axis=1) < 22].mean(0) for j in two]; ax = zone[1] - zone[0]; ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(ax, u)
    lo = X.min(0) - 4; n = np.ceil((X.max(0) + 4 - lo)/H).astype(int) + 1; G = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k])*H for k in range(3)], indexing='ij'), -1); P = G.reshape(-1, 3)
    bone = np.minimum(*[sd(P, *D[j]) for j in two]).reshape(n)
    for j in near(i, ('cart',), 0):
        A, B, _ = mesh(j); A = A.astype(float)
        if igl.point_mesh_squared_distance(A, *D[two[0]])[0].min() < .25 and np.linalg.norm(A - c, axis=1).min() < 12 and np.ptp(A, axis=0).max() < 25: bone = np.minimum(bone, sd(P, A, B.astype(np.int64)).reshape(n))
    old = igl.point_mesh_squared_distance(P, X, F)[0].reshape(n)**.5 - THIN/2; ins = np.abs(igl.fast_winding_number(X, F, P)).reshape(n) > .5; old = np.where(ins, np.minimum(old, -.05), old)
    q = P - c; t = (q@ax).reshape(n); th = np.arctan2(q@w, q@u).reshape(n)
    k = np.random.default_rng(1); ar = igl.doublearea(X, F); f = k.choice(len(F), 30000, p=ar/ar.sum()); b = k.dirichlet([1, 1, 1], 30000); S = np.einsum('ij,ijk->ik', b, X[F[f]]) - c
    st, sa = S@ax, ((np.arctan2(S@w, S@u)/np.pi + 1)*SECT/2).astype(int)%SECT; top = smooth_ring(np.array([st[sa == s].max() for s in range(SECT)])); bot = smooth_ring(np.array([st[sa == s].min() for s in range(SECT)]))
    at = (th/np.pi + 1)*SECT/2 - .5; hi, lw = (nd.map_coordinates(a, [at.ravel()], order=1, mode='grid-wrap').reshape(n) for a in (top, bot)); span = np.maximum(t - hi, lw - t) # < 0 between the two ends
    solid = -closed(np.minimum(np.minimum(old, bone), 9), 1.6); full = nd.binary_fill_holes((solid < 0) | (span > 0)) & (span <= 0); solid = np.where(full & (solid >= 0), -H/2, solid); solid = signed(solid < 0) + THIN/2 # what the old sleeve and the bones fill together, hollows too; its outside is the old outside
    solid = nd.gaussian_filter(solid, .3/H); rest = np.full(n, 9.) # what lies on the sleeve stays on it
    for j in near(i, ('lig', 'artery', 'vein', 'nervep', 'muscle'), 0):
        if j == i: continue
        A, B, _ = mesh(j); A, B = A.astype(float), B.astype(np.int64); m = ((A > lo - 2) & (A < lo + n*H + 2)).all(1)
        if not m.any(): continue
        k = np.flatnonzero(((np.abs(solid) < 1) & (span < .6)).ravel()); e = sd(P[k], A, B); rest.reshape(-1)[k] = np.minimum(rest.reshape(-1)[k], e)
    solid = np.minimum(solid, -closed(bone, 2.2) - COVER); solid += nd.gaussian_filter(np.clip(GAP - rest - solid, 0, PRESS), .5/H); solid = np.minimum(solid, -closed(bone, 2.2) - LEAST) # never closer to the bone than COVER, under a neighbour LEAST; a neighbour presses it in softly, at most PRESS mm
    solid = nd.gaussian_filter(solid, .2/H); skin = -closed(bone, 2.2)
    g = np.stack(np.gradient(nd.gaussian_filter(skin, .3/H), H), -1).reshape(-1, 3); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None]; k = np.flatnonzero(((skin > 0) & (skin < 3) & (span < .6)).ravel()); foot = P[k] - g[k]*(skin.ravel()[k] - .02)[:, None]; most = np.full(len(k), 9.)
    for j in near(i, ('lig', 'artery', 'vein', 'nervep', 'muscle'), 0):
        if j == i: continue
        A, B, _ = mesh(j); hit, ray, _ = trimesh.Trimesh(A.astype(float), B, process=False).ray.intersects_location(foot, g[k], multiple_hits=False); np.minimum.at(most, ray, np.linalg.norm(hit - foot[ray], axis=1))
    roof = np.full(n, -9.); roof.reshape(-1)[k] = skin.ravel()[k] - most + GAP; roof = nd.maximum_filter(np.clip(roof, -.4, 1), 3); solid = np.maximum(solid, nd.gaussian_filter(roof, .1/H)) # nothing of the sleeve lies above a tendon, ligament, vessel or nerve
    solid = np.minimum(solid, skin - OFF - FLOOR); s = np.maximum(nd.gaussian_filter(np.maximum(solid, span), SOFT/H), OFF - skin) # one whole layer from the bone to the outer face, at least FLOOR mm, so that no pinhole is left where a neighbour presses; it lies on the bone, not in it
    V, B = igl.marching_cubes(s.transpose(2, 1, 0).ravel(), G.transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; V, B = np.ascontiguousarray(V, float), np.ascontiguousarray(B, np.int64)
    if np.einsum('ij,ij->', np.cross(V[B[:, 0]], V[B[:, 1]]), V[B[:, 2]]) < 0: B = B[:, ::-1]
    g = igl.connected_components(igl.adjacency_matrix(B))[1]; a, B = np.unique(B[g[B[:, 0]] == np.bincount(g).argmax()], return_inverse=True); V, B = V[a], np.ascontiguousarray(B.reshape(-1, 3), np.int64)
    R = [z for z in igl.qslim(V, B, FACES) if getattr(z, 'ndim', 0) == 2]; return np.ascontiguousarray(R[0], float), np.ascontiguousarray(R[1], np.int64), X, F, two
def weights(i, Y): # mixed from the corners of the old triangle, so that the sleeve bends evenly
    v, f, w = K.v(i).astype(float), K.f(i).astype(np.int64), K.w(i); _, t, q = igl.point_mesh_squared_distance(Y, v, f); T = v[f[t]]; e = np.stack([T[:, 0] - T[:, 2], T[:, 1] - T[:, 2]], 2); ab = np.einsum('nij,nj->ni', np.linalg.pinv(e), q - T[:, 2]); ab = np.clip(np.c_[ab, 1 - ab.sum(1)], 0, 1); out = np.zeros((len(Y), 8), np.uint8)
    for n in range(len(Y)):
        m = {}
        for c in range(3):
            r = w[f[t[n], c]]
            for k in range(4): m[int(r[k])] = m.get(int(r[k]), 0) + ab[n, c]*int(r[k+4])
        L = sorted(((x, b) for b, x in m.items() if x > .5), reverse=True)[:4]; s = sum(x for x, _ in L); z = [int(round(x/s*255)) for x, _ in L]; z[0] += 255 - sum(z)
        for k, (_, b) in enumerate(L): out[n, k], out[n, k+4] = b, z[k]
    return out
def share(q, b): # of each corner of part q: how much it follows the first of the bones b, 0–1
    w = K.w(q); h = [((w[:, :4] == x)*w[:, 4:].astype(float)).sum(1) for x in b]; return h[0]/np.maximum(h[0] + h[1], 1)
def hinge(i, Y, two): # the middle and the end joint bend a lot: over each bone the sleeve follows that bone and changes over within BEND mm between them, beside the side ligaments and the palmar plate of the joint it follows them; so neither bone nor sleeve comes through
    b = [np.bincount(K.w(j)[:, :4].ravel(), weights=K.w(j)[:, 4:].ravel().astype(float)).argmax() for j in two]; d = [igl.point_mesh_squared_distance(Y, *(a.astype(t) for a, t in zip(mesh(j)[:2], (float, np.int64))))[0]**.5 for j in two]
    t = np.clip((d[1] - d[0])/BEND*.5 + .5, 0, 1); t = t*t*(3 - 2*t); best, lt = np.full(len(Y), 9.), t.copy(); stem, side = i.split('_kapseli')[0], i[-2:]
    for q in (stem + k + side for k in ('_kyynar', '_sade', '_levy')):
        if q not in K.P: continue
        v, f = K.v(q).astype(float), K.f(q).astype(np.int64); e, k, c = igl.point_mesh_squared_distance(Y, v, f); e = e**.5; a = 1/(np.linalg.norm(v[f[k]] - c[:, None], axis=2) + .05); m = e < best; best[m] = e[m]; lt[m] = ((a*share(q, b)[f[k]]).sum(1)/a.sum(1))[m]
    k = np.clip(2 - best/.4, 0, 1); z = np.round(255*((1 - k)*t + k*lt)).astype(np.uint8); out = np.zeros((len(Y), 8), np.uint8); out[:, 0], out[:, 1], out[:, 4], out[:, 5] = b[0], b[1], z, 255 - z; return out
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]:
        Y, G, X, F, two = draw(i); N = np.nan_to_num(np.array(igl.per_vertex_normals(Y, G))); ov, r0 = K.v(i), K.r(i); on = np.ascontiguousarray(r0[:, 8:11]).view(np.int8)/127.; r = r0[cKDTree(ov).query(Y)[1]].copy(); m = min(10, len(ov)); d, j = cKDTree(ov).query(Y, k=m)
        g = (np.einsum('nkj,nj->nk', on[j], N) > .3)/(d + .5) + 1e-6; g /= g.sum(1)[:, None]; r[:, 6:8] = np.round(np.einsum('nk,nkj->nj', g, r0[j][:, :, 6:8].astype(float))).astype(np.uint8) # the light comes from the old corners that face the same way
        r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(N*127).astype(np.int8).view(np.uint8)
        d, e = igl.point_mesh_squared_distance(X, Y, G)[0]**.5, igl.point_mesh_squared_distance(Y, X, F)[0]**.5; json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=(weights(i, Y) if 'tyvinivel' in K.P[i]['n'] else hinge(i, Y, two)).ravel().tolist(), F=G.ravel().tolist(), virhe=[0, .4], t={}), open(os.path.join(out, i + '.json'), 'w'))
        E = len(igl.edges(G)); print(i, '/'.join(K.P[j]['n'] for j in two), '| kulmia %d, Euler %d, vanha uudesta enintään %.1f, uusi vanhasta %.1f mm' % (len(Y), len(Y) - E + len(G), d.max(), e.max()), flush=True)
