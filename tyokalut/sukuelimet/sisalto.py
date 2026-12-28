"""Where things lie inside the scrotum: one set of numbers for every script, so that the layers fit round each other without looking at them together."""
from kirjasto import *
KIVES = {'R': np.array([-18., -151.9, 707.6]), 'L': np.array([17.8, -150.4, 706.3])}; PUOLI = {'R': -1, 'L': 1}
AKS = np.array([13.25, 14.5, 18.6]) # half axes across, front to back, along: 15 ml, the size the model already had
def kehys(s): # rows: side (outwards), back, up along the testis
    k = PUOLI[s]; a = np.array([k*.1, -.15, .98]); a /= np.linalg.norm(a); u = np.array([k, 0, 0.]); u -= a*(u@a); u /= np.linalg.norm(u); b = np.cross(a, u)*k; return np.array([u, b, a])
def paikka(s, p): return np.atleast_2d(p)@kehys(s) + KIVES[s]
def sisään(s, X): return (X - KIVES[s])@kehys(s).T
def ellipsi(s, X, lisa=0): # close to a true distance near the surface
    q = sisään(s, X); a = AKS + lisa; k0 = np.linalg.norm(q/a, axis=-1); k1 = np.linalg.norm(q/a**2, axis=-1); return k0*(k0 - 1)/np.maximum(k1, 1e-6)
# the epididymis lies on the back of the testis and a little to its outer side: head on the upper pole, tail at the lower one
def lisakives(s):
    P, R = [], []
    for th, ul, r in ((76, 2., 2.6), (64, 2.8, 4.3), (52, 3.1, 4.6), (40, 2.9, 3.7), (26, 2.2, 2.7), (8, 1.9, 2.3), (-12, 1.8, 2.2), (-32, 1.9, 2.4), (-48, 2.3, 3.0), (-62, 2.6, 3.2), (-74, 2.4, 2.6)):
        t = np.radians(th); d = np.array([np.sin(np.radians(24))*np.cos(t), np.cos(np.radians(24))*np.cos(t), np.sin(t)]); n = d/AKS; n /= np.linalg.norm(n); e = d/np.linalg.norm(d/AKS); P.append(e + n*(r - (1.5 if r > 3.5 else .9))); R.append(r)
    P = np.array(P); C = kaari(P, 1.); t = np.linspace(0, 1, len(P)); s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; r = np.interp(np.linspace(0, s0[-1], len(C)), s0, R); return paikka(s, C), r
# middle of the spermatic cord from the superficial inguinal ring to the back of the upper pole
def nuora(s):
    k = PUOLI[s]; P = np.array([(45, -145, 835), (35, -148, 820), (28, -148.5, 805), (23.5, -149, 790), (21, -150.5, 779), (19.5, -152.5, 768), (19, -152.5, 757), (18.8, -150, 747), (18.8, -146, 737), (19, -142, 727)], float); P[:, 0] *= k; return kaari(P, 1.)
NUORA_R = 4.3 # contents of the cord; the fasciae and the cremaster come on top of this
def taka(s, ul, t, irti): # a point on the back of the testis: angle outwards from straight back, angle up, distance from the surface
    ul, t = np.radians(ul), np.radians(t); d = np.stack([np.sin(ul)*np.cos(t), np.cos(ul)*np.cos(t), np.sin(t)], -1); e = d/np.linalg.norm(d/AKS, axis=-1)[..., None]; n = d/AKS; n /= np.linalg.norm(n, axis=-1)[..., None]; return paikka(s, e + n*np.asarray(irti)[..., None])
def nuorassa(s, z, ulos, taakse): # a place in the cord at height z
    N = nuora(s)[::-1]; return np.stack([np.interp(z, N[:, 2], N[:, 0]) + PUOLI[s]*ulos, np.interp(z, N[:, 2], N[:, 1]) + taakse, z], -1)
def uusi(s, mika):
    t = np.linspace(-62, 34, 12); zc = np.linspace(733, 815, 14)
    if mika == 'vas': C, _ = lisakives(s); a = np.r_[[C[-1]], taka(s, np.linspace(-6, -24, 12), t, np.full(12, 1.75))]; b = nuorassa(s, zc, -.6, 2.4)
    elif mika == 'a': a = taka(s, np.full(5, -4.), np.linspace(2, 40, 5), np.linspace(-.6, 1.2, 5)); b = nuorassa(s, zc, .1, -.4)
    else: a = taka(s, np.full(5, 5.), np.linspace(4, 42, 5), np.linspace(-.5, 1.2, 5)); b = nuorassa(s, zc, 1.3, .3)
    return kaari(np.r_[a, b], .5)
def sisallon_kentta(g, s): # testis + epididymis
    C, r = lisakives(s); return np.minimum(ellipsi(s, g.X).reshape(g.n).astype(np.float32), g.putki(C[::2], r[::2]).astype(np.float32))
def pussin_kentta(g, s): # what the coats of the cord and testis are wrapped round: smooth, filled between the testis and the epididymis
    C, r = lisakives(s); N = nuora(s); a = smin(ellipsi(s, g.X).reshape(g.n), g.putki(C[::2], r[::2]), 5); k = N[:, 2] < 815; a = smin(a, g.putki(uusi(s, 'vas')[:90], 1.5), 4); return smin(a, g.putki(N[k][::3], NUORA_R), 7).astype(np.float32)
