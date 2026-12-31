"""Brings the muscles of one region to their goal sizes (tavoite.json): python3 siirto.py <work folder>

The soft tissue is one elastic body on a grid. Each muscle gets a growth rate, and an elastic equation gives the smooth
movement that carries it out, in small steps. Everything soft moves in the same continuous field, so parts do not pass
through each other and vessels stay joined. Bones, cartilages, ligaments, capsules, organs and the skin stay in place.
Both sides are solved on their own, because they are not exact mirror images."""
import json, multiprocessing as mp, os, sys, time
import numba as nb, numpy as np
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, map_coordinates
from scipy.special import ndtr
W = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); GOAL = json.load(open(os.path.join(HERE, 'tavoite.json' if os.environ.get('ALUE', 'reisi') == 'reisi' else 'tavoite-%s.json' % os.environ['ALUE'])))
M = json.load(open(W + '/osat.json')); AGAIN = len(sys.argv) > 2; XALL = np.fromfile(W + '/' + (sys.argv[2] if AGAIN else 'x_paikat' if os.path.exists(W + '/x_paikat') and not sys.argv[0].endswith('paikat.py') else 'x')).reshape(-1, 3); # a second time from the result of vaisto.py, which makes the muscles smaller where they give way
T = np.fromfile(W + '/t', '<u4').reshape(-1, 3).astype(np.int64)
H, S, STEPS, ROUNDS = 4., 2, 8, int(os.environ.get('KIERROKSIA', 5)) # mm of a cell, fine cells along it, steps, rounds that correct the aim
FAT, MUF, MUM = .03, .4, .5 # stiffness of fat against a change of volume (muscle 1), smoothness of the field in fat and in muscle
O = np.array([-H, 0, GOAL['z'][0]], float); ALONG = GOAL.get('jakauma', {}); FEMUR = [f(XALL[m['v0']:m['v0'] + m['v'], 2]) for m in M if m['s'] == 'bone' and m['n'].startswith('Reisiluu') and m['e'] == 'L' for f in (np.min, np.max)]; PLUMP = GOAL.get('leveys_paksuus', {}); FIRM = GOAL.get('paksunnos', 1.); ROUND = GOAL.get('pyoristys', {}); BEND = GOAL.get('pyoristyksen_sade', 6)
skin = next(m for m in M if m['id'] == 'FMA7163')
XS = XALL[skin['v0']:skin['v0'] + skin['v']]; near = (XS[:, 2] > GOAL['z'][0]) & (XS[:, 2] < GOAL['z'][1]) & (abs(XS[:, 0]) < 215); O[1] = XS[near, 1].min() - 2*H
N = np.array([int(220/H), int((XS[near, 1].max() - O[1])/H) + 3, int((GOAL['z'][1] - GOAL['z'][0])/H)]); NN = N + 1; NP = int(np.prod(NN)); FINE = N*S; h = H/S

@nb.njit(cache=True)
def fill(A, t, O, h, n0, n1, n2, mark, wt): # adds wt to the fine cells whose centre is inside a closed surface (winding along z)
    lo = [max(0, int((A[:, c].min() - O[c])/h) - 1) for c in range(3)]; hi = [min(q - 1, int((A[:, c].max() - O[c])/h) + 1) for c, q in enumerate((n0, n1, n2))]
    if hi[0] < lo[0] or hi[1] < lo[1] or hi[2] < lo[2]: return
    w = np.zeros((hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 2), np.int16)
    for q in range(len(t)):
        a = A[t[q, 0]]; b = A[t[q, 1]]; c = A[t[q, 2]]; d = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
        if abs(d) < 1e-9: continue
        i0 = int(np.ceil((min(a[0], b[0], c[0]) - O[0])/h - .50013)); i1 = int(np.floor((max(a[0], b[0], c[0]) - O[0])/h - .50013))
        j0 = int(np.ceil((min(a[1], b[1], c[1]) - O[1])/h - .50017)); j1 = int(np.floor((max(a[1], b[1], c[1]) - O[1])/h - .50017))
        for i in range(max(i0, lo[0]), min(i1, hi[0]) + 1):
            px = O[0] + (i + .50013)*h
            for j in range(max(j0, lo[1]), min(j1, hi[1]) + 1):
                py = O[1] + (j + .50017)*h; u = ((px-a[0])*(c[1]-a[1]) - (py-a[1])*(c[0]-a[0]))/d; v = ((b[0]-a[0])*(py-a[1]) - (b[1]-a[1])*(px-a[0]))/d
                if u < 0 or v < 0 or u + v > 1: continue
                k = int(np.ceil((a[2] + u*(b[2]-a[2]) + v*(c[2]-a[2]) - O[2])/h - .5)); w[i - lo[0], j - lo[1], min(max(k - lo[2], 0), hi[2] - lo[2] + 1)] += 1 if d > 0 else -1
    for i in range(w.shape[0]):
        for j in range(w.shape[1]):
            s = 0
            for k in range(w.shape[2] - 1):
                s += w[i, j, k]
                if s != 0: mark[lo[0] + i, lo[1] + j, lo[2] + k] += wt

