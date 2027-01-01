"""The layers inside a tooth (enamel, dentine, pulp, cement, ligament) follow the new outside: python3 kerrokset.py <folder from lue.mjs> <folder of the new teeth, also out>"""
import json, sys, glob, os
import numpy as np, igl
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
from hymy import read, write
from ien import weld
NEW = sys.argv[-1]; NAME = {'central_incisor_upper':('FMA55681', 'FMA55682'), 'lateral_incisor_upper':('FMA55680', 'FMA55683'), 'canine_upper':('FMA55798', 'FMA55799'), 'central_incisor_lower':('FMA57142', 'FMA57143'), 'lateral_incisor_lower':('FMA57140', 'FMA57141'), 'canine_lower':('FMA55686', 'FMA55687')}
for k, two in NAME.items():
    for side, i in zip('RL', two):
        o = read(i); w, G = weld(o); z = json.load(open(f'{NEW}/{i}.json')); V = np.array(z['V']).reshape(-1, 3); F = np.array(z['F'], np.int64).reshape(-1, 3); up = k.endswith('upper'); tip = lambda X: X[:, 2].min() if up else X[:, 2].max()
        s = 1 if up else -1; P = w.copy(); h = (w[:, 2] - tip(w))*s; P[:, 2] += (tip(V) - tip(w))*np.clip(1 - h/7, 0, 1); C = igl.point_mesh_squared_distance(P, V, F)[2]; d = C - w; 
        e = np.concatenate([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(w), len(w))).tocsr(); A.data[:] = 1; A = diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A
        for _ in range(60): d = .5*d + .5*(A@d) # an even bend: thin shells do not start to cross each other
        t = cKDTree(w)
        for kind in ('kiille', 'hammasluu', 'ydin', 'juurisementti', 'juurikalvo'):
            f = f'{SRC}/hammas_{k}_{kind}_{side}.json' if (SRC := sys.argv[1]) else ''
            if not os.path.exists(f): continue
            q = json.load(open(f)); X = np.array(q['x']).reshape(-1, 3); r, j = t.query(X, 48); g = np.exp(-(r/1.6)**2/2) + 1e-9; Y = X + (d[j]*g[..., None]).sum(1)/g.sum(1)[:, None]
            if kind != 'juurikalvo': # no layer comes out of the new outside where it did not before
                S = lambda P, a, b: igl.signed_distance(P, a, b.astype(np.int64), igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER); was = S(X, w, G)[0]; M = dict(kiille=.05, juurisementti=.05, hammasluu=.15, ydin=.4)[kind]
                sd, _f, c = S(Y, V, F)[:3]; to = np.where(sd > -2*M, -M - M*np.exp(-np.maximum(sd + 2*M, 0)/M), sd); to = np.maximum(to, np.minimum(was, sd)); u = (Y - c)/np.where(abs(sd) < 1e-4, 1e9, sd)[:, None]; Y = Y + u*(to - sd)[:, None] # the order of the surfaces stays
            write(q, X, Y, np.array(q['t']).reshape(-1, 3)); print(q['id'], 'siirtyi enintään %.2f mm' % np.linalg.norm(Y - X, axis=1).max())
