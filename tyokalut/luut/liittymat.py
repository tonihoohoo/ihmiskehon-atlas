# Do the parts of the other layers still fit after a change? (issue 182): for every part that moved, what touched it before and does not now, and what has sunk into it.
# python3 tyokalut/luut/liittymat.py siirto.npz [taulukko.json]   (RAW = the model before the change, made by pura.mjs)
# A part that moved in the same change is measured in its new place. Nothing is measured from people.
import sys, os, json, collections, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from saumat import K, weld, inside
LAYER = {'bone':1, 'tooth':1, 'cart':2, 'lig':2, 'muscle':3, 'nerve':4, 'sense':4, 'artery':6, 'vein':6, 'nervep':7, 'lymf':7} # the others: 5, inner organs. As in testit/kerros.mjs
TOUCH, GAP, DEEP, MANY = .3, .5, .5, 3 # mm, mm, mm deeper than before, corners
def run(U):
    out = []; V = {i: weld(i) for i in K.P}; box = {i: (v.min(0), v.max(0)) for i, (v, _) in V.items() if len(v)}
    for b, u in U.items():
        w, g = V[b]; g = g.astype(np.int64); w = w.astype(float); hit = np.linalg.norm(u, axis=1) > .1; lo, hi = w[hit].min(0) - 3, w[hit].max(0) + 3
        for i, (l, h) in box.items():
            if i == b or (l > hi).any() or (h < lo).any(): continue
            v = V[i][0].astype(float); m = ((v > lo) & (v < hi)).all(1)
            if not m.any(): continue
            x = v[m]; y = x + (U[i][m] if i in U else 0); d0 = inside(x, w, g)[0]; d1 = inside(y, w + u, g)[0]; a = (d0 > -TOUCH) & (d1 < -GAP); c = (d1 > DEEP) & (d1 - np.maximum(d0, 0) > DEEP)
            if a.sum() >= MANY: j = np.where(a, -d1, -9).argmax(); out.append(['irtosi', float(-d1[j]), int(a.sum()), round(float(a.sum()/max(1, (d0 > -TOUCH).sum())), 2), i, b, y[j].round().tolist()])
            if c.sum() >= MANY: j = np.where(c, d1 - np.maximum(d0, 0), -9).argmax(); out.append(['sisällä', float(d1[j]), int(c.sum()), round(float(c.mean()), 2), i, b, y[j].round().tolist()])
    return out
if __name__ == '__main__':
    R = sorted(run(dict(np.load(sys.argv[1]))), key=lambda r: (LAYER.get(K.P[r[4]]['s'], 5), r[0], -r[1])); n = lambda i: (K.P[i]['n'] + ' ' + (K.P[i]['e'] or '')).strip()
    for r in R: print(LAYER.get(K.P[r[4]]['s'], 5), r[0], '%.1f mm, %d kohtaa (%d %%)' % (r[1], r[2], 100*r[3]), n(r[4]), '|', n(r[5]), r[6])
    print(len(R), 'kohtaa', dict(collections.Counter(LAYER.get(K.P[r[4]]['s'], 5) for r in R)))
    if len(sys.argv) > 2: json.dump(R, open(sys.argv[2], 'w'), ensure_ascii=False)
