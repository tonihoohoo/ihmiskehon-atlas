# A vessel that runs through its neighbours is given a new course between them (issue 189): RAW=raw/ [RMAX=.8 LIITA=1.5] python3 tyokalut/luut/kulku.py ulos/ kulut.json
# kulut.json: [{"osa": id, "vieri": regex of the part it follows, "z": [top, bottom] of the stretch that is led again, "leveys": 12 (how far sideways it may go), "eteen": true if it keeps to the front of a sheet, "kohta": [x, y, z] on the way that is led if it is not the longest, "paino": .15 (pull to the followed part), "ihosta": mm it keeps under the skin, "paksuus": 1.15 (the widest place against the median)}, {"osa": id, "jatka": [[x, y, z], ...] free ends that go on to the nearest place of "kohti": regex}]; the second kind goes on from the shape that is already in ulos/, or else from the model
# The stretch is cut into levels 2 mm apart. Each level has a grid of places, and the cheapest way through them is chosen: deep in another part costs much, far from the followed part a little, turning sharply something.
# Computed from the model itself, the course follows general anatomy; nothing is measured from people.
import sys, os, json, re, numpy as np, igl, manifold3d as m3
from scipy.spatial import cKDTree
from vaista import K, mesh, name
import pyorista as PY
SOLID = ('bone', 'muscle', 'artery', 'vein', 'nerve', 'nervep', 'cart', 'lig', 'ligament', 'tendon', 'lymf')
def depth(P, i): V, F, _ = mesh(i); return np.ravel(igl.signed_distance(P, V.astype(float), F.astype(np.int64))[0]) # negative inside
def middle(i): # the middle line and radius of the longest way, the rest of the vessel as other ways
    X, F, _ = mesh(i); x, f = PY.fine(X.astype(float), F.astype(np.int64), .8); C = PY.connected_components(PY.graph(x, f))[1]; own = C[f[:, 0]]; out = []
    for b in np.unique(own):
        u, k = np.unique(f[own == b], return_inverse=True)
        if len(u) < 12: continue
        P, r, L, _ = PY.line(x[u], k.reshape(-1, 3)); W, _ = PY.tree(P, r, L); out += [(P[w], r[w]) for w in W]
    out.sort(key=lambda q: -len(q[0])); return out
