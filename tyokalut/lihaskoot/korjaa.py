"""The last touches from what testit/kerros.mjs, puolet.mjs and imu.mjs found: python3 korjaa.py <work folder> <output of the test, --rivit 400> <its --luettelo> [the places before the first round]

At each place the surface of our muscle moves in by what was too much, on both sides of the body alike, and a vessel or nerve comes out of it a little.
A vessel or nerve that is too deep in a part that is not ours goes back towards where it was, with all the vessels and nerves next to it, so that they stay joined."""
import json, re, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
W = sys.argv[1]; M = {m['id']: m for m in json.load(open(W + '/osat.json'))}; X0, X = (np.fromfile(W + '/' + f).reshape(-1, 3) for f in ('x', 'x1')); T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(np.int64)
NAMES = {n for g in json.load(open(__file__.rsplit('/', 1)[0] + '/tavoite.json'))['ryhmat'].values() for n in g[0]}; TUBE = {'artery', 'vein', 'nervep', 'lymf'}; MIR = np.array([-1., 1., 1.]); cut = lambda m: slice(m['v0'], m['v0'] + m['v'])
ours = lambda m: m['s'] == 'muscle' and m['n'] in NAMES; tube = lambda m: m['s'] in TUBE and m['liikkuu'] and not m['n'].startswith(('Siittimen', 'Häpy', 'Kives')); twin = {a['id']: b for a in M.values() if ours(a) for b in M.values() if b['n'] == a['n'] and b['s'] == 'muscle' and b['e'] != a['e']}
TUBES = np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in M.values() if tube(m)]); ALL = TUBES; TUBES = TUBES[np.linalg.norm((X - X0)[TUBES], axis=1) > .05] # what has not moved stays
def normals(m):
    x = X[cut(m)]; t = T[m['f0']:m['f0'] + m['f']]; c = np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]]); c *= np.sign(np.einsum('ij,ij', x[t[:, 0]] - x.mean(0), c)); _, inv = np.unique(np.round(X0[cut(m)], 3), axis=0, return_inverse=True); inv = inv.reshape(-1); n = np.zeros((inv.max() + 1, 3)); [np.add.at(n, inv[t[:, i]], c) for i in range(3)]; n = n[inv]; return n/np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
def thick(m, p, side): # how thick the muscle is there: the nearest place that faces the other way
    x = X[cut(m)]; k = N(m)@side < -.3; return cKDTree(x[k]).query(p)[0] if k.any() else 99.
def face(m, p): x = X[cut(m)]; return N(m)[cKDTree(x).query(p)[1]]
KEEP = {}
def N(m):
    if m['id'] not in KEEP: KEEP[m['id']] = normals(m)
    return KEEP[m['id']]
push, pull = {}, [] # everything is gathered first: where several vessels lie side by side, the move is their mean and not their sum
def blend(x, L, wide):
    S, V, top = np.zeros(len(x)), np.zeros((len(x), 3)), np.zeros(len(x))
    for p, v in L: w = np.exp(-(np.linalg.norm(x - p, axis=1)/wide)**2); S += w; V += w[:, None]*v; top = np.maximum(top, w)
    return V/np.maximum(S, 1e-9)[:, None]*top[:, None]
seen = 0; done = set()
for line in open(sys.argv[2], encoding='utf8'):
    q = re.match(r'\s+(\w+)\|(\w+): osa toisen osan sisällä ([\d.]+) mm, (hyväksytty|raja) ([\d.]+).*kohdassa (-?\d+), (-?\d+), (-?\d+)', line)
    if not q or q[1] not in M or q[2] not in M: continue
    a, b = M[q[1]], M[q[2]]; more = float(q[3]) - float(q[5]) - (.15 if q[4] == 'hyväksytty' else 0) + .1; p = np.array([float(q[i]) for i in (6, 7, 8)]); own = [m for m in (a, b) if ours(m)]; pipe = [m for m in (a, b) if tube(m)]; key = (q[1], q[2])
    if key in done or more > 8: continue
    done.add(key); seen += 1
    if own:
        for m in own:
            mm = min(more/len(own)*1.2, 3.); side = face(m, p); push.setdefault(m['id'], (m, []))[1].append((p, -side*min(mm, .12*thick(m, p, side))))
            if m['id'] in twin: t = twin[m['id']]; q_ = face(t, p*MIR); push.setdefault(t['id'], (t, []))[1].append((p*MIR, -q_*min(mm, .12*thick(t, p*MIR, q_))))
        if pipe: pull.append((p, side*min(more, 3.)*.9))
    elif pipe: k = TUBES[cKDTree(X[TUBES]).query(p)[1]]; pull.append((p, (X0 - X)[k]*.6))
