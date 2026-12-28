"""The course of the shaft: middle line, the direction of its back and of its left side. Every layer, vessel and nerve of the shaft is laid out from this by angle and distance."""
from sisalto import *
def akseli(k):
    v = np.r_[k.v('FMA19618'), k.v('FMA19617')]; v = v[(v[:, 1] < -118) & (abs(v[:, 0]) < 20)]; c, d, P = np.array([-.8, -122, 774.]), np.array([0, -1., .1]), []
    for _ in range(80): # step by step along the middle of the cross-sections
        m = v[(abs((v - c)@d) < 2.5) & (np.linalg.norm(v - c, axis=1) < 24)]
        if len(m) < 30: break
        q = (m.min(0) + m.max(0))/2; q = q - d*((q - c)@d); q[0] = -.8; c = c*.5 + q*.5; P.append(c.copy()); 
        if len(P) > 3: e = P[-1] - P[-4]; e /= np.linalg.norm(e); d = d*.6 + e*.4; d /= np.linalg.norm(d)
        c = c + d*1.5
    P = np.array(P); P = kaari(np.r_[P[::5], [[-.8, -188.5, 712]]], 1.); P = np.stack([gaussian_filter(P[:, j], 5, mode='nearest') for j in range(3)], 1); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; L = np.tile([1., 0, 0], (len(P), 1)); D = np.cross(L, T); D *= np.sign(D[0, 2]); return P, T, D
class Varsi:
    def __init__(s, k): s.P, s.T, s.D = akseli(k); s.s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s.P, axis=0), axis=1))]
    def paikka(s, X): # way along the shaft (mm), angle from the middle of the back (left is positive), distance from the middle line
        j = cKDTree(s.P).query(X)[1]; q = X - s.P[j]; return s.s[j] + (q*s.T[j]).sum(1), np.arctan2(q[:, 0], (q*s.D[j]).sum(1)), np.linalg.norm(q, axis=1)
    def kohta(s, u, kulma, g, F, taso): # the place on the level F = taso straight out from the middle line
        u, a = np.atleast_1d(np.asarray(u, float)), np.radians(kulma); a = np.broadcast_to(a, u.shape); I = lambda A: np.stack([np.interp(u, s.s, A[:, k]) for k in range(3)], 1); c, D = I(s.P), I(s.D); d = D*np.cos(a)[:, None] + np.array([1., 0, 0])*np.sin(a)[:, None]; r = np.arange(0, 26, .1); q = c[:, None] + d[:, None]*r[None, :, None]; E = g.arvo(F, q.reshape(-1, 3)).reshape(len(u), -1) > np.broadcast_to(taso, u.shape)[:, None]; i = len(r) - 1 - np.argmax(~E[:, ::-1], 1); return c + d*r[np.minimum(i + 1, len(r) - 1)][:, None]
if __name__ == '__main__':
    k = Keho(); A = Varsi(k); print(len(A.P), A.s[-1]); print(np.c_[A.s, A.P, A.D][::8].round(1))
    for i in ('FMA18247', 'FMA19617', 'FMA19618'): u, a, r = A.paikka(k.v(i)[(k.v(i)[:, 1] < -124) & (abs(k.v(i)[:, 0]) < 18)]); print(i, 'matka', u.min().round(1), u.max().round(1), 'säde', r.max().round(1))
