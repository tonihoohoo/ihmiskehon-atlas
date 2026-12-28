"""The spermatic cord: the vas deferens, the vessels and the nerve that are already in the body are moved into the cord, and the pampiniform plexus is made round the artery."""
from sisalto import *
import trimesh
k = Keho(); st = lambda a, b, t: (lambda q: q*q*(3 - 2*q))(np.clip((t - a)/(b - a), 0, 1)); KUVA = {}
OSAT = {'R': dict(vas='FMA19235', a='Z4139b', v='Z50af3', n='Z9efca'), 'L': dict(vas='FMA19236', a='Zb2ef8', v='Za3790', n='Z6d2a9')}
def keskiviiva(v, f, alku, vali=3.): # middle line and radius of a tube, from the end nearest to `alku`: the means of rings at equal way along the surface
    import scipy.sparse as sp; from scipy.sparse.csgraph import dijkstra
    u, iv = np.unique(v.round(2), axis=0, return_inverse=True); h = iv.ravel()[f]; e = np.concatenate([h[:, [0, 1]], h[:, [1, 2]], h[:, [2, 0]]]); L = np.linalg.norm(u[e[:, 0]] - u[e[:, 1]], axis=1); d = dijkstra(sp.csr_matrix((np.maximum(L, 1e-4), e.T), (len(u),)*2), False, indices=np.argmin(np.linalg.norm(u - alku, axis=1))); a = np.unique(np.sort(e, 1), axis=0); P = np.concatenate([u[a[:, 0]]*(1 - t) + u[a[:, 1]]*t for t in (0, .25, .5, .75)]); q = np.concatenate([d[a[:, 0]]*(1 - t) + d[a[:, 1]]*t for t in (0, .25, .5, .75)]); C, R = [], []
    for x in np.arange(vali, d[np.isfinite(d)].max(), vali): m = abs(q - x) < vali*.8; C.append(P[m].mean(0)); R.append(np.median(np.linalg.norm(P[m] - C[-1], axis=1)))
    return np.array(C), np.array(R)
def leikkaa(v, F, pois): # triangles below the cut leave, the rest is kept as it is
    return F[~pois[F].all(1)]
