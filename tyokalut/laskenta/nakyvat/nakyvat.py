#!/usr/bin/env python3
"""nakyvat.py <site folder with .bin> <output folder(s)...>: data/nakyvat.json
a: from which of 192 directions each part can be seen when muscles, bones, ligaments and cartilage are in place, body as scanned
b: the same when only parts of the same limb segment cover it, for a body that moves
c: as b, without parts of which under 2 per cent shows, while a movement plays
virhe: distance of the light mesh from the fine one, 0.01 mm"""
import sys,json,os,subprocess,base64,numpy as np
H=os.path.dirname(os.path.abspath(__file__));R=os.path.abspath(sys.argv[1]);OUT=[os.path.abspath(d) for d in sys.argv[2:]];os.chdir(H);os.makedirs('t',exist_ok=True)
subprocess.check_call(['gcc','-O3','-march=native','-w','-o','t/nakyvat','nakyvat.c','-lm']);subprocess.check_call(['node','lodkaikki.mjs',R]);P=json.load(open(R+'/data/osat.json'))['parts'];ix=json.load(open('t/ix.json'));dom=json.load(open('t/dom.json'));g=[x if isinstance(x,str) else x.get('n') for x in json.load(open(R+'/data/luusto.json'))['groups']]
def seg(b):
    n=g[b]
    if n=='head':return 1
    if n in('pelvis','chest','neck') or n[0]=='L' and n[1:].isdigit() or n[:-1] in('clav','scap'):return 0
    s=0 if n[-1]=='R' else 6;t=n[:-1]
    k={'hum':0,'ulna':1,'rad':1,'hand':2,'thigh':3,'shin':4,'pat':4,'foot':5,'toes':5}.get(t,2 if t[0]=='d' and t[1:2].isdigit() else None)
    return None if k is None else 2+s+k
COVER={'muscle','bone','lig','cart'};J=2;res=[]
for table in 'ab':
    sg=[0 if table=='a' else seg(d) for d in dom]
    with open('t/parts.txt','w') as f:
        f.write(f'{len(P)}\n')
        for p,(a,n,b,t,*_),q in zip(P,ix,sg):f.write(f"{b} {t} {-1 if p['s']=='skin' or q is None else int(p['s'] in COVER)} {a} {q or 0}\n")
    K=[subprocess.Popen(['nice','t/nakyvat','t/v.bin','t/x0.bin','t/parts.txt',f't/n{j}.bin',str(192*j//J),str(192*(j+1)//J)],stderr=subprocess.DEVNULL) for j in range(J)]
    assert [k.wait() for k in K]==[0]*J;o=sum(np.fromfile(f't/n{j}.bin','u1').astype(int) for j in range(J)).astype('u1').reshape(2,len(P),24)
    no=np.array([p['s']=='skin' or q is None for p,q in zip(P,sg)]);o[:,no]=255;f=np.array([p['f'] for p in P])/3e3
    for t in o[:1 if table=='a' else 2]:bits=np.unpackbits(t,axis=1);print(table,'never seen',(bits[~no].sum(1)==0).sum(),'not judged',no.sum(),'kilotriangles seen per direction',(bits*f[:,None])[~no].sum(0).mean().round(),'of',f[~no].sum().round(),flush=True);res.append(base64.b64encode(t.tobytes()).decode())
subprocess.check_call(['nice','python3','lodtaulu.py']);T=json.load(open('t/taulu.json'));err=[round(100*max(t[2],.3*t[3])) for t in T]
for d in OUT:json.dump({'selite':'Mistä 192 suunnasta kukin osa näkyy (suunta i: z=1-(2i+1)/192, kulma i*2.39996, z ylös). a: keho paikallaan, b: vain saman raajan osat peittävät, c: sama ilman alle 2 prosentin vilahduksia. virhe: kevyen pinnan etäisyys tarkasta, 0,01 mm. Laskettu nakyvat.py:llä.','n':192,'osia':len(P),'a':res[0],'b':res[1],'c':res[2],'virhe':err,'f':[p['f'] for p in P]},open(d+'/data/nakyvat.json','w'),ensure_ascii=False,separators=(',',':'))
