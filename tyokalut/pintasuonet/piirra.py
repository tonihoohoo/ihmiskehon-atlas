# Draws the veins that the picture of the surface veins (site/data/pinta.muoto.json) lacks: foot, back of the hand, neck and temple.
# python3 piirra.py <raw> <site> : raw has the skin FMA7163.v (float32 mm) and FMA7163.f (uint32), see pura.mjs. Run it on the original file only: git show 52c84f1:site/data/pinta.muoto.json
# The arch of the foot, the starts of the cephalic and basilic vein, the external jugular and the temporal vein follow the veins of the model; the smaller branches follow general anatomical knowledge and are not measured.
import sys, json, gzip, base64, struct, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, maximum_filter
from skimage.morphology import skeletonize
RAW, SITE = sys.argv[1:3]; FILE = SITE + '/data/pinta.muoto.json'; rng = np.random.default_rng(7)
V = np.fromfile(RAW + '/FMA7163.v', '<f4').reshape(-1, 3).astype(float); F = np.fromfile(RAW + '/FMA7163.f', '<u4').reshape(-1, 3)

# ---- the file ----
J = json.load(open(FILE)); b = gzip.decompress(base64.b64decode(J['data'])); n = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4+n]); at = 4 + n
if len(H['k']) != 3: sys.exit('Kartta on jo täydennetty.')
def plane(w, r):
    global at
    s = np.frombuffer(b, np.uint8, w*r, at).reshape(r, w).astype(int) - 128; at += w*r; return (np.cumsum(np.cumsum(s, 1), 0) & 255).astype(np.uint8)
def coded(A):
    A = A.astype(int); d = A.copy(); d[1:] -= A[:-1]; e = d.copy(); e[:, 1:] -= d[:, :-1]; return ((e + 128) & 255).astype(np.uint8).tobytes()