for s in 'RL':
    o = OSAT[s]; i = o['vas']; v, f = k.v(i), k.f(i); C0 = uusi(s, 'vas'); C1, R1 = keskiviiva(v, f, v[np.argmin(np.where(v[:, 1] < -125, v[:, 2], 1e9))]); a = np.flatnonzero((C1[:, 2] > 822) | (C1[:, 1] > -115))[0]; C0 = C0[C0[:, 2] < 806] if s else C0
    C = np.r_[C0[::4], C1[a:]]; R = np.r_[np.full(len(C0[::4]), 1.35), np.clip(R1[a:], 1.1, 2.6)]; e = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; Q = kaari(C, 1.6); eq = np.linspace(0, e[-1], len(Q)); r = gaussian_filter(np.interp(eq, e, R), 3); x, F, _ = suoni(Q, r, 10); KUVA[i] = (x, F); print('siemenjohdin', s, 'pituus', e[-1].round(), 'mm, säde', r.min().round(2), r.max().round(2))
    vie(k, i, x, F, dict(d='Kuljettaa siittiöt lisäkiveksen hännästä virtsaputkeen. Se nousee siemennuorassa nivuskanavaan ja kiertää virtsarakon taakse.', mi='Alaosan kulku kivespussissa ja siemennuorassa on mallinnettu yleisen anatomisen tiedon mukaan. Muu kulku on aineistosta, ja pinta on tasoitettu.'), [i], virhe=(.05, .25))
    for mika, r in (('a', .55), ('v', .85)):
        i = o[mika]; v, f, j, raw, w = k.v(i), k.f(i), k.j(i), k.r(i), k.w(i); pois = (v[:, 2] < 806) & (v[:, 1] < -118) & (abs(v[:, 0]) < 48); f, j = leikkaa(v, f, pois), leikkaa(v, j, pois); raja = v[~pois & (v[:, 2] < 815) & (v[:, 1] < -118) & (abs(v[:, 0]) < 48)]; C = uusi(s, mika); C = C[C[:, 2] < 803]; ylos = np.argsort(abs(v[:, 2] - 812) + 1e3*((v[:, 1] > -118) | (abs(v[:, 0]) > 48)))[:10]; top = v[ylos].mean(0); C = kaari(np.r_[C[::6], [top]], 1.2)[::-1]
        X, F, d = suoni(C, r, 8); m0 = (int(raw[ylos[0], 12]) + 256*int(raw[ylos[0], 13]))/10; q = np.round((m0 + d)*10).astype(int); R_ = np.zeros((len(X), 16), np.uint8); R_[:, :6] = np.round((X - k.lo)/k.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); R_[:, 6], R_[:, 7] = 235, 255; R_[:, 8:11] = np.round(normaalit(X, F)*127).astype(np.int8).view(np.uint8); R_[:, 12] = q & 255; R_[:, 13] = q >> 8
        V = np.r_[v, X]; F1 = F[:0]; ring = np.arange(0, len(C), 3); ring[-1] = len(C) - 1; n = 8; z = np.arange(0, 8, 2)
        F1 = np.concatenate([[[a*n + z[t], a*n + z[(t + 1) % 4], b*n + z[(t + 1) % 4]], [a*n + z[t], b*n + z[(t + 1) % 4], b*n + z[t]]] for a, b in zip(ring[:-1], ring[1:]) for t in range(4)]).reshape(-1, 3)
        us = np.unique(np.r_[f.ravel(), j.ravel(), F.ravel() + len(v)]); mp = np.full(len(V), -1); mp[us] = np.arange(len(us)); W = np.r_[w, painot(k, X, [i, 'FMA7211' if s == 'R' else 'FMA7212'])]; f, F, j, F1 = mp[f], mp[F + len(v)], mp[j], mp[F1 + len(v)]; KUVA[i] = (V[us], np.r_[f, F])
        json.dump(dict(id=i, V=V[us].round(4).ravel().tolist(), raw=np.r_[raw, R_][us].ravel().tolist(), W=W[us].ravel().tolist(), F=np.r_[f, F].ravel().tolist(), F1=np.r_[j, F1].ravel().tolist(), jarj=1, virhe=[0, 0], c=kosketukset(k, V[us], np.r_[f, F], {}, (i,)), t=dict(suku=[int(F.size), int(F1.size)], silta=None)), open(TYO + f'ulos/{i}.json', 'w')); print(i, 'yläpää yhtyy vanhaan kohdassa', top.round(1), 'kolmioita', len(f) + len(F))
    # ---- plexus: ten veins wind up round the artery, with cross links; they come from the back of the testis and join into the testicular vein
    rng = np.random.default_rng(9); N = kaari(nuora(s)[::-1], 1.); N = N[N[:, 2] < 806]; z = N[:, 2]; T = np.gradient(N, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; U = np.cross(T, [0, 1., 0]); U /= np.linalg.norm(U, axis=1)[:, None]; W = np.cross(T, U); u = np.linspace(0, 1, len(N)); O = []; R = []; n = 9
    art = uusi(s, 'a'); vein = uusi(s, 'v'); a0 = nuorassa(s, z, .1, -.4)
    for i in range(n):
        ph = i*2*np.pi/n + .9*np.sin(u*5 + i*1.7) + u*1.4; rr = (2.55 + .35*np.sin(u*17 + i*2.1))*(1 - .72*st(.86, 1, u)); rr = np.where(np.sin(ph) > .55, rr*.0 + np.minimum(rr, 2.9), rr); rr = rr + .35*np.sin(z*.9 + i*2.3); p = N + (U*np.cos(ph + .25*np.sin(z*.55 + i))[:, None] + W*np.sin(ph + .25*np.sin(z*.55 + i))[:, None])*rr[:, None]; j = np.argmin(abs(vein[:, 2] - 804)); e = st(.86, 1, u)[:, None]; p = p*(1 - e) + (vein[j] + (p - N)*.35)*e; R.append(p)
        x = taka(s, np.array([-14 + 5.5*i*.9]*3), np.linspace(-10 + (i*13)%34, 48, 3), np.array([.2, 1.1, 1.7])); O.append((kaari(np.r_[x, p[3::3]], .9), np.float32(.62 - .10*(i%3 == 0)), 7))
    for i in range(n):
        for q in np.arange(4, len(N)*.84, 5): j = int(q + rng.integers(0, 5)); m = (i + 1) % n; e = min(j + 4, len(N) - 1); O.append((kaari([R[i][j], (R[i][j + 2] + R[m][min(j + 2, len(N) - 1)])/2*1.0 + (R[i][j + 2] - N[j + 2])*.12, R[m][e]], .9), .42, 6))
    lo = np.array([-45., -178, 680]) if s == 'R' else np.array([0., -178, 680]); g = Ruutu(lo, lo + [45, 60, 135], .7); P = pussin_kentta(g, s); E = ellipsi(s, g.X).reshape(g.n).astype(np.float32); O2 = []
    for C_, r_, n_ in O: # no vein leaves the space of the cord or runs inside the testis
        for _ in range(6): d = g.arvo(P, C_) + r_ + .1; C_ = C_ - g.suunta(P, C_)*np.clip(d, 0, 1)[:, None]*.8; d = r_ + .1 - g.arvo(E, C_); C_[2:] = (C_ + g.suunta(E, C_)*np.clip(d, 0, 1)[:, None]*.8)[2:]
        O2.append((C_, r_, n_))
    O = O2; v, f, d = puu(O); r = k.r(o['v']); vv = k.v(o['v']); near = np.argmin(np.linalg.norm(vv - vein[np.argmin(abs(vein[:, 2] - 804))], axis=1)); m0 = (int(r[near, 12]) + 256*int(r[near, 13]))/10
    matka = m0 + np.clip(804 - v[:, 2], 0, 200)*1.1; KUVA['p' + s] = (v, f)
    vie(k, 'pampiniformis_' + s, v, f, dict(n='Kiveksen laskimopunos', l='Plexus pampiniformis', s='vein', e=s, k=1, en=('right' if s == 'R' else 'left') + ' pampiniform plexus', suku=1, d='Laskimoverkko kivesvaltimon ympärillä siemennuorassa. Se jäähdyttää kivekseen menevää valtimoverta. Laskimot yhtyvät ylempänä kiveslaskimoksi. Punoksen laajentumaa kutsutaan varikoseeleksi.', mi='Punoksen kulku ja laskimoiden lukumäärä ovat kaavamaisia. Muoto perustuu yleiseen anatomiseen tietoon. Sitä ei ole mitattu.'), [o['v'], o['a'], 'FMA7211' if s == 'R' else 'FMA7212'], matka=matka, virhe=(.05, .2))
json.dump({i: 1 for i in KUVA}, open(TYO + 'nuora.json', 'w')); c = lambda i, z=812: (KUVA[i][0], KUVA[i][1][(KUVA[i][0][KUVA[i][1]][:, :, 2].max(1) < z) & (KUVA[i][0][KUVA[i][1]][:, :, 1].max(1) < -118)])
kuva('nuora', [(*c('FMA19235'), (.85, .75, .55)), (*c('Z4139b'), (.8, .2, .15)), (*c('Z50af3'), (.25, .3, .65))], ((5, 180), (5, 90))); kuva('punos', [(*KUVA['pR'], (.3, .35, .7))], ((5, 180), (5, 90)))
# everything stays inside the space kept for the cord
for s in 'RL':
    lo = np.array([-45, -178, 680]) if s == 'R' else np.array([0, -178, 680]); g = Ruutu(lo, lo + [45, 60, 135], .7); P = pussin_kentta(g, s)
    for i in [OSAT[s][m] for m in ('vas', 'a', 'v')] + ['p' + s]: v = KUVA[i][0]; m = ((v > g.o) & (v < g.o + (g.n - 1)*g.h)).all(1) & (v[:, 2] < 800); print(i, 'ulkona nuoran tilasta enintään', g.arvo(P, v[m]).max().round(2), 'mm')
