"""The foreskin (its inner leaf and the tissue between the leaves; the outer leaf is the skin itself) and the frenulum under the glans."""
from siitin import *
k = Keho(); A = Varsi(k); Z = np.load(TYO + 'iho_kentat.npz'); G0 = Ruutu(Z['lo'], Z['hi'] - .01, float(Z['h'])); g = Ruutu((-22, -210, 694), (21, -164, 750), .33); I = lambda n: map_coordinates(Z[n], ((g.X - G0.o)/G0.h).T, order=1).reshape(g.n)
iho = I('pinta'); G = g.etaisyys(k.v('FMA18247'), k.f('FMA18247')); sh = np.minimum(g.etaisyys(k.v('FMA19618'), k.f('FMA19618')), g.etaisyys(k.v('FMA19617'), k.f('FMA19617'))); u, a, r = [q.reshape(g.n) for q in A.paikka(g.X)]
from scipy.ndimage import binary_fill_holes, binary_dilation, binary_erosion, distance_transform_edt
t = np.minimum(np.minimum(G, sh), g.etaisyys(k.v('FMA19667'), k.f('FMA19667'))) < .1; t = np.pad(t, 14); n = 9; t = distance_transform_edt(~t) <= n; t = binary_fill_holes(t); t = distance_transform_edt(t) > n; t = t[14:-14, 14:-14, 14:-14]; ytimessa = distance_transform_edt(t)*g.h; ulkona = distance_transform_edt(~t)*g.h # the urethra and the hollows of the glans are not room for the foreskin
G = np.where(t & (G > -.4), np.minimum(G, -ytimessa), G); u = np.where(r > 19, -99, u)
juuri = 82 + .8*np.cos(a) # where the inner leaf turns onto the shaft, just behind the corona
sis = smin(gaussian_filter(G, .8), sh - .9, 1.5) - .3; aukko = suuaukko(g.X).reshape(g.n) # the opening in front of the urethra, the same as in the skin
v, f = g.pinta(gaussian_filter(smax(smax(smax(iho + .85, -sis, .4), juuri - u, .6), .9 - aukko, .5), .7), pienin=300); E_ = (v, f)
YL = 'Muoto perustuu yleiseen anatomiseen tietoon. Sitä ei ole mitattu.'; U = dict(s='uro', k=0, r='lantio', x=0, e='')
vie(k, 'esinahka', v, f, dict(U, kuori=1, n='Esinahka', l='Preputium penis', en='foreskin', d='Ihon kaksinkertainen poimu, joka peittää terskan ja liukuu sen päältä taakse. Ulkolehti on tavallista ihoa. Sisälehti on ohut ja limakalvon kaltainen, ja se kiinnittyy terskan reunan taakse. Terskan alapinnalla esinahkaa pitää paikallaan jänne (frenulum).', mi='Osassa näkyvät sisälehti ja lehtien välinen kudos. Ulkolehti on osa ihoa. ' + YL), ['FMA18247'], virhe=(.05, .3), ao=(225, 245))
# frenulum: a thin upright fold in the midline under the glans, from behind the opening of the urethra to the inner leaf
g2 = Ruutu((-3.4, -200, 700), (2.2, -164, 748), .15); J = lambda F: map_coordinates(gaussian_filter(F.astype(float), .7), ((g2.X - g.o)/g.h).T, order=1).reshape(g2.n); G2 = J(np.minimum(G, 8)); u, a, r = [q.reshape(g2.n) for q in A.paikka(g2.X)]
x = g2.X[:, 0].reshape(g2.n) + .6; ala = np.cos(a); lev = np.interp(u, [90, 96, 103, 108], [.75, .6, .5, .35]); kor = np.interp(u, [84, 90, 98, 105, 105.1], [2.2, 2.2, 1.6, .3, .1])
fr = np.maximum(np.maximum(smax(abs(x) - lev, G2 - kor, .4), -.35 - G2), np.maximum(ala + .55, np.maximum(86 - u, u - 105))); v2, f2 = g2.pinta(gaussian_filter(fr, 1.), pienin=.3)
vie(k, 'esinahan_janne', v2, f2, dict(U, n='Esinahan jänne', l='Frenulum preputii penis', en='frenulum of foreskin', d='Ohut poimu terskan alapinnan keskiviivassa. Se yhdistää terskan esinahan sisälehteen ja vetää esinahan takaisin terskan päälle. Jänteessä kulkee pieni valtimo.', mi=YL), ['FMA18247'], virhe=(.03, .1), ao=(225, 245))
print('esinahka: ihosta', G0.arvo(Z['pinta'], v).max().round(2), 'terskasta', g.arvo(G, v).min().round(2), 'jänne: terskasta', g.arvo(G, v2).min().round(2), g.arvo(G, v2).max().round(2), 'ihosta', G0.arvo(Z['pinta'], v2).max().round(2))
kuva('esinahka', [(v, f, (.82, .5, .46))], ((8, -60), (-40, 0)), leikkaa=None); kuva('esinahka_l', [(v, f, (.82, .5, .46))], ((0, 0), (0, 180)), leikkaa=((-.8, 0, 0), (1, 0, 0))); kuva('janne', [(v2, f2, (.85, .55, .5))], ((0, 0), (-30, 90)))
