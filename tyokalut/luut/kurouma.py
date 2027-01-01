# Places where a vessel or nerve is pinched or wrung thin between two wider stretches (issue 189): RAW=raw/ python3 tyokalut/luut/kurouma.py [id …]
# Lists: id, name, side, width there as a share of the width beside it, radius of the neighbours in mm, place. The widest ball that fits in the old surface near the way is compared with those within 14 mm on both sides.
# A fork or a bend can be on the list although it is in order, so look at each place. suoni.py draws a wrung vessel round again. OSUUS=.5 and LEVEYS=.9 are the limits.
import sys, os, io, contextlib, numpy as np, igl
from concurrent.futures import ProcessPoolExecutor
import suoni
from suoni import K
SHARE, WIDE, NEAR = float(os.environ.get('OSUUS', .5)), float(os.environ.get('LEVEYS', .9)), 14
def one(i):
    try:
        with contextlib.redirect_stdout(io.StringIO()): W = suoni.read(i)
    except Exception: return i, None
    X, F, _ = suoni.mesh(i); X, F, found = X.astype(float), F.astype(np.int64), []
    for p, q in W:
        o = np.vstack([p + np.array(d)*q.mean()*.35 for d in ((0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]); r = -igl.signed_distance(o, X, F, sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0].reshape(7, -1).min(0)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        for k in range(len(p)):
            a, b = r[(s < s[k]) & (s > s[k] - NEAR)], r[(s > s[k]) & (s < s[k] + NEAR)]
            if min(len(a), len(b)) < 3 or min(s[k], s[-1] - s[k]) < 3: continue
            w = min(np.percentile(a, 80), np.percentile(b, 80))
            if w >= WIDE and r[k] < SHARE*w: found.append((r[k]/w, w, p[k]))
    out = []
    for f in sorted(found, key=lambda f: f[0]):
        if all(np.linalg.norm(f[2] - g[2]) > 12 for g in out): out.append(f)
    return i, out
if __name__ == '__main__':
    ids = sys.argv[1:] or [k for k, o in K.P.items() if o['s'] in ('artery', 'vein', 'nerve') and o['v'] < 12000 and not k.startswith(('BP', 'FMA'))]; n = 0
    with ProcessPoolExecutor(4) as E:
        for i, out in E.map(one, ids):
            if out is None: print(i, K.P[i]['n'], 'kulkua ei voi lukea'); continue
            for a, w, c in out: n += 1; print(i, K.P[i]['n'], K.P[i].get('e') or '', '%.2f %.1f' % (a, w), ','.join('%.0f' % v for v in c))
    print('kuroumia', n)
