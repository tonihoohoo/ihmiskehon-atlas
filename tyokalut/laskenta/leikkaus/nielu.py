# leik.py <julkaisu>: the cut-face file knows that the pharynx, the larynx and the nasal cavity are open spaces; second run changes nothing
import sys,json,gzip,base64,numpy as np
f=sys.argv[1]+'/data/leikkaus.muoto.json';J=json.load(open(f));raw=gzip.decompress(base64.b64decode(J['data']));hl=int.from_bytes(raw[:4],'little');h=json.loads(raw[4:4+hl]);at=4+hl;ix=raw[at:at+h['nk']*4];at+=h['nk']*4;nb=h.get('nb',0);bits=raw[at:at+nb];run=raw[at+nb:]
X,Y,Z=h['n'];N=X*Y*Z;val=[];cnt=[];i=0
while i<len(run):
    v=run[i];i+=1;n=s=0
    while 1:
        c=run[i];i+=1;n|=(c&127)<<s;s+=7
        if c<128:break
    val.append(v);cnt.append(n)
d=np.repeat(np.array(val,'u1'),cnt);assert len(d)==N,(len(d),N);d=d.reshape(Z,Y,X);print('kenttä',h['n'],h['O'],h['h'],'v/f',[k[:3] for k in h['kannet'] if k[0]=='FMA7163'])
from scipy.ndimage import map_coordinates
new=d.copy();zz,yy,xx=np.meshgrid(*[np.arange(m) for m in(Z,Y,X)],indexing='ij');Pt=np.stack([xx,yy,zz],-1)*h['h']+np.array(h['O'])+.5*h['h']
for nimi in('ontelo','nena'): # pharynx and larynx, nasal cavity (../../nena/ontelo.py)
    o=np.load(sys.path[0]+f'/{nimi}.npz');q=((Pt-o['lo'])/float(o['H'])-.5);S=o['S'].astype('f4');m=((q>0)&(q<np.array(S.shape)-1)).all(-1);k=np.zeros(d.shape,bool);k[m]=map_coordinates(S,q[m].T,order=1)<.6;print(nimi,'avoinna ennen',int((d[k]&1).sum()),'/',int(k.sum()));new[k]|=1
print('avattu',int((new!=d).sum()),'ruutua')
fl=new.ravel();st=np.r_[0,np.where(np.diff(fl))[0]+1,N];out=bytearray()
for p,n in zip(st[:-1],np.diff(st)):
    out.append(int(fl[p]));n=int(n)
    while 1:
        c=n&127;n>>=7;out.append(c|(128 if n else 0))
        if not n:break
# inner surfaces of the pharynx, the larynx and the oesophagus (ontto.json, made with the cut-face tool): only for the shapes they were made for
if h.get('ontelot'):
    IX=list(np.frombuffer(ix,'<u4'));B=bytearray(bits)
    for k,(v,n,q,A,C) in json.load(open(sys.path[0]+'/ontto.json')).items():
        old=[e_ for e_ in h['ontelot'] if e_[0]==k]
        if old and old[0][1:3]==[v,n]:continue
        q=base64.b64decode(q);h['ontelot']=[e_ for e_ in h['ontelot'] if e_[0]!=k]+[[k,v,n,len(IX),len(A),len(IX)+len(A),len(C),len(B),len(q)]];IX+=A+C;B+=q
    ix=np.array(IX,'<u4').tobytes();bits=bytes(B);h['nk']=len(IX);h['nb']=len(B)
hb=json.dumps(h,separators=(',',':'),ensure_ascii=False).encode();hb+=b' '*(-(len(hb))%4)
r=len(hb).to_bytes(4,'little')+hb+ix+bits+bytes(out)
if (new==d).all() and json.loads(raw[4:4+hl])==h:print('leikkaus ennallaan');sys.exit()
J['tavut']=len(r);J['data']=base64.b64encode(gzip.compress(r,9,mtime=0)).decode();json.dump(J,open(f,'w'),ensure_ascii=False,separators=(',',':'));print('leikkaus',len(raw),'->',len(r))
