"""Moves the muscles of the thigh to the places and shapes they have in measured people: python3 paikat.py <work folder> <vertailu-mies.npz> [<another body> ...]

Every body is turned and scaled to the thigh bone of the model (axis of the shaft, back of the condyles, length). At each height its muscles are
stretched to the outline of the model's own thigh, so that only the arrangement counts, not how big the person is. The mean of the bodies says how
likely each muscle is at each place: where they agree it pulls hard, where they differ it hardly pulls at all. One smooth field then takes the model there.
Bones and other parts that stay do not move, and nothing moves through the skin. Writes <work folder>/x_paikat, from which siirto.py goes on."""
import json, multiprocessing as mp, os, sys, time
import numpy as np
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, label, map_coordinates
from scipy.interpolate import PchipInterpolator
W, *BODIES = sys.argv[1:]; sys.argv = [sys.argv[0], W]
from siirto import fill # noqa: the same way to fill a closed surface
H = 3.; LOW, HIGH = .04, .92; N_ANGLE = 120; t0 = time.time() # mm of a cell, the part of the thigh bone that is compared
NAMES = ['Kaksipäinen reisilihas, pitkä pää', 'Kaksipäinen reisilihas, lyhyt pää', 'Puolijänteinen lihas', 'Puolikalvoinen lihas', 'Suora reisilihas', 'Ulompi reisilihas', 'Keskimmäinen reisilihas', 'Sisempi reisilihas', 'Räätälinlihas', 'Hoikkalihas', 'Iso lähentäjälihas', 'Pitkä lähentäjälihas', 'Lyhyt lähentäjälihas', 'Harjannelihas', 'Iso pakaralihas', 'Leveän peitinkalvon jännittäjä']
STAY = ['Ulompi peittäjälihas', 'Sisempi peittäjälihas', 'Ylempi kaksoislihas', 'Alempi kaksoislihas', 'Päärynälihas', 'Nelikulmainen reisilihas', 'Iso lannelihas', 'Suoliluulihas'] # short ones close to the hip bone: the others are cut to leave them room
ALIAS = {'Pienin lähentäjälihas': 'Iso lähentäjälihas'}
def load(w):
    if w.endswith('.npz'): q = np.load(w); return json.loads(str(q['osat'])), q['t'].astype(np.int64), q['x']/10.
    return json.load(open(w + '/osat.json')), np.fromfile(w + '/t', '<u4').reshape(-1, 3).astype(np.int64), np.fromfile(w + '/x').reshape(-1, 3)
jac = lambda u: np.linalg.det(np.eye(3) + np.stack([np.stack(np.gradient(u[..., a], H), -1) for a in range(3)], -2)) # how much the volume changes
cut = lambda m: slice(m['v0'], m['v0'] + m['v'])
def femur(M, X, e): return X[cut(next(m for m in M if m['s'] == 'bone' and m['n'].startswith('Reisiluu') and m['e'] == e))]*np.array([1. if e == 'L' else -1., 1, 1])
def frame(p): # origin in the middle of the shaft, sideways, forwards or back, up; and the length
    z = p[:, 2]; lo, L = z.min(), np.ptp(z); sec = lambda a: p[abs(z - lo - a*L) < .02*L].mean(0); u = sec(.7) - sec(.3); u /= np.linalg.norm(u); d = p[z < lo + .08*L]; m = np.median(d[:, 0]); A, B = d[d[:, 0] > m], d[d[:, 0] <= m]
    v = A[A[:, 1].argmax()] - B[B[:, 1].argmax()]; v -= u*(v @ u); v /= np.linalg.norm(v); return sec(.5), np.stack([v, np.cross(u, v), u]), L
class Grid:
    def __init__(s, p): s.lo = np.array([p[:, 0].min() - 100, p[:, 1].min() - 120, p[:, 2].min() - 15]); s.n = np.array([int(280/H), int(260/H), int((np.ptp(p[:, 2]) + 30)/H)]); s.c = np.stack(np.meshgrid(*[np.arange(q) for q in s.n], indexing='ij'), -1)*H + H/2 + s.lo
