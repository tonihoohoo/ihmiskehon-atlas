# kentta.py <julkaisu>: the open spaces of the head in the cut-face file; second run changes nothing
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
# closed: the orbits, the space beside the pharynx and under the base of the skull hold fat and connective tissue, not air. The pharynx itself, the nose, the sinuses, the mouth and the ear stay open
from scipy.ndimage import map_coordinates
o=np.load(sys.path[0]+'/ontelo.npz');new=d.copy();zz,yy,xx=np.meshgrid(*[np.arange(m) for m in(Z,Y,X)],indexing='ij');Pt=np.stack([xx,yy,zz],-1)*h['h']+np.array(h['O'])+.5*h['h']
q=((Pt-o['lo'])/float(o['H'])-.5);S=o['S'].astype('f4');m=((q>0)&(q<np.array(S.shape)-1)).all(-1);air=np.zeros(d.shape,bool);air[m]=map_coordinates(S,q[m].T,order=1)<1.5
x,y,z_=np.abs(Pt[...,0]+.4),Pt[...,1],Pt[...,2]
side=(z_>1400)&(z_<1512)&(y<10)&(x<46)&((y>-125)|(x>20)&(y>-138)&(z_>1488)|(x>17.5)&(y>-139)&(z_>1438)&(z_<=1488))&~air
orbit=(x>15)&(x<50)&(y>-176)&(y<-108)&(z_>1510)&(z_<1556)
for n_,k in(('sivut',side),('silmäkuopat',orbit)):print(n_,'avoinna ennen',int((new[k]&1).sum()),'/',int(k.sum()));w=k&((new&1)>0);new[w]=2
print('muutettu',int((new!=d).sum()),'ruutua')
fl=new.ravel();st=np.r_[0,np.where(np.diff(fl))[0]+1,N];out=bytearray()
for p,n in zip(st[:-1],np.diff(st)):
    out.append(int(fl[p]));n=int(n)
    while 1:
        c=n&127;n>>=7;out.append(c|(128 if n else 0))
        if not n:break
hb=json.dumps(h,separators=(',',':'),ensure_ascii=False).encode();hb+=b' '*(-(len(hb))%4)
r=len(hb).to_bytes(4,'little')+hb+ix+bits+bytes(out)
if (new==d).all() and json.loads(raw[4:4+hl])==h:print('leikkaus ennallaan');sys.exit()
J['tavut']=len(r);J['data']=base64.b64encode(gzip.compress(r,9,mtime=0)).decode();json.dump(J,open(f,'w'),ensure_ascii=False,separators=(',',':'));print('leikkaus',len(raw),'->',len(r))
