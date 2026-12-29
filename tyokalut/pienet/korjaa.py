"""Small repairs of vessels and nerves (issues #65 and #63). The order of the points stays.
ATLAS_TYO = work folder with raw/ made by ../sukuelimet/pura.mjs --kaikki; writes ulos/<part>.json for ../sukuelimet/asenna.mjs.
Pulmonary trunk: a flap of its lower edge hung 10 mm down outside the heart; the edge is made level. Nerves: three short branches began 3 mm from their trunk; the near end is drawn to it."""
import json, os, sys, numpy as np, trimesh
from scipy.spatial import cKDTree
for d in ('../sukuelimet', os.environ.get('ATLAS_REPO', '.') + '/tyokalut/sukuelimet'): sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), d) if d[0] == '.' else d)
from kirjasto import Keho, TYO, normaalit
K = Keho(); NOTE = {'Ze742a':'Rungon alareuna on tasoitettu yleisen anatomisen tiedon mukaan.', 'hermo':'Yhden lyhyen haaran alku on yhdistetty hermoon yleisen anatomisen tiedon mukaan.'}
def weld(i): V = K.v(i); X, b = np.unique(V.round(3), axis=0, return_inverse=True); return V, X, b.reshape(-1)
def write(i, X, X0, b, note):
    F, G, raw = K.f(i), K.j(i), K.r(i).copy(); far = np.linalg.norm(X - X0, axis=1)[b] > .05; T = np.concatenate([b[F], b[G]]); n = raw[:, 8:11].view(np.int8)/127. + (normaalit(X, T) - normaalit(X0, T))[b]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    raw[far, :6] = np.round((X[b][far] - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[far, 8:11] = np.round(n[far]*127).astype(np.int8).view(np.uint8); V = raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo; mi = K.P[i].get('mi') or ''
    json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(i).ravel().tolist(), F=F.ravel().tolist(), jarj=1, F1=G.ravel().tolist(), virhe=[0, .15], t=dict(mi=mi if note in mi else (mi + ' ' + note).strip())), open(TYO + f'ulos/{i}.json', 'w'), ensure_ascii=False); print(i, K.P[i]['n'], 'siirretty enintään %.1f mm' % np.linalg.norm(X - X0, axis=1).max())
os.makedirs(TYO + 'ulos', exist_ok=True)
i = 'Ze742a'; V, X0, b = weld(i); X = X0.copy(); TOP, RIM = 1284, 1267.5
if X[:, 2].min() < 1266: # each side of the tube is stretched or shortened, so that the edge is level and reaches into the wall of the heart
    low = X[:, 2] < TOP; a = np.arctan2(X[:, 1] + 141, X[:, 0] - 28); edge = X[(X[:, 2] < 1276.5)]; ea = np.arctan2(edge[:, 1] + 141, edge[:, 0] - 28); near = lambda q: np.abs(np.angle(np.exp(1j*(ea - q)))) < .45
    e = np.array([edge[near(q), 2].min() if near(q).any() else 1273 for q in a]); X[low, 2] = TOP - (TOP - X[low, 2])*((TOP - RIM)/(TOP - e[low]))
    C = np.array([25, -144]); low = X[:, 2] < TOP + 8; q = X[low, :2] - C; r = np.linalg.norm(q, axis=1); w = np.clip((TOP + 8 - X[low, 2])/(TOP + 8 - RIM), 0, 1); w = w*w*(3 - 2*w); X[low, :2] = C + q*(1 - w*np.maximum(1 - 14.5/np.maximum(r, 1), 0))[:, None] # and lies within the ring of the valve
    write(i, X, X0, b, NOTE[i])
for i, c in (('Z0d492', (-122, -64, 281)), ('Z33801', (-130, -66, 853)), ('Z9378b', (-234, -124, 750))):
    V, X0, b = weld(i); T = b[K.f(i)]; P = trimesh.Trimesh(X0, T, process=False); L = trimesh.graph.connected_component_labels(P.edges, node_count=len(X0)); used = np.unique(T); r = min(np.unique(L[used]), key=lambda k: np.linalg.norm(X0[L == k].mean(0) - c)); me = np.flatnonzero(L == r); rest = np.setdiff1d(used, me)
    s = X0[me]; u = np.linalg.svd(s - s.mean(0))[2][0]; t = (s - s.mean(0))@u; ends = [(s[t < t.min() + 1.5].mean(0), 1), (s[t > t.max() - 1.5].mean(0), -1)]; tree = cKDTree(X0[rest]); (d, k), (e, side) = min(((tree.query(e), (e, g)) for e, g in ends), key=lambda q: q[0][0])
    if d < 1.2: continue
    move = X0[rest][k] - e; w = np.clip(1 - ((t - t.min()) if side > 0 else (t.max() - t))/12, 0, 1)**2; X = X0.copy(); X[me] += move*w[:, None]
    G = np.unique(b[K.j(i)]); lone = np.setdiff1d(G, used) # points of the light mesh only follow the nearest point of the piece
    if len(lone): dd, kk = cKDTree(s).query(X0[lone]); ok = dd < 1.5; X[lone[ok]] += move*w[kk[ok], None]
    write(i, X, X0, b, NOTE['hermo'])
