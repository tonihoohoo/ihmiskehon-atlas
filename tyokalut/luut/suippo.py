# A free end that is cut off bluntly gets thinner little by little (issue 189): RAW=raw/ python3 tyokalut/luut/suippo.py ulos/ id "x,y,z;x,y,z" [pituus 12 = in half widths] [loppu .3]
# For a vessel or nerve that goes on into tissue as branches too small for the model. Its way and its branches stay. Not for an end that should join another vessel or an organ: that one is joined instead.
import sys, os, numpy as np
from scipy.spatial import cKDTree
from vaista import K, mesh
import pyorista as PY, suoni
if __name__ == '__main__':
    out, i, tips = sys.argv[1:4]; N = float(sys.argv[4]) if len(sys.argv) > 4 else 12; low = float(sys.argv[5]) if len(sys.argv) > 5 else .3; os.makedirs(out, exist_ok=True)
    X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64); W = [suoni.even(p, q, .25) for p, q in suoni.read(i)]; f = np.ones(len(X)); c = X.copy(); P = np.vstack([w[0] for w in W]); own = np.hstack([np.full(len(w[0]), k) for k, w in enumerate(W)]); _, at = cKDTree(P).query(X)
    for t in tips.split(';'):
        t = np.array(t.split(','), float); k, e = min(((k, e) for k in range(len(W)) for e in (0, -1)), key=lambda a: np.linalg.norm(W[a[0]][0][a[1]] - t)); p, q = W[k]; p, q = (p, q) if e == 0 else (p[::-1], q[::-1]); s = np.arange(len(p))*.25; r = np.median(q[:max(8, len(q)//3)]); L = min(N*r, .85*s[-1]); m = own[at] == k; j = cKDTree(p).query(X[m])[1]; u = np.clip(s[j]/L, 0, 1); g = low + (1 - low)*u*(2 - u); f[m] = np.minimum(f[m], g); c[m] = p[j]
        print(i, K.P[i]['n'], 'pää', p[0].round(1), 'puolileveys %.1f, kapenee %.0f mm matkalla' % (r, L), 'etäisyys annettuun %.1f' % np.linalg.norm(p[0] - t))
    PY.save(out, i, c + (X - c)*f[:, None], F)