def volume(M, T, X, e, g): # smooth-ready share of each muscle in each cell (last: bone)
    o = np.zeros((len(NAMES) + 1, *g.n), np.float32)
    for m in M:
        k = NAMES.index(ALIAS.get(m['n'], m['n'])) if m['s'] == 'muscle' and ALIAS.get(m['n'], m['n']) in NAMES else len(NAMES) if m['s'] == 'bone' and m['n'].startswith('Reisiluu') else -1
        if k < 0 or m['e'] != e: continue
        t = T[m['f0']:m['f0'] + m['f']]; f = np.zeros(tuple(g.n*2), np.float32); fill(X[cut(m)], t, g.lo, H/2, *(g.n*2), f, 1); o[k] += np.minimum(f, 1).reshape(g.n[0], 2, g.n[1], 2, g.n[2], 2).mean((1, 3, 5))
    return np.minimum(o, 1)
def outline(V, g): # for each height and angle round the bone: middle, radius of the bone and of the muscles
    bone = V[-1] > .5; all_ = V.max(0) > .5; nz = g.n[2]; C = np.full((nz, 2), np.nan); r = np.zeros((nz, N_ANGLE, 2)); q = np.arange(0, 170, 1.); a = np.arange(N_ANGLE)/N_ANGLE*2*np.pi
    for k in range(nz):
        i = np.argwhere(bone[:, :, k])
        if len(i) < 8: continue
        C[k] = i.mean(0); x = C[k, 0] + np.cos(a)[:, None]*q/H; y = C[k, 1] + np.sin(a)[:, None]*q/H
        for d, f in enumerate((bone, all_)): s = map_coordinates(f[:, :, k].astype(np.float32), [x, y], order=1) > .5; r[k, :, d] = np.where(s.any(1), q[s.shape[1] - 1 - s[:, ::-1].argmax(1)], 0)
    r[..., 1] = np.maximum(r[..., 1], r[..., 0] + 3); return C, gaussian_filter(r, (1.5, 2.5, 0), mode=('nearest', 'wrap', 'nearest'))
def fit(V, o, O, g): # a body stretched so that its outline is that of the model
    out = np.zeros_like(V); I, J = np.meshgrid(np.arange(g.n[0]), np.arange(g.n[1]), indexing='ij'); (C, r), (D, s) = o, O
    for k in range(g.n[2]):
        if np.isnan(C[k, 0]) or np.isnan(D[k, 0]): continue
        dx, dy = (I - D[k, 0])*H, (J - D[k, 1])*H; R = np.hypot(dx, dy); a = np.arctan2(dy, dx)/(2*np.pi)*N_ANGLE % N_ANGLE; at = lambda q: map_coordinates(np.r_[q[k], q[k][:1]], [a], order=1, mode='nearest')
        b0, b1, m0, m1 = at(r[..., 0]), at(r[..., 1]), at(s[..., 0]), at(s[..., 1]); q = np.where(R < m0, R*b0/np.maximum(m0, 1), b0 + (R - m0)*(b1 - b0)/np.maximum(m1 - m0, 1)); f = q/np.maximum(R, 1e-6)
        for c in range(len(V)): out[c, :, :, k] = map_coordinates(V[c, :, :, k], [C[k, 0] + dx*f/H, C[k, 1] + dy*f/H], order=1)
    return out
def shared(outs, own, skin, g): # the outline that people have, as large as that of the model at each height, and always under the skin
    C, r = own; w = np.mean([o[1][..., 1] - o[1][..., 0] for o in outs], 0); area = lambda R: (R**2).mean(1); a = np.arange(N_ANGLE)/N_ANGLE*2*np.pi; q = np.arange(0, 170, 1.); roof = np.full(r.shape[:2], 170.)
    for k in range(g.n[2]):
        if np.isnan(C[k, 0]): continue
        s = map_coordinates(skin[:, :, k], [C[k, 0] + np.cos(a)[:, None]*q/H, C[k, 1] + np.sin(a)[:, None]*q/H], order=1) < .5; s[:, -1] = True; roof[k] = q[s.argmax(1)] - 4
    want = area(r[..., 1]); f = np.ones(g.n[2])
    for _ in range(12): R = np.maximum(np.minimum(r[..., 0] + w*f[:, None], roof), r[..., 0] + 2); f *= np.clip((want/np.maximum(area(R), 1))**.6, .8, 1.25); f = np.clip(f, .5, 2)
    f = gaussian_filter(f, 2); R = np.maximum(np.minimum(r[..., 0] + w*f[:, None], roof), r[..., 0] + 2); return C, np.stack([r[..., 0], gaussian_filter(R, (1.5, 1.5), mode=('nearest', 'wrap'))], -1)
