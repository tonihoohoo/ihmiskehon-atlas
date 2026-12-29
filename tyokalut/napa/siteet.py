"""What comes to the navel from inside: the scar that closes the ring, the round ligament of the liver, the median umbilical ligament (urachus) and the two medial ones (closed umbilical arteries).
Each course is the cheapest way along the back of the abdominal wall in the space the model leaves free. ATLAS_TYO=<folder> python3 siteet.py (after iho.py)"""
import os, sys, numpy as np
A_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(A_, '..', 'sukuelimet'))
from kirjasto import *; from scipy.ndimage import distance_transform_edt, binary_fill_holes; from skimage.graph import MCP_Geometric
from scipy.ndimage import gaussian_filter1d; from scipy.interpolate import PchipInterpolator
K = Keho(); Z = np.load(TYO + 'napa.npz'); X0, Z0 = Z['C']; RZ = Z0 + 1.6; lo, hi, h = np.array([-62., -206, 820]), np.array([62., -50, 1112]), 1.
SKIP = ('skin', 'fat'); parts = [i for i, p in K.P.items() if p['s'] not in SKIP]; BL = 'FMA15900'; ART = {1:'Ze5d92', -1:'Z160f1'}; LIV = 'FMA7197'; WALL = ['FMA11336', 'FMA13377', 'FMA13378', 'FMA22344', 'FMA22345', 'FMA13892', 'FMA13893', 'FMA13336', 'FMA13337']
def points(i, step=.7):
    t = K.v(i)[K.f(i)]; t = t[((t.min(1) < hi) & (t.max(1) > lo)).all(1)]
    if not len(t): return np.zeros((0, 3))
    L = np.linalg.norm(t[:, [1, 2, 0]] - t, axis=2).max(1); out = []
    for n in np.unique(np.ceil(L/step).astype(int).clip(1, 60)):
        q = t[np.ceil(L/step).astype(int).clip(1, 60) == n]; a, b = [k.ravel() for k in np.mgrid[:n + 1, :n + 1]]; k = a + b <= n; a, b = a[k]/n, b[k]/n; out.append((q[:, None, 0]*(1 - a - b)[None, :, None] + q[:, None, 1]*a[None, :, None] + q[:, None, 2]*b[None, :, None]).reshape(-1, 3))
    q = np.concatenate(out); return q[((q > lo) & (q < hi)).all(1)]
S = {i:points(i) for i in parts}; S = {i:q for i, q in S.items() if len(q)}; n = np.ceil((hi - lo)/h).astype(int) + 1; ix = lambda p: np.round((np.atleast_2d(p) - lo)/h).astype(int).clip(0, n - 1)
def field(ids, front=False):
    g = np.ones(n, bool)
    for i in ids: # the inside of a closed part is not free either
        k = ix(S[i]); a, b = k.min(0), k.max(0) + 1; q = np.zeros(b - a, bool); q[tuple((k - a).T)] = True; g[tuple(slice(*t) for t in zip(a, b))] &= ~binary_fill_holes(q)
    if front: # nor is what lies in front of the back of the abdominal wall
        w = np.zeros(n, bool)
        for i in WALL: k = ix(S[i]); w[tuple(k.T)] = True
        g &= ~np.flip(np.maximum.accumulate(np.flip(w, 1), 1), 1)
    return distance_transform_edt(g)*h
