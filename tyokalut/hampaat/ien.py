"""Gums that follow the teeth: python3 ien.py <folder from lue.mjs> <folder of the new teeth> <out>
The gum of the model is kept as it is further away. Round the necks it gets an even collar: highest in the middle of each tooth, and a point between two teeth (general knowledge of anatomy, heights from the model)."""
import json, os, sys
import numpy as np, trimesh, igl
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
weld = lambda o, a='x', b='t': (lambda X, F: (lambda w, inv: (w, (lambda G: G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])])(inv.ravel()[F])))(*np.unique(X.round(3), axis=0, return_inverse=True)))(np.array(o[a]).reshape(-1, 3), np.array(o[b]).reshape(-1, 3))
def smooth(o): # finer and round, and still through the points that were measured
    w, G = weld(o); n = len(w); V, I = trimesh.remesh.subdivide_loop(w, G, 1); V, I = trimesh.remesh.subdivide_loop(w + .1*(w - V[:n]), G, 1); return V, I
MID = -.66
# meeting points (x from the middle, y), top of the point of the gum there, and the edge in the middle of each tooth: front, outer and corner teeth, two premolars, two molars
BONE = ["FMA53649", "FMA53650"], ["FMA52748"]
ROW = {'FMA59763':dict(s=1, bone=BONE[0], C=[(0, -185.9), (8.22, -183.5), (14.26, -179.6), (18.67, -172.85), (20.77, -166.4), (23.45, -160.3), (23.9, -150.4), (22.6, -141)], tip=[1469.5, 1470.0, 1470.6, 1471.2, 1472.5, 1473.3, 1475.4, 1477], mid=[1475.0, 1474.5, 1475.5, 1474.7, 1474.7, 1475.2, 1477.3], T=['FMA55682', 'FMA55683', 'FMA55799', 'FMA55690', 'FMA55691', 'FMA55699', 'FMA55700', 'FMA55681', 'FMA55680', 'FMA55798', 'FMA55689', 'FMA55688', 'FMA55698', 'FMA55697']),
       'FMA59764':dict(s=-1, bone=BONE[1], C=[(0, -179.3), (5.46, -179.0), (10.06, -177.2), (14.35, -171.9), (17.5, -165.8), (19.5, -159.4), (22.4, -149.3), (24, -134)], tip=[1462.0, 1462.0, 1462.0, 1462.3, 1463.4, 1465.0, 1468.3, 1474], mid=[1458.0, 1458.0, 1457.6, 1459.2, 1460.6, 1462.2, 1467.0], T=['FMA57143', 'FMA57141', 'FMA55687', 'FMA55693', 'FMA55692', 'FMA55704', 'FMA55703', 'FMA57142', 'FMA57140', 'FMA55686', 'FMA55694', 'FMA55695', 'FMA55705', 'FMA55706'])}
CELL = float(os.environ.get('HILA', .3))
def edge(P, r): # height of the edge of the gum for points (x, y)
    x = abs(P[:, 0] - MID); y = P[:, 1]; best = np.full(len(P), 1e9); out = np.zeros(len(P)); C = np.array(r['C'], float)
    for k in range(len(C) - 1):
        a, b = C[k], C[k+1]; t = b - a; L = np.hypot(*t); u = np.clip(((x - a[0])*t[0] + (y - a[1])*t[1])/L/L, 0, 1); d = np.hypot(x - a[0] - u*t[0], y - a[1] - u*t[1]); q = abs(2*u - 1); z = r['mid'][k] + (r['tip'][k] + (r['tip'][k+1] - r['tip'][k])*u - r['mid'][k])*q**2.6; m = d < best; best[m] = d[m]; out[m] = z[m]
    return out