def level(far, Q): # the mean shape of each muscle, at each height as large as the muscle is in people on average
    out = far.copy(); area = np.mean([(q > .5).sum((1, 2)) for q in Q], 0); area = gaussian_filter(area.astype(float), (0, 1.5))
    for c in range(len(far)):
        off = np.zeros(far.shape[3])
        for k in range(far.shape[3]):
            n = int(round(area[c, k]))
            if n >= 1: off[k] = -np.partition(far[c, :, :, k].ravel(), -n)[-n]
        ok = area[c] >= 1; k = np.arange(len(off))
        if ok.any(): out[c] += gaussian_filter(np.interp(k, k[ok], off[ok]), 1.5) + H/2
    return out, area*H*H
def slices(q, g): # at each height the middle and the spread of a muscle: x, y, xx, xy, yy
    I, J = np.meshgrid(np.arange(g.n[0]) + .5, np.arange(g.n[1]) + .5, indexing='ij'); xy = np.stack([I, J], -1)*H + g.lo[:2]; out = np.full((g.n[2], 5), np.nan)
    for k in range(g.n[2]):
        b = q[:, :, k]
        if b.sum()*H*H < 30: continue
        y = xy[b > 0]; v = b[b > 0]; c = (y*v[:, None]).sum(0)/v.sum(); d = y - c; S = (d*v[:, None]).T @ d/v.sum() + np.eye(2)*.8; out[k] = *c, S[0, 0], S[0, 1], S[1, 1]
    return out
FLESHY = ('Harjannelihas', 'Lyhyt lähentäjälihas') # these reach the bone as flesh, and lower in the model than in the people: no waist where the people's muscle runs out
KNEE = 0. # height of the knee joint: below it the tendons stay where they are
def lay(x, t, D, g, use, least=0): # first as a whole: at each height the middle, the width and the slant of the muscle become those it has in people; its ends stay, and the change grows evenly from them
    f = np.zeros(tuple(g.n), np.float32); fill(x, t, g.lo, H, *g.n, f, 1); A, B = slices(np.minimum(f, 1), g), slices((D > 0).astype(np.float32), g); kk = np.arange(g.n[2]); lo, hi = [(q - g.lo[2])/H - .5 for q in (x[:, 2].min(), x[:, 2].max())]; lo = max(lo, (KNEE - g.lo[2])/H - .5)
    ok = ~np.isnan(A[:, 0]) & ~np.isnan(B[:, 0]) & (use > .5); END = 24/H; ok &= (kk > lo + END) & (kk < hi - END) & ((D > 0).sum((0, 1)) > least*f.sum((0, 1)))
    if ok.sum() < 4: return x
    root = lambda S: (lambda v, e: (e*np.sqrt(np.maximum(v, .05))) @ e.T)(*np.linalg.eigh(S)); mat = lambda q: np.array([[q[2], q[3]], [q[3], q[4]]]); C = np.zeros((len(kk), 6))
    for k in kk[ok]: r = root(mat(A[k])); i = np.linalg.inv(r); C[k] = np.r_[B[k, :2] - A[k, :2], (i @ root(r @ mat(B[k]) @ r) @ i - np.eye(2)).ravel()]
    fine = np.arange(np.floor(lo) - 1, np.ceil(hi) + 2); a, b = kk[ok][0], kk[ok][-1]; fade = np.clip(np.minimum((fine - lo)/max(a - lo, 1), (hi - fine)/max(hi - b, 1)), 0, 1)[:, None]; V = np.stack([np.interp(fine, kk[ok], C[ok, i]) for i in range(6)], 1)*fade**2*(3 - 2*fade); soft_ = gaussian_filter(V, (3, 0), mode='nearest'); near = np.clip(np.minimum(fine - lo, hi - fine)/6, 0, 1)[:, None]; V = soft_*near + V*(1 - near)
    z = np.clip((x[:, 2] - g.lo[2])/H - .5, lo, hi); mid = np.stack([np.interp(z, kk[~np.isnan(A[:, 0])], gaussian_filter(A[~np.isnan(A[:, 0]), i], 1.5)) for i in (0, 1)], 1); v = np.stack([np.interp(z, fine, V[:, i]) for i in range(6)], 1); y = x.copy(); y[:, :2] += v[:, :2] + np.einsum('nij,nj->ni', v[:, 2:].reshape(-1, 2, 2), x[:, :2] - mid); return y
