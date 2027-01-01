# A vessel or nerve network drawn as one natural whole (issue 182): RAW=raw/ python3 tyokalut/luut/suoni.py ulos/ id …
# The course and the thickness come from the old surface (pyorista.py). Loose stretches go on along their own bend into the next one, two stretches that meet become one way, branches melt into each other with a rounded crotch, and free ends run out thin. No straight pipes, no caps, no rims. MUTKA=45 also rounds corners sharper than that many degrees. LAVEA=12 calms a zigzag course into one sweep (mm), and OHI="id,id" then lifts it out of those muscles.
# The shape is the surface of a field: the distance to each way, softly joined where ways meet. Computed from the model itself, the joints follow general anatomy; nothing is measured from people.
import sys, os, re, numpy as np, igl, manifold3d as m3
from scipy.spatial import cKDTree
from vaista import K, mesh
import pyorista as PY
REACH, SOFT, GRID, SIDE = float(os.environ.get('VALI', 5)), .13, float(os.environ.get('RUUTU', .2)), 24 # mm: how far a loose end looks for its next stretch; softness of a joint, grid; cells in a block
unit = lambda v: v/(np.linalg.norm(v) + 1e-9)
class Got(Exception): pass
def read(i): # the ways of the old surface as (points, radii)
    X, F, _ = mesh(i); x, f = PY.fine(X.astype(float), F.astype(np.int64), .8); PY.near = cKDTree(np.vstack([K.v(k) for k in K.P if k != i and K.P[k]['s'] in ('artery', 'vein')])); old = PY.join
    def take(out, mid): raise Got(mid)
    PY.join = take
    try: PY.part(x, f)
    except Got as g: return [(p.copy(), q.copy()) for p, q in g.args[0]]
    finally: PY.join = old
def even(p, q, step=.6): # evenly spaced points
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; n = max(3, int(s[-1]/step) + 1); u = np.linspace(0, s[-1], n); return np.stack([np.interp(u, s, p[:, k]) for k in range(3)], 1), np.interp(u, s, q)
def bow(a, ta, b, tb, n=12): # a curve that leaves a along ta and comes into b along tb
    l = np.linalg.norm(b - a); t = np.linspace(0, 1, n)[1:, None]; return (2*t**3 - 3*t**2 + 1)*a + (t**3 - 2*t**2 + t)*l*ta + (-2*t**3 + 3*t**2)*b + (t**3 - t**2)*l*tb
