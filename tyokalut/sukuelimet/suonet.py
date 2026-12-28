"""Branches of the internal pudendal artery and the pudendal nerve in the perineum, and the vessels and nerves of the penis. Each starts where the old part ends; the old unnamed loose pieces of the penis leave."""
from reitti import *
k = Keho(); A = Varsi(k); t = Tila(k); Z = np.load(TYO + 'iho_kentat.npz'); g = Ruutu(Z['lo'], Z['hi'] - .01, float(Z['h'])); sh, pu, Gl = Z['sh'], Z['pussi'], Z['G']; KU = {}
PU = dict(R=dict(a='Z160f1', ipa='ipa_R', n='Z41ed2', al=(-4.9, -129.1, 789.3), nl=(-9.2, -123, 778.6), al0=(-25.5, -78.1, 776), k=-1, en='right'), L=dict(a='Ze5d92', ipa='ipa_L', n='Zb23b1', al=(4.6, -126.3, 790.1), nl=(8., -124.1, 779.9), al0=(22.1, -82.1, 777.2), k=1, en='left'))
YL = 'Kulku perustuu yleiseen anatomiseen tietoon. Sitä ei ole mitattu.'
def lahin(i, p): v = k.v(i); j = np.argsort(np.linalg.norm(v - np.array(p), axis=1))[:8]; R = k.r(i)[j[0]]; return v[j].mean(0), (int(R[12]) + 256*int(R[13]))/10 # middle of the trunk near a place, and how far along it
def ohut(C, a, b): return np.linspace(a, b, len(C))
def tee(id, O, s, n, l, en, d, laji, lahde, suku=1, mi=YL, vari=None):
    v, f, m = puu(O); vie(k, id, v, f, dict(n=n, l=l, s=laji, k=1, e=s, r='lantio', x=0, en=en, d=d, mi=mi, **({'suku':1} if suku else {})), lahde, matka=m, virhe=(.03, .12)); KU[id] = (v, f, vari or dict(artery=(.8, .25, .2), vein=(.35, .4, .7), nervep=(.9, .8, .4))[laji])
def varrella(u, kulma, taso, F=sh): return A.kohta(u, kulma, g, F, taso)
def haara(C, i, loput, r, n=6, d0=0): q = np.r_[[C[i]], loput]; q = kaari(q, .9); return (q, r if np.isscalar(r) else ohut(q, *r), n, d0 + i)
def takaseina(x, z): # a place on the back of the scrotum under the skin
    y = np.arange(-108, -165, -.3); q = np.stack([np.full(len(y), x), y, np.full(len(y), float(z))], -1); return q[np.argmax(g.arvo(pu, q) < -1.3)]