ROUND_BONE = ('Keskimmäinen reisilihas',)
def lay_round(x, t, D, OUT, g, use): # the same for the muscles that lie round the thigh bone: the angle, how far round they go and how thick they are, so that no part of them goes through the bone
    C, r = OUT; ok_ = ~np.isnan(C[:, 0]); kk = np.arange(g.n[2]); C = np.stack([np.interp(kk, kk[ok_], C[ok_, i]) for i in (0, 1)], 1); C = (gaussian_filter(C, (2, 0)) + .5)*H + g.lo[:2]; rb = r[..., 0].copy(); rb[~ok_] = rb[ok_].mean(0)
    f = np.zeros(tuple(g.n), np.float32); fill(x, t, g.lo, H, *g.n, f, 1); I, J = np.meshgrid(np.arange(g.n[0]) + .5, np.arange(g.n[1]) + .5, indexing='ij'); xy = np.stack([I, J], -1)*H + g.lo[:2]; turn = lambda q: (q + np.pi) % (2*np.pi) - np.pi
    bone = lambda k, a: map_coordinates(np.concatenate([rb, rb[:, :1]], 1), [np.broadcast_to(k, a.shape), (a/(2*np.pi)*N_ANGLE) % N_ANGLE], order=1, mode='nearest')
    def read(q):
        o = np.full((g.n[2], 3), np.nan); m = None
        for k in kk:
            b = q[:, :, k] > 0
            if b.sum()*H*H < 40: continue
            d = xy[b] - C[k]; a = np.arctan2(d[:, 1], d[:, 0]); w = 1/np.maximum(np.hypot(*d.T), 5); c = np.angle((w*np.exp(1j*a)).sum()); e = turn(a - c); c2 = (w*e).sum()/w.sum(); o[k] = c + c2, np.sqrt((w*(e - c2)**2).sum()/w.sum()) + .05, np.maximum(np.hypot(*d.T) - bone(k, a), .5).mean() + 1
        return o
    A, B = read(np.minimum(f, 1)), read((D > 0).astype(np.float32)); lo, hi = [(q - g.lo[2])/H - .5 for q in (x[:, 2].min(), x[:, 2].max())]; ok = ~np.isnan(A[:, 0]) & ~np.isnan(B[:, 0]) & (use > .5) & (kk > lo + .16*(hi - lo)) & (kk < hi - 24/H)
    if ok.sum() < 4: return x
    V = np.stack([turn(B[ok, 0] - A[ok, 0]), np.log(B[ok, 1]/A[ok, 1]), np.log(B[ok, 2]/A[ok, 2])], 1); V = gaussian_filter(V, (2, 0), mode='nearest'); at = np.r_[lo, kk[ok], hi]; V = np.concatenate([np.zeros((1, 3)), np.clip(V, (-1.2, -.7, -.9), (1.2, .7, .9)), np.zeros((1, 3))])
    z = np.clip((x[:, 2] - g.lo[2])/H - .5, lo, hi); v = PchipInterpolator(at, V)(z); c = np.stack([np.interp(z, kk, C[:, i]) for i in (0, 1)], 1); d = x[:, :2] - c; a = np.arctan2(d[:, 1], d[:, 0]); have = ~np.isnan(A[:, 0]); un = np.unwrap(A[have, 0]); mid = np.interp(z, kk[have], un); a2 = mid + v[:, 0] + turn(a - mid)*np.exp(v[:, 1]); R = np.hypot(*d.T); rr = bone(z, a2) + np.maximum(R - bone(z, a), 0)*np.exp(v[:, 2]) + np.minimum(R - bone(z, a), 0); y = x.copy(); y[:, :2] = c + np.stack([np.cos(a2), np.sin(a2)], 1)*rr[:, None]; return y
