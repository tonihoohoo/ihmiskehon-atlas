# The shade stored in the corners of the brain folds, where it came from the hidden inner side of a fold: python3 tyokalut/luut/poimuvarjo.py raw/ ulos/ (after siteet.py, before asenna.mjs).
# How much sky a corner sees tells which shade is usual there; a corner that is much darker than usual is lifted to it. Nothing is darkened.
import os, sys, glob, json, re
os.environ['RAW'] = sys.argv[1]; D = sys.argv[2]
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lapimenot'))
from luok import K, weld
import numpy as np, trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
P, v, f, n = {}, [], [], 0
for i in K.P:
    if K.P[i]['s'] != 'nerve' or not re.search('poimu|lohko|ikkuaivo(?!teltta)', K.P[i]['n']) or not len(K.v(i)): continue
    q = os.path.join(D, i + '.json')
    if os.path.exists(q): z = json.load(open(q)); X, F = (np.array(z[k]).reshape(-1, 3) for k in 'VF'); P[i] = q, z, X, np.array(z['raw'], np.uint8).reshape(-1, 16)
    else: X, F = weld(i)
    v.append(X); f.append(np.asarray(F) + n); n += len(X)
R = RayMeshIntersector(trimesh.Trimesh(np.vstack(v), np.vstack(f), process=False)); g = np.random.default_rng(1).normal(size=(96, 3)); g /= np.linalg.norm(g, axis=1)[:, None]; S = {}
for i, (q, z, X, r) in P.items():
    N = r[:, 8:11].copy().view(np.int8)/127; s, w = np.zeros((2, len(X)))
    for d in g: c = N@d; k = c > .05; s[k] += c[k]*~R.intersects_any((X + N*.25)[k], np.tile(d, (k.sum(), 1))); w[k] += c[k]
    S[i] = s/np.maximum(w, 1e-6)
s = np.concatenate(list(S.values())); r = np.concatenate([q[3] for q in P.values()]); at = np.arange(.15, 1, .1)
usual = {c: np.array([np.percentile(r[abs(s - a) < .05, c], p) for a in at]) for c, p in ((6, 25), (7, 30))}
for i, (q, z, X, r) in P.items():
    k = S[i] > .1; m = 0
    for c in usual: new = np.maximum(r[k, c], np.interp(S[i][k], at, usual[c])).round(); m += (new > r[k, c] + 40).sum(); r[k, c] = new
    z['raw'] = r.ravel().tolist(); json.dump(z, open(q, 'w')); print(K.P[i]['n'], K.P[i]['e'], '| vaalennettu', m)
