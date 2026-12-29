"""1: the shape of the left foot as a field (mm to the skin, inside negative). The right foot is its mirror image in the plane x = X0, as in the bones of the model.
The foot itself is the measured skin, evened out. The toes are built round the bones of the toes by general anatomical knowledge, not measured."""
import os, sys, numpy as np, igl
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sukuelimet'))
from kirjasto import *
from scipy.ndimage import spline_filter
from scipy.interpolate import PchipInterpolator
K = Keho(); V, F, J = K.v('FMA7163'), K.f('FMA7163'), K.j('FMA7163'); X0 = -.65; YLA = 165. # height of the seam on the leg
mir = lambda p: np.asarray(p)*[-1, 1, 1] + [2*X0, 0, 0]
def sd(p, v=V, f=F): return igl.signed_distance(np.asarray(p, float), v, f.astype(np.int64), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]
# toe: centre x, y, top z, bottom z, half width; the last number: how far the tip goes beyond the last centre
VARPAAT = [([(70,-180,19.5,-9.5,14.5),(74.5,-192,17,-8.5,13.7),(78.3,-204,14.2,-8.6,13.3),(80.6,-215,12,-9.8,13.9),(82.6,-226,9.8,-10.4,13.3)],13.2,0),
 ([(94,-183,15,-6,7.8),(97,-194,14.6,-5.3,7.9),(100,-205,13.6,-5.2,8.1),(102,-215.5,10.2,-7.8,7.3),(103.6,-225.5,7.3,-10.2,8.2)],9.6,2),
 ([(109,-177,13,-6,7.4),(112,-188,12.6,-5.3,7.6),(115,-199,11.2,-5.6,7.7),(116.8,-209.5,8,-8.2,6.9),(118,-219,5.6,-10.2,7.8)],9,4),
 ([(121,-168.5,11.5,-6.5,7.5),(125,-178,11,-5.8,7.5),(128.6,-188,9.6,-6.2,7.6),(130.6,-197.5,6.7,-8.5,6.9),(131.8,-205.5,4.7,-10.2,7.6)],8.6,8),
 ([(133.5,-155,9.5,-7,7.7),(137,-166,9,-6.6,7.6),(140,-175.5,7.6,-7.3,7.5),(141.6,-183,5,-9,7),(142.2,-189,3.5,-10.2,7.4)],7.8,16)] # last: how far the tip goes beyond the last centre, and the roll outwards in degrees
WEB = np.array([(40,-200),(60,-199),(87,-197),(104.5,-191),(118.5,-184),(131,-174),(150,-160),(165,-154)])
from functools import lru_cache
@lru_cache(None)
def akseli(t, n=160):
    q, tip, roll = VARPAAT[t]; q = np.array(q, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q[:, :2], axis=0), axis=1))]; g = PchipInterpolator(s, q)(np.linspace(0, s[-1], n)); C = np.c_[g[:, :2], (g[:, 2] + g[:, 3])/2]; T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    r = np.radians(roll)*np.linspace(.2, 1, n); H = np.c_[np.sin(r), 0*r, np.cos(r)]; H -= T*(H*T).sum(1)[:, None]; H /= np.linalg.norm(H, axis=1)[:, None]; return C, T, H, np.cross(T, H), g[:, 4], (g[:, 2] - g[:, 3])/2, tip
def varvas(t, X):
    C, T, H, U, a, b, tip = akseli(t); j = cKDTree(C).query(X, workers=-1)[1]; e = X - C[j]; u, h, l = [(e*q[j]).sum(1) for q in (U, H, T)]; l = np.where(j == len(C) - 1, np.maximum(l, 0), np.where(j == 0, np.minimum(l, 0), 0)); A, B = a[j], b[j]
    p = 2.25; k = (np.abs(u/A)**p + np.abs(h/B)**p + (l/tip)**2.0)**(1/p); r = np.sqrt(u*u + h*h + l*l); return np.where(k > 1e-3, (k - 1)*r/np.maximum(k, 1e-3), -np.minimum(A, B))
_b = {}
def vartalo(X): # the measured foot, both sides together, evened out: more near the toes
    if not _b:
        h = 1.75; lo, hi = np.array([20, -262, -24.]), np.array([172, 62, YLA + 16.]); f = TYO + 'valimuisti/jalka.npy'; g = Ruutu(lo, hi, h)
        if not os.path.exists(f): # exact near the skin, from a coarse grid farther away; only the triangles of the leg
            c = Ruutu(lo, hi + 8, 7.); low = F[V[F][:, :, 2].min(1) < 260]; out = []
            for q in (lambda p: p, mir):
                far = c.arvo(sd(q(c.X), V, low).reshape(c.n), g.X); k = np.abs(far) < 16; far[k] = sd(q(g.X[k]), V, low); out.append(far)
            os.makedirs(TYO + 'valimuisti', exist_ok=True); np.save(f, np.stack(out).astype(np.float32))
        a = np.load(f).reshape(2, *g.n); _b['raw'] = a; m = a.mean(0); _b['g'] = g; _b['s'] = [spline_filter(gaussian_filter(m, s/g.h).astype(float), 3) for s in (2.2, 4.5)] # ready for reading with order 3
    g = _b['g']; ix = ((np.atleast_2d(X) - g.o)/g.h).T; A, B = [map_coordinates(q, ix, order=3, mode='nearest', prefilter=False) for q in _b['s']]; w = np.clip((-140 - X[:, 1])/30, 0, 1)*np.clip((60 - X[:, 2])/20, 0, 1); w = w*w*(3 - 2*w); return A*(1 - w) + (B - .3)*w
def jalka(X, rako=.7):
    X = np.atleast_2d(np.asarray(X, float)); d = np.full(len(X), 60.); b = vartalo(X); near = X[:, 1] < -135; d[~near] = b[~near]; Q = X[near]
    y = PchipInterpolator(*WEB.T)(Q[:, 0]); body = smax(b[near], (y - Q[:, 1] + .62*(Q[:, 2] - 2))/1.17, 9)
    t = np.stack([varvas(i, Q) for i in range(5)]); o = np.sort(t, 0); own = o[0]; own = smax(own, (o[0] - o[1])/2 + rako/2, .9); d[near] = smin(body, own, 5.); return d
def kohdat(P, n, f=jalka): # from each point along the line n to the surface, from outside in
    P = np.atleast_2d(np.asarray(P, float)); s = np.arange(12, -12.1, -.8); d = f((P[:, None] + s[None, :, None]*n).reshape(-1, 3)).reshape(len(P), -1); i = np.argmax(d < 0, 1); a, b = s[i], s[np.maximum(i - 1, 0)]
    for _ in range(9): m = (a + b)/2; k = f(P + m[:, None]*n) < 0; a, b = np.where(k, m, a), np.where(k, b, m)
    return P + ((a + b)/2)[:, None]*n
def kohta(p, n, f=jalka): return kohdat([p], n, f)[0]