def wrap(X, T, M, P, area, OUT, g, hold, use, e): # every muscle is laid on the surface it has in people: P = signed distance, mm, inside +, of each muscle, already without overlaps
    from scipy import sparse; from scipy.sparse.linalg import splu
    G = [np.stack(np.gradient(gaussian_filter(q, .8), H), -1) for q in P]
    for m in M:
        c = NAMES.index(m['n']) if m['s'] == 'muscle' and m['e'] == e and m['liikkuu'] and m['n'] in NAMES else -1
        if c < 0 or P[c].max() < 1: continue
        x, inv = np.unique(np.round(X[cut(m)], 4), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[T[m['f0']:m['f0'] + m['f']]]; n = len(x); key = lambda y: ((y - g.lo)/H - .5).T
        big = gaussian_filter(np.clip((area[c] - 60)/90, 0, 1), 2); k = np.clip((x[:, 2] - g.lo[2])/H - .5, 0, g.n[2] - 1)
        if m['n'] in FLESHY: f = np.zeros(tuple(g.n), np.float32); fill(x, t, g.lo, H, *g.n, f, 1); big = big*gaussian_filter(np.clip(((P[c] > 0).sum((0, 1))/np.maximum(f.sum((0, 1)), 1) - .4)/.3, 0, 1), 3)
        w = (map_coordinates(hold, key(x), order=1, mode='nearest')*np.interp(k, np.arange(g.n[2]), big))[:, None] # a thin tendon has no shape to follow
        i, j = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]).T; E = sparse.coo_matrix((np.ones(2*len(i)), (np.r_[i, j], np.r_[j, i])), (n, n)).tocsr(); E.data[:] = 1; start = x; x = lay_round(x, t, P[c], OUT, g, use) if m['n'] in ROUND_BONE else lay(x, t, P[c], g, use, .5 if m['n'] in FLESHY else .35); Lap = sparse.diags(np.asarray(E.sum(1)).ravel()) - E; edge = np.median(np.linalg.norm(x[i] - x[j], axis=1)); w0 = w
        def press(x, plan): # evened out over this many millimetres of the surface
            for mm, turns in plan:
                S = splu((sparse.eye(n) + (mm/edge)**2/2*Lap).tocsc())
                for _ in range(turns):
                    d = map_coordinates(P[c], key(x), order=1, mode='nearest'); q = np.stack([map_coordinates(G[c][..., a], key(x), order=1, mode='nearest') for a in range(3)], 1); q /= np.maximum(np.linalg.norm(q, axis=1), .3)[:, None]; x = x + S.solve(-np.clip(d, -6, 6)[:, None]*q*w)*w0*.8
            return x
        x = press(x, ((20, 25), (10, 25), (5, 20), (3, 10)))
        if m['n'] in ROUND_BONE: # its thin edges fold easily: the whole move is evened out
            S = splu((sparse.eye(n) + (9/edge)**2/2*Lap).tocsc()); x = press(start + S.solve(S.solve(x - start)), ((14, 20), (8, 8)))
        if m['n'] in FLESHY: S = splu((sparse.eye(n) + (14/edge)**2/2*Lap).tocsc()); move = x - start; even = S.solve(move); r = np.linalg.norm(move - even, axis=1)[:, None]; x = start + even + (move - even)*np.minimum(1, 2/np.maximum(r, 1e-9)) # no single point runs away from those round it
        d = map_coordinates(P[c], key(x), order=1, mode='nearest')[w[:, 0] > .8]; X[cut(m)] = x[inv]
        if e == 'R' and len(d): print('  %-36s pinnasta %.1f mm, 95 %% %.1f' % (m['n'], abs(d).mean(), np.percentile(abs(d), 95)), flush=True)
    return X