I, J, K = np.meshgrid(*[np.arange(q) for q in N], indexing='ij'); CS = np.array([(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)])
CORNER = np.stack([(((I + a)*NN[1] + J + b)*NN[2] + K + c).ravel() for a, b, c in CS], 1)
G = np.stack(np.meshgrid(*[np.arange(q) for q in NN], indexing='ij'), -1).reshape(-1, 3)*H + O
coarse = lambda f: f.reshape(N[0], S, N[1], S, N[2], S).mean((1, 3, 5))

@nb.njit(parallel=True, cache=True)
def stiff(u, co, k, mu, free, out, ptr, order): # mu |grad u|² + k (mean div u)² summed over the cells; the eight colours keep the threads apart
    out[:] = 0
    for col in range(8):
        for q in nb.prange(ptr[col], ptr[col + 1]):
            e = order[q]; s = 0.
            for a in range(8):
                p = co[e, a]
                for d in range(3): s += (.25 if (a >> (2 - d)) & 1 else -.25)*u[p, d]
            for a in range(8):
                p = co[e, a]
                for d in range(3):
                    r = 0.
                    for b in range(8):
                        x = a ^ b; bits = (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1); r += (1/3. if bits == 0 else 0. if bits == 1 else -1/12.)*u[co[e, b], d]
                    out[p, d] += mu[e]*r + k[e]*s*(.25 if (a >> (2 - d)) & 1 else -.25)
    for p in nb.prange(len(u)):
        for d in range(3):
            if not free[p]: out[p, d] = u[p, d]

def solve(k, mu, th, E, free, u0, tol=5e-3, most=600): # conjugate gradients; u in cells, th = wanted growth of the volume
    act = np.where(k > 0)[0]; g = (I.ravel()[act] % 2)*4 + (J.ravel()[act] % 2)*2 + K.ravel()[act] % 2; order = act[np.argsort(g, kind='stable')]; ptr = np.r_[0, np.cumsum(np.bincount(g, minlength=8))]
    b = np.zeros((NP, 3)); di = np.zeros((NP, 3))
    for a in range(8):
        for d in range(3): b[:, d] += np.bincount(CORNER[act, a], k[act]*th[act]*(.25 if CS[a, d] else -.25) + (sum(mu[act]*E[act, d + c]*(.25 if CS[a, c] else -.25) for c in (0, 1)) if d < 2 else 0), NP)
        di += np.bincount(CORNER[act, a], mu[act]/3 + k[act]/16, NP)[:, None]
    b[~free] = 0; di[~free] = 1; di[di == 0] = 1; op = lambda u, out: stiff(u, CORNER, k, mu, free, out, ptr, order)
    x = u0.copy(); x[~free] = 0; A = np.empty_like(x); op(x, A); r = b - A; r[~free] = 0; z = r/di; p = z.copy(); rz = (r*z).sum(); r0 = np.sqrt((b*b/di).sum()) + 1e-30
    for _ in range(most):
        op(p, A); al = rz/(p*A).sum(); x += al*p; r -= al*A; z = r/di; q = (r*z).sum()
        if np.sqrt(q) < tol*r0: break
        p = z + q/rz*p; rz = q
    return x

