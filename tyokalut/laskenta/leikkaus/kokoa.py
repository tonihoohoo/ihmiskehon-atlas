# data/leikkaus.muoto.json from kierrokset.json, kannet.json and kentta5.npz :  kokoa.py <data folder>
import json,struct,gzip,base64,sys,numpy as np
R=json.load(open('kierrokset.json'));K=json.load(open('kannet.json'));d=np.load('kentta5.npz');f=d['f'].ravel();ix=[];L=[]
for k,(v,n,a,b) in K.items():L.append([k,v,n,len(ix),len(a),len(ix)+len(a),len(b)]);ix+=a+b
H=[];bits=b''
for k,(v,n,q,a,b) in json.load(open('ontelot.json')).items():
    q=base64.b64decode(q);H.append([k,v,n,len(ix),len(a),len(ix)+len(a),len(b),len(bits),len(q)]);ix+=a+b;bits+=q
e=np.flatnonzero(np.diff(f))+1;s=np.r_[0,e];n=np.diff(np.r_[s,len(f)]);o=bytearray()
for v,c in zip(f[s],n):
    o.append(int(v));c=int(c)
    while c>127:o.append(c&127|128);c>>=7
    o.append(c)
h=json.dumps(dict(versio=2,nk=len(ix),n=[int(x) for x in d['f'].shape[::-1]],O=[float(x) for x in d['lo']],h=float(d['h']),kerros=R,kannet=L,ontelot=H,nb=len(bits)),separators=(',',':')).encode();h+=b' '*(-len(h)%4)
b=struct.pack('<I',len(h))+h+np.array(ix,'<u4').tobytes()+bits+bytes(o);g=gzip.compress(b,9,mtime=0)
json.dump(dict(selite='Leikkauspinnan kartta: osien piirtokierrokset, avoimien kuorten kannet, onttojen elinten sisäpinnat ja kenttä, joka kertoo rasvan ja ontelot (mallinnettu). Avaa muoto.js.',koodaus='gzip+base64',tavut=len(b),data=base64.b64encode(g).decode()),open(sys.argv[1]+'/leikkaus.muoto.json','w'),ensure_ascii=False,separators=(',',':'));print(len(b),len(g))
