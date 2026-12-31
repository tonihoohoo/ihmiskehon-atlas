"""After vaisto.py: every muscle ends 1 to 4 % above its aim. python3 koko.py <work folder>

What is missing or too much is spread evenly over the surface, some tenths of a millimetre; where the muscle is fixed to a bone, and what has not moved, stays."""
import json, sys
import numpy as np
from silota import M, X, X0, T, W, cut, normals, size, BONE, ramp
GOAL = json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat']
for k, (names, cm) in GOAL.items():
    for side in 'LR':
        S = []
        for m in M:
            if m['s'] != 'muscle' or m['e'] != side or m['n'] not in names: continue
            c = cut(m); t = T[m['f0']:m['f0'] + m['f']]; t = t - (m['v0'] if t.min() >= m['v0'] and t.max() >= m['v'] else 0)
            _, i, back = np.unique(np.round(X0[c], 3), axis=0, return_index=True, return_inverse=True); back = back.reshape(-1); S.append([c, back, back[t], X[c][i].copy(), X0[c][i]])
        old = sum(abs(size(p, t)) for _, _, t, p, _ in S)/1000; aim = float(np.clip(old, 1.01*cm, 1.04*cm)); most = 0
        for turn in range(4):
            now = sum(abs(size(p, t)) for _, _, t, p, _ in S)/1000; N = [normals(p, t) for _, _, t, p, _ in S]; free = [ramp((np.linalg.norm(p - q, axis=1) - .2)/1.)*(.1 + .9*ramp((BONE.query(q)[0] - 1)/4)) for _, _, _, p, q in S]
            step = (aim - now)*1000/sum((a*f).sum() for (_, a), f in zip(N, free)); most += step
            for s, (n, a), f in zip(S, N, free): s[3] = s[3] + n*(step*f)[:, None]*(1 if size(s[3], s[2]) > 0 else -1)
        for c, back, _, p, _ in S: X[c] = p[back]
        print('%-36s %s %6.1f -> %6.1f cm³, tavoite %d, pinta %+.2f mm' % (k, side, old, sum(abs(size(p, t)) for _, _, t, p, _ in S)/1000, cm, most))
X.tofile(W + '/x1')
