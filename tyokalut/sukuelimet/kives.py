"""Testis and epididymis: lobules, tunica albuginea, rete testis with the efferent ducts, epididymis. One side is made and the other is its mirror image in its own place."""
from sisalto import *
import trimesh
def aalto(p, s, a, b, n=10): r = np.random.default_rng(s); K = r.normal(size=(n, 3)); K /= np.linalg.norm(K, axis=1)[:, None]; K *= r.uniform(a, b, n)[:, None]*2*np.pi; return np.sin(p@K.T + r.uniform(0, 6.28, n)).sum(1)/np.sqrt(n/2)
def mutka(p, s, vali): # winding ridges, like a coiled duct seen through a thin coat
    return np.sin(aalto(p, s, .08, .22)*3.2 + p@np.array([.35, .3, .9])*2*np.pi/vali)
k = Keho(); sel = os.sys.argv[1:]; ULOS = {}
UUSI = dict(s='uro', k=0, r='lantio', x=0)
YLEIS = 'Muoto perustuu yleiseen anatomiseen tietoon. Sitä ei ole mitattu.'
for s, S in (('R', 'right'), ('L', 'left')):
    sg = PUOLI[s]; g = Ruutu(KIVES[s] - [22, 24, 26], KIVES[s] + [22, 24, 27], .4); q = sisään(s, g.X); E = ellipsi(s, g.X).reshape(g.n); LA = ['FMA7211'] if s == 'R' else ['FMA7212']
    # the mediastinum: thickening of the coat at the back, where the septa meet and the rete lies
    med = np.linalg.norm((q - [1.2, AKS[1] - 1.6, 1.])/[1., 1., 3.6], axis=1).reshape(g.n)*1.0 - 2.9
    kuori = .9 # thickness of the tunica albuginea
    sisus = smax(E + kuori, -med, .5)
    # 12 septa fan out from the mediastinum; the lobules between them are what is seen when the coat is taken off
    # the lobules are wedges with their points at the mediastinum: cells on the sphere of directions seen from there
    c = q - [1.2, AKS[1] - 1.6, 0]; c = c/[1, 1, 1.25]; u = c/(np.linalg.norm(c, axis=1)[:, None] + 1e-6); rng = np.random.default_rng(7); m = 34; h = (np.arange(m) + .5)/m; ph = np.arange(m)*2.39996 + rng.normal(size=m)*.25; z0 = h*1.02 - .02; siem = np.stack([np.sqrt(np.clip(1 - z0**2, 0, 1))*np.cos(ph), -z0, np.sqrt(np.clip(1 - z0**2, 0, 1))*np.sin(ph)], 1)
    d2, _ = cKDTree(siem).query(u + .05*np.stack([aalto(q, 11 + t, .03, .09) for t in range(3)], 1), k=2, workers=-1); ura = ((d2[:, 1] - d2[:, 0])*np.linalg.norm(c, axis=1)).reshape(g.n)
    loh = sisus + 1.15*np.exp(-(ura/1.15)**1.3) + .10*mutka(q, 3, 1.7).reshape(g.n)*np.clip(ura/1.5, 0, 1)
    v, f = g.pinta(loh, .5, pienin=20); ULOS['kives_' + s] = (v, f)
    if not sel or 'kives' in sel: vie(k, 'FMA7211' if s == 'R' else 'FMA7212', v, f, dict(d='Tuottaa siittiöitä ja testosteronia. Kudos jakautuu lohkoihin, joita erottavat ohuet väliseinät. Lohkoissa kiemurtelevat siementiehyet, joissa siittiöt syntyvät.', mi='Koko on sovitettu mittauksiin: 15 ml, kun terveillä miehillä ultraäänellä mitattu keskiarvo on noin 17 ml (Lotti ym. 2022, 248 miestä). Lohkojen muoto ja lukumäärä ovat kaavamaisia: todellisuudessa lohkoja on satoja ja siementiehyet ovat hiusta ohuempia.'), LA, virhe=(.09, .5))
    # tunica albuginea: the outer surface and the inner one, turned round
    a, fa = g.pinta(E, .3); b, fb = g.pinta(sisus - .04, .3); va, ff = np.r_[a, b], np.r_[fa, fb[:, ::-1] + len(a)]; ULOS['valko_' + s] = (va, ff)
    if not sel or 'valko' in sel: vie(k, 'kives_valkokalvo_' + s, va, ff, dict(UUSI, n='Kiveksen valkokalvo', l='Tunica albuginea testis', e=s, kuori=1, en=S + ' tunica albuginea of testis', d='Sitkeä sidekudoskuori kiveksen ympärillä. Takareunassa se paksunee kivesvälikarsinaksi (mediastinum testis), josta väliseinät lähtevät kivekseen ja jonka läpi suonet ja siementiehyet kulkevat.', mi='Paksuus, 0,9 mm, on valittu yleisen anatomisen tiedon mukaan. ' + YLEIS), LA, virhe=(.05, .3))
    # rete testis and the efferent ducts to the head of the epididymis
    C, r = lisakives(s); rng = np.random.default_rng(4); O = []; base = np.array([1.2, AKS[1] - 1.9, 0])
    P = [base + [rng.uniform(-.9, .9), rng.uniform(-.8, .7), z] for z in np.linspace(-7, 8.5, 22)]
    for i in range(len(P)):
        for j in range(i + 1, min(i + 4, len(P))):
            if j == i + 1 or rng.random() < .6: mid = (P[i] + P[j])/2 + rng.normal(size=3)*.35; O.append((paikka(s, kaari([P[i], mid, P[j]], .5)*[1, 1, 1]), .24, 6))
    paa = sisään(s, C[np.argsort(abs(np.arange(len(C)) - 9))[:1]])[0]
    for i, t in enumerate(np.linspace(0, 1, 7)): # seven ducts, from the top of the rete to the head
        a0 = P[-1 - i//2]; b0 = sisään(s, C[3 + int(t*9)][None])[0]; m1 = a0*.6 + b0*.4 + [0, .6, 1.5]; w = kaari([a0, m1, b0], .35); u = np.linspace(0, 1, len(w)); w = w + np.stack([np.sin(u*26 + i), np.cos(u*26 + i), 0*u], 1)*.35*np.clip(np.minimum(u, 1 - u)*4, 0, 1)[:, None]; O.append((paikka(s, w), .28, 6))
    v, f, _ = puu(O); ULOS['rete_' + s] = (v, f)
    if not sel or 'rete' in sel: vie(k, 'kives_verkko_' + s, v, f, dict(UUSI, n='Kivesverkko ja vientitiehyet', l='Rete testis et ductuli efferentes', e=s, en=S + ' rete testis and efferent ductules', d='Kivesverkko kerää siittiöt lohkojen tiehyistä. Siitä lähtee vientitiehyitä, jotka vievät siittiöt lisäkiveksen päähän.', mi='Tiehyiden kulku ja lukumäärä ovat kaavamaisia. ' + YLEIS), LA, virhe=(.03, .12))
    # epididymis: head, body and tail; the surface shows the windings of the duct inside
    g2 = Ruutu(C.min(0) - 6, C.max(0) + 6, .35); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; dd, j = cKDTree(C).query(g2.X, workers=-1); sl = (g2.X - C[j]); cr = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))][j] + (sl*T[j]).sum(1); fl = np.linalg.norm(sl - (sl*T[j]).sum(1)[:, None]*T[j], axis=1)
    D = g2.putki(C, r) + (.13*mutka(g2.X, 21, 1.8) + .16*aalto(g2.X, 31, .08, .2)).reshape(g2.n)
    D = smax(D, -(ellipsi(s, g2.X).reshape(g2.n) - .12), .25); v, f = g2.pinta(D, .4, pienin=5); ULOS['lisa_' + s] = (v, f)
    if not sel or 'lisa' in sel: vie(k, 'FMA18256' if s == 'R' else 'FMA18257', v, f, dict(d='Siittiöt kypsyvät ja varastoituvat siellä. Pää on kiveksen yläpäässä, runko kulkee takareunaa pitkin ja häntä jatkuu siemenjohtimeksi. Sisällä on yksi, useita metrejä pitkä kiemurteleva tiehyt.', mo='mitoista', mi='Muoto on mallinnettu tämän kiveksen pinnalle yleisen anatomisen tiedon mukaan. Molemmat puolet ovat samankokoiset. Pinnan kiemurat ovat kaavamaisia.'), LA, virhe=(.06, .35))
kuva('kives', [(*ULOS['kives_R'], (.86, .62, .45))], ((5, -150), (5, 60))); kuva('kives_verkko', [(*ULOS['rete_R'], (.85, .75, .6))], ((5, 180), (5, 60))); kuva('lisakives', [(*ULOS['lisa_R'], (.85, .7, .5)), (*ULOS['lisa_L'], (.7, .7, .85))], ((5, 90), (5, 180), (5, 0)))
kuva('valkokalvo', [(*ULOS['valko_R'], (.85, .82, .75))], ((60, -90), (90, -90)), leikkaa=(KIVES['R'], (0, 0, 1)))