def weave(W): # loose ends find their next stretch
    W = [even(p, q) for p, q in W if np.linalg.norm(np.diff(p, axis=0), axis=1).sum() > .8]; note = []
    def free():
        E = np.array([w[0][e] for w in W for e in (0, -1)]); c = np.array([len(k) for k in cKDTree(E).query_ball_point(E, .05)]); return [(k//2, -(k % 2)) for k in np.flatnonzero(c == 1)]
    for turn in range(400): # end to end first
        F = free(); best = (1e9, None)
        for a in range(len(F)):
            i, e = F[a]; p, q = W[i]; s = 1 if e == 0 else -1; m = min(5, len(p) - 1); ta = unit(p[e] - p[e + s*m])
            for b in range(a + 1, len(F)):
                j, g = F[b]
                if j == i: continue
                P, Q = W[j]; u = 1 if g == 0 else -1; n = min(5, len(P) - 1); tb = unit(P[g] - P[g + u*n]); v = P[g] - p[e]; d = np.linalg.norm(v)
                if d > REACH or -(ta @ tb) < .5 or d > 1.2*max(q[e], Q[g]) and (v @ ta < .6*d or -(v @ tb) < .6*d) or max(q[e], Q[g]) > 2.6*min(q[e], Q[g]): continue
                c = d*(2 + (ta @ tb));
                if c < best[0]: best = (c, (i, e, j, g, ta, tb, d))
        if best[1] is None: break
        i, e, j, g, ta, tb, d = best[1]; p, q = W[i]; P, Q = W[j]
        if e == 0: p, q = p[::-1], q[::-1]
        if g != 0: P, Q = P[::-1], Q[::-1]
        c = max(1, min(int(1.5*q[-1]/.6), len(p)//3)); k = max(1, min(int(1.5*Q[0]/.6), len(P)//3)); p, q, P, Q = p[:-c], q[:-c], P[k:], Q[k:]; m = bow(p[-1], ta, P[0], -tb); r = np.linspace(q[-1], Q[0], len(m) + 1)[1:]; W[i] = even(np.vstack([p, m, P[1:]]), PY.smooth(np.r_[q, r, Q[1:]], 6)); note.append(('jatko', P[0].round().astype(int).tolist(), round(float(d), 1))); W.pop(j)
    for i, e in free(): # then into the side of another
        p, q = W[i]; s = 1 if e == 0 else -1; m = min(5, len(p) - 1); ta = unit(p[e] - p[e + s*m]); best = (1e9, None)
        for j, (P, Q) in enumerate(W):
            d = np.linalg.norm(P - p[e], axis=1); o = np.ones(len(P), bool)
            if j == i: a = np.arange(len(P)); o = np.abs(a - (0 if e == 0 else len(P) - 1)) > 8*q[e]/.6 + 8
            if not o.any(): continue
            v = P - p[e]; go = (v @ ta) > .5*d; ok = o & ((d < Q + 1.1*q[e]) | go & (d < Q + min(REACH, 9*q[e])))
            if ok.any(): k = np.where(ok, d - Q, 1e9).argmin(); best = min(best, (d[k] - Q[k], (j, int(k))), key=lambda a: a[0])
        if best[1] is None: continue
        j, k = best[1]; P, Q = W[j]; c = max(1, min(int(2.*q[e]/.6), len(p)//3)); base = p[c - 1 + 1 if e == 0 else -c - 1]; t0 = unit(base - p[(c + min(5, len(p) - c - 1)) if e == 0 else (-c - 1 - min(5, len(p) - c - 1))]); to = P[k]; m = bow(base, t0, to, unit(unit(to - base) + .5*t0)); r = np.linspace(q[e], min(q[e], Q[k]), len(m)); note.append(('haara', to.round().astype(int).tolist(), round(float(best[0]), 1)))
        W[i] = even(np.vstack([m[::-1], p[c:]]), np.r_[r[::-1], q[c:]]) if e == 0 else even(np.vstack([p[:-c], m]), np.r_[q[:-c], r])
    return W, note
def ends(W, i0): # free ends: go on into the vessel of the next part, or thin out
    E = np.array([w[0][e] for w in W for e in (0, -1)]); allp = np.vstack([w[0] for w in W]); own = np.repeat(np.arange(len(W)), [len(w[0]) for w in W]); note = []; kind = {'nerve': 'nervep'}.get(K.P[i0]['s'], K.P[i0]['s']); mates = [k for k in K.P if k != i0 and {'nerve': 'nervep'}.get(K.P[k]['s'], K.P[k]['s']) == kind and len(K.v(k)) and not (EI and re.search(EI, K.P[k]['n'])) and ('Keuhkov' in K.P[k]['n'] or 'Keuhkol' in K.P[k]['n']) == ('Keuhko' in K.P[i0]['n'])]; box = {k: (K.v(k).min(0), K.v(k).max(0)) for k in mates}
    for i in range(len(W)):
        for e in (0, -1):
            p, q = W[i]; a = p[e]
            if (np.linalg.norm(E - a, axis=1) < .05).sum() > 1 or np.linalg.norm(allp[own != i] - a, axis=1).min(initial=9) < .4: continue
            s = 1 if e == 0 else -1; m = min(5, len(p) - 1); ta = unit(a - p[e + s*m]); best = (1e9, None)
            for k in mates:
                if (box[k][0] > a + REACH + q[e]).any() or (box[k][1] < a - REACH - q[e]).any() or cKDTree(K.v(k)).query(a)[0] > REACH + q[e]: continue
                for P, Q in ROADS.setdefault(k, None) or ROADS.update({k: read(k)}) or ROADS[k]:
                    P, Q = even(P, Q, .4); d = np.linalg.norm(P - a, axis=1); ok = (d < Q + 1.3*q[e] + .3) | ((P - a) @ ta > .75*d) & (d < Q + min(REACH, 5*q[e] + 1)); ok &= Q > .5*q[e]
                    for g, h in ((0, min(8, len(P) - 1)), (-1, -min(9, len(P)))): ok[g] |= d[g] < REACH and (a - P[g]) @ ta < .2*d[g] and ta @ unit(P[h] - P[g]) > .2 and Q[g] > .4*q[e]
                    if ok.any(): j = np.where(ok, d, 1e9).argmin(); best = min(best, (d[j], (k, P, Q, int(j))), key=lambda c: c[0])
            if best[1]: # it runs a little way along inside the other one, so that no rim is seen
                k, P, Q, j = best[1]; c = max(1, min(int(2*q[e]/.6), len(p)//3)); z = None
                for f in (0, 1): # the free end of the other one lies here: the two become one, this one a hair wider over that end
                    o = P if f == 0 else P[::-1]; oq = Q if f == 0 else Q[::-1]; inn = unit(o[min(8, len(o) - 1)] - o[0])
                    if np.linalg.norm(o[0] - P[j]) < 3*Q[j] + 5 and ta @ inn > 0 and len(o) > 8 and .5*q[e] < oq[2:9].mean() < 1.6*q[e]: z = (o, oq, inn)
                if z:
                    o, oq, inn = z; walk = p if e == 0 else p[::-1]
                    while c < len(p)//2 and (walk[c] - o[0]) @ inn > -2*q[e] and np.linalg.norm(walk[c] - o[0]) < 3*q[e] + 1: c += 1
                base = p[c if e == 0 else -c - 1]; t0 = unit(base - p[(c + 4) if e == 0 else (-c - 5)]) if len(p) > c + 5 else ta
                if z: # the width goes over into that of the other one little by little
                    away = np.r_[0, np.cumsum(np.linalg.norm(np.diff(walk, axis=0), axis=1))]; k0 = np.clip(1 - away/max(12, 10*q[e]), 0, 1)**1.5; k0 = k0 if e == 0 else k0[::-1]; q[:] = q*(1 - k0) + 1.04*oq[min(3, len(o) - 1)]*k0
                    n = min(len(o), int(max(8, 3*oq[0]/.4))); run = o[:n]; rq = oq[:n]*np.linspace(1.04, .86, n); m = bow(base, t0, run[0], inn); r = np.linspace(q[c if e == 0 else -c - 1], rq[0], len(m))
                else: run, rq = P[j:j + 1] + unit(base - P[j])*max(0, Q[j] - 1.5*q[e]), .8*Q[j:j + 1]; # just inside the wall
                if not z: m = bow(base, t0, run[0], unit(unit(run[0] - base) + .5*t0)); r = np.linspace(q[e], min(q[e], rq[0]), len(m))
                tip = bool(z); add, ar = np.vstack([m, run[1:]]), np.r_[r, rq[1:]]
                was = p.copy(), q.copy(); W[i] = even(np.vstack([add[::-1], p[c:]]), np.r_[ar[::-1], q[c:]]) if e == 0 else even(np.vstack([p[:-c], add]), np.r_[q[:-c], ar]); note.append((K.P[k]['n'], a.round().astype(int).tolist(), round(float(best[0]), 1), 'jatko' if tip else 'haara'))
                for w in range(len(W)): # its branches come along
                    if w == i or not len(W[w][0]): continue
                    for g in (0, -1):
                        x = W[w][0]; d = np.linalg.norm(was[0] - x[g], axis=1); h = d.argmin()
                        if d[h] > was[1][h] + .4: continue
                        N = W[i][0]; mv = N[np.linalg.norm(N - x[g], axis=1).argmin()] - x[g]; dist = np.linalg.norm(mv)
                        if dist > .5: l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(x, axis=0), axis=1))]; l = l if g == 0 else l[-1] - l; x += mv*np.clip(1 - l/max(8, 4*dist), 0, 1)[:, None]**2
                continue
            if q[e] > 1 and q[e] > .95*np.median(q): note.append(('paksu pää auki', a.round().astype(int).tolist(), round(float(q[e]), 1))); continue # the root of a branch, not its tip: to be looked at
            if np.linalg.norm(np.diff(p, axis=0), axis=1).sum() < STUB and np.delete(np.linalg.norm(E - a, axis=1), [2*i, 2*i + 1]).min(initial=9) > 4 and (np.linalg.norm(allp[own != i] - p[-1 if e == 0 else 0], axis=1).min(initial=9) < 1.5): W[i] = (p[:0], q[:0]); note.append(('tynkä pois', a.round().astype(int).tolist())); break # a cut stub: thinned it would be a thorn
            g = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[::s], axis=0), axis=1))][::s]; q[:] = np.minimum(q, np.maximum(.22, q*np.clip(.3 + .7*g/max(6., 9*q[e]), 0, 1)))
    W = [w for w in W if len(w[0])]
    for k in mates if os.environ.get('VASTAAN') else []: # the other way round, only when asked for (hands and feet), as it also finds vessels that do not belong here: a free end of the next part that points at this vessel gets a branch to meet it
        near = cKDTree(np.vstack([w[0] for w in W])); wide = np.concatenate([w[1] for w in W])
        if near.query(K.v(k))[0].min() > REACH + 1: continue
        for P, Q in ROADS.get(k) or ROADS.setdefault(k, read(k)):
            P, Q = even(P, Q, .4)
            for o, oq in ((P, Q), (P[::-1], Q[::-1])):
                if len(o) < 20: continue
                out = unit(o[0] - o[8]); d, j = near.query(o[0]); allp = near.data; v = allp - o[0]; dd = np.linalg.norm(v, axis=1); r = max(oq[2:9].mean(), .4)
                if r > 1.6*wide[j] or d < wide[j] + .3*r or min((np.linalg.norm(c - o[0], axis=1).min() for m in mates if m != k and (box[m][0] < o[0] + 3).all() and (box[m][1] > o[0] - 3).all() for c in [K.v(m)]), default=9) < 1.5*r: continue
                ok = (dd < wide + REACH) & (v @ out > .35*dd)
                if not ok.any(): continue
                j = np.where(ok, dd, 1e9).argmin(); m = bow(allp[j], unit(unit(o[0] - allp[j]) + .3*unit(v[j]*0 - out)), o[0], -out); n = min(len(o), int(max(8, 3*r/.4))); W.append(even(np.vstack([allp[j], m, o[1:n]]), np.r_[np.full(len(m) + 1, 1.05*r), r*np.linspace(1.04, .86, n - 1)])); note.append((K.P[k]['n'], o[0].round().astype(int).tolist(), round(float(dd[j]), 1), 'haara vastaan'))
    return W, note
def soften(W, top=float(os.environ.get('MUTKA') or 55)): # sharp corners and hairpins become bends; only the stretch around the corner moves, and the branches come along
    note = []; i = 0
    while i < len(W): # a hairpin whose tip lies on another way is two branches of it
        p, q = even(*W[i], .25); k = max(4, int(round(max(1.5*np.median(q), 1)/.25))); i += 1
        if len(p) <= 4*k: continue
        u, v = p[k:-2*k] - p[:-3*k], p[3*k:] - p[2*k:-k]; g = (u*v).sum(1)/(np.linalg.norm(u, axis=1)*np.linalg.norm(v, axis=1) + 1e-9); j = g.argmin(); m = j + int(1.5*k)
        if g[j] > -.2: continue
        m = m - k + np.linalg.norm(p[m - k:m + k] - (p[j] + p[min(j + 3*k, len(p) - 1)])/2, axis=1).argmax(); best = min(((np.linalg.norm(P - p[m], axis=1) - Q).min(), w) for w, (P, Q) in enumerate(W) if w != i - 1) if len(W) > 1 else (9, 0)
        if best[0] > q[m] + 1.5: continue
        P = W[best[1]][0]; to = P[np.linalg.norm(P - p[m], axis=1).argmin()]; note.append(('kaksi haaraa', to.round().astype(int).tolist(), round(float(best[0]), 1)))
        W[i - 1] = even(np.vstack([p[:m], to]), q[:m + 1]); W.append(even(np.vstack([to, p[m + 1:]]), q[m:]))
    for i in range(len(W)):
        p, q = even(*W[i], .25); r = np.median(q); k = max(4, int(round(max(1.5*r, 1)/.25))); was = p.copy(); hit = np.zeros(len(p)); worst = 0
        for turn in range(400):
            if len(p) <= 4*k: break
            u, v = p[k:-2*k] - p[:-3*k], p[3*k:] - p[2*k:-k]; u, v = (a/(np.linalg.norm(a, axis=1)[:, None] + 1e-9) for a in (u, v)); g = np.degrees(np.arccos(np.clip((u*v).sum(1), -1, 1))); worst = max(worst, g.max())
            if g.max() < top: break
            at = np.flatnonzero(g >= top) + int(1.5*k); d = np.abs(np.arange(len(p))[:, None] - at).min(1); hit = np.maximum(hit, np.clip(1.5 - d/(6*k), 0, 1))
            for _ in range(10): p[1:-1] += .5*hit[1:-1, None]*((p[:-2] + p[2:])/2 - p[1:-1])
        if not hit.any(): continue
        note.append(('mutka', was[hit.argmax()].round().astype(int).tolist(), round(float(worst)), round(float(np.linalg.norm(p - was, axis=1).max()), 1)))
        for w in range(len(W)):
            for g in (0, -1):
                x = W[w][0]; d = np.linalg.norm(was - x[g], axis=1); h = d.argmin(); mv = p[h] - was[h]; dist = np.linalg.norm(mv)
                if w == i or d[h] > q[h] + .4 or dist < .2: continue
                l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(x, axis=0), axis=1))]; l = l if g == 0 else l[-1] - l; x += mv*np.clip(1 - l/max(8, 4*dist), 0, 1)[:, None]**2
        W[i] = even(p, q)
    return W, note