@nb.njit(parallel=True, cache=True)
def sample(U, Q, O, H): # trilinear, zero outside
    o = np.zeros_like(Q)
    for i in nb.prange(len(Q)):
        a = (Q[i, 0] - O[0])/H; b = (Q[i, 1] - O[1])/H; c = (Q[i, 2] - O[2])/H
        if not (0 <= a < U.shape[0] - 1 and 0 <= b < U.shape[1] - 1 and 0 <= c < U.shape[2] - 1): continue
        x = int(a); y = int(b); z = int(c); a -= x; b -= y; c -= z
        for k in range(8):
            w = (a if k & 1 else 1 - a)*(b if k & 2 else 1 - b)*(c if k & 4 else 1 - c)
            for d in range(3): o[i, d] += w*U[x + (k & 1), y + (k >> 1 & 1), z + (k >> 2 & 1), d]
    return o

def nodes(c): # the corners of the marked cells
    o = np.zeros(NN, bool)
    for a, b, d in CS: o[a:N[0] + a, b:N[1] + b, d:N[2] + d] |= c
    return o
def overlaps(X, MINE, put): # how many parts are at a fine cell: muscles by their volume, everything else by its points and edge midpoints
    crowd = np.zeros(FINE, np.float32)
    for m in MINE:
        if m['s'] == 'skin': continue
        if m['s'] in ('muscle', 'bone', 'cart'): put(X, m, crowd, 1); continue
        q = X[m['v0']:m['v0'] + m['v']]; t = T[m['f0']:m['f0'] + m['f']]; q = np.concatenate([q] + [(q[t[:, a]] + q[t[:, (a + 1) % 3]])/2 for a in range(3)]); i = np.floor((q - O)/h).astype(int); i = i[((i >= 0) & (i < FINE)).all(1)]
        c = np.zeros(FINE, bool); c[tuple(i.T)] = True; crowd += c
    return crowd
def shield(m, X, put, crowd): # 0 near the parts that already lie inside a growing muscle, as far as the surface is: this layer does not grow, so they do not get deeper. Cells of 4 mm
    f = np.zeros(FINE, np.float32); put(X, m, f, 1); at = np.argwhere(f > 0); w = np.ones(FINE, np.float32); lo = np.maximum(at.min(0) - 6, 0); hi = np.minimum(at.max(0) + 7, FINE); box = tuple(slice(a, b) for a, b in zip(lo, hi)); me = f[box] > 0; guest = me & (crowd[box] > 1)
    if guest.any(): deep = edt(me); d, q = edt(~guest, return_indices=True); w[box] = np.clip((d - deep[tuple(q)] - 1)/2, 0, 1)
    return coarse(w)
def rounder(f): # how much more a place of a muscle grows for its cross-section to lose dents and corners: + at a dent, - at a corner, 0 on the average of each cross-section
    at = np.argwhere(f > 0); lo = np.maximum(at.min(0) - 8, 0); hi = np.minimum(at.max(0) + 9, FINE); box = tuple(slice(a, b) for a, b in zip(lo, hi)); me = f[box] > 0; o = np.zeros(FINE, np.float32); q = np.zeros(me.shape, np.float32)
    for k in range(me.shape[2]):
        s = me[:, :, k]
        if s.sum() < 8: continue
        c = np.where(s, gaussian_filter(s.astype(np.float32), BEND/h) - ndtr((edt(s) - .5)*h/BEND), 0); c[s] -= c[s].mean(); q[:, :, k] = c
    o[box] = np.where(me, gaussian_filter(q, (0, 0, 2)), 0); return o
def plump(f, goal, E): # a muscle that has become flatter than its goal (width / thickness of the cross-section) is asked to get thicker and narrower: xx, xy and yy of the wanted strain
    f = coarse(f); at = np.argwhere(f > .3)
    if not len(at): return
    V = np.zeros((N[2], 3))
    for k in range(at[:, 2].min(), at[:, 2].max() + 1):
        w = f[:, :, k]; a = w.sum()
        if a < 4: continue
        i, j = np.nonzero(w); q = np.stack([i, j], 1) - np.array([(w[i, j]*i).sum(), (w[i, j]*j).sum()])/a; l, e = np.linalg.eigh((q*w[i, j][:, None]).T @ q/a + np.eye(2)/12); s = min(max(.5*np.log(l[1]/l[0]) - np.log(goal), 0), 1); t = e[:, 0]; g = e[:, 1]; V[k] = s*np.array([t[0]**2 - g[0]**2, t[0]*t[1] - g[0]*g[1], t[1]**2 - g[1]**2])
    V = gaussian_filter(V, (2, 0)); E += f[..., None]*V[None, None]