def lihakseen(C, i, id, r): v = k.v(id); c = trimesh.Trimesh(v, k.f(id)).triangles_center; j = np.argmin(np.linalg.norm(c - C[i], axis=1)); e = c[j] - C[i]; L = np.linalg.norm(e); return haara(C, i, [C[i] + e*.55 + [0, -1.2, -.3], c[j] + e/L*.6], (r, r*.6))
for s, o in PU.items():
    q = o['k']; E = o['en']; print(s)
    # ---- perineum: artery
    P0, m0 = lahin(o['ipa'], o['al0']); L0 = [P0, (q*14.5, -93, 755.5), (q*13, -121, 752), takaseina(q*17, 736)]; C = t.tie(L0, .55); O = [(C, ohut(C, .72, .38), 8, m0)]; i = int(np.argmin(abs(C[:, 1] + 118)))
    for x, z in ((8, 730), (21, 731)): e = takaseina(q*x, z); W = t.tie([C[i], e], .4, kierrosta=50); O.append((W, ohut(W, .36, .22), 6, m0 + i))
    O.append(lihakseen(C, int(np.argmin(abs(C[:, 1] + 96))), 'bulbospongiosus', .26)[:3] + (m0 + 20,)); O.append(lihakseen(C, int(np.argmin(abs(C[:, 1] + 86))), 'ischiocavernosus_' + s, .26)[:3] + (m0 + 12,))
    tee('a_perinealis_' + s, O, s, 'Välilihavaltimo', 'A. perinealis', E + ' perineal artery', 'Sisemmän häpyvaltimon haara. Kulkee välilihan lihasten pinnalla eteenpäin ja antaa niille haaroja. Päätehaarat menevät kivespussin takaosan ihoon (rr. scrotales posteriores).', 'artery', [o['ipa'], 'bulbospongiosus', 'FMA7163'])
    P0, m0 = lahin(o['ipa'], (q*33, -66, 790)); C = t.tie([P0, (q*19, -58, 770), (q*12.5, -56, 760)], .5); O = [(C, ohut(C, .6, .38), 8, m0)]; i = int(len(C)*.55)
    for e in ((q*11.5, -44, 764), (q*10.5, -64, 757)): W = t.tie([C[i], e], .35, kierrosta=40); O.append((W, ohut(W, .34, .22), 6, m0 + i))
    tee('a_rectalis_inf_' + s, O, s, 'Alempi peräsuolivaltimo', 'A. rectalis inferior', E + ' inferior rectal artery', 'Sisemmän häpyvaltimon haara. Kulkee istuinkyhmyn ja peräaukon välisen rasvan läpi peräaukon ulompaan sulkijalihakseen ja sen ympärillä olevaan ihoon.', 'artery', [o['ipa'], 'FMA21930'], suku=0)
    # ---- perineum: nerve, beside the artery
    P0, m0 = lahin(o['n'], (q*21, -87, 771)); C = t.tie([P0, (q*17, -95, 756.5), (q*15.5, -120, 753), takaseina(q*20, 737)], .5); O = [(C, ohut(C, .62, .36), 8, m0)]; i = int(np.argmin(abs(C[:, 1] + 116)))
    for x, z in ((11, 728), (18 if s == 'L' else 19.5, 730)): e = takaseina(q*x, z); W = t.tie([C[i], e], .35, kierrosta=50); O.append((W, ohut(W, .34, .2), 6, m0 + i))
    for y, m in ((-92, 'ischiocavernosus_' + s), (-97, 'bulbospongiosus')): O.append(lihakseen(C, int(np.argmin(abs(C[:, 1] - y))), m, .28)[:3] + (m0 + 10,))
    W = t.tie([C[3], (q*25, -72, 758)], .35, kierrosta=50); O.append((W, ohut(W, .32, .24), 6, m0 + 3)); O.append(lihakseen(W, len(W) - 1, 'transv_perinei_pinta_' + s, .24)[:3] + (m0 + 20,))
    tee('n_perinealis_' + s, O, s, 'Välilihahermo', 'N. perinealis', E + ' perineal nerve', 'Häpyhermon haara. Hermottaa välilihan lihaksia. Tuntohaarat menevät kivespussin takaosan ihoon (nn. scrotales posteriores).', 'nervep', [o['n'], 'bulbospongiosus', 'FMA7163'])
    # ---- penis: artery of the bulb and urethra, deep artery
    P0, m0 = lahin(o['a'], (q*12, -89, 776)); kc = A.P[:, 1]; bu = k.v('FMA19617'); bu = bu[bu[:, 1] < -78]; keski = lambda y: bu[abs(bu[:, 1] - y) < 2.5].mean(0)
    ur = k.v('FMA19667'); uu, ua, urr = A.paikka(ur); ukp = lambda u: ur[(abs(uu - u) < 1.6) & (ur[:, 1] < -118)].mean(0); sp = k.v('FMA19617'); su, sa, sr = A.paikka(sp); skp = lambda u: (lambda w: (w.min(0) + w.max(0))/2)(sp[(abs(su - u) < 1.6) & (sp[:, 1] < -118)])
    pisteet = [P0, keski(-88) + [q*4.2, 0, 1], keski(-96) + [q*4, 0, 0], keski(-108) + [q*3.6, 0, 0], keski(-116) + [q*3.5, 0, 0]] + [skp(u) + [q*3.4, 0, 0] for u in (4, 14, 24, 34, 44, 54, 64, 74, 82)]; C = kaari(pisteet, 1.2)
    tee('a_bulbi_penis_' + s, [(C, ohut(C, .55, .32), 8, m0)], s, 'Virtsaputken paisuvaisen valtimo', 'A. bulbi penis et a. urethralis', E + ' artery of bulb of penis', 'Tuo verta virtsaputken paisuvaisen tyveen ja jatkaa sen sisällä virtsaputken vieressä kohti terskaa.', 'artery', ['FMA19617'])
    P0, m0 = lahin(o['a'], (q*8, -99, 779 if s == 'R' else 784)); cv = k.v('FMA19618'); cu, ca, cr = A.paikka(cv)
    def kc_(u): w = cv[(abs(cu - u) < 1.6) & (cv[:, 1] < -118) & (abs(cv[:, 0]) < 20)]; w = w[(w[:, 0] + .8)*q > 0]; return (w.min(0) + w.max(0))/2
    va = cv[(cv[:, 1] > -114) & (cv[:, 1] < -106) & (cv[:, 0]*q > 0)]; C = kaari([P0, (va.min(0) + va.max(0))/2] + [kc_(u) for u in (2, 12, 22, 32, 42, 52, 62, 72, 82, 92)], 1.2); O = [(C, ohut(C, .6, .34), 8, m0)]
    for j, u in enumerate(range(18, 88, 7)): # helicine arteries: short twigs into the spongy tissue
        i = int(np.argmin(np.linalg.norm(C - kc_(u), axis=1))); a = j*2.4; e = np.array([np.cos(a), 0, 0]) + np.sin(a)*np.array([0, A.D[min(u, len(A.D) - 1)][1], A.D[min(u, len(A.D) - 1)][2]]); T_ = C[min(i + 2, len(C) - 1)] - C[i]; O.append(haara(C, i, [C[i] + e*1.6 + T_*.5, C[i] + e*2.9 + T_*.3 + np.cross(e, T_)*.3], (.24, .15), d0=m0))
    tee('a_profunda_penis_' + s, O, s, 'Siittimen syvä valtimo', 'A. profunda penis', E + ' deep artery of penis', 'Kulkee siittimen paisuvaisen sisällä. Sen kierteiset haarat (aa. helicinae) täyttävät paisuvaisen verellä erektiossa.', 'artery', ['FMA19618'], mi='Haarojen paikat ja lukumäärä ovat kaavamaisia. ' + YL)
    # ---- back of the penis: artery and nerve between the tunica of the corpora and the deep fascia
    m0 = lahin(o['a'], o['al'])[1]; u = np.arange(10, 90, 5.); C = kaari(np.r_[[o['al']], varrella(u, q*(12 + 2*np.sin(u*.23)), .68), varrella([92.], q*13, -.9, Gl)], 1.); O = [(C, ohut(C, .56, .36), 8, m0)]
    for u0 in (34, 50, 66, 80): i = int(np.argmin(np.linalg.norm(C - varrella([u0], q*12, .68), axis=1))); O.append(haara(C, i, varrella(u0 + np.array([2, 4, 5, 5.5, 6]), q*np.array([32, 55, 80, 105, 122]), .62), (.3, .18), d0=m0))
    tee('a_dorsalis_penis_' + s, O, s, 'Siittimen selkävaltimo', 'A. dorsalis penis', E + ' dorsal artery of penis', 'Sisemmän häpyvaltimon päätehaara. Kulkee siittimen selkäpuolella syvän kalvon alla terskaan ja antaa kiertäviä haaroja sivuille.', 'artery', [o['a'], 'FMA19618'])
    m0 = lahin(o['n'], o['nl'])[1]; C = kaari(np.r_[[o['nl']], t.tie([o['nl'], varrella([8.], q*30, .72)[0]], .4, kierrosta=50)[3::4], varrella(np.arange(12, 90, 5.), q*(25 + 1.5*np.sin(np.arange(12, 90, 5.)*.3)), .62), varrella([92.], q*27, -.8, Gl)], 1.); O = [(C, ohut(C, .5, .34), 8, m0)]
    for u0, a1 in ((26, 58), (40, 74), (54, 52), (64, 84)): i = int(np.argmin(np.linalg.norm(C - varrella([u0], q*25, .62), axis=1))); w = np.array([4, 9, 15, 21.]); O.append(haara(C, i, varrella(np.minimum(u0 + w, 88), q*(25 + (a1 - 25)*np.array([.35, .7, .92, 1.])), .55), (.3, .18), d0=m0))
    tee('n_dorsalis_penis_' + s, O, s, 'Siittimen selkähermo', 'N. dorsalis penis', E + ' dorsal nerve of penis', 'Häpyhermon päätehaara ja siittimen tärkein tuntohermo. Kulkee selkävaltimon ulkosivulla terskaan ja antaa haaroja sivuille.', 'nervep', [o['n'], 'FMA19618'])
