# The bends of a nerve made of straight tubes become round, all at once: RAW=raw/ python3 tyokalut/luut/hermo.py ulos/ id …
# The course and the thickness are read from the rings of the old tubes. A corner is rounded within about SILEYS mm, a branch leaves its stem along the stem, free ends run out thin.
# POIS="x,y,z;x,y,z" takes away the way with a free end or corner nearest to each point. OHI="id,id" bends the ways around those parts (tendons, bones) in one arc, at most KAARI mm; what does not fit is listed and stays. OHIRAJA=110 looks only below that height (the foot).
# The shape of a bend follows general anatomy; nothing is measured from people.
import sys, os, numpy as np, trimesh
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector as Rays
from vaista import K
import pyorista as PY
SIGMA, ARC, STEP, TOP = float(os.environ.get('SILEYS', 2.5)), float(os.environ.get('KAARI', 6)), .5, float(os.environ.get('OHIRAJA', 1e9))
WIDE = float(os.environ.get('LOIVUUS', 2.2)) # how long an arc is for its height
unit = lambda v: v/(np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def rings(i): # the tubes as (points, radii), and how many pieces are not plain tubes
    V = K.v(i).astype(float); U, q = np.unique(V.round(2), axis=0, return_inverse=True); W, odd = [], 0
    for c in trimesh.Trimesh(U, q.reshape(-1)[K.f(i)], process=False).split(only_watertight=False):
        nb = c.vertex_neighbors; n = len(nb); got = None
        def walk(s):
            seen, lev = {s}, [[s]]
            while True:
                nx = sorted({b for a in lev[-1] for b in nb[a]} - seen)
                if not nx: return lev
                seen |= set(nx); lev.append(nx)
        for s in [a for l in walk(0)[-3:] for a in l][:40] if 8 < n < 4000 else []:
            l = walk(s); z = [len(a) for a in l]
            if len(z) >= 4 and z[-1] == 1 and len(set(z[1:-1])) == 1 and sum(z) == n: got = l[1:-1]; break
        if got: P = np.array([c.vertices[a].mean(0) for a in got]); W.append((P, np.array([np.linalg.norm(c.vertices[a] - p, axis=1).mean() for a, p in zip(got, P)])))
        else: odd += n > 8
    return W, odd
def even(p, q, step=STEP):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; u = np.linspace(0, s[-1], max(4, int(s[-1]/step) + 1)); return np.stack([np.interp(u, s, p[:, k]) for k in range(3)], 1), np.interp(u, s, q)
def soft(p, sigma): # the ends stay where they are: the row goes on mirrored through its end point
    n = int(3*sigma/STEP); g = np.exp(-.5*(np.arange(-n, n + 1)*STEP/sigma)**2); g /= g.sum(); k = min(n, len(p) - 1); a = np.vstack([2*p[0] - p[k:0:-1], p, 2*p[-1] - p[-2:-k - 2:-1]]); a = np.vstack([np.repeat(a[:1], n - k, 0), a, np.repeat(a[-1:], n - k, 0)]); return np.stack([np.convolve(a[:, c], g, 'valid') for c in range(p.shape[1])], 1)
def turn(p): d = unit(np.diff(p, axis=0)); return np.degrees(np.arccos(np.clip((d[1:]*d[:-1]).sum(1), -1, 1)))
def tube(p, q, n=8, dome=(.5, .5)): # rings only where the way bends: 5 degrees or 6 mm between two
    t = np.r_[0, turn(p), 0] if len(p) > 2 else np.zeros(len(p)); keep, a, l = [0], 0, 0
    for k in range(1, len(p)):
        a += t[k]; l += np.linalg.norm(p[k] - p[k - 1])
        if a > 9 or l > 6 or k == len(p) - 1: keep.append(k); a = l = 0
    p, q = p[keep], q[keep]; d = unit(np.gradient(p, axis=0)) if len(p) > 1 else None; u = unit(np.cross(d[0], [0, 0, 1.]) if abs(d[0][2]) < .9 else np.cross(d[0], [1., 0, 0])); V = [p[0] - d[0]*q[0]*dome[0]]; F = []; a = np.arange(n)*2*np.pi/n
    for k in range(len(p)):
        u = unit(u - d[k]*(u @ d[k])); V += list(p[k] + q[k]*(np.cos(a)[:, None]*u + np.sin(a)[:, None]*np.cross(d[k], u)))
        for j in range(n):
            x, y = 1 + k*n + j, 1 + k*n + (j + 1) % n
            if k == 0: F.append((0, y, x))
            if k < len(p) - 1: F += [(x, y, y + n), (x, y + n, x + n)]
            else: F.append((x, y, 1 + len(p)*n))
    V.append(p[-1] + d[-1]*q[-1]*dome[1]); return np.array(V), np.array(F)
class Wall: # parts that the ways go around
    def __init__(s, ids):
        s.M = []; rng = np.random.default_rng(1)
        for i in ids:
            U, q = np.unique(K.v(i).astype(float).round(3), axis=0, return_inverse=True); f = q.reshape(-1)[K.f(i)]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; T = U[f]; low = T[:, :, 2].min(1) < TOP + 9; t = T[low]
            if not len(t): continue
            A = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1)/2; n = np.ceil(A/.12).astype(int); k = np.repeat(np.arange(len(t)), n); r = rng.random((len(k), 2)); o = r.sum(1) > 1; r[o] = 1 - r[o]; X = t[k, 0] + r[:, :1]*(t[k, 1] - t[k, 0]) + r[:, 1:]*(t[k, 2] - t[k, 0])
            s.M.append((cKDTree(X), Rays(trimesh.Trimesh(U, f, process=False)), U.min(0), U.max(0)))
    def room(s, x): # the smallest distance to a wall, negative inside
        d = np.full(len(x), 9.); low = x[:, 2] < TOP; Z = np.array([.123, .456, .881]), np.array([-.61, .35, -.71])
        for tree, rays, a, b in s.M:
            m = np.flatnonzero(low & ((x > a - 3) & (x < b + 3)).all(1))
            if not len(m): continue
            y = x[m]; e = tree.query(y, distance_upper_bound=9)[0]; e[~np.isfinite(e)] = 9; inn = ((y > a) & (y < b)).all(1)
            if inn.any():
                w = np.flatnonzero(inn); odd = np.ones(len(w), bool)
                for z in Z: h = rays.intersects_location(y[w], np.tile(z, (len(w), 1)))[1]; odd &= np.bincount(h, minlength=len(w)) % 2 == 1
                e[w[odd]] *= -1
            d[m] = np.minimum(d[m], e)
        return d
