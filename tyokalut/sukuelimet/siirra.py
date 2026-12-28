"""Moves the skin of the genital region made by iho.py into the present skin of the site, whose other regions may have changed since: python siirra.py <raw folder of the present site>  (iho_ulos.json -> siirto/FMA7163.json)
Triangles whose middle lies in the box come from the new skin, all others stay. Stops if the two do not fit together; a second run changes nothing."""
import sys
from kirjasto import *
ID = 'FMA7163'; k = Keho(sys.argv[1].rstrip('/') + '/'); z = json.load(open(TYO + 'iho_ulos.json')); A = lambda n, w, t: np.array(z[n], t).reshape(-1, w); V, R, W, F, F1 = A('V', 3, float), A('raw', 16, np.uint8), A('W', 8, np.uint8), A('F', 3, int), A('F1', 3, int); v, r, w = k.v(ID), k.r(ID), k.w(ID)
def sisalla(v, f): c = v[f].mean(1); return (abs(c[:, 0]) < 95) & (c[:, 1] < 30) & (c[:, 2] > 640) & (c[:, 2] < 860)
out = []; us, ul = set(), set()
for new, old in ((F, k.f(ID)), (F1, k.j(ID))): a, b = new[sisalla(V, new)], old[~sisalla(v, old)]; us |= set(a.ravel()); ul |= set(b.ravel()); out.append(np.r_[b, a])
us, ul = np.array(sorted(us)), np.array(sorted(ul)); yht = np.intersect1d(us, ul); assert ul.max() < len(V) and np.abs(v[yht] - V[yht]).max() < .03, 'reuna ei täsmää'
n = len(V); X, RR, WW = V.copy(), R.copy(), W.copy(); X[ul], RR[ul], WW[ul] = v[ul], r[ul], w[ul]
def reuna(f): # edges without a partner; places instead of numbers, because the skin has seams
    q = np.unique(np.round(X/.05), axis=0, return_inverse=True)[1].ravel()[f]; e = np.sort(np.r_[q[:, :2], q[:, 1:], q[:, [2, 0]]], 1); e = e[e[:, 0] != e[:, 1]]; c = np.unique(e, axis=0, return_counts=True)[1]; return int((c == 1).sum())
os.makedirs(TYO + 'siirto', exist_ok=True); json.dump(dict(id=ID, V=X.round(4).ravel().tolist(), raw=RR.ravel().tolist(), W=WW.ravel().tolist(), F=out[0].ravel().tolist(), F1=out[1].ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(TYO + 'siirto/FMA7163.json', 'w'))
print('ihon kolmiot', [len(q) for q in out], 'pisteitä', n, 'yhteisiä reunapisteitä', len(yht), 'avoimia reunoja', [reuna(q) for q in out])