def follow(Z, now, M, g, soft, e): # vessels, nerves and the other muscles go along with the surfaces round them
    laid = np.concatenate([np.arange(m['v0'], m['v0'] + m['v']) for m in M if m['s'] == 'muscle' and m['e'] == e and m['n'] in NAMES + STAY and m['liikkuu']]); q = ((now[laid] - g.lo)/H).astype(int); k = ((q >= 0) & (q < g.n)).all(1); laid, q = laid[k], q[k]; i = np.ravel_multi_index(q.T, tuple(g.n)); size = int(np.prod(g.n)); dn = (Z - now)[laid]
    n = np.minimum(np.bincount(i, minlength=size), 1).reshape(g.n).astype(float); hits = np.maximum(np.bincount(i, minlength=size), 1); S = 3.; den = gaussian_filter(n, S) + .015; f = [gaussian_filter((np.bincount(i, dn[:, a], size)/hits).reshape(g.n), S)/den for a in range(3)]
    for m in M:
        if not m['liikkuu'] or m['e'] not in (e, '') or m['s'] == 'skin' or (m['s'] == 'muscle' and m['n'] in NAMES + STAY): continue
        x = now[cut(m)]; key = ((x - g.lo)/H - .5).T; w = map_coordinates(soft, key, order=1, mode='constant'); Z[cut(m)] = x + np.stack([map_coordinates(a, key, order=1, mode='constant') for a in f], 1)*w[:, None]
    return Z
PELVIC = {'Kaksipäinen reisilihas, pitkä pää': .80, 'Puolijänteinen lihas': .80, 'Puolikalvoinen lihas': .80, 'Suora reisilihas': .94, 'Räätälinlihas': .96, 'Hoikkalihas': .78, 'Iso lähentäjälihas': .81, 'Pitkä lähentäjälihas': .83, 'Lyhyt lähentäjälihas': .85, 'Harjannelihas': .92}
def origins(Y, M2, T2, f, MID, g, low, L): # a person's pelvis is tilted in another way over the thigh bone: the muscles that come from it lean, from the middle of the thigh up, so that they meet the origins of the model
    V = volume(M2, T2, Y, f, g); Y = Y.copy(); shift = {}
    for n, top in PELVIC.items():
        k = int((low + top*L - g.lo[2])/H); a, b = MID[n], slices(V[NAMES.index(n)], g); c = [q for q in range(k - 4, k + 5) if q < g.n[2] and not np.isnan(a[q, 0]) and not np.isnan(b[q, 0])]
        if c: shift[n] = np.mean([a[q, :2] - b[q, :2] for q in c], 0)
    ham = [shift[n] for n in list(PELVIC)[:2] if n in shift]; [shift.__setitem__(n, np.mean(ham, 0)) for n in list(PELVIC)[:3] if ham]
    for m in M2:
        n = ALIAS.get(m['n'], m['n'])
        if m['s'] == 'muscle' and m['e'] == f and n in shift: y = Y[cut(m)]; q = np.clip(((y[:, 2] - low)/L - .48)/(PELVIC[n] - .48), 0, 1); y[:, :2] += shift[n]*(q*q*(3 - 2*q))[:, None]; Y[cut(m)] = y
    if f == 'L': print('  lähtökohtien siirto, mm:', {n[:12]: v.round().astype(int).tolist() for n, v in shift.items()}, flush=True)
    return Y