# ---- veins of the back of the penis
u = np.arange(28, 88, 5.); j0 = (-1.1, -142.5, 800.9); m0 = lahin('Zf862b', j0)[1]; C = kaari(np.r_[[j0], varrella([20.], 0, 4.5), varrella(u, 1.5*np.sin(u*.2), .70), varrella([91.], 0, -.8, Gl)], 1.); O = [(C, ohut(C, .75, .5), 10, m0)]
for q in (-1, 1):
    for u0 in (42, 58, 73): i = int(np.argmin(np.linalg.norm(C - varrella([u0], 0, .7), axis=1))); O.append(haara(C, i, varrella(u0 + np.array([1, 2.5, 3, 3.5, 4]), q*np.array([22, 48, 75, 100, 118]), .8), (.34, .2), d0=m0))
tee('v_dorsalis_profunda_penis', O, '', 'Siittimen syvä selkälaskimo', 'V. dorsalis profunda penis', 'deep dorsal vein of penis', 'Kulkee siittimen selkäpuolen keskiviivassa syvän kalvon alla selkävaltimoiden välissä. Kerää veren terskasta ja paisuvaisista ja vie sen häpyliitoksen ali eturauhasen laskimopunokseen.', 'vein', ['FMA19618'])
j0, j1 = np.array((.1, -152.3, 800.)), np.array((-1.1, -148.2, 800.2)); m0 = lahin('Z91a0e', j0)[1]; u = np.arange(36, 84, 6.); C = kaari(np.r_[[j0], varrella([31.], 2, 7.5), varrella(u, 4 + 5*np.sin(u*.13), 1.95)], 1.); O = [(C, ohut(C, .55, .3), 8, m0), haara(C, 6, [(C[6] + j1)/2 + [0, 0, -.5], j1], (.45, .5), d0=m0)]
for q, u0 in ((1, 46), (-1, 54), (1, 66)): i = int(np.argmin(np.linalg.norm(C - varrella([u0], 4, 1.95), axis=1))); O.append(haara(C, i, varrella(u0 + np.array([4, 9, 14.]), q*np.array([24, 42, 55]), 1.95), (.3, .16), d0=m0))
tee('v_dorsalis_superficialis_penis', O, '', 'Siittimen pinnallinen selkälaskimo', 'V. dorsalis superficialis penis', 'superficial dorsal vein of penis', 'Kulkee heti ihon alla syvän kalvon päällä. Kerää veren siittimen ihosta ja esinahasta. Näkyy usein ihon läpi.', 'vein', ['FMA18247', 'FMA19618'])
for i in ('Z160f1', 'Ze5d92', 'Z0bb48', 'Zf862b', 'Z91a0e'): # a loose bit of twelve points in front of the symphysis leaves too
    v = k.v(i); vaihda(k, i, irti=(v[:, 1] < -138) & (v[:, 2] > 795) & (v[:, 2] < 806) & (abs(v[:, 0]) < 8) if i == 'Ze5d92' else None)
np.save(TYO + 'suonet_ku.npy', np.array([KU], dtype=object), allow_pickle=True)
for i, (v, f, c) in KU.items(): # numbers in place of pictures of the whole
    q = A.paikka(v)[0]; w = v[(v[:, 1] < -132) & (q > 24) & (q < 86)]; e = -g.arvo(Z['pinta'], v[(v >= g.o).all(1) & (v[:, 1] < -120)]); print(i, 'kerroksessa', *([g.arvo(sh, w).min().round(2), g.arvo(sh, w).max().round(2)] if len(w) else ['-']), 'ihosta vähintään', e.min().round(2) if len(e) else '-')