K = [[c, [plane(c['w'], c['h']), plane(c['w'], c['h']), plane(c['w']//2, c['h']//2), plane(c['w']//2, c['h']//2)]] for c in H['k']]
ZERO = round(-H['r'][0]/H['r'][1])
def higher(c, P, z1): # more rows on top, empty
    step = (c['z1'] - c['z0'])/c['h']; more = round((z1 - c['z1'])/step/2)*2; c['h'] += more; c['z1'] = c['z0'] + c['h']*step
    return [np.vstack([A, np.full((more >> (i > 1), A.shape[1]), [ZERO, 0, 128, 128][i], np.uint8)]) for i, A in enumerate(P)]
K[0][1] = higher(*K[0], 1640)
foot = dict(n='footL', w=144, h=220, z0=-245.0, z1=-69.0, x0=35.0, x1=150.2); K.append([foot, [np.full((220, 144), ZERO, np.uint8), np.zeros((220, 144), np.uint8), np.full((110, 72), 128, np.uint8), np.full((110, 72), 128, np.uint8)]]) # seen from above: z0 and z1 are y

def uv(k, q): # place on the chart, as ruv() in ydin.js
    c = K[k][0]
    if k == 3: return (q[:, 0] - c['x0'])/(c['x1'] - c['x0']), (q[:, 1] - c['z0'])/(c['z1'] - c['z0'])
    t = q[:, 2]/700 - 1; x, y = q[:, 0] - np.polyval(c['cx'], t), q[:, 1] - np.polyval(c['cy'], t); return np.arctan2(x, -y)/(2*np.pi) + .5, (q[:, 2] - c['z0'])/(c['z1'] - c['z0'])

# ---- the skin of each region ----
C = V[F].mean(1); Nf = np.cross(V[F][:, 1] - V[F][:, 0], V[F][:, 2] - V[F][:, 0]); Nf /= np.linalg.norm(Nf, axis=1)[:, None] + 1e-12
def skin(m, count):
    s, i = trimesh.sample.sample_surface(trimesh.Trimesh(V, F[m], process=False), count, seed=3); return s, Nf[np.where(m)[0][i]]
SK = {'jalka':skin((C[:, 0] > 0) & (C[:, 2] < 180), 1500000), 'kasi':skin((C[:, 0] > 195) & (C[:, 2] < 900), 1500000), 'paa':skin(C[:, 2] > 1340, 3000000),
  'vartalo':skin((C[:, 2] > 760) & (C[:, 2] < 1440) & (abs(C[:, 0]) < np.interp(C[:, 2], (1000, 1200, 1300), (165, 180, 215))), 1500000), 'kasivarsi':skin((C[:, 0] > 130) & (C[:, 2] > 680) & (C[:, 0] > np.interp(C[:, 2], (850, 1000, 1060, 1150), (195, 160, 145, 130))), 1500000), 'raaja':skin((C[:, 0] > 3) & (C[:, 2] < 970) & (C[:, 0] < 190), 2000000)}
OUTWARD = np.sign(np.sum(Nf*(C - np.array([0, -85, 0]))*[1, 1, 0], 1)[(C[:, 2] > 1000) & (abs(C[:, 0]) < 100)].sum()) # which way the triangles look

# ---- the ways: points on a flat view, width in mm, strength ----
top = [ # foot from above: x, y
 (4.0, 1, [(60,-78),(60,-92),(62,-106),(67,-120),(74,-133),(83,-143),(92,-148),(101,-143),(107,-133),(111,-120),(112,-107),(111,-95),(108,-84)]), # the dorsal arch and the two edge veins
 (3.3, 1, [(83,-143),(81,-157),(84,-171),(87,-187)]), (2.9, 1, [(94,-148),(96,-160),(101,-173),(103,-184)]), (2.9, 1, [(103,-140),(109,-154),(112,-167),(116,-179)]), (2.7, .95, [(110,-126),(117,-141),(121,-155),(127,-168)]),
 (2.9, .95, [(67,-120),(60,-134),(59,-149),(62,-165),(66,-181),(72,-198)]), (2.3, .80, [(59,-149),(70,-151),(81,-157)]), (2.1, .75, [(96,-160),(103,-159),(109,-154)]), (2.2, .75, [(112,-107),(122,-120),(129,-136),(133,-151)]),
 (2.8, .95, [(74,-133),(79,-118),(77,-105),(72,-94),(70,-84)]), (2.4, .80, [(101,-143),(96,-126),(89,-113),(78,-111)]), (2.2, .75, [(96,-126),(104,-114),(112,-107)])]
back = [ # hand from behind: x, z
 (3.0, 1, [(236,739),(238,755),(240,772),(236,788),(232,803),(229,822),(227,843)]), (2.5, .9, [(256,733),(254,748),(249,761),(240,772)]), (2.3, .85, [(254,748),(258,766),(263,782),(269,799),(272,816),(270,835),(269,852)]),
 (2.5, .9, [(279,733),(277,748),(272,765),(263,782)]), (3.0, 1, [(300,759),(294,771),(286,782),(278,795),(272,816)]), (1.7, .65, [(277,748),(286,757),(294,771)]), (1.6, .6, [(238,755),(246,750),(254,748)]), (1.9, .7, [(240,772),(247,788),(250,806),(248,826),(250,846)])]
side = [ # neck and temple from the side: y, z
 (4.0, .62, [(-101,1464),(-98,1442),(-96,1422),(-100,1404),(-104,1388),(-108,1372)]), (2.2, .45, [(-103,1545),(-106,1560),(-97,1572),(-90,1583),(-89,1597)]), (2.0, .5, [(-106,1560),(-117,1563),(-130,1571),(-141,1583)])]
front = [(2.4, .45, [(9,1424),(12,1405),(11,1388),(15,1372)])] # front of the neck: x, z
def curve(P, amp=.6): # smooth line through the points, slightly winding
    P = np.array(P, float); Q = np.vstack([2*P[0] - P[1], P, 2*P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, max(2, int(np.linalg.norm(Q[i+1] - Q[i])/.4)), endpoint=False)[:, None]; a, p, q, r = Q[i-1:i+3]; o.append(.5*(2*p + (q - a)*t + (2*a - 5*p + 4*q - r)*t**2 + (3*p - a - 3*q + r)*t**3))
    o = np.vstack(o + [P[-1:]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]; g = np.gradient(o, axis=0); g = np.stack([-g[:, 1], g[:, 0]], 1)/np.linalg.norm(g, axis=1)[:, None]; a, c = rng.uniform(0, 6.28, 2)
    return o + g*(amp*(np.sin(s/5.1 + a) + .6*np.sin(s/2.7 + c))*np.clip(np.minimum(s, s[-1] - s)/6, 0, 1))[:, None], s/s[-1]
LINES = {k:[] for k in SK}
def lay(k, L, ax, d, keep=lambda s: np.ones(len(s), bool)): # onto the skin that is seen from the direction d
    s, nr = SK[k]; m = keep(s) & (nr@np.array(d, float)*OUTWARD > .12); s = s[m]; t = cKDTree(s[:, ax]); deep = s@np.array(d, float)
    for w, a, P in L:
        c, u = curve(P, .3 if w > 3.5 else .6); i = t.query(c, k=24)[1]; j = i[np.arange(len(c)), np.argmax(deep[i], 1)]; LINES[k].append((np.stack([gaussian_filter(s[j][:, x], 3, mode='nearest') for x in range(3)], 1), w, a, u))
lay('jalka', top, [0, 1], (0, 0, 1), lambda s: s[:, 2] < 125); lay('kasi', back, [0, 2], (0, 1, 0)); lay('paa', side, [1, 2], (1, 0, 0)); lay('paa', [(w, .9*a, [(y + 2, z + 1) for y, z in P]) for w, a, P in side], [1, 2], (-1, 0, 0)); lay('paa', front, [0, 2], (0, -1, 0)); lay('paa', [(w, .8*a, [(-x - 1.5, z) for x, z in P]) for w, a, P in front], [0, 2], (0, -1, 0))

# ---- onto the charts ----
def paint(k, reg, own=None, only=None):
    c, P = K[k]; s, _ = SK[reg]; s = s if only is None else s[only(s)]; val = np.zeros(len(s))
    for pts, w, a, u in LINES[reg]:
        d, i = cKDTree(pts).query(s, distance_upper_bound=2.2*w); m = np.isfinite(d); r = w*.62; val[m] = np.maximum(val[m], a*np.exp(-(d[m]/r)**2)*(1 - .35*np.abs(2*u[i[m]] - 1)**4))
    if own is not None: val = val*own(s)
    x, y = uv(k, s); g = (y > 0) & (y < 1) & (x > 0) & (x < 1); x, y = x[g]*c['w'] - .5, y[g]*c['h'] - .5; num, den = np.zeros((c['h'], c['w'])), np.zeros((c['h'], c['w'])); fx, fy = np.floor(x).astype(int), np.floor(y).astype(int)
    for dx in (0, 1):
        for dy in (0, 1):
            wt = np.abs(1 - dx - (x - fx))*np.abs(1 - dy - (y - fy)); X, Y = (fx + dx) % c['w'], np.clip(fy + dy, 0, c['h'] - 1); np.add.at(num, (Y, X), wt*val[g]); np.add.at(den, (Y, X), wt)
    return np.where(den > .05, num/np.maximum(den, .05), 0)
sm = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))
rows = lambda c: (c['z0'] + (np.arange(c['h']) + .5)*(c['z1'] - c['z0'])/c['h'])[:, None]
def put(k, old, new): K[k][1][1] = np.clip(np.round(np.maximum(K[k][1][1]*old, 255*new)), 0, 255).astype(np.uint8)
# The old veins were 8-10 mm wide. Their middle lines are kept and drawn as wide as real ones: a visible vein of the elbow is 3.0 mm wide and 1.5 mm deep, and deeper than 1.9 mm none is seen (Matsumoto 2025, PMC12064190).
# The upper half of the scale shows on any man, the lower half only when there is little fat (ydin.js, rtx): how much of a vein is seen where is an estimate from its depth
ramp = lambda x, *p: np.interp(x, *zip(*p))
def strength(k, p, main): # p: place in mm; the great saphenous vein lies deep in the thigh and near the skin at the ankle, that of the upper arm under fat on the inner side
    x, y, z = p.T
    if k == 0: return np.full(len(p), .45)
    if k == 1: a = ramp(z, (840, .92), (1060, .92), (1120, .78), (1230, .68), (1300, .5)); a = np.where((z > 1090) & (y > -78), np.minimum(a, .52), a) # the basilic vein goes deep above the elbow
    else: a = np.where(y > -60, ramp(z, (30, .8), (130, .7), (300, .58), (420, .5)), ramp(z, (40, .95), (120, .88), (200, .7), (330, .6), (420, .52), (520, .45)))
    return np.where(main, a, .5 + (a - .5)*.55)
def thin(k, reg):
    c, P = K[k]; old = P[1].astype(float); w, h = c['w'], c['h']; s, _ = SK[reg]; x, y = uv(k, s); g = (y > 0) & (y < 1); s = s[g]; X = (x[g]*w).astype(int) % w; Y = (y[g]*h).astype(int); den = np.zeros((h, w)); pos = np.zeros((h, w, 3)); np.add.at(den, (Y, X), 1); np.add.at(pos, (Y, X), s)
    fill = gaussian_filter(den, 1, mode=('nearest', 'wrap')); pos = np.stack([gaussian_filter(pos[..., i], 1, mode=('nearest', 'wrap')) for i in range(3)], -1)/np.maximum(fill, 1e-6)[..., None]; good = fill > 1e-3
    soft = gaussian_filter(old, .8, mode=('nearest', 'wrap')); wide = np.tile(soft > 55, (1, 3)); sk = skeletonize(wide)[:, w:2*w] & good; j, i = np.nonzero(sk); q = pos[j, i]; peak = maximum_filter(soft, 5, mode=('nearest', 'wrap'))[j, i]
    t = cKDTree(q); q = np.stack([q[n].mean(0) for n in t.query_ball_point(q, 9)]); lone = np.array([len(n) for n in t.query_ball_point(q, 14)]) >= 5; q, peak = q[lone], peak[lone]; t = cKDTree(q); e = t.query_pairs(5.5, output_type='ndarray') # middle line, smoothed; crumbs are left out
    u = np.linspace(0, 1, 6)[:, None, None]; pts = (q[e[:, 0]]*(1 - u) + q[e[:, 1]]*u).reshape(-1, 3); main = np.tile(np.minimum(peak[e[:, 0]], peak[e[:, 1]]) > 200, 6); a = strength(k, pts, main); r = np.where(main, 3.0, 2.4); new = np.zeros((h, w)); at = pos[good]
    v = np.zeros(len(at)); d, n = cKDTree(pts).query(at, k=12, distance_upper_bound=8); ok = np.isfinite(d); n = np.where(ok, n, 0); v = np.max(np.where(ok, a[n]*np.exp(-(d/r[n])**2), 0), 1); new[good] = v; P[1] = np.round(255*new).astype(np.uint8)
for k, reg in ((0, 'vartalo'), (1, 'kasivarsi'), (2, 'raaja')): thin(k, reg)
put(3, 1, paint(3, 'jalka', lambda s: sm(3, 9, s[:, 2])*sm(-75, -84, s[:, 1]), lambda s: (s[:, 2] > 5) & (s[:, 2] < 125)))
c = K[2][0]; th = (np.arange(c['w']) + .5)/c['w'] - .5; ahead = np.cos(2*np.pi*th)[None]; put(2, 1 - (1 - sm(80, 100, rows(c)))*sm(.35, .75, ahead), paint(2, 'jalka', lambda s: s[:, 1] > -125)) # in front of the ankle the new ways replace the old ones
put(1, sm(826, 846, rows(K[1][0])), paint(1, 'kasi')); put(0, 1, paint(0, 'paa'))

H['k'] = [c for c, _ in K]; h = json.dumps(H, separators=(',', ':')).encode(); raw = struct.pack('<I', len(h)) + h + b''.join(coded(A) for _, P in K for A in P); J['tavut'] = len(raw); J['data'] = base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()
open(FILE, 'w').write(json.dumps(J, ensure_ascii=False, separators=(',', ':'))); print('tavuja', len(raw), 'tiedosto', len(J['data']))