ends = [o for o in json.load(open(sys.argv[3])) if o['laji'] == 'irti' and not o.get('syy') and o['mm'] < 7.6] if len(sys.argv) > 3 else []; hung = 0; back = []
if ends: # an end that has come off the tissue round it goes back to it
    solid = [m for m in M.values() if m['s'] not in TUBE | {'skin', 'fat'}]; I = np.concatenate([T[m['f0']:m['f0'] + m['f']] + m['v0'] for m in solid]); C = lambda Y: (lambda A: np.concatenate([A.reshape(-1, 3), A.mean(1), (A[:, 0] + A[:, 1])/2, (A[:, 1] + A[:, 2])/2, (A[:, 2] + A[:, 0])/2]))(Y[I]); now, was, TT = cKDTree(C(X)), cKDTree(C(X0)), cKDTree(X[ALL])
    for o in ends:
        p = np.array(o['kohta'], float); r, i = TT.query(p); k = ALL[i]; d, j = now.query(p)
        if r > 4 or was.query(X0[k])[0] > 3 or d < 2.5: continue
        back.append((p, (now.data[j] - p)/d*(d - 2.2))); hung += 1
for m, L in push.values(): # only the face that is near: the far face of a thin muscle looks the other way
    x = X[cut(m)]; v = blend(x, L, 7.); v *= np.clip(-(N(m)*v).sum(1)/np.maximum(np.linalg.norm(v, axis=1), 1e-9)*2, 0, 1)[:, None]
    _, first, one = np.unique(np.round(X0[cut(m)], 3), axis=0, return_index=True, return_inverse=True); one = one.reshape(-1); e = one[T[m['f0']:m['f0'] + m['f']]]; e = np.concatenate([e[:, [0, 1]], e[:, [1, 2]], e[:, [2, 0]]]); A = coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(first),)*2).tocsr(); deg = np.maximum(A.sum(1).A1, 1)[:, None]; u = v[first]
    for _ in range(10): u = .4*u + .6*(A @ u)/deg # evenly, so that the surface stays clean
    X[cut(m)] = x + u[one]
if pull: X[TUBES] += blend(X[TUBES], pull, 20.)*.8 # in a gentle curve
if back: X[ALL] += blend(X[ALL], back, 14.)
text = open(sys.argv[2], encoding='utf8').read()
for q in re.finditer(r'(\w+)\|(\w+): puolten poikkipinnan ero.*?kohdassa z (\d+) mm poikkipinta (\d+) ja (\d+)', text): # the two sides alike: at that height the smaller grows and the larger shrinks
    a, b = sorted((M[q[1]], M[q[2]]), key=lambda m: m['e']); z, more = float(q[3]), float(q[4]) - float(q[5])
    if not ours(a): continue
    for m, sign in ((a, -1), (b, 1)): x = X[cut(m)]; t = T[m['f0']:m['f0'] + m['f']]; A = x[t]; near = np.abs(A.mean(1)[:, 2] - z) < 5; ring = np.linalg.norm(np.cross(A[near, 1] - A[near, 0], A[near, 2] - A[near, 0]), axis=1).sum()/20; X[cut(m)] = x + normals(m)*(np.clip(sign*more/2/max(ring, 1), -.7, .7)*np.exp(-((x[:, 2] - z)/14)**2))[:, None]
for q in re.finditer(r'imusolmukkeet ?(\w*), solmuke kohdassa (-?\d+), (-?\d+), (-?\d+): osan (.+?) sisällä', text): # a lymph node goes out of the part it lies in, as a whole
    p = np.array([float(q[i]) for i in (2, 3, 4)]); L = [m for m in M.values() if m['s'] == 'lymf']; m = min(L, key=lambda m: cKDTree(X[cut(m)]).query(p)[0]); H_ = [h for h in M.values() if h['n'] == q[5] and h['s'] in TUBE | {'muscle'}] or [h for h in M.values() if h['n'] == q[5]]; h = min(H_, key=lambda h: cKDTree(X[cut(h)]).query(p)[0])
    _, one = np.unique(np.round(X0[cut(m)], 3), axis=0, return_inverse=True); one = one.reshape(-1); e = T[m['f0']:m['f0'] + m['f']]; n, l = connected_components(coo_matrix((np.ones(2*len(e)), (one[np.r_[e[:, 0], e[:, 1]]], one[np.r_[e[:, 1], e[:, 2]]])), (one.max() + 1,)*2), False); l = l[one]
    c = np.array([X[cut(m)][l == i].mean(0) for i in range(n)]); i = np.argmin(np.linalg.norm(c - p, axis=1)); way = normals(h)[cKDTree(X[cut(h)]).query(c[i])[1]]; k = m['v0'] + np.where(l == i)[0]; X[k] += way*.8
ramp = lambda q: np.clip(q, 0, 1)**2*(3 - 2*np.clip(q, 0, 1))
if len(sys.argv) > 4: # all rounds together: a muscle at most 3 mm, a vessel or nerve 5 mm, and none in the fold of the groin, where the skin folds over itself
    S = np.fromfile(sys.argv[4]).reshape(-1, 3); D = X - S; most = np.full(len(X), 3.); most[ALL] = 5*ramp(np.maximum.reduce([(np.abs(X0[ALL, 0]) - 36)/16, (680 - X0[ALL, 2])/20, (X0[ALL, 2] - 800)/20, (X0[ALL, 1] + 105)/15])); far = np.linalg.norm(D, axis=1); X = S + D*np.minimum(1, most/np.maximum(far, 1e-9))[:, None]
X.tofile(W + '/x1'); print('korjattuja kohtia', seen, 'päitä', hung)