def lead(st):
    i = st['osa']; W = middle(i); at = st.get('kohta'); w0 = min(range(len(W)), key=lambda k: np.linalg.norm(W[k][0] - np.array(at), axis=1).min()) if at else 0; W = [W[w0]] + W[:w0] + W[w0 + 1:]; Q, r = W[0]; top, low = st['z']; R = float(np.clip(np.median(r), .35, PY.MOST))
    if Q[0, 2] < Q[-1, 2]: Q, r = Q[::-1], r[::-1]
    a, b = (np.abs(Q[:, 2] - top)).argmin(), (np.abs(Q[:, 2] - low)).argmin(); n = max(3, int(abs(Q[a, 2] - Q[b, 2])/2) + 1); Z = np.linspace(Q[a, 2], Q[b, 2], n); t = np.linspace(0, 1, n)
    g = np.arange(-st.get('leveys', 12), st.get('leveys', 12) + .1, .8); gx, gy = (q.ravel() for q in np.meshgrid(g, g)); m = len(gx)
    base = np.stack([np.interp(t, [0, 1], [Q[a, k], Q[b, k]]) for k in (0, 1)], 1); P = np.stack([(base[:, :1] + gx).ravel(), (base[:, 1:] + gy).ravel(), np.repeat(Z, m)], 1)
    G = [q for q in K.P if len(K.v(q)) and re.search(st['vieri'], name(q))]; cost = np.zeros(len(P)); lo, hi = P.min(0) - 3, P.max(0) + 3; d = np.full(len(P), 99.)
    for q in G:
        V, F, _ = mesh(q); s, f, c = igl.point_mesh_squared_distance(P, V.astype(float), F.astype(np.int64)); s = np.sqrt(np.ravel(s)); d = np.minimum(d, s)
        if st.get('eteen'): cost += np.where(P[:, 1] > c[:, 1] - .3, 6., 0) # the front is towards -y
    cost += st.get('paino', .15)*np.maximum(0, d - R - .3)
    for q in K.P:
        v = K.v(q)
        if q == i or not len(v) or K.P[q]['s'] not in SOLID or (v.max(0) < lo).any() or (v.min(0) > hi).any(): continue
        e = np.clip(R + .15 - depth(P, q), 0, None); cost += (4 if K.P[q]['s'] == 'bone' else 1.5)*np.minimum(e, 6)
    if st.get('ihosta'):
        for q in K.P:
            if K.P[q]['s'] == 'skin' and len(K.v(q)): e = depth(P, q); cost += 1.*np.clip(st['ihosta'] + e, 0, 30)
    C = cost.reshape(n, m); XY = np.stack([gx, gy], 1); step = np.diff(base, axis=0); J = np.zeros((n, m)); B = np.zeros((n, m), int); D2 = ((XY[:, None] - XY[None])**2).sum(2)
    ends = [np.linalg.norm(XY, axis=1).argmin()]; J[0] = 1e6; J[0, ends[0]] = 0
    for k in range(1, n): # from every place of the level above to every place of this one
        go = J[k - 1][None] + .35*D2; go[D2 > 9] = 1e6; B[k] = go.argmin(1); J[k] = go.min(1) + C[k]
    j = ends[0]; way = [j]
    for k in range(n - 1, 0, -1): j = B[k, j]; way.append(j)
    way = way[::-1]; N = np.c_[base + XY[way], Z]; print(name(i), '| hinta %.0f, leveimmin %.1f mm vanhasta' % (J[-1, ends[0]], max(cKDTree(Q).query(N)[0])))
    new = np.vstack([Q[:a], N, Q[b + 1:]]); keep = np.r_[True, np.linalg.norm(np.diff(new, axis=0), axis=1) > .3]; new = new[keep]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(new, axis=0), axis=1))]; u = np.linspace(0, s[-1], int(s[-1]/PY.STEP) + 1); new = PY.smooth(np.stack([np.interp(u, s, new[:, k]) for k in range(3)], 1), st.get('sileys', 10)); f = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; rr = np.interp(np.linspace(0, 1, len(new)), f/f[-1], PY.smooth(np.clip(r, .35, st.get('paksuus', 1.15)*R).astype(float), 30)) # as wide as before, thinner where it was thinner
    out = [PY.tube(new, rr)]; mid = [(new, rr)]
    for p, q in W[1:]:
        if len(p) < 3: continue
        k = cKDTree(new).query(p)[0]; p, q = PY.smooth(p.copy(), 6), PY.smooth(np.clip(q, .35, 1.15*np.clip(np.median(q), .35, PY.MOST)).astype(float), 30); out.append(PY.tube(p, q)); mid.append((p, q))
    PY.join(out, mid); M = m3.Manifold.batch_boolean(out, m3.OpType.Add).to_mesh(); return i, np.array(M.vert_properties)[:, :3].astype(float), np.array(M.tri_verts).astype(np.int64)
def reach(st, out): # free ends are drawn on until they touch what they feed
    i = st['osa']; f = os.path.join(out, i + '.json'); j = json.load(open(f)) if os.path.exists(f) else None; Y, G = (np.array(j['V']).reshape(-1, 3), np.array(j['F']).reshape(-1, 3)) if j else (q.astype(t) for q, t in zip(mesh(i)[:2], (float, np.int64))); M = []; W = middle(i); T = [q for q in K.P if len(K.v(q)) and re.search(st['kohti'], name(q))]
    for e in np.array(st['jatka'], float):
        p, q = min(((p[::d], q[::d]) for p, q in W if len(p) > 3 for d in (1, -1)), key=lambda a: np.linalg.norm(a[0][0] - e)); tip, w = p[0], float(np.clip(np.median(q[1:5]), .35, 3)); back = p[min(3, len(p) - 1)] - tip; back /= np.linalg.norm(back) + 1e-9; best = (99, None)
        for q in T: V, F, _ = mesh(q); s, _, c = igl.point_mesh_squared_distance(tip[None], V.astype(float), F.astype(np.int64)); s = float(np.ravel(s)[0])**.5; best = min(best, (s, tuple(np.ravel(c))), key=lambda a: a[0])
        c = np.array(best[1]); go = (c - tip)/max(best[0], 1e-9); a = tip + back*w; n = max(6, int(best[0]/.5)); t = np.linspace(0, 1, n)[:, None]; m = tip - back*best[0]*.4; P = (1 - t)**2*a + 2*t*(1 - t)*m + t**2*(c + go*.4); M.append(PY.tube(P, np.linspace(w*1.03, max(.35, .45*w), n))); print(name(i), 'pää', tip.round().tolist(), 'jatkuu %.1f mm' % best[0])
    for q in M: q = q.to_mesh(); G = np.vstack([G, np.array(q.tri_verts).astype(np.int64) + len(Y)]); Y = np.vstack([Y, np.array(q.vert_properties)[:, :3]]) # the old surface stays as it is, the new ends start inside it
    return i, Y, G
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for st in json.load(open(sys.argv[2])): PY.save(out, *(reach(st, out) if 'jatka' in st else lead(st)))
