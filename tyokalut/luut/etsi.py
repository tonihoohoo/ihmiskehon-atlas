# Looks for the way past a part that a vessel or nerve goes through (issue 182): RAW=raw/ python3 tyokalut/luut/etsi.py luettelo.json ohjaus.json id …
# jousto.py finds the near way out only. Here each place in luettelo.json (lavistys.mjs --luettelo) is tried with shifts in 16 directions across the course, 1-6 mm, each measured against every neighbour at once. The best one is written for jousto.py as OHJAA; a place where nothing is clearly better is listed and stays.
# The course follows general anatomy; nothing is measured from people. Look at the picture of each part afterwards.
import sys, os, json, re, numpy as np
from scipy.spatial import cKDTree
import jousto as J
from jousto import K, H, STEP, ease, face, HARD, TUBES, unit
from suoni import read
spots, out, ids = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3:]
RULES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'testit', 'kerros-luonnolliset.json')))['lavistykset']
known = lambda a, b: any(re.search(r['osa'], a) and re.search(r['lapi'], b) for r in RULES)
OUT = json.load(open(out)) if os.path.exists(out) else {}
skin = next(k for k, p in K.P.items() if p['n'] == 'Iho' and len(K.v(k)))
for i in ids:
    W = [H.even(p, q) for p, q in read(i) if len(p) > 2]; W = [[w[0], w[1]] for w in W if len(w[0]) > 5]; L = []; E = J.loose(W, J.holds(W))
    for l in spots:
        if l['idt'][0] != i or known(l['osa'], l['lapi']) or l['lajit'][0] == l['lajit'][1]: continue # the joints of a network are not obstacles
        for s in l['kohdat']: L.append((l['idt'][1], l['lapi'], np.array(s['kohta'], float), s['mm']))
    print('#', i, K.P[i]['n'], K.P[i]['e'], flush=True); A = []
    for z in OUT.get(i, []): # led by hand first
        c, mv, far = (np.array(z.split('>')[0].split(','), float), np.array(z.split('>')[1].split(':')[0].split(','), float), float(z.split(':')[1])); a = min(range(len(W)), key=lambda b: np.linalg.norm(W[b][0] - c, axis=1).min()); k = int(np.linalg.norm(W[a][0] - c, axis=1).argmin()); W[a][0] = W[a][0] + mv*ease(1 - np.abs(np.arange(len(W[a][0])) - k)*STEP/far)[:, None]*E[a]; A.append(z)
    for wall, nm, c, mm in L:
        a = min(range(len(W)), key=lambda b: (np.linalg.norm(W[b][0] - c, axis=1) - W[b][1]).min()); p, q = W[a]; k = int((np.linalg.norm(p - c, axis=1) - q).argmin())
        k = int(np.clip(k, 2, len(p) - 3)); t = unit((p[min(k + 4, len(p) - 1)] - p[max(k - 4, 0)])[None])[0]; u = unit(np.cross(t, [0, 0, 1.] if abs(t[2]) < .8 else [1., 0, 0])[None])[0]; v = np.cross(t, u)
        lo, hi = max(0, k - 70), min(len(p), k + 71); x, r = p[lo:hi], q[lo:hi]; near = []
        for j, P in K.P.items():
            if j == i or P['s'] in ('skin', 'fat', K.P[i]['s']) or P['n'] == 'Iho' or not len(K.v(j)): continue
            b = K.v(j)
            if (b.min(0) > x.max(0) + 8).any() or (b.max(0) < x.min(0) - 8).any() or face(j).t.query(x)[0].min() > 8: continue
            near.append((j, 2. if P['s'] in HARD or P['s'] in TUBES else 1., 0. if P['s'] in HARD or P['s'] in TUBES else .4))
        def cost(y):
            e = 0; w0 = 0; deep = {}
            for j, w, give in near:
                s = face(j).at(y)[0]; g = np.clip(r*.85 - s - give, 0, 3); z = w*(g**1.5).sum()*STEP
                if j == wall: w0 = float(np.clip(r*.85 - s, 0, 9).sum()*STEP); z += w0
                m = float((r - s).max()); deep[j] = m; e += z + 6*w*max(0, m - max(was.get(j, m), .2) - .2) # nothing may press deeper than it did
            d = -face(skin).at(y)[0] - r; return e + 3*np.clip(np.minimum(skin0, 2.5) - d, 0, 9).sum()*STEP, w0, deep
        skin0 = -face(skin).at(x)[0] - r; was = {}; base, wall0, was = cost(x); best = (base, None, wall0)
        for m in (1., 1.8, 2.8, 4., 5.5):
            for far in {max(9., 3*m), max(16., 5*m)}:
                f = ease(1 - np.abs(np.arange(lo, hi) - k)*STEP/far)[:, None]*E[a][lo:hi]
                for g in np.arange(16)*np.pi/8:
                    mv = m*(np.cos(g)*u + np.sin(g)*v); e, w0, _ = cost(x + mv*f); e += .35*m
                    if e < best[0]: best = (e, (mv, far), w0)
        e, b, w0 = best
        if b and e < .75*base and w0 < .5*wall0 + .1:
            mv, far = b; a_ = ','.join('%.1f' % z for z in p[k]) + '>' + ','.join('%.2f' % z for z in mv) + ':%.0f' % far; A.append(a_); W[a][0] = p + mv*ease(1 - np.abs(np.arange(len(p)) - k)*STEP/far)[:, None]*E[a]; print('  +', nm, a_, 'haitta %.1f -> %.1f, este %.1f -> %.1f' % (base, e, wall0, w0), flush=True)
        else: print('  -', nm, c.astype(int).tolist(), 'mm', mm, 'haitta %.1f -> %.1f, este %.1f -> %.1f' % (base, e, wall0, w0), flush=True)
    OUT = json.load(open(out)) if os.path.exists(out) else {}; OUT[i] = A; json.dump(OUT, open(out, 'w'), indent=1)
