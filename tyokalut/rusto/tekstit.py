import json,os
H=os.path.dirname(os.path.abspath(__file__))+'/'
D='Sileä nivelrusto, joka vähentää kitkaa ja jakaa kuormaa.'
OK='Open Knee(s), polvi oks009, Erdemir ym. (Cleveland Clinic), 34-vuotias mies, CC BY 4.0 https://simtk.org/projects/openknee'
FA='Faber ym. 2001, polven rusto naisilla ja miehillä, magneettikuvaus https://doi.org/10.1007/s002560000320'
HI='OARSI 2015, lonkan kuvantaminen: ruston paksuus lonkkamaljassa 1,3 mm ja reisiluun päässä 1,4 mm https://pmc.ncbi.nlm.nih.gov/articles/PMC4430132/'
AC='Lonkkamaljan rustopinta-ala, miehet 25,4 cm² (2024) https://pubmed.ncbi.nlm.nih.gov/39635919/'
SH='Carlson ym. 2023, olkanivelen ruston paksuus, miehet https://pmc.ncbi.nlm.nih.gov/articles/PMC10601562/'
EL='Miyamura ym. 2019, kyynärnivelen ruston paksuus alueittain https://pmc.ncbi.nlm.nih.gov/articles/PMC6766381/'
NI='Millington ym. 2007, nilkan ruston paksuus ja pinta-ala https://doi.org/10.1016/j.joca.2006.07.008'
RD='Pollock ym. 2013, värttinäluun alapään ruston paksuus https://doi.org/10.1016/j.jhsa.2013.04.037'
KA=['Waszczykowski ym. 2023, sormien nivelruston paksuus, CC BY 4.0 https://pmc.ncbi.nlm.nih.gov/articles/PMC10707289/','Podolsky ym. 2011, sormen keskinivelen ruston paksuus https://doi.org/10.1016/j.jhsa.2011.09.013','Peukalon ranne-kämmenluunivelen rusto 0,8 ja 0,7 mm https://pubmed.ncbi.nlm.nih.gov/12877846']
R={r[0]:r for r in json.load(open(H+'t/rep.json'))} if os.path.exists(H+'t/rep.json') else {}
f=lambda x:('%.1f'%x).replace('.',',')
def tk(k): # numbers of this model, left side
    r=R.get(k+'L'); return (f(r[2]),f(r[4])) if r else ('?','?')
