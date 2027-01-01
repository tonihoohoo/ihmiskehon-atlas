# Sharp corners in the course of every vessel and nerve (issue 182): RAW=raw/ python3 tyokalut/luut/mutka.py [luettelo.json]
# A corner is a change of direction of over 65 degrees within about three radii. Many are natural (fingertip arches, kidney, brain, heart, the jugular bulb), so look at each in a picture. To round one: kulma.py, or MUTKA=45 and suoni.py, which draws the part anew.
import sys, os, re, io, json, contextlib, numpy as np
from multiprocessing import Pool
from scipy.spatial import cKDTree
from suoni import K, read, even
def corners(i): # (degrees, point, radius): the direction before and after, each over 1.5 radii (at least 1 mm), with a gap of the same length
    out = []
    with contextlib.redirect_stdout(io.StringIO()): W = read(i)
    for p, q in W:
        if np.linalg.norm(np.diff(p, axis=0), axis=1).sum() < 4 or np.median(q) > 8: continue
        p, q = even(p, q, .25); r = np.median(q); k = max(4, int(round(max(1.5*r, 1)/.25)))
        if len(p) <= 4*k: continue
        u, v = unit2(p[k:-2*k] - p[:-3*k]), unit2(p[3*k:] - p[2*k:-k]); g = np.degrees(np.arccos(np.clip((u*v).sum(1), -1, 1)))
        while g.max() > 65: j = g.argmax(); out.append((round(float(g[j])), p[j + int(1.5*k)].round(1).tolist(), round(float(r), 2))); g[max(0, j - 3*k):j + 3*k] = 0
    return out
unit2 = lambda a: a/(np.linalg.norm(a, axis=1)[:, None] + 1e-9)
def one(i):
    try: return i, corners(i)
    except Exception as e: return i, []
if __name__ == '__main__':
    I = [i for i in K.P if K.P[i]['s'] in ('artery', 'vein', 'nervep') or K.P[i]['s'] == 'nerve' and re.search('ermo|juuret|häntä', K.P[i]['n'])]; I = [i for i in I if len(K.v(i)) > 8]; I = [i for i in I if i in os.environ['VAIN'].split(',')] if os.environ.get('VAIN') else I # VAIN="id,id": only these parts
    with Pool(4) as pool: R = pool.map(one, I, chunksize=1)
    near = lambda i, c, r: [k for k in I if k != i and (K.v(k).min(0) < np.array(c) + 2).all() and (K.v(k).max(0) > np.array(c) - 2).all() and cKDTree(K.v(k)).query(c)[0] < max(1.2, r) + 1]
    n = sum(map(len, [o for _, o in R])); R = [(i, [z for z in o if z[0] < 75 or not near(i, z[1], z[2])]) for i, o in R] if not os.environ.get('KAIKKI') else R; print(n - sum(len(o) for _, o in R), 'kulmaa on toisen suonen tai hermon kohdalla, josta haarat lähtevät (KAIKKI=1 näyttää)') # the two branches leave from there
    Z = sorted(((a, K.P[i]['n'], i, c, r) for i, o in R for a, c, r in o), key=lambda z: -z[0]); print(len(Z), 'jyrkkää mutkaa'); [print(*z) for z in Z]
    if len(sys.argv) > 1: json.dump([dict(laji='mutka', aste=a, nimi=n, id=i, kohta=c, sade=r) for a, n, i, c, r in Z], open(sys.argv[1], 'w'), ensure_ascii=False)