def calm(W, s=float(os.environ.get('LAVEA') or 0)): # a way that zigzags becomes one wide sweep: the course is averaged over this many mm, the ends stay and the branches come along
    from scipy.ndimage import gaussian_filter1d as G1
    O = [even(p, q, .5) for p, q in W]; N = []
    for p, q in O:
        t = np.linspace(0, 1, len(p))[:, None]; line = p[0] + t*(p[-1] - p[0]); n = len(p); d = p - line; d = np.vstack([-d[:0:-1], d, -d[-2::-1]]); c = line + G1(d, s/.5, axis=0, mode='nearest')[n - 1:2*n - 1]; l = np.arange(n)*.5; w = np.clip(np.minimum(l, l[::-1])/(2*s), 0, 1); N.append(p + (w*w*(3 - 2*w))[:, None]*(c - p)) # the joint at the end keeps its direction
    walls = [(K.v(k).astype(float), K.f(k).astype(np.int64)) for k in filter(None, os.environ.get('OHI', '').split(','))]
    for i, (p, q) in enumerate(O): # a superficial vessel lies on the muscles and not in them (OHI): it rises out in a long low arc
        if not walls: break
        sk = next(k for k, v in K.P.items() if v['n'] == os.environ.get('IHO', 'Iho') and len(K.v(k))); S = K.v(sk).astype(float); c = igl.point_mesh_squared_distance(N[i], S, K.f(sk).astype(np.int64)); u = c[2] - N[i]; u = G1(u/(np.linalg.norm(u, axis=1, keepdims=True) + 1e-6), 2*s, axis=0, mode='nearest'); u /= np.linalg.norm(u, axis=1, keepdims=True); room = np.maximum(0, c[0]**.5 - q - float(os.environ.get("IHOSTA", 5))); h = np.zeros(len(p)); l = np.arange(len(p))*.5; w = np.clip(np.minimum(l, l[::-1])/(2*s), 0, 1); end = w*w*(3 - 2*w)
        for _ in range(60):
            need = np.max([np.maximum(0, .8*q - igl.signed_distance(N[i] + h[:, None]*u, V, F)[0]) for V, F in walls], 0)
            if need.max() < .1: break
            h = np.minimum(h + G1(need, s/.5, mode='nearest'), room)*end
        h = G1(h, s/1, mode='nearest')*end; print('  nousee', h.max().round(1)); N[i] = N[i] + h[:, None]*u
    for i, (p, q) in enumerate(O): # an end that lies on another way follows it
        for e in (0, -1):
            b = min(((np.linalg.norm(O[j][0] - p[e], axis=1).min(), j) for j in range(len(O)) if j != i), default=(9, 0))
            if b[0] < .3: k = np.linalg.norm(O[b[1]][0] - p[e], axis=1).argmin(); m = N[b[1]][k] - O[b[1]][0][k]; l = np.arange(len(p))*.5; l = l if e == 0 else l[::-1]; N[i] = N[i] + np.exp(-(l/max(4, 2*s))**2)[:, None]*m
    return [even(x, q) for x, (_, q) in zip(N, O)]