def along(f, name): # how much more each height of a muscle grows, for its thickness to be spread from the knee to the hip as measured (area of the cross-section at 0, 5, ... 100 % of the thigh bone)
    A = f.sum((0, 1)); z = (O[2] + (np.arange(FINE[2]) + .5)*h - FEMUR[0])/(FEMUR[1] - FEMUR[0])*20; t = np.interp(z, np.arange(21), ALONG[name], 0, 0); ok = (A > .15*A.max()) & (t > .15*max(ALONG[name]))
    r = np.zeros(FINE[2]); r[ok] = np.clip(np.log(t[ok]/t[ok].sum()*A[ok].sum()/A[ok]), -.7, .7); n = ok.astype(float); return gaussian_filter(r, 8)*n
def setup(side):
    X = XALL*np.array([1. if side == 'L' else -1., 1, 1]); MINE = [m for m in M if m['e'] in (side, '')]; group = {k: ([next(m for m in MINE if m['n'] == n and m['e'] == side) for n in names], cm) for k, (names, cm) in GOAL['ryhmat'].items()}
    return X, MINE, group
cut = lambda m: slice(m['v0'], m['v0'] + m['v']); tri = lambda m: T[m['f0']:m['f0'] + m['f']]
vol = lambda X, m: float(abs(np.einsum('ij,ij->', X[cut(m)][tri(m)[:, 0]], np.cross(X[cut(m)][tri(m)[:, 1]], X[cut(m)][tri(m)[:, 2]])))/6e3)
put = lambda X, m, f, w: fill(X[cut(m)], tri(m), O, h, *FINE, f, w)
def shields(side):
    X, MINE, group = setup(side); crowd = overlaps(X, MINE, put); return {m['n']: shield(m, X, put, crowd) for g, cm in group.values() if sum(vol(X, m) for m in g) < cm for m in g}
