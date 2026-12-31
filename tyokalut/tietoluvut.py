# tietoluvut.py: the numbers on the page Tietoa mallista are counted from the model and the data, so that they do not grow old. leima.py runs this before it marks the files.
# A number is found by the id of its section and its label. A label that is not on the page stops the run: change it here and in site/data/tietoa.json together.
import base64,gzip,json
def laske(J):
    R=lambda f:json.load(open(J+'data/'+f+'.json',encoding='utf8'));P=R('osat')['parts'];n=lambda f:sum(1 for p in P if f(p));iso=lambda v:f'{v:,}'.replace(',','\u00a0')
    K=R('liikkeet')['klipit'];mit=lambda k:bool(k.get('mitattu')) or 'mocap.cs.cmu.edu' in json.dumps(k);V=[v for v in R('virheet').values() if isinstance(v,list)]
    z=gzip.decompress(base64.b64decode(R('kiinnitykset.muoto')['data']));A=json.loads(z[4:4+int.from_bytes(z[:4],'little')])['a']
    kuvat=R('kuvat');sair=R('sairaudet')['sairaudet'];vam=R('vammat')['vammat'];iho=R('iho');koe=R('koostumus');ruoka=R('ruoansulatus');emg=R('emg')
    muodot=sum(len(gzip.compress(open(J+f'data/{f}.muoto.json','rb').read(),6,mtime=0)) for f in ('luut','lihakset','elimet','suonet','hermosto','iho','lisat'))
    S={'mika':{'Osia mallissa':iso(len(P)),'Lihaksia ja lihasten osia':n(lambda p:p['s']=='muscle'),'Luita ja luiden osia':n(lambda p:p['s']=='bone'),'Liikkeitä':len(K),'Vammoja':len(vam),'Sairauksia':len(sair)},
     'keho':{'Lihasten kiinnitysalueita':iso(len(A)),'Niistä mallinnettuja':iso(sum(1 for a in A if len(a)>5 and a[5]==2)),'Osia, joissa on yhdistyspala':n(lambda p:p.get('silta'))},
     'mallinnettu':{'Mallinnettuja osia, kun vasen ja oikea lasketaan erikseen':n(lambda p:p.get('mo')=='mitoista' or '(mallinnettu)' in p['n']),'Kaavamaisia osia':n(lambda p:p.get('x')),'Mittoja, joita on verrattu julkaistuihin':len({(p['n'],v['suure']) for p in P for v in p.get('vertailu') or []})},
     'liike':{'Liikkeitä':len(K),'Tallenteeseen tai mittaukseen perustuvia':sum(map(mit,K)),'Näistä arvioitu videosta':sum('MM-Fit' in json.dumps(k) for k in K),'Tutkimusten luvuista rakennettuja':sum(not mit(k) for k in K),'Suoritusvirheitä':f'{sum(map(len,V))}, {len(V)} liikkeessä'},
     'kuormitus':{'Liikkeitä, joihin löytyi EMG-lukuja':len(emg['klipit']),'EMG-tutkimuksia':len(emg['lahteet'])},
     'toiminnot':{'Aterioita ja juomia':len(ruoka['ateriat']),'Niiden yhdistelmiä':len(ruoka['yhdistelmat'])},
     'leikkausmallit':{t:len((iho if f=='iho' else R(f))['rakenne']) for t,f in (('Ihon rakenteita','iho'),('Kynnen rakenteita','kynsi'),('Hampaan rakenteita','hammas'),('Luun rakenteita','luu'),('Lihaksen rakenteita','lihas'))},
     'kuvat':{'Oikeita potilas- ja vertailukuvia':len({q['f'] for v in kuvat.values() for q in v}),'Vammoja ja sairauksia, joista on oikea kuva':len(kuvat)},
     'vaivat':{'Vammoja':len(vam),'Sairauksia':len(sair),'Ihosairauksia ja ihomuutoksia':len(iho['taudit'])},
     'ika':{'Ikääntymisen lähteitä':len(R('ika')['lahteet']),'Kehonkoostumuksen vertailuja':len(koe['vertailu']),'Kehonkoostumuksen lähteitä':len(koe['lahteet'])},
     'piirto':{'Kolmioita kaikissa osissa':f"noin {sum(p['f'] for p in P)/3e6:.1f} miljoonaa".replace('.',','),'Ladattavat muodot':f'noin {muodot/1e6:.0f} Mt'}}
    return {s:{k:str(v) for k,v in L.items()} for s,L in S.items()}
def kirjoita(J):
    f=J+'data/tietoa.json';o=open(f,encoding='utf8').read();d=json.loads(o);O={s['id']:s for s in d['osiot']}
    for s,L in laske(J).items():
        rivit={r[0]:r for r in O[s].get('luvut',[])}
        for k,v in L.items():assert k in rivit,f'tietoa.json, {s}: rivi puuttuu: {k}';rivit[k][1]=v
    tyhjat=[r[0] for s in d['osiot'] for r in s.get('luvut') or [] if not r[1]];assert not tyhjat,f'tietoa.json: luku puuttuu: {tyhjat}'
    u=json.dumps(d,ensure_ascii=False,indent=1)+'\n'
    if u!=o:open(f,'w',encoding='utf8').write(u)