EI = os.environ.get('EI') # names of the vessels that this one does not belong to
STUB = 9. # mm
ROADS = {} # the ways of the parts next to this one
def field(W): # the surface of the softly joined ways, block by block
    D = [even(p, q, .22) for p, q in W]; P = np.vstack([d[0] for d in D]); R = np.hstack([d[1] for d in D]); own = np.repeat(np.arange(len(D)), [len(d[0]) for d in D]); h = GRID; s = SIDE*h; T = cKDTree(P); far = s*.87 + R.max() + .6; pad = R + 4*h; cells = set()
    for a in range(-1, 2):
        for b in range(-1, 2):
            for c in range(-1, 2): cells |= set(map(tuple, np.floor((P + np.array([a, b, c])*pad[:, None])/s).astype(int)))
    if R.max() + 4*h > s:
        for a in np.ndindex(*(int(2*np.ceil((R.max() + 4*h)/s)) + 1,)*3): cells |= set(map(tuple, np.floor(P[::4]/s).astype(int) + np.array(a) - int(np.ceil((R.max() + 4*h)/s))))
    g = np.arange(SIDE + 1); G = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1).reshape(-1, 3); G = G[np.lexsort((G[:, 0], G[:, 1], G[:, 2]))]; V, F, n = [], [], 0
    for c in cells:
        o = np.array(c)*s; k = np.array(T.query_ball_point(o + s/2, far)); 
        if not len(k): continue
        k = k[np.linalg.norm(P[k] - np.clip(P[k], o, o + s), axis=1) < R[k] + .6]
        if not len(k): continue
        x = (np.array(c)*SIDE + G)*h; S = np.zeros(len(x))
        for w in np.unique(own[k]): q = k[own[k] == w]; d = np.min(np.sqrt(((x[:, None] - P[q][None])**2).sum(2)) - R[q], axis=1); S += np.where(d < .5, np.exp(-np.clip(d/SOFT, -60, 60)), 0) # the same value in both blocks at their common side
        d = -SOFT*np.log(S + np.exp(-.5/SOFT)*.5)
        if d.min() > 0 or d.max() < 0: continue
        v, f = igl.marching_cubes(d, x, SIDE + 1, SIDE + 1, SIDE + 1, 0.)[:2]
        if len(f): V.append(v); F.append(f + n); n += len(v)
    V, F = np.vstack(V), np.vstack(F); u, k = np.unique(np.round(V, 6), axis=0, return_inverse=True); F = k.reshape(-1)[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; return u, F.astype(np.int64)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for i in sys.argv[2:]:
        W = read(i)
        for a in filter(None, os.environ.get('POIS', '').split(';')): c = np.array(a.split(','), float); k = min(range(len(W)), key=lambda w: min(np.linalg.norm(W[w][0][e] - c) for e in (0, -1))); print('pois', W[k][0][0].round(), W[k][0][-1].round()); W.pop(k) # a way that does not belong here: a point at its free end
        W, note = weave(W); W, bent = soften(W) if os.environ.get('MUTKA') else (W, []); W = calm(W) if os.environ.get('LAVEA') else W; print(i, 'mutkat', bent); W, more = ends(W, i); print(i, 'seuraavaan osaan', more); Y, G = field(W); vol = np.einsum('ij,ij->i', Y[G[:, 0]], np.cross(Y[G[:, 1]], Y[G[:, 2]])).sum(); G = G[:, ::-1] if vol < 0 else G; print(len(W), 'kulkua', len(G), 'kolmiota, liitoksia', len(note), 'pisimmät', sorted(note, key=lambda a: -a[2])[:6], flush=True)
        M = m3.Manifold(m3.Mesh(Y.astype(np.float32), G.astype(np.uint32))); print('  ehjä', M.status(), len(M.decompose()), 'palaa'); M = M.to_mesh(); Y, G = np.array(M.vert_properties)[:, :3].astype(float), np.array(M.tri_verts); n = int(float(os.environ.get('TIHEYS', 6))*sum(np.linalg.norm(np.diff(p, axis=0), axis=1).sum() for p, _ in W)); r = igl.qslim(Y, G.astype(np.int32), n); Y, G = np.ascontiguousarray(r[0]), np.ascontiguousarray(r[1]).astype(np.int64); print('  ', n, len(G)); PY.save(out, i, Y, G)