WALL = [i for i in WALL if i in S]; allp, wall = field(S, True), field(WALL, True); T = cKDTree(np.concatenate(list(S.values()))); own = np.concatenate([[k]*len(q) for k, q in enumerate(S.values())]); names = list(S)
XYZ = np.stack(np.meshgrid(*[lo[k] + h*np.arange(n[k]) for k in range(3)], indexing='ij'), -1)
def way(P, free, line=None): # P: points it has to pass; free: parts it may touch at its ends
    out = []; near = field(free) if free else np.full(n, 99.); e = allp.copy()
    for a, b in zip(P[:-1], P[1:]):
        a, b = ix(a)[0], ix(b)[0]; ends = np.minimum(*[np.linalg.norm(XYZ - lo - q*h, axis=-1) for q in (a, b)])
        c = 1 + 60*np.exp(-(e/1.1)**2) + 900*(e < .5) + (.12*np.clip(np.abs(XYZ[..., 0] - np.interp(XYZ[..., 2], *line)) - 1, 0, 25) if line else 0) + 6*np.clip(3 - e, 0, 3)/3 + .55*np.clip(wall - 2, 0, 12); c = np.where((ends < 4) & ((near < 3) | (e < 1.2)), 3, c); m = MCP_Geometric(c); m.find_costs([tuple(a)], [tuple(b)]); w = np.array(m.traceback(tuple(b)))*h + lo; out.append(w if not out else w[1:])
    q = np.concatenate(out); q[0], q[-1] = P[0], P[-1]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; u = np.arange(0, s[-1], 1.); q = np.stack([np.interp(u, s, q[:, k]) for k in range(3)], 1); q = np.r_[q, [P[-1]]]; f0, f1 = q[0].copy(), q[-1].copy(); q = gaussian_filter1d(q, 5, axis=0, mode='nearest'); q[0], q[-1] = f0, f1; return gaussian_filter1d(q, 1.2, axis=0, mode='nearest')
Y0 = lo[1] + h*(n[1] - 1 - np.argmax(np.flip(field(WALL) == 0, 1), 1)) # the back of the abdominal wall at each (x, z)
def along(z, x, gap=1.15): # behind the wall, right against it: a bowel that touches the wall may reach up to 2 mm into the cord, which is not seen
    z = np.asarray(z, float); u = np.linspace(0, 1, 160); t = np.linspace(0, 1, len(z)); zz, xx = PchipInterpolator(t, z)(u), PchipInterpolator(t, x)(u); xx = gaussian_filter1d(xx, 5, mode='nearest'); a, b = np.round((xx - lo[0])/h).astype(int), np.round((zz - lo[2])/h).astype(int); y = np.array([max(Y0[i + d, k] for d in (-1, 0, 1)) for i, k in zip(a, b)]); y = gaussian_filter1d(np.maximum(y, gaussian_filter1d(y, 3, mode='nearest')), 4, mode='nearest') + gap; return np.c_[xx, y, zz]
def join(*L, soft=4):
    q = np.concatenate(L); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; s, i = np.unique(s, return_index=True); q = q[i]; u = np.linspace(0, s[-1], int(s[-1]) + 1); q = np.stack([np.interp(u, s, q[:, k]) for k in range(3)], 1); f0, f1 = q[0].copy(), q[-1].copy(); q = gaussian_filter1d(q, soft, axis=0, mode='nearest'); q[0], q[-1] = f0, f1; return gaussian_filter1d(q, 1, axis=0, mode='nearest')
