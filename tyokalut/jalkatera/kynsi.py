"""2: the nails. Each nail gets a frame (middle, direction to the tip A, outward normal N, across S) from the surface itself, a plate bent across and a little along, and the folds of skin round it. The shader (NC, NA, NN, NS in site/ydin.js) paints the same outline on the same place.
Shape by general anatomical knowledge, not measured."""
from kentta import *
KOKO = [(6.4,7.4),(4.9,6),(4.9,5.9),(4.7,5.7),(4,4.8),(8.4,7),(4.9,4),(4.6,3.7),(4.4,3.4),(3.8,2.8)] # half width, half length: fingers 1-5, toes 1-5
KALLISTUS = [9, 24, 27, 30, 30] # how much the nail of a toe looks forwards, degrees
class Kynsi:
    def __init__(s, c, a, n, koko, f, sormi=0): # c is brought to the surface of f, and the plate is fitted to it
        s.N = np.array(n, float)/np.linalg.norm(n); a = np.array(a, float); a -= s.N*(a@s.N); s.A = a/np.linalg.norm(a); s.S = np.cross(s.A, s.N); s.w, s.l = koko; s.sormi = sormi; s.C = kohta(np.array(c, float), s.N, f)
        for kerta in range(3): # the frame turns until the fitted plate lies level in it
            u, v = [q.ravel() for q in np.meshgrid(np.linspace(-.93, .93, 13)*s.w, np.linspace(-.95, .8, 11)*s.l)]; q = s.C + np.outer(u, s.S) + np.outer(v, s.A); h = (kohdat(q, s.N, f) - q)@s.N; ok = np.abs(h) < 4; u, v, h = u[ok], v[ok], h[ok] # a line beside the finger does not meet it
            for _ in range(4): M = np.c_[np.ones_like(u), v, -u*u, -v*v, u]; k = np.linalg.lstsq(M, h, rcond=None)[0]; r = np.abs(M@k - h); ok = r < max(.35, np.percentile(r, 80)); u, v, h = u[ok], v[ok], h[ok]
            if kerta < 2 and s.sormi: n = s.N - s.A*k[1] - s.S*k[4]; s.N = n/np.linalg.norm(n); a = s.A - s.N*(s.A@s.N); s.A = a/np.linalg.norm(a); s.S = np.cross(s.A, s.N); s.C = kohta(s.C, s.N, f)
        s.virhe = r.max(); s.k = [k[0], k[1], np.clip(k[2], .25/s.w, .95/s.w), np.clip(k[3], .002, .10/s.l)]
        s.k[0] = np.median(h + s.k[2]*u*u + s.k[3]*v*v - s.k[1]*v); print('kynsi', s.C.round(1), 'taso', np.round(s.k, 3), 'poikkeama', round(s.virhe, 2))
    def uv(s, X): e = X - s.C; return e@s.S, e@s.A, e@s.N
    def raja(s, u, v): # the outline of the shader: mm outside the nail
        cr = np.where(v > 0, .10, .34)*u*u/s.w; q = np.abs(np.stack([u, v + np.where(v > 0, cr, -cr)])) - np.array([[s.w], [s.l]]) + 2.2; return np.linalg.norm(np.maximum(q, 0), axis=0) + np.minimum(q.max(0), 0) - 2.2
    def muotoile(s, X, d): # the field with the nail in it
        u, v, h = s.uv(X); m = (np.abs(u) < s.w + 5) & (np.abs(v) < s.l + 5) & (h > -7) & (h < 5) & (np.abs(d) < 5); m = np.flatnonzero(m); u, v, h, o = u[m], v[m], h[m], d[m]; q = s.raja(u, v); st = lambda a, b, t: (lambda x: x*x*(3 - 2*x))(np.clip((t - a)/(b - a), 0, 1))
        top = s.k[0] + s.k[1]*v - s.k[2]*u*u - s.k[3]*v*v; g = np.sqrt(1 + (2*s.k[2]*u)**2); plate = (h - top)/g; end = st(s.l*.45, s.l*.9, v) # end: 1 at the free edge
        near = st(5, 1.5, np.abs(h - top)); big = s.l/7; w = st(.35, -.15, q)*near; fold = (.50*big**.5*(1 - .7*st(.55, .95, np.abs(u)/s.w)*s.sormi)*np.exp(-((q - .95)/.85)**2) - .22*np.exp(-((q - .05)/.32)**2))*(1 - end)*near # the fold of skin stands a little above the plate behind and at the sides
        pulp = .45*np.exp(-((q - .7)/.6)**2)*end*near # under the free edge the skin lies lower
        o = o - fold + pulp; d = d.copy(); d[m] = o*(1 - w) + (plate - .10*end)*w; return d