K='Rusto on mitattu 34-vuotiaan miehen polvesta magneettikuvista ja sovitettu tähän luuhun. '
def poly(k,ref): a,t=tk(k); return K+f'Pinta-ala on {a} cm² ja paksuus keskimäärin {t} mm. '+ref
def mod(k,ref,why=''): a,t=tk(k); return f'Mallinnettu tämän luun nivelpinnalle julkaistuista paksuuksista. {ref} Mallissa pinta-ala on {a} cm² ja paksuus keskimäärin {t} mm.'+why
TR=' Rusto on paikoin mitattua ohuempi, koska mallin nivelrako on kapea.'
T={
'femD':dict(id='reisiluu_ala',n='Reisiluun alapään nivelrusto',l='Cartilago articularis femoris (distalis)',en='* articular cartilage of femoral condyles and trochlea',r='jalka',mi=poly('femD','Luovuttajalla paksuus oli keskimäärin 2,0 mm.'),lah=[OK,FA]),
'tibM':dict(id='saariluu_sisempi',n='Sääriluun sisemmän nivelnastan nivelrusto',l='Cartilago articularis condyli medialis tibiae',en='* articular cartilage of medial tibial plateau',r='jalka',mi=poly('tibM',''),lah=[OK,FA]),
'tibL':dict(id='saariluu_ulompi',n='Sääriluun ulomman nivelnastan nivelrusto',l='Cartilago articularis condyli lateralis tibiae',en='* articular cartilage of lateral tibial plateau',r='jalka',mi=poly('tibL',''),lah=[OK,FA]),
'pat':dict(id='polvilumpio',n='Polvilumpion nivelrusto',l='Cartilago articularis patellae',en='* articular cartilage of patella',r='jalka',mi=poly('pat','Luovuttajalla paksuus oli keskimäärin 3,0 mm. Mallissa se on ohuempi, koska nivelrako on kapea.'),lah=[OK,FA]),
'femH':dict(id='reisiluu_paa',n='Reisiluun pään nivelrusto',l='Cartilago articularis capitis femoris',en='* articular cartilage of femoral head',r='lantio',mo='mitoista',mi=mod('femH','Mitattu paksuus on noin 1,4–1,7 mm.',TR),lah=[HI]),
'acet':dict(id='lonkkamalja',n='Lonkkamaljan nivelrusto',l='Cartilago articularis acetabuli',en='* articular cartilage of acetabulum',r='lantio',mo='mitoista',d='Hevosenkengän muotoinen nivelrusto. Maljan pohjassa ei ole rustoa.',mi=mod('acet','Mitattu paksuus on noin 1,3–1,4 mm ja miehillä mitattu pinta-ala 25,4 cm².',TR),lah=[HI,AC]),
'humH':dict(id='olkaluu_paa',n='Olkaluun pään nivelrusto',l='Cartilago articularis capitis humeri',en='* articular cartilage of humeral head',r='kasivarsi',mo='mitoista',mi=mod('humH','Miehillä mitattu paksuus on keskimäärin 1,7 mm. Rusto on paksuin keskellä.',TR),lah=[SH]),
'glen':dict(id='lapaluu',n='Lapaluun nivelkuopan nivelrusto',l='Cartilago articularis cavitatis glenoidalis',en='* articular cartilage of glenoid cavity',r='kasivarsi',mo='mitoista',mi=mod('glen','Miehillä mitattu paksuus on keskimäärin 2,3 mm. Rusto on ohuin keskellä.',TR),lah=[SH]),
'humD':dict(id='olkaluu_ala',n='Olkaluun alapään nivelrusto',l='Cartilago articularis trochleae et capituli humeri',en='* articular cartilage of humeral trochlea and capitulum',r='kasivarsi',mo='mitoista',mi=mod('humD','Mitattu paksuus on 1,0–1,3 mm alueen mukaan.'),lah=[EL]),
'ulna':dict(id='kyynarluu',n='Kyynärluun yläpään nivelrusto',l='Cartilago articularis incisurae trochlearis et radialis ulnae',en='* articular cartilage of trochlear and radial notches',r='kasivarsi',mo='mitoista',mi=mod('ulna','Mitattu paksuus on 0,8–1,0 mm alueen mukaan.'),lah=[EL]),
'radH':dict(id='varttinaluu_paa',n='Värttinäluun pään nivelrusto',l='Cartilago articularis capitis radii',en='* articular cartilage of radial head',r='kasivarsi',mo='mitoista',mi=mod('radH','Mitattu paksuus on 0,7–1,1 mm. Rusto jatkuu pään reunan yli sivulle.'),lah=[EL]),
'radD':dict(id='varttinaluu_ala',n='Värttinäluun alapään nivelrusto',l='Cartilago articularis radii (distalis)',en='* articular cartilage of distal radial surface',r='kasi',mo='mitoista',mi=mod('radD','Mitattu paksuus on 0,6–0,8 mm.'),lah=[RD]),
'tal':dict(id='telaluu',n='Telaluun telan nivelrusto',l='Cartilago articularis trochleae tali',en='* articular cartilage of trochlea of ankle',r='jalkatera',mo='mitoista',mi=mod('tal','Mitattu paksuus on keskimäärin 1,1 mm ja pinta-ala 21,6 cm². Rusto on paksuin telan reunoilla.',TR),lah=[NI]),
'tibD':dict(id='saariluu_ala',n='Sääriluun alapään nivelrusto',l='Cartilago articularis tibiae (distalis)',en='* articular cartilage of tibial plafond',r='jalkatera',mo='mitoista',mi=mod('tibD','Mitattu paksuus on keskimäärin 1,2 mm ja pinta-ala 13,5 cm².',TR),lah=[NI]),
'fibD':dict(id='pohjeluu_ala',n='Pohjeluun alapään nivelrusto',l='Cartilago articularis malleoli lateralis',en='* articular cartilage of lateral malleolus',r='jalkatera',mo='mitoista',mi=mod('fibD','Mitattu paksuus on keskimäärin 0,9 mm ja pinta-ala 4,3 cm².'),lah=[NI]),
'kasi':dict(id='kasi',n='Käden nivelten nivelrusto',l='Cartilagines articulares manus',en='* articular cartilage of finger and thumb joints',r='kasi',mo='mitoista',mi='Mallinnettu sormien nivelten sekä peukalon ja ranteen välisen nivelen pinnoille. Ranneluiden väliset rustot puuttuvat. Mitattu paksuus on noin 0,4–0,8 mm luuta kohti. Mallissa rusto on noin puolet siitä, koska sormien nivelraot ovat kapeat.',lah=KA),
'kierukka':dict(mi='Nivelkierukka on mitattu 34-vuotiaan miehen polvesta magneettikuvista ja sovitettu tähän polveen.',lah=[OK]),
}
for k,t in T.items():
    if k!='kierukka': t.setdefault('d',D)
json.dump(T,open(H+'tekstit.json','w'),ensure_ascii=False,indent=1)
