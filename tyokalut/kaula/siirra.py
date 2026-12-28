"""Moves the vessels that lay on or in the platysma to its deep side (issue #41). Millimetres, z up, front -y.
ATLAS_TYO = work folder with raw/ made by ../sukuelimet/pura.mjs; writes ulos/<part>.json for ../sukuelimet/asenna.mjs.
Each ring of a tube moves as one piece, so that the vessel keeps its thickness; the move fades out along the tube."""
import json, os, sys, numpy as np, igl, trimesh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sukuelimet'))
from kirjasto import Keho, TYO

GAP = 1.8      # mm between the vessel and the deep surface of the muscle
SHEETS = [('FMA45740', ['ejv_L', 'Ze5923', 'Z7dcd3']), ('FMA45739', ['ejv_R', 'Z16440', 'Z8e1b0'])]
RADIUS = {'ejv_L': 2.5, 'ejv_R': 2.5}; FADE = 5.0; REACH = 16.0
NOTE = ' Kaulalla suoni on siirretty leveän kaulalihaksen alle yleisen anatomisen tiedon mukaan, joten sen kulku siinä kohdassa on mallinnettu.'

K = Keho()
def welded(i):
    V, F = K.v(i), K.f(i); _, a, b = np.unique(V.round(3), axis=0, return_index=True, return_inverse=True); b = b.reshape(-1); T = b[F]
    return V[a], T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])], b
SKIN = welded('FMA7163')
def inwards(X):
    d, _, c = igl.point_mesh_squared_distance(np.ascontiguousarray(X), *SKIN[:2]); return (X - c)/np.maximum(np.sqrt(d), 1e-6)[:, None]
def over(ray, X, n, gap): # how far a point has to go inwards until the muscle is `gap` behind it
    o = X - n*gap; p, r, _ = ray.intersects_location(o, n, multiple_hits=True); t = np.zeros(len(X))
    if len(r): s = ((p - o[r])*n[r]).sum(1); k = s < REACH; np.maximum.at(t, r[k], s[k])
    return t
def normals(X, F):
    n = np.zeros_like(X); f = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
    for c in range(3): np.add.at(n, F[:, c], f)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def main():
    os.makedirs(TYO + 'ulos', exist_ok=True); own = {v for _, L in SHEETS for v in L}
    solid = [(i, *welded(i)[:2]) for i, p in K.P.items() if p['s'] in ('muscle', 'bone', 'cart', 'artery', 'vein') and i not in own]
    for sheet, vessels in SHEETS:
        ray = trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(*welded(sheet)[:2], process=False)); moved = []
        for vid in vessels:
            X0, F, back = welded(vid); E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]], cKDTree(X0).query_pairs(1.2, output_type='ndarray')]); w = np.linalg.norm(X0[E[:, 0]] - X0[E[:, 1]], axis=1) + 1e-4 # branches that touch belong together
            G = dijkstra(coo_matrix((w, (E[:, 0], E[:, 1])), shape=(len(X0),)*2), directed=False, limit=30); R = (G < 3.2*RADIUS.get(vid, 1.5)).astype(float); C = (R@X0)/R.sum(1, keepdims=True) # C: the middle of the ring
            S = np.exp(-(np.linalg.norm(C[:, None] - C[None], axis=2)/FADE)**2/2)*(G < 30); S /= S.sum(1, keepdims=True)
            lo, hi = X0.min(0) - 10, X0.max(0) + 10; near = [q for q in solid if q[0] != sheet and (q[1].max(0) > lo).all() and (q[1].min(0) < hi).all()] + moved
            def inside(X):
                r = np.zeros_like(X); hit = [''] * len(X)
                for name, V, T in near:
                    k = np.flatnonzero(((X > V.min(0)) & (X < V.max(0))).all(1))
                    if len(k): k = k[igl.fast_winding_number(V, T, np.ascontiguousarray(X[k])) > .5]
                    if len(k):
                        d, _, c = igl.point_mesh_squared_distance(np.ascontiguousarray(X[k]), V, T); r[k] = (c - X[k])*(1 + .3/np.maximum(np.sqrt(d), .1))[:, None]
                        for i in k: hit[i] = name
                return r, np.array(hit)
            before = over(ray, X0, inwards(X0), 0) > .05; was = inside(X0)[1] != ''; X = X0.copy()
            for it in range(80):
                n = inwards(X); g = n*over(ray, X, n, GAP)[:, None]
                if it % 2 and it < 74: r, h = inside(X); g = g + np.where(((h != '') & ~was)[:, None], r, 0)*.7
                if np.abs(g).max() < .05: break
                X = X + np.clip(S@g*1.5, -3, 3)
            r, h = inside(X); new = (h != '') & ~was; mv = np.linalg.norm(X - X0, axis=1); moved.append((vid, X, F))
            print(vid, 'lihaksen päällä', before.sum(), '->', (over(ray, X, inwards(X), 0) > .05).sum(), '| siirtyi', (mv > .2).sum(), '/', len(X), 'enintään %.1f mm' % mv.max(), '| uusia pisteitä muun sisällä', {a: (int((h[new] == a).sum()), round(float(np.linalg.norm(r[new & (h == a)], axis=1).max()), 1)) for a in set(h[new])}, flush=True)
            raw = K.r(vid).copy(); raw[:, :6] = np.round((X[back] - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); far = mv[back] > .2 # untouched points keep their normals
            old = raw[:, 8:11].view(np.int8)/127.; turn = normals(X, F) - normals(X0, F); q = old + turn[back]; q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9); raw[far, 8:11] = np.round(q[far]*127).astype(np.int8).view(np.uint8)
            raw[~far, :6] = K.r(vid)[~far, :6]; V = raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo; mi = K.P[vid].get('mi') or ''
            json.dump(dict(id=vid, V=V.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(vid).ravel().tolist(), F=K.f(vid).ravel().tolist(), virhe=[0, .15], t=dict(mi=(mi if NOTE.strip() in mi else (mi + NOTE).strip()))), open(TYO + f'ulos/{vid}.json', 'w'), ensure_ascii=False)
main()
