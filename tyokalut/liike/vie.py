import sys,pickle,json,os; from mal import *; from fit import logm,HIPC
def smo(x,per):
    a=np.r_[x[-1:],x,x[:1]] if per else np.r_[2*x[:1]-x[1:2],x,2*x[-1:]-x[-2:-1]]
    if per and np.abs(x[0]-x[-1]).max()>3 and x.shape[1]==3: a=np.r_[x[:1],x,x[-1:]]
    return (a[:-2]+2*a[1:-1]+a[2:])/4
CM=lambda t:{"t":f"CMU Graphics Lab Motion Capture Database, {t}","u":"http://mocap.cs.cmu.edu"}
MM={"t":"MM-Fit (Strömbäck, Huang & Radu 2020), CC BY 4.0","u":"https://zenodo.org/records/7672767"}
OC={"t":"OpenCap (Uhlrich ym. 2023), kyykkymittaus","u":"https://www.opencap.ai"}
VID="Asennot on arvioitu videosta ja keskiarvoistettu useista toistoista."
STU=" Liike on kuvattu liikekaappausstudiossa, ei vedessä."
SEI=" Mittauksessa istuttiin; tässä jalat on asetettu seisoma-asentoon."
POS=" Rytmi on mitattu, mutta raajojen linjauksia on siistitty liikkeen tavanomaisen suoritustekniikan mukaan."
kg=lambda p,a,b:{"paikka":p,"kg":[a,b]}
T=[
('kavely','Kävely','Perusliikkeet','Tavallinen kävely: toinen jalka on aina maassa ja kädet heilahtavat jalkojen vastatahtiin.',{"t":"OpenSim Gait2392, subject01 (jalat ja vartalo); CMU Graphics Lab Motion Capture Database, 07_01 (kädet)","u":"https://github.com/opensim-org/opensim-models"},'Jalkojen ja vartalon liike on mitattu juoksumatolla. Käsien heilunta on lisätty toisen henkilön mitatusta kävelystä, ja vartalon keskimääräistä etukallistusta on oikaistu 9 astetta.',None),
('juoksu','Juoksu','Perusliikkeet','Reipas juoksu: askelten välissä molemmat jalat ovat hetken ilmassa.',{"t":"Hamner & Delp 2013, OpenSim-juoksuaineisto (OpenSim Pipelines), subject02","u":"https://simtk.org/home/nmbl_running"},'Mitattu juoksumatolla.',None),
('hyppyheitto','Hyppyheitto','Koripallo','Pallo nostetaan pään yläpuolelle, ja heitto irtoaa hypyn aikana.',CM('124_05'),'Palloa ei ole piirretty.',None),
('vapaaheitto','Vapaaheitto','Koripallo','Heitto lähtee polvista ja päättyy ranteen ojennukseen, eivätkä jalat irtoa kunnolla lattiasta.',CM('124_04'),'Palloa ei ole piirretty.',None),
('kuljetus','Pallon kuljetus','Koripallo','Palloa pomputetaan oikealla kädellä kävelyvauhdissa.',CM('06_02'),'Palloa ei ole piirretty.',None),
('layup','Lay-up','Koripallo','Vauhtiaskelten jälkeen ponnistetaan ja heitetään pallo yhdellä kädellä läheltä koria.',CM('124_06'),'Palloa ei ole piirretty. Hahmo liikkuu noin neljä metriä.',None),
('potku','Pallon potku','Jalkapallo','Tukijalka asettuu maahan, ja potkaiseva jalka heilahtaa takaa eteen.',CM('10_02'),'Palloa ei ole piirretty.',None),
('syotto','Syöttö','Baseball','Syöttäjä nostaa etujalan, astuu pitkälle eteen ja heittää oikealla kädellä.',CM('124_01'),'Palloa ei ole piirretty.',None),
('korkeushyppy','Tasajalkahyppy','Yleisurheilu','Hyppy tasajalkaa eteenpäin: kyykistys, käsien heilautus, ponnistus ja alastulo.',CM('118_15'),None,None),
('haaraperus','Haaraperushyppy','Voimistelu','Jalat hyppäävät haaralleen samalla, kun kädet nousevat pään yläpuolelle.',CM('22_16'),None,None),
('karrynpyora','Kärrynpyörä','Voimistelu','Keho pyörähtää sivuttain käsien varassa jalkojen kulkiessa pään yli.',CM('49_06'),'Mallin ranteet taipuvat vähemmän kuin oikeat, joten kämmenet eivät asetu aivan lattian myötäisesti.',None),
('vapaauinti','Vapaauinti','Uinti','Kädet vetävät vuorotellen ja jalat potkivat ylös ja alas.',CM('126_10'),STU.strip(),None),
('rintauinti','Rintauinti','Uinti','Kädet vetävät yhtä aikaa sivulle ja jalat tekevät sammakkopotkun.',CM('125_03'),STU.strip(),None),
('selkauinti','Selkäuinti','Uinti','Selällään uidessa kädet kiertävät vuorotellen pään yli.',CM('126_01'),STU.strip(),None),
('perhosuinti','Perhosuinti','Uinti','Molemmat kädet heilahtavat yhtä aikaa eteen, ja keho aaltoilee.',CM('126_06'),STU.strip(),None),
('kyykky','Takakyykky','Kuntosali','Lonkat ja polvet koukistuvat yhtä aikaa, ja tanko lepää hartioilla.',OC,'Jalkojen ja lantion liike on mitattu ilman tankoa. Kädet on asetettu tangolle ja selkä suoristettu lähelle neutraalia.',kg('back',40,140)),
('kehonpainokyykky','Kyykky omalla painolla','Kuntosali','Syvä kyykky kädet rinnan edessä.',MM,VID,kg('none',0,0)),
('askelkyykkykuorma','Askelkyykky käsipainoilla','Kuntosali','Astutaan eteen vuorojaloin käsipainot vartalon sivuilla.',MM,VID+POS,kg('hand',16,60)),
('hauiskaanto','Hauiskääntö vuorokäsin','Kuntosali','Kyynärpää koukistuu ja paino nousee kohti olkapäätä, kädet vuorotellen.',MM,VID+POS,kg('hand',16,50)),
('vipunosto','Vipunosto sivulle','Kuntosali','Lähes suorat kädet nousevat sivukautta hartioiden tasolle.',MM,VID+SEI+POS,kg('hand',8,30)),
('kulmasoutu','Kulmasoutu käsipainoilla','Kuntosali','Vartalo on kallistettuna eteen, ja painot vedetään kohti kylkiä.',MM,VID+POS,kg('hand',24,100)),
('punnerrus','Punnerrus','Kuntosali','Keho pysyy suorana, kun kyynärpäät koukistuvat ja ojentuvat.',MM,VID+POS+' Kädet ovat nyrkissä, koska mallin ranne ei taivu riittävästi taakse.',kg('none',0,0)),
('istumaannousu','Istumaannousu','Kuntosali','Selinmakuulta noustaan istumaan polvet koukussa ja jalkapohjat lattiassa.',MM,VID+POS,kg('none',0,0)),
('maastaveto','Maastaveto','Kuntosali','Tanko nousee lattian läheltä lantion tasolle, kun polvet ja lonkat ojentuvat ja selkä pysyy suorana.',{"t":"Escamilla ym. 2000, Med Sci Sports Exerc 32(7):1265–1275","u":"https://pubmed.ncbi.nlm.nih.gov/10912892/"},'Liikettä ei ole mitattu. Se on rakennettu maastavedon tyypillisistä nivelkulmista.',kg('hand',60,200)),
]
def run(d,out,drop=(),fall=None):
    K=[]
    for id,n,laji,t,src,huom,ku in T:
        if id in drop: continue
        p=f'{d}/{id}.pkl'; p=p if os.path.exists(p) else f'{fall}/{id}.pkl'; r=pickle.load(open(p,'rb')); c=r['cfg']; Q=r['Q']/D*10; lp_=bool(c.get('loop') or c.get('fixN')); ks=DOFS+['tFL','tFR']
        if c.get('fF'): Q=np.c_[Q,np.full((len(Q),2),c['fF']/D*10)]; ks=ks+['fFL','fFR']
        # drop constant channels only when they equal the rest value -> keep all, simple for the player
        rv=logm(r['R'])
        for i in range(1,len(rv)): # keep the rotation vector continuous
            a=np.linalg.norm(rv[i]); 
            if a>1e-6:
                alt=rv[i]*(1-2*np.pi/a); 
                if np.linalg.norm(alt-rv[i-1])<np.linalg.norm(rv[i]-rv[i-1]): rv[i]=alt
        Q0=Q.copy(); Q,rv,tt=(smo(v,lp_) for v in(Q,rv,r['t']+r['R']@HIPC)); tt=tt-expm(rv)@HIPC
        o=dict(id=id,n=n,laji=laji,t=t,mitattu=id!='maastaveto',loop=bool(c.get('loop') or c.get('fixN')),vesi=bool(c.get('vesi')),src=src)
        if src is MM: o['tapa']='arvioitu videosta'
        if huom: o['huom']=huom
        if ku: o['kuorma']=ku
        o.update(k=ks,f=len(Q),q=np.rint(Q).astype(int).ravel().tolist(),r=np.round(np.c_[rv*1000,tt],1).ravel().tolist()); K.append(o)
    json.dump({"fps":30,"klipit":K},open(out,'w'),ensure_ascii=False,separators=(',',':')); print(out,len(K),os.path.getsize(out))
if __name__=='__main__':
    run('ulos',S+'sis/liikkeet.json',drop=('selkauinti',)); run('olka',S+'sis/liikkeet_olka.json',fall='ulos')