def solve_side(job):
    side, SH = job; nb.set_num_threads(max(1, (os.cpu_count() or 2)//2)); rows = {}; t0 = time.time(); X, MINE, group = setup(side); spent = 0
    f = np.zeros(FINE, np.float32); [put(X, m, f, 1) for m in MINE if m['s'] in ('bone', 'cart')]; still = nodes(coarse((f > 0).astype(np.float32)) > .12)
    f = np.zeros(FINE, np.float32); put(X, skin, f, 1); body = coarse((f > 0).astype(np.float32)); still |= nodes(body < .9)
    for m in MINE: # thin things that stay: the grid points nearest to them
        if m['liikkuu'] or m['s'] == 'skin': continue
        q = np.round((X[cut(m)] - O)/H).astype(int); q = q[((q >= 0) & (q <= N)).all(1)]; still[tuple(q.T)] = True
    free = ~still; free[:2] = False; free[:, :, 0] = free[:, :, -1] = False; free = free.reshape(-1); mids = np.stack([I, J, K], -1).reshape(-1, 3)*H + H/2 + O
    first = {k: sum(vol(X, m) for m in g) for k, (g, _) in group.items()}; grown = {m['id'] for g, _ in group.values() for m in g}; other = [m for m in MINE if m['s'] == 'muscle' and m['id'] not in grown]; START, aim = X, {k: cm for k, (_, cm) in group.items()}
    mv = np.zeros(len(X), bool)
    for m in MINE: mv[cut(m)] = m['liikkuu']
    mv &= X[:, 0] > 0; best = None
    for turn in range(ROUNDS):
        X = START.copy(); u = np.zeros((NP, 3)); size = first.copy(); squeeze = np.ones(tuple(N)); back = np.zeros((*NN, 3)) # back: where the material of a place came from
        for s in range(STEPS):
            grow = np.zeros(FINE, np.float32); inside = np.zeros(FINE, np.float32); E = np.zeros((*N, 3)); home = (mids + sample(back, mids, O, H) - O)/H - .5; home = home.T.reshape(3, *N)
            for k, (g, _) in group.items():
                rate = np.log(aim[k]/size[k])/(STEPS - s); mine = []
                for m in g:
                    f = np.zeros(FINE, np.float32); put(X, m, f, 1); inside += f; w = 1.
                    if m['n'] in SH: w = np.kron(map_coordinates(SH[m['n']], home, order=1, mode='nearest'), np.ones((S, S, S), np.float32))
                    mine.append((f, f*w))
                    if m['n'] in ALONG: grow += f*along(f, m['n'])[None, None]/(STEPS - s)*GOAL.get('jakauman_osuus', .7)
                    if m['n'] in PLUMP: plump(f, PLUMP[m['n']], E)
                    if m['n'] in ROUND: grow += ROUND[m['n']]/STEPS*rounder(f)
                share = max(.4, sum(q[1].sum() for q in mine)/sum(q[0].sum() for q in mine))
                for f, w in mine: grow += rate/share*w
            for m in other: put(X, m, inside, 1)
            grow /= np.maximum(inside, 1); muscle = coarse(np.minimum(inside, 1)).astype(float); k_ = np.where(body > .02, muscle + (1 - muscle)*np.minimum(FAT/np.clip(squeeze, .15, 4)**2, 1), 0); mu = np.where(body > .02, MUF + (MUM - MUF)*muscle, 0)
            t1 = time.time(); u = solve(k_.ravel(), mu.ravel(), coarse(grow).astype(float).ravel(), FIRM*E.reshape(-1, 3), free, u); spent += time.time() - t1; U = u.reshape(*NN, 3)
            div = sum(np.diff(U[..., a], axis=a)[tuple(slice(0, n) for n in N)] for a in range(3)); squeeze *= np.exp(np.clip(div, -1, 1))
            Q = X[mv]; X[mv] = Q + sample(U, Q + sample(U, Q, O, H)*H*.5, O, H)*H; back = (sample(back, G - u*H, O, H) - u*H).reshape(*NN, 3); size = {k: sum(vol(X, m) for m in g) for k, (g, _) in group.items()}
        off = max(abs(np.log(size[k]/cm)) for k, (_, cm) in group.items()); print(side, 'kierros', turn, 'suurin ero tavoitteeseen %.1f %%' % (off*100), '%.0f s, yhtälöt %.0f s' % (time.time() - t0, spent), flush=True)
        if best is None or off < best[0]: best = (off, X.copy(), size)
        if off < .01: break
        aim = {k: aim[k]*float(np.clip((cm/size[k])**1.15, .8, 1.35)) for k, (_, cm) in group.items()}
    _, X, size = best; keep = np.linalg.norm(X - START, axis=1) > .005; new = X[keep]*np.array([1. if side == 'L' else -1., 1, 1])
    rows[side] = {k: [round(first[k], 1), round(size[k], 1), cm] for k, (_, cm) in group.items()}
    rows[side + ' muut'] = {m['n']: [round(vol(START, m), 1), round(vol(X, m), 1)] for m in other if vol(START, m) > 5 and abs(vol(X, m)/vol(START, m) - 1) > .03}
    return keep, new, rows
if __name__ == '__main__':
    if AGAIN: # what is lost once is lost again: the aim is as much higher
        size = {e: {k: sum(vol(setup(e)[0], m) for m in g) for k, (g, cm) in setup(e)[2].items()} for e in 'LR'}
        for k, (names, cm) in GOAL['ryhmat'].items(): GOAL['ryhmat'][k] = [names, cm*float(np.clip(1.02*(2*cm/(size['L'][k] + size['R'][k]))**.75, 1, 1.3))]
    now = [max(abs(np.log(sum(vol(setup(e)[0], m) for m in g)/cm)) for g, cm in setup(e)[2].values()) for e in 'LR']
    if max(now) < .03 and not AGAIN: print('Lihakset ovat jo tavoitteessa (suurin ero %.1f %%), mitään ei muuteta.' % (max(now)*100)); sys.exit(3)
    OUT = XALL.copy(); rows = {}
    with mp.get_context('fork').Pool(2) as pool:
        a, b = pool.map(shields, 'LR'); SH = {k: (a.get(k, 1.) + b.get(k, 1.))/2 for k in a | b} # the same on both sides, so that they stay alike
        for keep, new, r in pool.imap(solve_side, [(e, SH) for e in 'LR']): OUT[keep] = new; rows |= r
    OUT.tofile(W + '/x_siirto'); json.dump(rows, open(W + '/koot.json', 'w'), ensure_ascii=False, indent=1)
    for side in ('L', 'R'):
        print(side); [print(f'  {k:36s}{a:7.0f} -> {b:5.0f}  tavoite {c}') for k, (a, b, c) in rows[side].items()]; print('  muut yli 3 %:', rows[side + ' muut'])
    print('suurin siirto mm %.1f' % np.linalg.norm(OUT - XALL, axis=1).max())