def bend(p, k=4): # the sharpest turn over 2 mm
    return 0. if len(p) < 2*k + 2 else float(np.degrees(np.arccos(np.clip((unit(p[k:-k] - p[:-2*k])*unit(p[2*k:] - p[k:-k])).sum(1), -1, 1))).max())
def around(p, q, wall, skin, care=None): # one arc past each wall; the whole stretch to one side
    note = []; give = .15; tried = set()
    for _ in range(40):
        d = wall.room(p) - q; bad = np.flatnonzero(d < 0); bad = [b for b in bad if b//4 not in tried]
        if not len(bad): break
        a = b = bad[0]
        while b + 1 < len(p) and d[b + 1] < 0: b += 1
        mid, l = (a + b)//2, (b - a)*STEP; t = unit(p[min(b + 2, len(p) - 1)] - p[max(a - 2, 0)]); u = unit(np.cross(t, [0, 0, 1.]) if abs(t[2]) < .9 else np.cross(t, [1., 0, 0])); w = np.cross(t, u); best = None; top = max(38, bend(p[max(0, a - 30):b + 30]))
        was = np.minimum(d, 0).sum()
        for h in np.arange(.4, ARC + .01, .4):
            reach = l/2 + 3 + WIDE*h; s = np.abs(np.arange(len(p)) - mid)*STEP; k = np.where(s < reach, np.cos(np.clip(s/reach, 0, 1)*np.pi/2)**2, 0); k = np.clip(k/max(k[a], k[b], .2), 0, 1); k = soft(k[:, None], 1.)[:, 0]; z = np.flatnonzero(k > .01)
            if mid*STEP < reach/3 or (len(p) - mid)*STEP < reach/3: continue
            k *= np.minimum(1, np.minimum(np.arange(len(p)), np.arange(len(p))[::-1])*STEP/max(4, 3*h))
            was = np.minimum(d[z], 0).sum(); N = [p + h*k[:, None]*(np.cos(g)*u + np.sin(g)*w) for g in np.arange(0, 2*np.pi, np.pi/8)]; E = wall.room(np.vstack([n[z] for n in N])).reshape(len(N), -1) - q[z]; here = (z >= a) & (z <= b)
            for n, e in sorted(zip(N, E), key=lambda c: -np.minimum(c[1], 0).sum()):
                if np.minimum(e[here], 0).sum() > -1e-6 and np.minimum(e, 0).sum() > was + .01 and bend(n[max(0, a - 30):b + 30]) <= top and (skin is None or skin(n[z]).min() > min(.6, skin(p[z]).min())) and (care is None or np.minimum(care.room(n[z]) - q[z], 0).sum() > np.minimum(care.room(p[z]) - q[z], 0).sum() - .5): best = n; break
            if best is not None: break
        if best is None: tried |= {k//4 for k in range(a, b + 1)}; note.append(('ei mahdu', p[mid].round().astype(int).tolist(), round(l, 1), round(float(-d[a:b + 1].min()), 1)))
        else: p = best; note.append(('ohi', p[mid].round().astype(int).tolist(), round(l, 1), round(float(h), 1)))
    return p, note
def whole(W, near=2.5): # two ways that end at the same place become one, the straightest pair first; a stem that reaches a hair past its last branch gets no spur
    W = [even(p, q) for p, q in W]
    while True:
        best = (-.2, None)
        for a in range(len(W)):
            for e in (0, 1):
                p, q = W[a] if e else (W[a][0][::-1], W[a][1][::-1])
                for b in range(a + 1, len(W)):
                    for g in (0, 1):
                        P, Q = W[b] if not g else (W[b][0][::-1], W[b][1][::-1])
                        if np.linalg.norm(p[-1] - P[0]) > near or min(len(p), len(P)) < 8 or max(q[-3], Q[2]) > 2*min(q[-3], Q[2]): continue
                        c = unit(p[-1] - p[-7]) @ unit(P[6] - P[0])
                        if c > best[0]: best = (c, (a, b, p, q, P, Q))
        if best[1] is None: return W
        a, b, p, q, P, Q = best[1]; k = int(np.linalg.norm(p - P[0], axis=1).argmin()); k = max(k - 1, 1); W[a] = even(np.vstack([p[:k], P[1:]]), np.r_[q[:k], Q[1:]]); W.pop(b)
def draw(i, drop=(), wall=None, skin=None, W=None):
    if W is None:
        W, odd = rings(i)
        if odd: raise SystemExit(f'{i}: {odd} palaa ei ole putkia, käytä työkalua suoni.py')
    for c in drop: k = min(range(len(W)), key=lambda w: np.linalg.norm(W[w][0] - c, axis=1).min()); print('pois', W[k][0][0].round(), W[k][0][-1].round()); W.pop(k)
    W0, W = W, whole(W); near = cKDTree(np.vstack([K.v(k) for k in K.P if k != i and K.P[k]['s'] in ('nerve', 'nervep') and len(K.v(k))])) # an end that meets another nerve is no free end
    worst = max(turn(p).max() for p, q in W0 if len(p) > 2); old = [even(p, q) for p, q in W]; hold = []
    for a, (p, q) in enumerate(old): # where each end is fastened: (way, place)
        h = []
        for e in (0, -1):
            best = (1e9, None)
            for b, (P, Q) in enumerate(old):
                if b == a: continue
                d = np.linalg.norm(P - p[e], axis=1); k = int(d.argmin())
                if d[k] < Q[k] + q[e] + .3 and d[k] < best[0]: best = (d[k], (b, k))
            h.append(best[1])
        hold.append(h)
    size = [len(p) for p, _ in old]; order = []; left = set(range(len(old))) # stems first
    while left:
        ok = [a for a in left if all(h is None or h[0] not in left or (hold[h[0]][0] or (None,))[0] == a and size[a] > size[h[0]] or (hold[h[0]][1] or (None,))[0] == a and size[a] > size[h[0]] for h in hold[a])] or [max(left, key=lambda a: size[a])]; a = max(ok, key=lambda a: size[a]); order.append(a); left.remove(a)
    new = {}; note = []; open_ = np.zeros((len(old), 2), bool)
    for a in order:
        p, q = old[a]; p = p.copy(); q = q.copy(); cut = [0, 0]
        for e in (0, 1): # a branch runs first along its stem
            h = hold[a][e]
            if h is None or h[0] not in new: continue
            P, Q, k = new[h[0]][0], new[h[0]][1], h[1]; k = int(np.linalg.norm(P - P[min(k, len(P) - 1)], axis=1).argmin()); s = 1 if e == 0 else -1; x = p[0 if e == 0 else -1]; n = min(8, len(p) - 1); go = unit(p[n if e == 0 else -n - 1] - x); k = int(np.linalg.norm(P - x, axis=1).argmin()); t = unit(P[min(k + 3, len(P) - 1)] - P[max(k - 3, 0)]); f = 1 if t @ go > 0 else -1
            m = int(3/STEP); idx = np.arange(k - f*m, k, f); idx = idx[(idx >= 0) & (idx < len(P))]; mv = P[k] - x; l = np.arange(len(p))*STEP; l = l if e == 0 else l[::-1]; p = p + mv*np.clip(1 - l/8, 0, 1)[:, None]**2
            if len(idx): lead = P[idx]; lr = np.minimum(Q[idx]*.8, q[0 if e == 0 else -1]); p, q = (np.vstack([lead, p]), np.r_[lr, q]) if e == 0 else (np.vstack([p, lead[::-1]]), np.r_[q, lr[::-1]])
        p, q = even(p, q); length = len(p)*STEP; s = min(SIGMA, length/8); p = soft(p, s); p, q = even(p, q)
        for _ in range(6): # what is still a corner gets a wider bend
            if len(p) < 14: break
            u, v = unit(p[4:-4] - p[:-8]), unit(p[8:] - p[4:-4])
            if (u*v).sum(1).min() > np.cos(np.radians(28)): break
            p = soft(p, s*.7); p, q = even(p, q)
        if wall: p, m = around(p, q, wall, skin); note += m; p, q = even(soft(p, 1.), q)
        for e in (0, 1):
            if hold[a][e] is None: l = np.arange(len(p))*STEP; l = l if e == 0 else l[::-1]; open_[a, e] = near.query(p[0 if e == 0 else -1])[0] > 3; end = length > 12 and open_[a, e] and q[0 if e == 0 else -1] < .8; q = np.maximum(.16, q*np.clip(.45 + .55*l/8, 0, 1)) if end else q
        new[a] = (p, q)
    N = [new[a] for a in range(len(old))]; move = [float(np.max([np.linalg.norm(N[a][0][:, None] - x, axis=2).min(0).max() for x in [old[a][0][None]]][0]) if len(old[a][0]) < 900 else 0) for a in range(len(old))]
    V, F, n = [], [], 0
    for a, (p, q) in enumerate(N): v, f = tube(p, q, dome=[.5 if open_[a, e] else 0 for e in (0, 1)]); V.append(v); F.append(f + n); n += len(v)
    print(i, K.P[i]['n'], len(W), 'kulkua, jyrkin kulma ennen', round(worst), ', nyt 2 mm:n matkalla', round(max(np.degrees(np.arccos(np.clip((unit(p[4:-4] - p[:-8])*unit(p[8:] - p[4:-4])).sum(1), -1, 1))).max() for p, _ in N if len(p) > 9)), ', siirtyi enintään', round(max(move), 1), 'mm, kolmioita', len(K.f(i)), '->', sum(map(len, F)), flush=True)
    for m in note: print('   ', *m)
    return np.vstack(V), np.vstack(F), N
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); drop = [np.array(a.split(','), float) for a in filter(None, os.environ.get('POIS', '').split(';'))]; wall = Wall(os.environ['OHI'].split(',')) if os.environ.get('OHI') else None; skin = None
    if wall: s = Wall([k for k, p in K.P.items() if p['n'] == os.environ.get('IHO', 'Iho') and len(K.v(k))]); skin = (lambda x: -s.room(x)) if s.M else None
    for i in sys.argv[2:]: V, F, _ = draw(i, drop, wall, skin); PY.save(out, i, V, F)
