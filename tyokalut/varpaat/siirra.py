"""Moves the ligaments of the middle and end joints of the toes around their own joints (issue #87). Those of the base joints already lie around them. Millimetres, z up, front -y.
ATLAS_TYO = work folder with raw/ made by ../sukuelimet/pura.mjs --kaikki; writes ulos/<part>.json for ../sukuelimet/asenna.mjs.
The capsule, the side ligaments and the plate of one joint move as one piece (turn, move, scale), so that they stay together; then the points left inside a bone are lifted to its surface."""
import json, os, sys, numpy as np, igl
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sukuelimet'))
from kirjasto import Keho, TYO, normaalit

NOTE = 'Side on siirretty nivelensä ympärille luiden pinnan mukaan, joten sen tarkka paikka on mallinnettu.'
GAP = .25 # mm between a ligament and the bone
TOE = ['Isovarpaan', '2. varpaan', '3. varpaan', '4. varpaan', 'Pikkuvarpaan']
K = Keho(); bone = {(p['n'], p['e']): i for i, p in K.P.items() if p['s'] == 'bone'}

def welded(V, F):
    _, a, b = np.unique(V.round(3), axis=0, return_index=True, return_inverse=True); b = b.reshape(-1); T = b[F]; return V[a], T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])], b
def solid(i): return welded(K.v(i), K.f(i))[:2]
def feet():
    V, T = solid('FMA7163'); T = T[(V[T][:, :, 2] < 60).all(1)]; u, q = np.unique(T, return_inverse=True); return V[u], q.reshape(-1, 3)
SKIN = feet(); INSIDE = 1.2 # mm that a ligament stays below the skin: when the foot moves, the skin gives way a little
def under(X): return igl.signed_distance(np.ascontiguousarray(X), *SKIN, sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]
def sd(X, B): # signed distance to the nearer of the two bones, and the direction away from it
    r = [igl.signed_distance(np.ascontiguousarray(X), *b, sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER) for b in B]; d = np.stack([q[0] for q in r]); c = np.stack([q[2] for q in r]); k = d.argmin(0); i = np.arange(len(X)); d, c = d[k, i], c[k, i]
    return d, (X - c)/np.where(np.abs(d) < 1e-6, 1e-6, d)[:, None]
def joint(A, B): # the middle of the two surfaces that face each other, and the direction of the joint
    near = lambda u, w: u[np.argsort(cKDTree(w).query(u)[0])[:25]].mean(0); J = (near(A, B) + near(B, A))/2; end = lambda X: X[np.linalg.norm(X - J, axis=1) < 14].mean(0); a = end(B) - end(A); return J, a/np.linalg.norm(a)

def fit(side, t, j):
    A = bone[TOE[t] + (' keskijäsen' if j == 'karki' and t else ' tyvijäsen'), side]; B = bone[TOE[t] + dict(keski=' keskijäsen', karki=' kärkijäsen')[j], side]
    ids = [f'varvas{t + 1}_{j}_{k}_{side}' for k in ('kapseli', 'ulko', 'pohja', 'sisa')]; bones = [solid(A), solid(B)]; J, ax = joint(bones[0][0], bones[1][0]); X = [K.v(i) for i in ids]; cap = welded(X[0], K.f(ids[0]))[0]; c = cap.mean(0); al = np.concatenate([cap, *X[1:]])
    # q: turn, move, scale along and across
    U = np.eye(3) - np.outer(ax, ax)
    def go(q, P): D = Rotation.from_rotvec(q[:3]).apply(P - c); s = (D@ax)[:, None]*ax; return J + q[3:6] + s*np.exp(q[6]) + (D - s)*np.exp(q[7])
    def cost(q):
        d = sd(go(q, al), bones)[0]; n = len(al)**.5; return np.r_[np.minimum(d - GAP, 0)*4/n, np.maximum(d - 1.2, 0)/n, q[:3]*1.2, (q[3:6]@ax)*.35, q[6:7]*4, q[7:]*1.5]
    best = min((least_squares(cost, np.r_[0, 0, r, 0, 0, 0, 0, 0], diff_step=1e-3, max_nfev=40) for r in (-.15, .15)), key=lambda r: r.cost); q = best.x; out = {}
    for i, V in zip(ids, X):
        F = K.f(i); W, T, back = welded(go(q, V), F); own = cKDTree(W); G = np.exp(-(own.sparse_distance_matrix(own, 4).toarray()/1.5)**2/2)*(np.linalg.norm(W[:, None] - W[None], axis=2) < 4); np.fill_diagonal(G, 1)
        for _ in range(60): # out of the bone, together with the neighbours, so that the sheet stays smooth
            d, n = sd(W, bones); m = np.maximum(GAP - d, 0)
            if m.max() < .03: break
            W = W + n*(G*m[None]).max(1)[:, None]*.6
        if t == 4: # the bone of the little toe lies right under the skin: on its outer side the ligament is pressed flat against the bone, a little into it where there is no room
            for _ in range(12):
                d, n = sd(W, bones); m = np.where(np.abs(W[:, 0]) > np.abs(J[0]) + 1, np.clip(under(W) + INSIDE, 0, np.maximum(d + .6, 0)), 0)
                if m.max() < .05: break
                W = W - n*m[:, None]*.6
        out[i] = (W[back], F, V)
    pre = sd(cap, bones)[0]; Y = np.concatenate([o[0] for o in out.values()]); d = sd(Y, bones)[0]; new = welded(out[ids[0]][0], K.f(ids[0]))[0]; e = (new - J)@ax
    print(f'{ids[0]:26s} kapselin keskikohta nivelestä {np.linalg.norm(c - J):.1f} -> {np.linalg.norm(new.mean(0) - J):.1f} mm | syvimmällä luussa {-pre.min():.1f} -> {max(-d.min(), 0):.1f} | keskietäisyys {np.abs(pre).mean():.1f} -> {np.abs(d).mean():.1f} | kierto {np.degrees(np.linalg.norm(q[:3])):.0f}°, koko {np.exp(q[6]):.2f} {np.exp(q[7]):.2f} | nivelen kahta puolta {-e.min():.1f} ja {e.max():.1f} mm | ihosta {-under(Y).max():.1f} mm', flush=True)
    return out

def write(i, V, F, V0):
    raw = K.r(i).copy(); raw[:, :6] = np.round((V - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); W0, T, back = welded(V0, F); acc = lambda V: normaalit(np.array([V[back == k].mean(0) for k in range(len(W0))]), T)[back]
    n = raw[:, 8:11].view(np.int8)/127. + acc(V) - acc(V0); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); raw[:, 8:11] = np.round(n*127).astype(np.int8).view(np.uint8); mi = K.P[i].get('mi') or ''
    json.dump(dict(id=i, V=V.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(i).ravel().tolist(), F=F.ravel().tolist(), virhe=[0, .15], t=dict(mi=mi if NOTE in mi else (mi + ' ' + NOTE).strip())), open(TYO + f'ulos/{i}.json', 'w'), ensure_ascii=False)

def work(a):
    for i, (V, F, V0) in fit(*a).items(): write(i, V, F, V0)
if __name__ == '__main__':
    from multiprocessing import Pool
    os.makedirs(TYO + 'ulos', exist_ok=True)
    if NOTE in (K.P['varvas2_karki_kapseli_L'].get('mi') or ''): sys.exit('Siteet on jo siirretty.')
    with Pool(4) as p: p.map(work, [(s, t, j) for s in 'RL' for t in range(5) for j in (('keski', 'karki') if t else ('karki',))], chunksize=1)
