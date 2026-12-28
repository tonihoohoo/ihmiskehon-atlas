"""The nasal cavity (issue #85): the way of the air from both nostrils to the nasopharynx and the mucosa around it. ATLAS_TYO/raw = the site opened with pura.mjs --kaikki after iho.py has been installed.
The space is what the bones, the cartilages and the palate leave free inside an envelope. The bony lower turbinates get a mucosa; the middle ones, which are missing from the bones, are modelled as leaves.
Writes ATLAS_TYO/ulos (two parts and the skin with open nostrils) and ../laskenta/leikkaus/nena.npz, the open space for the cut faces."""
import json
from lue import *
from kirjasto import vie, smin, smax
import igl, trimesh
from scipy.ndimage import map_coordinates, gaussian_filter, label, zoom, distance_transform_edt as edt
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
XM, EL, ROLL, SYV, Z0 = -.5, np.array([5.5, 3.2]), .9, 9., 1487.2 # the nostril as in sieraimet.py
def frame(s):
    a = np.radians(24); return np.array([XM + s*6.1, -200.3]), np.array([s*np.sin(a), np.cos(a)]), np.array([s*np.cos(a), -np.sin(a)])
lo = np.array([-17.5, -207, 1486.]); hi = np.array([16.5, -122, 1536.]); h = .35; n = np.ceil((hi - lo)/h).astype(int) + 1
H = .7; nc = np.ceil((hi - lo)/H).astype(int) + 2; gc = np.stack(np.meshgrid(*[lo[k] + H*np.arange(nc[k]) for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
gr = np.stack(np.meshgrid(*[np.arange(n[k])*h/H for k in range(3)], indexing='ij'))
fi = lambda D: map_coordinates(D.reshape(nc), gr, order=1).astype(np.float32)
et = lambda v, f: igl.signed_distance(gc, v, f.astype(np.int64), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]
OMAT = ('nenaontelo_L', 'nenaontelo_R')
D = np.full(len(gc), 99.); INF = D.copy()
for q in M:
    if q['s'] not in ('bone', 'cart', 'muscle', 'digest', 'sense', 'tooth') or q['id'] == 'suulaki' or q['id'] in OMAT or (q['lo'] > hi + 3).any() or (q['hi'] < lo - 3).any(): continue
    d = et(*lue(q['id']))
    if q['id'] in ('FMA54737', 'FMA54738'): INF = np.minimum(INF, d)
    else: D = np.minimum(D, d)
SV, SF = lue('FMA7163'); assert len(SV) == 83104, 'asenna ensin iho.py:n tulos'
CAP = np.r_[82738:82791, 83051:83104] # the closed inner ends of the nostrils
D, INF, SU, SK = [fi(q) for q in (D, INF, et(*lue('suulaki')), et(SV, SF))]
X = np.stack(np.meshgrid(*[lo[k] + h*np.arange(n[k]) for k in range(3)], indexing='ij'), -1).astype(np.float32); x, y, zz = X[..., 0], X[..., 1], X[..., 2]
#                y   floor   roof  half width at z 1494, 1504, 1514, 1524
T = np.array([[-192, 1492, 1514, 7.0, 6.0, 3.6, 1.5], [-188, 1492, 1518, 8.0, 7.5, 5.0, 2.4], [-182, 1493.6, 1525.5, 10., 9.3, 7.0, 3.6], [-176, 1492.8, 1530, 11.4, 11.2, 9.0, 4.2], [-170, 1492.2, 1531, 12.2, 12.6, 9.6, 4.0], [-164, 1491.8, 1531, 13., 13.4, 10.0, 3.6], [-152, 1491.4, 1530, 13., 13.2, 10.0, 3.4], [-146, 1491.3, 1528, 13., 13.2, 9.6, 3.2], [-140, 1491.4, 1523, 13., 13.0, 8.6, 3.0], [-134, 1491.6, 1517, 12.7, 12.6, 7.0, 2.5], [-127, 1491.8, 1506.6, 12.0, 11.8, 6.0, 2.0], [-120, 1491.8, 1506.0, 11.8, 11.6, 6.0, 2.0]])
I = lambda c: np.interp(y, T[:, 0], T[:, c]); w = np.stack([I(c) for c in (3, 4, 5, 6)]); t = np.clip((zz - 1494)/10, 0, 2.999); i = t.astype(int); fr = t - i
hw = np.take_along_axis(w, i[None], 0)[0]*(1 - fr) + np.take_along_axis(w, i[None] + 1, 0)[0]*fr
keski = np.interp(y, [-190, -170, -158, -146, -130, -120], [XM, XM, -1.2, -1.4, -.6, -.4]) # the septum bends a little, as its bones do
def putki(P, r):
    P = np.array(P, float); u = np.linspace(0, len(P) - 1, 60); c = np.stack([np.interp(u, range(len(P)), P[:, k]) for k in range(3)], 1); d, j = cKDTree(c).query(X.reshape(-1, 3), workers=-1)
    return (d - np.interp(u, range(len(P)), r)[j]).reshape(n).astype(np.float32)
def sierain(s):
    """how far a point is from the axis of the nostril, 1 = its wall"""
    o, e1, e2 = frame(s); d = np.clip((zz - Z0)/SYV, 0, 1.2); px, py = x - (o[0] - s*1.3*d**1.5), y - (o[1] + 2.6*d**1.7); k = 1 - .12*d
    return np.sqrt(((px*e1[0] + py*e1[1])/((EL[0] - ROLL)*k + .15))**2 + ((px*e2[0] + py*e2[1])/((EL[1] - ROLL)*k + .15))**2)
def ilma(s):
    """negative where there is air"""
    ax = s*(x - keski); env = smax(ax - hw, smax(I(1) - zz, zz - I(2), 2.), 3.); env = smax(env, -190.5 - y, 3.)
    v = np.clip((1519 - zz)/7, 0, 1); cx = 7.6 - 1.9*np.sin(v*np.pi*.75) # the middle turbinate: a leaf that hangs from the roof, 26 mm long
    leaf = np.sqrt((ax - cx)**2 + np.maximum(1512.2 - zz, 0)**2 + np.maximum(np.maximum(-165 - y, y + 138), 0)**2) - 1.6 - .5*v
    kiinni = gaussian_filter(np.maximum(1.0 - D, np.maximum(1.35 - INF, -leaf)), 1.0)
    A = smax(env, kiinni, .8)
    for q in (1.7 - ax, .9 - SU, SK + 2.0): A = np.maximum(A, q)
    end = np.r_[frame(s)[0] + [-s*1.3, 2.6], Z0 + SYV]
    tub = np.maximum(np.maximum((sierain(s) - 1)*2.4, zz - (Z0 + SYV + 3.6)), Z0 + SYV - 2.4 - zz) # goes on from the opening in the skin
    way = putki([end + [0, .2, -.2], [XM + s*5.0, -194.5, 1499], [XM + s*5.4, -190, 1501], [XM + s*5.8, -185, 1502]], [2.9, 3.2, 3.4, 3.6])
    way = np.maximum(np.maximum(way, np.maximum(.9 - D, 1.5 - ax)), Z0 + SYV - .6 - zz)
    A = np.maximum(smin(A, way, 1.5), np.maximum(.85 - D, 1.4 - ax))
    tub = np.maximum(tub, .85 - D - 4*np.clip((1498.2 - zz)/2, 0, 1)); A = smin(gaussian_filter(A, .8), tub, 1.8); u = np.clip((zz - 1497)/2, 0, 1); A = A*(1 - u) + gaussian_filter(A, 1.2)*u
    L, _ = label(A < 0); c = np.bincount(L.ravel()); c[0] = 0; return np.where((L > 0) & (L != c.argmax()), .05, A)
T_, ALA, TAKA = .8, Z0 + SYV - 1.7, -125. # thickness of the mucosa, its ends at the nostril and at the nasopharynx, where the floor goes on over the soft palate
MI = 'Muoto on se tila, jonka mallin luut, rustot ja suulaki jättävät vapaaksi. Limakalvon paksuus, keskimmäinen nenäkuorikko ja ontelon etuosa perustuvat yleiseen anatomiseen tietoon, eikä niitä ole mitattu. Mallin nenäkäytävien yhteistilavuus on noin 18 ml. Terveillä aikuisilla on mitattu 21,5 ± 4,4 ml. Alemman nenäkuorikon limakalvo on mallissa ohuempi kuin mitatuilla. Sivuonteloita, ylintä nenäkuorikkoa ja kyynelkanavan aukkoa ei ole mallissa.'
LAH = ['Borojeni ym. 2020, Int J Comput Assist Radiol Surg 15:87–98 (nenäontelon tilavuus, 47 tervettä aikuista)', 'El-Anwar ym. 2017, Int Arch Otorhinolaryngol 21(4) (alemman nenäkuorikon mitat, CC BY 4.0)']
auki = np.zeros(n, bool)
for s, e in ((1, 'L'), (-1, 'R')):
    A = ilma(s); auki |= A < 0; print(e, 'ilmaa ml', round(float((A < 0).sum())*h**3/1000, 2))
    F = np.maximum(np.maximum(np.maximum(-A, A - T_), edt(~(A < 0))*h - 1.25), y - TAKA - 3*np.clip((1495.5 - zz)/2, 0, 1)); F = np.maximum(F, -np.maximum((sierain(s) - 1.03)*2.4, zz - ALA - .3))
    v, f, _, _ = marching_cubes(np.pad(F, 1, constant_values=5), 0); m = trimesh.Trimesh((v - 1)*h + lo, f, process=True)
    if m.volume < 0: m.invert()
    m = max(m.split(only_watertight=False), key=lambda a: a.area); trimesh.smoothing.filter_taubin(m, .5, .53, iterations=12); v, f = np.array(m.vertices), np.array(m.faces)
    ao = np.interp(v[:, 1], [-195, -158], [40, 205]).round() # dark towards the nostril
    vie(K, 'nenaontelo_' + e, v, f, dict(n='Nenäontelon limakalvo (mallinnettu)', l='Tunica mucosa cavitatis nasi', en='nasal mucosa', s='resp', e=e, r='paa', g=6, mo='mitoista', mi=MI, lah=LAH,
        d='Limakalvo verhoaa hengitysilman tien sieraimesta nenänieluun. Se lämmittää, kostuttaa ja puhdistaa ilman. Nenäkuorikot lisäävät sen pinta-alaa.'), w=np.tile(np.array([8, 0, 0, 0, 255, 0, 0, 0], np.uint8), (len(v), 1)), ao=(ao, 52), virhe=(.06, .35))
# the skin loses the closed ends of the nostrils
F, J = K.f('FMA7163'), K.j('FMA7163'); a, b = [q[~np.isin(q, CAP).any(1)] for q in (F, J)]; print('ihosta poistuu', len(F) - len(a), 'ja', len(J) - len(b), 'kolmiota')
json.dump(dict(id='FMA7163', V=SV.round(4).ravel().tolist(), raw=K.r('FMA7163').ravel().tolist(), W=K.w('FMA7163').ravel().tolist(), F=a.ravel().tolist(), F1=b.ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(TYO + 'ulos/FMA7163.json', 'w'))
k = 2; S = auki[:n[0]//k*k, :n[1]//k*k, :n[2]//k*k].reshape(n[0]//k, k, n[1]//k, k, n[2]//k, k).mean((1, 3, 5)); np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'laskenta', 'leikkaus', 'nena.npz'), S=(1.1 - S).astype(np.float16), lo=lo - h/2, H=h*k) # as ontelo.npz: below .6 = open
# small arteries and nerves of the face that crossed the open space go round it
ulko = edt(auki)*h - edt(~auki)*h; ulko = gaussian_filter(ulko, 1.); G = np.stack(np.gradient(ulko, h), -1) # mm into the air, negative outside
at = lambda B, p: map_coordinates(B, ((p - lo)/h).T, order=1, mode='nearest')
for id in ('kasvot_a_maxillaris_L', 'kasvot_a_maxillaris_R', 'kasvot_n_alveolares_sup_L', 'kasvot_n_alveolares_sup_R'):
    v, f = lue(id); r0, w0 = K.r(id), K.w(id)
    if 'maxillaris' in id: # the end of a branch ran free across the space to the septum: it stops at the side wall
        m = trimesh.Trimesh(v, f, process=False); m.merge_vertices(digits_vertex=3); q = m.vertices; pois = (abs(q[:, 0] - XM) < 12.3) & (q[:, 1] > -180) & (q[:, 1] < -160) & (q[:, 2] > 1494) & (q[:, 2] < 1510)
        m.update_faces(~pois[m.faces].any(1)); m = max(m.split(only_watertight=False), key=lambda a: len(a.faces)); e = m.edges[trimesh.grouping.group_rows(m.edges_sorted, require_count=1)]; c = trimesh.graph.connected_components(e)
        P, T3 = [m.vertices], [m.faces]
        for ring in c: P.append([m.vertices[ring].mean(0)]); T3.append([[b, a, sum(map(len, P)) - 1] for a, b in e if a in ring]) # a lid
        m = trimesh.Trimesh(np.concatenate(P), np.concatenate(T3), process=False); assert m.is_watertight and m.is_winding_consistent
        j = cKDTree(v).query(m.vertices)[1]; print(id, 'poistui', len(f) - len(m.faces), 'kolmiota'); v, f, r0, w0 = np.array(m.vertices), np.array(m.faces), r0[j], w0[j]
    u = v.copy(); near = np.flatnonzero(((v > lo + 1) & (v < hi - 1)).all(1)); P = v[near]; tr = cKDTree(P); d, j = tr.query(P, k=min(60, len(P))); g = np.exp(-(d/1.6)**2)
    for _ in range(60):
        e = np.maximum(at(ulko, u[near]) + 2.1, 0)
        if e.max() < .1: break
        m = -np.stack([at(G[..., k], u[near]) for k in range(3)], 1); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9; m *= np.minimum(e, .5)[:, None]
        u[near] += (m[j]*g[:, :, None]).sum(1)/g.sum(1)[:, None]
    # the detour is even along the course
    s_ = u[near] - P
    for _ in range(3): s_ = (s_[j]*g[:, :, None]).sum(1)/g.sum(1)[:, None]
    u[near] = P + s_; raw = r0.copy(); mv = np.linalg.norm(u - v, axis=1) > .01; raw[:, :6] = np.clip(np.round((u - K.lo)/K.sc*65535), 0, 65535).astype('<u2').view(np.uint8).reshape(-1, 6)
    print(id, 'siirtyi', int(mv.sum()), 'enintään %.1f mm, ilmassa ennen %.1f jälkeen %.1f mm' % (np.linalg.norm(u - v, axis=1).max(), at(ulko, P).max(), at(ulko, u[near]).max()))
    json.dump(dict(id=id, V=u.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=w0.ravel().tolist(), F=f.ravel().tolist(), virhe=[0, .2], t={}), open(TYO + f'ulos/{id}.json', 'w'))