if __name__ == '__main__':
    SRC, NEW, OUT = sys.argv[1:4]; read = lambda i: json.load(open(f'{SRC}/{i}.json'))
    from hymy import write
    for i, r in ROW.items():
        o = read(i); w, G = weld(o); s = r['s']; lo, hi = w.min(0) - 1.5, w.max(0) + 1.5
        if s > 0: lo[2] -= 4
        else: hi[2] += 1
        lo[1] -= 1; n = np.ceil((hi - lo)/CELL).astype(int) + 1; ax = [lo[c] + np.arange(n[c])*CELL for c in range(3)]; Pg = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
        teeth = [(np.array(z['V']).reshape(-1, 3), np.array(z['F']).reshape(-1, 3)) for z in (json.load(open(f'{NEW}/{t}.json')) for t in r['T'])]; tv = np.concatenate([a for a, _ in teeth]); tf = np.concatenate([f + k for (a, f), k in zip(teeth, np.cumsum([0] + [len(a) for a, _ in teeth]))])
        D = lambda V, F, sel: igl.signed_distance(Pg[sel], V, F.astype(np.int64), igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]
        pre = trimesh.remesh.subdivide_loop(w, G, 1)[0]; near = cKDTree(pre).query(Pg, distance_upper_bound=2.2)[0] < 2.2; inside = np.zeros(len(Pg), bool); A = np.full(len(Pg), 2.2); A[near] = D(w, G, near); far = ~near; inside[far] = igl.fast_winding_number(w, G.astype(np.int64), Pg[far]) > .5; A[inside] = -2.2
        nt = (cKDTree(tv).query(Pg, distance_upper_bound=2.6)[0] < 2.6); B = np.full(len(Pg), 2.6); B[nt] = D(tv, tf, nt); up = np.zeros(len(Pg)); ez = edge(Pg, r); up = (Pg[:, 2] - ez)*s; back = 7*np.clip((Pg[:, 1] + 158)/7, 0, 1) # height over the edge, towards the root
        keep = np.clip((up - 3)/4, 0, 1); keep = np.maximum(keep*keep*(3 - 2*keep), np.clip(back/7, 0, 1)); A = (gaussian_filter(A.reshape(n), 1.6).ravel() - .03)*(1 - keep) + A*keep # away from the teeth the gum is the old one
        thick = -.02 + .66*(1 - np.exp(-np.maximum(up, 0)/1.1)); collar = np.maximum(np.maximum(B - thick, -up*.9), up - 3.4) + back; band = nt & (up < 5)
        cut = np.maximum(A, np.where(nt | (up < 0), -up*.9 - back, -9)); k = 1.5; h = np.clip(.5 + .5*(cut - collar)/k, 0, 1); S = cut*(1 - h) + collar*h - k*h*(1 - h); S = np.where(band, S, cut)
        # between two teeth the gum rises to a point: closed over the small gaps
        soft = gaussian_filter(S.reshape(n), 1.0).ravel(); S = soft*(1 - keep) + S*keep
        inn = igl.fast_winding_number(tv, tf.astype(np.int64), Pg) > .5; B[inn & ~nt] = -2.6; S = np.maximum(S, -B - .4) # the teeth stand in sockets
        bone = [weld(read(b)) for b in r['bone']]; bv = np.concatenate([a for a, _ in bone]); bf = np.concatenate([f + k for (a, f), k in zip(bone, np.cumsum([0] + [len(a) for a, _ in bone]))]); nb = (S < .5) & (Pg[:, 1] < 0); sd = np.full(len(Pg), 9.); sd[nb] = D(bv, bf, nb); S = np.maximum(S, np.minimum(-sd - .2, 1)) # nor does the gum fill the bone
        from scipy.ndimage import map_coordinates
        bad = bv[map_coordinates(S.reshape(n), ((bv - lo)/CELL).T, order=1, cval=9) < -.3] # thin folds of the bone that the winding number does not see
        if len(bad): bd = cKDTree(bad).query(Pg, distance_upper_bound=1.2)[0]; m = bd < 1.2; S[m] = np.maximum(S[m], np.minimum(.3 - abs(igl.signed_distance(Pg[m], bv, bf.astype(np.int64))[0]), .9 - bd[m]))
        S = S.reshape(n); V, F = igl.marching_cubes(S.ravel(), Pg, *map(int, n), 0.0)[:2] if False else igl.marching_cubes(S.transpose(2, 1, 0).ravel(), np.stack(np.meshgrid(*ax, indexing='ij'), -1).transpose(2, 1, 0, 3).reshape(-1, 3), int(n[0]), int(n[1]), int(n[2]), 0.0)[:2]
        V, F = np.array(V, float), np.array(F, np.int64); lab = trimesh.graph.connected_component_labels(trimesh.Trimesh(V, F, process=False).face_adjacency, node_count=len(F)); F = F[lab == np.bincount(lab).argmax()]; use, inv = np.unique(F, return_inverse=True); V, F = V[use], inv.reshape(-1, 3); vol = np.einsum('ij,ij->', np.cross(V[F[:, 0]], V[F[:, 1]]), V[F[:, 2]]); F = F if vol > 0 else F[:, ::-1]
        os.environ['VIRHE'] = '.05'; write(o, w if False else np.array(o['x']).reshape(-1, 3), V, F); print(i, o['n'], len(V), 'tilavuus', round(abs(vol)/6000, 2), 'ennen', round(trimesh.Trimesh(w, G).volume/1000, 2), V.min(0).round(1), V.max(0).round(1), flush=True)
