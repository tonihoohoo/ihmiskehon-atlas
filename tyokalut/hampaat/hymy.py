"""Front teeth with a natural crown: python3 hymy.py <folder from lue.mjs> <out>
The root, the place on the arch and the meeting points between the teeth are those of the model. The crown between them is shaped by general knowledge of anatomy:
straight edge with rounded corners (the outer one rounder), meeting point low near the edge, sides that narrow towards the gum, a front that bulges most near the gum, and a hollow back.
Widths follow from the meeting points: about 8.6, 7.2 and 8.0 mm, which agrees with men in PMC6345900 (8.8, 6.8, 7.9 mm)."""
import json, os, sys
import numpy as np, trimesh, igl
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
SRC, OUT = sys.argv[1], sys.argv[-1]; os.makedirs(OUT, exist_ok=True)
read = lambda i: json.load(open(f'{SRC}/{i}.json'))
MID = -.66 # the middle line of the teeth
# meeting points on the left side (x from the middle line, y), and the teeth between them
UP = [(0, -185.9), (8.22, -183.5), (14.26, -179.6), (18.67, -172.85)]; LO = [(0, -179.3), (5.46, -179.0), (10.06, -177.2), (14.35, -171.9)]
# tip: height of the edge; neck: length of the crown; hc: how far from the edge the sides meet the neighbours (inner, outer); p: how square the corners are; drop: how much the edge falls back from a point, mm; fat: bulge of the front; edge: thickness of the edge
T = {'I1':dict(tip=1464.9, neck=10.4, hc=(1.7, 2.3), p=(11, 6.5), fat=.50, edge=1.15), 'I2':dict(tip=1465.55, neck=9.7, hc=(2.0, 2.6), p=(7.5, 4.6), fat=.48, edge=1.1), 'C':dict(tip=1465.0, neck=10.4, hc=(2.9, 3.6), p=(1.75, 1.6), fat=.62, edge=1.7),
     'i1':dict(tip=1466.0, neck=8.4, hc=(1.5, 1.6), p=(12, 10), fat=.30, edge=1.05), 'i2':dict(tip=1465.95, neck=8.6, hc=(1.6, 2.0), p=(11, 7), fat=.32, edge=1.1), 'c':dict(tip=1466.3, neck=9.6, hc=(2.6, 3.3), p=(1.8, 1.6), fat=.50, edge=1.6)}
TEETH = [('FMA55682', 'I1', 1, 0), ('FMA55683', 'I2', 1, 1), ('FMA55799', 'C', 1, 2), ('FMA55681', 'I1', -1, 0), ('FMA55680', 'I2', -1, 1), ('FMA55798', 'C', -1, 2), ('FMA57143', 'i1', 1, 0), ('FMA57141', 'i2', 1, 1), ('FMA55687', 'c', 1, 2), ('FMA57142', 'i1', -1, 0), ('FMA57140', 'i2', -1, 1), ('FMA55686', 'c', -1, 2)]
K = 60; FI = np.arange(K)/K*2*np.pi
ss = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a)/(b - a), 0, 1))

cut = lambda m, h: trimesh.intersections.mesh_plane(m, [0, 0, 1], [0, 0, max(h, 2.5)])[:, :, :2] # pieces of the outline at a height

