"""Computes the stored shade of a part again (issue #89): how open each point is to its surroundings, by the part itself and by the organs around it, as in ../bake.py. The shape does not change.
ATLAS_TYO = work folder with raw/ made by ../sukuelimet/pura.mjs --kaikki; writes ulos/<part>.json for ../sukuelimet/asenna.mjs. python3 savyt.py [--lihakset] [part id ...]
With --lihakset the surroundings are the muscles and the ligaments, as they are for these parts in ../bake.py: run it for the muscles that changed and for those beside them."""
import json, os, sys, numpy as np, trimesh
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sukuelimet'))
from kirjasto import Keho, TYO

MUSCLES = '--lihakset' in sys.argv; PARTS = [a for a in sys.argv[1:] if a[:2] != '--'] or ['FMA7207', 'FMA7208'] # jejunum and ileum
OTHER = {'bone', 'cart', 'tooth', 'lig', 'muscle', 'nerve', 'nervep', 'skin', 'sense', 'fat'} # families of their own in bake.py; the fat under the skin lies in front of everything
WALL = (120, 255) # the inner wall has one fixed shade, only the cut shows it
RAYS = 128; K = Keho(); S = np.random.default_rng(1).normal(size=(4000, 3)); S /= np.linalg.norm(S, axis=1, keepdims=True)

def shade(hit, V, N, far):
    out = np.zeros(len(V))
    for k in range(RAYS):
        d = S[(np.arange(len(V))*7 + k*131) % 4000] + N*1.02; d /= np.linalg.norm(d, axis=1, keepdims=True)
        p, r, _ = hit.intersects_location(V + N*.12 + d*.05, d, multiple_hits=False); out[r] += np.clip(1 - np.linalg.norm(p - V[r], axis=1)/far, 0, 1)**.7
    return 1 - out/RAYS
def rays(ids):
    V, F, n = [], [], 0
    for i in ids: V.append(K.v(i)); F.append(K.f(i) + n); n += len(V[-1])
    return RayMeshIntersector(trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False))

os.makedirs(TYO + 'ulos', exist_ok=True); organs = rays([i for i, p in K.P.items() if (p['s'] in ('lig', 'muscle') if MUSCLES else p['s'] not in OTHER) and p['f']])
for i in PARTS:
    V, F, G, raw = K.v(i), K.f(i), K.j(i), K.r(i).copy(); wall = (raw[:, 6:8] == WALL).all(1) & (not MUSCLES)
    fine = np.unique(F); X, back = np.unique(V[fine].round(3), axis=0, return_inverse=True); back = back.reshape(-1); at = np.zeros(len(V), int); at[fine] = back; T = at[F]; m = trimesh.Trimesh(X, T, process=False)
    N = np.array(m.vertex_normals); own = np.zeros((len(X), 3)); np.add.at(own, back, raw[fine, 8:11].view(np.int8)/127.); N *= np.where((N*own).sum(1) < 0, -1, 1)[:, None]
    A = np.stack([shade(rays([i]), X, N, min(60, max(6, np.ptp(V, axis=0).max()*.5))), shade(organs, X, N, 45)], 1)
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); e = np.concatenate([e, e[:, ::-1]]); L = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(X),)*2).tocsr(); L = diags(1/np.maximum(np.asarray(L.sum(1)).ravel(), 1))@L
    for _ in range(2): A = A*.5 + (L@A)*.5 # evens out the noise of the rays
    new = np.round(np.clip(A, 0, 1)*255).astype(np.uint8)[at]
    alone = np.setdiff1d(np.unique(G), fine) # points that only the light mesh has take the shade of the fine surface around them
    if len(alone): src = fine[~wall[fine]]; d, k = cKDTree(V[src]).query(V[alone], k=6); q = 1/(d + .3); new[alone] = np.round((new[src][k]*q[..., None]).sum(1)/q.sum(1)[:, None])
    new[wall] = WALL; steep = lambda q: [(np.abs(q[f[:, 0]].astype(int) - q[f[:, 1]]) > 60).mean().round(3)*100 for f in (F, G)]
    print(i, K.P[i]['n'], 'jyrkkiä reunoja %', '(tarkka, kevyt)', steep(raw[:, 6:8]), '->', steep(new), 'keskiarvo', raw[:, 6:8].mean(0).round(), '->', new.mean(0).round())
    raw[:, 6:8] = new; json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(i).ravel().tolist(), F=F.ravel().tolist(), jarj=1, F1=G.ravel().tolist(), virhe=[0, .15], t={}), open(TYO + f'ulos/{i}.json', 'w'))