def ribbon(C, wide, thick, m=14): # a cord flattened against the wall
    C = C[np.r_[0:len(C) - 1:2, len(C) - 1]]; k = len(C); s = np.linspace(0, 1, k); T_ = np.gradient(C, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; N = np.tile([0, 1., 0], (k, 1)); N -= T_*(N*T_).sum(1)[:, None]; l = np.linalg.norm(N, axis=1); N[l < .25] = [1, 0, 0]; N -= T_*(N*T_).sum(1)[:, None]; N = gaussian_filter1d(N, 3, axis=0, mode='nearest'); N -= T_*(N*T_).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; S_ = np.cross(T_, N)
    a = np.arange(m)*2*np.pi/m; wd = np.interp(s, *wide)[:, None, None]*(1 + .06*np.sin(s*k*.21))[:, None, None]; th = np.interp(s, *thick)[:, None, None]; v = (C[:, None] + wd*np.cos(a)[None, :, None]*S_[:, None] + th*np.sin(a)[None, :, None]*N[:, None]).reshape(-1, 3); v = np.r_[v, [C[0] - T_[0]*.4, C[-1] + T_[-1]*.4]]
    i = np.arange(k - 1)[:, None]*m; q = np.arange(m)[None]; p = (q + 1) % m; A, B = (i + q).ravel(), (i + p).ravel(); f = np.r_[np.c_[A, B, B + m], np.c_[A, B + m, A + m]]; q = np.arange(m); p = (q + 1) % m; e = (k - 1)*m; f = np.r_[f, np.c_[np.full(m, k*m), p, q], np.c_[np.full(m, k*m + 1), e + q, e + p]]; w = v[f]; vol = np.einsum('ij,ij->i', w[:, 0], np.cross(w[:, 1], w[:, 2])).sum(); return v, f if vol > 0 else f[:, ::-1]
def check(id, v):
    z = v[:-2].reshape(-1, 14, 3).mean(1); print('  kulku', z[::12].round().astype(int).tolist())
    q = v[((v > lo + 3) & (v < hi - 3)).all(1)]; d, j = T.query(q); sg = {}
    import igl
    for k in np.unique(own[T.query(q, k=8, distance_upper_bound=4)[1].ravel().clip(0, len(own) - 1)]):
        i = names[k]; D = igl.signed_distance(q, K.v(i), K.f(i).astype(np.int64), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]
        if D.min() < -.3: sg[K.P[i]['n'] + ' ' + str(K.P[i]['e'])] = (round(float(D.min()), 1), int((D < -.3).sum()), q[D.argmin()].round().tolist())
    print('  sisällä:', sg)
LAH = ['Oh ym. 2008, Yonsei Med J 49:1004–1007 (napa-aukon koko ja siteiden kiinnitys, 57 vainajaa)']; MI = 'Muoto ja kulku on mallinnettu yleisen anatomisen tiedon mukaan, eikä niitä ole mitattu tästä kehosta. '
def part(id, n_, l, en, d, mi, e='', r='vatsa'): return dict(n=n_, l=l, s='lig', e=e, en=en, d=d, mi=MI + mi, lah=LAH, r=r, x=0, k=0, g=6, mo='mitoista')
back = -179.4 # just behind the linea alba at the ring
if __name__ == '__main__':
    made = {}
    # scar: from under the skin of the floor through the ring; wider at both ends
    a = np.arange(28)*2*np.pi/28; fl = Z['fv'][Z['fv'][:, 1] > -201.6]; yf = float(np.median(fl[:, 1])) + 1.4; R = [(yf - .3, 2.4, 2.0), (yf, 3.6, 3.0), (yf + 1.2, 3.7, 2.9), (-194.5, 3.2, 2.0), (-191.8, 2.85, 1.5), (-187, 2.8, 1.45), (-182, 2.85, 1.5), (-180.6, 3.6, 2.4), (-179.2, 3.7, 2.6), (-178.4, 2.6, 1.8)]
    c = np.array([X0, 0, RZ]); v = np.concatenate([np.c_[c[0] + p*np.cos(a)*(1 + .05*np.sin(3*a + y)), np.full(28, y), c[2] + (.4 if y < -195 else 0) + q*np.sin(a)*(1 + .05*np.cos(2*a + y))] for y, p, q in R]); k = len(R); v = np.r_[v, [[c[0], R[0][0] - .1, c[2] + .4], [c[0], R[-1][0] + .3, c[2]]]]; f = []
    for i in range(k - 1):
        for j in range(28): q = (j + 1) % 28; f += [[i*28 + j, i*28 + q, (i + 1)*28 + q], [i*28 + j, (i + 1)*28 + q, (i + 1)*28 + j]]
    f += [[(j + 1) % 28, j, k*28] for j in range(28)] + [[(k - 1)*28 + j, (k - 1)*28 + (j + 1) % 28, k*28 + 1] for j in range(28)]; f = np.array(f); w = v[f]; f = f if np.einsum('ij,ij->i', w[:, 0], np.cross(w[:, 1], w[:, 2])).sum() > 0 else f[:, ::-1]
    made['napa_arpi'] = (v, f, part('', 'Navan arpikudos', 'Cicatrix umbilicalis', 'umbilical scar', 'Tiivis arpikudos, joka sulkee napa-aukon ja kiinnittää navan ihon vatsan seinämään. Napanuoran suonet kulkivat aukosta ennen syntymää. Aukko on seinämän heikko kohta, josta napatyrä voi työntyä.', 'Aukon koko on julkaistusta mittauksesta.'), ['FMA11336'])
    # round ligament: from the upper edge of the ring to the lower edge of the liver, right of the middle
    L = K.v(LIV); q = L[(abs(L[:, 0] + 14) < 9) & (L[:, 1] < -150)]; q = q[np.argsort(q[:, 2])[:40]]; e = q[np.argmin(q[:, 1])] + [0, 1, 1.5]; C = join([[X0, back, RZ + 1.5]], along([994, 1010, 1025, 1040, 1052, 1070, e[2] - 6], [X0, 1, 4, 6, 3, -5, e[0] + 2]), [e]); print('maksa', e.round(), 'pituus', len(C)); v, f = ribbon(C, ([0, .06, 1], [1.6, 2.1, 2.3]), ([0, .06, 1], [.9, 1.0, 1.3])); check('t', v)
    made['napa_maksaside'] = (v, f, part('', 'Maksan pyöreä side', 'Lig. teres hepatis', 'ligamentum teres, closed umbilical vein', 'Umpeutunut napalaskimo. Ennen syntymää se toi istukasta hapekkaan veren sikiön maksaan. Side kulkee navasta maksan alareunaan.', 'Mallin maksassa ei ole siteen uurretta, joten side päättyy maksan alareunaan. Sitä ympäröivää sirppisidettä ei ole mallinnettu.'), ['FMA11336', LIV])
    # urachus
    B = K.v(BL); e = B[np.argmax(B[:, 2] - .35*np.abs(B[:, 0]) - .55*(B[:, 1] + 80))] + [0, 0, -1.]; mid = lambda x, z: np.array([x, K.v('FMA11336')[(abs(K.v('FMA11336')[:, 2] - z) < 6)][:, 1].max() + 2.2, z]); J = np.array([X0, back, RZ - 1.8]); C = join([J], along([979, 930, 880, 853], [X0, -.8, -1, -1]), [e]); print('rakko', e.round(), 'pituus', len(C)); v, f = ribbon(C, ([0, .05, .9, 1], [1.4, 1.5, 1.8, 2.6]), ([0, .05, .9, 1], [.8, .9, 1.2, 2.0])); check('m', v)
    made['napa_rakkoside'] = (v, f, part('', 'Keskimmäinen napaside', 'Lig. umbilicale medianum', 'median umbilical ligament', 'Umpeutuneen virtsarakon käytävän (urachus) jäänne. Side kulkee virtsarakon kärjestä vatsan seinämän takapintaa pitkin napaan.', 'Mallissa se yhtyy muihin napasiteisiin aukon alareunassa. Näin oli neljäsosalla tutkituista.'), ['FMA11336', BL])
    for s, k in ((1, 'L'), (-1, 'R')):
        q = K.v(ART[s]); b = B[(B[:, 0]*s > 15)]; d, _ = cKDTree(b).query(q); m = (q[:, 1] < -40) & (q[:, 2] > 858) & (q[:, 2] < 874) & (q[:, 0]*s > 18); e = q[m][np.argmin(d[m])]; w = along([979, 945, 905, 872, 851], [X0 + s*2.2, s*8, s*17, s*25, s*33])[:-6]; g = XYZ[(np.abs(XYZ - [s*38, -98, 850]) < [7, 12, 9]).all(-1)]; g = g[np.argmax(np.minimum(allp[tuple(ix(g).T)], 4) - .1*np.linalg.norm(g - [s*38, -98, 850], axis=1))]; C = join([[X0 + s*.9, back, RZ - 1.8]], w, way([w[-1], g, e], [ART[s]])[9:], soft=8); print('valtimo', e.round(), 'pituus', len(C)); v, f = ribbon(C, ([0, .05, 1], [1.2, 1.5, 1.7]), ([0, .05, 1], [.7, .9, 1.4])); check(k, v)
        made['napa_valtimoside_' + k] = (v, f, part('', 'Sivumpi napaside', 'Lig. umbilicale mediale', 'medial umbilical ligament', 'Umpeutunut napavaltimo. Ennen syntymää se vei verta sikiöstä istukkaan. Side kulkee sisemmän lonkkavaltimon haarasta virtsarakon sivuitse navan alareunaan.', 'Valtimon avoimeksi jäänyttä alkuosaa ei ole erotettu.', e=k), ['FMA11336', ART[s]])
    lisa = {i:(q[0], q[1]) for i, q in made.items()}
    for i, (v, f, t, src) in made.items(): vie(K, i, v, f, t, src, virhe=(.02, .25), lisa=lisa, ohita=(i,))