def tooth(i, kind, side, k):
    q = T[kind]; up = kind[0].isupper(); A = UP if up else LO; s = 1 if up else -1; o = read(i); X = np.array(o['x']).reshape(-1, 3); F = np.array(o['t']).reshape(-1, 3); w, inv = np.unique(X.round(3), axis=0, return_inverse=True); inv = inv.ravel(); G = inv[F]; G = G[(G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2])]; M = trimesh.Trimesh(w, G, process=False)
    a, b = (np.array([MID + side*x, y]) for x, y in A[k:k+2]); c = (a + b)/2; half = np.linalg.norm(b - a)/2 - .02; t = (b - a)/np.linalg.norm(b - a); n = np.array([t[1], -t[0]]); n = n if n[1] < 0 else -n # t outwards along the arch, n forwards
    loc = np.stack([(w[:, :2] - c)@t, (w[:, :2] - c)@n, (w[:, 2] - q['tip'])*s], 1); m = trimesh.Trimesh(loc, G, process=False); top = loc[:, 2].max(); N = q['neck']
    H = np.concatenate([[.0, .14, .3, .5], np.arange(.7, 4, .33), np.arange(4, N*1.25, .5), np.arange(N*1.25, top - 1.0, .9), [top - .7, top - .35]])
    # the old tooth: distance of its side from the middle of each slice, seen round
    old = np.zeros((len(H), K)); mid = np.zeros((len(H), 2))
    for j, h in enumerate(H):
        P = cut(m, h).reshape(-1, 2); g = (P.max(0) + P.min(0))/2; mid[j] = g
    mid = gaussian_filter1d(mid, 1.2, axis=0, mode='nearest')
    for j, h in enumerate(H):
        segs = cut(m, h) - mid[j]
        for f, fi in enumerate(FI):
            d = np.array([np.cos(fi), np.sin(fi)]); e = segs[:, 1] - segs[:, 0]; den = d[0]*e[:, 1] - d[1]*e[:, 0]; den = np.where(abs(den) < 1e-9, 1e-9, den); r = (segs[:, 0, 0]*e[:, 1] - segs[:, 0, 1]*e[:, 0])/den; u = (segs[:, 0, 0]*d[1] - segs[:, 0, 1]*d[0])/den; ok = (u >= -1e-6) & (u <= 1 + 1e-6) & (r > 0); old[j, f] = r[ok].max() if ok.any() else np.nan
        row = old[j]; bad = np.isnan(row); row[bad] = np.interp(np.where(bad)[0], np.where(~bad)[0], row[~bad], period=K)
    old = gaussian_filter1d(gaussian_filter1d(old, 1.1, axis=1, mode='wrap'), .9, axis=0, mode='nearest'); jn = np.argmin(abs(H - N)); R = lambda j, fi: np.interp(fi % (2*np.pi), np.append(FI, 2*np.pi), np.append(old[j], old[j][0]))
    wi, wo = R(jn, np.pi) - mid[jn, 0], R(jn, 0) + mid[jn, 0]; fn, bn = mid[jn, 1] + R(jn, np.pi/2), mid[jn, 1] - R(jn, 3*np.pi/2) # half widths at the neck, its front and back
    ed = np.argsort(loc[:, 2])[:12]; e0 = loc[ed, 1].mean() + .25 # the edge stays where it was, forwards
    V = []; h_ = np.maximum(H, 0)
    for j, h in enumerate(H):
        if j == 0: ring_h = .0
        v = np.clip(h/N, 0, 1.3); S = []
        for hc, p, wn in ((q['hc'][0], q['p'][0], wi), (q['hc'][1], q['p'][1], wo)): # how far the tooth reaches inwards and outwards at this height
            x = max(h, .02)/hc; S.append(half*(x**(1/p) if p > 2 else 1 - (1 - min(x, 1))**p*1. if False else min(1, x**(1/p))) if x < 1 else half - (half - wn)*min(1, max(0, h - hc - .16*N)/(N*.84 - hc))**1.9)
        cusp = kind in 'Cc'; co, si = np.cos(FI), np.sin(FI); x = np.where(co < 0, -S[0], S[1])*np.sign(co)*np.sign(co)*abs(co)**.92; u = abs(x)/half; ph = abs(co)
        rim = np.where(co < 0, q['hc'][0]*np.minimum(u, 1)**q['p'][0], q['hc'][1]*np.minimum(u, 1)**q['p'][1]); hs = np.where(co < 0, *q['hc']); d = np.maximum(h - rim*(1 - ss(.5*hs, 2.3*hs, h)), 0) # depth under the edge, which is lower at the corners
        thick = lambda d: (q['edge'] + (fn - bn - q['edge'])*np.clip(d/N, 0, 1.3)**(1.35 if not cusp else 1.05))*np.sqrt(1 - (1 - np.minimum(1, d/.8))**2)
        front = e0 + q['edge']/2 + (fn - e0 - q['edge']/2)*v**.9 + q['fat']*4*v*(1 - min(v, 1))*(.75 + .5*v); depth = thick(d) if h > 0 else np.full(K, .02); m0 = front - thick(np.array(max(h, .02)))/2; bow = 2.5 if not cusp else 2.1; mm = m0*(1 - u**bow) + .15*(m0 > 0)*u**bow
        shut = (1 - np.minimum(ph, 1)**3.4)**(1/2.1); half_t = depth/2*shut; lean = np.where(si > 0, 1, 1); y = mm + np.sign(si)*half_t*lean + (thick(np.array(max(h, .02))) - depth)*.28*(1 - u**2) # the front stays, the back gives way
        if h < N and not cusp: y = y - np.where(si > 0, .07*np.exp(-((np.abs(x/half) - .36)/.13)**2)*ss(.3, 1.5, h)*(1 - ss(N*.4, N*.75, h)), 0) # two faint hollows down the front
        if cusp: y = y + np.where(si > 0, .16*np.exp(-(x/half/.22)**2)*ss(.5, 2, h)*(1 - ss(N*.5, N*.95, h)), 0) # the ridge of the canine
        new = np.stack([x, y], 1); oldp = mid[j] + np.stack([old[j]*np.cos(FI), old[j]*np.sin(FI)], 1)
        ang = np.arctan2(new[:, 1] - mid[j, 1], new[:, 0] - mid[j, 0]); oa = mid[j] + R(j, ang)[:, None]*np.stack([np.cos(ang), np.sin(ang)], 1); z = ss(N*.72, N*1.06, h); V.append(np.column_stack([new*(1 - z) + (oa if z < 1 else oldp)*z, np.full(K, h)]))
    V = np.array(V); V[:, :, :2] = np.where(np.arange(len(H))[:, None, None] > 0, V[:, :, :2], V[:, :, :2]); n_ = len(H); c0 = V[0].mean(0); c0[2] = -.02; tipv = loc[loc[:, 2].argmax()]; Y = np.concatenate([V.reshape(-1, 3), [c0, tipv]])
    I = []; idx = lambda j, f: j*K + f % K
    for j in range(n_ - 1):
        for f in range(K): I += [[idx(j, f), idx(j, f + 1), idx(j + 1, f)], [idx(j, f + 1), idx(j + 1, f + 1), idx(j + 1, f)]]
    for f in range(K): I += [[n_*K, idx(0, f + 1), idx(0, f)], [n_*K + 1, idx(n_ - 1, f), idx(n_ - 1, f + 1)]]
    I = np.array(I); W = np.column_stack([c + Y[:, :1]*t + Y[:, 1:2]*n, q['tip'] + s*Y[:, 2]])
    vol = np.einsum('ij,ij->', np.cross(W[I[:, 0]], W[I[:, 1]]), W[I[:, 2]]); I = I if vol > 0 else I[:, ::-1]
    return o, X, F, W, I
