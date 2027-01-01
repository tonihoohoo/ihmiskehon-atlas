# Arteries of the brain that run in the bone of the vault, or come out through it, go back inside: RAW=raw/ python3 tyokalut/luut/kalloon.py ulos/ id …
# Which way is out of the wall is never in doubt here: towards the middle of the skull. Every corner that is in the bone, or nearer to it than VALI (.3 mm), is asked how far it has to go; the whole tube around it goes that far
# and the move fades out over HAIVE (10) mm, so branches stay on their stems and the round shape stays. The old surface is kept and only shifted. MATKA (8) is the longest way looked for.
# ULOS=1 does the opposite for the vessels and nerves of the scalp that sink into the temple: out of the walls named in SEINA (a pattern of names), away from the middle of the skull. Only what lies farther than SIVU (50) mm from the middle plane moves, so the deep stretches under the skull stay. KATTO=id,id: vessels that the moved one passes under. PEITTO=id: a thin muscle of the scalp that covers it.
# The new place follows general anatomy (the arteries lie between the brain and the skull); nothing is measured from people.
import sys, os, re, json, numpy as np, igl
from scipy.spatial import cKDTree
from vaista import K
import pyorista as PY
env = lambda k, d: float(os.environ.get(k, d)); GAP, FADE, FAR, STEP = env('VALI', .3), env('HAIVE', 10), env('MATKA', 8), .15
MID = np.array([0, -85, 1565.]); LOW = np.array([0, -60, 1528.]) # the middle of the skull, and of the hollow of the cerebellum
OUT, SIDE = env('ULOS', 0) > 0, env('SIVU', 50)
WALL = [i for i, p in K.P.items() if re.search(os.environ.get('SEINA', '^(Otsaluu|Ohimoluu|Päälakiluu|Takaraivoluu)$'), p['n'])]
BONE = [(K.v(i).astype(float), K.f(i)) for i in WALL]
def depth(q): # how far inside the bone, GAP included; 0 when free
    out = np.zeros(len(q))
    for V, F in BONE:
        k = np.flatnonzero(((q > V.min(0) - 1) & (q < V.max(0) + 1)).all(1))
        if not len(k): continue
        d = np.sqrt(igl.point_mesh_squared_distance(q[k], V, F)[0]); s = np.where(igl.fast_winding_number(V, F, q[k]) > .5, d, -d); out[k] = np.maximum(out[k], s + GAP)
    return out
def roof(V, n): # a vessel named in KATTO stays on the outside where the two cross
    out = np.full(len(V), 99.)
    for i in filter(None, os.environ.get('KATTO', '').split(',')): g = np.sqrt(igl.point_mesh_squared_distance(V, K.v(i).astype(float), K.f(i))[0]); out = np.minimum(out, np.maximum(0, np.array([g[j].min() for j in n]) - .1))
    for i in filter(None, os.environ.get('PEITTO', '').split(',')): # a thin sheet over the vessel (a muscle of the scalp): the vessel stays under its outer face
        import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector as R; w = V - MID; w /= np.linalg.norm(w, axis=1)[:, None]; h, r, _ = R(trimesh.Trimesh(K.v(i).astype(float), K.f(i), process=False)).intersects_location(V, w, multiple_hits=True); g = np.full(len(V), -1.); np.maximum.at(g, r, np.linalg.norm(h - V[r], axis=1)); g[g < 0] = 99; out = np.minimum(out, np.maximum(0, np.array([g[j].min() for j in n]) - .15))
    return out
def shift(i):
    V, q = np.unique(K.v(i).astype(float).round(3), axis=0, return_inverse=True); F = q.reshape(-1)[K.f(i)]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    X = np.vstack([V, V[F].mean(1), (V[F[:, 0]] + V[F[:, 1]])/2, (V[F[:, 1]] + V[F[:, 2]])/2, (V[F[:, 2]] + V[F[:, 0]])/2]); mid = LOW if K.P[i]['n'].startswith('Pikkuaivo') else MID
    way = (X - mid) if OUT else (mid - X); way /= np.linalg.norm(way, axis=1)[:, None]; need = np.zeros(len(X)); k = np.flatnonzero(depth(X) > 0); t = np.arange(STEP, FAR, STEP)
    near = np.union1d(k, np.flatnonzero(np.linalg.norm(X - mid, axis=1) > 45)) # also corners outside the whole wall: on the way inwards they meet the bone
    z = depth((X[near][:, None] + t[None, :, None]*way[near][:, None]).reshape(-1, 3)).reshape(len(near), -1) > 0; hit = z.any(1); last = len(t) - 1 - z[:, ::-1].argmax(1); need[near] = np.where(hit, t[np.minimum(last + 1, len(t) - 1)], 0); need[k] = np.maximum(need[k], STEP)
    if OUT: need[np.abs(X[:, 0]) < SIDE] = 0
    k = np.flatnonzero(need > 0)
    if not len(k): print(i, K.P[i]['n'], K.P[i]['e'], 'ei luussa'); return
    D = np.zeros(len(V))
    for s in range(0, len(V), 2000): d = np.linalg.norm(V[s:s + 2000, None] - X[k][None], axis=2); L = np.maximum(FADE, 4*need[k]); u = np.clip((d - 2.5)/L, 0, 1); D[s:s + 2000] = (need[k]*(1 - u*u*(3 - 2*u))).max(1)
    T = cKDTree(V); n = T.query_ball_point(V, 3); D = np.maximum(D, 0); S = np.array([D[j].mean() for j in n]); D = np.maximum(S, np.where(D > S, .5*(D + S), 0)) # the highest of many slopes has edges: rounded
    if OUT: # never nearer to the skin than IHOSTA (.4 mm): a tight stretch lies in a shallow groove of the muscle instead
        sk = next(k for k, v in K.P.items() if v['n'] == 'Iho'); S = K.v(sk).astype(float), K.f(sk); g = np.sqrt(igl.point_mesh_squared_distance(V, *S)[0]); g = np.where(igl.fast_winding_number(*S, V) > .5, g, -g); cap = np.maximum(0, np.array([g[j].min() for j in n]) - env('IHOSTA', .4)); cap = np.minimum(cap, roof(V, n)); lo = np.minimum(D, cap); m = T.query_ball_point(V, 4); D = np.minimum(np.array([lo[j].mean() for j in m]), cap)
    w = (V - mid) if OUT else (mid - V); w /= np.linalg.norm(w, axis=1)[:, None]; Y = V + D[:, None]*w; left = depth(Y); print(i, K.P[i]['n'], K.P[i]['e'], 'luussa', len(k), 'kohtaa, siirtyi enintään', round(float(D.max()), 1), 'mm, jäi', int((left > GAP).sum()), 'syvin', round(float(left.max() - GAP), 1), flush=True); return Y, F, V
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]:
        r = shift(i)
        if r is None: continue
        Y, F, V = r; PY.save(out, i, Y, F); z = os.path.join(out, i + '.json'); d = json.load(open(z)); d['virhe'] = [0, .4]; d['W'] = PY.weights(i, V).ravel().tolist(); json.dump(d, open(z, 'w'))
