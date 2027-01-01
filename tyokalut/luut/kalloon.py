# Arteries of the brain that run in the bone of the vault, or come out through it, go back inside: RAW=raw/ python3 tyokalut/luut/kalloon.py ulos/ id …
# Which way is out of the wall is never in doubt here: towards the middle of the skull. Every corner that is in the bone, or nearer to it than VALI (.3 mm), is asked how far it has to go; the whole tube around it goes that far
# and the move fades out over HAIVE (10) mm, so branches stay on their stems and the round shape stays. The old surface is kept and only shifted. MATKA (8) is the longest way looked for.
# The new place follows general anatomy (the arteries lie between the brain and the skull); nothing is measured from people.
import sys, os, re, json, numpy as np, igl
from scipy.spatial import cKDTree
from vaista import K
import pyorista as PY
env = lambda k, d: float(os.environ.get(k, d)); GAP, FADE, FAR, STEP = env('VALI', .3), env('HAIVE', 10), env('MATKA', 8), .15
MID = np.array([0, -85, 1565.]); LOW = np.array([0, -60, 1528.]) # the middle of the skull, and of the hollow of the cerebellum
WALL = [i for i, p in K.P.items() if re.search('^(Otsaluu|Ohimoluu|Päälakiluu|Takaraivoluu)$', p['n'])]
BONE = [(K.v(i).astype(float), K.f(i)) for i in WALL]
def depth(q): # how far inside the bone, GAP included; 0 when free
    out = np.zeros(len(q))
    for V, F in BONE:
        k = np.flatnonzero(((q > V.min(0) - 1) & (q < V.max(0) + 1)).all(1))
        if not len(k): continue
        d = np.sqrt(igl.point_mesh_squared_distance(q[k], V, F)[0]); s = np.where(igl.fast_winding_number(V, F, q[k]) > .5, d, -d); out[k] = np.maximum(out[k], s + GAP)
    return out
def shift(i):
    V, q = np.unique(K.v(i).astype(float).round(3), axis=0, return_inverse=True); F = q.reshape(-1)[K.f(i)]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    X = np.vstack([V, V[F].mean(1), (V[F[:, 0]] + V[F[:, 1]])/2, (V[F[:, 1]] + V[F[:, 2]])/2, (V[F[:, 2]] + V[F[:, 0]])/2]); mid = LOW if K.P[i]['n'].startswith('Pikkuaivo') else MID
    way = mid - X; way /= np.linalg.norm(way, axis=1)[:, None]; need = np.zeros(len(X)); k = np.flatnonzero(depth(X) > 0); t = np.arange(STEP, FAR, STEP)
    near = np.union1d(k, np.flatnonzero(np.linalg.norm(X - mid, axis=1) > 45)) # also corners outside the whole wall: on the way inwards they meet the bone
    z = depth((X[near][:, None] + t[None, :, None]*way[near][:, None]).reshape(-1, 3)).reshape(len(near), -1) > 0; hit = z.any(1); last = len(t) - 1 - z[:, ::-1].argmax(1); need[near] = np.where(hit, t[np.minimum(last + 1, len(t) - 1)], 0); need[k] = np.maximum(need[k], STEP)
    k = np.flatnonzero(need > 0)
    if not len(k): print(i, K.P[i]['n'], K.P[i]['e'], 'ei luussa'); return
    D = np.zeros(len(V))
    for s in range(0, len(V), 2000): d = np.linalg.norm(V[s:s + 2000, None] - X[k][None], axis=2); L = np.maximum(FADE, 4*need[k]); u = np.clip((d - 2.5)/L, 0, 1); D[s:s + 2000] = (need[k]*(1 - u*u*(3 - 2*u))).max(1)
    T = cKDTree(V); n = T.query_ball_point(V, 3); D = np.maximum(D, 0); S = np.array([D[j].mean() for j in n]); D = np.maximum(S, np.where(D > S, .5*(D + S), 0)) # the highest of many slopes has edges: rounded
    w = mid - V; w /= np.linalg.norm(w, axis=1)[:, None]; Y = V + D[:, None]*w; left = depth(Y); print(i, K.P[i]['n'], K.P[i]['e'], 'luussa', len(k), 'kohtaa, siirtyi enintään', round(float(D.max()), 1), 'mm, jäi', int((left > GAP).sum()), 'syvin', round(float(left.max() - GAP), 1), flush=True); return Y, F, V
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]:
        r = shift(i)
        if r is None: continue
        Y, F, V = r; PY.save(out, i, Y, F); z = os.path.join(out, i + '.json'); d = json.load(open(z)); d['virhe'] = [0, .4]; d['W'] = PY.weights(i, V).ravel().tolist(); json.dump(d, open(z, 'w'))