NOTE = dict(kruunu='Kruunun muoto perustuu yleiseen anatomiseen tietoon, eikä sitä ole mitattu.', hammas='Pinta on tasoitettu laskemalla, eikä sitä ole mitattu uudelleen.', kieli='Pinnan muoto ja keskiuurre perustuvat yleiseen anatomiseen tietoon, eikä niitä ole mitattu.')
def write(o, X, W, I, note=''):
    t = dict(d=o['d'] + ' ' + NOTE[note]) if note and NOTE[note] not in o['d'] else {}
    j = cKDTree(X).query(W)[1]; raw = np.array(o['u'], np.uint8).reshape(-1, 16)[j].copy(); w = np.array(o['w'], np.uint8).reshape(-1, 8)[j]; raw[:, :6] = np.round((W - o['lo'])/o['sc']*65535).astype('<u2').view(np.uint8).reshape(-1, 6); N = np.nan_to_num(np.array(igl.per_vertex_normals(W, I.astype(np.int64)))); raw[:, 8:11] = np.round(N*127).astype(np.int8).view(np.uint8)
    json.dump(dict(id=o['id'], V=W.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=w.ravel().tolist(), F=I.ravel().tolist(), virhe=[float(os.environ.get("VIRHE", 0)), .12], t=t), open(f"{OUT}/{o['id']}.json", 'w'))
def beside(W, I, other, gap=.05): # a soft dent, so that the tooth only touches its neighbour
    from ien import weld
    v, f = weld(read(other)); f = f.astype(np.int64)
    for _ in range(6):
        sd = igl.signed_distance(W, v, f, igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]; m = sd < gap
        if not m.any(): break
        k = np.where(m)[0][sd[m].argmin()]; N = np.array(igl.per_vertex_normals(W, I.astype(np.int64)))[k]; W = W - N*(gap - sd[k])*np.exp(-(np.linalg.norm(W - W[k], axis=1)/1.6)**2)[:, None]
    return W
if __name__ == '__main__':
    for i, kind, side, k in TEETH:
        o, X, F, W, I = tooth(i, kind, side, k); write(o, X, W, I, 'kruunu'); m = trimesh.Trimesh(W, I); print(i, o['n'], o['e'], len(W), 'umpinainen' if m.is_watertight else 'AUKI', W.min(0).round(1), W.max(0).round(1), 'tilavuus %.2f' % (m.volume/1000), flush=True)
    from ien import smooth
    for i in ['FMA55688', 'FMA55689', 'FMA55690', 'FMA55691', 'FMA55697', 'FMA55698', 'FMA55699', 'FMA55700', 'FMA55692', 'FMA55693', 'FMA55694', 'FMA55695', 'FMA55703', 'FMA55704', 'FMA55705', 'FMA55706']: o = read(i); W, I = smooth(o); W = W if i != 'FMA55704' else beside(W, I, 'hammas_second_premolar_lower_kiille_L'); write(o, np.array(o['x']).reshape(-1, 3), W, I, 'hammas'); print(i, o['n'], o['e'], len(W))
