"""Moves the three gluteal muscles to the shape they have in measured people: python3 pakarat.py <work folder> <vertailu-pakarat.npz>, after paikat.py.

vertailu-pakarat.npz holds five men who were scanned twice on the same day, on their back and on their front, turned and scaled to the hip bones of the model
(CT COLONOGRAPHY, 10.7937/K9/TCIA.2015.NWTESAY1, CC BY 3.0). Lying on the back flattens the buttock, lying on the front lets it hang the other way,
so the mean of the two is used: a standing person is neither. Reads and writes <work folder>/x_paikat."""
import multiprocessing as mp, sys, time
import numpy as np
W, DATA = sys.argv[1:3]; sys.argv = [sys.argv[0], W]
import paikat as P # noqa
from paikat import cut, edt, fill, gaussian_filter # noqa
P.NAMES = ['Iso pakaralihas', 'Keskimmäinen pakaralihas', 'Pieni pakaralihas']; SIZE = np.array([1.05, 1., 1.25]) # how much larger than in these men, by the target sizes
Q = dict(np.load(DATA)); H = P.H = float(Q['H']); t0 = time.time()
class Box:
    def __init__(s, lo, n): s.lo, s.n = lo, n; s.c = np.stack(np.meshgrid(*[np.arange(q) for q in n], indexing='ij'), -1)*H + H/2 + lo
def side(e):
    M, T, X0 = ALL; mir = np.array([1. if e == 'L' else -1., 1, 1]); X = np.fromfile(W + '/x_paikat').reshape(-1, 3)*mir; K = [k for k in Q if len(k) > 3]; g = Box(Q['LO'], np.array(Q[K[0]].shape)); fars, areas, seen = [], [], []
    def shape(pick):
        f = np.zeros(tuple(g.n), np.float32); [fill(X[cut(m)], T[m['f0']:m['f0'] + m['f']], g.lo, H, *g.n, f, 1) for m in M if pick(m)]; return f > 0
    for k in K:
        q = Q[k]; fars.append([(edt(q == c) - edt(q != c)) if (q == c).any() else np.full(q.shape, -60.) for c in (1, 2, 3)]); areas.append([(q == c).sum((0, 1)) for c in (1, 2, 3)]); seen.append((q == 9).mean((0, 1)) < .5)
    seen = np.array(seen, float)*1.; n = np.maximum(seen.sum(0), 1); far = np.einsum('kcxyz,kz->cxyz', np.array(fars, np.float32), seen)/n*H; area = np.einsum('kcz,kz->cz', np.array(areas, float), seen)/n*SIZE[:, None]; area = gaussian_filter(area, (0, 2)); use = gaussian_filter((seen.mean(0) > .75).astype(float), 1)
    first = int(np.argmax(use > .5)); use = np.clip((np.arange(g.n[2]) - first - 4)/16, 0, 1); use = use*use*(3 - 2*use)
    for c in range(3): # at each height as large as in people on average
        off = np.zeros(g.n[2]); ok = area[c] >= 4
        for k in np.where(ok)[0]: n_ = int(area[c, k]); off[k] = -np.partition(far[c, :, :, k].ravel(), -n_)[-n_]
        far[c] += gaussian_filter(np.interp(np.arange(len(off)), np.where(ok)[0], off[ok]), 2)
    two = np.partition(far, -2, axis=0); D = np.stack([np.minimum(q, (q - np.where(q >= two[-1], two[-2], two[-1]))/2) for q in far])
    skin = shape(lambda m: m['id'] == 'FMA7163'); deep = (edt(skin) - edt(~skin))*H; D = np.minimum(D, (deep - 5)[None])
    D = np.minimum(D, (edt(~shape(lambda m: m['s'] == 'bone' and m['e'] in (e, '')))*H - 1.5)[None])
    D = np.minimum(D, (edt(~shape(lambda m: m['s'] == 'muscle' and m['e'] == e and m['n'] not in P.NAMES))*H - 1)[None])
    P.KNEE = -1e3; now = X.copy(); soft = np.broadcast_to(use[None, None], tuple(g.n)) * np.clip((g.c[..., 0] - 1)/4, 0, 1); X = P.wrap(X, T, M, D.astype(np.float32), area*H*H, None, g, soft, (use > .5).astype(float), e); P.STAY = [m['n'] for m in M if m['s'] == 'muscle' and m['n'] not in P.NAMES]; X = P.follow(X, now, M, g, soft*np.clip((deep - 2)/8, 0, 1), e) # the other muscles keep their place: these three were cut to leave them room
    mv = np.zeros(len(X), bool)
    for m in M: mv[cut(m)] = m['liikkuu'] and m['e'] in (e, '')
    mv &= now[:, 0] > 0; print(e, 'pakara paikallaan, suurin siirto %.1f mm %.0f s' % (np.linalg.norm(X - now, axis=1).max(), time.time() - t0), flush=True); return mv, (X*mir)[mv]
if __name__ == '__main__':
    ALL = P.load(W); OUT = np.fromfile(W + '/x_paikat').reshape(-1, 3); OUT.tofile(W + '/x_reisi')
    with mp.get_context('fork').Pool(2) as pool:
        for mv, y in pool.imap(side, 'LR'): OUT[mv] = y
    OUT.tofile(W + '/x_paikat')
