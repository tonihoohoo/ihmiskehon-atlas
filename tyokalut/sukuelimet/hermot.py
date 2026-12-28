"""The nerves of the groin inside the scrotum: the genital branch of the genitofemoral nerve in the cord and the ilioinguinal nerve in front of it, with branches to the front of the scrotum. The old loose pieces leave."""
from sisalto import *
import trimesh
k = Keho(); g = {}; KU = []
for s, i in (('R', 'Z9efca'), ('L', 'Z6d2a9')):
    lo = np.array([-50., -180, 676]) if s == 'R' else np.array([-4., -180, 676]); g = Ruutu(lo, lo + [54, 62, 152], .6); P = gaussian_filter(pussin_kentta(g, s), .8); N = nuora(s)
    v, f = k.v(i), k.f(i); n0 = k.P[i]['suku'][0]//3; osat = sorted(trimesh.Trimesh(v, f[len(f) - n0:], process=True).split(only_watertight=False), key=lambda c: -np.ptp(c.vertices[:, 2])); L = []
    ylh = [c.vertices[c.vertices[:, 2] > c.vertices[:, 2].max() - 2].mean(0) for c in osat]; a, b = (ylh[0], ylh[1]) if ylh[0][1] > ylh[1][1] else (ylh[1], ylh[0]) # the one further back is the genital branch
    def pinnalla(ul, z, taso): # a place at a given distance from the contents, seen from the middle of the cord or testis: angle from the front outwards
        z = np.atleast_1d(np.float64(z)); ul = np.broadcast_to(np.radians(ul), z.shape); c = np.stack([np.where(z > 727, np.interp(z, N[::-1, 2], N[::-1, 0]), KIVES[s][0]), np.where(z > 727, np.interp(z, N[::-1, 2], N[::-1, 1]), np.interp(z, [700, 727], [KIVES[s][1], N[-1, 1]])), z], -1); d = np.stack([PUOLI[s]*np.sin(ul), -np.cos(ul), 0*ul], -1); r = np.arange(0, 34, .2); q = c[:, None] + d[:, None]*r[None, :, None]; D = g.arvo(P, q.reshape(-1, 3)).reshape(len(z), -1); return c + d*r[np.maximum(np.argmax(D > taso, 1), 1)][:, None]
    z = np.array([786, 772, 758, 744, 734.]); C = kaari(np.r_[[a], nuorassa(s, z, np.full(5, -1.9), np.full(5, 1.9))], 1.2); L.append((C, np.linspace(.5, .32, len(C)), 8, 0)); h = C[-1]
    for u in (-40, 60): C2 = kaari(np.r_[[h], pinnalla([180 - u, 150 - u*.6], [726, 716], 1.62)], 1.); L.append((C2, np.linspace(.3, .2, len(C2)), 6, 70))
    z = np.array([784, 768, 752, 740.]); T = kaari(np.r_[[b], pinnalla(np.array([12, 8, 5, 6]), z, 2.7)], 1.2); L.append((T, np.linspace(.55, .4, len(T)), 8, 0))
    for m, (u0, u1, z1) in enumerate(((-18, -34, 712), (8, 4, 698), (34, 58, 706))): C2 = kaari(np.r_[[T[-1 - 4*(m != 1)]], pinnalla(np.array([6 + (u0 - 6)*.6, u0, (u0 + u1)/2, u1]), np.array([732, 725, (725 + z1)/2, z1]), 2.7)], 1.); L.append((C2, np.linspace(.36, .18, len(C2)), 6, 62))
    w, F = vaihda(k, i, None, L, tiedot=dict(d='Hermottavat nivusten, sukuelinten ja reiden yläosan ihoa sekä vatsan seinämän alaosaa. Genitofemoraalihermon sukuelinhaara kulkee siemennuorassa kohottajalihakseen, ja nivushermon haarat menevät kivespussin etuosan ihoon.', mi='Haarat siemennuorassa ja kivespussissa on mallinnettu yleisen anatomisen tiedon mukaan. Niitä ei ole mitattu.'))
    for C, r, n, d0 in L: D = g.arvo(P, C[C[:, 2] < 790]); print('  etäisyys sisällöstä', D.min().round(2), D.max().round(2), 'alku', C[0].round(1))
    KU.append((np.concatenate([suoni(q[0], q[1], q[2])[0] for q in L]), None)); x, t, _ = puu([q[:3] for q in L]); KU[-1] = (x, t, (.9, .8, .4))
kuva('hermot', KU[:1], ((5, -90), (5, 180)))