def side(e, A, B, both=None): # first the shape wanted on each side, then, with the mean of the two sides, the muscles
    M, T, X = A; mir = np.array([1. if e == 'L' else -1., 1, 1]); X = X*mir; p = femur(M, A[2], e); g = Grid(femur(M, A[2], 'L')); o, R, L = frame(p); V = volume(M, T, X, e, g); OUT = outline(V, g); global KNEE; KNEE = p[:, 2].min() + 5; Q = []; MID = {n: slices(V[i], g) for i, n in enumerate(NAMES)}
    for M2, T2, X2 in B if both is None else []:
        for f in 'LR':
            if not any(m['s'] == 'muscle' and m['e'] == f and m['n'] == NAMES[0] for m in M2): continue
            Y = X2*np.array([1. if f == 'L' else -1., 1, 1]); o2, R2, L2 = frame(femur(M2, X2, f)); Y = (Y - o2) @ R2.T*(L/L2) @ R + o; Y = origins(Y, M2, T2, f, MID, g, p[:, 2].min(), L); U = volume(M2, T2, Y, f, g); Q.append((U, outline(U, g)))
    print(e, 'vertailuja' if both is None else 'yhdessä', len(Q), '%.0f s' % (time.time() - t0), flush=True); skin = next(m for m in M if m['id'] == 'FMA7163'); f = np.zeros(tuple(g.n), np.float32); fill(X[cut(skin)], T[skin['f0']:skin['f0'] + skin['f']], g.lo, H, *g.n, f, 1)
    if both is None: OUT = shared([q[1] for q in Q], OUT, (f > 0).astype(np.float32), g); Q = [fit(U, o_, OUT, g)[:-1] for U, o_ in Q]; P = np.mean(Q, 0)
    fr = (g.c[..., 2] - p[:, 2].min())/L; ramp = lambda q: np.clip(q, 0, 1)**2*(3 - 2*np.clip(q, 0, 1)); band = ramp((fr - LOW)/.12)*ramp((HIGH - fr)/.12); fixed = V[-1] > .3
    for m in M: # what stays, stays
        if m['liikkuu'] or m['s'] == 'skin' or m['e'] not in (e, ''): continue
        t = T[m['f0']:m['f0'] + m['f']]; x = X[cut(m)]; x = np.concatenate([x, x[t].mean(1)]); i = np.floor((x - g.lo)/H).astype(int); i = i[((i >= 0) & (i < g.n)).all(1)]; fixed[tuple(i.T)] = True
    deep = (edt(f > 0) - edt(f <= 0))*H; n = np.stack(np.gradient(gaussian_filter(deep, 1.5)), -1); n /= np.maximum(np.linalg.norm(n, axis=-1), 1e-6)[..., None]
    mv = np.zeros(len(X), bool)
    for m in M: mv[cut(m)] = m['liikkuu'] and m['e'] in (e, '')
    mv &= X[:, 0] > 0
    if both is None:
        far = np.stack([np.mean([edt(q[c] > .5) - edt(q[c] <= .5) if (q[c] > .5).any() else np.full(tuple(g.n), -99.) for q in Q], 0) for c in range(len(NAMES))]).astype(np.float32)*H; far, area = level(far, Q); two = np.partition(far, -2, axis=0); D = np.stack([np.minimum(q, (q - np.where(q >= two[-1], two[-2], two[-1]))/2) for q in far]); return D, area
    D, area = both; D = np.minimum(D, (deep - 3)[None]); f = np.zeros(tuple(g.n), np.float32); [fill(X[cut(m)], T[m['f0']:m['f0'] + m['f']], g.lo, H, *g.n, f, 1) for m in M if m['e'] in (e, '') and (m['s'] == 'bone' or m['n'] in STAY or m['n'] == 'Lonkan nivelkapseli')]; bone = (edt(f <= 0)*H - 1)[None]; D = np.minimum(D, bone)
    for c in range(len(D)): # one piece each
        lab, n_ = label(D[c] > 0)
        if n_ > 1: big = np.bincount(lab.ravel())[1:].argmax() + 1; D[c][(lab > 0) & (lab != big)] = -1
    Z = X.copy(); soft = np.clip((g.c[..., 0] - 1)/4, 0, 1)*band; now = Z.copy(); Z = wrap(Z, T, M, D, area, OUT, g, soft, ((fr > .16) & (fr < .86))[0, 0], e); Z = follow(Z, now, M, g, soft*np.clip((deep - 2)/8, 0, 1), e); y = Z[mv]; print(e, 'pinnat paikallaan %.0f s' % (time.time() - t0), flush=True)
    return mv, y*mir
def job(q): return side(q[0], *ALL, q[1])
if __name__ == '__main__':
    ALL = load(W), [load(b) for b in BODIES]; OUT = ALL[0][2].copy()
    with mp.get_context('fork').Pool(2) as pool:
        a, b = pool.map(job, [('L', None), ('R', None)]); both = (a[0] + b[0])/2, (a[1] + b[1])/2
        for mv, y in pool.imap(job, [('L', both), ('R', both)]): OUT[mv] = y
    OUT.tofile(W + '/x_paikat'); print('valmis, suurin siirto %.1f mm' % np.linalg.norm(OUT - ALL[0][2], axis=1).max(), '%.0f s' % (time.time() - t0))
