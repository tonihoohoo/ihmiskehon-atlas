"""Finds a way for a vessel or a nerve between the solid parts and inside the skin, and measures how close it comes. The way is found in a grid, evened out and pushed off what it touches."""
from siitin import *
import trimesh, igl, hashlib
from skimage.graph import MCP_Geometric
class Tila:
    def __init__(s, k, lo=(-50, -152, 716), hi=(50, -20, 816), h=1.):
        s.g = g = Ruutu(lo, hi, h); V, F, o = [], [], 0; ids = [i for i, p in k.P.items() if p['s'] in ('bone', 'lig', 'muscle', 'uro', 'digest') and i not in ('FMA7211', 'FMA7212', 'FMA18256', 'FMA18257', 'FMA19235', 'FMA19236', 'FMA9600')]
        for i in ids:
            v, f = k.v(i), k.f(i); q = ((v > np.array(lo) - 12) & (v < np.array(hi) + 12)).all(1)
            if q.any(): f = f[q[f].any(1)] if False else f; V.append(v); F.append(f + o); o += len(v)
        s.D = g.etaisyys(np.concatenate(V), np.concatenate(F)); Z = np.load(TYO + 'iho_uusi.npz'); s.S = g.etaisyys(Z['v'].astype(float), Z['f']); K = np.load(TYO + 'iho_kentat.npz'); G0 = Ruutu(K['lo'], K['hi'] - .01, float(K['h'])); 
        q = (g.X >= G0.o).all(1) & (g.X <= G0.o + (G0.n - 1)*G0.h).all(1); P = np.full(len(g.X), 40.); P[q] = map_coordinates(K['pussi'], ((g.X[q] - G0.o)/G0.h).T, order=1) + 4 # distance from the contents of the scrotum
        s.D = np.minimum(s.D, P.reshape(g.n) - 2.35); s.S = np.minimum(-s.S, 60) # room outside the solid parts; depth under the skin
    def tie(s, pisteet, r=.6, iho=1.8, kierrosta=80, lepo=0): # through the given points; the first and last stay
        g, C = s.g, []; w = 1 + 50*np.clip(r + .5 - s.D, 0, 3)**1.5 + 50*np.clip(iho + r - s.S, 0, 4)**1.5; ix = lambda p: tuple(np.clip(np.round((np.asarray(p) - g.o)/g.h).astype(int), 0, g.n - 1))
        for a, b in zip(pisteet[:-1], pisteet[1:]): m = MCP_Geometric(w); m.find_costs([ix(a)], [ix(b)]); C += [g.o + g.h*np.array(q) for q in m.traceback(ix(b))][1 if C else 0:]
        P = np.array(C, float); P[0], P[-1] = pisteet[0], pisteet[-1]; P = np.stack([gaussian_filter(P[:, j], 2, mode='nearest') for j in range(3)], 1); P[0], P[-1] = pisteet[0], pisteet[-1]; P = kaari(P[np.unique(np.r_[0:len(P):4, len(P) - 1])], 1.2)
        for _ in range(kierrosta):
            d, e = g.arvo(s.D, P), g.arvo(s.S, P); Q = P + g.suunta(s.D, P)*(np.clip(r + .1 - d, 0, .6)*.6)[:, None] + g.suunta(s.S, P)*(np.clip(iho + r - e, 0, .6)*.6)[:, None]; Q[1:-1] = .3*Q[:-2] + .4*Q[1:-1] + .3*Q[2:] if _ % 2 else Q[1:-1]; P[1:-1] = Q[1:-1]
        P = kaari(P[np.unique(np.r_[0:len(P):2, len(P) - 1])], 1.); d, e = g.arvo(s.D, P)[4:-4], g.arvo(s.S, P)[4:-4]; print('   reitti', len(P), 'mm, väli elimiin', (d.min() - r).round(2) if len(d) else '', 'osuus osien sisällä', (d < 0).mean().round(2), 'ihosta', e.min().round(2) if len(e) else ''); return P
def paa(k, i, ehto): v = k.v(i); q = v[ehto(v)]; return q.mean(0)
if __name__ == '__main__':
    k = Keho(); t = Tila(k)
    for i in ('ipa_R', 'ipa_L', 'Z41ed2', 'Zb23b1', 'Z91a0e', 'Z0bb48', 'Zf862b', 'Z160f1', 'Ze5d92'):
        v = k.v(i); n0 = (k.P[i].get('suku') or [0])[0]//3; u = np.unique(k.f(i)[:len(k.f(i)) - n0]); v = v[u]; q = v[(v[:, 2] < 815) & (v[:, 1] < -60)]
        if len(q): a = q[np.argsort(q[:, 1])[:8]].mean(0); b = q[np.argsort(q[:, 2])[:8]].mean(0); print(i, 'etumaisin', a.round(1), 'väli', t.g.arvo(t.D, a).round(1), 'alin', b.round(1), t.g.arvo(t.D, b).round(1))
